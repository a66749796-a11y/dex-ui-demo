<template>
  <!-- 通用风格三步确认底部弹窗:  预览 → 确认 → 结果 -->
  <BottomSheet
    :visible="visible"
    :title="currentTitle"
    :closable="step !== 'loading'"
    @update:visible="$emit('update:visible', $event)"
    @close="onClose"
  >
    <!-- Step 1: 预览 -->
    <div v-if="step === 'preview'" class="cs-body">
      <slot name="preview" />
      <div class="cs-summary" v-if="summaryItems.length">
        <div class="cs-row" v-for="item in summaryItems" :key="item.label">
          <span class="cs-label">{{ item.label }}</span>
          <span class="cs-value" :class="item.class">{{ item.value }}</span>
        </div>
      </div>
      <div class="cs-tip" v-if="tip">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
        {{ tip }}
      </div>
      <button class="cs-btn primary" @click="onConfirm">{{ confirmText }}</button>
      <button class="cs-btn secondary" @click="close">取消</button>
    </div>

    <!-- Step 2: 执行中 -->
    <div v-else-if="step === 'loading'" class="cs-body cs-center">
      <div class="cs-spinner"></div>
      <div class="cs-loading-text">{{ loadingText }}</div>
    </div>

    <!-- Step 3: 结果 -->
    <div v-else-if="step === 'success'" class="cs-body cs-center">
      <div class="cs-result-icon success">
        <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="#19C37D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
      </div>
      <div class="cs-result-title">{{ successTitle }}</div>
      <div class="cs-result-sub" v-if="successSub">{{ successSub }}</div>
      <slot name="success-extra" />
      <button class="cs-btn primary" @click="close">完成</button>
    </div>

    <div v-else-if="step === 'error'" class="cs-body cs-center">
      <div class="cs-result-icon error">
        <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="#f45b73" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
      </div>
      <div class="cs-result-title">{{ errorTitle || '操作失败' }}</div>
      <!-- 修复 (Bug 307): 修复 internalError 死代码 (原仅显示 props.errorMessage),
        让 onExecute 抛出错误能给用户看. 已经 sanitize 防 dapp 注入 unicode. -->
      <div class="cs-result-sub" v-if="displayError">{{ displayError }}</div>
      <button class="cs-btn primary" @click="onRetry">重试</button>
      <button class="cs-btn secondary" @click="close">关闭</button>
    </div>
  </BottomSheet>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import BottomSheet from './BottomSheet.vue'

export interface SummaryItem {
  label: string
  value: string
  class?: string
}

const props = withDefaults(defineProps<{
  visible: boolean
  title?: string
  confirmText?: string
  loadingText?: string
  successTitle?: string
  successSub?: string
  errorTitle?: string
  errorMessage?: string
  tip?: string
  summaryItems?: SummaryItem[]
  onExecute: () => Promise<void>
}>(), {
  title: '确认操作',
  confirmText: '确认',
  loadingText: '处理中...',
  successTitle: '操作成功',
  summaryItems: () => [],
})

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'close'): void
  (e: 'done'): void
}>()

type Step = 'preview' | 'loading' | 'success' | 'error'
const step = ref<Step>('preview')
const internalError = ref('')

// 修复 (Bug 307): 错误消息 sanitize, 防上游 onExecute 抛 attacker 控制的 error.message
//   含 RTL/zero-width unicode 钓鱼字符.
const HIDDEN_UNICODE_RE = /[\u202A-\u202E\u2066-\u2069\u200B-\u200F\u061C\u00AD\u0000-\u001F\u007F]/g
const displayError = computed(() => {
  const raw = props.errorMessage || internalError.value || ''
  if (typeof raw !== 'string') return ''
  return raw.replace(HIDDEN_UNICODE_RE, '').slice(0, 300)
})

// : 同步 mutex 防双击 — Vue ref 赋值是同步的, 但 DOM/UI 重渲染要等下一帧;
// 中间窗口用户连点(尤其移动端长按)可能触发多次 onExecute, 导致钱包**重复扣款**.
// 用普通 let (非 ref) 因为不需要 reactive, 仅做并发互斥.
let executing = false

const currentTitle = computed(() => {
  if (step.value === 'loading') return props.loadingText
  if (step.value === 'success') return ''
  if (step.value === 'error') return ''
  return props.title
})

async function onConfirm() {
  if (executing) return  // 双击 / 长按保护
  executing = true
  step.value = 'loading'
  try {
    await props.onExecute()
    step.value = 'success'
    emit('done')
  } catch (err: any) {
    internalError.value = err?.message || String(err)
    step.value = 'error'
  } finally {
    executing = false
  }
}

function onRetry() {
  step.value = 'preview'
}

function close() {
  step.value = 'preview'
  internalError.value = ''
  emit('update:visible', false)
  emit('close')
}

function onClose() {
  step.value = 'preview'
  internalError.value = ''
}
</script>

<style scoped>
.cs-body { padding: 4px 0 8px; }
.cs-center { display: flex; flex-direction: column; align-items: center; padding: 20px 0 8px; }

.cs-summary {
  background: #F5F5F5; border-radius: 12px; padding: 12px 14px; margin: 12px 0;
}
.cs-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 6px 0; font-size: 13px;
}
.cs-label { color: #707A8A; }
.cs-value { color: #111; font-weight: 600; }
.cs-value.green { color: #19C37D; }
.cs-value.red { color: #f45b73; }
.cs-value.bold { font-weight: 800; font-size: 14px; }

.cs-tip {
  display: flex; align-items: center; gap: 6px;
  font-size: 12px; color: #707A8A; padding: 0 0 12px;
}

.cs-btn {
  width: 100%; padding: 14px; border: none; border-radius: 12px;
  font-size: 15px; font-weight: 700; cursor: pointer; margin-top: 8px;
}
.cs-btn.primary { background: #F7931A; color: #fff; }
.cs-btn.primary:active { background: #1858d9; }
.cs-btn.secondary { background: #f2f3f5; color: #666; }
.cs-btn.secondary:active { background: #e8e9eb; }

.cs-spinner {
  width: 36px; height: 36px; border: 3px solid #e8e9eb;
  border-top-color: #F7931A; border-radius: 50%;
  animation: cs-spin .7s linear infinite; margin-bottom: 12px;
}
@keyframes cs-spin { to { transform: rotate(360deg); } }
.cs-loading-text { font-size: 14px; color: #707A8A; }

.cs-result-icon { margin-bottom: 12px; }
.cs-result-title { font-size: 17px; font-weight: 700; color: #111; margin-bottom: 4px; }
.cs-result-sub { font-size: 13px; color: #707A8A; margin-bottom: 8px; text-align: center; }

@media (prefers-color-scheme: dark) {
  .cs-summary { background: #2a2a2e; }
  .cs-value { color: #eee; }
  .cs-result-title { color: #eee; }
  .cs-btn.secondary { background: #2c2c2e; color: #aaa; }
}
</style>
