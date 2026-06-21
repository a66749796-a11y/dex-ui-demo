<!--
  OrdinalsNftMarketPage.vue — Ordinals NFT 合集市场 (NFT 市场风格)

   (2026/05/01) · 响应用户反馈:
    "ordinals 这个你做 ordinals NFT 市场展示,
     点进去页面不应该于 BRC20 一样"

  核心差异 (vs /inscription/ranking?view=collection):
    - 正方形大图 grid 2 列 (移动端) (非 40px icon 纯行 list)
    - 卡片展示 cover + name + ✓ + Floor + 24h% + Volume + Holders + Items
    - 分类 tabs: All / 🔥 Hot / 📈 Gainers / ⭐ My
    - 时间窗口 1h / 6h / 24h / 7d
    - verified 白名单静态标识

  数据源 (复用 services/magicEdenApi.ts):
    - getPopularCollections (All / Hot)
    - getTrendingCollections (Gainers, 按 window)
    - searchCollections

  路由: /ordinals
-->
<template>
  <div class="on-page">
    <header class="on-top">
      <button class="on-back" @click="goBack">‹</button>
      <h1 class="on-title">Ordinals NFT</h1>
      <button class="on-refresh" :disabled="loading" @click="reload">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
      </button>
    </header>

    <!-- 搜索栏 -->
    <div class="on-search-box">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input
        v-model="searchQuery"
        type="text"
        class="on-search-input"
        :placeholder="t('ordnft.search.placeholder')"
        @input="onSearchInput"
      />
      <span v-if="searchQuery" class="on-search-clear" @click="clearSearch">✕</span>
    </div>

    <!-- 分类 tabs + 时间窗口 -->
    <div class="on-filter-row">
      <div class="on-filter-tabs">
        <span :class="{ active: filter === 'hot' }" @click="setFilter('hot')">🔥 {{ t('ordnft.tab.hot') }}</span>
        <span :class="{ active: filter === 'gainers' }" @click="setFilter('gainers')">📈 {{ t('ordnft.tab.gainers') }}</span>
        <span :class="{ active: filter === 'all' }" @click="setFilter('all')">{{ t('ordnft.tab.all') }}</span>
        <span :class="{ active: filter === 'fav' }" @click="setFilter('fav')">⭐ {{ t('ordnft.tab.my') }}</span>
      </div>
      <select v-model="timeWindow" class="on-time-select" @change="reload">
        <option value="1h">1h</option>
        <option value="6h">6h</option>
        <option value="24h">24h</option>
        <option value="7d">7d</option>
      </select>
    </div>

    <!-- 加载 -->
    <div v-if="loading" class="on-loading">
      <div class="on-spinner"></div>
      {{ t('ordnft.loading') }}
    </div>
    <div v-else-if="errMsg" class="on-error">⚠ {{ errMsg }}</div>

    <!-- 收藏空态 -->
    <EmptyState
      v-else-if="filter === 'fav' && rows.length === 0"
      preset="list"
      :title="t('ordnft.empty.fav.title')"
      :desc="t('ordnft.empty.fav.desc')"
    />

    <!-- 数据空态 -->
    <EmptyState
      v-else-if="rows.length === 0"
      preset="list"
      :title="t('ordnft.empty.none.title')"
      :desc="t('ordnft.empty.none.desc')"
    />

    <!-- NFT grid (2 列正方形大卡) -->
    <div v-else class="on-grid">
      <div
        v-for="c in rows"
        :key="c.symbol"
        class="on-card"
        @click="onCardClick(c)"
      >
        <!-- 大图 cover (正方形) -->
        <div class="on-cover" :style="{ background: coverColor(c.symbol) }">
          <img
            v-if="c.imageURI"
            :src="c.imageURI"
            :alt="c.name"
            loading="lazy"
            @error="onImgErr"
          />
          <span v-else class="on-cover-initial">{{ c.name.charAt(0).toUpperCase() }}</span>
          <!-- 收藏 ✰ -->
          <button
            class="on-fav-btn"
            :class="{ active: isFav(c.symbol) }"
            @click.stop="toggleFav(c.symbol)"
          >
            {{ isFav(c.symbol) ? '★' : '☆' }}
          </button>
          <!-- Verified 白名单 -->
          <span v-if="isVerified(c.symbol)" class="on-verified" title="Verified">✓</span>
        </div>

        <!-- 信息块 -->
        <div class="on-body">
          <div class="on-name">
            {{ c.name }}
            <span v-if="isVerified(c.symbol)" class="on-name-verified">✓</span>
          </div>
          <div class="on-row">
            <div class="on-label">{{ t('ordnft.field.floor') }}</div>
            <div class="on-row-right">
              <span class="on-floor">{{ formatFloor(c.floorPrice) }}</span>
              <span
                v-if="c.change24h !== undefined"
                class="on-change"
                :class="c.change24h >= 0 ? 'up' : 'down'"
              >
                {{ c.change24h >= 0 ? '+' : '' }}{{ c.change24h.toFixed(1) }}%
              </span>
            </div>
          </div>
          <div class="on-stats">
            <div class="on-stat">
              <div class="on-stat-v">{{ formatVol(c.volume24h) }}</div>
              <div class="on-stat-k">{{ t('ordnft.field.vol24') }}</div>
            </div>
            <div class="on-stat">
              <div class="on-stat-v">{{ c.numOwners?.toLocaleString() ?? '—' }}</div>
              <div class="on-stat-k">{{ t('ordnft.field.holders') }}</div>
            </div>
            <div class="on-stat">
              <div class="on-stat-v">{{ c.supply?.toLocaleString() ?? '—' }}</div>
              <div class="on-stat-k">{{ t('ordnft.field.items') }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import EmptyState from '@/components/EmptyState.vue'
import {
  getPopularCollections,
  getTrendingCollections,
  searchCollections,
  type MeCollection,
} from '../services/magicEdenApi'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()

type Filter = 'hot' | 'gainers' | 'all' | 'fav'
type Window = '1h' | '6h' | '24h' | '7d'

const filter = ref<Filter>('hot')
const timeWindow = ref<Window>('24h')
const searchQuery = ref('')
const loading = ref(false)
const errMsg = ref('')

// 内部行带 change24h (trending API 会返回, popular 不返回 → undefined)
interface NftRow extends MeCollection {
  change24h?: number
}

const rawRows = ref<NftRow[]>([])

// === Verified 白名单 (P1 静态,  换动态) ===
const VERIFIED_SLUGS = new Set<string>([
  'bitcoin-frogs', 'nodemonkes', 'bitcoin-puppets', 'ord-rocks',
  'taproot-wizards', 'bitcoin-shrooms', 'quantum-cats', 'ordinal-maxi-biz',
  'pizza-ninjas', 'bitmap', 'rune-pups', 'runestone', 'rsic',
])
function isVerified(symbol: string): boolean {
  return VERIFIED_SLUGS.has(symbol)
}

// === 收藏 ===
const FAV_KEY = 'dex:ordnft:fav:v1'
const favSet = ref<Set<string>>(loadFavSet())
function loadFavSet(): Set<string> {
  try {
    const raw = localStorage.getItem(FAV_KEY)
    return new Set(raw ? JSON.parse(raw) as string[] : [])
  } catch { return new Set() }
}
function saveFavSet() {
  try { localStorage.setItem(FAV_KEY, JSON.stringify([...favSet.value])) } catch {}
}
function isFav(symbol: string): boolean {
  return favSet.value.has(symbol)
}
function toggleFav(symbol: string) {
  const next = new Set(favSet.value)
  if (next.has(symbol)) next.delete(symbol); else next.add(symbol)
  favSet.value = next
  saveFavSet()
}

// === 筛选 / 搜索后的 rows ===
const rows = computed<NftRow[]>(() => {
  let list = rawRows.value.slice()

  if (filter.value === 'fav') {
    list = list.filter(c => favSet.value.has(c.symbol))
  }

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.trim().toLowerCase()
    list = list.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.symbol.toLowerCase().includes(q)
    )
  }

  return list
})

// === 加载 ===
async function reload() {
  if (loading.value) return
  loading.value = true
  errMsg.value = ''
  try {
    if (filter.value === 'gainers') {
      const w = timeWindow.value === '6h' ? '6h' : timeWindow.value === '1h' ? '1h' : timeWindow.value === '7d' ? '7d' : '24h'
      const list = await getTrendingCollections({ limit: 30, window: w as any })
      rawRows.value = list
    } else {
      // Hot / All / Fav 都用 popular (fav 本地筛)
      const list = await getPopularCollections(50)
      rawRows.value = list
    }
  } catch (e: any) {
    errMsg.value = e?.message ?? '加载失败'
    console.error('[OrdinalsNftMarket] load failed:', e)
  } finally {
    loading.value = false
  }
}

function setFilter(f: Filter) {
  filter.value = f
  // gainers 和其他用不同接口, 切到/离开 gainers 要重拉
  if (f === 'gainers' || rawRows.value.length === 0) {
    reload()
  }
}

// === 搜索 debounce ===
let searchTimer: number | null = null
function onSearchInput() {
  if (searchTimer) window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(async () => {
    if (!searchQuery.value.trim()) return
    try {
      loading.value = true
      const list = await searchCollections(searchQuery.value.trim(), 30)
      rawRows.value = list
    } catch (e: any) {
      errMsg.value = e?.message ?? '搜索失败'
    } finally {
      loading.value = false
    }
  }, 400)
}
function clearSearch() {
  searchQuery.value = ''
  reload()
}

// === 交互 ===
function onCardClick(c: MeCollection) {
  router.push({ path: '/marketplace/magic-eden', query: { symbol: c.symbol } })
}
function goBack() {
  safeBack(router, 'ordinals-nft')
}

// === 工具 ===
function formatFloor(sats?: number): string {
  if (!sats) return '—'
  if (sats >= 1e8) return `${(sats / 1e8).toFixed(3)} BTC`
  if (sats >= 1e5) return `${(sats / 1e5).toFixed(2)}K sats`
  return `${sats.toLocaleString()} sats`
}
function formatVol(sats?: number): string {
  if (!sats) return '—'
  if (sats >= 1e10) return `${(sats / 1e10).toFixed(1)}KBTC`
  if (sats >= 1e8) return `${(sats / 1e8).toFixed(1)} BTC`
  if (sats >= 1e5) return `${(sats / 1e5).toFixed(1)}K`
  return sats.toLocaleString()
}
function coverColor(symbol: string): string {
  // 简单 hash → HSL
  let h = 0
  for (let i = 0; i < symbol.length; i++) h = (h * 31 + symbol.charCodeAt(i)) >>> 0
  return `hsl(${h % 360}, 55%, 45%)`
}
function onImgErr(ev: Event) {
  ;(ev.target as HTMLImageElement).style.display = 'none'
}

onMounted(() => {
  reload()
})
</script>

<style scoped>
.on-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding-bottom: 80px;
}
.on-top {
  display: flex; align-items: center; gap: 8px;
  padding: 12px 16px 8px;
  position: sticky; top: 0; z-index: 10;
  background: var(--bg, #0d0d0f);
}
.on-back {
  background: none; border: none;
  font-size: 26px; color: var(--text); cursor: pointer;
  width: 30px; height: 30px;
}
.on-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.on-refresh {
  background: none; border: 1px solid var(--line, #333);
  color: var(--sub); cursor: pointer;
  width: 32px; height: 32px; border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
}
.on-refresh:disabled { opacity: 0.4; cursor: not-allowed; }

.on-search-box {
  display: flex; align-items: center; gap: 8px;
  margin: 0 16px 12px;
  padding: 10px 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  color: var(--sub);
}
.on-search-input {
  flex: 1; border: none; background: none; outline: none;
  color: var(--text); font-size: 13px;
}
.on-search-input::placeholder { color: var(--muted, #5b6068); }
.on-search-clear { cursor: pointer; font-size: 14px; color: var(--sub); padding: 0 4px; }

.on-filter-row {
  display: flex; align-items: center; gap: 12px;
  padding: 0 16px 12px;
}
.on-filter-tabs {
  display: flex; gap: 6px; flex: 1; overflow-x: auto;
  -ms-overflow-style: none; scrollbar-width: none;
}
.on-filter-tabs::-webkit-scrollbar { display: none; }
.on-filter-tabs span {
  flex-shrink: 0;
  font-size: 12px; font-weight: 600;
  padding: 6px 12px;
  border-radius: 16px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  cursor: pointer;
  transition: all 0.15s;
}
.on-filter-tabs span.active {
  background: var(--orange, #f7931a);
  color: #000;
  border-color: var(--orange, #f7931a);
}
.on-time-select {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  color: var(--text);
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 12px;
  cursor: pointer;
}

.on-loading {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 60px 20px;
  color: var(--sub);
  font-size: 13px;
}
.on-spinner {
  width: 18px; height: 18px;
  border: 2px solid var(--line, #333);
  border-top-color: var(--orange, #f7931a);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.on-error {
  text-align: center; color: #f45b73;
  padding: 40px 20px; font-size: 13px;
}

/* === NFT Grid (核心差异) === */
.on-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  padding: 0 16px;
}
@media (min-width: 640px) {
  .on-grid { grid-template-columns: repeat(3, 1fr); }
}
@media (min-width: 960px) {
  .on-grid { grid-template-columns: repeat(4, 1fr); }
}

.on-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 14px;
  overflow: hidden;
  cursor: pointer;
  transition: all 0.2s;
}
.on-card:hover {
  transform: translateY(-3px);
  border-color: var(--orange, #f7931a);
  box-shadow: 0 6px 16px rgba(247, 147, 26, 0.14);
}

/* 正方形大图 cover */
.on-cover {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  display: flex; align-items: center; justify-content: center;
  overflow: hidden;
}
.on-cover img {
  width: 100%; height: 100%;
  object-fit: cover;
  display: block;
}
.on-cover-initial {
  font-size: 42px;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.85);
}
.on-fav-btn {
  position: absolute;
  top: 8px; right: 8px;
  background: rgba(0, 0, 0, 0.55);
  border: none;
  color: #fff;
  width: 28px; height: 28px;
  border-radius: 50%;
  cursor: pointer;
  font-size: 15px;
  display: flex; align-items: center; justify-content: center;
  backdrop-filter: blur(4px);
}
.on-fav-btn.active { color: var(--orange, #f7931a); }
.on-verified {
  position: absolute;
  top: 8px; left: 8px;
  background: #1d9bf0;
  color: #fff;
  width: 20px; height: 20px;
  border-radius: 50%;
  font-size: 11px; font-weight: 800;
  display: flex; align-items: center; justify-content: center;
}

.on-body {
  padding: 10px 12px 12px;
}
.on-name {
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: flex; align-items: center; gap: 4px;
  margin-bottom: 6px;
}
.on-name-verified {
  color: #1d9bf0;
  font-size: 11px;
  flex-shrink: 0;
}

.on-row {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 8px;
}
.on-label {
  font-size: 10px;
  color: var(--sub);
}
.on-row-right {
  display: flex; gap: 6px; align-items: baseline;
}
.on-floor {
  font-size: 12px; font-weight: 700;
  color: var(--text);
}
.on-change {
  font-size: 10px; font-weight: 700;
}
.on-change.up { color: #19C37D; }
.on-change.down { color: #f45b73; }

.on-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--line, #2a2a30);
}
.on-stat {
  text-align: center;
}
.on-stat-v {
  font-size: 11px; font-weight: 700;
  color: var(--text);
}
.on-stat-k {
  font-size: 9px;
  color: var(--sub);
  margin-top: 2px;
}
</style>
