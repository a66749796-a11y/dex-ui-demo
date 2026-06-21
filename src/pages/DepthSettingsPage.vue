<template>
  <div class="scope-depth_settings_static_v1">
    <div class="phone">

      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" 
                 @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title" 
                 @click="onTitleClick">{{ t('depthSettings.page_title') }}</div>
          </div>
          <div class="top-icons">
            <span class="search-icon" 
                  @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          </div>
        </div>

        <!-- 介绍区域 -->
        <div class="intro" 
             @click="onIntroClick">
          <div class="label">{{ t('depthSettings.intro_label') }}</div>
          <div class="big">{{ t('depthSettings.intro_big') }}</div>
          <div class="sub">{{ t('depthSettings.intro_sub') }}</div>
        </div>

        <!-- 档位设置卡片 -->
        <div class="card">
          <div class="card-title" 
               @click="onGearTitleClick">{{ t('depthSettings.card_gear') }}</div>
          <div class="chips">
            <div class="chip" 
                 v-for="gear in gearOptions" 
                 :key="gear.value"
                 :class="{ active: selectedGear === gear.value }"
                 @click="selectGear(gear.value)">
              {{ gear.label }}
            </div>
          </div>
        </div>

        <!-- 显示模式设置卡片 -->
        <div class="card">
          <div class="card-title" 
               @click="onDisplayModeTitleClick">{{ t('depthSettings.card_display_mode') }}</div>
          <div class="chips">
            <div class="chip" 
                 v-for="mode in displayModes" 
                 :key="mode.value"
                 :class="{ active: selectedDisplayMode === mode.value }"
                 @click="selectDisplayMode(mode.value)">
              {{ mode.label }}
            </div>
          </div>
        </div>

        <!-- 价格精度设置卡片 -->
        <div class="card">
          <div class="card-title" 
               @click="onPrecisionTitleClick">{{ t('depthSettings.card_precision') }}</div>
          <div class="chips">
            <div class="chip" 
                 v-for="precision in precisionOptions" 
                 :key="precision.value"
                 :class="{ active: selectedPrecision === precision.value }"
                 @click="selectPrecision(precision.value)">
              {{ precision.label }}
            </div>
          </div>
        </div>

        <!-- 高级设置卡片 (展开收起) -->
        <div class="card advanced-card" v-if="showAdvancedSettings">
          <div class="card-title" 
               @click="toggleAdvancedSettings">{{ t('depthSettings.card_advanced') }}</div>
          <div class="advanced-content" v-if="showAdvancedContent">
            <div class="subhead">{{ t('depthSettings.sub_price_level') }}</div>
            <div class="chips" style="margin-bottom: 16px;">
              <div class="chip" 
                   v-for="level in priceLevelOptions" 
                   :key="level.value"
                   :class="{ active: selectedPriceLevel === level.value }"
                   @click="selectPriceLevel(level.value)">
                {{ level.label }}
              </div>
            </div>

            <div class="subhead">{{ t('depthSettings.sub_color_scheme') }}</div>
            <div class="chips">
              <div class="chip" 
                   v-for="scheme in colorSchemes" 
                   :key="scheme.value"
                   :class="{ active: selectedColorScheme === scheme.value }"
                   @click="selectColorScheme(scheme.value)">
                {{ scheme.label }}
              </div>
            </div>

            <div class="switch-row">
              <div class="switch-info">
                <div class="switch-name">{{ t('depthSettings.switch_depth_ratio') }}</div>
                <div class="switch-sub">{{ t('depthSettings.switch_depth_ratio_desc') }}</div>
              </div>
              <div class="switch-toggle" 
                   :class="{ on: showDepthRatio }"
                   @click="toggleDepthRatio">
                <div class="switch-handle"></div>
              </div>
            </div>

            <div class="switch-row">
              <div class="switch-info">
                <div class="switch-name">{{ t('depthSettings.switch_best_price') }}</div>
                <div class="switch-sub">{{ t('depthSettings.switch_best_price_desc') }}</div>
              </div>
              <div class="switch-toggle" 
                   :class="{ on: highlightBestPrice }"
                   @click="toggleBestPriceHighlight">
                <div class="switch-handle"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- 高级设置展开按钮 -->
        <div class="advanced-toggle" 
             @click="toggleAdvancedSettings">
          <div class="toggle-label">{{ showAdvancedSettings ? t('depthSettings.toggle_collapse') : t('depthSettings.toggle_expand') }}</div>
          <div class="toggle-icon">{{ showAdvancedSettings ? '▲' : '▼' }}</div>
        </div>

        <!-- 提示信息 -->
        <div class="tips" 
             @click="onTipsClick">
          <div class="tips-title">{{ t('common.info') }}</div>
          <div class="tips-content">
            {{ t('depthSettings.tip_l1') }}<br>
            {{ t('depthSettings.tip_l2') }}<br>
            {{ t('depthSettings.tip_l3') }}
          </div>
        </div>

        <!-- 警告信息 -->
        <div class="warnbox" v-if="showWarning" 
             @click="onWarningClick">
          <div class="warning-icon">⚠️</div>
          <div class="warning-text">
            {{ t('depthSettings.warn_text') }}
          </div>
        </div>

        <!-- 底部操作栏 -->
        <div class="bottom">
          <button class="btn light" 
                  @click="resetToDefaults"
                  @mousedown="onResetBtnMouseDown"
                  @mouseup="onResetBtnMouseUp">{{ t('alert.restore_default') }}</button>
          <button class="btn primary" 
                  @click="saveSettings"
                  @mousedown="onSaveBtnMouseDown"
                  @mouseup="onSaveBtnMouseUp">{{ t('alert.confirm_save') }}</button>
        </div>

        <!-- 保存成功提示 -->
        <div class="save-success" v-if="showSaveSuccess">
          <div class="success-content">
            <div class="success-icon">✅</div>
            <div class="success-title">{{ t('depthSettings.success_title') }}</div>
            <div class="success-message">{{ t('depthSettings.success_message') }}</div>
            <div class="success-actions">
              <button class="success-btn" @click="viewTradePage">{{ t('depthSettings.btn_view_trade') }}</button>
              <button class="success-btn" @click="closeSaveSuccess">{{ t('common.done') }}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '@/utils/navigation'
import { useT } from '@/i18n'

// localStorage 持久化 (key: dex_depth_settings_v1)
const DEPTH_STORAGE_KEY = 'dex_depth_settings_v1'
type DepthSettings = {
  gear: string; displayMode: string; precision: string
  priceLevel: string; colorScheme: string
  depthRatio: boolean; highlightBestPrice: boolean
}
function loadDepthSettings(): Partial<DepthSettings> {
  try {
    const raw = localStorage.getItem(DEPTH_STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch { return {} }
}

const { t } = useT()





const router = useRouter()

// 响应式状态
const _initial = loadDepthSettings()
const selectedGear = ref(_initial.gear ?? '10')
const selectedDisplayMode = ref(_initial.displayMode ?? 'standard')
const selectedPrecision = ref(_initial.precision ?? 'auto')
const selectedPriceLevel = ref(_initial.priceLevel ?? 'normal')
const selectedColorScheme = ref(_initial.colorScheme ?? 'default')
const showDepthRatio = ref(_initial.depthRatio ?? true)
const highlightBestPrice = ref(_initial.highlightBestPrice ?? true)
const showAdvancedSettings = ref(false)
const showAdvancedContent = ref(false)
const showWarning = ref(true)
const showSaveSuccess = ref(false)

// 数据选项 (label/description 走 i18n - computed 随切语言反应)
const gearOptions = computed(() => [
  { value: '10',  label: t('depthSettings.gear_10_label'),  description: t('depthSettings.gear_10_desc') },
  { value: '20',  label: t('depthSettings.gear_20_label'),  description: t('depthSettings.gear_20_desc') },
  { value: '50',  label: t('depthSettings.gear_50_label'),  description: t('depthSettings.gear_50_desc') },
  { value: '100', label: t('depthSettings.gear_100_label'), description: t('depthSettings.gear_100_desc') },
])

const displayModes = computed(() => [
  { value: 'standard',   label: t('depthSettings.mode_standard_label'),   description: t('depthSettings.mode_standard_desc') },
  { value: 'buy_only',   label: t('depthSettings.mode_buy_label'),        description: t('depthSettings.mode_buy_desc') },
  { value: 'sell_only',  label: t('depthSettings.mode_sell_label'),       description: t('depthSettings.mode_sell_desc') },
  { value: 'aggregated', label: t('depthSettings.mode_aggregated_label'), description: t('depthSettings.mode_aggregated_desc') },
])

const precisionOptions = computed(() => [
  { value: 'auto',   label: t('depthSettings.precision_auto_label'),   description: t('depthSettings.precision_auto_desc') },
  { value: 'high',   label: t('depthSettings.precision_high_label'),   description: t('depthSettings.precision_high_desc') },
  { value: 'low',    label: t('depthSettings.precision_low_label'),    description: t('depthSettings.precision_low_desc') },
  { value: 'custom', label: t('depthSettings.precision_custom_label'), description: t('depthSettings.precision_custom_desc') },
])

const priceLevelOptions = computed(() => [
  { value: 'fine',   label: t('depthSettings.level_fine_label'),   description: t('depthSettings.level_fine_desc') },
  { value: 'normal', label: t('depthSettings.level_normal_label'), description: t('depthSettings.level_normal_desc') },
  { value: 'coarse', label: t('depthSettings.level_coarse_label'), description: t('depthSettings.level_coarse_desc') },
])

const colorSchemes = computed(() => [
  { value: 'default',    label: t('depthSettings.color_default_label'),    description: t('depthSettings.color_default_desc') },
  { value: 'blue_red',   label: t('depthSettings.color_blue_red_label'),   description: t('depthSettings.color_blue_red_desc') },
  { value: 'gradient',   label: t('depthSettings.color_gradient_label'),   description: t('depthSettings.color_gradient_desc') },
  { value: 'monochrome', label: t('depthSettings.color_monochrome_label'), description: t('depthSettings.color_monochrome_desc') },
])

// 计算属性
const currentGearLabel = computed(() => {
  const gear = gearOptions.value.find(g => g.value === selectedGear.value)
  return gear ? gear.label : t('depthSettings.gear_10_label')
})

const currentDisplayModeLabel = computed(() => {
  const mode = displayModes.value.find(m => m.value === selectedDisplayMode.value)
  return mode ? mode.label : t('depthSettings.mode_standard_label')
})

const currentPrecisionLabel = computed(() => {
  const precision = precisionOptions.value.find(p => p.value === selectedPrecision.value)
  return precision ? precision.label : t('depthSettings.precision_auto_label')
})

const currentColorSchemeLabel = computed(() => {
  const scheme = colorSchemes.value.find(s => s.value === selectedColorScheme.value)
  return scheme ? scheme.label : t('depthSettings.color_default_label')
})

// 监听器
watch(selectedGear, (newGear) => {
  // 可以在这里触发相关设置更新逻辑
})

watch(selectedDisplayMode, (newMode) => {
  // 根据模式调整显示逻辑
  if (newMode === 'buy_only' || newMode === 'sell_only') {
    showWarning.value = true
  }
})

watch(selectedPrecision, (newPrecision) => {
})

// 方法
const goBack = () => {
  safeBack(router, 'depth-settings')
}

const openSearch = () => {
  // 实际应用中可能打开搜索页面或模态框
}

const selectGear = (gearValue: string) => {
  selectedGear.value = gearValue
}

const selectDisplayMode = (modeValue: string) => {
  selectedDisplayMode.value = modeValue
}

const selectPrecision = (precisionValue: string) => {
  selectedPrecision.value = precisionValue
}

const selectPriceLevel = (levelValue: string) => {
  selectedPriceLevel.value = levelValue
}

const selectColorScheme = (schemeValue: string) => {
  selectedColorScheme.value = schemeValue
}

const toggleDepthRatio = () => {
  showDepthRatio.value = !showDepthRatio.value
}

const toggleBestPriceHighlight = () => {
  highlightBestPrice.value = !highlightBestPrice.value
}

const toggleAdvancedSettings = () => {
  showAdvancedSettings.value = !showAdvancedSettings.value
  showAdvancedContent.value = showAdvancedSettings.value
}

const resetToDefaults = () => {
  selectedGear.value = '10'
  selectedDisplayMode.value = 'standard'
  selectedPrecision.value = 'auto'
  selectedPriceLevel.value = 'normal'
  selectedColorScheme.value = 'default'
  showDepthRatio.value = true
  highlightBestPrice.value = true
  showAdvancedSettings.value = false
  showAdvancedContent.value = false
}

const saveSettings = () => {
  // 真持久化到 localStorage
  const next: DepthSettings = {
    gear: selectedGear.value,
    displayMode: selectedDisplayMode.value,
    precision: selectedPrecision.value,
    priceLevel: selectedPriceLevel.value,
    colorScheme: selectedColorScheme.value,
    depthRatio: showDepthRatio.value,
    highlightBestPrice: highlightBestPrice.value,
  }
  try {
    localStorage.setItem(DEPTH_STORAGE_KEY, JSON.stringify(next))
  } catch (e) {
    console.warn('[depth] save failed:', e)
  }
  showSaveSuccess.value = true
  setTimeout(() => closeSaveSuccess(), 3000)
}

const viewTradePage = () => {
  showSaveSuccess.value = false
  router.push('/trade')
}

const closeSaveSuccess = () => {
  showSaveSuccess.value = false
}

// 交互事件处理

// noop handlers (auto-generated)
const onDisplayModeTitleClick = () => {}
const onGearTitleClick = () => {}
const onIntroClick = () => {}
const onPrecisionTitleClick = () => {}
const onTipsClick = () => {}
const onTitleClick = () => {}
const onWarningClick = () => {}
const onResetBtnMouseDown = () => {}
const onResetBtnMouseUp = () => {}
const onSaveBtnMouseDown = () => {}
const onSaveBtnMouseUp = () => {}
</script>

<style scoped>
.scope-depth_settings_static_v1 {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --blue: #F7931A;
  --green: #19c37d;
  --red: #f45b73;
  --amber: #F7931A;
}

.scope-depth_settings_static_v1 * {
  box-sizing: border-box;
}

.scope-depth_settings_static_v1 {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-depth_settings_static_v1 .phone {
  width: 393px; /* 标准容器宽度 */
  min-height: 852px; /* 标准容器高度 */
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.scope-depth_settings_static_v1 .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

.scope-depth_settings_static_v1 .content {
  padding: 10px 16px 104px;
}

.scope-depth_settings_static_v1 .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-depth_settings_static_v1 .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-depth_settings_static_v1 .back {
  font-size: var(--font-size-4xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-depth_settings_static_v1 .back:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.scope-depth_settings_static_v1 .back:active {
  background-color: rgba(0, 0, 0, 0.1);
}

.scope-depth_settings_static_v1 .title {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  letter-spacing: -0.5px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-depth_settings_static_v1 .title:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.scope-depth_settings_static_v1 .top-icons {
  display: flex;
  gap: 14px;
  font-size: var(--font-size-2xl);
  color: #333;
}

.scope-depth_settings_static_v1 .search-icon {
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  transition: all 0.2s;
  user-select: none;
}

.scope-depth_settings_static_v1 .search-icon:hover {
  background-color: rgba(0, 0, 0, 0.05);
  transform: scale(1.1);
}

.scope-depth_settings_static_v1 .search-icon:active {
  background-color: rgba(0, 0, 0, 0.1);
  transform: scale(0.95);
}

.scope-depth_settings_static_v1 .intro {
  margin-top: 10px;
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 24px;
  padding: 18px 18px 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  user-select: none;
}

.scope-depth_settings_static_v1 .intro:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.scope-depth_settings_static_v1 .intro .label {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-depth_settings_static_v1 .intro .big {
  margin-top: 10px;
  font-size: var(--font-size-4xl);
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -0.5px;
}

.scope-depth_settings_static_v1 .intro .sub {
  margin-top: 10px;
  font-size: var(--font-size-md);
  line-height: 1.6;
  color: var(--sub);
}

.scope-depth_settings_static_v1 .card {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px 18px 16px;
}

.scope-depth_settings_static_v1 .card-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  margin-bottom: 10px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-depth_settings_static_v1 .card-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.scope-depth_settings_static_v1 .subhead {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 10px;
}

.scope-depth_settings_static_v1 .chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.scope-depth_settings_static_v1 .chip {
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
}

.scope-depth_settings_static_v1 .chip:hover {
  background: #e8ecf1;
  transform: translateY(-1px);
}

.scope-depth_settings_static_v1 .chip.active {
  background: #111;
  color: #fff;
}

.scope-depth_settings_static_v1 .advanced-card {
  margin-top: 18px;
}

.scope-depth_settings_static_v1 .advanced-content {
  margin-top: 12px;
  border-top: 1px solid #F5F5F5;
  padding-top: 16px;
}

.scope-depth_settings_static_v1 .switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 16px 0;
  border-top: 1px solid #F5F5F5;
}

.scope-depth_settings_static_v1 .switch-row:first-child {
  border-top: none;
}

.scope-depth_settings_static_v1 .switch-info {
  flex: 1;
}

.scope-depth_settings_static_v1 .switch-name {
  font-size: var(--font-size-lg);
  font-weight: 800;
}

.scope-depth_settings_static_v1 .switch-sub {
  margin-top: 5px;
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-depth_settings_static_v1 .switch-toggle {
  width: 50px;
  height: 30px;
  border-radius: 999px;
  background: #d8dee7;
  position: relative;
  cursor: pointer;
  flex: none;
  transition: background-color 0.3s;
  user-select: none;
}

.scope-depth_settings_static_v1 .switch-toggle.on {
  background: #F7931A;
}

.scope-depth_settings_static_v1 .switch-handle {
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

.scope-depth_settings_static_v1 .switch-toggle.on .switch-handle {
  left: 23px;
}

.scope-depth_settings_static_v1 .advanced-toggle {
  margin-top: 16px;
  padding: 12px;
  background: var(--soft);
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-depth_settings_static_v1 .advanced-toggle:hover {
  background: #e8ecf1;
}

.scope-depth_settings_static_v1 .toggle-label {
  font-size: var(--font-size-md);
  font-weight: 800;
  color: #596270;
}

.scope-depth_settings_static_v1 .toggle-icon {
  font-size: var(--font-size-md);
  font-weight: 800;
  color: #596270;
}

.scope-depth_settings_static_v1 .tips {
  margin-top: 18px;
  background: #fff;
  border: 1px dashed #dbe2ec;
  border-radius: 18px;
  padding: 14px 16px;
  color: #5e6774;
  font-size: var(--font-size-md);
  line-height: 1.65;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-depth_settings_static_v1 .tips:hover {
  background: #fcfdfe;
}

.scope-depth_settings_static_v1 .tips-title {
  font-size: var(--font-size-md);
  font-weight: 800;
  margin-bottom: 8px;
  color: #4a5260;
}

.scope-depth_settings_static_v1 .tips-content {
  line-height: 1.6;
}

.scope-depth_settings_static_v1 .warnbox {
  margin-top: 16px;
  background: #fff7f8;
  border: 1px solid #f7d6dd;
  border-radius: 18px;
  padding: 14px 16px;
  color: #5f6876;
  font-size: var(--font-size-md);
  line-height: 1.65;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-depth_settings_static_v1 .warnbox:hover {
  background: #fff1f3;
}

.scope-depth_settings_static_v1 .warning-icon {
  font-size: var(--font-size-lg);
  flex: none;
  margin-top: 2px;
}

.scope-depth_settings_static_v1 .warning-text {
  line-height: 1.5;
  flex: 1;
}

.scope-depth_settings_static_v1 .bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 82px;
  background: #fff;
  border-top: 1px solid var(--line);
  display: grid;
  grid-template-columns: 120px 1fr;
  align-items: center;
  gap: 12px;
  padding: 0 16px;
}

.scope-depth_settings_static_v1 .btn {
  height: 52px;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-xl);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.scope-depth_settings_static_v1 .btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.scope-depth_settings_static_v1 .btn:active {
  transform: translateY(0);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

.scope-depth_settings_static_v1 .btn.light {
  background: var(--soft);
  color: #333;
}

.scope-depth_settings_static_v1 .btn.primary {
  background: var(--blue);
  color: #fff;
}

.scope-depth_settings_static_v1 .save-success {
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

.scope-depth_settings_static_v1 .success-content {
  background: white;
  border-radius: 24px;
  padding: 30px;
  width: 320px;
  text-align: center;
}

.scope-depth_settings_static_v1 .success-icon {
  font-size: var(--font-size-4xl);
  margin-bottom: 16px;
}

.scope-depth_settings_static_v1 .success-title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
  margin-bottom: 8px;
}

.scope-depth_settings_static_v1 .success-message {
  font-size: var(--font-size-lg);
  color: var(--sub);
  margin-bottom: 24px;
  line-height: 1.6;
}

.scope-depth_settings_static_v1 .success-actions {
  display: flex;
  gap: 12px;
}

.scope-depth_settings_static_v1 .success-btn {
  flex: 1;
  height: 48px;
  border: none;
  border-radius: 12px;
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-depth_settings_static_v1 .success-btn:first-child {
  background: var(--soft);
  color: var(--text);
}

.scope-depth_settings_static_v1 .success-btn:last-child {
  background: var(--blue);
  color: white;
}

.scope-depth_settings_static_v1 .success-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .scope-depth_settings_static_v1 .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-depth_settings_static_v1 .bottom {
    border-radius: 0;
  }
  
  .scope-depth_settings_static_v1 .chips {
    gap: 8px;
  }
  
  .scope-depth_settings_static_v1 .chip {
    min-height: 32px;
    padding: 0 10px;
    font-size: var(--font-size-sm);
  }
  
  .success-content {
    width: 90%;
    margin: 0 auto;
  }
}
</style>