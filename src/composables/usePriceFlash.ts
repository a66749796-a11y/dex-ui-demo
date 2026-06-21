// =====================================================================
// usePriceFlash — 给任意 ref 数值绑定涨跌闪烁脉冲 class
// =====================================================================
// 适用于: 已有数字元素 (不想换 TickerNumber 组件) 也想要涨跌闪烁反馈
//
// 使用:
//   <span :class="['price', flashClass]">{{ price }}</span>
//
//   const flashClass = usePriceFlash(() => priceStore.btcPrice)
//
// 配合 CSS (在父级或全局):
//   .flash-up   { animation: flash-up 0.6s ease-out; }
//   .flash-down { animation: flash-down 0.6s ease-out; }
//   @keyframes flash-up   { 0% { background: rgba(25,195,125,.25); } 100% { background: transparent; } }
//   @keyframes flash-down { 0% { background: rgba(244,91,115,.25); } 100% { background: transparent; } }
// =====================================================================

import { ref, watch, onUnmounted } from 'vue'

export function usePriceFlash(
  source: () => number | null | undefined,
  options: { duration?: number; epsilon?: number } = {},
) {
  const duration = options.duration ?? 600
  const epsilon = options.epsilon ?? 1e-9
  const flashClass = ref<'flash-up' | 'flash-down' | ''>('')
  let timer: number | null = null

  watch(source, (newVal, oldVal) => {
    if (typeof newVal !== 'number' || !Number.isFinite(newVal)) return
    if (typeof oldVal !== 'number' || !Number.isFinite(oldVal)) return
    const diff = newVal - oldVal
    if (Math.abs(diff) < epsilon) return

    flashClass.value = diff > 0 ? 'flash-up' : 'flash-down'

    if (timer !== null) clearTimeout(timer)
    timer = window.setTimeout(() => {
      flashClass.value = ''
      timer = null
    }, duration)
  })

  onUnmounted(() => {
    if (timer !== null) clearTimeout(timer)
  })

  return flashClass
}
