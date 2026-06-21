<!--
  TokenSparkline.vue — 钱包/Portfolio 列表 通用风格 mini sparkline.

  设计:
    - 薄壳: 内部用 useTokenSparklineStore 取该 symbol 的 24h 价格 ring buffer,
      渲染交给已有的 FloorSparkline.vue (复用其 SVG 折线 + 渐变填充).
    - 单一 prop=symbol, 组件自动响应 store 更新 (priceStore tick → store 更新 →
      computed points 重算 → SVG 重绘).
    - 无 hover tooltip (列表行内不需要), 通过 :no-hover 关闭交互.
    - 涨跌色由数据自动判断 (last vs first), 与主流一致.

  Props:
    symbol: string         — 'BTC' / 'ETH' / 'SOL' / ... (与 priceStore TRACKED_COINS.symbol 对齐)
    height: number = 24    — sparkline 高度 (px), 默认 24px 适合行内显示
    width:  number | string = 56  — 宽度 (px 或 css 值), 默认 56px

  使用:
    <TokenSparkline symbol="BTC" />
    <TokenSparkline :symbol="tk.symbol" :height="20" :width="48" />
-->
<template>
  <div class="tsl-wrap" :style="wrapStyle">
    <FloorSparkline
      v-if="hasPoints"
      :points="points"
      :height="height"
      :format-value="formatValue"
    />
    <div v-else class="tsl-placeholder" :title="placeholderTitle">·····</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import FloorSparkline from './FloorSparkline.vue'
import { useTokenSparklineStore } from '@/stores/useTokenSparklineStore'
import { useFiat } from '@/utils/useFiat'

const props = withDefaults(defineProps<{
  symbol: string
  height?: number
  width?: number | string
}>(), {
  height: 24,
  width: 56,
})

const sparklineStore = useTokenSparklineStore()
const fiat = useFiat()

const points = computed(() => sparklineStore.get(props.symbol))
const hasPoints = computed(() => points.value.length >= 2)

// 不够 2 个点时显示占位 dots — 启动 < 1 min 用户能看见 "数据正在累积"
const placeholderTitle = computed(() => {
  const n = points.value.length
  if (n === 0) return '24h 价格走势 — 数据将在下次价格刷新后开始累积'
  if (n === 1) return '24h 价格走势 — 已采样 1 点, 至少需要 2 点才能绘制走势'
  return ''
})

function formatValue(v: number): string {
  // 列表行 hover 显示具体价格 (无 hover 时不会调用)
  return fiat.fromCny(v, { fractionDigits: 2 })
}

const wrapStyle = computed(() => ({
  width: typeof props.width === 'number' ? `${props.width}px` : props.width,
  height: `${props.height}px`,
}))
</script>

<style scoped>
.tsl-wrap {
  display: inline-block;
  vertical-align: middle;
  flex-shrink: 0;
}

.tsl-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  color: var(--muted, #5b6068);
  letter-spacing: 1px;
  user-select: none;
}
</style>
