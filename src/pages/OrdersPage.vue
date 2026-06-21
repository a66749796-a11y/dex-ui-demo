<template>
  <div class="scope-orders">
    <PullToRefresh :on-refresh="loadOrders">
    <div class="phone">
      <div class="content">
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">{{ t('orders.title') }}</div>
          </div>
          <div class="top-icons">
            <span @click="goToSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
            <span @click="toggleFilterMenu">≣</span>
          </div>
        </div>

        <!-- Main Tabs -->
        <div class="main-tabs">
          <span 
            v-for="tab in mainTabs" 
            :key="tab.id"
            :class="{ active: activeMainTab === tab.id }"
            @click="switchMainTab(tab.id)">
            {{ tab.label }}
          </span>
        </div>

        <!-- Filter Bar -->
        <div class="filter-bar">
          <div 
            v-for="filter in filters" 
            :key="filter.id"
            class="filter" 
            :class="{ active: activeFilter === filter.id }"
            @click="applyFilter(filter.id)">
            {{ filter.label }}
          </div>
        </div>

        <!-- Orders List -->
        <div class="list">
          <div 
            v-for="order in displayedOrders" 
            :key="order.id"
            class="order"
            @click="goToOrderDetail(order.id)"
            @touchstart.passive="startTouch(order.id)"
            @touchend.passive="endTouch">
            <div class="order-top">
              <div>
                <div class="pair">{{ order.pair }}</div>
                <div class="sub">{{ order.type }} · {{ order.side === 'buy' ? t('ordersPage.side_buy') : t('ordersPage.side_sell') }} · {{ formatDate(order.createdAt) }}</div>
              </div>
              <div :class="['status-pill', getStatusClass(order.status)]">
                {{ getStatusText(order.status) }}
              </div>
            </div>

            <div class="metrics">
              <div class="metric">
                <div class="label">{{ order.type === 'limit' ? t('ordersPage.label_limit_price') : t('ordersPage.label_avg_filled') }}</div>
                <div :class="['value', order.side === 'buy' ? 'red' : 'green']">
                  {{ order.price }} {{ order.currency }}
                </div>
              </div>
              <div class="metric">
                <div class="label">{{ t('order.commit_amount') }}</div>
                <div class="value">{{ formatNumber(order.amount) }} {{ order.asset }}</div>
              </div>
              <div class="metric">
                <div class="label">{{ t('common.filled') }}</div>
                <div class="value">{{ formatNumber(order.filled) }} {{ order.asset }}</div>
              </div>
              <div class="metric">
                <div class="label">{{ t('home.market.volume') }}</div>
                <div class="value">{{ fiat.fromCny(order.total, { fractionDigits: 2 }) }}</div>
              </div>
            </div>

            <div class="progress" v-if="order.status === 'partial' || order.status === 'open'">
              <div class="progress-row">
                <span>{{ t('ordersPage.progress_filled') }}</span>
                <span>{{ order.progress }}%</span>
              </div>
              <div class="bar">
                <span :style="{ width: order.progress + '%' }"></span>
              </div>
            </div>

            <div class="order-actions" v-if="order.status === 'open' || order.status === 'partial'">
              <button class="btn btn-light" @click.stop="viewOrderDetails(order.id)">
                {{ t('common.detail') }}
              </button>
              <button class="btn btn-light" @click.stop="openModifyPrice(order)">
                {{ t('ordersPage.btn_modify') }}
              </button>
              <button class="btn btn-red" @click.stop="cancelOrder(order.id)">
                {{ t('order.cancel_order') }}
              </button>
            </div>
            
            <div class="order-actions" v-else-if="order.status === 'filled'">
              <button class="btn btn-light" @click.stop="viewOrderDetails(order.id)">
                {{ t('common.detail') }}
              </button>
              <button class="btn btn-light" @click.stop="viewOnMempool(order)">
                {{ t('ordersPage.btn_onchain') }}
              </button>
              <button class="btn btn-light" @click.stop="createSimilarOrder(order)">
                {{ t('ordersPage.btn_again') }}
              </button>
            </div>
          </div>
        </div>

        <!-- Loading / Error / Empty (用统一 EmptyState 组件; : loading 用 Skeleton) -->
        <div v-if="loading" class="orders-skeleton">
          <div v-for="n in 5" :key="'sk-'+n" class="ords-sk-row">
            <div class="ords-sk-main">
              <Skeleton width="48%" height="14px" />
              <Skeleton width="32%" height="12px" style="margin-top:8px" />
            </div>
            <div class="ords-sk-right">
              <Skeleton width="64px" height="13px" />
              <Skeleton width="48px" height="11px" style="margin-top:6px" />
            </div>
          </div>
        </div>
        <EmptyState
          v-else-if="loadError === 'wallet_not_connected'"
          preset="connect"
          :title="t('wallet.not_connected')"
          :desc="t('wallet.import')"
        />
        <EmptyState
          v-else-if="loadError === 'backend_disabled'"
          preset="error"
          :title="t('ordersPage.backend_disabled_title')"
          :desc="t('ordersPage.backend_disabled_desc')"
        />
        <EmptyState
          v-else-if="loadError"
          preset="error"
          :title="t('common.load_failed')"
          :desc="loadError"
        />
        <EmptyState
          v-else-if="displayedOrders.length === 0"
          preset="list"
          :title="t('orders.empty')"
          :desc="t('orders.empty_sub')"
          :action-label="t('trade.title')"
          :action-fn="goToTrade"
        />

      </div>

      <!-- Bottom nav is in App.vue -->
    </div>

    <!-- Context Menu (for right-click/long-press) -->
    <div v-if="contextMenu.show" class="context-menu" :style="{ top: contextMenu.y + 'px', left: contextMenu.x + 'px' }">
      <div class="context-item" @click="handleContextAction('view')">{{ t('common.view_detail') }}</div>
      <div class="context-item" @click="handleContextAction('copy')">{{ t('ordersPage.ctx_copy_id') }}</div>
      <div class="context-item" @click="handleContextAction('share')">{{ t('ordersPage.ctx_share') }}</div>
      <div class="context-item" @click="handleContextAction('cancel')" v-if="contextMenu.order?.status === 'open' || contextMenu.order?.status === 'partial'">{{ t('orders.cancel') }}</div>
      <div class="context-item" @click="handleContextAction('similar')">{{ t('ordersPage.ctx_similar') }}</div>
      <div class="context-item" @click="handleContextAction('report')">{{ t('ordersPage.ctx_report') }}</div>
      <div class="context-divider"></div>
      <div class="context-item" @click="closeContextMenu">{{ t('nav.close') }}</div>
    </div>

    <!-- Filter Menu Overlay -->
    <div v-if="showFilterOverlay" class="filter-overlay">
      <div class="filter-overlay-content">
        <div class="filter-header">
          <div class="filter-title">{{ t('ordersPage.filter_title') }}</div>
          <div class="filter-close" @click="closeFilterOverlay">✕</div>
        </div>
        <div class="filter-options">
          <div class="filter-section">
            <div class="filter-section-title">{{ t('ordersPage.filter_section_side') }}</div>
            <div class="filter-checkboxes">
              <label class="filter-checkbox">
                <input type="checkbox" v-model="filterOptions.side.buy" />
                <span>{{ t('trade.buy') }}</span>
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" v-model="filterOptions.side.sell" />
                <span>{{ t('trade.sell') }}</span>
              </label>
            </div>
          </div>
          <div class="filter-section">
            <div class="filter-section-title">{{ t('order.order_type') }}</div>
            <div class="filter-checkboxes">
              <label class="filter-checkbox">
                <input type="checkbox" v-model="filterOptions.type.limit" />
                <span>{{ t('ordersPage.type_limit') }}</span>
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" v-model="filterOptions.type.market" />
                <span>{{ t('ordersPage.type_market') }}</span>
              </label>
            </div>
          </div>
          <div class="filter-section">
            <div class="filter-section-title">{{ t('order.time_range') }}</div>
            <div class="filter-radios">
              <label class="filter-radio">
                <input type="radio" v-model="filterOptions.timeRange" value="today" />
                <span>{{ t('common.today') }}</span>
              </label>
              <label class="filter-radio">
                <input type="radio" v-model="filterOptions.timeRange" value="week" />
                <span>{{ t('ordersPage.range_week') }}</span>
              </label>
              <label class="filter-radio">
                <input type="radio" v-model="filterOptions.timeRange" value="month" />
                <span>{{ t('ordersPage.range_month') }}</span>
              </label>
              <label class="filter-radio">
                <input type="radio" v-model="filterOptions.timeRange" value="quarter" />
                <span>{{ t('ordersPage.range_quarter') }}</span>
              </label>
              <label class="filter-radio">
                <input type="radio" v-model="filterOptions.timeRange" value="all" />
                <span>{{ t('common.all') }}</span>
              </label>
            </div>
          </div>
          <div class="filter-section">
            <div class="filter-section-title">{{ t('market.pair') }}</div>
            <div class="filter-pair-tags">
              <span v-for="p in pairFilterOptions" :key="p" :class="['pair-tag', { active: filterPair === p }]" @click="filterPair = p">{{ p === '全部' ? t('ordersPage.filter_all') : p }}</span>
            </div>
          </div>
        </div>
        <div class="filter-actions">
          <button class="filter-btn secondary" @click="resetFilters">{{ t('common.reset') }}</button>
          <button class="filter-btn primary" @click="applyAdvancedFilters">{{ t('ordersPage.apply_filter') }}</button>
        </div>
      </div>
    </div>
    </PullToRefresh>

    <!-- 改价 Sheet (通用风格) -->
    <transition name="modify-fade">
      <div v-if="modifyOpen" class="modify-overlay" @click.self="modifyOpen = false">
        <div class="modify-sheet" @click.stop>
          <div class="modify-bar"></div>
          <div class="modify-title">{{ t('ordersPage.modify_title') }}</div>
          <div class="modify-meta">
            {{ modifyOrder?.pair }} · {{ modifyOrder?.side === 'buy' ? t('ordersPage.side_buy') : t('ordersPage.side_sell') }} · {{ modifyOrder ? formatNumber(modifyOrder.amount) : '' }}
          </div>

          <div class="modify-cur">
            <span class="modify-cur-label">{{ t('ordersPage.modify_orig_label') }}</span>
            <span class="modify-cur-val">{{ modifyOrder?.price }} {{ modifyOrder?.currency }}</span>
          </div>

          <div class="modify-input-row">
            <input v-model="modifyNewPrice" type="text" inputmode="decimal" :placeholder="t('ordersPage.modify_new_placeholder')" class="modify-input" />
            <span class="modify-unit">{{ modifyOrder?.currency }}</span>
          </div>

          <div class="modify-quick">
            <button v-for="d in [-5, -2, 2, 5]" :key="d" class="modify-q" @click="adjustPrice(d)">
              {{ d > 0 ? '+' : '' }}{{ d }}%
            </button>
          </div>

          <div v-if="modifyDelta" class="modify-delta" :class="modifyDelta.startsWith('-') ? 'down' : 'up'">
            {{ modifyDelta }}
          </div>

          <button class="modify-confirm" :disabled="!canModify" @click="confirmModify">{{ t('ordersPage.modify_confirm') }}</button>
        </div>
      </div>
    </transition>

    <!--  trades-history Tab () -->
    <div data-devpanel="trades-history-tab" class="devpanel-section" style="margin:12px;padding:10px;border:1px solid #2a2a2a;border-radius:8px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong>历史成交 trades-history</strong>
        <button @click="loadTradesHistoryP64" style="font-size:12px;padding:4px 10px;">刷新</button>
      </div>
      <div v-if="tradesHistP64Loading" style="opacity:.6;">加载中…</div>
      <div v-else-if="tradesHistP64Err" style="color:#e85;">{{ tradesHistP64Err }}</div>
      <div v-else>
        <div v-if="tradesHistP64List.length === 0" style="opacity:.6;">暂无成交</div>
        <div v-for="(it, idx) in tradesHistP64List" :key="idx" style="display:flex;justify-content:space-between;font-size:12px;padding:3px 0;border-bottom:1px solid #1f1f1f;">
          <span :style="{color: it.side === 'sell' ? '#e85' : '#5c5'}">{{ it.side || '?' }}</span>
          <span>{{ it.price }}</span>
          <span>{{ it.amount }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, onActivated, onDeactivated, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '@/utils/navigation'
import { useTradeStore } from '@/stores/useTradeStore'

import { useWalletStore } from '@/stores/useWalletStore'
import { txExplorerUrl } from '@/utils/explorerUrl'
import { useFiat } from '@/utils/useFiat'
import { api, isBackendEnabled, isWsEnabled } from '@/api/backend'
import { wsClient } from '@/api/ws'
import { toast } from '@/stores/useToastStore'
import { copy } from '@/utils/clipboard'
import { fmtDateTime } from '@/utils/intlDate'
import PullToRefresh from '@/components/PullToRefresh.vue'
import EmptyState from '@/components/EmptyState.vue'
import Skeleton from '@/components/Skeleton.vue'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()
const route = useRoute()

// ===  trades-history 真打 (公网) ===
const tradesHistP64List = ref<any[]>([])
const tradesHistP64Loading = ref(false)
const tradesHistP64Err = ref('')
async function loadTradesHistoryP64() {
  tradesHistP64Loading.value = true
  tradesHistP64Err.value = ''
  try {
    // [SAFETY-SCRUBBED] demo 不连任何真实后端市场数据, 原 fetch('/demo-api/markets/trades-history')
    // 已断开, 直接置空 (UI 显示无成交历史)。
    void route
    tradesHistP64List.value = []
  } catch (e: any) {
    tradesHistP64Err.value = String((e && e.message) || e)
    tradesHistP64List.value = []
  } finally {
    tradesHistP64Loading.value = false
  }
}
onMounted(() => { loadTradesHistoryP64() })
const goBack = () => safeBack(router, route.name as string)
const tradeStore = useTradeStore()
const walletStore = useWalletStore()
const fiat = useFiat()

// 加载状态 / 错误信息. backend 未配置或未连钱包时各自有提示, 不再回退到假数据.
const loading = ref(false)
const loadError = ref<string>('')

// Main tabs (computed for locale reactivity)
const mainTabs = computed(() => [
  { id: 'current', label: t('ordersPage.tab_current') },
  { id: 'history', label: t('ordersPage.tab_history') },
  { id: 'filled', label: t('ordersPage.tab_filled') },
])
type OrderTabId = 'current' | 'history' | 'filled'
const VALID_ORDER_TABS: OrderTabId[] = ['current', 'history', 'filled']

// 从 URL ?tab= 初始化 (刷新/分享链接保留状态)
const initialOrderTab = (() => {
  const q = route.query.tab as string | undefined
  return q && VALID_ORDER_TABS.includes(q as OrderTabId) ? (q as OrderTabId) : 'current'
})()
const activeMainTab = ref<OrderTabId>(initialOrderTab)

// activeMainTab → URL (replace 不污染 history)
watch(activeMainTab, (newTab) => {
  if (route.query.tab !== newTab) {
    router.replace({ query: { ...route.query, tab: newTab === 'current' ? undefined : newTab } })
  }
})

// 浏览器前进/后退 → 同步回 activeMainTab
watch(() => route.query.tab, (newTab) => {
  const tab = (newTab as string) || 'current'
  if (VALID_ORDER_TABS.includes(tab as OrderTabId) && tab !== activeMainTab.value) {
    activeMainTab.value = tab as OrderTabId
  }
})

// Filters (computed for locale reactivity)
const filters = computed(() => [
  { id: 'all', label: t('ordersPage.filter_all') },
  { id: 'buy', label: t('ordersPage.side_buy') },
  { id: 'sell', label: t('ordersPage.side_sell') },
  { id: 'btc', label: t('ordersPage.filter_btc_eco') },
  { id: 'time', label: t('ordersPage.filter_time_week_chev') },
])
const activeFilter = ref('all')

// Advanced filter options
const filterOptions = ref({
  side: { buy: true, sell: true },
  type: { limit: true, market: true },
  timeRange: 'week'
})
// '全部' (sentinel) is internal value; UI shows t('ordersPage.filter_all')
const filterPair = ref('全部')
const pairFilterOptions = ['全部', 'DEMO/BTC', 'ORDI/BTC', 'SATS/BTC', 'MUBI/BTC', 'RATS/BTC']

// Context menu
const contextMenu = ref({
  show: false,
  x: 0,
  y: 0,
  order: null as any
})

// Touch handling for mobile
const touchStartTime = ref(0)
const touchStartId = ref('')

// UI state
const showFilterOverlay = ref(false)

// 订单. 由 loadOrders() 从后端拉取 (演示数据).
interface UiOrder {
  id: string
  pair: string
  asset: string
  type: 'limit' | 'market'
  side: 'buy' | 'sell'
  status: 'open' | 'partial' | 'filled' | 'cancelled' | 'expired' | 'failed'
  price: string
  currency: string
  amount: number
  filled: number
  total: number
  progress: number
  createdAt: Date
  /** 后端真广播 txid (filled 后才有), 用于 mempool 跳转 */
  broadcastTxid?: string
}

// === 改价 Sheet ===
const modifyOpen = ref(false)
const modifyOrder = ref<UiOrder | null>(null)
const modifyNewPrice = ref('')

function openModifyPrice(order: UiOrder) {
  modifyOrder.value = order
  modifyNewPrice.value = order.price
  modifyOpen.value = true
}

function adjustPrice(deltaPct: number) {
  if (!modifyOrder.value) return
  const original = parseFloat(modifyOrder.value.price)
  if (isNaN(original) || original <= 0) return
  const newPrice = original * (1 + deltaPct / 100)
  modifyNewPrice.value = newPrice.toFixed(8)
}

const modifyDelta = computed(() => {
  if (!modifyOrder.value) return ''
  const orig = parseFloat(modifyOrder.value.price)
  const next = parseFloat(modifyNewPrice.value)
  if (isNaN(orig) || isNaN(next) || orig <= 0) return ''
  const diff = ((next - orig) / orig) * 100
  if (Math.abs(diff) < 0.01) return ''
  return (diff > 0 ? '+' : '') + diff.toFixed(2) + '%'
})

const canModify = computed(() => {
  const next = parseFloat(modifyNewPrice.value)
  if (!modifyOrder.value || isNaN(next) || next <= 0) return false
  const orig = parseFloat(modifyOrder.value.price)
  return Math.abs(next - orig) > 1e-12
})

async function confirmModify() {
  if (!canModify.value || !modifyOrder.value) return
  const old = modifyOrder.value
  const newPrice = modifyNewPrice.value
  modifyOpen.value = false
  // 修复 (Bug 10): 后端无 modify endpoint, 改价 = 真实 cancel 旧订单 + 跳交易页重新挂单 (新价格预填).
  //                原代码调 mock tradeStore.cancelOrder + 仅本地修改 orders.value, 后端订单还活着.
  const addr = walletStore.account?.address
  if (!addr) {
    toast.error(t('ordersPage.toast_no_wallet'))
    return
  }
  try {
    await api.cancelOrder(old.id, addr)
    const idx = orders.value.findIndex(o => o.id === old.id)
    if (idx !== -1) {
      orders.value[idx].status = 'cancelled'
    }
    toast.success(t('ordersPage.toast_modify_redirect', { price: old.price }))
    router.push({
      path: '/trade',
      query: {
        pair: old.pair,
        side: old.side,
        type: old.type,
        price: newPrice,
        amount: String(old.amount ?? ''),
      },
    })
  } catch (e: any) {
    toast.error(t('ordersPage.toast_modify_failed', { err: e?.message || t('ordersPage.unknown_err') }))
  }
}

// === 链上跳转 (mempool.space) ===
// 修复: 优先用后端 broadcast_txid (filled 后才有), 没有时回退到 orderId 兜底.
function viewOnMempool(order: UiOrder | string) {
  const txid = typeof order === 'string'
    ? order.replace(/^[a-z-]+/, '')
    : (order.broadcastTxid || order.id.replace(/^[a-z-]+/, ''))
  if (!txid) return
  //  / v16 修 84: 按 walletStore.network 拼 explorer URL
  window.open(txExplorerUrl(txid, walletStore.network), '_blank')
}

const orders = ref<UiOrder[]>([])

function toUiOrder(o: { id: string; pair?: string; side: 'buy'|'sell'; type: 'limit'|'market'; price: string; amount: string; filled: string; status: string; created_at: string; broadcast_txid?: string }): UiOrder {
  const pair = o.pair ?? ''
  const [base, quote] = pair.split('/')
  const amt = Number(o.amount) || 0
  const fil = Number(o.filled) || 0
  const px = Number(o.price) || 0
  return {
    id: o.id,
    pair: pair || '—',
    asset: base ?? '',
    type: o.type,
    side: o.side,
    status: o.status as UiOrder['status'],
    price: o.price,
    currency: quote ?? 'BTC',
    amount: amt,
    filled: fil,
    total: +(fil * px).toFixed(8),
    progress: amt > 0 ? +(fil / amt * 100).toFixed(2) : 0,
    createdAt: new Date(o.created_at),
    broadcastTxid: o.broadcast_txid,
  }
}

async function loadOrders() {
  loadError.value = ''
  const addr = walletStore.account?.address
  if (!addr) {
    orders.value = []
    loadError.value = 'wallet_not_connected'
    return
  }
  if (!isBackendEnabled()) {
    orders.value = []
    loadError.value = 'backend_disabled'
    return
  }
  loading.value = true
  try {
    const status: 'all' | 'open' | 'filled' | 'cancelled' =
      activeMainTab.value === 'current' ? 'open'
      : activeMainTab.value === 'filled' ? 'filled'
      : 'all'
    const resp = await api.listOrdersByAddress(addr, status, 100)
    orders.value = (resp.orders || []).map(toUiOrder)
  } catch (e) {
    loadError.value = (e as Error).message || 'load_failed'
    orders.value = []
  } finally {
    loading.value = false
  }
}

// 实时刷新策略:
//   - WS 可用 → 订阅 user.orders.<addr>, 后端 PlaceOrder/CancelOrder 后即刻推送 → 立即 reload.
//   - WS 不可用 → 30s 轻量轮询兜底 (settlement-driven 状态变化目前仍走轮询).
let ordersTimer: ReturnType<typeof setInterval> | null = null
let userOrdersOff: (() => void) | null = null

function rebindUserOrdersWs(addr: string | undefined) {
  // 切地址或卸载: 先解绑旧订阅
  if (userOrdersOff) { userOrdersOff(); userOrdersOff = null }
  if (!addr || !isWsEnabled()) return
  userOrdersOff = wsClient.subscribe(`user.orders.${addr}`, () => {
    // 收到任何 created/canceled 即重拉一次列表; 拉取本身已带 loading 节流.
    loadOrders()
  })
}

function startOrdersTimer() {
  if (ordersTimer) return
  ordersTimer = setInterval(loadOrders, 30_000)
}
function stopOrdersTimer() {
  if (ordersTimer) { clearInterval(ordersTimer); ordersTimer = null }
}
onMounted(() => {
  loadOrders()
  startOrdersTimer()
  rebindUserOrdersWs(walletStore.account?.address)
})
onUnmounted(() => {
  stopOrdersTimer()
  if (userOrdersOff) userOrdersOff()
})
// : keep-alive 缓存中停 polling (省带宽), 激活时恢复并立即拉一次
onDeactivated(() => { stopOrdersTimer() })
onActivated(() => { loadOrders(); startOrdersTimer() })
watch(() => walletStore.account?.address, (addr) => { loadOrders(); rebindUserOrdersWs(addr) })
watch(activeMainTab, loadOrders)

// Computed
const displayedOrders = computed(() => {
  let filtered = [...orders.value]
  
  // Filter by main tab
  if (activeMainTab.value === 'current') {
    filtered = filtered.filter(o => o.status === 'open' || o.status === 'partial')
  } else if (activeMainTab.value === 'history') {
    filtered = filtered.filter(o => o.status === 'filled' || o.status === 'cancelled')
  } else if (activeMainTab.value === 'filled') {
    filtered = filtered.filter(o => o.status === 'filled')
  }
  
  // Apply active filter
  if (activeFilter.value === 'buy') {
    filtered = filtered.filter(o => o.side === 'buy')
  } else if (activeFilter.value === 'sell') {
    filtered = filtered.filter(o => o.side === 'sell')
  } else if (activeFilter.value === 'btc') {
    filtered = filtered.filter(o => o.pair.includes('BTC'))
  }
  
  return filtered
})

// Methods
const goToSearch = () => {
  router.push('/search')
}

const toggleFilterMenu = () => {
  showFilterOverlay.value = !showFilterOverlay.value
}

const switchMainTab = (tabId: string) => {
  if (VALID_ORDER_TABS.includes(tabId as OrderTabId)) {
    activeMainTab.value = tabId as OrderTabId
  }
}

// 删除未使用的 showTabMenu (上下文菜单未接入, 需要时再加)

const applyFilter = (filterId: string) => {
  if (filterId === 'time') {
    showFilterOverlay.value = true
  } else {
    activeFilter.value = filterId
  }
}

// 删除未使用的 showFilterMenu / goToOrderHelp (template 未调用)

const goToOrderDetail = (orderId: string) => {
  router.push(`/order/detail/${orderId}`)
}

const showOrderContextMenu = (order: any, event?: MouseEvent) => {
  if (event) {
    contextMenu.value = {
      show: true,
      x: event.clientX,
      y: event.clientY,
      order
    }
  }
}

const startTouch = (orderId: string) => {
  touchStartTime.value = Date.now()
  touchStartId.value = orderId
}

const endTouch = () => {
  const touchDuration = Date.now() - touchStartTime.value
  if (touchDuration > 1000) { // Long press
    const order = orders.value.find(o => o.id === touchStartId.value)
    if (order) {
      showOrderContextMenu(order)
    }
  }
  touchStartTime.value = 0
  touchStartId.value = ''
}

const getStatusClass = (status: string) => {
  switch (status) {
    case 'open':
    case 'partial':
      return 'status-open'
    case 'filled':
      return 'status-done'
    case 'cancelled':
      return 'status-cancel'
    default:
      return ''
  }
}

const getStatusText = (status: string) => {
  switch (status) {
    case 'open': return t('ordersPage.status_open')
    case 'partial': return t('ordersPage.status_partial')
    case 'filled': return t('ordersPage.status_filled')
    case 'cancelled': return t('ordersPage.status_cancelled')
    default: return status
  }
}

const formatDate = (date: Date) => {
  // : 跟随用户 i18n locale, 不再硬编码 zh-CN.
  return fmtDateTime(date, { year: undefined, month: '2-digit', day: '2-digit' })
}

const formatNumber = (num: number) => {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + 'M'
  } else if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'K'
  }
  return num.toLocaleString('en-US')
}

const viewOrderDetails = (orderId: string) => {
  goToOrderDetail(orderId)
}

const cancelOrder = async (orderId: string) => {
  // 修复 (Bug 9): 原代码调 tradeStore.cancelOrder, 但那是 mock 实现, 既不调后端
  //              也找不到当前 orders.value 里的订单 (两套数据源), 永远 toast 失败.
  //              改为直接调 backend api.cancelOrder, 与 OrderViewPage / MyListingsPage 一致.
  const addr = walletStore.account?.address
  if (!addr) {
    toast.error(t('ordersPage.toast_no_wallet'))
    return
  }
  try {
    await api.cancelOrder(orderId, addr)
    const orderIndex = orders.value.findIndex(o => o.id === orderId)
    if (orderIndex !== -1) {
      orders.value[orderIndex].status = 'cancelled'
    }
    toast.success(t('ordersPage.toast_cancel_success'))
  } catch (error) {
    console.error('Failed to cancel order:', error)
    toast.error(t('ordersPage.toast_cancel_failed'))
  }
}

const createSimilarOrder = (order: any) => {
  // Navigate to trade page with pre-filled values
  router.push({
    path: '/trade',
    query: {
      pair: order.pair,
      side: order.side,
      type: order.type,
      price: order.price
    }
  })
}

const goToTrade = () => {
  router.push('/trade')
}

const handleContextAction = (action: string) => {
  if (!contextMenu.value.order) return
  
  const order = contextMenu.value.order
  switch (action) {
    case 'view':
      goToOrderDetail(order.id)
      break
    case 'copy':
      copy(order.id, t('ordersPage.toast_id_copied'))
      break
    case 'share':
      // Share order info
      break
    case 'cancel':
      cancelOrder(order.id)
      break
    case 'similar':
      createSimilarOrder(order)
      break
    case 'report':
      toast.info(t('ordersPage.toast_report_wip'))
      break
  }
  
  closeContextMenu()
}

const closeContextMenu = () => {
  contextMenu.value.show = false
}

const closeFilterOverlay = () => {
  showFilterOverlay.value = false
}

const resetFilters = () => {
  filterOptions.value = {
    side: { buy: true, sell: true },
    type: { limit: true, market: true },
    timeRange: 'week'
  }
}

const applyAdvancedFilters = () => {
  // Apply advanced filters
  showFilterOverlay.value = false
}

// Initialize
onMounted(() => {
  // Load orders from store
  const userOrders = tradeStore.getUserOrders()
  if (userOrders.length > 0) {
    // Merge with sample data
  }
})
</script>

<style scoped>
.scope-orders * {
  box-sizing: border-box;
}

.scope-orders {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: transparent;
  display: flex;
  width: 100%;
  height: 100%;
  justify-content: center;
  padding: 0;
  color: var(--text);
  font-size: var(--font-size-base); /* 使用设计系统基准字体大小 */
}

.scope-orders .phone {
  width: 100%;
  min-height: 100%;
  background: var(--bg);
  
  overflow: hidden;
  
  position: relative;
}

.scope-orders .status {
  height: var(--button-height-md); /* 40px - 标准中等按钮高度 */
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 var(--space-md) var(--space-xs); /* 0 16px 8px */
  font-size: var(--font-size-lg);
  font-weight: 700;
}

.scope-orders .content {
  padding: var(--space-xs) var(--space-sm) 90px;
}

.scope-orders .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-xs) 0 var(--space-sm); /* 8px 0 12px - 4px倍数 */
}

.scope-orders .topbar .left {
  display: flex;
  align-items: center;
  gap: var(--space-md); /* 16px - 4px倍数 */
}

.scope-orders .back {
  font-size: var(--font-size-3xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
}

.scope-orders .title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
  letter-spacing: -0.5px;
}

.scope-orders .top-icons {
  display: flex;
  gap: var(--space-sm);
  font-size: var(--font-size-2xl);
  color: #333;
}

.scope-orders .top-icons span {
  cursor: pointer;
}

.scope-orders .top-icons span:hover {
  opacity: 0.8;
}

.scope-orders .main-tabs {
  display: flex;
  gap: var(--space-lg);
  align-items: flex-end;
  font-size: var(--font-size-xl);
  font-weight: 800;
  padding: var(--space-xs) 0 var(--space-xs);
  white-space: nowrap;
  overflow: hidden;
}

.scope-orders .main-tabs span {
  color: var(--sub);
  cursor: pointer;
  position: relative;
  padding-bottom: var(--space-xxs); /* 4px */
}

.scope-orders .main-tabs span:hover {
  color: var(--text);
}

.scope-orders .main-tabs .active {
  color: var(--text);
}

.scope-orders .main-tabs .active:after {
  content: "";
  position: absolute;
  left: 0;
  bottom: calc(-1 * var(--space-sm)); /* -12px - 调整到标准间距 */
  width: var(--space-2xl); /* 32px - 标准特大间距 */
  height: var(--space-xxs); /* 4px - 标准极小间距 */
  border-radius: 999px;
  background: transparent;
}

.scope-orders .filter-bar {
  margin-top: var(--space-lg);
  display: flex;
  gap: var(--space-xs);
  overflow: hidden;
}

.scope-orders .filter {
  height: var(--button-height-md); /* 标准中等按钮高度 */
  padding: 0 var(--space-sm);
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #55606f;
  font-size: var(--font-size-sm);
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: all var(--transition-normal);
}

.scope-orders .filter:hover {
  background: transparent;
}

.scope-orders .filter.active {
  background: transparent;
  color: #fff;
}

.scope-orders .notice {
  margin-top: var(--space-md);
  padding: var(--space-sm) var(--space-sm);
  background: transparent;
  border: 1px solid #f7d6dd;
  border-radius: var(--radius-lg);
  color: #6d7481;
  font-size: var(--font-size-sm);
  line-height: 1.5;
  cursor: pointer;
}

.scope-orders .notice:hover {
  background: transparent;
}

.scope-orders .notice-link {
  color: var(--blue);
  font-weight: 700;
  margin-left: var(--space-xs); /* 8px */
}

.scope-orders .list {
  margin-top: var(--space-lg); /* 20px */
}

.scope-orders .order {
  background: transparent;
  border-radius: var(--radius-lg);
  padding: var(--space-sm) var(--space-sm) var(--space-sm);
  margin-bottom: var(--space-sm);
  border: 1px solid var(--line);
  cursor: pointer;
  transition: all var(--transition-normal);
  position: relative;
}

.scope-orders .order:hover {
  border-color: var(--blue);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

.scope-orders .order-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-sm); /* 12px - 标准小间距 */
}

.scope-orders .pair {
  font-size: var(--font-size-xl);
  font-weight: 900;
  line-height: 1.1;
}

.scope-orders .sub {
  margin-top: var(--space-xxs);
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.scope-orders .status-pill {
  height: var(--button-height-sm); /* 32px - 标准小按钮高度 */
  padding: 0 var(--space-sm);
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-sm);
  font-weight: 800;
  white-space: nowrap;
}

.scope-orders .status-open {
  background: transparent;
  color: #2ab36b;
}

.scope-orders .status-done {
  background: transparent;
  color: #5176db;
}

.scope-orders .status-cancel {
  background: transparent;
  color: #7f8793;
}

.scope-orders .metrics {
  margin-top: var(--space-sm);
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-sm) var(--space-md);
}

.scope-orders .metric .label {
  color: var(--sub);
  font-size: var(--font-size-sm);
  margin-bottom: var(--space-xxs);
}

.scope-orders .metric .value {
  font-size: var(--font-size-lg);
  font-weight: 800;
  line-height: 1.15;
}

.scope-orders .metric .value.red {
  color: var(--red);
}

.scope-orders .metric .value.green {
  color: var(--green);
}

.scope-orders .progress {
  margin-top: var(--space-sm);
}

.scope-orders .progress-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-xs); /* 8px */
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.scope-orders .bar {
  height: var(--space-xs); /* 8px - 标准小间距 */
  background: transparent;
  border-radius: 999px;
  overflow: hidden;
}

.scope-orders .bar > span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #f45b73, #ff9aab);
  border-radius: 999px;
  transition: width var(--transition-slow) ease;
}

.scope-orders .order-actions {
  margin-top: var(--space-sm);
  display: flex;
  justify-content: flex-end;
  gap: var(--space-xs);
}

.scope-orders .btn {
  height: var(--button-height-sm); /* 标准小按钮高度 */
  padding: 0 var(--space-sm);
  border-radius: var(--radius-md);
  border: none;
  font-size: var(--font-size-sm);
  font-weight: 800;
  cursor: pointer;
  transition: all var(--transition-normal);
}

.scope-orders .btn:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

.scope-orders .btn-light {
  background: var(--soft);
  color: #333;
}

.scope-orders .btn-red {
  background: transparent;
  color: #fff;
}

.scope-orders .empty-state {
  margin-top: calc(var(--space-2xl) * 2); /* 64px - 标准特大间距 */
  text-align: center;
  padding: var(--space-2xl) var(--space-lg); /* 32px 20px - 标准间距 */
}

/* : 订单骨架屏 */
.scope-orders .orders-skeleton { padding: 8px 16px; }
.scope-orders .ords-sk-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 14px 0;
  border-bottom: 1px solid var(--color-border, #eef0f3);
}
.scope-orders .ords-sk-main { flex: 1; min-width: 0; }
.scope-orders .ords-sk-right { text-align: right; margin-left: 12px; }

.scope-orders .empty-icon {
  font-size: var(--font-size-4xl); /* 32px - 标准超大字体 */
  margin-bottom: var(--space-md); /* 16px - 标准中等间距 */
  opacity: 0.6;
}

.scope-orders .empty-title {
  font-size: var(--font-size-2xl); /* 20px - 标准大标题 */
  font-weight: 800;
  margin-bottom: var(--space-xs); /* 8px - 标准小间距 */
  color: var(--text);
}

.scope-orders .empty-sub {
  font-size: var(--font-size-md); /* 14px - 标准正文字体 */
  color: var(--sub);
  margin-bottom: var(--space-xl); /* 24px - 标准超大间距 */
}

.scope-orders .empty-btn {
  padding: var(--space-sm) var(--space-xl); /* 12px 24px */
  background: var(--blue);
  color: white;
  border: none;
  border-radius: var(--radius-lg); /* 16px */
  font-size: var(--font-size-lg); /* 16px */
  font-weight: 800;
  cursor: pointer;
}

.scope-orders .empty-btn:hover {
  opacity: 0.9;
}


/* Context Menu */
.scope-orders .context-menu {
  position: fixed;
  background: white;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-lg);
  border: 1px solid var(--line);
  z-index: 10050; /* 使用极高z-index绝对确保在最上层 */
  min-width: calc(var(--space-2xl) * 5); /* 160px */
  overflow: hidden;
}

.scope-orders .context-item {
  padding: var(--space-sm) var(--space-md);
  font-size: var(--font-size-md);
  color: var(--text);
  cursor: pointer;
  transition: background var(--transition-normal);
}

.scope-orders .context-item:hover {
  background: var(--soft);
}

.scope-orders .context-divider {
  height: 1px;
  background: var(--line);
  margin: var(--space-xxs) 0; /* 4px - 标准极小间距 */
}

/* Filter Overlay */
.scope-orders .filter-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 10040; /* 极高z-index，但比上下文菜单低一点 */
  display: flex;
  align-items: center;
  justify-content: center;
}

.scope-orders .filter-overlay-content {
  background: white;
  border-radius: var(--radius-xl); /* 20px - 标准超大圆角 */
  width: 90%;
  max-width: calc(var(--space-lg) * 20); /* 400px */
  max-height: 80vh;
  overflow-y: auto;
  padding: var(--space-lg); /* 20px - 标准大间距 */
}

.scope-orders .filter-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-lg); /* 20px - 标准大间距 */
}

.scope-orders .filter-title {
  font-size: var(--font-size-3xl); /* 24px - 标准超大标题 */
  font-weight: 900;
}

.scope-orders .filter-close {
  font-size: var(--font-size-3xl); /* 24px - 标准超大标题 */
  cursor: pointer;
  padding: var(--space-xs); /* 8px - 标准小间距 */
}

.scope-orders .filter-section {
  margin-bottom: var(--space-xl); /* 24px - 标准超大间距 */
}

.scope-orders .filter-section-title {
  font-size: var(--font-size-lg); /* 16px - 标准重要文字 */
  font-weight: 800;
  margin-bottom: var(--space-sm); /* 12px - 标准小间距 */
  color: var(--text);
}

.scope-orders .filter-checkboxes,
.scope-orders .filter-radios {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm); /* 12px - 标准小间距 */
}

.scope-orders .filter-checkbox,
.scope-orders .filter-radio {
  display: flex;
  align-items: center;
  gap: var(--space-xs); /* 8px - 标准极小间距 */
  cursor: pointer;
  font-size: var(--font-size-md); /* 14px - 标准正文字体 */
  color: var(--text);
}

.scope-orders .filter-checkbox input,
.scope-orders .filter-radio input {
  width: var(--icon-size-xs); /* 16px - 标准极小图标 */
  height: var(--icon-size-xs); /* 16px - 标准极小图标 */
}

.scope-orders .filter-actions {
  display: flex;
  gap: var(--space-sm); /* 12px - 标准小间距 */
  margin-top: var(--space-2xl); /* 32px - 标准特大间距 */
}

.scope-orders .filter-btn {
  flex: 1;
  padding: var(--space-md); /* 16px - 标准中等间距 */
  border: none;
  border-radius: var(--radius-lg); /* 16px - 标准大圆角 */
  font-size: var(--font-size-lg); /* 16px - 标准重要文字 */
  font-weight: 800;
  cursor: pointer;
}

.scope-orders .filter-btn.secondary {
  background: var(--soft);
  color: var(--text);
}

.scope-orders .filter-btn.primary {
  background: var(--blue);
  color: white;
}

/* 交易对筛选标签 */
.scope-orders .filter-pair-tags { display: flex; flex-wrap: wrap; gap: 8px; }
.scope-orders .pair-tag {
  padding: 4px 12px; border-radius: 6px; font-size: 12px; font-weight: 600;
  background: var(--soft); color: var(--sub); cursor: pointer; transition: all 0.15s;
}
.scope-orders .pair-tag.active { background: var(--blue); color: #fff; }
.scope-orders .pair-tag:active { transform: scale(0.95); }

/* 暗色适配 */
:global(html.theme-dark) .scope-orders { --bg: var(--color-bg); --card: var(--color-card); --soft: var(--color-soft); --line: var(--color-line); --text: var(--color-text); --sub: var(--color-sub); }

/* === 改价 Sheet (通用风格) === */
.modify-overlay {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 220;
  display: flex; align-items: flex-end;
}
:global(html.is-desktop) .modify-overlay { position: absolute; }
.modify-sheet {
  width: 100%;
  background: var(--card, #18181b);
  color: var(--text, #f5f5f5);
  border-radius: 18px 18px 0 0;
  padding: 8px 16px calc(20px + env(safe-area-inset-bottom, 0));
  max-height: 80vh; overflow-y: auto;
}
.modify-bar {
  width: 40px; height: 4px;
  background: var(--line, rgba(255,255,255,.1));
  border-radius: 2px;
  margin: 0 auto 14px;
}
.modify-title {
  font-size: 16px; font-weight: 800;
  text-align: center;
  margin-bottom: 6px;
}
.modify-meta {
  font-size: 12px; color: var(--sub);
  text-align: center;
  margin-bottom: 16px;
}
.modify-cur {
  display: flex; justify-content: space-between;
  padding: 10px 12px;
  background: rgba(255,255,255,.04);
  border-radius: 10px;
  margin-bottom: 12px;
}
.modify-cur-label { font-size: 12px; color: var(--sub); }
.modify-cur-val {
  font-size: 13px; font-weight: 700;
  font-family: 'SF Mono', Menlo, monospace;
}
.modify-input-row {
  display: flex; align-items: center;
  padding: 12px 14px;
  background: rgba(255,255,255,.05);
  border: 1px solid rgba(255,255,255,.1);
  border-radius: 10px;
  margin-bottom: 10px;
}
.modify-input-row:focus-within { border-color: #f7931a; }
.modify-input {
  flex: 1; border: none; background: transparent;
  outline: none;
  font-size: 18px; font-weight: 800;
  font-family: 'SF Mono', Menlo, monospace;
  color: var(--text);
}
.modify-unit { font-size: 12px; font-weight: 700; color: var(--sub); }
.modify-quick {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;
  margin-bottom: 10px;
}
.modify-q {
  padding: 8px 0; border: 1px solid rgba(255,255,255,.1);
  background: transparent; border-radius: 8px;
  font-size: 12px; font-weight: 700;
  color: var(--text); cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.modify-q:active { background: rgba(247,147,26,.1); border-color: #f7931a; color: #f7931a; }
.modify-delta {
  font-size: 12px; font-weight: 700; text-align: center;
  padding: 6px 0; margin-bottom: 10px;
  font-family: 'SF Mono', Menlo, monospace;
}
.modify-delta.up { color: #19C37D; }
.modify-delta.down { color: #f45b73; }
.modify-confirm {
  width: 100%;
  padding: 14px; border: none;
  border-radius: 12px;
  font-size: 14px; font-weight: 800;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.modify-confirm:disabled { opacity: 0.4; cursor: not-allowed; }
.modify-fade-enter-active, .modify-fade-leave-active { transition: opacity 0.2s; }
.modify-fade-enter-from, .modify-fade-leave-to { opacity: 0; }
.modify-fade-enter-from .modify-sheet, .modify-fade-leave-to .modify-sheet { transform: translateY(100%); }
.modify-fade-enter-active .modify-sheet, .modify-fade-leave-active .modify-sheet { transition: transform 0.25s ease; }
</style>