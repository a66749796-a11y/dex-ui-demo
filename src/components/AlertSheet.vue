<template>
  <!--
    轻量警告/确认弹窗 (替代 window.confirm / window.alert).
    - mode: 'alert' 只显示 OK 按钮; 'confirm' 显示取消+确定两按钮
    - danger: 确定按钮用红色 (用于破坏性操作, 如撤单/解除保护)
    - emit('confirm') → ModalHost resolve true; close/遮罩点击 → resolve null (取消)
  -->
  <BottomSheet
    :visible="visible"
    :title="title"
    :closable="true"
    @update:visible="(v) => { if (!v) $emit('close') }"
  >
    <div class="as-body">
      <div v-if="message" class="as-message">{{ message }}</div>
      <slot />
      <div class="as-actions">
        <button
          v-if="mode === 'confirm'"
          class="as-btn secondary"
          @click="onCancel"
        >{{ cancelText }}</button>
        <button
          class="as-btn primary"
          :class="{ danger }"
          @click="onConfirm"
        >{{ confirmText }}</button>
      </div>
    </div>
  </BottomSheet>
</template>

<script setup lang="ts">
import BottomSheet from './BottomSheet.vue'
import { haptic } from '@/utils/haptic'

withDefaults(defineProps<{
  visible?: boolean
  title?: string
  message?: string
  mode?: 'alert' | 'confirm'
  confirmText?: string
  cancelText?: string
  danger?: boolean
}>(), {
  visible: true,
  title: '',
  message: '',
  mode: 'confirm',
  confirmText: '确定',
  cancelText: '取消',
  danger: false,
})

const emit = defineEmits<{
  (e: 'confirm'): void
  (e: 'close'): void
}>()

function onConfirm() {
  haptic.tap()
  emit('confirm')
}

function onCancel() {
  haptic.tap()
  emit('close')
}
</script>

<style scoped>
.as-body { padding: 4px 0 8px; }
.as-message {
  padding: 8px 4px 18px;
  font-size: 14px;
  color: var(--text, #111);
  line-height: 1.55;
  white-space: pre-line;
  text-align: center;
}
.as-actions {
  display: flex;
  gap: 10px;
  margin-top: 4px;
}
.as-btn {
  flex: 1;
  height: 44px;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 600;
  border: none;
  cursor: pointer;
  transition: opacity 0.15s ease;
}
.as-btn:active { opacity: 0.7; }
.as-btn.primary {
  background: var(--color-text, #111);
  color: var(--color-bg, #fff);
}
.as-btn.primary.danger {
  background: #f45b73;
  color: #fff;
}
.as-btn.secondary {
  background: var(--color-soft, #f5f6f8);
  color: var(--color-text, #111);
}

/* 暗黑 */
:root.theme-dark .as-message { color: #e6e8ee; }
:root.theme-dark .as-btn.secondary { background: #25272c; color: #e6e8ee; }
:root.theme-dark .as-btn.primary { background: #f5c518; color: #000; }
</style>
