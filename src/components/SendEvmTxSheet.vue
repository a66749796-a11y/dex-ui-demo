<!--
  SendEvmTxSheet — DApp 发起的 EVM 交易用户确认弹窗 ( D1).

  场景:
    - window.ethereum.request({ method: 'eth_sendTransaction', params: [tx] })
    - WalletConnect session_request 走 'eth_sendTransaction'

  展示:
    - origin (来源 dapp)
    - to, value, data 摘要, gas, gasPrice
    - 高危提示: 空地址, approve unlimited, 未知合约 (D3 会接入 TxSimulator 深化)

  用户确认 → props.onConfirm 被 DappRequestHandler 调用走 evmService.sendContractCall
  用户取消 → reject
-->
<template>
  <div v-if="open" class="evm-sheet-mask" @click="$emit('cancel')">
    <div class="evm-sheet" @click.stop>
      <div class="evm-handle"></div>
      <div class="evm-head">
        <div class="evm-title">发送交易</div>
        <div class="evm-origin" v-if="origin">{{ origin }}</div>
      </div>

      <!-- 链 -->
      <div class="evm-chain" v-if="chainLabel">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
        <span>{{ chainLabel }}</span>
      </div>

      <!-- 模拟结果 (D3: TxSimulator) -->
      <div class="evm-sim" v-if="simResult || simLoading">
        <div v-if="simLoading" class="evm-sim-loading">
          <span class="evm-spinner"></span>
          <span>模拟交易中…</span>
        </div>
        <template v-else-if="simResult">
          <!-- 状态徽章 -->
          <div
            class="evm-sim-badge"
            :class="simResult.willSucceed ? 'ok' : 'fail'"
          >
            <span v-if="simResult.willSucceed">✓ 模拟成功</span>
            <span v-else>✗ 模拟失败 (会被 revert)</span>
          </div>
          <div v-if="!simResult.willSucceed && simResult.errorMsg" class="evm-sim-err">
            <strong>原因:</strong> {{ simResult.errorMsg }}
          </div>

          <!-- 资产变化 -->
          <div v-if="simResult.assetChanges.length > 0" class="evm-sim-assets">
            <div class="evm-sim-label">资产变化预测</div>
            <div
              v-for="(change, i) in simResult.assetChanges"
              :key="i"
              class="evm-sim-asset"
            >
              <span class="evm-sim-arrow" :class="change.kind">
                {{ assetIcon(change.kind) }}
              </span>
              <div class="evm-sim-asset-text">
                <div class="evm-sim-asset-main">{{ assetMainText(change) }}</div>
                <div class="evm-sim-asset-sub">{{ assetSubText(change) }}</div>
              </div>
            </div>
          </div>

          <!-- Gas 估算 -->
          <div v-if="simResult.estimatedGas" class="evm-sim-gas">
            预估 Gas: <strong>{{ simResult.estimatedGas.toLocaleString() }}</strong>
          </div>
        </template>
      </div>

      <!-- 核心字段 -->
      <div class="evm-section">
        <div class="evm-row">
          <span class="evm-k">To</span>
          <span class="evm-v evm-mono">{{ to || '-' }}</span>
        </div>
        <div class="evm-row">
          <span class="evm-k">Value</span>
          <span class="evm-v">{{ valueDisplay }}</span>
        </div>
        <div class="evm-row" v-if="hasData">
          <span class="evm-k">Data</span>
          <span class="evm-v evm-mono evm-data">{{ dataDisplay }}</span>
        </div>
        <div class="evm-row" v-if="gas">
          <span class="evm-k">Gas Limit</span>
          <span class="evm-v">{{ gas.toLocaleString() }}</span>
        </div>
        <div class="evm-row" v-if="gasPriceDisplay">
          <span class="evm-k">Gas Price</span>
          <span class="evm-v">{{ gasPriceDisplay }}</span>
        </div>
      </div>

      <!-- 风险提示: 优先用 simulator 的 riskMsg, 没有再用本地 fallback -->
      <div v-if="riskMessages.length > 0" class="evm-warn" :class="riskClass">
        <div class="evm-warn-head">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          <span>{{ riskHeadline }}</span>
        </div>
        <ul>
          <li v-for="(w, i) in riskMessages" :key="i">{{ w }}</li>
        </ul>
      </div>

      <!-- 按钮 -->
      <div class="evm-actions">
        <button class="evm-btn evm-btn-cancel" @click="$emit('cancel')" :disabled="loading">
          拒绝
        </button>
        <button
          class="evm-btn evm-btn-confirm"
          :class="{ danger: simResult && !simResult.willSucceed }"
          @click="$emit('confirm')"
          :disabled="loading || !to"
        >
          {{ loading ? '发送中…' : (simResult && !simResult.willSucceed ? '仍要批准 (会失败)' : '批准') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { DEFAULT_CHAINS } from '../config/chains'
import { simulateEvmTx, type SimulationResult, type AssetChange } from '../services/txSimulator'
import { useEvmStore } from '../stores/useEvmStore'

const props = defineProps<{
  open: boolean
  origin?: string
  chainId?: string
  to?: string
  value?: string
  data?: string
  gas?: number
  gasPrice?: string
  loading?: boolean
}>()

defineEmits<{ (e: 'confirm'): void; (e: 'cancel'): void }>()

// ─────────────── TxSimulator (D3) ───────────────
const simResult = ref<SimulationResult | null>(null)
const simLoading = ref(false)
const evmStore = useEvmStore()

watch(
  () => [props.open, props.chainId, props.to, props.data, props.value],
  async () => {
    if (!props.open || !props.to || !props.chainId) {
      simResult.value = null
      return
    }
    simLoading.value = true
    simResult.value = null
    try {
      simResult.value = await simulateEvmTx(props.chainId, {
        from: evmStore.address ?? '0x0000000000000000000000000000000000000000',
        to: props.to,
        data: props.data,
        value: props.value,
        gas: props.gas,
        gasPrice: props.gasPrice,
      })
    } catch (e) {
      // 模拟器自身失败 (RPC 离线等) 不阻断签名流程, 只是不显示
      console.warn('[SendEvmTxSheet] simulate failed:', e)
      simResult.value = null
    } finally {
      simLoading.value = false
    }
  },
  { immediate: true },
)

// ─────────────── 资产变化显示辅助 ───────────────
function assetIcon(kind: AssetChange['kind']): string {
  switch (kind) {
    case 'eth-transfer': return '↗'
    case 'transfer': return '↗'
    case 'transfer-from': return '⇄'
    case 'approve': return '🔑'
    default: return '•'
  }
}

function shortAddr(addr?: string): string {
  if (!addr) return '?'
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`
}

function formatAmount(amount?: bigint, decimals = 18): string {
  if (amount == null) return '?'
  // 简化: 不查 decimals, 全部按 18 位 (UI 提示是估算)
  const divisor = BigInt(10) ** BigInt(decimals)
  const whole = amount / divisor
  const fraction = amount % divisor
  if (fraction === 0n) return whole.toString()
  const fracStr = fraction.toString().padStart(decimals, '0').replace(/0+$/, '')
  // 截断到 6 位小数
  return `${whole}.${fracStr.slice(0, 6)}`
}

function assetMainText(c: AssetChange): string {
  switch (c.kind) {
    case 'eth-transfer':
      return `转出 ${formatAmount(c.amount)} ${chainSymbol.value} → ${shortAddr(c.to)}`
    case 'transfer':
      return `转出 ${formatAmount(c.amount)} 代币 → ${shortAddr(c.to)}`
    case 'transfer-from':
      return `代理转账 ${formatAmount(c.amount)} 代币: ${shortAddr(c.from)} → ${shortAddr(c.to)}`
    case 'approve':
      return c.isUnlimited
        ? `授权 ∞ (无限) → ${shortAddr(c.spender)}`
        : `授权 ${formatAmount(c.amount)} → ${shortAddr(c.spender)}`
    default:
      return '未知操作'
  }
}

function assetSubText(c: AssetChange): string {
  if (c.kind === 'eth-transfer') return ''
  return c.token ? `代币合约: ${shortAddr(c.token)}` : ''
}

const chainLabel = computed(() => {
  if (!props.chainId) return ''
  const c = DEFAULT_CHAINS.find(x => x.id === props.chainId)
  return c?.name ?? props.chainId
})

// EVM native token 精度全是 18; 此组件只处理 EVM eth_sendTransaction.
const chainDecimals = computed(() => 18)

const chainSymbol = computed(() => {
  if (!props.chainId) return 'ETH'
  const c = DEFAULT_CHAINS.find(x => x.id === props.chainId)
  return c?.symbol ?? 'ETH'
})

const valueDisplay = computed(() => {
  const v = props.value
  if (!v || v === '0x' || v === '0x0' || v === '0') return `0 ${chainSymbol.value}`
  try {
    const wei = BigInt(v)
    // 修复 (Bug 273): 用 BigInt 整除避免 Number 精度丢失. 原代码 Number(wei) 对
    //   wei > Number.MAX_SAFE_INTEGER (2^53 = 0.009 ETH) 会丢精度, 用户看错金额误批准.
    const decimals = chainDecimals.value
    const divisor = BigInt(10) ** BigInt(decimals)
    const whole = wei / divisor
    const fraction = wei % divisor
    if (fraction === 0n) return `${whole.toString()} ${chainSymbol.value}`
    const fracStr = fraction.toString().padStart(decimals, '0').replace(/0+$/, '')
    // 截断到 6 位小数显示, 完整精度由签名层处理.
    return `${whole}.${fracStr.slice(0, 6)} ${chainSymbol.value}`
  } catch {
    // 修复 (Bug 276): 非法 value 显示明显警告而非原始字符串让用户困惑.
    return `(value 非法: ${typeof v === 'string' && v.length <= 32 ? v : '?'})`
  }
})

const hasData = computed(() => {
  const d = props.data
  return d && d !== '0x' && d.length > 2
})

const dataDisplay = computed(() => {
  const d = props.data
  if (!d) return ''
  if (d.length <= 24) return d
  return `${d.slice(0, 16)}…${d.slice(-6)}`
})

const gasPriceDisplay = computed(() => {
  if (!props.gasPrice) return ''
  try {
    const wei = BigInt(props.gasPrice)
    const gwei = Number(wei) / 1e9
    return `${gwei.toFixed(2)} gwei`
  } catch {
    return props.gasPrice
  }
})

/**
 * 风险提示 (D3): 优先用 simulator 结果, fallback 到本地静态启发.
 *
 * 这样即使 RPC 不可达 (用户离线 / 链不支持), 用户仍能看到基本警告.
 */
const riskMessages = computed<string[]>(() => {
  const out: string[] = []

  // 主源: simulator
  if (simResult.value?.riskMsg) {
    out.push(simResult.value.riskMsg)
  }
  // simulator 失败也单独提示
  if (simResult.value && !simResult.value.willSucceed && simResult.value.errorMsg) {
    // errorMsg 已在 evm-sim-err 区块显示, 不重复
  }

  // Fallback: 本地静态启发 (仅当没 simResult 时)
  if (!simResult.value) {
    const to = props.to?.toLowerCase() ?? ''
    const data = props.data ?? ''
    if (to === '0x' + '0'.repeat(40)) {
      out.push('接收方是 0x0000… 黑洞地址, 通常是代币销毁.')
    }
    if (data.startsWith('0x095ea7b3')) {
      const amountHex = data.slice(10 + 64, 10 + 128)
      if (amountHex && /^f+$/i.test(amountHex)) {
        out.push('🔴 该交易授权 spender 使用 **无限** 代币, 极高风险.')
      } else if (amountHex && amountHex.length === 64) {
        out.push('该交易是 ERC-20 approve 调用, 请确认 spender 可信.')
      }
    }
    if (data.startsWith('0xd505accf')) {
      out.push('该交易是 EIP-2612 permit (授权签名), 请确认 spender 可信.')
    }
    try {
      const v = BigInt(props.value ?? '0x0')
      const threshold = BigInt(10) ** BigInt(chainDecimals.value)
      if (v >= threshold) {
        out.push(`大额 ${chainSymbol.value} 转账 (${valueDisplay.value}), 请仔细核对接收方.`)
      }
    } catch { /* ignore */ }
  }

  return out
})

const riskClass = computed(() => {
  const r = simResult.value?.risk
  if (r === 'dangerous') return 'risk-danger'
  if (r === 'warning') return 'risk-warn'
  return 'risk-warn'  // fallback 也算 warn
})

const riskHeadline = computed(() => {
  // 修复 (Bug 275): simulator 失败时显著告知用户"无法验证后果",
  //   而不是 fail-silent 让用户以为风险只有 fallback 列出的那点.
  if (!simLoading.value && !simResult.value && props.open && props.to) {
    return '⚠️ 无法模拟交易 - 请额外谨慎'
  }
  const r = simResult.value?.risk
  if (r === 'dangerous') return '高风险交易'
  return '风险提示'
})
</script>

<style scoped>
.evm-sheet-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 200;
  display: flex;
  align-items: flex-end;
}
.evm-sheet {
  width: 100%;
  max-height: 85vh;
  overflow-y: auto;
  background: var(--card, #fff);
  border-radius: 16px 16px 0 0;
  padding: 20px;
  animation: evm-slide 0.25s ease-out;
}
@keyframes evm-slide {
  from { transform: translateY(100%) }
  to { transform: translateY(0) }
}
.evm-handle {
  width: 40px; height: 4px;
  background: var(--line, #EAECEF);
  border-radius: 2px;
  margin: 0 auto 16px;
}
.evm-head { margin-bottom: 12px; }
.evm-title { font-size: 18px; font-weight: 700; }
.evm-origin {
  font-size: 11px;
  color: var(--sub, #888);
  margin-top: 4px;
  word-break: break-all;
}
.evm-chain {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  font-size: 11px;
  background: rgba(64, 135, 247, 0.08);
  color: #4087f7;
  border-radius: 10px;
  margin-bottom: 12px;
}
.evm-section {
  background: var(--bg, #f5f5f5);
  border-radius: 10px;
  padding: 4px 12px;
  margin-bottom: 12px;
}
.evm-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 10px 0;
  border-bottom: 1px solid var(--line, #EAECEF);
  font-size: 13px;
  gap: 12px;
}
.evm-row:last-child { border-bottom: 0; }
.evm-k { color: var(--sub, #888); flex-shrink: 0; }
.evm-v { text-align: right; word-break: break-all; }
.evm-mono { font-family: 'SF Mono', Menlo, monospace; font-size: 12px; }
.evm-data { font-size: 11px; }

/* ─── 模拟结果区 (D3) ─── */
.evm-sim {
  background: var(--bg, #f5f5f5);
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 12px;
  font-size: 12px;
}
.evm-sim-loading {
  display: flex; align-items: center; gap: 8px;
  color: var(--sub, #888);
  padding: 4px 0;
}
.evm-spinner {
  width: 14px; height: 14px;
  border: 2px solid var(--line, #e0e0e0);
  border-top-color: #4087f7;
  border-radius: 50%;
  animation: evm-spin 0.7s linear infinite;
}
@keyframes evm-spin {
  to { transform: rotate(360deg) }
}
.evm-sim-badge {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 12px;
  font-size: 11px;
  font-weight: 600;
  margin-bottom: 8px;
}
.evm-sim-badge.ok { background: rgba(25, 195, 125, 0.15); color: #16a34a; }
.evm-sim-badge.fail { background: rgba(244, 91, 115, 0.15); color: #dc2626; }

.evm-sim-err {
  font-size: 11px;
  color: #dc2626;
  margin-bottom: 8px;
  padding: 6px 8px;
  background: rgba(244, 91, 115, 0.08);
  border-radius: 4px;
  word-break: break-word;
}

.evm-sim-label {
  font-size: 10px;
  color: var(--sub, #888);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 4px;
}

.evm-sim-asset {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 6px 0;
  border-top: 1px dashed var(--line, #EAECEF);
}
.evm-sim-asset:first-of-type { border-top: 0; }
.evm-sim-arrow {
  flex-shrink: 0;
  width: 22px; height: 22px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 50%;
  font-size: 12px;
  background: var(--card, #fff);
}
.evm-sim-arrow.transfer,
.evm-sim-arrow.eth-transfer { color: #F45B73; }
.evm-sim-arrow.transfer-from { color: #f59e0b; }
.evm-sim-arrow.approve { color: #f59e0b; }
.evm-sim-asset-text { flex: 1; min-width: 0; }
.evm-sim-asset-main {
  font-size: 12px;
  font-weight: 500;
  word-break: break-all;
}
.evm-sim-asset-sub {
  font-size: 10px;
  color: var(--sub, #888);
  margin-top: 2px;
}

.evm-sim-gas {
  margin-top: 8px;
  padding-top: 6px;
  border-top: 1px dashed var(--line, #EAECEF);
  font-size: 11px;
  color: var(--sub, #888);
}
.evm-sim-gas strong { color: var(--text); }

/* ─── 风险提示 ─── */
.evm-warn {
  border-radius: 6px;
  padding: 10px 12px;
  margin-bottom: 12px;
  font-size: 12px;
}
.evm-warn.risk-warn {
  background: rgba(247, 147, 26, 0.08);
  border-left: 3px solid #f59e0b;
  color: #b45309;
}
.evm-warn.risk-danger {
  background: rgba(244, 91, 115, 0.08);
  border-left: 3px solid #F45B73;
  color: #dc2626;
}
.evm-warn-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  margin-bottom: 6px;
}
.evm-warn ul { margin: 0; padding-left: 18px; }
.evm-warn li { margin-top: 2px; }

.evm-actions {
  display: flex;
  gap: 10px;
  margin-top: 4px;
}
.evm-btn {
  flex: 1;
  padding: 12px;
  border: 0;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.evm-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.evm-btn-cancel {
  background: var(--bg, #f5f5f5);
  color: var(--text);
}
.evm-btn-confirm {
  background: var(--orange, #f7931a);
  color: #fff;
}
.evm-btn-confirm.danger {
  background: #dc2626;
}
</style>
