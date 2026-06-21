<!--
  TxConfirmSheet.vue — 交易签名前人类可读确认 sheet.

  调用方:
    1. 用 v-model 控制 open
    2. 传 :tx 数据 (from / to / amount / token / chain)
    3. 监听 @confirm (用户批准) → 调签名服务
    4. 监听 @cancel (用户拒绝)

  组件内部:
    - 自动调 simulateEvmTx 检测 revert + gas 估算
    - 自动调 GoPlus address scan 检测 to 风险
    - 反向 ENS (0x... → vitalik.eth)
    - 可视化 calldata 类型 (transfer/approve/swap/未知)

  这是 2026 钱包标配, 主流钱包都有.
-->
<template>
  <Teleport to="body">
    <transition name="tcs-fade">
      <div v-if="open" class="tcs-mask" @click.self="onCancel">
        <div class="tcs-sheet">
          <div class="tcs-handle"></div>
          <div class="tcs-header">
            <h2 class="tcs-title">确认交易</h2>
            <button class="tcs-close" @click="onCancel">✕</button>
          </div>

          <!-- 主操作摘要 -->
          <div class="tcs-summary">
            <div class="tcs-action-icon">{{ actionIcon }}</div>
            <div class="tcs-action-text">
              <div class="tcs-action-title">{{ actionTitle }}</div>
              <div class="tcs-action-amount" v-if="tx?.amount">
                {{ tx.amount }} <strong>{{ tx.tokenSymbol || '原生币' }}</strong>
              </div>
            </div>
          </div>

          <!-- 收款方卡片 -->
          <div v-if="tx?.to" class="tcs-card">
            <div class="tcs-card-label">收款方</div>
            <div class="tcs-card-content">
              <div class="tcs-addr-row">
                <span v-if="reverseEnsName" class="tcs-ens">{{ reverseEnsName }}</span>
                <span class="tcs-addr">{{ shortAddr(tx.to) }}</span>
              </div>
              <button class="tcs-copy-btn" @click="copyAddr">📋</button>
            </div>
          </div>

          <!-- 风险扫描 -->
          <div v-if="securityRisk && securityRisk !== 'safe'" class="tcs-risk" :class="`risk-${securityRisk}`">
            <div class="tcs-risk-icon">{{ securityRisk === 'dangerous' ? '🚨' : '⚠️' }}</div>
            <div class="tcs-risk-body">
              <div class="tcs-risk-title">
                {{ securityRisk === 'dangerous' ? '高风险地址!' : '请注意' }}
              </div>
              <ul class="tcs-risk-list">
                <li v-for="(w, i) in securityWarnings" :key="i">{{ w }}</li>
              </ul>
            </div>
          </div>
          <div v-else-if="securityScanned" class="tcs-safe">
            ✓ 地址安全 (GoPlus 扫描通过)
          </div>

          <!-- Simulation 结果 -->
          <div v-if="simulation" class="tcs-sim" :class="simulation.willSucceed ? 'ok' : 'err'">
            <div class="tcs-sim-icon">{{ simulation.willSucceed ? '✓' : '✗' }}</div>
            <div class="tcs-sim-body">
              <div class="tcs-sim-title">
                {{ simulation.willSucceed ? '交易模拟成功' : '交易将失败' }}
              </div>
              <div v-if="simulation.errorMsg" class="tcs-sim-err">
                {{ simulation.errorMsg }}
              </div>
              <div v-if="simulation.estimatedGas" class="tcs-sim-gas">
                估算 gas: {{ simulation.estimatedGas.toLocaleString() }} units
              </div>
            </div>
          </div>
          <!-- 修复 (Bug 290): simulator 服务失败时显著提示, 不锁按钮但让用户警觉 -->
          <div v-else-if="simulationServiceFailed" class="tcs-sim warn">
            <div class="tcs-sim-icon">⚠️</div>
            <div class="tcs-sim-body">
              <div class="tcs-sim-title">无法预先模拟 (节点不可达)</div>
              <div class="tcs-sim-err">无法预知交易后果, 请仔细检查上述参数后再签名</div>
            </div>
          </div>

          <!-- 链 + 网络费 -->
          <div class="tcs-meta">
            <div class="tcs-meta-row">
              <span class="tcs-meta-label">所在链</span>
              <strong>{{ chainLabel }}</strong>
            </div>
            <div class="tcs-meta-row" v-if="tx?.gasEstimate">
              <span class="tcs-meta-label">网络费</span>
              <strong>{{ tx.gasEstimate }}</strong>
            </div>
          </div>

          <!-- calldata 解析 -->
          <div v-if="callType !== 'transfer'" class="tcs-calldata">
            <div class="tcs-calldata-label">合约调用</div>
            <strong class="tcs-calldata-type">{{ callTypeLabel }}</strong>
          </div>

          <!-- 操作按钮 -->
          <div class="tcs-actions">
            <button class="tcs-btn cancel" @click="onCancel">取消</button>
            <button
              class="tcs-btn confirm"
              :disabled="confirmDisabled"
              @click="onConfirm">
              {{ confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    </transition>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { toast } from '../stores/useToastStore'

export interface TxConfirmData {
  /** 链 id, e.g. 'ethereum' / 'arbitrum' */
  chainId: string
  /** 链显示名 */
  chainLabel?: string
  /** sender (我方) */
  from: string
  /** 收款方 (合约 or EOA) */
  to: string
  /** 数量 (人类可读字符串) */
  amount?: string
  /** token symbol */
  tokenSymbol?: string
  /** value (wei, hex), 用于 simulation */
  valueWei?: string
  /** calldata (hex), 用于 simulation + 类型识别 */
  data?: string
  /** gas 估算 (人类可读, e.g. '0.002 ETH') */
  gasEstimate?: string
  /** 操作类型: 'send' / 'approve' / 'swap' / 'contract' */
  type?: 'send' | 'approve' | 'swap' | 'contract'
}

interface Props {
  open: boolean
  tx: TxConfirmData | null
  /** : 外部 tx 广播期间禁用确认按钮 (防双击发 2 笔重复 tx). */
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), { loading: false })
const emit = defineEmits<{
  (e: 'confirm'): void
  (e: 'cancel'): void
}>()

// === 状态 ===
const reverseEnsName = ref('')
const securityRisk = ref<'safe' | 'warning' | 'dangerous' | null>(null)
const securityWarnings = ref<string[]>([])
const securityScanned = ref(false)
const simulation = ref<{
  willSucceed: boolean
  errorMsg?: string
  estimatedGas?: number
} | null>(null)
const simulating = ref(false)

// === 路径标识 ===
const actionIcon = computed(() => {
  switch (props.tx?.type) {
    case 'approve': return '🔓'
    case 'swap':    return '🔄'
    case 'contract':return '📜'
    default:        return '↗'
  }
})

const actionTitle = computed(() => {
  switch (props.tx?.type) {
    case 'approve': return '授权 (approve)'
    case 'swap':    return '兑换'
    case 'contract':return '合约调用'
    default:        return '转账'
  }
})

const callType = computed<'transfer' | 'approve' | 'swap' | 'contract'>(() => {
  const data = props.tx?.data
  if (!data || data === '0x' || data.length < 10) return 'transfer'
  const selector = data.slice(0, 10).toLowerCase()
  // ERC-20 transfer: 0xa9059cbb
  if (selector === '0xa9059cbb') return 'transfer'
  // ERC-20 approve: 0x095ea7b3
  if (selector === '0x095ea7b3') return 'approve'
  // ERC-721 safeTransferFrom: 0x42842e0e / ERC-1155: 0xf242432a
  if (selector === '0x42842e0e' || selector === '0xf242432a') return 'transfer'
  // 1inch / Uniswap router: 0x12aa3caf / 0x7c025200
  if (['0x12aa3caf', '0x7c025200', '0x9908fc8b'].includes(selector)) return 'swap'
  return 'contract'
})

const callTypeLabel = computed(() => ({
  transfer: 'ERC-20 transfer',
  approve:  'ERC-20 approve',
  swap:     'DEX swap',
  contract: '未知合约调用',
}[callType.value]))

const chainLabel = computed(() =>
  props.tx?.chainLabel ?? props.tx?.chainId ?? '?'
)

// === 监听 open 触发扫描 ===
watch(() => props.open, async (isOpen) => {
  if (!isOpen || !props.tx) {
    // 关闭时重置
    reverseEnsName.value = ''
    securityRisk.value = null
    securityWarnings.value = []
    securityScanned.value = false
    simulation.value = null
    return
  }
  await Promise.all([
    runReverseEns(),
    runSecurityScan(),
    runSimulation(),
  ])
})

async function runReverseEns() {
  if (!props.tx?.to || !props.tx.to.startsWith('0x')) return
  try {
    const { reverseLookup } = await import('../services/nameResolver')
    const name = await reverseLookup(props.tx.to, props.tx.chainId)
    if (name) reverseEnsName.value = name
  } catch { /* silent */ }
}

async function runSecurityScan() {
  if (!props.tx?.to || !props.tx?.chainId) return
  try {
    const { scanAddressSecurity } = await import('../services/securityScanner')
    const result = await scanAddressSecurity(props.tx.chainId, props.tx.to)
    securityScanned.value = true
    if (result) {
      securityRisk.value = result.risk
      securityWarnings.value = result.warnings
    }
  } catch { /* silent */ }
}

// 修复 (Bug 290): simulator 自身错误 (RPC 离线 / timeout) 不应锁住确认按钮.
//   - simulator 报告 willSucceed=false: 真实链上会 revert, 应阻止签名 (fail-closed).
//   - simulator throw (服务挂): 我们无法知道 tx 结果, 但不该让用户卡死无法签.
//     此时 simulation = null, UI 不显示 "模拟失败" 不锁按钮; 而 SendEvmTxSheet
//     riskHeadline 已有 "⚠️ 无法模拟交易 - 请额外谨慎" 类似机制 (此处 sheet 设计
//     不同, 至少不该 fail-closed).
const simulationServiceFailed = ref(false)

async function runSimulation() {
  if (!props.tx?.from || !props.tx?.to) return
  // 仅 EVM 链支持 simulation
  const evmChains = ['ethereum', 'bsc', 'polygon', 'arbitrum', 'optimism', 'base', 'avalanche']
  if (!evmChains.includes(props.tx.chainId)) return
  simulating.value = true
  simulationServiceFailed.value = false
  try {
    const { simulateEvmTx } = await import('../services/txSimulator')
    const sim = await simulateEvmTx(props.tx.chainId, {
      from: props.tx.from,
      to: props.tx.to,
      data: props.tx.data,
      value: props.tx.valueWei,
    })
    simulation.value = {
      willSucceed: sim.willSucceed,
      errorMsg: sim.errorMsg,
      estimatedGas: sim.estimatedGas,
    }
  } catch (err: any) {
    // simulator 服务自身失败 (RPC 离线 / timeout): 不锁按钮, 但记下让 UI 提示.
    console.warn('[TxConfirmSheet] simulator service failed:', err)
    simulation.value = null
    simulationServiceFailed.value = true
  } finally {
    simulating.value = false
  }
}

const confirmDisabled = computed(() => {
  // : loading 中禁用 (防 tx 期间双击)
  if (props.loading) return true
  // 模拟失败 → 不让确认 (用户必须知情)
  if (simulation.value && !simulation.value.willSucceed) return true
  // 高风险 → 不让确认
  if (securityRisk.value === 'dangerous') return true
  return false
})

const confirmLabel = computed(() => {
  if (props.loading) return '签名中...'
  if (simulation.value && !simulation.value.willSucceed) return '模拟失败, 无法签名'
  if (securityRisk.value === 'dangerous') return '高风险, 已拦截'
  if (securityRisk.value === 'warning') return '⚠️ 仍要签名'
  return '签名并广播'
})

// 修复 (Bug 287): 移除隐形 unicode 防 RTL/zero-width 钓鱼; 长度 cap 防超长字符串.
const HIDDEN_UNICODE_RE = /[\u202A-\u202E\u2066-\u2069\u200B-\u200F\u061C\u00AD\u0000-\u001F\u007F]/g
function shortAddr(a: string): string {
  if (!a || typeof a !== 'string') return ''
  // 清洗后再截断显示.
  const clean = a.replace(HIDDEN_UNICODE_RE, '').slice(0, 100)
  if (clean.length <= 12) return clean
  return `${clean.slice(0, 6)}…${clean.slice(-4)}`
}

function copyAddr() {
  if (!props.tx?.to) return
  navigator.clipboard.writeText(props.tx.to)
  toast.success('已复制')
}

function onConfirm() {
  emit('confirm')
}
function onCancel() {
  emit('cancel')
}
</script>

<style scoped>
.tcs-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.6);
  z-index: 9999;
  display: flex; align-items: flex-end; justify-content: center;
}
.tcs-sheet {
  width: 100%; max-width: 480px;
  background: var(--bg, #1c1c21);
  color: var(--text, #f5f5f5);
  border-radius: 20px 20px 0 0;
  padding: 8px 16px 24px;
  max-height: 88vh; overflow-y: auto;
}
.tcs-handle {
  width: 36px; height: 4px;
  background: rgba(255,255,255,0.2);
  margin: 0 auto 14px;
  border-radius: 2px;
}
.tcs-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 16px;
}
.tcs-title {
  margin: 0; font-size: 18px; font-weight: 700;
}
.tcs-close {
  background: none; border: none;
  color: var(--sub, #888);
  font-size: 18px;
  cursor: pointer;
}

.tcs-summary {
  display: flex; align-items: center; gap: 14px;
  background: rgba(247, 147, 26, 0.06);
  border: 1px solid rgba(247, 147, 26, 0.2);
  border-radius: 14px;
  padding: 14px;
  margin-bottom: 14px;
}
.tcs-action-icon { font-size: 32px; }
.tcs-action-title { font-size: 13px; color: var(--sub, #888); margin-bottom: 4px; }
.tcs-action-amount {
  font-size: 18px;
  font-weight: 700;
}

.tcs-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 12px 14px;
  margin-bottom: 10px;
}
.tcs-card-label {
  font-size: 11px;
  color: var(--sub, #888);
  margin-bottom: 6px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.tcs-card-content {
  display: flex; align-items: center; gap: 8px;
}
.tcs-addr-row {
  flex: 1;
  display: flex; flex-direction: column;
}
.tcs-ens {
  font-size: 14px; font-weight: 600;
  color: var(--orange, #f7931a);
}
.tcs-addr {
  font-size: 12px;
  font-family: monospace;
  color: var(--sub);
}
.tcs-copy-btn {
  background: none; border: none;
  cursor: pointer;
  font-size: 16px;
}

.tcs-risk, .tcs-sim {
  display: flex; gap: 10px;
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 10px;
  align-items: flex-start;
  border: 1px solid;
}
.tcs-risk.risk-warning {
  background: rgba(255, 167, 38, 0.08);
  border-color: rgba(255, 167, 38, 0.4);
  color: #F7931A;
}
.tcs-risk.risk-dangerous {
  background: rgba(244, 91, 115, 0.08);
  border-color: rgba(244, 91, 115, 0.4);
  color: #F45B73;
}
.tcs-risk-icon, .tcs-sim-icon {
  font-size: 18px; flex-shrink: 0;
}
.tcs-risk-title, .tcs-sim-title {
  font-size: 13px; font-weight: 700;
  margin-bottom: 4px;
}
.tcs-risk-list {
  margin: 0; padding: 0 0 0 16px;
  font-size: 11px; line-height: 1.5;
}
.tcs-safe {
  font-size: 12px;
  background: rgba(25, 195, 125, 0.08);
  border: 1px solid rgba(25, 195, 125, 0.3);
  color: #19C37D;
  padding: 8px 12px;
  border-radius: 8px;
  margin-bottom: 10px;
}

.tcs-sim.ok {
  background: rgba(25, 195, 125, 0.08);
  border-color: rgba(25, 195, 125, 0.3);
  color: #19C37D;
}
.tcs-sim.err {
  background: rgba(244, 91, 115, 0.08);
  border-color: rgba(244, 91, 115, 0.4);
  color: #F45B73;
}
.tcs-sim-err { font-size: 11px; margin-top: 2px; word-break: break-word; }
.tcs-sim-gas { font-size: 11px; opacity: 0.8; margin-top: 2px; }

.tcs-meta {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 10px 14px;
  margin-bottom: 10px;
}
.tcs-meta-row {
  display: flex; justify-content: space-between;
  font-size: 13px;
  padding: 4px 0;
}
.tcs-meta-label { color: var(--sub, #888); }

.tcs-calldata {
  display: flex; justify-content: space-between;
  padding: 8px 14px;
  margin-bottom: 14px;
  font-size: 12px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 8px;
}
.tcs-calldata-label { color: var(--sub, #888); }
.tcs-calldata-type {
  color: var(--orange, #f7931a);
  font-family: monospace;
}

.tcs-actions {
  display: flex; gap: 10px;
  margin-top: 14px;
}
.tcs-btn {
  flex: 1;
  padding: 14px;
  border: none;
  border-radius: 12px;
  font-size: 15px; font-weight: 700;
  cursor: pointer;
}
.tcs-btn.cancel {
  background: var(--card, #2a2a30);
  color: var(--text);
}
.tcs-btn.confirm {
  background: var(--orange, #f7931a);
  color: #fff;
}
.tcs-btn:disabled { opacity: 0.4; cursor: not-allowed; }

/* 动画 */
.tcs-fade-enter-active, .tcs-fade-leave-active { transition: opacity 0.2s; }
.tcs-fade-enter-from, .tcs-fade-leave-to { opacity: 0; }
.tcs-fade-enter-active .tcs-sheet,
.tcs-fade-leave-active .tcs-sheet { transition: transform 0.25s cubic-bezier(0.32, 0.72, 0, 1); }
.tcs-fade-enter-from .tcs-sheet, .tcs-fade-leave-to .tcs-sheet { transform: translateY(100%); }
</style>
