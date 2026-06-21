<template>
  <div class="scope-me">
    <div class="phone">
      <div class="content">
        <div class="topbar">
          <div class="profile">
            <div class="avatar" @click="$router.push('/profile/edit')">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            </div>
            <div class="profile-main">
              <div class="name">{{ t('me.brand_name') }}</div>
              <div class="sub">
                <span v-if="uidDisplay">UID {{ uidDisplay }}</span>
                <span class="tag">{{ walletStore.isConnected ? t('me.wallet_imported') : t('me.wallet_not_imported') }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="wallet-card">
          <div class="wallet-top">
            <div>
              <div class="wallet-label">{{ t('me.wallet_overview') }}</div>
              <div class="wallet-value">{{ walletDisplayValue }} <span class="wallet-unit">{{ fiat.code.value }}</span></div>
              <div class="wallet-sub">
                {{ walletDisplayAddress }}
                <span v-if="evmEnsName" class="ens-tag">· ↪ {{ evmEnsName }}</span>
                <span v-if="walletDisplayNetwork"> · {{ walletDisplayNetwork }}</span>
              </div>
            </div>
            <button class="switch-btn" @click="goToWalletSwitch">{{ t('wallet.management') }}</button>
          </div>

          <div class="wallet-actions">
            <button class="wallet-action" @click="goToTransferIn">{{ t('me.transfer_in') }}</button>
            <button class="wallet-action" @click="goToTransferOut">{{ t('me.transfer_out') }}</button>
            <button class="wallet-action" @click="goToBill">{{ t('me.bill') }}</button>
          </div>
        </div>

        <!-- 外观主题: 菜单条样式 (label + 紧凑 pill 选择器) -->
        <div class="theme-row">
          <div class="theme-row-label">
            <span class="theme-row-icon">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r="2.5"/><path d="M17.08 10.58A7 7 0 0 1 12 19a7 7 0 1 1 0-14c1.12 0 2.17.26 3.1.73"/><circle cx="7.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="15" r="1.5"/><circle cx="12" cy="17" r="1.5"/></svg>
            </span>
            <span>{{ t('me.theme') }}</span>
          </div>
          <div class="theme-pills">
            <button
              v-for="opt in themeOptions"
              :key="opt.id"
              :class="['theme-pill', 'tp-' + opt.id, { active: theme === opt.id }]"
              @click="setTheme(opt.id)"
              :aria-pressed="theme === opt.id"
              :title="opt.label">
              <span class="tp-dot"></span>
              <span class="tp-text">{{ opt.label }}</span>
            </button>
          </div>
        </div>

        <div class="grid" v-if="quickActions.length > 0">
          <div 
            v-for="quick in quickActions" 
            :key="quick.id"
            class="quick" 
            @click="handleQuickAction(quick.id)">
            <div class="quick-icon">{{ quick.icon }}</div>
            <div class="quick-title">{{ quick.title }}</div>
          </div>
        </div>

        <div class="group">
          <div class="group-title">{{ t('me.section.account') }}</div>

          <div 
            v-for="item in accountItems" 
            :key="item.id"
            class="item" 
            @click="goToAccountItem(item.id)">
            <div class="item-left">
              <div class="item-icon" v-html="item.icon"></div>
              <div>
                <div class="item-main">{{ item.title }}</div>
                <div class="item-sub">{{ item.subtitle }}</div>
              </div>
            </div>
            <div class="item-right">{{ item.action }} <span>›</span></div>
          </div>
        </div>


      </div>

      <!-- [SAFETY-NEUTERED] 推荐人/返佣组件已移除(纯 UI 展示版不含返佣体系)。 -->

      <!-- Bottom nav is in App.vue -->
    </div>

    <!-- 🌐 语言选择: 调用 useModal().pickLanguage() ( ModalManager) -->
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useWalletStore } from '../stores/useWalletStore'
import { usePriceStore } from '../stores/usePriceStore'
import { useFiat } from '../utils/useFiat'
import { useEvmStore } from '../stores/useEvmStore'
import { useThemeStore } from '@/stores/useThemeStore'
import { useLocaleStore } from '@/stores/useLocaleStore'
import { useT, getLocaleMeta } from '@/i18n'
import { useModal } from '@/composables/useModal'
import { gotoWallet } from '@/utils/navigation'
import { computed, onMounted } from 'vue'
// 2026-05-13 用户反馈: 'DEX 的我的页 当前钱包总览资产也是显示 L2 链上的资产'.
// → 这里钱包总览改成 DEMO L2 资产合计 (active channels BTC + 协议资产估值).
import { useChannelStore } from '@/stores/useChannelStore'
import { useDexChainAssetsStore } from '@/stores/useDexChainAssetsStore'
import { useInscriptionFloorStore } from '@/stores/useInscriptionFloorStore'
// [SAFETY-NEUTERED] ReferrerSetting(推荐人/返佣)组件已删除。

const { t } = useT()





const router = useRouter()
const walletStore = useWalletStore()
const priceStore = usePriceStore()
const channelStore = useChannelStore()
const chainAssetsStore = useDexChainAssetsStore()
const floorStore = useInscriptionFloorStore()

// === 主题切换 (DEMO 橘黄白 / 清白 / 深夜黑) ===
const { theme, setTheme, themeOptions } = useThemeStore()

// v3.2 全局货币响应
const fiat = useFiat()

// tokenCny: priceStore 优先, 没价就走 floorStore (floor sats × BTC 价).
// 跟 BtcWalletPage 同算法, 这里内联一份 — DEX MePage 'DEMO 链总览' 用.
function tokenCnyLocal(symbol: string, amount: number): number {
  if (!symbol || !Number.isFinite(amount) || amount <= 0) return 0
  const direct = priceStore.bySymbol(symbol)
  if (direct && direct.cny > 0) return amount * direct.cny
  const floorSats = floorStore.getFloor(symbol)
  if (floorSats > 0) {
    const pBtc = priceStore.bySymbol('BTC')
    if (pBtc && pBtc.cny > 0) return amount * floorSats * pBtc.cny / 1e8
  }
  return 0
}

// 2026-05-13 用户需求: 'DEX 的我的页 当前钱包总览资产 显示 L2 链上的资产'.
// 钱包总览 = DEMO L2 (active channels BTC + 协议资产法币和).
// 不读 walletStore.balance (那是 L1 主网 BTC, 跟 DEX 语义无关).
const walletDisplayValue = computed(() => {
  if (!walletStore.isConnected) return '--'
  let totalCny = 0
  // 1) DEMO 链 BTC = 按地址 summary 总聪 (2026-06-05 L2 资产总额写入逻辑, 与 BtcWalletPage 一致).
  //    原"active channel userBalanceSat 累加"是 L2 indexer 卡 height=0 时代的过时兜底;
  //    DEMO L2 已端到端打通, 真实余额走 /api/dex-l2 summary 的 Type='*' 总聪 (chainAssetsStore.totalSats).
  const plainSats = chainAssetsStore.totalSats || 0
  const pBtc = priceStore.bySymbol('BTC')
  if (pBtc) totalCny += (plainSats / 1e8) * pBtc.cny
  // 2) DEMO L2 协议资产 (BRC-20/Runes/ORDX 映射到 L2 channel)
  for (const a of chainAssetsStore.assetList) {
    if (!a.protocol || !a.ticker) continue
    const prec = Number(a.precision) || 0
    const amtRaw = Number(a.amount) || 0
    const amt = prec > 0 ? amtRaw / 10 ** prec : amtRaw
    if (amt <= 0) continue
    totalCny += tokenCnyLocal(a.ticker, amt)
  }
  return fiat.fromCny(totalCny, { fractionDigits: 2, withSymbol: false })
})

const walletDisplayAddress = computed(() => {
  if (!walletStore.isConnected || !walletStore.shortAddress) {
    return t('me.wallet_not_imported')
  }
  return walletStore.shortAddress
})

// UID — 由真实钱包地址派生的稳定短 ID (不再写死 10249381 假数据).
//   - 未连钱包 → 空 (UID 行隐藏)
//   - 已连钱包 → 对地址做 FNV-1a hash, 取 8 位十进制, 同地址恒定、不同地址相异.
const uidDisplay = computed(() => {
  const addr = walletStore.account?.address
  if (!addr) return ''
  let h = 0x811c9dc5
  for (let i = 0; i < addr.length; i++) {
    h ^= addr.charCodeAt(i)
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0
  }
  // 映射到 8 位区间 [10000000, 99999999], 形如真实 UID
  return String(10000000 + (h % 90000000))
})

const walletDisplayNetwork = computed(() => {
  // 不显示钱包网络信息
  return ''
})

// EVM ENS 反向解析名 (如果用户 EVM 地址有 ENS, 显示在地址后)
const evmStore = useEvmStore()
const evmEnsName = computed(() => evmStore.ensName || '')


// Quick actions
interface QuickAction { id: string; icon: string; title: string }
const quickActions: QuickAction[] = [
  // 订单已移至账户管理区 (预留运行时动态插入)
]

// === 语言选择状态 (必须在 accountItems 之前声明, 因为项的 subtitle 读 currentLanguageLabel) ===
const localeStore = useLocaleStore()
const modal = useModal()
/** 当前语言的 native 名 (带 emoji 国旗) */
const currentLanguageLabel = computed(() => {
  const meta = getLocaleMeta(localeStore.locale)
  return meta ? `${meta.flag} ${meta.native}` : '中文'
})

// Account management items (v3.3 computed 跟随 locale 切换)
const svgIcon = (d: string, w = 20) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`
const accountItems = computed(() => [
  { id: 'deploy-market', icon: svgIcon('<path d="M3 21h18"/><path d="M5 21V8l7-5 7 5v13"/>'), title: '部署市场', subtitle: '给资产开撮合市场', action: '开市场' },
  { id: 'wallet', icon: svgIcon('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 10h20"/><circle cx="17" cy="15" r="1.5"/>'), title: t('wallet.management'), subtitle: t('me.sub.wallet'), action: t('me.action.manage') },
  { id: 'display-currency', icon: svgIcon('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2"/>'), title: t('me.display_currency'), subtitle: t('me.sub.display_currency'), action: t('me.action.set') },
  { id: 'network-status', icon: svgIcon('<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1"/>'), title: t('me.network_status'), subtitle: t('me.sub.network_status'), action: t('me.action.view') },
  { id: 'security', icon: svgIcon('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'), title: t('me.security_settings'), subtitle: t('me.sub.security'), action: t('me.action.set') },
  { id: 'price-alerts', icon: svgIcon('<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>'), title: t('me.price_alerts'), subtitle: t('me.sub.price_alerts'), action: t('me.action.manage') },
  { id: 'address-book', icon: svgIcon('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'), title: t('me.address_book'), subtitle: t('me.sub.address_book'), action: t('me.action.view') },
  { id: 'language', icon: svgIcon('<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10"/><path d="M12 2a15.3 15.3 0 0 0-4 10 15.3 15.3 0 0 0 4 10"/>'), title: t('me.language_label'), subtitle: currentLanguageLabel.value, action: t('me.action.choose') },
])


// Navigation methods
const goToWalletSwitch = () => {
  // : dex → wallet 显式切模式 (进入钱包管理属长停留)
  gotoWallet(router, '/wallet/management', { from: 'dex' })
}

// DEX 「我的」页的转入/转出 — 裸跳, 对齐 DEMO 钱包 BtcWalletPage 交互模式
// (方案 A: 取消浮层)
const goToTransferIn = () => {
  gotoWallet(router, '/receive', { from: 'dex', keepNavMode: true })
}

const goToTransferOut = () => {
  gotoWallet(router, '/send', { from: 'dex', keepNavMode: true })
}

const goToBill = () => {
  router.push('/bill')
}

const handleQuickAction = (_id: string) => {
  // 已禁用 (快捷入口已调整到账户管理区)
}

const goToAccountItem = (id: string) => {
  // 语言选择 — 开 BottomSheet (走全局 ModalManager, 不再本页维护 ref)
  if (id === 'language') {
    modal.pickLanguage()
    return
  }

  const routes: Record<string, string> = {
    'wallet': '/wallet/management',
    'display-currency': '/display/currency',
    'network-status': '/network/status',
    // Plan B: 无密码体验下 security 菜单跳到钱包管理页 (含备份/生物识别) 而不是修改密码
    'security': '/wallet/management',
    'price-alerts': '/price-alerts',
    'address-book': '/wallet/address-book',
    'deploy-market': '/open-market',
  }
  if (routes[id]) router.push(routes[id])
}

onMounted(() => {
  priceStore.start()
  // 2026-05-13: 主动拉 DEMO L2 通道数据, 让"钱包总览"第一时间有 BTC 合计.
  //   chainAssetsStore 是被动 store (由 交易所页 / BtcWalletPage push),
  //   用户去过那俩页就有协议资产; 没去过这里就显 channel BTC 部分, 协议=0.
  channelStore.loadAll().catch(() => { /* 静默 */ })
})
</script>

<style scoped>
.scope-me {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --green: #19c37d;
  --red: #f45b73;
}
:root.theme-dark .scope-me {
  --bg: #111114;
  --card: #1c1c21;
  --soft: #2a2a30;
  --line: #333339;
  --text: #e8e8ec;
  --sub: #707A8A;
  --blue: #F7931A;
}

.scope-me * {
  box-sizing: border-box;
}

.scope-me {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: transparent;
  display: flex;
  width: 100%;
  min-height: 100%;
  justify-content: center;
  padding: 0;
  color: var(--text);
}

.scope-me .phone {
  width: 100%;
  min-height: 100%;
  background: var(--bg);
  position: relative;
}

.scope-me .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

.scope-me .content {
  padding: 10px 16px 16px;
}

.scope-me .topbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;  /* 缩小间距 */
  padding: 6px 0 4px;  /* 缩小内边距 */
}

.scope-me .profile {
  display: flex;
  align-items: center;
  gap: 12px;  /* 缩小间距 */
}

.scope-me .avatar {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  /* DEMO 浅色调: 浅橙底 + 橙描边 + 橙 icon (柔和, 与界面整体不抢戏) */
  background: rgba(247, 147, 26, 0.08);
  border: 1.5px solid rgba(247, 147, 26, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-3xl);
  color: #F7931A;
  font-weight: 900;
  cursor: pointer;
}

.scope-me .profile-main {
  padding-top: 2px;
}

.scope-me .name {
  font-size: var(--font-size-2xl);  /* 缩小 */
  font-weight: 900;
  letter-spacing: -0.3px;  /* 调整 */
  line-height: 1.05;
}

.scope-me .sub {
  margin-top: 6px;  /* 缩小上边距 */
  font-size: var(--font-size-sm);  /* 缩小字体 */
  color: var(--sub);
  display: flex;
  align-items: center;
  gap: 6px;  /* 缩小间距 */
}

.scope-me .tag {
  background: transparent;
  color: #28b86d;
  font-size: 10px;  /* 更小字体 */
  font-weight: 800;
  padding: 4px 8px;  /* 缩小内边距 */
  border-radius: 999px;
}

.scope-me .top-actions {
  display: flex;
  gap: 10px;
  font-size: var(--font-size-xl);
  color: var(--text);
  padding-top: 6px;
}

.scope-me .top-actions span {
  cursor: pointer;
}

.scope-me .wallet-card {
  margin-top: 16px;
  /* (2026-05-12 ) 透明浅灰底 黑字+灰字, 与 BtcWalletPage hero / DEX HomePage overview 一致 */
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 20px;
  padding: 16px 16px 14px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.scope-me .wallet-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.scope-me .wallet-label {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.scope-me .wallet-value {
  margin-top: 8px;
  font-size: var(--font-size-3xl);
  font-weight: 900;
  letter-spacing: -0.9px;
  line-height: 0.95;
  color: var(--text);
}

.scope-me .wallet-unit {
  font-size: var(--font-size-lg);
  font-weight: 800;
  margin-left: 6px;
  color: var(--text);
}

.scope-me .wallet-sub {
  margin-top: 8px;
  font-size: var(--font-size-sm);
  color: var(--sub);
}
.scope-me .ens-tag {
  margin-left: 4px;
  color: var(--orange, #f7931a);
  font-weight: 600;
}

.scope-me .switch-btn {
  height: 34px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--bg);
  color: var(--sub);
  font-size: var(--font-size-sm);
  font-weight: 800;
  cursor: pointer;
}
.scope-me .switch-btn:hover { background: var(--line); }

.scope-me .wallet-actions {
  margin-top: 14px;  /* 缩小上边距 */
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;  /* 缩小间距 */
}

.scope-me .wallet-action {
  height: 38px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--bg);
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: 800;
  cursor: pointer;
  transition: background 0.15s;
}
.scope-me .wallet-action:hover { background: var(--line); }

/* === 外观主题: 菜单条样式 === */
.scope-me .theme-row {
  margin-top: 16px;
  padding: 12px 14px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.scope-me .theme-row-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
  flex-shrink: 0;
}
.scope-me .theme-row-icon { font-size: 16px; }
.scope-me .theme-pills {
  display: flex;
  gap: 6px;
  background: var(--soft);
  border-radius: 999px;
  padding: 3px;
}
.scope-me .theme-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 999px;
  background: transparent;
  border: none;
  font-size: 12px;
  font-weight: 700;
  color: var(--sub);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: all 0.18s;
}
.scope-me .theme-pill:active { transform: scale(0.94); }
.scope-me .theme-pill.active {
  background: var(--card);
  color: var(--text);
  box-shadow: 0 1px 4px rgba(0,0,0,0.08);
}
:root.theme-dark .scope-me .theme-pill.active {
  background: #2A2A2E;
  color: #F7931A;
}
.scope-me .tp-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex-shrink: 0;
  border: 1px solid rgba(0,0,0,0.08);
}
.scope-me .tp-dex .tp-dot {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  border-color: #F5E8C6;
}
.scope-me .tp-light .tp-dot {
  background: linear-gradient(135deg, #FFFFFF, #EAECEF);
  border-color: #C8CDD3;
}
.scope-me .tp-dark .tp-dot {
  background: linear-gradient(135deg, #232327, #0E0E10);
  border-color: #2A2A2E;
}

.scope-me .grid {
  margin-top: 20px;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px 10px;
}

.scope-me .quick {
  text-align: center;
  cursor: pointer;
}

.scope-me .quick-icon {
  width: 58px;
  height: 58px;
  margin: 0 auto 9px;
  border-radius: 18px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-3xl);
  border: 1px solid #edf0f4;
}

.scope-me .quick-title {
  font-size: var(--font-size-md);
  font-weight: 700;
  white-space: nowrap;
}

.scope-me .group {
  margin-top: 18px;  /* 缩小上边距 */
  background: var(--card);
  border-radius: 18px;  /* 缩小圆角 */
  border: 1px solid var(--line);
  overflow: hidden;
}

.scope-me .group-title {
  padding: 14px 16px 6px;  /* 缩小内边距 */
  font-size: var(--font-size-sm);  /* 缩小字体 */
  color: var(--sub);
  font-weight: 700;
}

.scope-me .item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-top: 1px solid var(--line);
  cursor: pointer;
  background: var(--card);
}

.scope-me .item:first-of-type {
  border-top: none;
}

.scope-me .item-left {
  display: flex;
  align-items: center;
  gap: 10px;  /* 缩小间距 */
}

.scope-me .item-icon {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-lg);
  color: var(--text);
}

.scope-me .item-main {
  font-size: var(--font-size-lg);  /* 缩小 */
  font-weight: 800;
  line-height: 1.1;
}

.scope-me .item-sub {
  margin-top: 4px;  /* 缩小上边距 */
  font-size: var(--font-size-sm);  /* 缩小字体 */
  color: var(--sub);
}

.scope-me .item-right {
  display: flex;
  align-items: center;
  gap: 8px;  /* 缩小间距 */
  color: var(--sub);
  font-size: var(--font-size-sm);  /* 缩小字体 */
  font-weight: 700;
}


</style>
