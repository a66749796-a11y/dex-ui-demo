/**
 * feeRatesService — BTC 多档费率统一拉取 (主线程版).
 *
 *  (F1):
 *   原 SendPage / BatchSendPage / InscriptionSendPage 各自维护 fee 拉取逻辑,
 *   有的写死 5/15 sat/vB, 有的只拉单层 mempool.space, 拥堵期会 underpay.
 *   此模块提供 5 层 fallback + 4 档输出 + 数据源标记的统一来源, 覆盖三种页面.
 *
 *   注意 worker 内 (`wallet.worker.ts`) 也有平行的 `fetchFeeRate` (单档), 用于
 *   sendBitcoin 兜底; 那里不能 import 主线程模块 (worker 隔离). 主线程页面用本
 *   模块, worker 内部仍用自己的 fetchFeeRate. 两边逻辑一致 (5 层 fallback).
 *
 * 优先级:
 *   1. 自有 Bitcoin Core RPC (estimatesmartfee 1/3/6/24 块) — 4 档独立估算
 *   2. mempool.space `/v1/fees/recommended` — fastestFee/halfHourFee/hourFee/economyFee
 *   3. blockstream.info `/api/fee-estimates` — JSON {1: ..., 6: ...}
 *   4. 链上历史块 medianFee (mempool /v1/blocks 最近 15 块)
 *   5. 硬编码 floor (livenet: 8/15/25/40, testnet: 1/2/3/5)
 *
 * Sanity: 1 ≤ rate ≤ 2000 sat/vB. urgent ≥ fast ≥ medium ≥ slow (违反则纠正).
 */

import { fetchWithTimeout } from '../utils/fetchWithTimeout'
import { isNodeAvailable, estimateSmartFee } from './nodeApi'
import { mempoolApiBase, type ExplorerNetwork } from '../utils/explorerUrl'

export type FeeRatesSource =
  | 'self-node'
  | 'mempool.space'
  | 'blockstream.info'
  | 'chain-median'
  | 'floor'

export interface FeeRates {
  /** ~1 块 (~10 min) */
  urgent: number
  /** ~3 块 (~30 min) */
  fast: number
  /** ~6 块 (~60 min) */
  medium: number
  /** ~24 块 (>2 h) */
  slow: number
  /** 数据源 — UI 可显示让用户判断信任度 */
  source: FeeRatesSource
  /** 拉取时间 (epoch ms) — UI 可显示数据新鲜度 */
  fetchedAt: number
}

const FLOOR_LIVENET: Omit<FeeRates, 'source' | 'fetchedAt'> = { urgent: 40, fast: 25, medium: 15, slow: 8 }
const FLOOR_TESTNET: Omit<FeeRates, 'source' | 'fetchedAt'> = { urgent: 5, fast: 3, medium: 2, slow: 1 }

const CEIL = 2000

function clamp(n: number): number {
  if (!isFinite(n) || n <= 0) return 0
  return Math.max(1, Math.min(CEIL, Math.ceil(n)))
}

/** 强制 urgent ≥ fast ≥ medium ≥ slow, 修正异常 API 返回的乱序数据. */
function normalize(rates: { urgent: number; fast: number; medium: number; slow: number }) {
  const { urgent, fast, medium, slow } = rates
  return {
    slow: clamp(slow),
    medium: clamp(Math.max(medium, slow)),
    fast: clamp(Math.max(fast, medium, slow)),
    urgent: clamp(Math.max(urgent, fast, medium, slow)),
  }
}

/**
 * : Network 从二分扩展到三分 (加 signet), 底层走 util.
 *
 * 调用方多数用 'livenet' / 'testnet' 字符串字面量, signet 新增不破坏现有使用.
 * mempoolBase 现在仅薄封装转发到 mempoolApiBase (统一 env 配置).
 */
export type Network = ExplorerNetwork

function mempoolBase(network: Network): string {
  return mempoolApiBase(network)
}

async function tryNode(): Promise<Omit<FeeRates, 'source' | 'fetchedAt'> | null> {
  if (!isNodeAvailable()) return null
  try {
    const [u, f, m, s] = await Promise.all([
      estimateSmartFee(1),
      estimateSmartFee(3),
      estimateSmartFee(6),
      estimateSmartFee(24),
    ])
    const toSatVb = (fe: { feerate?: number }) => {
      if (!fe?.feerate || fe.feerate <= 0) return 0
      return fe.feerate * 1e8 / 1000  // BTC/kB → sat/vB
    }
    const r = normalize({
      urgent: toSatVb(u),
      fast: toSatVb(f),
      medium: toSatVb(m),
      slow: toSatVb(s),
    })
    if (r.medium > 0) return r
    return null
  } catch {
    return null
  }
}

async function tryMempool(network: Network): Promise<Omit<FeeRates, 'source' | 'fetchedAt'> | null> {
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 mempool.space 请求 (fetchFeeRates 走 floor 兜底).
  return null
  // eslint-disable-next-line no-unreachable
  try {
    const r = await fetchWithTimeout(`${mempoolBase(network)}/v1/fees/recommended`, { timeoutMs: 5_000 })
    if (!r.ok) return null
    const j = await r.json()
    const rates = normalize({
      urgent: Number(j?.fastestFee ?? 0),
      fast: Number(j?.halfHourFee ?? 0),
      medium: Number(j?.hourFee ?? 0),
      slow: Number(j?.economyFee ?? j?.minimumFee ?? 0),
    })
    if (rates.medium > 0) return rates
    return null
  } catch {
    return null
  }
}

async function tryBlockstream(): Promise<Omit<FeeRates, 'source' | 'fetchedAt'> | null> {
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 blockstream.info 请求.
  return null
  // eslint-disable-next-line no-unreachable
  try {
    const r = await fetchWithTimeout('https://example.invalid/api/fee-estimates', { timeoutMs: 5_000 })
    if (!r.ok) return null
    const j = await r.json() as Record<string, number>
    // blockstream 返回 { "1": 30.5, "6": 12.3, ... } 已是 sat/vB
    const rates = normalize({
      urgent: Number(j['1'] ?? 0),
      fast: Number(j['3'] ?? j['2'] ?? 0),
      medium: Number(j['6'] ?? 0),
      slow: Number(j['24'] ?? j['12'] ?? 0),
    })
    if (rates.medium > 0) return rates
    return null
  } catch {
    return null
  }
}

async function tryChainMedian(network: Network): Promise<Omit<FeeRates, 'source' | 'fetchedAt'> | null> {
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 mempool.space 请求.
  return null
  // eslint-disable-next-line no-unreachable
  try {
    const r = await fetchWithTimeout(`${mempoolBase(network)}/v1/blocks`, { timeoutMs: 5_000 })
    if (!r.ok) return null
    const blocks = await r.json() as Array<{ extras?: { medianFee?: number } }>
    const fees = blocks
      .map(b => b?.extras?.medianFee)
      .filter((x): x is number => typeof x === 'number' && x > 0)
    if (fees.length === 0) return null
    const sorted = [...fees].sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)]
    // 用历史 median 实现 4 档: median 当 medium, 上下浮动
    return normalize({
      urgent: median * 2.0,
      fast: median * 1.5,
      medium: median * 1.2,  // 上调 20% 防低估
      slow: median * 0.8,
    })
  } catch {
    return null
  }
}

/**
 * 拉取 4 档费率, 5 层 fallback. 永不 throw — 最坏情况返 floor.
 *
 * @param network 'livenet' | 'testnet'
 */
export async function fetchFeeRates(network: Network = 'livenet'): Promise<FeeRates> {
  const fetchedAt = Date.now()

  // 1. 节点
  const fromNode = await tryNode()
  if (fromNode) return { ...fromNode, source: 'self-node', fetchedAt }

  // 2. mempool.space
  const fromMempool = await tryMempool(network)
  if (fromMempool) return { ...fromMempool, source: 'mempool.space', fetchedAt }

  // 3. blockstream.info (livenet only)
  if (network === 'livenet') {
    const fromBlockstream = await tryBlockstream()
    if (fromBlockstream) return { ...fromBlockstream, source: 'blockstream.info', fetchedAt }
  }

  // 4. 链上历史 median
  const fromChain = await tryChainMedian(network)
  if (fromChain) return { ...fromChain, source: 'chain-median', fetchedAt }

  // 5. 硬编码 floor
  console.warn('[feeRatesService] all sources failed, using floor')
  const floor = network === 'livenet' ? FLOOR_LIVENET : FLOOR_TESTNET
  return { ...floor, source: 'floor', fetchedAt }
}

/** Source 中文标签 (UI 用). */
export function sourceLabel(source: FeeRatesSource): string {
  switch (source) {
    case 'self-node': return '节点'
    case 'mempool.space': return 'mempool.space'
    case 'blockstream.info': return 'blockstream.info'
    case 'chain-median': return '链上历史均值'
    case 'floor': return '保守默认值'
  }
}

/** Source 信任度 (UI 用; 数值越大越可信). */
export function sourceTrust(source: FeeRatesSource): 'high' | 'medium' | 'low' {
  switch (source) {
    case 'self-node':
    case 'mempool.space':
    case 'blockstream.info':
      return 'high'
    case 'chain-median':
      return 'medium'
    case 'floor':
      return 'low'
  }
}
