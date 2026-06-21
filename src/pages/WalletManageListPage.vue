<template>
  <!-- 钱包管理 (管理列表模式) — 对应用户 2026-05-08 提供的截图.
       入口: WalletSwitchPage 顶栏右上"钱包管理"文字按钮 → router.push('/wallet/manage-list')
       视觉: 白底 + 简洁顶栏 (‹ + 中央标题, 无右 icon) + 滚动列表 + 父子结构.
       结构 (per row):
         父钱包行: 🔴 删除 icon + 名 (粗体大字) + ¥总值 + ⋯ 操作 + ☰ 拖拽手柄
         子账户行: mosaic 40x40 + 名 (粗黑) + ¥金额 (灰小) + ⋯ + ☰
       数据源: walletProfileStore.profiles (真实) + 每个 profile 的 accounts (BIP44 多 idx).
       操作:
         🔴 → confirm + walletProfileStore.removeProfile
         ⋯ (父) → 弹菜单: 重命名 / 备份 / 删除
         ⋯ (子) → 弹菜单: 重命名 / 复制地址 / 删除子账户
         ☰    → HTML5 拖拽排序 (调 walletProfileStore.reorderProfiles)
       注: 默认所有钱包行**展开**, 与主流一致 (所有 account 可见). -->
  <div class="scope-wm-list">
    <!-- 顶栏 -->
    <header class="wml-top">
      <button class="wml-back" type="button" :aria-label="t('nav.back', '返回')" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
      </button>
      <h1 class="wml-title">{{ t('walletSwitch.page_title_manage', '钱包管理') }}</h1>
      <span class="wml-top-spacer" aria-hidden="true"></span>
    </header>

    <!-- 主内容: 滚动列表 -->
    <main class="wml-main">
      <!-- 空状态 -->
      <div v-if="profiles.length === 0" class="wml-empty">
        <div class="wml-empty-icon">📂</div>
        <div class="wml-empty-text">{{ t('walletSwitch.empty_text', '没有钱包') }}</div>
      </div>

      <!-- 钱包列表 -->
      <ul v-else class="wml-list">
        <template v-for="p in profiles" :key="p.id">
          <!-- 父钱包行 (点击 row 区域 → 进钱包详情页, 不触发 ⋯ / ☰ / 🔴) -->
          <li
            class="wml-row wml-parent"
            :class="{ 'wml-drag-over': dragOverId === p.id, 'wml-dragging': sortDrag?.scope === 'profile' && sortDrag.profileId === p.id }"
            data-sort-scope="profile"
            :data-profile-id="p.id"
            @click="onProfileRowClick(p)"
            @pointerdown="onSortPointerDown('profile', p, null, $event)"
          >
            <!-- 🔴 删除按钮 (.stop 阻止冒泡到父行点击, 否则会进详情页) -->
            <button
              class="wml-del-icon"
              type="button"
              :aria-label="t('walletSwitch.delete_wallet', '删除钱包')"
              @click.stop="onDeleteProfile(p)"
            >
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="6" y1="12" x2="18" y2="12"/></svg>
            </button>
            <!-- 名 + 总值 -->
            <div class="wml-info">
              <div class="wml-name">{{ walletDisplayName(p) }}</div>
              <div class="wml-sub">{{ formatMoney(profileTotal(p)) }}</div>
            </div>
            <!-- 需求 #1: chevron 上下符号按钮 — 点击展开/折叠子账户 -->
            <button
              class="wml-chev-btn"
              type="button"
              :aria-label="expandedIds[p.id] ? t('common.collapse', '折叠') : t('common.expand', '展开')"
              @click.stop="toggleExpand(p, $event)"
            >
              <svg
                class="wml-chev"
                :class="{ rot: expandedIds[p.id] }"
                viewBox="0 0 24 24" width="20" height="20"
                fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"
              ><polyline points="6 9 12 15 18 9"/></svg>
            </button>
          </li>

          <!-- 子账户行 (需求 #1: 默认折叠, chevron 展开后才显示) -->
          <template v-if="expandedIds[p.id]">
            <!-- 需求 (2026-05-08): 子账户行整行 点击 / ⋯ 都跳 账户详情页 (image 4 AccountDetailPage) -->
            <li
              v-for="acct in p.accounts"
              :key="`${p.id}-${acct.index}`"
              class="wml-row wml-child"
              :class="{ 'wml-drag-over': dragOverAccountKey === accountSortKey(p.id, acct.index), 'wml-dragging': sortDrag?.scope === 'account' && sortDrag.profileId === p.id && sortDrag.accountIndex === acct.index }"
              data-sort-scope="account"
              :data-profile-id="p.id"
              :data-account-index="acct.index"
              @click="onAccountRowClick(p, acct)"
              @pointerdown="onSortPointerDown('account', p, acct, $event)"
            >
              <span
                class="wml-mosaic"
                :style="{ backgroundImage: avatarFor(acct.addresses?.btc || acct.name || `${p.id}-${acct.index}`) }"
              ></span>
              <div class="wml-info">
                <div class="wml-name">{{ accountDisplayName(acct) }}</div>
                <div class="wml-sub">{{ formatMoney(accountTotal(p, acct.index)) }}</div>
              </div>
              <button class="wml-act" type="button" :aria-label="'更多'" @click.stop="onOpenAccountDetail(p, acct)">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="6" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="18" r="1.4"/></svg>
              </button>
            </li>
            <li
              class="wml-row wml-child wml-add-account"
              :class="{ 'wml-add-disabled': p.kind !== 'hd' || p.accounts.length >= 200 }"
              @click="onAddAccount(p, $event)"
            >
              <span class="wml-add-icon">+</span>
              <div class="wml-info">
                <div class="wml-name wml-add-text">
                  <span v-if="p.accounts.length >= 200">{{ t('walletSwitch.add_account_full', '已达 200 账户上限') }}</span>
                  <span v-else>{{ t('walletSwitch.add_account_btn', '添加账户') }}</span>
                </div>
              </div>
            </li>
          </template>
        </template>
      </ul>

    </main>

    <!-- 需求 (2026-05-08, image 2 参考): 底部 sticky 深绿全宽 pill “添加钱包” 一直可见 -->
    <div class="wml-cta-bar">
      <button
        type="button"
        class="wml-cta-pill"
        @click="showAddSheet = true"
      >
        {{ t('wallet.add_wallet', '添加钱包') }}
      </button>
    </div>

    <!-- 需求 #3 sheet: 添加钱包 — 4 选项 (创建/导入/硬件/观察) -->
    <div v-if="showAddSheet" class="wml-mask" @click="showAddSheet = false">
      <div class="wml-sheet" @click.stop>
        <div class="wml-handle"></div>
        <div class="wml-sheet-title">{{ t('walletSwitch.add_title', '添加钱包') }}</div>
        <div class="wml-add-list">
          <div class="wml-add-row" @click="goCreate">
            <div class="wml-add-row-icon" style="background:linear-gradient(135deg, #F7931A 0%, #F7931A 100%)">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>
            </div>
            <div class="wml-add-info">
              <div class="wml-add-name">{{ t('walletSwitch.add_create', '创建钱包') }}</div>
              <div class="wml-add-desc">{{ t('walletSwitch.add_create_desc', '新钱包, 自动生成助记词') }}</div>
            </div>
            <span class="wml-arrow">›</span>
          </div>
          <div class="wml-add-row" @click="goImport">
            <div class="wml-add-row-icon" style="background:linear-gradient(135deg,#5b8def,#3b6cdf)">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
            </div>
            <div class="wml-add-info">
              <div class="wml-add-name">{{ t('walletSwitch.add_import', '导入钱包') }}</div>
              <div class="wml-add-desc">{{ t('walletSwitch.add_import_desc', '助记词 / 私钥 / KeyFile / WC') }}</div>
            </div>
            <span class="wml-arrow">›</span>
          </div>
          <div class="wml-add-row" @click="goHardware">
            <div class="wml-add-row-icon" style="background:linear-gradient(135deg,#19c37d,#0ea35e)">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h12"/></svg>
            </div>
            <div class="wml-add-info">
              <div class="wml-add-name">{{ t('walletSwitch.add_hardware', '硬件钱包') }}</div>
              <div class="wml-add-desc">{{ t('walletSwitch.add_hardware_desc', 'Ledger / Trezor / OneKey') }}</div>
            </div>
            <span class="wml-arrow">›</span>
          </div>
          <div class="wml-add-row" @click="goWatch">
            <div class="wml-add-row-icon" style="background:linear-gradient(135deg,#707A8A,#707A8A)">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            </div>
            <div class="wml-add-info">
              <div class="wml-add-name">{{ t('walletSwitch.add_watch', '观察钱包') }}</div>
              <div class="wml-add-desc">{{ t('walletSwitch.add_watch_desc', '仅观察, 无私钥, 不可签名') }}</div>
            </div>
            <span class="wml-arrow">›</span>
          </div>
        </div>
        <button class="wml-sheet-cancel" type="button" @click="showAddSheet = false">{{ t('common.cancel', '取消') }}</button>
      </div>
    </div>

    <!-- 创建钱包 loading overlay (DEMO 旋转环 + 提示) -->
    <div v-if="creatingWallet" class="wml-creating-overlay" role="alert" aria-live="polite">
      <div class="wml-creating-card">
        <div class="wml-creating-logo" aria-hidden="true">
          <span class="wml-creating-ring"></span>
          <img class="wml-creating-mark" src="/icon.svg" alt="logo" />
        </div>
        <div class="wml-creating-title">{{ t('walletSwitch.creating_title', '正在创建钱包') }}</div>
        <div class="wml-creating-sub">{{ creatingStage }}</div>
      </div>
    </div>

    <!-- 需求 (2026-05-08): 父钱包 ⋯ 不再弹菜单 (直接跳 /wallet/info), 子账户 ⋯ 直接跳 /wallet/account/detail. 原两个 transition wml-menu-mask 菜单已移除. -->
  </div>
</template>

<script setup lang="ts">
import { ref, computed, reactive } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import { useWalletStore } from '@/stores/useWalletStore'
import type { WalletProfile, AccountEntry } from '@/stores/useWalletProfileStore'
import { mosaicAvatarBg } from '@/utils/mosaicAvatar'
import { safeBack } from '../utils/navigation'
import { haptic } from '@/utils/haptic'
import { toast } from '@/stores/useToastStore'
import { useFiat } from '@/utils/useFiat'
import { useT } from '@/i18n'
import * as walletService from '@/wallet/local/walletService'
import { getDevicePassword } from '@/wallet/local/devicePassword'

const { t } = useT()
const router = useRouter()
const route = useRoute()
const walletProfileStore = useWalletProfileStore()
const walletStore = useWalletStore()
const fiat = useFiat()

// 全部钱包 (按 store 顺序, 已包含 reorderProfiles 的结果)
const profiles = computed(() => walletProfileStore.profiles)

// 展开/折叠状态 (需求 #1: chevron 点击展开子账户). 默认折叠 (与主流一致).
const expandedIds = reactive<Record<string, boolean>>({})
function toggleExpand(p: WalletProfile, ev: Event) {
  ev.stopPropagation()
  haptic.tap()
  expandedIds[p.id] = !expandedIds[p.id]
}

// 添加钱包 sheet (需求 #3: 底部绿色 "+ 添加钱包" → 4 选项)
const showAddSheet = ref(false)
const creatingWallet = ref(false)
// 阶段提示轮播: 让用户看到进度, 不会感觉卡死. 跨 7-A4 worker BTC/EVM/SOL/TRON/TON/COSMOS 派生 总 1-5s.
const creatingStage = ref('正在生成助记词...')

// 统一用 getDevicePassword() 与 silentAddAccount / switchToProfile 走同一把 key,
// 避免出现“密码错误”弹窗 (老版本 getOrCreateDeviceKey 用 'dex.device.key' 不一致问题).
async function goCreate() {
  haptic.tap()
  showAddSheet.value = false
  if (creatingWallet.value) return
  creatingWallet.value = true
  creatingStage.value = t('walletSwitch.stage_mnemonic', '正在生成 12 个助记词...')
  let stageIdx = 0
  const stages = [
    t('walletSwitch.stage_btc',    '派生 BTC 主链地址...'),
    t('walletSwitch.stage_evm',    '派生 EVM 多链地址 (ETH/BSC/Polygon)...'),
    t('walletSwitch.stage_alts',   '派生 Solana / TRON / TON / Cosmos...'),
    t('walletSwitch.stage_encrypt','加密本地存储中...'),
  ]
  const stageTimer = window.setInterval(() => {
    if (stageIdx < stages.length) creatingStage.value = stages[stageIdx++]
  }, 700)
  try {
    const pwd = getDevicePassword()
    const mnemonic = await walletService.generateMnemonic()
    await walletStore.createWallet(mnemonic, pwd, 'livenet')
    toast.success(t('walletSwitch.toast_created', '钱包已创建'))
  } catch (e: any) {
    toast.error((t('walletSwitch.toast_create_failed', '创建钱包失败: {msg}')).replace('{msg}', String(e?.message || e)))
  } finally {
    window.clearInterval(stageTimer)
    creatingWallet.value = false
  }
}
function goImport()   { showAddSheet.value = false; router.push('/wallet/import') }
function goHardware() { showAddSheet.value = false; router.push('/wallet/hardware') }
function goWatch()    { showAddSheet.value = false; router.push('/wallet/watch/add') }

// 需求 #2: 每钱包末"+ 添加账户" — 直接派生子账户, 用 device pw 静默切, 不弹密码框
async function onAddAccount(p: WalletProfile, ev: Event) {
  ev.stopPropagation()
  haptic.tap()
  if (p.kind !== 'hd') {
    toast.warn(t('walletSwitch.toast_not_hd', '仅助记词钱包支持派生子账户'))
    return
  }
  if (p.accounts.length >= 200) {
    toast.warn(t('walletSwitch.add_account_full', '已达 200 账户上限'))
    return
  }
  try {
    if (walletProfileStore.activeProfileId !== p.id) {
      await walletStore.switchToProfile(p.id, getDevicePassword())
    }
    const newAccount = await walletProfileStore.addDerivedAccount(p.id)
    expandedIds[p.id] = true
    toast.success(t('walletSwitch.toast_added_account', { name: newAccount.name }))
  } catch (e: any) {
    // “密码错误”静默 (用户未输过密码, 此错仅源于老钱包加密 key 不一致)
    const msg = e?.message || '添加失败'
    if (/密码|password/i.test(msg)) return
    toast.error(msg)
  }
}

function profileTotal(p: WalletProfile): number {
  // 跨 sub-account 跨链聚合 CNY (store 已实现)
  return walletProfileStore.getProfileFiat?.(p.id) ?? 0
}

function accountTotal(p: WalletProfile, accountIndex: number): number {
  return walletProfileStore.getAccountFiat?.(p.id, accountIndex) ?? 0
}

function formatMoney(v: number): string {
  if (typeof v !== 'number' || !isFinite(v)) return '¥0.00'
  return fiat.fromCny(v, { fractionDigits: 2 })
}

function avatarFor(seed: string): string {
  return mosaicAvatarBg(seed || 'default', 80)
}

// 需求 (2026-05-08): 子账户名显示中文 "账户 NN" — 兼容老数据 "Account 01" 自动替换
function accountDisplayName(acct: AccountEntry): string {
  const n = acct?.name || ''
  const m = n.match(/^Account\s*0*(\d+)$/i)
  if (m) return `账户 ${String(m[1]).padStart(2, '0')}`
  if (!n) return `账户 ${String(acct.index + 1).padStart(2, '0')}`
  return n
}

// 需求 (2026-05-08): 钱包名显示中文 "钱包 N" — 兼容老数据 "Wallet #N" / "Wallet N" 自动替换
function walletDisplayName(w: WalletProfile): string {
  const n = w?.name || ''
  const m = n.match(/^Wallet\s*#?\s*(\d+)$/i)
  if (m) return `钱包 ${m[1]}`
  return n
}

function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}

// 父钱包行点击 → 钱包详情页 
function onOpenProfileInfo(p: WalletProfile) {
  haptic.tap()
  router.push({ path: '/wallet/info', query: { id: p.id } })
}

type SortScope = 'profile' | 'account'
interface SortDragState {
  scope: SortScope
  profileId: string
  accountIndex: number | null
  startX: number
  startY: number
}

const sortDrag = ref<SortDragState | null>(null)
const dragOverId = ref<string | null>(null)
const dragOverAccountKey = ref<string | null>(null)
const suppressNextClick = ref(false)
let sortPressTimer: number | null = null
let sortPending: SortDragState | null = null

function accountSortKey(profileId: string, accountIndex: number): string {
  return `${profileId}:${accountIndex}`
}

function clearSortTimer() {
  if (sortPressTimer) {
    clearTimeout(sortPressTimer)
    sortPressTimer = null
  }
}

function clearSortListeners() {
  window.removeEventListener('pointermove', onSortPointerMove)
  window.removeEventListener('pointerup', onSortPointerUp)
  window.removeEventListener('pointercancel', onSortPointerCancel)
}

function onProfileRowClick(p: WalletProfile) {
  if (suppressNextClick.value) {
    suppressNextClick.value = false
    return
  }
  onOpenProfileInfo(p)
}

function onAccountRowClick(p: WalletProfile, acct: AccountEntry) {
  if (suppressNextClick.value) {
    suppressNextClick.value = false
    return
  }
  onOpenAccountDetail(p, acct)
}

function onSortPointerDown(scope: SortScope, p: WalletProfile, acct: AccountEntry | null, ev: PointerEvent) {
  if (ev.pointerType === 'mouse' && ev.button !== 0) return
  const target = ev.target as HTMLElement | null
  if (target?.closest('button,a,input,textarea,select')) return
  clearSortTimer()
  clearSortListeners()
  sortPending = {
    scope,
    profileId: p.id,
    accountIndex: acct?.index ?? null,
    startX: ev.clientX,
    startY: ev.clientY,
  }
  sortPressTimer = window.setTimeout(() => {
    if (!sortPending) return
    sortDrag.value = { ...sortPending }
    if (sortPending.scope === 'profile') {
      dragOverId.value = sortPending.profileId
    } else if (sortPending.accountIndex !== null) {
      dragOverAccountKey.value = accountSortKey(sortPending.profileId, sortPending.accountIndex)
    }
    haptic.tap()
  }, 380)
  window.addEventListener('pointermove', onSortPointerMove, { passive: false })
  window.addEventListener('pointerup', onSortPointerUp)
  window.addEventListener('pointercancel', onSortPointerCancel)
}

function onSortPointerMove(ev: PointerEvent) {
  const active = sortDrag.value
  if (!active) {
    if (sortPending && Math.hypot(ev.clientX - sortPending.startX, ev.clientY - sortPending.startY) > 8) {
      clearSortTimer()
      sortPending = null
      clearSortListeners()
    }
    return
  }
  ev.preventDefault()
  const el = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null
  const row = el?.closest('[data-sort-scope]') as HTMLElement | null
  if (!row) return
  if (active.scope === 'profile') {
    if (row.dataset.profileId) dragOverId.value = row.dataset.profileId
    return
  }
  if (row.dataset.sortScope !== 'account') return
  if (row.dataset.profileId !== active.profileId) return
  const idx = Number(row.dataset.accountIndex)
  if (!Number.isFinite(idx)) return
  dragOverAccountKey.value = accountSortKey(active.profileId, idx)
}

function reorderProfileTo(srcId: string, targetId: string) {
  const list = [...profiles.value]
  const srcIdx = list.findIndex(p => p.id === srcId)
  const targetIdx = list.findIndex(p => p.id === targetId)
  if (srcIdx === -1 || targetIdx === -1 || srcIdx === targetIdx) return
  const [moved] = list.splice(srcIdx, 1)
  list.splice(targetIdx, 0, moved)
  walletProfileStore.reorderProfiles(list.map(p => p.id))
  toast.success(t('walletSwitch.reordered', '已重新排序'))
}

function reorderAccountTo(profileId: string, srcIndex: number, targetIndex: number) {
  const p = profiles.value.find(item => item.id === profileId)
  if (!p) return
  const list = [...p.accounts]
  const srcIdx = list.findIndex(a => a.index === srcIndex)
  const targetIdx = list.findIndex(a => a.index === targetIndex)
  if (srcIdx === -1 || targetIdx === -1 || srcIdx === targetIdx) return
  const [moved] = list.splice(srcIdx, 1)
  list.splice(targetIdx, 0, moved)
  walletProfileStore.reorderAccounts(profileId, list.map(a => a.index))
  toast.success(t('walletSwitch.reordered', '已重新排序'))
}

function onSortPointerUp() {
  clearSortTimer()
  const active = sortDrag.value
  if (active) {
    if (active.scope === 'profile' && dragOverId.value) {
      reorderProfileTo(active.profileId, dragOverId.value)
    } else if (active.scope === 'account' && active.accountIndex !== null && dragOverAccountKey.value) {
      const [, rawTargetIndex] = dragOverAccountKey.value.split(':')
      const targetIndex = Number(rawTargetIndex)
      if (Number.isFinite(targetIndex)) reorderAccountTo(active.profileId, active.accountIndex, targetIndex)
    }
    suppressNextClick.value = true
    window.setTimeout(() => { suppressNextClick.value = false }, 160)
  }
  sortDrag.value = null
  dragOverId.value = null
  dragOverAccountKey.value = null
  sortPending = null
  clearSortListeners()
}

function onSortPointerCancel() {
  clearSortTimer()
  sortDrag.value = null
  dragOverId.value = null
  dragOverAccountKey.value = null
  sortPending = null
  clearSortListeners()
}

// ========== 父钱包 / 子账户 跳详情页 (2026-05-08 需求) ==========
function onOpenAccountDetail(p: WalletProfile, acct: AccountEntry) {
  haptic.tap()
  router.push({ path: '/wallet/account/detail', query: { profile: p.id, account: String(acct.index) } })
}

async function onDeleteProfile(p: WalletProfile) {
  if (!confirm(t('walletSwitch.delete_confirm', { name: p.name }) || `确定删除钱包「${p.name}」? 此操作无法撤销.`)) return
  haptic.tap()
  try {
    await walletProfileStore.removeProfile(p.id)
    toast.success(t('walletSwitch.deleted', '已删除'))
  } catch (e: any) {
    toast.error(e?.message || '删除失败')
  }
}

// 老弹菜单逻辑已移除: 父钱包 ⋯ 跳 /wallet/info, 子账户 ⋯ 跳 /wallet/account/detail.
// onRenameProfile / onBackupProfile / onRenameAccount / onCopyAddress / onDeleteAccount 由各详情页接接手.
</script>

<style scoped>
.scope-wm-list {
  --bg: #FFFFFF;
  --ink: #000000;
  --muted: #999999;
  --line: rgba(0, 0, 0, 0.06);
  --fill: #F5F5F5;
  --red: #E04545;
  --danger: #F45B73;
  background: var(--bg);
  color: var(--ink);
  min-height: 100vh;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  padding-bottom: env(safe-area-inset-bottom, 0);
}

/* 顶栏 */
.wml-top {
  position: sticky; top: 0; z-index: 10;
  display: grid;
  grid-template-columns: 40px 1fr 40px;
  align-items: center;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: saturate(180%) blur(14px);
  -webkit-backdrop-filter: saturate(180%) blur(14px);
}
.wml-back {
  width: 40px; height: 40px;
  border: 0; background: transparent;
  color: var(--ink); cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 50%;
  transition: background 0.15s;
}
.wml-back:hover { background: var(--fill); }
.wml-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  text-align: center;
  color: var(--ink);
}
.wml-top-spacer {}

/* 主区 */
.wml-main {
  padding: 8px 0 30px;
}

/* 列表 */
.wml-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

/* 行通用 */
.wml-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: var(--bg);
  cursor: default;
  transition: background 0.15s, opacity 0.15s;
}
.wml-row:hover { background: rgba(0, 0, 0, 0.02); }
.wml-row.wml-dragging { opacity: 0.4; }
.wml-row.wml-drag-over { background: rgba(25, 195, 125, 0.06); }

/* 父钱包行 */
.wml-parent .wml-name {
  font-size: 17px;
  font-weight: 700;
}

/* 子账户行 */
.wml-child {
  padding-left: 16px;
}

/* 🔴 删除 icon (父行专用, 红色 minus 圆)
   需求 (2026-05-09): 缩小为 16x16 */
.wml-del-icon {
  flex: none;
  width: 16px; height: 16px;
  border: 0;
  border-radius: 50%;
  background: var(--red);
  color: #fff;
  display: inline-flex; align-items: center; justify-content: center;
  cursor: pointer;
  transition: transform 0.1s, background 0.15s;
}
.wml-del-icon:hover { background: var(--danger); }
.wml-del-icon:active { transform: scale(0.92); }

/* mosaic avatar (子账户行) — 用 background-image 渲染 dataURL, 不再用 v-html */
.wml-mosaic {
  flex: none;
  width: 40px; height: 40px;
  border-radius: 8px;
  overflow: hidden;
  display: inline-block;
  background-color: var(--fill);
  background-size: cover;
  background-repeat: no-repeat;
  background-position: center;
}

/* 信息 (名 + 副值) */
.wml-info {
  flex: 1;
  min-width: 0;
}
.wml-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
  margin-bottom: 2px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.wml-sub {
  font-size: 13px;
  color: var(--muted);
  font-feature-settings: 'tnum';
  font-variant-numeric: tabular-nums;
}

/* 操作 ⋯ (3 点) */
.wml-act {
  flex: none;
  width: 32px; height: 32px;
  border: 0;
  background: transparent;
  color: var(--ink);
  cursor: pointer;
  border-radius: 8px;
  display: inline-flex; align-items: center; justify-content: center;
  transition: background 0.15s, opacity 0.15s;
  opacity: 0.7;
}
.wml-act:hover { background: var(--fill); opacity: 1; }

/* ☰ 拖拽手柄 */
.wml-drag {
  flex: none;
  width: 24px; height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ink);
  opacity: 0.5;
  cursor: grab;
}
.wml-drag:active { cursor: grabbing; }

/* 空状态 */
.wml-empty {
  margin-top: 80px;
  text-align: center;
  color: var(--muted);
}
.wml-empty-icon { font-size: 36px; opacity: 0.4; }
.wml-empty-text { margin-top: 12px; font-size: 14px; }

/* 操作菜单 */
.wml-menu-mask {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: transparent;
}
.wml-menu {
  position: absolute;
  width: 180px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.15);
  padding: 6px;
  display: flex;
  flex-direction: column;
}
.wml-menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 0;
  background: transparent;
  color: var(--ink);
  font-size: 14px;
  cursor: pointer;
  border-radius: 8px;
  text-align: left;
  transition: background 0.15s;
}
.wml-menu-item:hover { background: var(--fill); }
.wml-menu-item.wml-menu-danger { color: var(--red); }

.wml-menu-fade-enter-active, .wml-menu-fade-leave-active {
  transition: opacity 0.15s;
}
.wml-menu-fade-enter-from, .wml-menu-fade-leave-to {
  opacity: 0;
}

/* ===== 需求 #1: chevron 上下符号按钮 ===== */
.wml-chev-btn {
  width: 32px; height: 32px;
  border: 0;
  background: transparent;
  color: var(--ink);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 8px;
  flex-shrink: 0;
  transition: background 0.15s;
}
.wml-chev-btn:hover { background: var(--fill); }
.wml-chev {
  transition: transform 0.2s ease-out;
}
.wml-chev.rot { transform: rotate(180deg); }

/* ===== 需求 #2: 每钱包末"+ 添加账户" inline 行 ===== */
.wml-row.wml-add-account {
  cursor: pointer;
  background: transparent;
  transition: background 0.15s;
}
.wml-row.wml-add-account:hover { background: var(--fill); }
.wml-row.wml-add-account.wml-add-disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
.wml-row.wml-add-account.wml-add-disabled:hover { background: transparent; }
.wml-add-icon {
  width: 40px; height: 40px;
  border-radius: 10px;
  background: var(--fill);
  color: var(--ink);
  font-size: 22px;
  font-weight: 400;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
  margin-right: 12px;
}
.wml-add-text { font-weight: 500; color: var(--ink); }
.wml-add-count {
  font-size: 12px;
  color: var(--muted);
  font-weight: 400;
  margin-left: 4px;
}

/* ===== 需求 (2026-05-08 image 2): 底部 fixed 深绿色全宽 pill "添加钱包" 一直可见 ===== */
.wml-cta-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  justify-content: center;
  background: linear-gradient(to top, var(--bg) 0%, var(--bg) 70%, rgba(255,255,255,0) 100%);
  padding: 16px 16px calc(16px + env(safe-area-inset-bottom, 0px));
  z-index: 50;
  pointer-events: none; /* 让中间 pill 接事件, 透明区不挡 */
}
.wml-cta-pill {
  width: 100%;
  max-width: 448px;
  height: 52px;
  border: 0;
  background: #0a8a47; /* 深绿 (image 2 风格) */
  color: #fff;
  border-radius: 999px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(25, 195, 125, 0.28);
  transition: background 0.15s, transform 0.1s;
  pointer-events: auto;
}
.wml-cta-pill:hover { background: #0c9c50; }
.wml-cta-pill:active { transform: scale(0.98); }

/* main 给 fixed pill 让出底部空间, 防最后一行被遮 */
.wml-main {
  padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px));
}

/* 老 inline "+ 添加钱包" 行样式保留 (dead css, 移除节省体积可后续) */
.wml-add-wallet-row {
  width: calc(100% - 24px);
  margin: 12px 12px 16px;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  border: 0;
  background: var(--fill);
  color: var(--ink);
  border-radius: 16px;
  cursor: pointer;
  font-size: 15px;
  font-weight: 600;
  text-align: left;
  transition: background 0.15s, transform 0.1s;
}
.wml-add-wallet-row:hover { background: rgba(0, 0, 0, 0.05); }
.wml-add-wallet-row:active { transform: scale(0.99); }
.wml-add-wallet-icon {
  width: 36px; height: 36px;
  border-radius: 10px;
  background: #19c37d;
  color: #fff;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.wml-add-wallet-text {
  flex: 1;
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
}

/* ===== 需求 #3: 添加钱包 sheet 弹层 ===== */
.wml-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  animation: wml-fade-in 0.2s ease-out;
}
@keyframes wml-fade-in { from { opacity: 0 } to { opacity: 1 } }
.wml-sheet {
  width: 100%;
  max-width: 480px;
  background: #fff;
  border-radius: 20px 20px 0 0;
  padding: 12px 16px 28px;
  box-shadow: 0 -8px 32px rgba(0,0,0,0.12);
  animation: wml-sheet-up 0.25s ease-out;
}
@keyframes wml-sheet-up { from { transform: translateY(100%) } to { transform: translateY(0) } }
.wml-handle {
  width: 36px; height: 4px;
  background: rgba(0,0,0,0.15);
  border-radius: 2px;
  margin: 0 auto 12px;
}
.wml-sheet-title {
  font-size: 16px;
  font-weight: 700;
  color: #222;
  text-align: center;
  margin-bottom: 12px;
}
.wml-add-list { display: flex; flex-direction: column; gap: 4px; }
.wml-add-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px;
  border-radius: 14px;
  cursor: pointer;
  transition: background 0.15s;
}
.wml-add-row:hover { background: var(--fill); }
.wml-add-row-icon {
  width: 40px; height: 40px;
  border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.wml-add-info { flex: 1; min-width: 0; }
.wml-add-name { font-size: 15px; font-weight: 600; color: #222; }
.wml-add-desc { font-size: 12px; color: var(--muted); margin-top: 2px; }
.wml-arrow { font-size: 22px; color: var(--muted); }
.wml-sheet-cancel {
  width: 100%;
  margin-top: 12px;
  padding: 14px;
  border: 0;
  background: var(--fill);
  color: var(--ink);
  border-radius: 14px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

/* ===== 创建钱包 loading overlay ===== */
.wml-creating-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: wml-fade-in 0.2s ease-out;
}
.wml-creating-card {
  width: min(280px, 80vw);
  background: #fff;
  border-radius: 20px;
  padding: 28px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
}
.wml-creating-logo {
  position: relative;
  width: 64px; height: 64px;
  display: flex; align-items: center; justify-content: center;
}
.wml-creating-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 3px solid rgba(247, 147, 26, 0.18);
  border-top-color: #F7931A;
  animation: wml-spin 0.85s linear infinite;
}
@keyframes wml-spin { to { transform: rotate(360deg) } }
.wml-creating-mark {
  width: 44px; height: 44px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
  box-shadow: 0 2px 8px rgba(247, 147, 26, 0.16);
  user-select: none;
  -webkit-user-drag: none;
}
.wml-creating-title {
  font-size: 16px;
  font-weight: 700;
  color: #222;
  margin-top: 4px;
}
.wml-creating-sub {
  font-size: 13px;
  color: #888;
  text-align: center;
  line-height: 1.5;
}
</style>
