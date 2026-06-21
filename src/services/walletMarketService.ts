/**
 * walletMarketService.ts — 钱包市场聚合层 ()
 *
 * 把已有的多个数据源 (nostrOrdex / magicEden / bis / stampchain / runesApi)
 * 收口为一组统一接口, 给 WalletMarketHubPage.vue 使用.
 *
 * 设计原则:
 *   1. **复用不重写**: 全部转调现有 service, 不重新实现请求/解析
 *   2. **降级友好**: 任何下游失败 → 返回 [] / null + 错误说明字符串, 不抛
 *   3. **能力标签准确**:
 *      - 'wallet'   = 钱包内 PSBT 原子成交 (Nostr OpenOrdex / 部分 Magic Eden)
 *      - 'external' = 仅跳第三方网站
 *      - 'soon'     = 协议层即将支持 (Runes )
 *      - 'view'     = 仅展示数据, 当前不支持成交
 *   4. **不夸大**: Runes / Stamps 没有真实钱包内成交时, 显示 'soon' / 'view'
 *
 * 不在本 service 做的事:
 *   - PSBT 构造与签名 — 复用 useNostrOrdexBuy / buildBuyPsbt
 *   - 钱包状态管理 — 由 useWalletStore 统一
 *   - UI 文案 i18n — 由调用方 (page) 处理
 */

// ====================================================================
// 统一类型
// ====================================================================

/** 成交能力 */
export type MarketCapability = 'wallet' | 'external' | 'soon' | 'view'

/** 数据来源 */
export type MarketSource = 'nostr' | 'magiceden' | 'bis' | 'stampchain' | 'runes-stub' | 'dex'

/** 板块 */
export type MarketSection = 'brc20' | 'ordinals' | 'runes' | 'stamps' | 'p2p' | 'mine'

/**
 * 统一的 listing item — 6 个 tab 通用基础结构, 各 tab 可在 meta 字段里加专属信息.
 * 不同来源会填不同的字段.
 */
export interface MarketItem {
  /** 全局唯一 id (用于 v-for key + 详情跳转) */
  id: string
  /** 板块 */
  section: MarketSection
  /** 来源 */
  source: MarketSource
  /** 显示标题 (ticker / collection name / inscription #) */
  title: string
  /** 副标题 (集合名 / ticker 数量 / cpid 等) */
  subtitle?: string
  /** 缩略图 / emoji */
  thumb?: string
  /** 售价 (sats), null = 未挂单 / 仅展示 */
  priceSats: number | null
  /** 单价 (sats/单位), 仅 BRC-20 用 */
  unitPriceSats?: number | null
  /** 数量 (BRC-20 amount / Stamps copies) */
  amount?: string
  /** 成交能力 */
  capability: MarketCapability
  /** 外部跳转 URL (capability=external 时必填) */
  externalUrl?: string
  /** 内部路由 (capability=wallet 时, 例如 /wallet/market/p2p/:eventId) */
  internalRoute?: string
  /** 创建时间 (unix sec, 用于 P2P / Stamps 排序) */
  createdAt?: number
  /** 来源 relay (Nostr 专用) */
  relay?: string
  /** 卖家地址 (短显示) */
  sellerHint?: string
  /** 24h 成交量 sats (BRC-20 排行用) */
  volume24h?: number
  /** 24h 涨跌率 (-1 ~ 1, BRC-20 排行用) */
  change24h?: number
  /** 在售挂单数 */
  listingCount?: number
  /** 各家市场 floor 单价 (BRC-20 排行的多市场对比 chip) */
  marketsBreakdown?: Array<{
    marketplace: 'okx' | 'magiceden' | 'unisat' | 'ordinalswallet'
    name: string
    unitPriceSats: number
  }>
  /** Tab 专属附加 */
  meta?: Record<string, any>
}

/** 业内总览统计 (顶部展示, 各 tab 弹性传槽位) */
export interface MarketOverview {
  /** 统计槽位 (左到右排列, 通常 3 个最佳) */
  stats: Array<{
    label: string
    value: string
  }>
  /** 数据源 (决定右侧 chip 配色): indexer = 演示数据源 (演示数据源), magiceden = ME, fallback = 公开 API/占位 */
  source: 'indexer' | 'magiceden' | 'fallback'
  /** 数据源显示名 (默认按 source 自动推) */
  sourceLabel?: string
}

/** 数据请求结果 (含错误描述, UI 决定显示空态还是错误态) */
export interface MarketResult {
  items: MarketItem[]
  /** 错误信息 (空字符串 = 成功) */
  error: string
  /** 是否启用了该 source (没数据源时 false, UI 提示用户) */
  enabled: boolean
  /** 总数 (仅当下游返回, 用于"还有更多") */
  total?: number
  /** 业内总览 (仅 BRC-20 排行榜返回) */
  overview?: MarketOverview
}

const empty = (error = '', enabled = true): MarketResult => ({ items: [], error, enabled })

// 内部 vol 格式化 (sats → BTC / M / k 自适应), 给 overview stats.value 用
function formatVolSats(sats: number): string {
  if (!sats || sats <= 0) return '—'
  if (sats >= 1e8) return (sats / 1e8).toFixed(2) + ' BTC'
  if (sats >= 1e6) return (sats / 1e6).toFixed(2) + 'M sats'
  if (sats >= 1e3) return (sats / 1e3).toFixed(1) + 'k sats'
  return sats.toLocaleString() + ' sats'
}

// ====================================================================
// P2P (Nostr OpenOrdex) — capability='wallet' (PSBT 原子成交)
// ====================================================================

/**
 * 拉 P2P 挂单 (复用 nostrOrdexApi.fetchOrdexListings).
 *
 * 成交方式: 钱包内 (走 useNostrOrdexBuy → PSBT 三步原子交换 → mempool.space 广播).
 */
export async function fetchP2PListings(opts: {
  limit?: number
  inscriptionId?: string
  timeoutMs?: number
  signal?: AbortSignal
} = {}): Promise<MarketResult> {
  try {
    const { fetchOrdexListings, isNostrEnabled } = await import('./nostrOrdexApi')
    if (!isNostrEnabled()) {
      return empty('Nostr 已通过 .env 关闭', false)
    }
    const events = await fetchOrdexListings({
      limit: opts.limit ?? 50,
      inscriptionId: opts.inscriptionId,
      timeoutMs: opts.timeoutMs ?? 5000,
      signal: opts.signal,
    })
    const items: MarketItem[] = events.map(ev => ({
      id: `nostr-${ev.eventId}`,
      section: 'p2p',
      source: 'nostr',
      title: `Inscription ${ev.inscriptionId.slice(0, 12)}…`,
      subtitle: `${ev.priceSats.toLocaleString()} sats`,
      thumb: '🌐',
      priceSats: ev.priceSats,
      capability: 'wallet',
      internalRoute: `/wallet/market/p2p/${encodeURIComponent(ev.eventId)}`,
      createdAt: ev.createdAt,
      relay: ev.relay,
      sellerHint: ev.sellerPubkey.slice(0, 10),
      meta: {
        inscriptionId: ev.inscriptionId,
        signedPsbt: ev.signedPsbt,
        fullPubkey: ev.sellerPubkey,
      },
    }))
    return { items, error: '', enabled: true, total: items.length }
  } catch (e: any) {
    return empty(e?.message ?? 'Nostr 拉取失败')
  }
}

/**
 * 单条 P2P 详情 — 用于 WalletP2POrderPage 加载.
 */
export async function fetchP2POrderById(eventId: string, timeoutMs = 5000): Promise<{
  item: MarketItem | null
  error: string
}> {
  try {
    const { fetchOrdexEventById } = await import('./nostrOrdexApi')
    const ev = await fetchOrdexEventById({ eventId, timeoutMs })
    if (!ev) return { item: null, error: '未在公共 relay 找到该挂单 (可能已下线)' }
    return {
      item: {
        id: `nostr-${ev.eventId}`,
        section: 'p2p',
        source: 'nostr',
        title: `Inscription ${ev.inscriptionId.slice(0, 12)}…`,
        subtitle: `${ev.priceSats.toLocaleString()} sats`,
        thumb: '🌐',
        priceSats: ev.priceSats,
        capability: 'wallet',
        internalRoute: `/wallet/market/p2p/${encodeURIComponent(ev.eventId)}`,
        createdAt: ev.createdAt,
        relay: ev.relay,
        sellerHint: ev.sellerPubkey.slice(0, 10),
        meta: {
          inscriptionId: ev.inscriptionId,
          signedPsbt: ev.signedPsbt,
          fullPubkey: ev.sellerPubkey,
        },
      },
      error: '',
    }
  } catch (e: any) {
    return { item: null, error: e?.message ?? '加载失败' }
  }
}

// ====================================================================
// Ordinals (Magic Eden) — capability='wallet' 当 ME 提供 buyPsbt, 否则 'external'
// ====================================================================

/**
 * 拉热门 Ordinals 集合 (复用 magicEdenApi.getPopularCollections).
 *
 * 当前 ME 公共 API 频繁限流, 失败时返回空 + 错误描述, 让 UI 显示空态.
 *
 * 成交方式:
 *   - 集合层: 'view' (展示)
 *   - 单 inscription 在 Magic Eden 上有挂单 → 跳详情, 详情页支持 ME 买 PSBT
 */
export async function fetchOrdinalsCollections(opts: {
  limit?: number
  search?: string
  signal?: AbortSignal
} = {}): Promise<MarketResult> {
  try {
    const me = await import('./magicEdenApi')
    let collections
    if (opts.search && opts.search.trim()) {
      collections = await me.searchCollections(opts.search.trim(), opts.limit ?? 20, { signal: opts.signal })
    } else {
      collections = await me.getPopularCollections(opts.limit ?? 20, 0, { signal: opts.signal })
    }
    const items: MarketItem[] = (collections ?? []).map((c: any) => ({
      id: `me-${c.symbol}`,
      section: 'ordinals',
      source: 'magiceden',
      title: c.name ?? c.symbol,
      subtitle: c.floorPrice ? `Floor ${me.formatFloor(c.floorPrice)}` : '集合详情',
      thumb: c.imageURI || '',
      priceSats: c.floorPrice ?? null,
      capability: 'external',
      externalUrl: `https://magiceden.io/ordinals/marketplace/${encodeURIComponent(c.symbol)}`,
      internalRoute: `/listings?type=collection&id=${encodeURIComponent(c.symbol)}`,
      // 排行卡片扩展行: 把 ME 拉到的 vol / 持有人 映到顶层, 复用统一 UI
      volume24h: c.volume24h ?? c.volume ?? undefined,
      listingCount: c.listedCount ?? c.listed ?? undefined,
      meta: {
        symbol: c.symbol,
        supply: c.supply,
        numOwners: c.numOwners,
      },
    }))

    // 业内总览 (Magic Eden 数据源)
    const totalVol = items.reduce((acc, it) => acc + (it.volume24h ?? 0), 0)
    const totalOwners = (collections ?? []).reduce((acc: number, c: any) => acc + (c.numOwners ?? 0), 0)

    return {
      items,
      error: '',
      enabled: true,
      total: items.length,
      overview: items.length === 0 ? undefined : {
        stats: [
          { label: '业内 24h 成交', value: formatVolSats(totalVol) },
          { label: '集合数', value: items.length.toString() },
          { label: '总持有人', value: totalOwners > 0 ? totalOwners.toLocaleString() : '—' },
        ],
        source: 'magiceden',
        sourceLabel: 'Magic Eden · Top 集合',
      },
    }
  } catch (e: any) {
    return empty(e?.message ?? 'Magic Eden 拉取失败 (公共 API 受限)')
  }
}

// ====================================================================
// BRC-20 — 优先演示数据源 (演示数据源), fallback CoinGecko 公开行情
// ====================================================================

/** 热门 BRC-20 ticker (无 key 时的 fallback 卡片) */
export const HOT_BRC20_TICKERS = ['ORDI', 'SATS', 'RATS', 'PIZZA', 'DEMO'] as const

// ──────────────────────────────────────────────────────────────────
// SWR (stale-while-revalidate) 缓存: 铭文市场页"秒开 + 后台刷新"
// ──────────────────────────────────────────────────────────────────
// 用户进 BRC-20 铭文中心 / 热门榜时, 之前每次都全量重拉演示数据源 (200~800ms),
// 切页/返回需重等一次空白. 改为:
//   1) 内存 cache 命中 → 立即返旧数据 (UI 秒渲染), 同时后台刷新
//   2) 内存 miss + localStorage 有 → 立即用 LS 数据 + 后台刷新 (浏览器关了重开仍秒出)
//   3) 全 miss → 走原流程, 拿到结果后存内存 + LS
//   4) 调用方传 onUpdate 回调即可订阅"后台刷新到的新数据", UI 自动覆盖
//
// TTL 策略:
//   - FRESH_TTL_MS (30s): 30 秒内连续访问完全使用 cache, 不发新请求 (防抖动)
//   - STALE_TTL_MS (5min): 内存 cache 5 分钟内"已 stale 但可用", 触发后台刷新
//   - LS_STALE_TTL_MS (24h): localStorage 24 小时内可用 (跨会话秒开), 触发后台刷新
//   - 超过对应 TTL 视作过期, 退到正常 fetch 流
const BRC20_TICKERS_CACHE = new Map<string, { data: MarketResult; ts: number }>()
const FRESH_TTL_MS = 30_000
const STALE_TTL_MS = 5 * 60_000
const LS_STALE_TTL_MS = 24 * 60 * 60_000
const LS_KEY_PREFIX = 'dex.brc20-tickers-cache.v1.'

function brc20CacheKey(opts: { search?: string }): string {
  return (opts.search ?? '').trim().toLowerCase()
}

/** 从 localStorage 加载某个 cache key 的持久化条目 (跨会话). 失败返 null. */
function loadFromLS(cacheKey: string): { data: MarketResult; ts: number } | null {
  try {
    const raw = localStorage.getItem(LS_KEY_PREFIX + cacheKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { data: MarketResult; ts: number }
    // 校验最小结构, 防 corrupt
    if (!parsed || typeof parsed.ts !== 'number' || !parsed.data || !Array.isArray(parsed.data.items)) {
      return null
    }
    return parsed
  } catch { return null }
}

/** 持久化 cache 到 localStorage (失败不抛, quota / disabled 视作正常). */
function saveToLS(cacheKey: string, entry: { data: MarketResult; ts: number }): void {
  try {
    const raw = JSON.stringify(entry)
    // 保护 quota: 单 key 不超 1MB. 500 ticker 大约 200KB, 余量足.
    if (raw.length > 1024 * 1024) return
    localStorage.setItem(LS_KEY_PREFIX + cacheKey, raw)
  } catch { /* quota or disabled */ }
}

/**
 * 拉热门 BRC-20 ticker 概览.
 *
 * 优先级:
 *   0. 演示数据源 (本地 演示数据源 ≈ 10000 token, 每小时刷一次) — 最高优先, 无需 key
 *   1. 演示数据源 (本地 演示数据源) → holders / vol / floor / change
 *   2. CoinGecko 公开行情
 *   3. 默认: 5 个热门 ticker 占位
 *
 * @param opts.onUpdate 后台刷新到新数据时回调 (SWR), 不传则退化为二次进页秒开.
 */
export async function fetchBrc20Tickers(opts: {
  search?: string
  signal?: AbortSignal
  /** SWR 模式: 命中 stale cache 时, 后台刷新到新数据后回调通知 UI 覆盖 */
  onUpdate?: (next: MarketResult) => void
} = {}): Promise<MarketResult> {
  const cacheKey = brc20CacheKey(opts)
  const now = Date.now()

  // 后台刷新公共闭包: 拉新 → 写两层 cache → 回调
  const startBackgroundRefresh = () => {
    fetchBrc20TickersFresh(opts).then(fresh => {
      const entry = { data: fresh, ts: Date.now() }
      BRC20_TICKERS_CACHE.set(cacheKey, entry)
      saveToLS(cacheKey, entry)
      try { opts.onUpdate?.(fresh) } catch { /* noop */ }
    }).catch(err => {
      console.warn('[walletMarketService] SWR background refresh failed:', err)
    })
  }

  // 1) 内存 cache 命中
  const memCached = BRC20_TICKERS_CACHE.get(cacheKey)
  if (memCached) {
    const age = now - memCached.ts
    // FRESH (< 30s): 完全用 cache, 不再请求
    if (age < FRESH_TTL_MS) return memCached.data
    // STALE-WHILE-REVALIDATE (30s ~ 5min): 立即返 cache, 后台刷新
    if (age < STALE_TTL_MS) {
      startBackgroundRefresh()
      return memCached.data
    }
  }

  // 2) 内存 miss → 试 localStorage (跨会话秒出 — 用户关浏览器再打开依然秒)
  const lsCached = loadFromLS(cacheKey)
  if (lsCached && now - lsCached.ts < LS_STALE_TTL_MS) {
    BRC20_TICKERS_CACHE.set(cacheKey, lsCached)        // 提升到内存
    startBackgroundRefresh()
    return lsCached.data
  }

  // 3) MISS / EXPIRED: 同步 fetch + 写两层 cache
  const fresh = await fetchBrc20TickersFresh(opts)
  const entry = { data: fresh, ts: Date.now() }
  BRC20_TICKERS_CACHE.set(cacheKey, entry)
  saveToLS(cacheKey, entry)
  return fresh
}

/** 内部: 真实发请求拉数据 (无缓存逻辑, fetchBrc20Tickers 调用) */
async function fetchBrc20TickersFresh(opts: {
  search?: string
  signal?: AbortSignal
}): Promise<MarketResult> {
  try {
    // === 0. 演示数据源优先 (演示数据源) ===
    try {
      const si = await import('./selfIndexerApi')
      if (si.isSelfIndexerEnabled()) {
        // 排序字段: 优先 btc_volume_total (OKX 不返 24h, 累计成交量是"热门"最稳代理).
        // 之前用 btc_volume_24h, OKX 该字段全 null, NULLS LAST 后排序退化成 id asc → 前几条
        // 全是冷门 token (𝛑/pizza/𐊶 等), 用户看不到 ORDI/SATS/RATS 等真热门 → 改 total.
        const tokens = await si.getIndexerTokens({
          marketplace: 'okx',
          kind: 'brc20',
          sortBy: 'btc_volume_total',
          order: 'desc',
          limit: 500,                          // 同步 聚合刷新配置
        })
        let filtered = tokens
        const q = opts.search?.trim().toLowerCase()
        if (q) filtered = tokens.filter(t => t.ticker_lower.includes(q) || t.ticker.toLowerCase().includes(q))

        if (filtered.length > 0) {
          const items: MarketItem[] = filtered.map(t => {
            // 保留原大小写 ticker (OKX 上 'DEMO' / 'ordi' / 'SATS' 等混合形式)
            const display = t.ticker
            const routeKey = t.ticker.toUpperCase()      // 路由 / id 用大写无关
            // 保留 floor 浮点 sats (SATS / RATS 等 sub-sats 代币优运)
            const unitPriceSats = t.floor_price_sats != null && t.floor_price_sats > 0
              ? t.floor_price_sats
              : null
            // 成交量 sats: 公开数据源不返 24h 字段 (永远 null), fallback 累计成交量.
            // 累计 vol > 24h vol 但仍可作"热度"代理, 总比显示 0 sats 强 (用户误以为没成交).
            const volBtc = t.btc_volume_24h ?? t.btc_volume_total ?? 0
            const volSats = volBtc > 0 ? Math.round(volBtc * 1e8) : 0
            // change: 24h 没有就 0 (UI 显 +0.00%), 等后端有数据再覆盖
            const change = t.price_change_24h ?? 0
            return {
              id: `idx-${routeKey}`,
              section: 'brc20',
              source: 'dex',
              title: display,
              // subtitle: 持币地址数 + 总交易笔数 (24h 没数据时退到累计)
              subtitle: `${(t.holders ?? 0).toLocaleString()} 持有 · ${(t.transactions_24h ?? t.transactions_total ?? 0).toLocaleString()} 笔`,
              thumb: t.icon_url ?? '🪙',
              priceSats: null,
              unitPriceSats,
              capability: 'view',
              internalRoute: `/brc20/token/${encodeURIComponent(routeKey)}`,
              volume24h: volSats,
              change24h: change,
              listingCount: 0,                                     // 无对应字段, 详情页拉
              marketsBreakdown: unitPriceSats != null
                ? [{ marketplace: 'okx', name: 'OKX', unitPriceSats }]
                : [],
              meta: {
                indexerToken: t,
                holders: t.holders,
                transactions24h: t.transactions_24h,
                marketCap: t.usd_market_cap,
                deployedTime: t.deployed_time,
              },
            }
          })

          const totalVol = filtered.reduce((s, t) => s + Math.round(((t.btc_volume_24h ?? t.btc_volume_total ?? 0)) * 1e8), 0)
          const totalHolders = filtered.reduce((s, t) => s + (t.holders ?? 0), 0)
          return {
            items,
            error: '',
            enabled: true,
            total: items.length,
            overview: {
              stats: [
                { label: '24h 成交', value: formatVolSats(totalVol) },
                { label: '累计持有地址', value: totalHolders.toLocaleString() },
                { label: '收录 ticker', value: items.length.toString() + '+' },
              ],
              source: 'indexer',                                   // 演示数据源镜像
              sourceLabel: '演示数据源 · 演示数据源',
            },
          }
        }
      }
    } catch (idxErr) {
      console.warn('[walletMarketService] 数据源 BRC-20 失败, fallback CoinGecko:', idxErr)
    }

    // 候选 ticker 列表: 搜索时只查搜的, 否则全部热门 ticker
    const tickerList = opts.search?.trim()
      ? [opts.search.trim().toUpperCase()]
      : [...HOT_BRC20_TICKERS]

    // === CoinGecko fallback: 公开免 key 拿真实 BRC-20 行情 ===
    // 比硬编码 5 个 ticker 强得多 (含真实 logo / 24h vol / change / 价格)
    if (!opts.search?.trim()) {
      try {
        const { fetchBrc20Markets } = await import('./coinGeckoBrc20Api')
        const cgTokens = await fetchBrc20Markets({ limit: 100, timeoutMs: 8000 })
        if (cgTokens.length > 0) {
          // 估算 BTC/USD 价用于 USD → sats 换算 (从最大 token ORDI 实现, 或用 priceStore)
          const btcUsdEstimate = await getBtcUsdEstimate()

          const items: MarketItem[] = cgTokens.map(tk => {
            const symbol = tk.symbol.toUpperCase()
            // USD floor → sats: tokenUsd / btcUsd * 1e8 (按 1 sat = 1 token 的 BRC-20 习惯, 1 token 的 sats 单价)
            const unitPriceSats = btcUsdEstimate > 0 && tk.current_price > 0
              ? Math.round((tk.current_price / btcUsdEstimate) * 1e8)
              : null
            // 24h vol USD → sats
            const vol24hSats = btcUsdEstimate > 0 && tk.total_volume > 0
              ? Math.round((tk.total_volume / btcUsdEstimate) * 1e8)
              : 0
            return {
              id: `cg-${tk.id}`,
              section: 'brc20',
              source: 'dex',
              title: symbol,
              subtitle: tk.name,
              thumb: tk.image, // CDN URL, 前端按 isImage 判定渲染
              priceSats: null,
              unitPriceSats,
              capability: 'view',
              internalRoute: `/brc20/token/${encodeURIComponent(symbol)}`,
              volume24h: vol24hSats,
              change24h: tk.price_change_percentage_24h !== null
                ? tk.price_change_percentage_24h / 100  // CG 返回百分比, 我们用小数
                : 0,
              listingCount: 0, // CoinGecko 无挂单数概念, 留 0
              meta: {
                cgId: tk.id,
                cgImage: tk.image,
                marketCap: tk.market_cap,
                rank: tk.market_cap_rank,
                circulatingSupply: tk.circulating_supply,
                priceUsd: tk.current_price,
              },
            }
          })

          // 按 24h vol 降序
          items.sort((a, b) => (b.volume24h ?? 0) - (a.volume24h ?? 0))

          const totalVol = items.reduce((s, i) => s + (i.volume24h ?? 0), 0)
          return {
            items,
            error: '',
            enabled: true,
            total: items.length,
            overview: {
              stats: [
                { label: '24h 成交 (CG)', value: formatVolSats(totalVol) },
                { label: 'Token 数', value: items.length.toString() },
                { label: '数据源', value: 'CoinGecko 实时' },
              ],
              source: 'fallback',
              sourceLabel: 'CoinGecko · 免 key 实时行情',
            },
          }
        }
      } catch (cgErr) {
        console.warn('[walletMarketService] CoinGecko BRC-20 fallback 失败:', cgErr)
      }
    }

    // === 3. 最终 fallback: 硬编码 5 个 ticker 占位 ===
    const items: MarketItem[] = tickerList.map(tk => ({
      id: `brc20-${tk}`,
      section: 'brc20',
      source: 'dex',
      title: tk,
      subtitle: '点击查看多市场挂单',
      thumb: '🪙',
      priceSats: null,
      unitPriceSats: null,
      capability: 'view',
      internalRoute: `/brc20/token/${encodeURIComponent(tk)}`,
    }))
    return {
      items,
      error: '',
      enabled: false,
      total: items.length,
      overview: {
        stats: [
          { label: '业内 24h 成交', value: '—' },
          { label: '在售挂单', value: '—' },
          { label: '参与 ticker', value: items.length.toString() },
        ],
        source: 'fallback',
        sourceLabel: '占位数据 · 检查本地 indexer 或 CoinGecko 网络',
      },
    }
  } catch (e: any) {
    return empty(e?.message ?? 'BRC-20 拉取失败')
  }
}

/**
 * 获取 BTC/USD 估值 — 用于 USD → sats 换算.
 * 优先从 priceStore (已运行) 拿; 纯展示版下取不到则返回 0 (不联网).
 */
async function getBtcUsdEstimate(): Promise<number> {
  try {
    // 尝试从 priceStore (App.vue 应该已在 mounted 时启动)
    const { usePriceStore } = await import('@/stores/usePriceStore')
    const ps = usePriceStore()
    const v = ps.prices['bitcoin']?.usd
    if (v && v > 0) return v
  } catch { /* */ }

  // [DEMO] 纯展示版: 不向真实 CoinGecko 请求 BTC/USD, 直接返回 0.
  // 上层 (fetchBrc20Markets) 有 `btcUsdEstimate > 0` guard, 返 0 会让
  // UI 显示空态 / "—" 而非假价格 (也不触发任何真实网络 I/O).
  return 0
}

// ====================================================================
// Stamps / SRC-20 (stampchain.io) — capability='view' (展示, 不承诺成交)
// ====================================================================

/**
 * 拉 Stamps + SRC-20 概览.
 *
 * 当前 DEMO 钱包不支持 Stamps PSBT 成交 (Counterparty 协议路径独立),
 * 仅展示数据, 跳官方详情页查看.
 */
export async function fetchStampsListings(opts: {
  limit?: number
  signal?: AbortSignal
} = {}): Promise<MarketResult> {
  try {
    const sc = await import('./stampchainApi')
    const stamps = await sc.fetchRecentStamps({ limit: opts.limit ?? 20, signal: opts.signal })
    const items: MarketItem[] = stamps.map(s => ({
      id: `stamp-${s.stamp}`,
      section: 'stamps',
      source: 'stampchain',
      title: `Stamp #${s.stamp}`,
      subtitle: `${sc.identLabel(s.ident).name} · ${s.cpid?.slice(0, 8)}…`,
      thumb: s.contentUrl || s.stamp_url || '🎟',
      priceSats: null,
      capability: 'view',
      externalUrl: `https://stampchain.io/stamp/${s.stamp}`,
      internalRoute: `/stamp/${s.stamp}`,
      createdAt: s.block_time ? new Date(s.block_time).getTime() / 1000 : undefined,
      meta: { ident: s.ident, cpid: s.cpid, blockIndex: s.block_index },
    }))
    return { items, error: '', enabled: true, total: items.length }
  } catch (e: any) {
    return empty(e?.message ?? 'stampchain.io 拉取失败')
  }
}

// ====================================================================
// Runes — capability='soon' ( 占位, 不承诺真实成交)
// ====================================================================

/**
 * Runes 占位卡片 — 当前 runesApi 是 stub, 没有真实数据源.
 *
 * UI 显示 4 个能力预告卡 + 跳 /runes 教育页 + 第三方平台外链.
 */
export async function fetchRunesPlaceholder(): Promise<MarketResult> {
  // 不调用 runesService (stub 会 throw NotImplemented)
  // 直接返回前端写死的"即将支持"占位
  const items: MarketItem[] = [
    {
      id: 'runes-etching',
      section: 'runes',
      source: 'runes-stub',
      title: 'Etching · 创建',
      subtitle: 'name / symbol / divisibility / premine',
      thumb: '⚒',
      priceSats: null,
      capability: 'soon',
      internalRoute: '/runes',
    },
    {
      id: 'runes-mint',
      section: 'runes',
      source: 'runes-stub',
      title: 'Mint · 铸造',
      subtitle: '参与 open mint · runestone 编码',
      thumb: '🪙',
      priceSats: null,
      capability: 'soon',
      internalRoute: '/runes',
    },
    {
      id: 'runes-transfer',
      section: 'runes',
      source: 'runes-stub',
      title: 'Transfer · 转账',
      subtitle: 'edicts 数组 · 单笔多 rune',
      thumb: '📤',
      priceSats: null,
      capability: 'soon',
      internalRoute: '/runes',
    },
    {
      id: 'runes-marketplace',
      section: 'runes',
      source: 'runes-stub',
      title: 'Marketplace · 市场',
      subtitle: '钱包内成交 ( 后)',
      thumb: '💱',
      priceSats: null,
      capability: 'soon',
      internalRoute: '/runes',
    },
  ]
  return { items, error: '', enabled: true, total: items.length }
}

// ====================================================================
// 我的挂单 (Mine) — 当前: 空态 + 后续接入真实数据的 hook
// ====================================================================

/**
 * 我的挂单 — 三源聚合 (本地 localStorage, 不联网):
 *   1. nostrLocalHistory.listPublished()  我发的 P2P 挂单 (capability='wallet')
 *   2. nostrLocalHistory.listFavorited() 我收藏的他人挂单 (capability='wallet')
 *   3. usePendingTxs (type=buy/list) 进行中的链上交易 (capability='view')
 *   4. txHistory.listAll() 历史成交 (capability='view')
 *
 * 全部按 createdAt/timestamp 倒序合并, 可在 UI 用 meta.subType 区分分组图标.
 *
 * 注: address 参数预留 — 后续如需联网拉钱包地址名下的 Magic Eden 挂单, 用此参数.
 */
export async function fetchMyListings(_address: string): Promise<MarketResult> {
  try {
    const items: MarketItem[] = []

    // === 1. Nostr 本地: 我发布的 + 收藏的 ===
    try {
      const nh = await import('./nostrLocalHistory')
      for (const e of nh.listAll()) {
        const isPublished = e.type === 'published'
        items.push({
          id: `mine-nostr-${e.eventId}`,
          section: 'mine',
          source: 'nostr',
          title: isPublished ? `🟢 ${e.ticker ?? 'Inscription'}` : `⭐ ${e.ticker ?? 'Inscription'}`,
          subtitle: `${isPublished ? '我发布的' : '收藏'} · ${e.priceSats.toLocaleString()} sats${e.amount ? ` · ${e.amount}` : ''}`,
          thumb: isPublished ? '🟢' : '⭐',
          priceSats: e.priceSats,
          capability: 'wallet',
          internalRoute: `/wallet/market/p2p/${encodeURIComponent(e.eventId)}`,
          createdAt: Math.floor(e.createdAt / 1000),
          meta: {
            subType: isPublished ? 'published' : 'favorited',
            inscriptionId: e.inscriptionId,
            status: e.status ?? 'unknown',
            relays: e.publishedRelays ?? [],
          },
        })
      }
    } catch (err) {
      console.warn('[walletMarket] nostr history 读取失败:', err)
    }

    // === 2. Pending Txs: 正在 broadcasting/mempool ===
    try {
      const ptMod = await import('../composables/usePendingTxs')
      // usePendingTxs 是 composable, 直接调返回响应式 ref + helpers
      const { pendingTxs } = ptMod.usePendingTxs() as any
      const list = (pendingTxs?.value ?? []) as Array<any>
      for (const tx of list) {
        if (tx.type !== 'buy' && tx.type !== 'list' && tx.type !== 'mint') continue
        if (tx.status === 'confirmed' || tx.status === 'failed') continue
        items.push({
          id: `mine-pending-${tx.txid}`,
          section: 'mine',
          source: 'dex',
          title: `⏳ ${tx.type.toUpperCase()} ${tx.ticker ?? ''}`.trim(),
          subtitle: `Pending · ${tx.totalSats ? tx.totalSats.toLocaleString() + ' sats' : tx.amount ?? ''} · ${tx.status ?? 'mempool'}`,
          thumb: '⏳',
          priceSats: tx.totalSats ?? null,
          capability: 'view',
          internalRoute: `/tx/${tx.txid}`,
          createdAt: Math.floor(tx.timestamp / 1000),
          meta: { subType: 'pending', txid: tx.txid, txStatus: tx.status, txType: tx.type },
        })
      }
    } catch (err) {
      console.warn('[walletMarket] pendingTxs 读取失败:', err)
    }

    // === 3. txHistory: 已确认的相关交易 ===
    try {
      const th = await import('./txHistory')
      const records = th.listAll().slice(0, 30)
      for (const r of records) {
        // 只展示与"市场行为"相关的: inscription-send / inscribe-mint / inscribe-transfer / brc20-send
        if (
          r.kind !== 'inscription-send' &&
          r.kind !== 'inscribe-mint' &&
          r.kind !== 'inscribe-transfer' &&
          r.kind !== 'brc20-send'
        ) continue
        // 已被 pendingTxs 列出的不重复显示
        if (items.some(i => i.meta?.txid === r.txid)) continue
        items.push({
          id: `mine-tx-${r.txid}`,
          section: 'mine',
          source: 'dex',
          title: `✅ ${r.kind}`,
          subtitle: `${r.status} · ${(r as any).ticker ?? ''} ${(r as any).amount ?? ''}`.trim(),
          thumb: '✅',
          priceSats: null,
          capability: 'view',
          internalRoute: `/tx/${r.txid}`,
          createdAt: Math.floor(r.timestamp / 1000),
          meta: { subType: 'history', txid: r.txid, kind: r.kind, status: r.status },
        })
      }
    } catch (err) {
      console.warn('[walletMarket] txHistory 读取失败:', err)
    }

    // 倒序合并 (最新的在前)
    items.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))

    return { items, error: '', enabled: true, total: items.length }
  } catch (e: any) {
    return empty(e?.message ?? '我的挂单加载失败')
  }
}

// ====================================================================
// Capability 文案 helper (UI 用)
// ====================================================================

/**
 * 给 capability 提供准确的中文标签 (UI 渲染用).
 * 注: 不在 service 内做 i18n, 由调用方决定语言.
 */
export const CAPABILITY_LABELS_ZH: Record<MarketCapability, { text: string; color: string }> = {
  wallet:   { text: '钱包内购买', color: '#4caf50' },
  external: { text: '外部成交',   color: '#64b5f6' },
  soon:     { text: '即将支持',   color: '#ffa726' },
  view:     { text: '查看详情',   color: '#9e9e9e' },
}

export const CAPABILITY_LABELS_EN: Record<MarketCapability, { text: string; color: string }> = {
  wallet:   { text: 'Wallet Buy',  color: '#4caf50' },
  external: { text: 'External',    color: '#64b5f6' },
  soon:     { text: 'Coming Soon', color: '#ffa726' },
  view:     { text: 'View Detail', color: '#9e9e9e' },
}

// ====================================================================
// 全部 section 拉取 helper (Hub 首屏用)
// ====================================================================

/**
 * 一次拉取所有 section 的"摘要" (每个 section 取 5 条左右).
 * Hub 默认 BRC-20 tab 时不必全拉, 但有些 UI 想首页显示全景就用这个.
 *
 * 当前未在 Hub 用到, 留给后续"全部" tab.
 */
export async function fetchAllSectionsSummary(): Promise<Record<MarketSection, MarketResult>> {
  const [p2p, ordinals, brc20, stamps, runes, mine] = await Promise.all([
    fetchP2PListings({ limit: 5 }),
    fetchOrdinalsCollections({ limit: 5 }),
    fetchBrc20Tickers({}),
    fetchStampsListings({ limit: 5 }),
    fetchRunesPlaceholder(),
    fetchMyListings(''),
  ])
  return { p2p, ordinals, brc20, stamps, runes, mine }
}
