<!--
  BatchSendPage.vue — 批量 BTC 转账 (通用风格).

  功能:
    - CSV 导入 / 手动添加多个收款人
    - 每行: address + satoshis (或 BTC 数量)
    - 总额校验 vs 余额
    - 单笔 PSBT 发起 (节省 fee)

  调用: walletService.sendBitcoinBatch(recipients, feeRate)
-->
<template>
  <div class="batch-send-page">
    <div class="topbar">
      <button class="back-btn" @click="goBack">‹</button>
      <h1>{{ t('batchSend.title') }}</h1>
      <button class="back-btn" style="visibility: hidden">‹</button>
    </div>

    <!-- 资产 -->
    <div class="asset-card">
      <div class="ac-row">
        <span class="ac-label">{{ t('wallet.available_balance') }}</span>
        <span class="ac-val">{{ btcBalance.toFixed(8) }} BTC</span>
      </div>
      <div class="ac-row">
        <span class="ac-label">{{ t('batchSend.label_total_out') }}</span>
        <span class="ac-val" :class="{ over: totalSats > btcBalanceSats }">
          {{ (totalSats / 1e8).toFixed(8) }} BTC
        </span>
      </div>
      <div class="ac-row">
        <span class="ac-label">{{ t('batchSend.label_recipient_count') }}</span>
        <span class="ac-val">{{ recipients.length }}</span>
      </div>
    </div>

    <!-- CSV 导入 -->
    <div class="csv-section">
      <textarea
        class="csv-input"
        v-model="csvText"
        :placeholder="t('batchSend.csv_placeholder')"
        rows="6"
      />
      <div class="csv-actions">
        <button class="btn-secondary" @click="parseCsv">{{ t('batchSend.btn_parse_csv') }}</button>
        <button class="btn-secondary" @click="addRow">{{ t('batchSend.btn_add_row') }}</button>
      </div>
    </div>

    <!-- 收款人列表 -->
    <div class="recipients-list">
      <div class="rec-header">
        <span>#</span>
        <span>{{ t('common.address') }}</span>
        <span>{{ t('batchSend.col_amount_btc') }}</span>
        <span></span>
      </div>
      <div v-for="(r, idx) in recipients" :key="idx" class="rec-row">
        <span class="rec-idx">{{ idx + 1 }}</span>
        <input
          class="rec-input addr"
          :class="{ invalid: r.address && !isValidBtcAddr(r.address) }"
          v-model="r.address"
          placeholder="bc1q..."
        />
        <input
          class="rec-input amt"
          v-model="r.amountBtc"
          type="text" inputmode="decimal"
          step="0.00000001"
          min="0"
          placeholder="0.00000000"
        />
        <button class="rec-del" @click="removeRow(idx)">✕</button>
      </div>
      <div v-if="recipients.length === 0" class="rec-empty">
        {{ t('batchSend.empty_hint') }}
      </div>
    </div>

    <!-- 费率 -->
    <div class="fee-section">
      <div class="fee-header">
        <div class="fee-label">{{ t('batchSend.fee_label') }}</div>
        <div class="fee-source-tag" v-if="feeSourceText">
          {{ feeRatesLoading ? t('batchSend.fee_loading') : feeSourceText }}
          <button class="fee-refresh-btn" @click="refreshFeeRates" :disabled="feeRatesLoading" :aria-label="t('batchSend.fee_refresh_aria')">↻</button>
        </div>
      </div>
      <div class="fee-options">
        <button
          v-for="opt in feeOptions"
          :key="opt.id"
          class="fee-opt"
          :class="{ active: feeRate === opt.value }"
          @click="feeRate = opt.value"
        >
          <div class="fo-name">{{ opt.label }}</div>
          <div class="fo-rate">{{ opt.value }} sat/vB</div>
        </button>
      </div>
    </div>

    <!-- 错误 (统一 ErrorBanner) -->
    <ErrorBanner
      v-if="errorMsg"
      severity="error"
      :title="t('batchSend.err_title')"
      :message="errorMsg"
      :retry-label="t('batchSend.btn_retry')"
      @retry="submit"
    />

    <!-- 提交 -->
    <button
      class="btn-primary"
      :disabled="!canSubmit || submitting"
      @click="submit"
    >
      {{ submitting ? t('batchSend.btn_submitting') : t('batchSend.btn_submit', { n: recipients.length }) }}
    </button>

    <!-- 成功 (统一 TransferSuccess - 批量转账 amount = 合计, to = N 个接收人) -->
    <TransferSuccess
      v-if="successTxid"
      :title="t('batchSend.success_title')"
      :amount="t('batchSend.success_amount', { btc: totalAmountBtc, n: recipients.length })"
      :txid="successTxid"
      :explorer-url="txExplorerUrl(successTxid, walletStore.network)"
      @view-detail="viewExplorer"
      @done="() => $router.replace('/wallet/btc')"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWalletStore } from '@/stores/useWalletStore'
import { txExplorerUrl } from '@/utils/explorerUrl'
import * as walletService from '@/wallet/local/walletService'
import ErrorBanner from '@/components/ErrorBanner.vue'
import TransferSuccess from '@/components/TransferSuccess.vue'
import { safeBack } from '@/utils/navigation'
import { useT } from '@/i18n'
//  (F1): 实时费率 (5 层 fallback) 替代原写死 5/15/30 sat/vB
import { useFeeRates } from '@/composables/useFeeRates'
import { sourceLabel as feeSourceLabel } from '@/services/feeRatesService'

const { t } = useT()


const router = useRouter()
const route = useRoute()
const goBack = () => safeBack(router, route.name as string)

const walletStore = useWalletStore()

interface Recipient {
  address: string
  amountBtc: string  // 字符串以保留精度
}

const recipients = ref<Recipient[]>([
  { address: '', amountBtc: '' },
])
const csvText = ref('')
const errorMsg = ref('')
const submitting = ref(false)
const successTxid = ref('')

//  (F1): 实时 fee 档 + 默认 medium
// : 按 walletStore.network 拉对应 fee rate, testnet 不会拿到 mainnet 高费率
const { rates: feeRatesData, loading: feeRatesLoading, refresh: refreshFeeRates } = useFeeRates({ network: walletStore.network })
const feeOptions = computed(() => {
  const r = feeRatesData.value
  return [
    { id: 'low',  label: t('batchSend.fee_low'),  value: r?.slow   ?? 8  },
    { id: 'med',  label: t('batchSend.fee_med'),  value: r?.medium ?? 15 },
    { id: 'high', label: t('batchSend.fee_high'), value: r?.fast   ?? 25 },
  ]
})
const feeRate = ref(15)
// 首次拉到后同步到 medium 档 (原先写死为 15)
watch(feeRatesData, (r) => {
  if (r && feeRate.value === 15) feeRate.value = r.medium
}, { immediate: false })
const feeSourceText = computed(() => feeRatesData.value ? feeSourceLabel(feeRatesData.value.source) : '')

// walletStore.balance.total 是 sats, 转 BTC
const btcBalance = computed(() => (walletStore.balance?.total ?? 0) / 1e8)
const btcBalanceSats = computed(() => Math.round(btcBalance.value * 1e8))

const totalSats = computed(() => {
  return recipients.value.reduce((sum, r) => {
    const sats = Math.round((parseFloat(r.amountBtc) || 0) * 1e8)
    return sum + sats
  }, 0)
})

// 给 TransferSuccess 显示用的合计 BTC (含 8 位小数)
const totalAmountBtc = computed(() => (totalSats.value / 1e8).toFixed(8))

function viewExplorer() {
  if (!successTxid.value) return
  //  / v17 修 89: 收口到 txExplorerUrl util, 按 walletStore.network 路由
  // livenet / testnet / signet mempool 子站.
  window.open(txExplorerUrl(successTxid.value, walletStore.network), '_blank')
}

const canSubmit = computed(() => {
  if (recipients.value.length === 0) return false
  for (const r of recipients.value) {
    if (!r.address || !isValidBtcAddr(r.address)) return false
    const sats = Math.round((parseFloat(r.amountBtc) || 0) * 1e8)
    if (sats < 546) return false
  }
  if (totalSats.value > btcBalanceSats.value) return false
  return true
})

function isValidBtcAddr(addr: string): boolean {
  // 简化校验: 长度 + 前缀 (bc1, 1, 3, tb1, m, n)
  if (!addr || addr.length < 14) return false
  return /^(bc1|tb1|[13mn])/.test(addr)
}

function addRow() {
  recipients.value.push({ address: '', amountBtc: '' })
}

function removeRow(idx: number) {
  recipients.value.splice(idx, 1)
}

function parseCsv() {
  errorMsg.value = ''
  const lines = csvText.value.trim().split(/\n+/).filter(l => l.trim())
  if (lines.length === 0) {
    errorMsg.value = t('batchSend.err_csv_empty')
    return
  }
  const parsed: Recipient[] = []
  for (const line of lines) {
    const parts = line.split(/[,\t]/).map(s => s.trim())
    if (parts.length < 2) {
      errorMsg.value = t('batchSend.err_line_format', { line })
      return
    }
    const [addr, amt] = parts
    if (!isValidBtcAddr(addr)) {
      errorMsg.value = t('batchSend.err_invalid_addr', { addr })
      return
    }
    if (isNaN(parseFloat(amt)) || parseFloat(amt) <= 0) {
      errorMsg.value = t('batchSend.err_invalid_amt', { amt })
      return
    }
    parsed.push({ address: addr, amountBtc: amt })
  }
  recipients.value = parsed
}

async function submit() {
  errorMsg.value = ''
  successTxid.value = ''
  if (!canSubmit.value) {
    errorMsg.value = t('batchSend.err_check_recipients')
    return
  }
  submitting.value = true
  try {
    const list = recipients.value.map(r => ({
      address: r.address,
      satoshis: Math.round(parseFloat(r.amountBtc) * 1e8),
    }))
    const txid = await walletService.sendBitcoinBatch(list, feeRate.value)
    successTxid.value = txid
  } catch (err: any) {
    errorMsg.value = err.message || t('batchSend.err_default')
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  // 余额由 store 自动维护
})
</script>

<style scoped>
.batch-send-page {
  padding: 16px;
  background: var(--bg);
  min-height: 100vh;
  color: var(--text);
}
.topbar {
  display: flex; justify-content: space-between; align-items: center;
  padding: 8px 0 16px;
}
.topbar h1 { font-size: 18px; font-weight: 600; margin: 0; }
.back-btn {
  background: none; border: none; font-size: 28px; color: var(--text); cursor: pointer;
  width: 32px; height: 32px;
}

.asset-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 16px;
}
.ac-row {
  display: flex; justify-content: space-between;
  font-size: 13px; padding: 4px 0;
}
.ac-label { color: var(--sub); }
.ac-val { font-weight: 600; font-variant-numeric: tabular-nums; }
.ac-val.over { color: #F45B73; }

.csv-section { margin-bottom: 16px; }
.csv-input {
  width: 100%; box-sizing: border-box;
  background: var(--card); border: 1px solid var(--line);
  border-radius: 8px; padding: 10px; font-size: 12px;
  color: var(--text); font-family: monospace; outline: none; resize: vertical;
}
.csv-input:focus { border-color: var(--orange); }
.csv-actions { display: flex; gap: 8px; margin-top: 8px; }
.btn-secondary {
  flex: 1; padding: 8px; background: transparent;
  border: 1px solid var(--line); border-radius: 8px;
  color: var(--text); font-size: 13px; cursor: pointer;
}
.btn-secondary:hover { border-color: var(--orange); color: var(--orange); }

.recipients-list { margin-bottom: 16px; }
.rec-header, .rec-row {
  display: grid;
  grid-template-columns: 28px 1fr 110px 24px;
  gap: 6px; align-items: center;
  padding: 6px 0;
  font-size: 12px;
}
.rec-header { color: var(--sub); border-bottom: 1px solid var(--line); }
.rec-idx { color: var(--sub); text-align: center; }
.rec-input {
  background: var(--card); border: 1px solid var(--line);
  border-radius: 6px; padding: 6px 8px; font-size: 12px;
  color: var(--text); outline: none; min-width: 0;
}
.rec-input:focus { border-color: var(--orange); }
.rec-input.invalid { border-color: #F45B73; }
.rec-input.amt { font-variant-numeric: tabular-nums; }
.rec-del {
  background: transparent; border: none; color: var(--sub);
  font-size: 14px; cursor: pointer; padding: 2px;
}
.rec-del:hover { color: #F45B73; }
.rec-empty {
  padding: 24px; text-align: center;
  color: var(--sub); font-size: 13px;
}

.fee-section { margin-bottom: 16px; }
.fee-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.fee-label { font-size: 13px; color: var(--sub); }
.fee-source-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--sub);
  background: rgba(127, 127, 127, 0.08);
  padding: 2px 8px;
  border-radius: 6px;
}
.fee-refresh-btn {
  border: 0;
  background: transparent;
  cursor: pointer;
  padding: 0 2px;
  font-size: 12px;
  color: var(--orange);
  transition: transform 0.4s ease;
}
.fee-refresh-btn:hover:not(:disabled) { transform: rotate(180deg); }
.fee-refresh-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.fee-options { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
.fee-opt {
  background: var(--card); border: 1px solid var(--line);
  border-radius: 8px; padding: 10px;
  font-size: 11px; color: var(--text);
  cursor: pointer; transition: all 0.15s;
}
.fee-opt.active { border-color: var(--orange); background: rgba(247, 147, 26, 0.08); }
.fo-name { font-weight: 600; }
.fo-rate { color: var(--sub); margin-top: 2px; }

.error-box {
  background: rgba(244, 91, 115, 0.08);
  border: 1px solid #F45B73;
  color: #F45B73;
  padding: 10px; border-radius: 8px; font-size: 13px;
  margin-bottom: 12px;
}

.btn-primary {
  width: 100%; padding: 13px;
  background: var(--orange); border: none; border-radius: 10px;
  color: #fff; font-size: 15px; font-weight: 600;
  cursor: pointer; transition: opacity 0.15s;
}
.btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }
.btn-primary:not(:disabled):hover { opacity: 0.9; }

.success-box {
  margin-top: 16px; padding: 12px;
  background: rgba(25, 195, 125, 0.08);
  border: 1px solid #19C37D;
  border-radius: 8px;
  font-size: 13px;
}
.sb-title { color: #19C37D; font-weight: 600; margin-bottom: 6px; }
.sb-txid { color: var(--sub); font-family: monospace; }
.sb-txid a { color: var(--orange); text-decoration: none; }
</style>
