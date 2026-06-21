<!--
  PercentSlider.vue — 百分比滑块 (25/50/75/100 stops)
  通用 下单页 "数量百分比"

  Props:
  - modelValue: 当前百分比 (0-100), v-model 双向绑定
  - stops: 吸附点数组 (默认 [0, 25, 50, 75, 100])
  - snap: 是否吸附 (默认 true), 吸附半径 4 (近 4% 时自动吸附到节点)
  - disabled

  事件:
  - @update:modelValue
  - @change(value): 抬手时触发 (committed value)
  - @snap(stop): 吸附到某节点时触发 (用于 haptic)

  使用:
    <PercentSlider v-model="pct" :stops="[0,25,50,75,100]" @snap="onSnap" />
-->
<template>
  <div
    ref="trackRef"
    class="pct-slider"
    :class="{ disabled }"
    @pointerdown="onPointerDown"
  >
    <div class="pct-track"></div>
    <div class="pct-fill" :style="{ width: `${value}%` }"></div>
    <div
      v-for="s in stops"
      :key="s"
      class="pct-stop"
      :class="{ active: value >= s }"
      :style="{ left: `${s}%` }"
    ></div>
    <div
      class="pct-thumb"
      :style="{ left: `${value}%` }"
      :class="{ dragging }"
    >
      <span class="pct-thumb-label">{{ Math.round(value) }}%</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { haptic } from '@/utils/haptic'

const props = withDefaults(defineProps<{
  modelValue: number
  stops?: number[]
  snap?: boolean
  snapRadius?: number
  disabled?: boolean
}>(), {
  stops: () => [0, 25, 50, 75, 100],
  snap: true,
  snapRadius: 4,
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: number): void
  (e: 'change', value: number): void
  (e: 'snap', stop: number): void
}>()

const trackRef = ref<HTMLElement | null>(null)
const dragging = ref(false)
const lastSnap = ref<number | null>(null)

const value = computed({
  get: () => clamp(props.modelValue ?? 0),
  set: (v: number) => emit('update:modelValue', clamp(v)),
})

function clamp(n: number): number {
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.min(100, n))
}

function calcFromEvent(ev: PointerEvent): number {
  const el = trackRef.value
  if (!el) return value.value
  const rect = el.getBoundingClientRect()
  const x = ev.clientX - rect.left
  const pct = (x / rect.width) * 100
  return clamp(pct)
}

function applySnap(raw: number): number {
  if (!props.snap) return raw
  for (const s of props.stops) {
    if (Math.abs(raw - s) <= props.snapRadius) {
      return s
    }
  }
  return raw
}

function onPointerDown(ev: PointerEvent) {
  if (props.disabled) return
  ev.preventDefault()
  const target = ev.currentTarget as HTMLElement
  target.setPointerCapture(ev.pointerId)
  dragging.value = true
  lastSnap.value = null
  updateFromEvent(ev)

  const onMove = (e: PointerEvent) => updateFromEvent(e)
  const onUp = (e: PointerEvent) => {
    dragging.value = false
    target.releasePointerCapture(e.pointerId)
    target.removeEventListener('pointermove', onMove)
    target.removeEventListener('pointerup', onUp)
    target.removeEventListener('pointercancel', onUp)
    emit('change', value.value)
  }
  target.addEventListener('pointermove', onMove)
  target.addEventListener('pointerup', onUp)
  target.addEventListener('pointercancel', onUp)
}

function updateFromEvent(ev: PointerEvent) {
  const raw = calcFromEvent(ev)
  const snapped = applySnap(raw)
  // 吸附到新节点时 haptic + emit
  if (props.snap && snapped !== raw && lastSnap.value !== snapped) {
    lastSnap.value = snapped
    haptic.select()
    emit('snap', snapped)
  } else if (snapped === raw) {
    lastSnap.value = null
  }
  value.value = snapped
}
</script>

<style scoped>
.pct-slider {
  position: relative;
  height: 32px;
  padding: 14px 0;
  cursor: pointer;
  touch-action: none;
  user-select: none;
}

.pct-slider.disabled {
  opacity: 0.4;
  cursor: not-allowed;
  pointer-events: none;
}

.pct-track {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 4px;
  transform: translateY(-50%);
  background: var(--color-line, #F5E8C6);
  border-radius: 999px;
}

.pct-fill {
  position: absolute;
  left: 0;
  top: 50%;
  height: 4px;
  transform: translateY(-50%);
  background: linear-gradient(90deg, var(--dex-yellow, #F7931A), var(--dex-orange, #F7931A));
  border-radius: 999px;
  pointer-events: none;
  transition: width 0.08s linear;
}

.pct-stop {
  position: absolute;
  top: 50%;
  width: 8px;
  height: 8px;
  margin-left: -4px;
  margin-top: -4px;
  border-radius: 50%;
  background: var(--color-card, #fff);
  border: 2px solid var(--color-line, #F5E8C6);
  pointer-events: none;
  transition: border-color 0.15s, background-color 0.15s;
}

.pct-stop.active {
  border-color: var(--dex-yellow, #F7931A);
  background: var(--dex-yellow, #F7931A);
}

.pct-thumb {
  position: absolute;
  top: 50%;
  width: 16px;
  height: 16px;
  margin-left: -8px;
  margin-top: -8px;
  border-radius: 50%;
  background: var(--color-card, #fff);
  border: 3px solid var(--dex-yellow, #F7931A);
  box-shadow: 0 2px 6px rgba(247, 147, 26, 0.15);
  pointer-events: none;
  transition: transform 0.12s, box-shadow 0.15s, left 0.08s linear;
}

.pct-thumb.dragging {
  transform: scale(1.2);
  box-shadow: 0 4px 14px rgba(247, 147, 26, 0.5);
}

.pct-thumb-label {
  position: absolute;
  top: -22px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 10px;
  font-weight: 700;
  color: var(--dex-orange-dark, #C76E0A);
  background: var(--color-card, #fff);
  border: 1px solid var(--color-line, #F5E8C6);
  border-radius: 4px;
  padding: 1px 4px;
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.15s;
  pointer-events: none;
}

.pct-thumb.dragging .pct-thumb-label {
  opacity: 1;
}
</style>
