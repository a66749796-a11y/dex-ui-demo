<template>
  <div v-if="visibleTxs.length > 0" class="ptb">
    <!-- 折叠头 -->
    <div class="ptb-head" @click="expanded = !expanded">
      <div class="ptb-head-left">
        <div class="ptb-spinner"></div>
        <span class="ptb-title">{{ visibleTxs.length }} 笔待确认交易</span>
      </div>
      <span class="ptb-arrow" :class="{ open: expanded }">▾</span>
    </div>

    <!-- 列表 (展开时) -->
    <div v-if="expanded" class="ptb-list">
      <div
        v-for="tx in visibleTxs"
        :key="tx.txid"
        class="ptb-item"
      >
        <div class="ptb-item-left">
          <div class="ptb-item-row">
            <span class="ptb-item-type">{{ typeLabel(tx.type) }}</span>
            <span v-if="tx.ticker" class="ptb-item-tag">{{ tx.ticker }}</span>
          </div>
          <div class="ptb-item-sub">
            <span class="ptb-item-rate" v-if="tx.feeRate">{{ tx.feeRate }} sat/vB</span>
            <span class="ptb-item-time">{{ formatAge(tx.timestamp) }}</span>
            <a
              class="ptb-item-link"
              :href="explorerUrl(tx.txid)"
              target="_blank"
              rel="noopener noreferrer"
              @click.stop>
              {{ shortTxid(tx.txid) }} ↗
            </a>
          </div>
        </div>
        <button
          v-if="canBump(tx)"
          class="ptb-bump-btn"
          @click="onBumpClick(tx)">
          加速
        </button>
      </div>
    </div>

    <!-- RBF Sheet -->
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
import { computed, ref } from 'vue'
import { usePendingTxs, type PendingTx } from '../composables/usePendingTxs'
// 加速逻辑抽到 useBumpFee composable, 此处只剩展示 + 列表过滤
import { useBumpFee } from '../composables/useBumpFee'
import RbfBumpSheet from './RbfBumpSheet.vue'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '../utils/explorerUrl'

const props = defineProps<{
  /** 默认按 walletStore.network 自动拼 mempool 子站; 传值时 override (e.g. 非 BTC 链 explorer). */
  explorerBase?: string
  /** 仅显示某链的 pending tx (省略则全部) */
  chainId?: string
}>()

const walletStore = useWalletStore()

const { pendingTxs } = usePendingTxs()
const expanded = ref(false)

// 仅显示真正在 mempool 等待的 + 按链筛选
const visibleTxs = computed(() =>
  pendingTxs.value.filter(t => {
    const isPending = t.status === 'broadcasting' || t.status === 'mempool' || !t.status
    if (!isPending) return false
    const txChain = t.chainId || 'bitcoin'
    if (props.chainId) {
      // 显式指定链: 只显示该链
      if (txChain !== props.chainId) return false
    }
    // BTC 链按当前 walletStore.network 隔离, 避免 mainnet tx
    // 在 testnet 切换后仍然显示 (点加速 / explorer 都会按错的 network 查 → 404).
    if (txChain === 'bitcoin') {
      const txNet = t.network ?? 'livenet'
      if (txNet !== walletStore.network) return false
    }
    return true
  })
)

// 复用 useBumpFee — 单一 RBF/EVM speedUp 实现
const {
  bumpSheetOpen,
  bumpTarget,
  mempoolFeeRate,
  canBump,
  onBumpClick,
  onBumpConfirm,
  onBumpCancel,
} = useBumpFee()

function typeLabel(t: PendingTx['type']): string {
  // 修复: dict 用 Record<string> 防隔壁加新 PendingTx['type'] 时 TS 报 narrow 错.
  return ({
    mint: '铸造铭文',
    buy: '买入铭文',
    list: '挂单',
    cancel: '撤单',
    transfer: '转账铭文',
    send: '发送 BTC',
    approve: '授权',
    swap: '兑换',
  } as Record<string, string>)[t] ?? '交易'
}

function shortTxid(txid: string): string {
  // 修复 (Bug 308): txid 严校验防 attacker 注入. 真实 txid 是 64 字符 hex,
  //   或 EVM 0x + 64 hex.
  if (typeof txid !== 'string') return ''
  if (!/^(0x)?[a-fA-F0-9]{64}$/.test(txid)) return '?'
  if (txid.length < 14) return txid
  return txid.slice(0, 8) + '…' + txid.slice(-6)
}

function explorerUrl(txid: string): string {
  // 修复 (Bug 308): explorerBase / txid 协议+格式校验, 防 attacker prop 污染.
  if (typeof txid !== 'string' || !/^(0x)?[a-fA-F0-9]{64}$/.test(txid)) return '#'
  // 传了自定义 explorer (如非 BTC 链) 就用它; 否则按当前钱包 network.
  if (props.explorerBase) {
    if (typeof props.explorerBase !== 'string' || !/^https?:\/\/[^\s<>"'`]+$/i.test(props.explorerBase)) {
      return '#'
    }
    return `${props.explorerBase}/tx/${txid}`
  }
  return txExplorerUrl(txid, walletStore.network)
}

function formatAge(ts: number): string {
  const min = Math.floor((Date.now() - ts) / 60_000)
  if (min < 1) return '刚刚'
  if (min < 60) return `${min} 分钟前`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} 小时前`
  return `${Math.floor(hr / 24)} 天前`
}
</script>

<style scoped>
.ptb {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(255, 180, 70, 0.08));
  border: 1px solid rgba(247, 147, 26, 0.25);
  border-radius: 12px;
  margin: 0 14px 12px;
  overflow: hidden;
}

.ptb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  cursor: pointer;
  user-select: none;
}

.ptb-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ptb-spinner {
  width: 12px; height: 12px;
  border: 2px solid rgba(247, 147, 26, 0.3);
  border-top-color: #f7931a;
  border-radius: 50%;
  animation: ptb-spin 0.8s linear infinite;
}
@keyframes ptb-spin { to { transform: rotate(360deg) } }

.ptb-title {
  font-size: 13px;
  font-weight: 600;
  color: #C76E0A;
}
:root.theme-dark .ptb-title { color: #F7931A; }

.ptb-arrow {
  font-size: 14px;
  color: var(--text-2, #888);
  transition: transform 0.2s;
}
.ptb-arrow.open { transform: rotate(180deg); }

.ptb-list {
  border-top: 1px solid rgba(247, 147, 26, 0.15);
  display: flex;
  flex-direction: column;
}

.ptb-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-top: 1px solid rgba(0, 0, 0, 0.04);
}
.ptb-item:first-child { border-top: none; }

.ptb-item-left {
  flex: 1;
  min-width: 0;
}

.ptb-item-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
}

.ptb-item-type {
  color: var(--text, #111);
}
:root.theme-dark .ptb-item-type { color: #f5f5f5; }

.ptb-item-tag {
  display: inline-block;
  background: rgba(247, 147, 26, 0.15);
  color: #C76E0A;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: 700;
}
:root.theme-dark .ptb-item-tag { color: #F7931A; }

.ptb-item-sub {
  font-size: 11px;
  color: var(--text-2, #888);
  margin-top: 2px;
  display: flex;
  gap: 8px;
  align-items: center;
}

.ptb-item-rate {
  font-variant-numeric: tabular-nums;
}

.ptb-item-link {
  color: #F7931A;
  text-decoration: none;
}
.ptb-item-link:hover { text-decoration: underline; }

.ptb-bump-btn {
  background: #f7931a;
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
  margin-left: 8px;
}
.ptb-bump-btn:hover { background: #ffa530; }
.ptb-bump-btn:active { transform: scale(0.96); }
</style>
