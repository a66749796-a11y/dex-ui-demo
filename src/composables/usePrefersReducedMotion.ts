import { onMounted, onUnmounted, ref, type Ref } from 'vue'

/**
 * usePrefersReducedMotion — JS 侧检测系统 "减少动画" 偏好.
 *
 * : 配合 design-system.css 全局 @media 规则使用; 这个 composable 用于
 *   JS-driven 动画 (canvas 图表 / requestAnimationFrame / 自动滚动 / 倒计时震动 etc.)
 *   这些不会被 CSS 规则覆盖, 必须代码里主动 short-circuit.
 *
 * 用法:
 *   const reduced = usePrefersReducedMotion()
 *   if (reduced.value) {
 *     element.scrollTo({ top, behavior: 'auto' })  // 跳过 smooth
 *   } else {
 *     element.scrollTo({ top, behavior: 'smooth' })
 *   }
 *
 * 也支持非 reactive 场景 (utility):
 *   if (prefersReducedMotion()) { ... }
 */

/** 同步检测当前系统是否开启 "减少动画". SSR / 旧浏览器返回 false. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Reactive ref, 系统设置变化会自动更新 (用户在 OS 设置里切换动画偏好时不用刷新页面). */
export function usePrefersReducedMotion(): Ref<boolean> {
  const reduced = ref(prefersReducedMotion())
  let mql: MediaQueryList | null = null
  const onChange = (e: MediaQueryListEvent) => { reduced.value = e.matches }

  onMounted(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    mql = window.matchMedia('(prefers-reduced-motion: reduce)')
    // 现代浏览器: addEventListener; Safari < 14: addListener (但 SDK target 已是 modern)
    mql.addEventListener?.('change', onChange)
  })

  onUnmounted(() => {
    mql?.removeEventListener?.('change', onChange)
    mql = null
  })

  return reduced
}
