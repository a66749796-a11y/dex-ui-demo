<template>
  <!--
    全局 Modal/Sheet 容器 ()
    - 监听 useModalStore 的 stack
    - 每个 entry 渲染对应组件, 监听通用事件 (close / confirm / scan / select / decoded / submit)
    - z-index 由后挂的天然在上 (modal-host 内部不再加 z-index)
  -->
  <teleport to="body">
    <div v-if="modalStore.stack.length > 0" class="modal-host">
      <component
        v-for="entry in modalStore.stack"
        :key="entry.id"
        :is="entry.component"
        v-bind="bindProps(entry)"
        @close="onClose(entry)"
        @confirm="(val: any) => onResult(entry, val ?? true)"
        @scan="(val: any) => onResult(entry, val)"
        @select="(val: any) => onResult(entry, val)"
        @decoded="(val: any) => onResult(entry, val)"
        @submit="(val: any) => onResult(entry, val)"
        @update:visible="(v: boolean) => { if (!v) onClose(entry) }"
        @update:open="(v: boolean) => { if (!v) onClose(entry) }"
      />
    </div>
  </teleport>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue'
import { useModalStore, type ModalEntry } from '@/stores/useModalStore'

const modalStore = useModalStore()

// : Escape 键关闭最顶 Modal (a11y + 桌面 UX).
// 只在 stack 非空时监听, 避免空绑.
function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && modalStore.stack.length > 0) {
    e.stopPropagation()
    modalStore.closeTop(null)
  }
}
onMounted(() => document.addEventListener('keydown', onKeydown))
onUnmounted(() => document.removeEventListener('keydown', onKeydown))

// : stack 非空时锁 body 滚动 (防背景滚穿), stack 空时恢复
// 同时保存 / 恢复 focus (a11y WCAG 2.4.3) — Modal 关闭后回到打开前的元素
let lastFocusedBeforeOpen: HTMLElement | null = null
watch(() => modalStore.stack.length, (n, prev) => {
  if (n > 0 && prev === 0) {
    document.body.style.overflow = 'hidden'
    // 记录打开前的 focus 元素 (通常是触发 modal 的 button)
    lastFocusedBeforeOpen = (document.activeElement as HTMLElement | null)
  } else if (n === 0 && prev > 0) {
    document.body.style.overflow = ''
    // 恢复 focus. 用 setTimeout 避开 Vue nextTick 内的 DOM 清理
    setTimeout(() => {
      try { lastFocusedBeforeOpen?.focus?.() } catch { /* 元素可能已 unmount */ }
      lastFocusedBeforeOpen = null
    }, 0)
  }
})

// 大部分 Sheet 组件接受 `:open="boolean"` 控制可见. 在 modal stack 里, entry 存在即应显示,
// 因此自动给所有透传 props 注入 `open: true` (除非外部已显式传 false)
function bindProps(entry: ModalEntry): Record<string, any> {
  // 同时注入 open + visible, 兼容两种协议:
  //   - QrScanSheet, ChainSwitchSheet, ConfirmSheet... 用 :open
  //   - LanguagePickerSheet, BottomSheet 基类... 用 :visible (v-model)
  return { open: true, visible: true, ...entry.props }
}

function onClose(entry: ModalEntry): void {
  modalStore.close(entry.id, null)
}

function onResult(entry: ModalEntry, value: any): void {
  modalStore.close(entry.id, value)
}
</script>

<style scoped>
/* 容器自身不占布局 (子 Sheet 各自决定遮罩/定位) */
.modal-host {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 9000; /* 高于普通页面但低于 LockScreen (z-index ~10000) */
}
.modal-host > * {
  pointer-events: auto;
}
</style>
