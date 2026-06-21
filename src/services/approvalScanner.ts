/**
 * : Token Approvals Scanner / Revoke
 *
 * 跨 EVM 链扫描 ERC20 Approve(owner, spender, amount) 事件, 列出当前
 * non-zero allowance, 让用户一键 revoke (调 token.approve(spender, 0)).
 *
 * 核心安全工具 — 通用安全工具. 防止某 dapp 拿到无限授权后被 drain.
 *
 * 设计:
 *   - scanApprovals(chainId, owner): 通过 eth_getLogs 拉历史 Approval events
 *     Topic[0] = keccak256("Approval(address,address,uint256)")
 *     Topic[1] = owner (padded 32 bytes)
 *   - 拿到 (token, spender) 集合后, 逐对查当前 allowance (eth_call ERC20.allowance)
 *   - 过滤 allowance > 0 的, 返回给 UI
 *   - revokeApproval(chainId, token, spender): 构造 approve(spender, 0) 的 tx data
 *     (实际签名 + 广播由 evmService.signTransaction + broadcast 完成)
 *
 * 限制:
 *   - 仅 EVM 链 (Bitcoin / Solana / TRON 不适用)
 *   - eth_getLogs 大多数公共 RPC 限 1000 条, 可能要分页 (此 stub 仅扫近 N 块)
 *   - ERC20 Approval — 不含 NFT (ERC721 setApprovalForAll), 后续 sprint 加
 */

/** 一条 approval (用户对某 token 给某 spender 的当前 allowance). */
export interface ApprovalEntry {
  chainId: string
  token: string         // ERC20 contract address
  tokenSymbol?: string  // 链上 metadata 拉取后填; UI 显示用
  tokenName?: string
  decimals?: number
  spender: string       // 被授权方 (dapp / contract)
  spenderLabel?: string // 已知 spender 标签 (Uniswap / 1inch ...)
  allowance: string     // 当前 allowance (raw, hex / decimal string)
  isUnlimited: boolean  // allowance >= 2^255 (常见 max approve)
}

/** ERC20 Approval event topic */
const APPROVAL_TOPIC = '0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925'
/** ERC20 allowance(address,address) selector = 0xdd62ed3e */
const ALLOWANCE_SELECTOR = '0xdd62ed3e'

/** 把地址 padding 到 32 字节 (eth_getLogs 用 indexed topic 32 字节匹配) */
function topicAddr(addr: string): string {
  const cleaned = addr.toLowerCase().replace(/^0x/, '').padStart(64, '0')
  return '0x' + cleaned
}

/**
 * JSON-RPC 调用 helper (demo 桩).
 * 纯展示版: 绝不向真实 EVM RPC 节点发请求. 调用方 (scanApprovals / getTokenMeta)
 * 已 try/catch 此异常并降级为空数据, UI 因此渲染"无授权"而非报错.
 */
async function rpc(_chainId: string, _method: string, _params: any[]): Promise<any> {
  throw new Error('[DEMO] EVM RPC disabled (mock-only build)')
}

/**
 * : 扫描某地址在某 EVM 链的 ERC20 Approval 历史 + 当前 allowance.
 *
 * @param chainId  EVM chainId (如 'ethereum', 'bsc')
 * @param owner    持有者地址 (用户钱包)
 * @param fromBlock  起始块 (默认 'earliest', 公共 RPC 大概率会拒绝, 推荐传近 100000 块)
 * @returns        当前 allowance > 0 的 (token, spender) 清单
 */
export async function scanApprovals(
  chainId: string,
  owner: string,
  fromBlock: string | number = 'earliest',
): Promise<ApprovalEntry[]> {
  if (!owner) return []
  // 1. 拉所有 Approval(owner=owner) 事件
  const filter = {
    fromBlock: typeof fromBlock === 'number' ? '0x' + fromBlock.toString(16) : fromBlock,
    toBlock: 'latest',
    topics: [APPROVAL_TOPIC, topicAddr(owner)],
  }
  let logs: Array<{ address: string; topics: string[]; data: string }>
  try {
    logs = await rpc(chainId, 'eth_getLogs', [filter])
  } catch (e) {
    console.warn(`[approvalScanner] ${chainId} eth_getLogs failed:`, e)
    return []
  }
  if (!Array.isArray(logs)) return []

  // 2. 收集 (token, spender) 唯一对
  const pairs = new Map<string, { token: string; spender: string }>()
  for (const log of logs) {
    const token = (log.address || '').toLowerCase()
    const spenderTopic = log.topics[2]
    if (!token || !spenderTopic) continue
    const spender = '0x' + spenderTopic.slice(-40).toLowerCase()
    pairs.set(`${token}-${spender}`, { token, spender })
  }

  // 3. 逐对查当前 allowance (筛掉已 revoke 的)
  const results: ApprovalEntry[] = []
  const TWO_POW_255 = BigInt('57896044618658097711785492504343953926634992332820282019728792003956564819968')
  for (const { token, spender } of pairs.values()) {
    try {
      // allowance(owner, spender) call
      const data = ALLOWANCE_SELECTOR
        + owner.toLowerCase().replace(/^0x/, '').padStart(64, '0')
        + spender.replace(/^0x/, '').padStart(64, '0')
      const result: string = await rpc(chainId, 'eth_call', [
        { to: token, data },
        'latest',
      ])
      if (!result || result === '0x') continue
      const allowance = BigInt(result)
      if (allowance === 0n) continue
      results.push({
        chainId,
        token,
        spender,
        allowance: allowance.toString(),
        isUnlimited: allowance >= TWO_POW_255,
      })
    } catch (e) {
      // 某对 call 失败不影响其他
    }
  }
  return results
}

/**
 * : 构造 ERC20 approve(spender, 0) 的 tx data (用于 revoke).
 * 不广播 tx; caller (UI) 拿到后用 evmService.signAndBroadcastEvmTx 处理.
 *
 * @returns    { to: token, data: 0x095ea7b3 + spender(32) + 0(32) }
 */
export function buildRevokeApprovalTx(token: string, spender: string): { to: string; data: string; value: string } {
  // ERC20.approve(address,uint256) selector = 0x095ea7b3
  const APPROVE_SELECTOR = '0x095ea7b3'
  const data = APPROVE_SELECTOR
    + spender.toLowerCase().replace(/^0x/, '').padStart(64, '0')
    + ''.padStart(64, '0')  // amount = 0
  return {
    to: token.toLowerCase(),
    data,
    value: '0x0',
  }
}

/** : 拉 ERC20 token metadata (name, symbol, decimals). */
export async function getTokenMeta(chainId: string, token: string): Promise<{ name?: string; symbol?: string; decimals?: number }> {
  try {
    const [nameRes, symbolRes, decimalsRes] = await Promise.allSettled([
      rpc(chainId, 'eth_call', [{ to: token, data: '0x06fdde03' }, 'latest']),  // name()
      rpc(chainId, 'eth_call', [{ to: token, data: '0x95d89b41' }, 'latest']),  // symbol()
      rpc(chainId, 'eth_call', [{ to: token, data: '0x313ce567' }, 'latest']),  // decimals()
    ])
    return {
      name: nameRes.status === 'fulfilled' ? decodeString(nameRes.value) : undefined,
      symbol: symbolRes.status === 'fulfilled' ? decodeString(symbolRes.value) : undefined,
      decimals: decimalsRes.status === 'fulfilled' ? Number(BigInt(decimalsRes.value)) : undefined,
    }
  } catch {
    return {}
  }
}

/** ABI 编码的 string 解码 (offset + length + bytes) */
function decodeString(hex: string): string {
  if (!hex || hex === '0x') return ''
  const data = hex.replace(/^0x/, '')
  // bytes32-style fixed-length string (e.g. older USDT)
  if (data.length <= 64) {
    return hexToUtf8(data).replace(/\0+$/, '')
  }
  // ABI dynamic string: [0..32]=offset, [32..64]=length, [64..]=bytes
  const len = Number(BigInt('0x' + data.slice(64, 128)))
  const bytes = data.slice(128, 128 + len * 2)
  return hexToUtf8(bytes)
}

function hexToUtf8(hex: string): string {
  let s = ''
  for (let i = 0; i < hex.length; i += 2) {
    const code = parseInt(hex.slice(i, i + 2), 16)
    if (code === 0) continue
    s += String.fromCharCode(code)
  }
  try {
    return decodeURIComponent(escape(s))  // utf-8 reinterpret
  } catch {
    return s
  }
}
