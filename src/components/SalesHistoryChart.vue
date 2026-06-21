<!--
  SalesHistoryChart.vue — 集合 30d 历史成交价格图

  数据源: services/magicEdenApi (kind=buying_broadcasted) 提取 sales 事件
          ([SAFETY-SCRUBBED] demo 版经中性化, 不连真实第三方 API).
  渲染: SVG scatter (每笔成交一个点) + 平均价虚线.

  通用 钱包集合详情的"成交记录"视图.
-->
<template>
  <div class="sh-chart">
    <div class="sh-header">
      <span class="sh-title">📊 30d 成交记录</span>
      <span v-if="stats" class="sh-stats">
        <span>{{ stats.count }} 笔</span>
        <span class="sh-stat-sep">·</span>
        <span>均价 <b>{{ formatSats(stats.avg) }}</b></span>
      </span>
    </div>

    <div v-if="loading" class="sh-loading">
      <div class="sh-spinner"></div>
    </div>
    <div v-else-if="errMsg" class="sh-error">⚠ {{ errMsg }}</div>
    <div v-else-if="sales.length === 0" class="sh-empty">
      30 天内暂无成交记录
    </div>
    <template v-else>
      <!-- SVG scatter chart -->
      <div class="sh-chart-wrap">
        <svg
          :viewBox="`0 0 ${W} ${H}`"
          preserveAspectRatio="none"
          class="sh-svg"
        >
          <!-- 平均价虚线 -->
          <line
            v-if="stats"
            :x1="0" :y1="yFor(stats.avg)"
            :x2="W" :y2="yFor(stats.avg)"
            stroke="rgba(247, 147, 26, 0.4)"
            stroke-width="1"
            stroke-dasharray="4 3"
          />
          <!-- 散点 -->
          <circle
            v-for="(s, i) in sales"
            :key="i"
            :cx="xFor(s.timestamp)"
            :cy="yFor(s.price)"
            r="2.5"
            :fill="dotColor(s.price)"
            :title="`${formatSats(s.price)} · ${formatTimeAgo(s.timestamp)}`"
          />
          <!-- 趋势线 (相邻点连接) -->
          <polyline
            v-if="sales.length > 1"
            :points="trendPoints"
            fill="none"
            stroke="rgba(247, 147, 26, 0.3)"
            stroke-width="1"
            stroke-linejoin="round"
          />
        </svg>
        <!-- Y 轴标签 -->
        <div class="sh-y-labels">
          <span>{{ formatSats(yMax) }}</span>
          <span>{{ formatSats(yMin) }}</span>
        </div>
      </div>

      <!-- 统计 -->
      <div class="sh-summary" v-if="stats">
        <div class="sh-summary-item">
          <span class="sh-summary-label">最高</span>
          <span class="sh-summary-value up">{{ formatSats(stats.max) }}</span>
        </div>
        <div class="sh-summary-item">
          <span class="sh-summary-label">最低</span>
          <span class="sh-summary-value down">{{ formatSats(stats.min) }}</span>
        </div>
        <div class="sh-summary-item">
          <span class="sh-summary-label">总成交</span>
          <span class="sh-summary-value">{{ formatSats(stats.totalVolume) }}</span>
        </div>
        <div class="sh-summary-item">
          <span class="sh-summary-label">中位数</span>
          <span class="sh-summary-value">{{ formatSats(stats.median) }}</span>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { getCollectionActivities } from '../services/magicEdenApi'

const props = defineProps<{
  symbol: string
}>()

interface Sale {
  timestamp: number  // unix ms
  price: number      // sats
}

const sales = ref<Sale[]>([])
const loading = ref(false)
const errMsg = ref('')

let abortCtrl: AbortController | null = null

// SVG 尺寸
const W = 280
const H = 80

const yMax = computed(() => sales.value.length ? Math.max(...sales.value.map(s => s.price)) : 0)
const yMin = computed(() => sales.value.length ? Math.min(...sales.value.map(s => s.price)) : 0)
const tMin = computed(() => sales.value.length ? Math.min(...sales.value.map(s => s.timestamp)) : 0)
const tMax = computed(() => sales.value.length ? Math.max(...sales.value.map(s => s.timestamp)) : 0)

const stats = computed(() => {
  if (sales.value.length === 0) return null
  const prices = sales.value.map(s => s.price).sort((a, b) => a - b)
  const sum = prices.reduce((a, b) => a + b, 0)
  return {
    count: sales.value.length,
    avg: sum / prices.length,
    max: prices[prices.length - 1],
    min: prices[0],
    median: prices[Math.floor(prices.length / 2)],
    totalVolume: sum,
  }
})

const trendPoints = computed(() => {
  return [...sales.value]
    .sort((a, b) => a.timestamp - b.timestamp)
    .map(s => `${xFor(s.timestamp).toFixed(1)},${yFor(s.price).toFixed(1)}`)
    .join(' ')
})

function xFor(ts: number): number {
  if (tMax.value === tMin.value) return W / 2
  return ((ts - tMin.value) / (tMax.value - tMin.value)) * W
}

function yFor(price: number): number {
  if (yMax.value === yMin.value) return H / 2
  // 反转 Y (上高下低)
  return H - ((price - yMin.value) / (yMax.value - yMin.value)) * H
}

function dotColor(price: number): string {
  if (!stats.value) return '#f7931a'
  if (price > stats.value.avg * 1.1) return '#19c37d'  // 高于均价 10% (绿)
  if (price < stats.value.avg * 0.9) return '#F45B73'  // 低于均价 10% (红)
  return '#f7931a'  // 均价附近 (橙)
}

function formatSats(s: number): string {
  if (s >= 1e8) return (s / 1e8).toFixed(3) + ' BTC'
  if (s >= 1e6) return (s / 1e6).toFixed(2) + 'M'
  if (s >= 1e3) return (s / 1e3).toFixed(1) + 'k'
  return s.toLocaleString()
}

function formatTimeAgo(ts: number): string {
  const diff = (Date.now() - ts) / 1000
  if (diff < 3600) return `${Math.floor(diff / 60)}m`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`
  return `${Math.floor(diff / 86400)}d`
}

async function load() {
  if (!props.symbol) return
  abortCtrl?.abort()
  abortCtrl = new AbortController()
  loading.value = true
  errMsg.value = ''
  try {
    const list = await getCollectionActivities(props.symbol, {
      kind: 'buying_broadcasted',
      limit: 200,
      signal: abortCtrl.signal,
    })
    const cutoff = Date.now() - 30 * 86400 * 1000  // 30 天
    sales.value = (list ?? [])
      .filter(a => a.salePrice && a.createdAt)
      .map(a => ({
        timestamp: new Date(a.createdAt!).getTime(),
        price: a.salePrice!,
      }))
      .filter(s => s.timestamp >= cutoff)
  } catch (e: any) {
    if (e.name !== 'AbortError') errMsg.value = e.message ?? '加载失败'
  } finally {
    loading.value = false
  }
}

watch(() => props.symbol, () => {
  sales.value = []
  load()
})

onMounted(load)
onBeforeUnmount(() => abortCtrl?.abort())
</script>

<style scoped>
.sh-chart {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px 14px;
}
.sh-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 10px;
  font-size: 12px;
}
.sh-title { font-weight: 700; }
.sh-stats {
  display: flex; gap: 6px; align-items: center;
  color: var(--sub);
  font-size: 11px;
}
.sh-stats b { color: var(--orange, #f7931a); font-family: 'SF Mono', monospace; }
.sh-stat-sep { color: var(--muted, #5b6068); }

.sh-loading,
.sh-error,
.sh-empty {
  text-align: center;
  padding: 30px 0;
  color: var(--sub);
  font-size: 11px;
}
.sh-spinner {
  width: 22px; height: 22px;
  border: 2px solid var(--line);
  border-top-color: var(--orange);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin: 0 auto;
}
@keyframes spin { to { transform: rotate(360deg); } }
.sh-error { color: #F45B73; }

.sh-chart-wrap {
  position: relative;
  margin-bottom: 12px;
}
.sh-svg {
  width: 100%;
  height: 80px;
  display: block;
}
.sh-y-labels {
  position: absolute;
  top: 0; right: 4px;
  height: 100%;
  display: flex; flex-direction: column;
  justify-content: space-between;
  font-size: 9px;
  color: var(--muted, #5b6068);
  font-family: 'SF Mono', monospace;
  pointer-events: none;
}

.sh-summary {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  padding-top: 10px;
  border-top: 1px dashed var(--line);
}
.sh-summary-item {
  text-align: center;
}
.sh-summary-label {
  display: block;
  font-size: 9px;
  color: var(--sub);
}
.sh-summary-value {
  display: block;
  font-size: 11px; font-weight: 700;
  margin-top: 2px;
  font-family: 'SF Mono', monospace;
}
.up { color: #19c37d; }
.down { color: #F45B73; }
</style>
