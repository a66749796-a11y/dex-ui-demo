// 全局 toast 通知 store.
//
// 用法:
//   import { toast } from '@/stores/useToastStore'
//   toast.error('下单失败')
//   toast.success('订单已提交')
//
// 同时支持 setup script 内 useToastStore() 拿响应式 items.

import { defineStore } from 'pinia'
import { ref } from 'vue'

export type ToastKind = 'info' | 'success' | 'warn' | 'error'
export interface ToastAction {
  /** 按钮文字, 例如 "撤销" / "查看" / "重试" */
  label: string
  /** 点击后执行 (执行后自动关闭 toast) */
  fn: () => void
}
export interface ToastItem {
  id: number
  kind: ToastKind
  message: string
  /** Snackbar 风格 action 按钮 */
  action?: ToastAction
}

let nextId = 1
const DEFAULT_TIMEOUT_MS = 3500

export const useToastStore = defineStore('toast', () => {
  const items = ref<ToastItem[]>([])

  function push(
    kind: ToastKind,
    message: string,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    action?: ToastAction,
  ): number {
    const id = nextId++
    items.value.push({ id, kind, message, action })
    if (timeoutMs > 0) {
      setTimeout(() => dismiss(id), timeoutMs)
    }
    return id
  }
  function dismiss(id: number) {
    items.value = items.value.filter(t => t.id !== id)
  }
  /** 触发 action 并关闭 toast */
  function triggerAction(id: number) {
    const item = items.value.find(t => t.id === id)
    if (item?.action) {
      try { item.action.fn() } catch (e) { console.warn('[toast] action failed', e) }
    }
    dismiss(id)
  }
  function clear() { items.value = [] }

  return { items, push, dismiss, triggerAction, clear }
})

// 便捷出口: 不需要在 component setup 里也能 toast.error('x').
// 第一次调用会触发 store 注册, 必须在 createPinia() 已挂载到 app 之后才安全用.
export const toast = {
  info(msg: string, t?: number)    { return useToastStore().push('info', msg, t) },
  success(msg: string, t?: number) { return useToastStore().push('success', msg, t) },
  warn(msg: string, t?: number)    { return useToastStore().push('warn', msg, t) },
  error(msg: string, t?: number)   { return useToastStore().push('error', msg, t) },
  /**
   * Snackbar 风格 toast — 带可点击 action (撤销/查看/重试)
   *   toast.snack('已删除', { label: '撤销', fn: () => undo() })
   *   toast.snack('网络错误', { label: '重试', fn: () => retry() }, 'error', 5000)
   */
  snack(
    msg: string,
    action: ToastAction,
    kind: ToastKind = 'info',
    timeoutMs = 5000,
  ) { return useToastStore().push(kind, msg, timeoutMs, action) },
}
