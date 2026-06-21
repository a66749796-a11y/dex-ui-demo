<!--
  AccountDetailPage — 子账户详情页 (需求 2026-05-08, image 4)
  入口: /wallet/manage-list 子账户行 ⋯ → /wallet/account/detail?profile=xxx&account=N
  功能 (依用户 2026-05-08 后续要求, 删除交易员模式):
    - mosaic 头像 + 账户名 (可编辑)
    - 账户地址: 本页展开/折叠多链地址列表
    - 查看私钥: silent device password 解锁 → 显示 BTC WIF
-->
<template>
  <div class="adp-page">
    <header class="adp-top">
      <button type="button" class="adp-back" :aria-label="t('common.back', '返回')" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
      <h1 class="adp-title">{{ t('accountDetail.title', '账户详情') }}</h1>
      <span class="adp-spacer"></span>
    </header>

    <main v-if="account" class="adp-main">
      <!-- 头像 + 账户名 -->
      <section class="adp-hero">
        <img class="adp-avatar" :src="avatarSvg" :alt="displayName" />
        <div class="adp-name-row">
          <span class="adp-name">{{ displayName }}</span>
          <button type="button" class="adp-name-edit" :aria-label="t('common.edit', '编辑')" @click="onRename">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
        </div>
      </section>

      <!-- 账户地址 + 查看私钥 -->
      <section class="adp-card">
        <button type="button" class="adp-row" @click="showAddresses = !showAddresses">
          <span class="adp-row-label">{{ t('accountDetail.addresses', '账户地址') }}</span>
          <span class="adp-arrow" :class="{ rot: showAddresses }">›</span>
        </button>
        <div v-if="showAddresses" class="adp-addresses">
          <div v-for="entry in addressList" :key="entry.chain" class="adp-addr-row">
            <span class="adp-addr-chain">{{ entry.label }}</span>
            <span class="adp-addr-value" :title="entry.full">{{ entry.short }}</span>
            <button type="button" class="adp-copy" :aria-label="t('common.copy', '复制')" @click="copy(entry.full)">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            </button>
          </div>
          <div v-if="!addressList.length" class="adp-addr-empty">{{ t('accountDetail.no_address', '暂无地址') }}</div>
        </div>

        <div class="adp-divider"></div>

        <button type="button" class="adp-row" @click="onViewPk">
          <span class="adp-row-label">{{ t('accountDetail.view_pk', '查看私钥') }}</span>
          <span class="adp-arrow">›</span>
        </button>
      </section>
    </main>

    <main v-else class="adp-main adp-empty-page">
      <div class="adp-empty">{{ t('accountDetail.not_found', '账户不存在') }}</div>
    </main>

    <!-- 私钥显示弹层 -->
    <div v-if="pkVisible" class="adp-mask" @click="pkVisible = false">
      <div class="adp-pk-card" @click.stop>
        <div class="adp-pk-warn">⚠ {{ t('accountDetail.pk_warn', '任何人拿到私钥都能转走资产, 不要泄露 / 截屏') }}</div>
        <div class="adp-pk-label">{{ t('accountDetail.pk_label', 'BTC 私钥 (WIF)') }}</div>
        <div class="adp-pk-value" :class="{ blurred: !pkRevealed }" @click="pkRevealed = true">
          {{ pkRevealed ? pkValue : t('accountDetail.pk_tap_show', '点击显示私钥') }}
        </div>
        <div class="adp-pk-actions">
          <button type="button" class="adp-pk-btn adp-pk-copy" :disabled="!pkRevealed" @click="copy(pkValue); pkVisible = false">{{ t('common.copy', '复制') }}</button>
          <button type="button" class="adp-pk-btn" @click="pkVisible = false">{{ t('common.close', '关闭') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import { useWalletStore } from '@/stores/useWalletStore'
import { useChainStore } from '@/stores/useChainStore'
import { mosaicAvatarSvg } from '@/utils/mosaicAvatar'
import { haptic } from '@/utils/haptic'
import { toast } from '@/stores/useToastStore'
import { useT } from '@/i18n'
import { getDevicePassword } from '@/wallet/local/devicePassword'
import * as walletService from '@/wallet/local/walletService'

const { t } = useT()
const route = useRoute()
const router = useRouter()
const walletProfileStore = useWalletProfileStore()
const walletStore = useWalletStore()

const profileId = computed(() => String(route.query.profile || ''))
const accountIdx = computed(() => Number(route.query.account || 0))

const profile = computed(() => walletProfileStore.profiles.find(p => p.id === profileId.value))
const account = computed(() => profile.value?.accounts?.find(a => a.index === accountIdx.value) || profile.value?.accounts?.[0] || null)

const avatarSvg = computed(() => {
  const a = account.value
  if (!a) return ''
  const seed = a.addresses?.btc || a.name || `${profileId.value}-${accountIdx.value}`
  return mosaicAvatarSvg(seed, 88)
})

// 需求 (2026-05-08): 显示中文 "账户 NN" — 兼容老数据 "Account 01" 自动替换
const displayName = computed(() => {
  const n = account.value?.name || ''
  const m = n.match(/^Account\s*0*(\d+)$/i)
  if (m) return `账户 ${String(m[1]).padStart(2, '0')}`
  return n
})

const showAddresses = ref(true)

interface AddrEntry { chain: string; label: string; full: string; short: string }
// 需求 (2026-05-08): 不再显示全部 8 链, 只显示从外面进来的当前链.
// 优先级: route.query.chain (显式指定) > useChainStore.activeChain (全局当前) > fallback btc
const chainStore = useChainStore()
// chain id (来自 useChainStore: 'bitcoin' / 'ethereum' / 'solana' / ...) 映射到 addresses key (btc/eth/sol/...)
const CHAIN_ID_TO_ADDR_KEY: Record<string, string> = {
  bitcoin: 'btc',
  bitcoinL2: 'dexL2',
  dex: 'dexL2',
  ethereum: 'eth',
  arbitrum: 'eth', optimism: 'eth', polygon: 'eth', bsc: 'eth', avalanche: 'eth',
  base: 'eth', linea: 'eth', scroll: 'eth', zksync: 'eth', mantle: 'eth', blast: 'eth',
  fantom: 'eth', cronos: 'eth', celo: 'eth', moonbeam: 'eth', gnosis: 'eth',
  solana: 'sol',
  tron: 'tron',
  ton: 'ton',
  cosmos: 'cosmos',
  dogecoin: 'doge',
  litecoin: 'ltc',
}
// chain.kind 兜底 (custom chain): evm 一律映射到 eth
const KIND_TO_ADDR_KEY: Record<string, string> = {
  utxo: 'btc',  // 默认 utxo 当 btc; 不区分 doge/ltc (用户从 BtcWalletPage 进来都看 btc)
  evm: 'eth',
  sol: 'sol',
  tron: 'tron',
  lightning: 'btc',
}
const CHAIN_LABEL: Record<string, string> = {
  btc: 'Bitcoin',
  dexL2: 'DEMO',
  eth: 'EVM (Ethereum)',
  sol: 'Solana',
  tron: 'Tron',
  ton: 'TON',
  cosmos: 'Cosmos',
  doge: 'Dogecoin',
  ltc: 'Litecoin',
}
function resolveAddrKey(chainId: string | undefined, kind: string | undefined): string {
  if (chainId && CHAIN_ID_TO_ADDR_KEY[chainId]) return CHAIN_ID_TO_ADDR_KEY[chainId]
  if (kind && KIND_TO_ADDR_KEY[kind]) return KIND_TO_ADDR_KEY[kind]
  return 'btc'
}
const addressList = computed<AddrEntry[]>(() => {
  const a = account.value
  if (!a) return []
  const queryChainId = String(route.query.chain || '')
  const activeId = chainStore.activeChain?.id
  const activeKind = chainStore.activeChain?.kind
  const addrKey = resolveAddrKey(queryChainId || activeId, activeKind)
  const addrs: Record<string, string | undefined> = (a.addresses || {}) as any
  const v = addrs[addrKey]
  if (!v) return []
  return [{
    chain: addrKey,
    label: CHAIN_LABEL[addrKey] || addrKey.toUpperCase(),
    full: v,
    short: v.length >= 16 ? `${v.slice(0, 8)}...${v.slice(-6)}` : v,
  }]
})

function goBack() {
  haptic.tap()
  if (window.history.length > 1) router.back()
  else router.replace('/wallet/manage-list')
}

function onRename() {
  haptic.tap()
  const a = account.value
  const p = profile.value
  if (!a || !p) return
  const next = prompt(t('accountDetail.rename_prompt', '请输入账户名称'), a.name || '')
  if (next && next.trim() && next !== a.name) {
    walletProfileStore.renameAccount(p.id, a.index, next.trim())
    toast.success(t('common.renamed', '已重命名'))
  }
}

async function copy(text: string) {
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    toast.success(t('common.copied', '已复制'))
  } catch {
    toast.error(t('common.copy_failed', '复制失败'))
  }
}

const pkVisible = ref(false)
const pkRevealed = ref(false)
const pkValue = ref('')
// 需求 (2026-05-08 二轮): "查看私钥" 不再 inline 弹层, 跳到多链私钥页 (image 1/2/3)
function onViewPk() {
  haptic.tap()
  const p = profile.value
  const a = account.value
  if (!p || !a) return
  if (p.kind === 'watch') {
    toast.warn(t('walletSwitch.toast_watch_no_pk', '观察钱包没有私钥'))
    return
  }
  router.push({
    path: '/wallet/account/private-keys',
    query: { profile: p.id, account: String(a.index) },
  })
}
</script>

<style scoped>
.adp-page {
  min-height: 100vh;
  background: var(--bg);
  color: var(--ink);
  display: flex;
  flex-direction: column;
}

.adp-top {
  height: 56px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  border-bottom: 1px solid var(--line);
  background: var(--bg);
  position: sticky;
  top: 0;
  z-index: 10;
}
.adp-back {
  width: 40px; height: 40px;
  border: 0;
  background: transparent;
  color: var(--ink);
  border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}
.adp-back:hover { background: var(--fill); }
.adp-title {
  flex: 1;
  font-size: 17px;
  font-weight: 600;
  text-align: center;
  margin: 0;
}
.adp-spacer { width: 40px; }

.adp-main {
  flex: 1;
  width: 100%;
  max-width: 480px;
  margin: 0 auto;
  padding: 24px 16px 32px;
  box-sizing: border-box;
}

.adp-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 16px 0 24px;
}
.adp-avatar {
  width: 88px;
  height: 88px;
  border-radius: 18px;
  overflow: hidden;
  background: var(--fill);
  display: block;
  object-fit: cover;
}
.adp-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.adp-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--ink);
}
.adp-name-edit {
  width: 28px; height: 28px;
  border: 0;
  background: transparent;
  color: var(--muted);
  border-radius: 6px;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
}
.adp-name-edit:hover { background: var(--fill); color: var(--ink); }

.adp-card {
  background: var(--fill);
  border-radius: 14px;
  margin-top: 12px;
  overflow: hidden;
}
.adp-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border: 0;
  background: transparent;
  color: var(--ink);
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
}
.adp-row:hover:not(:disabled) { background: rgba(0,0,0,0.04); }
.adp-row:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
.adp-row-icon {
  width: 28px; height: 28px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
  color: var(--muted);
}
.adp-row-label {
  flex: 1;
  font-weight: 500;
}
.adp-row-meta {
  font-size: 13px;
  color: var(--muted);
}
.adp-arrow {
  font-size: 20px;
  color: var(--muted);
  transform: rotate(0);
  transition: transform 0.2s;
}
.adp-arrow.rot { transform: rotate(90deg); }
.adp-divider {
  height: 1px;
  background: rgba(0,0,0,0.06);
  margin: 0 16px;
}

.adp-addresses {
  padding: 4px 16px 12px;
  background: rgba(0,0,0,0.02);
}
.adp-addr-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 0;
  border-bottom: 1px solid rgba(0,0,0,0.04);
}
.adp-addr-row:last-child { border-bottom: 0; }
.adp-addr-chain {
  font-size: 12px;
  color: var(--muted);
  flex-shrink: 0;
  width: 96px;
}
.adp-addr-value {
  flex: 1;
  font-family: 'SF Mono', Monaco, monospace;
  font-size: 13px;
  color: var(--ink);
  word-break: break-all;
}
.adp-copy {
  width: 28px; height: 28px;
  border: 0;
  background: transparent;
  color: var(--muted);
  border-radius: 6px;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}
.adp-copy:hover { background: var(--fill); color: var(--ink); }
.adp-addr-empty {
  text-align: center;
  font-size: 13px;
  color: var(--muted);
  padding: 20px 0;
}

.adp-empty-page {
  display: flex;
  align-items: center;
  justify-content: center;
}
.adp-empty {
  font-size: 14px;
  color: var(--muted);
  text-align: center;
  padding: 40px 0;
}

/* 私钥弹层 */
.adp-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(0,0,0,0.45);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  animation: adp-fade 0.2s ease-out;
}
@keyframes adp-fade { from { opacity: 0 } to { opacity: 1 } }
.adp-pk-card {
  width: 100%;
  max-width: 380px;
  background: #fff;
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
}
.adp-pk-warn {
  font-size: 12px;
  color: #d04a3b;
  background: rgba(208,74,59,0.08);
  border-radius: 8px;
  padding: 8px 12px;
  margin-bottom: 12px;
  line-height: 1.5;
}
.adp-pk-label {
  font-size: 13px;
  color: var(--muted);
  margin-bottom: 6px;
}
.adp-pk-value {
  font-family: 'SF Mono', Monaco, monospace;
  font-size: 13px;
  color: #222;
  word-break: break-all;
  background: #f5f5f5;
  border-radius: 8px;
  padding: 14px;
  cursor: pointer;
  user-select: text;
  min-height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
}
.adp-pk-value.blurred {
  filter: blur(6px);
  user-select: none;
  color: var(--muted);
}
.adp-pk-actions {
  display: flex;
  gap: 8px;
  margin-top: 14px;
}
.adp-pk-btn {
  flex: 1;
  padding: 10px;
  border: 0;
  background: var(--fill);
  color: var(--ink);
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.adp-pk-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.adp-pk-btn.adp-pk-copy {
  background: #19c37d;
  color: #fff;
}
.adp-pk-btn.adp-pk-copy:disabled { background: rgba(25,195,125,0.4); }
</style>
