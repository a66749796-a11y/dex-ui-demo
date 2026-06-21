<!--
  OrderSuccessAnimation.vue — 订单成交 ✓ 弹跳 + 礼花 (.7)
  纯 CSS 实现, 不引 Lottie 依赖

  Props:
  - visible: 控制显隐 (建议 v-model 或 1.5-2s 后自动 emit close)
  - title: 标题 (默认 '下单成功')
  - subtitle: 副标题 (默认空)
  - autoClose: 自动关闭 ms (默认 1800)

  事件:
  - @close

  使用:
    <OrderSuccessAnimation v-model:visible="showSuccess" title="买入成功" />
    或:
    const ok = await modal.open(OrderSuccessAnimation, { title: '...' })
-->
<template>
  <Teleport to="body">
    <Transition name="osa">
      <div v-if="visible" class="osa-overlay" @click="onClick">
        <div class="osa-card">
          <!-- 圆环 + ✓ 弹跳 -->
          <div class="osa-circle">
            <svg class="osa-check" viewBox="0 0 52 52">
              <circle class="osa-circle-track" cx="26" cy="26" r="24" />
              <path class="osa-circle-path" d="M14 27 l8 8 l16 -16" />
            </svg>
          </div>
          <!-- 礼花 (8 颗) -->
          <div class="osa-confetti">
            <span v-for="i in 8" :key="i" :style="confettiStyle(i)"></span>
          </div>

          <div class="osa-title">{{ title }}</div>
          <div v-if="subtitle" class="osa-subtitle">{{ subtitle }}</div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue'
import { haptic } from '@/utils/haptic'

const props = withDefaults(defineProps<{
  visible: boolean
  title?: string
  subtitle?: string
  autoClose?: number
}>(), {
  title: '下单成功',
  subtitle: '',
  autoClose: 1800,
})

const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void
  (e: 'close'): void
}>()

let timer: number | null = null

function close() {
  if (timer !== null) {
    clearTimeout(timer)
    timer = null
  }
  emit('update:visible', false)
  emit('close')
}

function onClick() {
  close()
}

function startAutoClose() {
  if (props.autoClose <= 0) return
  if (timer !== null) clearTimeout(timer)
  timer = window.setTimeout(() => close(), props.autoClose)
}

watch(
  () => props.visible,
  (v) => {
    if (v) {
      haptic.success()
      startAutoClose()
    } else if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  },
)

onMounted(() => {
  if (props.visible) {
    haptic.success()
    startAutoClose()
  }
})

onUnmounted(() => {
  if (timer !== null) clearTimeout(timer)
})

// 8 颗礼花从中心向 8 方向扩散, 颜色按 index 取 DEMO 黄/橙/绿/红循环
function confettiStyle(i: number) {
  const angle = (i - 1) * 45
  const colors = ['#F7931A', '#F7931A', '#19c37d', '#19C37D', '#F7931A', '#FFB14A', '#19c37d', '#F7931A']
  return {
    background: colors[i - 1],
    transform: `rotate(${angle}deg) translateY(-32px)`,
    animationDelay: `${0.15 + i * 0.025}s`,
  }
}
</script>

<style scoped>
.osa-overlay {
  position: fixed;
  inset: 0;
  z-index: 10100;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  backdrop-filter: blur(4px);
}

.osa-card {
  position: relative;
  background: var(--color-card, #fff);
  border-radius: 18px;
  padding: 28px 36px 22px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 220px;
}

.osa-circle {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 14px;
}

.osa-check {
  width: 64px;
  height: 64px;
}

.osa-circle-track {
  fill: none;
  stroke: var(--dex-yellow, #F7931A);
  stroke-width: 3;
  stroke-dasharray: 170;
  stroke-dashoffset: 170;
  animation: osa-circle-fill 0.5s cubic-bezier(0.65, 0, 0.45, 1) 0.05s forwards;
}

.osa-circle-path {
  fill: none;
  stroke: var(--dex-yellow, #F7931A);
  stroke-width: 4;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 50;
  stroke-dashoffset: 50;
  animation: osa-circle-check 0.4s cubic-bezier(0.65, 0, 0.45, 1) 0.5s forwards;
}

@keyframes osa-circle-fill {
  to { stroke-dashoffset: 0; }
}
@keyframes osa-circle-check {
  to { stroke-dashoffset: 0; }
}

/* 礼花 8 颗向 8 方向扩散 */
.osa-confetti {
  position: absolute;
  top: 28px;
  left: 50%;
  width: 1px;
  height: 1px;
  pointer-events: none;
}
.osa-confetti span {
  position: absolute;
  top: 32px;
  left: 0;
  width: 6px;
  height: 6px;
  margin-left: -3px;
  margin-top: -3px;
  border-radius: 1px;
  opacity: 0;
  animation: osa-confetti-fly 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}

@keyframes osa-confetti-fly {
  0% {
    opacity: 0;
    transform: rotate(0deg) translateY(0);
  }
  10% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    /* transform 在 inline style 里动态拼接, 这里只控 opacity */
  }
}

.osa-title {
  font-size: 17px;
  font-weight: 800;
  color: var(--dex-orange-dark, #C76E0A);
  margin-bottom: 4px;
  letter-spacing: 0.3px;
}

.osa-subtitle {
  font-size: 12px;
  color: var(--color-sub, #9C8270);
  text-align: center;
}

/* 进出场 */
.osa-enter-active {
  transition: opacity 0.22s ease;
}
.osa-enter-active .osa-card {
  transition: transform 0.32s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.osa-leave-active {
  transition: opacity 0.22s ease;
}
.osa-leave-active .osa-card {
  transition: transform 0.18s ease-in;
}
.osa-enter-from { opacity: 0; }
.osa-enter-from .osa-card { transform: scale(0.7); }
.osa-leave-to   { opacity: 0; }
.osa-leave-to   .osa-card { transform: scale(0.92); }

@media (prefers-reduced-motion: reduce) {
  .osa-circle-track,
  .osa-circle-path,
  .osa-confetti span {
    animation: none;
  }
  .osa-circle-track,
  .osa-circle-path { stroke-dashoffset: 0 !important; }
  .osa-confetti span { opacity: 1; }
}
</style>
