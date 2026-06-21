<template>
  <div class="ot-page">
    <!-- 顶栏 -->
    <div class="ot-topbar">
      <button class="ot-back" @click="goBack">{{ t('common.back_prefix') }}</button>
      <div class="ot-title">
        {{ t('onchainBrc20.title', { tick: tick.toUpperCase() }) }}
      </div>
      <button class="ot-refresh" @click="reload" :disabled="loading">
        {{ loading ? '...' : '↻' }}
      </button>
    </div>

    <!-- 数据源横幅 -->
    <div class="ot-banner">
      <div class="ot-banner-l">
        <div class="ot-banner-h">{{ tick.toUpperCase() }} <span class="ot-banner-tag">{{ t('onchainBrc20.banner_tag') }}</span></div>
        <div class="ot-banner-sub">{{ t('onchainBrc20.banner_sub') }}</div>
      </div>
      <div class="ot-banner-r">
        <a :href="ordinalsUrl" target="_blank" class="ot-ordinals-link">
          🔗 ordinals.com
        </a>
      </div>
    </div>

    <!-- 加载态 -->
    <div v-if="loading && tickerStats === null" class="ot-loading">
      <div class="ot-spinner"></div>
      <div class="ot-loading-text">{{ t('onchainBrc20.loading_text') }}</div>
    </div>

    <!-- 空态 -->
    <div v-else-if="!loading && tickerStats === null" class="ot-empty">
      <div class="ot-empty-ico">😶</div>
      <div class="ot-empty-h">{{ t('onchainBrc20.empty_h', { tick: tick.toUpperCase() }) }}</div>
      <div class="ot-empty-p">{{ t('onchainBrc20.empty_p') }}</div>
      <div class="ot-empty-actions">
        <button class="ot-btn primary" @click="reload">{{ t('common.rescan') }}</button>
        <a :href="ordinalsUrl" target="_blank" class="ot-btn">{{ t('onchainBrc20.empty_ordinals_btn') }}</a>
      </div>
    </div>

    <template v-else-if="tickerStats">
      <!-- 统计卡 -->
      <div class="ot-stats-grid">
        <div class="ot-stat-card">
          <div class="ot-stat-label">{{ t('onchainBrc20.stat_total_ops') }}</div>
          <div class="ot-stat-val">{{ tickerStats.totalOps }}</div>
        </div>
        <div class="ot-stat-card deploy">
          <div class="ot-stat-label">🚀 Deploy</div>
          <div class="ot-stat-val">{{ tickerStats.deploys }}</div>
        </div>
        <div class="ot-stat-card mint">
          <div class="ot-stat-label">⛏ Mint</div>
          <div class="ot-stat-val">{{ tickerStats.mints }}</div>
        </div>
        <div class="ot-stat-card transfer">
          <div class="ot-stat-label">↔ Transfer</div>
          <div class="ot-stat-val">{{ tickerStats.transfers }}</div>
        </div>
      </div>

      <!-- 📊 mint 活跃度走势 (按 inscription_number 分 10 桶, CSS 柱状图) -->
      <div v-if="trendBuckets.length > 0 && tickerStats.totalOps >= 3" class="ot-trend-card">
        <div class="ot-trend-h">
          <span class="ot-trend-title">{{ t('onchainBrc20.trend_title') }}</span>
          <span class="ot-trend-tag">{{ t('onchainBrc20.trend_tag', { n: tickerOps.length, m: trendBuckets.length }) }}</span>
        </div>
        <!-- 🎚 类型过滤 chips (单选) -->
        <div class="ot-trend-chips">
          <span
            class="ot-trend-chip"
            :class="{ active: trendType === 'all' }"
            @click="trendType = 'all'; hoveredBucket = null"
          >{{ t('onchainBrc20.chip_all', { n: tickerStats.totalOps }) }}</span>
          <span
            v-if="tickerStats.mints > 0"
            class="ot-trend-chip mint"
            :class="{ active: trendType === 'mint' }"
            @click="trendType = 'mint'; hoveredBucket = null"
          >⛏ mint ({{ tickerStats.mints }})</span>
          <span
            v-if="tickerStats.transfers > 0"
            class="ot-trend-chip transfer"
            :class="{ active: trendType === 'transfer' }"
            @click="trendType = 'transfer'; hoveredBucket = null"
          >↔ transfer ({{ tickerStats.transfers }})</span>
          <span
            v-if="tickerStats.deploys > 0"
            class="ot-trend-chip deploy"
            :class="{ active: trendType === 'deploy' }"
            @click="trendType = 'deploy'; hoveredBucket = null"
          >🚀 deploy ({{ tickerStats.deploys }})</span>
        </div>
        <!-- 🪟 Hover/Tap Tooltip (显示当前选中桶详情) -->
        <div v-if="hoveredBucket !== null" class="ot-trend-tip">
          <div class="ot-trend-tip-row">
            <span class="ot-trend-tip-label">{{ t('onchainBrc20.tip_range') }}</span>
            <span class="ot-trend-tip-val">{{ trendByTime ? `${fmtRelative(trendBuckets[hoveredBucket].from)} ~ ${fmtRelative(trendBuckets[hoveredBucket].to)}` : `#${trendBuckets[hoveredBucket].from} ~ #${trendBuckets[hoveredBucket].to}` }}</span>
          </div>
          <div class="ot-trend-tip-row">
            <span class="ot-trend-tip-label">{{ t('onchainBrc20.tip_total') }}</span>
            <span class="ot-trend-tip-val mono">{{ trendBuckets[hoveredBucket].total }}</span>
          </div>
          <div class="ot-trend-tip-row" v-if="trendBuckets[hoveredBucket].deploys > 0">
            <span class="ot-trend-tip-label deploy">🚀 deploy</span>
            <span class="ot-trend-tip-val mono">{{ trendBuckets[hoveredBucket].deploys }}</span>
          </div>
          <div class="ot-trend-tip-row" v-if="trendBuckets[hoveredBucket].mints > 0">
            <span class="ot-trend-tip-label mint">⛏ mint</span>
            <span class="ot-trend-tip-val mono">{{ trendBuckets[hoveredBucket].mints }}</span>
          </div>
          <div class="ot-trend-tip-row" v-if="trendBuckets[hoveredBucket].transfers > 0">
            <span class="ot-trend-tip-label transfer">↔ transfer</span>
            <span class="ot-trend-tip-val mono">{{ trendBuckets[hoveredBucket].transfers }}</span>
          </div>
        </div>
        <div class="ot-trend-chart">
          <div
            v-for="(b, i) in trendBuckets"
            :key="i"
            class="ot-trend-col"
            :class="{ active: hoveredBucket === i }"
            @mouseenter="hoveredBucket = i"
            @mouseleave="hoveredBucket = null"
            @click="hoveredBucket = hoveredBucket === i ? null : i"
          >
            <div class="ot-trend-stack">
              <!-- 'all' 模式: 堆叠所有类型 seg -->
              <template v-if="trendType === 'all'">
                <div
                  v-if="b.deploys > 0"
                  class="ot-trend-seg deploy"
                  :style="{ height: `${(b.deploys / maxBucketByType) * 100}%` }"
                ></div>
                <div
                  v-if="b.mints > 0"
                  class="ot-trend-seg mint"
                  :style="{ height: `${(b.mints / maxBucketByType) * 100}%` }"
                ></div>
                <div
                  v-if="b.transfers > 0"
                  class="ot-trend-seg transfer"
                  :style="{ height: `${(b.transfers / maxBucketByType) * 100}%` }"
                ></div>
              </template>
              <!-- 单类模式: 只渲染选中类型的 seg, 视觉占满 -->
              <template v-else>
                <div
                  v-if="trendType === 'deploy' && b.deploys > 0"
                  class="ot-trend-seg deploy solo"
                  :style="{ height: `${(b.deploys / maxBucketByType) * 100}%` }"
                ></div>
                <div
                  v-if="trendType === 'mint' && b.mints > 0"
                  class="ot-trend-seg mint solo"
                  :style="{ height: `${(b.mints / maxBucketByType) * 100}%` }"
                ></div>
                <div
                  v-if="trendType === 'transfer' && b.transfers > 0"
                  class="ot-trend-seg transfer solo"
                  :style="{ height: `${(b.transfers / maxBucketByType) * 100}%` }"
                ></div>
              </template>
            </div>
          </div>
        </div>
        <div class="ot-trend-x">
          <span class="ot-trend-x-l">{{ t('onchainBrc20.x_early', { label: trendXMin }) }}</span>
          <span class="ot-trend-x-c">{{ trendByTime ? t('onchainBrc20.x_center_time') : t('onchainBrc20.x_center_num') }}</span>
          <span class="ot-trend-x-r">{{ t('onchainBrc20.x_new', { label: trendXMax }) }}</span>
        </div>
        <div class="ot-trend-legend">
          <span class="ot-trend-leg deploy">🚀 deploy</span>
          <span class="ot-trend-leg mint">⛏ mint</span>
          <span class="ot-trend-leg transfer">↔ transfer</span>
        </div>
      </div>

      <!-- Deploy 信息 (如果存在) -->
      <div v-if="tickerStats.maxSupply || tickerStats.limitPerMint" class="ot-deploy-info">
        <div class="ot-deploy-h">{{ t('onchainBrc20.deploy_h') }}</div>
        <div class="ot-deploy-grid">
          <div v-if="tickerStats.maxSupply" class="ot-deploy-row">
            <span class="ot-deploy-k">{{ t('onchainBrc20.deploy_max') }}</span>
            <span class="ot-deploy-v mono">{{ Number(tickerStats.maxSupply).toLocaleString() }}</span>
          </div>
          <div v-if="tickerStats.limitPerMint" class="ot-deploy-row">
            <span class="ot-deploy-k">{{ t('onchainBrc20.deploy_lim') }}</span>
            <span class="ot-deploy-v mono">{{ Number(tickerStats.limitPerMint).toLocaleString() }}</span>
          </div>
        </div>
      </div>

      <!-- 总量统计 -->
      <div v-if="tickerStats.totalAmt > 0" class="ot-total-card">
        <div class="ot-total-label">{{ t('onchainBrc20.total_label') }}</div>
        <div class="ot-total-val mono">{{ formatAmt(tickerStats.totalAmt) }}</div>
      </div>

      <!-- 操作历史 -->
      <div class="ot-history">
        <div class="ot-history-h">{{ t('onchainBrc20.history_h', { n: tickerOps.length }) }}</div>
        <div class="ot-history-list">
          <div
            v-for="(op, idx) in tickerOps"
            :key="op.inscriptionId + idx"
            class="ot-history-row"
            :class="`op-${op.op}`"
            @click="$router.push(`/inscription/single/${op.inscriptionId}`)"
          >
            <span class="ot-h-op">
              <template v-if="op.op === 'deploy'">🚀</template>
              <template v-else-if="op.op === 'mint'">⛏</template>
              <template v-else-if="op.op === 'transfer'">↔</template>
              <template v-else>?</template>
            </span>
            <span class="ot-h-op-text">{{ op.op.toUpperCase() }}</span>
            <span v-if="op.amt" class="ot-h-amt mono">{{ Number(op.amt).toLocaleString() }}</span>
            <span v-else-if="op.max" class="ot-h-amt mono">max {{ Number(op.max).toLocaleString() }}</span>
            <span class="ot-h-id mono">{{ op.inscriptionId.slice(0, 8) }}…</span>
            <span class="ot-h-arrow">›</span>
          </div>
        </div>
      </div>

      <!-- 跨市场验证 (用通用组件 EcosystemMarketCard) -->
      <EcosystemMarketCard
        :title="t('onchainBrc20.cross_title')"
        :subtitle="t('onchainBrc20.cross_sub', { tick: tick.toUpperCase() })"
        :markets="ecosystemMarkets"
      />

      <!-- 操作按钮 -->
      <div class="ot-actions">
        <button class="ot-btn primary" @click="$router.push(`/inscription/market?ticker=${tick.toUpperCase()}`)">
          {{ t('onchainBrc20.btn_market', { tick: tick.toUpperCase() }) }}
        </button>
        <button class="ot-btn" @click="$router.push(`/listings?type=brc20&id=${tick.toUpperCase()}`)">
          {{ t('onchainBrc20.btn_aggregated') }}
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import {
  fetchRecentBrc20Operations,
  aggregateBrc20ByTicker,
  type OnchainBrc20Op,
  type OnchainBrc20TickerStats,
} from '../services/ordinalsComApi'
import EcosystemMarketCard, { type EcosystemMarket } from '../components/EcosystemMarketCard.vue'
import { useT } from '@/i18n'

const { t } = useT()

const router = useRouter()
const route = useRoute()

const tick = computed(() => String(route.params.tick || '').toLowerCase())
const ordinalsUrl = computed(() =>
  tick.value
    ? `https://ordinals.com/inscriptions?metaprotocol=brc-20`
    : 'https://ordinals.com'
)

const loading = ref(false)
const allOps = ref<OnchainBrc20Op[]>([])

const tickerOps = computed(() =>
  allOps.value.filter(o => o.tick.toLowerCase() === tick.value)
)
const tickerStats = computed<OnchainBrc20TickerStats | null>(() => {
  const aggregated = aggregateBrc20ByTicker(tickerOps.value)
  return aggregated.length > 0 ? aggregated[0] : null
})

function goBack() {
  safeBack(router, 'inscription-market')
}

async function reload() {
  if (loading.value) return
  loading.value = true
  try {
    // 扫 100 条以提高 ticker 命中率 (最近 50 条命中率不够高)
    const ops = await fetchRecentBrc20Operations({ scanCount: 100 })
    allOps.value = ops
  } catch (e) {
    console.warn('[OnchainBrc20TickerPage] 拉取失败:', e)
  } finally {
    loading.value = false
  }
}

function formatAmt(n: number): string {
  if (!n || n <= 0) return '0'
  if (n >= 1e12) return (n / 1e12).toFixed(2) + 'T'
  if (n >= 1e9)  return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6)  return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3)  return (n / 1e3).toFixed(1) + 'K'
  return n.toLocaleString()
}

// === 📊 mint 活跃度走势 (优先按 RSS pubDate 时间分桶, 否则按 inscription_number) ===
interface TrendBucket {
  /** 桶起始数值 (timestamp ms / inscription_number) */
  from: number
  /** 桶结束数值 */
  to: number
  total: number
  deploys: number
  mints: number
  transfers: number
}
const BUCKET_COUNT = 10

/** 当前走势是否基于真实时间戳 */
const trendByTime = computed(() => {
  return allOps.value.some(o => typeof o.timestamp === 'number')
})

const trendBuckets = computed<TrendBucket[]>(() => {
  const tickerOpsArr = tickerOps.value
  if (tickerOpsArr.length < 3) return []

  // 优先按 timestamp 分桶 (更直观, 横轴是真实时间)
  if (trendByTime.value) {
    const refTs = allOps.value
      .map(o => o.timestamp)
      .filter((t): t is number => typeof t === 'number')
    if (refTs.length >= BUCKET_COUNT) {
      const minT = Math.min(...refTs)
      const maxT = Math.max(...refTs)
      if (maxT > minT) {
        const span = maxT - minT
        const step = Math.ceil(span / BUCKET_COUNT)
        const buckets: TrendBucket[] = []
        for (let i = 0; i < BUCKET_COUNT; i++) {
          const from = minT + i * step
          const to = i === BUCKET_COUNT - 1 ? maxT : (from + step - 1)
          buckets.push({ from, to, total: 0, deploys: 0, mints: 0, transfers: 0 })
        }
        for (const op of tickerOpsArr) {
          if (typeof op.timestamp !== 'number') continue
          let idx = Math.floor((op.timestamp - minT) / step)
          if (idx >= BUCKET_COUNT) idx = BUCKET_COUNT - 1
          if (idx < 0) idx = 0
          const b = buckets[idx]
          b.total++
          if (op.op === 'deploy') b.deploys++
          else if (op.op === 'mint') b.mints++
          else if (op.op === 'transfer') b.transfers++
        }
        return buckets
      }
    }
  }

  // Fallback: 按 inscription_number 分桶 (原 P15b 实现)
  const ops = tickerOpsArr.filter(o => typeof o.inscriptionNumber === 'number')
  if (ops.length < 3) return []
  const refOps = allOps.value.filter(o => typeof o.inscriptionNumber === 'number')
  if (refOps.length < BUCKET_COUNT) return []
  const refNumbers = refOps.map(o => o.inscriptionNumber as number)
  const minN = Math.min(...refNumbers)
  const maxN = Math.max(...refNumbers)
  if (maxN <= minN) return []
  const span = maxN - minN
  const step = Math.ceil(span / BUCKET_COUNT)
  const buckets: TrendBucket[] = []
  for (let i = 0; i < BUCKET_COUNT; i++) {
    const from = minN + i * step
    const to = i === BUCKET_COUNT - 1 ? maxN : (from + step - 1)
    buckets.push({ from, to, total: 0, deploys: 0, mints: 0, transfers: 0 })
  }
  for (const op of ops) {
    const n = op.inscriptionNumber as number
    let idx = Math.floor((n - minN) / step)
    if (idx >= BUCKET_COUNT) idx = BUCKET_COUNT - 1
    if (idx < 0) idx = 0
    const b = buckets[idx]
    b.total++
    if (op.op === 'deploy') b.deploys++
    else if (op.op === 'mint') b.mints++
    else if (op.op === 'transfer') b.transfers++
  }
  return buckets
})


/** 把 ms 时间戳格式化为 "X min ago" / "X h ago" 友好相对时间 */
function fmtRelative(ms: number): string {
  const diff = Date.now() - ms
  if (diff < 0) return 'now'
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'now'
  if (min < 60) return `${min}m ago`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  return `${d}d ago`
}

/** 当前 hover/tap 的桶 index (用于显示 tooltip) */
const hoveredBucket = ref<number | null>(null)

/** 走势图类型过滤 (用户用 chips 单选切换) */
type TrendType = 'all' | 'mint' | 'transfer' | 'deploy'
const trendType = ref<TrendType>('all')

/**
 * 根据 trendType 计算柱状图的最大值 (用于纵轴归一化).
 * 切到单一类型时, max 取该类的桶最大值, 让柱状图视觉占满.
 */
const maxBucketByType = computed(() => {
  const buckets = trendBuckets.value
  if (buckets.length === 0) return 1
  const t = trendType.value
  let m = 0
  for (const b of buckets) {
    let v = 0
    if (t === 'all') v = b.total
    else if (t === 'mint') v = b.mints
    else if (t === 'transfer') v = b.transfers
    else if (t === 'deploy') v = b.deploys
    if (v > m) m = v
  }
  return m || 1
})

const trendXMin = computed(() => {
  const b = trendBuckets.value[0]
  if (!b) return ''
  return trendByTime.value ? fmtRelative(b.from) : `#${b.from.toLocaleString()}`
})
const trendXMax = computed(() => {
  const b = trendBuckets.value[trendBuckets.value.length - 1]
  if (!b) return ''
  return trendByTime.value ? fmtRelative(b.to) : `#${b.to.toLocaleString()}`
})

// 跨市场链接 (Inscription / BRC-20 通用第三方数据源, 全部 公开免 key)
const ecosystemMarkets = computed<EcosystemMarket[]>(() => {
  const tu = tick.value.toUpperCase()
  return [
    {
      name: t('onchainBrc20.mk_ordinals_name'),
      url: 'https://ordinals.com/inscriptions?metaprotocol=brc-20',
      sub: t('onchainBrc20.mk_ordinals_sub'),
    },
    {
      name: '📊 unisat.io',
      url: `https://unisat.io/market/brc20?tick=${encodeURIComponent(tu)}`,
      sub: t('onchainBrc20.mk_unisat_sub'),
    },
    {
      name: t('onchainBrc20.mk_okx_name'),
      url: `https://www.okx.com/web3/marketplace/ordinals/brc20/token/${encodeURIComponent(tu)}`,
      sub: t('onchainBrc20.mk_okx_sub'),
    },
    {
      name: '🔍 ordiscan.com',
      url: `https://ordiscan.com/brc20/${encodeURIComponent(tu)}`,
      sub: t('onchainBrc20.mk_ordiscan_sub'),
    },
    {
      name: '🪙 best-in-slot.xyz (BIS)',
      url: `https://www.best-in-slot.xyz/brc20/${encodeURIComponent(tu.toLowerCase())}`,
      sub: t('onchainBrc20.mk_bis_sub'),
    },
    {
      name: '🐶 magic eden',
      url: `https://magiceden.io/runes`,
      sub: t('onchainBrc20.mk_magiceden_sub'),
    },
  ]
})

onMounted(reload)
watch(tick, () => { reload() })
</script>

<style scoped>
.ot-page {
  min-height: 100vh;
  padding: 0 0 80px;
  background: var(--bg, #0e1015);
  color: var(--text, #fff);
}

.ot-topbar {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: rgba(14, 16, 21, 0.95);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.ot-back {
  font-size: 16px;
  color: var(--text);
  background: transparent;
  border: none;
  cursor: pointer;
  font-family: inherit;
  padding: 4px 8px;
}
.ot-title {
  flex: 1;
  font-size: 15px;
  font-weight: 700;
  text-align: center;
}
.ot-refresh {
  background: rgba(247, 147, 26, 0.15);
  border: 1px solid rgba(247, 147, 26, 0.30);
  color: #9c8aff;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 700;
}
.ot-refresh:disabled { opacity: 0.5; cursor: not-allowed; }

.ot-banner {
  margin: 12px 16px;
  padding: 14px;
  display: flex;
  align-items: center;
  gap: 12px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.08), rgba(247, 147, 26, 0.02));
  border: 1px solid rgba(247, 147, 26, 0.30);
  border-radius: 12px;
}
.ot-banner-l { flex: 1; }
.ot-banner-h {
  font-size: 18px;
  font-weight: 800;
  color: #9c8aff;
  letter-spacing: 0.5px;
}
.ot-banner-tag {
  font-size: 10px;
  font-family: 'SF Mono', monospace;
  color: rgba(247, 147, 26, 0.85);
  background: rgba(247, 147, 26, 0.15);
  padding: 2px 6px;
  border-radius: 4px;
  margin-left: 6px;
  vertical-align: middle;
}
.ot-banner-sub {
  font-size: 11px;
  color: var(--sub, #707A8A);
  margin-top: 4px;
  font-family: 'SF Mono', Menlo, monospace;
}
.ot-ordinals-link {
  font-size: 11px;
  color: #9c8aff;
  text-decoration: none;
  padding: 6px 10px;
  background: rgba(247, 147, 26, 0.10);
  border: 1px solid rgba(247, 147, 26, 0.25);
  border-radius: 6px;
  white-space: nowrap;
}
.ot-ordinals-link:hover { background: rgba(247, 147, 26, 0.20); }

.ot-loading {
  text-align: center;
  padding: 60px 20px;
}
.ot-spinner {
  width: 36px;
  height: 36px;
  border: 3px solid rgba(247, 147, 26, 0.20);
  border-top-color: #9c8aff;
  border-radius: 50%;
  animation: ot-spin 0.8s linear infinite;
  margin: 0 auto 16px;
}
@keyframes ot-spin { to { transform: rotate(360deg); } }
.ot-loading-text {
  font-size: 12px;
  color: var(--sub, #707A8A);
}

.ot-empty {
  text-align: center;
  padding: 60px 20px;
}
.ot-empty-ico { font-size: 48px; opacity: 0.5; margin-bottom: 12px; }
.ot-empty-h { font-size: 14px; font-weight: 700; margin-bottom: 6px; }
.ot-empty-p { font-size: 11px; color: var(--sub, #707A8A); margin-bottom: 16px; line-height: 1.5; }
.ot-empty-actions { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }

.ot-stats-grid {
  margin: 12px 16px;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
@media (max-width: 480px) {
  .ot-stats-grid { grid-template-columns: repeat(2, 1fr); }
}
.ot-stat-card {
  padding: 12px 8px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  text-align: center;
}
.ot-stat-card.deploy { border-color: rgba(244, 91, 115, 0.30); background: rgba(244, 91, 115, 0.04); }
.ot-stat-card.mint { border-color: rgba(25, 195, 125, 0.30); background: rgba(25, 195, 125, 0.04); }
.ot-stat-card.transfer { border-color: rgba(247, 147, 26, 0.30); background: rgba(247, 147, 26, 0.04); }
.ot-stat-label {
  font-size: 10px;
  color: var(--sub, #707A8A);
  margin-bottom: 4px;
}
.ot-stat-val {
  font-size: 22px;
  font-weight: 800;
  font-family: 'SF Mono', Menlo, monospace;
}
.ot-stat-card.deploy .ot-stat-val { color: #ff7878; }
.ot-stat-card.mint .ot-stat-val { color: #6bd76b; }
.ot-stat-card.transfer .ot-stat-val { color: #6cb5ff; }

/* === 📊 操作活跃度走势卡 (CSS 柱状图) === */
.ot-trend-card {
  margin: 12px 16px;
  padding: 14px 12px 10px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
}
.ot-trend-h {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.ot-trend-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--text, #fff);
}
.ot-trend-tag {
  font-size: 10px;
  font-family: 'SF Mono', monospace;
  color: var(--sub, #707A8A);
}
.ot-trend-chart {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 80px;
  padding: 6px 4px 4px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.ot-trend-col {
  flex: 1;
  height: 100%;
  display: flex;
  align-items: flex-end;
  cursor: pointer;
  transition: filter 0.15s, transform 0.15s;
}
.ot-trend-col:hover,
.ot-trend-col.active { filter: brightness(1.4); transform: scaleY(1.04); transform-origin: bottom; }
.ot-trend-col.active { filter: brightness(1.6); }

/* === 🪟 走势图 hover/tap tooltip === */
.ot-trend-tip {
  margin: 0 0 8px;
  padding: 10px 12px;
  background: rgba(247, 147, 26, 0.10);
  border: 1px solid rgba(247, 147, 26, 0.30);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  animation: tip-in 0.15s ease;
}
@keyframes tip-in {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}
.ot-trend-tip-row {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  align-items: center;
}
.ot-trend-tip-label {
  color: var(--sub, #707A8A);
  font-weight: 600;
}
.ot-trend-tip-label.deploy { color: #ff7878; }
.ot-trend-tip-label.mint { color: #6bd76b; }
.ot-trend-tip-label.transfer { color: #6cb5ff; }
.ot-trend-tip-val {
  color: var(--text, #fff);
  font-weight: 700;
  font-family: 'SF Mono', monospace;
  font-size: 11px;
}
.ot-trend-tip-val.mono { font-family: 'SF Mono', Menlo, monospace; }

/* === 🎚 走势图类型过滤 chips === */
.ot-trend-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0 0 8px;
}
.ot-trend-chip {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 12px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  user-select: none;
  background: rgba(255, 255, 255, 0.04);
  color: var(--sub, #707A8A);
  border: 1px solid rgba(255, 255, 255, 0.08);
  transition: background 0.15s, color 0.15s, border 0.15s;
}
.ot-trend-chip:hover { background: rgba(255, 255, 255, 0.08); }
.ot-trend-chip.active {
  background: var(--orange, #f7931a);
  color: #000;
  border-color: var(--orange, #f7931a);
}
.ot-trend-chip.mint.active { background: #6bd76b; border-color: #6bd76b; color: #000; }
.ot-trend-chip.transfer.active { background: #6cb5ff; border-color: #6cb5ff; color: #000; }
.ot-trend-chip.deploy.active { background: #ff7878; border-color: #ff7878; color: #000; }

/* solo 模式: 单类型柱样式略宽, 视觉清晰 */
.ot-trend-seg.solo { border-radius: 3px 3px 0 0; }
.ot-trend-stack {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column-reverse;
  border-radius: 3px 3px 0 0;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.02);
}
.ot-trend-seg {
  width: 100%;
  min-height: 1px;
  transition: height 0.4s ease;
}
.ot-trend-seg.deploy { background: linear-gradient(180deg, #F45B73, #d32f2f); }
.ot-trend-seg.mint { background: linear-gradient(180deg, #19C37D, #388e3c); }
.ot-trend-seg.transfer { background: linear-gradient(180deg, #707A8A, #4a525f); } /* () 灰→蓝 → 同色系灰深浅 (与 deploy 红/mint 绿同色系处理) */
.ot-trend-x {
  display: flex;
  justify-content: space-between;
  font-size: 9px;
  color: var(--sub, #707A8A);
  font-family: 'SF Mono', monospace;
  margin-top: 6px;
  padding: 0 2px;
}
.ot-trend-x-c { opacity: 0.6; }
.ot-trend-legend {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin-top: 8px;
  font-size: 10px;
  font-family: 'SF Mono', monospace;
}
.ot-trend-leg.deploy { color: #ff7878; }
.ot-trend-leg.mint { color: #6bd76b; }
.ot-trend-leg.transfer { color: #6cb5ff; }

.ot-deploy-info {
  margin: 12px 16px;
  padding: 12px;
  background: rgba(244, 91, 115, 0.05);
  border: 1px solid rgba(244, 91, 115, 0.20);
  border-radius: 10px;
}
.ot-deploy-h {
  font-size: 12px;
  font-weight: 700;
  color: #ff7878;
  margin-bottom: 8px;
}
.ot-deploy-grid {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ot-deploy-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  padding: 4px 0;
}
.ot-deploy-k { color: var(--sub, #707A8A); }
.ot-deploy-v { font-weight: 600; }
.mono { font-family: 'SF Mono', Menlo, monospace; }

.ot-total-card {
  margin: 12px 16px;
  padding: 16px;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.06), rgba(25, 195, 125, 0.01));
  border: 1px solid rgba(25, 195, 125, 0.25);
  border-radius: 10px;
  text-align: center;
}
.ot-total-label {
  font-size: 10px;
  color: var(--sub, #707A8A);
  margin-bottom: 6px;
  font-family: 'SF Mono', Menlo, monospace;
}
.ot-total-val {
  font-size: 28px;
  font-weight: 800;
  color: #6bd76b;
  letter-spacing: 0.5px;
}

.ot-history {
  margin: 16px 16px 12px;
}
.ot-history-h {
  font-size: 13px;
  font-weight: 700;
  margin-bottom: 8px;
  color: var(--text, #fff);
}
.ot-history-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ot-history-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;
}
.ot-history-row:hover {
  border-color: rgba(247, 147, 26, 0.45);
  background: rgba(247, 147, 26, 0.06);
  transform: translateX(2px);
}
.ot-history-row.op-deploy { border-left: 3px solid #F45B73; }
.ot-history-row.op-mint   { border-left: 3px solid #19C37D; }
.ot-history-row.op-transfer { border-left: 3px solid #707A8A; }
.ot-h-op { font-size: 16px; }
.ot-h-op-text {
  font-size: 11px;
  font-weight: 800;
  font-family: 'SF Mono', monospace;
  letter-spacing: 0.5px;
  min-width: 70px;
}
.ot-history-row.op-deploy .ot-h-op-text { color: #ff7878; }
.ot-history-row.op-mint .ot-h-op-text { color: #6bd76b; }
.ot-history-row.op-transfer .ot-h-op-text { color: #6cb5ff; }
.ot-h-amt {
  flex: 1;
  font-size: 12px;
  color: var(--text, #fff);
}
.ot-h-id {
  font-size: 10px;
  color: var(--sub, #707A8A);
}
.ot-h-arrow {
  font-size: 16px;
  color: var(--sub, #707A8A);
  font-weight: 700;
}

.ot-actions {
  margin: 16px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.ot-btn {
  padding: 10px 14px;
  border: 1px solid rgba(247, 147, 26, 0.30);
  background: rgba(247, 147, 26, 0.10);
  border-radius: 8px;
  font-size: 12px;
  font-weight: 700;
  color: #9c8aff;
  cursor: pointer;
  font-family: inherit;
  flex: 1;
  white-space: nowrap;
  text-decoration: none;
  text-align: center;
  display: inline-block;
}
.ot-btn:hover { background: rgba(247, 147, 26, 0.20); border-color: #6750f5; }
.ot-btn.primary {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  border-color: #6750f5;
  color: #fff;
}
.ot-btn.primary:hover { filter: brightness(1.1); }
</style>
