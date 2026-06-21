<!--
  Switch.vue — 通用开关 (iOS 风格)

  Props:
  - modelValue: boolean — v-model 双向
  - size: 'sm' | 'md' (默认 md)
  - disabled

  使用:
    <Switch v-model="enabled" />
    <Switch v-model="dark" size="sm" />
-->
<template>
  <button
    type="button"
    role="switch"
    class="sw"
    :class="[
      `sw--${size}`,
      { 'sw--on': modelValue, 'sw--disabled': disabled },
    ]"
    :aria-checked="modelValue"
    :disabled="disabled"
    @click="onToggle"
  >
    <span class="sw-thumb"></span>
  </button>
</template>

<script setup lang="ts">
import { haptic } from '@/utils/haptic'

const props = withDefaults(defineProps<{
  modelValue: boolean
  size?: 'sm' | 'md'
  disabled?: boolean
}>(), {
  size: 'md',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'change', value: boolean): void
}>()

function onToggle() {
  if (props.disabled) return
  haptic.tap()
  const next = !props.modelValue
  emit('update:modelValue', next)
  emit('change', next)
}
</script>

<style scoped>
.sw {
  display: inline-flex;
  align-items: center;
  border: none;
  padding: 0;
  background: var(--color-line, #F5E8C6);
  border-radius: 999px;
  cursor: pointer;
  transition: background-color 0.2s;
  -webkit-tap-highlight-color: transparent;
  position: relative;
}

.sw--md {
  width: 44px;
  height: 26px;
  padding: 2px;
}

.sw--sm {
  width: 36px;
  height: 22px;
  padding: 2px;
}

.sw-thumb {
  width: 22px;
  height: 22px;
  background: #fff;
  border-radius: 50%;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.sw--sm .sw-thumb {
  width: 18px;
  height: 18px;
}

.sw--on {
  background: var(--dex-yellow, #F7931A);
}

.sw--md.sw--on .sw-thumb {
  transform: translateX(18px);
}

.sw--sm.sw--on .sw-thumb {
  transform: translateX(14px);
}

.sw--disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
