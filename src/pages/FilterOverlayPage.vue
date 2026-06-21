<template>
  <div class="scope-filter_overlay_static_v1">
    <div class="phone">

      <div class="mock-bg">
        <div class="mock-line w1"></div>
        <div class="mock-line w2"></div>
        <div class="mock-line w3"></div>
        <div class="mock-line w2"></div>
        <div class="mock-line w3"></div>
        <div class="mock-line w2"></div>
      </div>

      <!-- 遮罩层，点击可关闭 -->
      <div class="overlay" 
           @click="closeOverlay"></div>

      <!-- 底部筛选面板 -->
      <div class="sheet" 
           @click.stop>
        <!-- 拖动指示器 -->
        <div class="drag" 
             @click="toggleSheet"></div>

        <!-- 标题栏 -->
        <div class="topbar">
          <div class="title" 
               @click="onTitleClick">{{ t('filter.sheet_title') }}</div>
          <div class="reset" 
               @click="resetFilters">{{ t('common.reset') }}</div>
        </div>

        <!-- 方向筛选 -->
        <div class="group">
          <div class="group-title" 
               @click="onDirectionTitleClick">{{ t('common.direction') }}</div>
          <div class="chips">
            <div class="chip" 
                 v-for="direction in directionOptions" 
                 :key="direction.value"
                 :class="{ active: selectedDirection === direction.value }"
                 @click="selectDirection(direction.value)">
              {{ direction.label }}
            </div>
          </div>
        </div>

        <!-- 市场分类 -->
        <div class="group">
          <div class="group-title" 
               @click="onMarketTitleClick">{{ t('filter.group_market') }}</div>
          <div class="chips">
            <div class="chip" 
                 v-for="market in marketOptions" 
                 :key="market.value"
                 :class="{ active: selectedMarket === market.value }"
                 @click="selectMarket(market.value)">
              {{ market.label }}
            </div>
          </div>
        </div>

        <!-- 时间范围 -->
        <div class="group">
          <div class="group-title" 
               @click="onTimeTitleClick">{{ t('order.time_range') }}</div>
          <div class="chips" style="margin-bottom:12px;">
            <div class="chip" 
                 v-for="time in timeRangeOptions" 
                 :key="time.value"
                 :class="{ active: selectedTimeRange === time.value }"
                 @click="selectTimeRange(time.value)">
              {{ time.label }}
            </div>
          </div>
          <div class="range" v-if="selectedTimeRange === 'custom'">
            <div class="range-box" 
                 @click="openStartTimePicker">{{ startTimeDisplay }}</div>
            <div class="dash" 
                 @click="onDashClick">—</div>
            <div class="range-box" 
                 @click="openEndTimePicker">{{ endTimeDisplay }}</div>
          </div>
        </div>

        <!-- 更多条件 -->
        <div class="group">
          <div class="group-title" 
               @click="onConditionsTitleClick">{{ t('filter.group_more') }}</div>
          <div class="switch-list">
            <div class="switch-row" 
                 v-for="condition in conditionOptions" 
                 :key="condition.id"
                 @click="toggleCondition(condition.id)">
              <div>
                <div class="switch-name">{{ condition.name }}</div>
                <div class="switch-sub">{{ condition.description }}</div>
              </div>
              <div class="switch" 
                   :class="{ on: condition.enabled }"
                   @click.stop="toggleConditionSwitch(condition.id)">
                <div class="switch-handle"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- 底部操作按钮 -->
        <div class="bottom">
          <button class="btn light" 
                  @click="cancelFilters"
                  @mousedown="onCancelBtnMouseDown"
                  @mouseup="onCancelBtnMouseUp">{{ t('common.cancel') }}</button>
          <button class="btn primary" 
                  @click="applyFilters"
                  @mousedown="onApplyBtnMouseDown"
                  @mouseup="onApplyBtnMouseUp">{{ t('filter.btn_apply') }}</button>
        </div>
      </div>

      <!-- 时间选择器模态框 -->
      <div class="time-picker-modal" v-if="showTimePicker" @click="closeTimePicker">
        <div class="modal-content" @click.stop>
          <div class="modal-header">
            <div class="modal-title">{{ timePickerTitle }}</div>
            <div class="modal-close" @click="closeTimePicker">×</div>
          </div>
          <div class="time-picker">
            <div class="time-section">
              <div class="time-label">{{ t('filter.date_label') }}</div>
              <div class="date-display">{{ selectedDate }}</div>
            </div>
            <div class="time-section">
              <div class="time-label">{{ t('common.time') }}</div>
              <div class="time-inputs">
                <input type="text" inputmode="decimal" min="0" max="23" v-model="selectedHour" class="time-input" :placeholder="t('filter.hour_placeholder')">
                <span class="time-colon">:</span>
                <input type="text" inputmode="decimal" min="0" max="59" v-model="selectedMinute" class="time-input" :placeholder="t('filter.minute_placeholder')">
              </div>
            </div>
          </div>
          <div class="modal-actions">
            <button class="modal-btn cancel" @click="closeTimePicker">{{ t('common.cancel') }}</button>
            <button class="modal-btn confirm" @click="confirmTimeSelection">{{ t('common.confirm_ok') }}</button>
          </div>
        </div>
      </div>

      <!-- 筛选应用成功提示 -->
      <div class="filter-success" v-if="showFilterSuccess">
        <div class="success-content">
          <div class="success-icon">✅</div>
          <div class="success-title">{{ t('filter.success_title') }}</div>
          <div class="success-message">{{ t('filter.success_message', { n: activeFilterCount }) }}</div>
          <div class="success-actions">
            <button class="success-btn" @click="viewResults">{{ t('filter.btn_view_results') }}</button>
            <button class="success-btn" @click="closeFilterSuccess">{{ t('common.done') }}</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useT } from '@/i18n'

const { t } = useT()






const router = useRouter()
const route = useRoute()

// 响应式状态
const selectedDirection = ref('all')
const selectedMarket = ref('all')
const selectedTimeRange = ref('7days')
const showTimePicker = ref(false)
const timePickerMode = ref<'start' | 'end'>('start')
const startTimeDisplay = ref<string>(t('filter.start_time_placeholder'))
const endTimeDisplay = ref<string>(t('filter.end_time_placeholder'))
const selectedHour = ref('')
const selectedMinute = ref('')
// 默认今天 (YYYY-MM-DD), 不再硬编码 2026-04-18 死值.
const selectedDate = ref(new Date().toISOString().slice(0, 10))
const showFilterSuccess = ref(false)

// 条件开关状态 (enabled 单独用 ref, 文案通过 computed 注入)
const conditionEnabled = ref<Record<number, boolean>>({ 1: true, 2: false, 3: false })
const conditionOptions = computed(() => [
  { id: 1, name: t('filter.cond_only_wallet_name'), description: t('filter.cond_only_wallet_desc'), enabled: conditionEnabled.value[1] ?? false },
  { id: 2, name: t('filter.cond_only_pending_name'), description: t('filter.cond_only_pending_desc'), enabled: conditionEnabled.value[2] ?? false },
  { id: 3, name: t('filter.cond_hide_dust_name'), description: t('filter.cond_hide_dust_desc'), enabled: conditionEnabled.value[3] ?? false },
])

// 数据选项 (locale-reactive)
const directionOptions = computed(() => [
  { value: 'all', label: t('filter.dir_all'), description: t('filter.dir_all_desc') },
  { value: 'buy', label: t('filter.dir_buy'), description: t('filter.dir_buy_desc') },
  { value: 'sell', label: t('filter.dir_sell'), description: t('filter.dir_sell_desc') },
])

const marketOptions = computed(() => [
  { value: 'all', label: t('filter.dir_all'), description: t('filter.market_all_desc') },
  { value: 'inscription', label: t('filter.market_inscription'), description: t('filter.market_inscription_desc') },
  { value: 'rune', label: t('filter.market_rune'), description: t('filter.market_rune_desc') },
  { value: 'dex', label: 'DEMO', description: t('filter.market_dex_desc') },
  { value: 'ordi', label: 'ORDI', description: t('filter.market_ordi_desc') },
])

const timeRangeOptions = computed(() => [
  { value: '7days', label: t('filter.tr_7days'), description: t('filter.tr_7days_desc') },
  { value: '30days', label: t('filter.tr_30days'), description: t('filter.tr_30days_desc') },
  { value: 'custom', label: t('filter.tr_custom'), description: t('filter.tr_custom_desc') },
])

// 计算属性
const timePickerTitle = computed(() => {
  return timePickerMode.value === 'start' ? t('filter.picker_start_title') : t('filter.picker_end_title')
})

const activeFilterCount = computed(() => {
  let count = 0
  
  // 方向筛选
  if (selectedDirection.value !== 'all') count++
  
  // 市场分类筛选
  if (selectedMarket.value !== 'all') count++
  
  // 时间范围筛选
  if (selectedTimeRange.value !== '7days') count++
  
  // 条件开关
  conditionOptions.value.forEach(condition => {
    if (condition.enabled) count++
  })
  
  return count
})

const currentDirectionLabel = computed(() => {
  const direction = directionOptions.value.find(d => d.value === selectedDirection.value)
  return direction ? direction.label : t('filter.dir_all')
})

const currentMarketLabel = computed(() => {
  const market = marketOptions.value.find(m => m.value === selectedMarket.value)
  return market ? market.label : t('filter.dir_all')
})

const currentTimeRangeLabel = computed(() => {
  const time = timeRangeOptions.value.find(tr => tr.value === selectedTimeRange.value)
  return time ? time.label : t('filter.tr_7days')
})

// 监听器
watch(selectedTimeRange, (newRange) => {
  if (newRange !== 'custom') {
    // 重置自定义时间显示
    startTimeDisplay.value = t('filter.start_time_placeholder')
    endTimeDisplay.value = t('filter.end_time_placeholder')
  }
})

watch(conditionOptions, (_newConditions) => {
  // conditions changed
}, { deep: true })

// 方法
const closeOverlay = () => {
  safeBack(router, route.name as string)
}

const toggleSheet = () => {
  // 实际应用中可能用于收起/展开面板
}

const resetFilters = () => {
  selectedDirection.value = 'all'
  selectedMarket.value = 'all'
  selectedTimeRange.value = '7days'
  startTimeDisplay.value = t('filter.start_time_placeholder')
  endTimeDisplay.value = t('filter.end_time_placeholder')
  // 仅第一个条件默认启用
  conditionEnabled.value = { 1: true, 2: false, 3: false }
}

const selectDirection = (directionValue: string) => {
  selectedDirection.value = directionValue
}

const selectMarket = (marketValue: string) => {
  selectedMarket.value = marketValue
}

const selectTimeRange = (timeValue: string) => {
  selectedTimeRange.value = timeValue
}

const openStartTimePicker = () => {
  if (selectedTimeRange.value !== 'custom') return
  
  timePickerMode.value = 'start'
  showTimePicker.value = true
}

const openEndTimePicker = () => {
  if (selectedTimeRange.value !== 'custom') return
  
  timePickerMode.value = 'end'
  showTimePicker.value = true
}

const closeTimePicker = () => {
  showTimePicker.value = false
  selectedHour.value = ''
  selectedMinute.value = ''
}

const confirmTimeSelection = () => {
  if (selectedHour.value && selectedMinute.value) {
    const timeStr = `${selectedHour.value.padStart(2, '0')}:${selectedMinute.value.padStart(2, '0')}`
    
    if (timePickerMode.value === 'start') {
      startTimeDisplay.value = `${selectedDate.value} ${timeStr}`
    } else {
      endTimeDisplay.value = `${selectedDate.value} ${timeStr}`
    }
  }
  
  closeTimePicker()
}

const toggleCondition = (conditionId: number) => {
  // 实际应用中可能展开更多设置
}

const toggleConditionSwitch = (conditionId: number) => {
  // 切换 conditionEnabled (computed 会自动 reflect)
  conditionEnabled.value = {
    ...conditionEnabled.value,
    [conditionId]: !(conditionEnabled.value[conditionId] ?? false),
  }
}

const cancelFilters = () => {
  safeBack(router, route.name as string)
}

const applyFilters = () => {
  // 真应用: 把筛选条件写入 sessionStorage, caller 页 (Orders/Search) 在
  // onActivated 时读取并刷新数据. key 包含 caller 来源以避免互串.
  try {
    const payload = {
      direction: selectedDirection.value,
      market: selectedMarket.value,
      timeRange: selectedTimeRange.value,
      startTime: startTimeDisplay.value,
      endTime: endTimeDisplay.value,
      conditions: conditionEnabled.value,
      ts: Date.now(),
    }
    sessionStorage.setItem('dex_filter_overlay_v1', JSON.stringify(payload))
  } catch (e) {
    console.warn('[filter] persist failed:', e)
  }
  showFilterSuccess.value = true
  setTimeout(() => closeFilterSuccess(), 1500)
}

const viewResults = () => {
  showFilterSuccess.value = false
  // 实际应用中可能导航到筛选后的结果页面
  safeBack(router, route.name as string)
}

const closeFilterSuccess = () => {
  showFilterSuccess.value = false
  safeBack(router, route.name as string)
}

// 交互事件处理

// noop handlers (auto-generated)
const onConditionsTitleClick = () => {}
const onDashClick = () => {}
const onDirectionTitleClick = () => {}
const onMarketTitleClick = () => {}
const onTimeTitleClick = () => {}
const onTitleClick = () => {}
</script>

<style scoped>
.scope-filter_overlay_static_v1 {
  --bg: #dfe4eb;
  --sheet: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --blue: #F7931A;
}

.scope-filter_overlay_static_v1 * {
  box-sizing: border-box;
}

.scope-filter_overlay_static_v1 {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: var(--bg);
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-filter_overlay_static_v1 .phone {
  width: 393px; /* 标准容器宽度 */
  min-height: 852px; /* 标准容器高度 */
  border-radius: 26px;
  overflow: hidden;
  position: relative;
  background: linear-gradient(180deg, #F5F5F5 0%, #eef1f5 100%);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.scope-filter_overlay_static_v1 .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
  color: #111;
}

.scope-filter_overlay_static_v1 .mock-bg {
  padding: 10px 16px;
  color: #aab1bc;
}

.scope-filter_overlay_static_v1 .mock-line {
  height: 22px;
  background: #e9edf2;
  border-radius: 10px;
  margin-top: 14px;
}

.scope-filter_overlay_static_v1 .mock-line.w1 {
  width: 48%;
}

.scope-filter_overlay_static_v1 .mock-line.w2 {
  width: 100%;
}

.scope-filter_overlay_static_v1 .mock-line.w3 {
  width: 82%;
}

.scope-filter_overlay_static_v1 .overlay {
  position: absolute;
  inset: 0;
  background: rgba(12, 18, 28, 0.18);
  cursor: pointer;
  user-select: none;
}

.scope-filter_overlay_static_v1 .overlay:hover {
  background: rgba(12, 18, 28, 0.22);
}

.scope-filter_overlay_static_v1 .sheet {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--sheet);
  border-top-left-radius: 28px;
  border-top-right-radius: 28px;
  padding: 14px 18px 96px;
  box-shadow: 0 -16px 40px rgba(0, 0, 0, 0.12);
  user-select: none;
}

.scope-filter_overlay_static_v1 .drag {
  width: 42px;
  height: 5px;
  border-radius: 999px;
  background: #dde2ea;
  margin: 0 auto 14px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.scope-filter_overlay_static_v1 .drag:hover {
  background: #c8ced9;
}

.scope-filter_overlay_static_v1 .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.scope-filter_overlay_static_v1 .title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
  letter-spacing: -0.4px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background-color 0.2s;
}

.scope-filter_overlay_static_v1 .title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.scope-filter_overlay_static_v1 .reset {
  font-size: var(--font-size-md);
  font-weight: 800;
  color: #6a7482;
  cursor: pointer;
  padding: 6px 10px;
  border-radius: 8px;
  transition: background-color 0.2s;
}

.scope-filter_overlay_static_v1 .reset:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.scope-filter_overlay_static_v1 .group {
  margin-top: 22px;
}

.scope-filter_overlay_static_v1 .group-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  margin-bottom: 12px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background-color 0.2s;
}

.scope-filter_overlay_static_v1 .group-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.scope-filter_overlay_static_v1 .chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.scope-filter_overlay_static_v1 .chip {
  min-height: 40px;
  padding: 0 16px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md);
  font-weight: 800;
  color: #566070;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.scope-filter_overlay_static_v1 .chip:hover {
  background: #e8ecf1;
  transform: translateY(-1px);
}

.scope-filter_overlay_static_v1 .chip.active {
  background: #111;
  color: #fff;
}

.scope-filter_overlay_static_v1 .range {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 10px;
  align-items: center;
}

.scope-filter_overlay_static_v1 .range-box {
  height: 52px;
  border-radius: 16px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-lg);
  font-weight: 800;
  color: #727b88;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-filter_overlay_static_v1 .range-box:hover {
  background: #e8ecf1;
}

.scope-filter_overlay_static_v1 .dash {
  font-size: var(--font-size-xl);
  color: #98a0ac;
  font-weight: 800;
  cursor: pointer;
  padding: 8px;
  border-radius: 6px;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-filter_overlay_static_v1 .dash:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.scope-filter_overlay_static_v1 .switch-list {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 18px;
  overflow: hidden;
}

.scope-filter_overlay_static_v1 .switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 16px 16px;
  border-top: 1px solid #F5F5F5;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-filter_overlay_static_v1 .switch-row:first-child {
  border-top: none;
}

.scope-filter_overlay_static_v1 .switch-row:hover {
  background-color: #fafbfd;
}

.scope-filter_overlay_static_v1 .switch-name {
  font-size: var(--font-size-lg);
  font-weight: 800;
}

.scope-filter_overlay_static_v1 .switch-sub {
  margin-top: 5px;
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-filter_overlay_static_v1 .switch {
  width: 50px;
  height: 30px;
  border-radius: 999px;
  background: #d8dee7;
  position: relative;
  flex: none;
  cursor: pointer;
  transition: background-color 0.3s;
  user-select: none;
}

.scope-filter_overlay_static_v1 .switch.on {
  background: #F7931A;
}

.scope-filter_overlay_static_v1 .switch-handle {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
  transition: left 0.3s;
}

.scope-filter_overlay_static_v1 .switch.on .switch-handle {
  left: 23px;
}

.scope-filter_overlay_static_v1 .bottom {
  position: absolute;
  left: 18px;
  right: 18px;
  bottom: 18px;
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: 10px;
}

.scope-filter_overlay_static_v1 .btn {
  height: 56px;
  border: none;
  border-radius: 18px;
  font-size: var(--font-size-xl);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.scope-filter_overlay_static_v1 .btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.scope-filter_overlay_static_v1 .btn:active {
  transform: translateY(0);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

.scope-filter_overlay_static_v1 .btn.light {
  background: var(--soft);
  color: #333;
}

.scope-filter_overlay_static_v1 .btn.primary {
  background: var(--blue);
  color: #fff;
}

/* 时间选择器模态框 */
.scope-filter_overlay_static_v1 .time-picker-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10110; /* 提升z-index防止重叠 */
  backdrop-filter: blur(4px);
}

.scope-filter_overlay_static_v1 .modal-content {
  background: white;
  border-radius: 24px;
  padding: 24px;
  width: 320px;
  max-height: 80vh;
  overflow-y: auto;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.scope-filter_overlay_static_v1 .modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.scope-filter_overlay_static_v1 .modal-title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
}

.scope-filter_overlay_static_v1 .modal-close {
  font-size: var(--font-size-4xl);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-filter_overlay_static_v1 .modal-close:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.scope-filter_overlay_static_v1 .time-picker {
  margin-bottom: 20px;
}

.scope-filter_overlay_static_v1 .time-section {
  margin-bottom: 16px;
}

.scope-filter_overlay_static_v1 .time-label {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 8px;
}

.scope-filter_overlay_static_v1 .date-display {
  font-size: var(--font-size-lg);
  font-weight: 800;
  padding: 12px;
  background: #f8f9fa;
  border-radius: 12px;
  text-align: center;
}

.scope-filter_overlay_static_v1 .time-inputs {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.scope-filter_overlay_static_v1 .time-input {
  width: 80px;
  height: 48px;
  padding: 0 12px;
  border: 1px solid #e1e5eb;
  border-radius: 12px;
  font-size: var(--font-size-lg);
  font-weight: 800;
  text-align: center;
}

.scope-filter_overlay_static_v1 .time-input:focus {
  outline: none;
  border-color: #F7931A;
}

.scope-filter_overlay_static_v1 .time-colon {
  font-size: var(--font-size-2xl);
  font-weight: 800;
  color: #333;
}

.scope-filter_overlay_static_v1 .modal-actions {
  display: flex;
  gap: 12px;
  margin-top: 20px;
}

.scope-filter_overlay_static_v1 .modal-btn {
  flex: 1;
  height: 48px;
  border: none;
  border-radius: 12px;
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-filter_overlay_static_v1 .modal-btn.cancel {
  background: var(--soft);
  color: var(--text);
}

.scope-filter_overlay_static_v1 .modal-btn.confirm {
  background: var(--blue);
  color: white;
}

/* 筛选成功提示 */
.scope-filter_overlay_static_v1 .filter-success {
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
  z-index: 10120; /* 提升z-index防止重叠 */
  backdrop-filter: blur(8px);
}

.scope-filter_overlay_static_v1 .success-content {
  background: white;
  border-radius: 24px;
  padding: 30px;
  width: 320px;
  text-align: center;
}

.scope-filter_overlay_static_v1 .success-icon {
  font-size: var(--font-size-4xl);
  margin-bottom: 16px;
}

.scope-filter_overlay_static_v1 .success-title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
  margin-bottom: 8px;
}

.scope-filter_overlay_static_v1 .success-message {
  font-size: var(--font-size-lg);
  color: var(--sub);
  margin-bottom: 24px;
  line-height: 1.6;
}

.scope-filter_overlay_static_v1 .success-actions {
  display: flex;
  gap: 12px;
}

.scope-filter_overlay_static_v1 .success-btn {
  flex: 1;
  height: 48px;
  border: none;
  border-radius: 12px;
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-filter_overlay_static_v1 .success-btn:first-child {
  background: var(--soft);
  color: var(--text);
}

.scope-filter_overlay_static_v1 .success-btn:last-child {
  background: var(--blue);
  color: white;
}

.scope-filter_overlay_static_v1 .success-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .scope-filter_overlay_static_v1 .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-filter_overlay_static_v1 .sheet {
    border-radius: 0;
    padding-bottom: 120px; /* 增加底部空间 */
  }
  
  .scope-filter_overlay_static_v1 .bottom {
    left: 16px;
    right: 16px;
  }
  
  .scope-filter_overlay_static_v1 .chips {
    gap: 8px;
  }
  
  .scope-filter_overlay_static_v1 .chip {
    min-height: 36px;
    padding: 0 12px;
    font-size: var(--font-size-md);
  }
  
  .modal-content {
    width: 90%;
    margin: 0 auto;
  }
  
  .success-content {
    width: 90%;
  }
}
</style>