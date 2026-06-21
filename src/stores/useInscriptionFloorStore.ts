import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * useInscriptionFloorStore — 铭文/Ordinals floor 价全局 cache
 *
 * 设计动机:
 *   原 BtcWalletPage.insFloors 只是局部 ref, HomePage / walletProfileStore 看不到.
 *   用户持有的 BRC-20 持仓要计入总资产 → 必须把 floor cache 抽到全局 store.
 *
 *   数据源走 marketAggregator.aggregateQuotes, 并发 ME + UniSat + 自营,
 *   取 bestPrice (最便宜的一家). 这样用户看到的估值是"最保守"的下限 (不虚高).
 *
 * Schema:
 *   floors[ticker] = { sats, change24h, sourceName, fetchedAt }
 *     - sats: 地板价 per unit (sats)
 *     - change24h: 涨跌率 (-1 ~ 1), 缺时 null
 *     - sourceName: 来源 (最便宜的那家)
 *     - fetchedAt: 拉取时间 ms
 *
 * 缓存策略:
 *   - TTL: 5 min (300s). ME / UniSat 公开 API 限流, 不宜太短.
 *   - localStorage 持久化 (1 hour cutoff, 过期直接丢, 避免显示过老数据)
 *   - prefetch 并发上限: 3 (避免拖慢首屏 + 触发限流 429)
 *
 * 用法:
 *   const store = useInscriptionFloorStore()
 *   store.prefetch(['ORDI','SATS','RATS'])   // 后台拉
 *   store.getFloor('ORDI')                    // 同步读 cache, 单位 sats
 *   store.getChange24h('ORDI')                // -0.05 = -5%
 */

export interface FloorEntry {
  ticker: string
  sats: number
  change24h: number | null
  sourceName: string
  fetchedAt: number  // ms
}

const STORAGE_KEY = 'dex.inscriptionFloor.v1'
// [SAFETY-SCRUBBED] 原注释含内部索引器部署细节 (端口/内网拓扑). demo 版数据源已中性化,
// 实际数据走 @/services/* (mock-only). TTL 配 30s setInterval 全表 reload.
const TTL_MS = 30 * 1000             // 30 sec: 实时跟价
const AUTO_REFRESH_MS = 30 * 1000    // 30 sec: 全表自动重拉
const PERSIST_MAX_AGE_MS = 60 * 60 * 1000  // 1h: 超过直接丢 (启动时)
const MAX_CONCURRENCY = 3
const PERSIST_DEBOUNCE_MS = 1000

export const useInscriptionFloorStore = defineStore('inscriptionFloorStore', () => {
  const floors = ref<Record<string, FloorEntry>>({})

  // 启动恢复
  ;(function restore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as Record<string, FloorEntry>
      if (!parsed || typeof parsed !== 'object') return
      const cutoff = Date.now() - PERSIST_MAX_AGE_MS
      const next: Record<string, FloorEntry> = {}
      for (const [k, v] of Object.entries(parsed)) {
        if (v && typeof v.sats === 'number' && v.sats > 0 &&
            typeof v.fetchedAt === 'number' && v.fetchedAt >= cutoff) {
          next[k.toUpperCase()] = { ...v, ticker: k.toUpperCase() }
        }
      }
      floors.value = next
    } catch { /* localStorage 坏 - 重置即可 */ }
  })()

  let saveTimer: ReturnType<typeof setTimeout> | null = null
  function persist() {
    if (saveTimer) return
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(floors.value)) } catch {}
      saveTimer = null
    }, PERSIST_DEBOUNCE_MS)
  }

  /** 同步读: 地板价 (sats per unit). 没拉过或已过期返 0. */
  function getFloor(ticker: string): number {
    const entry = floors.value[ticker.toUpperCase()]
    if (!entry || entry.sats <= 0) return 0
    return entry.sats
  }

  /** 同步读: 24h 涨跌率 (-1 ~ 1), 没拉到返 null. */
  function getChange24h(ticker: string): number | null {
    const entry = floors.value[ticker.toUpperCase()]
    if (!entry) return null
    return entry.change24h
  }

  /** 同步读: 完整 entry (含 sourceName + fetchedAt). */
  function getEntry(ticker: string): FloorEntry | null {
    return floors.value[ticker.toUpperCase()] ?? null
  }

  /** 是否已过期 (需要重拉). */
  function isStale(ticker: string): boolean {
    const entry = floors.value[ticker.toUpperCase()]
    if (!entry) return true
    return Date.now() - entry.fetchedAt > TTL_MS
  }

  /**
   * 拉单个 ticker 的 floor.
   *
   * BRC-20 价格优先 self-indexer 数据源; 有数 → 直接用; 没数才 fallback
   * 走 marketAggregator (ME / UniSat / 自营 orderbook 取最便宜).
   *
   * 失败 / floor<=0 不写 cache. 已有新鲜 cache 时跳过 (幂等).
   */
  async function fetchOne(ticker: string): Promise<void> {
    const key = ticker.toUpperCase()
    if (!isStale(key)) return
    try {
      // === 主路径: self-indexer 数据源 (用户钱包里 BRC-20 估值首选源) ===
      try {
        const { isSelfIndexerEnabled, getIndexerToken } = await import('@/services/selfIndexerApi')
        if (isSelfIndexerEnabled()) {
          const t = await getIndexerToken(key, 'okx')
          if (t && t.floor_price_sats && t.floor_price_sats > 0) {
            floors.value = {
              ...floors.value,
              [key]: {
                ticker: key,
                sats: t.floor_price_sats,
                change24h: typeof t.price_change_24h === 'number' ? t.price_change_24h : null,
                sourceName: 'OKX',
                fetchedAt: Date.now(),
              },
            }
            persist()
            return
          }
        }
      } catch { /* self-indexer 路径失败静默, 走下面 fallback */ }

      // === Fallback: marketAggregator 多源取 best (最便宜) ===
      const { aggregateQuotes } = await import('@/services/marketAggregator')
      const result = await aggregateQuotes(key)
      const best = result.bestPrice
      if (!best || best.floorPriceSats <= 0) return
      floors.value = {
        ...floors.value,
        [key]: {
          ticker: key,
          sats: best.floorPriceSats,
          change24h: typeof best.change24h === 'number' ? best.change24h : null,
          sourceName: best.sourceName,
          fetchedAt: Date.now(),
        },
      }
      persist()
    } catch { /* 单个失败静默 */ }
  }

  /**
   * 批量预拉 (并发 MAX_CONCURRENCY, 去重 + 幂等).
   * 对于已有新鲜 cache 的 ticker 直接跳过 (避免无谓请求).
   * 失败的 ticker 会在下次 prefetch 重试 (TTL 自动失效驱动).
   */
  async function prefetch(tickers: string[]): Promise<void> {
    const queue = Array.from(new Set(tickers.map(t => t.toUpperCase())))
      .filter(t => isStale(t))
    if (queue.length === 0) return

    let cursor = 0
    const worker = async () => {
      while (cursor < queue.length) {
        const i = cursor++
        await fetchOne(queue[i])
      }
    }
    const workers = Array.from(
      { length: Math.min(MAX_CONCURRENCY, queue.length) },
      () => worker(),
    )
    await Promise.all(workers)
  }

  /** 清空 cache (调试用). */
  function clearAll() {
    floors.value = {}
    try { localStorage.removeItem(STORAGE_KEY) } catch {}
  }

  /**
   * loadAllOKX — 一次性从 self-indexer 拉所有 BRC-20 ticker (10000+) 进 cache.
   *
   * 与单调 fetchOne 比, 这条路径一次拿全表, 不漏任何 ticker.
   * 后续任何页面调 getFloor(ticker) 都立刻命中 cache.
   *
   * [SAFETY-SCRUBBED] 原注释含内部索引器端点/反代/端口部署细节, 已移除.
   * demo 版数据源走 @/services/selfIndexerApi (mock-only, 不连真实索引器).
   *
   * 失败/降级: 返 false, cache 保留旧值 (TTL 失效后 prefetch fallback marketAggregator).
   */
  async function loadAllOKX(): Promise<boolean> {
    try {
      const { isSelfIndexerEnabled, getIndexerTokens } = await import('@/services/selfIndexerApi')
      if (!isSelfIndexerEnabled()) return false
      const rows = await getIndexerTokens({
        marketplace: 'okx',
        kind: 'brc20',
        sortBy: 'btc_volume_total',
        order: 'desc',
        limit: 20000,
      })
      if (!rows || rows.length === 0) return false
      const now = Date.now()
      const next: Record<string, FloorEntry> = { ...floors.value }
      let updated = 0
      for (const t of rows) {
        const sats = t.floor_price_sats ?? 0
        if (sats <= 0) continue
        const key = (t.ticker || t.ticker_lower || '').toUpperCase()
        if (!key) continue
        next[key] = {
          ticker: key,
          sats,
          change24h: typeof t.price_change_24h === 'number' ? t.price_change_24h : null,
          sourceName: 'OKX',
          fetchedAt: now,
        }
        updated++
      }
      if (updated > 0) {
        floors.value = next
        persist()
      }
      return true
    } catch (e) {
      console.warn('[floorStore] loadAllOKX failed:', e)
      return false
    }
  }

  /**
   * 启动 30s 定时全表刷新.
   * App.vue onMounted 调用一次, App.vue onUnmounted 调 stopAutoRefresh.
   * 幂等: 重复调用不会启 N 个 timer.
   */
  let autoRefreshTimer: ReturnType<typeof setInterval> | null = null
  function startAutoRefresh() {
    if (autoRefreshTimer) return
    // 立即拉一次, 避免首屏空 cache
    loadAllOKX().catch(() => { /* 静默 */ })
    autoRefreshTimer = setInterval(() => {
      loadAllOKX().catch(() => { /* 静默 */ })
    }, AUTO_REFRESH_MS)
  }
  function stopAutoRefresh() {
    if (autoRefreshTimer) {
      clearInterval(autoRefreshTimer)
      autoRefreshTimer = null
    }
  }

  return {
    floors,
    getFloor,
    getChange24h,
    getEntry,
    isStale,
    fetchOne,
    prefetch,
    loadAllOKX,
    startAutoRefresh,
    stopAutoRefresh,
    clearAll,
  }
})
