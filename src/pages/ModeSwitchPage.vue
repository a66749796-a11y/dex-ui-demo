<template>
  <div class="scope-mode-switch">
    <div class="phone">

      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">模式切换</div>
          </div>
        </div>

        <!-- 模式选择卡片 -->
        <div class="card">
          <div 
            class="switch-row" 
            :class="{ selected: activeMode === 'dex' }"
            @click="selectMode('dex')">
            <div class="switch-left">
              <div class="switch-icon">⇄</div>
              <div>
                <div class="switch-name">DEX</div>
                <div class="switch-sub">交易区、订单、资产、交易对页面</div>
              </div>
            </div>
            <div class="tag" v-if="activeMode === 'dex'">{{ t('common.current') }}</div>
          </div>
          <div 
            class="switch-row" 
            :class="{ selected: activeMode === 'mainnet' }"
            @click="selectMode('mainnet')">
            <div class="switch-left">
              <div class="switch-icon">🌐</div>
              <div>
                <div class="switch-name">{{ t('btc_wallet.mode.mainnet') }}</div>
                <div class="switch-sub">主网资产、地址、回提与确认</div>
              </div>
            </div>
            <div class="arrow">›</div>
          </div>
        </div>

        <!-- 说明卡片 -->
        <div class="card warn">
          <div style="font-weight:800;">{{ t('common.description') }}</div>
          <div style="margin-top:8px;font-size:14px;line-height:1.6;">
            DEX 与主网只是页面模式切换，实际资产仍由当前钱包地址控制，切换不会改变资产归属。
          </div>
        </div>

        <!-- 底部安全区域 -->
        <div class="bottom-safe"></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack, safeReadNavMode, safeWriteNavMode } from '../utils/navigation'
import { toast } from '../stores/useToastStore'
import { useT } from '@/i18n'

const { t } = useT()






const router = useRouter()
const route = useRoute()

// : activeMode 初值读 sessionStorage 以正确高亮当前模式
// (历史 bug: 硬编码 'dex' 导致即使用户在 wallet 模式打开此页也显示 dex 高亮)
const activeMode = ref<'dex' | 'mainnet'>(safeReadNavMode() === 'wallet' ? 'mainnet' : 'dex')

// 导航方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const selectMode = (mode: 'dex' | 'mainnet') => {
  if (mode === activeMode.value) return
  
  activeMode.value = mode
  
  // : 显式写 sessionStorage + toast 提示, 与 gotoDex/gotoWallet 行为一致
  // (用 replace 让 back 不回切换页)
  if (mode === 'dex') {
    safeWriteNavMode('dex')
    toast.info('已切换到交易所')
    router.replace('/')
  } else {
    safeWriteNavMode('wallet')
    toast.info('已切换到主网钱包')
    router.replace('/wallet/btc')
  }
}
</script>

<style scoped>
.scope-mode-switch .phone {
  background: var(--color-bg);
  min-height: 100%;
}

.scope-mode-switch .status {
  height: var(--button-height-sm);
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 var(--space-xs) var(--space-xxs);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.scope-mode-switch .content {
  padding: var(--space-sm) var(--space-sm) calc(var(--space-2xl) * 3);
}

/* 顶部标题栏 */
.scope-mode-switch .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  padding: var(--space-xs) 0 var(--space-sm);
}

.scope-mode-switch .topbar .left {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.scope-mode-switch .back {
  font-size: var(--font-size-4xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  user-select: none;
  padding: var(--space-xxs);
  border-radius: var(--radius-sm);
}

.scope-mode-switch .back:active {
  background: var(--color-soft);
}

.scope-mode-switch .title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
  letter-spacing: -0.5px;
}

/* 卡片样式 */
.scope-mode-switch .card {
  background: var(--color-card);
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-line);
  padding: var(--space-md) var(--space-lg);
  margin-top: var(--space-md);
}

.scope-mode-switch .card.warn {
  background: #fff7f8;
  border: 1px solid #f7d6dd;
  color: #5f6876;
}

/* 模式切换行 */
.scope-mode-switch .switch-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--space-md) 0;
  border-top: 1px solid var(--color-line);
  cursor: pointer;
  user-select: none;
}

.scope-mode-switch .switch-row:first-child {
  border-top: none;
}

.scope-mode-switch .switch-row.selected {
  background: var(--color-soft);
  margin: calc(-1 * var(--space-md)) calc(-1 * var(--space-lg));
  padding: var(--space-md) var(--space-lg);
  border-radius: var(--radius-md);
}

.scope-mode-switch .switch-row:active {
  opacity: 0.8;
}

.scope-mode-switch .switch-left {
  display: flex;
  gap: var(--space-sm);
  align-items: center;
}

.scope-mode-switch .switch-icon {
  width: var(--icon-size-xl);
  height: var(--icon-size-xl);
  border-radius: var(--radius-md);
  background: var(--color-soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-xl);
  color: var(--color-text);
  flex: none;
}

.scope-mode-switch .switch-name {
  font-size: var(--font-size-lg);
  font-weight: 800;
}

.scope-mode-switch .switch-sub {
  font-size: var(--font-size-xs);
  color: var(--color-sub);
  margin-top: var(--space-xxs);
}

/* 标签 */
.scope-mode-switch .tag {
  background: #edf9ef;
  color: var(--green);
  font-size: var(--font-size-sm);
  font-weight: 800;
  padding: var(--space-xxs) var(--space-sm);
  border-radius: 999px;
  white-space: nowrap;
}

/* 箭头 */
.scope-mode-switch .arrow {
  color: #b3bac5;
  font-size: var(--font-size-xl);
  font-weight: 700;
  white-space: nowrap;
}

/* 底部安全区域 */
.scope-mode-switch .bottom-safe {
  height: calc(var(--space-2xl) * 2);
}
</style>