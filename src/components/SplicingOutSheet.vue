<!--
  SplicingOutSheet.vue — Splicing-Out 弹层

  作用: 用户把通道余额取回 BTC 主网 (退出/部分退出通道)
  提现数据(演示)

  跟 SplicingInSheet 同模式. 关键差异:
    · 上限是 "通道余额", 不是钱包主网余额
    · 一笔 Descend TX 直接广播到 L1, 1 个 BTC 主网确认 (~10 分钟) 后到主网钱包
    · 不需要 24h CSV (不是紧急关闭, 是协作 splicing)
-->
<template>
  <transition name="bl-sheet">
    <div v-if="open" class="bl-sheet-mask" @click.self="onCancel">
      <div class="bl-sheet">
        <!-- header -->
        <div class="bl-sheet-header">
          <div class="bl-sheet-title">
            <span class="bl-sheet-icon">⬇</span>
            <span>{{ t('splicingOut.title') }}</span>
          </div>
          <button class="bl-sheet-close" @click="onCancel">✕</button>
        </div>

        <!-- 步骤 1: 输入金额 -->
        <div v-if="step === 'input'" class="bl-sheet-body">
          <div class="bl-sheet-info">
            <p>{{ t('splicingOut.intro') }}</p>
            <p class="bl-sheet-hint">
              {{ t('splicingOut.intro_hint') }}
            </p>
          </div>

          <!-- 通道余额 -->
          <div class="bl-balance-card">
            <span>{{ t('splicingOut.balance_label') }}</span>
            <strong>{{ store.totalBalanceSat.toLocaleString() }} sats</strong>
          </div>

          <!-- 金额输入 -->
          <label class="bl-sheet-label">{{ t('splicingOut.amount_label') }}</label>
          <div class="bl-sheet-input-row">
            <input
              v-model.number="amountSat"
              type="number"
              min="1000"
              :max="store.totalBalanceSat"
              :placeholder="t('splicingOut.amount_placeholder')"
              class="bl-sheet-input"
              autofocus
            />
            <span class="bl-sheet-unit">sats</span>
          </div>
          <div class="bl-sheet-quick">
            <button class="bl-quick-btn" @click="setPercent(0.25)">25%</button>
            <button class="bl-quick-btn" @click="setPercent(0.5)">50%</button>
            <button class="bl-quick-btn" @click="setPercent(0.75)">75%</button>
            <button class="bl-quick-btn max" @click="amountSat = store.totalBalanceSat">MAX</button>
          </div>
          <div v-if="amountSat > 0" class="bl-sheet-fiat">≈ ¥{{ formatFiat(amountSat * 0.003) }}</div>

          <!-- 错误 -->
          <div v-if="errorMsg" class="bl-sheet-error">{{ errorMsg }}</div>

          <!-- 接收地址 -->
          <label class="bl-sheet-label">{{ t('splicingOut.addr_label') }}</label>
          <div class="bl-sheet-input-row">
            <input
              v-model="receiveAddr"
              type="text"
              placeholder="bc1q... / bc1p... / 3... / 1..."
              class="bl-sheet-input bl-mono"
            />
          </div>
          <button class="bl-link" @click="useWalletDefault">{{ t('splicingOut.use_default_addr') }}</button>

          <!-- 费用预估 -->
          <div v-if="amountSat >= 1000 && receiveAddr && !errorMsg" class="bl-sheet-fee-card">
            <div class="bl-fee-row">
              <span>{{ t('splicingOut.fee_label') }}</span>
              <strong>{{ estimatedFeeSat }} sats</strong>
            </div>
            <div class="bl-fee-row">
              <span>{{ t('splicingOut.eta_label') }}</span>
              <strong>{{ t('splicingOut.eta_value') }}</strong>
            </div>
            <div class="bl-fee-row total">
              <span>{{ t('splicingOut.actual_l1') }}</span>
              <strong class="bl-fee-total">{{ amountSat - estimatedFeeSat }} sats</strong>
            </div>
          </div>

          <!-- 模式说明 -->
          <details class="bl-sheet-details">
            <summary>{{ t('splicingOut.compare_summary') }}</summary>
            <div class="bl-mode-compare">
              <div>
                <h4>{{ t('splicingOut.compare_coop_title') }}</h4>
                <p>{{ t('splicingOut.compare_coop_1') }}</p>
                <p>{{ t('splicingOut.compare_coop_2') }}</p>
                <p>{{ t('splicingOut.compare_coop_3') }}</p>
              </div>
              <div>
                <h4>{{ t('splicingOut.compare_force_title') }}</h4>
                <p>{{ t('splicingOut.compare_force_1') }}</p>
                <p>{{ t('splicingOut.compare_force_2') }}</p>
                <p>{{ t('splicingOut.compare_force_3') }}</p>
                <p>{{ t('splicingOut.compare_force_4') }}</p>
              </div>
            </div>
          </details>
        </div>

        <!-- 步骤 2: 确认 -->
        <div v-if="step === 'confirm'" class="bl-sheet-body">
          <div class="bl-confirm-icon">⬇</div>
          <div class="bl-confirm-title">{{ t('splicingOut.confirm_title') }}</div>
          <div class="bl-confirm-amount">
            <strong>{{ amountSat.toLocaleString() }}</strong>
            <span>sats</span>
          </div>
          <div class="bl-confirm-fiat">≈ ¥{{ formatFiat(amountSat * 0.003) }}</div>

          <ul class="bl-confirm-list">
            <li>
              <span>{{ t('splicingOut.fee_label') }}</span>
              <strong>{{ estimatedFeeSat }} sats</strong>
            </li>
            <li>
              <span>{{ t('splicingOut.actual_l1') }}</span>
              <strong>{{ amountSat - estimatedFeeSat }} sats</strong>
            </li>
            <li>
              <span>{{ t('splicingOut.eta_label') }}</span>
              <strong>{{ t('splicingOut.confirm_eta') }}</strong>
            </li>
            <li>
              <span>{{ t('splicingOut.confirm_recv_addr') }}</span>
              <strong class="bl-confirm-mono">{{ shortAddr(receiveAddr) }}</strong>
            </li>
            <li>
              <span>{{ t('splicingOut.channel_remain') }}</span>
              <strong>{{ (store.totalBalanceSat - amountSat).toLocaleString() }} sats</strong>
            </li>
          </ul>

          <div class="bl-confirm-warn">
            {{ t('splicingOut.warn_sign_request') }}
          </div>
        </div>

        <!-- 步骤 3: 处理中 -->
        <div v-if="step === 'pending'" class="bl-sheet-body bl-sheet-center">
          <div class="bl-spinner"></div>
          <div class="bl-pending-title">{{ t('splicingOut.pending_collect') }}</div>
          <div class="bl-pending-sub">{{ t('splicingOut.pending_sub') }}</div>
        </div>

        <!-- 步骤 4: 成功 -->
        <div v-if="step === 'success'" class="bl-sheet-body bl-sheet-center">
          <div class="bl-success-icon">✓</div>
          <div class="bl-success-title">{{ t('splicingOut.success_title') }}</div>
          <div class="bl-success-sub">{{ t('splicingOut.success_sub') }}</div>
          <code class="bl-success-tx">{{ shortTx(txId) }}</code>
          <a class="bl-success-link" :href="txExplorerUrl(txId, walletStore.network)" target="_blank">{{ t('splicingOut.success_link') }}</a>
        </div>

        <!-- 错误 -->
        <div v-if="step === 'error'" class="bl-sheet-body bl-sheet-center">
          <div class="bl-error-icon">✕</div>
          <div class="bl-error-title">{{ t('splicingOut.error_title') }}</div>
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

  <!--
    sig#2 补签弹窗 (零 UI 主结构改, 只挂内嵌弹窗).
    后端返回 status=awaiting_user_sig 时打开, 补签 + 上链后回灌 txId 走原 success.
  -->
  <SpliceOutSigDialog
    v-model:open="sigDlgOpen"
    :channel-id="sigChannelId"
    :reservation-id="sigReservationId"
    :partial-tx-hex="sigPartialTxHex"
    :funding-utxo="sigFundingUtxo"
    :fee-sat="sigFeeSat"
    :receive-addr="receiveAddr"
    @done="onSigDone"
    @failed="onSigFailed"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useChannelStore } from '../stores/useChannelStore'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '../utils/explorerUrl'
import { fetchFeeRates } from '../services/feeRatesService'
import { useT } from '@/i18n'
// sig#2 补签弹窗 (零 UI 主结构改)
import SpliceOutSigDialog from './SpliceOutSigDialog.vue'
// toast: sig#2 完成时给一发"提回成功"
import { toast } from '@/stores/useToastStore'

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
const receiveAddr = ref<string>('')
const txId = ref<string>('')
const errorMsg = ref<string>('')

// sig#2 状态 (弹窗 SpliceOutSigDialog 用)
const sigDlgOpen = ref(false)
const sigChannelId = ref<string>('')
const sigReservationId = ref<number | string | undefined>(undefined)
const sigPartialTxHex = ref<string | undefined>(undefined)
const sigFundingUtxo = ref<{ txid: string; vout: number; sats: number } | undefined>(undefined)
const sigFeeSat = ref<number | undefined>(undefined)

// splicing-out vbytes 估 280 (input + 2 outputs P2TR).
// [SAFETY-SCRUBBED] 原费率走真实 mempool.space mediumFee; demo 版由已中性化的 feeRatesService 提供.
const feeRateSatVb = ref<number>(5)
async function refreshFeeRate() {
  try {
    const r = await fetchFeeRates(walletStore.network === 'testnet' ? 'testnet' : 'livenet')
    if (r?.medium && r.medium > 0) feeRateSatVb.value = r.medium
  } catch { /* 保留 5 sat/vB 兜底 */ }
}
onMounted(() => { void refreshFeeRate() })
watch(() => props.open, (o) => { if (o) void refreshFeeRate() })

const SPLICING_VBYTES = 280
const estimatedFeeSat = computed(() => {
  if (amountSat.value < 1000) return 0
  return Math.ceil(SPLICING_VBYTES * feeRateSatVb.value)
})

const canProceed = computed(() => {
  if (amountSat.value < 1000) return false
  if (amountSat.value > store.totalBalanceSat) return false
  if (amountSat.value <= estimatedFeeSat.value) return false
  if (!receiveAddr.value || !isValidBtcAddress(receiveAddr.value)) return false
  return true
})

watch(amountSat, (v) => {
  errorMsg.value = ''
  if (v > 0 && v < 1000) errorMsg.value = t('splicingOut.err_min_amount')
  else if (v > store.totalBalanceSat) errorMsg.value = t('splicingOut.err_over_balance', { sats: store.totalBalanceSat.toLocaleString() })
  else if (v > 0 && v <= estimatedFeeSat.value) errorMsg.value = t('splicingOut.err_below_fee')
})

watch(receiveAddr, (v) => {
  if (v && !isValidBtcAddress(v)) {
    errorMsg.value = t('splicingOut.err_addr_format')
  } else if (errorMsg.value && errorMsg.value === t('splicingOut.err_addr_format')) {
    errorMsg.value = ''
  }
})

watch(() => props.open, (o) => {
  if (o) {
    step.value = 'input'
    amountSat.value = 0
    receiveAddr.value = ''
    errorMsg.value = ''
    txId.value = ''
  } else {
    // sheet 关闭时清 sig#2 状态防泄漏 (partialTxHex / reservationId)
    sigDlgOpen.value = false
    sigPartialTxHex.value = undefined
    sigReservationId.value = undefined
    sigFundingUtxo.value = undefined
    sigFeeSat.value = undefined
    sigChannelId.value = ''
  }
})

function setPercent(p: number) {
  amountSat.value = Math.floor(store.totalBalanceSat * p)
}

function useWalletDefault() {
  // 用当前钱包主地址 (示意)
  const a = walletStore.account?.address
  if (a) receiveAddr.value = a
}

async function onSubmit() {
  step.value = 'pending'
  errorMsg.value = ''
  try {
    // 传 receiveAddr (SigDialog 展示用)
    const r = await store.splicingOut(amountSat.value, receiveAddr.value || undefined)

    // backend 返回 awaiting_user_sig 时, 进入 sig#2 隐式步骤;
    // 否则 (demo / broadcasting / completed) 走原路径.
    if (r.status === 'awaiting_user_sig' && r.partialTxHex && r.reservationId) {
      // 把 sig#2 状态搬上 dialog
      // channelId 优先用 store.channels[*].id, 否则回退 receiveAddr (后端临时也接 addr-as-id)
      const ch = store.channels.find(c => (c as any).id || (c as any).channelId) as any
      sigChannelId.value = ch?.id || ch?.channelId || receiveAddr.value || ''
      sigReservationId.value = r.reservationId
      sigPartialTxHex.value = r.partialTxHex
      sigFundingUtxo.value = r.fundingUtxo
      sigFeeSat.value = r.feeSat
      sigDlgOpen.value = true
      // step 保持 pending, dialog 完成后回灌 txId 切 success
      return
    }

    // 原路径 (demo / 已广播) 直接 success
    txId.value = r.txId
    step.value = 'success'
  } catch (e: any) {
    errorMsg.value = e?.message ?? String(e)
    step.value = 'error'
  }
}

// sig#2 完成 → 上链 txid 回灌走原 success 分支
function onSigDone(payload: { txId: string }) {
  txId.value = payload.txId
  step.value = 'success'
  // toast "提回成功" (Sheet success 步已渲染区块浏览器链接, 不重复)
  try { toast.success(t('splicingOut.success_title')) } catch { /* toast 未挂不阻塞 */ }
}

// sig#2 出错 / 用户取消 → 走 error 分支
function onSigFailed(payload: { reason: string }) {
  if (payload.reason === 'user_cancelled') {
    // 用户主动取消 → 退回 confirm 步让用户重选
    step.value = 'confirm'
    return
  }
  errorMsg.value = payload.reason
  step.value = 'error'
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

function shortTx(tx: string): string {
  if (!tx || tx.length < 16) return tx
  return tx.slice(0, 10) + '...' + tx.slice(-6)
}

function shortAddr(a: string): string {
  if (!a || a.length < 18) return a
  return a.slice(0, 10) + '...' + a.slice(-8)
}

function isValidBtcAddress(addr: string): boolean {
  if (!addr) return false
  // 简单格式校验 (真实校验 W4+ 接 utils/addressValidator.ts)
  return /^(bc1[qp][a-z0-9]{38,}|tb1[qp][a-z0-9]{38,}|[13][a-zA-HJ-NP-Z0-9]{25,34})$/.test(addr)
}
</script>

<style scoped>
/* 主体复用 SplicingInSheet 的样式; 这里只覆盖差异色调 (橙色, descending) */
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
  border-top: 1px solid rgba(255, 167, 38, 0.3);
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
  background: rgba(255, 167, 38, 0.15);
  color: #F7931A;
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

.bl-balance-card {
  display: flex; justify-content: space-between; align-items: center;
  background: rgba(247, 147, 26, 0.06);
  border: 1px solid rgba(247, 147, 26, 0.2);
  border-radius: 10px;
  padding: 12px 14px;
  margin-top: 12px;
}
.bl-balance-card span { font-size: 12px; color: var(--sub); }
.bl-balance-card strong {
  font-size: 16px; font-weight: 700;
  color: #f7931a;
}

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
.bl-mono { font-family: 'SF Mono', monospace; font-size: 12px; }
.bl-sheet-input:focus { background: rgba(255, 167, 38, 0.04); }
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
.bl-quick-btn:hover { border-color: #F7931A; color: #F7931A; }
.bl-quick-btn.max { color: #f7931a; border-color: rgba(247,147,26,0.3); }

.bl-link {
  display: inline-block;
  margin-top: 6px;
  background: none; border: none;
  color: #29b6f6; font-size: 11px; font-weight: 600;
  cursor: pointer;
}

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
.bl-fee-total { color: #F7931A !important; font-size: 14px !important; }

.bl-sheet-details {
  margin-top: 14px;
  background: rgba(112, 122, 138, 0.04);
  border: 1px solid rgba(112, 122, 138, 0.15);
  border-radius: 8px;
  padding: 8px 12px;
}
.bl-sheet-details summary {
  font-size: 12px; font-weight: 600;
  color: #29b6f6;
  cursor: pointer;
  list-style: none;
}
.bl-sheet-details summary::-webkit-details-marker { display: none; }
.bl-mode-compare {
  display: grid; grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 10px;
  font-size: 11px;
  color: var(--sub);
}
.bl-mode-compare h4 {
  font-size: 11px;
  color: var(--text);
  margin: 0 0 4px;
}
.bl-mode-compare p {
  margin: 0;
  line-height: 1.6;
}

.bl-confirm-icon {
  font-size: 36px;
  width: 64px; height: 64px;
  background: rgba(255, 167, 38, 0.15);
  color: #F7931A;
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
  color: #F7931A;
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
  border-top-color: #F7931A;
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
  max-width: 80%;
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
  background: #F7931A;
  color: #000;
}
.bl-btn-primary.full { grid-column: 1 / -1; }
.bl-btn-primary:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.bl-sheet-enter-active,
.bl-sheet-leave-active { transition: opacity 0.22s; }
.bl-sheet-enter-active .bl-sheet,
.bl-sheet-leave-active .bl-sheet { transition: transform 0.22s; }
.bl-sheet-enter-from, .bl-sheet-leave-to { opacity: 0; }
.bl-sheet-enter-from .bl-sheet,
.bl-sheet-leave-to .bl-sheet { transform: translateY(60px); }
</style>
