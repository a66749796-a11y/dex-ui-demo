<!--
  PaymentSheet.vue · DEMO 扫码付款确认弹层

  用途:
    用户从 GlobalScanPage 扫到 `dex:l2:m=...&qr=...&amt=...` 类型 invoice 后,
    parseUri 识别为 'dex-l2-invoice' 类型, 跳到 /dex-l2?invoice=<encoded>,
    DexL2HubPage 检测到 query.invoice 时打开本 sheet, 让用户确认付款.

  状态机:
    parsing  → 解析 invoice, 拿到 merchantId / amount / assets / memo
    confirm  → 显示金额 + 商户 + memo, 选支付资产 (如果商户接受多种), 用户点付款
    paying   → 调 store.pay(), spinner
    success  → 显示 paymentId + 自动关闭
    error    → 显示错误, 可重试

  配套:
    - GlobalScanPage 扫码后 router.push('/dex-l2?invoice=...')
    - DexL2HubPage 检测 query, 打开 <PaymentSheet :invoice="...">
    - useChannelStore.pay(invoice, amountSat) 真调用
-->
<template>
  <div v-if="open" class="ps-overlay" @click.self="onCancel">
    <div class="ps-sheet" @click.stop>
      <!-- 顶栏 -->
      <header class="ps-head">
        <h2>{{ stepTitle }}</h2>
        <button class="ps-close" @click="onCancel" :aria-label="t('paySheet.aria_close')">×</button>
      </header>

      <div class="ps-body">
        <!-- ===== Step: parsing (进入瞬间) ===== -->
        <div v-if="step === 'parsing'" class="ps-loading">
          <div class="ps-spinner"></div>
          <div class="ps-loading-text">{{ t('paySheet.parsing_text') }}</div>
        </div>

        <!-- ===== Step: confirm ===== -->
        <div v-else-if="step === 'confirm'">
          <!-- 商户信息 -->
          <div class="ps-merchant">
            <div class="ps-merchant-icon">🏪</div>
            <div class="ps-merchant-info">
              <div class="ps-merchant-name">
                {{ merchantName }}
              </div>
              <div class="ps-merchant-id" v-if="parsedInvoice.merchantId">
                ID: {{ shortId(parsedInvoice.merchantId) }}
              </div>
            </div>
          </div>

          <!-- 金额 (大字) -->
          <div class="ps-amount-box">
            <div class="ps-amount-label">{{ t('paySheet.amount_label') }}</div>
            <div class="ps-amount-value">
              <template v-if="parsedInvoice.amountSat > 0">
                {{ formatSats(parsedInvoice.amountSat) }}
                <span class="ps-amount-unit">sats</span>
              </template>
              <template v-else>
                <input
                  v-model.number="customAmount"
                  type="number"
                  min="100"
                  :placeholder="t('paySheet.amount_placeholder')"
                  class="ps-amount-input"
                />
                <span class="ps-amount-unit">sats</span>
              </template>
            </div>
            <div v-if="parsedInvoice.memo" class="ps-memo">
              📝 {{ parsedInvoice.memo }}
            </div>
          </div>

          <!-- 资产选择 (商户接受多种时) -->
          <div v-if="acceptedAssets.length > 1" class="ps-asset-picker">
            <div class="ps-asset-label">{{ t('paySheet.asset_label') }}</div>
            <div class="ps-asset-row">
              <button
                v-for="a in acceptedAssets"
                :key="a"
                class="ps-asset-btn"
                :class="{ 'ps-asset-active': selectedAsset === a }"
                @click="selectedAsset = a"
              >
                {{ assetLabel(a) }}
              </button>
            </div>
          </div>

          <!-- 费用信息 -->
          <div class="ps-fee">
            <div class="ps-fee-row">
              <span>{{ t('paySheet.fee_pay_amount') }}</span>
              <span>{{ formatSats(actualAmountSat) }} sats</span>
            </div>
            <div class="ps-fee-row">
              <span>{{ t('paySheet.fee_channel') }}</span>
              <span class="ps-fee-low">{{ t('paySheet.fee_channel_value') }}</span>
            </div>
            <div class="ps-fee-row ps-fee-total">
              <span>{{ t('paySheet.fee_actual') }}</span>
              <span>{{ formatSats(actualAmountSat + 1) }} sats</span>
            </div>
          </div>

          <!-- 速度承诺 -->
          <div class="ps-speed">
            {{ t('paySheet.speed_promise') }}
          </div>

          <!-- 操作 -->
          <div class="ps-actions">
            <button class="ps-cancel-btn" @click="onCancel">{{ t('paySheet.btn_cancel') }}</button>
            <button
              class="ps-confirm-btn"
              :disabled="!canPay"
              @click="onConfirmPay"
            >
              {{ t('paySheet.btn_confirm') }}
            </button>
          </div>
        </div>

        <!-- ===== Step: paying ===== -->
        <div v-else-if="step === 'paying'" class="ps-loading">
          <div class="ps-spinner"></div>
          <div class="ps-loading-text">{{ t('paySheet.paying_text') }}</div>
          <div class="ps-loading-sub">{{ t('paySheet.paying_sub') }}</div>
        </div>

        <!-- ===== Step: success ===== -->
        <div v-else-if="step === 'success'" class="ps-success">
          <div class="ps-success-icon">✓</div>
          <div class="ps-success-title">{{ t('paySheet.success_title') }}</div>
          <div class="ps-success-detail">
            <div class="ps-success-row">
              <span>{{ t('paySheet.success_payment_id') }}</span>
              <span class="ps-mono">{{ shortId(paymentId) }}</span>
            </div>
            <div class="ps-success-row">
              <span>{{ t('paySheet.success_amount') }}</span>
              <span>{{ formatSats(actualAmountSat) }} sats</span>
            </div>
            <div class="ps-success-row" v-if="parsedInvoice.memo">
              <span>{{ t('paySheet.success_memo') }}</span>
              <span>{{ parsedInvoice.memo }}</span>
            </div>
          </div>
          <button class="ps-confirm-btn" @click="onSuccessClose">{{ t('paySheet.btn_done') }}</button>
        </div>

        <!-- ===== Step: error ===== -->
        <div v-else-if="step === 'error'" class="ps-error">
          <div class="ps-error-icon">✕</div>
          <div class="ps-error-title">{{ t('paySheet.error_title') }}</div>
          <div class="ps-error-msg">{{ errorMsg }}</div>
          <div class="ps-actions">
            <button class="ps-cancel-btn" @click="onCancel">{{ t('paySheet.btn_close') }}</button>
            <button class="ps-confirm-btn" @click="step = 'confirm'">{{ t('paySheet.btn_retry') }}</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useChannelStore } from '../stores/useChannelStore'
import { useT } from '@/i18n'

const { t } = useT()

const props = defineProps<{
  open: boolean
  /** 完整 invoice URL (从扫码或手动粘贴) */
  invoice: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'done', payload: { paymentId: string; amountSat: number; asset: string }): void
}>()

const store = useChannelStore()

type Step = 'parsing' | 'confirm' | 'paying' | 'success' | 'error'
const step = ref<Step>('parsing')
const errorMsg = ref('')
const paymentId = ref('')
const customAmount = ref<number | null>(null)
const selectedAsset = ref<string>('btc')

interface ParsedInvoice {
  merchantId?: string
  qrId?: string
  amountSat: number
  acceptedAssets: string[]
  memo?: string
}
const parsedInvoice = ref<ParsedInvoice>({
  amountSat: 0,
  acceptedAssets: ['btc'],
})

// 监听 open / invoice 变化, 重新解析
watch(
  () => [props.open, props.invoice] as const,
  ([open, invoice]) => {
    if (open && invoice) {
      step.value = 'parsing'
      parseInvoice(invoice)
    }
  },
  { immediate: true },
)

function parseInvoice(raw: string) {
  // 支持 2 种格式:
  //   1. 商户码: dex:l2:m=mh-xxxx&qr=qr-xxxx&amt=8500&assets=btc,brc20&memo=咖啡
  //   2. 个人收款码: dex:l2:recv-12345?amt=100&addr=bc1q...
  try {
    // 拆 scheme + body
    const m = raw.match(/^dex:l2:(.+)$/i)
    if (!m) {
      throw new Error(t('paySheet.err_invalid_qr'))
    }
    const body = m[1]
    // 把 ? 和 & 都视作分隔符 (兼容两种格式)
    const params: Record<string, string> = {}
    const parts = body.split(/[?&]/)
    for (const p of parts) {
      if (p.includes('=')) {
        const [k, v] = p.split('=')
        params[decodeURIComponent(k)] = decodeURIComponent(v ?? '')
      }
    }
    const amount = Number(params.amt || params.amount || 0)
    const assetsCsv = params.assets || 'btc'
    parsedInvoice.value = {
      merchantId: params.m || params.merchant,
      qrId: params.qr,
      amountSat: Number.isFinite(amount) && amount > 0 ? amount : 0,
      acceptedAssets: assetsCsv.split(',').map(s => s.trim()).filter(Boolean),
      memo: params.memo,
    }
    selectedAsset.value = parsedInvoice.value.acceptedAssets[0] || 'btc'
    customAmount.value = null
    step.value = 'confirm'
  } catch (e: any) {
    errorMsg.value = e?.message ?? String(e)
    step.value = 'error'
  }
}

const merchantName = computed(() => {
  if (parsedInvoice.value.merchantId) return t('paySheet.merchant_name')
  return t('paySheet.personal_name')
})

const acceptedAssets = computed(() => parsedInvoice.value.acceptedAssets)

const actualAmountSat = computed(() => {
  if (parsedInvoice.value.amountSat > 0) return parsedInvoice.value.amountSat
  return Number(customAmount.value) || 0
})

const canPay = computed(() => {
  return actualAmountSat.value >= 100 && step.value === 'confirm'
})

const stepTitle = computed(() => {
  switch (step.value) {
    case 'parsing': return t('paySheet.title_parsing')
    case 'confirm': return t('paySheet.title_confirm')
    case 'paying': return t('paySheet.title_paying')
    case 'success': return t('paySheet.title_success')
    case 'error': return t('paySheet.title_error')
    default: return t('paySheet.title_default')
  }
})

async function onConfirmPay() {
  if (!canPay.value) return
  step.value = 'paying'
  try {
    const r = await store.pay(props.invoice, actualAmountSat.value)
    paymentId.value = r.paymentId
    step.value = 'success'
  } catch (e: any) {
    errorMsg.value = e?.message ?? String(e)
    step.value = 'error'
  }
}

function onSuccessClose() {
  emit('done', {
    paymentId: paymentId.value,
    amountSat: actualAmountSat.value,
    asset: selectedAsset.value,
  })
  emit('close')
}

function onCancel() {
  if (step.value === 'paying') return // 付款中禁止取消
  emit('close')
}

// === Helpers ===

function formatSats(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0'
  return n.toLocaleString('en-US')
}

function shortId(s?: string): string {
  if (!s) return ''
  if (s.length <= 16) return s
  return s.slice(0, 8) + '…' + s.slice(-6)
}

function assetLabel(a: string): string {
  switch (a.toLowerCase()) {
    case 'btc':       return 'BTC'
    case 'brc20':     return 'BRC-20'
    case 'runes':     return 'Runes'
    case 'ordinals':  return 'Ordinals'
    case 'ordx':      return 'ORDX'
    default:          return a.toUpperCase()
  }
}
</script>

<style scoped>
.ps-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  z-index: 9999;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.ps-sheet {
  width: 100%;
  max-width: 480px;
  background: var(--bg, #18181a);
  color: var(--text, #fff);
  border-radius: 18px 18px 0 0;
  padding: 18px 20px 28px;
  max-height: 88vh;
  overflow-y: auto;
  animation: ps-slide-up 0.22s ease;
}
@keyframes ps-slide-up {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}

.ps-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.ps-head h2 {
  font-size: 17px;
  font-weight: 800;
  margin: 0;
}
.ps-close {
  background: transparent;
  border: none;
  color: var(--sub, #888);
  font-size: 24px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  cursor: pointer;
}
.ps-close:hover {
  background: var(--soft, rgba(255, 255, 255, 0.08));
}

.ps-body {
  font-size: 14px;
}

/* 商户信息 */
.ps-merchant {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  background: var(--card, #232326);
  border: 1px solid var(--line, rgba(255, 255, 255, 0.08));
  border-radius: 12px;
  margin-bottom: 14px;
}
.ps-merchant-icon { font-size: 28px; }
.ps-merchant-name { font-weight: 700; }
.ps-merchant-id {
  font-size: 11px;
  color: var(--sub, #888);
  margin-top: 2px;
  font-family: ui-monospace, SFMono-Regular, monospace;
}

/* 金额大字 */
.ps-amount-box {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(247, 147, 26, 0.04));
  border: 1px solid rgba(247, 147, 26, 0.25);
  border-radius: 14px;
  padding: 18px 16px;
  text-align: center;
  margin-bottom: 14px;
}
.ps-amount-label {
  font-size: 11px;
  color: var(--sub, #aaa);
  margin-bottom: 6px;
  letter-spacing: 0.5px;
}
.ps-amount-value {
  font-size: 32px;
  font-weight: 900;
  color: #F7931A;
  letter-spacing: -0.5px;
}
.ps-amount-unit {
  font-size: 14px;
  font-weight: 700;
  color: var(--sub, #888);
  margin-left: 6px;
}
.ps-amount-input {
  background: transparent;
  border: none;
  color: #F7931A;
  font-size: 32px;
  font-weight: 900;
  width: 60%;
  text-align: center;
  outline: none;
  border-bottom: 1px dashed rgba(247, 147, 26, 0.4);
  padding-bottom: 4px;
}
.ps-memo {
  margin-top: 10px;
  font-size: 12px;
  color: var(--sub, #aaa);
}

/* 资产选择 */
.ps-asset-picker {
  margin-bottom: 14px;
}
.ps-asset-label {
  font-size: 12px;
  color: var(--sub, #aaa);
  margin-bottom: 6px;
}
.ps-asset-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.ps-asset-btn {
  flex: 1;
  min-width: 70px;
  padding: 8px 12px;
  background: var(--soft, rgba(255, 255, 255, 0.08));
  border: 1px solid var(--line, rgba(255,255,255,0.1));
  color: var(--text, #fff);
  border-radius: 10px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.ps-asset-active {
  background: rgba(247, 147, 26, 0.18);
  border-color: #F7931A;
  color: #F7931A;
}

/* 费用 */
.ps-fee {
  background: var(--soft, rgba(255,255,255,0.04));
  border-radius: 10px;
  padding: 10px 14px;
  margin-bottom: 12px;
}
.ps-fee-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  padding: 4px 0;
  color: var(--sub, #aaa);
}
.ps-fee-low { color: #19c37d; }
.ps-fee-total {
  border-top: 1px dashed var(--line, rgba(255, 255, 255, 0.08));
  padding-top: 8px;
  margin-top: 4px;
  font-weight: 700;
  color: var(--text, #fff);
  font-size: 13px;
}

/* 速度提示 */
.ps-speed {
  font-size: 11px;
  color: #19c37d;
  text-align: center;
  margin-bottom: 16px;
  background: rgba(25,195,125,0.08);
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid rgba(25,195,125,0.18);
}

/* 操作按钮 */
.ps-actions {
  display: flex;
  gap: 10px;
  margin-top: 14px;
}
.ps-cancel-btn,
.ps-confirm-btn {
  flex: 1;
  padding: 14px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 800;
  border: none;
  cursor: pointer;
  transition: transform 0.1s, opacity 0.1s;
}
.ps-cancel-btn {
  background: var(--soft, rgba(255, 255, 255, 0.08));
  color: var(--text, #fff);
}
.ps-confirm-btn {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
}
.ps-confirm-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.ps-confirm-btn:not(:disabled):active {
  transform: scale(0.98);
}

/* loading */
.ps-loading {
  text-align: center;
  padding: 40px 20px;
}
.ps-spinner {
  width: 40px;
  height: 40px;
  margin: 0 auto 16px;
  border: 3px solid rgba(247, 147, 26, 0.2);
  border-top-color: #F7931A;
  border-radius: 50%;
  animation: ps-spin 0.8s linear infinite;
}
@keyframes ps-spin { to { transform: rotate(360deg); } }
.ps-loading-text {
  font-size: 15px;
  font-weight: 700;
  color: var(--text, #fff);
}
.ps-loading-sub {
  font-size: 12px;
  color: var(--sub, #aaa);
  margin-top: 6px;
}

/* success */
.ps-success {
  text-align: center;
  padding: 20px 10px;
}
.ps-success-icon {
  width: 64px;
  height: 64px;
  margin: 0 auto 16px;
  background: linear-gradient(135deg, #19c37d, #19C37D);
  border-radius: 50%;
  font-size: 36px;
  font-weight: 900;
  color: #fff;
  display: grid;
  place-items: center;
  box-shadow: 0 6px 20px rgba(25,195,125,0.4);
}
.ps-success-title {
  font-size: 18px;
  font-weight: 800;
  color: #19c37d;
  margin-bottom: 16px;
}
.ps-success-detail {
  background: var(--card, #232326);
  border-radius: 12px;
  padding: 12px 16px;
  margin-bottom: 16px;
  text-align: left;
}
.ps-success-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  padding: 6px 0;
  border-bottom: 1px solid var(--line, rgba(255, 255, 255, 0.08));
}
.ps-success-row:last-child { border-bottom: none; }
.ps-mono {
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-size: 11px;
}

/* error */
.ps-error {
  text-align: center;
  padding: 20px 10px;
}
.ps-error-icon {
  width: 56px;
  height: 56px;
  margin: 0 auto 14px;
  background: rgba(255,75,75,0.12);
  border: 2px solid #ff4b4b;
  border-radius: 50%;
  font-size: 28px;
  font-weight: 900;
  color: #ff4b4b;
  display: grid;
  place-items: center;
}
.ps-error-title {
  font-size: 16px;
  font-weight: 800;
  color: #ff4b4b;
  margin-bottom: 8px;
}
.ps-error-msg {
  font-size: 13px;
  color: var(--sub, #aaa);
  margin-bottom: 16px;
  word-break: break-all;
}
</style>
