<template>
  <div class="scope-reminder_settings_static_v1">
    <div class="phone">

      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" 
                 @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title" 
                 @click="onTitleClick">提醒设置</div>
          </div>
          <div class="top-icons">
            <span class="search-icon" 
                  @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          </div>
        </div>

        <!-- 功能介绍卡片 -->
        <div class="intro" 
             @click="onIntroClick">
          <div class="label">价格提醒与通知</div>
          <div class="big">设置交易提醒，不错过任何机会</div>
          <div class="sub">
            在这里你可以设置价格提醒、交易通知、资产变动提醒等，确保及时掌握市场动态。
          </div>
        </div>

        <!-- 提醒开关卡片 -->
        <div class="switch-card" 
             @click="onSwitchCardClick">
          <div class="card-title">提醒开关</div>
          
          <!-- 价格提醒开关 -->
          <div class="switch-row" 
               @click="togglePriceReminders">
            <div class="switch-left">
              <div class="switch-icon">💰</div>
              <div>
                <div class="switch-name">{{ t('alert.price_alert') }}</div>
                <div class="switch-desc" 
                     @click.stop="onPriceDescClick">当价格达到预设目标时通知你</div>
              </div>
            </div>
            <div class="switch-right">
              <div class="toggle" 
                   :class="{ active: priceRemindersEnabled }"
                   @click.stop="togglePriceReminders">
                <div class="toggle-handle"></div>
              </div>
            </div>
          </div>

          <!-- 交易通知开关 -->
          <div class="switch-row" 
               @click="toggleTradeNotifications">
            <div class="switch-left">
              <div class="switch-icon">📊</div>
              <div>
                <div class="switch-name">{{ t('alert.trade_notify') }}</div>
                <div class="switch-desc" 
                     @click.stop="onTradeDescClick">订单成交、取消、部分成交时通知</div>
              </div>
            </div>
            <div class="switch-right">
              <div class="toggle" 
                   :class="{ active: tradeNotificationsEnabled }"
                   @click.stop="toggleTradeNotifications">
                <div class="toggle-handle"></div>
              </div>
            </div>
          </div>

          <!-- 资产变动提醒开关 -->
          <div class="switch-row" 
               @click="toggleAssetAlerts">
            <div class="switch-left">
              <div class="switch-icon">📈</div>
              <div>
                <div class="switch-name">资产变动提醒</div>
                <div class="switch-desc" 
                     @click.stop="onAssetDescClick">资产总额显著变化时提醒</div>
              </div>
            </div>
            <div class="switch-right">
              <div class="toggle" 
                   :class="{ active: assetAlertsEnabled }"
                   @click.stop="toggleAssetAlerts">
                <div class="toggle-handle"></div>
              </div>
            </div>
          </div>

          <!-- 网络状态提醒开关 -->
          <div class="switch-row" 
               @click="toggleNetworkAlerts">
            <div class="switch-left">
              <div class="switch-icon">🌐</div>
              <div>
                <div class="switch-name">网络状态提醒</div>
                <div class="switch-desc" 
                     @click.stop="onNetworkDescClick">网络延迟、断开连接时提醒</div>
              </div>
            </div>
            <div class="switch-right">
              <div class="toggle" 
                   :class="{ active: networkAlertsEnabled }"
                   @click.stop="toggleNetworkAlerts">
                <div class="toggle-handle"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- 提醒方式设置 -->
        <div class="method-card" 
             @click="onMethodCardClick">
          <div class="card-title">{{ t('alert.reminder_method') }}</div>
          
          <!-- 推送通知 -->
          <div class="method-row" 
               @click="togglePushNotifications">
            <div class="method-left">
              <div class="method-icon">📱</div>
              <div>
                <div class="method-name">推送通知</div>
                <div class="method-desc" 
                     @click.stop="onPushDescClick">在手机通知中心显示提醒</div>
              </div>
            </div>
            <div class="method-right">
              <div class="toggle" 
                   :class="{ active: pushNotificationsEnabled }"
                   @click.stop="togglePushNotifications">
                <div class="toggle-handle"></div>
              </div>
            </div>
          </div>

          <!-- 声音提醒 -->
          <div class="method-row" 
               @click="toggleSoundAlerts">
            <div class="method-left">
              <div class="method-icon">🔊</div>
              <div>
                <div class="method-name">声音提醒</div>
                <div class="method-desc" 
                     @click.stop="onSoundDescClick">播放提示音提醒重要事件</div>
              </div>
            </div>
            <div class="method-right">
              <div class="toggle" 
                   :class="{ active: soundAlertsEnabled }"
                   @click.stop="toggleSoundAlerts">
                <div class="toggle-handle"></div>
              </div>
            </div>
          </div>

          <!-- 震动提醒 -->
          <div class="method-row" 
               @click="toggleVibrationAlerts">
            <div class="method-left">
              <div class="method-icon">📳</div>
              <div>
                <div class="method-name">震动提醒</div>
                <div class="method-desc" 
                     @click.stop="onVibrationDescClick">设备震动提醒重要事件</div>
              </div>
            </div>
            <div class="method-right">
              <div class="toggle" 
                   :class="{ active: vibrationAlertsEnabled }"
                   @click.stop="toggleVibrationAlerts">
                <div class="toggle-handle"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- 提醒频率设置 -->
        <div class="frequency-card" 
             @click="onFrequencyCardClick">
          <div class="card-title">提醒频率</div>
          
          <!-- 高频交易提醒 -->
          <div class="frequency-row" 
               @click="selectFrequency('high')">
            <div class="frequency-left">
              <div class="frequency-icon">⚡</div>
              <div>
                <div class="frequency-name">高频提醒</div>
                <div class="frequency-desc" 
                     @click.stop="onHighDescClick">所有重要事件立即提醒</div>
              </div>
            </div>
            <div class="frequency-right">
              <div class="radio" 
                   :class="{ active: selectedFrequency === 'high' }"
                   @click.stop="selectFrequency('high')">
                <div class="radio-dot"></div>
              </div>
            </div>
          </div>

          <!-- 标准提醒 -->
          <div class="frequency-row" 
               @click="selectFrequency('standard')">
            <div class="frequency-left">
              <div class="frequency-icon">📅</div>
              <div>
                <div class="frequency-name">标准提醒</div>
                <div class="frequency-desc" 
                     @click.stop="onStandardDescClick">重要事件提醒，避免频繁打扰</div>
              </div>
            </div>
            <div class="frequency-right">
              <div class="radio" 
                   :class="{ active: selectedFrequency === 'standard' }"
                   @click.stop="selectFrequency('standard')">
                <div class="radio-dot"></div>
              </div>
            </div>
          </div>

          <!-- 安静模式 -->
          <div class="frequency-row" 
               @click="selectFrequency('quiet')">
            <div class="frequency-left">
              <div class="frequency-icon">🔇</div>
              <div>
                <div class="frequency-name">安静模式</div>
                <div class="frequency-desc" 
                     @click.stop="onQuietDescClick">仅关键事件提醒（如大额成交）</div>
              </div>
            </div>
            <div class="frequency-right">
              <div class="radio" 
                   :class="{ active: selectedFrequency === 'quiet' }"
                   @click.stop="selectFrequency('quiet')">
                <div class="radio-dot"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- 操作按钮 -->
        <div class="action-buttons">
          <div class="action-btn save-btn" 
               @click="saveSettings">
            <div class="btn-text">保存设置</div>
          </div>
          
          <div class="action-btn reset-btn" 
               @click="resetSettings">
            <div class="btn-text">{{ t('alert.restore_default') }}</div>
          </div>
        </div>

        <!-- 提示信息 -->
        <div class="hint" 
             @click="onHintClick">
          <div class="hint-icon">💡</div>
          <div class="hint-text">
            提醒设置会同步到你的所有设备。你可以在系统设置中管理通知权限。
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '@/utils/navigation'
import { useT } from '@/i18n'
import { toast } from '@/stores/useToastStore'

const { t } = useT()

const router = useRouter()

// localStorage 持久化 (key: dex_reminder_settings_v1)
const STORAGE_KEY = 'dex_reminder_settings_v1'
type ReminderSettings = {
  priceReminders: boolean; tradeNotifications: boolean
  assetAlerts: boolean; networkAlerts: boolean
  pushNotifications: boolean; soundAlerts: boolean; vibrationAlerts: boolean
  // 模板用了 'high' / 'standard' / 'quiet' 三档 (与 i18n key 对齐)
  frequency: 'high' | 'standard' | 'quiet'
}
const DEFAULT_SETTINGS: ReminderSettings = {
  priceReminders: true, tradeNotifications: true,
  assetAlerts: true, networkAlerts: false,
  pushNotifications: true, soundAlerts: true, vibrationAlerts: true,
  frequency: 'standard',
}
function loadSettings(): ReminderSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw)
    return { ...DEFAULT_SETTINGS, ...parsed }
  } catch { return DEFAULT_SETTINGS }
}
const initial = loadSettings()

// 响应式状态 (从 localStorage 初始化)
const priceRemindersEnabled = ref(initial.priceReminders)
const tradeNotificationsEnabled = ref(initial.tradeNotifications)
const assetAlertsEnabled = ref(initial.assetAlerts)
const networkAlertsEnabled = ref(initial.networkAlerts)

const pushNotificationsEnabled = ref(initial.pushNotifications)
const soundAlertsEnabled = ref(initial.soundAlerts)
const vibrationAlertsEnabled = ref(initial.vibrationAlerts)

const selectedFrequency = ref(initial.frequency)

// 方法
const goBack = () => {
  safeBack(router, 'reminder-settings')
}

const openSearch = () => {
}

const togglePriceReminders = () => {
  priceRemindersEnabled.value = !priceRemindersEnabled.value
}

const toggleTradeNotifications = () => {
  tradeNotificationsEnabled.value = !tradeNotificationsEnabled.value
}

const toggleAssetAlerts = () => {
  assetAlertsEnabled.value = !assetAlertsEnabled.value
}

const toggleNetworkAlerts = () => {
  networkAlertsEnabled.value = !networkAlertsEnabled.value
}

const togglePushNotifications = () => {
  pushNotificationsEnabled.value = !pushNotificationsEnabled.value
}

const toggleSoundAlerts = () => {
  soundAlertsEnabled.value = !soundAlertsEnabled.value
}

const toggleVibrationAlerts = () => {
  vibrationAlertsEnabled.value = !vibrationAlertsEnabled.value
}

const selectFrequency = (frequency: string) => {
  selectedFrequency.value = frequency as ReminderSettings['frequency']
}

const saveSettings = () => {
  const next: ReminderSettings = {
    priceReminders: priceRemindersEnabled.value,
    tradeNotifications: tradeNotificationsEnabled.value,
    assetAlerts: assetAlertsEnabled.value,
    networkAlerts: networkAlertsEnabled.value,
    pushNotifications: pushNotificationsEnabled.value,
    soundAlerts: soundAlertsEnabled.value,
    vibrationAlerts: vibrationAlertsEnabled.value,
    frequency: selectedFrequency.value as ReminderSettings['frequency'],
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    toast.success('提醒设置已保存')
  } catch (e: any) {
    toast.error('保存失败: ' + String(e?.message || e))
    return
  }
  setTimeout(() => safeBack(router, 'reminder-settings'), 400)
}

const resetSettings = () => {
  priceRemindersEnabled.value = true
  tradeNotificationsEnabled.value = true
  assetAlertsEnabled.value = true
  networkAlertsEnabled.value = false
  pushNotificationsEnabled.value = true
  soundAlertsEnabled.value = true
  vibrationAlertsEnabled.value = true
  selectedFrequency.value = 'standard'
}

// 交互事件处理

// noop handlers (auto-generated)
const onAssetDescClick = () => {}
const onFrequencyCardClick = () => {}
const onHighDescClick = () => {}
const onHintClick = () => {}
const onIntroClick = () => {}
const onMethodCardClick = () => {}
const onNetworkDescClick = () => {}
const onPriceDescClick = () => {}
const onPushDescClick = () => {}
const onQuietDescClick = () => {}
const onSoundDescClick = () => {}
const onStandardDescClick = () => {}
const onSwitchCardClick = () => {}
const onTitleClick = () => {}
const onTradeDescClick = () => {}
const onVibrationDescClick = () => {}
</script>

<style scoped>
.scope-reminder_settings_static_v1 {
  --bg: #f6f7f9;
  --soft: #eef0f3;
  --line: #e8ebef;
  --text: #1E2329;
  --sub: #707A8A;
  --green: #19C37D;
  --red: #f45b73;
  --blue: #F7931A;
  --warning: #ff9500;
}

.scope-reminder_settings_static_v1 * {
  box-sizing: border-box;
}

.scope-reminder_settings_static_v1 {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-reminder_settings_static_v1 .phone {
  width: 390px;
  min-height: 844px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
  position: relative;
}

.scope-reminder_settings_static_v1 .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

.scope-reminder_settings_static_v1 .content {
  padding: 18px 16px 104px;
}

/* 顶部标题栏 */
.scope-reminder_settings_static_v1 .topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 2px 16px;
}

.scope-reminder_settings_static_v1 .topbar .left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.scope-reminder_settings_static_v1 .topbar .back {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-3xl);
  font-weight: 900;
  color: var(--text);
  cursor: pointer;
  transition: all 0.2s;
}

.scope-reminder_settings_static_v1 .topbar .back:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-reminder_settings_static_v1 .topbar .title {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-reminder_settings_static_v1 .topbar .title:hover {
  color: var(--blue);
}

.scope-reminder_settings_static_v1 .topbar .search-icon {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-xl);
  cursor: pointer;
  transition: all 0.2s;
}

.scope-reminder_settings_static_v1 .topbar .search-icon:hover {
  background: var(--line);
  transform: translateY(-2px);
}

/* 功能介绍卡片 */
.scope-reminder_settings_static_v1 .intro {
  background: var(--soft);
  border-radius: 20px;
  padding: 20px;
  margin-bottom: 20px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-reminder_settings_static_v1 .intro:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-reminder_settings_static_v1 .intro .label {
  font-size: var(--font-size-md);
  font-weight: 800;
  color: var(--sub);
  margin-bottom: 8px;
}

.scope-reminder_settings_static_v1 .intro .big {
  font-size: var(--font-size-2xl);
  font-weight: 900;
  line-height: 1.3;
  margin-bottom: 10px;
}

.scope-reminder_settings_static_v1 .intro .sub {
  font-size: var(--font-size-lg);
  color: var(--sub);
  line-height: 1.5;
}

/* 卡片通用样式 */
.scope-reminder_settings_static_v1 .switch-card,
.scope-reminder_settings_static_v1 .method-card,
.scope-reminder_settings_static_v1 .frequency-card {
  background: #fff;
  border-radius: 20px;
  padding: 20px;
  margin-bottom: 20px;
  border: 1px solid var(--line);
  cursor: pointer;
  transition: all 0.2s;
}

.scope-reminder_settings_static_v1 .switch-card:hover,
.scope-reminder_settings_static_v1 .method-card:hover,
.scope-reminder_settings_static_v1 .frequency-card:hover {
  border-color: var(--blue);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.08);
}

.scope-reminder_settings_static_v1 .card-title {
  font-size: var(--font-size-xl);
  font-weight: 900;
  margin-bottom: 16px;
}

/* 开关行样式 */
.scope-reminder_settings_static_v1 .switch-row,
.scope-reminder_settings_static_v1 .method-row,
.scope-reminder_settings_static_v1 .frequency-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 0;
  border-bottom: 1px solid var(--soft);
  cursor: pointer;
  transition: all 0.2s;
}

.scope-reminder_settings_static_v1 .switch-row:last-child,
.scope-reminder_settings_static_v1 .method-row:last-child,
.scope-reminder_settings_static_v1 .frequency-row:last-child {
  border-bottom: none;
}

.scope-reminder_settings_static_v1 .switch-row:hover,
.scope-reminder_settings_static_v1 .method-row:hover,
.scope-reminder_settings_static_v1 .frequency-row:hover {
  background: var(--soft);
  border-radius: 12px;
  padding: 16px;
  margin: -16px -16px 0 -16px;
}

.scope-reminder_settings_static_v1 .switch-left,
.scope-reminder_settings_static_v1 .method-left,
.scope-reminder_settings_static_v1 .frequency-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.scope-reminder_settings_static_v1 .switch-icon,
.scope-reminder_settings_static_v1 .method-icon,
.scope-reminder_settings_static_v1 .frequency-icon {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-3xl);
  color: var(--text);
  flex: none;
}

.scope-reminder_settings_static_v1 .switch-name,
.scope-reminder_settings_static_v1 .method-name,
.scope-reminder_settings_static_v1 .frequency-name {
  font-size: var(--font-size-xl);
  font-weight: 900;
}

.scope-reminder_settings_static_v1 .switch-desc,
.scope-reminder_settings_static_v1 .method-desc,
.scope-reminder_settings_static_v1 .frequency-desc {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-top: 4px;
}

/* 开关样式 */
.scope-reminder_settings_static_v1 .toggle {
  width: 60px;
  height: 32px;
  background: var(--soft);
  border-radius: 999px;
  position: relative;
  cursor: pointer;
  transition: all 0.3s;
}

.scope-reminder_settings_static_v1 .toggle.active {
  background: var(--green);
}

.scope-reminder_settings_static_v1 .toggle-handle {
  position: absolute;
  top: 4px;
  left: 4px;
  width: 24px;
  height: 24px;
  background: #fff;
  border-radius: 50%;
  transition: all 0.3s;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

.scope-reminder_settings_static_v1 .toggle.active .toggle-handle {
  left: calc(100% - 28px);
}

/* 单选按钮样式 */
.scope-reminder_settings_static_v1 .radio {
  width: 28px;
  height: 28px;
  border: 2px solid var(--soft);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-reminder_settings_static_v1 .radio.active {
  border-color: var(--blue);
  background: var(--blue);
}

.scope-reminder_settings_static_v1 .radio-dot {
  width: 12px;
  height: 12px;
  background: #fff;
  border-radius: 50%;
  opacity: 0;
  transition: opacity 0.2s;
}

.scope-reminder_settings_static_v1 .radio.active .radio-dot {
  opacity: 1;
}

/* 操作按钮 */
.scope-reminder_settings_static_v1 .action-buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 20px;
}

.scope-reminder_settings_static_v1 .action-btn {
  height: 56px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
  font-size: var(--font-size-xl);
  font-weight: 900;
}

.scope-reminder_settings_static_v1 .save-btn {
  background: var(--blue);
  color: #fff;
}

.scope-reminder_settings_static_v1 .save-btn:hover {
  background: #C76E0A;
  transform: translateY(-4px);
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.12);
}

.scope-reminder_settings_static_v1 .reset-btn {
  background: var(--soft);
  color: var(--text);
}

.scope-reminder_settings_static_v1 .reset-btn:hover {
  background: var(--line);
  transform: translateY(-4px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.1);
}

/* 提示信息 */
.scope-reminder_settings_static_v1 .hint {
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
  border: 1px solid #c7d6ff;
  border-radius: 18px;
  padding: 18px;
  display: flex;
  gap: 16px;
  align-items: flex-start;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-reminder_settings_static_v1 .hint:hover {
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.1);
}

.scope-reminder_settings_static_v1 .hint-icon {
  font-size: var(--font-size-4xl);
  flex: none;
}

.scope-reminder_settings_static_v1 .hint-text {
  flex: 1;
  font-size: var(--font-size-md);
  color: #466cd6;
  line-height: 1.5;
}

/* 响应式调整 */
@media (max-width: 399px) {
  .scope-reminder_settings_static_v1 .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-reminder_settings_static_v1 .content {
    padding: 16px 14px 100px;
  }
  
  .scope-reminder_settings_static_v1 .topbar .title {
    font-size: var(--font-size-3xl);
  }
  
  .scope-reminder_settings_static_v1 .intro .big {
    font-size: var(--font-size-2xl);
  }
  
  .scope-reminder_settings_static_v1 .switch-icon,
  .scope-reminder_settings_static_v1 .method-icon,
  .scope-reminder_settings_static_v1 .frequency-icon {
    width: 42px;
    height: 42px;
    font-size: var(--font-size-2xl);
  }
  
  .scope-reminder_settings_static_v1 .switch-name,
  .scope-reminder_settings_static_v1 .method-name,
  .scope-reminder_settings_static_v1 .frequency-name {
    font-size: var(--font-size-lg);
  }
  
  .scope-reminder_settings_static_v1 .action-btn {
    height: 52px;
    font-size: var(--font-size-lg);
  }
}
</style>