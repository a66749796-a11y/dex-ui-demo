<!--
  QuickPriceButtons.vue — 快速选价按钮 (P75 阶段 1+2)

  演示实现 (参照通用的快速选价交互), 采用 Vue 3 <script setup> 风格,
  使用自家 UI tokens.

  设计:
    - 3 个按钮: 最低要价 (sellDepth 最小 ask) / 中间价 (bid-ask 中点) / 最高出价 (buyDepth 最大 bid)
    - 数据由父级以 sellDepth / buyDepth (已排序的 SwapOrderSummary 数组) 注入
    - 点按钮 emit "update:price" 给父级 v-model 更新 form.price

  注意: 这里只接收 父级算好的 SwapOrderSummary 数组, 不直接走 API,
  也不引任何外部域名, 完全本地纯函数渲染.
-->
<template>
  <div class="qpb-row">
    <button
      v-for="btn in buttons"
      :key="btn.label"
      type="button"
      class="qpb-btn"
      :class="{ 'is-selected': btn.selected, 'is-disabled': btn.disabled }"
      :disabled="btn.disabled"
      @click="btn.onClick"
    >
      <span class="qpb-label">{{ btn.label }}</span>
      <span class="qpb-value mono">{{ btn.value !== undefined ? btn.value : '--' }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useT } from '@/i18n'
import type { SwapOrderSummary } from '../api/backend'

interface Props {
  price: number | string
  sellDepth: SwapOrderSummary[]   // 卖单 (按价格升序)
  buyDepth: SwapOrderSummary[]    // 买单 (按价格降序)
  // 父级传入的 priceOf — 因为 sell/buy 单的 price 计算方向不同, 这里复用父级算法.
  priceOf: (o: SwapOrderSummary) => number
}
const props = defineProps<Props>()
const emit = defineEmits<{
  (e: 'update:price', v: number): void
}>()
const { t } = useT()

const derived = computed(() => {
  const validSell = props.sellDepth.filter((d) => props.priceOf(d) > 0)
  const validBuy = props.buyDepth.filter((d) => props.priceOf(d) > 0)
  // 卖单升序: 最低 ask = 第一个
  const lowestAsk = validSell.length ? props.priceOf(validSell[0]) : undefined
  // 买单降序: 最高 bid = 第一个
  const topBid = validBuy.length ? props.priceOf(validBuy[0]) : undefined
  const mid =
    lowestAsk !== undefined && topBid !== undefined
      ? (lowestAsk + topBid) / 2
      : undefined
  const round = (v: number | undefined) =>
    v !== undefined ? Number(v.toFixed(10)) : undefined
  return {
    lowestAsk: round(lowestAsk),
    topBid: round(topBid),
    mid: round(mid),
  }
})

const buttons = computed(() => [
  {
    label: t('obMatch.bestBid'),
    value: derived.value.lowestAsk,
    onClick: () => {
      if (derived.value.lowestAsk !== undefined) emit('update:price', derived.value.lowestAsk)
    },
    selected: String(props.price) === String(derived.value.lowestAsk),
    disabled: derived.value.lowestAsk === undefined,
  },
  {
    label: t('obMatch.midPrice'),
    value: derived.value.mid,
    onClick: () => {
      if (derived.value.mid !== undefined) emit('update:price', derived.value.mid)
    },
    selected: String(props.price) === String(derived.value.mid),
    disabled: derived.value.mid === undefined,
  },
  {
    label: t('obMatch.bestAsk'),
    value: derived.value.topBid,
    onClick: () => {
      if (derived.value.topBid !== undefined) emit('update:price', derived.value.topBid)
    },
    selected: String(props.price) === String(derived.value.topBid),
    disabled: derived.value.topBid === undefined,
  },
])
</script>

<style scoped>
.qpb-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin: 6px 0 10px;
}
.qpb-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 8px 6px;
  background: var(--color-surface-2, #1f2230);
  border: 1px solid var(--color-border, #2a2e3f);
  border-radius: 8px;
  color: var(--color-text, #e6e8ef);
  font-size: 12px;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease;
}
.qpb-btn:hover:not(.is-disabled) {
  background: var(--color-surface-3, #272a3a);
  border-color: var(--color-accent, #6c63ff);
}
.qpb-btn.is-selected {
  border-color: var(--color-accent, #6c63ff);
  background: var(--color-surface-3, #272a3a);
}
.qpb-btn.is-disabled,
.qpb-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.qpb-label {
  font-weight: 500;
}
.qpb-value {
  margin-top: 2px;
  color: var(--color-text-secondary, #9ba0b3);
  font-size: 11px;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
</style>
