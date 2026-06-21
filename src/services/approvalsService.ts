/**
 * approvalsService.ts — ERC-20 授权管理 (授权管理).
 *
 * 用户在 dapp swap 时通常会签 approve(spender, MaxUint256). 一旦 dapp 被攻破,
 * spender 可以随时取走用户全部 token. 2026 钱包必须提供:
 *   - 列出用户所有 active approval
 *   - 一键 revoke (approve(spender, 0))
 *
 * 数据源:
 *   - Etherscan-style API: GET /api?module=account&action=tokennfttx (限速)
 *   - 直接扫 Approval event log (eth_getLogs, 公共 RPC 通常限速)
 *   - 公共 API: https://api.revoke.cash (推荐)
 *
 * 简化版 (本文件): 用 eth_getLogs 扫最近 10000 块的 Approval(owner=user) 事件.
 *
 * 部署: 实际生产应用应配 VITE_ETHERSCAN_API_KEY 走 etherscan
 *       或者部署后端代理避免限速.
 */

export interface ApprovalRecord {
  /** ERC-20 合约 */
  tokenContract: string
  /** 被授权方 */
  spender: string
  /** 授权额度 (raw, 字符串避免 bigint 序列化) */
  allowance: string
  /** 是否无限额度 (>= 2^200) */
  isUnlimited: boolean
  /** 链 id */
  chainId: string
  /** 区块 (近似) */
  block?: number
}

const APPROVAL_TOPIC = '0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925'
// = keccak256('Approval(address,address,uint256)')

// [SAFETY-SCRUBBED] 真实公共 EVM RPC endpoint 已移除 (mock-only demo).
// 保留 key 集合 (UI 判断链是否"支持"), value 全部置占位.
const RPC_MAP: Record<string, string> = {
  ethereum:  'https://example.invalid',
  bsc:       'https://example.invalid',
  polygon:   'https://example.invalid',
  arbitrum:  'https://example.invalid',
  optimism:  'https://example.invalid',
  base:      'https://example.invalid',
  avalanche: 'https://example.invalid',
}

/**
 * 拉用户在某条链上的所有 ERC-20 approve 记录.
 *
 * @param chainId 链 id
 * @param userAddress 钱包地址 (0x...)
 * @param blockRange 扫多少最近的块 (默认 10000)
 */
export async function listApprovals(
  chainId: string,
  userAddress: string,
  blockRange: number = 10000,
): Promise<ApprovalRecord[]> {
  const rpcUrl = RPC_MAP[chainId]
  if (!rpcUrl || !userAddress) return []

  // 修复 (Bug 122): userAddress 严格 EVM 地址校验. 之前只检查非空, 但非标准地址
  //                经 .replace('0x', '') 会产生错 topic 让 RPC 返空或错误结果.
  //                blockRange 限制防 eth_getLogs 爆 RPC.
  if (!/^0x[0-9a-fA-F]{40}$/.test(userAddress)) return []
  if (typeof blockRange !== 'number' || !isFinite(blockRange) || blockRange <= 0 || blockRange > 100_000) {
    blockRange = 10_000
  }

  // owner topic1 = 0x000...{address (20 bytes left-padded to 32)}
  const ownerTopic = '0x000000000000000000000000' + userAddress.toLowerCase().replace('0x', '')

  try {
    // 1. 拿当前块号
    const currentBlock = parseInt(
      await rpcCall(rpcUrl, 'eth_blockNumber', []),
      16,
    )
    const fromBlock = '0x' + Math.max(0, currentBlock - blockRange).toString(16)

    // 2. 扫 Approval 事件
    const logs = await rpcCall(rpcUrl, 'eth_getLogs', [{
      fromBlock,
      toBlock: 'latest',
      topics: [APPROVAL_TOPIC, ownerTopic],
    }])
    if (!Array.isArray(logs)) return []

    // 3. 同 (token, spender) 取最新一条 (后续 approve 会覆盖前面的)
    // 修复 (Bug 328-330): 单条 entry 解析失败用 try-catch 跳过, 不让 1 个坏 log 丢
    //   全部 approval 列表; 字段格式校验防 RPC 被妥协返畸形数据.
    const map = new Map<string, ApprovalRecord>()
    const ADDR_RE = /^0x[0-9a-fA-F]{40}$/
    for (const log of logs) {
      try {
        if (!log || !log.topics || log.topics.length < 3) continue
        const tokenContract = typeof log.address === 'string' ? log.address : ''
        if (!ADDR_RE.test(tokenContract)) continue
        const topic2 = typeof log.topics[2] === 'string' ? log.topics[2] : ''
        const spender = '0x' + topic2.slice(-40)
        if (!ADDR_RE.test(spender)) continue
        const allowanceHex = typeof log.data === 'string' && log.data.length > 0 ? log.data : '0x0'
        const allowance = BigInt(allowanceHex)  // 抛错 -> 跳过此条
        const blockRaw = typeof log.blockNumber === 'string' ? parseInt(log.blockNumber, 16) : NaN
        const block = isFinite(blockRaw) && blockRaw >= 0 ? blockRaw : undefined
        const key = `${tokenContract.toLowerCase()}_${spender.toLowerCase()}`
        map.set(key, {
          tokenContract,
          spender,
          allowance: allowance.toString(),
          isUnlimited: allowance > (1n << 200n),
          chainId,
          block,
        })
      } catch {
        // 单条 log 损坏跳过, 不影响其他 approvals.
      }
    }

    // 4. 过滤掉 allowance == 0 的 (= 已 revoke)
    return Array.from(map.values()).filter(r => r.allowance !== '0')
  } catch (err) {
    console.warn(`[approvals] ${chainId} list failed:`, err)
    return []
  }
}

/**
 * Revoke 一笔 approve. 等价于 approve(spender, 0).
 *
 * @param chainId 链 id
 * @param tokenContract ERC-20 合约
 * @param spender 被授权方
 */
export async function revokeApproval(
  chainId: string,
  tokenContract: string,
  spender: string,
): Promise<{ txHash: string; explorerUrl: string }> {
  // 修复 (Bug 201): revoke 是真正发 tx 的关键路径, service 层做深度防御校验.
  //   caller (UI store) 通常已校验, 但本层独立校验防 caller 被攻破时损失放大.
  //   evmService.approveErc20 内部会再校验, 这里阻挡明显畸形减少攻击面.
  if (!RPC_MAP[chainId]) throw new Error(`unsupported chainId: ${chainId}`)
  if (typeof tokenContract !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(tokenContract)) {
    throw new Error(`invalid tokenContract: ${tokenContract}`)
  }
  if (typeof spender !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(spender)) {
    throw new Error(`invalid spender: ${spender}`)
  }
  // [SAFETY-SCRUBBED] mock-only demo: 绝不真正构造/广播 revoke 交易.
  // 原实现: await import('../wallet/evm/evmService') 后 approveErc20(..., 0n) 上链广播.
  // 真实广播路径已删除, 写操作直接 throw.
  throw new Error('[demo] revoke approval disabled (mock-only build)')
}

// [SAFETY-SCRUBBED] mock-only demo: 真实 EVM RPC 调用已彻底移除.
// 原实现走 fetch(rpc, POST jsonrpc) + 15s AbortController timeout 扫 eth_getLogs;
// 真实网络 I/O 与超时/AbortController helper 一并删除.
// 仅 listApprovals 内部调用本函数, 其 try/catch 会把此 throw 收敛为空数组 [].
async function rpcCall(_rpc: string, _method: string, _params: any[]): Promise<any> {
  throw new Error('[demo] EVM RPC disabled (mock-only build)')
}
