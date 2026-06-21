// =====================================================================
// clipboard.ts — 统一复制封装 (toast 反馈 + haptic)
// =====================================================================
// 替代各页面散写的 navigator.clipboard.writeText / document.execCommand
//
// 使用:
//   import { copy } from '@/utils/clipboard'
//   await copy(addr)                   // 默认 toast: "已复制 ✓"
//   await copy(addr, '地址已复制')     // 自定义文案
//   await copy(addr, null)             // 不弹 toast
// =====================================================================

import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'

const DEFAULT_TOAST = '已复制 ✓'

export async function copy(text: string, toastMessage: string | null = DEFAULT_TOAST): Promise<boolean> {
  if (!text) return false
  let ok = false
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      ok = true
    } else {
      // 兜底: 旧浏览器 / 非 https
      ok = legacyCopy(text)
    }
  } catch {
    ok = legacyCopy(text)
  }

  if (ok) {
    haptic.select()
    if (toastMessage) toast.success(toastMessage, 1800)
  } else {
    toast.error('复制失败', 2400)
  }
  return ok
}

function legacyCopy(text: string): boolean {
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.left = '-9999px'
    textarea.style.top = '0'
    textarea.setAttribute('readonly', '')
    document.body.appendChild(textarea)
    textarea.select()
    textarea.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}
