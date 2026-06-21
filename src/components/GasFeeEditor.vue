<template>
  <div class="gfe">
    <!-- 标题 -->
    <div class="gfe-head">
      <div>
        <div class="gfe-title">网络费</div>
        <div class="gfe-sub">{{ chainName }}</div>
      </div>
      <button class="gfe-toggle" @click="advanced = !advanced">
        {{ advanced ? '简单' : '高级' }}
      </button>
    </div>

    <!-- 三档预设 -->
    <div v-if="!advanced" class="gfe-presets">
      <div
        v-for="p in presets"
        :key="p.id"
        class="gfe-preset"
        :class="{ active: selected === p.id }"
        @click="selectPreset(p.id)"
      >
        <div class="gfe-preset-emoji">{{ p.emoji }}</div>
        <div class="gfe-preset-name">{{ p.name }}</div>
        <div class="gfe-preset-time">{{ p.eta }}</div>
        <div class="gfe-preset-fee">{{ formatFee(p.feeNative) }}</div>
        <div class="gfe-preset-fiat">≈ {{ formatFiatPreset(p.feeNative) }}</div>
      </div>
    </div>

    <!-- 高级编辑器 -->
    <div v-else class="gfe-advanced">
      <!-- BTC: sat/vB 滑块 -->
      <div v-if="kind === 'btc'" class="gfe-section">
        <label class="gfe-label">
          <span>费率</span>
          <span class="gfe-val">
            <input
              type="text" inputmode="decimal"
              v-model.number="customSatVb"
              class="gfe-input-num"
              min="1"
              :max="SAT_VB_MAX"
            />
            <span class="gfe-unit">sat/vB</span>
          </span>
        </label>
        <input
          type="range"
          v-model.number="customSatVb"
          min="1"
          max="200"
          step="1"
          class="gfe-slider"
        />
        <div class="gfe-slider-marks">
          <span>慢</span>
          <span>正常</span>
          <span>快</span>
          <span>极速</span>
        </div>
      </div>

      <!-- EVM: maxFeePerGas + priorityFee + gasLimit -->
      <div v-else class="gfe-section">
        <label class="gfe-label">
          <span>最大基础费</span>
          <span class="gfe-val">
            <input type="text" inputmode="decimal" v-model.number="customMaxFee" class="gfe-input-num" min="1" :max="GWEI_MAX" />
            <span class="gfe-unit">Gwei</span>
          </span>
        </label>
        <label class="gfe-label">
          <span>矿工小费 (Priority)</span>
          <span class="gfe-val">
            <input type="text" inputmode="decimal" v-model.number="customTip" class="gfe-input-num" min="0.1" step="0.1" :max="GWEI_MAX" />
            <span class="gfe-unit">Gwei</span>
          </span>
        </label>
        <label class="gfe-label">
          <span>Gas Limit</span>
          <span class="gfe-val">
            <input type="text" inputmode="decimal" v-model.number="customGasLimit" class="gfe-input-num" min="21000" :max="GAS_LIMIT_MAX" />
            <span class="gfe-unit">unit</span>
          </span>
        </label>
        <!-- 修复 (Bug 292): 高 fee 警告 -->
        <div v-if="hasExtremeFee" class="gfe-extreme-warn">
          ⚠️ 当前自定义参数将产生极高网络费, 请确认无误
        </div>
        <div class="gfe-tip" @click="resetEvmDefaults">↺ 恢复默认值</div>
      </div>

      <!-- 总费 -->
      <div class="gfe-total">
        <span>预计总费用</span>
        <div class="gfe-total-val">
          <div class="gfe-total-native">{{ formatFee(advancedFeeNative) }}</div>
          <div class="gfe-total-fiat">≈ {{ formatFiatPreset(advancedFeeNative) }}</div>
        </div>
      </div>
    </div>

    <!-- 当前网络拥堵指示 -->
    <div class="gfe-net-status" :class="netStatusClass">
      <span class="gfe-net-dot"></span>
      <span>{{ netStatusText }}</span>
      <span class="gfe-net-update">更新于 {{ lastUpdateText }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useFiat } from '@/utils/useFiat'

type FeeKind = 'btc' | 'evm'

interface Props {
  /** 链类型: btc / evm */
  kind?: FeeKind
  /** 链显示名称 */
  chainName?: string
  /**
   * 法币转换汇率 (1 native -> CNY).
   * 仅 EVM kind 用; BTC kind 直接走 fiat composable.
   */
  fiatRate?: number
  /** 网络拥堵程度 0-100 */
  congestion?: number
  /** 默认 sat/vB (BTC) */
  defaultSatVb?: number
  /** 默认 gas limit (EVM) */
  defaultGasLimit?: number
}

const props = withDefaults(defineProps<Props>(), {
  kind: 'btc',
  chainName: 'Bitcoin',
  fiatRate: 410000, // 1 native ≈ ¥410,000 (EVM fallback)
  congestion: 35,
  defaultSatVb: 18,
  defaultGasLimit: 21000,
})

//: 法币显示走全局 fiat composable, 切换 CNY/USD/JPY/BTC/SATS 时联动
const fiat = useFiat()

const emit = defineEmits<{
  (e: 'change', payload: { feeNative: number, label: string, raw: any }): void
}>()

const advanced = ref(false)
const selected = ref<'slow' | 'standard' | 'fast'>('standard')

// === 预设档 ===
type Preset = {
  id: 'slow' | 'standard' | 'fast'
  name: string
  emoji: string
  eta: string
  feeNative: number
}

const presets = computed<Preset[]>(() => {
  if (props.kind === 'btc') {
    // BTC: sat/vB × tx vbytes (假设 140 vB)
    const vbytes = 140
    const c = props.congestion / 100
    const baseFee = 8 + c * 30 // 8 sat/vB ~ 38 sat/vB
    return [
      { id: 'slow',     name: '经济',  emoji: '🐢', eta: '~30 分钟',  feeNative: (baseFee * 0.5  * vbytes) / 1e8 },
      { id: 'standard', name: '标准',  emoji: '🚶', eta: '~10 分钟',  feeNative: (baseFee * 1.0  * vbytes) / 1e8 },
      { id: 'fast',     name: '快速',  emoji: '⚡', eta: '~2 分钟',   feeNative: (baseFee * 1.8  * vbytes) / 1e8 },
    ]
  }
  // EVM: gasPrice (gwei) × gasLimit / 1e9
  const c = props.congestion / 100
  const baseGwei = 8 + c * 60 // 8 ~ 68 gwei
  const gasLimit = props.defaultGasLimit
  return [
    { id: 'slow',     name: '经济',  emoji: '🐢', eta: '~5 分钟', feeNative: (baseGwei * 0.7 * gasLimit) / 1e9 },
    { id: 'standard', name: '标准',  emoji: '🚶', eta: '~30 秒',  feeNative: (baseGwei * 1.0 * gasLimit) / 1e9 },
    { id: 'fast',     name: '快速',  emoji: '⚡', eta: '~10 秒',  feeNative: (baseGwei * 1.5 * gasLimit) / 1e9 },
  ]
})

// === 高级输入 ===
const customSatVb = ref(props.defaultSatVb)
const customMaxFee = ref(40)        // gwei
const customTip = ref(2)            // gwei
const customGasLimit = ref(props.defaultGasLimit)

// 修复 (Bug 291-295): 高级输入硬上限 + NaN 防御.
//   - BTC sat/vB: 主网极端拥堵 ~500, 1000 已经够覆盖任何场景, 超过会烧巨额费.
//   - EVM gwei: 主网历史峰值 ~2000 gwei, 5000 已经远超合理范围.
//   - gasLimit: 标准转账 21000 / 复杂合约 1M-5M, 30M 已经是单 block gas cap.
const SAT_VB_MAX = 1000
const GWEI_MAX = 5000
const GAS_LIMIT_MAX = 30_000_000

function safePositive(v: any, fallback: number, max: number): number {
  if (typeof v !== 'number' || !isFinite(v) || v <= 0) return fallback
  return Math.min(v, max)
}

const advancedFeeNative = computed(() => {
  if (props.kind === 'btc') {
    // 修复 (Bug 291): NaN 防御 - 用户清空 input 时 customSatVb 变 NaN.
    const satVb = safePositive(customSatVb.value, props.defaultSatVb, SAT_VB_MAX)
    return (satVb * 140) / 1e8
  }
  // 修复 (Bug 292): EVM 各 gwei 字段 cap, 防误输天价让用户烧爆 wallet.
  const maxFee = safePositive(customMaxFee.value, 40, GWEI_MAX)
  const tip = safePositive(customTip.value, 2, GWEI_MAX)
  const gasLimit = safePositive(customGasLimit.value, props.defaultGasLimit, GAS_LIMIT_MAX)
  const totalGwei = maxFee + tip
  return (totalGwei * gasLimit) / 1e9
})

function resetEvmDefaults() {
  customMaxFee.value = 40
  customTip.value = 2
  customGasLimit.value = props.defaultGasLimit
}

// 修复 (Bug 292): 当用户调到极端 fee 时显示警告. 阈值: BTC > 200 sat/vB, EVM > 500 gwei.
const hasExtremeFee = computed(() => {
  if (props.kind === 'btc') {
    return safePositive(customSatVb.value, 0, SAT_VB_MAX) >= 200
  }
  const maxFee = safePositive(customMaxFee.value, 0, GWEI_MAX)
  const tip = safePositive(customTip.value, 0, GWEI_MAX)
  return (maxFee + tip) >= 500
})

function selectPreset(id: 'slow' | 'standard' | 'fast') {
  selected.value = id
}

// === 网络拥堵 ===
const netStatusClass = computed(() => {
  if (props.congestion < 30) return 'gfe-net-low'
  if (props.congestion < 70) return 'gfe-net-mid'
  return 'gfe-net-high'
})
const netStatusText = computed(() => {
  if (props.congestion < 30) return '网络通畅'
  if (props.congestion < 70) return '网络繁忙'
  return '网络拥堵'
})

const lastUpdate = ref(Date.now())
const lastUpdateText = computed(() => {
  const sec = Math.floor((Date.now() - lastUpdate.value) / 1000)
  if (sec < 5) return '刚刚'
  if (sec < 60) return `${sec} 秒前`
  return `${Math.floor(sec / 60)} 分钟前`
})

// === 格式化 ===
function formatFee(native: number): string {
  if (props.kind === 'btc') {
    if (native < 0.0001) return `${(native * 1e8).toFixed(0)} sat`
    return `${native.toFixed(8)} BTC`
  }
  return `${native.toFixed(6)} ${props.chainName === 'Ethereum' ? 'ETH' : 'native'}`
}

// 修复: formatFiat 历史死代码 (已被 formatFiatPreset 替代). 加 void 防 unused 警告.
function formatFiat(cny: number) {
  if (cny < 1) return cny.toFixed(2)
  if (cny < 100) return cny.toFixed(2)
  return cny.toFixed(0)
}
void formatFiat  // 保留导出以兼容外部 (如有), 防 tree-shaking 删除.

/**
 *: native 费用 → 当前 displayCurrency 显示字符串.
 * BTC kind 直接 fromBtc; EVM kind 用 fiatRate 转 CNY 再 fromCny 切换.
 */
function formatFiatPreset(native: number): string {
  if (props.kind === 'btc') {
    return fiat.fromBtc(native, { fractionDigits: native < 0.0001 ? 4 : 2 })
  }
  return fiat.fromCny(native * props.fiatRate)
}

// === 触发 change 事件 ===
watch([selected, advanced, advancedFeeNative, presets], () => {
  if (advanced.value) {
    emit('change', {
      feeNative: advancedFeeNative.value,
      label: '自定义',
      raw: props.kind === 'btc'
        ? { satVb: customSatVb.value }
        : { maxFee: customMaxFee.value, tip: customTip.value, gasLimit: customGasLimit.value },
    })
  } else {
    const p = presets.value.find(x => x.id === selected.value)
    if (p) {
      emit('change', { feeNative: p.feeNative, label: p.name, raw: { presetId: p.id } })
    }
  }
}, { immediate: true })
</script>

<style scoped>
.gfe {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px;
  color: var(--text);
}
.gfe-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.gfe-title { font-size: 14px; font-weight: 800; }
.gfe-sub { font-size: 11px; color: var(--sub); margin-top: 2px; }
.gfe-toggle {
  font-size: 11px;
  font-weight: 800;
  padding: 4px 12px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--soft);
  color: var(--text);
  cursor: pointer;
}
.gfe-toggle:active { transform: scale(0.95); }
/* 修复 (Bug 292): 极端 fee 警告样式 */
.gfe-extreme-warn {
  margin-top: 10px;
  padding: 8px 10px;
  background: rgba(244, 91, 115, 0.12);
  color: #ff7a7a;
  border: 1px solid rgba(244, 91, 115, 0.4);
  border-radius: 8px;
  font-size: 11px;
  font-weight: 600;
}

/* 预设 */
.gfe-presets {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.gfe-preset {
  padding: 12px 8px;
  text-align: center;
  border: 1.5px solid var(--line);
  border-radius: 10px;
  background: var(--bg);
  cursor: pointer;
  transition: all 0.18s;
}
.gfe-preset:active { transform: scale(0.97); }
.gfe-preset.active {
  border-color: #F7931A;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(247, 147, 26, 0.04));
  box-shadow: 0 0 0 2px rgba(247, 147, 26, 0.15);
}
.gfe-preset-emoji { font-size: 22px; margin-bottom: 4px; }
.gfe-preset-name { font-size: 12px; font-weight: 800; color: var(--text); }
.gfe-preset-time { font-size: 10px; color: var(--sub); margin-top: 2px; }
.gfe-preset-fee {
  font-size: 11px;
  font-weight: 700;
  color: #C76E0A;
  margin-top: 6px;
  font-family: 'SF Mono', Menlo, monospace;
  word-break: break-all;
}
.gfe-preset-fiat {
  font-size: 9px;
  color: var(--sub);
  margin-top: 2px;
}

/* 高级 */
.gfe-section { display: grid; gap: 12px; }
.gfe-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
}
.gfe-val { display: inline-flex; align-items: center; gap: 4px; }
.gfe-input-num {
  width: 80px;
  padding: 6px 8px;
  text-align: right;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--bg);
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
  outline: none;
  font-family: 'SF Mono', Menlo, monospace;
}
.gfe-input-num:focus { border-color: #F7931A; }
.gfe-unit { font-size: 11px; color: var(--sub); font-weight: 600; }
.gfe-slider {
  width: 100%;
  appearance: none;
  height: 4px;
  border-radius: 2px;
  background: linear-gradient(90deg, #19c37d, #F7931A, #f45b73);
  outline: none;
}
.gfe-slider::-webkit-slider-thumb {
  appearance: none;
  width: 18px; height: 18px;
  border-radius: 50%;
  background: #fff;
  border: 2px solid #F7931A;
  cursor: pointer;
  box-shadow: 0 1px 4px rgba(0,0,0,0.18);
}
.gfe-slider-marks {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: var(--sub);
  padding: 0 2px;
}
.gfe-tip {
  text-align: center;
  font-size: 11px;
  color: #C76E0A;
  cursor: pointer;
  padding: 6px;
  font-weight: 700;
}

/* 高级 总费 */
.gfe-total {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 14px;
  padding: 12px 14px;
  background: var(--soft);
  border-radius: 10px;
  font-size: 12px;
  color: var(--sub);
}
.gfe-total-val { text-align: right; }
.gfe-total-native {
  font-size: 14px;
  font-weight: 800;
  color: #C76E0A;
  font-family: 'SF Mono', Menlo, monospace;
}
.gfe-total-fiat { font-size: 11px; color: var(--sub); margin-top: 2px; }

/* 网络状态 */
.gfe-net-status {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  padding: 6px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
}
.gfe-net-dot {
  width: 6px; height: 6px;
  border-radius: 50%;
  display: inline-block;
}
.gfe-net-low {
  background: rgba(25,195,125,0.10);
  color: #19c37d;
}
.gfe-net-low .gfe-net-dot { background: #19c37d; box-shadow: 0 0 0 2px rgba(25,195,125,0.30); }
.gfe-net-mid {
  background: rgba(247, 147, 26, 0.12);
  color: #C76E0A;
}
.gfe-net-mid .gfe-net-dot { background: #F7931A; box-shadow: 0 0 0 2px rgba(247, 147, 26, 0.15); }
.gfe-net-high {
  background: rgba(244,91,115,0.10);
  color: #f45b73;
}
.gfe-net-high .gfe-net-dot { background: #f45b73; box-shadow: 0 0 0 2px rgba(244,91,115,0.30); }
.gfe-net-update {
  margin-left: auto;
  font-size: 10px;
  color: var(--sub);
  font-weight: 500;
}
</style>
