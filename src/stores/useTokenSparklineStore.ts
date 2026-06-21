import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * useTokenSparklineStore — 本地累积每个 token 的 24h 价格 ring buffer.
 *
 * 设计动机 (P2 主流交易所对齐):
 *   wallet portfolio 列表的"小绿/红线"需要 24h 价格序列, 但
 *   priceStore 只缓存当前价 + 24h change%, 没有价格历史. 直接外部 API 抓
 *   sparkline 数据 (例 CoinGecko `/coins/markets?sparkline=true`) 限速严格,
 *   还会被国内网络拦, 不可靠.
 *
 *   解法: 依靠现有 priceStore 30s 轮询, 每次 tick 把当前价 push 进 ring buffer.
 *   localStorage 持久化, 启动时恢复. 启动 ~10 个 tick (5 min) 后就有可用线条,
 *   覆盖 24h 后所有点稳定. 完全离线, 0 外部依赖.
 *
 * Schema:
 *   buffer[symbol] = [{ timestamp: unix-seconds, value: cny-price }, ...]
 *
 * 容量:
 *   每个 symbol 最多 192 点 = 96 min @ 30s/点. 这对 sparkline 视觉来说足够 (12+点
 *   就有可信线条), 也避免 localStorage 体积膨胀 (192 × 16 bytes × 20 symbols ≈ 60KB).
 *   过老的点 (超过 24h) 自动淘汰.
 *
 * 调用入口:
 *   - priceStore.fetchOnce 成功后调用 sparklineStore.recordTick(symbol, priceCny)
 *   - 组件读: const points = sparklineStore.get(symbol)
 */

interface SparklinePoint {
  timestamp: number  // unix seconds
  value: number      // CNY price
}

const STORAGE_KEY = 'dex.tokenSparkline.v1'
const MAX_POINTS = 192          // ring buffer capacity per symbol
const MAX_AGE_SEC = 24 * 3600   // 24h cutoff for stale points
const DEDUPE_WINDOW_SEC = 10    // 同 symbol 10s 内重复 tick 跳过 (防 race)
const PERSIST_DEBOUNCE_MS = 1000

export const useTokenSparklineStore = defineStore('tokenSparklineStore', () => {
  /** key=symbol (BTC/ETH/...), value=ring buffer of points */
  const history = ref<Record<string, SparklinePoint[]>>({})

  // 启动时从 localStorage 恢复, 自动淘汰过期点
  ;(function restore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object') return
      const cutoff = Math.floor(Date.now() / 1000) - MAX_AGE_SEC
      const next: Record<string, SparklinePoint[]> = {}
      for (const [sym, pts] of Object.entries(parsed as Record<string, unknown>)) {
        if (!Array.isArray(pts)) continue
        const filtered = (pts as SparklinePoint[])
          .filter(p =>
            p && typeof p.timestamp === 'number' && typeof p.value === 'number' &&
            p.timestamp >= cutoff && p.value > 0,
          )
          .slice(-MAX_POINTS)
        if (filtered.length > 0) next[sym] = filtered
      }
      history.value = next
    } catch {
      // localStorage 损坏/超额 — 静默重置
    }
  })()

  let saveTimer: ReturnType<typeof setTimeout> | null = null
  function persist() {
    if (saveTimer) return
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(history.value))
      } catch {
        // localStorage 满 — 砍掉每个 symbol 的前一半再试一次
        try {
          const trimmed: Record<string, SparklinePoint[]> = {}
          for (const [k, arr] of Object.entries(history.value)) {
            trimmed[k] = arr.slice(-Math.floor(MAX_POINTS / 2))
          }
          history.value = trimmed
          localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed))
        } catch {
          // 仍写不进去 — 放弃 (运行时状态保留, 仅丢持久化)
        }
      }
      saveTimer = null
    }, PERSIST_DEBOUNCE_MS)
  }

  /**
   * 记录一笔价格. priceStore.fetchOnce 成功后对每个币调一次.
   * - 同 symbol 10s 内重复调用跳过 (priceStore 一次 fetchOnce 只触发一遍, 但
   *   多个组件各自手动 fetchOnce 时可能重复)
   * - 价格非有限正数跳过
   */
  function recordTick(symbol: string, priceCny: number) {
    if (!symbol) return
    if (!Number.isFinite(priceCny) || priceCny <= 0) return
    const ts = Math.floor(Date.now() / 1000)
    const arr = history.value[symbol] ?? []
    if (arr.length > 0 && ts - arr[arr.length - 1].timestamp < DEDUPE_WINDOW_SEC) return
    arr.push({ timestamp: ts, value: priceCny })
    // ring buffer 修剪
    while (arr.length > MAX_POINTS) arr.shift()
    history.value = { ...history.value, [symbol]: arr }
    persist()
  }

  /**
   * 一次性记录多个 symbol (priceStore.fetchOnce 后批量调用更高效).
   * Map: symbol → priceCny
   */
  function recordBatch(snapshot: Record<string, number>) {
    const ts = Math.floor(Date.now() / 1000)
    const next = { ...history.value }
    let changed = false
    for (const [symbol, priceCny] of Object.entries(snapshot)) {
      if (!symbol) continue
      if (!Number.isFinite(priceCny) || priceCny <= 0) continue
      const arr = next[symbol] ?? []
      if (arr.length > 0 && ts - arr[arr.length - 1].timestamp < DEDUPE_WINDOW_SEC) continue
      arr.push({ timestamp: ts, value: priceCny })
      while (arr.length > MAX_POINTS) arr.shift()
      next[symbol] = arr
      changed = true
    }
    if (changed) {
      history.value = next
      persist()
    }
  }

  /** 获取某 symbol 的点序列. 返回引用 — 调用方不应修改. */
  function get(symbol: string): SparklinePoint[] {
    return history.value[symbol] ?? []
  }

  /** 清空全部 (调试用). */
  function clearAll() {
    history.value = {}
    try { localStorage.removeItem(STORAGE_KEY) } catch {}
  }

  return {
    history,
    recordTick,
    recordBatch,
    get,
    clearAll,
  }
})
