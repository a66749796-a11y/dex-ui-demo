<template>
  <transition name="rbf-fade">
    <div v-if="open" class="rbf-mask" @click="onCancel">
      <div class="rbf-sheet" @click.stop>
        <div class="rbf-handle"></div>

        <div class="rbf-title">加速交易 (RBF)</div>

        <!-- 待加速 tx 信息 -->
        <div v-if="tx" class="rbf-tx-info">
          <div class="rbf-tx-row">
            <span class="rbf-tx-label">交易类型</span>
            <span class="rbf-tx-value">{{ typeLabel(tx.type) }}</span>
          </div>
          <div class="rbf-tx-row">
            <span class="rbf-tx-label">交易 ID</span>
            <span class="rbf-tx-value rbf-tx-mono">{{ shortTxid(tx.txid) }}</span>
          </div>
          <div class="rbf-tx-row">
            <span class="rbf-tx-label">原费率</span>
            <span class="rbf-tx-value">{{ tx.feeRate ?? '?' }} sat/vB</span>
          </div>
          <div class="rbf-tx-row">
            <span class="rbf-tx-label">已等待</span>
            <span class="rbf-tx-value">{{ waitedMin }} 分钟</span>
          </div>
        </div>

        <!-- 新费率选择 -->
        <div class="rbf-fee-section">
          <div class="rbf-section-label">选择新费率 (必须高于原费率)</div>

          <div class="rbf-fee-buttons">
            <button
              v-for="opt in feeOptions"
              :key="opt.id"
              :class="['rbf-fee-btn', { active: feeChoice === opt.id }]"
              @click="feeChoice = opt.id">
              <div class="rbf-fee-btn-name">{{ opt.label }}</div>
              <div class="rbf-fee-btn-rate">{{ opt.rate }} sat/vB</div>
              <div class="rbf-fee-btn-time">{{ opt.eta }}</div>
            </button>
          </div>

          <!-- 自定义费率 -->
          <div v-if="feeChoice === 'custom'" class="rbf-custom">
            <input
              v-model.number="customRate"
              type="text" inputmode="decimal"
              :min="(tx?.feeRate ?? 0) + 1"
              :max="MAX_REASONABLE_FEE_RATE"
              class="rbf-custom-input"
              placeholder="输入自定义费率 sat/vB" />
            <span class="rbf-custom-unit">sat/vB</span>
          </div>
        </div>

        <!-- 估算成本 -->
        <div class="rbf-cost">
          <div class="rbf-cost-row">
            <span>新费率</span>
            <span class="rbf-cost-value">{{ chosenRate }} sat/vB</span>
          </div>
          <div class="rbf-cost-row">
            <span>预计追加费用</span>
            <span class="rbf-cost-value">~{{ estAdditionalSats.toLocaleString() }} sats</span>
          </div>
        </div>

        <!-- 修复 (Bug 266): 高费率显著警告 -->
        <div v-if="isHighFeeRate" class="rbf-warn rbf-warn-danger">
          <span class="rbf-warn-icon">⚠️</span>
          <span><b>高费率警告:</b> {{ chosenRate }} sat/vB 远超平时合理水平. 仅紧急上链时使用, 否则可能损失大量手续费.</span>
        </div>

        <!-- 警告 -->
        <div class="rbf-warn">
          <span class="rbf-warn-icon">ℹ</span>
          <span>RBF 用同样的 inputs 重发交易, 仅追加费率. 老交易自动被替换.</span>
        </div>

        <!-- 操作 -->
        <div class="rbf-actions">
          <button class="rbf-btn rbf-btn-cancel" @click="onCancel">取消</button>
          <button
            class="rbf-btn rbf-btn-confirm"
            :disabled="!canConfirm"
            @click="onConfirm">
            确认加速
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { PendingTx } from '../composables/usePendingTxs'

const props = defineProps<{
  open: boolean
  tx: PendingTx | null
  /** 当前 mempool 推荐费率 (sat/vB), 用于推算 fast/medium */
  mempoolFeeRate?: number
}>()

const emit = defineEmits<{
  (e: 'confirm', newFeeRate: number): void
  (e: 'cancel'): void
}>()

type FeeId = 'fast' | 'urgent' | 'custom'
const feeChoice = ref<FeeId>('fast')
const customRate = ref<number>(0)

// 修复 (Bug 266): 费率上限. 主网 mempool 极端拥堵 ~500 sat/vB, 1000 sat/vB
//   已经够覆盖几乎所有真实场景. 超过此值要求用户二次确认 (此处直接 cap 为硬上限).
const MAX_REASONABLE_FEE_RATE = 1000

// 修复 (Bug 269): 安全读取 tx.feeRate, 防 attacker / 上游 bug 传 NaN/负数让 UI 计算崩溃.
function safeFeeRate(r: any, fallback: number): number {
  if (typeof r === 'number' && isFinite(r) && r > 0 && r <= MAX_REASONABLE_FEE_RATE) return r
  return fallback
}

watch(() => props.tx, (t) => {
  if (t) {
    customRate.value = safeFeeRate(t.feeRate, 10) + 5
  }
}, { immediate: true })

const feeOptions = computed(() => {
  const orig = safeFeeRate(props.tx?.feeRate, 10)
  const mem = safeFeeRate(props.mempoolFeeRate, Math.max(orig, 12))
  // fast: max(orig+50%, mem+10%)
  const fast = Math.min(MAX_REASONABLE_FEE_RATE, Math.max(Math.ceil(orig * 1.5), Math.ceil(mem * 1.1)))
  // urgent: max(orig*2, mem+30%)
  const urgent = Math.min(MAX_REASONABLE_FEE_RATE, Math.max(orig * 2, Math.ceil(mem * 1.3)))
  return [
    { id: 'fast' as FeeId, label: '快速', rate: fast, eta: '~30 分钟' },
    { id: 'urgent' as FeeId, label: '紧急', rate: urgent, eta: '~10 分钟' },
    { id: 'custom' as FeeId, label: '自定义', rate: customRate.value, eta: '由你定' },
  ]
})

const chosenRate = computed<number>(() => {
  const opt = feeOptions.value.find(o => o.id === feeChoice.value)
  if (!opt) return 0
  if (opt.id === 'custom') {
    // 修复 (Bug 267): NaN/Infinity/超大值防御.
    return safeFeeRate(customRate.value, 0)
  }
  return opt.rate
})

const canConfirm = computed(() => {
  const orig = safeFeeRate(props.tx?.feeRate, 0)
  // 修复 (Bug 266): 出口校验 chosenRate <= MAX_REASONABLE_FEE_RATE 双保险.
  return chosenRate.value > orig && chosenRate.value <= MAX_REASONABLE_FEE_RATE
})

// 修复 (Bug 266): 提示用户费率过高 (>= 200 sat/vB 主网正常情况已经罕见).
const isHighFeeRate = computed(() => chosenRate.value >= 200)

const estAdditionalSats = computed(() => {
  // 估算: ~250 vB 标准 tx, 费率差额
  const orig = safeFeeRate(props.tx?.feeRate, 0)
  return Math.max(0, (chosenRate.value - orig) * 250)
})

const waitedMin = computed(() => {
  if (!props.tx) return 0
  return Math.floor((Date.now() - props.tx.timestamp) / 60_000)
})

function typeLabel(t: PendingTx['type']): string {
  // 修复: dict 用 Record<string> 防隔壁加新 PendingTx['type'] 时 TS 报 narrow 错.
  return ({
    mint: '铸造铭文',
    buy: '买入铭文',
    list: '挂单',
    cancel: '撤单',
    transfer: '转账铭文',
    send: '转账 BTC',
    approve: '授权',
    swap: '兑换',
  } as Record<string, string>)[t] ?? '交易'
}

function shortTxid(txid: string): string {
  if (!txid) return ''
  return txid.slice(0, 10) + '…' + txid.slice(-8)
}

function onConfirm() {
  if (!canConfirm.value) return
  emit('confirm', chosenRate.value)
}

function onCancel() {
  emit('cancel')
}
</script>

<style scoped>
.rbf-mask {
  position: fixed; inset: 0; z-index: 95;
  background: rgba(0, 0, 0, 0.55);
  display: flex; align-items: flex-end; justify-content: center;
}
.rbf-sheet {
  background: var(--bg, #1c1c1f);
  color: var(--text, #f5f5f5);
  width: 100%; max-width: 480px;
  border-radius: 24px 24px 0 0;
  padding: 8px 18px 24px;
  max-height: 88vh;
  overflow-y: auto;
}
.rbf-handle {
  width: 40px; height: 4px; border-radius: 2px;
  background: var(--border, #3a3a3a);
  margin: 0 auto 16px;
}
/* 修复 (Bug 266): 高费率警告样式 */
.rbf-warn-danger {
  background: rgba(244, 91, 115, 0.12) !important;
  border: 1px solid rgba(244, 91, 115, 0.4);
  color: #ff7a7a !important;
}
.rbf-title {
  font-size: 17px; font-weight: 700;
  margin-bottom: 14px;
}

.rbf-tx-info {
  background: rgba(255, 255, 255, 0.04);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex; flex-direction: column; gap: 6px;
  margin-bottom: 16px;
}
.rbf-tx-row {
  display: flex; justify-content: space-between;
  font-size: 12px;
}
.rbf-tx-label { color: var(--text-2, #888); }
.rbf-tx-value { font-weight: 600; }
.rbf-tx-mono { font-family: ui-monospace, monospace; font-size: 11px; }

.rbf-fee-section { margin-bottom: 16px; }
.rbf-section-label {
  font-size: 11px;
  color: var(--text-2, #888);
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.rbf-fee-buttons {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.rbf-fee-btn {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 10px 6px;
  cursor: pointer;
  display: flex; flex-direction: column;
  gap: 2px;
  text-align: center;
  color: var(--text, #f5f5f5);
}
.rbf-fee-btn.active {
  background: rgba(247, 147, 26, 0.15);
  border-color: var(--brand, #f7931a);
}
.rbf-fee-btn-name { font-size: 13px; font-weight: 600; }
.rbf-fee-btn-rate { font-size: 14px; font-weight: 700; color: var(--brand, #f7931a); }
.rbf-fee-btn-time { font-size: 10px; color: var(--text-2, #888); }

.rbf-custom {
  margin-top: 12px;
  display: flex;
  background: rgba(255, 255, 255, 0.04);
  border-radius: 10px;
  padding: 10px 14px;
  align-items: center;
  gap: 8px;
}
.rbf-custom-input {
  flex: 1;
  background: transparent;
  border: none;
  color: var(--text, #f5f5f5);
  font-size: 14px;
  outline: none;
}
.rbf-custom-input::-webkit-outer-spin-button,
.rbf-custom-input::-webkit-inner-spin-button { display: none; }
.rbf-custom-unit { color: var(--text-2, #888); font-size: 12px; }

.rbf-cost {
  display: flex; flex-direction: column; gap: 6px;
  background: rgba(255, 255, 255, 0.04);
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 12px;
}
.rbf-cost-row {
  display: flex; justify-content: space-between;
  font-size: 13px;
}
.rbf-cost-value { font-weight: 600; }

.rbf-warn {
  display: flex; gap: 8px; align-items: flex-start;
  padding: 10px 12px;
  background: rgba(112, 122, 138, 0.10);
  color: #F7931A;
  border-radius: 10px;
  font-size: 11px;
  line-height: 1.5;
  margin-bottom: 16px;
}
.rbf-warn-icon { font-weight: 700; flex-shrink: 0; }

.rbf-actions {
  display: flex; gap: 8px;
}
.rbf-btn {
  flex: 1; height: 48px;
  border-radius: 12px;
  border: none;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}
.rbf-btn-cancel {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text, #f5f5f5);
}
.rbf-btn-confirm {
  background: var(--brand, #f7931a);
  color: #fff;
}
.rbf-btn-confirm:disabled {
  opacity: 0.5; cursor: not-allowed;
}

.rbf-fade-enter-active, .rbf-fade-leave-active { transition: opacity 0.25s; }
.rbf-fade-enter-from, .rbf-fade-leave-to { opacity: 0; }
.rbf-fade-enter-active .rbf-sheet, .rbf-fade-leave-active .rbf-sheet {
  transition: transform 0.3s cubic-bezier(0.32, 0.72, 0, 1);
}
.rbf-fade-enter-from .rbf-sheet, .rbf-fade-leave-to .rbf-sheet {
  transform: translateY(100%);
}
</style>
