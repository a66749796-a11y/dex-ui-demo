<template>
  <div class="utxo-mgr-page">
    <!-- 顶栏 -->
    <div class="topbar">
      <div class="back-btn" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </div>
      <div class="page-title">{{ t('utxo_mgr.title') }}</div>
      <div class="info-btn" @click="showHelp = !showHelp" :title="t('utxo_mgr.help')">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
      </div>
    </div>

    <!-- 帮助说明 -->
    <div v-if="showHelp" class="help-banner" @click="showHelp = false">
      <div class="help-icon">💡</div>
      <div class="help-text">{{ t('utxo_mgr.help_text') }}</div>
    </div>

    <!-- Tab 切换 -->
    <div class="tabs">
      <button
        class="tab-pill"
        :class="{ active: activeTab === 'locked' }"
        @click="switchTab('locked')"
      >{{ t('utxo_mgr.tab_locked') }}</button>
      <button
        class="tab-pill"
        :class="{ active: activeTab === 'unlocked' }"
        @click="switchTab('unlocked')"
      >{{ t('utxo_mgr.tab_unlocked') }}</button>
    </div>

    <!-- 总额卡 -->
    <div class="summary-card">
      <div class="summary-label">
        {{ activeTab === 'locked' ? t('utxo_mgr.locked_utxo') : t('utxo_mgr.unlocked_utxo') }}
      </div>
      <div class="summary-amount">{{ formattedTotalBtc }} BTC</div>
      <div class="summary-fiat">{{ formattedTotalFiat }}</div>
    </div>

    <!-- UTXO 列表 -->
    <div v-if="loading" class="utxo-empty">
      <div class="loading-spinner"></div>
      <div>{{ t('common.loading') }}…</div>
    </div>
    <div v-else-if="currentList.length === 0" class="utxo-empty">
      <!-- 2026-05-13: 通用做法空状态图标 — 等距视角纸盒, 顶盖绿色 (currentColor 不影响,
           颜色硬编码以匹配 OKX 视觉). 替换原 📭 emoji, 视觉更精致. -->
      <svg class="empty-svg" viewBox="0 0 64 64" width="80" height="80" fill="none" aria-hidden="true">
        <!-- 闪光线: 左上 / 右上 / 顶部 -->
        <path d="M14 14 L18 18" stroke="#A0A8B8" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M50 14 L46 18" stroke="#A0A8B8" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M8 22 L13 22" stroke="#A0A8B8" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M56 22 L51 22" stroke="#A0A8B8" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M32 8 L32 14" stroke="#A0A8B8" stroke-width="1.8" stroke-linecap="round"/>
        <!-- 盒身: 左前 (白) -->
        <path d="M16 32 L32 40 L32 58 L16 50 Z" fill="#FFFFFF" stroke="#A0A8B8" stroke-width="1.6" stroke-linejoin="round"/>
        <!-- 盒身: 右前 (浅灰) -->
        <path d="M48 32 L32 40 L32 58 L48 50 Z" fill="#F0F2F6" stroke="#A0A8B8" stroke-width="1.6" stroke-linejoin="round"/>
        <!-- 顶盖斜面 (绿色) — 通用做法标识色 -->
        <path d="M16 32 L32 24 L48 32 L32 40 Z" fill="#86EFAC" stroke="#22C55E" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>
      <div>{{ activeTab === 'locked' ? t('utxo_mgr.empty_locked') : t('utxo_mgr.empty_unlocked') }}</div>
    </div>

    <ul v-else class="utxo-list">
      <li
        v-for="u in currentList"
        :key="u.outpoint"
        class="utxo-item"
        @click="toggleSelect(u.outpoint)"
      >
        <div class="utxo-radio" :class="{ checked: isSelected(u.outpoint) }">
          <span v-if="isSelected(u.outpoint)" class="dot"></span>
        </div>
        <div class="utxo-meta">
          <div class="utxo-amount">{{ u.btcStr }} BTC</div>
          <div class="utxo-fiat">{{ u.fiatStr }}</div>
          <div v-if="u.tag" class="utxo-tag" :class="u.tagKind">{{ u.tag }}</div>
        </div>
        <button class="utxo-detail-btn" @click.stop="onDetail(u)" :title="t('utxo_mgr.view_detail')">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
      </li>
    </ul>

    <!-- 底部操作栏 (2026-05-13: 通用做法 — 列表空时仍显示, 左 '取消' 退出, 右主按钮禁用) -->
    <div class="action-bar">
      <button
        v-if="currentList.length === 0"
        class="action-btn-secondary"
        @click="goBack"
      >{{ t('common.cancel') || '取消' }}</button>
      <button
        v-else
        class="action-btn-secondary"
        @click="toggleSelectAll"
      >{{ allSelected ? t('utxo_mgr.deselect_all') : t('utxo_mgr.select_all') }}</button>
      <button
        class="action-btn-primary"
        :class="{ disabled: currentList.length === 0 || selectedCount === 0 || hasUnremovableSelected }"
        @click="onActionClick"
      >
        {{ activeTab === 'locked' ? t('utxo_mgr.unlock') : t('utxo_mgr.lock') }}
        <span v-if="selectedCount > 0">({{ selectedCount }})</span>
      </button>
    </div>

    <div style="height: 60px"></div>

    <!-- UTXO 详情底部弹窗 -->
    <div v-if="detailUtxo" class="modal-mask" @click="detailUtxo = null">
      <div class="modal" @click.stop>
        <div class="modal-handle"></div>
        <div class="modal-title">{{ t('utxo_mgr.utxo_detail') }}</div>

        <div class="kv-row">
          <div class="kv-label">{{ t('utxo_mgr.amount') }}</div>
          <div class="kv-value">{{ detailUtxo.btcStr }} BTC</div>
        </div>
        <div class="kv-row">
          <div class="kv-label">{{ t('utxo_mgr.outpoint') }}</div>
          <div class="kv-value mono">{{ detailUtxo.outpoint }}</div>
        </div>
        <div class="kv-row">
          <div class="kv-label">{{ t('utxo_mgr.confirmations') }}</div>
          <div class="kv-value">{{ detailUtxo.confirmations }}</div>
        </div>
        <div v-if="detailUtxo.assets && detailUtxo.assets.length" class="kv-row">
          <div class="kv-label">{{ t('utxo_mgr.assets') }}</div>
          <div class="kv-value">
            <div v-for="(a, i) in detailUtxo.assets" :key="i" class="asset-line">
              {{ a.ticker }} {{ a.amount }}<span v-if="a.protocol" class="proto-tag">{{ a.protocol }}</span>
            </div>
          </div>
        </div>

        <button class="modal-explorer-btn" @click="openInExplorer(detailUtxo.outpoint)">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          {{ t('utxo_mgr.view_in_explorer') }}
        </button>
        <button class="modal-cancel" @click="detailUtxo = null">{{ t('common.close') || '关闭' }}</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useT } from '@/i18n'
import { useWalletStore } from '@/stores/useWalletStore'
import { usePriceStore } from '@/stores/usePriceStore'
import { useFiat } from '@/utils/useFiat'
import { haptic } from '@/utils/haptic'
import { toast } from '@/stores/useToastStore'
import { getDexAllUtxos, type DexRawUtxo } from '@/services/nodeApi'
import {
  protectedOutpointSet,
  addProtections,
  removeProtection,
  type ProtectedUtxo,
} from '@/services/satProtection'
import { txExplorerUrl } from '@/utils/explorerUrl'

const { t } = useT()
const router = useRouter()
const walletStore = useWalletStore()
const priceStore = usePriceStore()
const fiat = useFiat()

const loading = ref(true)
const showHelp = ref(false)
const activeTab = ref<'locked' | 'unlocked'>('locked')
const detailUtxo = ref<UtxoRow | null>(null)
const selected = ref<Set<string>>(new Set())

// 拉取的原始数据
interface PlainOrAssetUtxo extends DexRawUtxo {
  source: 'plain' | 'other'
}
const rawUtxos = ref<PlainOrAssetUtxo[]>([])
// 用户主动通过 satProtection 锁定的 outpoint 集合
const userLocked = ref<Set<string>>(new Set())
// 2026-05-13: 稀有聪 (exotic sat) outpoint → 元数据 (rarity / name / type).
//   用户反馈 '稀有聪 的锁定 和 okx 的比特生态铭文一样' — 之前 reload 只拉 allutxos,
//   没拉 /exotic/address. 现并行拉, 把稀有聪 outpoint 合并到 locked 集合 (即使
//   indexer 标该 UTXO 不是 'other'), buildRow 据此打 '稀有聪 · uncommon/rare/...' tag.
const rareUtxoMap = ref<Map<string, { rarity?: string; name?: string; type?: string }>>(new Map())

interface UtxoRow {
  outpoint: string
  txid: string
  vout: number
  satoshis: number
  btcStr: string
  fiatStr: string
  height: number
  confirmations: number | string
  source: 'plain' | 'other'
  /** 是否含资产 (otherutxos = true), 这种 UTXO 不可解锁 */
  hasAssets: boolean
  assets?: Array<{ ticker: string; amount: string; protocol?: string }>
  /** 标签: '含铭文' / '稀有聪' / '已确认' / 'Mempool' */
  tag?: string
  tagKind?: 'asset' | 'pending'
}

// === 当前 BTC 链上区块高度 (用于算 confirmations) ===
const tipHeight = ref(0)
async function fetchTip() {
  // [SAFETY-SCRUBBED] demo 不连任何真实后端/索引器, 原 fetch('/api/dex/bestheight') 已断开。
  tipHeight.value = 0
}

function fmtBtc(sats: number): string {
  return (sats / 1e8).toFixed(8)
}
function fmtFiat(sats: number): string {
  const p = priceStore.bySymbol('BTC')
  if (!p) return '—'
  const cny = (sats / 1e8) * p.cny
  return fiat.fromCny(cny, { fractionDigits: 2 })
}

function buildRow(u: PlainOrAssetUtxo): UtxoRow {
  const sats = Number(u.value) || 0
  const txid = u.txid
  const vout = u.vout ?? 0
  const outpoint = `${txid}:${vout}`
  const height = u.height || 0
  const conf = height > 0 && tipHeight.value > 0 ? (tipHeight.value - height + 1) : 0
  const isOther = u.source === 'other'
  // 2026-05-13: 稀有聪元数据 (rarity / name / type), 来自 /exotic/address indexer.
  const rareMeta = rareUtxoMap.value.get(outpoint)
  const assetList: UtxoRow['assets'] = (u.assets || []).map(a => ({
    ticker: a.Name?.Ticker || '?',
    amount: a.Amount || '0',
    protocol: a.Name?.Protocol || undefined,
  }))
  let tag: string | undefined
  let tagKind: 'asset' | 'pending' | undefined
  // 标签优先级 (用户视角): 铭文 / BRC-20 / Runes / OrdX > 稀有聪 > 其他资产 > Pending.
  //   稀有聪可能跟铭文/BRC-20 共存于同一 UTXO, 先显示协议资产标识让 user 知道里头还有
  //   token, 没有协议资产但 rareUtxoMap 命中, 才显 '稀有聪 · xxx'.
  if (isOther) {
    const protos = new Set(assetList.map(a => a.protocol).filter(Boolean))
    if (protos.has('ord')) { tag = t('utxo_mgr.tag_inscription'); tagKind = 'asset' }
    else if (protos.has('brc-20')) { tag = t('utxo_mgr.tag_brc20'); tagKind = 'asset' }
    else if (protos.has('runes')) { tag = t('utxo_mgr.tag_runes'); tagKind = 'asset' }
    else if (protos.has('ordx')) { tag = t('utxo_mgr.tag_ordx'); tagKind = 'asset' }
    else if (rareMeta) {
      // 没具体协议资产但是稀有聪 → 显式 '稀有聪 · uncommon/rare/...'
      const r = rareMeta.rarity || rareMeta.type || rareMeta.name || ''
      tag = (t('utxo_mgr.tag_rare_sat') || '稀有聪') + (r ? ` · ${r}` : '')
      tagKind = 'asset'
    }
    else { tag = t('utxo_mgr.tag_assets'); tagKind = 'asset' }
  } else if (rareMeta) {
    // indexer 把 UTXO 归类 plain (没协议资产) 但是稀有聪 — 仍按 locked 处理, tag 显示稀有聪
    const r = rareMeta.rarity || rareMeta.type || rareMeta.name || ''
    tag = (t('utxo_mgr.tag_rare_sat') || '稀有聪') + (r ? ` · ${r}` : '')
    tagKind = 'asset'
  } else if (height === 0) {
    tag = t('utxo_mgr.tag_pending'); tagKind = 'pending'
  }
  return {
    outpoint,
    txid,
    vout,
    satoshis: sats,
    btcStr: fmtBtc(sats),
    fiatStr: fmtFiat(sats),
    height,
    confirmations: conf > 0 ? conf : (height === 0 ? t('utxo_mgr.unconfirmed') : '—'),
    source: u.source,
    // hasAssets: indexer 标 'other' OR 稀有聪 — 两者都不可花费, 都算 locked.
    hasAssets: isOther || !!rareMeta,
    assets: assetList.length ? assetList : undefined,
    tag, tagKind,
  }
}

const allRows = computed<UtxoRow[]>(() => rawUtxos.value.map(buildRow))

const lockedRows = computed<UtxoRow[]>(() => {
  // 已锁 = otherutxos (协议资产, indexer 强制锁) + 用户主动锁的 plainutxos
  return allRows.value.filter(r => r.hasAssets || userLocked.value.has(r.outpoint))
})
const unlockedRows = computed<UtxoRow[]>(() => {
  // 未锁 = plainutxos 且未被用户主动锁
  return allRows.value.filter(r => !r.hasAssets && !userLocked.value.has(r.outpoint))
})
const currentList = computed(() => activeTab.value === 'locked' ? lockedRows.value : unlockedRows.value)

const totalSats = computed(() => currentList.value.reduce((s, r) => s + r.satoshis, 0))
const formattedTotalBtc = computed(() => fmtBtc(totalSats.value))
const formattedTotalFiat = computed(() => fmtFiat(totalSats.value))

const selectedCount = computed(() => {
  let n = 0
  for (const op of selected.value) {
    if (currentList.value.some(r => r.outpoint === op)) n++
  }
  return n
})
const allSelected = computed(() => {
  return currentList.value.length > 0 && currentList.value.every(r => selected.value.has(r.outpoint))
})
/** 已锁定 Tab 中, 是否选中了"含资产 UTXO"(不可解锁). */
const hasUnremovableSelected = computed(() => {
  if (activeTab.value !== 'locked') return false
  return currentList.value.some(r => selected.value.has(r.outpoint) && r.hasAssets)
})

function isSelected(op: string): boolean { return selected.value.has(op) }
function toggleSelect(op: string) {
  haptic.tap()
  const s = new Set(selected.value)
  if (s.has(op)) s.delete(op); else s.add(op)
  selected.value = s
}
function toggleSelectAll() {
  haptic.tap()
  if (allSelected.value) {
    const s = new Set(selected.value)
    for (const r of currentList.value) s.delete(r.outpoint)
    selected.value = s
  } else {
    const s = new Set(selected.value)
    for (const r of currentList.value) s.add(r.outpoint)
    selected.value = s
  }
}
function switchTab(tab: 'locked' | 'unlocked') {
  if (activeTab.value === tab) return
  haptic.tap()
  activeTab.value = tab
  selected.value = new Set()
}

function onActionClick() {
  // 2026-05-13: 列表空时按钮虽 disabled, 仍 guard 防点击事件穿透.
  if (currentList.value.length === 0) return
  if (selectedCount.value === 0) return
  if (activeTab.value === 'locked') {
    // 解锁: 仅允许移除"用户主动锁"的, 含资产的不可解锁
    if (hasUnremovableSelected.value) {
      toast.warn(t('utxo_mgr.cannot_unlock_assets'))
      return
    }
    let n = 0
    for (const op of selected.value) {
      if (userLocked.value.has(op)) {
        removeProtection(op)
        n++
      }
    }
    if (n > 0) {
      toast.success(t('utxo_mgr.unlocked_n', { n }))
      reload(false)
    }
  } else {
    // 锁定: 把选中的 plainutxos 加到 satProtection
    const list: Omit<ProtectedUtxo, 'protectedAt'>[] = []
    for (const op of selected.value) {
      const row = currentList.value.find(r => r.outpoint === op)
      if (!row) continue
      list.push({ outpoint: op, reason: 'manual' })
    }
    const n = addProtections(list)
    if (n > 0) {
      toast.success(t('utxo_mgr.locked_n', { n }))
      reload(false)
    }
  }
  selected.value = new Set()
}

function onDetail(u: UtxoRow) {
  haptic.tap()
  detailUtxo.value = u
}

function openInExplorer(outpoint: string) {
  const txid = outpoint.split(':')[0]
  const url = txExplorerUrl(txid, walletStore.network)
  if (url) window.open(url, '_blank', 'noopener,noreferrer')
}

function goBack() {
  haptic.tap()
  if (window.history.length > 1) router.back()
  else router.replace('/wallet/btc')
}

async function reload(showToast = true) {
  if (!walletStore.account?.address) {
    if (showToast) toast.warn(t('utxo_mgr.no_address'))
    loading.value = false
    return
  }
  loading.value = true
  try {
    const addr = walletStore.account.address
    // 2026-05-13: 并行拉 4 路 — tip / allutxos / locked / exotic.
    //   - allutxos     = plain + other (协议资产) 分类 UTXO 列表
    //   - locked       = indexer 软锁列表 (用户主动锁)
    //   - exotic (新)  = 稀有聪 UTXO + rarity/name/type 元数据
    //   稀有聪如果不在 allutxos 也单独补一条 entry, 让用户能看到 (用户反馈 '稀有聪 也没看到').
    const { getLockedUtxos, getRareUtxos } = await import('../services/dexChainIndexerApi')
    const [, data, lockedResp, rareResp] = await Promise.all([
      fetchTip(),
      getDexAllUtxos(addr),
      getLockedUtxos(addr).catch(() => null), // indexer 暂不可用 → 仅本地保护
      getRareUtxos(addr).catch(() => null),
    ])
    // 1) 稀有聪 → rareUtxoMap (outpoint 字段 indexer 里叫 'utxo')
    const rareMap = new Map<string, { rarity?: string; name?: string; type?: string }>()
    const rareOutpoints = new Set<string>()
    if (rareResp?.code === 0 && Array.isArray(rareResp.data)) {
      for (const r of rareResp.data) {
        if (!r?.utxo) continue
        rareMap.set(r.utxo, { rarity: r.rarity, name: r.name, type: r.type })
        rareOutpoints.add(r.utxo)
      }
    }
    rareUtxoMap.value = rareMap

    // 2) allutxos 列表
    const baseList: PlainOrAssetUtxo[] = !data ? [] : [
      ...data.plainutxos.map(u => ({ ...u, source: 'plain' as const })),
      ...data.otherutxos.map(u => ({ ...u, source: 'other' as const })),
    ]
    // 3) 补漏 — exotic 返回的 outpoint 若不在 allutxos, 用 exotic value 单独补一条 (source=other),
    //    保证用户能在锁定 tab 看到稀有聪行 (indexer allutxos 偶尔漏报 rare-only UTXO).
    const seenOutpoints = new Set<string>()
    for (const u of baseList) {
      seenOutpoints.add(`${u.txid}:${u.vout ?? 0}`)
    }
    if (rareResp?.code === 0 && Array.isArray(rareResp.data)) {
      for (const r of rareResp.data) {
        if (!r?.utxo || seenOutpoints.has(r.utxo)) continue
        const [txid, voutStr] = r.utxo.split(':')
        if (!txid) continue
        baseList.push({
          txid,
          vout: Number(voutStr) || 0,
          value: Number(r.value) || 0,
          height: 0,
          source: 'other' as const,
        })
      }
    }
    rawUtxos.value = baseList

    // 4) locked outpoint = localStorage 个人保护 ∪ indexer 软锁 ∪ 稀有聪 outpoint.
    //    稀有聪是天然 locked, 即使 allutxos 标 plain 也加入 (buildRow hasAssets 已处理,
    //    这里再保险, 防 indexer 误分类时 unlocked tab 出现稀有聪行).
    const merged = new Set(protectedOutpointSet())
    if (lockedResp?.code === 0 && Array.isArray(lockedResp.data)) {
      for (const lu of lockedResp.data) {
        if (lu?.Outpoint) merged.add(lu.Outpoint)
      }
    }
    for (const op of rareOutpoints) merged.add(op)
    userLocked.value = merged
  } catch (e) {
    console.warn('[UtxoManagementPage] reload failed:', e)
    rawUtxos.value = []
  }
  loading.value = false
}

onMounted(() => {
  priceStore.start()
  reload(true)
})
</script>

<style scoped>
.utxo-mgr-page {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --blue: #F7931A;
  --green: #19c37d;
  --red: #f45b73;
  --orange: #ff8c1a;
}
:root.theme-dark .utxo-mgr-page {
  --bg: #111114;
  --card: #1c1c21;
  --soft: #2a2a30;
  --line: #333339;
  --text: #e8e8ec;
  --sub: #707A8A;
  --blue: #4d8eff;
}
.utxo-mgr-page {
  min-height: 100dvh;
  background: var(--bg);
  color: var(--text);
  padding: 0 16px env(safe-area-inset-bottom, 20px);
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
}
.utxo-mgr-page * { box-sizing: border-box; }

/* 顶栏 */
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0 8px;
  position: relative;
}
.back-btn, .info-btn {
  width: 36px; height: 36px;
  border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  color: var(--text);
  transition: background .15s;
}
.back-btn:active, .info-btn:active { background: var(--soft); }
.page-title {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.2px;
}

/* 帮助横幅 */
.help-banner {
  display: flex;
  gap: 10px;
  background: rgba(255,140,26,0.08);
  border: 1px solid rgba(255,140,26,0.2);
  border-radius: 12px;
  padding: 10px 12px;
  margin: 0 0 10px;
  cursor: pointer;
}
.help-icon { font-size: 18px; line-height: 1.4; flex-shrink: 0; }
.help-text {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text);
}

/* Tab */
.tabs {
  display: flex;
  gap: 8px;
  margin: 4px 0 14px;
}
.tab-pill {
  padding: 7px 16px;
  border-radius: 999px;
  background: var(--soft);
  border: 1px solid var(--line);
  color: var(--sub);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all .15s;
}
.tab-pill.active {
  background: var(--text);
  color: var(--bg);
  border-color: var(--text);
}

/* 总额卡 */
.summary-card {
  background: var(--soft);
  border-radius: 14px;
  padding: 16px;
  margin-bottom: 14px;
}
.summary-label {
  font-size: 12px;
  color: var(--sub);
  font-weight: 600;
  margin-bottom: 6px;
}
.summary-amount {
  font-size: 28px;
  font-weight: 900;
  letter-spacing: -0.5px;
  line-height: 1.1;
}
.summary-fiat {
  font-size: 12px;
  color: var(--sub);
  margin-top: 2px;
}

/* 列表 */
.utxo-list {
  list-style: none;
  margin: 0;
  padding: 0;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  overflow: hidden;
}
.utxo-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  transition: background .15s;
}
.utxo-item:last-child { border-bottom: none; }
.utxo-item:active { background: var(--soft); }

.utxo-radio {
  width: 20px;
  height: 20px;
  border-radius: 999px;
  border: 1.5px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--card);
}
.utxo-radio.checked {
  border-color: var(--blue);
  background: var(--blue);
}
.utxo-radio.checked .dot {
  width: 8px; height: 8px; border-radius: 999px;
  background: var(--card);
}
.utxo-meta {
  flex: 1;
  min-width: 0;
}
.utxo-amount {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: -0.2px;
}
.utxo-fiat {
  font-size: 12px;
  color: var(--sub);
  margin-top: 2px;
}
.utxo-tag {
  display: inline-block;
  margin-top: 4px;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--soft);
  color: var(--sub);
}
.utxo-tag.asset {
  background: rgba(255,140,26,0.12);
  color: #c2660d;
}
:root.theme-dark .utxo-tag.asset {
  background: rgba(255,140,26,0.2);
  color: #ffb05a;
}
.utxo-tag.pending {
  background: rgba(247, 147, 26, 0.1);
  color: var(--blue);
}
.utxo-detail-btn {
  width: 28px;
  height: 28px;
  border: 0;
  background: transparent;
  color: var(--sub);
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.utxo-detail-btn:hover { background: var(--soft); color: var(--text); }

/* 空状态 / loading */
.utxo-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 56px 16px;
  color: var(--sub);
  font-size: 14px;
}
.empty-icon { font-size: 36px; }
.loading-spinner {
  width: 24px; height: 24px;
  border: 2.5px solid var(--line);
  border-top-color: var(--blue);
  border-radius: 999px;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* 底部操作 */
.action-bar {
  position: fixed;
  left: 0; right: 0; bottom: 0;
  display: flex;
  gap: 10px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0));
  background: var(--bg);
  border-top: 1px solid var(--line);
  z-index: 10;
}
.action-btn-secondary, .action-btn-primary {
  flex: 1;
  padding: 13px 0;
  border: 0;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: opacity .15s;
}
.action-btn-secondary {
  background: var(--soft);
  color: var(--text);
}
.action-btn-secondary:active { opacity: 0.7; }
.action-btn-primary {
  background: var(--text);
  color: var(--bg);
}
.action-btn-primary:active:not(.disabled) { opacity: 0.85; }
.action-btn-primary.disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* 详情弹窗 */
.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.4);
  z-index: 100;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.modal {
  width: 100%;
  max-width: 560px;
  background: var(--card);
  border-radius: 16px 16px 0 0;
  padding: 12px 16px 18px;
  box-shadow: 0 -2px 16px rgba(0,0,0,0.1);
}
.modal-handle {
  width: 36px; height: 4px;
  border-radius: 2px;
  background: var(--line);
  margin: 0 auto 10px;
}
.modal-title {
  font-size: 16px;
  font-weight: 800;
  text-align: center;
  margin-bottom: 16px;
}
.kv-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
  gap: 12px;
}
.kv-row:last-of-type { border-bottom: none; }
.kv-label {
  font-size: 13px;
  color: var(--sub);
  flex-shrink: 0;
}
.kv-value {
  font-size: 13px;
  color: var(--text);
  font-weight: 600;
  text-align: right;
  word-break: break-all;
}
.kv-value.mono {
  font-family: ui-monospace, monospace;
  font-size: 11px;
}
.asset-line { font-size: 13px; line-height: 1.5; }
.proto-tag {
  display: inline-block;
  margin-left: 6px;
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--soft);
  color: var(--sub);
  font-weight: 700;
}
.modal-explorer-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 10px;
  margin-top: 12px;
  background: transparent;
  border: 1px solid var(--line);
  border-radius: 10px;
  color: var(--blue);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.modal-explorer-btn:hover { background: rgba(247, 147, 26, 0.06); border-color: var(--blue); }
.modal-cancel {
  width: 100%;
  padding: 13px 0;
  margin-top: 10px;
  border: 0; border-radius: 12px;
  background: var(--soft);
  color: var(--text);
  font-size: 14px; font-weight: 700;
  cursor: pointer;
}
</style>
