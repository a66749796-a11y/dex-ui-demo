<template>
  <!-- (新图 5): 钱包详情页 — 重做版
       结构 (从上到下):
         顶栏: ‹ + 中央"钱包详情"
         钱包名行: "钱包 XXX" (粗体大字) + ✏️ (重命名)
         section 1 - 钱包备份 section:
           - 助记词 ›
         section 2 - 账户:
           - mosaic + 账户 NN + ¥ + ›
           - ...
         底部: "删除钱包" 灰按钮
       入口: WalletManageListPage 父钱包行点击 → /wallet/info?id=xxx
       数据源: walletProfileStore.profiles[id] -->
  <div class="scope-winfo">
    <!-- 顶栏 -->
    <header class="winfo-top">
      <button class="winfo-back" type="button" :aria-label="t('nav.back', '返回')" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
      </button>
      <h1 class="winfo-top-title">{{ t('walletInfo.title', '钱包详情') }}</h1>
      <span class="winfo-top-spacer" aria-hidden="true"></span>
    </header>

    <!-- 找不到 profile -->
    <div v-if="!profile" class="winfo-empty">
      <div class="winfo-empty-icon">📂</div>
      <div class="winfo-empty-text">{{ t('walletInfo.not_found', '未找到该钱包') }}</div>
    </div>

    <main v-else class="winfo-main">
      <!-- 钱包名 + ✏️ -->
      <div class="winfo-name-row">
        <h2 class="winfo-name">{{ profile.name }}</h2>
        <button class="winfo-name-edit" type="button" :aria-label="t('walletSwitch.action_rename', '重命名')" @click="onRenameProfile">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
        </button>
      </div>

      <!-- Section: 钱包备份 -->
      <div class="winfo-section">
        <div class="winfo-section-title">{{ t('walletInfo.section_backup', '钱包备份') }}</div>
        <ul class="winfo-section-list">
          <li class="winfo-section-row" @click="gotoMnemonicBackup">
            <span class="winfo-section-icon">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="7" cy="14" r="4"/><path d="M16 13l3-3-3-3M19 10h-9"/></svg>
            </span>
            <div class="winfo-section-info">
              <div class="winfo-section-name">{{ t('walletInfo.backup_mnemonic', '助记词') }}</div>
            </div>
            <span class="winfo-arrow">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </span>
          </li>
        </ul>
      </div>

      <!-- Section: 账户 -->
      <div class="winfo-section">
        <div class="winfo-section-title">{{ t('walletInfo.section_accounts', '账户') }}</div>
        <ul class="winfo-section-list">
          <li
            v-for="acct in profile.accounts"
            :key="acct.index"
            class="winfo-acct-row"
            :class="{ active: isActiveAccount(acct.index) }"
            @click="onPickAccount(acct.index)"
          >
            <span
              class="winfo-mosaic"
              :style="{ backgroundImage: avatarFor(acct.addresses?.btc || `${profile.id}-${acct.index}`) }"
            ></span>
            <div class="winfo-acct-info">
              <div class="winfo-acct-name">{{ accountDisplayName(acct) }}</div>
              <div class="winfo-acct-balance">{{ formatMoney(accountTotal(acct.index)) }}</div>
            </div>
            <span class="winfo-arrow">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </span>
          </li>
          <!-- 添加账户 -->
          <li class="winfo-acct-row winfo-add-row" @click="onAddAccount">
            <span class="winfo-mosaic winfo-add-mosaic">+</span>
            <div class="winfo-acct-info">
              <div class="winfo-acct-name">{{ t('walletInfo.add_account', '添加账户') }}</div>
            </div>
            <span class="winfo-arrow">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </span>
          </li>
        </ul>
      </div>
    </main>

    <!-- 底部 删除钱包 -->
    <button v-if="profile" class="winfo-delete-btn" type="button" @click="onDeleteProfile">
      {{ t('walletInfo.delete_wallet', '删除钱包') }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import { mosaicAvatarBg } from '@/utils/mosaicAvatar'
import { safeBack } from '../utils/navigation'
import { haptic } from '@/utils/haptic'
import { toast } from '@/stores/useToastStore'
import { useFiat } from '@/utils/useFiat'
import { useT } from '@/i18n'

const { t } = useT()
const router = useRouter()
const route = useRoute()
const walletProfileStore = useWalletProfileStore()
const fiat = useFiat()

const profileId = computed(() => (route.query.id as string) || walletProfileStore.activeProfileId || '')
const profile = computed(() => walletProfileStore.profiles.find(p => p.id === profileId.value) || null)

function isActiveAccount(idx: number): boolean {
  return walletProfileStore.activeProfileId === profileId.value &&
    profile.value?.activeAccountIndex === idx
}

function accountTotal(accountIndex: number): number {
  if (!profileId.value) return 0
  return walletProfileStore.getAccountFiat?.(profileId.value, accountIndex) ?? 0
}

function formatMoney(v: number): string {
  if (typeof v !== 'number' || !isFinite(v)) return '¥0.00'
  return fiat.fromCny(v, { fractionDigits: 2 })
}

function avatarFor(seed: string): string {
  return mosaicAvatarBg(seed || 'default', 80)
}

// 需求 (2026-05-08): 账户名显示中文 "账户 NN" — 兼容老数据 "Account 01" 自动替换
function accountDisplayName(acct: { name?: string; index: number }): string {
  const n = acct?.name || ''
  const m = n.match(/^Account\s*0*(\d+)$/i)
  if (m) return `账户 ${String(m[1]).padStart(2, '0')}`
  if (!n) return `账户 ${String(acct.index + 1).padStart(2, '0')}`
  return n
}

function onRenameProfile() {
  haptic.tap()
  if (!profile.value) return
  const newName = prompt(t('walletSwitch.rename_prompt', '请输入新名称'), profile.value.name)
  if (newName && newName.trim() && newName !== profile.value.name) {
    walletProfileStore.renameProfile(profile.value.id, newName.trim())
    toast.success(t('walletSwitch.renamed', '已重命名'))
  }
}

function gotoMnemonicBackup() {
  haptic.tap()
  if (!profileId.value) return
  router.push({ path: '/wallet/backup-mnemonic', query: { id: profileId.value } })
}

async function onPickAccount(idx: number) {
  haptic.tap()
  if (!profileId.value) return
  if (isActiveAccount(idx)) {
    router.push('/wallet/btc')
    return
  }
  try {
    await walletProfileStore.setActiveAccount(profileId.value, idx)
    toast.success(t('walletInfo.switched', '已切换账户'))
    router.push('/wallet/btc')
  } catch (e: any) {
    toast.error(e?.message || '切换失败')
  }
}

async function onAddAccount() {
  haptic.tap()
  if (!profileId.value) return
  if (!profile.value || profile.value.kind !== 'hd') {
    toast.warn(t('walletInfo.add_only_hd', '仅助记词钱包支持派生子账户'))
    return
  }
  try {
    // 当前不是 active wallet 时, 先用 device password 静默切换 (与 WalletSwitchPage.silentAddAccount 一致),
    // 否则 worker 没解锁会抛 "please switch to this wallet (with password)" 错误.
    if (walletProfileStore.activeProfileId !== profileId.value) {
      const { useWalletStore } = await import('@/stores/useWalletStore')
      const walletStore = useWalletStore()
      const { getDevicePassword } = await import('@/wallet/local/devicePassword')
      try {
        await walletStore.switchToProfile(profileId.value, getDevicePassword())
      } catch (swErr: any) {
        // 需求 (2026-05-08): 密码错静默 skip (老钱包用老 device key 簻不到, 不会 toast 骚扰)
        const msg = String(swErr?.message || swErr || '')
        if (/密码|password/i.test(msg)) {
          console.warn('[walletInfo] silent skip cross-wallet switch (legacy enc):', msg)
          return
        }
        throw swErr
      }
    }
    const newAcc = await walletProfileStore.addDerivedAccount(profileId.value)
    toast.success(t('walletInfo.account_added', { idx: newAcc.index + 1 }) || `已添加账户 ${String(newAcc.index + 1).padStart(2, '0')}`)
  } catch (e: any) {
    // 需求 (2026-05-08): 密码相关错误静默 skip; 其他错才 toast
    const msg = String(e?.message || e || '')
    if (/密码|password/i.test(msg)) {
      console.warn('[walletInfo] silent skip add-account legacy enc:', msg)
      return
    }
    toast.error(e?.message || t('walletInfo.add_failed', '派生失败 (可能需先解锁主助记词)'))
  }
}

async function onDeleteProfile() {
  if (!profile.value) return
  if (!confirm(t('walletSwitch.delete_confirm', { name: profile.value.name }) || `确定删除钱包「${profile.value.name}」? 此操作无法撤销.`)) return
  haptic.tap()
  try {
    await walletProfileStore.removeProfile(profile.value.id)
    toast.success(t('walletSwitch.deleted', '已删除'))
    router.replace('/wallet/manage-list')
  } catch (e: any) {
    toast.error(e?.message || '删除失败')
  }
}

function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}
</script>

<style scoped>
.scope-winfo {
  --bg: #FFFFFF;
  --ink: #000000;
  --muted: #999999;
  --line: rgba(0, 0, 0, 0.06);
  --fill: #F5F5F5;
  --green: #19C37D;
  --green-strong: #0B7C36;
  --red: #F45B73;
  background: var(--bg);
  color: var(--ink);
  min-height: 100vh;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  padding-bottom: calc(80px + env(safe-area-inset-bottom, 0));
}

/* 顶栏 */
.winfo-top {
  position: sticky; top: 0; z-index: 5;
  display: grid;
  grid-template-columns: 40px 1fr 40px;
  align-items: center;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: saturate(180%) blur(14px);
  -webkit-backdrop-filter: saturate(180%) blur(14px);
}
.winfo-back {
  width: 40px; height: 40px;
  border: 0; background: transparent;
  color: var(--ink); cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 50%;
  transition: background 0.15s;
}
.winfo-back:hover { background: var(--fill); }
.winfo-top-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  text-align: center;
  color: var(--ink);
}

/* 主区 */
.winfo-main {
  padding: 8px 16px 0;
}

/* 钱包名行 */
.winfo-name-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0 16px;
}
.winfo-name {
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  color: var(--ink);
}
.winfo-name-edit {
  width: 28px; height: 28px;
  border: 0; background: transparent;
  color: var(--muted); cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 8px;
  transition: background 0.15s, color 0.15s;
}
.winfo-name-edit:hover { background: var(--fill); color: var(--ink); }

/* Section */
.winfo-section {
  margin-bottom: 24px;
}
.winfo-section-title {
  font-size: 13px;
  color: var(--muted);
  font-weight: 500;
  margin-bottom: 8px;
}
.winfo-section-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

/* Section row (备份组) */
.winfo-section-row {
  display: grid;
  grid-template-columns: 32px 1fr auto 18px;
  gap: 12px;
  align-items: center;
  padding: 14px 0;
  cursor: pointer;
  transition: opacity 0.15s;
}
.winfo-section-row:hover { opacity: 0.7; }
.winfo-section-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ink);
}
.winfo-section-info {
  min-width: 0;
}
.winfo-section-name {
  font-size: 15px;
  font-weight: 500;
  color: var(--ink);
}
.winfo-section-status {
  font-size: 13px;
  color: var(--muted);
}
.winfo-section-status.is-backed {
  color: var(--green);
}

/* Account row */
.winfo-acct-row {
  display: grid;
  grid-template-columns: 40px 1fr 18px;
  gap: 12px;
  align-items: center;
  padding: 12px 0;
  cursor: pointer;
  transition: opacity 0.15s;
}
.winfo-acct-row:hover { opacity: 0.7; }
.winfo-mosaic {
  width: 40px; height: 40px;
  border-radius: 8px;
  overflow: hidden;
  display: inline-block;
  flex: none;
  background-color: var(--fill);
  background-size: cover;
  background-repeat: no-repeat;
  background-position: center;
}
.winfo-acct-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.winfo-acct-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--ink);
  margin-bottom: 2px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.winfo-acct-balance {
  font-size: 13px;
  color: var(--muted);
  font-feature-settings: 'tnum';
  font-variant-numeric: tabular-nums;
}

/* 添加账户行 — mosaic 是浅灰 + 圆图标 */
.winfo-add-mosaic {
  background: var(--fill);
  color: var(--ink);
  font-size: 22px;
  font-weight: 400;
}

.winfo-arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  opacity: 0.5;
}

/* 空状态 */
.winfo-empty {
  margin-top: 80px;
  text-align: center;
  color: var(--muted);
}
.winfo-empty-icon { font-size: 36px; opacity: 0.4; }
.winfo-empty-text { margin-top: 12px; font-size: 14px; }

/* 底部 删除钱包 */
.winfo-delete-btn {
  position: fixed;
  left: 50%;
  bottom: calc(20px + env(safe-area-inset-bottom, 0));
  transform: translateX(-50%);
  width: calc(100% - 32px);
  max-width: 460px;
  height: 50px;
  border: 0;
  border-radius: 14px;
  background: var(--fill);
  color: var(--muted);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, transform 0.1s;
  z-index: 100;
}
.winfo-delete-btn:hover {
  background: rgba(244, 91, 115, 0.08);
  color: var(--red);
}
.winfo-delete-btn:active { transform: translateX(-50%) scale(0.98); }
</style>
