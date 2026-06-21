import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

/**
 * 实时价格订阅 store (demo: mock-only, 不连任何真实价格源).
 * [SAFETY-SCRUBBED] 原实现直连 CoinGecko / Coinbase / frankfurter 公共 API 拉实时价格.
 * demo 版断掉全部真实网络请求, fetch 函数返回确定性假价格, 保留全部导出签名与 UI 行为.
 *
 * 用法:
 *   const ps = usePriceStore()
 *   ps.start()                          // 启动 30s 轮询 (App.vue onMounted)
 *   ps.byId('bitcoin').usd              // 获取 BTC 美元价 (假值)
 *   ps.byId('bitcoin').change24h        // 24h 涨跌 (假值)
 */

export interface PriceInfo {
  usd: number
  cny: number
  change24h: number   // 百分比, 例: 2.45 / -1.23
  lastUpdated: number // ms timestamp
  /** v3.2: 完整 fiat 价格映射 (key 小写, 例 'eur'/'jpy'). 兼容保留 usd/cny 作为快捷字段 */
  prices: Record<string, number>
}

/**
 * v3.2 → v4 (修计价): 与 useDisplayCurrencyStore 对齐 40 法币 (lowercase).
 *
 * CoinGecko `/simple/supported_vs_currencies` 实际支持的主要 fiat;
 * 对于 CoinGecko 不支持的 code (如极个别小语种), 拉下来时 `item[code]` 是 undefined,
 * 会被下方 `typeof item[code] === 'number'` 检查过滤掉, 不会写入 priceMap;
 * useFiat 层再做"无汇率 → ≈$USD" 降级, 避免错误符号误导用户.
 */
export const SUPPORTED_FIAT_VS = [
  // 主流 6
  'usd', 'cny', 'jpy', 'eur', 'gbp', 'hkd',
  // 亚太 13
  'krw', 'sgd', 'twd', 'thb', 'idr', 'vnd', 'php', 'myr', 'inr', 'pkr', 'bdt', 'kzt', 'aud',
  // 美洲 4
  'cad', 'brl', 'mxn', 'ars',
  // 欧洲 9
  'chf', 'sek', 'nok', 'dkk', 'pln', 'czk', 'huf', 'rub', 'uah',
  // 中东/非洲 7
  'try', 'aed', 'sar', 'ils', 'zar', 'ngn', 'egp',
  // 大洋洲 1
  'nzd',
] as const

export interface CoinMeta {
  id: string          // CoinGecko id (bitcoin, ethereum, ...)
  symbol: string      // 显示符号 (BTC, ETH, ...)
  chainId: string     // 内部 chain id 映射
}

// CoinGecko 主要币种 (与 chains.ts 对齐)
export const TRACKED_COINS: CoinMeta[] = [
  { id: 'bitcoin',         symbol: 'BTC',   chainId: 'bitcoin' },
  { id: 'ethereum',        symbol: 'ETH',   chainId: 'ethereum' },
  { id: 'binancecoin',     symbol: 'BNB',   chainId: 'bsc' },
  { id: 'solana',          symbol: 'SOL',   chainId: 'solana' },
  { id: 'matic-network',   symbol: 'MATIC', chainId: 'polygon' },
  { id: 'tron',            symbol: 'TRX',   chainId: 'tron' },
  { id: 'arbitrum',        symbol: 'ARB',   chainId: 'arbitrum' },
  { id: 'optimism',        symbol: 'OP',    chainId: 'optimism' },
]

// [SAFETY-SCRUBBED] 原为 CoinGecko / Coinbase 真实公开 API base URL. demo 版置空,
// 下方 fetch 函数已短路为返回确定性假数据, 这些常量仅保留以维持引用不破构建.
const COINGECKO_BASE = '' // [SAFETY-SCRUBBED] was 
const COINBASE_BASE = '' // [SAFETY-SCRUBBED] was https://api.exchange.coinbase.com
const FALLBACK_USD_TO_CNY = 7.2  // 远端 fail 时的最后兜底 (demo: 固定用此值)
const POLL_INTERVAL = 30_000 // 30s
// demo 确定性假价格表 (USD), 供 fetchOnce 短路时填充, 不发任何真实网络请求.
const DEMO_USD_PRICES: Record<string, number> = {
  bitcoin: 65000, ethereum: 3200, binancecoin: 580, solana: 145,
  'matic-network': 0.72, tron: 0.12, arbitrum: 1.1, optimism: 2.4,
}

// === USD → CNY 实时汇率 (frankfurter.app: 欧洲央行汇率, 免费, 无 key, 无 CORS 限制) ===
// 30 分钟刷新一次, fail 则回退到 FALLBACK_USD_TO_CNY.
let cachedUsdToCny = FALLBACK_USD_TO_CNY
let usdToCnyFetchedAt = 0
const USD_TO_CNY_TTL = 30 * 60_000

async function fetchUsdToCny(): Promise<number> {
  // [SAFETY-SCRUBBED] 原实现真 fetch frankfurter.app 拉欧洲央行实时汇率.
  // demo 版断掉真实网络请求, 直接返回固定兜底汇率.
  void usdToCnyFetchedAt; void USD_TO_CNY_TTL
  return cachedUsdToCny || FALLBACK_USD_TO_CNY
}

export const usePriceStore = defineStore('priceStore', () => {
  const prices = ref<Record<string, PriceInfo>>({})
  const lastFetchAt = ref<number>(0)
  const isLoading = ref<boolean>(false)
  const lastError = ref<string | null>(null)
  const enabled = ref<boolean>(true) // 总开关 (设置页可关闭)

  let timer: ReturnType<typeof setInterval> | null = null

  /**
   * 拉取一次最新价格.
   */
  async function fetchOnce() {
    if (!enabled.value) return
    isLoading.value = true
    lastError.value = null

    try {
      // [SAFETY-SCRUBBED] 原实现真 fetch CoinGecko /simple/price 拉实时多法币价格.
      // demo 版断掉真实网络请求, 用确定性假价格表 + 固定汇率合成 PriceInfo.
      void COINGECKO_BASE
      const usdToCny = FALLBACK_USD_TO_CNY
      const now = Date.now()
      const next: Record<string, PriceInfo> = {}
      for (const c of TRACKED_COINS) {
        const usd = DEMO_USD_PRICES[c.id] ?? 0
        if (usd <= 0) continue
        const priceMap: Record<string, number> = {}
        for (const code of SUPPORTED_FIAT_VS) {
          // 仅对 usd/cny 给确定性值, 其余 fiat 用 usd 近似 (UI 展示用, 非真实汇率)
          priceMap[code] = code === 'cny' ? usd * usdToCny : usd
        }
        next[c.id] = {
          usd,
          cny: usd * usdToCny,
          change24h: 0,
          lastUpdated: now,
          prices: priceMap,
        }
      }
      prices.value = { ...prices.value, ...next }
      lastFetchAt.value = now

      // P2 主流交易所对齐: 把这次的价格快照 push 到 sparkline ring buffer.
      // priceStore 30s 一轮, ~10 轮 (5 min) 后 sparkline 就有可用线条.
      // 动态 import 避免循环依赖 (sparklineStore 不应反向依赖 priceStore).
      try {
        const { useTokenSparklineStore } = await import('./useTokenSparklineStore')
        const sparklineStore = useTokenSparklineStore()
        const snap: Record<string, number> = {}
        for (const c of TRACKED_COINS) {
          const info = next[c.id]
          if (info?.cny && info.cny > 0) snap[c.symbol] = info.cny
        }
        if (Object.keys(snap).length > 0) sparklineStore.recordBatch(snap)
      } catch { /* sparkline 失败不影响价格 */ }

      // 触发价格预警检查 (异步 import 避免循环依赖)
      try {
        const { checkAlerts } = await import('../services/priceAlertService')
        const samples = TRACKED_COINS
          .filter(c => next[c.id])
          .map(c => ({
            coinId: c.id,
            symbol: c.symbol,
            usd: next[c.id].usd,
            cny: next[c.id].cny,
            change24h: next[c.id].change24h,
          }))
        if (samples.length) checkAlerts(samples)
      } catch { /* alerts 失败不影响价格 */ }
    } catch (e: any) {
      lastError.value = e?.message ?? '价格拉取失败'
      // eslint-disable-next-line no-console
      console.warn('[priceStore] CoinGecko 失败, 尝试 Coinbase fallback:', e)
      // 失败 fallback 到 Coinbase Exchange (无限流, 无 CF 拦, 主流币 BTC/ETH/SOL).
      // 维持 CoinGecko 上次成功的全币种数据, Coinbase 只覆盖 BTC/ETH/SOL/MATIC.
      try {
        await fetchFromCoinbase()
        lastError.value = null  // fallback 成功清错误
      } catch (e2: any) {
        // eslint-disable-next-line no-console
        console.warn('[priceStore] Coinbase 也失败, 价格保留上次值:', e2)
      }
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Coinbase Exchange fallback: 拉 BTC/ETH/SOL/MATIC 主流币 USD 价格.
   * 无 24h change (Coinbase ticker 不返), 用上次或 0 兜底.
   * USD → CNY 用 FALLBACK_USD_TO_CNY 固定汇率估算.
   */
  async function fetchFromCoinbase() {
    // Coinbase Exchange 支持的主流 (与 TRACKED_COINS symbol 对齐).
    // BNB/TRX/ARB/OP 在 Coinbase Exchange 没有 BTC-USD 风格 ticker, 跳过.
    const supportedSymbols = ['BTC', 'ETH', 'SOL', 'MATIC']
    const now = Date.now()
    const next: Record<string, PriceInfo> = {}
    // [SAFETY-SCRUBBED] 原实现真 fetch Coinbase Exchange ticker 拉 USD 价 (fallback 源).
    // demo 版断掉真实网络请求, 用确定性假价格表合成.
    void COINBASE_BASE
    const usdToCny = await fetchUsdToCny()
    for (const sym of supportedSymbols) {
      const c = TRACKED_COINS.find(x => x.symbol.toUpperCase() === sym)
      if (!c) continue
      const usd = DEMO_USD_PRICES[c.id] ?? 0
      if (usd <= 0) continue
      const prev = prices.value[c.id]
      const cny = usd * usdToCny
      next[c.id] = {
        usd,
        cny,
        change24h: prev?.change24h ?? 0,
        lastUpdated: now,
        prices: { usd, cny },
      }
    }
    if (Object.keys(next).length === 0) {
      throw new Error('Coinbase fallback: 0 prices fetched')
    }
    prices.value = { ...prices.value, ...next }
    lastFetchAt.value = now

    // P2: Coinbase fallback 也 push 到 sparkline (仅 BTC/ETH/SOL/MATIC)
    try {
      const { useTokenSparklineStore } = await import('./useTokenSparklineStore')
      const sparklineStore = useTokenSparklineStore()
      const snap: Record<string, number> = {}
      for (const c of TRACKED_COINS) {
        const info = next[c.id]
        if (info?.cny && info.cny > 0) snap[c.symbol] = info.cny
      }
      if (Object.keys(snap).length > 0) sparklineStore.recordBatch(snap)
    } catch { /* ignore */ }
  }

  /**
   * 启动 30s 轮询. 重复调用安全 (会清旧 timer).
   */
  function start() {
    stop()
    if (!enabled.value) return
    fetchOnce()
    timer = setInterval(fetchOnce, POLL_INTERVAL)
  }

  /**
   * 停止轮询.
   */
  function stop() {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  function setEnabled(v: boolean) {
    enabled.value = v
    if (v) start()
    else stop()
  }

  // === 查询接口 ===

  function byId(coinId: string): PriceInfo | undefined {
    return prices.value[coinId]
  }

  function bySymbol(symbol: string): PriceInfo | undefined {
    const c = TRACKED_COINS.find(x => x.symbol.toUpperCase() === symbol.toUpperCase())
    return c ? prices.value[c.id] : undefined
  }

  function byChainId(chainId: string): PriceInfo | undefined {
    const c = TRACKED_COINS.find(x => x.chainId === chainId)
    return c ? prices.value[c.id] : undefined
  }

  /** 转换 amount (币本位) 为人民币 */
  function toCny(amount: number, coinIdOrSymbol: string): number {
    const p = byId(coinIdOrSymbol) ?? bySymbol(coinIdOrSymbol)
    return p ? amount * p.cny : 0
  }

  /** 转换 amount (币本位) 为美元 */
  function toUsd(amount: number, coinIdOrSymbol: string): number {
    const p = byId(coinIdOrSymbol) ?? bySymbol(coinIdOrSymbol)
    return p ? amount * p.usd : 0
  }

  // ============================================================
  // 7 日 USD 价格历史 (CoinGecko market_chart, 168 个 1H 点).
  // BtcWalletPage 顶部 sparkline / 详情页 7d 走势用. 5min TTL + dedupe.
  // GET /coins/{id}/market_chart?vs_currency=usd&days=7&interval=hourly
  //   resp.prices: [[ts, price], ...]
  // 失败 / 不在 TRACKED_COINS 时返空数组.
  // ============================================================
  const HISTORY_TTL_MS = 5 * 60_000
  const historyMap = ref(new Map<string, { points: number[]; ts: number }>())
  const historyInflight = new Map<string, Promise<number[]>>()

  async function fetchPriceHistory7d(coinIdOrSymbol: string): Promise<number[]> {
    const c = TRACKED_COINS.find(
      x => x.id === coinIdOrSymbol
        || x.symbol.toUpperCase() === coinIdOrSymbol.toUpperCase()
        || x.chainId === coinIdOrSymbol,
    )
    if (!c) return []
    const key = c.id
    const now = Date.now()
    const cached = historyMap.value.get(key)
    if (cached && now - cached.ts < HISTORY_TTL_MS) return cached.points
    const inflight = historyInflight.get(key)
    if (inflight) return inflight
    const p = (async (): Promise<number[]> => {
      try {
        // [SAFETY-SCRUBBED] 原实现真 fetch CoinGecko market_chart 拉 7 日 168 点价格历史.
        // demo 版断掉真实网络请求, 用基价确定性合成一条平滑走势 (UI sparkline 展示用).
        void COINGECKO_BASE
        const base = DEMO_USD_PRICES[c.id] ?? 0
        const points: number[] = []
        if (base > 0) {
          for (let i = 0; i < 168; i++) {
            // 确定性正弦波动 ±3%, 无随机, 不发网络请求
            points.push(base * (1 + 0.03 * Math.sin(i / 12)))
          }
        }
        historyMap.value.set(key, { points, ts: Date.now() })
        historyMap.value = new Map(historyMap.value)
        return points
      } catch (e) {
        console.warn('[usePriceStore.fetchPriceHistory7d]', coinIdOrSymbol, e)
        return []
      } finally {
        historyInflight.delete(key)
      }
    })()
    historyInflight.set(key, p)
    return p
  }

  function getPriceHistory7d(coinIdOrSymbol: string): number[] {
    const c = TRACKED_COINS.find(
      x => x.id === coinIdOrSymbol
        || x.symbol.toUpperCase() === coinIdOrSymbol.toUpperCase()
        || x.chainId === coinIdOrSymbol,
    )
    if (!c) return []
    return historyMap.value.get(c.id)?.points ?? []
  }

  /** v3.2: 通用 fiat 转换 (currency lowercase, 例 'eur'/'jpy'). 找不到时 fallback USD */
  function toFiat(amount: number, coinIdOrSymbol: string, currency: string): number {
    const p = byId(coinIdOrSymbol) ?? bySymbol(coinIdOrSymbol)
    if (!p) return 0
    const code = currency.toLowerCase()
    const rate = p.prices?.[code] ?? p.usd
    return amount * rate
  }

  const lastFetchText = computed(() => {
    if (!lastFetchAt.value) return '尚未刷新'
    const sec = Math.floor((Date.now() - lastFetchAt.value) / 1000)
    if (sec < 5) return '刚刚'
    if (sec < 60) return `${sec} 秒前`
    if (sec < 3600) return `${Math.floor(sec / 60)} 分钟前`
    return `${Math.floor(sec / 3600)} 小时前`
  })

  return {
    // state
    prices,
    isLoading,
    lastError,
    enabled,
    lastFetchAt,
    // computed
    lastFetchText,
    // actions
    start,
    stop,
    fetchOnce,
    setEnabled,
    byId,
    bySymbol,
    byChainId,
    toCny,
    toUsd,
    toFiat,
    fetchPriceHistory7d,
    getPriceHistory7d,
  }
})
