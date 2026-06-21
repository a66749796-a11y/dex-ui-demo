/**
 * useDexL2AvailableLocked.ts — DEMO 链主余额的「可用 / 锁定」明细 (余额明细刷新逻辑, 每5s)
 *
 * 余额明细计算说明 (演示实现):
 *   - 总额  total      = chainAssetsStore.totalSats (不在这里取)
 *   - 可用  available  = 数据源返回的 availableAmt
 *   - 不可用 locked     = total - availableAmt           ← 悬停里"不可用"这么算
 *   - 刷新  每 5000ms 拉取一次
 *
 * 数据来源 (演示): 优先本地数据源, 失败兜底另一数据源, 语义等价.
 *
 * 用法:
 *   const { available, locked, source } = useDexL2AvailableLocked(addressRef, totalSatsRef)
 *   - available / locked 是 ComputedRef<number> (单位 sats)
 *   - 内部每 5s 自动刷新一次, 组件卸载时停
 */

import { computed, onUnmounted, ref, unref, watch, type Ref } from 'vue'
// [DEMO] 纯展示版: 已移除对真实数据源的调用.

/** 刷新间隔, 每 5000ms 拉取一次. */
const REFETCH_MS = 5000

type MaybeRef<T> = T | Ref<T>

/** 数据源返回的标准信封 {code,msg,data} (演示). */
interface L2Envelope<T = any> {
  code?: number
  msg?: string
  data?: T
}

interface AssetAmountData {
  availableAmt?: number | string
  lockedAmt?: number | string
}

function toNum(v: unknown): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/**
 * 优先调本地数据源, 返回 { availableAmt, lockedAmt } (sats);
 * 取不到时返回 null (交给另一数据源兜底).
 */
async function fetchFromWasm(
  address: string,
): Promise<{ availableAmt: number; lockedAmt: number } | null> {
  // [DEMO] 纯展示版: 不调用任何真实数据源.
  // 直接返回 null (类型匹配), 上层视为"未取到" → 保持空值.
  void address
  return null
}

/**
 * [DEMO] 纯展示版: 原兜底数据源已掐断, 不再发起真实网络请求.
 * 保留同名函数与签名以兼容潜在调用方, 直接返回 null (类型匹配).
 */
async function fetchLockedFromIndexer(
  address: string,
  signal?: AbortSignal,
): Promise<number | null> {
  void address
  void signal
  return null
}

export interface UseDexL2AvailableLockedReturn {
  /** 可用聪数 (sats). */
  available: import('vue').ComputedRef<number>
  /** 锁定/不可用聪数 (sats) = total - available ("不可用"). */
  locked: import('vue').ComputedRef<number>
  /** 最近一次数据来源: 'wasm' | 'indexer' | '' (未取到). */
  source: import('vue').ComputedRef<'wasm' | 'indexer' | ''>
  /** 手动刷新一次 (悬停时可调). */
  refresh: () => Promise<void>
}

/**
 * @param address    钱包地址 (ref 或值). 空地址不拉.
 * @param totalSats  主余额总聪数 (ref 或值, = chainAssetsStore.totalSats). 用于算"不可用 = total - available".
 */
export function useDexL2AvailableLocked(
  address: MaybeRef<string>,
  totalSats: MaybeRef<number>,
): UseDexL2AvailableLockedReturn {
  // 原始 availableAmt (来自 wasm 或 indexer 实现). null = 还没取到.
  const availableRaw = ref<number | null>(null)
  const sourceRaw = ref<'wasm' | 'indexer' | ''>('')

  let abortCtl: AbortController | null = null
  let timer: ReturnType<typeof setInterval> | null = null
  let destroyed = false

  async function refresh(): Promise<void> {
    // [DEMO] 纯展示版: 不调用任何真实数据源.
    // 不做任何真实网络请求, 仅保持空值 (availableRaw=null → available 派生为全部可用).
    if (destroyed) return
    availableRaw.value = null
    sourceRaw.value = ''
  }

  // 派生: available (夹在 [0, total])
  const available = computed<number>(() => {
    const total = toNum(unref(totalSats))
    if (availableRaw.value === null) return total // 还没取到 → 视作全部可用 (纯聪常见)
    return Math.min(Math.max(0, availableRaw.value), Math.max(0, total))
  })

  // 派生: locked = total - available ("不可用"算法, ≥0)
  const locked = computed<number>(() => {
    const total = toNum(unref(totalSats))
    return Math.max(0, total - available.value)
  })

  const source = computed(() => sourceRaw.value)

  // 地址变化 → 立刻重拉 + 清旧
  watch(
    () => unref(address),
    () => {
      availableRaw.value = null
      sourceRaw.value = ''
      void refresh()
    },
  )

  // 首拉 + 每 5s 刷新
  void refresh()
  timer = setInterval(() => { void refresh() }, REFETCH_MS)

  onUnmounted(() => {
    destroyed = true
    if (timer) { clearInterval(timer); timer = null }
    if (abortCtl) { try { abortCtl.abort() } catch {} }
  })

  return { available, locked, source, refresh }
}
