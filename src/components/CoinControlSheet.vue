<!--
  CoinControlSheet —  D4 Coin Control / UTXO Selector

  让用户在发送 BTC 之前手动选择参与花费的 UTXO 子集.

  特性:
    - 列出地址下所有 UTXOs, 含 sats, confirmed, asset 标记
    - 自动禁止勾选资产 UTXO (会误花铭文/Runes)
    - 实时计算所选总额 vs 目标金额 (含 fee 估算)
    - 全选 / 全清 快捷
    - "智能选择": 大额优先填满目标 (类似 SDK 默认 coin selection)

  使用:
    ```ts
    const open = ref(false)
    const selected = ref<string[]>([])
    <CoinControlSheet v-model:open="open" v-model:selected="selected" :targetSats="..." />
    ```
-->

<template>
  <BottomSheet :visible="open" title="UTXO 选择" @update:visible="$emit('update:open', $event)">
    <div class="cc-root">
      <div class="cc-head">
        <div class="cc-title">UTXO 选择 (Coin Control)</div>
        <div class="cc-sub">选择参与本次发送的 UTXO. 资产 UTXO 已锁定.</div>
      </div>

      <!-- 摘要条 -->
      <div class="cc-summary">
        <div class="cc-summary-item">
          <div class="cc-summary-label">已选</div>
          <div class="cc-summary-value">{{ selectedUtxos.length }} / {{ spendableUtxos.length }}</div>
        </div>
        <div class="cc-summary-item">
          <div class="cc-summary-label">合计</div>
          <div class="cc-summary-value" :class="{ 'cc-insufficient': !sufficient }">
            {{ formatSats(selectedTotal) }}
          </div>
        </div>
        <div class="cc-summary-item" v-if="targetSats">
          <div class="cc-summary-label">需要</div>
          <div class="cc-summary-value">≥ {{ formatSats(targetSats + estFee) }}</div>
        </div>
      </div>

      <!-- 操作栏 -->
      <div class="cc-actions-row">
        <button class="cc-quick" @click="selectAll" :disabled="loading">全选</button>
        <button class="cc-quick" @click="selectNone" :disabled="loading">清空</button>
        <button
          class="cc-quick cc-quick-primary"
          @click="smartSelect"
          :disabled="loading || !targetSats"
        >智能选择</button>
      </div>

      <!-- 列表 -->
      <div v-if="loading" class="cc-loading">加载中…</div>
      <div v-else-if="error" class="cc-error">{{ error }}</div>
      <div v-else-if="spendableUtxos.length === 0" class="cc-empty">
        当前地址无 UTXO
      </div>
      <div v-else class="cc-list">
        <label
          v-for="u in spendableUtxos"
          :key="`${u.txid}:${u.vout}`"
          class="cc-row"
          :class="{
            'cc-row-asset': u.isAsset,
            'cc-row-selected': isSelected(u),
            'cc-row-unconfirmed': !u.confirmed,
          }"
        >
          <input
            type="checkbox"
            class="cc-check"
            :checked="isSelected(u)"
            :disabled="u.isAsset"
            @change="toggle(u)"
          />
          <div class="cc-row-main">
            <div class="cc-row-line1">
              <span class="cc-amount">{{ formatSats(u.satoshis) }}</span>
              <span v-if="u.isAsset" class="cc-tag cc-tag-asset">
                {{ u.assetTicker || u.assetKind || '资产' }}
              </span>
              <span v-if="u.confirmed === false" class="cc-tag cc-tag-pending">未确认</span>
            </div>
            <div class="cc-row-line2">
              <span class="cc-outpoint">{{ shortOutpoint(u) }}</span>
              <span v-if="u.assetAmount" class="cc-asset-amount">{{ u.assetAmount }}</span>
            </div>
          </div>
        </label>
      </div>

      <!-- 底部按钮 -->
      <div class="cc-foot">
        <button class="cc-btn cc-btn-cancel" @click="$emit('update:open', false)">
          取消
        </button>
        <button
          class="cc-btn cc-btn-confirm"
          :disabled="targetSats != null && !sufficient"
          @click="onConfirm"
        >
          应用 ({{ selectedUtxos.length }})
        </button>
      </div>
    </div>
  </BottomSheet>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BottomSheet from './BottomSheet.vue'
import * as walletService from '../wallet/local/walletService'
import type { SpendableUtxo } from '../wallet/local/walletService'

const props = defineProps<{
  open: boolean
  /** 已选 outpoints (`txid:vout` 格式), v-model:selected */
  selected?: string[]
  /** 目标金额 (sats), 用于显示是否足额 + 智能选择 */
  targetSats?: number
  /** 估算的矿工费 (sats), 默认 1500 */
  estFee?: number
}>()

const emit = defineEmits<{
  (e: 'update:open', v: boolean): void
  (e: 'update:selected', v: string[]): void
  /** 用户点击"应用"后触发 */
  (e: 'confirm', selected: string[]): void
}>()

const spendableUtxos = ref<SpendableUtxo[]>([])
const loading = ref(false)
const error = ref('')

// 修复 (Bug 283, 285): UTXO input 数量硬上限.
//   主网典型 PSBT 标准化限制 ~252 (实际单 tx vBytes 不能超过 100KB),
//   超过 100 已经是非常大的 tx, 用户多半误操作. 选超此值会让矿工费爆炸 +
//   引起 mempool 拒收. 此处 cap 到 100 (常见上限).
const MAX_UTXO_INPUTS = 100

// 内部维护的已选 set, sync 到 prop selected
const selectedSet = ref<Set<string>>(new Set(props.selected ?? []))

// 修复 (Bug 282): UTXO satoshis 字段安全读取 (防 RPC/上游传 NaN/字符串).
function safeSats(s: any): number {
  if (typeof s !== 'number' || !isFinite(s) || s < 0) return 0
  return Math.floor(s)
}

// 同步外部 prop 变化 (打开 sheet 时)
watch(() => props.selected, val => {
  selectedSet.value = new Set(val ?? [])
})

// open 时拉取 UTXO 列表
watch(() => props.open, async (now) => {
  if (!now) return
  loading.value = true
  error.value = ''
  try {
    spendableUtxos.value = await walletService.listSpendableUtxos()
  } catch (e: any) {
    error.value = `加载 UTXO 失败: ${e?.message ?? e}`
    spendableUtxos.value = []
  } finally {
    loading.value = false
  }
}, { immediate: true })

// ─────────────── 计算 ───────────────
const selectedUtxos = computed(() =>
  spendableUtxos.value.filter(u => selectedSet.value.has(`${u.txid}:${u.vout}`)),
)

const selectedTotal = computed(() =>
  // 修复 (Bug 282): NaN/Infinity 防御 - 原 reduce 直接累加 u.satoshis 在伪造数据下污染.
  selectedUtxos.value.reduce((sum, u) => sum + safeSats(u.satoshis), 0),
)

const estFee = computed(() => {
  const f = props.estFee
  if (typeof f !== 'number' || !isFinite(f) || f < 0) return 1500
  return Math.min(f, 1_000_000)  // 1M sats fee cap (任何正常场景都 <<)
})

const sufficient = computed(() => {
  if (props.targetSats == null) return true
  // 修复 (Bug 282): targetSats 校验, 防 attacker / 上游传 NaN.
  const target = typeof props.targetSats === 'number' && isFinite(props.targetSats) && props.targetSats >= 0
    ? props.targetSats : 0
  return selectedTotal.value >= target + estFee.value
})

// ─────────────── 事件 ───────────────
function isSelected(u: SpendableUtxo): boolean {
  return selectedSet.value.has(`${u.txid}:${u.vout}`)
}

function toggle(u: SpendableUtxo): void {
  if (u.isAsset) return
  const key = `${u.txid}:${u.vout}`
  const newSet = new Set(selectedSet.value)
  if (newSet.has(key)) {
    newSet.delete(key)
  } else {
    // 修复 (Bug 283, 285): 添加前检查 input 上限, 超过显示警告而非静默接受.
    if (newSet.size >= MAX_UTXO_INPUTS) {
      error.value = `已选 UTXO 已达 ${MAX_UTXO_INPUTS} 上限, 继续添加会让交易过大 / 矿工费暴涨`
      return
    }
    newSet.add(key)
  }
  selectedSet.value = newSet
  emit('update:selected', [...newSet])
}

function selectAll() {
  // 修复 (Bug 283, 285): 全选受 MAX_UTXO_INPUTS 限制, 优先选大额 UTXO 充用户预期.
  const sortedSpendable = spendableUtxos.value
    .filter(u => !u.isAsset)
    .slice()
    .sort((a, b) => safeSats(b.satoshis) - safeSats(a.satoshis))
    .slice(0, MAX_UTXO_INPUTS)
  const newSet = new Set<string>()
  for (const u of sortedSpendable) {
    newSet.add(`${u.txid}:${u.vout}`)
  }
  if (spendableUtxos.value.filter(u => !u.isAsset).length > MAX_UTXO_INPUTS) {
    error.value = `当前地址 UTXO 数 > ${MAX_UTXO_INPUTS}, 仅自动选了前 ${MAX_UTXO_INPUTS} 个最大的`
  }
  selectedSet.value = newSet
  emit('update:selected', [...newSet])
}

function selectNone() {
  selectedSet.value = new Set()
  emit('update:selected', [])
}

/**
 * 智能选择: 从大到小累加, 直到覆盖目标金额 + 估算 fee.
 * 类似 SDK 默认的"largest-first" coin selection.
 */
function smartSelect() {
  if (!props.targetSats) return
  // 修复 (Bug 282): targetSats 校验.
  if (typeof props.targetSats !== 'number' || !isFinite(props.targetSats) || props.targetSats < 0) return
  const need = props.targetSats + estFee.value
  const candidates = spendableUtxos.value
    .filter(u => !u.isAsset)
    .slice()
    .sort((a, b) => safeSats(b.satoshis) - safeSats(a.satoshis))
  const newSet = new Set<string>()
  let acc = 0
  for (const u of candidates) {
    if (acc >= need) break
    // 修复 (Bug 283, 285): 智能选择不能超过 MAX_UTXO_INPUTS, 否则即使 UTXO 凑够,
    //   PSBT 也会因输入太多被矿工拒收/费率爆炸.
    if (newSet.size >= MAX_UTXO_INPUTS) {
      error.value = `UTXO 较碎, 智能选择已达 ${MAX_UTXO_INPUTS} 个上限. 建议先合并 UTXO 或调小金额.`
      break
    }
    newSet.add(`${u.txid}:${u.vout}`)
    acc += safeSats(u.satoshis)
  }
  selectedSet.value = newSet
  emit('update:selected', [...newSet])
}

function onConfirm() {
  emit('confirm', [...selectedSet.value])
  emit('update:open', false)
}

// ─────────────── 显示辅助 ───────────────
function formatSats(sats: number): string {
  // 修复 (Bug 282): NaN/Infinity 防御 - 显示 '?' 而非 'NaN sats' 让用户疑惑.
  if (typeof sats !== 'number' || !isFinite(sats) || sats < 0) return '? sats'
  if (sats >= 1e8) return `${(sats / 1e8).toFixed(8)} BTC`
  if (sats >= 1e5) return `${(sats / 1e8).toFixed(6)} BTC`
  return `${sats.toLocaleString()} sats`
}

function shortOutpoint(u: SpendableUtxo): string {
  return `${u.txid.slice(0, 8)}…${u.txid.slice(-6)}:${u.vout}`
}
</script>

<style scoped>
.cc-root {
  padding: 0 16px 24px;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
}

.cc-head {
  padding: 12px 0 14px;
  border-bottom: 1px solid var(--line, #EAECEF);
  margin-bottom: 12px;
}
.cc-title { font-size: 16px; font-weight: 600; }
.cc-sub { font-size: 12px; color: var(--sub, #888); margin-top: 4px; }

.cc-summary {
  display: flex;
  gap: 12px;
  background: var(--bg, #f5f5f5);
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 10px;
}
.cc-summary-item { flex: 1; }
.cc-summary-label { font-size: 10px; color: var(--sub, #888); text-transform: uppercase; }
.cc-summary-value { font-size: 14px; font-weight: 600; margin-top: 2px; }
.cc-insufficient { color: #dc2626; }

.cc-actions-row {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}
.cc-quick {
  flex: 1;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--line, #EAECEF);
  background: var(--card, #fff);
  color: var(--text);
  font-size: 12px;
  cursor: pointer;
}
.cc-quick:disabled { opacity: 0.5; cursor: not-allowed; }
.cc-quick-primary {
  background: var(--orange, #f7931a);
  color: #fff;
  border-color: var(--orange, #f7931a);
}

.cc-loading, .cc-error, .cc-empty {
  text-align: center;
  padding: 24px 0;
  color: var(--sub, #888);
  font-size: 13px;
}
.cc-error { color: #dc2626; }

.cc-list {
  flex: 1;
  overflow-y: auto;
  margin-bottom: 12px;
  max-height: 50vh;
}
.cc-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--line, #EAECEF);
  cursor: pointer;
  user-select: none;
}
.cc-row:last-child { border-bottom: 0; }
.cc-row-asset { opacity: 0.6; cursor: not-allowed; background: rgba(247, 147, 26, 0.04); }
.cc-row-selected { background: rgba(247, 147, 26, 0.08); }
.cc-row-unconfirmed .cc-amount { font-style: italic; }

.cc-check {
  width: 18px;
  height: 18px;
  cursor: pointer;
  flex-shrink: 0;
}
.cc-check:disabled { cursor: not-allowed; }

.cc-row-main { flex: 1; min-width: 0; }
.cc-row-line1 {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
}
.cc-row-line2 {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--sub, #888);
  margin-top: 2px;
  font-family: 'SF Mono', Menlo, monospace;
}
.cc-amount { font-weight: 600; }
.cc-tag {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 4px;
  font-weight: 500;
}
.cc-tag-asset { background: rgba(247, 147, 26, 0.15); color: #b45309; }
.cc-tag-pending { background: rgba(112, 122, 138, 0.15); color: #475569; }
.cc-asset-amount { color: #b45309; }

.cc-foot {
  display: flex;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--line, #EAECEF);
}
.cc-btn {
  flex: 1;
  padding: 12px;
  border: 0;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.cc-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.cc-btn-cancel { background: var(--bg, #f5f5f5); color: var(--text); }
.cc-btn-confirm { background: var(--orange, #f7931a); color: #fff; }
</style>
