<!--
  MyListingsPage.vue — 我的挂单管理 (双 Tab: DEMO 自营 + Magic Eden)

  通用 钱包"我的挂单"页面, 但我们先展示自家 DEMO 订单簿挂单
  (吸引用户使用 DEMO 钱包自营挂单能力).

  能力:
    Tab 1 — DEMO 钱包挂单 (默认)
      - 显示用户在 DEMO 钱包独立挂单 (PSBT 0x83 技术, 通用做法)
      - 原子撤单 (调 api.cancelOrder)
      - 显示订单状态 (open / partial / filled / cancelled / expired / failed)
      - 点击跳转订单详情

    Tab 2 — Magic Eden
      - 显示 ME 上的挂单
      - 改价 / 撤单 跳 ME 官方 (ME API 未暴露 SDK)

  路由: /my-listings
  数据源:
    - DEMO: api.listOrdersByAddress (内部后端)
    - ME: getOwnerListings (公开免 key)
-->
<template>
  <div class="ml-page">
    <header class="ml-top">
      <button class="ml-back" @click="goBack">‹</button>
      <h1 class="ml-title">{{ t('walletmarket.tab.mine') }}</h1>
      <button class="ml-refresh" @click="reload" :disabled="loading">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" :style="{ transform: loading ? 'rotate(180deg)' : '', transition: 'transform 0.6s' }"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
      </button>
    </header>

    <PullToRefresh :on-refresh="onPullRefresh">
    <!-- Hero -->
    <div class="ml-hero">
      <div class="ml-hero-emoji">📑</div>
      <div class="ml-hero-text">
        <div class="ml-hero-title">
          <template v-if="activeTab === 'dex'">{{ t('myListings.hero_title_dex') }}</template>
          <template v-else-if="activeTab === 'nostr'">{{ t('myListings.hero_title_nostr') }}</template>
          <template v-else>{{ t('myListings.hero_title_me') }}</template>
        </div>
        <div class="ml-hero-sub">
          <template v-if="activeTab === 'dex'">{{ t('myListings.hero_sub_dex', { n: dexOrders.length }) }}</template>
          <template v-else-if="activeTab === 'nostr'">
            {{ t('myListings.hero_sub_nostr', { p: nostrPublished.length, f: nostrFavorited.length }) }}
          </template>
          <template v-else>{{ t('myListings.hero_sub_me', { n: listings.length, total: totalPriceBtc }) }}</template>
        </div>
      </div>
    </div>

    <!-- Tabs -->
    <div class="ml-tabs">
      <button
        class="ml-tab"
        :class="{ active: activeTab === 'dex' }"
        @click="switchTab('dex')"
      >
        {{ t('myListings.tab_dex') }}
        <span v-if="dexOrders.length > 0" class="ml-tab-cnt">{{ dexOrders.length }}</span>
      </button>
      <button
        class="ml-tab nostr-tab"
        :class="{ active: activeTab === 'nostr' }"
        @click="switchTab('nostr')"
      >
        🌐 Nostr P2P
        <span v-if="nostrEntries.length > 0" class="ml-tab-cnt nostr-cnt">{{ nostrEntries.length }}</span>
      </button>
      <button
        class="ml-tab"
        :class="{ active: activeTab === 'me' }"
        @click="switchTab('me')"
      >
        {{ t('myListings.tab_me') }}
        <span v-if="listings.length > 0" class="ml-tab-cnt">{{ listings.length }}</span>
      </button>
    </div>

    <!-- 未连接钱包 -->
    <EmptyState
      v-if="!walletStore.isConnected"
      preset="connect"
      :title="t('myListings.connect_wallet_title')"
      :action-label="t('myListings.connect_wallet_btn')"
      action-to="/wallet/import"
    />

    <!-- ===== Tab 1: DEMO 自营 ===== -->
    <template v-else-if="activeTab === 'dex'">
      <div v-if="dexLoading && dexOrders.length === 0" class="ml-loading-sk">
        <div v-for="n in 4" :key="n" class="ml-sk-row">
          <Skeleton variant="circle" width="36px" height="36px" />
          <div class="ml-sk-col">
            <Skeleton width="55%" height="13px" />
            <Skeleton width="32%" height="11px" style="margin-top:6px" />
          </div>
          <div class="ml-sk-right">
            <Skeleton width="60px" height="13px" />
            <Skeleton width="40px" height="11px" style="margin-top:6px" />
          </div>
        </div>
      </div>
      <ErrorBanner
        v-else-if="dexErrMsg && dexOrders.length === 0"
        severity="error"
        :title="t('myListings.load_failed')"
        :message="dexErrMsg"
        :retry-label="t('myListings.retry')"
        @retry="reloadDex"
      />
      <EmptyState
        v-else-if="dexOrders.length === 0"
        preset="list"
        :title="t('myListings.empty_dex_title')"
        :desc="t('myListings.empty_dex_desc')"
        :action-label="t('myListings.empty_dex_btn')"
        action-to="/inscription/list"
      />
      <div v-else class="ml-list">
        <div v-for="o in dexOrders" :key="o.id" class="ml-item dex">
          <div class="ml-item-icon">💰</div>
          <div class="ml-item-body">
            <div class="ml-item-name">
              {{ o.pair ?? t('myListings.unknown_pair') }}
              <span class="ml-item-side" :class="o.side">{{ o.side === 'sell' ? t('myListings.side_sell') : t('myListings.side_buy') }}</span>
              <span class="ml-item-status" :class="o.status">{{ orderStatusLabel(o.status) }}</span>
            </div>
            <div class="ml-item-meta">
              <span>{{ t('myListings.col_price') }} <b class="mono">{{ o.price }}</b></span>
              <span>{{ t('myListings.col_amount') }} <b class="mono">{{ o.amount }}</b></span>
              <span v-if="+o.filled > 0">{{ t('myListings.col_filled') }} <b class="mono">{{ o.filled }}</b></span>
            </div>
            <div class="ml-item-meta dim">
              <span>{{ formatTimeAgo(o.created_at) }}</span>
              <span v-if="o.utxo_outpoint" class="mono">{{ shortOutpoint(o.utxo_outpoint) }}</span>
            </div>
          </div>
          <div class="ml-item-actions">
            <button
              v-if="o.status === 'open' || o.status === 'partial'"
              class="ml-act-btn"
              @click="onCancelDex(o)"
              :disabled="busy"
            >{{ t('myListings.cancel_btn') }}</button>
            <button
              v-if="o.broadcast_txid"
              class="ml-act-btn"
              @click="$router.push(`/tx/${o.broadcast_txid}`)"
            >{{ t('myListings.view_tx_btn') }}</button>
          </div>
        </div>
      </div>
    </template>

    <!-- ===== Tab 2: Nostr P2P ===== -->
    <template v-else-if="activeTab === 'nostr'">
      <EmptyState
        v-if="nostrEntries.length === 0"
        preset="list"
        :title="t('myListings.empty_nostr_title')"
        :action-label="t('myListings.empty_nostr_btn')"
        action-to="/inscription/list"
      >
        <template #desc>
          {{ t('myListings.empty_nostr_hint_a') }} "🌐 {{ t('myListings.empty_nostr_hint_b') }}" {{ t('myListings.empty_nostr_hint_c') }}<br/>
          <small style="color:#19C37D">{{ t('myListings.empty_nostr_hint_d') }}</small>
        </template>
      </EmptyState>

      <div v-else>
        <!-- 我发布的 -->
        <div v-if="nostrPublished.length > 0" class="ml-section">
          <div class="ml-section-h">{{ t('myListings.section_published', { n: nostrPublished.length }) }}</div>
          <div class="ml-list">
            <div v-for="e in nostrPublished" :key="e.eventId" class="ml-item nostr-item">
              <div class="ml-item-icon nostr">📤</div>
              <div class="ml-item-body" @click="goNostrDetail(e)">
                <div class="ml-item-name">
                  {{ e.amount ?? '1' }} {{ e.ticker ?? t('myListings.inscription_unit') }}
                  <span class="ml-item-status nostr-active">{{ e.status === 'spent' ? t('myListings.status_spent') : t('myListings.status_active') }}</span>
                </div>
                <div class="ml-item-meta">
                  <span>{{ formatTimeAgo(new Date(e.createdAt).toISOString()) }}</span>
                  <span class="mono">{{ formatSats(e.priceSats) }}</span>
                </div>
                <div class="ml-item-meta dim">
                  <span class="mono">id: {{ e.eventId.slice(0, 12) }}…</span>
                  <span v-if="e.publishedRelays && e.publishedRelays.length">
                    {{ t('myListings.relay_count', { n: e.publishedRelays.length }) }}
                  </span>
                </div>
              </div>
              <div class="ml-item-actions">
                <button class="ml-act-btn nostr-share" @click="shareNostrEntry(e)">📤</button>
                <button class="ml-act-btn nostr-remove" @click="removeNostrEntry(e)">🗑</button>
              </div>
            </div>
          </div>
        </div>

        <!-- 我收藏的 -->
        <div v-if="nostrFavorited.length > 0" class="ml-section">
          <div class="ml-section-h">{{ t('myListings.section_favorited', { n: nostrFavorited.length }) }}</div>
          <div class="ml-list">
            <div v-for="e in nostrFavorited" :key="e.eventId" class="ml-item nostr-item fav">
              <div class="ml-item-icon nostr">⭐</div>
              <div class="ml-item-body" @click="goNostrDetail(e)">
                <div class="ml-item-name">
                  {{ e.amount ?? '1' }} {{ e.ticker ?? t('myListings.inscription_unit') }}
                </div>
                <div class="ml-item-meta">
                  <span>{{ formatTimeAgo(new Date(e.createdAt).toISOString()) }}</span>
                  <span class="mono">{{ formatSats(e.priceSats) }}</span>
                </div>
                <div class="ml-item-meta dim">
                  <span class="mono">id: {{ e.eventId.slice(0, 12) }}…</span>
                </div>
              </div>
              <div class="ml-item-actions">
                <button class="ml-act-btn nostr-remove" @click="removeNostrEntry(e)">{{ t('myListings.unfavorite') }}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ===== Tab 3: Magic Eden ===== -->
    <template v-else>
    <!-- 加载中 (: Skeleton 骨架屏) -->
    <div v-if="loading && listings.length === 0" class="ml-loading-sk">
      <div v-for="n in 4" :key="n" class="ml-sk-row">
        <Skeleton variant="circle" width="36px" height="36px" />
        <div class="ml-sk-col">
          <Skeleton width="55%" height="13px" />
          <Skeleton width="32%" height="11px" style="margin-top:6px" />
        </div>
        <div class="ml-sk-right">
          <Skeleton width="60px" height="13px" />
          <Skeleton width="40px" height="11px" style="margin-top:6px" />
        </div>
      </div>
    </div>

    <!-- 错误 (统一 ErrorBanner) -->
    <ErrorBanner
      v-else-if="errMsg && listings.length === 0"
      severity="error"
      :title="t('myListings.load_failed')"
      :message="errMsg"
      :retry-label="t('myListings.retry')"
      @retry="reload"
    />

    <!-- 空 -->
    <EmptyState
      v-else-if="listings.length === 0"
      preset="list"
      :title="t('myListings.empty_me_title')"
      :desc="t('myListings.empty_me_desc')"
      :action-label="t('myListings.empty_me_btn')"
      action-to="/marketplace/magic-eden"
    />

    <!-- 挂单列表 -->
    <div v-else class="ml-list">
      <div
        v-for="l in listings"
        :key="l.id"
        class="ml-item"
      >
        <img
          v-if="l.contentURI || l.id"
          :src="l.contentURI || `https://ordinals.com/preview/${l.id}`"
          class="ml-item-img"
          loading="lazy"
          @error="($event.target as HTMLImageElement).style.display='none'"
        />
        <div class="ml-item-body" @click="onView(l)">
          <div class="ml-item-name">
            #{{ l.inscriptionNumber ?? '?' }}
            <span v-if="l.collectionSymbol" class="ml-item-coll">{{ l.collectionSymbol }}</span>
          </div>
          <div class="ml-item-meta">
            <span v-if="l.listedAt">{{ formatTimeAgo(l.listedAt) }}</span>
          </div>
          <div class="ml-item-price">
            <span class="ml-price-num">{{ formatSats(l.listedPrice ?? 0) }}</span>
          </div>
        </div>
        <div class="ml-item-actions">
          <button class="ml-act-btn primary" @click="onModify(l)" :disabled="busy">{{ t('myListings.modify_btn') }}</button>
          <button class="ml-act-btn" @click="onCancel(l)" :disabled="busy">{{ t('myListings.cancel_btn') }}</button>
        </div>
      </div>
    </div>

    <!-- 修改价格 Modal -->
    <div v-if="modifyModal.open" class="ml-modal-mask" @click.self="modifyModal.open = false">
      <div class="ml-modal">
        <div class="ml-modal-header">
          <span>{{ t('myListings.modify_modal_title') }}</span>
          <button class="ml-modal-close" @click="modifyModal.open = false">✕</button>
        </div>
        <div class="ml-modal-body">
          <div class="ml-modal-row">
            <span>Inscription</span>
            <span class="mono">#{{ modifyModal.target?.inscriptionNumber }}</span>
          </div>
          <div class="ml-modal-row">
            <span>{{ t('myListings.modify_current_price') }}</span>
            <span class="mono">{{ formatSats(modifyModal.target?.listedPrice ?? 0) }}</span>
          </div>
          <label class="ml-modal-input-label">{{ t('myListings.modify_new_label') }}</label>
          <input
            v-model.number="modifyModal.newPrice"
            type="text" inputmode="decimal"
            class="ml-modal-input"
            :placeholder="t('myListings.modify_placeholder')"
          />
          <div v-if="modifyModal.newPrice > 0" class="ml-modal-row dim">
            <span>{{ t('myListings.modify_new_price') }}</span>
            <span class="mono">≈ {{ formatSats(modifyModal.newPrice) }}</span>
          </div>
          <div class="ml-modal-warn">
            {{ t('myListings.modify_warn') }}
          </div>
        </div>
        <button
          class="ml-modal-submit"
          :disabled="!canSubmitModify"
          @click="submitModify"
        >
          {{ busy ? t('myListings.modify_busy') : t('myListings.modify_confirm') }}
        </button>
      </div>
    </div>
    </template>
    </PullToRefresh>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '../stores/useToastStore'
import { useWalletStore } from '../stores/useWalletStore'
import { getOwnerListings, formatFloor, type MeListing } from '../services/magicEdenApi'
import { api, type BackendOrder } from '../api/backend'
import EmptyState from '../components/EmptyState.vue'
import ErrorBanner from '../components/ErrorBanner.vue'
import Skeleton from '@/components/Skeleton.vue'
import PullToRefresh from '@/components/PullToRefresh.vue'
import { useModal } from '@/composables/useModal'

const modal = useModal()
const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

// ===== Tab 状态 =====
type ListingTabId = 'dex' | 'nostr' | 'me'
const VALID_LISTING_TABS: ListingTabId[] = ['dex', 'nostr', 'me']

// 从 URL ?tab= 初始化 (刷新/分享链接保留状态)
const initialListingTab = (() => {
  const q = route.query.tab as string | undefined
  return q && VALID_LISTING_TABS.includes(q as ListingTabId) ? (q as ListingTabId) : 'dex'
})()
const activeTab = ref<ListingTabId>(initialListingTab)

// activeTab → URL
watch(activeTab, (newTab) => {
  if (route.query.tab !== newTab) {
    router.replace({ query: { ...route.query, tab: newTab === 'dex' ? undefined : newTab } })
  }
})

// 浏览器前进/后退 → 同步回 activeTab
watch(() => route.query.tab, (newTab) => {
  const tab = (newTab as string) || 'dex'
  if (VALID_LISTING_TABS.includes(tab as ListingTabId) && tab !== activeTab.value) {
    activeTab.value = tab as ListingTabId
  }
})

function switchTab(t: ListingTabId) {
  activeTab.value = t
  // 首次切 ME 其实加载
  if (t === 'me' && listings.value.length === 0 && !loading.value) reload()
  if (t === 'dex' && dexOrders.value.length === 0 && !dexLoading.value) reloadDex()
  if (t === 'nostr') reloadNostr()
}

// ===== Nostr P2P 挂单 (本地 localStorage 历史) =====
import type { NostrHistoryEntry } from '../services/nostrLocalHistory'
import { useT } from '@/i18n'

const { t } = useT()




const nostrEntries = ref<NostrHistoryEntry[]>([])
const nostrPublished = computed(() => nostrEntries.value.filter(e => e.type === 'published'))
const nostrFavorited = computed(() => nostrEntries.value.filter(e => e.type === 'favorited'))

function reloadNostr() {
  // 同步读 localStorage
  import('../services/nostrLocalHistory').then(m => {
    nostrEntries.value = m.listAll()
  })
}

function goNostrDetail(e: NostrHistoryEntry) {
  router.push(`/order/nostr/${e.eventId}`)
}

async function shareNostrEntry(e: NostrHistoryEntry) {
  const url = `${window.location.origin}/order/nostr/${e.eventId}`
  const text = t('myListings.nostr_share_text', {
    amount: e.amount ?? '1',
    ticker: e.ticker ?? '',
    btc: (e.priceSats / 1e8).toFixed(8),
  })
  if (navigator.share) {
    try { await navigator.share({ title: t('myListings.nostr_share_title'), text, url }); return } catch {}
  }
  try {
    await navigator.clipboard.writeText(url)
    toast.success(t('myListings.toast_link_copied'))
  } catch {}
}

async function removeNostrEntry(e: NostrHistoryEntry) {
  const action = e.type === 'published' ? t('myListings.confirm_remove_published') : t('myListings.confirm_remove_favorited')
  const ok = await modal.confirmSimple({
    title: action,
    message: t('myListings.confirm_remove_msg'),
    confirmText: t('myListings.confirm_btn'),
    danger: e.type === 'published',
  })
  if (!ok) return
  const m = await import('../services/nostrLocalHistory')
  m.removeEntry(e.eventId)
  reloadNostr()
}

// ===== DEMO 钱包挂单 (默认 Tab) =====
const dexOrders = ref<BackendOrder[]>([])
const dexLoading = ref(false)
const dexErrMsg = ref('')

async function reloadDex() {
  const addr = walletStore.account?.address
  if (!addr) return
  dexLoading.value = true
  dexErrMsg.value = ''
  try {
    const r = await api.listOrdersByAddress(addr, 'all', 100)
    if (r.source === 'disabled') {
      dexErrMsg.value = t('myListings.dex_disabled')
      return
    }
    // 只要在售 + 近期历史 (open/partial 优先, 其他附后)
    const open = (r.orders ?? []).filter(o => o.status === 'open' || o.status === 'partial')
    const closed = (r.orders ?? []).filter(o => o.status !== 'open' && o.status !== 'partial')
    dexOrders.value = [...open, ...closed]
  } catch (e: any) {
    dexErrMsg.value = e?.message ?? t('myListings.load_failed')
  } finally {
    dexLoading.value = false
  }
}

async function onCancelDex(o: BackendOrder) {
  const addr = walletStore.account?.address
  if (!addr) return
  const ok = await modal.confirmSimple({
    title: t('myListings.cancel_dialog_title'),
    message: t('myListings.cancel_dialog_msg_dex', { pair: o.pair ?? '' }),
    confirmText: t('myListings.cancel_dialog_confirm'),
    danger: true,
  })
  if (!ok) return
  busy.value = true
  try {
    await api.cancelOrder(o.id, addr)
    toast.success(t('myListings.toast_cancel_success'))
    await reloadDex()
  } catch (e: any) {
    toast.error(t('myListings.toast_cancel_failed', { err: e?.message ?? e }))
  } finally {
    busy.value = false
  }
}

function orderStatusLabel(s: BackendOrder['status']): string {
  const map: Record<string, string> = {
    open: t('myListings.order_status_open'),
    partial: t('myListings.order_status_partial'),
    filled: t('myListings.order_status_filled'),
    cancelled: t('myListings.order_status_cancelled'),
    expired: t('myListings.order_status_expired'),
    failed: t('myListings.order_status_failed'),
  }
  return map[s] ?? s
}

function shortOutpoint(op: string): string {
  if (!op) return ''
  return op.length <= 14 ? op : op.slice(0, 8) + '…' + op.slice(-4)
}

function formatTimeAgo(ts: string): string {
  if (!ts) return ''
  const d = new Date(ts).getTime()
  if (Number.isNaN(d)) return ts
  const sec = Math.floor((Date.now() - d) / 1000)
  if (sec < 60) return t('myListings.time_sec', { n: sec })
  if (sec < 3600) return t('myListings.time_min', { n: Math.floor(sec / 60) })
  if (sec < 86400) return t('myListings.time_hour', { n: Math.floor(sec / 3600) })
  return t('myListings.time_day', { n: Math.floor(sec / 86400) })
}

// ===== Magic Eden Tab 原状态 =====

const listings = ref<MeListing[]>([])
const loading = ref(false)
const errMsg = ref('')
const busy = ref(false)

const modifyModal = ref<{
  open: boolean
  target: MeListing | null
  newPrice: number
}>({
  open: false,
  target: null,
  newPrice: 0,
})

let abortCtrl: AbortController | null = null

const totalPriceBtc = computed(() => {
  const total = listings.value.reduce((sum, l) => sum + (l.listedPrice ?? 0), 0)
  if (total === 0) return '0 BTC'
  return (total / 1e8).toFixed(4) + ' BTC'
})

const canSubmitModify = computed(() =>
  modifyModal.value.target
  && modifyModal.value.newPrice > 0
  && modifyModal.value.newPrice !== modifyModal.value.target.listedPrice
  && !busy.value
)

async function reload() {
  if (!walletStore.account?.address) return
  abortCtrl?.abort()
  abortCtrl = new AbortController()
  loading.value = true
  errMsg.value = ''
  try {
    const list = await getOwnerListings(walletStore.account.address, { signal: abortCtrl.signal })
    listings.value = list ?? []
  } catch (e: any) {
    if (e.name !== 'AbortError') errMsg.value = e.message ?? t('myListings.load_failed')
  } finally {
    loading.value = false
  }
}

async function onPullRefresh() {
  await Promise.all([
    reloadDex(),
    reload(),
  ])
  reloadNostr()
}

function onView(l: MeListing) {
  if (l.id) router.push(`/inscription/single/${l.id}`)
}

function onModify(l: MeListing) {
  modifyModal.value = {
    open: true,
    target: l,
    newPrice: l.listedPrice ?? 0,
  }
}

async function submitModify() {
  if (!canSubmitModify.value || !modifyModal.value.target) return
  busy.value = true
  try {
    // 实际流程 (ME API 暂未暴露 modify endpoint, 需要 cancel + relist):
    // 1. 调 ME cancel-listing API → 拿 cancel PSBT → 钱包签 → 广播
    // 2. 调 ME create-listing API → 拿 list PSBT → 钱包签 → 广播
    //
    // 当前钱包侧 ME 直接 listing/cancel SDK 暂未实装,
    // 引导用户去 ME 官方页面操作 (公开 API 仅暴露 buy 端 PSBT).
    // ME 钱包侧 modify SDK 未实装, 直接提示 + 跳官方页 (不再 setTimeout 假等).
    toast.error(t('myListings.toast_modify_unsupported'))
    window.open(
      `https://magiceden.io/ordinals/item-details/${modifyModal.value.target?.id}`,
      '_blank'
    )
  } finally {
    busy.value = false
    modifyModal.value.open = false
  }
}

async function onCancel(l: MeListing) {
  const ok = await modal.confirmSimple({
    title: t('myListings.cancel_dialog_title'),
    message: t('myListings.cancel_dialog_msg_me', {
      n: l.inscriptionNumber ?? '?',
      price: formatSats(l.listedPrice ?? 0),
    }),
    confirmText: t('myListings.cancel_dialog_confirm'),
    danger: true,
  })
  if (!ok) return
  busy.value = true
  try {
    // ME cancel SDK 未实装, 直接提示 + 跳官方页 (不再 setTimeout 假等).
    toast.error(t('myListings.toast_cancel_unsupported'))
    window.open(
      `https://magiceden.io/ordinals/item-details/${l.id}`,
      '_blank'
    )
  } finally {
    busy.value = false
  }
}

function formatSats(s: number): string {
  return formatFloor(s)
}

function goBack() {
  safeBack(router, 'my-listings')
}

onMounted(() => {
  // 默认 DEMO Tab → 加载 DEMO 钱包挂单
  reloadDex()
  // 同时预加载 Nostr 本地历史 (Tab 计数立即可见)
  reloadNostr()
})

// 修复 (跨账户串号撤单漏洞): 钱包切换后必须立即清旧列表 + 重拉.
//   原: onMounted 只跑一次, 切到 B 钱包时 UI 仍显示 A 的挂单, 用户点撤就用
//       后端注入的 B 地址 + A 的 orderId, 后端 SQL `WHERE id AND address` 匹配失败
//       (B≠A), 但若有更老的 token 仍是 A 的 → 撤了 A 的单. 现在主动清 + 重拉.
watch(() => walletStore.account?.address, (newAddr, oldAddr) => {
  if (newAddr === oldAddr) return
  // 清掉所有旧 tab 的列表, 防止跨账户残留
  listings.value = []
  dexOrders.value = []
  nostrEntries.value = []
  if (!newAddr) return // 退出钱包就不重拉
  reloadDex()
  reloadNostr()
  if (activeTab.value === 'me') reload()
})
</script>

<style scoped>
.ml-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.ml-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.ml-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.ml-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.ml-refresh {
  background: none; border: none;
  color: var(--sub);
  cursor: pointer;
  width: 26px; height: 26px;
  display: flex; align-items: center; justify-content: center;
}
.ml-refresh:hover { color: var(--orange); }

.ml-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(28, 28, 33, 0.5));
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.ml-hero-emoji { font-size: 36px; }
.ml-hero-title { font-size: 14px; font-weight: 700; }
.ml-hero-sub { font-size: 11px; color: var(--sub); margin-top: 4px; font-family: 'SF Mono', monospace; }

/* Tabs */
.ml-tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 14px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 4px;
}
.ml-tab {
  flex: 1;
  background: transparent;
  border: none;
  color: var(--sub);
  padding: 8px 4px;
  font-size: 12px;
  font-weight: 600;
  border-radius: 7px;
  cursor: pointer;
  transition: all 0.15s;
  display: flex; align-items: center; justify-content: center; gap: 5px;
}
.ml-tab:hover { color: var(--text); }
.ml-tab.active {
  background: rgba(247, 147, 26, 0.10);
  color: var(--orange);
}
.ml-tab-cnt {
  background: rgba(247, 147, 26, 0.20);
  color: var(--orange);
  font-size: 9px;
  font-weight: 800;
  padding: 1px 5px;
  border-radius: 8px;
  font-family: 'SF Mono', monospace;
}
.ml-tab.active .ml-tab-cnt {
  background: var(--orange);
  color: #fff;
}

/* Nostr Tab — 绿色高亮 */
.ml-tab.nostr-tab.active {
  color: #19C37D;
  border-color: #19C37D;
}
.ml-tab-cnt.nostr-cnt {
  background: rgba(25, 195, 125, 0.20);
  color: #19C37D;
}
.ml-tab.nostr-tab.active .ml-tab-cnt.nostr-cnt {
  background: #19C37D;
  color: #fff;
}

/* Nostr 区段标题 */
.ml-section {
  margin-bottom: 16px;
}
.ml-section-h {
  font-size: 12px;
  font-weight: 700;
  color: rgba(255,255,255,.55);
  margin-bottom: 8px;
  padding: 0 4px;
}

/* Nostr 卡片 — 左竖线绿 */
.ml-item.nostr-item {
  border-left: 3px solid #19C37D;
  background: linear-gradient(90deg, rgba(25, 195, 125, 0.05), transparent 40%);
}
.ml-item.nostr-item.fav {
  border-left-color: #F7931A;
  background: linear-gradient(90deg, rgba(255, 183, 77, 0.05), transparent 40%);
}
.ml-item-icon.nostr {
  background: rgba(25, 195, 125, 0.12);
  color: #19C37D;
}
.ml-item-status.nostr-active {
  background: rgba(25, 195, 125, 0.15);
  color: #19C37D;
  font-size: 9px;
  padding: 1px 5px;
  border-radius: 4px;
  font-weight: 700;
  letter-spacing: 0.5px;
}
.ml-act-btn.nostr-share {
  background: rgba(25, 195, 125, 0.20);
  color: #19C37D;
  border: 1px solid rgba(25, 195, 125, 0.35);
}
.ml-act-btn.nostr-share:hover {
  background: rgba(25, 195, 125, 0.30);
}
.ml-act-btn.nostr-remove {
  background: rgba(244, 91, 115, 0.10);
  color: #F45B73;
  border: 1px solid rgba(244, 91, 115, 0.30);
}
.ml-empty-btn.nostr {
  background: linear-gradient(135deg, #19C37D, #19C37D);
}

/* DEMO item */
.ml-item.dex { padding: 12px 14px; }
.ml-item.dex .ml-item-icon {
  font-size: 22px;
  width: 32px; height: 32px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.ml-item-side {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 9px;
  font-weight: 700;
}
.ml-item-side.sell { background: rgba(244, 91, 115, 0.15); color: #ef5350; }
.ml-item-side.buy  { background: rgba(25, 195, 125, 0.15); color: #19C37D; }
.ml-item-status {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 9px;
  font-weight: 700;
  background: rgba(112, 122, 138, 0.15);
  color: var(--sub);
}
.ml-item-status.open    { background: rgba(25, 195, 125, 0.15); color: #19C37D; }
.ml-item-status.partial { background: rgba(247, 147, 26, 0.15); color: #707A8A; }
.ml-item-status.filled  { background: rgba(247, 147, 26, 0.15); color: var(--orange); }
.ml-item-status.cancelled { background: rgba(112, 122, 138, 0.15); color: var(--sub); }
.ml-item-status.expired { background: rgba(255, 152, 0, 0.15); color: #F7931A; }
.ml-item-status.failed  { background: rgba(244, 91, 115, 0.15); color: #F45B73; }
.ml-item-meta.dim { opacity: 0.6; font-size: 10px; }

.ml-error,
.ml-empty {
  text-align: center;
  padding: 60px 20px;
  color: var(--sub);
}
/*  Skeleton 列表骨架 */
.ml-loading-sk {
  display: flex; flex-direction: column; gap: 10px;
  padding: 12px 14px;
}
.ml-sk-row {
  display: flex; align-items: center; gap: 12px;
  background: var(--card, #fff);
  border-radius: 12px;
  padding: 12px 14px;
  border: 1px solid var(--line, #e6e8ee);
}
.ml-sk-col { flex: 1; min-width: 0; }
.ml-sk-right { text-align: right; min-width: 70px; }
.ml-error { color: #F45B73; font-size: 12px; }
.ml-empty-icon { font-size: 48px; margin-bottom: 12px; }
.ml-empty-title { font-size: 14px; font-weight: 700; }
.ml-empty-sub { font-size: 11px; margin-top: 6px; margin-bottom: 18px; }
.ml-empty-btn {
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 8px 18px;
  font-size: 12px; font-weight: 700;
  cursor: pointer;
}

.ml-list {
  display: flex; flex-direction: column;
  gap: 8px;
}
.ml-item {
  display: flex; align-items: center; gap: 10px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 10px 12px;
}
.ml-item-img {
  width: 50px; height: 50px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
  background: var(--bg);
}
.ml-item-body {
  flex: 1;
  min-width: 0;
  cursor: pointer;
}
.ml-item-name {
  font-size: 13px; font-weight: 700;
  font-family: 'SF Mono', monospace;
}
.ml-item-coll {
  font-family: inherit;
  font-size: 10px;
  margin-left: 6px;
  background: rgba(112, 122, 138, 0.12);
  color: var(--sub);
  padding: 1px 5px;
  border-radius: 3px;
  font-weight: 600;
  letter-spacing: 0.3px;
}
.ml-item-meta { font-size: 10px; color: var(--sub); margin-top: 2px; }
.ml-item-price { font-size: 12px; margin-top: 4px; }
.ml-price-num {
  font-family: 'SF Mono', monospace;
  font-weight: 700;
  color: var(--orange);
}
.ml-item-actions {
  display: flex; flex-direction: column;
  gap: 4px;
  flex-shrink: 0;
}
.ml-act-btn {
  background: transparent;
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 5px 12px;
  font-size: 11px; font-weight: 600;
  cursor: pointer;
}
.ml-act-btn:hover { border-color: var(--orange); color: var(--orange); }
.ml-act-btn.primary {
  background: var(--orange);
  color: #fff;
  border-color: var(--orange);
}
.ml-act-btn.primary:hover { background: #ffa83d; }
.ml-act-btn:disabled { opacity: 0.5; cursor: not-allowed; }

/* Modal */
.ml-modal-mask {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.6);
  z-index: 1000;
  display: flex; align-items: center; justify-content: center;
  padding: 20px;
}
.ml-modal {
  background: var(--card);
  border-radius: 14px;
  width: 100%; max-width: 380px;
  padding: 18px 20px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}
.ml-modal-header {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 14px; font-weight: 700;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
}
.ml-modal-close {
  background: none; border: none;
  color: var(--sub); font-size: 18px;
  cursor: pointer;
}
.ml-modal-body { font-size: 12px; }
.ml-modal-row {
  display: flex; justify-content: space-between;
  padding: 5px 0;
}
.ml-modal-row.dim { color: var(--sub); font-size: 11px; }
.ml-modal-row > span:first-child { color: var(--sub); }
.mono { font-family: 'SF Mono', monospace; font-weight: 600; }
.ml-modal-input-label {
  display: block;
  font-size: 11px;
  color: var(--sub);
  margin: 12px 0 6px;
}
.ml-modal-input {
  width: 100%;
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 14px;
  font-family: 'SF Mono', monospace;
  outline: none;
  box-sizing: border-box;
}
.ml-modal-input:focus { border-color: var(--orange); }
.ml-modal-warn {
  font-size: 10px;
  color: #F7931A;
  background: rgba(255, 152, 0, 0.08);
  border-radius: 6px;
  padding: 8px 10px;
  margin-top: 12px;
  line-height: 1.5;
}
.ml-modal-submit {
  width: 100%;
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 10px;
  font-size: 13px; font-weight: 700;
  cursor: pointer;
  margin-top: 14px;
}
.ml-modal-submit:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
