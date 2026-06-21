<!--
  SplicingInSheet.vue — Splicing-In 弹层

  作用: 用户把 BTC 主网余额转入 DEMO 通道 (扩容)
  对应 STP: AscendData (CONTENT_TYPE_ASCENDING = 1)

  流程 (演示阶段):
    1. 用户输入金额 (sats)
    2. 显示费用预估 + 到账时间预估
    3. 调 useChannelStore.splicingIn(amountSat)
    4. 显示 txId + "已广播, 1 个 BTC 主网确认 (~10 分钟) 后通道余额更新"
    5. 演示态: 仅 UI 流程, 不签名、不广播

  注意: 本 sheet 只是 UI 展示. 不存任何敏感数据.

  父组件用法:
    <SplicingInSheet v-model:open="showIn" @done="onDone" />
-->
<template>
  <transition name="bl-sheet">
    <div v-if="open" class="bl-sheet-mask" @click.self="onCancel">
      <div class="bl-sheet">
        <!-- header -->
        <div class="bl-sheet-header">
          <div class="bl-sheet-title">
            <span class="bl-sheet-icon">⬆</span>
            <span>{{ t('splicingIn.title') }}</span>
          </div>
          <button class="bl-sheet-close" @click="onCancel">✕</button>
        </div>

        <!-- 步骤 1: 输入金额 -->
        <div v-if="step === 'input'" class="bl-sheet-body">
          <div class="bl-sheet-info">
            <p>{{ t('splicingIn.intro') }}</p>
            <p class="bl-sheet-hint">{{ t('splicingIn.intro_hint') }}</p>
          </div>

          <!-- 金额输入 -->
          <label class="bl-sheet-label">{{ t('splicingIn.amount_label') }}</label>
          <div class="bl-sheet-input-row">
            <input
              v-model.number="amountSat"
              type="number"
              min="1000"
              :max="maxSat"
              :placeholder="t('splicingOut.amount_placeholder')"
              class="bl-sheet-input"
              autofocus
            />
            <span class="bl-sheet-unit">sats</span>
          </div>
          <div class="bl-sheet-quick">
            <button v-for="p in quickAmounts" :key="p.value" class="bl-quick-btn" @click="amountSat = p.value">
              {{ p.label }}
            </button>
            <button class="bl-quick-btn max" @click="amountSat = maxSat">MAX</button>
          </div>
          <div v-if="amountSat > 0" class="bl-sheet-fiat">≈ ¥{{ formatFiat(amountSat * 0.003) }}</div>

          <!-- 错误 -->
          <div v-if="errorMsg" class="bl-sheet-error">{{ errorMsg }}</div>

          <!-- 费用预估 -->
          <div v-if="amountSat >= 1000 && !errorMsg" class="bl-sheet-fee-card">
            <div class="bl-fee-row">
              <span>{{ t('splicingIn.fee_label') }}</span>
              <strong>{{ estimatedFeeSat }} sats</strong>
            </div>
            <div class="bl-fee-row">
              <span>{{ t('splicingIn.eta_label') }}</span>
              <strong>{{ t('splicingIn.eta_value') }}</strong>
            </div>
            <div class="bl-fee-row total">
              <span>{{ t('splicingIn.actual_l2') }}</span>
              <strong class="bl-fee-total">{{ amountSat - estimatedFeeSat }} sats</strong>
            </div>
          </div>

          <!-- 安全说明 -->
          <details class="bl-sheet-details">
            <summary>{{ t('splicingIn.safety_summary') }}</summary>
            <ul class="bl-sheet-tips">
              <li>{{ t('splicingIn.safety_1') }}</li>
              <li>{{ t('splicingIn.safety_2') }}</li>
              <li>{{ t('splicingIn.safety_3') }}</li>
              <li>{{ t('splicingIn.safety_4') }}</li>
            </ul>
          </details>
        </div>

        <!-- 步骤 2: 确认 -->
        <div v-if="step === 'confirm'" class="bl-sheet-body">
          <div class="bl-confirm-icon">⬆</div>
          <div class="bl-confirm-title">{{ t('splicingIn.confirm_title') }}</div>
          <div class="bl-confirm-amount">
            <strong>{{ amountSat.toLocaleString() }}</strong>
            <span>sats</span>
          </div>
          <div class="bl-confirm-fiat">≈ ¥{{ formatFiat(amountSat * 0.003) }}</div>

          <ul class="bl-confirm-list">
            <li>
              <span>{{ t('splicingIn.fee_label') }}</span>
              <strong>{{ estimatedFeeSat }} sats</strong>
            </li>
            <li>
              <span>{{ t('splicingIn.actual_l2') }}</span>
              <strong>{{ amountSat - estimatedFeeSat }} sats</strong>
            </li>
            <li>
              <span>{{ t('splicingIn.eta_label') }}</span>
              <strong>{{ t('splicingIn.confirm_eta') }}</strong>
            </li>
            <li>
              <span>多签托管</span>
              <strong class="bl-confirm-mono">tb1q...{{ shortAddr }}</strong>
            </li>
          </ul>

          <div class="bl-confirm-warn">
            {{ t('splicingIn.warn_sign_request') }}
          </div>
        </div>

        <!-- 步骤 3: 处理中 -->
        <div v-if="step === 'pending'" class="bl-sheet-body bl-sheet-center">
          <div class="bl-spinner"></div>
          <div class="bl-pending-title">{{ t('splicingIn.pending_title') }}</div>
          <div class="bl-pending-sub">{{ t('splicingIn.pending_sub') }}</div>
        </div>

        <!-- 步骤 4: 成功 -->
        <div v-if="step === 'success'" class="bl-sheet-body bl-sheet-center">
          <div class="bl-success-icon">✓</div>
          <div class="bl-success-title">{{ t('splicingIn.success_title') }}</div>
          <div class="bl-success-sub">{{ t('splicingIn.success_sub') }}</div>
          <code class="bl-success-tx">{{ shortTx(txId) }}</code>
          <a class="bl-success-link" :href="txExplorerUrl(txId, walletStore.network)" target="_blank">{{ t('splicingIn.success_link') }}</a>
        </div>

        <!-- 错误 -->
        <div v-if="step === 'error'" class="bl-sheet-body bl-sheet-center">
          <div class="bl-error-icon">✕</div>
          <div class="bl-error-title">{{ t('splicingIn.error_title') }}</div>
          <div class="bl-error-sub">{{ errorMsg }}</div>
        </div>

        <!-- footer 按钮 -->
        <div class="bl-sheet-footer">
          <template v-if="step === 'input'">
            <button class="bl-btn-cancel" @click="onCancel">{{ t('splicingOut.btn_cancel') }}</button>
            <button class="bl-btn-primary" :disabled="!canProceed" @click="step = 'confirm'">
              {{ t('splicingOut.btn_next') }}
            </button>
          </template>
          <template v-else-if="step === 'confirm'">
            <button class="bl-btn-cancel" @click="step = 'input'">{{ t('splicingOut.btn_back') }}</button>
            <button class="bl-btn-primary" @click="onSubmit">{{ t('splicingOut.btn_sign') }}</button>
          </template>
          <template v-else-if="step === 'success'">
            <button class="bl-btn-primary full" @click="onDone">{{ t('splicingOut.btn_done') }}</button>
          </template>
          <template v-else-if="step === 'error'">
            <button class="bl-btn-cancel" @click="step = 'input'">{{ t('splicingOut.btn_retry') }}</button>
            <button class="bl-btn-primary" @click="onCancel">{{ t('splicingOut.btn_close') }}</button>
          </template>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useChannelStore } from '../stores/useChannelStore'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '../utils/explorerUrl'
import { fetchFeeRates } from '../services/feeRatesService'
import { useT } from '@/i18n'

const { t } = useT()

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{
  (e: 'update:open', v: boolean): void
  (e: 'done', payload: { txId: string; amountSat: number }): void
}>()

const store = useChannelStore()
const walletStore = useWalletStore()

type Step = 'input' | 'confirm' | 'pending' | 'success' | 'error'
const step = ref<Step>('input')
const amountSat = ref<number>(0)
const txId = ref<string>('')
const errorMsg = ref<string>('')

// L1 主网余额上限 — 取 walletStore.balance.total (sats), 后端不可用时降级 0.
const maxSat = computed(() => walletStore.balance?.total ?? 0)

// Anchor TX 费率估算, vsize 估 250 vB.
// [SAFETY-SCRUBBED] 原从真实 mempool.space 拉 mediumFee; demo 版由已中性化的 feeRatesService
//   提供(不连真网络), 拉不到时保留 5 sat/vB 兜底.
const feeRateSatVb = ref<number>(5)
async function refreshFeeRate() {
  try {
    const r = await fetchFeeRates(walletStore.network === 'testnet' ? 'testnet' : 'livenet')
    if (r?.medium && r.medium > 0) feeRateSatVb.value = r.medium
  } catch { /* 保留兜底 */ }
}
onMounted(() => { void refreshFeeRate() })
watch(() => props.open, (o) => { if (o) void refreshFeeRate() })

const ANCHOR_VBYTES = 250
const estimatedFeeSat = computed(() => {
  if (amountSat.value < 1000) return 0
  return Math.ceil(ANCHOR_VBYTES * feeRateSatVb.value)
})

// 通道地址尾段 — 取 channelStore.channels[0].channelId, 没有则空态.
const shortAddr = computed(() => {
  const ch = store.channels?.[0]
  if (!ch?.channelId) return '—'
  const id = String(ch.channelId)
  return id.length > 16 ? id.slice(0, 8) + '…' + id.slice(-6) : id
})

const quickAmounts = [
  { label: '0.001 BTC', value: 100_000 },
  { label: '0.005 BTC', value: 500_000 },
  { label: '0.01 BTC', value: 1_000_000 },
]

const canProceed = computed(() => {
  if (amountSat.value < 1000) return false
  if (amountSat.value > maxSat.value) return false
  if (amountSat.value <= estimatedFeeSat.value) return false
  return true
})

// 实时校验
watch(amountSat, (v) => {
  errorMsg.value = ''
  if (v > 0 && v < 1000) errorMsg.value = t('splicingOut.err_min_amount')
  else if (v > maxSat.value) errorMsg.value = t('splicingIn.err_max_balance', { sats: maxSat.value.toLocaleString() })
  else if (v > 0 && v <= estimatedFeeSat.value) errorMsg.value = t('splicingOut.err_below_fee')
})

// 重置
watch(() => props.open, (o) => {
  if (o) {
    step.value = 'input'
    amountSat.value = 0
    errorMsg.value = ''
    txId.value = ''
  }
})

async function onSubmit() {
  step.value = 'pending'
  errorMsg.value = ''
  try {
    // [SAFETY-SCRUBBED] demo 版本不调用任何钱包 SDK、不签名、不广播、不连后端,
    //   仅返回确定性假 txId 让 UI 演示成功态.
    const toAddress = walletStore.account?.address
    if (!toAddress) throw new Error('钱包未连接(无 L2 地址)')
    await new Promise((resolve) => setTimeout(resolve, 600))
    txId.value = 'DEMO_TXID_NOT_REAL_' + 'f'.repeat(64)
    step.value = 'success'
  } catch (e: any) {
    errorMsg.value = e?.message ?? String(e)
    step.value = 'error'
  }
}

function onCancel() {
  emit('update:open', false)
}

function onDone() {
  emit('done', { txId: txId.value, amountSat: amountSat.value })
  emit('update:open', false)
}

function formatFiat(n: number): string {
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 0 })
}

function shortTx(t: string): string {
  if (!t || t.length < 16) return t
  return t.slice(0, 10) + '...' + t.slice(-6)
}
</script>

<style scoped>
.bl-sheet-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.65);
  display: flex; align-items: flex-end; justify-content: center;
  z-index: 9000;
}
.bl-sheet {
  width: 100%; max-width: 480px;
  background: var(--card, #1c1c21);
  border-top-left-radius: 18px;
  border-top-right-radius: 18px;
  border-top: 1px solid rgba(247, 147, 26, 0.3);
  display: flex; flex-direction: column;
  max-height: 85vh;
}
.bl-sheet-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 14px 18px;
  border-bottom: 1px solid var(--line, #2a2a31);
}
.bl-sheet-title {
  display: flex; align-items: center; gap: 8px;
  font-size: 15px; font-weight: 700;
}
.bl-sheet-icon {
  width: 28px; height: 28px;
  display: inline-flex; align-items: center; justify-content: center;
  background: rgba(25, 195, 125, 0.15);
  color: #19C37D;
  border-radius: 50%;
  font-size: 16px;
}
.bl-sheet-close {
  background: none; border: none;
  font-size: 18px; color: var(--sub);
  cursor: pointer;
  width: 32px; height: 32px;
}
.bl-sheet-body {
  padding: 18px;
  overflow-y: auto;
  flex: 1;
}
.bl-sheet-center {
  display: flex; flex-direction: column; align-items: center;
  text-align: center;
  padding-top: 40px;
}
.bl-sheet-info p {
  font-size: 13px; line-height: 1.6;
  color: var(--text);
  margin: 0 0 6px;
}
.bl-sheet-hint { color: var(--sub) !important; font-size: 11px !important; }

.bl-sheet-label {
  display: block;
  font-size: 11px; color: var(--sub);
  text-transform: uppercase; letter-spacing: 0.5px;
  margin: 16px 0 6px;
}
.bl-sheet-input-row {
  display: flex; align-items: center;
  background: var(--bg, #0d0d0f);
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow: hidden;
}
.bl-sheet-input {
  flex: 1;
  background: transparent; border: none;
  color: var(--text);
  padding: 12px 14px;
  font-size: 14px;
  outline: none;
}
.bl-sheet-input:focus { background: rgba(25, 195, 125, 0.04); }
.bl-sheet-unit {
  padding: 0 14px;
  font-size: 12px; color: var(--sub);
  border-left: 1px solid var(--line);
  align-self: stretch;
  display: flex; align-items: center;
}
.bl-sheet-quick {
  display: flex; gap: 6px;
  margin-top: 8px;
}
.bl-quick-btn {
  flex: 1;
  background: var(--bg);
  color: var(--sub);
  border: 1px solid var(--line);
  font-size: 11px;
  padding: 6px 4px;
  border-radius: 6px;
  cursor: pointer;
}
.bl-quick-btn:hover { border-color: #19C37D; color: #19C37D; }
.bl-quick-btn.max { color: #f7931a; border-color: rgba(247,147,26,0.3); }

.bl-sheet-fiat {
  font-size: 11px; color: var(--sub);
  text-align: right;
  margin-top: 4px;
}
.bl-sheet-error {
  font-size: 12px; color: #F45B73;
  margin-top: 8px;
  background: rgba(244, 91, 115, 0.06);
  padding: 6px 10px;
  border-left: 3px solid #F45B73;
  border-radius: 4px;
}

.bl-sheet-fee-card {
  background: var(--bg, #0d0d0f);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 12px 14px;
  margin-top: 14px;
}
.bl-fee-row {
  display: flex; justify-content: space-between;
  font-size: 12px;
  padding: 4px 0;
  color: var(--sub);
}
.bl-fee-row strong { color: var(--text); font-weight: 600; }
.bl-fee-row.total {
  border-top: 1px dashed var(--line);
  margin-top: 4px;
  padding-top: 8px;
}
.bl-fee-total { color: #19C37D !important; font-size: 14px !important; }

.bl-sheet-details {
  margin-top: 14px;
  background: rgba(25, 195, 125, 0.04);
  border: 1px solid rgba(25, 195, 125, 0.15);
  border-radius: 8px;
  padding: 8px 12px;
}
.bl-sheet-details summary {
  font-size: 12px; font-weight: 600;
  color: #19C37D;
  cursor: pointer;
  list-style: none;
}
.bl-sheet-details summary::-webkit-details-marker { display: none; }
.bl-sheet-tips {
  list-style: none; padding: 8px 0 4px; margin: 0;
  font-size: 11px; color: var(--sub);
  line-height: 1.7;
}

.bl-confirm-icon {
  font-size: 36px;
  width: 64px; height: 64px;
  background: rgba(25, 195, 125, 0.15);
  color: #19C37D;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  margin: 0 auto 12px;
}
.bl-confirm-title {
  text-align: center;
  font-size: 14px; font-weight: 600;
  color: var(--sub);
}
.bl-confirm-amount {
  text-align: center;
  margin-top: 8px;
}
.bl-confirm-amount strong {
  font-size: 32px; font-weight: 800;
  color: #f7931a;
}
.bl-confirm-amount span {
  font-size: 14px; color: var(--sub);
  margin-left: 4px;
}
.bl-confirm-fiat {
  text-align: center;
  font-size: 12px; color: var(--sub);
  margin-bottom: 18px;
}
.bl-confirm-list {
  list-style: none; padding: 0; margin: 0 0 14px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 10px 14px;
}
.bl-confirm-list li {
  display: flex; justify-content: space-between;
  padding: 6px 0;
  font-size: 12px;
  color: var(--sub);
}
.bl-confirm-list li strong { color: var(--text); font-weight: 600; }
.bl-confirm-mono {
  font-family: 'SF Mono', monospace;
  font-size: 11px !important;
}
.bl-confirm-warn {
  font-size: 11px;
  color: #F7931A;
  background: rgba(255, 167, 38, 0.06);
  border-left: 3px solid #F7931A;
  padding: 8px 12px;
  border-radius: 4px;
}

.bl-spinner {
  width: 36px; height: 36px;
  border: 3px solid var(--line);
  border-top-color: #19C37D;
  border-radius: 50%;
  animation: bl-spin 0.8s linear infinite;
  margin-bottom: 14px;
}
@keyframes bl-spin { to { transform: rotate(360deg); } }
.bl-pending-title {
  font-size: 16px; font-weight: 700;
  margin-bottom: 4px;
}
.bl-pending-sub {
  font-size: 12px; color: var(--sub);
}

.bl-success-icon {
  font-size: 28px;
  width: 56px; height: 56px;
  background: #19C37D;
  color: #000;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  margin-bottom: 14px;
  font-weight: 800;
}
.bl-success-title {
  font-size: 16px; font-weight: 700;
  color: #19C37D;
  margin-bottom: 4px;
}
.bl-success-sub {
  font-size: 12px; color: var(--sub);
  margin-bottom: 14px;
}
.bl-success-tx {
  display: inline-block;
  font-family: 'SF Mono', monospace;
  font-size: 11px;
  background: var(--bg);
  border: 1px solid var(--line);
  padding: 6px 10px;
  border-radius: 6px;
  color: var(--text);
  margin-bottom: 8px;
}
.bl-success-link {
  font-size: 12px;
  color: #29b6f6;
  text-decoration: none;
  font-weight: 600;
}

.bl-error-icon {
  font-size: 24px; font-weight: 800;
  width: 56px; height: 56px;
  background: rgba(244, 91, 115, 0.15);
  color: #F45B73;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  margin-bottom: 14px;
}
.bl-error-title {
  font-size: 16px; font-weight: 700;
  color: #F45B73;
  margin-bottom: 4px;
}
.bl-error-sub {
  font-size: 12px; color: var(--sub);
  max-width: 80%;
}

/* footer */
.bl-sheet-footer {
  display: grid; grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 14px 18px;
  border-top: 1px solid var(--line);
}
.bl-btn-cancel,
.bl-btn-primary {
  padding: 12px;
  border-radius: 10px;
  font-size: 13px; font-weight: 700;
  cursor: pointer;
  border: none;
}
.bl-btn-cancel {
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
}
.bl-btn-primary {
  background: #19C37D;
  color: #000;
}
.bl-btn-primary.full { grid-column: 1 / -1; }
.bl-btn-primary:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* 过渡 */
.bl-sheet-enter-active,
.bl-sheet-leave-active { transition: opacity 0.22s; }
.bl-sheet-enter-active .bl-sheet,
.bl-sheet-leave-active .bl-sheet { transition: transform 0.22s; }
.bl-sheet-enter-from, .bl-sheet-leave-to { opacity: 0; }
.bl-sheet-enter-from .bl-sheet,
.bl-sheet-leave-to .bl-sheet { transform: translateY(60px); }
</style>
