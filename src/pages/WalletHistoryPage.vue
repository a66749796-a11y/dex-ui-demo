<template>
  <div class="wh-page">
    <!-- 顶栏 -->
    <header class="wh-top">
      <button class="wh-back" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
      <h1 class="wh-title">交易记录</h1>
      <div class="wh-actions">
        <span class="wh-filter-btn" @click="showFilter = !showFilter">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>
        </span>
      </div>
    </header>

    <PullToRefresh :on-refresh="onPullRefresh">
    <!-- 筛选条 -->
    <div class="wh-filter-bar" v-if="showFilter">
      <div class="wh-chip"
           v-for="f in filters" :key="f.id"
           :class="{ active: activeFilter === f.id }"
           @click="activeFilter = f.id">
        {{ f.label }}
      </div>
    </div>

    <!-- 链切换 -->
    <div class="wh-chain-tabs">
      <div class="wh-chain-tab"
           v-for="c in chains" :key="c.id"
           :class="{ active: activeChain === c.id }"
           @click="activeChain = c.id">
        {{ c.name }}
      </div>
    </div>

    <!-- 交易列表 -->
    <div class="wh-list" v-if="filteredTxs.length > 0">
      <div class="wh-date-group" v-for="group in groupedTxs" :key="group.date">
        <div class="wh-date-label">{{ group.date }}</div>
        <div class="wh-tx-row" v-for="tx in group.txs" :key="tx.hash">
          <div class="wh-tx-icon" :class="[tx.direction, tx.statusClass]">
            <svg v-if="tx.direction === 'out'" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>
            <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M19 12l-7 7-7-7"/></svg>
          </div>
          <div class="wh-tx-info" @click="goTxDetail(tx.hash)">
            <div class="wh-tx-type">
              {{ tx.typeLabel }}
              <span v-if="tx.ticker" class="wh-tx-tag">{{ tx.ticker }}</span>
              <span v-if="tx.statusLabel" class="wh-tx-status" :class="tx.statusClass">{{ tx.statusLabel }}</span>
            </div>
            <div class="wh-tx-addr">
              {{ shortAddr(tx.counterparty) }}
              <span v-if="tx.confirmations !== undefined && tx.statusClass !== 'confirmed'" class="wh-tx-conf">
                {{ tx.confirmations }}/6 确认
              </span>
            </div>
          </div>
          <div class="wh-tx-amount-col">
            <div v-if="tx.amount" class="wh-tx-amount" :class="tx.direction">
              {{ tx.direction === 'in' ? '+' : '-' }}{{ tx.amount }} {{ tx.symbol }}
            </div>
            <button v-if="tx.canBump" class="wh-rbf-btn" @click.stop="onRbf(tx.hash)">加速</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 空状态 (统一 EmptyState) -->
    <EmptyState
      v-else
      preset="list"
      :title="t('history.empty')"
      desc="完成首笔交易后将在此显示"
    />

    <!-- 加载中 (: Skeleton 骨架屏) -->
    <div class="wh-loading-sk" v-if="isLoading">
      <div v-for="n in 4" :key="n" class="wh-sk-row">
        <Skeleton variant="circle" width="32px" height="32px" />
        <div class="wh-sk-col">
          <Skeleton width="45%" height="13px" />
          <Skeleton width="30%" height="11px" style="margin-top:6px" />
        </div>
        <div class="wh-sk-right">
          <Skeleton width="56px" height="13px" />
          <Skeleton width="38px" height="11px" style="margin-top:6px" />
        </div>
      </div>
    </div>
    </PullToRefresh>

    <!--  (F2): RBF 加速 sheet -->
    <RbfBumpSheet
      :open="bumpSheetOpen"
      :tx="bumpTarget"
      :mempool-fee-rate="mempoolFeeRate"
      @confirm="onBumpConfirm"
      @cancel="onBumpCancel"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useKeepAliveTimer } from '@/composables/useKeepAliveTimer'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { listAll, pollAllPending, type TxRecord as TxHistRecord, type TxStatus } from '../services/txHistory'
import { useBumpFee } from '../composables/useBumpFee'
import RbfBumpSheet from '@/components/RbfBumpSheet.vue'
import { fmtDate } from '../utils/intlDate'
import EmptyState from '@/components/EmptyState.vue'
import PullToRefresh from '@/components/PullToRefresh.vue'
import Skeleton from '@/components/Skeleton.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

const isLoading = ref(false)
const showFilter = ref(false)
const activeFilter = ref('all')
const activeChain = ref('btc')

const filters = [
  { id: 'all', label: '全部' },
  { id: 'send', label: '发送' },
  { id: 'receive', label: '接收' },
  { id: 'pending', label: '待确认' },
  { id: 'inscribe', label: '铭刻' },
]

const chains = [
  { id: 'btc', name: 'Bitcoin' },
  { id: 'evm', name: 'EVM' },
  { id: 'sol', name: 'Solana' },
]

interface TxRowVM {
  hash: string
  direction: 'in' | 'out'
  typeLabel: string
  counterparty: string
  amount: string
  symbol: string
  timestamp: number
  chain: string
  /** BTC 子网 (livenet/testnet/signet), 用于 network 隔离 () */
  network: 'livenet' | 'testnet' | 'signet'
  ticker?: string
  statusClass?: 'pending' | 'confirming' | 'confirmed' | 'failed' | 'replaced'
  statusLabel?: string
  confirmations?: number
  canBump?: boolean
}

const txList = ref<TxRowVM[]>([])

/** TxRecord (txHistory.ts) → TxRowVM (页面显示用) */
function toRowVm(r: TxHistRecord): TxRowVM {
  // 推断 direction
  const direction: 'in' | 'out' = r.kind === 'btc-receive' ? 'in' : 'out'
  const typeLabelMap: Record<string, string> = {
    'btc-send': '发送 BTC',
    'btc-receive': '接收 BTC',
    'inscription-send': '转账铭文',
    'inscribe-mint': '铸造铭文',
    'inscribe-transfer': '铭刻 Transfer',
    'brc20-send': 'BRC-20 转账',
    unknown: '交易',
  }
  const statusLabelMap: Record<TxStatus, string> = {
    pending: '待上链',
    confirming: '确认中',
    confirmed: '已确认',
    failed: '失败',
    replaced: '已加速',
  }
  return {
    hash: r.txid,
    direction,
    typeLabel: typeLabelMap[r.kind] ?? '交易',
    counterparty: r.to ?? '',
    amount: r.amountSats ? (r.amountSats / 1e8).toFixed(8).replace(/\.?0+$/, '') : (r.brc20Amount ?? ''),
    symbol: r.ticker ?? 'BTC',
    timestamp: Math.floor(r.timestamp / 1000),
    chain: 'btc',
    // : 记录 network, 老数据 (v1 前无此字段) 兜底 'livenet' (当时项目仅 mainnet)
    network: (r.network as 'livenet' | 'testnet' | 'signet' | undefined) ?? 'livenet',
    ticker: r.ticker,
    statusClass: r.status,
    statusLabel: r.status !== 'confirmed' ? statusLabelMap[r.status] : undefined,
    confirmations: r.confirmations,
    canBump: (r.status === 'pending' || r.status === 'confirming') && r.confirmations !== undefined && r.confirmations < 1,
  }
}

const filteredTxs = computed(() => {
  let list = txList.value.filter(t => t.chain === activeChain.value)
  // : BTC chain 按 walletStore.network 隔离. 避免用户在 testnet 看到
  // mainnet 记录 (点 hash 跳 /tx/ 详情在当前 network 查 404, 体验混乱).
  if (activeChain.value === 'btc') {
    const currentNet = walletStore.network
    list = list.filter(t => t.network === currentNet)
  }
  if (activeFilter.value === 'send') list = list.filter(t => t.direction === 'out')
  else if (activeFilter.value === 'receive') list = list.filter(t => t.direction === 'in')
  else if (activeFilter.value === 'pending') list = list.filter(t => t.statusClass === 'pending' || t.statusClass === 'confirming')
  else if (activeFilter.value === 'inscribe') list = list.filter(t => t.typeLabel.includes('铭') || t.typeLabel.includes('Transfer'))
  return list.sort((a, b) => b.timestamp - a.timestamp)
})

const groupedTxs = computed(() => {
  const map = new Map<string, TxRowVM[]>()
  for (const tx of filteredTxs.value) {
    // : 跟随用户 i18n locale, 不再硬编码 zh-CN.
    const d = fmtDate(tx.timestamp * 1000, { year: undefined, month: 'long', day: 'numeric' })
    if (!map.has(d)) map.set(d, [])
    map.get(d)!.push(tx)
  }
  return Array.from(map.entries()).map(([date, txs]) => ({ date, txs }))
})

const shortAddr = (addr: string) => {
  if (!addr || addr.length < 12) return addr || '-'
  return addr.slice(0, 6) + '...' + addr.slice(-4)
}

const goBack = () => safeBack(router, route.name as string)
const goTxDetail = (hash: string) => router.push(`/tx/${hash}`)

/**
 * 加载本地交易历史 (从 txHistoryService)
 *
 * 数据源:
 *   1. txHistoryService.listAll() — 本地所有转账 (BTC 主网)
 *   2. 后续可扩展: backend transfers / mempool.space 地址 tx 查询 (in/out)
 */
const loadHistory = async () => {
  const addr = walletStore.account?.address
  if (!addr) return
  isLoading.value = true
  try {
    const localList = listAll()
    txList.value = localList.map(toRowVm)
  } catch (e) {
    console.warn('[WalletHistory] load failed:', e)
  } finally {
    isLoading.value = false
  }
}

async function onPullRefresh() {
  await loadHistory()
  try { await pollAllPending() } catch { /* 静默 */ }
}

//  (F2): RBF 加速 — 直接打开 RbfBumpSheet, 不再 toast 让用户去主页再点一次
const {
  bumpSheetOpen,
  bumpTarget,
  mempoolFeeRate,
  onBumpClick,
  onBumpConfirm: _onBumpConfirm,
  onBumpCancel,
} = useBumpFee()
async function onBumpConfirm(rate: number) {
  await _onBumpConfirm(rate)
  // 加速成功 / 失败都 reload, 让 history 表重新读取替换后的 status
  await loadHistory()
}
function onRbf(txid: string) {
  onBumpClick(txid)
}

let pollTimer: any = null
async function pollLoop() {
  try {
    const updated = await pollAllPending()
    if (updated > 0) loadHistory()
  } catch { /* 静默 */ }
}

onMounted(loadHistory)
// : keep-alive 感知 — 30s 轮询 pending tx, 缓存中暂停
useKeepAliveTimer({
  start: () => {
    if (pollTimer) return
    pollTimer = setInterval(pollLoop, 30_000)
  },
  stop: () => {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
  },
})
</script>

<style scoped>
.wh-page {
  --wh-bg: #F5F5F5;
  --wh-card: #fff;
  --wh-text: #111;
  --wh-sub: #707A8A;
  --wh-line: #EAECEF;
  --wh-blue: #F7931A;
  --wh-green: #19C37D;
  --wh-red: #f45b73;
  min-height: 100vh;
  background: var(--wh-bg);
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif;
}
@media (prefers-color-scheme: dark) {
  .wh-page {
    --wh-bg: #111114;
    --wh-card: #1a1a1e;
    --wh-text: #eee;
    --wh-sub: #666;
    --wh-line: #2a2a2e;
  }
}

.wh-top {
  display: flex; align-items: center; padding: 12px 16px; gap: 8px;
  background: var(--wh-card); border-bottom: 1px solid var(--wh-line);
  position: sticky; top: 0; z-index: 10;
}
.wh-back {
  background: none; border: none; padding: 4px; color: var(--wh-text); cursor: pointer;
  display: flex; align-items: center;
}
.wh-title {
  flex: 1; font-size: 17px; font-weight: 700; color: var(--wh-text); margin: 0;
}
.wh-filter-btn {
  padding: 4px; cursor: pointer; color: var(--wh-sub);
}

.wh-filter-bar {
  display: flex; gap: 8px; padding: 10px 16px; background: var(--wh-card);
  border-bottom: 1px solid var(--wh-line); overflow-x: auto;
}
.wh-chip {
  padding: 5px 14px; border-radius: 999px; font-size: 13px; cursor: pointer;
  background: var(--wh-bg); color: var(--wh-sub); white-space: nowrap;
  border: 1px solid var(--wh-line); transition: all .2s;
}
.wh-chip.active {
  background: var(--wh-blue); color: #fff; border-color: var(--wh-blue);
}

.wh-chain-tabs {
  display: flex; gap: 0; background: var(--wh-card);
  border-bottom: 1px solid var(--wh-line);
}
.wh-chain-tab {
  flex: 1; text-align: center; padding: 10px 0; font-size: 13px; font-weight: 600;
  color: var(--wh-sub); cursor: pointer; border-bottom: 2px solid transparent;
  transition: all .2s;
}
.wh-chain-tab.active {
  color: var(--wh-text); border-bottom-color: var(--wh-blue);
}

.wh-list { padding: 0 16px 24px; }
.wh-date-label {
  font-size: 12px; color: var(--wh-sub); padding: 16px 0 6px; font-weight: 600;
}
.wh-tx-row {
  display: flex; align-items: center; gap: 12px; padding: 14px 0;
  border-bottom: 1px solid var(--wh-line); cursor: pointer;
}
.wh-tx-icon {
  width: 36px; height: 36px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
}
.wh-tx-icon.out { background: rgba(244,91,115,.1); color: var(--wh-red); }
.wh-tx-icon.in { background: rgba(25, 195, 125, .1); color: var(--wh-green); }
.wh-tx-icon.pending,
.wh-tx-icon.confirming {
  background: rgba(247, 147, 26, .12);
  color: #f7931a;
  position: relative;
}
.wh-tx-icon.pending::after,
.wh-tx-icon.confirming::after {
  content: '';
  position: absolute;
  top: -2px; right: -2px;
  width: 10px; height: 10px;
  border-radius: 50%;
  background: #f7931a;
  border: 2px solid var(--wh-bg);
  animation: pulseDot 1.6s ease-in-out infinite;
}
@keyframes pulseDot {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}
.wh-tx-icon.failed {
  background: rgba(244,91,115,.15);
  color: var(--wh-red);
  opacity: 0.6;
}
.wh-tx-icon.replaced {
  opacity: 0.4;
}

.wh-tx-info { flex: 1; cursor: pointer; min-width: 0; }
.wh-tx-type {
  font-size: 14px; font-weight: 600;
  color: var(--wh-text);
  display: flex; align-items: center; gap: 6px;
  flex-wrap: wrap;
}
.wh-tx-tag {
  font-size: 10px;
  background: rgba(247, 147, 26, 0.12);
  color: #C76E0A;
  padding: 1px 6px;
  border-radius: 3px;
  font-weight: 700;
}
:root.theme-dark .wh-tx-tag { color: #F7931A; }
.wh-tx-status {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 3px;
  font-weight: 700;
}
.wh-tx-status.pending,
.wh-tx-status.confirming {
  background: rgba(247, 147, 26, 0.12);
  color: #C76E0A;
}
.wh-tx-status.failed {
  background: rgba(244, 91, 115, 0.12);
  color: var(--wh-red);
}
.wh-tx-status.replaced {
  background: rgba(112, 122, 138, 0.12);
  color: var(--wh-sub);
}
.wh-tx-addr {
  font-size: 12px; color: var(--wh-sub); margin-top: 2px;
  display: flex; align-items: center; gap: 6px;
}
.wh-tx-conf {
  background: rgba(247, 147, 26, 0.08);
  color: #C76E0A;
  padding: 1px 5px;
  border-radius: 3px;
  font-size: 10px;
  font-family: 'SF Mono', monospace;
}

.wh-tx-amount-col {
  display: flex; flex-direction: column; align-items: flex-end;
  gap: 4px;
  flex-shrink: 0;
}
.wh-tx-amount { font-size: 14px; font-weight: 700; text-align: right; }
.wh-tx-amount.in { color: var(--wh-green); }
.wh-tx-amount.out { color: var(--wh-red); }
.wh-rbf-btn {
  background: #f7931a;
  color: #fff;
  border: none;
  border-radius: 4px;
  padding: 3px 10px;
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
}
.wh-rbf-btn:hover { background: #ffa530; }

.wh-empty {
  text-align: center; padding: 60px 20px; color: var(--wh-sub);
}
.wh-empty-title { font-size: 16px; font-weight: 600; margin: 16px 0 6px; color: var(--wh-text); }
.wh-empty-sub { font-size: 13px; }

/*  Skeleton 列表骨架 */
.wh-loading-sk {
  display: flex; flex-direction: column; gap: 10px;
  padding: 12px 14px;
}
.wh-sk-row {
  display: flex; align-items: center; gap: 12px;
  background: var(--wh-card, #fff);
  border-radius: 12px;
  padding: 12px 14px;
  border: 1px solid var(--wh-line, #e6e8ee);
}
.wh-sk-col { flex: 1; min-width: 0; }
.wh-sk-right { text-align: right; min-width: 64px; }
</style>
