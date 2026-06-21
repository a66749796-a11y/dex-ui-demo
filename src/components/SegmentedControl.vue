<!--
  SegmentedControl.vue — 分段控件 (iOS / 通用风格滑块)
  通用 "限价/市价/计划委托" 切换条, "1m/5m/15m/1h/4h/1d" K线周期切换

  Props:
  - modelValue: 当前选中值 (任意可比较类型)
  - options: { value, label }[] | string[] — 选项数组
  - size: 'sm' | 'md' (默认 md)
  - disabled

  使用:
    <SegmentedControl
      v-model="orderType"
      :options="[{value:'limit',label:'限价'},{value:'market',label:'市价'}]"
    />

    <SegmentedControl v-model="period" :options="['1m','5m','15m','1h','4h','1d']" size="sm" />
-->
<template>
  <div class="seg" :class="[`seg--${size}`, { 'seg--disabled': disabled }]">
    <div
      class="seg-indicator"
      :style="{
        left: indicatorLeft,
        width: `calc(${100 / normalized.length}% - 4px)`,
      }"
    ></div>
    <button
      v-for="(opt, idx) in normalized"
      :key="String(opt.value)"
      type="button"
      class="seg-item"
      :class="{ 'seg-item--active': isActive(opt.value) }"
      :disabled="disabled"
      @click="onSelect(opt.value)"
    >{{ opt.label }}</button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { haptic } from '@/utils/haptic'

interface Option { value: any; label: string }

const props = withDefaults(defineProps<{
  modelValue: any
  options: (string | Option)[]
  size?: 'sm' | 'md'
  disabled?: boolean
}>(), {
  size: 'md',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: any): void
  (e: 'change', value: any): void
}>()

const normalized = computed<Option[]>(() =>
  props.options.map(o =>
    typeof o === 'string' ? { value: o, label: o } : o
  )
)

const activeIndex = computed(() => {
  const idx = normalized.value.findIndex(o => o.value === props.modelValue)
  return idx < 0 ? 0 : idx
})

const indicatorLeft = computed(() => {
  const pctEach = 100 / normalized.value.length
  return `calc(${pctEach * activeIndex.value}% + 2px)`
})

function isActive(v: any) {
  return v === props.modelValue
}

function onSelect(v: any) {
  if (props.disabled) return
  if (v === props.modelValue) return
  haptic.select()
  emit('update:modelValue', v)
  emit('change', v)
}
</script>

<style scoped>
.seg {
  display: inline-flex;
  position: relative;
  background: var(--color-soft, #F5F5F5);
  border-radius: 8px;
  padding: 2px;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  width: 100%;
}

.seg--sm { height: 28px; font-size: 11px; }
.seg--md { height: 34px; font-size: 12px; }

.seg-indicator {
  position: absolute;
  top: 2px;
  bottom: 2px;
  background: var(--color-card, #fff);
  border-radius: 6px;
  box-shadow: 0 1px 3px rgba(199, 110, 10, 0.15);
  transition: left 0.22s cubic-bezier(0.32, 0.72, 0, 1);
  pointer-events: none;
}

.seg-item {
  flex: 1;
  border: none;
  background: transparent;
  font-family: inherit;
  font-weight: 600;
  color: var(--color-sub, #9C8270);
  cursor: pointer;
  position: relative;
  z-index: 1;
  transition: color 0.15s;
  padding: 0 8px;
  white-space: nowrap;
}

.seg-item--active {
  color: var(--dex-orange-dark, #C76E0A);
  font-weight: 700;
}

.seg--disabled {
  opacity: 0.4;
  pointer-events: none;
}
</style>
