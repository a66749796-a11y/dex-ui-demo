<!--
  HolderDistributionChart.vue — 集合持仓 top 10 分布饼图

  数据源: services/magicEdenApi holders (优先) → fallback 到 activities 推断 top buyers
          ([SAFETY-SCRUBBED] demo 版经中性化, 不连真实第三方 API).
  渲染: SVG 圆环图 + Top 10 列表.

  通用 钱包集合详情的 holder 分布视图.
-->
<template>
  <div class="hd-chart">
    <div class="hd-header">
      <span class="hd-title">👥 持仓分布</span>
      <span v-if="holders.length > 0" class="hd-meta">
        Top 10 占比 <b>{{ top10Pct.toFixed(1) }}%</b>
      </span>
    </div>

    <div v-if="loading" class="hd-loading">
      <div class="hd-spinner"></div>
    </div>
    <div v-else-if="errMsg" class="hd-error">⚠ {{ errMsg }}</div>
    <div v-else-if="holders.length === 0" class="hd-empty">
      <div class="hd-empty-icon">👥</div>
      <div>暂无 holder 数据</div>
      <div class="hd-empty-sub">数据源不可用 (ME holders API 未暴露 + activities 无成交)</div>
    </div>
    <div v-else class="hd-body">
      <!-- SVG 饼图 -->
      <div class="hd-pie-wrap">
        <svg viewBox="0 0 100 100" class="hd-pie">
          <circle cx="50" cy="50" r="40" fill="none" stroke="var(--bg, #0d0d0f)" stroke-width="20" />
          <!-- 切片 -->
          <circle
            v-for="(slice, i) in slices"
            :key="i"
            cx="50" cy="50" r="40"
            fill="none"
            :stroke="slice.color"
            stroke-width="20"
            :stroke-dasharray="`${slice.dashLen} ${251.327 - slice.dashLen}`"
            :stroke-dashoffset="-slice.dashOffset"
            transform="rotate(-90 50 50)"
            stroke-linecap="butt"
          >
            <title>{{ shortAddr(slice.address) }}: {{ slice.count }} ({{ slice.pct.toFixed(1) }}%)</title>
          </circle>
          <!-- 中心文字 -->
          <text x="50" y="46" text-anchor="middle" class="hd-pie-num" fill="currentColor">{{ holders.length }}</text>
          <text x="50" y="58" text-anchor="middle" class="hd-pie-label" fill="currentColor">holders</text>
        </svg>
      </div>

      <!-- Top 10 列表 -->
      <div class="hd-list">
        <div
          v-for="(h, i) in topHolders"
          :key="h.address"
          class="hd-row"
        >
          <span class="hd-rank">#{{ i + 1 }}</span>
          <span class="hd-dot" :style="{ background: colorFor(i) }"></span>
          <a
            :href="addressExplorerUrl(h.address, walletStore.network)"
            target="_blank"
            class="hd-addr"
            :title="h.address"
          >
            {{ shortAddr(h.address) }} ↗
          </a>
          <span class="hd-count">{{ h.count }} 件</span>
          <span class="hd-pct" :style="{ color: colorFor(i) }">
            {{ h.percentage?.toFixed(1) ?? '—' }}%
          </span>
        </div>
      </div>
    </div>

    <div v-if="holders.length > 0" class="hd-footer">
      数据来源: {{ source }} · 仅 top 20
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { getCollectionHolders, type MeHolder } from '../services/magicEdenApi'
import { useWalletStore } from '../stores/useWalletStore'
import { addressExplorerUrl } from '../utils/explorerUrl'

const walletStore = useWalletStore()

const props = defineProps<{
  symbol: string
}>()

const holders = ref<MeHolder[]>([])
const loading = ref(false)
const errMsg = ref('')
const source = ref('Magic Eden')

let abortCtrl: AbortController | null = null

// 调色板 (10 种区分度高的颜色)
const PALETTE = [
  '#f7931a', '#19c37d', '#707A8A', '#a855f7', '#ec4899',
  '#F7931A', '#19C37D', '#84cc16', '#f43f5e', '#8b5cf6',
]

const topHolders = computed(() => holders.value.slice(0, 10))

const top10Pct = computed(() => {
  return topHolders.value.reduce((sum, h) => sum + (h.percentage ?? 0), 0)
})

interface Slice {
  address: string
  count: number
  pct: number
  color: string
  dashLen: number
  dashOffset: number
}

// 圆周长 = 2 * π * 40 ≈ 251.327
const CIRCUMFERENCE = 251.327

const slices = computed<Slice[]>(() => {
  const list = topHolders.value
  if (list.length === 0) return []

  // 计算 top10 总和 + "其他" 占比
  const top10Sum = list.reduce((sum, h) => sum + (h.percentage ?? 0), 0)
  const total = Math.max(top10Sum, 1)

  let cumulative = 0
  const result: Slice[] = []

  for (let i = 0; i < list.length; i++) {
    const h = list[i]
    const pct = (h.percentage ?? 0) / total * 100
    const dashLen = (pct / 100) * CIRCUMFERENCE
    result.push({
      address: h.address,
      count: h.count,
      pct,
      color: PALETTE[i % PALETTE.length],
      dashLen,
      dashOffset: cumulative,
    })
    cumulative += dashLen
  }
  return result
})

function colorFor(i: number): string {
  return PALETTE[i % PALETTE.length]
}

function shortAddr(a: string): string {
  if (!a) return ''
  return a.length <= 14 ? a : a.slice(0, 8) + '…' + a.slice(-6)
}

async function load() {
  if (!props.symbol) return
  abortCtrl?.abort()
  abortCtrl = new AbortController()
  loading.value = true
  errMsg.value = ''
  try {
    const list = await getCollectionHolders(props.symbol, { signal: abortCtrl.signal })
    holders.value = list
    source.value = list.length > 0
      ? (list[0].percentage !== undefined && list[0].percentage > 50 ? 'Magic Eden' : 'Activities 推断 (top buyers)')
      : 'Magic Eden'
  } catch (e: any) {
    if (e.name !== 'AbortError') errMsg.value = e.message ?? '加载失败'
  } finally {
    loading.value = false
  }
}

watch(() => props.symbol, () => {
  holders.value = []
  load()
})

onMounted(load)
onBeforeUnmount(() => abortCtrl?.abort())
</script>

<style scoped>
.hd-chart {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px 14px;
}
.hd-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 12px;
  padding-bottom: 10px;
  border-bottom: 1px dashed var(--line);
  font-size: 12px;
}
.hd-title { font-weight: 700; }
.hd-meta {
  font-size: 11px;
  color: var(--sub);
}
.hd-meta b {
  color: var(--orange, #f7931a);
  font-family: 'SF Mono', monospace;
}

.hd-loading,
.hd-error,
.hd-empty {
  text-align: center;
  padding: 30px 0;
  color: var(--sub);
  font-size: 11px;
}
.hd-empty-icon { font-size: 32px; margin-bottom: 6px; }
.hd-empty-sub { font-size: 10px; margin-top: 4px; color: var(--muted, #5b6068); }
.hd-spinner {
  width: 22px; height: 22px;
  border: 2px solid var(--line);
  border-top-color: var(--orange);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin: 0 auto;
}
@keyframes spin { to { transform: rotate(360deg); } }
.hd-error { color: #F45B73; }

.hd-body {
  display: flex;
  gap: 14px;
  align-items: center;
}
.hd-pie-wrap {
  flex-shrink: 0;
  width: 110px;
  position: relative;
}
.hd-pie {
  width: 100%;
  height: 110px;
  display: block;
}
.hd-pie-num {
  font-size: 14px;
  font-weight: 700;
  font-family: 'SF Mono', monospace;
}
.hd-pie-label {
  font-size: 6px;
  fill: var(--sub);
}

.hd-list {
  flex: 1;
  min-width: 0;
  max-height: 200px;
  overflow-y: auto;
}
.hd-row {
  display: flex; align-items: center; gap: 6px;
  font-size: 11px;
  padding: 4px 0;
  border-bottom: 1px solid var(--line);
}
.hd-row:last-child { border-bottom: none; }
.hd-rank {
  width: 22px;
  font-family: 'SF Mono', monospace;
  color: var(--sub);
  font-size: 10px;
  flex-shrink: 0;
}
.hd-dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.hd-addr {
  flex: 1;
  min-width: 0;
  font-family: monospace;
  color: var(--text);
  text-decoration: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hd-addr:hover { color: var(--orange); }
.hd-count {
  font-family: 'SF Mono', monospace;
  font-size: 10px;
  color: var(--sub);
  flex-shrink: 0;
}
.hd-pct {
  font-family: 'SF Mono', monospace;
  font-size: 11px;
  font-weight: 700;
  width: 44px;
  text-align: right;
  flex-shrink: 0;
}

.hd-footer {
  font-size: 9px;
  color: var(--muted, #5b6068);
  text-align: center;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--line);
}
</style>
