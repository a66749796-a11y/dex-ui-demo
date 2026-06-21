/**
 * useAccountAwareFetch — 账号感知的数据拉取 composable.
 *
 *  衍生品: 全应用在 <keep-alive :max="8"> 下, 组件 instance
 * 切页再回访时不会 remount, 若页面没主动订阅 account.address 变化,
 * 切账号后 UI 会一直显示上个账号的数据 (余额/挂单/铭文 etc).
 *
 * 本 composable 封装三件事:
 *
 *   1. 账号切换检测 (watch + mount + keep-alive activate 三路合一)
 *   2. 切换瞬间先调 reset() 清空 UI (避免"旧数据 → 新数据"闪现)
 *   3. 给 fetch 提供 isStale() helper — async 期间 account 又变了可主动退出
 *
 * 典型用法:
 * ```
 * useAccountAwareFetch({
 *   fetch: async (addr, { isStale }) => {
 *     const r = await api.listOrders(addr)
 *     if (isStale()) return         // 切账号了, 别把旧数据写入新 UI
 *     orders.value = r.orders
 *   },
 *   reset: () => { orders.value = [] },
 * })
 * ```
 *
 * 设计取舍:
 *   - 不统一包 loading.value, 由调用方自行决定 (各页 loading state 语义不同)
 *   - 不自动抑制"同 addr 重复 fetch" 以外的 refetch (调用方可手动 refetch())
 */
import { onMounted, onActivated, watch } from 'vue'
import { useWalletStore } from '@/stores/useWalletStore'

export interface AccountAwareFetchOptions {
  /**
   * 账号变化 / 初次激活时触发的拉取函数.
   * @param addr 触发时的 account.address (非 null)
   * @param ctx.isStale 调用时若 account.address 已变则返回 true; async 写入前应检查
   */
  fetch: (addr: string, ctx: { isStale: () => boolean }) => Promise<void> | void

  /** 切账号 / 断开时的清空回调 (在 fetch 新数据前 fire, 让 UI 进入空态) */
  reset?: () => void

  /** onMounted 时是否立即拉一次 (默认 true) */
  immediate?: boolean

  /**
   * onActivated (keep-alive 激活) 时是否追赶拉一次 (默认 true).
   * 内部会跟 lastAddr 比对, 相同就跳过.
   */
  onKeepAliveActivate?: boolean
}

export interface AccountAwareFetchReturn {
  /** 强制刷新 (不管 addr 是否变过) */
  refetch: () => void
  /** 最近一次触发 fetch 时的 addr (读只) */
  getLastAddr: () => string | null
}

export function useAccountAwareFetch(opts: AccountAwareFetchOptions): AccountAwareFetchReturn {
  const walletStore = useWalletStore()
  const { fetch, reset, immediate = true, onKeepAliveActivate = true } = opts

  // 记录最近一次 fetch 启动时的 addr, 用于:
  //   1. 判重 (onActivated / remount 时若 addr 未变就跳过)
  //   2. stale 检测 (fetch 内部 isStale() 用)
  let lastAddr: string | null = null

  function runFetch(cur: string, prev: string | null) {
    // 切账号时 (prev 有值且跟 cur 不同) 先清空
    if (reset && prev && prev !== cur) {
      try { reset() } catch (e) { console.warn('[useAccountAwareFetch] reset 抛错:', e) }
    }
    lastAddr = cur
    const isStale = () => walletStore.account?.address !== cur
    try {
      const p = fetch(cur, { isStale })
      if (p && typeof (p as Promise<void>).catch === 'function') {
        (p as Promise<void>).catch(e => {
          console.warn('[useAccountAwareFetch] fetch 抛错:', e)
        })
      }
    } catch (e) {
      console.warn('[useAccountAwareFetch] fetch 同步抛错:', e)
    }
  }

  function trigger(force = false) {
    const cur = walletStore.account?.address ?? null
    if (!cur) {
      // 断开: 若 lastAddr 有值, 调 reset; 不 fetch
      if (reset && lastAddr) {
        try { reset() } catch (e) { console.warn('[useAccountAwareFetch] reset 抛错:', e) }
      }
      lastAddr = null
      return
    }
    if (!force && cur === lastAddr) return
    runFetch(cur, lastAddr)
  }

  // 路径 1: 账号变化 (walletStore.account.address watch)
  watch(() => walletStore.account?.address, () => trigger())

  // 路径 2: onMounted 立即拉
  if (immediate) {
    onMounted(() => trigger())
  }

  // 路径 3: keep-alive activate 追赶 (addr 在别处变过, 本页没 active 时 watch 也响应过,
  //        但如果 watch 触发时组件 deactivated, 依旧会 run — 这里保底在 onActivated
  //        再 trigger 一次, 内部判重自动跳过已同步的 addr)
  if (onKeepAliveActivate) {
    onActivated(() => trigger())
  }

  return {
    refetch: () => trigger(true),
    getLastAddr: () => lastAddr,
  }
}
