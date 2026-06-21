/**
 * useTickersStore — 全局 24h 行情快照 store.
 *
 * 解决: 首页 (HomePage) 与 市场页 (MarketsPage) 之前各调各的 API:
 *   - HomePage 用 api.listTickers() (1 步, 真实 24h)
 *   - MarketsPage 用 api.listPairs() + api.getRecentTrades() × 每对 (N 步, 仅最近成交)
 *   字段不同, mock 不同, 切换页面看到不一样的币种列表 — 数据"分开各显示各自的".
 *
 * 现在: 两页都从这个 store 读 tickers[]:
 *   - 同一组 BackendTicker[] (含 base_asset / quote_asset / last_price / change_24h / volume_24h)
 *   - 同一份 mock fallback (后端不可用时显示一致占位)
 *   - 同一个 30s 轮询 timer (refcount, 任一页 mount 启动, 全部卸载停止, 不重复轮询)
 *   - 切到 home 看到的价格 = 切到 markets 看到的价格 (同一秒抓的)
 *
 * 不影响功能:
 *   - 排序 / 收藏 / 过滤 仍是各页 UI 状态 (各自管理)
 *   - 用户在 markets 收藏的交易对, 跳到 home 仍能看到星标 (收藏 store 早就共享了)
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { isBackendEnabled, type BackendTicker } from '../api/backend'

// 删除硬编码假行情. 后端未配时 UI 显示空态, 而不是假价格.
const MOCK_TICKERS: BackendTicker[] = []

// 默认 30s 轮询, 与原 HomePage tickersTimer 节奏一致. 后端 tickers 端点没 WS topic,
// 轮询足够 (24h 数据本来就秒级以上更新). 用户切窗口时 stop, 回来 fetch 新一帧.
const DEFAULT_POLL_INTERVAL_MS = 30_000

// localStorage 持久化 key — PWA 启动瞬间读上次快照秒填列表, 用户看不到空白闪.
// 过期 TTL 2h (行情太老就不显示, 避免严重误导; 2h 足够覆盖日常 PWA 重启场景).
const LS_KEY = 'dex:tickers:snapshot:v1'
const LS_TTL_MS = 2 * 60 * 60 * 1000

function loadPersistedSnapshot(): BackendTicker[] {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return []
    const obj = JSON.parse(raw) as { ts: number; data: BackendTicker[] }
    if (!obj || typeof obj.ts !== 'number' || !Array.isArray(obj.data)) return []
    if (Date.now() - obj.ts > LS_TTL_MS) return []
    return obj.data
  } catch {
    return []
  }
}

function persistSnapshot(data: BackendTicker[]): void {
  try {
    if (!data.length) return
    localStorage.setItem(LS_KEY, JSON.stringify({ ts: Date.now(), data }))
  } catch {
    // localStorage 满 / 禁用 / 无痕模式 → 静默忽略
  }
}

export const useTickersStore = defineStore('tickers', () => {
  /** 当前快照 (后端数据 或 mock). 任意时刻非 null, 但可能空数组 (后端配置但返回 0 条).
   *  初始化策略 (修 v8): 优先读 localStorage 上次快照, 让 PWA 启动瞬间列表就满. */
  const persisted = loadPersistedSnapshot()
  const tickers = ref<BackendTicker[]>(
    persisted.length ? persisted
      : (isBackendEnabled() ? [] : [...MOCK_TICKERS])
  )
  const loading = ref(false)
  const error = ref('')
  /** 上次成功抓取时间 (ms), 0 = 从未. UI 可显示 "X 秒前". */
  const lastFetch = ref(0)

  /** 轮询 ref-count: 多个 page (home + markets) 同时 start. [DEMO] 不再起 timer. */
  let pollRefCount = 0
  let pollIntervalMs = DEFAULT_POLL_INTERVAL_MS

  /**
   * 拉一次行情. 失败时保留上一帧 (不清空), 避免页面闪空白.
   * 后端未配置 (本地 dev 无 VITE_API_BASE) 时填 mock 占位.
   */
  // 逐个链上 swap 合约读 wasm 状态算行情, 价用合约自算的 dealPrice.
  // 不走后端聚合 (避免测试种子假行情). wasm 未注入/链上无合约 -> 诚实空数组.
  const NAME_MAP: Record<string, string> = { dex: 'DEMO', sats: 'SATS', ordi: 'ORDI', rats: 'RATS', ordx: 'ORDX', pizza: 'PIZZA' }
  const normName = (x: string): string => NAME_MAP[x.toLowerCase()] || x.toUpperCase()

  async function fetchTickersFromChain(): Promise<BackendTicker[]> {
    // [DEMO] 原实现通过 window.dex wasm 钱包桥 (getDeployedContracts /
    // getDeployedContractStatus) 读链上 swap 合约状态算实时行情. demo 版断掉该读取路径,
    // 返回确定性占位行情 (mock-only), 不触碰任何链上合约/网络.
    void normName
    return [
      {
        symbol: 'DEMO/BTC',
        base_asset: 'DEMO',
        quote_asset: 'BTC',
        last_price: '0.2820',
        change_24h: '0',
        volume_24h: '0',
      } as BackendTicker,
    ]
  }

  async function fetch(): Promise<void> {
    error.value = ''
    if (loading.value) return // 已在请求, 防并发重复
    loading.value = true
    try {
      tickers.value = await fetchTickersFromChain()
      lastFetch.value = Date.now()
      persistSnapshot(tickers.value)
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      console.warn('[useTickersStore] chain fetch failed:', e)
    } finally {
      loading.value = false
    }
  }

  /**
   * 启动轮询. 任意页 mount 时调一次 (refcount++), unmount 时 stop (refcount--).
   * 多页同时 start 只起一个 timer; 全部 stop 才真正停掉.
   *
   * @param intervalMs 轮询间隔 (ms), 默认 30000. 多页传不同值时取最小值 (取最频繁).
   */
  function start(intervalMs: number = DEFAULT_POLL_INTERVAL_MS): void {
    // [DEMO] 真实轮询已禁用: 不启动 setInterval, 不发任何网络请求.
    // 仅在首次 mount 时填一帧确定性 mock 行情, 之后不再刷新.
    pollRefCount++
    if (intervalMs < pollIntervalMs) pollIntervalMs = intervalMs
    void fetch() // fetch() 现为 mock-only, 无真实 I/O
    // 不创建 pollTimer / setInterval — demo 版无后台轮询.
  }

  /** 停止轮询 (refcount-- → 0 时重置). [DEMO] 无真实 timer 可清. */
  function stop(): void {
    pollRefCount = Math.max(0, pollRefCount - 1)
    if (pollRefCount === 0) {
      pollIntervalMs = DEFAULT_POLL_INTERVAL_MS // 重置, 下次 start 用默认
    }
  }

  /** 按 base_asset 查 ticker (markets / 详情页用). */
  function bySymbol(baseAsset: string): BackendTicker | undefined {
    return tickers.value.find(t => t.base_asset === baseAsset)
  }

  /** 总市场数 (loaded / non-empty). UI 角标显示用. */
  const count = computed(() => tickers.value.length)

  /**
   * 核心交易对白名单 — 严格 base_asset = 'DEMO'.
   *
   * 后端 markets/tickers 可能返多条 (含测试遗留 / 历史 mock), 本 demo 核心
   * 唯一交易对是 DEMO/BTC.
   *
   * HomePage / MarketsPage 全部读这个 getter, 保证两页币种数量与显示完全一致.
   * 后端清掉多余交易对后, 此白名单可以删除直接读 tickers, 或者扩展加新
   * 系列币 (例如 ORDI/RATS 上线时白名单加 'ORDI', 'RATS').
   */
  const CORE_BASE_ASSETS = new Set(['DEMO'])
  const coreTickers = computed<BackendTicker[]>(() =>
    tickers.value.filter(t => CORE_BASE_ASSETS.has(t.base_asset))
  )
  const coreCount = computed(() => coreTickers.value.length)

  // ============================================================
  // Sparkline: MarketsPage 每行调 ensureSparkline(symbol).
  // [DEMO] 真实 K 线拉取已禁用, 始终返回空数组.
  // ============================================================
  /** symbol → { closes:number[], ts:number } */
  const sparkMap = ref(new Map<string, { closes: number[]; ts: number }>())

  // [DEMO] 原实现走 api.getKlines(symbol,'1H',24) 真拉 24 根 1H K 线算 sparkline.
  // demo 版断掉真实 K 线拉取, 不发任何网络请求, 返回空数组 (UI 退化为单一直线).
  async function ensureSparkline(symbol: string): Promise<number[]> {
    const empty: number[] = []
    sparkMap.value.set(symbol, { closes: empty, ts: Date.now() })
    return empty
  }

  function getSparkline(symbol: string): number[] {
    return sparkMap.value.get(symbol)?.closes ?? []
  }

  return {
    // state
    tickers,
    loading,
    error,
    lastFetch,
    sparkMap,
    // getters
    count,
    coreTickers,
    coreCount,
    // actions
    fetch,
    start,
    stop,
    bySymbol,
    ensureSparkline,
    getSparkline,
  }
})
