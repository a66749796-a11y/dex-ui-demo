<template>
  <div class="asset-detail-page">
    <!-- 顶部标题栏 -->
    <div class="topbar">
      <div class="topbar-left">
        <div class="back-btn" @click="goBack">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        </div>
        <TokenIcon :symbol="assetSymbol" :kind="chainId === 'bitcoin' && !isBtc ? 'brc20' : ''" :size="24" />
        <div class="page-title">{{ assetSymbol }}</div>
      </div>
      <div class="topbar-right">
        <!-- 查看链上 explorer (BTC = mempool.space, 其他链 = 各自 explorer) -->
        <div v-if="defaultExplorerUrl" class="icon-btn" @click="openDefaultExplorer" :title="t('asset_detail.view_on_explorer') || '查看浏览器'">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
        </div>
        <div class="icon-btn" @click="showAssetMenu = true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        </div>
      </div>
    </div>

    <!-- 资产 ⋯ 菜单 -->
    <div v-if="showAssetMenu" class="asset-menu-mask" @click="showAssetMenu = false">
      <div class="asset-menu" @click.stop>
        <div class="asset-menu-handle"></div>
        <div class="asset-menu-title">{{ assetSymbol }}</div>
        <div class="asset-menu-row" @click="onTogglePinned">
          <span class="asset-menu-icon">{{ tokenPinned ? '📍' : '📌' }}</span>
          <span>{{ tokenPinned ? (t('btc_wallet.unpin_token') || '取消钉住') : (t('btc_wallet.pin_token') || '钉住') }}</span>
        </div>
        <div class="asset-menu-row" @click="onToggleHidden">
          <span class="asset-menu-icon">{{ tokenHidden ? '👁' : '🙈' }}</span>
          <span>{{ tokenHidden ? (t('btc_wallet.unhide_token') || '取消隐藏') : (t('btc_wallet.hide_token') || '隐藏') }}</span>
        </div>
        <div v-if="contractAddrShort" class="asset-menu-row" @click="copyContract">
          <span class="asset-menu-icon">📋</span>
          <span>{{ t('btc_wallet.copy_contract') || '复制合约地址' }}</span>
        </div>
        <div v-if="explorerUrl" class="asset-menu-row" @click="openExplorer">
          <span class="asset-menu-icon">🔗</span>
          <span>{{ t('asset_detail.view_on_explorer') || '在浏览器查看' }}</span>
        </div>
        <button class="asset-menu-cancel" type="button" @click="showAssetMenu = false">{{ t('common.cancel') || '取消' }}</button>
      </div>
    </div>

    <!-- BTC 地址类型 chip (Taproot/Legacy/Nested SegWit/Native SegWit) -->
    <div v-if="isBtc" class="addr-type-row">
      <button
        v-for="opt in addrTypeOpts"
        :key="opt.id"
        class="addr-type-chip"
        :class="{ active: opt.id === activeAddrType, disabled: !opt.enabled }"
        @click="onAddrTypeClick(opt)"
      >{{ opt.label }}</button>
    </div>

    <!-- 大数字 + 法币 + 已锁定 -->
    <div class="balance-block">
      <div class="balance-line">
        <span class="balance-amount">{{ formattedBalance }}</span>
        <span class="balance-fiat">{{ formattedValue !== '—' ? '¥' + formattedValue : '' }}</span>
      </div>
      <div v-if="isBtc && lockedBtcDisplay" class="locked-line" @click="goToUtxos">
        {{ t('asset_detail.locked') }} {{ lockedBtcDisplay }}
      </div>
    </div>

    <!-- 三个圆按钮 -->
    <div class="action-row">
      <!-- 2026-05-13: 发送/接收圆按钮 icon — 用资产 logo (TokenIcon) + 右下角方向 badge.
           通用风格: 既突出币种 (用户反馈 '发送和接收 logo 也用 BTC logo'),
           又保留方向 affordance (badge 内 ↑/↓ 箭头). 任何资产 (BTC / BRC-20 / Runes) 通用. -->
      <button class="circle-btn" @click="goToSend">
        <div class="circle-icon token-action-icon">
          <TokenIcon
            :symbol="assetSymbol"
            :kind="chainId === 'bitcoin' && !isBtc ? 'brc20' : ''"
            :size="32"
          />
          <div class="action-badge send-badge" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
          </div>
        </div>
        <div class="circle-label">{{ t('asset_detail.send') || '发送' }}</div>
      </button>
      <button class="circle-btn" @click="goToReceive">
        <div class="circle-icon token-action-icon">
          <TokenIcon
            :symbol="assetSymbol"
            :kind="chainId === 'bitcoin' && !isBtc ? 'brc20' : ''"
            :size="32"
          />
          <div class="action-badge recv-badge" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>
          </div>
        </div>
        <div class="circle-label">{{ t('asset_detail.receive') || '接收' }}</div>
      </button>
      <!-- (2026-05-09 v8) BRC-20: 第3 = 交易 (K 线 → /brc20/token 市场详情中心), 第4 = 交易所 (店铺 → dex 首页) -->
      <!-- (2026-05-11 P3) DEMO L2 链: 第 3 = 交易 (同 K线柱 icon) → 跳交易所, 不出第 4 按钮 -->
      <!-- 第 3 按钮: BTC=UTXO / BRC-20 · DEMO L2=交易 / 其他=兑换 -->
      <button class="circle-btn" @click="onThirdAction">
        <div class="circle-icon">
          <svg v-if="isBtc" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>
          </svg>
          <!-- BRC-20 / DEMO L2 → 交易 (candlestick K 线柱) -->
          <svg v-else-if="isBrc20 || isDexL2" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <line x1="7" y1="3" x2="7" y2="21"/>
            <rect x="5" y="8" width="4" height="8" rx="0.5" fill="currentColor"/>
            <line x1="17" y1="3" x2="17" y2="21"/>
            <rect x="15" y="6" width="4" height="11" rx="0.5"/>
          </svg>
          <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
        </div>
        <div class="circle-label">{{ isBtc ? 'UTXO' : ((isBrc20 || isDexL2) ? (t('asset_detail.trade') || '交易') : (t('asset_detail.swap') || '兑换')) }}</div>
      </button>
      <!-- 第 4 按钮 (仅 BRC-20): 交易所 → dex 首页 (即主网钱包顶栏"交易所"切换器同款入口) -->
      <button v-if="isBrc20" class="circle-btn" @click="goToDexHome">
        <div class="circle-icon">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 9l1.5-5h15L21 9"/>
            <path d="M3 9v11h18V9"/>
            <path d="M3 9c0 1.7 1.3 3 3 3s3-1.3 3-3M9 9c0 1.7 1.3 3 3 3s3-1.3 3-3M15 9c0 1.7 1.3 3 3 3s3-1.3 3-3"/>
            <path d="M9 20v-5h6v5"/>
          </svg>
        </div>
        <div class="circle-label">{{ t('asset_detail.market') || '交易所' }}</div>
      </button>
    </div>

    <!-- 收款地址 (仅 BTC 显示这种 通用风格的全文地址) -->
    <section class="addr-section" v-if="ownAddress">
      <div class="addr-header">{{ t('asset_detail.recv_addr') || '收款地址' }}</div>
      <div class="addr-row" @click="copyAddress">
        <span class="addr-text">{{ ownAddress }}</span>
        <button class="copy-btn" type="button" :aria-label="t('common.copy') || '复制'" @click.stop="copyAddress">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        </button>
      </div>
    </section>

    <!-- 交易历史 -->
    <section class="history-section">
      <div class="history-header">{{ t('asset_detail.tx_history') || '交易历史' }}</div>
      <div v-if="historyLoading" class="history-loading">
        <div class="loading-spinner"></div>
      </div>
      <div v-else-if="groupedHistory.length === 0" class="history-empty">
        <div class="empty-icon">📭</div>
        <div>{{ t('asset_detail.no_history') || '暂无交易记录' }}</div>
      </div>
      <div v-else class="history-groups">
        <div v-for="g in groupedHistory" :key="g.date" class="history-group">
          <div class="group-date">{{ g.date }}</div>
          <div
            v-for="tx in g.items"
            :key="tx.id"
            class="tx-row"
            @click="onTxClick(tx)"
          >
            <div class="tx-icon" :class="tx.direction">
              <svg v-if="tx.direction === 'out'" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
              <svg v-else-if="tx.direction === 'in'" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>
              <svg v-else viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
            </div>
            <div class="tx-meta">
              <div class="tx-title">{{ tx.title }}</div>
              <div class="tx-sub">{{ tx.subline }}</div>
            </div>
            <div class="tx-amount" :class="tx.direction">{{ tx.amountText }}</div>
          </div>
        </div>
      </div>
    </section>

    <!-- 价格行情 (BTC) -->
    <div v-if="currentPrice !== '—'" class="price-bar" @click="goToChart">
      <div class="pb-left">
        <div class="pb-label">{{ assetSymbol }} {{ t('asset_detail.price') || '价格' }}</div>
        <div class="pb-row">
          <span class="pb-price">{{ currentPrice }}</span>
          <span class="pb-change" :class="change24hClass">{{ change24hText }}</span>
        </div>
      </div>
      <div class="pb-right">
        <svg viewBox="0 0 100 30" preserveAspectRatio="none" class="pb-spark">
          <polyline :points="sparklinePoints" :stroke="change24h >= 0 ? '#19c37d' : '#f45b73'" stroke-width="1.5" fill="none"/>
        </svg>
      </div>
    </div>

    <div style="height: 40px"></div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { safeBack, gotoWallet, gotoDex } from '../utils/navigation'
import { useAssetStore } from '@/stores/useAssetStore'
import { useChainStore } from '@/stores/useChainStore'
import { usePriceStore } from '@/stores/usePriceStore'
import { useTickersStore } from '@/stores/useTickersStore'
import { useWalletStore } from '@/stores/useWalletStore'
import { useFiat } from '@/utils/useFiat'
import { haptic } from '@/utils/haptic'
import { displayTicker } from '@/utils/displayTicker'
import { useT } from '@/i18n'
import TokenIcon from '@/components/TokenIcon.vue'
import { getDexAllUtxos } from '@/services/nodeApi'
import { getBtcHistory, type TxRecord } from '@/services/txHistoryService'
import { addressExplorerUrl } from '@/utils/explorerUrl'

const { t } = useT()
const walletStore = useWalletStore()





const route = useRoute()
const router = useRouter()
const assetStore = useAssetStore()
const chainStore = useChainStore()
const priceStore = usePriceStore()
const fiat = useFiat()

// 从路由参数获取资产ID
const assetId = computed(() => (route.params.id as string) || '')

// 从 query 读取链信息
const chainId = computed(() => (route.query.chain as string) || '')
const chainConfig = computed(() => chainId.value ? chainStore.enabledChains.find(c => c.id === chainId.value) : null)
// 显示用 symbol — 用 displayTicker 统一规范 (DEMO → DEMO, ORDI/SATS/RATS 保持全大写)
const assetSymbol = computed(() => displayTicker(assetId.value))

// 比较用 key — 全大写, 供 BTC native 判定 / store key 查找
const assetSymbolKey = computed(() => assetId.value.toUpperCase())

// 是否 BTC native (决定 chip / 已锁定 / UTXO 按钮 / mempool 历史等 BTC 专属功能)
const isBtc = computed(() => assetSymbolKey.value === 'BTC' && (chainId.value === 'bitcoin' || chainId.value === ''))
// (2026-05-09) BRC-20 判断: chain=bitcoin 且非 BTC native → BRC-20 / Runes / Ordinals
const isBrc20 = computed(() => chainId.value === 'bitcoin' && !isBtc.value)
// (2026-05-11 P3) DEMO L2 链上的币: 第 3 按钮 "交易" 跳交易所 (跟 BRC-20 同语义, 但不额外出第 4 按钮)
const isDexL2 = computed(() => chainId.value === 'dex-l2')

// 从 store 查该资产. store 已由 AssetsPage 调 loadFromBackend 填充.
// 未连钱包 / 未配后端 时则是带 demo 数据的 fallback 项.
const storeAsset = computed(() => assetStore.getAssetById(assetId.value.toLowerCase()))

function fmtNum(n: number, opts?: Intl.NumberFormatOptions): string {
  if (!isFinite(n)) return '0'
  return n.toLocaleString('en-US', opts)
}

// === 余额 (BTC 走 walletStore.balance + 锁定 sats; 其他币走 storeAsset) ===
// 锁定 sats 来自 DEMO indexer /allutxos otherutxos 总和 (与 通用做法语义).
const lockedSats = ref(0)
const plainSats = ref<number | null>(null)

const btcBalanceSats = computed(() => {
  // 优先用 plain + locked (来自 DEMO indexer, 最准), 否则回落 walletStore.
  if (plainSats.value !== null) return plainSats.value + lockedSats.value
  return walletStore.balance?.total ?? 0
})

const formattedBalance = computed(() => {
  if (isBtc.value) {
    return fmtNum(btcBalanceSats.value / 1e8, { maximumFractionDigits: 8 }) + ' BTC'
  }
  const a = storeAsset.value
  if (!a) return '0 ' + assetSymbol.value
  const num = a.symbol === 'ETH'
    ? fmtNum(a.balance, { maximumFractionDigits: 8 })
    : fmtNum(a.balance, { maximumFractionDigits: 0 })
  return num + ' ' + assetSymbol.value
})

const formattedValue = computed(() => {
  // BTC 用 priceStore 实时算 (storeAsset 的 value 不一定刷新)
  if (isBtc.value) {
    const p = priceStore.bySymbol('BTC')
    if (!p) return '—'
    const cny = (btcBalanceSats.value / 1e8) * p.cny
    return fmtNum(cny, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }
  const a = storeAsset.value
  if (!a || !a.value) return '—'
  return fmtNum(a.value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
})

const lockedBtcDisplay = computed(() => {
  if (lockedSats.value <= 0) return ''
  return fmtNum(lockedSats.value / 1e8, { maximumFractionDigits: 8 }) + ' BTC'
})

// === 实时价格 (24h 涨跌跨页一致) ===
const tickersStore = useTickersStore()
const priceData = computed(() => priceStore.bySymbol(assetSymbol.value))
const tickerData = computed(() => tickersStore.bySymbol(assetSymbol.value))
const currentPrice = computed(() => priceData.value ? fiat.fromCny(priceData.value.cny, { fractionDigits: 2 }) : '—')
const change24h = computed(() => {
  const cgChange = priceData.value?.change24h
  if (cgChange != null && Number.isFinite(cgChange)) return cgChange
  const td = tickerData.value
  if (td) {
    const n = parseFloat(td.change_24h)
    if (Number.isFinite(n)) return n
  }
  return 0
})
const change24hClass = computed(() => change24h.value >= 0 ? 'up' : 'down')
const change24hText = computed(() => (change24h.value >= 0 ? '+' : '') + change24h.value.toFixed(2) + '%')

// 简易 sparkline (静态 fake 波形按 change24h 方向画, 真实 K 线进 /trade/depth/view)
const sparklinePoints = computed(() => {
  const up = change24h.value >= 0
  const base = up
    ? [25, 23, 24, 20, 22, 18, 16, 14, 10, 8]
    : [8, 10, 14, 12, 16, 18, 20, 22, 24, 26]
  return base.map((y, i) => `${i * 11},${y}`).join(' ')
})

// === 地址类型 chip (仅 BTC, 当前钱包仅派生 Taproot, 其他显示但 disabled) ===
interface AddrTypeOpt { id: string; label: string; enabled: boolean }
const addrTypeOpts = computed<AddrTypeOpt[]>(() => [
  { id: 'p2tr',   label: 'Taproot',       enabled: true },
  { id: 'p2wpkh', label: 'Native SegWit', enabled: false },
  { id: 'p2sh',   label: 'Nested SegWit', enabled: false },
  { id: 'p2pkh',  label: 'Legacy',        enabled: false },
])
const activeAddrType = ref<string>('p2tr')
function onAddrTypeClick(opt: AddrTypeOpt) {
  if (!opt.enabled) {
    toast.info(t('asset_detail.addr_type_unsupported') || '当前钱包暂不支持该地址类型')
    return
  }
  haptic.tap()
  activeAddrType.value = opt.id
}

// === 收款地址 ===
const ownAddress = computed(() => isBtc.value ? (walletStore.account?.address ?? '') : '')
function copyAddress() {
  const a = ownAddress.value
  if (!a) return
  navigator.clipboard?.writeText(a).then(() => {
    haptic.tap()
    toast.success(t('asset_detail.addr_copied') || '已复制收款地址')
  }).catch(() => {})
}

// === 默认浏览器 (BTC = mempool.space; 其他链按 chain config) ===
const defaultExplorerUrl = computed(() => {
  if (isBtc.value && walletStore.account?.address) {
    return addressExplorerUrl(walletStore.account.address, walletStore.network)
  }
  // 其他链交给现有 explorerUrl (合约/地址), 这里返回空让按钮隐藏
  return ''
})
function openDefaultExplorer() {
  const u = defaultExplorerUrl.value
  if (!u) return
  window.open(u, '_blank', 'noopener,noreferrer')
}

// === 交易历史 (BTC 用 mempool.space, 其他链暂不展示历史) ===
interface TxRow {
  id: string
  direction: 'in' | 'out' | 'self' | 'unknown'
  title: string
  subline: string
  amountText: string
  timestamp: number
  txid: string
  explorerUrl: string
}
interface TxGroup { date: string; items: TxRow[] }
const historyLoading = ref(false)
const historyRows = ref<TxRow[]>([])

function tsToDateStr(ts: number): string {
  if (!ts || ts <= 0) return ''
  const d = new Date(ts * 1000)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}/${m}/${day}`
}
function shortAddr(addr: string): string {
  if (!addr) return ''
  if (addr.length <= 16) return addr
  return addr.slice(0, 6) + '…' + addr.slice(-4)
}

function recordToRow(rec: TxRecord): TxRow {
  // mempool.space record 的 amount 是 "净额变化 (含符号)" — 已带 +/- 与 token symbol
  const out = rec.direction === 'out'
  const inn = rec.direction === 'in'
  const title = inn ? (t('asset_detail.dir.recv') || '接收')
                    : out ? (t('asset_detail.dir.send') || '发送')
                    : (t('asset_detail.dir.swap') || '交易')
  return {
    id: rec.id,
    direction: rec.direction,
    title,
    subline: shortAddr(rec.counterparty),
    amountText: rec.amount,
    timestamp: rec.timestamp,
    txid: rec.txid,
    explorerUrl: rec.explorerUrl,
  }
}

const groupedHistory = computed<TxGroup[]>(() => {
  const groups = new Map<string, TxRow[]>()
  for (const r of historyRows.value) {
    const date = tsToDateStr(r.timestamp) || (t('asset_detail.unconfirmed') || '未确认')
    if (!groups.has(date)) groups.set(date, [])
    groups.get(date)!.push(r)
  }
  return [...groups.entries()].map(([date, items]) => ({ date, items }))
})

function onTxClick(tx: TxRow) {
  haptic.tap()
  if (tx.explorerUrl) window.open(tx.explorerUrl, '_blank', 'noopener,noreferrer')
}

async function loadHistory() {
  if (!isBtc.value) {
    historyRows.value = []
    return
  }
  const addr = walletStore.account?.address
  if (!addr) return
  historyLoading.value = true
  try {
    const recs = await getBtcHistory(addr, 25, walletStore.network)
    historyRows.value = recs.map(recordToRow)
  } catch (e) {
    console.warn('[AssetDetail] loadHistory failed:', e)
    historyRows.value = []
  }
  historyLoading.value = false
}

// === 已锁定 sats 拉取 (DEMO indexer otherutxos 总和) ===
async function loadBtcUtxoSummary() {
  if (!isBtc.value) {
    lockedSats.value = 0
    plainSats.value = null
    return
  }
  const addr = walletStore.account?.address
  if (!addr) return
  try {
    const data = await getDexAllUtxos(addr)
    if (!data) {
      plainSats.value = null
      return
    }
    plainSats.value = data.plainutxos.reduce((s, u) => s + (Number(u.value) || 0), 0)
    lockedSats.value = data.otherutxos.reduce((s, u) => s + (Number(u.value) || 0), 0)
  } catch (e) {
    console.warn('[AssetDetail] loadBtcUtxoSummary failed:', e)
  }
}

// === 导航 ===
const goBack = () => { haptic.tap(); safeBack(router, route.name as string) }
const goToTrade = () => {
  haptic.tap()
  router.push({ path: '/swap', query: { from: assetId.value.toUpperCase(), chain: chainId.value } })
}
const goToReceive = () => {
  haptic.tap()
  gotoWallet(router, '/receive', {
    from: 'dex',
    ticker: assetId.value.toUpperCase(),
    keepNavMode: true,
    extraQuery: { chain: chainId.value },
  })
}
const goToSend = () => {
  haptic.tap()
  if (isBtc.value) {
    gotoWallet(router, '/send', {
      from: 'mainnet',
      keepNavMode: true,
    })
    return
  }
  gotoWallet(router, '/send/chain', {
    from: 'dex',
    ticker: assetId.value.toUpperCase(),
    keepNavMode: true,
    extraQuery: { asset: assetId.value.toUpperCase(), chain: chainId.value },
  })
}
const goToUtxos = () => { haptic.tap(); router.push('/wallet/btc/utxos') }
const goToChart = () => { haptic.tap(); router.push(`/trade/depth/view?pair=${assetId.value.toUpperCase()}`) }

function onThirdAction() {
  if (isBtc.value) {
    goToUtxos()
  } else if (isBrc20.value) {
    // (2026-05-09 v8) 第 3 按钮 = 交易 → BRC-20 ticker 市场详情中心 (含 K 线 + 挂单)
    haptic.tap()
    router.push(`/brc20/token/${assetId.value.toUpperCase()}`)
  } else if (isDexL2.value) {
    // (2026-05-11 P3) DEMO L2 链 交易 → 交易所首页 (跟主网钱包顶栏 "交易所" 同入口)
    goToDexHome()
  } else {
    goToTrade()
  }
}

// (2026-05-09 v8) 第 4 按钮 (仅 BRC-20): 交易所
// 跳 dex 首页 — 跟主网钱包顶栏 "交易所" 切换器同入口 (gotoDex '/'),
// 不是 /inscription/list 挂单页 (用户明确反馈不要那个).
function goToDexHome() {
  haptic.tap()
  gotoDex(router, '/')
}

// 进页加载: store + indexer + history.
onMounted(async () => {
  tickersStore.start(30_000)
  priceStore.start()
  await assetStore.loadFromBackend()
  // BTC 专属数据
  if (isBtc.value) {
    void loadBtcUtxoSummary()
    void loadHistory()
  }
})

// === v3 资产 ⋯ 菜单 (钉住 / 隐藏 / 复制合约 / explorer) ===
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import { toast } from '@/stores/useToastStore'
const wps = useWalletProfileStore()
const showAssetMenu = ref(false)
const tokenPinned = computed(() => {
  const pid = wps.activeProfileId
  return pid ? wps.isTokenPinned(pid, assetSymbol.value) : false
})
const tokenHidden = computed(() => {
  const pid = wps.activeProfileId
  return pid ? wps.isTokenHidden(pid, assetSymbol.value) : false
})
function onTogglePinned() {
  const pid = wps.activeProfileId
  if (!pid) return
  wps.togglePinnedToken(pid, assetSymbol.value)
  haptic.tap()
  showAssetMenu.value = false
  toast.success(tokenPinned.value ? (t('btc_wallet.token_pinned') || '已钉住') : (t('btc_wallet.token_unpinned') || '已取消钉住'))
}
function onToggleHidden() {
  const pid = wps.activeProfileId
  if (!pid) return
  wps.toggleHiddenToken(pid, assetSymbol.value)
  haptic.tap()
  showAssetMenu.value = false
  toast.success(tokenHidden.value ? (t('btc_wallet.token_hidden') || '已隐藏') : (t('btc_wallet.token_unhidden') || '已显示'))
  if (tokenHidden.value) {
    // 隐藏后自动返回 wallet 页
    setTimeout(() => safeBack(router, route.name as string), 600)
  }
}
// 合约地址 (从 chain config 找; native 没合约, 用 chain native 占位)
const contractAddr = computed(() => {
  // 简化: chain config 没暴露 token list, 这里只在 query 带 contract 时显示
  return (route.query.contract as string) || ''
})
const contractAddrShort = computed(() => {
  const a = contractAddr.value
  if (!a) return ''
  return a.length > 16 ? a.slice(0, 8) + '…' + a.slice(-6) : a
})
function copyContract() {
  const a = contractAddr.value
  if (!a) return
  navigator.clipboard?.writeText(a).then(() => {
    haptic.tap()
    toast.success(t('btc_wallet.contract_copied') || '已复制合约地址')
  }).catch(() => {})
  showAssetMenu.value = false
}
// Explorer URL: chain.explorer + 'address/{contractOrAddr}'
const explorerUrl = computed(() => {
  const c = chainConfig.value
  if (!c) return ''
  const explorer = (c as any).explorer || (c as any).explorerBase || ''
  if (!explorer) return ''
  const a = contractAddr.value
  if (!a) return ''
  // EVM convention: /token/0x... ; 其他链 /address/...
  const path = c.kind === 'evm' ? `/token/${a}` : `/address/${a}`
  return explorer.replace(/\/$/, '') + path
})
function openExplorer() {
  const url = explorerUrl.value
  if (!url) return
  window.open(url, '_blank', 'noopener,noreferrer')
  showAssetMenu.value = false
}
</script>

<style scoped>
.asset-detail-page {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --blue: #F7931A;
  --green: #19c37d;
  --red: #f45b73;
}
:root.theme-dark .asset-detail-page {
  --bg: #111114;
  --card: #1c1c21;
  --soft: #2a2a30;
  --line: #333339;
  --text: #e8e8ec;
  --sub: #707A8A;
  --blue: #4d8eff;
}
.asset-detail-page {
  min-height: 100dvh;
  background: var(--bg);
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  padding: 0 16px env(safe-area-inset-bottom, 20px);
  box-sizing: border-box;
}
.asset-detail-page * { box-sizing: border-box; }

/* 顶栏 */
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0 8px;
}
.topbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}
.back-btn, .icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--text);
  transition: background .15s;
}
.back-btn:active, .icon-btn:active { background: var(--soft); }
.page-title {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.3px;
  margin-left: 2px;
}

/* 地址类型 chip 横排 */
.addr-type-row {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 6px 0 14px;
  scrollbar-width: none;
}
.addr-type-row::-webkit-scrollbar { display: none; }
.addr-type-chip {
  flex: 0 0 auto;
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--soft);
  border: 1px solid var(--line);
  color: var(--sub);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all .15s;
}
.addr-type-chip.active {
  background: var(--text);
  color: var(--bg);
  border-color: var(--text);
}
.addr-type-chip.disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

/* 余额块 */
.balance-block {
  padding: 4px 0 12px;
}
.balance-line {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}
.balance-amount {
  font-size: 32px;
  font-weight: 900;
  letter-spacing: -0.7px;
  line-height: 1;
}
.balance-fiat {
  font-size: 14px;
  color: var(--sub);
  font-weight: 600;
}
.locked-line {
  margin-top: 6px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--sub);
  font-weight: 600;
  cursor: pointer;
  border-bottom: 1px dashed var(--line);
  padding-bottom: 1px;
}
.locked-line:hover { color: var(--text); }

/* 圆形动作按钮 (3 个 / BRC-20 时 4 个) */
.action-row {
  display: flex;
  justify-content: space-around;
  gap: 8px;
  padding: 12px 0 18px;
}
.circle-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  background: transparent;
  border: 0;
  cursor: pointer;
  flex: 1;
  max-width: 96px;
  color: var(--text);
}
.circle-icon {
  width: 48px;
  height: 48px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background .15s;
}
.circle-btn:active .circle-icon { background: var(--line); }
/* 2026-05-13: 发送/接收圆按钮 — 资产 logo + 右下角方向角标 (通用做法) */
.token-action-icon { position: relative; overflow: visible; }
.action-badge {
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  border: 2px solid var(--card);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}
.action-badge.send-badge { background: #f45b73; color: #fff; }
.action-badge.recv-badge { background: #19c37d; color: #fff; }
.circle-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--sub);
}

/* 收款地址 */
.addr-section {
  margin-top: 6px;
  padding-bottom: 14px;
}
.addr-header {
  font-size: 14px;
  font-weight: 800;
  margin-bottom: 8px;
}
.addr-row {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--soft);
  border-radius: 12px;
  padding: 12px 14px;
  cursor: pointer;
}
.addr-text {
  flex: 1;
  font-size: 12px;
  font-family: ui-monospace, monospace;
  color: var(--text);
  word-break: break-all;
  line-height: 1.45;
}
.copy-btn {
  width: 28px; height: 28px;
  border: 0; background: transparent;
  color: var(--sub);
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.copy-btn:hover { background: var(--card); color: var(--text); }

/* 交易历史 */
.history-section { padding-top: 6px; }
.history-header {
  font-size: 14px;
  font-weight: 800;
  margin-bottom: 6px;
}
.history-loading, .history-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 36px 16px;
  color: var(--sub);
  font-size: 13px;
}
.empty-icon { font-size: 32px; }
.loading-spinner {
  width: 22px; height: 22px;
  border: 2.5px solid var(--line);
  border-top-color: var(--blue);
  border-radius: 999px;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.history-groups {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.group-date {
  font-size: 12px;
  color: var(--sub);
  font-weight: 600;
  margin: 8px 0 6px;
}
.tx-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  transition: background .15s;
}
.tx-row:active { background: var(--soft); }
.tx-row:last-child { border-bottom: none; }
.tx-icon {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--sub);
  flex-shrink: 0;
}
.tx-icon.in { color: var(--green); }
.tx-icon.out { color: var(--red); }
.tx-meta { flex: 1; min-width: 0; }
.tx-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
}
.tx-sub {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
  font-family: ui-monospace, monospace;
}
.tx-amount {
  font-size: 14px;
  font-weight: 700;
  font-family: 'SF Mono', Menlo, monospace;
  color: var(--text);
}
.tx-amount.in { color: var(--green); }
.tx-amount.out { color: var(--text); }

/* 价格行情 bar (底部 通用做法) */
.price-bar {
  position: sticky;
  bottom: env(safe-area-inset-bottom, 8px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 10px 14px;
  margin-top: 16px;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(0,0,0,0.04);
}
.pb-left { flex: 1; min-width: 0; }
.pb-label {
  font-size: 11px;
  color: var(--sub);
  font-weight: 600;
}
.pb-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 2px;
}
.pb-price {
  font-size: 16px;
  font-weight: 800;
  letter-spacing: -0.2px;
}
.pb-change {
  font-size: 11px;
  font-weight: 700;
  font-family: 'SF Mono', Menlo, monospace;
}
.pb-change.up { color: var(--green); }
.pb-change.down { color: var(--red); }
.pb-right { width: 80px; height: 28px; flex-shrink: 0; }
.pb-spark { width: 100%; height: 100%; }

/* 资产 ⋯ 菜单 */
.asset-menu-mask {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.4);
  z-index: 100;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.asset-menu {
  width: 100%;
  max-width: 560px;
  background: var(--card);
  border-radius: 16px 16px 0 0;
  padding: 12px 14px 18px;
  box-shadow: 0 -2px 16px rgba(0,0,0,0.1);
}
.asset-menu-handle {
  width: 36px; height: 4px;
  border-radius: 2px;
  background: var(--line);
  margin: 0 auto 10px;
}
.asset-menu-title {
  font-size: 16px;
  font-weight: 700;
  text-align: center;
  margin-bottom: 12px;
  color: var(--text);
}
.asset-menu-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  border-bottom: 1px solid var(--line);
  cursor: pointer;
}
.asset-menu-row:last-of-type { border-bottom: none; }
.asset-menu-row:active { background: var(--soft); border-radius: 8px; }
.asset-menu-icon {
  width: 24px; height: 24px;
  display: flex; align-items: center; justify-content: center;
  font-size: 18px;
}
.asset-menu-cancel {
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

