/**
 * txHistoryService.ts — 多链交易历史聚合 (mock-only demo build)
 *
 * [SAFETY-SCRUBBED] 纯展示版: 所有真实网络 I/O (链上数据查询 / 各链 explorer API /
 * 后端代理) 已移除. 各查询函数返回空
 * 历史 (空数组), 让 HistoryPage 渲染"空数据"而不发起任何外部请求.
 *
 * 保留: 导出名与签名、TxRecord 结构、各链 explorer 链接前缀 (UI 展示用)、跨链聚合
 * 与时间倒排逻辑.
 */

export interface TxRecord {
  /** 跨链 ID, 格式: `{chainId}:{txid}` */
  id: string
  chainId: string
  txid: string
  /** ISO timestamp */
  timestamp: number
  /** 交易方向 */
  direction: 'in' | 'out' | 'self' | 'unknown'
  /** 显示金额 (人类可读字符串, 含 token symbol) */
  amount: string
  /** 对手方地址 */
  counterparty: string
  /** 状态 */
  status: 'confirmed' | 'pending' | 'failed'
  /** 浏览器链接 */
  explorerUrl: string
  /** token symbol (e.g. 'BTC', 'ETH', 'USDT') */
  symbol: string
}

// ───────────────────────────────────────────────────────────────────
// Bitcoin (mempool.space)
// ───────────────────────────────────────────────────────────────────

/**
 * 拉 BTC 地址历史 (支持 mainnet / testnet / signet).
 *
 * [SAFETY-SCRUBBED] mock-only demo: 不向真实后端 / mempool.space 请求, 返回空历史.
 */
export async function getBtcHistory(
  _address: string,
  _limit = 25,
  _network: 'livenet' | 'testnet' | 'signet' = 'livenet',
): Promise<TxRecord[]> {
  return []
}

// ───────────────────────────────────────────────────────────────────
// EVM (Etherscan-style)
// ───────────────────────────────────────────────────────────────────

// [SAFETY-SCRUBBED] 真实 Etherscan-style API endpoint 已移除 (mock-only demo).
// 仅保留链集合的 key 与 explorer 链接前缀 (UI 用); getAllHistory 用其 key 枚举 EVM 链.
const EVM_EXPLORERS: Record<string, { explorer: string }> = {
  ethereum:  { explorer: 'https://etherscan.io/tx/' },
  bsc:       { explorer: 'https://bscscan.com/tx/' },
  polygon:   { explorer: 'https://polygonscan.com/tx/' },
  arbitrum:  { explorer: 'https://arbiscan.io/tx/' },
  optimism:  { explorer: 'https://optimistic.etherscan.io/tx/' },
  base:      { explorer: 'https://basescan.org/tx/' },
  avalanche: { explorer: 'https://snowtrace.io/tx/' },
}

export async function getEvmHistory(
  _chainId: string,
  _address: string,
  _limit = 25,
): Promise<TxRecord[]> {
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 Etherscan-style API 请求, 返回空历史.
  return []
}

// ───────────────────────────────────────────────────────────────────
// Solana
// ───────────────────────────────────────────────────────────────────

export async function getSolanaHistory(_address: string, _limit = 25): Promise<TxRecord[]> {
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 Solana RPC 请求, 返回空历史.
  return []
}

// ───────────────────────────────────────────────────────────────────
// TRON (tronscan public API)
// ───────────────────────────────────────────────────────────────────

export async function getTronHistory(_address: string, _limit = 25): Promise<TxRecord[]> {
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 TronScan API 请求, 返回空历史.
  return []
}

// ───────────────────────────────────────────────────────────────────
// 跨链聚合
// ───────────────────────────────────────────────────────────────────

/**
 * 同时拉用户在所有支持链上的交易历史, 按 timestamp 倒排合并.
 *
 * [SAFETY-SCRUBBED] 各单链函数现返回空历史, 故聚合结果恒为空数组; 仅保留聚合/排序结构.
 *
 * @param addresses { btc, evm, sol, tron }
 * @param limit 单链拉多少条 (默认 25)
 * @param btcNetwork BTC 网络选择 (testnet/signet 用户也能查)
 */
export async function getAllHistory(
  addresses: { btc?: string; evm?: string; sol?: string; tron?: string },
  limit = 25,
  btcNetwork: 'livenet' | 'testnet' | 'signet' = 'livenet',
): Promise<TxRecord[]> {
  const tasks: Promise<TxRecord[]>[] = []
  if (addresses.btc) tasks.push(getBtcHistory(addresses.btc, limit, btcNetwork))
  if (addresses.evm) {
    for (const chainId of Object.keys(EVM_EXPLORERS)) {
      tasks.push(getEvmHistory(chainId, addresses.evm, limit).catch(() => []))
    }
  }
  if (addresses.sol) tasks.push(getSolanaHistory(addresses.sol, limit))
  if (addresses.tron) tasks.push(getTronHistory(addresses.tron, limit))

  const results = await Promise.allSettled(tasks)
  const all: TxRecord[] = []
  for (const r of results) {
    if (r.status === 'fulfilled') all.push(...r.value)
  }
  // 按时间倒排
  return all.sort((a, b) => b.timestamp - a.timestamp)
}
