// =====================================================================
// useLongPress — 长按触发 (.3)
// =====================================================================
// 对任意元素绑长按手势, 触发 callback. 区别于 native :longpress (不存在),
// 也避开 oncontextmenu 默认菜单 (我们要弹自己的 ContextMenu).
//
// 触发条件 (按移动端通常做法):
//   - 按下不动 ≥ duration (默认 500ms)
//   - 按下期间手指/光标位移 < tolerance (默认 8px) — 防误触, 滚动列表时不触发
//   - 触发后 haptic.medium() 反馈, 阻止后续 tap (除非用户主动取消)
//
// 使用:
//   <div ref="rowRef">...</div>
//   const rowRef = ref<HTMLElement | null>(null)
//   useLongPress(rowRef, (ev) => {
//     openContextMenu({ x: ev.clientX, y: ev.clientY, items: [...] })
//   })
// =====================================================================

import { type Ref, onMounted, onUnmounted, watch } from 'vue'
import { haptic } from '@/utils/haptic'

export interface LongPressOptions {
  /** 触发时长 ms, 默认 500 */
  duration?: number
  /** 容差像素, 超过则取消 (用于区分滚动), 默认 8 */
  tolerance?: number
  /** 是否阻止默认 contextmenu (右键菜单), 默认 true */
  preventContextmenu?: boolean
}

export interface LongPressEventDetail {
  clientX: number
  clientY: number
  /** 原始 PointerEvent / TouchEvent */
  origin: Event
}

export function useLongPress(
  target: Ref<HTMLElement | null> | HTMLElement,
  callback: (detail: LongPressEventDetail) => void,
  options: LongPressOptions = {},
) {
  const duration = options.duration ?? 500
  const tolerance = options.tolerance ?? 8
  const preventContextmenu = options.preventContextmenu ?? true

  let timer: number | null = null
  let startX = 0
  let startY = 0
  let triggered = false
  let attachedEl: HTMLElement | null = null

  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  function onPointerDown(ev: PointerEvent | TouchEvent) {
    triggered = false
    let cx = 0, cy = 0
    if ('touches' in ev) {
      const t = ev.touches[0]
      cx = t?.clientX ?? 0
      cy = t?.clientY ?? 0
    } else {
      cx = ev.clientX
      cy = ev.clientY
    }
    startX = cx
    startY = cy
    clearTimer()
    timer = window.setTimeout(() => {
      triggered = true
      haptic.medium()
      callback({ clientX: startX, clientY: startY, origin: ev })
    }, duration)
  }

  function onPointerMove(ev: PointerEvent | TouchEvent) {
    if (timer === null) return
    let cx = 0, cy = 0
    if ('touches' in ev) {
      const t = ev.touches[0]
      cx = t?.clientX ?? 0
      cy = t?.clientY ?? 0
    } else {
      cx = ev.clientX
      cy = ev.clientY
    }
    if (Math.abs(cx - startX) > tolerance || Math.abs(cy - startY) > tolerance) {
      clearTimer()
    }
  }

  function onPointerUp(_ev: PointerEvent | TouchEvent) {
    clearTimer()
  }

  function onContextMenu(ev: MouseEvent) {
    if (preventContextmenu && triggered) ev.preventDefault()
  }

  function attach(el: HTMLElement) {
    el.addEventListener('pointerdown', onPointerDown as any, { passive: true })
    el.addEventListener('pointermove', onPointerMove as any, { passive: true })
    el.addEventListener('pointerup', onPointerUp as any, { passive: true })
    el.addEventListener('pointercancel', onPointerUp as any, { passive: true })
    el.addEventListener('pointerleave', onPointerUp as any, { passive: true })
    el.addEventListener('contextmenu', onContextMenu)
    attachedEl = el
  }

  function detach() {
    if (!attachedEl) return
    attachedEl.removeEventListener('pointerdown', onPointerDown as any)
    attachedEl.removeEventListener('pointermove', onPointerMove as any)
    attachedEl.removeEventListener('pointerup', onPointerUp as any)
    attachedEl.removeEventListener('pointercancel', onPointerUp as any)
    attachedEl.removeEventListener('pointerleave', onPointerUp as any)
    attachedEl.removeEventListener('contextmenu', onContextMenu)
    attachedEl = null
  }

  onMounted(() => {
    if (target instanceof HTMLElement) {
      attach(target)
    } else {
      // ref<HTMLElement | null>
      if (target.value) attach(target.value)
      // 监听 ref 变化 (元素后置渲染)
      watch(target, (el) => {
        detach()
        if (el) attach(el)
      })
    }
  })

  onUnmounted(() => {
    detach()
    clearTimer()
  })

  return { detach }
}
