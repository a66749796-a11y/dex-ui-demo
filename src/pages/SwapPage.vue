<template>
  <div class="swap-page">
    <header class="swap-top">
      <button class="swap-back" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
      <h1 class="swap-title">{{ t('swap.title') }}</h1>
      <button class="swap-cross-btn" @click="$router.push('/swap/cross-chain')" :title="t('swapPage.cross_chain_title')">
        {{ t('swapPage.cross_chain_btn') }}
      </button>
      <button class="swap-settings" @click="settingsOpen = !settingsOpen" :title="t('swapPage.settings_title')">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33"/></svg>
      </button>
    </header>

    <div class="swap-body">
      <!-- 滑点设置 -->
      <transition name="slide">
        <div v-if="settingsOpen" class="swap-settings-panel">
          <div class="setting-row">
            <span class="setting-label">{{ t('swapPage.slippage_label') }}</span>
            <div class="setting-options">
              <button
                v-for="s in slippageOptions"
                :key="s"
                :class="['slip-btn', { active: slippage === s }]"
                @click="slippage = s">
                {{ s }}%
              </button>
              <input
                v-model.number="slippage"
                type="text" inputmode="decimal"
                min="0.1"
                max="50"
                step="0.1"
                class="slip-input"
                :placeholder="t('common.custom')" />
            </div>
          </div>
          <div class="setting-row">
            <span class="setting-label">{{ t('swapPage.deadline_label') }}</span>
            <input
              v-model.number="deadlineMin"
              type="text" inputmode="decimal"
              min="1"
              max="60"
              class="deadline-input" />
            <span class="deadline-suffix">{{ t('swapPage.deadline_min') }}</span>
          </div>
        </div>
      </transition>

      <!-- From -->
      <div class="swap-card">
        <div class="card-head">
          <span class="card-label">{{ t('common.from') }}</span>
          <span class="card-balance">{{ t('swapPage.balance_prefix') }} {{ fromBalance }}</span>
        </div>
        <div class="card-row">
          <button class="token-picker" @click="openTokenPicker('from')">
            <span class="token-symbol">{{ fromToken.symbol }}</span>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <input
            v-model="fromAmount"
            type="text" inputmode="decimal"
            min="0"
            step="any"
            class="amount-input"
            placeholder="0.0"
            @input="onFromAmountInput" />
        </div>
        <div class="card-foot">
          <span class="fiat-est">≈ {{ fromFiat }}</span>
          <button class="max-btn" @click="useMax">{{ t('common.max') }}</button>
        </div>
      </div>

      <!-- 兑换图标 -->
      <div class="swap-arrow" @click="swapTokens">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M7 16V4m0 0L3 8m4-4l4 4"/><path d="M17 8v12m0 0l4-4m-4 4l-4-4"/></svg>
      </div>

      <!-- To -->
      <div class="swap-card">
        <div class="card-head">
          <span class="card-label">{{ t('common.to_label') }}</span>
          <span class="card-balance">{{ t('swapPage.balance_prefix') }} {{ toBalance }}</span>
        </div>
        <div class="card-row">
          <button class="token-picker" @click="openTokenPicker('to')">
            <span class="token-symbol">{{ toToken.symbol }}</span>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <div class="amount-input quote-display">{{ quoteLoading ? '…' : (toAmount || '0.0') }}</div>
        </div>
        <div class="card-foot">
          <span class="fiat-est">≈ {{ toFiat }}</span>
        </div>
      </div>

      <!-- 报价详情 -->
      <div v-if="quoteRoute" class="quote-info">
        <div class="quote-row">
          <span>{{ t('common.price') }}</span>
          <span>1 {{ fromToken.symbol }} ≈ {{ priceText }} {{ toToken.symbol }}</span>
        </div>
        <div class="quote-row">
          <span>{{ t('swap.slippage') }}</span>
          <span>{{ slippage }}%</span>
        </div>
        <div class="quote-row">
          <span>{{ t('swapPage.min_received') }}</span>
          <span>{{ minReceived }} {{ toToken.symbol }}</span>
        </div>
        <div class="quote-row">
          <span>{{ t('swapPage.route_label') }}</span>
          <span class="route-text">{{ quoteRoute }}</span>
        </div>
      </div>

      <!-- 提示 -->
      <div class="swap-hint">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
        <span>{{ hint }}</span>
      </div>

      <!-- 主按钮 -->
      <button
        class="swap-btn"
        :disabled="!canSwap || swapping"
        @click="onSwap">
        {{ buttonLabel }}
      </button>
    </div>

    <!-- Token Picker Sheet (token 列表 + 搜索 + 余额) -->
    <transition name="picker-fade">
      <div v-if="pickerOpen" class="picker-mask" @click="pickerOpen = false">
        <div class="picker-sheet" @click.stop>
          <div class="picker-handle"></div>
          <div class="picker-title">{{ t('swap.select_token') }}</div>
          <input v-model="pickerSearch" type="text" class="picker-search" :placeholder="t('swapPage.picker_search_placeholder')" />
          <div class="picker-list">
            <div
              v-for="tk in filteredTokens"
              :key="tk.symbol"
              class="picker-row"
              @click="onPickToken(tk)">
              <div class="picker-token-info">
                <div class="picker-token-symbol">{{ tk.symbol }}</div>
                <div class="picker-token-name">{{ tk.name }}</div>
              </div>
              <div class="picker-token-balance">{{ tk.balance ?? '0' }}</div>
            </div>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useChainStore } from '../stores/useChainStore'

import { useWalletStore } from '../stores/useWalletStore'
import { usePriceStore } from '../stores/usePriceStore'
import { useFiat } from '../utils/useFiat'
import { useSubmitGuard } from '@/composables/useSubmitGuard'
import { useModal } from '@/composables/useModal'
import { checkSwapRisks, maxRiskLevel, tokenKey } from '@/utils/swapRiskCheck'
import { toast } from '../stores/useToastStore'
import { haptic } from '../utils/haptic'
import {
  oneInchQuote,
  oneInchBuildSwapTx,
  oneInchTokenList,
  jupiterQuote,
  jupiterBuildSwapTx,
  jupiterTokenList,
  selectAggregator,
  ONEINCH_CHAIN_IDS,
  type AggregatorToken,
} from '../services/dexAggregator'
import * as evmService from '../wallet/evm/evmService'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()
const route = useRoute()
const chainStore = useChainStore()
const walletStore = useWalletStore()
const priceStore = usePriceStore()

interface SwapToken {
  symbol: string
  name: string
  decimals: number
  balance?: string
  contractAddress?: string  // ERC-20 / SPL token 合约地址 (native 不需要)
  isNative?: boolean
}

// 默认 token (按当前链, 主流币种 + 稳定币)
const defaultTokensByChain: Record<string, SwapToken[]> = {
  bitcoin: [
    { symbol: 'BTC',  name: 'Bitcoin',     decimals: 8, isNative: true },
    { symbol: 'ORDI', name: 'Ordinals',    decimals: 18 },
    { symbol: 'SATS', name: 'SATS',        decimals: 18 },
    { symbol: 'RATS', name: 'Rats',        decimals: 18 },
  ],
  ethereum: [
    { symbol: 'ETH',  name: 'Ether',       decimals: 18, isNative: true },
    { symbol: 'WETH', name: 'Wrapped Ether', decimals: 18, contractAddress: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2' },
    { symbol: 'USDT', name: 'Tether',      decimals: 6, contractAddress: '0xdAC17F958D2ee523a2206206994597C13D831ec7' },
    { symbol: 'USDC', name: 'USD Coin',    decimals: 6, contractAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' },
    { symbol: 'WBTC', name: 'Wrapped BTC', decimals: 8, contractAddress: '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599' },
    { symbol: 'DAI',  name: 'Dai',         decimals: 18, contractAddress: '0x6B175474E89094C44Da98b954EedeAC495271d0F' },
    { symbol: 'UNI',  name: 'Uniswap',     decimals: 18, contractAddress: '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984' },
  ],
  bsc: [
    { symbol: 'BNB',  name: 'BNB',         decimals: 18, isNative: true },
    { symbol: 'WBNB', name: 'Wrapped BNB', decimals: 18, contractAddress: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c' },
    { symbol: 'USDT', name: 'Tether',      decimals: 18, contractAddress: '0x55d398326f99059fF775485246999027B3197955' },
    { symbol: 'USDC', name: 'USD Coin',    decimals: 18, contractAddress: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d' },
    { symbol: 'BUSD', name: 'Binance USD', decimals: 18, contractAddress: '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56' },
    { symbol: 'CAKE', name: 'PancakeSwap', decimals: 18, contractAddress: '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82' },
  ],
  polygon: [
    { symbol: 'MATIC', name: 'Polygon',    decimals: 18, isNative: true },
    { symbol: 'USDT',  name: 'Tether',     decimals: 6, contractAddress: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F' },
    { symbol: 'USDC',  name: 'USD Coin',   decimals: 6, contractAddress: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359' },
    { symbol: 'WETH',  name: 'Wrapped ETH', decimals: 18, contractAddress: '0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619' },
  ],
  arbitrum: [
    { symbol: 'ETH',  name: 'Ether',       decimals: 18, isNative: true },
    { symbol: 'USDT', name: 'Tether',      decimals: 6, contractAddress: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9' },
    { symbol: 'USDC', name: 'USD Coin',    decimals: 6, contractAddress: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831' },
    { symbol: 'ARB',  name: 'Arbitrum',    decimals: 18, contractAddress: '0x912CE59144191C1204E64559FE8253a0e49E6548' },
  ],
  optimism: [
    { symbol: 'ETH',  name: 'Ether',       decimals: 18, isNative: true },
    { symbol: 'USDT', name: 'Tether',      decimals: 6, contractAddress: '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58' },
    { symbol: 'USDC', name: 'USD Coin',    decimals: 6, contractAddress: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85' },
    { symbol: 'OP',   name: 'Optimism',    decimals: 18, contractAddress: '0x4200000000000000000000000000000000000042' },
  ],
  base: [
    { symbol: 'ETH',  name: 'Ether',       decimals: 18, isNative: true },
    { symbol: 'USDC', name: 'USD Coin',    decimals: 6, contractAddress: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' },
    { symbol: 'WETH', name: 'Wrapped ETH', decimals: 18, contractAddress: '0x4200000000000000000000000000000000000006' },
  ],
  avalanche: [
    { symbol: 'AVAX', name: 'Avalanche',   decimals: 18, isNative: true },
    { symbol: 'USDT', name: 'Tether',      decimals: 6, contractAddress: '0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7' },
    { symbol: 'USDC', name: 'USD Coin',    decimals: 6, contractAddress: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E' },
  ],
  solana: [
    { symbol: 'SOL',  name: 'Solana',      decimals: 9, isNative: true },
    { symbol: 'USDC', name: 'USD Coin',    decimals: 6, contractAddress: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
    { symbol: 'USDT', name: 'Tether',      decimals: 6, contractAddress: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB' },
    { symbol: 'JUP',  name: 'Jupiter',     decimals: 6, contractAddress: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' },
    { symbol: 'BONK', name: 'Bonk',        decimals: 5, contractAddress: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  ],
}

// 动态 token (从 1inch / Jupiter API 拉, 用户搜不到时 fallback)
const dynamicTokens = ref<Record<string, SwapToken[]>>({})
const dynamicLoading = ref(false)

async function loadDynamicTokensForChain(chainId: string) {
  if (dynamicTokens.value[chainId]) return  // 已加载
  if (dynamicLoading.value) return
  dynamicLoading.value = true
  try {
    let agg: AggregatorToken[] = []
    if (chainId === 'solana') {
      agg = await jupiterTokenList()
    } else if (ONEINCH_CHAIN_IDS[chainId]) {
      agg = await oneInchTokenList(ONEINCH_CHAIN_IDS[chainId])
    }
    if (agg.length > 0) {
      dynamicTokens.value[chainId] = agg.map(a => ({
        symbol: a.symbol,
        name: a.name,
        decimals: a.decimals,
        contractAddress: a.contractAddress,
      }))
    }
  } catch (err) {
    console.warn('[swap] dynamic token load failed:', err)
  } finally {
    dynamicLoading.value = false
  }
}

const tokensList = computed<SwapToken[]>(() => {
  const chainId = chainStore.activeChainId
  const defaults = defaultTokensByChain[chainId] ?? defaultTokensByChain.bitcoin
  const dyn = dynamicTokens.value[chainId] ?? []
  // 按 contractAddress (lowercase) 去重, default 优先
  const seen = new Set<string>()
  const result: SwapToken[] = []
  for (const t of defaults) {
    const key = t.contractAddress?.toLowerCase() ?? `__native_${t.symbol}`
    if (seen.has(key)) continue
    seen.add(key); result.push(t)
  }
  for (const t of dyn) {
    const key = t.contractAddress?.toLowerCase() ?? `__native_${t.symbol}`
    if (seen.has(key)) continue
    seen.add(key); result.push(t)
  }
  return result
})

const fromToken = ref<SwapToken>(tokensList.value[0])
const toToken = ref<SwapToken>(tokensList.value[1] ?? tokensList.value[0])
const fromAmount = ref<string>('')
const toAmount = ref<string>('')
const slippage = ref(0.5)
const deadlineMin = ref(20)
const slippageOptions = [0.1, 0.5, 1, 3]
const quoteLoading = ref(false)
const quoteRoute = ref('')
// : 最近一次报价的滑点 (Jupiter priceImpactPct), 给 swap risk check 用
const lastPriceImpactPct = ref<number | undefined>(undefined)
const swapping = ref(false)
const settingsOpen = ref(false)

watch(() => chainStore.activeChainId, (newId) => {
  // 切链时重置
  fromToken.value = tokensList.value[0]
  toToken.value = tokensList.value[1] ?? tokensList.value[0]
  fromAmount.value = ''
  toAmount.value = ''
  quoteRoute.value = ''
  // 后台预加载新链的动态 token list
  loadDynamicTokensForChain(newId)
})

// 真余额: BTC 走 walletStore; EVM native/ERC20 走 evmService; Solana native/SPL 走 solService.
// 在 fromToken / toToken / chain 切换时异步刷新, 写回 token.balance.
async function loadBalanceForToken(tk: SwapToken): Promise<string> {
  const chainId = chainStore.activeChainId
  // BTC 主网原生 → walletStore.balance.total (sats)
  if (chainId === 'bitcoin' && tk.isNative) {
    const sats = walletStore.balance?.total ?? 0
    return (sats / 1e8).toFixed(8)
  }
  // DEMO L2 原生
  if (chainId === 'dex-l2' && tk.isNative) {
    const sats = walletStore.balance?.total ?? 0
    return (sats / 1e8).toFixed(8)
  }
  // Solana
  if (chainId === 'solana') {
    try {
      const { call: solCall } = await import('../wallet/sol/solProxy')
      const owner: string = await solCall('getAddress')
      if (!owner) return '0'
      if (tk.isNative) {
        const { getBalanceSOL } = await import('../wallet/sol/solService')
        return await getBalanceSOL(owner)
      }
      if (tk.contractAddress) {
        const { getSplBalance } = await import('../wallet/sol/solService')
        return await getSplBalance(owner, tk.contractAddress)
      }
    } catch (e) { console.warn('[swap] sol balance failed:', e) }
    return '0'
  }
  // EVM 系 (ethereum / bsc / polygon / arbitrum / optimism / base / avalanche / 自定义)
  try {
    const evmAddr = evmService.getAddress()
    if (!evmAddr) return '0'
    if (tk.isNative) {
      return await evmService.getBalance(chainId, evmAddr)
    }
    if (tk.contractAddress) {
      const raw = await evmService.getErc20Balance(chainId, tk.contractAddress, evmAddr)
      // raw 是最小单位字符串 (BigInt), 按 decimals 还原
      const big = BigInt(raw || '0')
      const div = 10n ** BigInt(tk.decimals || 18)
      const whole = big / div
      const rem = big % div
      const remStr = rem.toString().padStart(Number(tk.decimals || 18), '0').slice(0, 6).replace(/0+$/, '')
      return remStr ? `${whole}.${remStr}` : whole.toString()
    }
  } catch (e) { console.warn('[swap] evm balance failed:', e) }
  return tk.balance ?? '0'
}

const fromBalance = ref('0')
const toBalance = ref('0')

async function refreshFromBalance() { fromBalance.value = await loadBalanceForToken(fromToken.value) }
async function refreshToBalance() { toBalance.value = await loadBalanceForToken(toToken.value) }

watch(fromToken, () => { void refreshFromBalance() }, { immediate: true })
watch(toToken,   () => { void refreshToBalance() },   { immediate: true })
watch(() => chainStore.activeChainId, () => {
  // chain 切换后 token 列表会被重置, 再触一次余额拉取兜底
  void refreshFromBalance(); void refreshToBalance()
})

// 法币估算 (v3.3 跟随 useDisplayCurrencyStore 响应切换)
const fiat = useFiat()
const fromFiat = computed(() => {
  const amt = parseFloat(fromAmount.value) || 0
  const p = priceStore.bySymbol(fromToken.value.symbol)
  return p ? fiat.fromCny(amt * p.cny, { fractionDigits: 2 }) : '—'
})
const toFiat = computed(() => {
  const amt = parseFloat(toAmount.value) || 0
  const p = priceStore.bySymbol(toToken.value.symbol)
  return p ? fiat.fromCny(amt * p.cny, { fractionDigits: 2 }) : '—'
})

const priceText = computed(() => {
  const fAmt = parseFloat(fromAmount.value) || 0
  const tAmt = parseFloat(toAmount.value) || 0
  if (fAmt > 0 && tAmt > 0) return (tAmt / fAmt).toFixed(6)
  return '—'
})
const minReceived = computed(() => {
  const tAmt = parseFloat(toAmount.value) || 0
  return (tAmt * (1 - slippage.value / 100)).toFixed(6)
})

const canSwap = computed(() =>
  fromToken.value.symbol !== toToken.value.symbol &&
  parseFloat(fromAmount.value) > 0 &&
  parseFloat(toAmount.value) > 0 &&
  walletStore.isConnected
)

const buttonLabel = computed(() => {
  if (!walletStore.isConnected) return t('swapPage.btn_no_wallet')
  if (fromToken.value.symbol === toToken.value.symbol) return t('swapPage.btn_diff_token')
  if (!parseFloat(fromAmount.value)) return t('swapPage.btn_input_amount')
  if (swapping.value) return t('swapPage.btn_swapping')
  return t('swapPage.btn_swap_pair', { from: fromToken.value.symbol, to: toToken.value.symbol })
})

const hint = computed(() => {
  if (chainStore.activeChain.kind === 'utxo' && chainStore.activeChainId === 'bitcoin') {
    return t('swapPage.hint_btc')
  }
  if (chainStore.activeChain.kind === 'evm') {
    return t('swapPage.hint_evm')
  }
  if (chainStore.activeChain.kind === 'sol') {
    return t('swapPage.hint_sol')
  }
  return t('swapPage.hint_default')
})

// 缓存 aggregator 原始报价 (供 swap 时构造 tx)
const lastAggregatorQuote = ref<any>(null)

// === 报价 ===
async function fetchQuote() {
  if (!fromAmount.value || parseFloat(fromAmount.value) <= 0) {
    toAmount.value = ''
    quoteRoute.value = ''
    lastAggregatorQuote.value = null
    return
  }
  if (fromToken.value.symbol === toToken.value.symbol) {
    toAmount.value = fromAmount.value
    quoteRoute.value = ''
    lastAggregatorQuote.value = null
    return
  }
  quoteLoading.value = true
  lastAggregatorQuote.value = null
  try {
    const aggKind = selectAggregator(chainStore.activeChainId)
    const fAmt = parseFloat(fromAmount.value)

    // ── EVM: 1inch ──
    if (aggKind === '1inch') {
      const oneInchChainId = ONEINCH_CHAIN_IDS[chainStore.activeChainId]
      if (!oneInchChainId) throw new Error(t('swapPage.err_evm_unsupported'))
      const fromAddr = fromToken.value.contractAddress
        ?? '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'
      const toAddr = toToken.value.contractAddress
        ?? '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'
      const rawAmount = BigInt(Math.floor(fAmt * (10 ** fromToken.value.decimals))).toString()
      const q = await oneInchQuote(oneInchChainId, fromAddr, toAddr, rawAmount)
      const out = Number(q.toAmount) / (10 ** toToken.value.decimals)
      toAmount.value = out.toFixed(6)
      quoteRoute.value = t('swapPage.route_1inch', { n: q.protocols?.length ?? '?' })
      lastAggregatorQuote.value = { kind: '1inch', chainId: oneInchChainId, fromAddr, toAddr, rawAmount, out: q.toAmount }
      return
    }

    // ── Solana: Jupiter ──
    if (aggKind === 'jupiter') {
      const fromMint = fromToken.value.contractAddress
        ?? 'So11111111111111111111111111111111111111112'  // wrapped SOL
      const toMint = toToken.value.contractAddress
        ?? 'So11111111111111111111111111111111111111112'
      const rawAmount = BigInt(Math.floor(fAmt * (10 ** fromToken.value.decimals))).toString()
      const slippageBps = Math.floor(slippage.value * 100)
      const q = await jupiterQuote(fromMint, toMint, rawAmount, slippageBps)
      const out = Number(q.outAmount) / (10 ** toToken.value.decimals)
      toAmount.value = out.toFixed(6)
      const impactNum = parseFloat(q.priceImpactPct)
      lastPriceImpactPct.value = isFinite(impactNum) ? impactNum : undefined
      quoteRoute.value = t('swapPage.route_jupiter', { pct: impactNum.toFixed(2) })
      lastAggregatorQuote.value = { kind: 'jupiter', rawQuote: q.rawQuote }
      return
    }

    // ── BTC / 默认: 用 priceStore 估算 (走 dex AMM) ──
    const fp = priceStore.bySymbol(fromToken.value.symbol)
    const tp = priceStore.bySymbol(toToken.value.symbol)
    if (fp && tp && fp.cny > 0 && tp.cny > 0) {
      const cny = fAmt * fp.cny
      const tAmt = cny / tp.cny
      const after = tAmt * 0.997
      toAmount.value = after.toFixed(6)
      quoteRoute.value = aggKind === 'dex-amm'
        ? t('swapPage.route_dex_amm')
        : t('swapPage.route_cg_estimate', { from: fromToken.value.symbol, to: toToken.value.symbol })
      lastAggregatorQuote.value = { kind: aggKind }
    } else {
      toAmount.value = ''
      quoteRoute.value = t('swapPage.route_no_quote')
    }
  } catch (err: any) {
    console.warn('[swap] quote failed:', err)
    toAmount.value = ''
    quoteRoute.value = t('swapPage.route_quote_failed', { msg: err.message?.slice(0, 60) ?? t('swapPage.unknown_err') })
  } finally {
    quoteLoading.value = false
  }
}

let quoteTimer: number | null = null
function onFromAmountInput() {
  if (quoteTimer) window.clearTimeout(quoteTimer)
  quoteTimer = window.setTimeout(fetchQuote, 300)
}
watch([fromToken, toToken], () => fetchQuote())

function useMax() {
  fromAmount.value = fromBalance.value
  fetchQuote()
}

function swapTokens() {
  haptic.tap()
  const tmp = fromToken.value
  fromToken.value = toToken.value
  toToken.value = tmp
  fromAmount.value = toAmount.value
  toAmount.value = ''
  fetchQuote()
}

// === Token Picker ===
const pickerOpen = ref(false)
const pickerTarget = ref<'from' | 'to'>('from')
const pickerSearch = ref('')

const filteredTokens = computed(() => {
  const k = pickerSearch.value.trim().toLowerCase()
  if (!k) return tokensList.value
  return tokensList.value.filter(t =>
    t.symbol.toLowerCase().includes(k) || t.name.toLowerCase().includes(k)
  )
})

function openTokenPicker(target: 'from' | 'to') {
  pickerTarget.value = target
  pickerSearch.value = ''
  pickerOpen.value = true
  // 后台拉动态 token list, 不阻塞 UI
  loadDynamicTokensForChain(chainStore.activeChainId)
}

function onPickToken(t: SwapToken) {
  if (pickerTarget.value === 'from') fromToken.value = t
  else toToken.value = t
  pickerOpen.value = false
}

// : 防双击 mutex (用户连点会重复 swap, EVM gas 多扣两次)
const swapGuard = useSubmitGuard()

// : swap 前置风险检测
const modal = useModal()

/** default (built-in) token list 的 key 集合, 用于风险检测时识别"非主流币". */
const defaultTokenKeysSet = computed(() => {
  const chainId = chainStore.activeChainId
  const defaults = defaultTokensByChain[chainId] ?? []
  return new Set(defaults.map(t => tokenKey(t.symbol, t.contractAddress)))
})

// === 兑换执行 ===
async function onSwap() {
  if (!canSwap.value) return
  if (!swapGuard.acquire()) return
  haptic.tap()
  swapping.value = true
  try {
    // : 前置风险检测 (非主流币 / 滑点过大), 高风险要用户二次确认
    const risks = checkSwapRisks({
      fromSymbol: fromToken.value.symbol,
      fromContract: fromToken.value.contractAddress,
      toSymbol: toToken.value.symbol,
      toContract: toToken.value.contractAddress,
      defaultTokenKeys: defaultTokenKeysSet.value,
      priceImpactPct: lastPriceImpactPct.value,
      fromAmountRaw: fromAmount.value,
    })
    const top = maxRiskLevel(risks)
    if (top === 'warn' || top === 'danger') {
      const lines = risks.map(r => `• ${r.title}\n  ${r.detail}`).join('\n\n')
      const ok = await modal.confirmSimple({
        title: top === 'danger' ? t('swapPage.risk_dialog_title_danger') : t('swapPage.risk_dialog_title_warn'),
        message: lines + t('swapPage.risk_dialog_msg_suffix'),
        confirmText: top === 'danger' ? t('swapPage.risk_confirm_danger') : t('swapPage.risk_confirm_warn'),
        cancelText: t('swapPage.risk_cancel'),
        danger: top === 'danger',
      })
      if (!ok) {
        haptic.tap()
        return  // finally 会 release guard + 重置 swapping
      }
    }

    // BTC: 走 dex AMM
    if (chainStore.activeChain.kind === 'utxo' && chainStore.activeChainId === 'bitcoin') {
      toast.info(t('swapPage.toast_btc_amm'))
      router.push('/amm/btc-ordi')
      return
    }
    // EVM: 1inch v6 swap
    if (chainStore.activeChain.kind === 'evm') {
      await execute1inchSwap()
      return
    }
    // Solana: Jupiter v6 swap
    if (chainStore.activeChain.kind === 'sol') {
      await executeJupiterSwap()
      return
    }
    toast.warn(t('swapPage.toast_chain_unsupported'))
  } catch (e: any) {
    toast.error(t('swapPage.toast_swap_failed', { err: e?.message ?? e }))
  } finally {
    swapping.value = false
    swapGuard.release()
  }
}

async function execute1inchSwap() {
  const chainId = ONEINCH_CHAIN_IDS[chainStore.activeChainId]
  if (!chainId) throw new Error(t('swapPage.err_evm_unsupported'))
  const evmAddress = evmService.getAddress()
  if (!evmAddress) throw new Error(t('swapPage.err_evm_locked'))

  const fromAddr = fromToken.value.contractAddress
    ?? '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'
  const toAddr = toToken.value.contractAddress
    ?? '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'
  const fAmt = parseFloat(fromAmount.value)
  const rawAmount = BigInt(Math.floor(fAmt * (10 ** fromToken.value.decimals)))

  // 1inch v6 router 地址
  const ONEINCH_ROUTER = '0x111111125421ca6dc452d289314280a0f8842a65'

  // 如非原生币 (ERC-20), 检查 allowance, 不足则 approve
  if (!fromToken.value.isNative && fromAddr !== '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee') {
    const allowance = await evmService.getErc20Allowance(
      chainStore.activeChainId,
      fromAddr,
      evmAddress,
      ONEINCH_ROUTER,
    )
    if (allowance < rawAmount) {
      toast.info(t('swapPage.toast_approve_1inch', { sym: fromToken.value.symbol }))
      const approveTx = await evmService.approveErc20(
        chainStore.activeChainId,
        fromAddr,
        ONEINCH_ROUTER,
        // approve max uint256 (减少未来 swap gas)
        (1n << 256n) - 1n,
      )
      toast.success(t('swapPage.toast_approve_sent', { hash: approveTx.txHash.slice(0, 10) }))
      // 真接: 轮询 allowance 直到 >= rawAmount, 替代原 setTimeout(8000) 假等.
      // 最长 60s × 2s/次 = 30 次. 链高拥堵时让用户重试 (toast 提示超时).
      let confirmed = false
      for (let i = 0; i < 30; i++) {
        await new Promise(r => setTimeout(r, 2000))
        try {
          const a = await evmService.getErc20Allowance(
            chainStore.activeChainId,
            fromAddr,
            evmAddress,
            ONEINCH_ROUTER,
          )
          if (a >= rawAmount) { confirmed = true; break }
        } catch { /* RPC 抖动忽略 */ }
      }
      if (!confirmed) {
        throw new Error(t('swapPage.err_approve_pending', { hash: approveTx.txHash.slice(0, 10) }))
      }
    }
  }

  // 调 1inch 拿 swap calldata
  const swapTx = await oneInchBuildSwapTx(
    chainId,
    fromAddr,
    toAddr,
    rawAmount.toString(),
    evmAddress,
    slippage.value,
  )

  toast.info(t('swapPage.toast_confirm_swap'))
  const result = await evmService.sendContractCall({
    chainId: chainStore.activeChainId,
    to: swapTx.to,
    data: swapTx.data,
    value: swapTx.value,
    gas: swapTx.gas,
    gasPrice: swapTx.gasPrice,
  })

  toast.success(t('swapPage.toast_swap_broadcast', { hash: result.txHash.slice(0, 10) }))
  setTimeout(() => window.open(result.explorerUrl, '_blank'), 800)
}

async function executeJupiterSwap() {
  if (!lastAggregatorQuote.value || lastAggregatorQuote.value.kind !== 'jupiter') {
    throw new Error(t('swapPage.err_no_quote'))
  }

  // 拿 Solana 用户地址
  const { call: solCall } = await import('../wallet/sol/solProxy')
  const userPubkey: string = await solCall('getAddress')
  if (!userPubkey) throw new Error(t('swapPage.err_sol_locked'))

  toast.info(t('swapPage.toast_jupiter_fetch'))
  const swapTx = await jupiterBuildSwapTx(
    lastAggregatorQuote.value.rawQuote,
    userPubkey,
  )

  toast.info(t('swapPage.toast_sign_broadcast'))
  const { signAndSendVersionedTx } = await import('../wallet/sol/solService')
  const signature = await signAndSendVersionedTx(swapTx.swapTransaction)
  toast.success(t('swapPage.toast_swap_broadcast', { hash: signature.slice(0, 12) }))
  setTimeout(() => {
    window.open(`https://solscan.io/tx/${signature}`, '_blank')
  }, 800)
}

function goBack() {
  safeBack(router, 'swap')
}

onMounted(async () => {
  // 处理来自 AssetDetailPage 等的预填: ?from=USDT&chain=ethereum
  const fromQuery = route.query?.from as string | undefined
  const chainQuery = route.query?.chain as string | undefined
  if (chainQuery && chainStore.activeChainId !== chainQuery) {
    // 切链 (会触发 watch 重置 token list)
    chainStore.switchChain(chainQuery)
    await new Promise(r => setTimeout(r, 50))
  }
  if (fromQuery) {
    const matched = tokensList.value.find(t => t.symbol.toUpperCase() === fromQuery.toUpperCase())
    if (matched) {
      fromToken.value = matched
      // 自动挑一个不一样的 to (USDC 优先, 否则下一个)
      const target = tokensList.value.find(t =>
        t.symbol !== matched.symbol && (t.symbol === 'USDC' || t.symbol === 'USDT'),
      ) ?? tokensList.value.find(t => t.symbol !== matched.symbol)
      if (target) toToken.value = target
    }
  }
  // 后台预加载当前链的动态 token list
  loadDynamicTokensForChain(chainStore.activeChainId)
  fetchQuote()
})
</script>

<style scoped>
.swap-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: 80px;
}
.swap-top {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 14px;
}
.swap-back, .swap-settings {
  background: rgba(255, 255, 255, 0.08);
  border: none; border-radius: 12px;
  width: 36px; height: 36px;
  display: flex; align-items: center; justify-content: center;
  color: var(--text, #f5f5f5);
  cursor: pointer;
}
.swap-title {
  font-size: 17px; font-weight: 700;
  margin: 0;
}
.swap-body {
  padding: 0 14px;
  display: flex; flex-direction: column;
  gap: 8px;
}

.swap-settings-panel {
  background: rgba(255,255,255,0.04);
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 8px;
  display: flex; flex-direction: column;
  gap: 10px;
}
.setting-row {
  display: flex; align-items: center; gap: 8px;
}
.setting-label {
  font-size: 12px;
  color: var(--text-2, #888);
  min-width: 70px;
}
.setting-options {
  display: flex; gap: 4px; flex: 1;
  flex-wrap: wrap;
}
.slip-btn {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 4px 10px;
  font-size: 12px;
  color: var(--text, #f5f5f5);
  cursor: pointer;
}
.slip-btn.active {
  background: rgba(247,147,26,0.15);
  border-color: #f7931a;
  color: #f7931a;
}
.slip-input, .deadline-input {
  width: 70px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 4px 8px;
  font-size: 12px;
  color: var(--text, #f5f5f5);
  outline: none;
}
.deadline-suffix { font-size: 12px; color: var(--text-2, #888); }

.swap-card {
  background: rgba(255,255,255,0.04);
  border-radius: 14px;
  padding: 14px;
}
.card-head {
  display: flex; justify-content: space-between;
  font-size: 11px;
  color: var(--text-2, #888);
}
.card-row {
  display: flex; align-items: center; gap: 8px;
  margin-top: 8px;
}
.token-picker {
  display: flex; align-items: center; gap: 4px;
  background: rgba(255, 255, 255, 0.08);
  border: none; border-radius: 999px;
  padding: 6px 10px;
  color: var(--text, #f5f5f5);
  font-size: 16px; font-weight: 700;
  cursor: pointer;
}
.token-symbol { font-weight: 700; }
.amount-input {
  flex: 1; min-width: 0;
  background: transparent;
  border: none;
  color: var(--text, #f5f5f5);
  font-size: 22px; font-weight: 600;
  outline: none;
  text-align: right;
}
.amount-input::-webkit-outer-spin-button,
.amount-input::-webkit-inner-spin-button { display: none; }
.quote-display {
  text-align: right;
  font-size: 22px; font-weight: 600;
  color: var(--text-2, #aaa);
}
.card-foot {
  display: flex; justify-content: space-between; align-items: center;
  margin-top: 8px;
  font-size: 11px; color: var(--text-2, #888);
}
.max-btn {
  background: rgba(247,147,26,0.15);
  color: #f7931a;
  border: none;
  border-radius: 6px;
  padding: 3px 10px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.swap-arrow {
  align-self: center;
  width: 36px; height: 36px;
  border-radius: 50%;
  background: var(--card, #1c1c1f);
  border: 2px solid var(--bg, #0d0d0f);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  margin: -16px 0;
  z-index: 1;
  color: var(--text, #f5f5f5);
}
.swap-arrow:active { transform: rotate(180deg); }

.quote-info {
  background: rgba(255,255,255,0.03);
  border-radius: 10px;
  padding: 10px 14px;
  font-size: 12px;
  display: flex; flex-direction: column; gap: 4px;
  margin-top: 8px;
}
.quote-row {
  display: flex; justify-content: space-between;
  color: var(--text-2, #888);
}
.route-text { color: var(--text, #f5f5f5); }

.swap-hint {
  display: flex; align-items: center; gap: 6px;
  background: rgba(112, 122, 138, 0.08);
  color: #F7931A;
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 11px;
  margin-top: 6px;
  line-height: 1.4;
}

.swap-btn {
  margin-top: 12px;
  background: var(--brand, #f7931a);
  color: #fff;
  border: none;
  border-radius: 14px;
  height: 48px;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
}
.swap-btn:disabled {
  opacity: 0.5; cursor: not-allowed;
}

/* Picker */
.picker-mask {
  position: fixed; inset: 0; z-index: 95;
  background: rgba(0,0,0,0.55);
  display: flex; align-items: flex-end; justify-content: center;
}
.picker-sheet {
  background: var(--bg, #1c1c1f);
  width: 100%; max-width: 480px;
  border-radius: 24px 24px 0 0;
  padding: 8px 18px 24px;
  max-height: 80vh;
  overflow-y: auto;
}
.picker-handle {
  width: 40px; height: 4px; border-radius: 2px;
  background: rgba(255,255,255,0.2);
  margin: 0 auto 16px;
}
.picker-title { font-size: 15px; font-weight: 700; margin-bottom: 12px; }
.picker-search {
  width: 100%;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 10px 14px;
  color: var(--text, #f5f5f5);
  font-size: 14px;
  outline: none;
  margin-bottom: 12px;
  box-sizing: border-box;
}
.picker-list { display: flex; flex-direction: column; }
.picker-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 4px;
  cursor: pointer;
  border-radius: 8px;
}
.picker-row:hover { background: rgba(255,255,255,0.04); }
.picker-token-symbol { font-size: 14px; font-weight: 700; }
.picker-token-name { font-size: 11px; color: var(--text-2, #888); }
.picker-token-balance { font-size: 13px; color: var(--text-2, #aaa); }

.slide-enter-active, .slide-leave-active { transition: all 0.25s; }
.slide-enter-from, .slide-leave-to { opacity: 0; max-height: 0; padding: 0 12px; }

.picker-fade-enter-active, .picker-fade-leave-active { transition: opacity 0.2s; }
.picker-fade-enter-from, .picker-fade-leave-to { opacity: 0; }

/* 跨链交换入口 (LiFi) */
.swap-cross-btn {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.15), rgba(255, 91, 155, 0.15));
  border: 1px solid rgba(247, 147, 26, 0.4);
  color: var(--orange, #f7931a);
  border-radius: 8px;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  margin-right: 8px;
  white-space: nowrap;
  transition: all 0.15s;
}
.swap-cross-btn:hover {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.25), rgba(255, 91, 155, 0.25));
  border-color: var(--orange);
}
</style>
