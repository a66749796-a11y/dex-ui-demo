<!--
  WalletAccountPrivateKeysPage — 账户多链私钥/地址列表 (, image 1/2/3 风格)

  入口: AccountDetailPage "查看私钥" → /wallet/account/private-keys?profile=xxx&account=N

  结构:
    顶栏: ‹ + 账户名
    列表行: chain logo + chain name + 缩短地址 + chevron 展开
      展开: 完整地址 + 闭眼提示 ("请确保周围没有其他人及摄像头") + ✓安全复制 / 📋完整复制 两按钮
    "安全复制" 弹层: 截断私钥末尾 6 字符, 弹窗显示这 6 字符让用户手动补全 (防剪贴板劫持)

  支持的链 (按 ProfileAddresses 字段映射):
    btc       — Bitcoin Taproot (m/86'/0'/0'/0/idx) — walletService.exportPrivateKey
    dexL2    — DEMO (= btc 同私钥)
    eth       — EVM (m/44'/60'/0'/0/idx) — evmService.exportPrivateKey
    sol       — Solana (m/44'/501'/idx'/0') — useSolStore.exportPrivateKey
    tron      — TRON (m/44'/195'/0'/0/idx) — useTronStore.exportPrivateKey
    ton/cosmos/doge/ltc — 暂未暴露单链私钥 worker, 显示"使用助记词派生" 提示
-->
<template>
  <div class="pk-page">
    <header class="pk-top">
      <button class="pk-back" type="button" :aria-label="t('common.back', '返回')" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
      <h1 class="pk-title">{{ headerTitle }}</h1>
      <span class="pk-spacer"></span>
    </header>

    <main v-if="account" class="pk-main">
      <ul class="pk-list">
        <li v-for="row in chainRows" :key="row.key" class="pk-row" :class="{ expanded: expandedKey === row.key }">
          <button class="pk-row-head" type="button" @click="onToggle(row)">
            <span class="pk-icon" :style="{ background: row.color }">
              <span class="pk-icon-emoji">{{ row.emoji }}</span>
            </span>
            <div class="pk-row-meta">
              <div class="pk-row-name">
                <span>{{ row.label }}</span>
                <span v-if="row.tag" class="pk-row-tag">{{ row.tag }}</span>
              </div>
              <div class="pk-row-addr">{{ row.address ? shortAddr(row.address) : t('accountPk.no_addr', '暂无地址') }}</div>
            </div>
            <span class="pk-chev" :class="{ rot: expandedKey === row.key }">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
            </span>
          </button>

          <transition name="pk-detail">
            <div v-if="expandedKey === row.key" class="pk-detail">
              <!-- 完整地址 -->
              <div class="pk-addr-full" @click="onCopyAddress(row.address)">{{ row.address }}</div>

              <!-- 闭眼提示 (image 1) -->
              <div class="pk-eye-hint">
                <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M2 12s3-7 10-7c2.5 0 4.6.9 6.3 2.1"/>
                  <path d="M22 12s-3 7-10 7c-2.5 0-4.6-.9-6.3-2.1"/>
                  <line x1="3" y1="3" x2="21" y2="21"/>
                </svg>
                <div>{{ t('accountPk.tip', '请确保周围没有其他人及摄像头') }}</div>
              </div>

              <!-- 私钥获取错误 / 不支持 -->
              <div v-if="row.pkError" class="pk-err">
                {{ row.pkError }}
              </div>

              <!-- 复制按钮组 (private key) -->
              <div v-else class="pk-actions">
                <button
                  class="pk-btn pk-btn-safe"
                  type="button"
                  :disabled="!row.pk"
                  @click="onSafeCopy(row)"
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5l-8-3z"/><polyline points="9 12 11 14 15 10"/></svg>
                  <span>{{ t('accountPk.safe_copy', '安全复制') }}</span>
                </button>
                <button
                  class="pk-btn pk-btn-full"
                  type="button"
                  :disabled="!row.pk"
                  @click="onFullCopy(row)"
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                  <span>{{ t('accountPk.full_copy', '完整复制') }}</span>
                </button>
              </div>
            </div>
          </transition>
        </li>
      </ul>
    </main>

    <main v-else class="pk-main pk-empty">
      <div class="pk-empty-text">{{ t('accountDetail.not_found', '账户不存在') }}</div>
    </main>

    <!-- 安全复制弹层 (image 1) -->
    <div v-if="safeCopyState" class="pk-mask" @click="closeSafeCopy">
      <div class="pk-sheet" @click.stop>
        <div class="pk-sheet-icon">
          <svg viewBox="0 0 64 64" width="56" height="56" fill="none" stroke="#19C37D" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
            <rect x="6" y="6" width="52" height="52" rx="14"/>
            <polyline points="20 32 28 40 44 24"/>
          </svg>
        </div>
        <h2 class="pk-sheet-title">{{ t('accountPk.safe_copy', '安全复制') }}</h2>
        <p class="pk-sheet-desc">{{ t('accountPk.safe_desc', '为保障你的资产安全, 复制后请手动补充私钥末尾 6 位字符, 确保私钥可用') }}</p>
        <div class="pk-sheet-tail">
          <span v-for="(c, i) in safeCopyState.tail6" :key="i" class="pk-sheet-tail-cell">{{ c }}</span>
        </div>
        <button class="pk-sheet-confirm" type="button" @click="closeSafeCopy">{{ t('common.confirm_ok', '确认') }}</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import { useWalletStore } from '@/stores/useWalletStore'
import { useChainStore } from '@/stores/useChainStore'
import { useSolStore } from '@/stores/useSolStore'
import { useTronStore } from '@/stores/useTronStore'
import { haptic } from '@/utils/haptic'
import { toast } from '@/stores/useToastStore'
import { useT } from '@/i18n'
import { getDevicePassword } from '@/wallet/local/devicePassword'
import * as walletService from '@/wallet/local/walletService'
import * as evmService from '@/wallet/evm/evmService'

const { t } = useT()
const route = useRoute()
const router = useRouter()
const walletProfileStore = useWalletProfileStore()
const walletStore = useWalletStore()
const chainStore = useChainStore()
const solStore = useSolStore()
const tronStore = useTronStore()

// EVM 链计数 (需求 2026-05-08 二轮: OKX 是 +128, 我们显示 +实际启用 EVM 链数)
const evmChainCount = computed(() => {
  return (chainStore.enabledChains || []).filter((c: any) => c?.kind === 'evm').length
})

const profileId = computed(() => String(route.query.profile || ''))
const accountIdx = computed(() => Number(route.query.account || 0))

const profile = computed(() => walletProfileStore.profiles.find(p => p.id === profileId.value))
const account = computed(() => profile.value?.accounts?.find(a => a.index === accountIdx.value) || profile.value?.accounts?.[0] || null)

const headerTitle = computed(() => {
  const a = account.value
  if (!a) return t('accountPk.title', '查看私钥')
  // 沿用 displayName: 老 'Account NN' 显示 '账户 NN'
  const m = (a.name || '').match(/^Account\s*0*(\d+)$/i)
  if (m) return `账户 ${String(m[1]).padStart(2, '0')}`
  return a.name || `账户 ${String(a.index + 1).padStart(2, '0')}`
})

interface ChainRow {
  key: string         // 'eth' | 'btc-p2tr' | 'btc-p2wpkh' | 'btc-p2sh-p2wpkh' | 'btc-p2pkh' | 'dexL2' | 'sol' | 'tron' | 'ton' | 'cosmos' | 'doge' | 'ltc'
  label: string
  tag?: string
  emoji: string
  color: string
  address: string
  pk: string         // 私钥, 加载后填; 空 = 还没加载或不支持
  pkError: string    // 错误信息或"暂不支持"
}

// 需求 (2026-05-08 二轮, image 4):
//   BTC 拆 4 行 (Taproot/Native SegWit/Nested SegWit/Legacy);
//   EVM 一行 别名"EVM 网络" + tag"+N" (N = 启用的 EVM 链数)
//   顺序: EVM → BTC.Taproot → BTC.Legacy → BTC.Nested SegWit → BTC.Native SegWit → 其他链
function buildChainRows(): ChainRow[] {
  const a = account.value
  if (!a) return []
  const addrs: Record<string, string | undefined> = (a.addresses || {}) as any
  const rows: ChainRow[] = []
  // EVM 网络 (聚合 +N)
  if (addrs.eth) rows.push({
    key: 'eth',
    label: 'EVM 网络',
    tag: evmChainCount.value > 1 ? `+${evmChainCount.value}` : '',
    emoji: '◇', color: '#627EEA',
    address: addrs.eth, pk: '', pkError: '',
  })
  // BTC 一开始只 push Taproot (从 a.addresses.btc 拿到的 原始地址);
  // 后续 onMounted 后动态 push 3 个额外 BTC path (Legacy/Nested SegWit/Native SegWit)
  if (addrs.btc) rows.push({
    key: 'btc-p2tr', label: 'Bitcoin', tag: 'Taproot', emoji: '₿', color: '#F7931A',
    address: addrs.btc, pk: '', pkError: '',
  })
  if (addrs.dexL2 && addrs.dexL2 !== addrs.btc) rows.push({
    key: 'dexL2', label: 'DEMO', tag: '', emoji: '⚡', color: '#707A8A',
    address: addrs.dexL2, pk: '', pkError: '',
  })
  if (addrs.sol) rows.push({
    key: 'sol', label: 'Solana', tag: '', emoji: '◎', color: '#9945FF',
    address: addrs.sol, pk: '', pkError: '',
  })
  if (addrs.tron) rows.push({
    key: 'tron', label: 'TRON', tag: '', emoji: 'T', color: '#FF060A',
    address: addrs.tron, pk: '', pkError: '',
  })
  if (addrs.ton) rows.push({
    key: 'ton', label: 'TON', tag: '', emoji: '◤', color: '#707A8A',
    address: addrs.ton, pk: '', pkError: '',
  })
  if (addrs.cosmos) rows.push({
    key: 'cosmos', label: 'Cosmos Hub', tag: '', emoji: '⚛', color: '#5064FB',
    address: addrs.cosmos, pk: '', pkError: '',
  })
  if (addrs.doge) rows.push({
    key: 'doge', label: 'Dogecoin', tag: '', emoji: 'Ð', color: '#C2A633',
    address: addrs.doge, pk: '', pkError: '',
  })
  if (addrs.ltc) rows.push({
    key: 'ltc', label: 'Litecoin', tag: '', emoji: 'Ł', color: '#345D9D',
    address: addrs.ltc, pk: '', pkError: '',
  })
  return rows
}

const chainRows = ref<ChainRow[]>(buildChainRows())
const expandedKey = ref<string | null>(null)

// onMounted: silent unlock + 预加载 BTC 4 个 path 的 address + WIF 私钥
onMounted(async () => {
  const p = profile.value
  const a = account.value
  if (!p || !a) return
  if (p.kind === 'watch') return
  try {
    const pwd = getDevicePassword()
    if (walletProfileStore.activeProfileId !== p.id) {
      await walletStore.switchToProfile(p.id, pwd)
    }
    if (a.index !== profile.value?.activeAccountIndex) {
      try { await walletProfileStore.setActiveAccount(p.id, a.index) } catch {}
    }
    // 拿 BTC 4 个 path 的 address + WIF
    try {
      const allPaths = await walletService.exportAllPathPrivateKeys(pwd)
      mergeBtcPathRows(allPaths)
    } catch (e: any) {
      console.warn('[accountPk] exportAllPathPrivateKeys failed:', e?.message || e)
    }
  } catch (e: any) {
    const msg = String(e?.message || e || '')
    if (!/密码|password/i.test(msg)) {
      console.warn('[accountPk] mount silent unlock failed:', msg)
    }
  }
})

// 把 exportAllPathPrivateKeys 返的 4 种 path 合并进 chainRows.
//   p2tr   → 复用现有 'btc-p2tr' 行 (在 buildChainRows 里已 push), 只填 pk
//   p2wpkh / p2sh-p2wpkh / p2pkh → 动态插入 (插在 'btc-p2tr' 后面, dexL2 之前)
function mergeBtcPathRows(allPaths: Record<string, { wif: string; address: string; path: string }>) {
  const rows = chainRows.value
  // p2tr (Taproot): 填 pk
  const p2tr = allPaths['p2tr']
  if (p2tr) {
    const r = rows.find(x => x.key === 'btc-p2tr')
    if (r) {
      r.pk = p2tr.wif
      // 同步 address (理论上与 a.addresses.btc 一致, 但老账户可能缺)
      if (!r.address) r.address = p2tr.address
    }
  }
  // 后 3 种: 动态插入
  const insertAt = rows.findIndex(x => x.key === 'btc-p2tr')
  const btcExtra: Array<{ key: string; tag: string; addrKey: string }> = [
    { key: 'btc-p2pkh',      tag: 'Legacy',         addrKey: 'p2pkh' },
    { key: 'btc-p2sh-p2wpkh', tag: 'Nested SegWit', addrKey: 'p2sh-p2wpkh' },
    { key: 'btc-p2wpkh',     tag: 'Native SegWit',   addrKey: 'p2wpkh' },
  ]
  let pos = insertAt + 1
  for (const e of btcExtra) {
    const x = allPaths[e.addrKey]
    if (!x) continue
    // 已存在跳过
    if (rows.some(r => r.key === e.key)) continue
    rows.splice(pos, 0, {
      key: e.key, label: 'Bitcoin', tag: e.tag, emoji: '₿', color: '#F7931A',
      address: x.address, pk: x.wif, pkError: '',
    })
    pos++
  }
}

function shortAddr(addr: string): string {
  if (!addr) return ''
  return addr.length >= 16 ? `${addr.slice(0, 8)}...${addr.slice(-6)}` : addr
}

function goBack() {
  haptic.tap()
  if (window.history.length > 1) router.back()
  else router.replace('/wallet/manage-list')
}

async function loadPk(row: ChainRow): Promise<void> {
  if (row.pk || row.pkError) return
  const a = account.value
  if (!a) return
  try {
    const pwd = getDevicePassword()
    let pk = ''
    switch (row.key) {
      // BTC 4 种 path 子 row 的 pk 在 onMounted exportAllPathPrivateKeys 预填; 这里 fallback (老钱包 / 静默错)
      case 'btc-p2tr':
      case 'btc-p2wpkh':
      case 'btc-p2sh-p2wpkh':
      case 'btc-p2pkh':
      case 'dexL2':
        pk = await walletService.exportPrivateKey(pwd)
        break
      case 'eth':
        pk = await evmService.exportPrivateKey(pwd, a.index)
        break
      case 'sol':
        pk = await solStore.exportPrivateKey(pwd, a.index)
        break
      case 'tron':
        pk = await tronStore.exportPrivateKey(pwd, a.index)
        break
      default:
        row.pkError = t('accountPk.unsupported', '该链暂不支持单独导出私钥, 请使用助记词备份恢复')
        return
    }
    row.pk = pk
  } catch (e: any) {
    const msg = String(e?.message || e || '')
    if (/密码|password/i.test(msg)) {
      row.pkError = t('accountPk.err_legacy', '老钱包加密 key 不一致, 无法获取私钥, 请删除并重建钱包')
    } else {
      row.pkError = msg || t('accountPk.err_failed', '获取私钥失败')
    }
  }
}

async function onToggle(row: ChainRow) {
  haptic.tap()
  if (expandedKey.value === row.key) {
    expandedKey.value = null
    return
  }
  expandedKey.value = row.key
  await loadPk(row)
}

async function onCopyAddress(addr: string) {
  if (!addr) return
  try {
    await navigator.clipboard.writeText(addr)
    toast.success(t('common.copied', '已复制'))
  } catch {
    toast.error(t('common.copy_failed', '复制失败'))
  }
}

// 完整复制 — 直接复制完整私钥
async function onFullCopy(row: ChainRow) {
  if (!row.pk) return
  haptic.tap()
  try {
    await navigator.clipboard.writeText(row.pk)
    toast.success(t('accountPk.copied_full', '已完整复制'))
  } catch {
    toast.error(t('common.copy_failed', '复制失败'))
  }
}

// 安全复制 — 复制截断私钥 (省略末尾 6 位), 弹窗显示这 6 位让用户手动补全 防剪贴板劫持
const safeCopyState = ref<{ tail6: string[] } | null>(null)
async function onSafeCopy(row: ChainRow) {
  if (!row.pk) return
  haptic.tap()
  const pk = row.pk
  if (pk.length <= 6) {
    // 太短直接当完整复制
    await onFullCopy(row)
    return
  }
  const head = pk.slice(0, pk.length - 6)
  const tail = pk.slice(-6)
  try {
    await navigator.clipboard.writeText(head)
    safeCopyState.value = { tail6: tail.split('') }
  } catch {
    toast.error(t('common.copy_failed', '复制失败'))
  }
}
function closeSafeCopy() {
  safeCopyState.value = null
}
</script>

<style scoped>
.pk-page {
  min-height: 100vh;
  background: var(--bg, #ffffff);
  color: var(--ink, #000000);
  padding-bottom: env(safe-area-inset-bottom, 0);
}
.pk-top {
  display: flex;
  align-items: center;
  height: 52px;
  padding: 0 12px;
  position: sticky;
  top: 0;
  background: var(--bg, #fff);
  z-index: 10;
}
.pk-back {
  width: 36px; height: 36px;
  border: 0; background: transparent;
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--ink, #000);
  cursor: pointer;
}
.pk-title {
  flex: 1;
  text-align: center;
  font-size: 17px;
  font-weight: 600;
  margin: 0;
}
.pk-spacer { width: 36px; }
.pk-main { padding: 8px 16px 24px; }
.pk-empty { text-align: center; color: var(--ink-2, #888); padding: 60px 24px; }

.pk-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pk-row {
  border-radius: 12px;
  overflow: hidden;
  background: transparent;
}
.pk-row.expanded { background: var(--fill, #f5f5f5); }
.pk-row-head {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 4px;
  background: transparent;
  border: 0;
  cursor: pointer;
  text-align: left;
}
.pk-icon {
  flex: none;
  width: 36px; height: 36px;
  border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  color: #fff;
  font-weight: 700;
}
.pk-icon-emoji {
  font-size: 18px;
  line-height: 1;
}
.pk-row-meta {
  flex: 1;
  min-width: 0;
}
.pk-row-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--ink, #000);
}
.pk-row-tag {
  font-size: 10px;
  font-weight: 500;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--fill, #f0f0f0);
  color: var(--ink-2, #888);
}
.pk-row-addr {
  font-size: 12px;
  color: var(--ink-2, #888);
  margin-top: 2px;
  font-family: ui-monospace, SFMono-Regular, "SF Mono", monospace;
  word-break: break-all;
}
.pk-chev {
  flex: none;
  color: var(--ink-2, #888);
  transition: transform 0.2s;
}
.pk-chev.rot { transform: rotate(180deg); }

.pk-detail {
  padding: 4px 12px 16px;
}
.pk-addr-full {
  font-family: ui-monospace, SFMono-Regular, "SF Mono", monospace;
  font-size: 13px;
  color: var(--ink, #000);
  word-break: break-all;
  cursor: pointer;
  padding: 8px 0;
}
.pk-eye-hint {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px 0;
  background: var(--bg, #fff);
  border-radius: 10px;
  margin: 8px 0;
  color: var(--ink-2, #999);
  font-size: 13px;
}
.pk-err {
  color: #F45B73;
  font-size: 13px;
  padding: 12px 0;
  text-align: center;
}

.pk-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
}
.pk-btn {
  width: 100%;
  height: 44px;
  border-radius: 22px;
  font-size: 15px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 0;
  cursor: pointer;
  transition: opacity 0.15s, transform 0.1s;
}
.pk-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.pk-btn:active:not(:disabled) { transform: scale(0.98); }
.pk-btn-safe {
  background: #0a8a47;
  color: #fff;
}
.pk-btn-safe:hover:not(:disabled) { background: #0c9c50; }
.pk-btn-full {
  background: transparent;
  color: var(--ink, #000);
  border: 1px solid var(--border, #e0e0e0);
}
.pk-btn-full:hover:not(:disabled) { background: var(--fill, #f5f5f5); }

/* 安全复制弹层 — image 1 风格 (底部 sheet) */
.pk-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 200;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  animation: pk-fade-in 0.18s;
}
@keyframes pk-fade-in {
  from { background: rgba(0, 0, 0, 0); }
  to { background: rgba(0, 0, 0, 0.4); }
}
.pk-sheet {
  width: 100%;
  max-width: 480px;
  background: var(--bg, #fff);
  border-radius: 24px 24px 0 0;
  padding: 24px 24px calc(24px + env(safe-area-inset-bottom, 0));
  display: flex;
  flex-direction: column;
  align-items: center;
  animation: pk-slide-up 0.22s ease-out;
}
@keyframes pk-slide-up {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
.pk-sheet-icon {
  margin-bottom: 12px;
}
.pk-sheet-title {
  font-size: 20px;
  font-weight: 700;
  margin: 4px 0 8px;
  color: var(--ink, #000);
}
.pk-sheet-desc {
  font-size: 13px;
  color: var(--ink-2, #888);
  text-align: center;
  margin: 0 0 20px;
  line-height: 1.5;
}
.pk-sheet-tail {
  display: flex;
  gap: 8px;
  margin-bottom: 24px;
}
.pk-sheet-tail-cell {
  width: 40px;
  height: 48px;
  border-radius: 8px;
  background: var(--fill, #f5f5f5);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 700;
  font-family: ui-monospace, SFMono-Regular, "SF Mono", monospace;
  color: var(--ink, #000);
}
.pk-sheet-confirm {
  width: 100%;
  height: 48px;
  border-radius: 24px;
  border: 0;
  background: #0a8a47;
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
}
.pk-sheet-confirm:hover { background: #0c9c50; }
.pk-sheet-confirm:active { transform: scale(0.98); }

/* expand transition */
.pk-detail-enter-active, .pk-detail-leave-active {
  transition: opacity 0.15s, max-height 0.2s;
  overflow: hidden;
}
.pk-detail-enter-from, .pk-detail-leave-to {
  opacity: 0;
  max-height: 0;
}
.pk-detail-enter-to, .pk-detail-leave-from {
  opacity: 1;
  max-height: 600px;
}
</style>
