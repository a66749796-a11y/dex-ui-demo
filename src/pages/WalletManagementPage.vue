<template>
  <div class="wm-page">
    <div class="phone">
      <div class="wm-content">
        <!-- 顶栏 -->
        <header class="wm-top">
          <button class="wm-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
          <h1 class="wm-title">{{ t('wallet.management') }}</h1>
          <span class="wm-spacer"></span>
        </header>

        <!-- 当前钱包卡 (品牌橘黄渐变) -->
        <div class="wm-current-card" @click="goSwitch">
          <div class="wm-cur-icon"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 10h20"/><circle cx="17" cy="15" r="1.5"/></svg></div>
          <div class="wm-cur-info">
            <div class="wm-cur-label">{{ t('wallet_mgr.current_use') }}</div>
            <div class="wm-cur-name">{{ currentName }}</div>
            <div class="wm-cur-addr">{{ shortAddr(currentAddr) }}</div>
          </div>
          <div class="wm-cur-action">
            <span class="wm-cur-arrow">{{ t('common.switch_arrow') }}</span>
          </div>
        </div>

        <!-- 安全 -->
        <div class="wm-section-head">{{ t('settings.security') }}</div>
        <div class="wm-menu">
          <div class="wm-row" @click="goBackup">
            <div class="wm-ico ico-backup"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>
            <div class="wm-text">
              <div class="wm-row-title">{{ t('wallet_mgr.backup') }}</div>
              <div class="wm-row-sub">{{ t('wallet_mgr.export_key') }}</div>
            </div>
            <span v-if="!isBackedUp" class="wm-warn-dot"></span>
            <span class="wm-arrow">›</span>
          </div>
          <!-- Plan B: \u65e0\u5bc6\u7801\u4f53\u9a8c\u4e0b\u9690\u85cf\u4fee\u6539\u5bc6\u7801\u5165\u53e3 (\u9ad8\u7ea7\u7528\u6237\u53ef\u76f4\u63a5\u8bbf\u95ee /wallet/change-password) -->
          <div v-if="false" class="wm-row" @click="goPasswordReset">
            <div class="wm-ico ico-pwd"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg></div>
            <div class="wm-text">
              <div class="wm-row-title">{{ t('wallet.change_password') }}</div>
              <div class="wm-row-sub">{{ t('wallet_mgr.change_password') }}</div>
            </div>
            <span class="wm-arrow">›</span>
          </div>
          <div class="wm-row" @click="toggleBio">
            <div class="wm-ico ico-bio"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 0 0 8 11a4 4 0 1 1 8 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0 0 15.171 17m3.839-1.132c.11-.749.166-1.52.166-2.3 0-5.523-4.477-10-10-10S-1 8.477-1 14"/></svg></div>
            <div class="wm-text">
              <div class="wm-row-title">{{ t('wallet_mgr.biometric') }}</div>
              <div class="wm-row-sub">{{ t('wallet_mgr.biometric_desc') }}</div>
            </div>
            <span class="wm-toggle" :class="{ on: bioEnabled }"></span>
          </div>
          <div class="wm-row" @click="toggleHide">
            <div class="wm-ico ico-eye"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></div>
            <div class="wm-text">
              <div class="wm-row-title">{{ t('wallet_mgr.hide_balance') }}</div>
              <div class="wm-row-sub">{{ t('wallet_mgr.hide_balance_desc') }}</div>
            </div>
            <span class="wm-toggle" :class="{ on: hideBalance }"></span>
          </div>
        </div>

        <!-- 账户 -->
        <div class="wm-section-head">{{ t('wallet.account') }}</div>
        <div class="wm-menu">
          <div class="wm-row" @click="goSwitch">
            <div class="wm-ico ico-wallets"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg></div>
            <div class="wm-text">
              <div class="wm-row-title">{{ t('wallet_mgr.title') }}</div>
              <div class="wm-row-sub">{{ t('wallet_mgr.add_switch') }}</div>
            </div>
            <span class="wm-count-badge">{{ walletCount }}</span>
            <span class="wm-arrow">›</span>
          </div>
          <div class="wm-row" @click="goAddressBook">
            <div class="wm-ico ico-book"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg></div>
            <div class="wm-text">
              <div class="wm-row-title">{{ t('me.address_book') }}</div>
              <div class="wm-row-sub">{{ t('wallet_mgr.address_book_desc') }}</div>
            </div>
            <span class="wm-arrow">›</span>
          </div>
          <div class="wm-row" @click="goConnections">
            <div class="wm-ico ico-link"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></div>
            <div class="wm-text">
              <div class="wm-row-title">{{ t('wallet_mgr.connected_dapps') }}</div>
              <div class="wm-row-sub">{{ t('wallet_mgr.dapp_authorize') }}</div>
            </div>
            <span class="wm-count-badge">{{ connectedCount }}</span>
            <span class="wm-arrow">›</span>
          </div>
        </div>

        <!-- 网络与显示 -->
        <div class="wm-section-head">{{ t('wallet_mgr.network_display') }}</div>
        <div class="wm-menu">
          <div class="wm-row" @click="goNetwork">
            <div class="wm-ico ico-net"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2"/></svg></div>
            <div class="wm-text">
              <div class="wm-row-title">{{ t('wallet_mgr.manage_networks') }}</div>
              <div class="wm-row-sub">当前: {{ chainStore.activeChain.name }} · 已启用 {{ chainStore.enabledChains.length }}</div>
            </div>
            <span class="wm-arrow">›</span>
          </div>
          <div class="wm-row" @click="goCurrency">
            <div class="wm-ico ico-cur">{{ fiat.symbol }}</div>
            <div class="wm-text">
              <div class="wm-row-title">{{ t('wallet_mgr.display_currency') }}</div>
              <div class="wm-row-sub">{{ currentCurrency }}</div>
            </div>
            <span class="wm-arrow">›</span>
          </div>
          <div class="wm-row" @click="goRpc">
            <div class="wm-ico ico-rpc"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></div>
            <div class="wm-text">
              <div class="wm-row-title">{{ t('wallet_mgr.advanced_rpc') }}</div>
              <div class="wm-row-sub">{{ t('wallet_mgr.custom_node') }}</div>
            </div>
            <span class="wm-arrow">›</span>
          </div>
        </div>


        <!-- 危险操作 -->
        <div class="wm-section-head danger">{{ t('wallet_mgr.danger') }}</div>
        <div class="wm-menu">
          <!-- (2026-05-09) "锁定钱包" 按钮已下线: 用户需求 "不要锁".
               函数 onLockWallet 保留为内部 helper, 不再暴露 UI 入口. -->
          <div class="wm-row danger" @click="onResetWallet">
            <div class="wm-ico ico-reset"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></div>
            <div class="wm-text">
              <div class="wm-row-title">{{ t('wallet_mgr.reset') }}</div>
              <div class="wm-row-sub">{{ t('wallet_mgr.delete_all') }}</div>
            </div>
            <span class="wm-arrow">›</span>
          </div>
        </div>

        <!-- 底部安全提示 -->
        <p class="wm-tip"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>DEMO 不会以任何理由索要你的私钥或助记词</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useChainStore } from '@/stores/useChainStore'

import { useLockStore } from '@/stores/useLockStore'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import { useWalletStore } from '@/stores/useWalletStore'
import { isWalletBackedUp } from '@/utils/walletBackupStatus'

const walletProfileStore = useWalletProfileStore()
const walletStore = useWalletStore()
import { toast } from '@/stores/useToastStore'
import { useModal } from '@/composables/useModal'
import { haptic } from '@/utils/haptic'
import {
  isBiometricSupported,
  isBiometricEnrolled,
  enrollBiometric,
  disableBiometric,
} from '@/utils/biometric'
import { useT } from '@/i18n'
import { useFiat } from '@/utils/useFiat'
import { useDisplayCurrencyStore } from '@/stores/useDisplayCurrencyStore'

const { t } = useT()
// 显示币种行的 icon + 副标题跟随全局 displayCurrency
const fiat = useFiat()
const cs = useDisplayCurrencyStore()

const chainStore = useChainStore()

const router = useRouter()
const route = useRoute()

const currentName = ref('主钱包')
const currentAddr = ref('bc1pdemoxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx')
const walletCount = ref(4)
const connectedCount = ref(2)
// 显示 ID + 符号 (跨语言通用), e.g. 'CNY ¥' / 'USD $' / 'BTC ₿'
const currentCurrency = computed(() => {
  const info = cs.getCurrencyInfo()
  return `${info.id} ${info.icon}`
})

// per-wallet 备份状态 (跟 active profile 动态计算)
const isBackedUp = computed(() => {
  const wid = walletProfileStore.activeProfileId || 'default'
  return isWalletBackedUp(wid)
})
const hideBalance = ref(false)

// 生物识别: 接 useLockStore + WebAuthn
const lockStore = useLockStore()
const bioEnabled = computed(() => lockStore.bioEnabled)

function shortAddr(a: string) {
  return a && a.length >= 16 ? a.slice(0, 8) + '...' + a.slice(-6) : a
}

async function toggleBio() {
  haptic.tap()
  if (bioEnabled.value) {
    // 关闭: 清本地凭证
    disableBiometric()
    lockStore.setBioEnabled(false)
    toast.success('已关闭生物识别')
    return
  }
  // 开启: 检测设备能力
  if (!await isBiometricSupported()) {
    toast.warn('当前设备不支持生物识别')
    return
  }
  try {
    // 如未注册 → 拉起系统验证框
    if (!isBiometricEnrolled()) {
      const ok = await enrollBiometric('dex-user', '主钱包')
      if (!ok) return
    }
    lockStore.setBioEnabled(true)
    toast.success('已开启生物识别')
  } catch (e: any) {
    toast.error(e?.message || '开启失败')
  }
}

function toggleHide() { hideBalance.value = !hideBalance.value }

function goBack()           { safeBack(router, route.name as string) }
function goSwitch()         { router.push('/wallet/switch') }
function goBackup() {
  // 带 walletId 让 WalletBackupPage 知道备份哪个 wallet
  const wid = walletProfileStore.activeProfileId
  router.push(wid ? { path: '/wallet/backup', query: { walletId: wid } } : '/wallet/backup')
}
function goPasswordReset()  { router.push('/wallet/change-password') }
function goAddressBook()    { router.push('/wallet/address-book') }
function goConnections()    { router.push('/permissions/current') }
function goNetwork()        { router.push('/wallet/networks') }
function goCurrency()       { router.push('/display/currency') }
function goRpc()            {
  // 默认链 RPC 不可改 (chainStore.updateCustomChain 仅自定义链).
  // 引导用户进 NetworksPage 添加自定义网络覆盖.
  router.push({ path: '/wallet/networks', query: { tab: 'custom' } })
}
const modal = useModal()
// (2026-05-09) onLockWallet 已删除: 用户需求 "不要锁", UI 入口下线.
async function onResetWallet() {
  const ok1 = await modal.confirmSimple({
    title: '重置钱包',
    message: '重置钱包将删除所有本地数据\n请确保已备份助记词!',
    confirmText: '我已备份',
    danger: true,
  })
  if (!ok1) return
  const ok2 = await modal.confirmSimple({
    title: '再次确认',
    message: '此操作不可恢复, 是否继续?',
    confirmText: '继续重置',
    danger: true,
  })
  if (!ok2) return
  // 真重置:
  //   1. lock 所有链 worker (清内存 unlocked)
  //   2. 清所有 dex_ 前缀的 localStorage / sessionStorage key
  //   3. 清 IndexedDB inscriber recovery (异步, 不阻塞)
  //   4. 跳转 /wallet/import (无钱包状态)
  try {
    walletStore.disconnect()
  } catch (e) { console.warn('[reset] disconnect failed:', e) }
  try {
    const lsKeys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && (k.startsWith('dex_') || k.startsWith('wallet') || k === 'profiles')) lsKeys.push(k)
    }
    lsKeys.forEach(k => localStorage.removeItem(k))
    const ssKeys: string[] = []
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i)
      if (k && k.startsWith('dex_')) ssKeys.push(k)
    }
    ssKeys.forEach(k => sessionStorage.removeItem(k))
  } catch (e) { console.warn('[reset] storage clear failed:', e) }
  try {
    indexedDB.deleteDatabase('dex_inscriber')
  } catch { /* 静默 */ }
  toast.success('钱包已重置')
  setTimeout(() => { window.location.href = '/wallet/import' }, 500)
}
</script>

<style scoped>
.wm-page { background: var(--bg); color: var(--text); min-height: 100%; }
.wm-page .phone { background: var(--bg); }
.wm-content { padding: 0 14px 24px; }

/* 顶栏 */
.wm-top {
  display: grid;
  grid-template-columns: 32px 1fr 32px;
  align-items: center;
  padding: 12px 0;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 5;
}
.wm-back {
  width: 32px; height: 32px;
  border: none;
  background: transparent;
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
  cursor: pointer;
}
.wm-title {
  font-size: 16px;
  font-weight: 800;
  margin: 0;
  text-align: center;
  color: var(--text);
}
.wm-spacer { width: 32px; }

/* 当前钱包卡 — 透明浅灰底 黑字+灰字 */
.wm-current-card {
  display: grid;
  grid-template-columns: 56px 1fr auto;
  gap: 12px;
  align-items: center;
  padding: 16px 14px;
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  cursor: pointer;
  margin-top: 8px;
  transition: transform 0.15s;
}
.wm-current-card:active { transform: scale(0.99); }
.wm-cur-icon {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: var(--soft);
  display: grid;
  place-items: center;
  font-size: 28px;
}
.wm-cur-info { min-width: 0; overflow: hidden; }
.wm-cur-label {
  font-size: 11px;
  color: var(--sub);
  margin-bottom: 2px;
}
.wm-cur-name {
  font-size: 16px;
  font-weight: 900;
  margin-bottom: 4px;
}
.wm-cur-addr {
  font-size: 11px;
  color: var(--sub);
  font-family: 'SF Mono', Menlo, monospace;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wm-cur-arrow {
  font-size: 12px;
  font-weight: 700;
  background: var(--bg);
  border: 1px solid var(--line);
  color: var(--sub);
  padding: 6px 10px;
  border-radius: 999px;
  white-space: nowrap;
}

/* 区段标题 */
.wm-section-head {
  font-size: 12px;
  font-weight: 700;
  color: var(--sub);
  padding: 18px 4px 8px;
}
.wm-section-head.danger { color: #f45b73; }

/* 菜单卡 */
.wm-menu {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  overflow: hidden;
}
.wm-row {
  display: grid;
  grid-template-columns: 36px 1fr auto auto;
  gap: 12px;
  align-items: center;
  padding: 14px;
  cursor: pointer;
  border-bottom: 1px solid var(--line);
}
.wm-row:last-child { border-bottom: none; }
.wm-row:active { background: var(--soft); }
.wm-row.danger .wm-row-title { color: #f45b73; }

.wm-ico {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-size: 18px;
  font-weight: 900;
}
.ico-backup { background: linear-gradient(135deg, rgba(244,91,115,0.14), rgba(255,180,70,0.08)); }
.ico-pwd    { background: linear-gradient(135deg, rgba(247, 147, 26, 0.14), rgba(112, 122, 138, 0.08)); }
.ico-bio    { background: linear-gradient(135deg, rgba(25, 195, 125, 0.14), rgba(128,229,179,0.08)); }
.ico-eye    { background: var(--soft); }
.ico-wallets, .ico-book, .ico-link { background: linear-gradient(135deg, rgba(247, 147, 26, 0.16), rgba(247, 147, 26, 0.06)); }
.ico-net, .ico-cur, .ico-rpc       { background: linear-gradient(135deg, rgba(247, 147, 26, 0.14), rgba(112, 122, 138, 0.08)); }
.ico-cur                            { color: #F7931A; font-size: 20px; }
.ico-about, .ico-help               { background: var(--soft); }
.ico-lock, .ico-reset               { background: rgba(244,91,115,0.10); }

.wm-text { min-width: 0; overflow: hidden; }
.wm-row-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
}
.wm-row-sub {
  font-size: 11px;
  color: var(--sub);
  margin-top: 3px;
}
.wm-arrow {
  font-size: 18px;
  color: var(--sub);
}
.wm-warn-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f45b73;
}
.wm-count-badge {
  font-size: 11px;
  font-weight: 800;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  padding: 1px 8px;
  border-radius: 999px;
  min-width: 20px;
  text-align: center;
}

/* Toggle 开关 */
.wm-toggle {
  width: 36px;
  height: 22px;
  border-radius: 999px;
  background: var(--soft);
  position: relative;
  transition: all 0.18s;
  border: 1px solid var(--line);
}
.wm-toggle::before {
  content: '';
  position: absolute;
  top: 2px; left: 2px;
  width: 16px; height: 16px;
  border-radius: 50%;
  background: #fff;
  transition: all 0.18s;
  box-shadow: 0 1px 3px rgba(0,0,0,0.2);
}
.wm-toggle.on {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  border-color: #F7931A;
}
.wm-toggle.on::before { transform: translateX(14px); }

/* 底部 tip */
.wm-tip {
  margin: 18px 0 0;
  padding: 12px 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.06), rgba(247, 147, 26, 0.02));
  border-left: 3px solid #F7931A;
  border-radius: 8px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--sub);
}
</style>
