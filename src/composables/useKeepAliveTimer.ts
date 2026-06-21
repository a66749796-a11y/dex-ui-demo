// =====================================================================
// useKeepAliveTimer — 让页面 polling/timer 自动配合 keep-alive 生命周期
// =====================================================================
// 问题: App.vue 用 <keep-alive :max="8">, 页面切走 onUnmounted 不触发,
//       setInterval 继续跑. 8 个缓存页同时轮询 → 带宽浪费 + 可能泄漏.
//
// 解决: 用此 composable 包装 timer 启停. 自动:
//   - onMounted     → start (除非 immediate=false)
//   - onActivated   → start (从 keep-alive 缓存恢复)
//   - onDeactivated → stop  (进入 keep-alive 缓存)
//   - onUnmounted   → stop  (彻底销毁)
//
// 用法:
//   let timer: ReturnType<typeof setInterval> | null = null
//   useKeepAliveTimer({
//     start: () => {
//       if (timer) return
//       loadData()
//       timer = setInterval(loadData, 30_000)
//     },
//     stop: () => {
//       if (timer) { clearInterval(timer); timer = null }
//     },
//   })
// =====================================================================

import { onMounted, onUnmounted, onActivated, onDeactivated } from 'vue'

export interface KeepAliveTimerConfig {
  /** 启动 timer (应当 idempotent — 重复调用不重复启动) */
  start: () => void
  /** 停止 timer (应当 idempotent — 即使未启动也不报错) */
  stop: () => void
  /** 首次 mount 时是否自动 start (默认 true). false 时需手动触发首次 start. */
  immediate?: boolean
}

export function useKeepAliveTimer(config: KeepAliveTimerConfig): void {
  const { start, stop, immediate = true } = config

  if (immediate) onMounted(start)
  onUnmounted(stop)
  onDeactivated(stop)
  onActivated(start)
}
