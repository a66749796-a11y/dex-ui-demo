<!--
  PriceAlertsListPage.vue — 价格预警中心 (轻量版)

  补 PriceAlertPage (复杂 UI mock) 的实际能力:
    - 添加/删除/启用预警
    - 实时反映触发状态 (fired badge)
    - 一键申请 Notification 权限

  数据走 priceAlertService (localStorage 持久化), 触发由 priceStore.fetchOnce 在每次拉价时检查.

  路由: /price-alerts
-->
<template>
  <div class="pa-page">
    <header class="pa-top">
      <button class="pa-back" @click="goBack">‹</button>
      <h1 class="pa-title">{{ t('me.price_alerts') }}</h1>
      <button class="pa-add-btn" @click="showAddModal = true">{{ t('priceAlerts.btn_add') }}</button>
    </header>

    <PullToRefresh :on-refresh="onPullRefresh">
    <!-- Notification 权限提示 -->
    <div v-if="needPermission" class="pa-perm-banner" @click="reqPerm">
      <span class="pa-perm-icon">🔔</span>
      <div class="pa-perm-text">
        <div>{{ t('priceAlerts.perm_title') }}</div>
        <div class="pa-perm-sub">{{ t('priceAlerts.perm_sub') }}</div>
      </div>
      <span class="pa-perm-action">{{ t('priceAlerts.perm_action') }}</span>
    </div>

    <!-- 实时价格展示 (BTC + ETH) -->
    <div class="pa-prices">
      <div v-for="c in TRACKED_COINS.slice(0, 4)" :key="c.id" class="pa-price-tile">
        <div class="pa-price-symbol">{{ c.symbol }}</div>
        <div class="pa-price-value" :class="getChangeClass(c.id)">
          ${{ formatPrice(getPrice(c.id, 'usd')) }}
        </div>
        <div class="pa-price-change" :class="getChangeClass(c.id)">
          {{ formatChange(getPrice(c.id, 'change24h')) }}
        </div>
      </div>
    </div>

    <!-- 预警列表 (统一 EmptyState) -->
    <EmptyState
      v-if="alerts.length === 0"
      preset="list"
      :title="t('priceAlerts.empty_title')"
      :desc="t('priceAlerts.empty_desc')"
    />
    <div v-else class="pa-list">
      <div v-for="a in alerts" :key="a.id" class="pa-item" :class="{ fired: a.fired, disabled: !a.enabled }">
        <div class="pa-item-row">
          <span class="pa-symbol">{{ a.symbol }}</span>
          <span class="pa-cond">{{ formatCondition(a) }}</span>
          <span v-if="a.fired" class="pa-badge fired" @click.stop="reset(a.id)">{{ t('priceAlerts.fired_reset') }}</span>
        </div>
        <div v-if="a.note" class="pa-note">📝 {{ a.note }}</div>
        <div class="pa-meta">
          <span>{{ formatTimeAgo(a.createdAt) }}</span>
          <span v-if="a.firedAt">{{ t('priceAlerts.fired_at', { time: formatTimeAgo(a.firedAt) }) }}</span>
        </div>
        <div class="pa-actions">
          <label class="pa-toggle">
            <input type="checkbox" :checked="a.enabled" @change="onToggle(a.id, ($event.target as HTMLInputElement).checked)" />
            <span>{{ a.enabled ? t('priceAlerts.toggle_on') : t('priceAlerts.toggle_off') }}</span>
          </label>
          <button class="pa-del" @click="onDelete(a.id)">{{ t('common.delete') }}</button>
        </div>
      </div>
    </div>

    <!-- 添加 Modal -->
    <div v-if="showAddModal" class="pa-modal-mask" @click.self="showAddModal = false">
      <div class="pa-modal">
        <div class="pa-modal-header">
          <span>{{ t('priceAlerts.modal_title') }}</span>
          <button class="pa-modal-close" @click="showAddModal = false">✕</button>
        </div>

        <label class="pa-field">
          <span>{{ t('inscription.ticker') }}</span>
          <select v-model="newAlert.coinId">
            <option v-for="c in TRACKED_COINS" :key="c.id" :value="c.id">{{ c.symbol }}</option>
          </select>
        </label>

        <label class="pa-field">
          <span>{{ t('priceAlerts.field_condition') }}</span>
          <select v-model="newAlert.condition">
            <option value="above">{{ t('priceAlerts.cond_above') }}</option>
            <option value="below">{{ t('priceAlerts.cond_below') }}</option>
            <option value="change_pct">{{ t('priceAlerts.cond_change') }}</option>
          </select>
        </label>

        <label class="pa-field">
          <span>{{ newAlert.condition === 'change_pct' ? t('priceAlerts.field_pct') : t('priceAlerts.field_price') }}</span>
          <div class="pa-input-row">
            <select v-if="newAlert.condition !== 'change_pct'" v-model="newAlert.currency">
              <option value="usd">USD</option>
              <option value="cny">CNY</option>
            </select>
            <input
              v-model.number="newAlert.threshold"
              type="text" inputmode="decimal"
              :placeholder="newAlert.condition === 'change_pct' ? '5' : '50000'"
              step="any"
            />
          </div>
        </label>

        <label class="pa-field">
          <span>{{ t('priceAlerts.field_note') }}</span>
          <input v-model="newAlert.note" type="text" maxlength="40" :placeholder="t('priceAlerts.note_placeholder')" />
        </label>

        <button class="pa-save-btn" :disabled="!canSave" @click="saveNew">{{ t('priceAlerts.btn_save') }}</button>
      </div>
    </div>
    </PullToRefresh>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '../stores/useToastStore'
import { usePriceStore, TRACKED_COINS } from '../stores/usePriceStore'
import { useDisplayCurrencyStore } from '@/stores/useDisplayCurrencyStore'
import EmptyState from '@/components/EmptyState.vue'
import PullToRefresh from '@/components/PullToRefresh.vue'
import {

  loadAlerts,
  addAlert,
  removeAlert,
  toggleAlert,
  resetFiredAlert,
  requestNotificationPermission,
  type PriceAlert,
  type AlertCondition,
} from '../services/priceAlertService'
import { useT } from '@/i18n'

const { t } = useT()


const router = useRouter()
const priceStore = usePriceStore()

const alerts = ref<PriceAlert[]>(loadAlerts())
const showAddModal = ref(false)
const needPermission = ref(false)

const newAlert = ref<{
  coinId: string
  symbol: string
  condition: AlertCondition
  threshold: number
  currency: 'usd' | 'cny'
  note: string
}>({
  coinId: 'bitcoin',
  symbol: 'BTC',
  condition: 'above',
  threshold: 0,
  currency: 'usd',
  note: '',
})

const canSave = computed(() => {
  return newAlert.value.threshold > 0 && newAlert.value.coinId
})

let pollTimer: any = null

function refresh() {
  alerts.value = loadAlerts()
}

async function onPullRefresh() {
  refresh()
  try { await priceStore.fetchOnce() } catch { /* 静默 */ }
}

async function reqPerm() {
  const r = await requestNotificationPermission()
  if (r === 'granted') {
    toast.success(t('priceAlerts.toast_perm_granted'))
    needPermission.value = false
  } else if (r === 'denied') {
    toast.error(t('priceAlerts.toast_perm_denied'))
  }
}

function getPrice(coinId: string, key: 'usd' | 'cny' | 'change24h'): number {
  const p = priceStore.byId(coinId)
  return p ? (p as any)[key] : 0
}

function getChangeClass(coinId: string): string {
  const c = getPrice(coinId, 'change24h')
  return c > 0 ? 'up' : c < 0 ? 'down' : ''
}

function formatPrice(v: number): string {
  if (!v) return '—'
  if (v < 1) return v.toFixed(6)
  if (v < 100) return v.toFixed(2)
  return v.toLocaleString('en-US', { maximumFractionDigits: 0 })
}

function formatChange(v: number): string {
  if (!v) return '0%'
  const sign = v >= 0 ? '+' : ''
  return `${sign}${v.toFixed(2)}%`
}

//: alert.currency (cny/usd/eur/...) 对应 useDisplayCurrencyStore.currencyOptions 里的 icon
const cs = useDisplayCurrencyStore()
function symbolOf(currencyCode: string): string {
  const id = (currencyCode || '').toUpperCase()
  const list = (cs as any).currencyOptions?.value ?? (cs as any).currencyOptions ?? []
  const opt = list.find((c: any) => c.id === id)
  return opt?.icon ?? id
}
function formatCondition(a: PriceAlert): string {
  if (a.condition === 'above') return `≥ ${symbolOf(a.currency)}${a.threshold.toLocaleString()}`
  if (a.condition === 'below') return `≤ ${symbolOf(a.currency)}${a.threshold.toLocaleString()}`
  return t('priceAlerts.cond_change_short', { pct: Math.abs(a.threshold) })
}

function formatTimeAgo(unixMs: number): string {
  if (!unixMs) return ''
  const sec = Math.floor((Date.now() - unixMs) / 1000)
  if (sec < 60) return t('priceAlerts.time_just_now')
  if (sec < 3600) return t('priceAlerts.time_min_ago', { n: Math.floor(sec / 60) })
  if (sec < 86400) return t('priceAlerts.time_hr_ago', { n: Math.floor(sec / 3600) })
  return t('priceAlerts.time_day_ago', { n: Math.floor(sec / 86400) })
}

function saveNew() {
  if (!canSave.value) return
  const meta = TRACKED_COINS.find(c => c.id === newAlert.value.coinId)
  if (!meta) return
  addAlert({
    coinId: newAlert.value.coinId,
    symbol: meta.symbol,
    condition: newAlert.value.condition,
    threshold: newAlert.value.threshold,
    currency: newAlert.value.currency,
    note: newAlert.value.note.trim() || undefined,
  })
  toast.success(t('priceAlerts.toast_added'))
  showAddModal.value = false
  newAlert.value.threshold = 0
  newAlert.value.note = ''
  refresh()
  // 第一次添加预警时自动请求通知权限
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    needPermission.value = true
  }
}

function onToggle(id: string, enabled: boolean) {
  toggleAlert(id, enabled)
  refresh()
}

function onDelete(id: string) {
  removeAlert(id)
  toast.info(t('priceAlerts.toast_deleted'))
  refresh()
}

function reset(id: string) {
  resetFiredAlert(id)
  toast.info(t('priceAlerts.toast_reset'))
  refresh()
}

function goBack() {
  safeBack(router, 'price-alerts-list')
}

onMounted(() => {
  // 启动 priceStore 轮询 (如未启动)
  priceStore.start()
  // 检查 Notification 权限
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    needPermission.value = true
  }
  // 刷新触发状态: 每 30 秒
  pollTimer = setInterval(refresh, 30_000)
})
onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer)
})
</script>

<style scoped>
.pa-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.pa-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.pa-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.pa-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.pa-add-btn {
  background: var(--orange, #f7931a);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 12px; font-weight: 700;
  cursor: pointer;
}

.pa-perm-banner {
  display: flex; align-items: center; gap: 12px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(28, 28, 33, 0.5));
  border: 1px solid rgba(247, 147, 26, 0.3);
  border-radius: 12px;
  padding: 12px 14px;
  margin-bottom: 12px;
  cursor: pointer;
}
.pa-perm-icon { font-size: 24px; }
.pa-perm-text { flex: 1; font-size: 12px; font-weight: 600; }
.pa-perm-sub { font-size: 10px; color: var(--sub); margin-top: 2px; font-weight: 400; }
.pa-perm-action { font-size: 12px; color: var(--orange); font-weight: 700; }

.pa-prices {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin-bottom: 14px;
}
.pa-price-tile {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px 6px;
  text-align: center;
}
.pa-price-symbol { font-size: 10px; color: var(--sub); }
.pa-price-value {
  font-size: 12px; font-weight: 700;
  margin: 3px 0;
  font-family: 'SF Mono', monospace;
}
.pa-price-change {
  font-size: 10px;
  font-family: monospace;
}
.up { color: #19c37d; }
.down { color: #F45B73; }

.pa-empty {
  text-align: center;
  padding: 60px 20px;
  color: var(--sub);
}
.pa-empty-icon { font-size: 36px; margin-bottom: 8px; }
.pa-empty-sub { font-size: 11px; margin-top: 6px; }

.pa-list {
  display: flex; flex-direction: column;
  gap: 8px;
}
.pa-item {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px 14px;
  transition: all 0.2s;
}
.pa-item.fired {
  border-color: #19c37d;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.08), var(--card));
}
.pa-item.disabled { opacity: 0.5; }
.pa-item-row {
  display: flex; align-items: center; gap: 8px;
  font-size: 13px; font-weight: 700;
}
.pa-symbol {
  background: rgba(247, 147, 26, 0.12);
  color: var(--orange);
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  letter-spacing: 0.5px;
}
.pa-cond {
  flex: 1;
  font-size: 13px;
  font-family: 'SF Mono', monospace;
}
.pa-badge {
  font-size: 9px;
  padding: 3px 6px;
  border-radius: 4px;
  font-weight: 700;
  letter-spacing: 0.5px;
  cursor: pointer;
}
.pa-badge.fired {
  background: rgba(25, 195, 125, 0.2);
  color: #19c37d;
}
.pa-note {
  font-size: 11px;
  color: var(--sub);
  margin-top: 6px;
  font-style: italic;
}
.pa-meta {
  font-size: 10px;
  color: var(--muted, #5b6068);
  margin-top: 6px;
}
.pa-actions {
  display: flex; justify-content: space-between; align-items: center;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--line);
}
.pa-toggle {
  display: flex; align-items: center; gap: 6px;
  font-size: 11px;
  color: var(--sub);
  cursor: pointer;
}
.pa-toggle input { cursor: pointer; }
.pa-del {
  background: none; border: 1px solid var(--line);
  color: #F45B73;
  padding: 3px 10px;
  border-radius: 6px;
  font-size: 11px;
  cursor: pointer;
}
.pa-del:hover { background: rgba(244, 91, 115, 0.08); }

/* Modal */
.pa-modal-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.6);
  z-index: 1000;
  display: flex; align-items: center; justify-content: center;
  padding: 20px;
}
.pa-modal {
  background: var(--card);
  border-radius: 14px;
  width: 100%; max-width: 380px;
  padding: 18px 20px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}
.pa-modal-header {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 14px; font-weight: 700;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
}
.pa-modal-close {
  background: none; border: none;
  color: var(--sub);
  font-size: 18px;
  cursor: pointer;
}
.pa-field {
  display: block;
  margin-bottom: 12px;
}
.pa-field > span {
  font-size: 11px; color: var(--sub);
  display: block;
  margin-bottom: 4px;
}
.pa-field input,
.pa-field select {
  width: 100%;
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 8px 10px;
  font-size: 12px;
  outline: none;
  box-sizing: border-box;
}
.pa-field input:focus,
.pa-field select:focus { border-color: var(--orange); }
.pa-input-row {
  display: flex; gap: 6px;
}
.pa-input-row select { width: 80px; flex-shrink: 0; }
.pa-input-row input { flex: 1; }
.pa-save-btn {
  width: 100%;
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 10px;
  font-size: 13px; font-weight: 700;
  cursor: pointer;
  margin-top: 6px;
}
.pa-save-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
