<template>
  <div class="pc-wrap">
    <!-- 顶部 tab 切换 + right-side summary -->
    <div class="pc-header">
      <div class="pc-tabs" role="tablist">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          class="pc-tab"
          :class="{ active: activeTab === tab.id }"
          :disabled="loading"
          @click="setTab(tab.id)"
        >{{ tab.label }}</button>
      </div>
      <div class="pc-summary" v-if="summary">
        <span class="pc-summary-price mono">
          {{ summary.lastPrice.toLocaleString('en-US', { maximumFractionDigits: 2 }) }} sats
        </span>
        <span
          class="pc-summary-delta mono"
          :class="summary.delta >= 0 ? 'up' : 'down'"
        >{{ summary.deltaText }}</span>
      </div>
    </div>

    <!-- 图表 SVG 区域 -->
    <div
      class="pc-body"
      :class="{ 'is-loading': loading, 'is-empty': !hasData }"
      ref="bodyRef"
      @mousemove="onPointerMove"
      @mouseleave="hoverIdx = null"
      @touchmove.passive="onTouchMove"
      @touchend="hoverIdx = null"
    >
      <div v-if="loading && !hasData" class="pc-loading">加载中…</div>
      <div v-else-if="!hasData" class="pc-empty">暂无走势数据</div>

      <svg
        v-else
        class="pc-svg"
        :viewBox="`0 0 ${viewW} ${viewH}`"
        preserveAspectRatio="none"
        role="img"
        aria-label="BRC-20 价格走势图"
      >
        <!-- Y-axis grid -->
        <g class="pc-grid">
          <line
            v-for="(line, i) in gridLines"
            :key="'grid-' + i"
            :x1="padL"
            :x2="viewW - padR"
            :y1="line.y"
            :y2="line.y"
          />
        </g>
        <!-- Volume bars (gray, behind line) -->
        <g class="pc-vol">
          <rect
            v-for="(b, i) in volBars"
            :key="'v-' + i"
            :x="b.x"
            :y="b.y"
            :width="b.w"
            :height="b.h"
            :class="{ active: b.idx === hoverIdx }"
          />
        </g>
        <!-- Price area fill -->
        <path
          v-if="areaPath"
          class="pc-area"
          :class="(summary?.delta ?? 0) >= 0 ? 'up' : 'down'"
          :d="areaPath"
        />
        <!-- Price line -->
        <path
          v-if="linePath"
          class="pc-line"
          :class="(summary?.delta ?? 0) >= 0 ? 'up' : 'down'"
          :d="linePath"
        />

        <!-- Hover crosshair -->
        <g v-if="hoverPoint" class="pc-cursor">
          <line
            :x1="hoverPoint.x"
            :x2="hoverPoint.x"
            :y1="padT"
            :y2="viewH - padB"
            class="pc-cursor-line"
          />
          <circle
            :cx="hoverPoint.x"
            :cy="hoverPoint.y"
            r="4"
            class="pc-cursor-dot"
          />
        </g>

        <!-- Y-axis labels -->
        <g class="pc-y-labels">
          <text
            v-for="(label, i) in yLabels"
            :key="'y-' + i"
            :x="padL - 6"
            :y="label.y + 4"
            text-anchor="end"
          >{{ label.text }}</text>
        </g>

        <!-- X-axis labels -->
        <g class="pc-x-labels">
          <text
            v-for="(label, i) in xLabels"
            :key="'x-' + i"
            :x="label.x"
            :y="viewH - padB + 14"
            text-anchor="middle"
          >{{ label.text }}</text>
        </g>
      </svg>

      <!-- Hover tooltip (HTML overlay 比 SVG 文本灵活) -->
      <div
        v-if="hoverInfo"
        class="pc-tip"
        :style="{ left: hoverInfo.cssLeft + '%', top: '8px' }"
      >
        <div class="pc-tip-time">{{ hoverInfo.timeText }}</div>
        <div class="pc-tip-row">
          <span class="pc-tip-label">价格</span>
          <span class="pc-tip-val mono" :class="(summary?.delta ?? 0) >= 0 ? 'up' : 'down'">
            {{ hoverInfo.priceText }}
          </span>
        </div>
        <div class="pc-tip-row" v-if="hoverInfo.volText">
          <span class="pc-tip-label">成交</span>
          <span class="pc-tip-val mono">{{ hoverInfo.volText }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'

interface Props {
  ticker: string
  indexerBase: string
}

const props = defineProps<Props>()

type TabId = '24h' | '7d' | '30d'
const tabs: Array<{ id: TabId; label: string }> = [
  { id: '24h', label: '24h' },
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
]
const activeTab = ref<TabId>('24h')

const loading = ref(false)

interface Series {
  times: number[]
  prices: number[]      // sats
  satsVolumes: number[] // sats 成交量
}
const series = ref<Series | null>(null)
const hasData = computed(() => (series.value?.prices?.length ?? 0) >= 2)

// viewBox dimensions
const viewW = 900
const viewH = 240
const padT = 12
const padB = 26
const padL = 52
const padR = 12

// [SAFETY-SCRUBBED] 原本从真实索引器 proxy (props.indexerBase) 拉 BRC-20 K线数据.
//   demo 版本不连任何真实索引器: fetchChart 不发任何网络请求, 直接置空 (UI 显示"暂无走势数据").
//   保留函数签名与所有 SVG 绘制逻辑供 UI 渲染.
let reloadTimer: ReturnType<typeof setTimeout> | null = null
async function fetchChart() {
  const tk = props.ticker
  if (!tk) return
  loading.value = false
  series.value = null
}

function setTab(id: TabId) {
  if (activeTab.value === id) return
  activeTab.value = id
  fetchChart()
}

onMounted(() => {
  fetchChart()
  // 30s 定时刷新
  reloadTimer = setInterval(() => fetchChart(), 30_000) as any
})

onBeforeUnmount(() => {
  if (reloadTimer) clearInterval(reloadTimer as any)
})

watch(() => props.ticker, () => {
  series.value = null
  fetchChart()
})

// ===== Computed paths (SVG) =====

/** price range (忽略 0) */
const priceRange = computed(() => {
  const s = series.value
  if (!s) return null
  const valid = s.prices.filter(p => p > 0)
  if (valid.length < 2) return null
  const min = Math.min(...valid)
  const max = Math.max(...valid)
  // 给 5% padding 让线不贴边
  const pad = (max - min) * 0.1 || max * 0.05
  return { min: Math.max(0, min - pad), max: max + pad }
})

/** volume max */
const volMax = computed(() => {
  const s = series.value
  if (!s) return 0
  return Math.max(...s.satsVolumes, 1)
})

/** price line path */
const linePath = computed(() => {
  const s = series.value
  const r = priceRange.value
  if (!s || !r) return ''
  const n = s.prices.length
  const chartW = viewW - padL - padR
  const chartH = viewH - padT - padB
  const pts: string[] = []
  let started = false
  for (let i = 0; i < n; i++) {
    const p = s.prices[i]
    if (p <= 0) continue
    const x = padL + (i / Math.max(1, n - 1)) * chartW
    const y = padT + (1 - (p - r.min) / Math.max(1e-9, r.max - r.min)) * chartH
    pts.push(`${started ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`)
    started = true
  }
  return pts.join(' ')
})

const areaPath = computed(() => {
  const p = linePath.value
  if (!p) return ''
  const s = series.value!
  const n = s.prices.length
  const chartW = viewW - padL - padR
  const chartH = viewH - padT - padB
  const baseY = padT + chartH
  // 找出第一个和最后一个有效 idx 来闭合
  let firstI = -1
  let lastI = -1
  for (let i = 0; i < n; i++) {
    if (s.prices[i] > 0) {
      if (firstI < 0) firstI = i
      lastI = i
    }
  }
  if (firstI < 0) return ''
  const firstX = padL + (firstI / Math.max(1, n - 1)) * chartW
  const lastX = padL + (lastI / Math.max(1, n - 1)) * chartW
  return `${p} L${lastX.toFixed(2)},${baseY} L${firstX.toFixed(2)},${baseY} Z`
})

/** volume bars */
const volBars = computed(() => {
  const s = series.value
  if (!s) return []
  const n = s.satsVolumes.length
  const chartW = viewW - padL - padR
  const chartH = viewH - padT - padB
  const maxBarH = chartH * 0.35     // 最多占 35% 高度
  const barW = Math.max(2, (chartW / n) * 0.55)
  const vmax = volMax.value
  const out: Array<{ x: number; y: number; w: number; h: number; idx: number }> = []
  for (let i = 0; i < n; i++) {
    const v = s.satsVolumes[i]
    if (v <= 0) continue
    const centerX = padL + (i / Math.max(1, n - 1)) * chartW
    const h = (v / vmax) * maxBarH
    out.push({
      x: centerX - barW / 2,
      y: padT + chartH - h,
      w: barW,
      h,
      idx: i,
    })
  }
  return out
})

/** Y 轴标签 (5 档) */
const yLabels = computed(() => {
  const r = priceRange.value
  if (!r) return []
  const chartH = viewH - padT - padB
  const steps = 4
  const out: Array<{ y: number; text: string }> = []
  for (let i = 0; i <= steps; i++) {
    const v = r.min + (r.max - r.min) * (1 - i / steps)
    const y = padT + (i / steps) * chartH
    out.push({ y, text: formatPrice(v) })
  }
  return out
})

/** Y axis grid lines */
const gridLines = computed(() => yLabels.value.map(l => ({ y: l.y })))

/** X 轴标签 (最多 6 档) */
const xLabels = computed(() => {
  const s = series.value
  if (!s) return []
  const n = s.times.length
  const chartW = viewW - padL - padR
  const max = 5
  const step = Math.max(1, Math.floor(n / max))
  const out: Array<{ x: number; text: string }> = []
  for (let i = 0; i < n; i += step) {
    const x = padL + (i / Math.max(1, n - 1)) * chartW
    out.push({ x, text: formatTime(s.times[i], activeTab.value) })
  }
  // 确保最后一个点显示
  if (n > 1 && (n - 1) % step !== 0) {
    out.push({
      x: padL + chartW,
      text: formatTime(s.times[n - 1], activeTab.value),
    })
  }
  return out
})

/** 摘要 (起止价格 + 涨跌%) */
const summary = computed(() => {
  const s = series.value
  if (!s) return null
  const valid = s.prices.filter(p => p > 0)
  if (valid.length < 2) return null
  const first = valid[0]
  const last = valid[valid.length - 1]
  const delta = ((last - first) / first) * 100
  return {
    lastPrice: last,
    delta,
    deltaText: (delta >= 0 ? '+' : '') + delta.toFixed(2) + '%',
  }
})

// === Hover / Touch 交互 (cursor + tooltip) ===
const bodyRef = ref<HTMLElement | null>(null)
const hoverIdx = ref<number | null>(null)

/**
 * 把 client X (px) 映射到 series 索引.
 * 因为 SVG viewBox=900x240 但实际 CSS 宽度可能不同, 用 percent 算.
 */
function pickIdxFromClientX(clientX: number): number | null {
  const el = bodyRef.value
  const s = series.value
  if (!el || !s || s.times.length === 0) return null
  const rect = el.getBoundingClientRect()
  if (rect.width === 0) return null
  const xRel = clientX - rect.left
  const pctL = padL / viewW
  const pctR = (viewW - padR) / viewW
  const chartLeftPx = pctL * rect.width
  const chartRightPx = pctR * rect.width
  if (xRel < chartLeftPx - 4 || xRel > chartRightPx + 4) return null
  const t = (xRel - chartLeftPx) / Math.max(1, chartRightPx - chartLeftPx)
  const n = s.times.length
  return Math.max(0, Math.min(n - 1, Math.round(t * (n - 1))))
}

function onPointerMove(ev: MouseEvent) {
  hoverIdx.value = pickIdxFromClientX(ev.clientX)
}
function onTouchMove(ev: TouchEvent) {
  if (ev.touches.length === 0) return
  hoverIdx.value = pickIdxFromClientX(ev.touches[0].clientX)
}

/** hover 点的 SVG 坐标 (光标 + 圆点位置) */
const hoverPoint = computed(() => {
  const i = hoverIdx.value
  const s = series.value
  const r = priceRange.value
  if (i == null || !s || !r) return null
  const p = s.prices[i]
  if (p <= 0) return null
  const chartW = viewW - padL - padR
  const chartH = viewH - padT - padB
  const x = padL + (i / Math.max(1, s.times.length - 1)) * chartW
  const y = padT + (1 - (p - r.min) / Math.max(1e-9, r.max - r.min)) * chartH
  return { x, y }
})

/** hover tooltip 信息 (HTML 显示) */
const hoverInfo = computed(() => {
  const i = hoverIdx.value
  const s = series.value
  if (i == null || !s) return null
  const t = s.times[i]
  const p = s.prices[i]
  const v = s.satsVolumes[i]
  if (p <= 0) return null
  const cssLeft = (((padL + (i / Math.max(1, s.times.length - 1)) * (viewW - padL - padR)) / viewW) * 100)
  return {
    cssLeft: Math.max(2, Math.min(98, cssLeft)),
    timeText: formatTimeFull(t, activeTab.value),
    priceText: formatPriceFull(p) + ' sats',
    volText: v > 0 ? formatVolume(v) : '',
  }
})

function formatPriceFull(v: number): string {
  if (v >= 1) return v.toLocaleString('en-US', { maximumFractionDigits: 4 })
  return v.toFixed(8)
}

function formatVolume(sats: number): string {
  // sats 单位 → 显示 BTC 形式
  const btc = sats / 1e8
  if (btc >= 1) return btc.toFixed(3) + ' BTC'
  if (btc >= 0.001) return btc.toFixed(5) + ' BTC'
  return Math.round(sats).toLocaleString('en-US') + ' sats'
}

function formatTimeFull(tsSec: number, tab: TabId): string {
  const d = new Date(tsSec * 1000)
  const mo = (d.getMonth() + 1).toString().padStart(2, '0')
  const day = d.getDate().toString().padStart(2, '0')
  const hh = d.getHours().toString().padStart(2, '0')
  const mm = d.getMinutes().toString().padStart(2, '0')
  if (tab === '24h') return `${mo}/${day} ${hh}:${mm}`
  return `${d.getFullYear()}/${mo}/${day} ${hh}:${mm}`
}

function formatPrice(v: number): string {
  if (v >= 1000) return Math.round(v).toLocaleString('en-US')
  if (v >= 10) return v.toFixed(0)
  if (v >= 1) return v.toFixed(1)
  return v.toFixed(3)
}

function formatTime(tsSec: number, tab: TabId): string {
  const d = new Date(tsSec * 1000)
  if (tab === '24h') {
    return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0')
  }
  return (d.getMonth() + 1).toString().padStart(2, '0') + '/' + d.getDate().toString().padStart(2, '0')
}
</script>

<style scoped>
.pc-wrap {
  background: var(--color-card);
  border: 1px solid var(--color-line);
  border-radius: 12px;
  padding: 14px 14px 8px 14px;
  margin: 12px 0;
}
.pc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.pc-tabs {
  display: inline-flex;
  background: var(--color-bg);
  border: 1px solid var(--color-line);
  border-radius: 8px;
  padding: 2px;
}
.pc-tab {
  background: transparent;
  border: none;
  color: var(--color-sub);
  padding: 5px 14px;
  font-size: 12px;
  font-weight: 600;
  border-radius: 6px;
  cursor: pointer;
  transition: background .15s, color .15s;
}
.pc-tab.active {
  background: var(--color-text);
  color: var(--color-bg);
}
.pc-tab:disabled { opacity: 0.5; cursor: not-allowed; }
.pc-summary {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  font-size: 13px;
}
.pc-summary-price { font-weight: 600; color: var(--color-text); }
.pc-summary-delta {
  font-size: 12px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
}
.pc-summary-delta.up   { color: #19C37D; background: rgba(25, 195, 125, 0.10); }
.pc-summary-delta.down { color: #f45b73; background: rgba(244, 91, 115, 0.10); }

.pc-body {
  position: relative;
  height: 240px;
  width: 100%;
}
.pc-body.is-loading,
.pc-body.is-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-sub);
  font-size: 13px;
}
.pc-loading, .pc-empty { text-align: center; }

.pc-svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.pc-grid line {
  stroke: var(--color-line);
  stroke-dasharray: 2 3;
  stroke-width: 1;
  opacity: 0.5;
}

.pc-vol rect { fill: var(--color-sub); opacity: 0.25; }

.pc-line {
  fill: none;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.pc-line.up   { stroke: #19C37D; }
.pc-line.down { stroke: #f45b73; }

.pc-area.up   { fill: rgba(25, 195, 125, 0.10); stroke: none; }
.pc-area.down { fill: rgba(244, 91, 115, 0.10); stroke: none; }

.pc-y-labels text,
.pc-x-labels text {
  fill: var(--color-sub);
  font-size: 10px;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
}

/* === Hover crosshair + active volume bar === */
.pc-cursor-line {
  stroke: var(--color-sub);
  stroke-width: 1;
  stroke-dasharray: 3 3;
  opacity: 0.6;
  pointer-events: none;
}
.pc-cursor-dot {
  fill: var(--color-text);
  stroke: var(--color-bg);
  stroke-width: 2;
  pointer-events: none;
}
.pc-vol rect.active { opacity: 0.6; fill: var(--color-text); }

.pc-body { cursor: crosshair; }

/* === Tooltip popover === */
.pc-tip {
  position: absolute;
  transform: translateX(-50%);
  background: var(--color-card);
  border: 1px solid var(--color-line);
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 11px;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
  pointer-events: none;
  z-index: 10;
  min-width: 110px;
}
.pc-tip-time {
  color: var(--color-sub);
  font-size: 10px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--color-line);
  padding-bottom: 3px;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
}
.pc-tip-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  line-height: 1.5;
}
.pc-tip-label { color: var(--color-sub); }
.pc-tip-val { color: var(--color-text); font-weight: 600; }
.pc-tip-val.up   { color: #19C37D; }
.pc-tip-val.down { color: #f45b73; }
</style>
