<!--
  ChainSendPage.vue — 跨链通用发送页 (通用风格).

  路由: /send/chain?chain=ethereum&asset=USDT&contract=0x...
   - 不传参数则按当前 activeChain 的 native token
   - 含 AddressInput (ENS/SNS/TON DNS 自动解析)
   - 链感知 fee 估算

  支持:
   - BTC native (走 walletService.sendBitcoin)
   - EVM native (sendNativeToken)
   - ERC-20 (sendErc20)
   - SOL native + SPL (sendSplToken)
   - TRX + TRC-20 (sendTRX / sendTRC20)
-->
<template>
  <div class="cs-page">
    <header class="cs-top">
      <button class="cs-back" @click="goBack">‹</button>
      <h1 class="cs-title">{{ t('chainSend.title', { symbol: tokenSymbol }) }}</h1>
      <span class="cs-chain-tag">{{ chainLabel }}</span>
    </header>

    <!-- L2 资产分类 Tabs (BRC20/ORDX/Runes, dex-l2 链)- 演示 -->
    <L2AssetsTabs
      v-if="isDexL2Chain"
      :assets="l2Assets"
      :address="userAddress"
      :can-withdraw="true"
      @send="onL2AssetSelect"
      @withdraw="onL2AssetWithdraw"
      @refresh="onL2AssetRefresh"
    />

    <!-- 资产卡 -->
    <div class="cs-asset">
      <div class="cs-asset-row">
        <div class="cs-asset-info">
          <div class="cs-asset-symbol">{{ tokenSymbol }}</div>
          <div class="cs-asset-name">{{ tokenName }}</div>
        </div>
        <div class="cs-asset-bal">
          <div class="cs-bal-label">{{ t('common.balance') }}</div>
          <div class="cs-bal-value">{{ balance }}</div>
        </div>
      </div>
    </div>

    <!-- 接收方 -->
    <div class="cs-section">
      <label class="cs-label">{{ t('chainSend.recipient_label') }}</label>
      <AddressInput
        v-model="toAddress"
        :placeholder="addressPlaceholder"
        :validator="addrValidator"
        :chain-id="chainQuery"
        :invalid-msg="t('chainSend.invalid_chain_msg')"
      />
    </div>

    <!-- 金额 -->
    <div class="cs-section">
      <label class="cs-label">{{ t('common.fiat_amount') }}</label>
      <div class="cs-amount-box">
        <input
          v-model="amount"
          type="text" inputmode="decimal"
          step="any"
          min="0"
          class="cs-amount-input"
          placeholder="0.0"
        />
        <span class="cs-amount-symbol">{{ tokenSymbol }}</span>
        <button class="cs-amount-max" @click="setMax">{{ t('common.max') }}</button>
      </div>
      <div class="cs-amount-fiat" v-if="fiatEstimate">≈ {{ fiatEstimate }}</div>
    </div>

    <!-- 费用 (链感知) -->
    <div class="cs-section">
      <label class="cs-label">{{ t('common.network_fee') }}</label>
      <div class="cs-fee">
        <span>{{ feeLabel }}</span>
        <span class="cs-fee-est">{{ feeEstimate }}</span>
      </div>
    </div>

    <!-- 错误 (统一 ErrorBanner) -->
    <ErrorBanner
      v-if="errorMsg"
      severity="error"
      :title="t('send.failed')"
      :message="errorMsg"
      :retry-label="t('chainSend.retry_label')"
      @retry="onSubmit"
    />

    <!-- 提交 -->
    <button
      class="cs-submit"
      :disabled="!canSubmit || submitting"
      @click="onSubmit">
      {{ submitting ? t('chainSend.btn_sending') : t('chainSend.btn_send', { symbol: tokenSymbol }) }}
    </button>

    <!-- 成功 (用 TransferSuccess 通用组件 + 地址簿入口走 extra-fields slot) -->
    <TransferSuccess
      v-if="successInfo"
      :title="t('chainSend.success_title')"
      :amount="`${amount} ${tokenSymbol}`"
      :to="toAddress"
      :txid="successInfo.shortHash"
      :explorer-url="successInfo.explorerUrl"
      @view-detail="viewExplorer"
      @done="goBack"
    >
      <template #extra-fields>
        <div v-if="canSaveToBook" class="cs-save-book">
          <input
            v-model="newContactLabel"
            type="text"
            class="cs-save-input"
            :placeholder="t('chainSend.save_input_placeholder')"
            maxlength="20"
          />
          <button class="cs-save-btn" @click="saveToAddressBook">{{ t('chainSend.btn_save_book') }}</button>
        </div>
      </template>
    </TransferSuccess>

    <!-- 签名前确认 Sheet -->
    <TxConfirmSheet
      :open="confirmOpen"
      :tx="pendingTxData"
      @confirm="onConfirmTx"
      @cancel="onCancelTx"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useChainStore } from '../stores/useChainStore'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '../utils/explorerUrl'
import { usePriceStore } from '../stores/usePriceStore'
import { useFiat } from '../utils/useFiat'
import { useEvmStore } from '../stores/useEvmStore'
import { useSolStore } from '../stores/useSolStore'
import { useTronStore } from '../stores/useTronStore'
import { toast } from '../stores/useToastStore'
import L2AssetsTabs from "@/components/asset/L2AssetsTabs.vue"
import AddressInput from '../components/AddressInput.vue'
import TxConfirmSheet, { type TxConfirmData } from '../components/TxConfirmSheet.vue'
import { useAddressBookStore } from '../stores/useAddressBookStore'
import TransferSuccess from '@/components/TransferSuccess.vue'
import ErrorBanner from '@/components/ErrorBanner.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
// L2 资产 tabs - 发送页集成币种选择
const isDexL2Chain = computed(() => {
  return (route.query.chain === 'dex-l2') || (chainQuery.value === 'dex-l2')
})
const l2Assets = computed(() => {
  // 数据来源占位: 接 channelStore.assets / chainAssetsStore.assetList 是下一步
  return [] as any[]
})
const userAddress = computed(() => (route.query.address as string) || '')
const onL2AssetSelect = (asset: any) => {
  console.log('[ChainSendPage] L2 asset 选中', asset)
  router.replace({ query: { ...route.query, asset: asset.ticker } })
}
const onL2AssetWithdraw = (asset: any) => {
  router.push({ path: '/send', query: { asset: asset.ticker, amount: String(asset.amount) } })
}
const onL2AssetRefresh = () => {}


const chainStore = useChainStore()
const walletStore = useWalletStore()
const fiat = useFiat()
const priceStore = usePriceStore()
const evmStore = useEvmStore()
const solStore = useSolStore()
const tronStore = useTronStore()
const addressBook = useAddressBookStore()

// === 路由参数解析 ===
const chainQuery = computed(() => (route.query.chain as string) || chainStore.activeChainId)
const assetQuery = computed(() => (route.query.asset as string) || '')
const contractQuery = computed(() => (route.query.contract as string) || '')
const decimalsQuery = computed(() => Number(route.query.decimals) || 0)

const chainConfig = computed(() => chainStore.allChains.find(c => c.id === chainQuery.value))
const chainLabel = computed(() => chainConfig.value?.shortName ?? chainConfig.value?.name ?? chainQuery.value)

// === Token 元信息 ===
const isToken = computed(() => !!contractQuery.value)
const tokenSymbol = computed(() => {
  if (assetQuery.value) return assetQuery.value
  return chainConfig.value?.symbol ?? 'BTC'
})
const tokenName = computed(() => isToken.value ? `${tokenSymbol.value} ${t('chainSend.token_contract_suffix')}` : (chainConfig.value?.name ?? t('chainSend.native_token_name')))
const tokenDecimals = computed(() => decimalsQuery.value || (isToken.value ? 6 : (chainConfig.value?.decimals ?? 18)))

// === 余额 ===
const balance = computed(() => {
  if (!isToken.value) {
    if (chainQuery.value === 'bitcoin') return ((walletStore.balance?.total ?? 0) / 1e8).toFixed(8) + ' BTC'
    if (chainQuery.value === 'solana') return solStore.balance + ' SOL'
    if (chainQuery.value === 'tron') return tronStore.balance + ' TRX'
    if (chainConfig.value?.kind === 'evm') {
      return (evmStore.balances[chainQuery.value] ?? '0') + ' ' + (chainConfig.value?.symbol ?? '')
    }
  }
  return '— ' + tokenSymbol.value  // token 余额: 调用方需自行查
})

// === 地址校验 ===
function addrValidator(addr: string): boolean | string {
  const cid = chainQuery.value
  if (cid === 'bitcoin') {
    return /^(bc1|tb1|[13mn])/.test(addr) ? true : t('chainSend.err_not_btc_addr')
  }
  if (chainConfig.value?.kind === 'evm') {
    return /^0x[a-fA-F0-9]{40}$/.test(addr) ? true : t('chainSend.err_not_evm_addr')
  }
  if (cid === 'solana') {
    return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr) ? true : t('chainSend.err_not_solana_addr')
  }
  if (cid === 'tron') {
    return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(addr) ? true : t('chainSend.err_not_tron_addr')
  }
  return true  // 未知链不校验
}

const addressPlaceholder = computed(() => {
  if (chainQuery.value === 'bitcoin') return t('chainSend.addr_placeholder_btc')
  if (chainConfig.value?.kind === 'evm') return t('chainSend.addr_placeholder_evm')
  if (chainQuery.value === 'solana') return t('chainSend.addr_placeholder_solana')
  if (chainQuery.value === 'tron') return t('chainSend.addr_placeholder_tron')
  if (chainQuery.value === 'ton') return t('chainSend.addr_placeholder_ton')
  return t('chainSend.addr_placeholder_default')
})

// === 状态 ===
const toAddress = ref('')
const amount = ref('')
const submitting = ref(false)
const errorMsg = ref('')
const successInfo = ref<{ explorerUrl: string; shortHash: string } | null>(null)

const fiatEstimate = computed(() => {
  const a = parseFloat(amount.value) || 0
  const p = priceStore.bySymbol(tokenSymbol.value)
  if (!p) return ''
  return fiat.fromCny(a * p.cny, { fractionDigits: 2 })
})

const feeLabel = computed(() => {
  if (chainQuery.value === 'bitcoin') return t('chainSend.fee_label_btc')
  if (chainConfig.value?.kind === 'evm') return t('chainSend.fee_label_evm')
  if (chainQuery.value === 'solana') return t('chainSend.fee_label_solana')
  if (chainQuery.value === 'tron') return t('chainSend.fee_label_tron')
  return t('chainSend.fee_label_default')
})

const feeEstimate = computed(() => {
  // 简化: 用预估值, 真实费用在签名时由 worker 计算
  if (chainQuery.value === 'bitcoin') return '~ 1500-3000 sats'
  if (chainConfig.value?.kind === 'evm') return '~ 0.001-0.01 ' + (chainConfig.value?.symbol ?? '')
  if (chainQuery.value === 'solana') return '~ 5000 lamports'
  if (chainQuery.value === 'tron') return '~ 1-30 TRX'
  return t('chainSend.fee_estimating')
})

const canSubmit = computed(() => {
  if (!toAddress.value) return false
  const a = parseFloat(amount.value)
  if (!a || a <= 0) return false
  return true
})

async function setMax() {
  // 简化: BTC / SOL / TRX 余额 (扣除 fee 估算)
  if (chainQuery.value === 'bitcoin') {
    const total = walletStore.balance?.total ?? 0
    amount.value = ((total - 3000) / 1e8).toFixed(8)
  } else if (chainQuery.value === 'solana') {
    const v = parseFloat(solStore.balance) - 0.001
    if (v > 0) amount.value = v.toFixed(6)
  } else if (chainConfig.value?.kind === 'evm') {
    const v = parseFloat(evmStore.balances[chainQuery.value] ?? '0') - 0.005
    if (v > 0) amount.value = v.toFixed(6)
  } else if (chainQuery.value === 'tron') {
    const v = parseFloat(tronStore.balance) - 30
    if (v > 0) amount.value = v.toFixed(2)
  }
}

// === 签名前确认 sheet ===
const confirmOpen = ref(false)
const pendingTxData = ref<TxConfirmData | null>(null)

function onSubmit() {
  if (!canSubmit.value) return
  errorMsg.value = ''
  successInfo.value = null
  // 先准备 confirm sheet 数据 (含 chain/from/to/value/data 供 sheet 内部跑 simulation/risk 扫描)
  const cid = chainQuery.value
  let valueWei: string | undefined
  let data = '0x'
  if (chainConfig.value?.kind === 'evm') {
    if (isToken.value) {
      // ERC-20 transfer calldata
      const dec = tokenDecimals.value
      const amtRaw = BigInt(Math.round(parseFloat(amount.value) * (10 ** dec)))
      const selector = 'a9059cbb'
      const toPad = toAddress.value.replace('0x', '').padStart(64, '0').toLowerCase()
      const amtPad = amtRaw.toString(16).padStart(64, '0')
      data = '0x' + selector + toPad + amtPad
    } else {
      valueWei = '0x' + (BigInt(Math.round(parseFloat(amount.value) * 1e18))).toString(16)
    }
  }
  pendingTxData.value = {
    chainId: cid,
    chainLabel: chainLabel.value,
    from: chainConfig.value?.kind === 'evm' ? evmStore.address : (walletStore.account?.address ?? ''),
    to: isToken.value && chainConfig.value?.kind === 'evm' ? contractQuery.value : toAddress.value,
    amount: amount.value,
    tokenSymbol: tokenSymbol.value,
    valueWei,
    data,
    type: isToken.value ? 'send' : 'send',
  }
  confirmOpen.value = true
}

function onCancelTx() {
  confirmOpen.value = false
  pendingTxData.value = null
}

async function onConfirmTx() {
  confirmOpen.value = false
  await doSubmit()
}

async function doSubmit() {
  errorMsg.value = ''
  successInfo.value = null
  if (!canSubmit.value) return
  submitting.value = true
  try {
    const addr = toAddress.value
    const amt = amount.value
    let txHash: string
    let explorerUrl: string

    if (chainQuery.value === 'bitcoin' && !isToken.value) {
      const walletSvc = await import('../wallet/local/walletService')
      const sats = Math.round(parseFloat(amt) * 1e8)
      txHash = await walletSvc.sendBitcoin(addr, sats)
      // : txExplorerUrl 按 walletStore.network 走对应 mempool 子站.
      explorerUrl = txExplorerUrl(txHash, walletStore.network)
    } else if (chainConfig.value?.kind === 'evm') {
      const evmSvc = await import('../wallet/evm/evmService')
      // 2026 钱包标配: 签名前模拟 tx, 检测 revert + 风险等级 (受 settings 开关控制)
      const { useSecurityStore } = await import('../stores/useSecurityStore')
      const security = useSecurityStore()
      if (security.txSimulation) {
        try {
          const fromAddr = evmSvc.getAddress()
          if (fromAddr && !isToken.value) {
            const { simulateEvmTx } = await import('../services/txSimulator')
            const valueWei = '0x' + (BigInt(Math.round(parseFloat(amt) * 1e18))).toString(16)
            const sim = await simulateEvmTx(chainQuery.value, {
              from: fromAddr, to: addr, data: '0x', value: valueWei,
            })
            if (!sim.willSucceed) {
              throw new Error(t('chainSend.err_sim_failed', { msg: sim.errorMsg ?? t('chainSend.err_unknown_reason') }))
            }
            if (sim.risk === 'dangerous' && security.blockDangerous) {
              throw new Error(t('chainSend.err_high_risk', { msg: sim.riskMsg ?? t('chainSend.err_manual_review') }))
            }
          }
        } catch (simErr: any) {
          throw simErr
        }
      }
      if (isToken.value) {
        const r = await evmSvc.sendErc20({
          chainId: chainQuery.value,
          contractAddress: contractQuery.value,
          to: addr,
          amount: amt,
          decimals: tokenDecimals.value,
        })
        txHash = r.txHash; explorerUrl = r.explorerUrl
      } else {
        const r = await evmSvc.sendNativeToken({
          chainId: chainQuery.value,
          to: addr,
          valueEth: amt,
        })
        txHash = r.txHash; explorerUrl = r.explorerUrl
      }
    } else if (chainQuery.value === 'solana') {
      const solSvc = await import('../wallet/sol/solService')
      if (isToken.value) {
        txHash = await solSvc.sendSplToken(contractQuery.value, addr, amt)
      } else {
        const lamports = BigInt(Math.round(parseFloat(amt) * 1e9))
        txHash = await solSvc.sendSOL(addr, lamports)
      }
      explorerUrl = `https://solscan.io/tx/${txHash}`
    } else if (chainQuery.value === 'tron') {
      const tronSvc = await import('../wallet/tron/tronService')
      if (isToken.value) {
        const raw = BigInt(Math.round(parseFloat(amt) * (10 ** tokenDecimals.value)))
        txHash = await tronSvc.sendTRC20(contractQuery.value, addr, raw)
      } else {
        const sun = BigInt(Math.round(parseFloat(amt) * 1e6))
        txHash = await tronSvc.sendTRX(addr, sun)
      }
      explorerUrl = `https://tronscan.org/#/transaction/${txHash}`
    } else {
      throw new Error(t('chainSend.err_chain_unsupported'))
    }

    successInfo.value = {
      explorerUrl,
      shortHash: txHash.length > 16 ? `${txHash.slice(0, 8)}...${txHash.slice(-6)}` : txHash,
    }
    toast.success(t('chainSend.toast_sent', { symbol: tokenSymbol.value }))

    // 加入 pending tx 列表 (跨链, EVM 含 nonce+gasPrice 用于 RBF)
    try {
      const { usePendingTxs } = await import('../composables/usePendingTxs')
      const { addPendingTx } = usePendingTxs()
      addPendingTx({
        txid: txHash,
        chainId: chainQuery.value,
        type: 'send',
        ticker: tokenSymbol.value,
        amount: parseFloat(amount.value),
        toAddress: toAddress.value,
        rbfEnabled: chainQuery.value === 'bitcoin',
      })
    } catch { /* ignore */ }

    // 标记地址簿使用 (有则计数+1, 无则不动)
    try {
      const { useAddressBookStore } = await import('../stores/useAddressBookStore')
      useAddressBookStore().markUsed(toAddress.value, chainQuery.value)
    } catch { /* ignore */ }
  } catch (err: any) {
    errorMsg.value = err.message ?? String(err)
    toast.error(t('chainSend.toast_send_failed', { msg: errorMsg.value.slice(0, 80) }))
  } finally {
    submitting.value = false
  }
}

function goBack() {
  safeBack(router, 'send-chain')
}

function viewExplorer() {
  if (successInfo.value) window.open(successInfo.value.explorerUrl, '_blank')
}

// === 保存到地址簿 ===
const newContactLabel = ref('')
const canSaveToBook = computed(() => {
  if (!successInfo.value || !toAddress.value) return false
  // 仅当地址不在簿中时显示入口
  return !addressBook.findByAddress(toAddress.value)
})

function saveToAddressBook() {
  if (!newContactLabel.value.trim()) {
    toast.error(t('chainSend.toast_empty_name'))
    return
  }
  addressBook.add({
    label: newContactLabel.value.trim(),
    chainId: chainQuery.value,
    address: toAddress.value,
  })
  toast.success(t('chainSend.toast_saved_name', { name: newContactLabel.value.trim() }))
  newContactLabel.value = ''
}

onMounted(() => {
  // 从地址簿快选可后续接入 useAddressBookStore
})
</script>

<style scoped>
.cs-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}

.cs-top {
  display: flex;
  align-items: center;
  gap: 8px;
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
  font-size: 18px;
  font-weight: 700;
  margin: 0;
}
.cs-chain-tag {
  font-size: 11px;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 8px;
  background: rgba(247, 147, 26, 0.12);
  color: var(--orange, #f7931a);
}

.cs-asset {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 16px;
}
.cs-asset-row { display: flex; align-items: center; }
.cs-asset-info { flex: 1; }
.cs-asset-symbol { font-size: 18px; font-weight: 700; }
.cs-asset-name { font-size: 12px; color: var(--sub, #888); margin-top: 2px; }
.cs-asset-bal { text-align: right; }
.cs-bal-label { font-size: 11px; color: var(--sub); }
.cs-bal-value { font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; margin-top: 2px; }

.cs-section { margin-bottom: 16px; }
.cs-label {
  display: block;
  font-size: 12px;
  color: var(--sub, #888);
  margin-bottom: 6px;
  font-weight: 500;
}

.cs-amount-box {
  display: flex; align-items: center;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 0 12px;
}
.cs-amount-input {
  flex: 1; min-width: 0;
  height: 42px;
  border: none; outline: none;
  background: transparent;
  color: var(--text);
  font-size: 16px;
  font-variant-numeric: tabular-nums;
}
.cs-amount-symbol {
  font-size: 13px;
  font-weight: 600;
  color: var(--sub);
  padding: 0 8px;
}
.cs-amount-max {
  background: rgba(247, 147, 26, 0.12);
  color: var(--orange);
  border: none;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.cs-amount-fiat {
  font-size: 11px;
  color: var(--sub);
  margin-top: 4px;
  padding: 0 4px;
}

.cs-fee {
  display: flex; justify-content: space-between;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 12px;
  font-size: 13px;
}
.cs-fee-est { font-variant-numeric: tabular-nums; color: var(--sub); }

.cs-error {
  background: rgba(244, 91, 115, 0.1);
  border: 1px solid #F45B73;
  color: #ff6b6b;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 12px;
  margin-bottom: 12px;
}

.cs-submit {
  width: 100%;
  padding: 13px;
  background: var(--orange, #f7931a);
  border: none;
  border-radius: 10px;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}
.cs-submit:disabled { opacity: 0.4; cursor: not-allowed; }

.cs-success {
  margin-top: 16px;
  padding: 16px;
  background: rgba(25, 195, 125, 0.1);
  border: 1px solid #19C37D;
  border-radius: 12px;
  text-align: center;
}
.cs-success-icon { font-size: 36px; color: #19C37D; }
.cs-success-title { font-weight: 700; margin: 6px 0; }
.cs-success-link {
  color: var(--orange);
  font-family: monospace;
  font-size: 12px;
  text-decoration: none;
}
.cs-save-book {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid rgba(25, 195, 125, 0.3);
  display: flex; gap: 8px;
}
.cs-save-input {
  flex: 1;
  padding: 8px 10px;
  border: 1px solid var(--line, #333);
  background: var(--bg, #0d0d0f);
  color: var(--text);
  border-radius: 8px;
  font-size: 13px;
}
.cs-save-btn {
  padding: 8px 14px;
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
</style>
