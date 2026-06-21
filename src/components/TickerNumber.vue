<!--
  TickerNumber.vue — 价格/数字滚动动画 (CountUp 风格, 轻量 RAF 实现)
  通用 行情数字逐位翻滚

  Props:
  - value: number — 目标值
  - decimals: 小数位 (默认 2)
  - duration: 过渡时长 ms (默认 280)
  - prefix / suffix: 前后缀 (例如 '$' / 'BTC')
  - thousands: 千分位分隔符 (默认 ',')
  - flashOnChange: 是否在数值变化时给元素加 flash class (上涨/下跌脉冲, 配合 usePriceFlash CSS)

  使用:
    <TickerNumber :value="btcPrice" :decimals="2" prefix="$" flash-on-change />
-->
<template>
  <span
    class="ticker-num"
    :class="{
      'flash-up': flashClass === 'up',
      'flash-down': flashClass === 'down',
    }"
  >{{ display }}</span>
</template>

<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue'

const props = withDefaults(defineProps<{
  value: number
  decimals?: number
  duration?: number
  prefix?: string
  suffix?: string
  thousands?: string
  flashOnChange?: boolean
}>(), {
  decimals: 2,
  duration: 280,
  prefix: '',
  suffix: '',
  thousands: ',',
  flashOnChange: false,
})

const current = ref<number>(props.value || 0)
const display = ref<string>('')
const flashClass = ref<'up' | 'down' | ''>('')

let rafId: number | null = null
let flashTimer: number | null = null

function format(n: number): string {
  if (!Number.isFinite(n)) return '—'
  const fixed = n.toFixed(props.decimals)
  const [intPart, decPart] = fixed.split('.')
  // 千分位
  const intWithCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, props.thousands)
  return `${props.prefix}${intWithCommas}${decPart ? '.' + decPart : ''}${props.suffix}`
}

function animateTo(target: number) {
  if (rafId !== null) cancelAnimationFrame(rafId)
  const start = current.value
  const delta = target - start
  if (Math.abs(delta) < Math.pow(10, -props.decimals - 2)) {
    current.value = target
    display.value = format(target)
    return
  }
  const t0 = performance.now()
  const dur = props.duration
  function tick(now: number) {
    const t = Math.min(1, (now - t0) / dur)
    // ease-out cubic
    const eased = 1 - Math.pow(1 - t, 3)
    const v = start + delta * eased
    current.value = v
    display.value = format(v)
    if (t < 1) {
      rafId = requestAnimationFrame(tick)
    } else {
      rafId = null
      current.value = target
      display.value = format(target)
    }
  }
  rafId = requestAnimationFrame(tick)
}

function triggerFlash(direction: 'up' | 'down') {
  if (!props.flashOnChange) return
  flashClass.value = direction
  if (flashTimer !== null) clearTimeout(flashTimer)
  flashTimer = window.setTimeout(() => {
    flashClass.value = ''
    flashTimer = null
  }, 600)
}

// 初始化
display.value = format(props.value || 0)

// 监听 value 变化, 滚动 + 闪烁
watch(
  () => props.value,
  (newVal, oldVal) => {
    if (typeof newVal !== 'number' || !Number.isFinite(newVal)) return
    if (typeof oldVal === 'number' && Number.isFinite(oldVal) && newVal !== oldVal) {
      triggerFlash(newVal > oldVal ? 'up' : 'down')
    }
    animateTo(newVal)
  },
)

onUnmounted(() => {
  if (rafId !== null) cancelAnimationFrame(rafId)
  if (flashTimer !== null) clearTimeout(flashTimer)
})
</script>

<style scoped>
.ticker-num {
  display: inline-block;
  font-variant-numeric: tabular-nums;
  font-family: 'SF Mono', 'Menlo', 'Monaco', monospace;
  position: relative;
  padding: 1px 3px;
  border-radius: 4px;
  transition: background-color 0.2s, color 0.2s;
}

/* 涨脉冲: 用 --up / --up-flash-bg 语义 token, 自动跟随 useThemeStore.colorRule (P1 ) */
.ticker-num.flash-up {
  animation: ticker-flash-up 0.6s ease-out;
}
@keyframes ticker-flash-up {
  0% { background-color: var(--up-flash-bg); color: var(--up); }
  100% { background-color: transparent; }
}

/* 跌脉冲 */
.ticker-num.flash-down {
  animation: ticker-flash-down 0.6s ease-out;
}
@keyframes ticker-flash-down {
  0% { background-color: var(--down-flash-bg); color: var(--down); }
  100% { background-color: transparent; }
}

@media (prefers-reduced-motion: reduce) {
  .ticker-num.flash-up,
  .ticker-num.flash-down {
    animation: none;
  }
}
</style>
