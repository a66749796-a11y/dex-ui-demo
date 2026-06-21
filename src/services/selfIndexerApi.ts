/**
 * selfIndexerApi.ts — 演示索引器客户端.
 *
 * 能力:
 *   - Magic Eden 集合挂单 (免 key, ME 公开 CDN)
 *   - Nostr OpenOrdex P2P 挂单
 *   - OKX / UniSat / OrdSwap 等市场挂单 (演示)
 *
 * 未启用 (没配 VITE_SELF_INDEXER_BASE) 时所有接口返回空数组, 降级到公开 API.
 */

/** 是否启用演示索引器.
 *  [DEMO] 纯 UI 展示版永久返回 false ⇒ 所有接口短路返回空,
 *  不向任何真实 indexer 发请求. */
export function isSelfIndexerEnabled(): boolean {
  return false
}

export type IndexerMarketplace =
  | 'magiceden'
  | 'unisat'
  | 'okx'
  | 'ordswap'
  | 'ordinalswallet'
  | 'nostr'
  | 'dex-wallet'

export type BuyCapability = 'wallet' | 'external'

/** 挂单行结构 (演示) */
export interface IndexerListing {
  id: number
  marketplace: IndexerMarketplace
  kind: 'brc20' | 'collection' | 'runes' | 'stamp'
  inscription_id: string
  group_key: string
  amount: string | null
  price_sats: number
  unit_price_sats: number | null
  owner_addr: string
  detail_url: string | null
  buy_capability: BuyCapability
  status: 'active' | 'sold' | 'cancelled' | 'expired'
  listed_at: number
  updated_at: number
  raw_json: string | null
}

export interface IndexerOverview {
  total_listings: number
  total_volume_24h: number
  ticker_count: number
  by_marketplace: Array<{ marketplace: IndexerMarketplace; count: number }>
}

// [DEMO] 纯 UI 展示版: 所有 indexer 请求桩化, 永不发起真实网络调用.
async function idxGet<T>(): Promise<T | null> {
  return null
}

/** Ordinals 集合挂单 (跨所有来源) — [DEMO] 桩化, 返回空. */
export async function getIndexerCollectionListings(_opts: {
  collectionSymbol: string
  limit?: number
  offset?: number
  marketplace?: IndexerMarketplace
}): Promise<IndexerListing[]> {
  return (await idxGet<IndexerListing[]>()) ?? []
}

/** BRC-20 挂单 (跨所有来源) — [DEMO] 桩化, 返回空. */
export async function getIndexerBrc20Listings(_opts: {
  ticker: string
  limit?: number
  offset?: number
  marketplace?: IndexerMarketplace
}): Promise<IndexerListing[]> {
  return (await idxGet<IndexerListing[]>()) ?? []
}

/** 全网统计 (overview 条用) — [DEMO] 桩化, 返回 null. */
export async function getIndexerOverview(_kind?: 'collection' | 'brc20'): Promise<IndexerOverview | null> {
  return idxGet<IndexerOverview>()
}

/**
 * 代币元数据 row (演示).
 * 字段命名保持与数据源一致, 避免转换层.
 */
export interface IndexerToken {
  id: number
  marketplace: IndexerMarketplace
  ticker: string
  ticker_lower: string
  kind: 'brc20' | 'collection' | 'runes' | 'stamp'
  chain: number | null
  decimal: number | null
  max_supply: string | null
  total_minted: string | null
  confirmed_minted: string | null
  minted_progress: number | null
  limit_per_mint: string | null
  is_limit_supply: number | null
  holders: number | null
  holders_change_24h: number | null
  transactions_24h: number | null
  transactions_total: number | null         // 累计交易笔数 (OKX 不返 24h, total 始终有)
  floor_price_sats: number | null
  price_change_24h: number | null
  btc_volume_24h: number | null
  btc_volume_total: number | null           // 累计 BTC 成交量 (热门排序代理)
  usd_volume_24h: number | null
  usd_volume_total: number | null           // 累计 USD 成交量
  market_cap_btc: number | null
  usd_market_cap: number | null
  deployed_time: number | null
  deployer_address: string | null
  deploy_tx_id: string | null
  deploy_inscription_id: string | null
  icon_url: string | null
  detail_url: string | null
  updated_at: number
  raw_json: string | null
}

// 与演示数据源的 token 查询字段集对齐.
// 公开数据源不返 24h 字段 (btc_volume_24h / transactions_24h / *_change_24h 全 null),
// 排序"热门"应该用 btc_volume_total 或 usd_market_cap.
export type TokenSortKey =
  | 'btc_volume_24h'
  | 'btc_volume_total'
  | 'holders'
  | 'floor_price_sats'
  | 'transactions_24h'
  | 'transactions_total'
  | 'usd_market_cap'
  | 'updated_at'

/**
 * 代币列表 (跨所有市场, 默认 OKX).
 * 用例: 排行榜 / 搜索 / 钱包内 BRC-20 hub.
 */
export async function getIndexerTokens(_opts: {
  marketplace?: IndexerMarketplace
  kind?: 'brc20' | 'collection' | 'runes' | 'stamp'
  sortBy?: TokenSortKey
  order?: 'asc' | 'desc'
  limit?: number
  offset?: number
} = {}): Promise<IndexerToken[]> {
  return (await idxGet<IndexerToken[]>()) ?? []
}

/** 单 ticker 详情 (含 holders / volume / market_cap / deployer / decimal 等) — [DEMO] 桩化. */
export async function getIndexerToken(
  _ticker: string,
  _marketplace: IndexerMarketplace = 'okx',
): Promise<IndexerToken | null> {
  return idxGet<IndexerToken>()
}

/**
 * 触发某 ticker 的详情补全 (演示).
 * [DEMO] 仅保留接口签名, 不涉及真实后端补全流程.
 */
export async function enrichIndexerToken(_ticker: string): Promise<boolean> {
  // [DEMO] 后端接口(演示)已桩化, 不发起任何真实请求.
  return false
}

/**
 * 触发某 ticker 的挂单批量拉取 (演示).
 * [DEMO] 仅保留接口签名, 不涉及真实后端拉取流程.
 *
 * @param maxPages 分页上限参数 (演示, 默认 20)
 */
export async function triggerFullScan(
  _ticker: string,
  _maxPages = 20,
): Promise<{ ok: boolean; count?: number; total?: number } | null> {
  // [DEMO] 后端接口(演示)已桩化, 不发起任何真实请求.
  return null
}

/** Marketplace 显示名 (UI 用) */
export const MARKETPLACE_NAMES: Record<IndexerMarketplace, string> = {
  magiceden: 'Magic Eden',
  unisat: 'UniSat',
  okx: 'OKX',
  ordswap: 'OrdSwap',
  ordinalswallet: 'OrdinalsWallet',
  nostr: 'Nostr P2P',
  'dex-wallet': 'DEMO 钱包',
}
