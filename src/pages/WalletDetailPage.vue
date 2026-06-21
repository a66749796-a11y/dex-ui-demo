<template>
  <div class="wd-page">
    <div class="phone">
      <div class="wd-content">
        <header class="wd-top">
          <button class="wd-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
          <h1 class="wd-title">{{ wallet.name }}</h1>
          <button class="wd-more" @click="onMore">⋯</button>
        </header>

        <!-- 钱包概览 -->
        <div class="wd-hero">
          <div class="wd-hero-icon" :style="{ background: wallet.color }">{{ wallet.emoji }}</div>
          <div class="wd-hero-name">{{ wallet.name }}</div>
          <div class="wd-hero-tags">
            <span class="wd-tag" :class="'tag-' + wallet.kind">{{ kindLabel(wallet.kind) }}</span>
          </div>
          <div class="wd-hero-balance">
            {{ fiat.fromCny(totalBalance, { fractionDigits: 2 }) }}
          </div>
          <div class="wd-hero-sub">{{ t('walletDetail.hero_sub', { n: chainBalances.length }) }}</div>
        </div>

        <!-- 快速操作 -->
        <div class="wd-actions">
          <button class="wd-action-btn" @click="onCopyMain">
            <span>📋</span><span>{{ t('receive.copy_address') }}</span>
          </button>
          <button class="wd-action-btn" @click="onShowQR">
            <span>▣</span><span>{{ t('wallet.qr_code') }}</span>
          </button>
          <button class="wd-action-btn" @click="onExport">
            <span>🔐</span><span>{{ t('common.export') }}</span>
          </button>
        </div>

        <!-- Tab 切换 -->
        <div class="wd-tabs">
          <span
            v-for="tb in tabs"
            :key="tb.id"
            :class="{ active: tab === tb.id }"
            @click="tab = tb.id as any">
            {{ tb.label }}
            <i v-if="tb.count" class="wd-tab-badge">{{ tb.count }}</i>
          </span>
        </div>

        <!-- 多链资产 -->
        <div v-if="tab === 'chains'" class="wd-list">
          <div
            v-for="cb in chainBalances"
            :key="cb.chain.id"
            class="wd-chain-row"
            @click="onChainClick(cb.chain.id)">
            <div class="wd-chain-icon" :style="{ background: cb.chain.bgGradient }">{{ cb.chain.emoji }}</div>
            <div class="wd-chain-info">
              <div class="wd-chain-name">{{ cb.chain.name }}</div>
              <div class="wd-chain-addr">{{ shortAddr(cb.address) }}</div>
            </div>
            <div class="wd-chain-bal">
              <div class="wd-chain-amount">{{ cb.amount }} {{ cb.chain.symbol }}</div>
              <div class="wd-chain-fiat">{{ fiat.fromCny(cb.fiat, { fractionDigits: 2 }) }}</div>
            </div>
          </div>
        </div>

        <!-- HD 派生地址 -->
        <div v-else-if="tab === 'addresses'" class="wd-list">
          <div class="wd-section-tip">{{ t('walletDetail.section_addr_tip', { n: derivedAddresses.length }) }}</div>
          <div
            v-for="(a, idx) in derivedAddresses"
            :key="a.path"
            class="wd-addr-row"
            @click="onAddrClick(a)">
            <div class="wd-addr-num">{{ idx }}</div>
            <div class="wd-addr-info">
              <div class="wd-addr-path">{{ a.path }}</div>
              <div class="wd-addr-text">{{ shortAddr(a.address) }}</div>
            </div>
            <div class="wd-addr-bal">
              <div class="wd-addr-amount">{{ a.balance }} BTC</div>
              <div v-if="a.txCount > 0" class="wd-addr-tx">{{ t('walletDetail.addr_tx_count', { n: a.txCount }) }}</div>
              <div v-else class="wd-addr-empty">{{ t('walletDetail.addr_unused') }}</div>
            </div>
          </div>
          <button class="wd-add-addr-btn" @click="onAddDerivedAddr">
            {{ t('walletDetail.btn_derive_new') }}
          </button>
        </div>

        <!-- 交易历史 -->
        <div v-else-if="tab === 'history'" class="wd-list">
          <div
            v-for="tx in txHistory"
            :key="tx.id"
            class="wd-tx-row"
            @click="onTxClick(tx)">
            <div class="wd-tx-icon" :class="tx.type">
              {{ tx.type === 'send' ? '↑' : tx.type === 'receive' ? '↓' : '⇌' }}
            </div>
            <div class="wd-tx-info">
              <div class="wd-tx-title">{{ tx.title }}</div>
              <div class="wd-tx-time">{{ tx.time }}</div>
            </div>
            <div class="wd-tx-bal">
              <div class="wd-tx-amount" :class="tx.type === 'receive' ? 'up' : 'down'">
                {{ tx.type === 'receive' ? '+' : '-' }}{{ tx.amount }}
              </div>
              <div class="wd-tx-status" :class="tx.status">{{ tx.statusText }}</div>
            </div>
          </div>
          <div v-if="!txHistory.length" class="wd-empty">{{ t('history.empty') }}</div>
        </div>

        <!-- 设置 -->
        <div v-else-if="tab === 'settings'" class="wd-menu">
          <div class="wd-menu-row" @click="onRename">
            <span class="wd-menu-ico">✏️</span>
            <span class="wd-menu-text">{{ t('walletDetail.menu_rename') }}</span>
            <span class="wd-menu-arrow">›</span>
          </div>
          <div class="wd-menu-row" @click="onExport">
            <span class="wd-menu-ico">🔐</span>
            <span class="wd-menu-text">{{ t('walletDetail.menu_export') }}</span>
            <span class="wd-menu-arrow">›</span>
          </div>
          <!-- .3 / 4.4: per-wallet 链偏好入口 -->
          <div class="wd-menu-row" @click="chainPrefsOpen = true">
            <span class="wd-menu-ico">⛓️</span>
            <span class="wd-menu-text">{{ t('walletDetail.menu_chain_prefs') || '链偏好 (隐藏 / 默认)' }}</span>
            <span class="wd-menu-arrow">›</span>
          </div>
          <!-- : 备注 -->
          <div class="wd-menu-row" @click="onEditNotes">
            <span class="wd-menu-ico">📝</span>
            <span class="wd-menu-text">{{ t('walletDetail.menu_notes') || '备注' }}</span>
            <span v-if="profile?.notes" class="wd-menu-sub">{{ profile.notes.slice(0, 16) }}{{ profile.notes.length > 16 ? '…' : '' }}</span>
            <span class="wd-menu-arrow">›</span>
          </div>
          <div class="wd-menu-row" @click="onChangePath">
            <span class="wd-menu-ico">🛤️</span>
            <span class="wd-menu-text">{{ t('walletDetail.menu_path') }}</span>
            <span class="wd-menu-arrow">›</span>
          </div>
          <div class="wd-menu-row danger" @click="onDelete">
            <span class="wd-menu-ico">🗑️</span>
            <span class="wd-menu-text">{{ t('walletDetail.menu_delete') }}</span>
            <span class="wd-menu-arrow">›</span>
          </div>
        </div>

        <!-- : 备注编辑 dialog -->
        <div v-if="notesDialogOpen" class="wd-mask" @click="notesDialogOpen = false">
          <div class="wd-sheet" @click.stop>
            <div class="wd-handle"></div>
            <div class="wd-sheet-title">{{ t('walletDetail.notes_title') || '钱包备注' }}</div>
            <div class="wd-sheet-tip">{{ t('walletDetail.notes_tip') || '提醒自己 (本地保存, 不上链)' }}</div>
            <textarea
              v-model="notesDraft"
              class="wd-notes-input"
              :placeholder="t('walletDetail.notes_placeholder') || '例: DeFi 专用, 不买币'"
              maxlength="200"
              rows="4"
            ></textarea>
            <div class="wd-notes-counter">{{ notesDraft.length }} / 200</div>
            <div class="wd-sheet-actions">
              <button class="wd-sheet-btn" type="button" @click="notesDialogOpen = false">{{ t('common.cancel') }}</button>
              <button class="wd-sheet-btn wd-sheet-primary" type="button" @click="confirmNotes">{{ t('common.save') || '保存' }}</button>
            </div>
          </div>
        </div>

        <!-- .3 / 4.4: 链偏好 sheet -->
        <div v-if="chainPrefsOpen" class="wd-mask" @click="chainPrefsOpen = false">
          <div class="wd-sheet" @click.stop>
            <div class="wd-handle"></div>
            <div class="wd-sheet-title">{{ t('walletDetail.chain_prefs_title') || '链偏好' }}</div>
            <div class="wd-sheet-tip">{{ t('walletDetail.chain_prefs_tip') || '左侧 ⭐ 设为默认; 右侧切换隐藏' }}</div>
            <div class="wd-sheet-list">
              <div v-for="c in chainStore.enabledChains" :key="c.id" class="wd-pref-row">
                <button
                  class="wd-pref-star"
                  :class="{ active: profile?.defaultChainId === c.id }"
                  @click="onToggleDefaultChain(c.id)"
                  :title="t('walletDetail.set_default_chain') || '设为默认链'"
                >★</button>
                <div class="wd-pref-icon" :style="{ background: c.bgGradient }">
                  <img v-if="c.logoUrl" :src="c.logoUrl" :alt="c.symbol" @error="(e: any) => { e.target.style.display = 'none' }" />
                  <span v-else>{{ c.emoji }}</span>
                </div>
                <div class="wd-pref-info">
                  <div class="wd-pref-name">{{ c.name }}</div>
                  <div class="wd-pref-symbol">{{ c.symbol }}</div>
                </div>
                <button
                  class="wd-pref-toggle"
                  :class="{ off: profile?.hiddenChains?.includes(c.id) }"
                  @click="onToggleChainHidden(c.id)"
                >
                  <span class="wd-pref-toggle-thumb"></span>
                </button>
              </div>
            </div>
            <button class="wd-sheet-cancel" type="button" @click="chainPrefsOpen = false">{{ t('common.done') || '完成' }}</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useChainStore } from '@/stores/useChainStore'
import { useWalletStore } from '@/stores/useWalletStore'
import { useWalletProfileStore, type ProfileAddresses } from '@/stores/useWalletProfileStore'
import { usePriceStore } from '@/stores/usePriceStore'
import { useFiat } from '@/utils/useFiat'
import { api, isBackendEnabled } from '@/api/backend'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import type { ChainConfig } from '@/config/chains'
import { useModal } from '@/composables/useModal'
import { useT, getIntlLocale } from '@/i18n'

const { t } = useT()


const modal = useModal()




const router = useRouter()
const route = useRoute()
const chainStore = useChainStore()
const walletStore = useWalletStore()
const walletProfileStore = useWalletProfileStore()
const priceStore = usePriceStore()
// v3.3 全局货币响应
const fiat = useFiat()

const walletId = computed(() => (route.params.id as string) || 'w1')

// .1: 优先用 walletProfileStore 解析 profile (按 URL walletId 取真数据,
//             不再只看当前 active walletStore — 这样进任意 wallet 详情页都看到真名/真类型).
const profile = computed(() =>
  walletProfileStore.profiles.find(p => p.id === walletId.value) || null,
)

/**
 * .3 helper: chainId → ProfileAddresses 字段映射.
 * 与 useWalletProfileStore.refreshAllBalancesMultiChain 保持一致.
 */
function addressForChain(addr: ProfileAddresses, chainId: string): string {
  if (chainId === 'bitcoin') return addr.btc || ''
  if (chainId === 'dex-l2') return addr.dexL2 || addr.btc || ''
  if (['ethereum', 'bsc', 'polygon', 'arbitrum', 'optimism', 'base', 'avalanche'].includes(chainId)) {
    return addr.eth || ''
  }
  if (chainId === 'solana') return addr.sol || ''
  if (chainId === 'tron') return addr.tron || ''
  if (chainId === 'ton') return addr.ton || ''
  if (chainId === 'cosmos') return addr.cosmos || ''
  if (chainId === 'dogecoin') return addr.doge || ''
  if (chainId === 'litecoin') return addr.ltc || ''
  return ''
}

const wallet = computed(() => {
  const p = profile.value
  if (p) {
    return {
      id: p.id,
      name: p.name,
      kind: p.kind as 'hd' | 'imported' | 'hardware' | 'watch',
      emoji: '👛',
      color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
    }
  }
  // Fallback: 老路径 (没匹配到 profile, 用 walletStore active)
  const isConn = walletStore.isConnected
  return {
    id: walletId.value,
    name: isConn ? t('walletDetail.default_name') : t('walletDetail.default_name'),
    kind: 'hd' as const,
    emoji: '👛',
    color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
  }
})

function kindLabel(k: string) {
  const map: Record<string, string> = {
    hd: t('walletDetail.kind_hd'),
    imported: t('walletDetail.kind_imported'),
    hardware: t('walletDetail.kind_hardware'),
    watch: t('walletDetail.kind_watch'),
  }
  return map[k] || k
}

/**
 * .1: 多链资产 — 从 walletProfileStore.balanceCacheMultiChain 拿真实数据.
 *   - amount 来自 P3 多链余额 cache (后台 30s refresh)
 *   - 当前 wallet (active profile) 时, BTC native 用 walletStore.balance 优先 (实时性更高)
 *   - 没派生地址的链 amount=0 但仍展示, 让用户看到"该 wallet 在此链上未启用"
 *   - dex-l2 余额 fallback 到 BTC (同 mnemonic 同地址)
 */
const chainBalances = computed<Array<{
  chain: ChainConfig
  address: string
  amount: string
  fiat: number
}>>(() => {
  const p = profile.value
  // : per-account-per-chain cache — 读 active sub-account 的 cache
  const profileCache = walletProfileStore.balanceCacheMultiChain[walletId.value] || {}
  const activeIdx = p?.activeAccountIndex ?? 0
  const cache = profileCache[activeIdx] || {}
  const isActiveProfile = p?.id === walletProfileStore.activeProfileId
  const hidden = new Set(p?.hiddenChains || [])  // .3: per-wallet 隐藏链

  return chainStore.enabledChains
    .filter(c => !hidden.has(c.id))  // .3: 过滤 hiddenChains
    .map(c => {
      const address = p ? addressForChain(p.addresses, c.id) : ''
      if (!address) return { chain: c, address: '', amount: '0', fiat: 0 }

      // 优先级 1: 当前 active profile 的 BTC — 用 walletStore (实时余额, 含 unconfirmed)
      let amount = 0
      if (c.id === 'bitcoin' && isActiveProfile && walletStore.isConnected) {
        amount = (walletStore.balance?.total ?? 0) / 1e8
      } else if (c.id === 'dex-l2') {
        // DEMO L2 共用 BTC 地址 = 共用余额
        amount = cache['dex-l2'] ?? cache['bitcoin'] ?? 0
      } else {
        amount = cache[c.id] ?? 0
      }

      const price = priceStore.bySymbol(c.symbol)
      const fiatVal = price ? amount * price.cny : 0
      const decimals = c.kind === 'utxo' ? 8 : c.kind === 'sol' || c.kind === 'tron' ? 4 : 6
      return {
        chain: c,
        address,
        amount: amount.toFixed(decimals),
        fiat: fiatVal,
      }
    })
})
const totalBalance = computed(() =>
  chainBalances.value.reduce((sum, b) => sum + b.fiat, 0)
)

// 当前活跃链对应该 wallet 的地址 (复制/QR 用)
const activeChainAddress = computed<string>(() => {
  const p = profile.value
  if (!p) return walletStore.account?.address || ''
  return addressForChain(p.addresses, chainStore.activeChainId) || p.addresses.btc || ''
})

/**
 * .4: HD 派生地址 — 当前 wallet 各链 path 一览.
 *   仅显示有派生地址的链, 每条链一行 (path + address + 余额).
 *    会改成 同链多 account index.
 */
const derivedAddresses = computed(() => {
  const p = profile.value
  if (!p) {
    const addr = walletStore.account?.address
    if (!addr) return [] as Array<{ path: string; address: string; balance: string; txCount: number }>
    const sats = walletStore.balance?.total ?? 0
    return [{ path: "m/86'/0'/0'/0/0", address: addr, balance: (sats / 1e8).toFixed(8), txCount: 0 }]
  }
  // : per-account-per-chain cache — 读 active sub-account
  const profileCache = walletProfileStore.balanceCacheMultiChain[walletId.value] || {}
  const cache = profileCache[p.activeAccountIndex] || {}
  const isActiveProfile = p.id === walletProfileStore.activeProfileId
  const list: Array<{ path: string; address: string; balance: string; txCount: number; chainName: string }> = []
  const chainPathMap: Record<string, string> = {
    bitcoin: "m/86'/0'/0'/0/0",
    dexL2: "m/86'/0'/0'/0/0",
    eth: "m/44'/60'/0'/0/0",
    sol: "m/44'/501'/0'/0'",
    tron: "m/44'/195'/0'/0/0",
    ton: "m/44'/607'/0'",
    cosmos: "m/44'/118'/0'/0/0",
    doge: "m/44'/3'/0'/0/0",
    ltc: "m/84'/2'/0'/0/0",
  }
  const chainNameMap: Record<keyof ProfileAddresses, string> = {
    btc: 'Bitcoin',
    dexL2: 'DEMO',
    eth: 'EVM',
    sol: 'Solana',
    tron: 'TRON',
    ton: 'TON',
    cosmos: 'Cosmos',
    doge: 'Dogecoin',
    ltc: 'Litecoin',
  }
  for (const key of Object.keys(p.addresses) as Array<keyof ProfileAddresses>) {
    const addr = p.addresses[key]
    if (!addr) continue
    let balance = 0
    if (key === 'btc') {
      balance = isActiveProfile && walletStore.isConnected
        ? (walletStore.balance?.total ?? 0) / 1e8
        : cache['bitcoin'] ?? 0
    } else if (key === 'dexL2') {
      balance = cache['dex-l2'] ?? cache['bitcoin'] ?? 0
    } else if (key === 'eth') {
      balance = cache['ethereum'] ?? 0
    } else if (key === 'sol') {
      balance = cache['solana'] ?? 0
    } else if (key === 'tron') {
      balance = cache['tron'] ?? 0
    } else if (key === 'ton') {
      balance = cache['ton'] ?? 0
    } else if (key === 'cosmos') {
      balance = cache['cosmos'] ?? 0
    } else if (key === 'doge') {
      balance = cache['dogecoin'] ?? 0
    } else if (key === 'ltc') {
      balance = cache['litecoin'] ?? 0
    }
    list.push({
      path: chainPathMap[key] || '',
      address: addr,
      balance: balance.toFixed(key === 'btc' || key === 'dexL2' || key === 'doge' || key === 'ltc' ? 8 : 6),
      txCount: 0,
      chainName: chainNameMap[key],
    })
  }
  return list
})

// 交易历史: 从后端加载
const txHistory = ref<Array<{ id: string; type: string; title: string; time: string; amount: string; status: string; statusText: string }>>([])

async function loadTxHistory() {
  const addr = walletStore.account?.address
  if (!addr || !isBackendEnabled()) return
  try {
    const r = await api.listTransfers(addr)
    txHistory.value = (r.transfers ?? []).slice(0, 20).map((tr: any) => ({
      id: tr.txid || tr.id || String(Math.random()),
      type: tr.type === 'receive' ? 'receive' : 'send',
      title: tr.type === 'receive'
        ? t('walletDetail.tx_recv', { amount: tr.amount, asset: tr.asset || 'BTC' })
        : t('walletDetail.tx_send', { amount: tr.amount, asset: tr.asset || 'BTC' }),
      time: tr.time ? new Date(tr.time).toLocaleString(getIntlLocale(), { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '',
      amount: `${tr.amount} ${tr.asset || 'BTC'}`,
      status: tr.status === 'confirmed' ? 'confirmed' : 'pending',
      statusText: tr.status === 'confirmed' ? t('walletDetail.tx_confirmed') : t('walletDetail.tx_pending'),
    }))
  } catch { /* 静默 */ }
}

// === Tabs ===
const tab = ref<'chains' | 'addresses' | 'history' | 'settings'>('chains')
const tabs = computed(() => [
  { id: 'chains',     label: t('walletDetail.tab_chains'),    count: chainBalances.value.length },
  { id: 'addresses',  label: t('walletDetail.tab_addresses'), count: derivedAddresses.value.length },
  { id: 'history',    label: t('walletDetail.tab_history'),   count: 0 },
  { id: 'settings',   label: t('walletDetail.tab_settings'),  count: 0 },
])

// === 交互 ===
function shortAddr(a: string) {
  return a && a.length >= 16 ? a.slice(0, 8) + '...' + a.slice(-6) : a
}
function onCopyMain() {
  haptic.tap()
  // .3: 改用当前活跃链对应该 wallet 的地址 (不再写死 BTC)
  const addr = activeChainAddress.value
  if (!addr) {
    toast.warn(t('walletDetail.toast_no_addr'))
    return
  }
  navigator.clipboard?.writeText(addr)
  toast.success(t('walletDetail.toast_addr_copied'))
}
function onShowQR() {
  haptic.tap()
  // .3: QR 也按当前活跃链
  const addr = activeChainAddress.value
  if (!addr) {
    toast.warn(t('walletDetail.toast_no_addr'))
    return
  }
  // 跳到 ReceivePage 显示 QR (它能跨链)
  router.push('/receive')
}
function onExport() {
  haptic.tap()
  router.push(`/wallet/backup?wallet=${walletId.value}`)
}
function onMore() {
  haptic.tap()
  tab.value = 'settings'
}
function onChainClick(id: string) {
  haptic.tap()
  // .2: wallet-aware drill-down — 先切到该 wallet (profile 元数据级,
  //             无需密码), 再切链, 再带 ?chain=id 跳 BtcWalletPage 让顶部 chainTab 选中.
  const p = profile.value
  if (p && walletProfileStore.activeProfileId !== p.id) {
    walletProfileStore.setActiveProfileId(p.id)
  }
  chainStore.switchChain(id)
  toast.success(t('walletDetail.toast_chain_switched', { name: chainStore.activeChain.name }))
  setTimeout(() => router.replace({ path: '/wallet/btc', query: { chain: id } }), 280)
}
function onAddrClick(a: { address: string }) {
  haptic.tap()
  navigator.clipboard?.writeText(a.address)
  toast.success(t('walletDetail.toast_addr_copied'))
}
function onAddDerivedAddr() {
  haptic.tap()
  toast.info(t('walletDetail.toast_derive_wip'))
}
function onTxClick(tx: { id: string }) {
  router.push(`/tx/${tx.id}`)
}
function onRename() {
  haptic.tap()
  toast.info(t('walletDetail.toast_rename_hint'))
}
function onChangePath() {
  haptic.tap()
  toast.info(t('walletDetail.toast_path_wip'))
}
async function onDelete() {
  haptic.tap()
  const ok = await modal.confirmSimple({
    title: t('walletDetail.confirm_del_title'),
    message: t('walletDetail.confirm_del_msg'),
    confirmText: t('walletDetail.confirm_del_btn'),
    danger: true,
  })
  if (!ok) return
  toast.success(t('walletDetail.toast_deleted'))
  router.push('/wallet/switch')
}
function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}

// .3 / 4.4: 链偏好 sheet
const chainPrefsOpen = ref(false)

function onToggleChainHidden(chainId: string) {
  haptic.tap()
  walletProfileStore.toggleHiddenChain(walletId.value, chainId)
}

function onToggleDefaultChain(chainId: string) {
  haptic.tap()
  // 已是默认 → 取消; 否则设为默认
  const cur = profile.value?.defaultChainId
  walletProfileStore.setDefaultChainId(walletId.value, cur === chainId ? null : chainId)
}

// : 备注 dialog
const notesDialogOpen = ref(false)
const notesDraft = ref('')

function onEditNotes() {
  haptic.tap()
  notesDraft.value = profile.value?.notes || ''
  notesDialogOpen.value = true
}

function confirmNotes() {
  walletProfileStore.setNotes(walletId.value, notesDraft.value)
  notesDialogOpen.value = false
  toast.success(t('walletDetail.toast_notes_saved') || '备注已保存')
}

onMounted(() => {
  loadTxHistory()
})
</script>

<style scoped>
.wd-page { background: var(--bg); color: var(--text); min-height: 100%; }
.wd-page .phone { background: var(--bg); }
.wd-content { padding: 0 14px 32px; }

.wd-top {
  display: grid;
  grid-template-columns: 32px 1fr 32px;
  align-items: center;
  padding: 12px 0;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 5;
}
.wd-back, .wd-more {
  width: 32px; height: 32px;
  border: none;
  background: transparent;
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
  cursor: pointer;
  border-radius: 999px;
}
.wd-back:active, .wd-more:active { background: var(--soft); transform: scale(0.95); }
.wd-title {
  font-size: 16px;
  font-weight: 800;
  margin: 0;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Hero */
.wd-hero {
  text-align: center;
  padding: 18px 14px 22px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 16px;
  margin-bottom: 14px;
}
.wd-hero-icon {
  width: 64px;
  height: 64px;
  border-radius: 18px;
  margin: 0 auto 10px;
  display: grid;
  place-items: center;
  font-size: 32px;
  color: #fff;
}
.wd-hero-name {
  font-size: 16px;
  font-weight: 800;
  color: var(--text);
}
.wd-hero-tags {
  margin: 6px 0 12px;
}
.wd-tag {
  display: inline-block;
  padding: 2px 10px;
  font-size: 11px;
  font-weight: 700;
  border-radius: 999px;
  background: var(--soft);
  color: var(--sub);
}
.tag-hd       { background: rgba(247, 147, 26, 0.12); color: #F7931A; }
.tag-imported { background: var(--soft); color: var(--sub); }
.tag-hardware { background: rgba(25, 195, 125, 0.12); color: #19c37d; }
.tag-watch    { background: rgba(161,140,209,0.12); color: #a18cd1; }
.wd-hero-balance {
  font-size: 28px;
  font-weight: 900;
  color: var(--text);
  letter-spacing: -0.5px;
  font-variant-numeric: tabular-nums;
}
.wd-hero-sub {
  font-size: 12px;
  color: var(--sub);
  margin-top: 4px;
}

/* 快速操作 */
.wd-actions {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 16px;
}
.wd-action-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 6px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--text);
  border-radius: 12px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 700;
  transition: all 0.15s;
}
.wd-action-btn span:first-child { font-size: 18px; }
.wd-action-btn:active { transform: scale(0.97); background: var(--soft); }

/* Tabs */
.wd-tabs {
  display: flex;
  gap: 22px;
  border-bottom: 1px solid var(--line);
  padding: 0 4px;
  margin-bottom: 8px;
}
.wd-tabs span {
  font-size: 14px;
  font-weight: 700;
  color: var(--sub);
  position: relative;
  padding: 10px 0;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.wd-tabs .active {
  color: var(--text);
  font-weight: 800;
}
.wd-tabs .active::after {
  content: '';
  position: absolute;
  left: 0; right: 0;
  bottom: -1px;
  height: 3px;
  border-radius: 2px;
  background: linear-gradient(90deg, #F7931A, #F7931A);
}
.wd-tab-badge {
  font-style: normal;
  font-size: 10px;
  font-weight: 700;
  background: var(--soft);
  color: var(--sub);
  padding: 1px 5px;
  border-radius: 8px;
  margin-left: 3px;
}
.wd-tabs .active .wd-tab-badge {
  background: rgba(247, 147, 26, 0.15);
  color: #C76E0A;
}

/* List 通用 */
.wd-list { display: grid; gap: 8px; padding: 6px 0 16px; }
.wd-section-tip {
  font-size: 11px;
  color: var(--sub);
  padding: 4px 4px 6px;
}

/* 多链资产 row */
.wd-chain-row {
  display: grid !important;
  grid-template-columns: 40px 1fr auto !important;
  gap: 10px;
  align-items: center;
  padding: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.wd-chain-row:active { transform: scale(0.99); background: var(--soft); }
.wd-chain-icon {
  width: 40px; height: 40px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: #fff;
  font-weight: 900;
  font-size: 20px;
}
.wd-chain-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
}
.wd-chain-addr {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
  font-family: 'SF Mono', Menlo, monospace;
}
.wd-chain-bal {
  text-align: right;
}
.wd-chain-amount {
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}
.wd-chain-fiat {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
}

/* 派生地址 */
.wd-addr-row {
  display: grid !important;
  grid-template-columns: 28px 1fr auto !important;
  gap: 10px;
  align-items: center;
  padding: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
}
.wd-addr-row:active { background: var(--soft); }
.wd-addr-num {
  width: 28px; height: 28px;
  border-radius: 8px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-weight: 900;
  font-size: 13px;
  display: grid;
  place-items: center;
}
.wd-addr-path {
  font-size: 11px;
  color: var(--sub);
  font-family: 'SF Mono', Menlo, monospace;
}
.wd-addr-text {
  font-size: 12px;
  color: var(--text);
  font-family: 'SF Mono', Menlo, monospace;
  margin-top: 2px;
}
.wd-addr-bal { text-align: right; }
.wd-addr-amount {
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
}
.wd-addr-tx {
  font-size: 10px;
  color: #19c37d;
  margin-top: 2px;
}
.wd-addr-empty {
  font-size: 10px;
  color: var(--sub);
  margin-top: 2px;
}
.wd-add-addr-btn {
  width: 100%;
  margin-top: 4px;
  padding: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  border: none;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(247, 147, 26, 0.13);
}
.wd-add-addr-btn:active { transform: scale(0.98); }

/* 交易 row */
.wd-tx-row {
  display: grid !important;
  grid-template-columns: 36px 1fr auto !important;
  gap: 10px;
  align-items: center;
  padding: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
}
.wd-tx-row:active { background: var(--soft); }
.wd-tx-icon {
  width: 36px; height: 36px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 16px;
  font-weight: 900;
}
.wd-tx-icon.send    { background: rgba(244,91,115,0.12); color: #f45b73; }
.wd-tx-icon.receive { background: rgba(25, 195, 125, 0.12); color: #19c37d; }
.wd-tx-icon.swap    { background: rgba(247, 147, 26, 0.12); color: #F7931A; }
.wd-tx-title { font-size: 13px; font-weight: 700; color: var(--text); }
.wd-tx-time { font-size: 11px; color: var(--sub); margin-top: 2px; }
.wd-tx-bal { text-align: right; }
.wd-tx-amount {
  font-size: 13px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.wd-tx-amount.up { color: #19c37d; }
.wd-tx-amount.down { color: #f45b73; }
.wd-tx-status { font-size: 10px; margin-top: 2px; }
.wd-tx-status.confirmed { color: #19c37d; }
.wd-tx-status.pending { color: #F7931A; }

.wd-empty {
  text-align: center;
  padding: 40px 0;
  color: var(--sub);
  font-size: 13px;
}

/* 设置菜单 */
.wd-menu {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  overflow: hidden;
  margin-top: 8px;
}
.wd-menu-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  cursor: pointer;
  border-bottom: 1px solid var(--line);
  transition: background 0.15s;
}
.wd-menu-row:last-child { border-bottom: none; }
.wd-menu-row:active { background: var(--soft); }
.wd-menu-row.danger { color: #f45b73; }
.wd-menu-ico {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--soft);
  display: grid;
  place-items: center;
  font-size: 16px;
}
.wd-menu-text { flex: 1; font-size: 14px; font-weight: 700; }
.wd-menu-arrow { color: var(--sub); }

/* .3 / 4.4: 链偏好 sheet */
.wd-mask {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.42);
  z-index: 100;
  display: flex; align-items: flex-end; justify-content: center;
  animation: wd-mask-in 0.2s ease;
}
@keyframes wd-mask-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
.wd-sheet {
  width: 100%;
  max-width: 460px;
  background: var(--card);
  border-radius: 18px 18px 0 0;
  padding: 8px 16px 24px;
  animation: wd-sheet-up 0.25s cubic-bezier(.2,.8,.2,1);
  max-height: 80vh;
  display: flex; flex-direction: column;
}
@keyframes wd-sheet-up {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
.wd-handle {
  width: 36px; height: 4px;
  background: var(--line);
  border-radius: 2px;
  margin: 8px auto 12px;
}
.wd-sheet-title {
  font-size: 16px; font-weight: 800;
  text-align: center;
  color: var(--text);
  margin-bottom: 4px;
}
.wd-sheet-tip {
  font-size: 12px; color: var(--sub);
  text-align: center;
  margin-bottom: 14px;
}
.wd-sheet-list {
  overflow-y: auto;
  margin: -4px 0 16px;
}
.wd-sheet-cancel {
  border: 0;
  background: var(--soft);
  color: var(--text);
  padding: 14px;
  font-size: 14px;
  font-weight: 700;
  border-radius: 12px;
  cursor: pointer;
}
.wd-sheet-cancel:active { background: var(--line); }

/* Pref row (一行=一个链) */
.wd-pref-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--line);
}
.wd-pref-row:last-child { border-bottom: none; }
.wd-pref-star {
  border: 0;
  background: transparent;
  color: var(--line);
  font-size: 22px;
  cursor: pointer;
  padding: 4px 6px;
  transition: color 0.15s;
}
.wd-pref-star.active { color: #f5b400; }
.wd-pref-star:active { transform: scale(0.92); }
.wd-pref-icon {
  width: 32px; height: 32px;
  border-radius: 50%;
  display: grid; place-items: center;
  color: #fff; font-size: 16px;
  overflow: hidden;
  flex-shrink: 0;
}
.wd-pref-icon img {
  width: 100%; height: 100%;
  object-fit: cover;
}
.wd-pref-info { flex: 1; min-width: 0; }
.wd-pref-name { font-size: 14px; font-weight: 700; color: var(--text); }
.wd-pref-symbol { font-size: 11px; color: var(--sub); }
/* iOS 风格开关 */
.wd-pref-toggle {
  width: 44px; height: 26px;
  border: 0;
  background: #34c759;
  border-radius: 13px;
  position: relative;
  cursor: pointer;
  transition: background 0.2s;
}
.wd-pref-toggle.off { background: #c7c7cc; }
.wd-pref-toggle-thumb {
  position: absolute;
  top: 2px; left: 2px;
  width: 22px; height: 22px;
  background: #fff;
  border-radius: 50%;
  box-shadow: 0 2px 4px rgba(0,0,0,0.2);
  transition: transform 0.2s;
  transform: translateX(18px);
}
.wd-pref-toggle.off .wd-pref-toggle-thumb {
  transform: translateX(0);
}

/* : 备注 dialog */
.wd-menu-sub {
  font-size: 11px;
  color: var(--sub);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100px;
  margin-right: 4px;
}
.wd-notes-input {
  width: 100%;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--soft);
  color: var(--text);
  font-size: 14px;
  font-family: inherit;
  resize: vertical;
  min-height: 80px;
  margin: 8px 0 4px;
  box-sizing: border-box;
}
.wd-notes-input:focus { outline: none; border-color: #f5b400; }
.wd-notes-counter {
  text-align: right;
  font-size: 11px;
  color: var(--sub);
  margin-bottom: 12px;
}
.wd-sheet-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.wd-sheet-btn {
  border: 0;
  background: var(--soft);
  color: var(--text);
  padding: 14px;
  font-size: 14px;
  font-weight: 700;
  border-radius: 12px;
  cursor: pointer;
}
.wd-sheet-btn:active { transform: scale(0.98); }
.wd-sheet-primary { background: #f5b400; color: #1d1810; }
</style>
