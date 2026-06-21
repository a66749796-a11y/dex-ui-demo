<!--
  SpliceOutSigDialog.vue — Splicing-Out sig#2 弹窗 (UI 展示)

  作用 (UI 流程):
    - 在 SplicingOutSheet 进入 awaiting_user_sig 步骤时弹出, 承载 sig#2 的展示:
        1. 展示 input/output 摘要 (funding utxo / 收款地址 / fee)
        2. 演示 signing → submitting 状态流
        3. 完成后 emit('done', { txId }) 回上层 Sheet 走 success 分支

  [SAFETY-SCRUBBED] demo 版本仅保留 UI 状态演示, 返回确定性假 txId,
    不解析 PSBT/不签名/不广播/不连后端.

  样式: 对齐 SplicingOutSheet bl-sheet-* mask + 弹层 (橙色调).
-->
<template>
  <transition name="bl-sigdlg">
    <div v-if="open" class="bl-sigdlg-mask" @click.self="onCancel">
      <div class="bl-sigdlg">
        <!-- header -->
        <div class="bl-sigdlg-header">
          <div class="bl-sigdlg-title">
            <span class="bl-sigdlg-icon">✍</span>
            <span>{{ t('splicingOut.sig_title') }}</span>
          </div>
          <button v-if="canCancel" class="bl-sigdlg-close" @click="onCancel">✕</button>
        </div>

        <!-- body -->
        <div class="bl-sigdlg-body">
          <p class="bl-sigdlg-subtitle">{{ t('splicingOut.sig_subtitle') }}</p>

          <!-- 摘要卡 (funding utxo + 提现金额 + fee) -->
          <div v-if="fundingUtxo" class="bl-sigdlg-summary">
            <div class="bl-sigdlg-row">
              <span>{{ t('splicingOut.confirm_recv_addr') }}</span>
              <strong class="bl-sigdlg-mono">{{ shortAddr(receiveAddr) }}</strong>
            </div>
            <div class="bl-sigdlg-row">
              <span>Funding UTXO</span>
              <strong class="bl-sigdlg-mono">{{ shortTx(fundingUtxo.txid) }}:{{ fundingUtxo.vout }}</strong>
            </div>
            <div v-if="feeSat" class="bl-sigdlg-row">
              <span>{{ t('splicingOut.fee_label') }}</span>
              <strong>{{ feeSat.toLocaleString() }} sats</strong>
            </div>
          </div>

          <!-- 状态 -->
          <div class="bl-sigdlg-status">
            <div v-if="phase === 'idle'" class="bl-sigdlg-phase">
              <div class="bl-sigdlg-dot bl-sigdlg-dot--idle"></div>
              <span>{{ t('splicingOut.sig_inspecting') }}</span>
            </div>
            <div v-else-if="phase === 'signing'" class="bl-sigdlg-phase">
              <div class="bl-sigdlg-spinner"></div>
              <span>{{ t('splicingOut.sig_signing') }}</span>
            </div>
            <div v-else-if="phase === 'submitting'" class="bl-sigdlg-phase">
              <div class="bl-sigdlg-spinner"></div>
              <span>{{ t('splicingOut.sig_submitting') }}</span>
            </div>
            <div v-else-if="phase === 'error'" class="bl-sigdlg-phase bl-sigdlg-phase--err">
              <div class="bl-sigdlg-dot bl-sigdlg-dot--err"></div>
              <span>{{ errorMsg }}</span>
            </div>
          </div>
        </div>

        <!-- footer -->
        <div class="bl-sigdlg-footer">
          <template v-if="phase === 'idle' || phase === 'error'">
            <button class="bl-sigdlg-btn-cancel" @click="onCancel">
              {{ t('splicingOut.sig_btn_cancel') }}
            </button>
            <button class="bl-sigdlg-btn-primary" :disabled="!canSign" @click="startSign">
              {{ t('splicingOut.sig_btn_sign') }}
            </button>
          </template>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { useT } from '@/i18n'
import { submitWithdrawSig, psbtHexToBase64 } from '@/services/channelApi'
import { signPsbtBase64, finalizeAndExtract } from '@/wallet/local/walletProxy'

const { t } = useT()

const props = defineProps<{
  /** 是否打开 */
  open: boolean
  /** 通道 id (上层从 useChannelStore.channels[*].id 取) */
  channelId: string
  /** 后端返回 reservationId */
  reservationId: number | string | undefined
  /** 后端返回 partialTxHex (PSBT, hex) */
  partialTxHex: string | undefined
  /** 前端展示 + 防错签 */
  fundingUtxo?: { txid: string; vout: number; sats: number }
  /** 前端展示 fee */
  feeSat?: number
  /** 前端展示用户接收地址 (上层 Sheet 已有, props 透传) */
  receiveAddr: string
}>()

const emit = defineEmits<{
  (e: 'update:open', v: boolean): void
  /** sig#2 完成 → 上链 txid, 上层 Sheet 走原 success 分支 */
  (e: 'done', payload: { txId: string }): void
  /** sig#2 出错 / 用户取消, 上层 Sheet 走 error 分支 */
  (e: 'failed', payload: { reason: string }): void
}>()

type Phase = 'idle' | 'signing' | 'submitting' | 'error'
const phase = ref<Phase>('idle')
const errorMsg = ref<string>('')

const canCancel = computed(() => phase.value === 'idle' || phase.value === 'error')
const canSign = computed(() => {
  if (!props.partialTxHex || !props.reservationId) return false
  if (phase.value !== 'idle' && phase.value !== 'error') return false
  return true
})

watch(() => props.open, (o) => {
  if (o) {
    phase.value = 'idle'
    errorMsg.value = ''
    if (!props.partialTxHex) {
      phase.value = 'error'
      errorMsg.value = t('splicingOut.sig_err_no_partial')
    }
  }
})

async function startSign() {
  if (!canSign.value) return
  errorMsg.value = ''
  // [SAFETY-SCRUBBED] demo 版本已完全断开: 不解析 PSBT、不签名、不提交、不连后端,
  //   仅演示 signing → submitting → done 的 UI 状态流, 返回确定性假 txId.
  //   imports 保留引用避免 TS 未用报错 (实际不调用):
  void psbtHexToBase64; void signPsbtBase64; void finalizeAndExtract; void submitWithdrawSig
  try {
    phase.value = 'signing'
    await new Promise((r) => setTimeout(r, 400))
    phase.value = 'submitting'
    await new Promise((r) => setTimeout(r, 400))
    emit('done', { txId: 'DEMO_TXID_NOT_REAL_' + 'a'.repeat(64) })
    emit('update:open', false)
  } catch (e: any) {
    phase.value = 'error'
    errorMsg.value = e?.message ?? String(e)
    console.warn('[SpliceOutSigDialog] demo sig#2 failed', e)
  }
}

function onCancel() {
  if (!canCancel.value) return
  emit('failed', { reason: 'user_cancelled' })
  emit('update:open', false)
}

function shortTx(tx: string): string {
  if (!tx || tx.length < 16) return tx
  return tx.slice(0, 8) + '...' + tx.slice(-6)
}
function shortAddr(a: string): string {
  if (!a || a.length < 18) return a
  return a.slice(0, 10) + '...' + a.slice(-8)
}
</script>

<style scoped>
/* 主体 对齐 SplicingOutSheet, 只调小窗尺寸 (max-width 380, 不全屏, 不动主页 layout) */
.bl-sigdlg-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex; align-items: center; justify-content: center;
  z-index: 9100; /* > SplicingOutSheet (9000) */
  padding: 16px;
}
.bl-sigdlg {
  width: 100%; max-width: 380px;
  background: var(--card, #1c1c21);
  border-radius: 14px;
  border: 1px solid rgba(255, 167, 38, 0.3);
  display: flex; flex-direction: column;
  overflow: hidden;
  box-shadow: 0 10px 30px rgba(0,0,0,0.45);
}
.bl-sigdlg-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 12px 14px;
  border-bottom: 1px solid var(--line, #2a2a31);
}
.bl-sigdlg-title {
  display: flex; align-items: center; gap: 8px;
  font-size: 14px; font-weight: 700;
}
.bl-sigdlg-icon {
  width: 24px; height: 24px;
  display: inline-flex; align-items: center; justify-content: center;
  background: rgba(255, 167, 38, 0.15);
  color: #F7931A;
  border-radius: 50%;
  font-size: 13px;
}
.bl-sigdlg-close {
  background: none; border: none;
  font-size: 16px; color: var(--sub);
  cursor: pointer;
  width: 28px; height: 28px;
}
.bl-sigdlg-body {
  padding: 14px;
}
.bl-sigdlg-subtitle {
  margin: 0 0 10px;
  font-size: 12px;
  color: var(--sub);
  line-height: 1.5;
}
.bl-sigdlg-summary {
  background: var(--bg, #0d0d0f);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px 12px;
  margin-bottom: 10px;
}
.bl-sigdlg-row {
  display: flex; justify-content: space-between;
  font-size: 11px;
  padding: 3px 0;
  color: var(--sub);
}
.bl-sigdlg-row strong {
  color: var(--text);
  font-weight: 600;
  font-size: 11px;
}
.bl-sigdlg-mono {
  font-family: 'SF Mono', monospace;
  font-size: 10px !important;
}
.bl-sigdlg-status {
  margin-top: 6px;
}
.bl-sigdlg-phase {
  display: flex; align-items: center; gap: 8px;
  font-size: 12px;
  color: var(--text);
  padding: 6px 0;
}
.bl-sigdlg-phase--err {
  color: #F45B73;
}
.bl-sigdlg-dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  background: var(--sub);
}
.bl-sigdlg-dot--idle {
  background: #F7931A;
  box-shadow: 0 0 6px rgba(247,147,26,0.6);
}
.bl-sigdlg-dot--err {
  background: #F45B73;
}
.bl-sigdlg-spinner {
  width: 14px; height: 14px;
  border: 2px solid var(--line);
  border-top-color: #F7931A;
  border-radius: 50%;
  animation: bl-sigdlg-spin 0.8s linear infinite;
}
@keyframes bl-sigdlg-spin { to { transform: rotate(360deg); } }
.bl-sigdlg-footer {
  display: grid; grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 10px 14px;
  border-top: 1px solid var(--line);
}
.bl-sigdlg-btn-cancel,
.bl-sigdlg-btn-primary {
  padding: 10px;
  border-radius: 8px;
  font-size: 12px; font-weight: 700;
  cursor: pointer;
  border: none;
}
.bl-sigdlg-btn-cancel {
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
}
.bl-sigdlg-btn-primary {
  background: #F7931A;
  color: #000;
}
.bl-sigdlg-btn-primary:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.bl-sigdlg-enter-active,
.bl-sigdlg-leave-active { transition: opacity 0.18s; }
.bl-sigdlg-enter-active .bl-sigdlg,
.bl-sigdlg-leave-active .bl-sigdlg { transition: transform 0.18s; }
.bl-sigdlg-enter-from, .bl-sigdlg-leave-to { opacity: 0; }
.bl-sigdlg-enter-from .bl-sigdlg,
.bl-sigdlg-leave-to .bl-sigdlg { transform: scale(0.94); }
</style>
