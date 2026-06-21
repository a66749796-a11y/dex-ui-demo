<template>
  <div class="id-page">
    <!-- 顶栏 -->
    <header class="id-top">
      <button class="id-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
      <h1 class="id-title">{{ ticker }}</h1>
      <button class="id-fav" @click="toggleFav" :class="{ active: isFav }">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" :stroke="isFav ? '#f7931a' : 'currentColor'" :fill-rule="isFav ? 'evenodd' : 'nonzero'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path :fill="isFav ? '#f7931a' : 'none'" d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
        </svg>
      </button>
    </header>

    <!-- Hero: 地板价 + 24h 变化 + Sparkline -->
    <div class="id-hero">
      <div class="id-hero-left">
        <div class="id-hero-icon" :style="{ background: tickerColor }">{{ ticker.charAt(0) }}</div>
        <div class="id-hero-info">
          <div class="id-hero-name">{{ ticker }}</div>
          <div class="id-hero-protocol">BRC-20 · BTC</div>
        </div>
      </div>
      <div class="id-hero-price">
        <div class="id-hero-floor">
          <span class="id-floor-num">{{ deployInfo.floor.toLocaleString() }}</span>
          <span class="id-floor-unit">sats</span>
        </div>
        <div class="id-hero-change" :class="changeClass">
          {{ deployInfo.change24h >= 0 ? '+' : '' }}{{ deployInfo.change24h.toFixed(2) }}%
        </div>
      </div>
    </div>

    <!-- Sparkline 24h -->
    <div class="id-spark">
      <svg viewBox="0 0 320 60" preserveAspectRatio="none" class="id-spark-svg">
        <path :d="sparkPath" :stroke="changeClass === 'up' ? '#19C37D' : '#f45b73'" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path :d="sparkArea" :fill="changeClass === 'up' ? 'rgba(25, 195, 125, 0.15)' : 'rgba(244,91,115,0.15)'"/>
      </svg>
    </div>

    <!-- 统计 -->
    <div class="id-stats">
      <div class="id-stat">
        <div class="id-stat-label">24h 量</div>
        <div class="id-stat-val">{{ deployInfo.volume24h }} BTC</div>
      </div>
      <div class="id-stat">
        <div class="id-stat-label">{{ t('inscription.holders') }}</div>
        <div class="id-stat-val">{{ deployInfo.holders.toLocaleString() }}</div>
      </div>
      <div class="id-stat">
        <div class="id-stat-label">{{ t('ordnft.field.items') }}</div>
        <div class="id-stat-val">{{ formatSupply(deployInfo.maxSupply) }}</div>
      </div>
      <div class="id-stat">
        <div class="id-stat-label">铸造率</div>
        <div class="id-stat-val">{{ progressPct.toFixed(1) }}%</div>
      </div>
    </div>

    <!-- Tabs -->
    <div class="id-tabs">
      <span :class="{ active: tab === 'listings' }" @click="tab = 'listings'">在售 {{ listings.length }}</span>
      <span :class="{ active: tab === 'holders' }" @click="tab = 'holders'">{{ t('inscription.holders') }}</span>
      <span :class="{ active: tab === 'activity' }" @click="tab = 'activity'">转移记录</span>
    </div>

    <!-- 在售列表 -->
    <div v-if="tab === 'listings'" class="id-section">
      <div class="id-listings-head">
        <span>共 {{ listings.length }} 单 · 平均 {{ avgPrice }} sats</span>
        <span class="id-sort" @click="toggleSort">价格 {{ sortDir === 'asc' ? '↑' : '↓' }}</span>
      </div>
      <div class="id-listings">
        <div v-for="l in sortedListings" :key="l.id" class="id-listing" @click="onListingClick(l)">
          <div class="id-listing-left">
            <div class="id-listing-amount">{{ l.amount.toLocaleString() }}</div>
            <div class="id-listing-seller">{{ shortAddr(l.seller) }}</div>
          </div>
          <div class="id-listing-right">
            <div class="id-listing-unit">{{ l.unitPrice.toLocaleString() }} sats</div>
            <div class="id-listing-total">≈ {{ (l.totalSats / 1e8).toFixed(8) }} BTC</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 持有人 Top10 -->
    <div v-else-if="tab === 'holders'" class="id-section">
      <div class="id-holders">
        <div v-for="(h, i) in holders" :key="h.address" class="id-holder">
          <span class="id-holder-rank" :class="{ top3: i < 3 }">{{ i + 1 }}</span>
          <span class="id-holder-addr">{{ shortAddr(h.address) }}</span>
          <span class="id-holder-amount">{{ h.amount.toLocaleString() }}</span>
          <span class="id-holder-pct">{{ h.pct.toFixed(2) }}%</span>
        </div>
      </div>
    </div>

    <!-- 活动 -->
    <div v-else class="id-section">
      <div class="id-activity">
        <div v-for="a in activities" :key="a.id" class="id-act">
          <div class="id-act-icon" :class="a.type">
            <svg v-if="a.type === 'mint'" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
            <svg v-else-if="a.type === 'transfer'" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" stroke-width="2"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
            <svg v-else viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
          </div>
          <div class="id-act-text">
            <div class="id-act-action">{{ actionLabel(a.type) }} {{ a.amount.toLocaleString() }}</div>
            <div class="id-act-from">
              <span v-if="a.type === 'transfer'">{{ shortAddr(a.from) }} → {{ shortAddr(a.to) }}</span>
              <span v-else>{{ shortAddr(a.to) }}</span>
            </div>
          </div>
          <div class="id-act-meta">
            <div v-if="a.totalSats" class="id-act-price">{{ (a.totalSats / 1e8).toFixed(6) }} BTC</div>
            <div class="id-act-time">{{ relTime(a.timestamp) }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部 CTA -->
    <div class="id-cta">
      <button class="id-cta-mint" @click="goMint">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
        {{ t('brc20.mint') }}
      </button>
      <button class="id-cta-buy" @click="goBuy">
        立即买入 ({{ deployInfo.floor }} sats)
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { haptic } from '../utils/haptic'
import { toast } from '../stores/useToastStore'
import { api, isIndexerEnabled, isBackendEnabled } from '../api/backend'
import { useTickersStore } from '@/stores/useTickersStore'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()

const ticker = computed(() => String(route.params.ticker ?? 'ORDI').toUpperCase())
const tab = ref<'listings' | 'holders' | 'activity'>('listings')
const sortDir = ref<'asc' | 'desc'>('asc')
const isFav = ref(false)

interface DeployInfo {
  ticker: string
  floor: number
  change24h: number
  volume24h: string
  holders: number
  maxSupply: number
  minted: number
}

interface Listing {
  id: string
  amount: number
  unitPrice: number
  totalSats: number
  seller: string
}

interface Holder {
  address: string
  amount: number
  pct: number
}

interface Activity {
  id: string
  type: 'mint' | 'transfer' | 'list'
  amount: number
  from: string
  to: string
  totalSats?: number
  timestamp: number
}

const tickersStore = useTickersStore()

const deployInfo = ref<DeployInfo>({
  ticker: ticker.value, floor: 0, change24h: 0, volume24h: '0',
  holders: 0, maxSupply: 0, minted: 0,
})

// === 加载真实数据 (索引器优先, dex ticker 兜底, 不用 mock) ===
async function loadDeployInfo() {
  const next: Partial<DeployInfo> = {}
  // 1) indexer 数据
  if (isIndexerEnabled()) {
    try {
      const [deploy, market] = await Promise.allSettled([
        api.brc20Deploy(ticker.value),
        api.brc20MarketStat(ticker.value),
      ])
      if (deploy.status === 'fulfilled') {
        next.ticker = deploy.value.ticker
        next.maxSupply = parseFloat(deploy.value.max_supply) || 0
        next.minted = parseFloat(deploy.value.minted) || 0
        next.holders = deploy.value.holders
      }
      if (market.status === 'fulfilled') {
        next.floor = market.value.floor_price_sats
        next.change24h = (market.value.change_24h ?? 0) * 100
        next.volume24h = market.value.volume_24h_btc
      }
    } catch (e) {
      console.warn('detail: 索引器请求失败', e)
    }
  }
  // 2) dex ticker 兜底: floor / change24h 缺失时用 dex 行情数据填充
  if (!next.floor || !next.change24h) {
    await tickersStore.fetch()
    const tk = tickersStore.coreTickers.find(
      (t: any) => (t.base_symbol ?? t.symbol ?? '').toUpperCase() === ticker.value.toUpperCase()
    )
    if (tk) {
      if (!next.floor && tk.last_price) {
        next.floor = Math.round(Number(tk.last_price) * 1e8)
      }
      if (!next.change24h && tk.change_24h != null) {
        next.change24h = Number(tk.change_24h)
      }
      if (!next.volume24h && tk.volume_24h != null) {
        next.volume24h = String(tk.volume_24h)
      }
    }
  }
  deployInfo.value = { ...deployInfo.value, ...next }
}

const tickerColor = computed(() => {
  const colors: Record<string, string> = {
    ORDI:  'linear-gradient(135deg,#ff6e7f,#bfe9ff)',
    SATS:  'linear-gradient(135deg,#a18cd1,#fbc2eb)',
    RATS:  'linear-gradient(135deg,#ee9ca7,#ffdde1)',
    PIZZA: 'linear-gradient(135deg,#fa709a,#fee140)',
    DEMO:  'linear-gradient(135deg,#22c1c3,#fdbb2d)',
  }
  return colors[ticker.value] ?? 'linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%)'
})

const progressPct = computed(() =>
  deployInfo.value.maxSupply > 0 ? (deployInfo.value.minted / deployInfo.value.maxSupply) * 100 : 0
)
const changeClass = computed(() => deployInfo.value.change24h >= 0 ? 'up' : 'down')

// 在售: 从后端 orderbook 拉; 失败 → 空列表 (不再生成假数据)
const listings = ref<Listing[]>([])
async function loadListings() {
  if (!isBackendEnabled()) { listings.value = []; return }
  try {
    const resp = await api.listOrderBookMatch({
      sell: ticker.value,
      status: 'open',
      limit: 50,
    })
    listings.value = (resp.orders ?? []).map((o, i): Listing => {
      const amount = o.sellRemaining ?? o.sellAmount ?? 0
      const totalSats = o.buyAmount ?? 0
      const unitPrice = amount > 0 ? Math.round(totalSats / amount) : 0
      const seller = o.maker || ''
      return {
        id: o.contractUrl || `l${i}`,
        amount,
        unitPrice,
        totalSats,
        seller: seller ? `${seller.slice(0, 10)}…${seller.slice(-6)}` : '匿名',
      }
    }).filter(l => l.unitPrice > 0)
  } catch (e) {
    console.warn('[InscriptionDetail] listOrderBookMatch 失败:', e)
    listings.value = []
  }
}

const sortedListings = computed(() =>
  [...listings.value].sort((a, b) => sortDir.value === 'asc' ? a.unitPrice - b.unitPrice : b.unitPrice - a.unitPrice)
)
const avgPrice = computed(() => {
  if (listings.value.length === 0) return '0'
  const sum = listings.value.reduce((s, l) => s + l.unitPrice, 0)
  return Math.round(sum / listings.value.length).toLocaleString()
})

function toggleSort() { sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc' }

// 持有人 Top10 — 真 indexer 数据由 loadHolders() 填充, 失败/未拉到 → 空
const holders = ref<Holder[]>([])

// 活动 — 真 indexer 数据由 loadActivity() 填充, 失败/未拉到 → 空
const activities = ref<Activity[]>([])

// Sparkline (24 点) — 后端无小时级历史接口, 仅基于 change24h 画一条单调趋势线 (无随机噪声)
// 接通历史 K 线后此函数应替换为实际数据填充
const sparkData = ref<number[]>([])
function generateSparkData() {
  const trend = deployInfo.value.change24h
  if (!Number.isFinite(trend) || trend === 0) { sparkData.value = []; return }
  const points = 24
  const arr: number[] = []
  for (let i = 0; i < points; i++) {
    // 平滑斜率: 50 起步, 24 步内累积到 50 + trend% 大约 30 像素的位移
    const drift = (trend / 100) * (i / (points - 1)) * 30
    arr.push(50 + drift)
  }
  sparkData.value = arr
}

const sparkPath = computed(() => {
  const data = sparkData.value
  if (data.length === 0) return ''
  const W = 320, H = 60
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  return data.map((d, i) => {
    const x = (i / (data.length - 1)) * W
    const y = H - 5 - ((d - min) / range) * (H - 10)
    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
  }).join(' ')
})

const sparkArea = computed(() => {
  const data = sparkData.value
  if (data.length === 0) return ''
  const W = 320, H = 60
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  let path = ''
  data.forEach((d, i) => {
    const x = (i / (data.length - 1)) * W
    const y = H - 5 - ((d - min) / range) * (H - 10)
    path += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)} `
  })
  path += `L ${W} ${H} L 0 ${H} Z`
  return path
})

// === 工具方法 ===
function shortAddr(a: string) {
  if (!a || a.length < 10) return a
  return a.slice(0, 6) + '...' + a.slice(-4)
}

function formatSupply(n: number): string {
  if (n >= 1e12) return (n / 1e12).toFixed(1) + 'T'
  if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'
  return n.toString()
}

function relTime(ts: number): string {
  const diff = Date.now() - ts
  const m = Math.floor(diff / 60000)
  if (m < 1) return '刚刚'
  if (m < 60) return m + '分钟前'
  const h = Math.floor(m / 60)
  if (h < 24) return h + '小时前'
  const d = Math.floor(h / 24)
  return d + '天前'
}

function actionLabel(t: string): string {
  return ({ mint: '铸造', transfer: '转移', list: '挂单' } as Record<string, string>)[t] ?? t
}

// === 操作 ===
function goBack() { safeBack(router, route.name as string) }
function toggleFav() {
  haptic.tap()
  isFav.value = !isFav.value
  toast.success(isFav.value ? '已收藏' : '已取消收藏')
}
function onListingClick(_l: Listing) {
  haptic.tap()
  router.push(`/inscription/market?ticker=${ticker.value}`)
}
function goMint() {
  haptic.tap()
  router.push(`/inscription/mint?ticker=${ticker.value}`)
}
function goBuy() {
  haptic.tap()
  router.push(`/inscription/market?ticker=${ticker.value}`)
}

// === 接真实索引器: holders + activity ===
async function loadHolders() {
  if (!isIndexerEnabled()) return
  try {
    const resp = await api.brc20Holders(ticker.value, 10)
    if (resp.items?.length) {
      holders.value = resp.items.map(h => ({
        address: h.address,
        amount: parseFloat(h.amount) || 0,
        pct: h.pct,
      }))
    }
  } catch (e) { console.warn('holders 接口失败', e) }
}

async function loadActivity() {
  if (!isIndexerEnabled()) return
  try {
    const resp = await api.brc20Activity(ticker.value, 20)
    if (resp.items?.length) {
      activities.value = resp.items
        .filter(a => a.type === 'mint' || a.type === 'transfer' || a.type === 'sale')
        .map((a, i) => ({
          id: a.txid + ':' + i,
          type: (a.type === 'sale' ? 'transfer' : a.type) as Activity['type'],
          amount: parseFloat(a.amount) || 0,
          from: a.from ?? '',
          to: a.to ?? '',
          totalSats: a.total_sats,
          timestamp: a.timestamp * 1000,
        }))
    }
  } catch (e) { console.warn('activity 接口失败', e) }
}

onMounted(async () => {
  // 1. 先用空集合 + 默认 deployInfo 秒渲染 (避免空白; 假数据已删, 真数据由下方异步填充)
  loadListings()
  generateSparkData()

  // 2. 异步用索引器替换为真实数据
  await loadDeployInfo()
  // floor 变了, 重新生成 listings & sparkline (sparkline 依赖 change24h)
  loadListings()
  generateSparkData()

  // 3. holders + activity 直接覆盖
  await Promise.all([loadHolders(), loadActivity()])
})
</script>

<style scoped>
.id-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: 90px;
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif;
}

.id-top {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 16px;
  position: sticky; top: 0; z-index: 10;
  background: var(--bg, #0d0d0f);
}
.id-back, .id-fav {
  width: 34px; height: 34px;
  background: rgba(255,255,255,.08);
  border: none; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; color: var(--text);
}
.id-fav.active { background: rgba(247,147,26,0.15); }
.id-title { margin: 0; font-size: 17px; font-weight: 800; }

/* Hero */
.id-hero {
  display: flex; align-items: center; gap: 12px;
  padding: 4px 16px 12px;
}
.id-hero-left { display: flex; align-items: center; gap: 10px; flex: 1; }
.id-hero-icon {
  width: 44px; height: 44px;
  border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  color: #fff; font-weight: 900; font-size: 18px;
}
.id-hero-name { font-size: 18px; font-weight: 800; }
.id-hero-protocol { font-size: 11px; color: var(--sub, #707A8A); }

.id-hero-price { text-align: right; }
.id-hero-floor { display: flex; align-items: baseline; gap: 4px; justify-content: flex-end; }
.id-floor-num {
  font-size: 22px; font-weight: 900; color: #f7931a;
  font-family: 'SF Mono', Menlo, monospace;
}
.id-floor-unit { font-size: 11px; color: var(--sub); font-weight: 700; }
.id-hero-change {
  font-size: 12px; font-weight: 700;
  font-family: 'SF Mono', Menlo, monospace;
  margin-top: 2px;
}
.id-hero-change.up { color: #19C37D; }
.id-hero-change.down { color: #f45b73; }

/* Sparkline */
.id-spark { padding: 0 16px 8px; }
.id-spark-svg { width: 100%; height: 60px; display: block; }

/* Stats */
.id-stats {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  padding: 0 16px 12px;
}
.id-stat {
  background: rgba(255,255,255,.04);
  border-radius: 10px;
  padding: 8px;
  text-align: center;
}
.id-stat-label { font-size: 10px; color: var(--sub); }
.id-stat-val {
  font-size: 12px; font-weight: 800;
  margin-top: 3px;
  font-family: 'SF Mono', Menlo, monospace;
}

/* Tabs */
.id-tabs {
  display: flex; gap: 16px;
  padding: 8px 16px;
  border-bottom: 1px solid rgba(255,255,255,.06);
  position: sticky; top: 54px; z-index: 9;
  background: var(--bg);
}
.id-tabs span {
  font-size: 13px; font-weight: 700; color: var(--sub);
  padding: 6px 0;
  cursor: pointer;
  position: relative;
}
.id-tabs span.active { color: var(--text); }
.id-tabs span.active::after {
  content: ''; position: absolute;
  bottom: 0; left: 0; right: 0;
  height: 2px; border-radius: 2px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
}

/* Section */
.id-section { padding: 12px 16px; }

/* 在售列表 */
.id-listings-head {
  display: flex; justify-content: space-between;
  font-size: 11px; color: var(--sub);
  padding-bottom: 8px;
}
.id-sort {
  cursor: pointer;
  color: #f7931a; font-weight: 700;
}
.id-listings { display: flex; flex-direction: column; gap: 6px; }
.id-listing {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 12px;
  background: rgba(255,255,255,.04);
  border-radius: 10px;
  cursor: pointer;
}
.id-listing:active { background: rgba(255,255,255,.08); }
.id-listing-amount {
  font-size: 14px; font-weight: 700;
  font-family: 'SF Mono', Menlo, monospace;
}
.id-listing-seller {
  font-size: 10px; color: var(--sub);
  font-family: 'SF Mono', Menlo, monospace;
  margin-top: 2px;
}
.id-listing-right { text-align: right; }
.id-listing-unit {
  font-size: 13px; font-weight: 800;
  color: #f7931a;
  font-family: 'SF Mono', Menlo, monospace;
}
.id-listing-total { font-size: 10px; color: var(--sub); margin-top: 2px; }

/* 持有人 */
.id-holders { display: flex; flex-direction: column; }
.id-holder {
  display: grid;
  grid-template-columns: 28px 1fr auto auto;
  align-items: center;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid rgba(255,255,255,.04);
  font-size: 12px;
}
.id-holder-rank {
  width: 22px; height: 22px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 50%;
  background: rgba(255,255,255,.06);
  color: var(--sub);
  font-weight: 800;
  font-size: 11px;
}
.id-holder-rank.top3 {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
}
.id-holder-addr {
  font-family: 'SF Mono', Menlo, monospace;
  font-size: 12px;
}
.id-holder-amount {
  font-family: 'SF Mono', Menlo, monospace;
  font-weight: 700;
}
.id-holder-pct {
  font-family: 'SF Mono', Menlo, monospace;
  font-weight: 700;
  color: #f7931a;
  min-width: 50px;
  text-align: right;
}

/* 活动 */
.id-activity { display: flex; flex-direction: column; gap: 8px; }
.id-act {
  display: flex; align-items: center; gap: 10px;
  padding: 10px;
  background: rgba(255,255,255,.04);
  border-radius: 10px;
}
.id-act-icon {
  width: 28px; height: 28px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.id-act-icon.mint { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }
.id-act-icon.transfer { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }
.id-act-icon.list { background: linear-gradient(135deg, #19C37D, #19C37D); }
.id-act-text { flex: 1; min-width: 0; }
.id-act-action { font-size: 13px; font-weight: 700; }
.id-act-from {
  font-size: 10px; color: var(--sub);
  font-family: 'SF Mono', Menlo, monospace;
  margin-top: 2px;
}
.id-act-meta { text-align: right; }
.id-act-price {
  font-size: 12px; font-weight: 800;
  color: #f7931a;
  font-family: 'SF Mono', Menlo, monospace;
}
.id-act-time { font-size: 10px; color: var(--sub); margin-top: 2px; }

/* CTA */
.id-cta {
  position: fixed; bottom: 0; left: 0; right: 0;
  display: flex; gap: 8px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0));
  background: var(--card, #18181b);
  border-top: 1px solid rgba(255,255,255,.1);
  z-index: 50;
}
.id-cta-mint {
  padding: 12px 20px;
  background: rgba(255,255,255,.08);
  border: 1px solid rgba(255,255,255,.1);
  border-radius: 10px;
  color: var(--text);
  font-size: 13px; font-weight: 700;
  display: flex; align-items: center; gap: 6px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.id-cta-buy {
  flex: 1;
  padding: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  border: none; border-radius: 10px;
  color: #fff;
  font-size: 14px; font-weight: 800;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.id-cta-buy:active { opacity: 0.85; }
</style>
