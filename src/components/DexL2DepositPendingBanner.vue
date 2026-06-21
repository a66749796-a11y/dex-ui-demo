<template>
  <div v-if="depositTxs.length > 0" class="l2-deposit-banner">
    <div class="banner-head">
      <div class="banner-spinner" aria-hidden="true"></div>
      <span class="banner-title">DEMO 链入金中 · {{ depositTxs.length }} 笔</span>
      <span class="banner-arrow" :class="{ open: expanded }" @click="expanded = !expanded">▾</span>
    </div>

    <div v-if="expanded" class="banner-list">
      <div v-for="tx in depositTxs" :key="tx.txid" class="banner-item">
        <div class="item-row">
          <div class="item-amount">{{ formatBtc(tx.amountSats) }}</div>
          <a
            class="item-link"
            :href="explorerUrl(tx.txid)"
            target="_blank"
            rel="noopener noreferrer">
            {{ shortTxid(tx.txid) }} ↗
          </a>
        </div>

        <div class="item-progress">
          <div class="progress-bar">
            <div
              class="progress-fill"
              :style="{ width: `${progressPct(tx.confirmations ?? 0)}%` }"
              :class="{ complete: (tx.confirmations ?? 0) >= 6 }">
            </div>
          </div>
          <span class="progress-text">{{ tx.confirmations ?? 0 }}/6 确认</span>
        </div>

        <div class="item-eta">{{ etaLabel(tx.confirmations ?? 0) }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// DEMO 链入金中专用 Banner (EMO L2 deposit progress)
//
// 显示在 DexWalletPage 的 "DEMO 链" tab, 让用户清楚:
//   "我的 L1 锁仓 tx 还差 X 个确认就能在 DEMO 链看到 BTC 余额"
//
// 数据源: txHistory 里 note 以 "DEMO 网入金" 开头的 pending/confirming 记录.
// SendPage.executeConfirmSheetSend L2 入金路径调 addTxHist({ note: 'DEMO 网入金 ...' })
// 写入. PendingTxBanner 仍会显示这笔 tx (普通 pending 列), 但这个专用 banner
// 额外显示 confirmation 进度条 + ETA (6 conf × 10 min 平均区块间隔).
//
// (演示: 达到 6 个确认后, DEMO 链钱包余额更新, 不连真实后端.)

import { computed, onMounted, onUnmounted, ref } from 'vue'
import { listPending, pollAllPending, type TxRecord } from '../services/txHistory'
import { txExplorerUrl } from '../utils/explorerUrl'
import { useWalletStore } from '../stores/useWalletStore'

const walletStore = useWalletStore()

const expanded = ref(true)
const allPending = ref<TxRecord[]>(listPending())

// 仅 "DEMO 网入金" 的 L1 锁仓 tx (note 匹配)
const depositTxs = computed(() =>
  allPending.value.filter(r => (r.note ?? '').startsWith('DEMO 网入金'))
)

function refreshList() {
  allPending.value = listPending()
}

// 轮询更新 confirmations (每 60s).
// [SAFETY-SCRUBBED] pollAllPending 由已中性化的 services/txHistory 提供, demo 版不连真实 mempool/节点.
let timer: number | null = null
async function poll() {
  try {
    await pollAllPending()
  } catch { /* 静默 */ }
  refreshList()
}

onMounted(async () => {
  refreshList()
  // 首次立即拉, 让用户一进页面就看到最新状态
  if (depositTxs.value.length > 0) await poll()
  timer = window.setInterval(() => {
    if (depositTxs.value.length > 0) poll()
  }, 60_000)
})

onUnmounted(() => {
  if (timer !== null) clearInterval(timer)
})

function formatBtc(sats?: number): string {
  if (!sats || !Number.isFinite(sats)) return '0 BTC'
  const btc = sats / 1e8
  return `${btc.toFixed(8).replace(/0+$/, '').replace(/\.$/, '')} BTC`
}

function progressPct(conf: number): number {
  return Math.min(100, Math.max(6, (conf / 6) * 100))
}

function etaLabel(conf: number): string {
  const remaining = Math.max(0, 6 - conf)
  if (remaining === 0) return '入金完成, 正在 DEMO 链 mint ...'
  const minutes = remaining * 10
  if (minutes < 60) return `预计 ${minutes} 分钟后到账`
  const hours = (minutes / 60).toFixed(1).replace(/\.0$/, '')
  return `预计 ${hours} 小时后到账`
}

function shortTxid(txid: string): string {
  if (typeof txid !== 'string' || !/^[a-fA-F0-9]{64}$/.test(txid)) return '?'
  return `${txid.slice(0, 8)}…${txid.slice(-6)}`
}

function explorerUrl(txid: string): string {
  if (typeof txid !== 'string' || !/^[a-fA-F0-9]{64}$/.test(txid)) return '#'
  return txExplorerUrl(txid, walletStore.network)
}
</script>

<style scoped>
.l2-deposit-banner {
  background: rgba(247, 147, 26, 0.08);
  border: 1px solid rgba(247, 147, 26, 0.22);
  border-radius: 12px;
  padding: 12px 14px;
  margin: 0 0 12px 0;
  color: var(--text, #1E2329);
}
:global(.theme-dark) .l2-deposit-banner {
  background: rgba(247, 147, 26, 0.12);
  color: #E4E7EB;
}

.banner-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.banner-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(247, 147, 26, 0.25);
  border-top-color: #F7931A;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  flex-shrink: 0;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.banner-title {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  color: #F7931A;
}

.banner-arrow {
  font-size: 14px;
  color: #707A8A;
  transition: transform 0.2s ease;
  cursor: pointer;
  padding: 4px;
}
.banner-arrow.open {
  transform: rotate(180deg);
}

.banner-list {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.banner-item {
  background: rgba(255, 255, 255, 0.5);
  border-radius: 8px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
:global(.theme-dark) .banner-item {
  background: rgba(255, 255, 255, 0.04);
}

.item-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.item-amount {
  font-size: 14px;
  font-weight: 600;
}

.item-link {
  font-size: 11px;
  color: #707A8A;
  text-decoration: none;
  font-family: ui-monospace, Menlo, monospace;
}
.item-link:hover {
  color: #F7931A;
}

.item-progress {
  display: flex;
  align-items: center;
  gap: 8px;
}

.progress-bar {
  flex: 1;
  height: 6px;
  background: rgba(247, 147, 26, 0.15);
  border-radius: 3px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: #F7931A;
  border-radius: 3px;
  transition: width 0.6s ease;
}
.progress-fill.complete {
  background: #19C37D;
}

.progress-text {
  font-size: 11px;
  color: #707A8A;
  font-family: ui-monospace, Menlo, monospace;
  flex-shrink: 0;
}

.item-eta {
  font-size: 11px;
  color: #707A8A;
}
</style>
