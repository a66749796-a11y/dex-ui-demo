<!--
  PriceText.vue — 价格主数+尾灰 视觉权重分割
  通用 行情价格小数尾巴灰色处理

  Props:
  - value: number
  - sigDigits: 主数有效位数 (默认 5, 从第一个非零开始)
  - prefix / suffix: 前后缀

  使用:
    <PriceText :value="0.00012345" />     → "0.00012"(主) + "345"(灰)
    <PriceText :value="34521.6789" />     → "34,521.67"(主) + "89"(灰)
-->
<template>
  <span class="price-text">
    <span v-if="prefix" class="price-prefix">{{ prefix }}</span>
    <span class="price-head">{{ split.head }}</span>
    <span v-if="split.tail" class="price-tail">{{ split.tail }}</span>
    <span v-if="suffix" class="price-suffix">{{ suffix }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { splitPriceText } from '@/utils/numberFormat'

const props = withDefaults(defineProps<{
  value: number
  sigDigits?: number
  prefix?: string
  suffix?: string
}>(), {
  sigDigits: 5,
  prefix: '',
  suffix: '',
})

const split = computed(() => splitPriceText(props.value, props.sigDigits))
</script>

<style scoped>
.price-text {
  display: inline-flex;
  align-items: baseline;
  font-variant-numeric: tabular-nums;
  font-family: 'SF Mono', 'Menlo', 'Monaco', monospace;
}

.price-prefix,
.price-suffix {
  color: var(--color-sub, #9C8270);
  font-weight: 500;
  margin: 0 1px;
}

.price-head {
  color: var(--color-text, #1A1410);
  font-weight: 700;
}

.price-tail {
  color: var(--color-sub, #9C8270);
  font-weight: 500;
}
</style>
