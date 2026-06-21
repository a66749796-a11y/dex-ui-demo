<template>
  <div class="scope-display-currency-simple">
    <div class="phone">
      <div class="content">
        <!-- 顶部标题栏 (通用) -->
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">{{ t('me.display_currency') }}</div>
          </div>
        </div>

        <!-- 副标题: 1 行灰字说明 (替代原蓝色 hero, ) -->
        <div class="subtitle">选择默认展示币种, 只影响显示, 实际交易以 <strong>BTC</strong> 结算。</div>

        <!-- 搜索条 (P0, ) -->
        <div class="search-wrap">
          <svg class="search-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input v-model="searchQuery" class="search-input" placeholder="搜索货币名称或代码" />
          <span v-if="searchQuery" class="search-clear" @click="searchQuery = ''" :title="t('common.clear')">
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18"/><path d="M6 6l12 12"/></svg>
          </span>
        </div>

        <!-- 统一单列表 (需求: 不分常用/其它 2 组, 全部可滚动显示)
             排序: 常用 USD/CNY/EUR/JPY/GBP/HKD 置顶, 其余按 zh-CN 序; 搜索激活时仅显示匹配项 -->
        <div class="group">
          <div class="group-list">
            <div
              v-for="option in allList"
              :key="option.id"
              :class="['row', { selected: selectedCurrency === option.id }]"
              @click="selectCurrency(option.id)">
              <span class="row-icon">{{ option.icon }}</span>
              <span class="row-code">{{ option.name }}</span>
              <span class="row-label">{{ option.label }}</span>
              <span class="row-example">{{ option.example }}</span>
              <svg v-if="selectedCurrency === option.id" class="row-check" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
            <div v-if="searchQuery && allList.length === 0" class="empty-hint">未找到匹配的货币</div>
          </div>
        </div>

        <!-- 底部操作栏 (: 删除 取消, 保留 确定全宽金黄) -->
        <div class="bottom">
          <button class="btn primary" @click="confirmSelection">{{ t('common.confirm_ok') }}</button>
        </div>

        <!-- 确认模态框 -->
        <div class="confirm-modal" v-if="showConfirmModal" @click="closeConfirmModal">
          <div class="modal-content" @click.stop>
            <div class="modal-header">
              <div class="modal-title">确认展示币种</div>
              <div class="modal-close" @click="closeConfirmModal">×</div>
            </div>
            <div class="modal-body">
              <div class="modal-icon">✅</div>
              <div class="modal-message">
                确认将全平台显示币种设置为<br>
                <strong>{{ selectedCurrency }}</strong> 吗？
              </div>
              <div class="modal-details">
                <div class="detail-row">
                  <span>影响范围：</span>
                  <span>首页、交易页、资产页、订单页等</span>
                </div>
                <div class="detail-row">
                  <span>结算币种：</span>
                  <span>仍为 BTC（不变）</span>
                </div>
                <div class="detail-row">
                  <span>生效时间：</span>
                  <span>{{ t('alert.apply_now') }}</span>
                </div>
              </div>
            </div>
            <div class="modal-actions">
              <button class="modal-btn cancel" @click="closeConfirmModal">再想想</button>
              <button class="modal-btn confirm" @click="applyCurrencySettings">确认设置</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'

import { useDisplayCurrencyStore } from '@/stores/useDisplayCurrencyStore'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const displayCurrencyStore = useDisplayCurrencyStore()

// 响应式状态
const selectedCurrency = ref('CNY')
const showConfirmModal = ref(false)
const searchQuery = ref('')

// 常用法币优先级 (通用, )
const POPULAR_IDS = ['USD', 'CNY', 'EUR', 'JPY', 'GBP', 'HKD']

// 按类别过滤的币种选项
const fiatOptions = computed(() => {
  try {
    const options = displayCurrencyStore.currencyOptions || []
    return options.filter(option => option?.category === 'fiat')
  } catch {
    return []
  }
})

// 统一列表: 常用 USD/CNY/EUR/JPY/GBP/HKD 置顶, 剩余按 zh-CN 字母序
// 搜索激活时: 匹配 id / name / label 任一, 保持同样排序优先级
const allList = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const match = (o: { id: string; name: string; label: string }) => {
    if (!q) return true
    return o.id.toLowerCase().includes(q)
        || o.name.toLowerCase().includes(q)
        || o.label.toLowerCase().includes(q)
  }
  const popular = POPULAR_IDS
    .map(id => fiatOptions.value.find(o => o.id === id))
    .filter((o): o is NonNullable<typeof o> => !!o && match(o))
  const rest = fiatOptions.value
    .filter(o => !POPULAR_IDS.includes(o.id) && match(o))
    .sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'))
  return [...popular, ...rest]
})

// 初始化显示币种
onMounted(() => {
  try {
    displayCurrencyStore.initFromStorage()
    selectedCurrency.value = displayCurrencyStore.selectedCurrency || 'CNY'
  } catch (error) {
    console.error('Failed to init display currency:', error)
  }
})

// 方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const selectCurrency = (currency: string) => {
  try {
    selectedCurrency.value = currency
    displayCurrencyStore.setCurrency(currency)
  } catch (error) {
    console.error('Failed to select currency:', error)
  }
}

const confirmSelection = () => {
  showConfirmModal.value = true
}

const closeConfirmModal = () => {
  showConfirmModal.value = false
}

const applyCurrencySettings = () => {
  try {
    // 确保store更新
    displayCurrencyStore.setCurrency(selectedCurrency.value)
    showConfirmModal.value = false
    // 延迟返回，让用户看到确认反馈
    setTimeout(() => {
      safeBack(router, route.name as string)
    }, 500)
  } catch (error) {
    console.error('Failed to apply currency settings:', error)
    showConfirmModal.value = false
  }
}
</script>

<style scoped>
/* ==========================================================================
   DEMO DisplayCurrencyPage — 通用 法币偏好页
   全量使用 design-system.css 的 --dex-* / --color-* token, 无硬编码蓝色
   ========================================================================== */
.scope-display-currency-simple * {
  box-sizing: border-box;
}

.scope-display-currency-simple {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: var(--bg);
  display: flex;
  justify-content: center;
  padding: 8px;
  color: var(--text);
}

.scope-display-currency-simple .phone {
  width: 393px;
  height: 852px;
  background: var(--bg);
  border-radius: 18px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 12px 32px rgba(199, 110, 10, 0.08), 0 2px 6px rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
}

.scope-display-currency-simple .content {
  flex: 1;
  padding: 6px 10px 8px;
  overflow: hidden; /* 不滚动整个 content, 让顶栏/副标/搜索/底部固定 */
  display: flex;
  flex-direction: column;
  min-height: 0; /* flex 子项收缩 fix, 否则内部 group-list 会撑出 */
}

/* ===== 顶栏 ===== */
.scope-display-currency-simple .topbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0 6px;
}

.scope-display-currency-simple .left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.scope-display-currency-simple .back {
  line-height: 1;
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 8px;
  transition: background-color 0.15s;
  user-select: none;
  color: var(--text);
  display: inline-flex;
  align-items: center;
}

.scope-display-currency-simple .back:hover {
  background-color: rgba(247, 147, 26, 0.12);
}

.scope-display-currency-simple .back:active {
  background-color: rgba(247, 147, 26, 0.2);
}

.scope-display-currency-simple .title {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.2px;
  user-select: none;
}

/* ===== 副标题 (替代原蓝 hero) ===== */
.scope-display-currency-simple .subtitle {
  padding: 0 2px 6px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--sub);
}

.scope-display-currency-simple .subtitle strong {
  color: var(--dex-orange-dark);
  font-weight: 700;
}

/* ===== 搜索条 ===== */
.scope-display-currency-simple .search-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 6px 10px;
  margin-bottom: 6px;
  transition: border-color 0.15s, box-shadow 0.15s;
}

.scope-display-currency-simple .search-wrap:focus-within {
  border-color: var(--dex-yellow);
  box-shadow: 0 0 0 3px var(--brand-glow);
}

.scope-display-currency-simple .search-icon {
  flex: none;
  color: var(--sub);
}

.scope-display-currency-simple .search-input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  font-size: 12px;
  color: var(--text);
  height: 20px;
  padding: 0;
  font-family: inherit;
}

.scope-display-currency-simple .search-input::placeholder {
  color: var(--sub);
}

.scope-display-currency-simple .search-clear {
  flex: none;
  cursor: pointer;
  padding: 2px;
  color: var(--sub);
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  transition: background-color 0.15s, color 0.15s;
}

.scope-display-currency-simple .search-clear:hover {
  background: var(--soft);
  color: var(--dex-orange-dark);
}

/* ===== 列表容器 (单一可滚动, 撑满剩余空间) ===== */
.scope-display-currency-simple .group {
  flex: 1;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow: hidden;
  margin-bottom: 6px;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.scope-display-currency-simple .group-list {
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.scope-display-currency-simple .group-list::-webkit-scrollbar {
  width: 3px;
}

.scope-display-currency-simple .group-list::-webkit-scrollbar-thumb {
  background: var(--dex-yellow-light);
  border-radius: 999px;
}

/* ===== 法币行 (紧凑 40px 行高, 通用) ===== */
.scope-display-currency-simple .row {
  display: grid;
  grid-template-columns: 28px 44px 1fr auto 20px;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-top: 1px solid var(--line);
  cursor: pointer;
  transition: background-color 0.15s;
  position: relative;
}

.scope-display-currency-simple .row:first-of-type {
  border-top: none;
}

.scope-display-currency-simple .row:hover {
  background-color: var(--dex-yellow-soft);
}

/* 选中行 — 左边缘 3px 金黄竖条 + 软黄底 (通用/Binance) */
.scope-display-currency-simple .row.selected {
  background: rgba(247, 147, 26, 0.08);
}

.scope-display-currency-simple .row.selected::before {
  content: "";
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: var(--dex-yellow);
}

.scope-display-currency-simple .row-icon {
  font-size: 14px;
  font-weight: 800;
  color: var(--dex-orange-dark);
  text-align: center;
}

.scope-display-currency-simple .row-code {
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
  font-family: 'SF Mono', 'Menlo', monospace;
  letter-spacing: 0.2px;
}

.scope-display-currency-simple .row-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--sub);
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.scope-display-currency-simple .row-example {
  font-size: 10px;
  font-weight: 600;
  color: var(--sub);
  font-family: 'SF Mono', 'Menlo', monospace;
  text-align: right;
  white-space: nowrap;
}

.scope-display-currency-simple .row.selected .row-code,
.scope-display-currency-simple .row.selected .row-example {
  color: var(--dex-orange-dark);
}

.scope-display-currency-simple .row-check {
  color: var(--dex-yellow);
  flex: none;
}

.scope-display-currency-simple .empty-hint {
  padding: 24px 12px;
  text-align: center;
  font-size: 12px;
  color: var(--sub);
}

/* ===== 底部操作栏 (全宽金黄确定按钮) ===== */
.scope-display-currency-simple .bottom {
  height: 56px;
  background: var(--card);
  border-top: 1px solid var(--line);
  display: flex;
  align-items: center;
  padding: 8px 12px;
  flex: none;
}

.scope-display-currency-simple .btn {
  width: 100%;
  height: 40px;
  border: none;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
  letter-spacing: 0.3px;
}

.scope-display-currency-simple .btn.primary {
  background: var(--dex-yellow);
  color: var(--color-text);
  box-shadow: 0 2px 6px rgba(247, 147, 26, 0.13);
}

.scope-display-currency-simple .btn.primary:hover {
  background: var(--dex-yellow-light);
  transform: translateY(-1px);
  box-shadow: 0 4px 10px rgba(247, 147, 26, 0.16);
}

.scope-display-currency-simple .btn.primary:active {
  transform: translateY(0);
  box-shadow: 0 1px 4px rgba(247, 147, 26, 0.13);
}

/* ===== 确认 Modal (仅保留结构, 按钮改金黄) ===== */
.scope-display-currency-simple .confirm-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10090;
  backdrop-filter: blur(4px);
}

.scope-display-currency-simple .modal-content {
  background: var(--card);
  border-radius: 16px;
  padding: 20px;
  width: 320px;
  max-height: 80vh;
  overflow-y: auto;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.scope-display-currency-simple .modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
}

.scope-display-currency-simple .modal-title {
  font-size: 18px;
  font-weight: 800;
  color: var(--text);
}

.scope-display-currency-simple .modal-close {
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.15s;
  color: var(--sub);
}

.scope-display-currency-simple .modal-close:hover {
  background: var(--soft);
  color: var(--dex-orange-dark);
}

.scope-display-currency-simple .modal-body {
  text-align: center;
  margin-bottom: 16px;
}

.scope-display-currency-simple .modal-icon {
  font-size: 26px;
  margin-bottom: 10px;
}

.scope-display-currency-simple .modal-message {
  font-size: 13px;
  line-height: 1.5;
  color: var(--text);
  margin-bottom: 12px;
}

.scope-display-currency-simple .modal-message strong {
  color: var(--dex-orange-dark);
  font-weight: 800;
}

.scope-display-currency-simple .modal-details {
  background: var(--dex-yellow-soft);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 10px 12px;
  margin-top: 10px;
}

.scope-display-currency-simple .detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px dashed var(--line);
}

.scope-display-currency-simple .detail-row:last-child {
  border-bottom: none;
}

.scope-display-currency-simple .detail-row span:first-child {
  color: var(--sub);
  font-size: 11px;
}

.scope-display-currency-simple .detail-row span:last-child {
  font-size: 11px;
  font-weight: 700;
  text-align: right;
  color: var(--text);
}

.scope-display-currency-simple .modal-actions {
  display: flex;
  gap: 10px;
  margin-top: 16px;
}

.scope-display-currency-simple .modal-btn {
  flex: 1;
  height: 38px;
  border: none;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}

.scope-display-currency-simple .modal-btn.cancel {
  background: var(--soft);
  color: var(--text);
}

.scope-display-currency-simple .modal-btn.cancel:hover {
  background: var(--dex-yellow-light);
}

.scope-display-currency-simple .modal-btn.confirm {
  background: var(--dex-yellow);
  color: var(--color-text);
}

.scope-display-currency-simple .modal-btn.confirm:hover {
  background: var(--dex-yellow-light);
  transform: translateY(-1px);
  box-shadow: 0 4px 10px rgba(247, 147, 26, 0.15);
}

/* ===== 响应式 (小屏全屏) ===== */
@media (max-width: 399px) {
  .scope-display-currency-simple {
    padding: 0;
  }

  .scope-display-currency-simple .phone {
    width: 100%;
    height: 100dvh;
    border-radius: 0;
    box-shadow: none;
  }

  .scope-display-currency-simple .modal-content {
    width: 92%;
    margin: 0 auto;
  }
}
</style>