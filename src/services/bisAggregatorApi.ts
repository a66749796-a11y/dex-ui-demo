/**
 * bisAggregatorApi.ts — 多市场聚合 API (演示)
 *
 * 数据源能力: 聚合 OKX / UniSat / Magic Eden / OrdSwap / OrdinalsWallet /
 *           OrdinalsMarket / GammaIO / Odynals 等多家公开市场的挂单价格.
 *
 * 配置:
 *   VITE_BIS_API_KEY (环境变量) — 演示用占位
 *
 * 不强依赖: 没有 key 时调用方应 fallback 到其他源 (ME / UniSat / 交易所)
 */

// [DEMO] 纯 UI 展示版: 后端接口(演示)已全部桩化, 不发任何真实网络请求.
// isBisEnabled() 恒 false, 读取类函数直接返回空 mock.

/** 是否启用聚合数据源.
 *  [DEMO] 展示版永久返回 false ⇒ 上层走空数据分支, 绝不发真实请求. */
export function isBisEnabled(): boolean {
  return false
}

// [DEMO] 原读取 helper 内含真实网络请求 + 超时 + 解析, 已整体移除.
// 读取类导出函数已在自身内部提前返回空 mock.

// ===== Collection Listings (Ordinals NFT) =====

/** 单条 inscription 在多家市场的价格 (sats) */
export interface BisCollectionListing {
  inscription_id: string
  /** 跨所有市场的最低价 (BIS 自己算的聚合) */
  min_price: number
  /** OKX 价格 (核心需求) */
  okx_price: number | null
  /** Magic Eden 价格 */
  magiceden_price: number | null
  /** UniSat 价格 */
  unisat_price: number | null
  /** OrdSwap 价格 */
  ordswap_price: number | null
  /** OrdinalsWallet 价格 */
  ordinalswallet_price: number | null
  /** GammaIO 价格 */
  gammaio_price: number | null
  /** Odynals 价格 */
  odynals_price: number | null
  /** OrdinalsMarket 价格 */
  ordinalsmarket_price: number | null
  /** Nostr 价格 */
  nostr_price: number | null
  /** 卖家钱包地址 */
  owner_wallet_addr: string
}

/**
 * 拉某个 collection 的多市场挂单 (Ordinals NFT).
 *
 * 排序选项:
 *   - 'min_price' (聚合最低价排序, 推荐)
 *   - 'okx_price' (仅看 OKX 排序)
 *   - 'magiceden_price' / 'unisat_price' / ...
 */
export async function getCollectionListings(opts: {
  collectionSymbol: string
  sortBy?: 'min_price' | 'okx_price' | 'magiceden_price' | 'unisat_price' | 'ordswap_price'
  order?: 'asc' | 'desc'
  offset?: number
  count?: number
}): Promise<BisCollectionListing[]> {
  // 保留入参合法性校验 (纯本地逻辑), 但 [DEMO]: 不再发真实请求, 直接返回空挂单列表.
  if (typeof opts.collectionSymbol !== 'string' || !/^[a-zA-Z0-9_\-.]{1,64}$/.test(opts.collectionSymbol)) {
    return []
  }
  // [DEMO] 后端接口(演示)已桩化, 返回空 mock 让聚合页渲染"暂无挂单".
  return []
}

// ===== BRC-20 Listings =====

/** BRC-20 单条挂单 (一个 transfer 铭文) 的多市场价格 */
export interface BisBrc20Listing {
  inscription_id: string
  /** 转账数量 (BRC-20 amount, 字符串防精度) */
  amount: string
  /** 总价 (sats) — 跨所有市场的最低 */
  min_price: number
  /** 单价 (sats / 单位 BRC-20) — 用户最关心 */
  min_unit_price: number
  /** OKX 总价 / 单价 */
  okx_price: number | null
  okx_unit_price: number | null
  /** Magic Eden */
  magiceden_price: number | null
  magiceden_unit_price: number | null
  /** UniSat */
  unisat_price: number | null
  unisat_unit_price: number | null
  /** OrdinalsWallet */
  ordinalswallet_price: number | null
  ordinalswallet_unit_price: number | null
  /** 卖家地址 */
  owner_wallet_addr: string
}

/**
 * 拉某 BRC-20 ticker 的多市场挂单.
 *
 * 调用方场景:
 *   - 用户想买 ORDI, 看哪家最便宜 → sort_by='min_unit_price', order='asc'
 *   - 用户想看 OKX 上 ORDI 的所有挂单 → sort_by='okx_unit_price', 过滤 okx_price 非 null
 */
export async function getBrc20Listings(opts: {
  ticker: string
  sortBy?: 'min_price' | 'min_unit_price' | 'okx_unit_price' | 'magiceden_unit_price' | 'unisat_unit_price' | 'ordinalswallet_unit_price'
  order?: 'asc' | 'desc'
  offset?: number
  count?: number
}): Promise<BisBrc20Listing[]> {
  // 保留 ticker 合法性校验 (纯本地逻辑), 但 [DEMO]: 不再发真实请求, 返回空挂单列表.
  if (typeof opts.ticker !== 'string' || opts.ticker.length === 0 || opts.ticker.length > 64) return []
  // [DEMO] 后端接口(演示)已桩化, 返回空 mock 让聚合页渲染"暂无挂单".
  return []
}

// ===== BRC-20 Market Info =====

export interface BisBrc20MarketInfo {
  ticker: string
  /** 跨市场最低单价 (sats) */
  min_unit_price: number
  /** 24h 量 (sats) */
  volume_24h: number
  /** 7d 量 */
  volume_7d: number
  /** 全时段量 */
  volume_all: number
  /** 24h 涨跌率 (-1 ~ 1) */
  change_24h: number
  /** 在售挂单数 */
  listing_count: number
  /** 各家市场单独 floor unit price */
  okx_unit_price?: number | null
  magiceden_unit_price?: number | null
  unisat_unit_price?: number | null
  ordinalswallet_unit_price?: number | null
}

/** BRC-20 市场聚合统计 (单 ticker) */
export async function getBrc20MarketInfo(ticker: string): Promise<BisBrc20MarketInfo> {
  // [DEMO] 后端接口(演示)已桩化, 返回类型匹配的空 mock (全 0),
  // 让市场统计页渲染"暂无数据"而非抛未捕获错误.
  const safeTicker = typeof ticker === 'string' && ticker.length > 0 && ticker.length <= 64
    ? ticker.toLowerCase()
    : ''
  return {
    ticker: safeTicker,
    min_unit_price: 0,
    volume_24h: 0,
    volume_7d: 0,
    volume_all: 0,
    change_24h: 0,
    listing_count: 0,
  }
}

// ===== Helper: 把 BIS 挂单转换成统一报价列表 =====

export interface NormalizedQuote {
  marketplace: 'okx' | 'magiceden' | 'unisat' | 'ordinalswallet' | 'ordswap' | 'gammaio' | 'odynals' | 'ordinalsmarket' | 'nostr'
  marketplaceName: string
  price: number       // 总价 sats
  unitPrice?: number  // 单价 (BRC-20 才有)
  inscriptionId: string
  ownerAddr: string
  /** 各家市场详情页链接 */
  detailUrl: string
}

const MP_LINKS: Record<NormalizedQuote['marketplace'], (id: string, ticker?: string) => string> = {
  okx: (id) => `https://www.okx.com/web3/marketplace/ordinals/inscription/${id}`,
  magiceden: (id) => `https://magiceden.io/ordinals/item-details/${id}`,
  unisat: (id, ticker) => ticker
    ? `https://unisat.io/market/brc20?tick=${ticker.toLowerCase()}`
    : `https://unisat.io/inscription/${id}`,
  ordswap: (id) => `https://ordswap.io/inscription/${id}`,
  ordinalswallet: (id) => `https://ordinalswallet.com/inscription/${id}`,
  gammaio: (id) => `https://gamma.io/ordinals/${id}`,
  odynals: (id) => `https://odynals.com/inscription/${id}`,
  ordinalsmarket: (id) => `https://ordinals.market/inscription/${id}`,
  nostr: (id) => `https://ordinals.com/inscription/${id}`,
}

const MP_NAMES: Record<NormalizedQuote['marketplace'], string> = {
  okx: 'OKX',
  magiceden: 'Magic Eden',
  unisat: 'UniSat',
  ordswap: 'OrdSwap',
  ordinalswallet: 'OrdinalsWallet',
  gammaio: 'GammaIO',
  odynals: 'Odynals',
  ordinalsmarket: 'OrdinalsMarket',
  nostr: 'Nostr',
}

// 修复 (Bug 363-365): 数据源返回字段安全 helpers.
const INSCRIPTION_ID_RE = /^[a-fA-F0-9]{64}i\d{1,4}$/
const BTC_ADDR_RE = /^[a-zA-Z0-9]{14,100}$/
function safeBisPrice(n: any): number {
  // 价格必须 finite + 正数 + 不超过 21M BTC sats. Infinity 防过滤不掉的边缘 bug.
  if (typeof n !== 'number' || !isFinite(n) || n <= 0 || n > 2.1e15) return 0
  return n
}

/**
 * 把单条 Collection Listing 拆成 N 家市场报价 (每家一行).
 * 适合 UI 显示"这个 inscription 在哪几家有卖, 各家什么价".
 */
export function flattenCollectionListing(l: BisCollectionListing): NormalizedQuote[] {
  // 修复 (Bug 363): inscription_id + ownerAddr 严格校验, 防数据源返畸形让 detailUrl 跳错站.
  if (!l || typeof l !== 'object') return []
  if (typeof l.inscription_id !== 'string' || !INSCRIPTION_ID_RE.test(l.inscription_id)) return []
  const ownerAddr = typeof l.owner_wallet_addr === 'string' && BTC_ADDR_RE.test(l.owner_wallet_addr)
    ? l.owner_wallet_addr : ''
  const out: NormalizedQuote[] = []
  const mp: Array<[NormalizedQuote['marketplace'], number | null]> = [
    ['okx', l.okx_price],
    ['magiceden', l.magiceden_price],
    ['unisat', l.unisat_price],
    ['ordswap', l.ordswap_price],
    ['ordinalswallet', l.ordinalswallet_price],
    ['gammaio', l.gammaio_price],
    ['odynals', l.odynals_price],
    ['ordinalsmarket', l.ordinalsmarket_price],
    ['nostr', l.nostr_price],
  ]
  for (const [marketplace, priceRaw] of mp) {
    const price = safeBisPrice(priceRaw)  // 修复 (Bug 364): NaN/Infinity 全转 0 跳过.
    if (price > 0) {
      out.push({
        marketplace,
        marketplaceName: MP_NAMES[marketplace],
        price,
        inscriptionId: l.inscription_id,
        ownerAddr,
        detailUrl: MP_LINKS[marketplace](l.inscription_id),
      })
    }
  }
  out.sort((a, b) => a.price - b.price)
  return out
}

/** 同上, BRC-20 版 (含 unitPrice) */
export function flattenBrc20Listing(l: BisBrc20Listing, ticker: string): NormalizedQuote[] {
  // 修复 (Bug 363): 同 collection 校验 + ticker 限长.
  if (!l || typeof l !== 'object') return []
  if (typeof l.inscription_id !== 'string' || !INSCRIPTION_ID_RE.test(l.inscription_id)) return []
  if (typeof ticker !== 'string' || ticker.length === 0 || ticker.length > 64) return []
  const ownerAddr = typeof l.owner_wallet_addr === 'string' && BTC_ADDR_RE.test(l.owner_wallet_addr)
    ? l.owner_wallet_addr : ''
  const out: NormalizedQuote[] = []
  const mp: Array<[NormalizedQuote['marketplace'], number | null, number | null]> = [
    ['okx', l.okx_price, l.okx_unit_price],
    ['magiceden', l.magiceden_price, l.magiceden_unit_price],
    ['unisat', l.unisat_price, l.unisat_unit_price],
    ['ordinalswallet', l.ordinalswallet_price, l.ordinalswallet_unit_price],
  ]
  for (const [marketplace, priceRaw, unitRaw] of mp) {
    const price = safeBisPrice(priceRaw)
    const unit = unitRaw === null || unitRaw === undefined ? undefined : safeBisPrice(unitRaw)
    if (price > 0) {
      out.push({
        marketplace,
        marketplaceName: MP_NAMES[marketplace],
        price,
        unitPrice: unit && unit > 0 ? unit : undefined,
        inscriptionId: l.inscription_id,
        ownerAddr,
        detailUrl: MP_LINKS[marketplace](l.inscription_id, ticker),
      })
    }
  }
  out.sort((a, b) => (a.unitPrice ?? a.price) - (b.unitPrice ?? b.price))
  return out
}
