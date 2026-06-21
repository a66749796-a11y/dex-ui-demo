<!--
  FloorSparkline.vue — 轻量 SVG 走势图

  用途: 集合 floor 价格 7d / 30d 趋势可视化.
  设计: 纯 SVG, 0 依赖 (不引 klinecharts), 60 行实现.

  Props:
    points: [{ timestamp, value }] 数组
    width: 默认 100% (响应式)
    height: 默认 60
    color: 默认根据涨跌自动 (绿/红)

  支持: hover 显示具体点, 渐变填充.
-->
<template>
  <div class="fsl" :style="{ height: height + 'px' }">
    <svg
      v-if="points.length >= 2"
      :viewBox="`0 0 ${vbW} ${vbH}`"
      preserveAspectRatio="none"
      class="fsl-svg"
      @mousemove="onHover($event)"
      @mouseleave="hoverIdx = null"
    >
      <!-- 渐变填充 -->
      <defs>
        <linearGradient :id="gradId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="lineColor" stop-opacity="0.3"/>
          <stop offset="100%" :stop-color="lineColor" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <!-- 填充区 -->
      <path :d="fillPath" :fill="`url(#${gradId})`" />
      <!-- 折线 -->
      <path :d="linePath" fill="none" :stroke="lineColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>
      <!-- hover 点 -->
      <circle
        v-if="hoverIdx !== null && coords[hoverIdx]"
        :cx="coords[hoverIdx].x"
        :cy="coords[hoverIdx].y"
        r="3"
        :fill="lineColor"
      />
    </svg>
    <div v-else class="fsl-empty">— 暂无趋势数据 —</div>
    <!-- hover tooltip -->
    <div
      v-if="hoverIdx !== null && points[hoverIdx]"
      class="fsl-tooltip"
      :style="{ left: tooltipX + '%' }"
    >
      <div class="fsl-tooltip-value">{{ formatValue(points[hoverIdx].value) }}</div>
      <div class="fsl-tooltip-time">{{ formatTime(points[hoverIdx].timestamp) }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

interface Point {
  timestamp: number  // unix seconds
  value: number      // floor price (sats)
}

const props = withDefaults(defineProps<{
  points: Point[]
  height?: number
  color?: string
  formatValue?: (v: number) => string
}>(), {
  height: 60,
  color: '',
  formatValue: (v: number) => `${v.toLocaleString()} sats`,
})

const vbW = 300
const vbH = 60
const hoverIdx = ref<number | null>(null)
const gradId = `fsl-grad-${Math.random().toString(36).slice(2, 8)}`

// 涨跌方向 → 颜色
const lineColor = computed(() => {
  if (props.color) return props.color
  if (props.points.length < 2) return '#707A8A'
  const first = props.points[0]?.value ?? 0
  const last = props.points[props.points.length - 1]?.value ?? 0
  return last >= first ? '#19c37d' : '#F45B73'
})

// 计算 SVG 坐标
const coords = computed(() => {
  if (props.points.length < 2) return []
  const values = props.points.map(p => p.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const stepX = vbW / (props.points.length - 1)
  return props.points.map((p, i) => ({
    x: i * stepX,
    y: vbH - ((p.value - min) / range) * (vbH - 8) - 4, // 留 4px 上下边距
  }))
})

const linePath = computed(() => {
  if (coords.value.length === 0) return ''
  return coords.value.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`).join(' ')
})

const fillPath = computed(() => {
  if (coords.value.length === 0) return ''
  const line = linePath.value
  const lastX = coords.value[coords.value.length - 1]?.x ?? 0
  return `${line} L ${lastX.toFixed(2)} ${vbH} L 0 ${vbH} Z`
})

function onHover(e: MouseEvent) {
  const rect = (e.currentTarget as SVGElement).getBoundingClientRect()
  const xPct = (e.clientX - rect.left) / rect.width
  const idx = Math.round(xPct * (props.points.length - 1))
  hoverIdx.value = Math.max(0, Math.min(props.points.length - 1, idx))
}

const tooltipX = computed(() => {
  if (hoverIdx.value === null) return 0
  return (hoverIdx.value / Math.max(1, props.points.length - 1)) * 100
})

function formatTime(ts: number): string {
  const d = new Date(ts * 1000)
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}
</script>

<style scoped>
.fsl {
  position: relative;
  width: 100%;
  user-select: none;
}
.fsl-svg {
  width: 100%; height: 100%;
  display: block;
  cursor: crosshair;
}
.fsl-empty {
  width: 100%; height: 100%;
  display: flex; align-items: center; justify-content: center;
  font-size: 11px;
  color: var(--muted, #5b6068);
}
.fsl-tooltip {
  position: absolute;
  top: -8px;
  transform: translate(-50%, -100%);
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 10px;
  white-space: nowrap;
  pointer-events: none;
  z-index: 2;
}
.fsl-tooltip-value {
  font-weight: 700;
  color: var(--text);
}
.fsl-tooltip-time {
  color: var(--sub);
  margin-top: 1px;
}
</style>
