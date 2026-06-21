<!--
  MagicEdenPage.vue — Magic Eden Bitcoin Ordinals 集合浏览 + 挂单 (钱包内多市场聚合)

  通用 钱包内 NFT 市场聚合. 完全调 公开 NFT 市场 API, 不依赖交易所.

  能力:
    - Browse: 热门集合 (按 24h 量) + 搜索
    - Collection 详情: floor / volume / supply / holders / 在售列表
    - 单 listing 详情 → 触发购买流程 (拿 PSBT → 钱包签 → 提交)

  路由: /marketplace/magic-eden

  注: 购买 PSBT 流程涉及钱包签名, 走 walletService.signPsbtBase64.
       签名后调 ME submit 广播.
-->
<template>
  <div class="me-page">
    <PullToRefresh :on-refresh="onPullRefresh">
    <header class="me-top">
      <button class="me-back" @click="goBack">‹</button>
      <h1 class="me-title">{{ t('magicEden.title') }}</h1>
      <a class="me-external" href="https://magiceden.io/ordinals" target="_blank" :title="t('inscription.official_site')">↗</a>
    </header>

    <!-- Hero -->
    <div class="me-hero">
      <div class="me-hero-emoji">🪄</div>
      <div class="me-hero-text">
        <div class="me-hero-title">Magic Eden Ordinals</div>
        <div class="me-hero-sub">{{ t('magicEden.hero_sub') }}</div>
      </div>
    </div>

    <!-- 搜索栏 -->
    <div class="me-search-box">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input
        v-model="searchQuery"
        type="text"
        class="me-search-input"
        :placeholder="t('magicEden.search_placeholder')"
        @input="onSearch"
      />
      <span v-if="searchQuery" class="me-search-clear" @click="clearSearch">✕</span>
    </div>

    <!-- 视图切换 -->
    <div class="me-view-tabs">
      <span :class="{ active: view === 'popular' }" @click="switchView('popular')">{{ t('magicEden.tab_popular') }}</span>
      <span :class="{ active: view === 'trending' }" @click="switchView('trending')">{{ t('magicEden.tab_trending') }}</span>
      <span :class="{ active: view === 'favorites' }" @click="switchView('favorites')">{{ t('magicEden.tab_favorites') }} <span v-if="favoriteSymbols.size" class="me-tab-count">{{ favoriteSymbols.size }}</span></span>
      <span class="nostr-tab" :class="{ active: view === 'nostr' }" @click="switchView('nostr')">
        🌐 Nostr P2P
        <span v-if="nostrListings.length" class="me-tab-count nostr-cnt">{{ nostrListings.length }}</span>
      </span>
      <span :class="{ active: view === 'search' }" v-if="searchQuery">{{ t('magicEden.tab_search_q', { q: searchQuery }) }}</span>
      <span :class="{ active: view === 'detail' }" @click="view = 'detail'" v-if="selectedCollection">
        {{ selectedCollection.name }}
      </span>
    </div>

    <!-- Nostr P2P 视图 -->
    <div v-if="view === 'nostr'" class="me-nostr-view">
      <div class="me-nostr-banner">
        <span class="me-nostr-banner-ico">🌐</span>
        <div class="me-nostr-banner-text">
          <b>Nostr OpenOrdex P2P</b>
          <small>{{ t('magicEden.nostr_sub') }}</small>
        </div>
        <button class="me-nostr-publish" @click="$router.push('/inscription/list')">{{ t('magicEden.nostr_publish') }}</button>
      </div>

      <div v-if="nostrLoading" class="me-loading">
        <div class="me-spinner nostr"></div>
        <div>{{ t('magicEden.nostr_loading') }}</div>
      </div>
      <!-- 统一 EmptyState -->
      <EmptyState
        v-else-if="nostrListings.length === 0"
        preset="list"
        :title="t('magicEden.nostr_empty_title')"
        :desc="t('magicEden.nostr_empty_desc')"
        :action-label="t('market.retry')"
        :action-fn="reloadNostrListings"
      />
      <div v-else class="me-nostr-list">
        <div
          v-for="ev in nostrListings"
          :key="ev.eventId"
          class="me-nostr-card"
          @click="$router.push(`/order/nostr/${ev.eventId}`)"
        >
          <div class="me-nostr-card-icon">🌐</div>
          <div class="me-nostr-card-body">
            <div class="me-nostr-card-id mono">{{ ev.inscriptionId.slice(0, 12) }}…</div>
            <div class="me-nostr-card-meta">
              <span class="me-nostr-card-relay">{{ ev.relay.replace('wss://', '').slice(0, 14) }}</span>
              <span>{{ formatNostrTime(ev.createdAt) }}</span>
            </div>
          </div>
          <div class="me-nostr-card-price">
            <div>{{ ev.priceSats.toLocaleString() }} sats</div>
            <div class="me-nostr-buy-hint">{{ t('market.p2p_direct') }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 集合列表 (热门/涨幅/收藏/搜索 共享路径) -->
    <div v-if="view === 'popular' || view === 'trending' || view === 'favorites' || view === 'search'">
      <!-- ME API 暂不可用横幅 (Cloudflare 屏蔽) -->
      <div v-if="dataIsDemo" class="me-demo-banner">
        <span class="me-demo-icon">⚠️</span>
        <span class="me-demo-text">{{ t('magicEden.demo_text') }}</span>
        <button class="me-demo-retry" @click="reloadList">{{ t('market.retry') }}</button>
      </div>
      <div v-if="loading" class="me-loading">
        <div class="me-spinner"></div>
        {{ t('common.loading_dots') }}
      </div>
      <ErrorBanner
        v-else-if="errMsg && !dataIsDemo"
        severity="error"
        :title="t('common.load_failed')"
        :message="errMsg"
        :retry-label="t('magicEden.retry')"
        @retry="reloadList"
      />
      <div v-else-if="currentList.length === 0" class="me-empty">
        {{ view === 'favorites' ? t('magicEden.empty_favs') : t('magicEden.empty_no_data') }}
      </div>
      <div v-else class="me-coll-list">
        <div
          v-for="c in currentList"
          :key="c.symbol"
          class="me-coll-card"
          @click="selectCollection(c)"
        >
          <div class="me-coll-img">
            <LazyImage v-if="c.imageURI" :src="c.imageURI" :alt="c.name" aspect="1/1" rounded="0" />
          </div>
          <div class="me-coll-info">
            <div class="me-coll-name">{{ c.name }}</div>
            <div class="me-coll-sub">{{ c.symbol }} · {{ t('magicEden.coll_pieces_n', { n: c.supply.toLocaleString() }) }}</div>
          </div>
          <div class="me-coll-stats">
            <div class="me-coll-floor">{{ formatFloor(c.floorPrice) }}</div>
            <div v-if="c.volume24h" class="me-coll-vol">24h {{ formatFloor(c.volume24h) }}</div>
          </div>
          <button
            class="me-fav-star"
            :class="{ on: favoriteSymbols.has(c.symbol) }"
            :title="favoriteSymbols.has(c.symbol) ? t('magicEden.fav_on') : t('magicEden.fav_off')"
            @click.stop="toggleFavorite(c)"
          >★</button>
        </div>
      </div>
    </div>

    <!-- 集合详情 + 在售 -->
    <div v-else-if="view === 'detail' && selectedCollection">
      <div class="me-coll-detail">
        <div class="me-detail-header">
          <button class="me-detail-back" @click="view = 'popular'">{{ t('common.back_prefix') }}</button>
        </div>
        <div class="me-detail-hero">
          <div class="me-detail-img">
            <LazyImage v-if="selectedCollection.imageURI" :src="selectedCollection.imageURI" :alt="selectedCollection.name" aspect="1/1" rounded="0" />
          </div>
          <div class="me-detail-info">
            <div class="me-detail-name">{{ selectedCollection.name }}</div>
            <div class="me-detail-symbol">{{ selectedCollection.symbol }}</div>
            <div v-if="selectedCollection.description" class="me-detail-desc">
              {{ selectedCollection.description }}
            </div>
          </div>
        </div>
        <div class="me-detail-stats">
          <div class="me-stat-cell">
            <div class="me-stat-label">{{ t('common.floor_price') }}</div>
            <div class="me-stat-value">{{ formatFloor(selectedCollection.floorPrice) }}</div>
          </div>
          <div class="me-stat-cell">
            <div class="me-stat-label">{{ t('magicEden.stat_24h_vol') }}</div>
            <div class="me-stat-value">{{ formatFloor(selectedCollection.volume24h) }}</div>
          </div>
          <div class="me-stat-cell">
            <div class="me-stat-label">{{ t('magicEden.stat_total') }}</div>
            <div class="me-stat-value">{{ selectedCollection.supply.toLocaleString() }}</div>
          </div>
          <div class="me-stat-cell">
            <div class="me-stat-label">{{ t('inscription.holders') }}</div>
            <div class="me-stat-value">{{ selectedCollection.numOwners?.toLocaleString() ?? '—' }}</div>
          </div>
        </div>
        <!-- Floor sparkline (走势图) -->
        <div class="me-floor-chart">
          <div class="me-floor-chart-header">
            <span class="me-floor-chart-title">{{ t('magicEden.floor_chart_title') }}</span>
            <div class="me-floor-chart-tabs">
              <span :class="{ active: floorPeriod === '1d' }" @click="setFloorPeriod('1d')">1D</span>
              <span :class="{ active: floorPeriod === '7d' }" @click="setFloorPeriod('7d')">7D</span>
              <span :class="{ active: floorPeriod === '30d' }" @click="setFloorPeriod('30d')">30D</span>
            </div>
          </div>
          <FloorSparkline
            :points="floorChartPoints"
            :height="70"
            :format-value="(v: number) => formatFloor(v)"
          />
        </div>
        <!-- Floor 抢购按钮 (一键秒地板) -->
        <button
          v-if="floorListing"
          class="me-floor-buy"
          @click="onSnipFloor"
          :disabled="buying"
        >
          {{ t('magicEden.snipe_floor', { num: floorListing.inscriptionNumber ?? '?', price: formatFloor(floorListing.listedPrice) }) }}
        </button>
      </div>

      <!-- 30d 历史成交价格图 -->
      <SalesHistoryChart
        :symbol="selectedCollection.symbol"
        class="me-sales-chart"
      />

      <!-- 持仓分布饼图 -->
      <HolderDistributionChart
        :symbol="selectedCollection.symbol"
        class="me-holders-chart"
      />

      <!-- 实时活动流 -->
      <CollectionActivityFeed
        :symbol="selectedCollection.symbol"
        class="me-activity"
      />

      <!-- 在售列表 -->
      <div class="me-listings-header">
        <span class="me-listings-title">{{ t('magicEden.listings_title', { n: listings.length }) }}</span>
        <select v-model="sortBy" class="me-listings-sort" @change="loadListings">
          <option value="priceAsc">{{ t('magicEden.sort_price_asc') }}</option>
          <option value="priceDesc">{{ t('magicEden.sort_price_desc') }}</option>
          <option value="recent">{{ t('common.latest') }}</option>
        </select>
      </div>
      <div v-if="loadingListings" class="me-loading">
        <div class="me-spinner"></div>
        {{ t('magicEden.loading_listings') }}
      </div>
      <div v-else-if="listingsError" class="me-error">
        <div>⚠ {{ listingsError }}</div>
        <button class="me-retry-btn" @click="loadListings">{{ t('common.retry') }}</button>
      </div>
      <div v-else-if="listings.length === 0" class="me-empty">{{ t('magicEden.empty_listings') }}</div>
      <div v-else class="me-listings-grid">
        <div
          v-for="lt in listings"
          :key="lt.id"
          class="me-list-card"
          @click="onListingClick(lt)"
        >
          <div class="me-list-img">
            <LazyImage
              :src="lt.contentURI || `https://ordinals.com/content/${lt.id}`"
              :alt="lt.id"
              aspect="1/1"
              rounded="0"
            />
          </div>
          <div class="me-list-info">
            <div class="me-list-num">#{{ lt.inscriptionNumber?.toLocaleString() ?? '?' }}</div>
            <div class="me-list-price">{{ formatFloor(lt.listedPrice) }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 详情 sheet (点击挂单) -->
    <transition name="me-fade">
      <div v-if="selectedListing" class="me-sheet-mask" @click.self="selectedListing = null">
        <div class="me-sheet">
          <div class="me-sheet-handle"></div>
          <div class="me-sheet-img">
            <LazyImage
              :src="selectedListing.contentURI || `https://ordinals.com/content/${selectedListing.id}`"
              :alt="selectedListing.id"
              aspect="1/1"
              rounded="0"
            />
          </div>
          <div class="me-sheet-num">#{{ selectedListing.inscriptionNumber?.toLocaleString() }}</div>
          <div class="me-sheet-price">{{ formatFloor(selectedListing.listedPrice) }}</div>
          <div class="me-sheet-meta">
            <div>Inscription ID</div>
            <a class="me-sheet-link" @click="$router.push(`/inscription/single/${selectedListing.id}`)">
              {{ shortId(selectedListing.id) }} ›
            </a>
          </div>
          <div v-if="selectedListing.ownerAddress" class="me-sheet-meta">
            <div>{{ t('market.seller') }}</div>
            <span class="mono">{{ shortAddr(selectedListing.ownerAddress) }}</span>
          </div>
          <div class="me-sheet-actions">
            <button class="me-sheet-cancel" @click="selectedListing = null">{{ t('nav.close') }}</button>
            <button class="me-sheet-buy" @click="onBuy" :disabled="buying">
              {{ buying ? t('magicEden.btn_buying') : t('magicEden.btn_buy_price', { price: formatFloor(selectedListing.listedPrice) }) }}
            </button>
          </div>
          <div v-if="buyError" class="me-buy-error">⚠ {{ buyError }}</div>
        </div>
      </div>
    </transition>
    </PullToRefresh>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '../stores/useToastStore'
import { useWalletStore } from '../stores/useWalletStore'
import {
  getPopularCollections,
  getTrendingCollections,
  searchCollections,
  getCollection,
  getCollectionListings,
  getCollectionFloorHistory,
  getBuyPsbt,
  submitSignedBuyPsbt,
  formatFloor,
  type MeCollection,
  type MeListing,
  type FloorPoint,
} from '../services/magicEdenApi'
import FloorSparkline from '../components/FloorSparkline.vue'
import CollectionActivityFeed from '../components/CollectionActivityFeed.vue'
import SalesHistoryChart from '../components/SalesHistoryChart.vue'
import HolderDistributionChart from '../components/HolderDistributionChart.vue'
import ErrorBanner from '@/components/ErrorBanner.vue'
import LazyImage from '@/components/LazyImage.vue'
import PullToRefresh from '@/components/PullToRefresh.vue'
import EmptyState from '@/components/EmptyState.vue'
import {
  loadFavorites as loadFavoriteCollections,
  toggleFavorite as toggleFavoriteCollection,
} from '../services/collectionFavorites'

// : 下拉刷新 — 按当前 view 调对应 loader
async function onPullRefresh() {
  switch (view.value) {
    case 'popular':   return loadPopular()
    case 'trending':  return loadTrending()
    case 'favorites': return loadFavoritesDetail()
    case 'nostr':     return reloadNostrListings()
    case 'detail':    return loadListings()
    default: return
  }
}

const router = useRouter()
const walletStore = useWalletStore()

type View = 'popular' | 'trending' | 'favorites' | 'nostr' | 'search' | 'detail'
const view = ref<View>('popular')

// === Nostr P2P 视图 ===
import type { NostrInscriptionListing } from '../services/nostrOrdexApi'
import { useT } from '@/i18n'

const { t } = useT()




const nostrListings = ref<NostrInscriptionListing[]>([])
const nostrLoading = ref(false)

async function reloadNostrListings() {
  nostrLoading.value = true
  try {
    const { fetchOrdexListings } = await import('../services/nostrOrdexApi')
    nostrListings.value = await fetchOrdexListings({ limit: 50, timeoutMs: 5000 })
  } catch (e) {
    console.warn('[MagicEdenPage] Nostr 拉取失败:', e)
  } finally {
    nostrLoading.value = false
  }
}

function formatNostrTime(unix: number): string {
  const sec = Math.floor(Date.now() / 1000) - unix
  if (sec < 60) return `${sec}s`
  if (sec < 3600) return `${Math.floor(sec / 60)}m`
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`
  return `${Math.floor(sec / 86400)}d`
}

// === 集合列表 (热门/涨幅/收藏/搜索 共享状态) ===
const popular = ref<MeCollection[]>([])
const trending = ref<MeCollection[]>([])
const searchResults = ref<MeCollection[]>([])
const loading = ref(false)
const errMsg = ref('')

// === 收藏夹 (走统一 collectionFavorites service) ===
const favoriteSymbols = ref<Set<string>>(loadFavSet())
const favoriteCollections = ref<MeCollection[]>([])

function loadFavSet(): Set<string> {
  return new Set(loadFavoriteCollections().map(f => f.id))
}

function toggleFavorite(c: MeCollection) {
  const { added } = toggleFavoriteCollection({
    id: c.symbol,
    name: c.name,
    symbol: c.symbol,
    image: c.imageURI,
    snapshotFloor: c.floorPrice,
  })
  if (added) {
    favoriteSymbols.value.add(c.symbol)
    if (!favoriteCollections.value.find(f => f.symbol === c.symbol)) {
      favoriteCollections.value.push(c)
    }
  } else {
    favoriteSymbols.value.delete(c.symbol)
    favoriteCollections.value = favoriteCollections.value.filter(f => f.symbol !== c.symbol)
  }
  // 触发 reactivity (Set mutation)
  favoriteSymbols.value = new Set(favoriteSymbols.value)
}

// 当前显示的列表 (根据 view)
const currentList = computed<MeCollection[]>(() => {
  switch (view.value) {
    case 'popular':   return popular.value
    case 'trending':  return trending.value
    case 'favorites': return favoriteCollections.value
    case 'search':    return searchResults.value
    default:          return []
  }
})

// === 搜索 ===
const searchQuery = ref('')
let searchTimer: number | null = null
function onSearch() {
  if (searchTimer) window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(async () => {
    const q = searchQuery.value.trim()
    if (!q) {
      view.value = 'popular'
      return
    }
    view.value = 'search'
    loading.value = true
    errMsg.value = ''
    try {
      searchResults.value = await searchCollections(q, 20)
    } catch (e: any) {
      errMsg.value = e.message ?? String(e)
    } finally {
      loading.value = false
    }
  }, 300)
}
function clearSearch() {
  searchQuery.value = ''
  searchResults.value = []
  view.value = 'popular'
}

async function switchView(v: View) {
  view.value = v
  if (v === 'popular' && popular.value.length === 0) await loadPopular()
  else if (v === 'trending' && trending.value.length === 0) await loadTrending()
  else if (v === 'favorites') await loadFavoritesDetail()
  else if (v === 'nostr' && nostrListings.value.length === 0) await reloadNostrListings()
}

// 数据源标识 (用于横幅: 真实 ME / 演示)
const dataIsDemo = ref(false)

async function loadPopular() {
  loading.value = true
  errMsg.value = ''
  dataIsDemo.value = false
  try {
    popular.value = await getPopularCollections(30)
  } catch (e: any) {
    // 修 (2026-05-08): 删 ME API 失效 fallback (12 条 Bitcoin Frogs/NodeMonkes/... 真集合 +
    // 假 floor/volume24h 快照, 标注"演示数据" banner). 用户看到价格做投资判断 → 真实价已变.
    // API 失效时直接空态 + 错误提示, 引导用户 retry 或换 BIS API key.
    console.warn('[ME] popular fetch 失败:', e?.message)
    popular.value = []
    errMsg.value = e?.message || 'API 暂不可用'
  } finally {
    loading.value = false
  }
}

async function loadTrending() {
  loading.value = true
  errMsg.value = ''
  dataIsDemo.value = false
  try {
    trending.value = await getTrendingCollections({ window: '24h', limit: 30 })
  } catch (e: any) {
    console.warn('[ME] trending fetch 失败:', e?.message)
    trending.value = []
    errMsg.value = e?.message || 'API 暂不可用'
  } finally {
    loading.value = false
  }
}

async function loadFavoritesDetail() {
  // 收藏后使用 getCollection 拉最新 floor
  if (favoriteSymbols.value.size === 0) {
    favoriteCollections.value = []
    return
  }
  const existing = new Map(favoriteCollections.value.map(c => [c.symbol, c]))
  const toLoad = [...favoriteSymbols.value].filter(s => !existing.has(s))
  if (toLoad.length === 0) return
  loading.value = true
  try {
    const list = await Promise.all(toLoad.map(s => getCollection(s).catch(() => null)))
    for (const c of list) if (c) favoriteCollections.value.push(c)
  } finally {
    loading.value = false
  }
}

function reloadList() {
  if (view.value === 'popular') loadPopular()
  else if (view.value === 'trending') loadTrending()
  else if (view.value === 'favorites') loadFavoritesDetail()
  else if (view.value === 'search') onSearch()
}

// === 集合详情 + 在售 ===
const selectedCollection = ref<MeCollection | null>(null)
const listings = ref<MeListing[]>([])
const loadingListings = ref(false)
const listingsError = ref('')
const sortBy = ref<'priceAsc' | 'priceDesc' | 'recent'>('priceAsc')

async function selectCollection(c: MeCollection) {
  selectedCollection.value = c
  view.value = 'detail' as View
  // 拉详情 (含 floor / volume) 和在售列表并行
  try {
    const [detail] = await Promise.all([
      getCollection(c.symbol),
      loadListings(),
    ])
    selectedCollection.value = { ...c, ...detail }
    // 详情拼接后主动拉 floor history (mock fallback 内置)
    loadFloorHistory()
  } catch (e) {
    console.warn('[me] selectCollection error:', e)
  }
}

async function loadListings() {
  if (!selectedCollection.value) return
  loadingListings.value = true
  listingsError.value = ''
  try {
    const page = await getCollectionListings(selectedCollection.value.symbol, {
      limit: 30,
      sortBy: sortBy.value,
    })
    listings.value = page.tokens
  } catch (e: any) {
    // 修 (2026-05-08): 删 ME API 失效 fallback 生成 12 条演示挂单 (假 inscriptionId / 假
    // ownerAddress 'bc1p...' / 价格 floor*1.05^i 递增). 这些假挂单点击购买会调后端
    // 创建无效 PSBT, 浪费 fee + 用户困惑. 接口失败时直接空态显示 "暂无挂单 / API 不可用".
    console.warn('[ME] listings fetch 失败:', e?.message)
    listings.value = []
  } finally {
    loadingListings.value = false
  }
}

// === Floor sparkline (地板价走势) ===
const floorPeriod = ref<'1d' | '7d' | '30d'>('7d')
const floorChartPoints = ref<FloorPoint[]>([])

async function setFloorPeriod(p: '1d' | '7d' | '30d') {
  floorPeriod.value = p
  await loadFloorHistory()
}

async function loadFloorHistory() {
  if (!selectedCollection.value) return
  const symbol = selectedCollection.value.symbol
  try {
    const points = await getCollectionFloorHistory(symbol, { period: floorPeriod.value })
    if (points && points.length >= 2) {
      floorChartPoints.value = points
      return
    }
  } catch (e) {
    console.warn('[me] floor history not available:', e)
  }
  // 修 (2026-05-08): 删 mock 走势 fallback (Math.random ±8% 随机游走 14~30 点合成假地板价).
  // 接 API 没数据时, 让 UI 显示"暂无走势"空态, 不再合成假曲线误导用户判断地板价趋势.
  floorChartPoints.value = []
}

// === 购买流程 ===
const selectedListing = ref<MeListing | null>(null)
const buying = ref(false)
const buyError = ref('')

// Floor listing = 在售列表第一个 (已按 priceAsc 排序), 代表当前地板
const floorListing = computed<MeListing | null>(() => {
  if (sortBy.value !== 'priceAsc' || listings.value.length === 0) return null
  return listings.value[0] ?? null
})

/** 一键秒杀地板: 拿 floorListing 走购买流程 */
function onSnipFloor() {
  if (!floorListing.value) return
  selectedListing.value = floorListing.value
  // 直接调用购买 (不走 sheet, 减少点击)
  onBuy()
}

function onListingClick(lt: MeListing) {
  selectedListing.value = lt
  buyError.value = ''
}

async function onBuy() {
  const lt = selectedListing.value
  if (!lt || !lt.listedPrice) return
  if (!walletStore.isConnected || !walletStore.account?.address) {
    toast.error(t('magicEden.toast_no_wallet'))
    router.replace('/wallet/import')
    return
  }
  buying.value = true
  buyError.value = ''
  try {
    // Step 1: 拿 ME 部分签名 PSBT
    const psbtResp = await getBuyPsbt({
      inscriptionId: lt.id,
      buyerAddress: walletStore.account.address,
      price: lt.listedPrice,
      buyerReceivingAddress: walletStore.account.address,
      feeRate: 20,
    })

    // Step 2: 钱包签 buyer 的 inputs
    const walletSvc = await import('../wallet/local/walletService')
    const signed = await walletSvc.signPsbtBase64(psbtResp.psbt)

    // Step 3: 提交回 ME 广播
    const result = await submitSignedBuyPsbt(signed)
    toast.success(t('magicEden.toast_buy_ok', { txid: result.txid.slice(0, 10) }))
    selectedListing.value = null
    // 刷新在售列表 (该 listing 应该消失)
    loadListings()
  } catch (e: any) {
    buyError.value = e.message ?? String(e)
    toast.error(t('magicEden.toast_buy_failed', { msg: (e.message ?? '').slice(0, 60) }))
  } finally {
    buying.value = false
  }
}

// computed import (moved here to avoid hoisting issue)
function shortId(id: string): string {
  if (!id) return ''
  return id.length <= 12 ? id : id.slice(0, 8) + '…' + id.slice(-4)
}
function shortAddr(a: string): string {
  if (!a) return ''
  return a.length <= 14 ? a : a.slice(0, 6) + '…' + a.slice(-6)
}

function goBack() {
  safeBack(router, 'magic-eden')
}

onMounted(loadPopular)
</script>

<style scoped>
.me-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.me-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.me-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.me-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.me-external {
  width: 32px; height: 32px;
  display: flex; align-items: center; justify-content: center;
  border: 1px solid var(--line, #2a2a31);
  border-radius: 8px;
  color: var(--orange, #f7931a);
  text-decoration: none;
}

.me-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.15), rgba(236, 72, 153, 0.05));
  border: 1px solid rgba(247, 147, 26, 0.3);
  border-radius: 14px;
  padding: 16px;
  margin-bottom: 14px;
}
.me-hero-emoji { font-size: 36px; }
.me-hero-title { font-size: 15px; font-weight: 700; color: #a855f7; }
.me-hero-sub { font-size: 12px; color: var(--sub, #707A8A); margin-top: 2px; }

.me-view-tabs {
  display: flex; gap: 16px;
  border-bottom: 1px solid var(--line, #2a2a31);
  margin-bottom: 14px;
  padding: 0 4px;
}
.me-view-tabs span {
  font-size: 13px; font-weight: 600;
  padding: 10px 0;
  color: var(--sub, #707A8A);
  cursor: pointer;
  border-bottom: 2px solid transparent;
}
.me-view-tabs span.active {
  color: var(--orange, #f7931a);
  border-bottom-color: var(--orange);
}
.me-tab-count {
  display: inline-block;
  margin-left: 4px;
  background: var(--orange);
  color: #fff;
  border-radius: 999px;
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 700;
  border: none;
}

/* 搜索栏 */
.me-search-box {
  display: flex; align-items: center; gap: 8px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 10px;
  padding: 8px 12px;
  margin-bottom: 12px;
  color: var(--sub, #707A8A);
}
.me-search-input {
  flex: 1;
  background: none; border: none; outline: none;
  color: var(--text);
  font-size: 13px;
}
.me-search-input::placeholder { color: var(--muted, #5b6068); }
.me-search-clear {
  cursor: pointer; padding: 0 4px;
  font-size: 14px;
  color: var(--sub);
}

/* 收藏星标 */
.me-fav-star {
  background: none; border: none;
  font-size: 18px;
  color: var(--line, #555);
  cursor: pointer;
  padding: 4px 6px;
  flex-shrink: 0;
  transition: color 0.15s, transform 0.15s;
}
.me-fav-star:hover { transform: scale(1.15); }
.me-fav-star.on {
  color: var(--orange, #f7931a);
}

.me-loading {
  display: flex; flex-direction: column; align-items: center;
  padding: 60px 0;
  color: var(--sub);
  font-size: 13px;
}
.me-spinner {
  width: 28px; height: 28px;
  border: 3px solid var(--line);
  border-top-color: var(--orange);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 12px;
}
@keyframes spin { to { transform: rotate(360deg); } }

.me-error {
  text-align: center;
  padding: 40px 16px;
  color: #F45B73;
  font-size: 13px;
}
.me-retry-btn {
  margin-top: 12px;
  padding: 8px 20px;
  background: var(--orange, #f7931a);
  color: #fff;
  border: none;
  border-radius: 999px;
  font-size: 13px; cursor: pointer;
}
.me-empty {
  text-align: center;
  padding: 40px 16px;
  color: var(--sub, #707A8A);
  font-size: 13px;
}

/* Nostr Tab + 视图 — 绿色系 */
.me-view-tabs span.nostr-tab.active {
  color: #19C37D;
  border-bottom-color: #19C37D;
}
.me-tab-count.nostr-cnt {
  background: rgba(25, 195, 125, 0.20);
  color: #19C37D;
}
.me-spinner.nostr {
  border-color: rgba(25, 195, 125, 0.20);
  border-top-color: #19C37D;
}
.me-empty-action {
  margin-top: 12px;
  padding: 8px 18px;
  background: rgba(25, 195, 125, 0.15);
  border: 1px solid rgba(25, 195, 125, 0.35);
  color: #19C37D;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
}
.me-empty-action:hover { background: rgba(25, 195, 125, 0.25); }

.me-nostr-view {
  padding: 0 16px;
}
.me-nostr-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  margin-bottom: 12px;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.10), rgba(25, 195, 125, 0.02));
  border: 1px solid rgba(25, 195, 125, 0.30);
  border-radius: 10px;
}
.me-nostr-banner-ico { font-size: 24px; }
.me-nostr-banner-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.me-nostr-banner-text b {
  font-size: 13px;
  color: #19C37D;
}
.me-nostr-banner-text small {
  font-size: 11px;
  color: var(--sub);
}
.me-nostr-publish {
  background: linear-gradient(135deg, #19C37D, #19C37D);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  font-family: inherit;
  white-space: nowrap;
}
.me-nostr-publish:hover { filter: brightness(1.1); }

.me-nostr-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.me-nostr-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a30);
  border-left: 3px solid #19C37D;
  border-radius: 10px;
  cursor: pointer;
}
.me-nostr-card:hover {
  border-color: #19C37D;
}
.me-nostr-card-icon {
  font-size: 20px;
  width: 36px;
  height: 36px;
  background: rgba(25, 195, 125, 0.12);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.me-nostr-card-body { flex: 1; min-width: 0; }
.me-nostr-card-id {
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 4px;
}
.me-nostr-card-meta {
  display: flex;
  gap: 8px;
  font-size: 10px;
  color: var(--sub);
}
.me-nostr-card-relay {
  background: rgba(25, 195, 125, 0.12);
  color: rgba(25, 195, 125, 0.85);
  padding: 1px 5px;
  border-radius: 4px;
  font-family: 'SF Mono', monospace;
}
.me-nostr-card-price {
  text-align: right;
  font-size: 12px;
  color: #19C37D;
  font-weight: 700;
  font-family: 'SF Mono', monospace;
}
.me-nostr-buy-hint {
  font-size: 9px;
  font-weight: 700;
  margin-top: 3px;
}
.mono { font-family: 'SF Mono', Menlo, monospace; }

/* 演示数据横幅 */
.me-demo-banner {
  display: flex; align-items: center; gap: 8px;
  margin: 0 16px 12px;
  padding: 10px 12px;
  background: rgba(255, 152, 0, 0.10);
  border: 1px solid rgba(255, 152, 0, 0.30);
  border-radius: 8px;
  font-size: 12px;
  color: #F7931A;
  font-weight: 600;
}
.me-demo-icon { font-size: 14px; }
.me-demo-text { flex: 1; }
.me-demo-retry {
  background: rgba(255, 152, 0, 0.20);
  border: 1px solid rgba(255, 152, 0, 0.40);
  color: #F7931A;
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
}
.me-demo-retry:hover { background: rgba(255, 152, 0, 0.30); }

/* 集合卡片列表 */
.me-coll-list {
  display: flex; flex-direction: column; gap: 8px;
}
.me-coll-card {
  display: flex; align-items: center; gap: 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 10px;
  padding: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.me-coll-card:hover { border-color: var(--orange); transform: translateY(-1px); }
.me-coll-img {
  width: 48px; height: 48px;
  border-radius: 8px;
  background: var(--line);
  overflow: hidden;
  flex-shrink: 0;
}
.me-coll-img img { width: 100%; height: 100%; object-fit: cover; }
.me-coll-info { flex: 1; min-width: 0; }
.me-coll-name {
  font-size: 13px; font-weight: 600;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.me-coll-sub {
  font-size: 11px; color: var(--sub, #707A8A);
  margin-top: 2px;
}
.me-coll-stats { text-align: right; }
.me-coll-floor {
  font-size: 13px; font-weight: 700;
  color: var(--orange);
}
.me-coll-vol {
  font-size: 11px; color: var(--sub);
  margin-top: 2px;
}

/* 集合详情 */
.me-sales-chart, .me-activity, .me-holders-chart { margin-bottom: 14px; }
.me-coll-detail {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 14px;
}
.me-detail-header { margin-bottom: 10px; }
.me-detail-back {
  background: none; border: none;
  color: var(--orange);
  font-size: 12px;
  cursor: pointer;
  padding: 4px 0;
}
.me-detail-hero {
  display: flex; gap: 14px;
  margin-bottom: 14px;
}
.me-detail-img {
  width: 80px; height: 80px;
  border-radius: 10px;
  background: var(--line);
  overflow: hidden;
  flex-shrink: 0;
}
.me-detail-img img { width: 100%; height: 100%; object-fit: cover; }
.me-detail-info { flex: 1; min-width: 0; }
.me-detail-name { font-size: 16px; font-weight: 700; }
.me-detail-symbol {
  font-size: 11px; color: var(--sub);
  margin-top: 2px; font-family: monospace;
}
.me-detail-desc {
  font-size: 11px; color: var(--sub);
  margin-top: 8px; line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.me-detail-stats {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  padding-top: 10px;
  border-top: 1px dashed var(--line);
}

/* Floor 走势图 */
.me-floor-chart {
  margin-top: 14px;
  padding: 10px 12px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 10px;
}
.me-floor-chart-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 8px;
}
.me-floor-chart-title {
  font-size: 11px; font-weight: 600;
  color: var(--sub);
}
.me-floor-chart-tabs {
  display: flex; gap: 4px;
  background: var(--card);
  border-radius: 6px;
  padding: 2px;
}
.me-floor-chart-tabs span {
  font-size: 10px; font-weight: 600;
  color: var(--sub);
  padding: 3px 8px;
  border-radius: 4px;
  cursor: pointer;
}
.me-floor-chart-tabs span.active {
  background: var(--orange, #f7931a);
  color: #fff;
}

/* Floor 抢购按钮 — 一键秒地板 */
.me-floor-buy {
  width: 100%;
  margin-top: 12px;
  padding: 12px 16px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 13px; font-weight: 700;
  cursor: pointer;
  letter-spacing: 0.5px;
  box-shadow: 0 2px 8px rgba(247, 147, 26, 0.15);
  transition: transform 0.1s, box-shadow 0.1s;
}
.me-floor-buy:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.20);
}
.me-floor-buy:active { transform: translateY(0); }
.me-floor-buy:disabled {
  opacity: 0.5; cursor: not-allowed; transform: none;
}
.me-stat-cell { text-align: center; }
.me-stat-label { font-size: 10px; color: var(--sub); }
.me-stat-value {
  font-size: 12px; font-weight: 700;
  color: var(--orange);
  margin-top: 4px;
}

/* 在售列表 grid */
.me-listings-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 10px;
  padding: 0 4px;
}
.me-listings-title {
  font-size: 13px; font-weight: 700;
}
.me-listings-sort {
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 11px;
}
.me-listings-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 10px;
}
.me-list-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.15s;
}
.me-list-card:hover { transform: translateY(-2px); border-color: var(--orange); }
.me-list-img {
  aspect-ratio: 1;
  background: var(--line);
  overflow: hidden;
}
.me-list-img img {
  width: 100%; height: 100%;
  object-fit: cover;
}
.me-list-info {
  padding: 8px 10px;
}
.me-list-num {
  font-size: 11px; color: var(--sub);
  font-family: 'SF Mono', monospace;
}
.me-list-price {
  font-size: 13px; font-weight: 700;
  color: var(--orange);
  margin-top: 2px;
}

/* 详情 sheet */
.me-sheet-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex; align-items: flex-end;
  z-index: 100;
}
.me-sheet {
  width: 100%;
  max-width: 480px;
  margin: 0 auto;
  background: var(--card, #1c1c21);
  border-top-left-radius: 20px;
  border-top-right-radius: 20px;
  padding: 14px 16px 24px;
  border: 1px solid var(--line);
  border-bottom: none;
}
.me-sheet-handle {
  width: 40px; height: 4px;
  background: var(--line);
  border-radius: 2px;
  margin: 0 auto 14px;
}
.me-sheet-img {
  width: 100%;
  aspect-ratio: 1;
  max-height: 280px;
  border-radius: 12px;
  overflow: hidden;
  background: var(--bg);
  margin-bottom: 12px;
}
.me-sheet-img img { width: 100%; height: 100%; object-fit: contain; }
.me-sheet-num {
  font-size: 13px; color: var(--sub);
  font-family: monospace;
}
.me-sheet-price {
  font-size: 22px; font-weight: 800;
  color: var(--orange);
  margin: 4px 0 12px;
}
.me-sheet-meta {
  display: flex; justify-content: space-between;
  font-size: 12px;
  padding: 4px 0;
  color: var(--sub);
}
.me-sheet-link {
  color: var(--orange);
  text-decoration: none;
  cursor: pointer;
  font-family: monospace;
}
.mono { font-family: 'SF Mono', monospace; }
.me-sheet-actions {
  display: flex; gap: 8px;
  margin-top: 16px;
}
.me-sheet-cancel {
  flex: 1;
  padding: 12px;
  background: var(--bg);
  color: var(--sub);
  border: 1px solid var(--line);
  border-radius: 10px;
  cursor: pointer;
}
.me-sheet-buy {
  flex: 2;
  padding: 12px;
  background: linear-gradient(135deg, var(--orange), #ff5b9b);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-weight: 700;
  cursor: pointer;
}
.me-sheet-buy:disabled { opacity: 0.5; cursor: not-allowed; }
.me-buy-error {
  margin-top: 10px;
  font-size: 11px;
  color: #F45B73;
  background: rgba(244, 91, 115, 0.08);
  padding: 8px 10px;
  border-radius: 8px;
}

.me-fade-enter-active, .me-fade-leave-active { transition: opacity 0.2s; }
.me-fade-enter-from, .me-fade-leave-to { opacity: 0; }
</style>
