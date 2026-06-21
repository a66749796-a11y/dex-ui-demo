// =====================================================================
// 全局 Modal/Sheet Stack ()
// =====================================================================
// 解决问题:
// - Sheet 组件在多个页面重复 import (e.g. QrScanSheet 出现 8 次)
// - 每页都要管理 ref<boolean> open 状态
// - Sheet 之间无法叠加/串联调用
//
// 设计:
// - 维护 modal stack (LIFO), 任何页面 useModal().open(Component) 推入
// - ModalHost.vue 监听 stack, 渲染所有项 (z-index 自动叠加)
// - open() 返回 Promise<T | null>, 关闭时 resolve
//   - 用户取消/点遮罩 → resolve(null)
//   - 内部 emit('confirm', value) / emit('scan', value) → resolve(value)
//
// 使用示例:
//   const modal = useModal()
//   const text = await modal.open(QrScanSheet, { title: '扫码' })
//   if (text) doSomething(text)
// =====================================================================

import { defineStore } from 'pinia'
import { ref, markRaw, type Component } from 'vue'

export interface ModalEntry {
  /** 唯一 ID (内部生成) */
  id: string
  /** 要渲染的 Sheet/Modal 组件 (markRaw 处理) */
  component: Component
  /** 透传给组件的 props */
  props: Record<string, any>
  /** Promise 的 resolve, 关闭时调用 */
  resolve: (value: any) => void
}

let _modalIdCounter = 0
function genModalId(): string {
  return `modal-${++_modalIdCounter}-${Date.now()}`
}

export const useModalStore = defineStore('modal', () => {
  /** 当前打开的 modal 栈 (从底到顶) */
  const stack = ref<ModalEntry[]>([])

  /**
   * 打开一个 Modal/Sheet, 返回 Promise.
   * - 用户关闭 → resolve(null)
   * - 内部 confirm/scan/select → resolve(value)
   */
  function open<T = any>(
    component: Component,
    props: Record<string, any> = {},
  ): Promise<T | null> {
    return new Promise<T | null>((resolve) => {
      const entry: ModalEntry = {
        id: genModalId(),
        component: markRaw(component),
        props,
        resolve: resolve as (value: any) => void,
      }
      stack.value.push(entry)
    })
  }

  /** 关闭指定 id 的 modal, 携带返回值 */
  function close(id: string, value: any = null): void {
    const idx = stack.value.findIndex((m) => m.id === id)
    if (idx < 0) return
    const entry = stack.value[idx]
    entry.resolve(value)
    stack.value.splice(idx, 1)
  }

  /** 关闭最顶层 modal (e.g. ESC / 返回键) */
  function closeTop(value: any = null): boolean {
    const top = stack.value[stack.value.length - 1]
    if (!top) return false
    close(top.id, value)
    return true
  }

  /** 全部关闭 (e.g. 路由切换时清栈) */
  function closeAll(): void {
    while (stack.value.length > 0) {
      closeTop(null)
    }
  }

  return { stack, open, close, closeTop, closeAll }
})
