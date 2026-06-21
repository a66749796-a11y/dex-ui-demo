<template>
  <!--
    PromptSheet — 替代 window.prompt() 的输入对话框.
    - emit('submit', value) → ModalHost resolve 为输入值 (string)
    - emit('close') / 遮罩点击 / 取消按钮 → resolve null
    - 支持 placeholder / defaultValue / inputType / 必填校验 / 数值范围
  -->
  <BottomSheet
    :visible="visible"
    :title="title"
    :closable="true"
    @update:visible="(v) => { if (!v) $emit('close') }"
  >
    <div class="ps-body">
      <div v-if="message" class="ps-message">{{ message }}</div>

      <input
        ref="inputEl"
        v-model="text"
        :type="inputType"
        :placeholder="placeholder"
        :maxlength="maxLength || undefined"
        :inputmode="inputMode || undefined"
        class="ps-input"
        :class="{ 'has-error': errorText }"
        @keydown.enter="onSubmit"
      />

      <div v-if="errorText" class="ps-error">{{ errorText }}</div>
      <div v-else-if="hint" class="ps-hint">{{ hint }}</div>

      <div class="ps-actions">
        <button class="ps-btn secondary" @click="onCancel">{{ cancelText }}</button>
        <button class="ps-btn primary" :class="{ danger }" @click="onSubmit">{{ confirmText }}</button>
      </div>
    </div>
  </BottomSheet>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue'
import BottomSheet from './BottomSheet.vue'
import { haptic } from '@/utils/haptic'

const props = withDefaults(defineProps<{
  visible?: boolean
  title?: string
  message?: string
  placeholder?: string
  defaultValue?: string
  inputType?: 'text' | 'number' | 'password' | 'email' | 'url' | 'tel'
  inputMode?: 'text' | 'numeric' | 'decimal' | 'email' | 'url' | 'tel' | 'search'
  maxLength?: number
  required?: boolean
  trim?: boolean
  hint?: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
  /** 自定义校验; 返回 string 表示错误信息, null/'' 表示通过 */
  validator?: (value: string) => string | null | undefined
}>(), {
  visible: true,
  title: '',
  message: '',
  placeholder: '',
  defaultValue: '',
  inputType: 'text',
  inputMode: undefined,
  maxLength: 0,
  required: true,
  trim: true,
  hint: '',
  confirmText: '确定',
  cancelText: '取消',
  danger: false,
  validator: undefined,
})

const emit = defineEmits<{
  (e: 'submit', value: string): void
  (e: 'close'): void
}>()

const text = ref(props.defaultValue ?? '')
const errorText = ref('')
const inputEl = ref<HTMLInputElement | null>(null)

onMounted(async () => {
  await nextTick()
  // 自动聚焦 + 全选 (符合 native prompt 行为)
  inputEl.value?.focus()
  if (text.value) {
    try { inputEl.value?.select() } catch { /* ignore */ }
  }
})

const finalValue = computed(() => props.trim ? text.value.trim() : text.value)

function validate(): string | null {
  const v = finalValue.value
  if (props.required && !v) return '不能为空'
  if (props.validator) {
    const err = props.validator(v)
    if (err) return err
  }
  return null
}

function onSubmit() {
  const err = validate()
  if (err) {
    errorText.value = err
    haptic.tap()
    return
  }
  haptic.tap()
  emit('submit', finalValue.value)
}

function onCancel() {
  haptic.tap()
  emit('close')
}
</script>

<style scoped>
.ps-body { padding: 4px 0 8px; }
.ps-message {
  padding: 6px 4px 14px;
  font-size: 14px;
  color: var(--text, #111);
  line-height: 1.55;
  white-space: pre-line;
}
.ps-input {
  width: 100%;
  height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--line, #e6e8ee);
  background: var(--card, #fff);
  color: var(--text, #111);
  font-size: 15px;
  outline: none;
  transition: border-color 0.15s ease;
  box-sizing: border-box;
}
.ps-input:focus { border-color: var(--brand, #f5c518); }
.ps-input.has-error { border-color: #f45b73; }
.ps-error {
  margin-top: 6px;
  font-size: 12px;
  color: #f45b73;
  padding: 0 4px;
}
.ps-hint {
  margin-top: 6px;
  font-size: 12px;
  color: var(--sub, #8a8d96);
  padding: 0 4px;
}
.ps-actions {
  display: flex;
  gap: 10px;
  margin-top: 16px;
}
.ps-btn {
  flex: 1;
  height: 44px;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 600;
  border: none;
  cursor: pointer;
  transition: opacity 0.15s ease;
}
.ps-btn:active { opacity: 0.7; }
.ps-btn.primary {
  background: var(--color-text, #111);
  color: var(--color-bg, #fff);
}
.ps-btn.primary.danger {
  background: #f45b73;
  color: #fff;
}
.ps-btn.secondary {
  background: var(--color-soft, #f5f6f8);
  color: var(--color-text, #111);
}

:root.theme-dark .ps-input {
  background: #1a1c20;
  color: #e6e8ee;
  border-color: #2a2c33;
}
:root.theme-dark .ps-btn.secondary { background: #25272c; color: #e6e8ee; }
:root.theme-dark .ps-btn.primary { background: #f5c518; color: #000; }
</style>
