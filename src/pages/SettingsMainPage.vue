<template>
  <div class="settings-page">
    <!-- 顶部标题栏 -->
    <div class="topbar">
      <div class="topbar-left">
        <div class="back-btn" @click="goBack">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        </div>
        <div class="page-title">{{ t('settings.title') }}</div>
      </div>
    </div>

    <!-- 主要设置卡片 -->
    <div class="settings-card">
      <div class="settings-row" @click="openDisplayCurrency">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('me.display_currency') }}</div>
            <div class="row-sub">首页与交易页默认显示币种</div>
          </div>
        </div>
        <div class="row-right">
          <span class="row-value">{{ currentCurrency }}</span>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>

      <div class="settings-row" @click="openReminderSettings">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">提醒设置</div>
            <div class="row-sub">价格、成交、公告提醒</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>
    </div>

    <!-- 设置保存成功提示 -->
    <div class="save-overlay" v-if="showSaveSuccess">
      <div class="save-dialog">
        <div class="save-icon">
          <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="#19c37d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        </div>
        <div class="save-title">设置保存成功</div>
        <div class="save-message">设置更改已应用，部分设置需要重新加载页面生效。</div>
        <div class="save-actions">
          <button class="save-btn save-btn-secondary" @click="closeSaveSuccess">稍后处理</button>
          <button class="save-btn save-btn-primary" @click="reloadPage">重新加载</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '@/utils/navigation'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()

// 响应式状态
const currentMode = ref('DEX')
const currentCurrency = ref('CNY')
const showQuickActions = ref(true)
const showTips = ref(true)
const selectedQuickAction = ref('')
const showSaveSuccess = ref(false)

// 快速操作选项
const quickActions = ref([
  { id: 'clear_cache', label: '清除缓存', description: '清除本地缓存数据' },
  { id: 'export_settings', label: '导出设置', description: '导出当前所有设置为文件' },
  { id: 'import_settings', label: '导入设置', description: '从文件导入设置' },
  { id: 'reset_all', label: '恢复默认', description: '恢复所有设置为默认值' }
])

// 计算属性
const modeDescription = computed(() => {
  return currentMode.value === 'DEX' ? 'DEX交易模式' : '主网钱包模式'
})

const currencyDescription = computed(() => {
  const currencies: Record<string, string> = {
    'CNY': '人民币',
    'USD': '美元',
    'HKD': '港币',
    'EUR': '欧元'
  }
  return currencies[currentCurrency.value] || '人民币'
})

// 方法
const goBack = () => {
  safeBack(router, 'settings-main')
}

const openModeSwitch = () => {
  router.push('/mode/switch')
}

const openDisplayCurrency = () => {
  // 实际应用中可能跳转到币种设置页面
  router.push('/display/currency')
}

const openReminderSettings = () => {
  // 实际应用中可能跳转到提醒设置页面
  router.push('/reminder/settings')
}


const selectQuickAction = (action: any) => {
  selectedQuickAction.value = action.id
  
  // 根据操作类型执行相应功能
  switch (action.id) {
    case 'clear_cache':
      showSaveSuccess.value = true
      break
    case 'export_settings':
      break
    case 'import_settings':
      break
    case 'reset_all':
      currentMode.value = 'DEX'
      currentCurrency.value = 'CNY'
      showSaveSuccess.value = true
      break
  }
}

const navigateToHome = () => {
  router.push('/')
}

const navigateToMarkets = () => {
  router.push('/markets')
}

const navigateToTrade = () => {
  router.push('/trade')
}

const navigateToAssets = () => {
  router.push('/assets')
}

const navigateToMe = () => {
  router.push('/me')
}

const reloadPage = () => {
  showSaveSuccess.value = false
  // 实际应用中可能需要重新加载页面
  window.location.reload()
}

const closeSaveSuccess = () => {
  showSaveSuccess.value = false
}

// 交互事件处理

// noop handlers (auto-generated)
const onMainSettingsCardClick = () => {}
const onSecondarySettingsCardClick = () => {}
const onTitleClick = () => {}
</script>

<style scoped>
.settings-page {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --blue: #F7931A;
  --green: #19c37d;
}
:root.theme-dark .settings-page {
  --bg: #111114;
  --card: #1c1c21;
  --soft: #2a2a30;
  --line: #333339;
  --text: #e8e8ec;
  --sub: #707A8A;
  --blue: #4d8eff;
}
.settings-page {
  min-height: 100dvh;
  background: var(--bg);
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  padding: 0 16px env(safe-area-inset-bottom, 20px);
  box-sizing: border-box;
}
.settings-page * { box-sizing: border-box; }

/* 顶栏 */
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0 8px;
}
.topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}
.back-btn {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--text);
  transition: background .15s;
}
.back-btn:active { background: var(--soft); }
.page-title {
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.3px;
}

/* 卡片 */
.settings-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 16px;
  margin-top: 14px;
  overflow: hidden;
}

/* 行 */
.settings-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  cursor: pointer;
  transition: background .15s;
}
.settings-row + .settings-row {
  border-top: 1px solid var(--line);
}
.settings-row:active { background: var(--soft); }

.row-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}
.row-icon {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--text);
}
.row-text { min-width: 0; }
.row-name {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.3;
}
.row-sub {
  font-size: 12px;
  color: var(--sub);
  margin-top: 2px;
  line-height: 1.3;
}
.row-right {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--sub);
  flex-shrink: 0;
}
.row-value {
  font-size: 13px;
  font-weight: 600;
}

/* 保存成功弹窗 */
.save-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10100;
}
.save-dialog {
  background: var(--card);
  border-radius: 20px;
  padding: 28px 24px;
  width: 300px;
  text-align: center;
}
.save-icon { margin-bottom: 14px; }
.save-title {
  font-size: 18px;
  font-weight: 800;
  margin-bottom: 8px;
}
.save-message {
  font-size: 13px;
  color: var(--sub);
  line-height: 1.5;
  margin-bottom: 20px;
}
.save-actions {
  display: flex;
  gap: 10px;
}
.save-btn {
  flex: 1;
  height: 44px;
  border: none;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: opacity .15s;
}
.save-btn:active { opacity: 0.8; }
.save-btn-secondary {
  background: var(--soft);
  color: var(--text);
}
.save-btn-primary {
  background: var(--blue);
  color: #fff;
}
</style>