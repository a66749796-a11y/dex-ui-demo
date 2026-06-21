// =====================================================================
// useModal — 全局 Modal/Sheet 调用门面
// =====================================================================
// 一行代码打开任意 Sheet, await 拿结果. 替代各页面 ref<boolean> 状态.
//
// 使用示例:
//
//   import { useModal } from '@/composables/useModal'
//   import QrScanSheet from '@/components/QrScanSheet.vue'
//
//   async function onScanClick() {
//     const text = await modal.open<string>(QrScanSheet, { title: '扫描地址' })
//     if (text) doSomething(text)
//   }
//
// 也可用快捷方法:
//   const text = await modal.scanQr({ title: '扫描地址' })
//   await modal.pickLanguage()
//   const ok = await modal.confirm({ title: '删除?', message: '...' })
// =====================================================================

import type { Component } from 'vue'
import { useModalStore } from '@/stores/useModalStore'

// === 异步导入高频 Sheet (避免循环依赖, 也节省首屏 chunk) ===
const QrScanSheetLazy = () => import('@/components/QrScanSheet.vue')
const LanguagePickerSheetLazy = () => import('@/components/LanguagePickerSheet.vue')
const ConfirmSheetLazy = () => import('@/components/ConfirmSheet.vue')
const ChainSwitchSheetLazy = () => import('@/components/ChainSwitchSheet.vue')
const AlertSheetLazy = () => import('@/components/AlertSheet.vue')
const PromptSheetLazy = () => import('@/components/PromptSheet.vue')

// 解析异步 component 工厂为真实组件 (Vue 3 已原生支持 async component, 无需手动)
async function loadComponent(factory: () => Promise<{ default: Component }>): Promise<Component> {
  const m = await factory()
  return m.default
}

export function useModal() {
  const store = useModalStore()

  /**
   * 通用 open: 直接传组件实例.
   * @returns Promise<T | null>: null = 用户取消, 否则为 Sheet 内部 emit 的值
   */
  function open<T = any>(
    component: Component,
    props: Record<string, any> = {},
  ): Promise<T | null> {
    return store.open<T>(component, props)
  }

  /**
   * 关闭最顶层 (适合 ESC / 返回键全局监听).
   * 已经空 stack 时返回 false.
   */
  function closeTop(value: any = null): boolean {
    return store.closeTop(value)
  }

  // === 高频 Sheet 快捷方法 ===

  /**
   * 扫描二维码. 返回扫到的字符串 (或 null 表示取消).
   * @param props QrScanSheet 的 props (title/description/pastePlaceholder)
   */
  async function scanQr(props?: {
    title?: string
    description?: string
    pastePlaceholder?: string
  }): Promise<string | null> {
    const Comp = await loadComponent(QrScanSheetLazy)
    return open<string>(Comp, props ?? {})
  }

  /**
   * 打开语言选择 Sheet. 返回选中的 locale 或 null.
   */
  async function pickLanguage(): Promise<string | null> {
    const Comp = await loadComponent(LanguagePickerSheetLazy)
    return open<string>(Comp, {})
  }

  /**
   * 通用确认对话框. 返回用户是否点击了"确定" (true / false).
   */
  async function confirm(props: {
    title?: string
    message?: string
    confirmText?: string
    cancelText?: string
    danger?: boolean
  }): Promise<boolean> {
    const Comp = await loadComponent(ConfirmSheetLazy)
    const result = await open(Comp, props)
    return result === true || result !== null
  }

  /**
   * 链选择 (BTC/EVM/SOL/TRON/...). 不返回值 (内部直接调用 chainStore).
   */
  async function pickChain(): Promise<void> {
    const Comp = await loadComponent(ChainSwitchSheetLazy)
    await open(Comp, {})
  }

  /**
   * 轻量信息提示框 (替代 window.alert). 只有一个"知道了"按钮.
   */
  async function alert(props: {
    title?: string
    message: string
    buttonText?: string
  }): Promise<void> {
    const Comp = await loadComponent(AlertSheetLazy)
    await open(Comp, {
      title: props.title ?? '提示',
      message: props.message,
      mode: 'alert',
      confirmText: props.buttonText ?? '知道了',
    })
  }

  /**
   * 轻量 y/n 确认框 (替代 window.confirm). 返回 true/false.
   * 与 `confirm()` 的区别: 不走三步 preview/loading/result, 单步 y/n.
   */
  async function confirmSimple(props: {
    title?: string
    message: string
    confirmText?: string
    cancelText?: string
    danger?: boolean
  }): Promise<boolean> {
    const Comp = await loadComponent(AlertSheetLazy)
    const result = await open<boolean>(Comp, {
      title: props.title ?? '确认',
      message: props.message,
      mode: 'confirm',
      confirmText: props.confirmText ?? '确定',
      cancelText: props.cancelText ?? '取消',
      danger: props.danger ?? false,
    })
    return result === true
  }

  /**
   * 文本输入对话框 (替代 window.prompt). 返回字符串或 null (取消).
   * 支持必填/校验/数值/密码等. 自动聚焦 + 全选 default value.
   */
  async function prompt(props: {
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
    validator?: (value: string) => string | null | undefined
  }): Promise<string | null> {
    const Comp = await loadComponent(PromptSheetLazy)
    return open<string>(Comp, props ?? {})
  }

  return {
    open,
    closeTop,
    closeAll: () => store.closeAll(),
    // 快捷方法
    scanQr,
    pickLanguage,
    confirm,
    confirmSimple,
    alert,
    prompt,
    pickChain,
  }
}
