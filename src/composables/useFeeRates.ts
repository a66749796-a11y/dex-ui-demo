/**
 * useFeeRates — Reactive BTC 费率 composable.
 *
 *  (F1): SendPage / BatchSendPage / InscriptionSendPage 各自维护
 *   fetchRealFeeRates 或写死 5/15 sat/vB; 拥堵期 underpay. 此 composable 提供
 *   统一来源 + 自动 polling + 缓存, 三个页面一行接入.
 *
 * 用法:
 *   const { rates, loading, error, refresh, lastFetchedSec } = useFeeRates()
 *   // rates.value: { urgent, fast, medium, slow, source, fetchedAt } 或 null (首次还没拉到)
 *
 * 行为:
 *   - 首次挂载立即拉一次
 *   - 每 60s 自动刷新一次 (polling)
 *   - 同一进程内多次 useFeeRates 共用同一份 reactive state (singleton-ish)
 *     避免每个页面单独发 5 个 endpoint 请求
 *   - 离开页面后 polling 不会停 (通常 BTC 钱包用户在多 send 页之间切, 不希望反复重拉)
 *     但 polling 会在没有任何引用时清理 (用 ref count)
 */

import { ref, onMounted, onUnmounted } from 'vue'
import { fetchFeeRates, type FeeRates, type Network } from '../services/feeRatesService'

// === Singleton state ===
const rates = ref<FeeRates | null>(null)
const loading = ref(false)
const error = ref<string>('')
const refCount = ref(0)
let pollingTimer: ReturnType<typeof setInterval> | null = null
const POLL_INTERVAL_MS = 60_000

async function refreshNow(network: Network = 'livenet'): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    rates.value = await fetchFeeRates(network)
  } catch (e: any) {
    // fetchFeeRates 内部有 floor 兜底, 永不 throw — 走到这里说明 service 层都崩了
    error.value = e?.message ?? String(e)
  } finally {
    loading.value = false
  }
}

function startPolling(network: Network) {
  if (pollingTimer) return
  pollingTimer = setInterval(() => { refreshNow(network) }, POLL_INTERVAL_MS)
}

function stopPolling() {
  if (pollingTimer) {
    clearInterval(pollingTimer)
    pollingTimer = null
  }
}

export function useFeeRates(opts?: { network?: Network; autoRefresh?: boolean }) {
  const network = opts?.network ?? 'livenet'
  const autoRefresh = opts?.autoRefresh ?? true

  onMounted(() => {
    refCount.value++
    // 首次或缓存过期 (>30s) 立即重拉
    if (!rates.value || Date.now() - rates.value.fetchedAt > 30_000) {
      refreshNow(network)
    }
    if (autoRefresh) startPolling(network)
  })

  onUnmounted(() => {
    refCount.value--
    if (refCount.value <= 0) stopPolling()
  })

  return {
    rates,
    loading,
    error,
    /** 手动刷新 (用户点击 "重新加载") */
    refresh: () => refreshNow(network),
    /** 上次拉取距今秒数 (UI 显示数据新鲜度) */
    lastFetchedSec: () => rates.value
      ? Math.floor((Date.now() - rates.value.fetchedAt) / 1000)
      : null,
  }
}
