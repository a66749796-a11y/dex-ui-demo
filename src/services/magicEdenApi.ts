/**
 * Magic Eden Bitcoin Ordinals API service.
 *
 * 文档: https://docs.magiceden.io/reference/btc/
 *
 * 钱包端调用 Magic Eden REST API, **不依赖交易所**, 完全前端独立.
 *
 * 主要能力:
 *   - 浏览集合 (collections): floor / volume / holders / supply
 *   - 单铭文挂单 (tokens listing) 查询
 *   - 拿购买 PSBT (钱包签名后广播)
 *   - 拿挂单 PSBT (用户挂单时由钱包签)
 *
 * [DEMO BUILD] 纯展示版: 所有真实 Magic Eden 网络 I/O 已移除.
 *   - 读取/查询类函数 → 返回类型匹配的空 mock (空数组 / null / 最小对象),
 *     让上层页面渲染"空数据"而非抛未捕获错误.
 *   - 写入/广播类函数 (购买 PSBT / 提交已签 PSBT) → throw '[DEMO] ... disabled'.
 */

/** 集合 (collection) 概览 */
export interface MeCollection {
  /** symbol (slug, e.g. "bitcoin-frogs") */
  symbol: string
  /** 显示名 */
  name: string
  /** 描述 */
  description?: string
  /** Twitter handle */
  twitterUsername?: string
  /** 官网 */
  website?: string
  /** 集合 logo url */
  imageURI?: string
  /** 总数量 */
  supply: number
  /** 地板价 (sats) */
  floorPrice?: number
  /** 24h 交易量 (sats) */
  volume24h?: number
  /** 全时段交易量 (sats) */
  totalVolume?: number
  /** 持有者数 */
  numOwners?: number
  /** 创建时间 */
  createdAt?: string
}

/** 单铭文挂单 */
export interface MeListing {
  /** Inscription ID */
  id: string
  /** Token number */
  tokenId?: number
  /** 当前售价 (sats) */
  listedPrice?: number
  /** 内容类型 */
  contentType?: string
  /** 内容预览 URL */
  contentURI?: string
  /** 集合 symbol */
  collectionSymbol?: string
  /** 卖家地址 */
  ownerAddress?: string
  /** 挂单时间 */
  listedAt?: string
  /** Sat number */
  sat?: number
  /** Inscription number */
  inscriptionNumber?: number
}

/** 集合在售列表分页 */
export interface MeListingsPage {
  tokens: MeListing[]
  count: number
}

interface MeFetchOpts {
  signal?: AbortSignal
}

/** 拉取集合详情 (含地板价 + 量) */
export function getCollection(symbol: string, _opts?: MeFetchOpts): Promise<MeCollection> {
  // [DEMO] 无网络: 返回最小空集合对象, 上层渲染占位.
  return Promise.resolve({ symbol, name: symbol, supply: 0 })
}

/** 拉取热门集合 (Top by volume) */
export function getPopularCollections(_limit = 20, _offset = 0, _opts?: MeFetchOpts): Promise<MeCollection[]> {
  // [DEMO] 无网络: 空列表.
  return Promise.resolve([])
}

/** 拉取按 24h 涨幅排序的集合 (Top Gainers) */
export function getTrendingCollections(
  _options?: { limit?: number; offset?: number; window?: '1h' | '6h' | '24h' | '7d' } & MeFetchOpts,
): Promise<MeCollection[]> {
  // [DEMO] 无网络: 空列表.
  return Promise.resolve([])
}

/** 集合搜索 (按 name / symbol) */
export function searchCollections(_query: string, _limit = 20, _opts?: MeFetchOpts): Promise<MeCollection[]> {
  // [DEMO] 无网络: 空列表.
  return Promise.resolve([])
}

/** 拉取集合的 floor 历史 (用于 7d/30d 价格图) */
export interface FloorPoint {
  timestamp: number  // unix seconds
  value: number      // floor price (sats)
}
export function getCollectionFloorHistory(
  _symbol: string,
  _options?: { period?: '1d' | '7d' | '30d' | 'all' } & MeFetchOpts,
): Promise<FloorPoint[]> {
  // [DEMO] 无网络: 空历史点列表.
  return Promise.resolve([])
}

/** 拉取集合在售列表 (按价格升序) */
export function getCollectionListings(
  _symbol: string,
  _options?: { limit?: number; offset?: number; sortBy?: 'priceAsc' | 'priceDesc' | 'recent' } & MeFetchOpts,
): Promise<MeListingsPage> {
  // [DEMO] 无网络: 空分页.
  return Promise.resolve({ tokens: [], count: 0 })
}

/** 单铭文挂单 (根据 inscription ID) */
export function getListing(_inscriptionId: string, _opts?: MeFetchOpts): Promise<MeListing | null> {
  // [DEMO] 无网络: null.
  return Promise.resolve(null)
}

/** 拉某地址的挂单列表 (用户自己的) */
export function getOwnerListings(_address: string, _opts?: MeFetchOpts): Promise<MeListing[]> {
  // [DEMO] 无网络: 空列表.
  return Promise.resolve([])
}

/** 集合活动事件 (mint/list/sale/transfer) — Magic Eden activities API */
export type ActivityKind =
  | 'list'         // 上架
  | 'delist'       // 下架
  | 'buying_broadcasted'  // 成交
  | 'mint'         // 铸造
  | 'transfer'     // 转账
  | 'offer_placed' // 出价
  | 'offer_cancelled'

export interface MeActivity {
  /** 事件唯一 id (txid + index) */
  id?: string
  /** 事件类型 */
  kind: ActivityKind
  /** 集合 symbol */
  collectionSymbol?: string
  /** 涉及的 inscription id */
  tokenId?: string
  /** Inscription number */
  tokenInscriptionNumber?: number
  /** 缩略图 */
  tokenImageURI?: string
  /** 价格 (sats) — list/sale 才有 */
  listedPrice?: number
  /** 实际成交价 (sats) — sale */
  salePrice?: number
  /** 卖家地址 */
  seller?: string
  /** 买家地址 */
  buyer?: string
  /** 事件时间 (ISO string) */
  createdAt?: string
  /** TX hash (mempool.space 跳转) */
  txValue?: string
}

/**
 * 拉集合的活动流 (事件流)
 * @param symbol 集合 symbol
 * @param kind   过滤事件类型 (可选, 不传 = 所有)
 * @param limit  默认 50
 */
export function getCollectionActivities(
  _symbol: string,
  _options?: MeFetchOpts & { kind?: ActivityKind; limit?: number; offset?: number },
): Promise<MeActivity[]> {
  // [DEMO] 无网络: 空事件流.
  return Promise.resolve([])
}

/** Holder 信息 (来源: ME API or 从 activities 推断) */
export interface MeHolder {
  /** 持有地址 */
  address: string
  /** 持有数量 */
  count: number
  /** 占总量百分比 */
  percentage?: number
}

/**
 * 拉集合 holder 分布
 *
 * 真实版优先调 ME holders endpoint, 失败时从最近 sales 推断 top buyers.
 * [DEMO] 无网络: 直接返回空分布.
 */
export function getCollectionHolders(
  _symbol: string,
  _opts?: MeFetchOpts,
): Promise<MeHolder[]> {
  // [DEMO] 无网络: 空 holder 分布.
  return Promise.resolve([])
}

/**
 * 获取购买 PSBT — 用户付款 + 卖家收款的部分签名 PSBT.
 * 钱包侧用 walletService.signPsbtBase64 完整签名后广播.
 */
export interface BuyPsbtRequest {
  inscriptionId: string
  buyerAddress: string
  /** Buyer 出价 (sats) — 通常等于 listedPrice */
  price: number
  /** Buyer 接收 inscription 的地址 (P2TR) */
  buyerReceivingAddress?: string
  /** Buyer 找零地址 */
  buyerChangeAddress?: string
  feeRate?: number
}

export interface BuyPsbtResponse {
  /** 部分签名的 PSBT (base64) — 卖家已签 input 0, buyer 需签其他 inputs */
  psbt: string
  /** 总成本 (含 fee + price) */
  totalCost: number
}

export function getBuyPsbt(_req: BuyPsbtRequest, _opts?: MeFetchOpts): Promise<BuyPsbtResponse> {
  // [DEMO] 写入/花钱关键路径: 纯展示版禁用购买 PSBT 获取.
  return Promise.reject(new Error('[DEMO] magic-eden buy PSBT disabled (mock-only build)'))
}

/** 提交已签名 buy PSBT 到 Magic Eden 广播 */
export function submitSignedBuyPsbt(_signedPsbt: string, _opts?: MeFetchOpts): Promise<{ txid: string }> {
  // [DEMO] 写入/广播关键路径: 纯展示版绝不向真实 Magic Eden 广播 PSBT.
  return Promise.reject(new Error('[DEMO] magic-eden broadcast disabled (mock-only build)'))
}

/** 格式化集合 floor 价格 (sats → BTC + sats 双显示) */
export function formatFloor(sats?: number): string {
  // 修复 (Bug 345): NaN/Infinity 防御.
  if (typeof sats !== 'number' || !isFinite(sats) || sats <= 0) return '—'
  if (sats >= 1e8) return `${(sats / 1e8).toFixed(4)} BTC`
  return `${sats.toLocaleString()} sats`
}
