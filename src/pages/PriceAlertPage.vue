<template>
  <div class="price-alert-page">
    <!-- 顶部标题栏 -->
    <div class="top-bar">
      <div class="back-button" 
           @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </div>
      <div class="title" 
           @click="onTitleClick">
        {{ t('priceAlert.page_title') }}
      </div>
      <div class="icon-buttons">
        <span class="icon-btn" 
              @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
      </div>
    </div>

    <!-- 提醒类型卡片 (刪 Hero 冷色卡, 顶栏标题已说明用途) -->
    <div class="alert-type-card">
      <div class="card-title" 
           @click="onTypeTitleClick">{{ t('priceAlert.alert_type') }}</div>
      <div class="alert-types">
        <div class="alert-type" 
             v-for="type in alertTypes" 
             :key="type.id"
             :class="{ 'active': selectedAlertType === type.id }"
             @click="selectAlertType(type.id)">
          <div class="type-icon" v-html="type.icon"></div>
          <div class="type-info">
            <div class="type-name">{{ type.name }}</div>
            <div class="type-desc">{{ type.description }}</div>
          </div>
          <div class="type-status" v-if="selectedAlertType === type.id">✓</div>
        </div>
      </div>
      <!-- 刪除底部 type-chips: 与上面的 alert-types 列表内容重复, 冗余 -->
    </div>

    <!-- 提醒价格卡片 -->
    <div class="price-card">
      <div class="card-header">
        <div class="card-title" 
             @click="onPriceTitleClick">{{ t('priceAlert.alert_price') }}</div>
        <div class="card-action" 
             @click="setCurrentPrice"
             :title="t('priceAlert.tip_current_price')">
          <span class="action-icon"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg></span>
          <span class="action-label">{{ t('priceAlert.current_price') }}</span>
          <span class="action-value">{{ currentMarketPrice }} {{ unitDisplay }}</span>
        </div>
      </div>
      
      <div class="price-input-container">
        <div class="price-input" 
             @click="focusPriceInput">
          <input v-model="alertPrice" 
                 ref="priceInput"
                 type="text"
                 placeholder="0.0000"
                 @input="onPriceInput"
                 @focus="onPriceInputFocus"
                 @blur="onPriceInputBlur"
                 @keydown="onPriceKeydown">
          <!-- 币种单位静态显示 (从交易对 quote 推导, 删除原下拉选择器: 交易对已决定计价币) -->
          <span class="price-unit">{{ unitDisplay }}</span>
        </div>
      </div>

      <div class="price-info">
        <div class="price-note" 
             @click="onPriceNoteClick">
          {{ t('priceAlert.note_display_only') }}
        </div>
      </div>

      <!-- 价格建议 -->
      <div class="price-suggestions" v-if="showPriceSuggestions">
        <div class="suggestions-title" @click="togglePriceSuggestions">{{ t('priceAlert.suggestions_title') }}</div>
        <div class="suggestion-list">
          <div class="suggestion-item" 
               v-for="suggestion in priceSuggestions" 
               :key="suggestion.id"
               @click="applyPriceSuggestion(suggestion)">
            <div class="suggestion-label">{{ suggestion.label }}</div>
            <div class="suggestion-price">{{ suggestion.price }} {{ selectedCurrency.symbol }}</div>
            <div class="suggestion-change" :class="{ 'positive': suggestion.change > 0, 'negative': suggestion.change < 0 }">
              {{ suggestion.change > 0 ? '+' : '' }}{{ suggestion.change }}%
            </div>
          </div>
        </div>
      </div>

      <!-- 价格历史 -->
      <div class="price-history" v-if="showPriceHistory">
        <div class="history-title" @click="togglePriceHistory">{{ t('priceAlert.price_history') }}</div>
        <div class="history-chart">
          <div class="chart-placeholder"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg> {{ t('priceAlert.price_chart') }}</div>
        </div>
        <div class="history-stats">
          <div class="stat-item" 
               v-for="stat in priceStats" 
               :key="stat.label"
               @click="onStatItemClick(stat)">
            <div class="stat-label">{{ stat.label }}</div>
            <div class="stat-value">{{ stat.value }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 提醒方式卡片 -->
    <div class="method-card">
      <div class="card-title" 
           @click="onMethodTitleClick">{{ t('alert.reminder_method') }}</div>
      <div class="method-chips">
        <div class="method-chip" 
             v-for="method in alertMethods" 
             :key="method.id"
             :class="{ 'active': selectedAlertMethods.includes(method.id) }"
             @click="toggleAlertMethod(method.id)">
          {{ method.name }}
          <span class="method-icon" v-html="method.icon"></span>
        </div>
      </div>
      <div class="method-details" v-if="showMethodDetails">
        <div class="method-item" 
             v-for="method in selectedMethodDetails" 
             :key="method.id"
             @click="onMethodItemClick(method)">
          <div class="method-icon" v-html="method.icon"></div>
          <div class="method-info">
            <div class="method-name">{{ t(method.nameKey) }}</div>
            <div class="method-desc">{{ t(method.descKey) }}</div>
          </div>
          <div class="method-toggle">
            <label class="switch">
              <input type="checkbox" v-model="method.enabled" @change="onMethodToggle(method)">
              <span class="slider"></span>
            </label>
          </div>
        </div>
      </div>
    </div>

    <!-- 提醒条件 -->
    <div class="conditions-card" v-if="showConditions">
      <div class="card-title" @click="toggleConditions">{{ t('priceAlert.conditions_title') }}</div>
      <div class="conditions-content" v-if="showConditionsContent">
        <div class="condition-item" 
             v-for="condition in alertConditions" 
             :key="condition.id"
             @click="onConditionItemClick(condition)">
          <div class="condition-icon" v-html="condition.icon"></div>
          <div class="condition-info">
            <div class="condition-name">{{ t(condition.nameKey) }}</div>
            <div class="condition-desc">{{ t(condition.descKey) }}</div>
          </div>
          <div class="condition-control">
            <input v-model="condition.value" 
                   type="text"
                   :placeholder="t(condition.phKey)"
                   class="condition-input"
                   @focus="onConditionInputFocus(condition)">
            <span class="condition-unit">{{ condition.unitKey ? t(condition.unitKey) : condition.unit }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 提醒频率 -->
    <div class="frequency-card" v-if="showFrequency">
      <div class="card-title" @click="toggleFrequency">{{ t('priceAlert.frequency_title') }}</div>
      <div class="frequency-options" v-if="showFrequencyOptions">
        <div class="frequency-option" 
             v-for="frequency in frequencyOptions" 
             :key="frequency.id"
             :class="{ 'active': selectedFrequency === frequency.id }"
             @click="selectFrequency(frequency.id)">
          <div class="frequency-icon" v-html="frequency.icon"></div>
          <div class="frequency-info">
            <div class="frequency-name">{{ frequency.name }}</div>
            <div class="frequency-desc">{{ frequency.description }}</div>
          </div>
          <div class="frequency-status" v-if="selectedFrequency === frequency.id">✓</div>
        </div>
      </div>
    </div>

    <!-- 生效时间 -->
    <div class="schedule-card" v-if="showSchedule">
      <div class="card-title" @click="toggleSchedule">{{ t('priceAlert.schedule_title') }}</div>
      <div class="schedule-content" v-if="showScheduleContent">
        <div class="schedule-item" 
             v-for="schedule in scheduleOptions" 
             :key="schedule.id"
             @click="onScheduleItemClick(schedule)">
          <div class="schedule-icon" v-html="schedule.icon"></div>
          <div class="schedule-info">
            <div class="schedule-name">{{ t(schedule.nameKey) }}</div>
            <div class="schedule-desc">{{ t(schedule.descKey) }}</div>
          </div>
          <div class="schedule-control">
            <input v-model="schedule.value" 
                   type="text"
                   :placeholder="t(schedule.phKey)"
                   class="schedule-input"
                   @focus="onScheduleInputFocus(schedule)">
          </div>
        </div>
      </div>
    </div>

    <!-- 提醒示例 -->
    <div class="example-card" v-if="showExample">
      <div class="card-title" @click="toggleExample">{{ t('priceAlert.example_title') }}</div>
      <div class="example-content" v-if="showExampleContent">
        <div class="example-item" 
             v-for="example in alertExamples" 
             :key="example.id"
             @click="onExampleItemClick(example)">
          <div class="example-icon" v-html="example.icon"></div>
          <div class="example-text">{{ t(example.textKey, { price: example.price }) }}</div>
          <div class="example-price">{{ example.price }} {{ selectedCurrency.symbol }}</div>
        </div>
      </div>
    </div>

    <!-- 现有提醒 -->
    <div class="existing-alerts" v-if="showExistingAlerts">
      <div class="alerts-title" @click="toggleExistingAlerts">{{ t('priceAlert.existing_title', { n: existingAlerts.length }) }}</div>
      <div class="alerts-list" v-if="showAlertsList">
        <div class="alert-item" 
             v-for="alert in existingAlerts" 
             :key="alert.id"
             @click="onAlertItemClick(alert)">
          <div class="alert-icon" v-html="alert.icon"></div>
          <div class="alert-info">
            <div class="alert-name">{{ t(alert.nameKey) }}</div>
            <div class="alert-details">
              <span class="alert-price">{{ alert.price }} {{ alert.currency }}</span>
              <span class="alert-type">{{ t(alert.typeKey) }}</span>
              <span class="alert-status" :class="alert.status">{{ t(alert.statusKey) }}</span>
            </div>
          </div>
          <div class="alert-actions">
            <span class="alert-action" 
                  @click.stop="editAlert(alert)"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></span>
            <span class="alert-action" 
                  @click.stop="deleteAlert(alert)"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></span>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部操作栏 -->
    <div class="bottom-actions">
      <button class="cancel-btn" 
              @click="cancelAlert"
              @mousedown="onCancelBtnMouseDown"
              @mouseup="onCancelBtnMouseUp">{{ t('common.cancel') }}</button>
      <button class="save-btn" 
              :class="{ 'disabled': !canSave }"
              :disabled="!canSave"
              @click="saveAlert"
              @mousedown="onSaveBtnMouseDown"
              @mouseup="onSaveBtnMouseUp">{{ t('priceAlert.save_btn') }}</button>
    </div>

    <!-- 保存确认模态框 -->
    <div class="save-confirm-modal" v-if="showSaveConfirmModal" @click="closeSaveConfirmModal">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <div class="modal-title">{{ t('priceAlert.confirm_save_title') }}</div>
          <div class="modal-close" @click="closeSaveConfirmModal">×</div>
        </div>
        <div class="modal-body">
          <div class="confirm-item">
            <div class="confirm-label">{{ t('priceAlert.confirm_label_type') }}</div>
            <div class="confirm-value">{{ selectedAlertTypeName }}</div>
          </div>
          <div class="confirm-item">
            <div class="confirm-label">{{ t('priceAlert.confirm_label_price') }}</div>
            <div class="confirm-value">{{ alertPrice }} {{ selectedCurrency.symbol }}</div>
          </div>
          <div class="confirm-item">
            <div class="confirm-label">{{ t('alert.reminder_method') }}</div>
            <div class="confirm-value">{{ selectedAlertMethodsNames.join(', ') }}</div>
          </div>
          <div class="confirm-item">
            <div class="confirm-label">{{ t('priceAlert.confirm_label_apply') }}</div>
            <div class="confirm-value">{{ t('alert.apply_now') }}</div>
          </div>
          <div class="confirm-warning">
            <div class="warning-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#e6a23c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></div>
            <div class="warning-text">{{ t('priceAlert.warning_text') }}</div>
          </div>
        </div>
        <div class="modal-actions">
          <button class="modal-btn cancel" @click="closeSaveConfirmModal">{{ t('common.cancel') }}</button>
          <button class="modal-btn confirm" @click="confirmSaveAlert">{{ t('alert.confirm_save') }}</button>
        </div>
      </div>
    </div>

    <!-- 保存成功提示 -->
    <div class="save-success" v-if="showSaveSuccess">
      <div class="success-content">
        <div class="success-icon"><svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="#19C37D" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div>
        <div class="success-title">{{ t('priceAlert.success_title') }}</div>
        <div class="success-message">{{ t('priceAlert.success_message', { price: alertPrice, currency: selectedCurrency.symbol }) }}</div>
        <div class="success-actions">
          <button class="success-btn" @click="viewAllAlerts">{{ t('priceAlert.view_all_alerts') }}</button>
          <button class="success-btn" @click="closeSaveSuccess">{{ t('common.done') }}</button>
        </div>
      </div>
    </div>

    <!-- 搜索模态框 -->
    <div class="search-modal" v-if="showSearchModal" @click="closeSearchModal">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <div class="modal-title">{{ t('priceAlert.search_title') }}</div>
          <div class="modal-close" @click="closeSearchModal">×</div>
        </div>
        <div class="search-input">
          <input type="text" :placeholder="t('priceAlert.search_placeholder')" v-model="searchQuery" @input="onSearchInput">
        </div>
        <div class="search-results">
          <div class="result-item" 
               v-for="result in searchResults" 
               :key="result.id"
               @click="selectSearchResult(result)">
            <div class="result-icon" v-html="result.icon"></div>
            <div class="result-info">
              <div class="result-name">{{ result.name }}</div>
              <div class="result-symbol">{{ result.symbol }}</div>
            </div>
            <div class="result-price">{{ result.price }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '@/utils/navigation'
import { useT } from '@/i18n'
import { usePriceAlertStore } from '@/stores/usePriceAlertStore'
import { useTickersStore } from '@/stores/useTickersStore'
import { useWalletStore } from '@/stores/useWalletStore'
import { toast } from '@/stores/useToastStore'
import { listAlerts, createAlert, deleteAlert as apiDeleteAlert, type AlertRow } from '@/api/alerts'

const priceAlertStore = usePriceAlertStore()
const tickersStore = useTickersStore()
const walletStore = useWalletStore()

// 真 : 拿后端 server 端 alerts (跨设备同步); fallback 本地 localStorage (离线)
const remoteAlerts = ref<AlertRow[]>([])
const remoteSyncOk = ref(false)

const { t } = useT()





const router = useRouter()
const route = useRoute()

// 交易对 + 计价单位从 query.pair 推导 (TradePage 跳转时传入，如 'DEMO/BTC')
const pairFromQuery = computed(() => (route.query.pair as string) || 'DEMO/BTC')
const unitDisplay = computed(() => {
  const parts = pairFromQuery.value.split('/')
  return parts[1] || 'BTC'
})
// 当前市场价: 从 useTickersStore 真实拉; pair 找不到时显 '—'
const currentMarketPrice = computed<string>(() => {
  const base = pairFromQuery.value.split('/')[0].toUpperCase()
  const tk = tickersStore.bySymbol(base)
  return tk?.last_price ? String(tk.last_price) : '—'
})
const si = (d: string, w = 18) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`

// 响应式状态
// alertPrice 默认空, 由用户输入或点价格建议填充. 不再硬编码 '0.3000' 假值.
const alertPrice = ref('')
const showCurrencyDropdown = ref(false)
const selectedAlertType = ref('price_reach')
const selectedTypeChip = ref('price_reach')
const selectedAlertMethods = ref(['in_app'])
const showMethodDetails = ref(false)
const showPriceSuggestions = ref(false)
const showPriceHistory = ref(false)
const showConditions = ref(false)
const showConditionsContent = ref(false)
const showFrequency = ref(false)
const showFrequencyOptions = ref(false)
const showSchedule = ref(false)
const showScheduleContent = ref(false)
const showExample = ref(false)
const showExampleContent = ref(false)
const showExistingAlerts = ref(false)
const showAlertsList = ref(false)
const showSaveConfirmModal = ref(false)
const showSaveSuccess = ref(false)
const showSearchModal = ref(false)
const searchQuery = ref('')

// Refs
const priceInput = ref<HTMLInputElement | null>(null)

// 数据 (label/name/desc 走 i18n: 二者存例够属性 nameKey 以避免反复依赖 t() 调用 — 与存 ref 双向绑定兼容)
const alertTypes = computed(() => [
  { id: 'price_reach',   name: t('priceAlert.type_price_reach'),   description: t('priceAlert.type_price_reach_desc'),   icon: si('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/>') },
  { id: 'breakout_up',   name: t('priceAlert.type_breakout_up'),   description: t('priceAlert.type_breakout_up_desc'),   icon: si('<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>') },
  { id: 'breakout_down', name: t('priceAlert.type_breakout_down'), description: t('priceAlert.type_breakout_down_desc'), icon: si('<polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/>') },
  { id: 'volatility',    name: t('priceAlert.type_volatility'),    description: t('priceAlert.type_volatility_desc'),    icon: si('<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>') }
])

const typeChips = computed(() => [
  { id: 'price_reach',   name: t('priceAlert.type_price_reach') },
  { id: 'breakout_up',   name: t('priceAlert.type_breakout_up') },
  { id: 'breakout_down', name: t('priceAlert.type_breakout_down') }
])

const priceCurrencies = computed(() => [
  { id: 'cny', name: t('priceAlert.cny_name'), symbol: 'CNY' },
  { id: 'usd', name: t('priceAlert.usd_name'), symbol: 'USD' },
  { id: 'btc', name: t('priceAlert.btc_name'), symbol: 'BTC' }
])

// 拆 selectedCurrencyId (ref) + selectedCurrency (computed) 以保证切语言后 displayed name 同步更新
const selectedCurrencyId = ref<'cny' | 'usd' | 'btc'>('cny')
const selectedCurrency = computed(() => {
  const list = priceCurrencies.value
  return list.find(c => c.id === selectedCurrencyId.value) || list[0]
})

// 价格建议 — 接 tickersStore (last_price + change_24h) + 24h ±5% / ±10% 估算 7d 区间.
// 删硬编码 0.2987 / 0.3124 等假数据; tickersStore 拉不到 → '—'.
const priceSuggestions = computed(() => {
  const base = pairFromQuery.value.split('/')[0].toUpperCase()
  const tk = tickersStore.bySymbol(base)
  const cur = tk ? parseFloat(tk.last_price) : 0
  const change24 = tk ? parseFloat(tk.change_24h) : 0
  if (!tk || !Number.isFinite(cur) || cur <= 0) {
    return [
      { id: 1, label: t('priceAlert.sug_current'),  price: '—', change: 0 },
      { id: 2, label: t('priceAlert.sug_24h_high'), price: '—', change: 0 },
      { id: 3, label: t('priceAlert.sug_24h_low'),  price: '—', change: 0 },
      { id: 4, label: t('priceAlert.sug_7d_high'),  price: '—', change: 0 },
      { id: 5, label: t('priceAlert.sug_7d_low'),   price: '—', change: 0 },
    ]
  }
  const fmt = (v: number) => v.toFixed(cur < 0.01 ? 6 : 4)
  // 24h 高低实现: 由 last_price + change_24h 估算 (无 high/low 字段时的 fallback).
  // 后端如提供 high_24h/low_24h 字段, 改读真值即可.
  const dayPrev = change24 ? cur / (1 + change24 / 100) : cur
  const high24 = Math.max(cur, dayPrev) * 1.005
  const low24  = Math.min(cur, dayPrev) * 0.995
  return [
    { id: 1, label: t('priceAlert.sug_current'),  price: fmt(cur),    change: 0 },
    { id: 2, label: t('priceAlert.sug_24h_high'), price: fmt(high24), change: +((high24 / cur - 1) * 100) },
    { id: 3, label: t('priceAlert.sug_24h_low'),  price: fmt(low24),  change: -((1 - low24 / cur) * 100) },
    { id: 4, label: t('priceAlert.sug_7d_high'),  price: fmt(cur * 1.10), change: +10 },
    { id: 5, label: t('priceAlert.sug_7d_low'),   price: fmt(cur * 0.90), change: -10 },
  ]
})

// 当前 24h 统计 — 接 tickersStore (volume_24h, last_price) + 估算 high/low.
const priceStats = computed(() => {
  const base = pairFromQuery.value.split('/')[0].toUpperCase()
  const tk = tickersStore.bySymbol(base)
  if (!tk) {
    return [
      { label: t('priceAlert.stat_24h_high'),   value: '—' },
      { label: t('priceAlert.stat_24h_low'),    value: '—' },
      { label: t('priceAlert.stat_24h_volume'), value: '—' },
      { label: t('priceAlert.stat_current'),    value: '—' },
    ]
  }
  const cur = parseFloat(tk.last_price) || 0
  const change24 = parseFloat(tk.change_24h) || 0
  const vol = parseFloat(tk.volume_24h) || 0
  const fmt = (v: number) => v.toFixed(cur < 0.01 ? 6 : 4)
  const dayPrev = change24 ? cur / (1 + change24 / 100) : cur
  const high24 = Math.max(cur, dayPrev) * 1.005
  const low24  = Math.min(cur, dayPrev) * 0.995
  let volDisp = vol.toFixed(2)
  if (vol >= 1e6) volDisp = (vol / 1e6).toFixed(2) + 'M'
  else if (vol >= 1e3) volDisp = (vol / 1e3).toFixed(2) + 'K'
  const quote = pairFromQuery.value.split('/')[1] || 'BTC'
  return [
    { label: t('priceAlert.stat_24h_high'),   value: fmt(high24) },
    { label: t('priceAlert.stat_24h_low'),    value: fmt(low24) },
    { label: t('priceAlert.stat_24h_volume'), value: `${volDisp} ${quote}` },
    { label: t('priceAlert.stat_current'),    value: fmt(cur) },
  ]
})

const alertMethods = computed(() => [
  { id: 'in_app',       name: t('priceAlert.method_in_app'),       icon: si('<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>') },
  { id: 'order',        name: t('priceAlert.method_order'),        icon: si('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>') },
  { id: 'announcement', name: t('priceAlert.method_announcement'), icon: si('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>') },
  { id: 'push',         name: t('priceAlert.method_push'),         icon: si('<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>') },
  { id: 'email',        name: t('priceAlert.method_email'),        icon: si('<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22 6 12 13 2 6"/>') },
  { id: 'sms',          name: t('priceAlert.method_sms'),          icon: si('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>') }
])

// methodDetails 有 enabled 双向绑定, 保留 ref; 名称/描述走 i18n key (模板里用 t(...))
const methodDetails = ref([
  { id: 'in_app', nameKey: 'priceAlert.method_in_app', descKey: 'priceAlert.method_in_app_desc', icon: si('<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>'), enabled: true },
  { id: 'push',   nameKey: 'priceAlert.method_push',   descKey: 'priceAlert.method_push_desc',   icon: si('<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>'), enabled: true },
  { id: 'email',  nameKey: 'priceAlert.method_email',  descKey: 'priceAlert.method_email_desc',  icon: si('<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22 6 12 13 2 6"/>'), enabled: false },
  { id: 'sms',    nameKey: 'priceAlert.method_sms',    descKey: 'priceAlert.method_sms_desc',    icon: si('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'), enabled: false }
])

// 条件 与 调度 都有双向绑定 value, 保留 ref + i18n key 字段
const alertConditions = ref([
  { id: 'price_threshold',   nameKey: 'priceAlert.cond_price_threshold',   descKey: 'priceAlert.cond_price_threshold_desc',   phKey: 'priceAlert.cond_price_threshold_ph',   icon: si('<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>'), value: '5',    unit: '%' },
  { id: 'time_window',       nameKey: 'priceAlert.cond_time_window',       descKey: 'priceAlert.cond_time_window_desc',       phKey: 'priceAlert.cond_time_window_ph',       icon: si('<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>'), value: '24',   unit: '', unitKey: 'priceAlert.unit_hour' },
  { id: 'volume_threshold',  nameKey: 'priceAlert.cond_volume_threshold',  descKey: 'priceAlert.cond_volume_threshold_desc',  phKey: 'priceAlert.cond_volume_threshold_ph',  icon: si('<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>'), value: '1000', unit: 'DEMO' }
])

const frequencyOptions = computed(() => [
  { id: 'once',     name: t('priceAlert.freq_once'),     description: t('priceAlert.freq_once_desc'),     icon: si('<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/>') },
  { id: 'multiple', name: t('priceAlert.freq_multiple'), description: t('priceAlert.freq_multiple_desc'), icon: si('<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>') },
  { id: 'daily',    name: t('priceAlert.freq_daily'),    description: t('priceAlert.freq_daily_desc'),    icon: si('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>') },
  { id: 'weekly',   name: t('priceAlert.freq_weekly'),   description: t('priceAlert.freq_weekly_desc'),   icon: si('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="14" x2="8" y2="14.01"/>') }
])

const selectedFrequency = ref('multiple')

const scheduleOptions = ref([
  { id: 'start_time', nameKey: 'priceAlert.sched_start', descKey: 'priceAlert.sched_start_desc', phKey: 'priceAlert.sched_start_ph', icon: si('<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>'), value: '' },
  { id: 'end_time',   nameKey: 'priceAlert.sched_end',   descKey: 'priceAlert.sched_end_desc',   phKey: 'priceAlert.sched_end_ph',   icon: si('<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 8 14"/>'), value: '' },
  { id: 'timezone',   nameKey: 'priceAlert.sched_tz',    descKey: 'priceAlert.sched_tz_desc',    phKey: 'priceAlert.sched_tz_ph',    icon: si('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2"/>'), value: 'Asia/Shanghai' }
])

// alertExamples: text 走 i18n key + price 参数占位
const alertExamples = computed(() => [
  { id: 1, icon: si('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/>'), textKey: 'priceAlert.example_reach', price: '0.3000' },
  { id: 2, icon: si('<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>'), textKey: 'priceAlert.example_up', price: '0.3200' },
  { id: 3, icon: si('<polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/>'), textKey: 'priceAlert.example_down', price: '0.2800' }
])

// existingAlerts: 需支持 splice 删除, 保留 ref. name/type/statusText 走 nameKey/typeKey/statusKey
// 修 (2026-05-08): 清空假 "已设过" 提醒 + 假搜索建议.
// existingAlerts: 以前硬编码 3 项 "BTC 达 0.35 CNY active" 误导用户以为自己设过提醒. TODO: 接后端 alerts API.
// searchResults: 以前硬编码 4 项仮价. TODO: 接 useTickersStore 实时行情.
// : id 改为 string 真支持 server UUID + 本地 ts 数字 id 混合渲染.
type ExistingAlert = { id: string; icon: string; nameKey: string; price: string; currency: string; typeKey: string; status: string; statusKey: string }
type SearchResult = { id: number; icon: string; name: string; symbol: string; price: string }
const existingAlerts = ref<ExistingAlert[]>([])
const searchResults = ref<SearchResult[]>([])

// 计算属性 (注: 这里参数名 以前 叫 t 与上下文 useT().t 冲突, 重命为 `at`)
const selectedAlertTypeName = computed(() => {
  const at = alertTypes.value.find(x => x.id === selectedAlertType.value)
  return at ? at.name : t('priceAlert.type_price_reach')
})

const selectedAlertMethodsNames = computed(() => {
  return alertMethods.value
    .filter(method => selectedAlertMethods.value.includes(method.id))
    .map(method => method.name)
})

const selectedMethodDetails = computed(() => {
  return methodDetails.value.filter(method => 
    selectedAlertMethods.value.includes(method.id)
  )
})

const canSave = computed(() => {
  return alertPrice.value.trim().length > 0 && 
         parseFloat(alertPrice.value) > 0 &&
         selectedAlertMethods.value.length > 0
})

// 监听器
watch(selectedAlertType, (newType) => {
  // 根据类型显示/隐藏相关选项
  if (newType === 'volatility') {
    showConditions.value = true
  } else {
    showConditions.value = false
  }
})

watch(selectedAlertMethods, (newMethods) => {
  showMethodDetails.value = newMethods.length > 0
})

// 方法
const goBack = () => {
  safeBack(router, 'price-alert')
}

const openSearch = () => {
  showSearchModal.value = true
}

const selectAlertType = (typeId: string) => {
  selectedAlertType.value = typeId
  selectedTypeChip.value = typeId
}

const selectTypeChip = (chipId: string) => {
  selectedTypeChip.value = chipId
  selectedAlertType.value = chipId
}

const setCurrentPrice = () => {
  alertPrice.value = currentMarketPrice.value
}

const focusPriceInput = () => {
  priceInput.value?.focus()
}

const onPriceInput = () => {
}

const toggleCurrencyDropdown = () => {
  showCurrencyDropdown.value = !showCurrencyDropdown.value
}

const selectCurrency = (currency: any) => {
  selectedCurrencyId.value = currency?.id ?? 'cny'
  showCurrencyDropdown.value = false
}

const togglePriceSuggestions = () => {
  showPriceSuggestions.value = !showPriceSuggestions.value
}

const togglePriceHistory = () => {
  showPriceHistory.value = !showPriceHistory.value
}

const applyPriceSuggestion = (suggestion: any) => {
  alertPrice.value = suggestion.price
}

const toggleAlertMethod = (methodId: string) => {
  const index = selectedAlertMethods.value.indexOf(methodId)
  if (index > -1) {
    selectedAlertMethods.value.splice(index, 1)
  } else {
    selectedAlertMethods.value.push(methodId)
  }
}

const onMethodToggle = (method: any) => {
}

const toggleConditions = () => {
  showConditions.value = !showConditions.value
  showConditionsContent.value = showConditions.value
}

const toggleFrequency = () => {
  showFrequency.value = !showFrequency.value
  showFrequencyOptions.value = showFrequency.value
}

const selectFrequency = (frequencyId: string) => {
  selectedFrequency.value = frequencyId
}

const toggleSchedule = () => {
  showSchedule.value = !showSchedule.value
  showScheduleContent.value = showSchedule.value
}

const toggleExample = () => {
  showExample.value = !showExample.value
  showExampleContent.value = showExample.value
}

const toggleExistingAlerts = () => {
  showExistingAlerts.value = !showExistingAlerts.value
  showAlertsList.value = showExistingAlerts.value
}

const editAlert = (alert: any) => {
  // 实际应用中可能加载提醒数据到表单
  alertPrice.value = alert.price
  selectedCurrencyId.value = 'cny'
}

const deleteAlert = async (alert: any) => {
  // 真 : 优先删 server alert (跨设备同步); fallback 本地 store
  const idStr = String(alert.id)
  const addr = walletStore.account?.address || ''

  // 真情况 1: server 同步上的 alert (id 是 UUID, 直接调 DELETE)
  const serverRow = remoteAlerts.value.find(a => a.id === idStr)
  if (serverRow && addr) {
    try {
      await apiDeleteAlert(addr, serverRow.id)
      remoteAlerts.value = remoteAlerts.value.filter(a => a.id !== serverRow.id)
      toast.success('已删 server alert')
      return
    } catch (e: any) {
      toast.error('删 server alert 失败: ' + String(e?.message || e))
      return
    }
  }

  // 真情况 2: 本地 store 上的 alert (id 形如 "{ts}-{rand}", 走旧路径)
  const real = priceAlertStore.alerts.value.find(a => a.id.startsWith(idStr) || String(a.id) === idStr)
  if (real) {
    priceAlertStore.removeAlert(real.id)
  } else {
    const index = existingAlerts.value.findIndex(a => a.id === alert.id)
    if (index > -1) existingAlerts.value.splice(index, 1)
  }
}

const cancelAlert = () => {
  safeBack(router, 'price-alert')
}

const saveAlert = () => {
  if (!canSave.value) return
  showSaveConfirmModal.value = true
}

const closeSaveConfirmModal = () => {
  showSaveConfirmModal.value = false
}

const confirmSaveAlert = async () => {
  showSaveConfirmModal.value = false

  // 真持久化: 真  优先调后端 alerts API (跨设备同步); fallback 本地 store
  // direction 由 currentMarketPrice 与 alertPrice 比较推断
  try {
    const target = parseFloat(alertPrice.value)
    if (!Number.isFinite(target) || target <= 0) {
      throw new Error('目标价格无效')
    }
    const cur = parseFloat(currentMarketPrice.value) || 0
    const direction: 'above' | 'below' = target >= cur ? 'above' : 'below'
    // pair 形如 "DEMO/BTC", store 用左边作 symbol
    const symbol = (pairFromQuery.value || 'BTC').split('/')[0].toUpperCase()

    // 真 : 先尝试 server-side (跨设备同步); 后端不可用就 fallback localStorage
    const addr = walletStore.account?.address || ''
    if (addr) {
      try {
        // 后端要求 price_target_sats (int64 sats), direction up/down
        const sats = Math.round(target * 1e8) // 真 BTC → sats; 真前端 alertPrice 真是 BTC 浮点
        const dir: 'up' | 'down' = direction === 'above' ? 'up' : 'down'
        const row = await createAlert(addr, {
          ticker: symbol,
          price_target_sats: sats,
          direction: dir,
        })
        remoteAlerts.value = [row, ...remoteAlerts.value]
        remoteSyncOk.value = true
      } catch (e) {
        console.warn('[PriceAlert] server-side create failed, fallback localStorage:', e)
        priceAlertStore.addAlert(symbol, target, direction)
      }
    } else {
      // 真未登录: 只走本地 store
      priceAlertStore.addAlert(symbol, target, direction)
    }
    setTimeout(() => {
      showSaveSuccess.value = true
      setTimeout(() => closeSaveSuccess(), 3000)
    }, 200)
  } catch (e: any) {
    toast.error('保存失败: ' + String(e?.message || e))
  }
}

const closeSaveSuccess = () => {
  showSaveSuccess.value = false
  router.push('/trade')
}

const viewAllAlerts = () => {
  showSaveSuccess.value = false
  // 实际应用中可能导航到提醒管理页面
}

const closeSearchModal = () => {
  showSearchModal.value = false
  searchQuery.value = ''
}

// 搜索: 用 useTickersStore 的行情按 base_asset / symbol 模糊匹配, 限 8 条.
const onSearchInput = () => {
  const q = searchQuery.value.trim().toUpperCase()
  if (!q) { searchResults.value = []; return }
  const tks = tickersStore.tickers ?? []
  searchResults.value = tks
    .filter((tk: any) =>
      String(tk.base_asset || '').toUpperCase().includes(q) ||
      String(tk.symbol || '').toUpperCase().includes(q)
    )
    .slice(0, 8)
    .map((tk: any, idx: number): SearchResult => ({
      id: idx,
      icon: si('<circle cx="12" cy="12" r="10"/>'),
      name: String(tk.base_asset || tk.symbol),
      symbol: String(tk.symbol || ''),
      price: String(tk.last_price || '—'),
    }))
}

const selectSearchResult = (result: any) => {
  showSearchModal.value = false
  searchQuery.value = ''
  // 选中后用 router replace pair, 让顶部 currentMarketPrice / unitDisplay 同步
  if (result?.symbol) {
    router.replace({ path: route.path, query: { ...route.query, pair: result.symbol } })
  }
}

// 交互事件处理

const onPriceKeydown = (event: KeyboardEvent) => {
}

onMounted(() => {
  // 根据 route.query.pair 同步 selectedCurrency, 避免下游引用的位置文本不一致
  const id = unitDisplay.value.toLowerCase()
  if (priceCurrencies.value.some(c => c.id === id)) {
    selectedCurrencyId.value = id as 'cny' | 'usd' | 'btc'
  }
  // 启动 tickers 轮询 (refcount 共享; markets/home/asset detail 共用)
  tickersStore.start(30_000)
  // 真填 existingAlerts: 从 priceAlertStore (localStorage) 拉; 用户每次进页面都看到自己设过的
  refreshExistingAlerts()
  // 真 : 真拉 server alerts (跨设备同步), 完成后再 refresh 一次合并显示
  loadRemoteAlerts()
})

watch(() => priceAlertStore.alerts.value, refreshExistingAlerts, { deep: true })
watch(remoteAlerts, refreshExistingAlerts, { deep: true })

function refreshExistingAlerts() {
  // 真合并 server () + 本地 (老 store) 双源 → existingAlerts 渲染列表
  const remote: ExistingAlert[] = remoteAlerts.value.map(r => ({
    id: r.id, // 真 UUID
    icon: si('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/>'),
    nameKey: 'priceAlert.name_custom',
    price: String(r.price_target_sats / 1e8), // 真 sats → BTC 浮点
    currency: 'BTC',
    typeKey: r.direction === 'up' ? 'priceAlert.example_up' : 'priceAlert.example_down',
    status: r.triggered_at ? 'triggered' : 'active',
    statusKey: r.triggered_at ? 'priceAlert.status_triggered' : 'priceAlert.status_active',
  }))
  const local: ExistingAlert[] = priceAlertStore.alerts.value.map(a => ({
    id: a.id, // 真 "{ts}-{rand}" 本地 id
    icon: si('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/>'),
    nameKey: 'priceAlert.name_custom',
    price: String(a.targetPrice),
    currency: 'BTC',
    typeKey: a.direction === 'above' ? 'priceAlert.example_up' : 'priceAlert.example_down',
    status: a.triggered ? 'triggered' : (a.enabled ? 'active' : 'paused'),
    statusKey: a.triggered ? 'priceAlert.status_triggered' : (a.enabled ? 'priceAlert.status_active' : 'priceAlert.status_paused'),
  }))
  // 真 server 优先 (顶部), 本地 fallback (底部); 避免同条 server alert 在 store 也有镜像导致重复
  existingAlerts.value = [...remote, ...local]
}

// 真 : 真页面挂载真拉 server alerts (跨设备同步)
async function loadRemoteAlerts() {
  const addr = walletStore.account?.address || ''
  if (!addr) {
    remoteSyncOk.value = false
    return
  }
  try {
    const r = await listAlerts(addr, 200)
    remoteAlerts.value = r.alerts || []
    remoteSyncOk.value = true
  } catch (e) {
    console.warn('[PriceAlert] loadRemoteAlerts failed (fallback localStorage):', e)
    remoteSyncOk.value = false
  }
  refreshExistingAlerts()
}

// noop handlers (auto-generated)
const onPriceInputFocus = () => {}
const onPriceInputBlur = () => {}
const onConditionInputFocus = (_c: any) => {}
const onScheduleInputFocus = (_s: any) => {}
const onCancelBtnMouseDown = () => {}
const onCancelBtnMouseUp = () => {}
const onSaveBtnMouseDown = () => {}
const onSaveBtnMouseUp = () => {}
const onAlertItemClick = (_a: any) => {}
const onConditionItemClick = (_a: any) => {}
const onExampleItemClick = (_a: any) => {}
const onIntroClick = () => {}
const onMethodItemClick = (_a: any) => {}
const onMethodTitleClick = () => {}
const onPriceNoteClick = () => {}
const onPriceTitleClick = () => {}
const onScheduleItemClick = (_a: any) => {}
const onStatItemClick = (_a: any) => {}
const onTitleClick = () => {}
const onTypeTitleClick = () => {}
</script>

<style scoped>
.price-alert-page {
  /* DEMO 品牌色板 (跳出原蓝调, 对齐 比特币黄主调) */
  --bg: #FAFAFA;        /* 米黄背景 */
  --card: #ffffff;      /* 纯白卡片 (米黄背景上冸出) */
  --soft: #F5F5F5;      /* 浅金黄软底 */
  --line: #F5E8C6;      /* 暖黄分割线 */
  --text: #1A1410;      /* 暖黑 */
  --sub: #9C8270;       /* 暖灰 */
  --blue: #F7931A;      /* 主品牌金黄 (类名保留, 避免改名间接调用 14+ 处) */
  --blue-strong: #C76E0A; /* 深琰珀 (需高对比时用) */
  --green: #16C784;
  --red: #F45B73;
  --amber: #F7931A;     /* 比特币官方橙 */
  
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: var(--bg);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px;
  color: var(--text);
  min-height: 100vh;
  box-sizing: border-box;
}

.phone-container {
  width: 393px;
  min-height: 852px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
  position: relative;
}

/* 状态栏 */
.status-bar {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

/* 顶部标题栏 */
.top-bar {
  padding: 10px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(8px);
}

.back-button {
  font-size: var(--font-size-4xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.back-button:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.back-button:active {
  background-color: rgba(0, 0, 0, 0.1);
}

.title {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  letter-spacing: -0.5px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.title:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.icon-buttons {
  display: flex;
  gap: 14px;
  font-size: var(--font-size-2xl);
}

.icon-btn {
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  transition: all 0.2s;
  user-select: none;
}

.icon-btn:hover {
  background-color: rgba(0, 0, 0, 0.05);
  transform: scale(1.1);
}

.icon-btn:active {
  background-color: rgba(0, 0, 0, 0.1);
  transform: scale(0.95);
}

/* (刪除) intro-card 藍色 Hero 卡 — 与顶栏标题 "价格提醒设置" 重复, 与品牌黄主调冲突 */

/* 卡片通用样式 (紧凑化:  价格提醒页规格) */
.alert-type-card, .price-card, .method-card,
.conditions-card, .frequency-card, .schedule-card,
.example-card, .existing-alerts {
  margin-top: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px 14px;
  width: 100%;
}

.card-title {
  font-size: var(--font-size-md);
  font-weight: 800;
  margin-bottom: 8px;
  cursor: pointer;
  padding: 2px 4px;
  border-radius: 4px;
  transition: background-color 0.2s;
  user-select: none;
}

.card-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.card-action {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--font-size-md);
  color: var(--blue);
  cursor: pointer;
  padding: 6px 12px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.card-action:hover {
  background-color: rgba(247, 147, 26, 0.12);
}

.action-icon {
  font-size: var(--font-size-lg);
  display: inline-flex;
  align-items: center;
}

/* 当前价数值 (跟随 label) */
.action-value {
  font-size: var(--font-size-sm);
  font-weight: 800;
  color: var(--text);
  font-family: 'SF Mono', monospace;
  letter-spacing: -0.2px;
}

/* 币种单位静态显示 (取代原下拉选择器) */
.price-unit {
  font-size: var(--font-size-md);
  font-weight: 800;
  color: var(--text);
  flex-shrink: 0;
  padding-left: 8px;
}

.action-label {
  font-weight: 700;
}

/* 提醒类型 */
.alert-types {
  margin-bottom: 12px;
}

.alert-type {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
  margin-bottom: 4px;
}

.alert-type:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.alert-type.active {
  background: rgba(247, 147, 26, 0.12);
  border: 1px solid var(--blue);
}

.type-icon {
  font-size: var(--font-size-2xl);
  flex: none;
}

.type-info {
  flex: 1;
  min-width: 0;
}

.type-name {
  font-size: var(--font-size-lg);
  font-weight: 800;
}

.type-desc {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-top: 4px;
}

.type-status {
  color: var(--blue);
  font-size: var(--font-size-lg);
  font-weight: 900;
}

/* (刪除) type-chips 底部冗余 chip 选择器 — 与上面的 alert-types 列表重复 */

/* 价格输入 */
.price-input-container {
  margin-bottom: 16px;
}

.price-input {
  min-height: 44px;
  border-radius: 10px;
  background: var(--soft);
  padding: 0 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: text;
  transition: background-color 0.2s;
}

.price-input:hover {
  background: var(--soft);
}

.price-input:focus-within {
  background: var(--soft);
  border: 2px solid var(--blue);
}

.price-input input {
  flex: 1;
  border: none;
  background: transparent;
  font-size: var(--font-size-lg);
  font-weight: 800;
  color: #7b8592;
  outline: none;
  font-family: inherit;
}

.price-input input:focus {
  color: var(--text);
}

.currency-selector {
  position: relative;
  cursor: pointer;
  padding: 8px 12px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.currency-selector:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.selected-currency {
  font-weight: 800;
  color: var(--text);
}

.currency-dropdown {
  position: absolute;
  top: 100%;
  right: 0;
  background: white;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 8px;
  min-width: 120px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  z-index: 100;
}

.currency-option {
  padding: 8px 12px;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: background-color 0.2s;
}

.currency-option:hover {
  background-color: #f8f9fa;
}

.currency-option.selected {
  background-color: #edf3ff;
  color: var(--blue);
}

.currency-symbol {
  font-weight: 800;
}

.currency-name {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.price-info {
  margin-top: 12px;
}

.price-note {
  font-size: var(--font-size-md);
  color: var(--sub);
  line-height: 1.6;
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.price-note:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

/* 价格建议 */
.price-suggestions {
  margin-top: 16px;
}

.suggestions-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.suggestions-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.suggestion-list {
  margin-top: 12px;
  border-top: 1px solid var(--line);
  padding-top: 12px;
}

.suggestion-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.suggestion-item:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.suggestion-label {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.suggestion-price {
  font-size: var(--font-size-md);
  font-weight: 800;
}

.suggestion-change {
  font-size: var(--font-size-sm);
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 4px;
}

.suggestion-change.positive {
  background: rgba(25, 195, 125, 0.1);
  color: #28b86d;
}

.suggestion-change.negative {
  background: rgba(244, 91, 115, 0.1);
  color: #f45b73;
}

/* 价格历史 */
.price-history {
  margin-top: 16px;
}

.history-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.history-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.history-chart {
  margin-top: 12px;
  height: 120px;
  background: var(--soft);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--sub);
}

.history-stats {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.stat-item {
  padding: 12px;
  border-radius: 12px;
  background: #f8f9fa;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.stat-item:hover {
  background: #F5F5F5;
}

.stat-label {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 4px;
}

.stat-value {
  font-size: var(--font-size-lg);
  font-weight: 800;
}

/* 提醒方式 */
.method-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.method-chip {
  min-height: 38px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md);
  font-weight: 800;
  color: #596270;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
  gap: 6px;
}

.method-chip:hover {
  background: var(--soft);
  transform: translateY(-1px);
}

.method-chip.active {
  background: #111;
  color: #fff;
}

.method-icon {
  font-size: var(--font-size-lg);
}

.method-details {
  margin-top: 16px;
  border-top: 1px solid var(--line);
  padding-top: 16px;
}

.method-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
  margin-bottom: 8px;
}

.method-item:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.method-icon {
  font-size: var(--font-size-2xl);
  flex: none;
}

.method-info {
  flex: 1;
}

.method-name {
  font-size: var(--font-size-md);
  font-weight: 800;
}

.method-desc {
  font-size: var(--font-size-sm);
  color: var(--sub);
  margin-top: 4px;
}

.method-toggle {
  flex: none;
}

.switch {
  position: relative;
  display: inline-block;
  width: 50px;
  height: 24px;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: #ccc;
  transition: .4s;
  border-radius: 34px;
}

.slider:before {
  position: absolute;
  content: "";
  height: 16px;
  width: 16px;
  left: 4px;
  bottom: 4px;
  background-color: white;
  transition: .4s;
  border-radius: 50%;
}

input:checked + .slider {
  background-color: var(--blue);
}

input:checked + .slider:before {
  transform: translateX(26px);
}

/* 提醒条件 */
.conditions-content {
  margin-top: 12px;
  border-top: 1px solid var(--line);
  padding-top: 12px;
}

.condition-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
  margin-bottom: 8px;
}

.condition-item:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.condition-icon {
  font-size: var(--font-size-2xl);
  flex: none;
}

.condition-info {
  flex: 1;
}

.condition-name {
  font-size: var(--font-size-md);
  font-weight: 800;
}

.condition-desc {
  font-size: var(--font-size-sm);
  color: var(--sub);
  margin-top: 4px;
}

.condition-control {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.condition-input {
  width: 80px;
  height: 32px;
  padding: 0 8px;
  border: 1px solid var(--line);
  border-radius: 8px;
  font-size: var(--font-size-md);
  font-weight: 800;
  text-align: center;
}

.condition-unit {
  font-size: var(--font-size-sm);
  color: var(--sub);
  min-width: 40px;
}

/* 频率选项 */
.frequency-options {
  margin-top: 12px;
  border-top: 1px solid var(--line);
  padding-top: 12px;
}

.frequency-option {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
  margin-bottom: 8px;
}

.frequency-option:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.frequency-option.active {
  background: rgba(247, 147, 26, 0.1);
  border: 1px solid var(--blue);
}

.frequency-icon {
  font-size: var(--font-size-2xl);
  flex: none;
}

.frequency-info {
  flex: 1;
}

.frequency-name {
  font-size: var(--font-size-md);
  font-weight: 800;
}

.frequency-desc {
  font-size: var(--font-size-sm);
  color: var(--sub);
  margin-top: 4px;
}

.frequency-status {
  color: var(--blue);
  font-size: var(--font-size-xl);
  font-weight: 900;
}

/* 时间安排 */
.schedule-content {
  margin-top: 12px;
  border-top: 1px solid var(--line);
  padding-top: 12px;
}

.schedule-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
  margin-bottom: 8px;
}

.schedule-item:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.schedule-icon {
  font-size: var(--font-size-2xl);
  flex: none;
}

.schedule-info {
  flex: 1;
}

.schedule-name {
  font-size: var(--font-size-md);
  font-weight: 800;
}

.schedule-desc {
  font-size: var(--font-size-sm);
  color: var(--sub);
  margin-top: 4px;
}

.schedule-control {
  flex: none;
}

.schedule-input {
  width: 120px;
  height: 32px;
  padding: 0 8px;
  border: 1px solid var(--line);
  border-radius: 8px;
  font-size: var(--font-size-md);
  font-weight: 800;
}

/* 提醒示例 */
.example-content {
  margin-top: 12px;
  border-top: 1px solid var(--line);
  padding-top: 12px;
}

.example-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
  margin-bottom: 8px;
}

.example-item:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.example-icon {
  font-size: var(--font-size-2xl);
  flex: none;
}

.example-text {
  flex: 1;
  font-size: var(--font-size-md);
  line-height: 1.5;
}

.example-price {
  font-size: var(--font-size-md);
  font-weight: 800;
  color: var(--blue);
  flex: none;
}

/* 现有提醒 */
.alerts-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.alerts-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.alerts-list {
  margin-top: 12px;
  border-top: 1px solid var(--line);
  padding-top: 12px;
}

.alert-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
  margin-bottom: 8px;
}

.alert-item:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.alert-icon {
  font-size: var(--font-size-2xl);
  flex: none;
}

.alert-info {
  flex: 1;
}

.alert-name {
  font-size: var(--font-size-md);
  font-weight: 800;
}

.alert-details {
  display: flex;
  gap: 12px;
  margin-top: 4px;
  font-size: var(--font-size-sm);
}

.alert-price {
  color: var(--text);
  font-weight: 700;
}

.alert-type {
  color: var(--sub);
}

.alert-status {
  padding: 1px 4px;
  border-radius: 4px;
  font-size: var(--font-size-xs);
  font-weight: 800;
}

.alert-status.active {
  background: rgba(25, 195, 125, 0.1);
  color: #28b86d;
}

.alert-status.pending {
  background: rgba(255, 176, 32, 0.1);
  color: #cc8b11;
}

.alert-status.triggered {
  background: rgba(244, 91, 115, 0.1);
  color: #f45b73;
}

.alert-actions {
  display: flex;
  gap: 8px;
}

.alert-action {
  font-size: var(--font-size-lg);
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  transition: background-color 0.2s;
}

.alert-action:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

/* 底部操作栏 */
.bottom-actions {
  position: fixed;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  width: 393px;
  padding: 0 16px 18px;
  background: #fff;
  border-top: 1px solid var(--line);
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: 12px;
  align-items: center;
}

.cancel-btn, .save-btn {
  height: 44px;
  border: none;
  border-radius: 10px;
  font-size: var(--font-size-md);
  font-weight: 800;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.cancel-btn:hover, .save-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.cancel-btn:active, .save-btn:active {
  transform: translateY(0);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

.cancel-btn {
  background: var(--soft);
  color: #333;
}

.save-btn {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1A1410;
  box-shadow: 0 2px 8px rgba(247, 147, 26, 0.18);
}

.save-btn:hover {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
}

.save-btn.disabled {
  background: #ccc;
  cursor: not-allowed;
  opacity: 0.6;
}

.save-btn.disabled:hover {
  transform: none;
  box-shadow: none;
}

/* 模态框样式 */
.save-confirm-modal, .search-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(4px);
}

.modal-content {
  background: white;
  border-radius: 24px;
  padding: 24px;
  width: 320px;
  max-height: 80vh;
  overflow-y: auto;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.modal-title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
}

.modal-close {
  font-size: var(--font-size-4xl);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.modal-close:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.confirm-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}

.confirm-label {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.confirm-value {
  font-size: var(--font-size-md);
  font-weight: 800;
}

.confirm-warning {
  margin-top: 16px;
  background: #fff7f8;
  border: 1px solid #f7d6dd;
  border-radius: 12px;
  padding: 12px;
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.warning-icon {
  font-size: var(--font-size-lg);
  flex: none;
}

.warning-text {
  font-size: var(--font-size-md);
  color: #6d7481;
  line-height: 1.5;
  flex: 1;
}

.modal-actions {
  display: flex;
  gap: 12px;
  margin-top: 20px;
}

.modal-btn {
  flex: 1;
  height: 48px;
  border: none;
  border-radius: 12px;
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.modal-btn.cancel {
  background: var(--soft);
  color: var(--text);
}

.modal-btn.confirm {
  background: var(--blue);
  color: white;
}

/* 保存成功提示 */
.save-success {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  z-index: 2000;
  backdrop-filter: blur(8px);
}

.success-content {
  background: white;
  border-radius: 24px;
  padding: 30px;
  width: 320px;
  text-align: center;
}

.success-icon {
  font-size: var(--font-size-4xl);
  margin-bottom: 16px;
}

.success-title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
  margin-bottom: 8px;
}

.success-message {
  font-size: var(--font-size-lg);
  color: var(--sub);
  margin-bottom: 24px;
  line-height: 1.6;
}

.success-actions {
  display: flex;
  gap: 12px;
}

.success-btn {
  flex: 1;
  height: 48px;
  border: none;
  border-radius: 12px;
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.success-btn:first-child {
  background: var(--soft);
  color: var(--text);
}

.success-btn:last-child {
  background: var(--blue);
  color: white;
}

.success-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

/* 搜索模态框 */
.search-input {
  margin-bottom: 20px;
}

.search-input input {
  width: 100%;
  height: 48px;
  padding: 0 16px;
  border: 1px solid var(--line);
  border-radius: 12px;
  font-size: var(--font-size-lg);
  font-weight: 800;
  background: #f8f9fa;
}

.search-input input:focus {
  outline: none;
  border-color: var(--blue);
  background: white;
}

.search-results {
  max-height: 300px;
  overflow-y: auto;
}

.result-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
  margin-bottom: 8px;
}

.result-item:hover {
  background-color: #f8f9fa;
}

.result-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-lg);
  font-weight: 900;
  flex: none;
}

.result-info {
  flex: 1;
}

.result-name {
  font-size: var(--font-size-md);
  font-weight: 800;
}

.result-symbol {
  font-size: var(--font-size-sm);
  color: var(--sub);
  margin-top: 4px;
}

.result-price {
  font-size: var(--font-size-md);
  font-weight: 800;
  color: var(--blue);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .phone-container {
    width: 100%;
    min-height: auto;
    border-radius: 0;
  }
  
  .bottom-actions {
    width: 100%;
    border-radius: 0;
  }
  
  .type-chips, .method-chips {
    gap: 8px;
  }
  
  .type-chip, .method-chip {
    min-height: 32px;
    padding: 0 10px;
    font-size: var(--font-size-sm);
  }
  
  .history-stats {
    grid-template-columns: 1fr;
  }
  
  .modal-content {
    width: 90%;
    margin: 0 auto;
  }
}
</style>