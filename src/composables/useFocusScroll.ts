// =====================================================================
// useFocusScroll — 输入框 focus 时自动滚到键盘上方可视区 (P1 )
// =====================================================================
// 问题: 长表单 (SendPage/EditProfilePage 等) 底部 input focus 后被 iOS 虚拟键盘挡,
//       用户看不到自己输的字
// 解法: 监听 document focusin, 目标是 input/textarea 时延迟 scrollIntoView({ block: 'center' })
//       - 延迟 300ms 等待键盘弹出完成 (iOS ~350ms)
//       - block: 'center' 把元素滚到屏幕中间而不是顶部或底部
//
// 使用: 在 App.vue 或需要的顶层页面 onMounted 调用一次, 全局生效
//   import { useFocusScroll } from '@/composables/useFocusScroll'
//   useFocusScroll()   // 默认配置
//   useFocusScroll({ delay: 400, block: 'center' })
// =====================================================================

import { onMounted, onUnmounted } from 'vue'

export interface FocusScrollOptions {
  /** focus 后延迟 ms 等键盘弹出 (iOS ~300-350ms), 默认 320 */
  delay?: number
  /** scrollIntoView 定位, 默认 'center' */
  block?: ScrollLogicalPosition
  /** 平滑滚动, 默认 true */
  smooth?: boolean
  /** 仅对以下 tag 生效 (默认 input/textarea) */
  tags?: string[]
  /** 是否启用 (可动态关闭) */
  enabled?: boolean
}

const FOCUSABLE_TAGS = ['INPUT', 'TEXTAREA']
const IGNORE_TYPES = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'hidden'])

function isEligibleTarget(el: EventTarget | null, tags: string[]): boolean {
  if (!el || !(el instanceof HTMLElement)) return false
  if (!tags.includes(el.tagName)) return false
  if (el instanceof HTMLInputElement && IGNORE_TYPES.has(el.type)) return false
  if (el.hasAttribute('data-no-auto-scroll')) return false
  return true
}

export function useFocusScroll(options: FocusScrollOptions = {}) {
  const delay = options.delay ?? 320
  const block = options.block ?? 'center'
  const smooth = options.smooth ?? true
  const tags = options.tags ?? FOCUSABLE_TAGS
  const enabled = () => options.enabled !== false

  let timer: number | null = null

  function onFocusIn(ev: FocusEvent) {
    if (!enabled()) return
    const target = ev.target
    if (!isEligibleTarget(target, tags)) return
    if (timer !== null) clearTimeout(timer)
    timer = window.setTimeout(() => {
      try {
        ;(target as HTMLElement).scrollIntoView({
          block,
          behavior: smooth ? 'smooth' : 'auto',
        })
      } catch { /* ignore */ }
      timer = null
    }, delay)
  }

  onMounted(() => {
    document.addEventListener('focusin', onFocusIn)
  })

  onUnmounted(() => {
    document.removeEventListener('focusin', onFocusIn)
    if (timer !== null) clearTimeout(timer)
  })
}
