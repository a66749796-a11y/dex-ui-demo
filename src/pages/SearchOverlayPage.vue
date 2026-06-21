<template>
  <div class="scope-search-overlay">
    <div class="phone">
      <div class="content">
        <!-- Search Header -->
        <div class="search-top">
          <div class="search-box" @click="focusSearch">
            <div class="search-left">
              <span class="search-icon" @click.stop="doSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
              <input
                ref="searchInput"
                v-model="searchQuery"
                type="text"
                :placeholder="t('searchOverlay.placeholder')"
                class="search-input"
                @input="handleSearchInput"
                @keyup.enter="performSearch"
                @keyup.esc="clearSearch"
              />
            </div>
            <div 
              v-if="searchQuery.length > 0" 
              class="clear-btn" 
              @click="clearSearch"
              :title="t('searchOverlay.clear_search_title')">
              ✕
            </div>
          </div>
          <div class="cancel" @click="closeSearch">{{ t('common.cancel') }}</div>
        </div>

        <!-- Search Tabs -->
        <div class="tabs">
          <span 
            v-for="tab in tabs" 
            :key="tab.id"
            :class="{ active: activeTab === tab.id }"
            @click="switchTab(tab.id)">
            {{ tab.label }}
          </span>
        </div>

        <!-- Search History -->
        <div v-if="showHistory && searchHistory.length > 0" class="section">
          <div class="section-title">
            <div>{{ t('searchOverlay.recent_title') }}</div>
            <div class="right" @click="clearHistory">{{ t('searchOverlay.clear') }}</div>
          </div>
          <div class="chips">
            <div 
              v-for="item in searchHistory" 
              :key="item.id"
              class="chip"
              @click="searchFromHistory(item)">
              {{ item.query }}
              <span 
                v-if="item.type" 
                class="chip-badge"
                :class="getBadgeClass(item.type)">
                {{ getBadgeText(item.type) }}
              </span>
            </div>
          </div>
        </div>

        <!-- Trending Searches -->
        <div v-if="activeTab === 'all' || activeTab === 'trending'" class="section">
          <div class="section-title">
            <div>{{ t('searchOverlay.hot_title') }}</div>
            <div class="right" @click="refreshTrending">⟳</div>
          </div>
          <div class="chips">
            <div 
              v-for="(item, index) in trendingSearches" 
              :key="item.id"
              class="chip trending"
              :class="{ 'hot': index < 3 }"
              @click="searchTrending(item)">
              <span v-if="index < 3" class="trending-rank">{{ index + 1 }}</span>
              {{ item.name }}
              <span class="trending-change" :class="getChangeClass(item.change)">
                {{ item.change > 0 ? '+' : '' }}{{ item.change }}%
              </span>
            </div>
          </div>
        </div>


        <!-- Search Results -->
        <div v-if="showResults" class="section results-section">
          <div class="section-title">
            <div>{{ t('searchOverlay.results_count', { n: searchResults.length }) }}</div>
            <div class="right" @click="toggleSort">{{ t('searchOverlay.sort_label', { label: sortOption.label }) }}</div>
          </div>
          <div class="list">
            <div 
              v-for="result in sortedResults" 
              :key="result.id"
              class="result-item"
              @click="selectResult(result)"
              @mouseleave="hoverResult(null)">
              <div class="result-left">
                <!--
                  修 (用户反馈): 之前只渲染 SYMBOL_ICONS 里的 emoji 或首字母 (DEMO→"B", SATX→"S").
                  改走 TokenIcon 组件: 多源 fallback (本地 public/*.jpg > coingecko > trustwallet >
                  UniSat BRC-20 CDN), 全失败再落到首字母占位. kind='brc20' 确保未知 ticker 也能拿
                  到 UniSat 统一 placeholder (而非直接退回首字母).
                -->
                <TokenIcon :symbol="result.symbol" kind="brc20" :size="40" />
                <div class="result-info">
                  <div class="result-name">{{ result.name }}</div>
                  <div class="result-symbol">{{ result.symbol }}</div>
                </div>
              </div>
              <div class="result-right">
                <div class="result-price">{{ result.price }}</div>
                <div class="result-change" :class="getChangeClass(result.change)">
                  {{ result.change > 0 ? '+' : '' }}{{ result.change }}%
                </div>
              </div>
              <div class="result-actions">
                <button 
                  class="result-action"
                  @click.stop="toggleFavorite(result.id)"
                  :title="isFavorite(result.id) ? t('searchOverlay.fav_cancel_title') : t('searchOverlay.fav_add_title')">
                  {{ isFavorite(result.id) ? '★' : '☆' }}
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- No Results -->
        <div v-if="showNoResults" class="no-results">
          <div class="no-results-icon">🔍</div>
          <div class="no-results-title">{{ t('searchOverlay.no_results_title', { q: searchQuery }) }}</div>
          <div class="no-results-sub">{{ t('searchOverlay.no_results_sub') }}</div>
          <div class="no-results-suggestions">
            <div class="suggestion" @click="searchSuggestion('DEMO')">{{ t('searchOverlay.suggestion', { q: 'DEMO' }) }}</div>
            <div class="suggestion" @click="searchSuggestion('ORDI')">{{ t('searchOverlay.suggestion', { q: 'ORDI' }) }}</div>
            <div class="suggestion" @click="searchSuggestion('SATS')">{{ t('searchOverlay.suggestion', { q: 'SATS' }) }}</div>
          </div>
        </div>


        <!-- Voice Search Interface -->
        <div v-if="showVoiceSearch" class="voice-search">
          <div class="voice-header">
            <div class="voice-title">{{ t('searchOverlay.voice_title') }}</div>
            <div class="voice-close" @click="closeVoiceSearch">✕</div>
          </div>
          <div class="voice-visualizer">
            <div class="voice-wave">
              <div 
                v-for="n in 20" 
                :key="n"
                class="wave-bar"
                :style="{ height: getWaveHeight(n) + 'px' }"></div>
            </div>
          </div>
          <div class="voice-instruction">
            {{ voiceInstruction }}
          </div>
          <div class="voice-controls">
            <button class="voice-control" @click="toggleVoiceListening">
              {{ isListening ? t('searchOverlay.voice_listen_stop') : t('searchOverlay.voice_listen_start') }}
            </button>
            <button class="voice-control" @click="cancelVoiceSearch">
              {{ t('common.cancel') }}
            </button>
          </div>
        </div>
      </div>

      <!-- Context Menu -->
      <div v-if="contextMenu.show" class="context-menu" :style="{ top: contextMenu.y + 'px', left: contextMenu.x + 'px' }">
        <div class="context-item" @click="handleContextAction('search')">{{ t('common.search') }}</div>
        <div class="context-item" @click="handleContextAction('add_favorite')">{{ t('searchOverlay.ctx_favorite') }}</div>
        <div class="context-item" @click="handleContextAction('add_watchlist')">{{ t('searchOverlay.ctx_watchlist') }}</div>
        <div class="context-item" @click="handleContextAction('copy')">{{ t('common.copy') }}</div>
        <div class="context-divider"></div>
        <div class="context-item" @click="handleContextAction('share')">{{ t('common.share') }}</div>
        <div class="context-item" @click="handleContextAction('report')">{{ t('searchOverlay.ctx_report') }}</div>
        <div class="context-divider"></div>
        <div class="context-item" @click="closeContextMenu">{{ t('nav.close') }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { api, isBackendEnabled } from '../api/backend'
import { useFavoritesStore } from '@/stores/useFavoritesStore'
import { useTickersStore } from '@/stores/useTickersStore'
import { toast } from '@/stores/useToastStore'
import { useModal } from '@/composables/useModal'
import { useT } from '@/i18n'
import TokenIcon from '@/components/TokenIcon.vue'

const { t } = useT()


const modal = useModal()





const router = useRouter()
const route = useRoute()

// Refs
const searchInput = ref<HTMLInputElement | null>(null)
const searchQuery = ref('')
const activeTab = ref('all')
const showResults = ref(false)
const showNoResults = ref(false)
const showVoiceSearch = ref(false)
const isListening = ref(false)
const selectedCategory = ref<string | null>(null)
const hoveredResultId = ref<string | null>(null)

// Context menu
const contextMenu = ref({
  show: false,
  x: 0,
  y: 0,
  data: null as any,
  type: '' as string
})

// Sort options (label 走 i18n)
const sortOptions = computed(() => [
  { id: 'relevance', label: t('searchOverlay.sort_relevance') },
  { id: 'volume',    label: t('searchOverlay.sort_volume') },
  { id: 'change',    label: t('searchOverlay.sort_change') },
  { id: 'price',     label: t('searchOverlay.sort_price') },
])
const sortOption = ref(sortOptions.value[0])

// Data (label 走 i18n)
const tabs = computed(() => [
  { id: 'all',      label: t('searchOverlay.filter_all') },
  { id: 'trending', label: t('searchOverlay.filter_trending') },
  { id: 'recent',   label: t('searchOverlay.filter_recent') },
])

const SEARCH_HISTORY_KEY = 'dex_search_history'
const defaultHistory = [
  { id: 'hist1', query: 'DEMO', type: 'asset', timestamp: new Date(Date.now() - 3600000) },
  { id: 'hist2', query: 'ORDI', type: 'asset', timestamp: new Date(Date.now() - 7200000) },
  { id: 'hist3', query: 'SATS', type: 'asset', timestamp: new Date(Date.now() - 10800000) },
  { id: 'hist4', query: t('searchOverlay.demo_bitcoin'), type: 'category', timestamp: new Date(Date.now() - 14400000) }
]
function loadSearchHistory() {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* ignore */ }
  return defaultHistory
}
function saveSearchHistory(list: any[]) {
  try { localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(list)) } catch { /* ignore */ }
}
const searchHistory = ref(loadSearchHistory())

// 热搜榜接: 按 24h 涨幅绝对值倒序 (无论涨跌, 波动大者上榜) 取 top 5.
// 删原 5 条 DEMO 12.5% / ORDI -3.2% 等硬编码假数据.
const trendingSearches = ref<Array<{ id: string; name: string; change: number; volume: string }>>([])

const categories = ref([
  { id: 'btc', name: t('searchOverlay.cat_btc_name'), icon: '₿', count: 24 },
  { id: 'meme', name: t('searchOverlay.cat_meme_name'), icon: '😎', count: 18 },
  { id: 'defi', name: 'DeFi', icon: '🏦', count: 12 },
  { id: 'nft', name: 'NFT', icon: '🖼', count: 8 },
  { id: 'layer2', name: 'Layer 2', icon: '⏫', count: 6 }
])

// 接 tickersStore (api.listTickers 行情) — 删原 6 条硬编码 0.29 / 48.28 / 0.00000120 假数据.
// 用 ref + watch (而非 computed), 因为 doSearch / clearRecentPairs 需要写赋值.
const tickersStore = useTickersStore()
const SYMBOL_ICONS: Record<string, string> = {
  DEMO: '₿', BTC: '₿', ORDI: '🪙', SATS: '⚡', RATS: '🐀', PIZZA: '🍕', MUBI: '🎬',
  TRAC: '🔍', PIPE: '🔧', ETH: 'Ξ', SOL: '◎', BNB: '🟡', USDT: '₮', USDC: '💲',
}
function tickerToResult(tk: { symbol: string; base_asset: string; quote_asset: string; last_price: string; change_24h: string }) {
  const change = parseFloat(tk.change_24h) || 0
  return {
    id: 'result-' + tk.symbol,
    name: tk.base_asset,
    symbol: tk.base_asset,
    icon: SYMBOL_ICONS[tk.base_asset.toUpperCase()] || tk.base_asset.charAt(0),
    price: `${tk.last_price} ${tk.quote_asset}`,
    change,
    type: 'asset' as const,
  }
}
function tickerToPair(tk: { symbol: string; base_asset: string; quote_asset: string; last_price: string; change_24h: string; volume_24h: string }) {
  const change = parseFloat(tk.change_24h) || 0
  const vol = parseFloat(tk.volume_24h) || 0
  let volDisp = vol.toFixed(2)
  if (vol >= 1e6) volDisp = (vol / 1e6).toFixed(2) + 'M'
  else if (vol >= 1e3) volDisp = (vol / 1e3).toFixed(2) + 'K'
  return {
    id: 'pair-' + tk.symbol,
    name: tk.base_asset,
    base: tk.quote_asset,
    icon: SYMBOL_ICONS[tk.base_asset.toUpperCase()] || tk.base_asset.charAt(0),
    price: tk.last_price,
    change,
    volume: volDisp,
  }
}
const searchResults = ref<ReturnType<typeof tickerToResult>[]>([])
const recentPairs = ref<ReturnType<typeof tickerToPair>[]>([])
// 同步 store → 默认列表 (空查询时显示前 N 条).
watch(() => tickersStore.tickers, (list) => {
  searchResults.value = list.slice(0, 12).map(tickerToResult)
  recentPairs.value = list.slice(0, 8).map(tickerToPair)
  // 热搜榜: 按 24h 涨跌绝对值倒序 top 5
  trendingSearches.value = [...list]
    .map(tk => {
      const change = parseFloat(tk.change_24h) || 0
      const vol = parseFloat(tk.volume_24h) || 0
      let volDisp = vol.toFixed(2)
      if (vol >= 1e6) volDisp = (vol / 1e6).toFixed(2) + 'M'
      else if (vol >= 1e3) volDisp = (vol / 1e3).toFixed(2) + 'K'
      return { id: 'trend-' + tk.symbol, name: tk.base_asset, change, volume: volDisp }
    })
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, 5)
}, { immediate: true })

const favStore = useFavoritesStore()
const favorites = ref<string[]>(['result1'])

// Computed
const showHistory = computed(() => {
  return activeTab.value === 'all' || activeTab.value === 'recent'
})

const sortedResults = computed(() => {
  const results = [...searchResults.value]
  
  switch (sortOption.value.id) {
    case 'volume':
      // Sort by volume (would need volume data)
      return results
    case 'change':
      return results.sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    case 'price':
      // Sort by price (would need numeric price)
      return results
    default:
      return results.sort((a, b) => a.name.localeCompare(b.name))
  }
})

const voiceInstruction = computed(() => {
  if (!isListening.value) return t('searchOverlay.voice_tap_start')
  return t('searchOverlay.voice_listening')
})

// Methods
const focusSearch = () => {
  nextTick(() => {
    searchInput.value?.focus()
  })
}

const doSearch = () => {
  if (searchQuery.value.trim()) {
    performSearch()
  } else {
    focusSearch()
  }
}

// 后端交易对缓存（进页加载一次）
const allPairs = ref<Array<{ symbol: string; base: string; quote: string }>>([]) 

async function loadPairsOnce() {
  if (!isBackendEnabled()) return
  try {
    const pairs = await api.listPairs()
    if (pairs?.length) allPairs.value = pairs
  } catch { /* 静默 */ }
}

const handleSearchInput = () => {
  const q = searchQuery.value.trim().toUpperCase()
  if (q.length > 0) {
    // 优先从后端交易对中过滤
    if (allPairs.value.length) {
      const matched = allPairs.value
        .filter(p => p.symbol.toUpperCase().includes(q) || p.base.toUpperCase().includes(q))
        .slice(0, 10)
      searchResults.value = matched.map((p, i) => ({
        id: 'pair_' + i,
        name: p.base,
        symbol: p.symbol,
        icon: '₿',
        price: '',
        change: 0,
        type: 'asset' as const,
      }))
    }
    showResults.value = true
    showNoResults.value = searchResults.value.length === 0
  } else {
    showResults.value = false
    showNoResults.value = false
  }
}

const performSearch = () => {
  if (!searchQuery.value.trim()) return
  
  // Add to history if not already there
  const existing = searchHistory.value.find(item => 
    item.query.toLowerCase() === searchQuery.value.toLowerCase()
  )
  
  if (!existing) {
    searchHistory.value.unshift({
      id: 'hist' + Date.now(),
      query: searchQuery.value,
      type: 'search',
      timestamp: new Date()
    })
    
    // Keep only last 10 items
    if (searchHistory.value.length > 10) {
      searchHistory.value = searchHistory.value.slice(0, 10)
    }
    saveSearchHistory(searchHistory.value)
  }
  
  showResults.value = true
  showNoResults.value = searchResults.value.length === 0
}

const clearSearch = () => {
  searchQuery.value = ''
  showResults.value = false
  showNoResults.value = false
  focusSearch()
}

const closeSearch = () => {
  safeBack(router, route.name as string)
}

const switchTab = (tabId: string) => {
  activeTab.value = tabId
}

const showTabMenu = (tabId: string) => {
  // Show context menu for tab
}

const clearHistory = async () => {
  const ok = await modal.confirmSimple({
    title: t('searchOverlay.dlg_clear_history_title'),
    message: t('searchOverlay.dlg_clear_history_msg'),
    confirmText: t('searchOverlay.clear'),
    danger: true,
  })
  if (!ok) return
  searchHistory.value = []
  saveSearchHistory([])
}

const searchFromHistory = (item: any) => {
  searchQuery.value = item.query
  performSearch()
}

const showHistoryMenu = (item: any, event: MouseEvent) => {
  contextMenu.value = {
    show: true,
    x: event.clientX,
    y: event.clientY,
    data: item,
    type: 'history'
  }
}

const refreshTrending = () => {
  // Refresh trending data
}

const searchTrending = (item: any) => {
  searchQuery.value = item.name
  performSearch()
}

const showTrendingMenu = (item: any, event: MouseEvent) => {
  contextMenu.value = {
    show: true,
    x: event.clientX,
    y: event.clientY,
    data: item,
    type: 'trending'
  }
}

const getChangeClass = (change: number) => {
  return change >= 0 ? 'positive' : 'negative'
}

const toggleCategories = () => {
  // Toggle showing more categories
}

const selectCategory = (categoryId: string) => {
  selectedCategory.value = selectedCategory.value === categoryId ? null : categoryId
  // Filter by category
}

const showCategoryMenu = (category: any, event: MouseEvent) => {
  contextMenu.value = {
    show: true,
    x: event.clientX,
    y: event.clientY,
    data: category,
    type: 'category'
  }
}

const toggleSort = () => {
  // Cycle through sort options
  const currentIndex = sortOptions.value.findIndex(opt => opt.id === sortOption.value.id)
  const nextIndex = (currentIndex + 1) % sortOptions.value.length
  sortOption.value = sortOptions.value[nextIndex]
}

const selectResult = (result: any) => {
  // Navigate to asset detail or trade page
  router.push(`/trade/${result.symbol}`)
}

const showResultMenu = (result: any, event: MouseEvent) => {
  contextMenu.value = {
    show: true,
    x: event.clientX,
    y: event.clientY,
    data: result,
    type: 'result'
  }
}

const hoverResult = (resultId: string | null) => {
  hoveredResultId.value = resultId
}

const isFavorite = (resultId: string) => {
  // 查找结果对应的 symbol, 用 favStore
  const r = searchResults.value.find(x => x.id === resultId)
  if (r) return favStore.isFavorite(r.symbol)
  return favorites.value.includes(resultId)
}

const toggleFavorite = (resultId: string) => {
  const r = searchResults.value.find(x => x.id === resultId)
  if (r) { favStore.toggle(r.symbol); return }
  if (isFavorite(resultId)) {
    favorites.value = favorites.value.filter(id => id !== resultId)
  } else {
    favorites.value.push(resultId)
  }
}

const searchSuggestion = (suggestion: string) => {
  searchQuery.value = suggestion
  performSearch()
}

const clearRecentPairs = async () => {
  const ok = await modal.confirmSimple({
    title: t('searchOverlay.dlg_clear_recent_pairs_title'),
    message: t('searchOverlay.dlg_clear_recent_pairs_msg'),
    confirmText: t('searchOverlay.clear'),
    danger: true,
  })
  if (!ok) return
  recentPairs.value = []
}

const selectPair = (pair: any) => {
  router.push(`/trade/${pair.name}`)
}

const showPairMenu = (pair: any, event: MouseEvent) => {
  contextMenu.value = {
    show: true,
    x: event.clientX,
    y: event.clientY,
    data: pair,
    type: 'pair'
  }
}

const voiceSearch = () => {
  showVoiceSearch.value = true
}

const imageSearch = () => {
}

const advancedSearch = () => {
  // /search/advanced 路由不存在, 改用已有的高级筛选页
  router.push('/filter/overlay')
}

const searchSettings = () => {
  // /settings/search 路由不存在, 改用已有的高级筛选页
  router.push('/filter/overlay')
}

const getBadgeClass = (type: string) => {
  switch (type) {
    case 'asset': return 'badge-asset'
    case 'category': return 'badge-category'
    case 'search': return 'badge-search'
    default: return ''
  }
}

const getBadgeText = (type: string) => {
  switch (type) {
    case 'asset': return t('searchOverlay.type_asset')
    case 'category': return t('searchOverlay.type_category')
    case 'search': return t('searchOverlay.type_search')
    default: return type
  }
}

const getWaveHeight = (index: number) => {
  if (!isListening.value) return 4
  const base = 4
  const amplitude = 20
  const frequency = 0.3
  return base + Math.sin(Date.now() * 0.01 + index * frequency) * amplitude
}

const toggleVoiceListening = () => {
  isListening.value = !isListening.value
  if (isListening.value) {
    // Start voice recognition
    setTimeout(() => {
      // Simulate voice recognition result
      if (isListening.value) {
        searchQuery.value = 'DEMO'
        isListening.value = false
        showVoiceSearch.value = false
        performSearch()
      }
    }, 2000)
  }
}

const cancelVoiceSearch = () => {
  isListening.value = false
  showVoiceSearch.value = false
}

const closeVoiceSearch = () => {
  isListening.value = false
  showVoiceSearch.value = false
}

const handleContextAction = (action: string) => {
  const data = contextMenu.value.data
  const type = contextMenu.value.type
  
  switch (action) {
    case 'search':
      if (type === 'history' || type === 'trending') {
        searchQuery.value = data.query || data.name
        performSearch()
      }
      break
    case 'add_favorite':
      if (data.id) {
        toggleFavorite(data.id)
      }
      break
    case 'copy':
      const text = data.query || data.name || data.symbol
      navigator.clipboard.writeText(text)
      break
    case 'share':
      break
    case 'report':
      toast.info(t('searchOverlay.toast_report_wip'))
      break
  }
  
  closeContextMenu()
}

const closeContextMenu = () => {
  contextMenu.value.show = false
}

// Initialize
onMounted(() => {
  focusSearch()
  loadPairsOnce()
})
</script>

<style scoped>
.scope-search-overlay {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --green: #19c37d;
  --red: #f45b73;
  --blue: #F7931A;
}

.scope-search-overlay * {
  box-sizing: border-box;
}

.scope-search-overlay {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: transparent;
  display: flex;
  width: 100%;
  height: 100%;
  width: 100%;
  height: 100%;
  justify-content: center;
  padding: 0;
  color: var(--text);
}

.scope-search-overlay .phone {
  width: 100%;
  min-height: 100%;
  background: var(--bg);
  
  overflow: hidden;
  
  position: relative;
}

.scope-search-overlay .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

.scope-search-overlay .content {
  padding: 12px 16px 36px;
}

.scope-search-overlay .search-top {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 12px;
  align-items: center;
}

.scope-search-overlay .search-box {
  height: 56px;
  background: var(--soft);
  border-radius: 18px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: text;
}

.scope-search-overlay .search-left {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #7f8895;
  font-size: var(--font-size-lg);
  font-weight: 700;
  flex: 1;
}

.scope-search-overlay .search-icon {
  font-size: var(--font-size-2xl);
  cursor: pointer;
}

.scope-search-overlay .search-input {
  flex: 1;
  border: none;
  background: transparent;
  font-size: var(--font-size-lg);
  font-weight: 700;
  color: var(--text);
  outline: none;
  min-width: 0;
}

.scope-search-overlay .search-input::placeholder {
  color: #7f8895;
}

.scope-search-overlay .clear-btn {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md);
  color: #6c7480;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-search-overlay .clear-btn:hover {
  background: transparent;
  transform: scale(1.1);
}

.scope-search-overlay .cancel {
  font-size: var(--font-size-lg);
  font-weight: 800;
  color: #3a4350;
  white-space: nowrap;
  cursor: pointer;
}

.scope-search-overlay .cancel:hover {
  color: var(--text);
}

.scope-search-overlay .tabs {
  margin-top: 20px;
  display: flex;
  gap: 20px;
  align-items: flex-end;
  padding: 0 2px 12px;
  white-space: nowrap;
  overflow: hidden;
}

.scope-search-overlay .tabs span {
  font-size: var(--font-size-xl);
  font-weight: 800;
  color: #9aa1ad;
  cursor: pointer;
  position: relative;
  padding-bottom: 4px;
}

.scope-search-overlay .tabs span:hover {
  color: var(--text);
}

.scope-search-overlay .tabs .active {
  color: #111;
}

.scope-search-overlay .tabs .active:after {
  content: "";
  position: absolute;
  left: 0;
  bottom: -12px;
  width: 26px;
  height: 4px;
  border-radius: 999px;
  background: transparent;
}

.scope-search-overlay .section {
  margin-top: 20px;
}

.scope-search-overlay .section-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: var(--font-size-lg);
  font-weight: 800;
  color: #333;
  margin-bottom: 12px;
}

.scope-search-overlay .section-title .right {
  color: var(--sub);
  font-size: var(--font-size-md);
  font-weight: 700;
  cursor: pointer;
}

.scope-search-overlay .section-title .right:hover {
  color: var(--text);
  text-decoration: underline;
}

.scope-search-overlay .chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.scope-search-overlay .chip {
  height: 36px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md);
  font-weight: 700;
  color: #596270;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
}

.scope-search-overlay .chip:hover {
  background: transparent;
  transform: translateY(-2px);
}

.scope-search-overlay .chip.trending {
  padding-left: 10px;
  padding-right: 10px;
}

.scope-search-overlay .chip.hot {
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
  border: 1px solid #f7d6dd;
}

.scope-search-overlay .trending-rank {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--red);
  color: white;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-sm);
  margin-right: 6px;
}

.scope-search-overlay .trending-change {
  margin-left: 6px;
  font-size: var(--font-size-sm);
  font-weight: 800;
}

.scope-search-overlay .trending-change.positive {
  color: var(--green);
}

.scope-search-overlay .trending-change.negative {
  color: var(--red);
}

.scope-search-overlay .chip.category {
  padding-left: 10px;
  padding-right: 12px;
}

.scope-search-overlay .category-icon {
  margin-right: 6px;
  font-size: var(--font-size-lg);
}

.scope-search-overlay .category-count {
  margin-left: 6px;
  background: var(--blue);
  color: white;
  font-size: var(--font-size-sm);
  padding: 2px 6px;
  border-radius: 999px;
}

.scope-search-overlay .chip.active {
  background: var(--text);
  color: white;
}

.scope-search-overlay .chip-badge {
  margin-left: 6px;
  font-size: var(--font-size-xs);
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--soft);
  color: var(--sub);
}

.scope-search-overlay .badge-asset {
  background: var(--green);
  color: white;
}

.scope-search-overlay .badge-category {
  background: var(--blue);
  color: white;
}

.scope-search-overlay .badge-search {
  background: var(--red);
  color: white;
}

.scope-search-overlay .list {
  margin-top: 10px;
}

.scope-search-overlay .result-item,
.scope-search-overlay .pair-item {
  padding: 14px 16px;
  background: var(--card);
  border-radius: 18px;
  border: 1px solid var(--line);
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-search-overlay .result-item:hover,
.scope-search-overlay .pair-item:hover {
  border-color: var(--blue);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
  transform: translateY(-2px);
}

.scope-search-overlay .result-left,
.scope-search-overlay .pair-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.scope-search-overlay .result-icon,
.scope-search-overlay .pair-icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-2xl);
}

.scope-search-overlay .result-info,
.scope-search-overlay .pair-info {
  display: flex;
  flex-direction: column;
}

.scope-search-overlay .result-name,
.scope-search-overlay .pair-name {
  font-size: var(--font-size-lg);
  font-weight: 800;
  margin-bottom: 4px;
}

.scope-search-overlay .result-symbol {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-search-overlay .pair-volume {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-search-overlay .result-right,
.scope-search-overlay .pair-right {
  text-align: right;
}

.scope-search-overlay .result-price,
.scope-search-overlay .pair-price {
  font-size: var(--font-size-lg);
  font-weight: 800;
  margin-bottom: 4px;
}

.scope-search-overlay .result-change,
.scope-search-overlay .pair-change {
  font-size: var(--font-size-md);
  font-weight: 800;
}

.scope-search-overlay .result-change.positive,
.scope-search-overlay .pair-change.positive {
  color: var(--green);
}

.scope-search-overlay .result-change.negative,
.scope-search-overlay .pair-change.negative {
  color: var(--red);
}

.scope-search-overlay .result-actions {
  display: flex;
  gap: 8px;
  margin-left: 12px;
}

.scope-search-overlay .result-action {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--soft);
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-lg);
  cursor: pointer;
  transition: all 0.2s;
}

.scope-search-overlay .result-action:hover {
  background: transparent;
  transform: scale(1.1);
}

.scope-search-overlay .no-results {
  margin-top: 60px;
  text-align: center;
  padding: 40px 20px;
}

.scope-search-overlay .no-results-icon {
  font-size: var(--font-size-4xl);
  margin-bottom: 16px;
  opacity: 0.6;
}

.scope-search-overlay .no-results-title {
  font-size: var(--font-size-2xl);
  font-weight: 800;
  margin-bottom: 8px;
  color: var(--text);
}

.scope-search-overlay .no-results-sub {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 24px;
}

.scope-search-overlay .no-results-suggestions {
  display: flex;
  gap: 12px;
  justify-content: center;
  flex-wrap: wrap;
}

.scope-search-overlay .suggestion {
  padding: 10px 16px;
  background: var(--soft);
  border-radius: 12px;
  font-size: var(--font-size-md);
  font-weight: 700;
  color: var(--text);
  cursor: pointer;
  transition: all 0.2s;
}

.scope-search-overlay .suggestion:hover {
  background: transparent;
  transform: translateY(-2px);
}

.scope-search-overlay .quick-actions {
  margin-top: 24px;
  display: flex;
  gap: 12px;
  justify-content: center;
  flex-wrap: wrap;
}

.scope-search-overlay .quick-action {
  padding: 12px 16px;
  background: var(--soft);
  border: none;
  border-radius: 14px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-width: 80px;
}

.scope-search-overlay .quick-action:hover {
  background: transparent;
  transform: translateY(-2px);
}

.scope-search-overlay .quick-icon {
  font-size: var(--font-size-2xl);
}

.scope-search-overlay .quick-text {
  font-size: var(--font-size-sm);
  font-weight: 700;
  color: var(--text);
}

.scope-search-overlay .voice-search {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.8);
  backdrop-filter: blur(10px);
  z-index: 10130; /* 提升z-index防止重叠 */
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px;
}

.scope-search-overlay .voice-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  max-width: 400px;
  margin-bottom: 40px;
}

.scope-search-overlay .voice-title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
  color: white;
}

.scope-search-overlay .voice-close {
  font-size: var(--font-size-3xl);
  color: white;
  cursor: pointer;
  padding: 10px;
}

.scope-search-overlay .voice-visualizer {
  width: 100%;
  max-width: 400px;
  margin-bottom: 40px;
}

.scope-search-overlay .voice-wave {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 4px;
  height: 60px;
}

.scope-search-overlay .wave-bar {
  width: 8px;
  background: var(--green);
  border-radius: 4px;
  transition: height 0.1s ease;
}

.scope-search-overlay .voice-instruction {
  color: white;
  font-size: var(--font-size-xl);
  font-weight: 600;
  text-align: center;
  margin-bottom: 40px;
  min-height: 27px;
}

.scope-search-overlay .voice-controls {
  display: flex;
  gap: 20px;
}

.scope-search-overlay .voice-control {
  padding: 16px 32px;
  background: var(--blue);
  color: white;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-xl);
  font-weight: 800;
  cursor: pointer;
}

.scope-search-overlay .voice-control:hover {
  opacity: 0.9;
}

/* Context Menu */
.scope-search-overlay .context-menu {
  position: fixed;
  background: white;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);
  border: 1px solid var(--line);
  z-index: 10140; /* 提升z-index防止重叠 */
  min-width: 160px;
  overflow: hidden;
}

.scope-search-overlay .context-item {
  padding: 12px 16px;
  font-size: var(--font-size-md);
  color: var(--text);
  cursor: pointer;
  transition: background 0.2s;
}

.scope-search-overlay .context-item:hover {
  background: var(--soft);
}

.scope-search-overlay .context-divider {
  height: 1px;
  background: var(--line);
  margin: 4px 0;
}
</style>