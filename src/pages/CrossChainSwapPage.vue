<!--
  CrossChainSwapPage.vue — 跨链交换 (LiFi 公共 API).

  路由: /swap/cross-chain
  能力:
    - 选源链 + 源 token + 数量
    - 选目标链 + 目标 token
    - 一键拿报价 (LiFi)
    - 显示路径详情: 桥名 / 耗时 / gas / 收到 amount
    - 一键执行 (含 approve + bridge call)

  使用 evmStore.address 作 sender/receiver. 如需跨地址接收, 后续可加 toAddress 输入框.
-->
<template>
  <div class="cs-page">
    <header class="cs-top">
      <button class="cs-back" @click="goBack">‹</button>
      <h1 class="cs-title">{{ t('crossSwap.title') }}</h1>
    </header>

    <!-- 源 token 卡 -->
    <div class="cs-card">
      <div class="cs-card-label">{{ t('common.from') }}</div>
      <div class="cs-row">
        <select v-model="fromChain" class="cs-chain-select" @change="resetQuote">
          <option v-for="c in supportedChains" :key="c.id" :value="c.id">{{ c.label }}</option>
        </select>
        <select v-model="fromTokenSymbol" class="cs-token-select" @change="resetQuote">
          <option v-for="t in fromTokenList" :key="t.symbol" :value="t.symbol">{{ t.symbol }}</option>
        </select>
      </div>
      <input
        v-model="fromAmount"
        type="text"
        class="cs-amount-input"
        placeholder="0.0"
        inputmode="decimal"
        @input="resetQuote"
      />
    </div>

    <!-- 中间方向箭头 -->
    <div class="cs-divider">
      <button class="cs-swap-btn" @click="swapDirection" :title="t('crossSwap.swap_btn_title')">⇅</button>
    </div>

    <!-- 目标 token 卡 -->
    <div class="cs-card">
      <div class="cs-card-label">{{ t('common.to_label') }}</div>
      <div class="cs-row">
        <select v-model="toChain" class="cs-chain-select" @change="resetQuote">
          <option v-for="c in supportedChains" :key="c.id" :value="c.id">{{ c.label }}</option>
        </select>
        <select v-model="toTokenSymbol" class="cs-token-select" @change="resetQuote">
          <option v-for="t in toTokenList" :key="t.symbol" :value="t.symbol">{{ t.symbol }}</option>
        </select>
      </div>
      <div class="cs-receive">
        <span v-if="quote" class="cs-receive-amt">≈ {{ formatAmount(quote.toAmountEstimated, quote.toToken.decimals) }}</span>
        <span v-else class="cs-receive-empty">{{ t('crossSwap.receive_empty') }}</span>
      </div>
    </div>

    <!-- 报价按钮 -->
    <button
      v-if="!quote"
      class="cs-action-btn"
      :disabled="!canQuote || quoting"
      @click="onQuote">
      {{ quoting ? t('crossSwap.btn_quoting') : t('crossSwap.btn_get_quote') }}
    </button>

    <!-- 报价详情 -->
    <div v-if="quote" class="cs-quote-detail">
      <div class="cs-quote-row">
        <span class="cs-quote-label">{{ t('crossSwap.q_bridge') }}</span>
        <strong>{{ quote.bridgeUsed || t('crossSwap.q_default_route') }}</strong>
      </div>
      <div class="cs-quote-row">
        <span class="cs-quote-label">{{ t('crossSwap.q_min_recv') }}</span>
        <strong>{{ formatAmount(quote.toAmountMin, quote.toToken.decimals) }} {{ quote.toToken.symbol }}</strong>
      </div>
      <div class="cs-quote-row">
        <span class="cs-quote-label">{{ t('crossSwap.q_eta') }}</span>
        <strong>{{ formatDuration(quote.estimatedDurationSec) }}</strong>
      </div>
      <div class="cs-quote-row">
        <span class="cs-quote-label">{{ t('crossSwap.q_total_gas') }}</span>
        <strong>~ ${{ quote.gasUsd.toFixed(2) }}</strong>
      </div>
      <div class="cs-quote-row" v-if="quote.needApprove">
        <span class="cs-quote-label">{{ t('crossSwap.q_need_approve') }}</span>
        <strong style="color: var(--orange)">{{ t('crossSwap.q_need_approve_yes') }}</strong>
      </div>
    </div>

    <!-- 执行按钮 -->
    <button
      v-if="quote"
      class="cs-action-btn primary"
      :disabled="executing"
      @click="onExecute">
      {{ executing ? t('crossSwap.btn_executing') : (quote.needApprove ? t('crossSwap.btn_approve_swap') : t('crossSwap.btn_swap')) }}
    </button>

    <button
      v-if="quote"
      class="cs-action-btn light"
      @click="resetQuote">
      {{ t('crossSwap.btn_requote') }}
    </button>

    <!-- 错误 (统一 ErrorBanner) -->
    <ErrorBanner
      v-if="errorMsg"
      severity="error"
      :message="errorMsg"
      closable
      @close="errorMsg = ''"
    />

    <!-- 成功 + 状态跟踪 -->
    <div v-if="successInfo" class="cs-success">
      <div class="cs-success-icon">✓</div>
      <div class="cs-success-title">{{ t('crossSwap.success_title') }}</div>
      <a :href="successInfo.explorerUrl" target="_blank" class="cs-success-link">
        {{ t('crossSwap.success_src_tx', { hash: successInfo.shortHash }) }}
      </a>
      <div v-if="bridgeStatus" class="cs-bridge-status">
        <span class="cs-bridge-dot" :class="bridgeStatus.status.toLowerCase()"></span>
        {{ t('crossSwap.bridge_status') }} <strong>{{ bridgeStatusLabel }}</strong>
        <span v-if="bridgeStatus.toTxHash" class="cs-bridge-totx">
          {{ t('crossSwap.bridge_to_tx', { hash: bridgeStatus.toTxHash.slice(0, 10) }) }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '../stores/useToastStore'
import ErrorBanner from '@/components/ErrorBanner.vue'
import {

  getCrossChainQuote,
  executeCrossChainSwap,
  trackCrossChainStatus,
  type CrossChainSwapQuote,
} from '../services/crossChainSwapService'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()

// LiFi 收录的 8 大 EVM 链
const supportedChains = [
  { id: 'ethereum',  label: 'Ethereum' },
  { id: 'bsc',       label: 'BSC' },
  { id: 'polygon',   label: 'Polygon' },
  { id: 'arbitrum',  label: 'Arbitrum' },
  { id: 'optimism',  label: 'Optimism' },
  { id: 'base',      label: 'Base' },
  { id: 'avalanche', label: 'Avalanche' },
]

// 简化 token list (按链): native + USDC + USDT
// LiFi native 用 0xeeee...eeee 占位地址
const NATIVE = '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'
type TokenDef = { symbol: string; address: string; decimals: number }
const TOKENS_BY_CHAIN: Record<string, TokenDef[]> = {
  ethereum: [
    { symbol: 'ETH',  address: NATIVE, decimals: 18 },
    { symbol: 'USDC', address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', decimals: 6 },
    { symbol: 'USDT', address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6 },
  ],
  bsc: [
    { symbol: 'BNB',  address: NATIVE, decimals: 18 },
    { symbol: 'USDC', address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', decimals: 18 },
    { symbol: 'USDT', address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18 },
  ],
  polygon: [
    { symbol: 'MATIC', address: NATIVE, decimals: 18 },
    { symbol: 'USDC',  address: '0x3c499c542cef5e3811e1192ce70d8cc03d5c3359', decimals: 6 },
    { symbol: 'USDT',  address: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', decimals: 6 },
  ],
  arbitrum: [
    { symbol: 'ETH',  address: NATIVE, decimals: 18 },
    { symbol: 'USDC', address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', decimals: 6 },
    { symbol: 'USDT', address: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9', decimals: 6 },
  ],
  optimism: [
    { symbol: 'ETH',  address: NATIVE, decimals: 18 },
    { symbol: 'USDC', address: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', decimals: 6 },
  ],
  base: [
    { symbol: 'ETH',  address: NATIVE, decimals: 18 },
    { symbol: 'USDC', address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', decimals: 6 },
  ],
  avalanche: [
    { symbol: 'AVAX', address: NATIVE, decimals: 18 },
    { symbol: 'USDC', address: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E', decimals: 6 },
  ],
}

const fromChain = ref('arbitrum')
const toChain = ref('polygon')
const fromTokenSymbol = ref('USDC')
const toTokenSymbol = ref('USDT')
const fromAmount = ref('')

const fromTokenList = computed(() => TOKENS_BY_CHAIN[fromChain.value] ?? [])
const toTokenList = computed(() => TOKENS_BY_CHAIN[toChain.value] ?? [])

const fromTokenDef = computed(() =>
  fromTokenList.value.find(t => t.symbol === fromTokenSymbol.value)
)
const toTokenDef = computed(() =>
  toTokenList.value.find(t => t.symbol === toTokenSymbol.value)
)

const quote = ref<CrossChainSwapQuote | null>(null)
const quoting = ref(false)
const executing = ref(false)
const errorMsg = ref('')
const successInfo = ref<{ explorerUrl: string; shortHash: string; txHash: string } | null>(null)
const bridgeStatus = ref<{ status: string; substatus?: string; toTxHash?: string } | null>(null)
let bridgePollTimer: number | null = null

const canQuote = computed(() => {
  if (!fromAmount.value || isNaN(parseFloat(fromAmount.value)) || parseFloat(fromAmount.value) <= 0) return false
  if (fromChain.value === toChain.value && fromTokenSymbol.value === toTokenSymbol.value) return false
  if (!fromTokenDef.value || !toTokenDef.value) return false
  return true
})

const bridgeStatusLabel = computed(() => {
  if (!bridgeStatus.value) return ''
  const s = bridgeStatus.value.status
  if (s === 'DONE') return t('crossSwap.status_done')
  if (s === 'FAILED') return t('crossSwap.status_failed')
  return t('crossSwap.status_pending')
})

function resetQuote() {
  quote.value = null
  errorMsg.value = ''
}

function swapDirection() {
  const tmpChain = fromChain.value
  const tmpToken = fromTokenSymbol.value
  fromChain.value = toChain.value
  fromTokenSymbol.value = toTokenSymbol.value
  toChain.value = tmpChain
  toTokenSymbol.value = tmpToken
  resetQuote()
}

async function onQuote() {
  if (!canQuote.value) return
  errorMsg.value = ''
  quoting.value = true
  try {
    const evmSvc = await import('../wallet/evm/evmService')
    const myAddr = evmSvc.getAddress()
    if (!myAddr) {
      throw new Error(t('crossSwap.err_unlock_evm'))
    }
    const fromTk = fromTokenDef.value!
    const rawAmt = BigInt(Math.round(parseFloat(fromAmount.value) * (10 ** fromTk.decimals))).toString()
    const q = await getCrossChainQuote({
      fromChain: fromChain.value,
      toChain: toChain.value,
      fromToken: fromTk.address,
      toToken: toTokenDef.value!.address,
      fromAmount: rawAmt,
      fromAddress: myAddr,
      slippage: 0.005,
    })
    if (!q) {
      throw new Error(t('crossSwap.err_no_route'))
    }
    quote.value = q
  } catch (err: any) {
    errorMsg.value = err.message ?? String(err)
    toast.error(t('crossSwap.toast_quote_failed', { msg: errorMsg.value.slice(0, 80) }))
  } finally {
    quoting.value = false
  }
}

async function onExecute() {
  if (!quote.value) return
  errorMsg.value = ''
  executing.value = true
  try {
    const r = await executeCrossChainSwap(quote.value, fromChain.value)
    successInfo.value = {
      explorerUrl: r.explorerUrl,
      shortHash: r.txHash.slice(0, 10) + '...' + r.txHash.slice(-6),
      txHash: r.txHash,
    }
    toast.success(t('crossSwap.toast_started'))

    // 写入 pendingTxs
    try {
      const { usePendingTxs } = await import('../composables/usePendingTxs')
      usePendingTxs().addPendingTx({
        txid: r.txHash,
        chainId: fromChain.value,
        type: 'swap',
        ticker: `${fromTokenSymbol.value}→${toTokenSymbol.value}@${toChain.value}`,
        amount: parseFloat(fromAmount.value),
      })
    } catch { /* ignore */ }

    // 启动桥状态轮询 (15s 一次, 直到 DONE/FAILED)
    bridgePollTimer = window.setInterval(async () => {
      try {
        const status = await trackCrossChainStatus(r.txHash, fromChain.value, toChain.value)
        if (status) {
          bridgeStatus.value = status
          if (status.status === 'DONE' || status.status === 'FAILED') {
            if (bridgePollTimer !== null) {
              window.clearInterval(bridgePollTimer)
              bridgePollTimer = null
            }
            if (status.status === 'DONE') toast.success(t('crossSwap.toast_done', { token: toTokenSymbol.value, chain: toChain.value }))
            else toast.error(t('crossSwap.toast_failed'))
          }
        }
      } catch { /* silent */ }
    }, 15000) as unknown as number
  } catch (err: any) {
    errorMsg.value = err.message ?? String(err)
    toast.error(t('crossSwap.toast_exec_failed', { msg: errorMsg.value.slice(0, 80) }))
  } finally {
    executing.value = false
  }
}

function formatAmount(raw: string, decimals: number): string {
  if (!raw) return '0'
  const n = Number(BigInt(raw)) / (10 ** decimals)
  return n.toLocaleString('en-US', { maximumFractionDigits: 6 })
}

function formatDuration(sec: number): string {
  if (sec < 60) return t('crossSwap.duration_sec', { n: sec })
  if (sec < 3600) return t('crossSwap.duration_min', { n: Math.round(sec / 60) })
  return t('crossSwap.duration_hr', { n: (sec / 3600).toFixed(1) })
}

function goBack() {
  if (bridgePollTimer !== null) {
    window.clearInterval(bridgePollTimer)
    bridgePollTimer = null
  }
  safeBack(router, 'cross-chain-swap')
}

onUnmounted(() => {
  if (bridgePollTimer !== null) {
    window.clearInterval(bridgePollTimer)
    bridgePollTimer = null
  }
})
</script>

<style scoped>
.cs-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 60px;
}
.cs-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 16px;
}
.cs-back {
  background: none; border: none;
  font-size: 28px;
  color: var(--text);
  cursor: pointer;
  width: 32px; height: 32px;
}
.cs-title {
  flex: 1;
  font-size: 18px; font-weight: 700;
  margin: 0;
}

.cs-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 14px;
  padding: 14px;
  margin-bottom: 4px;
}
.cs-card-label {
  font-size: 12px;
  color: var(--sub, #888);
  margin-bottom: 8px;
  font-weight: 500;
}
.cs-row {
  display: flex; gap: 8px;
  margin-bottom: 8px;
}
.cs-chain-select, .cs-token-select {
  flex: 1;
  padding: 9px 10px;
  border: 1px solid var(--line, #333);
  background: var(--bg, #0d0d0f);
  color: var(--text);
  border-radius: 8px;
  font-size: 13px;
}
.cs-amount-input {
  width: 100%;
  padding: 12px;
  border: 1px solid var(--line, #333);
  border-radius: 8px;
  background: var(--bg);
  color: var(--text);
  font-size: 18px;
  font-weight: 600;
  font-family: 'SF Mono', monospace;
  box-sizing: border-box;
  outline: none;
}
.cs-amount-input:focus { border-color: var(--orange, #f7931a); }

.cs-divider {
  display: flex;
  justify-content: center;
  margin: 4px 0;
}
.cs-swap-btn {
  width: 36px; height: 36px;
  border-radius: 50%;
  background: var(--card, #1c1c21);
  border: 2px solid var(--line, #333);
  color: var(--orange, #f7931a);
  font-size: 18px;
  cursor: pointer;
}
.cs-swap-btn:hover {
  transform: rotate(180deg);
  transition: transform 0.3s;
}

.cs-receive {
  padding: 10px 0;
  font-size: 18px;
  font-weight: 600;
}
.cs-receive-amt { color: var(--orange, #f7931a); }
.cs-receive-empty {
  color: var(--sub, #888);
  font-weight: 400;
  font-size: 14px;
}

.cs-quote-detail {
  background: rgba(247, 147, 26, 0.06);
  border: 1px solid rgba(247, 147, 26, 0.2);
  border-radius: 10px;
  padding: 12px 14px;
  margin: 14px 0;
  display: flex; flex-direction: column; gap: 6px;
}
.cs-quote-row {
  display: flex; justify-content: space-between;
  font-size: 13px;
}
.cs-quote-label { color: var(--sub, #888); }

.cs-action-btn {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 12px;
  font-size: 15px; font-weight: 700;
  cursor: pointer;
  margin-top: 12px;
}
.cs-action-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.cs-action-btn:not(.light):not(.primary) {
  background: var(--orange, #f7931a);
  color: #fff;
}
.cs-action-btn.primary {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
}
.cs-action-btn.light {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  color: var(--text);
}

.cs-error {
  margin-top: 12px;
  font-size: 12px;
  color: #F45B73;
  background: rgba(244, 91, 115, 0.08);
  padding: 10px 12px;
  border-radius: 8px;
}

.cs-success {
  margin-top: 16px;
  padding: 16px;
  background: rgba(25, 195, 125, 0.08);
  border: 1px solid rgba(25, 195, 125, 0.3);
  border-radius: 12px;
  text-align: center;
}
.cs-success-icon { font-size: 32px; color: #19C37D; }
.cs-success-title { font-weight: 700; margin: 4px 0; }
.cs-success-link {
  color: var(--orange);
  font-family: monospace;
  font-size: 12px;
  text-decoration: none;
}
.cs-bridge-status {
  margin-top: 10px;
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  font-size: 12px;
  display: flex; align-items: center; gap: 6px;
  justify-content: center;
}
.cs-bridge-dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  background: #f7931a;
  animation: pulse 1.5s infinite;
}
.cs-bridge-dot.done { background: #19C37D; animation: none; }
.cs-bridge-dot.failed { background: #F45B73; animation: none; }
@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
.cs-bridge-totx {
  font-family: monospace;
  font-size: 11px;
  color: var(--sub);
}
</style>
