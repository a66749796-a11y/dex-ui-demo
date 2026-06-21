/**
 * marketAggregator.ts — 铭文多市场比价聚合 (P1)
 *
 * 目标: 用户搜某 collection / ticker 时, 同时拉取多家市场 floor 价格,
 *       帮助用户找到最便宜的入手渠道.
 *
 * 当前覆盖:
 *   - Magic Eden (collection symbol → floorPrice / volume)
 *   - 交易所 (BRC-20 ticker → floor_price_sats / volume_24h_btc)
 *   - UniSat 公开市场 API (BRC-20 ticker → floor_price_sats, 公开 endpoint)
 *
 * 不调用 OKX 私有 API (OKX 钱包独家功能, 走 ME + UniSat + 交易所).
 *
 * 调用方:
 *   - InscriptionMarketPage / MarketComparePage: 显示 N 家市场对比
 *   - BtcWalletPage 铭文 Tab 卡片: 取价格最低的家显示
 */

export type MarketSource = 'magic-eden' | 'unisat' | 'dex-orderbook' | 'dex-dex' | 'bis-aggregator' | 'okx' | 'ordswap' | 'ordinalswallet'

export interface MarketQuote {
  source: MarketSource
  /** 显示名 (UI 用) */
  sourceName: string
  /** 直接成交链接 (可选, 没有则走默认市场页) */
  marketUrl?: string
  /** 地板价 (sats / 枚 — BRC-20 / sats / inscription — Ordinals NFT) */
  floorPriceSats: number
  /** 24h 成交量 (BTC 单位字符串, 可选) */
  volume24hBtc?: string
  /** 24h 涨跌率 (-1 ~ 1, 可选) */
  change24h?: number
  /** 在售挂单数 (可选) */
  listings?: number
  /** 持有人数 (可选) */
  holders?: number
  /** 最后更新时间戳 */
  fetchedAt: number
}

export interface AggregateResult {
  /** ticker / collection symbol (大写) */
  identifier: string
  /** 各家报价 (按 floor 升序) */
  quotes: MarketQuote[]
  /** 价格最低的家 (用户最优入手) */
  bestPrice: MarketQuote | null
  /** 价格最高的家 - 价格最低的家 (如有套利空间, 可显示给用户) */
  spreadSats: number
  /** spread / bestPrice (百分比) */
  spreadPct: number
}

/** Magic Eden 报价 (走 magicEdenApi) */
async function fetchFromMagicEden(symbol: string): Promise<MarketQuote | null> {
  try {
    const me = await import('./magicEdenApi')
    const c = await me.getCollection(symbol)
    if (!c.floorPrice || c.floorPrice <= 0) return null
    return {
      source: 'magic-eden',
      sourceName: 'Magic Eden',
      marketUrl: `https://magiceden.io/ordinals/marketplace/${symbol}`,
      floorPriceSats: c.floorPrice,
      volume24hBtc: c.volume24h ? (c.volume24h / 1e8).toFixed(4) : undefined,
      holders: c.numOwners,
      fetchedAt: Date.now(),
    }
  } catch { return null }
}

/** UniSat 公开 API 报价 (BRC-20 ticker)
 *
 * [DEMO] 纯展示版: 不向真实 UniSat 公开 API 发起任何网络请求, 返回空报价 (null),
 * 上层 aggregator 退到其它源 / 渲染空数据, 不报错.
 */
async function fetchFromUnisat(_ticker: string): Promise<MarketQuote | null> {
  return null
}

/**
 * 交易所市场 — 走演示数据源 (本地演示数据源).
 *
 * 演示数据源已演示数据源的 floor_price_sats / change_24h /
 * volume (queryTokens), 直接读它, 不依赖外部限流 API.
 *
 * fallback: 演示数据源未启用 (未配 VITE_SELF_INDEXER_BASE) → 返 null,
 * 让 marketAggregator 退到 ME / UniSat 路径.
 */
async function fetchFromDexOrderbook(ticker: string): Promise<MarketQuote | null> {
  try {
    const { isSelfIndexerEnabled, getIndexerToken } = await import('./selfIndexerApi')
    if (!isSelfIndexerEnabled()) return null
    const t = await getIndexerToken(ticker, 'okx')
    if (!t || !t.floor_price_sats || t.floor_price_sats <= 0) return null
    return {
      source: 'dex-orderbook',
      sourceName: '聚合数据源',
      marketUrl: `/inscription/list?ticker=${encodeURIComponent(ticker)}`,
      floorPriceSats: t.floor_price_sats,
      volume24hBtc: t.btc_volume_24h != null ? t.btc_volume_24h.toFixed(8) : undefined,
      // 演示数据源 change_24h 已经是 -1~1 比率 (与 floorStore 期望一致)
      change24h: t.price_change_24h ?? undefined,
      listings: (t as any).listings_count ?? undefined,
      holders: t.holders ?? undefined,
      fetchedAt: Date.now(),
    }
  } catch { return null }
}

/**
 * fetchFromDexDex — 读订单簿取 floor 价 (best ask sats, 演示).
 *
 * token 的价格以订单簿为准. 演示数据源没有 DEMO token,
 * 致估值始终 0 → 用户看不到资产法币值.
 *
 * 实现: 通过后端接口(演示)拿 asks.
 * 取 asks[0].price (BTC per token) × 1e8 = sats/token.
 *
 * 失败 / 空订单簿 → 返 null, aggregator 用其他源.
 */
async function fetchFromDexDex(ticker: string): Promise<MarketQuote | null> {
  try {
    const { api } = await import('@/api/backend')
    const pair = `${ticker}/BTC`
    // 同时拉 legacy depth + 订单两侧 (ask=卖 ticker, bid=买 ticker).
    const [d, MatchAsks, MatchBids] = await Promise.all([
      api.getDepth(pair, 5).catch(() => ({ bids: [] as any[], asks: [] as any[] })),
      api.listOrderBookMatch({ sell: ticker, buy: 'BTC', status: 'open', limit: 10 }).catch(() => ({ orders: [] as any[] })),
      api.listOrderBookMatch({ sell: 'BTC', buy: ticker, status: 'open', limit: 10 }).catch(() => ({ orders: [] as any[] })),
    ])
    // legacy depth asks (BTC/token decimal).
    let bestAskBtc: number | null = null
    if (d.asks && d.asks.length > 0) {
      const px = parseFloat(d.asks[0].price)
      if (Number.isFinite(px) && px > 0) bestAskBtc = px
    }
    // 订单 ask: sellAmount(token raw) / buyAmount(BTC sats); price (BTC/token) = buyAmount / sellAmount.
    for (const o of (MatchAsks.orders || [])) {
      const sa = o.sellRemaining ?? o.sellAmount, ba = o.buyAmount
      if (!sa || !ba || sa <= 0) continue
      const px = ba / sa
      if (Number.isFinite(px) && px > 0 && (bestAskBtc === null || px < bestAskBtc)) {
        bestAskBtc = px
      }
    }
    // Bid 兜底: 没人卖时, 用 best bid 当估值参考 (好歹是市场愿付的价).
    let bestBidBtc: number | null = null
    if (d.bids && d.bids.length > 0) {
      const px = parseFloat(d.bids[0].price)
      if (Number.isFinite(px) && px > 0) bestBidBtc = px
    }
    for (const o of (MatchBids.orders || [])) {
      const sa = o.sellAmount, ba = o.buyAmount
      if (!sa || !ba || sa <= 0) continue
      const px = sa / ba // BTC sats / token raw = BTC per token (sellBTC/buyToken)
      if (Number.isFinite(px) && px > 0 && (bestBidBtc === null || px > bestBidBtc)) {
        bestBidBtc = px
      }
    }
    // floor 选 ask 优先; 没 ask 用 bid (注意 bid <= ask, 用 bid 作 floor 是保守估值).
    const floorBtc = bestAskBtc !== null ? bestAskBtc : bestBidBtc
    if (floorBtc === null) return null
    const floorSats = Math.round(floorBtc * 1e8)
    if (floorSats <= 0) return null
    return {
      source: 'dex-dex',
      sourceName: '交易所·订单簿',
      marketUrl: `/trade/${encodeURIComponent(ticker)}`,
      floorPriceSats: floorSats,
      fetchedAt: Date.now(),
    }
  } catch { return null }
}

// (BIS 路径已移除 — 改用演示数据源演示数据源, 不再依赖第三方 key)

/** Hiro Ordinals API (公开免费, 兜底 inscription 元数据) */
async function fetchFromHiro(_ticker: string): Promise<MarketQuote | null> {
  // Hiro 不直接提供 floor 价, 仅提供 inscription 元数据 + 链上事件
  // 留接口位置, 后续可扩展为做集合统计 (从 inscriptions 聚合)
  return null
}

/**
 * 聚合查询: 同时调多家市场, 返回排序结果.
 *
 * 数据源 (并发, 全失败也不报错): Magic Eden 公开 / UniSat / 交易所.
 * 第三方聚合器 (如付费 key 服务) 已移除, 改用演示数据源演示数据源.
 *
 * @param identifier - BRC-20 ticker (大写) 或 ME collection symbol
 * @param opts.sources - 限制数据源 (默认全部)
 */
export async function aggregateQuotes(identifier: string, opts?: {
  sources?: MarketSource[]
  /** 保留参数兼容性 (旧路径已删, 此参数无效果) */
  forceFallback?: boolean
}): Promise<AggregateResult> {
  const id = identifier.toUpperCase()

  const quotes: MarketQuote[] = []

  // 并发拉公开数据源 (ME + UniSat + 交易所 orderbook + DEX 订单簿)
  // 2026-05-16: 'dex-dex' 新增 — 直接读本地后端订单簿, 给 DEMO / SATX 等只在本平台
  // 挂单的 token 提供 floor (OKX/ME 都没收录, 不走本地源它们就永远 0 估值).
  const sources = opts?.sources ?? ['magic-eden', 'unisat', 'dex-orderbook', 'dex-dex']
  const tasks: Array<Promise<MarketQuote | null>> = []
  if (sources.includes('magic-eden')) tasks.push(fetchFromMagicEden(id.toLowerCase()))
  if (sources.includes('unisat')) tasks.push(fetchFromUnisat(id))
  if (sources.includes('dex-orderbook')) tasks.push(fetchFromDexOrderbook(id))
  if (sources.includes('dex-dex')) tasks.push(fetchFromDexDex(id))
  const results = await Promise.allSettled(tasks)
  for (const r of results) {
    if (r.status === 'fulfilled' && r.value) quotes.push(r.value)
  }

  // DEMO 估值用演示数据源,
  // 不再"取多源最便宜" — ME/UniSat 上 wash trade 拖低显示价.
  // 排序逻辑: dex-orderbook (演示数据源) 永远排第一; 同 source 内再按价格升序作 fallback.
  // 这样 best = OKX (有数据时), 否则 ME/UniSat fallback (兼容 OKX 没收录的小 ticker).
  quotes.sort((a, b) => {
    const aOkx = a.source === 'dex-orderbook' ? 0 : 1
    const bOkx = b.source === 'dex-orderbook' ? 0 : 1
    if (aOkx !== bOkx) return aOkx - bOkx
    return a.floorPriceSats - b.floorPriceSats
  })

  const best = quotes[0] ?? null
  const worst = quotes[quotes.length - 1]
  const spreadSats = (best && worst) ? worst.floorPriceSats - best.floorPriceSats : 0
  const spreadPct = best ? (spreadSats / best.floorPriceSats) * 100 : 0

  return {
    identifier: id,
    quotes,
    bestPrice: best,
    spreadSats,
    spreadPct,
  }
}

/**
 * 格式化 floor 价格 (sats → 显示字符串).
 *
 * 例:
 *   28000 → "28,000 sats"
 *   28000 (BRC-20) → "28,000" (单位由调用方加)
 */
export function formatFloor(sats: number): string {
  if (!sats || sats <= 0) return '-'
  return sats.toLocaleString('en-US')
}

/** 格式化 spread 百分比 (用于 UI 提示) */
export function formatSpread(pct: number): string {
  if (!pct || pct < 0.01) return ''
  return `${pct.toFixed(1)}% 差价`
}

// ==========================================================
// 详细挂单查询 — 拿每条 inscription 在多家市场的具体价格
// 用于 InscriptionListingsPage "点击购买" 流程
// ==========================================================

export interface DetailedListing {
  /** Inscription ID */
  inscriptionId: string
  /** 转账数量 (BRC-20 才有) */
  amount?: string
  /** 卖家 */
  ownerAddr: string
  /** 各家市场报价 (按价格升序) */
  markets: Array<{
    marketplace: string  // 'okx' | 'magiceden' | 'unisat' | ...
    marketplaceName: string  // 显示名
    price: number   // 总价 sats
    unitPrice?: number  // 单价 (BRC-20 才有)
    detailUrl: string  // 直接成交链接
    /** 上架时间 (ms timestamp). 用于 "N 分前" 显示 — 通用风格 gap 对齐. */
    listedAt?: number
  }>
  /** 跨市场最低价 (sats) */
  minPrice: number
  /** 跨市场最低单价 (sats) — BRC-20 */
  minUnitPrice?: number
  /** 最早上架时间 (多 market 取最小值) — 用于按"最新"排序. */
  earliestListedAt?: number
}

/**
 * BRC-20 ticker → 多市场具体挂单列表 (按单价升序).
 *
 * 每条挂单包含: inscription_id + 在哪些市场可买 + 各家价格 + 直接成交链接.
 *
 * 数据来源 (4 路并发去重):
 *   0. 演示数据源 演示数据源 (最高优先, 免 key)
 *   1. DEMO 钱包独立挂单 (listOrderBookMatch) — 走 /order/:id 内部成交
 *   2. Nostr OpenOrdex P2P (永远免 key)
 *   3. (聚合器路径已移除, 改用演示数据源)
 *
 * DEMO 钱包挂单优先排在前面 (用户体验最好).
 */
export async function getBrc20DetailedListings(opts: {
  ticker: string
  count?: number
  offset?: number
  sortBy?: 'min_unit_price' | 'okx_unit_price' | 'magiceden_unit_price' | 'unisat_unit_price'
}): Promise<DetailedListing[]> {
  // ==== 0. 演示数据源 (最高优先, 已聚合所有来源) ====
  const selfListings = await fetchSelfIndexerBrc20Listings(opts.ticker, opts.count)

  // ==== 1. DEMO 钱包独立挂单 (优先) ====
  const dexListings = await fetchDexWalletListings(opts.ticker)

  // ==== 1.5 Nostr OpenOrdex P2P 挂单 (永远免 key) ====
  const nostrListings = await fetchNostrListings(opts.ticker)

  // ==== 2. (聚合器路径已移除 — 演示数据源已演示数据源, 不再需要外部 key) ====

  // ==== 3. 合并 + 按单价升序 + 去重 (演示数据源 > DEMO 钱包 > Nostr P2P) ====
  const all = [...selfListings, ...dexListings, ...nostrListings]

  // 去重: 同 inscription_id 保留第一条 (优先级高的先加入)
  const seen = new Set<string>()
  const deduped = all.filter(l => {
    if (seen.has(l.inscriptionId)) return false
    seen.add(l.inscriptionId)
    return true
  })

  deduped.sort((a, b) => {
    const aP = a.minUnitPrice ?? a.minPrice
    const bP = b.minUnitPrice ?? b.minPrice
    if (aP !== bP) return aP - bP
    const rank = (l: DetailedListing) => {
      if (l.markets.some(m => m.marketplace === 'dex-wallet')) return 0
      if (l.markets.some(m => m.marketplace === 'nostr')) return 1
      return 2
    }
    return rank(a) - rank(b)
  })
  return deduped
}

/**
 * 演示数据源的 BRC-20 挂单 (跨所有来源, 最高优先级).
 *
 * 未启用演示数据源 (未配 VITE_SELF_INDEXER_BASE) 时返回 [], 平滑降级.
 */
async function fetchSelfIndexerBrc20Listings(
  ticker: string,
  count?: number,
): Promise<DetailedListing[]> {
  try {
    const si = await import('./selfIndexerApi')
    if (!si.isSelfIndexerEnabled()) return []
    const rows = await si.getIndexerBrc20Listings({ ticker, limit: count ?? 50 })
    // 把同 inscription_id 的多家报价聚合进一条 DetailedListing
    const bucket = new Map<string, DetailedListing>()
    for (const r of rows) {
      const market = {
        marketplace: r.marketplace,
        marketplaceName: si.MARKETPLACE_NAMES[r.marketplace],
        price: r.price_sats,
        unitPrice: r.unit_price_sats ?? undefined,
        detailUrl: r.detail_url ?? '',
        listedAt: r.listed_at || undefined,
      }
      const existing = bucket.get(r.inscription_id)
      if (existing) {
        existing.markets.push(market)
        existing.minPrice = Math.min(existing.minPrice, r.price_sats)
        if (r.unit_price_sats && (!existing.minUnitPrice || r.unit_price_sats < existing.minUnitPrice)) {
          existing.minUnitPrice = r.unit_price_sats
        }
        if (r.listed_at && (!existing.earliestListedAt || r.listed_at < existing.earliestListedAt)) {
          existing.earliestListedAt = r.listed_at
        }
      } else {
        bucket.set(r.inscription_id, {
          inscriptionId: r.inscription_id,
          amount: r.amount ?? undefined,
          ownerAddr: r.owner_addr,
          minPrice: r.price_sats,
          minUnitPrice: r.unit_price_sats ?? undefined,
          markets: [market],
          earliestListedAt: r.listed_at || undefined,
        })
      }
    }
    // 每条内部 markets 按价格升序
    for (const l of bucket.values()) l.markets.sort((a, b) => a.price - b.price)
    return Array.from(bucket.values())
  } catch (e) {
    console.warn('[marketAggregator] self indexer BRC-20 failed:', e)
    return []
  }
}

/**
 * 拉 Nostr OpenOrdex P2P 挂单 (永远免 key).
 *
 * OpenOrdex 协议没有 ticker 概念 (只有 inscription_id), 所以我们拉所有挂单后,
 * 在前端按 inscription metadata 过滤 (需要单独索引或 ticker → inscription 反查表).
 *
 * 当前简化实现: 拉所有 (limit 50) 然后无论 ticker 都返回, 用户看到全部 P2P 挂单.
 * TODO: 后续接 ord indexer 反查 inscription_id → ticker 做精准过滤.
 */
async function fetchNostrListings(_ticker: string): Promise<DetailedListing[]> {
  try {
    const { fetchOrdexListings, isNostrEnabled } = await import('./nostrOrdexApi')
    if (!isNostrEnabled()) return []
    const events = await fetchOrdexListings({ limit: 30, timeoutMs: 4000 })
    const out: DetailedListing[] = []
    for (const ev of events) {
      out.push({
        inscriptionId: ev.inscriptionId,
        amount: '1',
        ownerAddr: ev.sellerPubkey.slice(0, 16),
        minPrice: ev.priceSats,
        minUnitPrice: ev.priceSats,
        markets: [{
          marketplace: 'nostr',
          marketplaceName: '🌐 Nostr P2P',
          price: ev.priceSats,
          unitPrice: ev.priceSats,
          // detailUrl 用 nostr event id 作为标识, 内部可解析回 PSBT
          detailUrl: `/order/nostr/${encodeURIComponent(ev.eventId)}`,
        }],
      })
    }
    return out
  } catch (e) {
    console.warn('[marketAggregator] Nostr OpenOrdex 拉取失败:', e)
    return []
  }
}

/**
 * 拉 DEMO 钱包独立挂单 (走 listOrderBookMatch).
 *
 * 用户的钱包挂单 (演示), 每条:
 *   - contractUrl 即订单 ID (用作 /order/:id 路由)
 *   - sellAmount + buyAmount → 单价 = buyAmount / sellAmount (sats)
 *   - sellRemaining 反映已成交进度
 *
 * 把每条转成 DetailedListing 格式, marketplace='dex-wallet' 单家.
 */
async function fetchDexWalletListings(ticker: string): Promise<DetailedListing[]> {
  try {
    const { api, isBackendEnabled } = await import('../api/backend')
    if (!isBackendEnabled()) return []
    // sellAsset = ticker, buyAsset = 'sat' (后端默认 sat 单位)
    const r = await api.listOrderBookMatch({
      sell: ticker.toUpperCase(),
      buy: 'sat',
      status: 'open',
      limit: 50,
    })
    const out: DetailedListing[] = []
    for (const o of r.orders ?? []) {
      const sellAmt = o.sellAmount
      if (!sellAmt || sellAmt <= 0) continue
      // 单价 (sats per ticker unit) — 注意后端 buyAmount 已是 sats
      const unitPrice = Math.round(o.buyAmount / sellAmt)
      const totalPrice = o.buyAmount
      out.push({
        inscriptionId: o.contractUrl, // 用 contractUrl 作为唯一标识
        amount: String(sellAmt),
        ownerAddr: o.maker ?? '',
        minPrice: totalPrice,
        minUnitPrice: unitPrice,
        markets: [{
          marketplace: 'dex-wallet',
          marketplaceName: 'DEMO 钱包',
          price: totalPrice,
          unitPrice,
          // 走内部路由 /order/:id, ListingsAggregatedPage 检测到此前缀走内部跳转
          detailUrl: `/order/${encodeURIComponent(o.contractUrl)}`,
        }],
      })
    }
    return out
  } catch (e) {
    console.warn('[marketAggregator] DEMO wallet listings failed:', e)
    return []
  }
}

/** Ordinals NFT 集合 → 多市场具体挂单列表 (按价格升序)
 *
 * 数据路径:
 *   0. 演示数据源 (演示数据源, 免 key, 最高优先)
 *   1. (第三方聚合器路径已移除)
 *   2. Magic Eden 免 key fallback → 单 ME 数据 (保证页面不空)
 *
 * 多路并返时按 inscription_id 去重.
 */
export async function getCollectionDetailedListings(opts: {
  collectionSymbol: string
  count?: number
  offset?: number
  sortBy?: 'min_price' | 'okx_price' | 'magiceden_price' | 'unisat_price'
}): Promise<DetailedListing[]> {
  const bucket = new Map<string, DetailedListing>()  // inscription_id → listing

  // ==== Path 0: 演示数据源 (最高优先, 已聚合所有来源, 免 key) ====
  try {
    const si = await import('./selfIndexerApi')
    if (si.isSelfIndexerEnabled()) {
      const rows = await si.getIndexerCollectionListings({
        collectionSymbol: opts.collectionSymbol,
        limit: opts.count ?? 50,
        offset: opts.offset ?? 0,
      })
      for (const r of rows) {
        const existing = bucket.get(r.inscription_id)
        const market = {
          marketplace: r.marketplace,
          marketplaceName: si.MARKETPLACE_NAMES[r.marketplace],
          price: r.price_sats,
          unitPrice: r.unit_price_sats ?? undefined,
          detailUrl: r.detail_url ?? '',
        }
        if (existing) {
          existing.markets.push(market)
          existing.minPrice = Math.min(existing.minPrice, r.price_sats)
        } else {
          bucket.set(r.inscription_id, {
            inscriptionId: r.inscription_id,
            ownerAddr: r.owner_addr,
            minPrice: r.price_sats,
            markets: [market],
          })
        }
      }
    }
  } catch (e) {
    console.warn('[marketAggregator] self indexer failed:', e)
  }

  // ==== Path 1: (第三方聚合器路径已移除 — 演示数据源已演示数据源) ====

  // ==== Path 2: Magic Eden 免 key fallback (永远执行, 补全 ME 侧数据) ====
  try {
    const me = await import('./magicEdenApi')
    const page = await me.getCollectionListings(opts.collectionSymbol, {
      limit: opts.count ?? 50,
      offset: opts.offset ?? 0,
      sortBy: 'priceAsc',
    })
    for (const t of (page?.tokens ?? [])) {
      if (!t.id || !t.listedPrice) continue
      const existing = bucket.get(t.id)
      if (existing) {
        // 如果上游已给出此条, 且 ME market 不在列表里 → 补上
        if (!existing.markets.some(m => m.marketplace === 'magiceden')) {
          existing.markets.push({
            marketplace: 'magiceden',
            marketplaceName: 'Magic Eden',
            price: t.listedPrice,
            detailUrl: `https://magiceden.io/ordinals/item-details/${t.id}`,
          })
          existing.markets.sort((a, b) => a.price - b.price)
          existing.minPrice = Math.min(existing.minPrice, t.listedPrice)
        }
      } else {
        // 上游没数据 → 用 ME 数据新建条目
        bucket.set(t.id, {
          inscriptionId: t.id,
          ownerAddr: t.ownerAddress ?? '',
          minPrice: t.listedPrice,
          markets: [{
            marketplace: 'magiceden',
            marketplaceName: 'Magic Eden',
            price: t.listedPrice,
            detailUrl: `https://magiceden.io/ordinals/item-details/${t.id}`,
          }],
        })
      }
    }
  } catch (e) {
    console.warn('[marketAggregator] ME collection listings fallback failed:', e)
  }

  // 按最低价升序
  return Array.from(bucket.values()).sort((a, b) => a.minPrice - b.minPrice)
}
