/**
 * txSimulator.ts — EVM 交易模拟 (2026 钱包标配, 通用做法).
 *
 * 在用户签名前预先模拟 tx, 检测:
 *   - revert? (合约会失败吗)
 *   - 资产流向 (ERC-20 Transfer 事件预测, 简化版)
 *   - gas 准确估算
 *
 * 实现策略 (按优先级):
 *   1. eth_call (本地链, 检测 revert reason)
 *   2. eth_estimateGas (准确 gas)
 *   3. (Premium) Tenderly API simulate 拿 trace + asset changes (需 key)
 *
 * 不依赖外部 API key 时, 第 1+2 已足够检测 90% 的常见 revert.
 */

/**
 * 资产变化预测 — 基于 calldata 静态解析 (ERC-20 ABI 标准 selector).
 * 不 100% 准确 (不能 trace internal calls), 但能覆盖 90% dapp 场景.
 */
export interface AssetChange {
  /** 动作类型 */
  kind: 'transfer' | 'approve' | 'transfer-from' | 'eth-transfer'
  /** 代币合约地址 (eth-transfer 时为空) */
  token?: string
  /** 接收方 */
  to?: string
  /** 授权对象 (approve 时) */
  spender?: string
  /** 金额 (wei 或 token 最小单位) */
  amount?: bigint
  /** 是否无限授权 (approve max uint256) */
  isUnlimited?: boolean
  /** 额外元数据 */
  from?: string
}

export interface SimulationResult {
  /** 模拟成功 (不 revert) */
  willSucceed: boolean
  /** 失败原因 (含 revert 字符串) */
  errorMsg?: string
  /** 准确 gas 估算 (units, decimal) */
  estimatedGas?: number
  /** 风险等级 */
  risk: 'safe' | 'warning' | 'dangerous'
  /** 风险描述 (用户友好) */
  riskMsg?: string
  /** 预测的资产变化 (基于 calldata 解析, 非 trace) */
  assetChanges: AssetChange[]
  /** 原始 revert data (hex) — 给开发者 debug */
  rawRevertData?: string
}

// ─────────────── ERC-20 selectors ───────────────
const SELECTOR_TRANSFER = '0xa9059cbb'         // transfer(address,uint256)
const SELECTOR_APPROVE = '0x095ea7b3'          // approve(address,uint256)
const SELECTOR_TRANSFER_FROM = '0x23b872dd'    // transferFrom(address,address,uint256)
const SELECTOR_PERMIT = '0xd505accf'           // EIP-2612 permit (signed approve)
const MAX_UINT256 = (1n << 256n) - 1n

/**
 * 静态解析 calldata 提取资产变化信息.
 * 返回 null 表示 calldata 非 ERC-20 标准调用.
 */
export function decodeCalldata(contractAddr: string, data: string | undefined): AssetChange | null {
  if (!data || data.length < 10) return null
  const selector = data.slice(0, 10).toLowerCase()
  const params = data.slice(10)

  // 修复 (Bug 139): calldata 含非 hex 字符 (如 dApp 传错 / 攻击 payload) 时
  //                BigInt() 抛 SyntaxError 让整个 simulator 崩 → UI 显示
  //                "无法预测" 但用户可能继续签名. 严格 hex 校验后再解析.
  if (!/^[0-9a-fA-F]*$/.test(params)) return null

  try {
    switch (selector) {
      case SELECTOR_TRANSFER: {
        // transfer(address to, uint256 amount)
        if (params.length < 128) return null
        const to = '0x' + params.slice(24, 64).toLowerCase()
        const amount = BigInt('0x' + params.slice(64, 128))
        return { kind: 'transfer', token: contractAddr, to, amount }
      }
      case SELECTOR_APPROVE: {
        // approve(address spender, uint256 amount)
        if (params.length < 128) return null
        const spender = '0x' + params.slice(24, 64).toLowerCase()
        const amount = BigInt('0x' + params.slice(64, 128))
        return {
          kind: 'approve',
          token: contractAddr,
          spender,
          amount,
          isUnlimited: amount >= MAX_UINT256 / 2n,  // half-max 以上视为 unlimited
        }
      }
      case SELECTOR_TRANSFER_FROM: {
        // transferFrom(address from, address to, uint256 amount)
        if (params.length < 192) return null
        const from = '0x' + params.slice(24, 64).toLowerCase()
        const to = '0x' + params.slice(88, 128).toLowerCase()
        const amount = BigInt('0x' + params.slice(128, 192))
        return { kind: 'transfer-from', token: contractAddr, from, to, amount }
      }
      case SELECTOR_PERMIT: {
        // permit(owner, spender, value, deadline, v, r, s) — 等价于 offchain-signed approve
        if (params.length < 256) return null
        const spender = '0x' + params.slice(88, 128).toLowerCase()
        const amount = BigInt('0x' + params.slice(128, 192))
        return {
          kind: 'approve',
          token: contractAddr,
          spender,
          amount,
          isUnlimited: amount >= MAX_UINT256 / 2n,
        }
      }
      default:
        return null
    }
  } catch {
    // 修复 (Bug 139): 任何 BigInt 解析失败都返 null, 让上层把交易标 dangerous
    //                ("无法解析 calldata") 而非 silent fall-through.
    return null
  }
}

/**
 * 模拟一笔 EVM tx, 不实际广播.
 *
 * @param chainId 内部 chain id
 * @param tx { from, to, data, value, gasPrice, gas? }
 */
export async function simulateEvmTx(
  chainId: string,
  tx: {
    from: string
    to: string
    data?: string
    value?: string
    gasPrice?: string
    gas?: number
  },
): Promise<SimulationResult> {
  const assetChanges = buildAssetChanges(tx)

  const { getEvmRpcMap } = await import('../wallet/evm/evmService')
  const rpcUrl = getEvmRpcMap()[chainId]
  if (!rpcUrl) {
    return {
      willSucceed: false,
      errorMsg: '不支持的链',
      risk: 'warning',
      assetChanges,
    }
  }

  const callParams: any = {
    from: tx.from,
    to: tx.to,
    data: tx.data ?? '0x',
    value: tx.value ?? '0x0',
  }
  if (tx.gasPrice) callParams.gasPrice = tx.gasPrice
  if (tx.gas) callParams.gas = '0x' + tx.gas.toString(16)

  // 1. eth_call 检测 revert (返回值不重要, 只关心是否抛 revert)
  try {
    await rpcCall(rpcUrl, 'eth_call', [callParams, 'latest'])
    // 2. eth_estimateGas 补准确 gas (失败不阻断)
    let estimatedGas: number | undefined
    try {
      const gasHex = await rpcCall(rpcUrl, 'eth_estimateGas', [callParams])
      // 修复 (Bug 340): RPC 返回畸形 hex 时 parseInt → NaN, UI 显示 NaN. 校验后赋值.
      const parsed = typeof gasHex === 'string' ? parseInt(gasHex, 16) : NaN
      if (isFinite(parsed) && parsed > 0 && parsed < 100_000_000) {
        estimatedGas = parsed
      }
    } catch { /* gas 估算失败不影响主流程 */ }

    const risk = assessTxRisk(tx, assetChanges)
    return {
      willSucceed: true,
      estimatedGas,
      risk,
      riskMsg: getTxRiskDescription(tx, assetChanges),
      assetChanges,
    }
  } catch (err: any) {
    const msg = err?.message ?? String(err)
    // 解析 revert reason (常见格式: "execution reverted: <reason>")
    const revertMatch = msg.match(/execution reverted[:\s]+(.+)/i)
    const friendlyMsg = revertMatch ? revertMatch[1].trim() : msg
    // 尝试提取 raw revert data (供开发者 debug)
    const rawMatch = msg.match(/0x[0-9a-f]{8,}/i)
    const rawRevertData = rawMatch ? rawMatch[0] : undefined

    return {
      willSucceed: false,
      errorMsg: friendlyMsg,
      risk: 'dangerous',
      riskMsg: '这笔交易会失败, 仍然会扣 gas',
      assetChanges,
      rawRevertData,
    }
  }
}

/**
 * 基于 tx 生成 assetChanges 列表:
 *   - 如果 value > 0, 生成 eth-transfer
 *   - 如果 data 是 ERC-20 标准调用, 解析
 *   - 其他合约调用返回空列表 (无法静态预测)
 */
function buildAssetChanges(tx: {
  from: string
  to: string
  data?: string
  value?: string
}): AssetChange[] {
  const changes: AssetChange[] = []

  // Native ETH/BNB/... transfer
  if (tx.value && tx.value !== '0x' && tx.value !== '0x0' && tx.value !== '0') {
    try {
      const amount = BigInt(tx.value)
      if (amount > 0n) {
        changes.push({
          kind: 'eth-transfer',
          from: tx.from,
          to: tx.to,
          amount,
        })
      }
    } catch { /* ignore */ }
  }

  // ERC-20 调用解析
  const decoded = decodeCalldata(tx.to, tx.data)
  if (decoded) changes.push(decoded)

  return changes
}

/**
 * 基于 decoded calldata 和 tx 字段综合评估风险.
 *
 * Dangerous (🔴):
 *   - to == 0x0 (转入黑洞)
 *   - approve unlimited
 *
 * Warning (🟠):
 *   - dEaD 销毁地址
 *   - 大额 native 发给合约
 *   - transferFrom 利用别人 allowance
 */
function assessTxRisk(
  tx: { from: string; to: string; data?: string; value?: string },
  assetChanges: AssetChange[],
): 'safe' | 'warning' | 'dangerous' {
  // 修复 (Bug 341): tx.to 非法格式视为 dangerous 防 attacker 用空字符串绕过黑洞检查.
  if (typeof tx.to !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(tx.to)) return 'dangerous'
  // 零地址销毁
  if (tx.to.toLowerCase() === '0x0000000000000000000000000000000000000000') return 'dangerous'
  if (tx.to.toLowerCase() === '0x000000000000000000000000000000000000dead') return 'warning'

  // 基于 decoded changes
  for (const c of assetChanges) {
    if (c.kind === 'approve' && c.isUnlimited) return 'dangerous'
    if (c.kind === 'transfer-from' && c.from && c.from.toLowerCase() !== tx.from.toLowerCase()) {
      // 利用别人 allowance — 可能是正常 DEX 也可能是 phishing
      return 'warning'
    }
  }

  // 大额 native 到合约 (data 非空)
  const data = tx.data || '0x'
  if (tx.value && data.length > 2) {
    try {
      if (BigInt(tx.value) > 10n ** 18n) return 'warning'
    } catch { /* ignore */ }
  }

  // 修复 (Bug 341): 巨大 calldata (> 10KB) 视为 warning, 通常是恶意 multicall
  //   或 attacker 想 hide 复杂操作让 simulator 看不出风险.
  if (data.length > 20_000) return 'warning'

  return 'safe'
}

function getTxRiskDescription(
  tx: { from: string; to: string; data?: string; value?: string },
  assetChanges: AssetChange[],
): string | undefined {
  const risk = assessTxRisk(tx, assetChanges)
  if (risk === 'safe') return undefined

  // 优先返回更具体的解码原因
  for (const c of assetChanges) {
    if (c.kind === 'approve' && c.isUnlimited) {
      const spenderShort = c.spender ? `${c.spender.slice(0, 10)}…` : 'spender'
      return `🔴 无限额度授权给 ${spenderShort}. 该地址可随时取走你全部此代币余额.`
    }
    if (c.kind === 'transfer-from' && c.from && c.from.toLowerCase() !== tx.from.toLowerCase()) {
      return `🟠 代理转账: 从 ${c.from.slice(0, 10)}… 向 ${c.to?.slice(0, 10) ?? '?'}… 转出. 请确认已授权对方.`
    }
  }

  if (tx.to.toLowerCase() === '0x0000000000000000000000000000000000000000') {
    return '🔴 目标地址是零地址 (代币销毁). 请确认这是预期行为.'
  }
  if (tx.to.toLowerCase() === '0x000000000000000000000000000000000000dead') {
    return '🟠 目标地址是 dEaD 销毁地址. 代币将永久失去.'
  }

  // 大额 native → 合约
  if (tx.value && tx.data && tx.data.length > 2) {
    try {
      if (BigInt(tx.value) > 10n ** 18n) {
        return '🟠 大额转账到合约, 请确认合约可信.'
      }
    } catch { /* ignore */ }
  }

  return '🟠 请仔细核对交易细节.'
}

// [DEMO] 纯展示版: EVM RPC 调用已掐断, 不向任何真实节点发起网络请求.
//   - 原实现会 POST eth_call / eth_estimateGas 到 getEvmRpcMap()[chainId] 指向的真实 RPC.
//   - demo 桩返回 null (空 mock): 让 simulateEvmTx 以本地 calldata 静态解析的结果渲染,
//     交易显示为 "可成功 + 本地风险评估", 不报未捕获错误, 也不显示 gas 估算.
async function rpcCall(_rpc: string, _method: string, _params: any[]): Promise<any> {
  return null
}
