<template>
  <!-- 底部弹起的自定义数字键盘. 不调起系统软键盘, 避免遮挡盘口/滑杆/确认按钮.
       v-model:value 双向绑定字符串数值, @close 由调用方控制 visible. -->
  <Teleport to="body">
    <transition name="kp-fade">
      <div v-if="visible" class="kp-mask" @click.self="emit('close')"></div>
    </transition>
    <transition name="kp-slide">
      <div v-if="visible" class="kp-panel" @touchmove.prevent>
        <div class="kp-header">
          <span class="kp-title">{{ title }}</span>
          <button class="kp-done" @click="emit('close')">完成</button>
        </div>
        <div class="kp-grid">
          <button v-for="key in keys" :key="key.label"
                  class="kp-btn"
                  :class="{ 'kp-btn--util': key.util }"
                  @pointerdown.prevent="press(key)">
            <span v-if="key.icon === 'backspace'">⌫</span>
            <span v-else>{{ key.label }}</span>
          </button>
        </div>
      </div>
    </transition>
  </Teleport>
</template>

<script setup lang="ts">
// 通用数字键盘. 支持小数位限制, 一次连续 backspace, 长按删除.
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  visible: boolean
  value: string
  /** 标题: 上方显示当前编辑的字段名 */
  title?: string
  /** 最大小数位; 默认 8 (DEMO/BTC 类) */
  maxDecimals?: number
  /** 最大整数位; 默认 12 */
  maxIntegers?: number
}>(), {
  title: '',
  maxDecimals: 8,
  maxIntegers: 12,
})

const emit = defineEmits<{
  (e: 'update:value', v: string): void
  (e: 'close'): void
}>()

interface Key { label: string; util?: boolean; icon?: 'backspace' }
const keys = computed<Key[]>(() => [
  { label: '1' }, { label: '2' }, { label: '3' },
  { label: '4' }, { label: '5' }, { label: '6' },
  { label: '7' }, { label: '8' }, { label: '9' },
  { label: '.', util: true }, { label: '0' },
  { label: '⌫', icon: 'backspace', util: true },
])

function press(k: Key) {
  // 触感: 轻微震动 (浏览器支持时), 不阻塞.
  if ('vibrate' in navigator) try { navigator.vibrate?.(8) } catch {}

  let v = props.value || ''
  if (k.icon === 'backspace') {
    v = v.slice(0, -1)
  } else if (k.label === '.') {
    if (v.includes('.')) return
    if (v === '') v = '0.'
    else v = v + '.'
  } else {
    // 普通数字
    if (v === '0' && k.label !== '0') v = k.label // 顶替前导 0
    else if (v === '0' && k.label === '0') return // 连续多 0 无意义
    else v = v + k.label
  }

  // 校验小数/整数位长度
  const [intPart, decPart = ''] = v.split('.')
  if (intPart.length > props.maxIntegers) return
  if (decPart.length > props.maxDecimals) return

  emit('update:value', v)
}
</script>

<style scoped>
.kp-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.35);
  z-index: 9000;
}
.kp-panel {
  position: fixed; left: 0; right: 0; bottom: 0;
  z-index: 9001;
  background: #1f1f23;
  border-top-left-radius: 14px;
  border-top-right-radius: 14px;
  padding: 10px 8px calc(env(safe-area-inset-bottom, 0) + 10px) 8px;
  box-shadow: 0 -8px 24px rgba(0, 0, 0, 0.45);
  user-select: none;
}
.kp-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 4px 12px 10px 12px;
  color: #c8c9cd;
  font-size: 13px;
}
.kp-done {
  background: transparent;
  color: #f7931a;
  border: none;
  font-size: 14px;
  font-weight: 700;
  padding: 4px 8px;
}
.kp-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.kp-btn {
  height: 48px;
  border-radius: 10px;
  background: #2c2c31;
  color: #fff;
  font-size: 22px;
  font-weight: 600;
  border: none;
  transition: transform .06s ease, background .12s ease;
}
.kp-btn:active { background: #3a3a40; transform: scale(0.97); }
.kp-btn--util { background: #3a3a40; color: #f7931a; font-size: 18px; }

.kp-fade-enter-from, .kp-fade-leave-to { opacity: 0; }
.kp-fade-enter-active, .kp-fade-leave-active { transition: opacity .18s ease; }

.kp-slide-enter-from, .kp-slide-leave-to { transform: translateY(100%); }
.kp-slide-enter-active, .kp-slide-leave-active { transition: transform .22s ease; }
</style>
