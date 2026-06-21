<template>
  <transition name="psbt-fade">
    <div v-if="open" class="psbt-mask" @click="onCancel">
      <div class="psbt-sheet" @click.stop>
        <div class="psbt-handle"></div>

        <!-- 顶部: 标题 + 风险等级 -->
        <div class="psbt-head">
          <div class="psbt-title">{{ title }}</div>
          <span :class="['psbt-risk', `psbt-risk-${safeRisk}`]">
            {{ riskLabel(safeRisk) }}
          </span>
        </div>

        <!-- 来源 / 域名 -->
        <div v-if="displayOrigin" class="psbt-origin">
          <span class="psbt-origin-label">来自</span>
          <!-- 修复 (Bug 255): origin 截断防超长 dApp URL 撑爆 UI -->
          <span class="psbt-origin-value" :title="safeOriginRaw">{{ displayOrigin }}</span>
        </div>

        <!-- 加载中 -->
        <div v-if="loading" class="psbt-loading">
          <div class="psbt-spinner"></div>
          <span>解析交易…</span>
        </div>

        <!-- 资产 diff -->
        <div v-else-if="diff" class="psbt-body">
          <!-- 你将转出 -->
          <div v-if="outflows.length" class="psbt-section">
            <div class="psbt-section-label">你将转出</div>
            <div v-for="(a, i) in outflows" :key="'out' + i" class="psbt-asset psbt-asset-out">
              <span class="psbt-asset-symbol">{{ a.symbol }}</span>
              <span class="psbt-asset-amount">−{{ a.display }}</span>
            </div>
          </div>

          <!-- 你将收到 -->
          <div v-if="inflows.length" class="psbt-section">
            <div class="psbt-section-label">你将收到</div>
            <div v-for="(a, i) in inflows" :key="'in' + i" class="psbt-asset psbt-asset-in">
              <span class="psbt-asset-symbol">{{ a.symbol }}</span>
              <span class="psbt-asset-amount">+{{ a.display }}</span>
            </div>
          </div>

          <!-- 矿工费 -->
          <div class="psbt-section psbt-section-fee">
            <div class="psbt-fee-row">
              <span>矿工费</span>
              <span class="psbt-fee-value">{{ formatSats(diff.fee) }} sats</span>
            </div>
            <div class="psbt-fee-row psbt-fee-row-sub">
              <span>费率</span>
              <span>{{ diff.feeRate.toFixed(1) }} sat/vB · {{ diff.estimatedVBytes }} vB</span>
            </div>
          </div>

          <!-- 警告 -->
          <div v-if="diff.warnings.length" class="psbt-warnings">
            <div
              v-for="(w, i) in diff.warnings"
              :key="i"
              :class="['psbt-warn', `psbt-warn-${w.level}`]">
              <span class="psbt-warn-icon">{{ warnIcon(w.level) }}</span>
              <span class="psbt-warn-text">{{ w.text }}</span>
            </div>
          </div>

          <!-- 输入/输出详情 (折叠) -->
          <div class="psbt-detail-toggle" @click="showDetail = !showDetail">
            <span>{{ showDetail ? '收起' : '展开' }} input/output 详情</span>
            <span class="psbt-detail-arrow" :class="{ open: showDetail }">›</span>
          </div>

          <div v-if="showDetail" class="psbt-detail">
            <div class="psbt-detail-section">
              <div class="psbt-detail-label">Inputs ({{ diff.inputs.length }})</div>
              <div v-for="(inp, i) in diff.inputs" :key="'i' + i" class="psbt-detail-row">
                <span class="psbt-detail-idx">#{{ i }}</span>
                <span class="psbt-detail-addr" :class="{ 'is-user': inp.isUserOwned }">
                  {{ short(inp.address) || '(未识别)' }}
                </span>
                <span class="psbt-detail-amount">{{ formatSats(inp.value) }} sats</span>
              </div>
            </div>
            <div class="psbt-detail-section">
              <div class="psbt-detail-label">Outputs ({{ diff.outputs.length }})</div>
              <div v-for="(out, i) in diff.outputs" :key="'o' + i" class="psbt-detail-row">
                <span class="psbt-detail-idx">#{{ i }}</span>
                <span class="psbt-detail-addr" :class="{ 'is-user': out.isUserOwned }">
                  {{ short(out.address) || '(未识别)' }}
                </span>
                <span class="psbt-detail-amount">{{ formatSats(out.value) }} sats</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 错误态 -->
        <div v-else-if="error" class="psbt-error">
          <span class="psbt-error-icon">⚠</span>
          <span>{{ error }}</span>
        </div>

        <!-- 操作按钮 -->
        <div class="psbt-actions">
          <button class="psbt-btn psbt-btn-cancel" @click="onCancel">取消</button>
          <button
            class="psbt-btn psbt-btn-confirm"
            :class="{ danger: diff?.overallRisk === 'danger' }"
            :disabled="loading || !diff"
            @click="onConfirm">
            {{ confirmLabel }}
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PsbtDiff, RiskLevel } from '../wallet/local/psbtAnalyzer'

const props = withDefaults(
  defineProps<{
    open: boolean
    title?: string
    origin?: string  // 调起签名的 dapp 域名
    diff?: PsbtDiff | null
    loading?: boolean
    error?: string
    confirmLabel?: string
  }>(),
  {
    title: '签名交易',
    confirmLabel: '我已确认 · 签名',
  }
)

const emit = defineEmits<{
  (e: 'confirm'): void
  (e: 'cancel'): void
}>()

const showDetail = ref(false)

function onConfirm() {
  emit('confirm')
}
function onCancel() {
  emit('cancel')
}

interface FlowItem { symbol: string; display: string; isOut: boolean }

const inflows = computed<FlowItem[]>(() => {
  if (!props.diff) return []
  return Object.values(props.diff.userNetFlow)
    .filter(f => f.amount > 0n)
    .map(f => ({
      symbol: f.symbol,
      display: formatAmount(f.amount, f.protocol, f.symbol),
      isOut: false,
    }))
})

const outflows = computed<FlowItem[]>(() => {
  if (!props.diff) return []
  return Object.values(props.diff.userNetFlow)
    .filter(f => f.amount < 0n)
    .map(f => ({
      symbol: f.symbol,
      display: formatAmount(-f.amount, f.protocol, f.symbol),
      isOut: true,
    }))
})

function formatAmount(amount: bigint, protocol: string, _symbol: string): string {
  if (protocol === 'btc') {
    // 8 位小数, BTC
    const intPart = amount / 100_000_000n
    const fracPart = amount % 100_000_000n
    const fracStr = fracPart.toString().padStart(8, '0').replace(/0+$/, '')
    const btcStr = fracStr ? `${intPart}.${fracStr}` : intPart.toString()
    return `${btcStr} BTC`
  }
  if (protocol === 'ordinals-nft') return '1 inscription'
  // BRC-20 / runes 默认整数显示
  return amount.toString()
}

function formatSats(n: number): string {
  return n.toLocaleString('en-US')
}

function short(addr: string): string {
  if (!addr || addr.length < 12) return addr
  return addr.slice(0, 8) + '...' + addr.slice(-6)
}

// 修复 (Bug 258): risk level 白名单. fail-safe 到 'warn' (而非 'safe' 避免
//   attacker 自定义未知 level 让 UI 显示绿色"安全"诱骗用户签名).
const VALID_RISK_LEVELS: ReadonlySet<RiskLevel> = new Set(['safe', 'info', 'warn', 'danger'])
const safeRisk = computed<RiskLevel>(() => {
  const r = props.diff?.overallRisk
  if (typeof r === 'string' && VALID_RISK_LEVELS.has(r as RiskLevel)) return r as RiskLevel
  return 'warn'  // fail-safe: 未知 level 当作 warn 而非 safe
})

// 修复 (Bug 255): origin 截断 + 类型校验.
const ORIGIN_DISPLAY_MAX = 80
const safeOriginRaw = computed(() => {
  const o = props.origin
  if (typeof o !== 'string' || o.length === 0 || o.length > 2048) return ''
  return o
})
const displayOrigin = computed(() => {
  const s = safeOriginRaw.value
  if (!s) return ''
  return s.length <= ORIGIN_DISPLAY_MAX ? s : s.slice(0, ORIGIN_DISPLAY_MAX - 1) + '…'
})

function riskLabel(r: RiskLevel): string {
  // 显式 default 防未知 r 返 undefined 让 UI 空白.
  return ({ safe: '安全', info: '提示', warn: '注意', danger: '危险' } as Record<string, string>)[r] ?? '未知'
}

function warnIcon(level: RiskLevel): string {
  return ({ safe: '✓', info: 'ℹ', warn: '⚠', danger: '!' } as Record<string, string>)[level] ?? '?'
}
</script>

<style scoped>
.psbt-mask {
  position: fixed; inset: 0; z-index: 90;
  background: rgba(0, 0, 0, 0.55);
  display: flex; align-items: flex-end; justify-content: center;
}
.psbt-sheet {
  background: var(--bg, #1c1c1f);
  color: var(--text, #f5f5f5);
  width: 100%;
  max-width: 480px;
  border-radius: 24px 24px 0 0;
  padding: 8px 18px 24px;
  max-height: 88vh;
  overflow-y: auto;
}
.psbt-handle {
  width: 40px; height: 4px; border-radius: 2px;
  background: var(--border, #3a3a3a);
  margin: 0 auto 16px;
}
.psbt-head {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 8px;
}
.psbt-title { font-size: 17px; font-weight: 700; }
.psbt-risk {
  font-size: 11px; font-weight: 600;
  padding: 4px 8px; border-radius: 8px;
}
.psbt-risk-safe   { background: rgba(25, 195, 125, 0.15);  color: #19C37D; }
.psbt-risk-info   { background: rgba(112, 122, 138, 0.15); color: #F7931A; }
.psbt-risk-warn   { background: rgba(251, 191, 36, 0.15); color: #fbbf24; }
.psbt-risk-danger { background: rgba(244, 91, 115, 0.15);  color: #F45B73; }

.psbt-origin {
  font-size: 12px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 8px 12px;
  margin-bottom: 12px;
  display: flex; gap: 8px; align-items: center;
}
.psbt-origin-label { color: var(--text-2, #888); }
.psbt-origin-value { color: var(--text, #f5f5f5); font-weight: 600; word-break: break-all; }

.psbt-loading {
  display: flex; align-items: center; gap: 12px; justify-content: center;
  padding: 32px 0;
  color: var(--text-2, #888);
  font-size: 13px;
}
.psbt-spinner {
  width: 16px; height: 16px;
  border: 2px solid var(--border, #3a3a3a);
  border-top-color: var(--brand, #F7931A);
  border-radius: 50%;
  animation: psbt-spin 0.8s linear infinite;
}
@keyframes psbt-spin { to { transform: rotate(360deg) } }

.psbt-body { display: flex; flex-direction: column; gap: 12px; }

.psbt-section {
  background: rgba(255, 255, 255, 0.04);
  border-radius: 12px;
  padding: 12px;
}
.psbt-section-label {
  font-size: 11px; color: var(--text-2, #888);
  text-transform: uppercase; letter-spacing: 0.5px;
  margin-bottom: 8px;
}
.psbt-asset {
  display: flex; justify-content: space-between; align-items: center;
  padding: 8px 0;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}
.psbt-asset:first-of-type { border-top: none; }
.psbt-asset-symbol { font-weight: 600; }
.psbt-asset-amount { font-size: 15px; font-variant-numeric: tabular-nums; font-weight: 700; }
.psbt-asset-out .psbt-asset-amount { color: #F45B73; }
.psbt-asset-in  .psbt-asset-amount { color: #19C37D; }

.psbt-section-fee { padding: 10px 12px; }
.psbt-fee-row {
  display: flex; justify-content: space-between;
  font-size: 13px; padding: 4px 0;
}
.psbt-fee-row-sub { font-size: 11px; color: var(--text-2, #888); }
.psbt-fee-value { font-weight: 600; }

.psbt-warnings { display: flex; flex-direction: column; gap: 6px; }
.psbt-warn {
  display: flex; gap: 8px; align-items: flex-start;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 12px;
}
.psbt-warn-icon { flex-shrink: 0; font-weight: 700; font-size: 14px; }
.psbt-warn-text { flex: 1; line-height: 1.5; }
.psbt-warn-info   { background: rgba(112, 122, 138, 0.10); color: #F7931A; }
.psbt-warn-warn   { background: rgba(251, 191, 36, 0.10); color: #fbbf24; }
.psbt-warn-danger { background: rgba(244, 91, 115, 0.12);  color: #F45B73; }

.psbt-detail-toggle {
  display: flex; justify-content: space-between; align-items: center;
  padding: 8px 4px; cursor: pointer;
  font-size: 12px;
  color: var(--text-2, #888);
}
.psbt-detail-arrow { transition: transform 0.2s; }
.psbt-detail-arrow.open { transform: rotate(90deg); }

.psbt-detail {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 10px;
  padding: 10px;
  font-size: 11px;
  display: flex; flex-direction: column; gap: 12px;
}
.psbt-detail-section { display: flex; flex-direction: column; gap: 4px; }
.psbt-detail-label { font-weight: 600; color: var(--text-2, #888); }
.psbt-detail-row {
  display: flex; gap: 8px; align-items: center;
  padding: 4px 0;
}
.psbt-detail-idx { color: var(--text-2, #666); width: 20px; }
.psbt-detail-addr { flex: 1; font-family: ui-monospace, monospace; }
.psbt-detail-addr.is-user { color: #19C37D; font-weight: 600; }
.psbt-detail-amount { font-variant-numeric: tabular-nums; }

.psbt-error {
  display: flex; gap: 8px; align-items: center;
  padding: 16px; margin: 12px 0;
  background: rgba(244, 91, 115, 0.10);
  color: #F45B73;
  border-radius: 10px;
  font-size: 13px;
}

.psbt-actions {
  display: flex; gap: 8px;
  margin-top: 16px;
}
.psbt-btn {
  flex: 1;
  height: 48px;
  border-radius: 12px;
  border: none;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}
.psbt-btn-cancel {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text, #f5f5f5);
}
.psbt-btn-confirm {
  background: var(--brand, #f7931a);
  color: #fff;
}
.psbt-btn-confirm.danger {
  background: #F45B73;
}
.psbt-btn-confirm:disabled {
  opacity: 0.5; cursor: not-allowed;
}

.psbt-fade-enter-active, .psbt-fade-leave-active { transition: opacity 0.25s; }
.psbt-fade-enter-from, .psbt-fade-leave-to { opacity: 0; }
.psbt-fade-enter-active .psbt-sheet, .psbt-fade-leave-active .psbt-sheet {
  transition: transform 0.3s cubic-bezier(0.32, 0.72, 0, 1);
}
.psbt-fade-enter-from .psbt-sheet, .psbt-fade-leave-to .psbt-sheet {
  transform: translateY(100%);
}
</style>
