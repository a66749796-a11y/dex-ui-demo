<!--
  WalletMarketHubPage.vue — 钱包市场 Hub ()

  独立的"钱包市场"模式 — BRC-20 / Ordinals / Runes / Stamps / P2P / 我的挂单
  6 tabs 收口为单一页面, 在支持的情况下钱包内 PSBT 原子成交.

  路由: /wallet/market (主) + /btc-eco/market (alias)
  数据: walletMarketService 聚合 nostrOrdex / ME / BIS / stampchain / runes-stub.

  能力清晰区分:
    - wallet   = 钱包内购买 (PSBT 原子成交, 当前: P2P)
    - external = 外部成交 (跳第三方, 当前: Ordinals/ME)
    - soon     = 即将支持 (: Runes)
    - view     = 查看详情 (BRC-20/Stamps 当前不承诺成交)
-->
<template>
  <div class="wm-page">
    <header class="wm-top">
      <button class="wm-back" @click="goBack">‹</button>
      <h1 class="wm-title">{{ t('walletmarket.title') }}</h1>
      <button class="wm-refresh" :disabled="loading" :title="t('walletmarket.refresh')" @click="reload">
        {{ loading ? '…' : '↻' }}
      </button>
    </header>

    <PullToRefresh :on-refresh="onPullRefresh">
    <!-- 顶部搜索 -->
    <div class="wm-search-wrap">
      <span class="wm-search-icon">🔍</span>
      <input
        v-model="searchQ"
        class="wm-search"
        type="text"
        :placeholder="t('walletmarket.search.placeholder')"
        @keydown.enter="onSearchSubmit"
      />
      <button v-if="searchQ" class="wm-search-clear" @click="searchQ = ''">×</button>
    </div>

    <!-- 能力 filter (可点击, 过滤当前 tab 显示的卡片) -->
    <div class="wm-hero">
      <button
        class="wm-cap-pill all"
        :class="{ active: capFilter === 'all' }"
        @click="capFilter = 'all'"
        :title="t('walletmarket.filter.all') || '显示全部'"
      >
        {{ t('walletmarket.filter.all') || '全部' }}
        <span v-if="capFilter === 'all'" class="wm-cap-count">{{ currentResult.items.length }}</span>
      </button>
      <button
        v-for="cap in ['wallet', 'external', 'soon', 'view'] as MarketCapability[]"
        :key="cap"
        class="wm-cap-pill"
        :class="[cap, { active: capFilter === cap, muted: capFilter !== 'all' && capFilter !== cap }]"
        @click="capFilter = capFilter === cap ? 'all' : cap"
      >
        {{ capLabel(cap) }}
        <span v-if="capCounts[cap] > 0" class="wm-cap-count">{{ capCounts[cap] }}</span>
      </button>
    </div>

    <!-- 一级 Tabs -->
    <div class="wm-tabs">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        class="wm-tab"
        :class="{ active: activeTab === tab.id }"
        @click="setTab(tab.id)"
      >
        <span class="wm-tab-emoji">{{ tab.emoji }}</span>
        <span class="wm-tab-label">{{ tab.label }}</span>
      </button>
    </div>

    <!-- 内容区 -->
    <div class="wm-content">
      <div v-if="loading" class="wm-skeleton-wrap" aria-busy="true" aria-live="polite">
        <div class="wm-skeleton-hint">
          <div class="wm-spinner wm-spinner-sm"></div>
          <span>{{ t('walletmarket.loading') }}</span>
        </div>
        <div v-for="i in 3" :key="i" class="wm-card wm-card-skel">
          <div class="wm-card-thumb wm-skel-box"></div>
          <div class="wm-card-body">
            <div class="wm-skel-line w70"></div>
            <div class="wm-skel-line w40"></div>
            <div class="wm-card-row">
              <div class="wm-skel-line w30"></div>
              <div class="wm-skel-line w20"></div>
            </div>
          </div>
          <div class="wm-card-cap">
            <div class="wm-skel-pill"></div>
          </div>
        </div>
      </div>

      <div v-if="!loading && currentResult.error" class="wm-error">
        <span class="wm-error-icon">⚠️</span>
        <div class="wm-error-text">{{ currentResult.error }}</div>
        <button class="wm-error-retry" @click="reload">{{ t('walletmarket.retry') }}</button>
      </div>

      <!-- 业内总览 (BIS / ME 风格, BRC-20 / Ordinals 等通用) -->
      <div
        v-if="!loading && currentResult.overview && activeTab !== 'brc20' && activeTab !== 'p2p'"
        class="wm-overview"
        :class="`src-${currentResult.overview.source}`"
        :style="{ '--ov-cols': currentResult.overview.stats.length }"
      >
        <div
          v-for="(s, i) in currentResult.overview.stats"
          :key="i"
          class="wm-overview-row"
        >
          <div class="wm-ov-label">{{ s.label }}</div>
          <div class="wm-ov-value">{{ s.value }}</div>
        </div>
        <div class="wm-ov-source" :class="currentResult.overview.source">
          {{ overviewSourceLabel }}
        </div>
      </div>

      <!-- 业内购买指引 (Ordinals tab 专属 — BRC-20 有专属中心) -->
      <div
        v-if="!loading && activeTab === 'ordinals' && currentResult.items.length > 0"
        class="wm-buy-hint"
      >
        <span class="wm-buy-hint-icon">🛒</span>
        <div class="wm-buy-hint-text">
          <b>点击任意卡片</b> → 看 8+ 家市场全部挂单 · Magic Eden / Nostr <b>钱包内 PSBT 直购</b>
        </div>
      </div>

      <div
        v-if="false && !loading && activeTab === 'brc20' && !currentResult.enabled && currentResult.items.length > 0"
        class="wm-tip"
      >
        <span class="wm-tip-icon">💡</span>
        <span>{{ t('walletmarket.brc20.no_bis_key') }}</span>
      </div>

      <EmptyState
        v-if="!loading && activeTab !== 'brc20' && activeTab !== 'p2p' && currentResult.items.length === 0 && !currentResult.error"
        preset="list"
        :title="emptyTitle"
        :desc="emptyDesc"
      />

      <!-- P2P 板块: 用专属 Ordinals 市场 grid (大缩略图 + 价格 + 时间) -->
      <P2PInscriptionGrid
        v-if="!loading && activeTab === 'p2p'"
        :items="currentResult.items"
        :loading="loading"
        :refreshing="loading"
        :last-updated-at="lastUpdatedAt[activeTab] || 0"
        @click="onItemClick"
        @refresh="reload"
      />

      <!-- BRC-20 板块: 用专属铭文中心 (Hero + 铭文/合集 sub-tab + 排行表) -->
      <Brc20MarketCenter
        v-if="activeTab === 'brc20'"
        :items="currentResult.items"
        :loading="loading"
        :inscription-items="results['p2p'].items"
        :inscription-loading="loading && results['p2p'].items.length === 0"
        @item-click="onItemClick"
        @navigate="onBrc20Navigate"
        @refresh-inscriptions="loadTab('p2p', true)"
      />

      <!-- 过滤态空提示 -->
      <div
        v-if="!loading && activeTab !== 'p2p' && activeTab !== 'brc20' && currentResult.items.length > 0 && filteredItems.length === 0"
        class="wm-filter-empty"
      >
        <span>{{ t('common.current') }} <b>{{ capLabel(capFilter as MarketCapability) }}</b> 过滤下没有结果</span>
        <button class="wm-filter-reset" @click="capFilter = 'all'">清除过滤</button>
      </div>

      <div v-if="!loading && activeTab !== 'p2p' && activeTab !== 'brc20' && filteredItems.length > 0" class="wm-list">
        <div
          v-for="item in filteredItems"
          :key="item.id"
          class="wm-card"
          :class="`cap-${item.capability}`"
          @click="onItemClick(item)"
        >
          <div class="wm-card-thumb">
            <LazyImage v-if="isImage(item.thumb)" :src="item.thumb!" :alt="item.title" aspect="1/1" rounded="0" />
            <span v-else>{{ item.thumb || '📦' }}</span>
          </div>

          <div class="wm-card-body">
            <div class="wm-card-title">{{ item.title }}</div>
            <div class="wm-card-sub">{{ item.subtitle }}</div>
            <div class="wm-card-row">
              <span v-if="item.priceSats !== null && item.priceSats !== undefined" class="wm-card-price">
                {{ formatSats(item.priceSats) }} sats
              </span>
              <span v-if="item.unitPriceSats" class="wm-card-unit">
                {{ formatSats(item.unitPriceSats) }} sats/u
              </span>
              <span
                v-if="item.change24h !== undefined && item.change24h !== 0"
                class="wm-card-change"
                :class="item.change24h > 0 ? 'up' : 'down'"
              >
                {{ item.change24h > 0 ? '↑' : '↓' }} {{ formatPct(item.change24h) }}
              </span>
              <span v-if="item.createdAt" class="wm-card-time">{{ formatTime(item.createdAt) }}</span>
            </div>
            <div
              v-if="item.volume24h !== undefined && item.volume24h > 0"
              class="wm-card-row wm-card-stats"
            >
              <span class="wm-stat">
                <span class="wm-stat-k">24h vol</span>
                <span class="wm-stat-v">{{ formatVol(item.volume24h) }}</span>
              </span>
              <span v-if="item.listingCount !== undefined && item.listingCount > 0" class="wm-stat">
                <span class="wm-stat-k">挂单</span>
                <span class="wm-stat-v">{{ item.listingCount.toLocaleString() }}</span>
              </span>
            </div>
            <div v-if="item.marketsBreakdown && item.marketsBreakdown.length > 0" class="wm-mkt-chips">
              <span
                v-for="m in item.marketsBreakdown"
                :key="m.marketplace"
                class="wm-mkt-chip"
                :class="m.marketplace"
              >
                <span class="wm-mkt-name">{{ m.name }}</span>
                <span class="wm-mkt-px">{{ formatSats(m.unitPriceSats) }}</span>
              </span>
            </div>
          </div>

          <div class="wm-card-cap">
            <span class="wm-cap-tag" :class="item.capability">{{ capLabel(item.capability) }}</span>
            <span class="wm-card-arrow">{{ item.capability === 'external' ? '↗' : '›' }}</span>
          </div>
        </div>
      </div>

      <!-- Ordinals tab 引导到铭文市场 ranking (BRC-20 已有专属中心) -->
      <div
        v-if="!loading && activeTab === 'ordinals'"
        class="wm-redirect-card"
        @click="gotoInscriptionRanking"
      >
        <div class="wm-redirect-icon">🎯</div>
        <div class="wm-redirect-body">
          <div class="wm-redirect-title">{{ t('walletmarket.redirect.title') }}</div>
          <div class="wm-redirect-desc">{{ t('walletmarket.redirect.desc') }}</div>
        </div>
        <div class="wm-redirect-arrow">→</div>
      </div>

      <!-- Footer 提示 (Runes / 我的挂单 等占位 tab) -->
      <div v-if="!loading && activeTab === 'runes'" class="wm-footer-note">
        <span>📋 {{ t('walletmarket.runes.note') }}</span>
        <a @click="$router.push('/runes')">{{ t('walletmarket.runes.cta') }} →</a>
      </div>

      <div v-if="!loading && activeTab === 'mine'" class="wm-footer-note">
        <span>{{ t('walletmarket.mine.note') }}</span>
      </div>
    </div>
    </PullToRefresh>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack, gotoDex } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import EmptyState from '@/components/EmptyState.vue'
import P2PInscriptionGrid from '@/components/P2PInscriptionGrid.vue'
import Brc20MarketCenter from '@/components/Brc20MarketCenter.vue'
import LazyImage from '@/components/LazyImage.vue'
import PullToRefresh from '@/components/PullToRefresh.vue'
import {
  fetchP2PListings,
  fetchOrdinalsCollections,
  fetchBrc20Tickers,
  fetchStampsListings,
  fetchRunesPlaceholder,
  fetchMyListings,
  CAPABILITY_LABELS_ZH,
  CAPABILITY_LABELS_EN,
  type MarketSection,
  type MarketResult,
  type MarketItem,
  type MarketCapability,
} from '../services/walletMarketService'
import { useT } from '@/i18n'


const { t, locale } = useT()
const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

type TabId = MarketSection
// 默认 p2p (BRC-20/Ordinals 主力在 /inscription/ranking, 这里是底层支撑聚合)
const activeTab = ref<TabId>('p2p')
const searchQ = ref('')
const loading = ref(false)

// 各 tab 独立缓存 (避免切换 tab 重新拉)
const results = ref<Record<TabId, MarketResult>>({
  p2p:      { items: [], error: '', enabled: true },
  ordinals: { items: [], error: '', enabled: true },
  brc20:    { items: [], error: '', enabled: true },
  stamps:   { items: [], error: '', enabled: true },
  runes:    { items: [], error: '', enabled: true },
  mine:     { items: [], error: '', enabled: true },
})

// 各 tab 最近一次成功拉取时间 (unix ms), P2P grid 显示数据新鲜度
const lastUpdatedAt = ref<Record<TabId, number>>({
  p2p: 0, ordinals: 0, brc20: 0, stamps: 0, runes: 0, mine: 0,
})

const tabs = computed<Array<{ id: TabId; emoji: string; label: string }>>(() => [
  { id: 'brc20',    emoji: '🪙', label: t('walletmarket.tab.brc20') },
  { id: 'ordinals', emoji: '🖼', label: t('walletmarket.tab.ordinals') },
  { id: 'runes',    emoji: '🔥', label: t('walletmarket.tab.runes') },
  { id: 'stamps',   emoji: '🎟', label: t('walletmarket.tab.stamps') },
  { id: 'p2p',      emoji: '🌐', label: t('walletmarket.tab.p2p') },
  { id: 'mine',     emoji: '📋', label: t('walletmarket.tab.mine') },
])

const currentResult = computed(() => results.value[activeTab.value])

// === UX-3: Capability 过滤器 (可点击图例 pill, 筛选当前 tab 卡片) ===
const capFilter = ref<MarketCapability | 'all'>('all')

const filteredItems = computed(() => {
  if (capFilter.value === 'all') return currentResult.value.items
  return currentResult.value.items.filter(i => i.capability === capFilter.value)
})

const capCounts = computed<Record<MarketCapability, number>>(() => {
  const c: Record<MarketCapability, number> = { wallet: 0, external: 0, soon: 0, view: 0 }
  for (const i of currentResult.value.items) c[i.capability]++
  return c
})

// 切 tab 自动重置过滤 (避免切到空结果迷惑)
watch(activeTab, () => { capFilter.value = 'all' })

const emptyTitle = computed(() => t(`walletmarket.empty.${activeTab.value}.title`))
const emptyDesc = computed(() => t(`walletmarket.empty.${activeTab.value}.desc`))

// 业内总览右侧 source chip 文案
const overviewSourceLabel = computed(() => {
  const ov = currentResult.value.overview
  if (!ov) return ''
  if (ov.sourceLabel) return ov.sourceLabel
  switch (ov.source) {
    case 'bis': return 'BIS · 多市场聚合'
    case 'magiceden': return 'Magic Eden'
    case 'fallback': return '占位数据'
    default: return ''
  }
})

// === Capability 文案 (按 locale 选 zh/en) ===
function capLabel(cap: MarketCapability): string {
  const map = locale.value?.startsWith('zh') ? CAPABILITY_LABELS_ZH : CAPABILITY_LABELS_EN
  return map[cap].text
}

// === 数据加载 ===
async function loadTab(id: TabId, force = false) {
  // 已加载过且无 error → 不重拉, 除非 force
  if (!force && results.value[id].items.length > 0 && !results.value[id].error) return
  loading.value = true
  try {
    let r: MarketResult
    switch (id) {
      case 'p2p':
        r = await fetchP2PListings({ limit: 50 })
        break
      case 'ordinals':
        r = await fetchOrdinalsCollections({ limit: 20, search: searchQ.value })
        break
      case 'brc20':
        r = await fetchBrc20Tickers({ search: searchQ.value })
        break
      case 'stamps':
        r = await fetchStampsListings({ limit: 24 })
        break
      case 'runes':
        r = await fetchRunesPlaceholder()
        break
      case 'mine':
        r = await fetchMyListings(walletStore.account?.address ?? '')
        break
      default:
        r = { items: [], error: '', enabled: true }
    }
    results.value[id] = r
    if (!r.error) lastUpdatedAt.value[id] = Date.now()
  } catch (e: any) {
    results.value[id] = { items: [], error: e?.message ?? '加载失败', enabled: true }
  } finally {
    loading.value = false
  }
}

function reload() {
  loadTab(activeTab.value, true)
}

async function onPullRefresh() {
  await loadTab(activeTab.value, true)
}

function setTab(id: TabId) {
  if (activeTab.value === id) return
  activeTab.value = id
  loadTab(id)
  // BRC-20 中心同时需要 P2P 铭文数据 (铭文 sub-tab), 预拉一次
  if (id === 'brc20' && results.value['p2p'].items.length === 0) {
    loadTab('p2p')
  }
}

// === Brc20MarketCenter navigate handler (Hero chips → 路由) ===
function onBrc20Navigate(path: string) {
  router.push(path).catch(() => { /* 重复路由时静默 */ })
}

function onSearchSubmit() {
  // 搜索仅影响 BRC-20 / Ordinals (其他 tab 数据集小或固定)
  if (activeTab.value === 'brc20' || activeTab.value === 'ordinals') {
    loadTab(activeTab.value, true)
  }
}

// === Item 点击 ===
function onItemClick(item: MarketItem) {
  if (item.capability === 'external' && item.externalUrl) {
    // 外部成交: 优先内部聚合详情页, 否则跳外链
    if (item.internalRoute) {
      router.push(item.internalRoute)
    } else {
      window.open(item.externalUrl, '_blank', 'noopener,noreferrer')
    }
  } else if (item.internalRoute) {
    router.push(item.internalRoute)
  } else if (item.externalUrl) {
    window.open(item.externalUrl, '_blank', 'noopener,noreferrer')
  }
}

// === Format helpers ===
function formatSats(n: number): string {
  if (n >= 1e8) return (n / 1e8).toFixed(4) + ' BTC'
  return n.toLocaleString()
}

// 24h vol — sats 总量, 大数转 BTC, 中等量保留 k/M 缩写
function formatVol(sats: number): string {
  if (!sats || sats <= 0) return '—'
  if (sats >= 1e8) return (sats / 1e8).toFixed(2) + ' BTC'
  if (sats >= 1e6) return (sats / 1e6).toFixed(2) + 'M sats'
  if (sats >= 1e3) return (sats / 1e3).toFixed(1) + 'k sats'
  return sats.toLocaleString() + ' sats'
}

// change24h: BIS 返回 -1 ~ 1
function formatPct(r: number): string {
  return (r * 100).toFixed(2) + '%'
}

function formatTime(unix: number): string {
  const sec = Math.floor(Date.now() / 1000) - unix
  if (sec < 60) return `${sec}s`
  if (sec < 3600) return `${Math.floor(sec / 60)}m`
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`
  return `${Math.floor(sec / 86400)}d`
}

function isImage(s?: string): boolean {
  if (!s) return false
  return /^https?:\/\//.test(s) || s.startsWith('data:')
}

function goBack() {
  safeBack(router, 'wallet-market')
}

// BRC-20 / Ordinals 主力在铭文市场 ranking 页, 这里提供跳转引导
function gotoInscriptionRanking() {
  gotoDex(router, '/inscription/ranking')
}

// === URL query 同步 (?tab=p2p 刷新保留) ===
onMounted(() => {
  const q = route.query.tab as string | undefined
  if (q && tabs.value.some(tab => tab.id === q)) {
    activeTab.value = q as TabId
  }
  loadTab(activeTab.value)
})

watch(activeTab, val => {
  router.replace({ query: { ...route.query, tab: val } }).catch(() => { /* nav duplicate */ })
})
</script>

<style scoped>
.wm-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}

.wm-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.wm-back {
  background: none; border: none;
  font-size: 28px; color: var(--text); cursor: pointer;
  width: 32px; height: 32px;
}
.wm-title {
  flex: 1;
  font-size: 18px; font-weight: 700;
  margin: 0;
}
.wm-refresh {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 8px;
  width: 32px; height: 32px;
  font-size: 16px; color: var(--text);
  cursor: pointer;
}
.wm-refresh:disabled { opacity: 0.5; cursor: wait; }

.wm-search-wrap {
  position: relative;
  margin-bottom: 12px;
}
.wm-search-icon {
  position: absolute;
  left: 12px; top: 50%; transform: translateY(-50%);
  font-size: 14px; color: var(--sub, #888);
}
.wm-search {
  width: 100%;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 10px 36px;
  color: var(--text);
  font-size: 13px;
  box-sizing: border-box;
}
.wm-search:focus { border-color: var(--orange, #f7931a); outline: none; }
.wm-search-clear {
  position: absolute;
  right: 10px; top: 50%; transform: translateY(-50%);
  background: none; border: none;
  font-size: 18px; color: var(--sub);
  cursor: pointer; line-height: 1;
}

.wm-hero {
  display: flex; gap: 6px; flex-wrap: wrap;
  margin-bottom: 14px;
}
.wm-cap-pill {
  font-size: 10px; font-weight: 700;
  padding: 3px 8px;
  border-radius: 8px;
  border: 1px solid transparent;
  cursor: pointer;
  transition: opacity 0.15s, transform 0.1s, border-color 0.15s;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-dim, #888);
}
.wm-cap-pill.all      { background: rgba(255, 255, 255, 0.08); color: var(--text, #ccc); }
.wm-cap-pill.wallet   { background: rgba(25, 195, 125, 0.18);  color: #19C37D; }
.wm-cap-pill.external { background: rgba(112, 122, 138, 0.18); color: #707A8A; } /* () 橙底蓝字 → 中性灰 */
.wm-cap-pill.soon     { background: rgba(255, 167, 38, 0.18);  color: #F7931A; }
.wm-cap-pill.view     { background: rgba(158, 158, 158, 0.18); color: #9e9e9e; }

/* 点击态 + 非当前过滤态的灰化 */
.wm-cap-pill:hover { transform: translateY(-1px); filter: brightness(1.12); }
.wm-cap-pill.active {
  border-color: currentColor;
  box-shadow: 0 0 0 1px currentColor inset;
}
.wm-cap-pill.muted { opacity: 0.45; }
.wm-cap-count {
  font-size: 9px;
  padding: 1px 5px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.25);
  color: inherit;
  min-width: 14px;
  text-align: center;
}

.wm-filter-empty {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  margin: 8px 0 12px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px dashed rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  font-size: 12px;
  color: var(--text-dim, #888);
}
.wm-filter-empty b { color: var(--text, #ccc); margin: 0 2px; }
.wm-filter-reset {
  margin-left: auto;
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 6px;
  background: var(--orange, #f7931a);
  color: #fff;
  border: none;
  cursor: pointer;
}
.wm-filter-reset:hover { filter: brightness(1.08); }

.wm-tabs {
  display: flex; gap: 6px;
  overflow-x: auto;
  padding-bottom: 4px;
  margin-bottom: 14px;
  -webkit-overflow-scrolling: touch;
}
.wm-tabs::-webkit-scrollbar { display: none; }
.wm-tab {
  flex-shrink: 0;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 8px 12px;
  cursor: pointer;
  display: flex; align-items: center; gap: 4px;
  color: var(--text);
  font-size: 12px;
}
.wm-tab.active {
  border-color: var(--orange, #f7931a);
  color: var(--orange, #f7931a);
  font-weight: 700;
  background: rgba(247, 147, 26, 0.08);
}
.wm-tab-emoji { font-size: 14px; }

.wm-content { min-height: 200px; }

.wm-loading {
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 10px; padding: 40px 0;
  font-size: 12px; color: var(--sub, #888);
}
.wm-spinner {
  width: 24px; height: 24px;
  border: 2px solid var(--line, #333);
  border-top-color: var(--orange, #f7931a);
  border-radius: 50%;
  animation: wm-spin 0.7s linear infinite;
}
@keyframes wm-spin { to { transform: rotate(360deg); } }
.wm-spinner-sm { width: 14px; height: 14px; border-width: 2px; }

/* === UX-4: 骨架屏 (替代单一 spinner, 减少切 tab 时的白屏闪烁) === */
.wm-skeleton-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 0;
}
.wm-skeleton-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  font-size: 11px;
  color: var(--sub, #888);
}
.wm-card-skel {
  pointer-events: none;
  cursor: default;
  background: rgba(255, 255, 255, 0.02);
}
.wm-card-skel:hover { transform: none; filter: none; }
.wm-skel-box,
.wm-skel-line,
.wm-skel-pill {
  background: linear-gradient(
    90deg,
    rgba(255, 255, 255, 0.08) 25%,
    rgba(255, 255, 255, 0.10) 50%,
    rgba(255, 255, 255, 0.08) 75%
  );
  background-size: 200% 100%;
  animation: wm-shimmer 1.4s ease-in-out infinite;
  border-radius: 4px;
}
.wm-skel-box { width: 100%; height: 100%; min-height: 64px; border-radius: 8px; }
.wm-skel-line { height: 10px; margin: 6px 0; }
.wm-skel-line.w70 { width: 70%; }
.wm-skel-line.w40 { width: 40%; }
.wm-skel-line.w30 { width: 30%; }
.wm-skel-line.w20 { width: 20%; }
.wm-skel-pill { width: 60px; height: 18px; border-radius: 999px; }

@keyframes wm-shimmer {
  0%   { background-position: 100% 0; }
  100% { background-position: -100% 0; }
}

.wm-error {
  display: flex; align-items: center; gap: 10px;
  padding: 12px 14px;
  background: rgba(244, 91, 115, 0.08);
  border: 1px solid rgba(244, 91, 115, 0.25);
  border-radius: 10px;
  margin-bottom: 12px;
  font-size: 12px;
}
.wm-error-icon { font-size: 18px; }
.wm-error-text { flex: 1; color: var(--text); line-height: 1.4; }
.wm-error-retry {
  background: rgba(244, 91, 115, 0.18); color: #ef5350;
  border: 1px solid rgba(244, 91, 115, 0.4);
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 11px; cursor: pointer;
}

.wm-tip {
  display: flex; gap: 8px; align-items: center;
  background: rgba(247, 147, 26, 0.08);
  border: 1px solid rgba(247, 147, 26, 0.22);
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 11px;
  color: var(--text);
  margin-bottom: 12px;
  line-height: 1.4;
}
.wm-tip-icon { font-size: 14px; }

.wm-list { display: flex; flex-direction: column; gap: 8px; }

.wm-card {
  display: flex; align-items: center; gap: 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 12px 14px;
  cursor: pointer;
  transition: all 0.18s;
}
.wm-card:hover { border-color: var(--orange, #f7931a); transform: translateY(-1px); }
.wm-card.cap-soon { opacity: 0.78; border-style: dashed; }

.wm-card-thumb {
  width: 44px; height: 44px;
  flex-shrink: 0;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.04);
  display: flex; align-items: center; justify-content: center;
  font-size: 22px;
  overflow: hidden;
}
.wm-card-thumb img {
  width: 100%; height: 100%;
  object-fit: cover;
}
.wm-card-body { flex: 1; min-width: 0; }
.wm-card-title {
  font-size: 13px; font-weight: 700;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.wm-card-sub {
  font-size: 11px; color: var(--sub, #888);
  margin-top: 2px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.wm-card-row {
  display: flex; gap: 8px; align-items: center;
  margin-top: 4px;
  font-size: 11px;
}
.wm-card-price { color: var(--orange, #f7931a); font-weight: 700; }
.wm-card-unit { color: var(--sub); }
.wm-card-time { color: var(--sub); margin-left: auto; }

/* BRC-20 排行卡片扩展行: 24h vol / 涨跌 / 多市场 chip */
.wm-card-change {
  font-size: 10px; font-weight: 800;
  padding: 1px 6px;
  border-radius: 6px;
  white-space: nowrap;
}
.wm-card-change.up   { background: rgba(25, 195, 125, 0.18);  color: #19C37D; }
.wm-card-change.down { background: rgba(244, 91, 115, 0.18); color: #f45b73; }

.wm-card-stats {
  margin-top: 4px;
  font-size: 10px;
}
.wm-stat {
  display: inline-flex; align-items: baseline; gap: 4px;
  padding: 2px 8px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 6px;
}
.wm-stat-k { color: var(--sub, #888); }
.wm-stat-v { color: var(--text, #f5f5f5); font-weight: 700; }

.wm-mkt-chips {
  display: flex; flex-wrap: wrap; gap: 4px;
  margin-top: 6px;
}
.wm-mkt-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 7px;
  font-size: 10px;
  border-radius: 6px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
}
.wm-mkt-chip.okx            { border-color: rgba(255, 255, 255, 0.18); }
.wm-mkt-chip.magiceden      { border-color: rgba(247, 147, 26, 0.45); }
.wm-mkt-chip.unisat         { border-color: rgba(247, 147, 26, 0.45); }
.wm-mkt-chip.ordinalswallet { border-color: rgba(247, 147, 26, 0.45); }
.wm-mkt-name { color: var(--sub, #888); font-weight: 700; }
.wm-mkt-px   { color: var(--text, #f5f5f5); font-weight: 700; font-variant-numeric: tabular-nums; }

/* 业内总览统计条 (通用, 接受 1-N 个 stats 槽位) */
.wm-overview {
  display: grid;
  grid-template-columns: repeat(var(--ov-cols, 3), 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 12px 14px;
  margin-bottom: 12px;
  border: 1px solid var(--line, #333);
  border-radius: 14px;
}
.wm-overview.src-bis {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(255, 91, 155, 0.05));
  border-color: rgba(247, 147, 26, 0.28);
}
.wm-overview.src-magiceden {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.14), rgba(236, 72, 153, 0.06));
  border-color: rgba(247, 147, 26, 0.32);
}
.wm-overview.src-fallback {
  background: var(--card, #1c1c21);
  opacity: 0.85;
}
.wm-overview-row {
  display: flex; flex-direction: column; gap: 2px;
  min-width: 0;
}
.wm-ov-label {
  font-size: 10px; color: var(--sub, #888);
  white-space: nowrap;
}
.wm-ov-value {
  font-size: 14px; font-weight: 800;
  color: var(--text, #f5f5f5);
  font-variant-numeric: tabular-nums;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.wm-ov-source {
  font-size: 10px; font-weight: 700;
  padding: 3px 8px;
  border-radius: 8px;
  white-space: nowrap;
}
.wm-ov-source.bis       { background: rgba(25, 195, 125, 0.2);  color: #19C37D; }
.wm-ov-source.magiceden { background: rgba(247, 147, 26, 0.22); color: #c084fc; }
.wm-ov-source.fallback  { background: rgba(158, 158, 158, 0.2); color: #9e9e9e; }

/* 业内购买指引 (BRC-20 / Ordinals tab 专属) */
.wm-buy-hint {
  display: flex; gap: 10px; align-items: center;
  padding: 10px 14px;
  margin-bottom: 12px;
  background: rgba(25, 195, 125, 0.1);
  border: 1px solid rgba(25, 195, 125, 0.35);
  border-radius: 12px;
}
.wm-buy-hint-icon {
  font-size: 18px;
  flex-shrink: 0;
}
.wm-buy-hint-text {
  font-size: 12px;
  line-height: 1.45;
  color: var(--text, #f5f5f5);
}
.wm-buy-hint-text b {
  color: #19C37D;
  font-weight: 800;
}

.wm-card-cap {
  display: flex; flex-direction: column; align-items: flex-end; gap: 4px;
  flex-shrink: 0;
}
.wm-cap-tag {
  font-size: 9px; font-weight: 700;
  padding: 2px 7px;
  border-radius: 8px;
  white-space: nowrap;
}
.wm-cap-tag.wallet   { background: rgba(25, 195, 125, 0.2);   color: #19C37D; }
.wm-cap-tag.external { background: rgba(112, 122, 138, 0.2); color: #707A8A; } /* () 橙底蓝字 → 中性灰 */
.wm-cap-tag.soon     { background: rgba(255, 167, 38, 0.2);  color: #F7931A; }
.wm-cap-tag.view     { background: rgba(158, 158, 158, 0.2); color: #9e9e9e; }
.wm-card-arrow { color: var(--sub); font-size: 14px; }

.wm-footer-note {
  display: flex; justify-content: center; align-items: center; gap: 6px;
  font-size: 11px; color: var(--sub, #888);
  margin-top: 16px;
  padding: 12px;
  text-align: center;
}
.wm-footer-note a {
  color: var(--orange, #f7931a);
  cursor: pointer;
  font-weight: 600;
}

/* BRC-20 / Ordinals 引导卡 (跳铭文市场 ranking) */
.wm-redirect-card {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.15), rgba(255, 91, 155, 0.06));
  border: 1px solid rgba(247, 147, 26, 0.3);
  border-radius: 14px;
  padding: 16px;
  cursor: pointer;
  transition: all 0.2s;
  margin-top: 8px;
}
.wm-redirect-card:hover {
  transform: translateY(-2px);
  border-color: var(--orange, #f7931a);
  box-shadow: 0 6px 16px rgba(247, 147, 26, 0.18);
}
.wm-redirect-icon {
  font-size: 32px;
  flex-shrink: 0;
  width: 48px; height: 48px;
  display: flex; align-items: center; justify-content: center;
  background: rgba(247, 147, 26, 0.15);
  border-radius: 12px;
}
.wm-redirect-body { flex: 1; }
.wm-redirect-title {
  font-size: 14px; font-weight: 700;
  color: var(--orange, #f7931a);
  margin-bottom: 4px;
}
.wm-redirect-desc {
  font-size: 11px; color: var(--sub);
  line-height: 1.4;
}
.wm-redirect-arrow {
  color: var(--orange);
  font-size: 20px;
  font-weight: 700;
}
</style>
