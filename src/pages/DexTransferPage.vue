<template>
  <div class="scope-dex-transfer">
    <div class="phone">

      <div class="content">
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">{{ t('wallet.asset_transfer') }}</div>
          </div>
          <div class="top-icons">
            <span @click="refreshStatus">⟳</span>
            <span @click="goToHelp">?</span>
          </div>
        </div>

        <!-- Balances -->
        <div class="two-col">
          <div class="balance-card">
            <div class="balance-label">{{ t('wallet.mainnet_balance') }}</div>
            <div class="balance-value">{{ formattedMainnetBalance }} BTC</div>
            <div class="balance-sub">≈ {{ btcToSatsFormatted }} sats</div>
          </div>
          
          <div class="balance-card">
            <div class="balance-label">{{ t('dexTransfer.dex_balance') }}</div>
            <div class="balance-value">{{ formattedDexBalance }} DEMO</div>
            <div class="balance-sub">≈ {{ equivalentBtcValue }} BTC</div>
          </div>
        </div>

        <!-- Transfer Direction -->
        <div class="card">
          <div class="card-title">{{ t('dexTransfer.direction_title') }}</div>
          <div class="direction-selector">
            <button 
              :class="{ active: transferDirection === 'to_dex' }"
              @click="transferDirection = 'to_dex'">
              <div class="direction-text">{{ t('dexTransfer.mainnet_to_dex') }}</div>
              <div class="direction-sub">{{ t('dexTransfer.mainnet_to_dex_sub') }}</div>
            </button>
            
            <button 
              :class="{ active: transferDirection === 'to_mainnet' }"
              @click="transferDirection = 'to_mainnet'">
              <div class="direction-text">{{ t('dexTransfer.dex_to_mainnet') }}</div>
              <div class="direction-sub">{{ t('dexTransfer.dex_to_mainnet_sub') }}</div>
            </button>
          </div>
        </div>

        <!-- Transfer Amount -->
        <div class="card">
          <div class="card-title">{{ t('dexTransfer.amount_title') }}</div>
          
          <div class="amount-input">
            <div class="input-label">
              <span>{{ t('common.amount') }}</span>
              <span class="available" @click="useMaxAmount">
                {{ t('dexTransfer.available_label', { amount: availableAmount, unit: transferDirection === 'to_dex' ? 'sats' : 'DEMO' }) }}
              </span>
            </div>
            <div class="input-wrapper">
              <input 
                v-model="transferAmount"
                type="text" inputmode="decimal"
                :placeholder="t('dexTransfer.amount_placeholder', { unit: transferDirection === 'to_dex' ? t('dexTransfer.unit_sats_zh') : 'DEMO' })"
                :min="minTransferAmount"
                :max="maxTransferAmount"
                @input="validateAmount"
              />
              <div class="input-unit">{{ transferDirection === 'to_dex' ? 'sats' : 'DEMO' }}</div>
            </div>
            
            <div class="amount-slider">
              <input 
                type="range"
                :min="0"
                :max="100"
                v-model="amountPercentage"
                @input="updateAmountFromPercentage"
              />
              <div class="slider-labels">
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </div>
            </div>
            
            <div class="quick-amounts">
              <button 
                v-for="percent in [25, 50, 75, 100]"
                :key="percent"
                class="quick-btn"
                @click="setAmountPercentage(percent)">
                {{ percent }}%
              </button>
            </div>
          </div>
          
          <div class="conversion-info">
            <div class="conversion-row">
              <span>{{ t('swap.rate') }}</span>
              <span>1 BTC = {{ conversionRateFormatted }} DEMO</span>
            </div>
            <div class="conversion-row">
              <span>{{ t('dexTransfer.estimated_received') }}</span>
              <span>{{ estimatedReceived }} {{ transferDirection === 'to_dex' ? 'DEMO' : 'BTC' }}</span>
            </div>
            <div class="conversion-row">
              <span>{{ t('dexTransfer.network_fee') }}</span>
              <span>{{ estimatedFee }} {{ transferDirection === 'to_dex' ? 'sats' : 'sats' }}</span>
            </div>
          </div>
        </div>

        <!-- Transfer Status & History -->
        <div class="card" v-if="pendingTransfers.length > 0">
          <div class="card-title">{{ t('dexTransfer.pending_transfers') }}</div>
          <div 
            v-for="transfer in pendingTransfers"
            :key="transfer.id"
            class="transfer-item">
            <div class="transfer-left">
              <div class="transfer-type">{{ getTransferTypeText(transfer.type) }}</div>
              <div class="transfer-amount">{{ transfer.amount.toLocaleString() }} {{ transfer.type === 'to_dex' ? 'sats' : 'DEMO' }}</div>
              <div class="transfer-time">{{ formatTime(transfer.timestamp) }}</div>
            </div>
            <div class="transfer-right">
              <div class="transfer-status" :style="{ color: getStatusColor(transfer.status) }">
                {{ getTransferStatusText(transfer.status) }}
              </div>
              <button 
                v-if="transfer.status === 'preparing' || transfer.status === 'signing'"
                class="cancel-transfer-btn"
                @click="cancelTransfer(transfer.id)">
                {{ t('common.cancel') }}
              </button>
            </div>
          </div>
        </div>

        <!-- Action Button -->
        <button 
          class="primary"
          @click="initiateTransfer"
          :disabled="!canTransfer || isProcessing">
          {{ transferButtonText }}
        </button>

        <!-- Error Message -->
        <div v-if="errorMessage" class="error-card">
          <div class="error-icon">⚠️</div>
          <div class="error-text">{{ errorMessage }}</div>
        </div>

        <!-- Recent Transfers -->
        <div class="card" v-if="recentTransfers.length > 0">
          <div class="card-title">
            <span>{{ t('dexTransfer.recent_transfers') }}</span>
            <span class="view-all" @click="goToTransferHistory">{{ t('dexTransfer.view_all') }}</span>
          </div>
          <div 
            v-for="transfer in recentTransfers.slice(0, 3)"
            :key="transfer.id"
            class="history-item">
            <div class="history-left">
              <div class="history-type">{{ getTransferTypeText(transfer.type) }}</div>
              <div class="history-time">{{ formatTime(transfer.timestamp) }}</div>
            </div>
            <div class="history-right">
              <div class="history-amount">{{ transfer.amount.toLocaleString() }} {{ transfer.type === 'to_dex' ? 'sats' : 'DEMO' }}</div>
              <div class="history-status" :style="{ color: getStatusColor(transfer.status) }">
                {{ getTransferStatusText(transfer.status) }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom nav is in App.vue -->
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack, backToDex } from '@/utils/navigation'
import { useDexNetworkStore } from '@/stores/useDexNetworkStore'
import { useWalletStore } from '@/stores/useWalletStore'
import { useT } from '@/i18n'
// : SIWB (Sign-In With Bitcoin) pre-check 跟 充值页/提现页 同 pattern.
// DexTransferPage 是 DexWalletPage 主入口 "一键转入 DEMO 网" 跳来的页, /L2/transfer 路由.
// 必须在调 dexNetworkStore.transferToDex/transferToMainnet (内部 api.placeTransfer 走 /demo-api/transfers
// 走 auth 中间件) 前完成 BIP-322 challenge→sign→verify→token, 否则 backend 401.
import { authApi, isAuthed } from '@/api/auth'
import { signMessage as walletSignMessage } from '@/wallet/local/walletService'

const { t } = useT()





const router = useRouter()
const route = useRoute()

// 读上游传入的 from / dir, 支持深链预选方向 (?dir=in 主网→DEX / ?dir=out DEX→主网)
const fromDex = computed(() => route.query.from === 'dex')
const initialDir = computed(() => String(route.query.dir || '').toLowerCase())

// 返回按钮 (v2 方案 A 修正):
// - from=dex 时优先 router.back(), deeplink 场景兜底 push('/assets')
// - 非 DEX 场景仍走原 safeBack (wallet 场景)
const goBack = () => {
  if (fromDex.value) {
    backToDex(router)
    return
  }
  safeBack(router, route.name as string)
}
const dexNetworkStore = useDexNetworkStore()
const walletStore = useWalletStore()

// Transfer direction (初始值由 ?dir= 决定, 默认 to_dex 主网→DEX 方向)
const transferDirection = ref<'to_dex' | 'to_mainnet'>(
  initialDir.value === 'out' ? 'to_mainnet' : 'to_dex',
)

// Transfer amount
const transferAmount = ref('')
const amountPercentage = ref(0)

// UI state
const isProcessing = ref(false)
const errorMessage = ref('')

// Computed properties
const networkStatusText = computed(() => {
  if (!dexNetworkStore.isConnected) return t('dexTransfer.network_disconnected')
  if (dexNetworkStore.nodeStatus === 'syncing') return t('dexTransfer.network_syncing')
  return t('dexTransfer.network_connected')
})

const networkStatusColor = computed(() => {
  if (!dexNetworkStore.isConnected) return 'var(--red)'
  if (dexNetworkStore.nodeStatus === 'syncing') return 'var(--blue)'
  return 'var(--green)'
})

const walletDisplayAddress = computed(() => {
  return walletStore.shortAddress || t('dexTransfer.no_wallet')
})

const lastSyncTime = computed(() => {
  if (!dexNetworkStore.lastSyncTime) return t('dexTransfer.never_synced')
  
  const now = new Date()
  const diff = now.getTime() - dexNetworkStore.lastSyncTime.getTime()
  const minutes = Math.floor(diff / 60000)
  
  if (minutes < 1) return t('dexTransfer.rel_just_now')
  if (minutes < 60) return t('dexTransfer.rel_min_ago', { n: minutes })
  return t('dexTransfer.rel_hour_ago', { n: Math.floor(minutes / 60) })
})

const formattedMainnetBalance = computed(() => dexNetworkStore.formattedMainnetBalance)
const formattedDexBalance = computed(() => dexNetworkStore.formattedDexBalance)
const btcToSatsFormatted = computed(() => {
  return dexNetworkStore.btcToSats.toLocaleString('en-US')
})
const equivalentBtcValue = computed(() => dexNetworkStore.equivalentBtcValue)

const availableAmount = computed(() => {
  if (transferDirection.value === 'to_dex') {
    // Available sats in mainnet (convert BTC to sats)
    return Math.floor(dexNetworkStore.dexBalance.mainnet * dexNetworkStore.networkConfig.conversionRate)
  } else {
    // Available DEMO in DEX
    return dexNetworkStore.dexBalance.available
  }
})

const availableAmountFormatted = computed(() => {
  return availableAmount.value.toLocaleString('en-US')
})

const minTransferAmount = computed(() => dexNetworkStore.networkConfig.minTransferAmount)
const maxTransferAmount = computed(() => {
  if (transferDirection.value === 'to_dex') {
    return Math.min(
      dexNetworkStore.networkConfig.maxTransferAmount,
      availableAmount.value
    )
  } else {
    return Math.min(
      dexNetworkStore.networkConfig.maxTransferAmount,
      availableAmount.value
    )
  }
})

const conversionRateFormatted = computed(() => {
  return (1 / dexNetworkStore.networkConfig.dexRatio).toLocaleString('en-US', {
    maximumFractionDigits: 0
  })
})

const estimatedReceived = computed(() => {
  if (!transferAmount.value || parseFloat(transferAmount.value) <= 0) return '0'
  
  const amount = parseFloat(transferAmount.value)
  if (transferDirection.value === 'to_dex') {
    // sats to DEMO
    const dex = Math.floor(amount * (1 / dexNetworkStore.networkConfig.dexRatio))
    return dex.toLocaleString('en-US')
  } else {
    // DEMO to BTC
    const btc = amount * dexNetworkStore.networkConfig.dexRatio
    return btc.toFixed(8)
  }
})

const estimatedFee = computed(() => {
  if (!transferAmount.value || parseFloat(transferAmount.value) <= 0) return '0'
  
  const amount = parseFloat(transferAmount.value)
  return dexNetworkStore.estimateFee(amount, transferDirection.value).toLocaleString('en-US')
})

const pendingTransfers = computed(() => dexNetworkStore.pendingTransfers)
const recentTransfers = computed(() => dexNetworkStore.recentTransfers)

const canTransfer = computed(() => {
  if (!dexNetworkStore.isTransferPossible) return false
  if (!transferAmount.value || parseFloat(transferAmount.value) <= 0) return false
  if (isProcessing.value) return false
  
  const amount = parseFloat(transferAmount.value)
  return amount >= minTransferAmount.value && amount <= maxTransferAmount.value
})

const transferButtonText = computed(() => {
  if (isProcessing.value) return t('dexTransfer.btn_processing')
  if (!dexNetworkStore.isConnected) return t('dexTransfer.btn_connect_network')
  if (!walletStore.isConnected) return t('dexTransfer.btn_import_wallet')
  
  const directionText = transferDirection.value === 'to_dex' ? t('dexTransfer.to_dex_text') : t('dexTransfer.to_mainnet_text')
  return t('dexTransfer.btn_confirm_transfer', { direction: directionText })
})

// Methods
const validateAmount = () => {
  if (!transferAmount.value) {
    amountPercentage.value = 0
    return
  }
  
  const amount = parseFloat(transferAmount.value)
  if (isNaN(amount)) {
    transferAmount.value = ''
    amountPercentage.value = 0
    return
  }
  
  // Clamp to available range
  const clampedAmount = Math.max(minTransferAmount.value, Math.min(amount, maxTransferAmount.value))
  if (clampedAmount !== amount) {
    transferAmount.value = clampedAmount.toString()
  }
  
  // Update percentage
  const percentage = (clampedAmount / maxTransferAmount.value) * 100
  amountPercentage.value = Math.round(percentage)
}

const updateAmountFromPercentage = () => {
  const amount = Math.floor((amountPercentage.value / 100) * maxTransferAmount.value)
  transferAmount.value = amount.toString()
}

const setAmountPercentage = (percent: number) => {
  amountPercentage.value = percent
  updateAmountFromPercentage()
}

const useMaxAmount = () => {
  amountPercentage.value = 100
  updateAmountFromPercentage()
}

const getTransferTypeText = (type: 'to_dex' | 'to_mainnet') => {
  return type === 'to_dex' ? t('dexTransfer.to_dex_text') : t('dexTransfer.to_mainnet_text')
}

const getTransferStatusText = (status: string) => {
  return dexNetworkStore.getTransferStatusText(status as any)
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'confirmed': return 'var(--green)'
    case 'failed': return 'var(--red)'
    case 'preparing':
    case 'signing':
    case 'broadcasting': return 'var(--blue)'
    default: return 'var(--sub)'
  }
}

const formatTime = (timestamp: Date) => {
  const now = new Date()
  const diff = now.getTime() - timestamp.getTime()
  const minutes = Math.floor(diff / 60000)
  
  if (minutes < 1) return t('dexTransfer.rel_just_now')
  if (minutes < 60) return t('dexTransfer.rel_min_ago', { n: minutes })
  if (minutes < 1440) return t('dexTransfer.rel_hour_ago', { n: Math.floor(minutes / 60) })
  return t('dexTransfer.rel_day_ago', { n: Math.floor(minutes / 1440) })
}

const initiateTransfer = async () => {
  if (!canTransfer.value) return
  
  isProcessing.value = true
  errorMessage.value = ''
  
  try {
    const amount = parseFloat(transferAmount.value)

    // : SIWB pre-check — backend /demo-api/transfers 走 auth 中间件 (Bearer JWT).
    // 未登录则触发 challenge → wallet sign BIP-322-simple → verify → token (存 sessionStorage).
    // 已登录或 SIWB 失败但 token 仍有效 → 直接进 transfer 流程. 失败抛错给 catch 块.
    const addr = walletStore.account?.address
    if (addr && !isAuthed(addr)) {
      try {
        await authApi.login(addr, (msg) => walletSignMessage(msg, 'bip322-simple'))
      } catch (authErr) {
        console.warn('[dex] SIWB pre-check failed, transfer may 401:', authErr)
        // 不抛错继续 — 让 store layer 的 catch (placeTransfer 失败 fallback walletStore.sendBitcoin)
        // 兜底处理. 真链上发送不依赖 backend auth.
      }
    }

    let transfer
    if (transferDirection.value === 'to_dex') {
      transfer = await dexNetworkStore.transferToDex(amount)
    } else {
      transfer = await dexNetworkStore.transferToMainnet(amount)
    }
    
    if (transfer) {
      // Reset form
      transferAmount.value = ''
      amountPercentage.value = 0
      
      // Show success message
      setTimeout(() => {
        errorMessage.value = t('dexTransfer.transfer_started')
      }, 100)
    }
    
  } catch (error) {
    console.error('Transfer failed:', error)
    errorMessage.value = t('dexTransfer.transfer_failed', { msg: error instanceof Error ? error.message : t('dexTransfer.unknown_error') })
  } finally {
    isProcessing.value = false
  }
}

const cancelTransfer = async (transferId: string) => {
  try {
    await dexNetworkStore.cancelTransfer(transferId)
  } catch (error) {
    console.error('Failed to cancel transfer:', error)
    errorMessage.value = t('dexTransfer.cancel_failed', { msg: error instanceof Error ? error.message : t('dexTransfer.unknown_error') })
  }
}

const refreshStatus = async () => {
  await dexNetworkStore.syncBalances()
}

const goToHelp = () => {
  // /help/L2 路由不存在, 跳到通用 FAQ
  router.push('/help/faq')
}

const goToTransferHistory = () => {
  // /L2/history 路由不存在, 跳到统一订单/历史页
  router.push('/orders')
}

// Watch for amount changes
watch(transferAmount, validateAmount)

// Watch for direction changes
watch(transferDirection, () => {
  transferAmount.value = ''
  amountPercentage.value = 0
})

// Initialize
onMounted(async () => {
  await dexNetworkStore.syncBalances()
})
</script>

<style scoped>
.scope-dex-transfer {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --green: #19c37d;
  --red: #f45b73;
  --blue: #F7931A;
}

.scope-dex-transfer * {
  box-sizing: border-box;
}

.scope-dex-transfer {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: transparent;
  display: flex;
  width: 100%;
  min-height: 100%;
  justify-content: center;
  padding: 0;
  color: var(--text);
}

.scope-dex-transfer .phone {
  width: 100%;
  min-height: 100%;
  background: var(--bg);
  
  overflow: hidden;
  
  position: relative;
}

.scope-dex-transfer .status {
  height: 36px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 14px 6px;
  font-size: var(--font-size-md);
  font-weight: 700;
}

.scope-dex-transfer .content {
  padding: 6px 8px 4px;
}

.scope-dex-transfer .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 4px 0 6px;
}

.scope-dex-transfer .topbar .left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.scope-dex-transfer .back {
  font-size: var(--font-size-xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
}

.scope-dex-transfer .title {
  font-size: var(--font-size-xl);
  font-weight: 900;
  letter-spacing: -0.5px;
}

.scope-dex-transfer .top-icons {
  display: flex;
  gap: 10px;
  font-size: var(--font-size-md);
  color: #333;
}

.scope-dex-transfer .top-icons span {
  cursor: pointer;
}

.scope-dex-transfer .card {
  background: var(--card);
  border-radius: 14px;
  border: 1px solid var(--line);
  padding: 8px 10px;
  margin-top: 4px;
}

.scope-dex-transfer .card-title {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 4px;
  font-weight: 700;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.scope-dex-transfer .view-all {
  color: var(--blue);
  font-size: var(--font-size-lg);
  cursor: pointer;
}

.scope-dex-transfer .status-card {
  background: linear-gradient(135deg, #f8f9fa, #F5F5F5);
}

.scope-dex-transfer .status-card.online {
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
}

.scope-dex-transfer .status-card.offline {
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
}

.scope-dex-transfer .status-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 0;
}

.scope-dex-transfer .status-label {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-dex-transfer .status-value {
  font-size: var(--font-size-md);
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 8px;
}

.scope-dex-transfer .status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.scope-dex-transfer .two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 4px;
}

.scope-dex-transfer .balance-card {
  background: var(--card);
  border-radius: 14px;
  border: 1px solid var(--line);
  padding: 6px;
  text-align: center;
}

.scope-dex-transfer .balance-label {
  font-size: var(--font-size-lg);
  color: var(--sub);
  margin-bottom: 8px;
}

.scope-dex-transfer .balance-value {
  font-size: var(--font-size-lg);
  font-weight: 900;
  letter-spacing: -0.5px;
  margin-bottom: 4px;
}

.scope-dex-transfer .balance-sub {
  font-size: var(--font-size-lg);
  color: var(--sub);
}

.scope-dex-transfer .direction-selector {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.scope-dex-transfer .direction-selector button {
  background: var(--soft);
  border: 2px solid transparent;
  border-radius: 12px;
  padding: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-dex-transfer .direction-selector button.active {
  background: transparent;
  border-color: var(--blue);
}


.scope-dex-transfer .direction-text {
  font-size: var(--font-size-md);
  font-weight: 800;
  margin-bottom: 4px;
}

.scope-dex-transfer .direction-sub {
  font-size: var(--font-size-lg);
  color: var(--sub);
}

.scope-dex-transfer .amount-input {
  margin-top: 4px;
}

.scope-dex-transfer .input-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-size: var(--font-size-lg);
  font-weight: 700;
}

.scope-dex-transfer .available {
  color: var(--blue);
  cursor: pointer;
  font-size: var(--font-size-lg);
}

.scope-dex-transfer .input-wrapper {
  display: flex;
  align-items: center;
  background: var(--soft);
  border-radius: 12px;
  padding: 0 12px;
  height: 44px;
  margin-bottom: 4px;
}

.scope-dex-transfer .input-wrapper input {
  flex: 1;
  border: none;
  background: none;
  font-size: var(--font-size-xl);
  font-weight: 900;
  color: var(--text);
  outline: none;
}

.scope-dex-transfer .input-wrapper input::placeholder {
  color: #bcc2cb;
}

.scope-dex-transfer .input-unit {
  font-size: var(--font-size-lg);
  font-weight: 800;
  color: var(--sub);
  margin-left: 8px;
}

.scope-dex-transfer .amount-slider {
  margin-bottom: 16px;
}

.scope-dex-transfer .amount-slider input[type="range"] {
  width: 100%;
  height: 4px;
  border-radius: 2px;
  background: var(--line);
  outline: none;
  -webkit-appearance: none;
}

.scope-dex-transfer .amount-slider input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--blue);
  cursor: pointer;
}

.scope-dex-transfer .slider-labels {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-dex-transfer .quick-amounts {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}

.scope-dex-transfer .quick-btn {
  flex: 1;
  padding: 8px;
  background: var(--soft);
  border: none;
  border-radius: 10px;
  font-size: var(--font-size-lg);
  font-weight: 700;
  color: var(--text);
  cursor: pointer;
}

.scope-dex-transfer .quick-btn:hover {
  background: transparent;
}

.scope-dex-transfer .conversion-info {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}

.scope-dex-transfer .conversion-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
  font-size: var(--font-size-lg);
}

.scope-dex-transfer .conversion-row span:first-child {
  color: var(--sub);
}

.scope-dex-transfer .conversion-row span:last-child {
  font-weight: 700;
}

.scope-dex-transfer .transfer-item,
.scope-dex-transfer .history-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
  border-top: 1px solid #F5F5F5;
}

.scope-dex-transfer .transfer-item:first-child,
.scope-dex-transfer .history-item:first-child {
  border-top: none;
}

.scope-dex-transfer .transfer-left,
.scope-dex-transfer .history-left {
  flex: 1;
}

.scope-dex-transfer .transfer-type,
.scope-dex-transfer .history-type {
  font-size: var(--font-size-md);
  font-weight: 800;
  margin-bottom: 4px;
}

.scope-dex-transfer .transfer-amount,
.scope-dex-transfer .history-amount {
  font-size: var(--font-size-md);
  font-weight: 700;
}

.scope-dex-transfer .transfer-time,
.scope-dex-transfer .history-time {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-top: 2px;
}

.scope-dex-transfer .transfer-right,
.scope-dex-transfer .history-right {
  text-align: right;
}

.scope-dex-transfer .transfer-status,
.scope-dex-transfer .history-status {
  font-size: var(--font-size-lg);
  font-weight: 700;
  margin-bottom: 6px;
}

.scope-dex-transfer .cancel-transfer-btn {
  padding: 6px 12px;
  background: var(--red);
  color: white;
  border: none;
  border-radius: 8px;
  font-size: var(--font-size-md);
  font-weight: 700;
  cursor: pointer;
}

.scope-dex-transfer .primary {
  width: 100%;
  height: 44px;
  border: none;
  border-radius: 14px;
  margin-top: 6px;
  background: var(--blue);
  color: #fff;
  font-size: var(--font-size-md);
  font-weight: 900;
  cursor: pointer;
}

.scope-dex-transfer .primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.scope-dex-transfer .error-card {
  margin-top: 8px;
  padding: 16px;
  background: transparent;
  border: 1px solid #f7d6dd;
  border-radius: 16px;
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.scope-dex-transfer .error-icon {
  font-size: var(--font-size-xl);
}

.scope-dex-transfer .error-text {
  flex: 1;
  font-size: var(--font-size-lg);
  line-height: 1.4;
  color: #6d7481;
}
</style>