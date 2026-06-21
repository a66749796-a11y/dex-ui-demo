// =====================================================================
// haptic.ts — 三通道触觉反馈封装 (P1 )
// =====================================================================
// 通道优先级 (从强到弱):
//   1. iOS WKWebView  → window.webkit.messageHandlers.haptic.postMessage(level)
//      需 native 端实现 UIImpactFeedbackGenerator / UINotificationFeedbackGenerator
//   2. Capacitor      → @capacitor/haptics (打 Capacitor 包时检测加载)
//   3. Web Vibration  → navigator.vibrate (Android Chrome / Firefox / 套壳浏览器)
//
// 6 级语义对齐 iOS HIG:
//   light    — 8ms 轻震   (切 tab/翻页/普通按键)
//   medium   — 12ms       (选中/Switch toggle)
//   heavy    — 18ms       (重要确认/下单/危险操作)
//   success  — [10,40,10] (操作成功)
//   warning  — [10,80,10] (警告)
//   error    — [12,30,12,30,12] (错误)
//
// 兼容方法 tap/select/notify 保留, 内部 alias 到新语义。
// =====================================================================

type HapticLevel = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error'

const VIBRATE_PATTERN: Record<HapticLevel, number | number[]> = {
  light:   8,
  medium:  12,
  heavy:   18,
  success: [10, 40, 10],
  warning: [10, 80, 10],
  error:   [12, 30, 12, 30, 12],
}

interface CapacitorHapticsAPI {
  impact?: (opts: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }) => void | Promise<void>
  notification?: (opts: { type: 'SUCCESS' | 'WARNING' | 'ERROR' }) => void | Promise<void>
}

let _capacitorHaptics: CapacitorHapticsAPI | null = null
let _capacitorChecked = false

async function detectCapacitor(): Promise<CapacitorHapticsAPI | null> {
  if (_capacitorChecked) return _capacitorHaptics
  _capacitorChecked = true
  try {
    // 仅 Capacitor 环境会有 window.Capacitor; 避免对 web-only 环境抛 import 错
    if (typeof window !== 'undefined' && (window as any).Capacitor?.isNativePlatform?.()) {
      // 用动态 string 拼接避免 vite/tsc 静态解析 (@capacitor/haptics 未安装时不报错)
      const moduleName = '@capacitor/haptics'
      const mod = await import(/* @vite-ignore */ moduleName).catch(() => null)
      if (mod && (mod as any).Haptics) {
        _capacitorHaptics = (mod as any).Haptics as CapacitorHapticsAPI
      }
    }
  } catch { /* ignore */ }
  return _capacitorHaptics
}

// 启动时探测一次 (异步, 不阻塞)
detectCapacitor()

function tryWebKitBridge(level: HapticLevel): boolean {
  try {
    const w = window as any
    const handler = w?.webkit?.messageHandlers?.haptic
    if (handler && typeof handler.postMessage === 'function') {
      handler.postMessage(level)
      return true
    }
  } catch { /* ignore */ }
  return false
}

function tryCapacitor(level: HapticLevel): boolean {
  if (!_capacitorHaptics) return false
  try {
    const api = _capacitorHaptics
    if (level === 'light' || level === 'medium' || level === 'heavy') {
      api.impact?.({ style: level.toUpperCase() as 'LIGHT' | 'MEDIUM' | 'HEAVY' })
      return true
    }
    if (level === 'success' || level === 'warning' || level === 'error') {
      api.notification?.({ type: level.toUpperCase() as 'SUCCESS' | 'WARNING' | 'ERROR' })
      return true
    }
  } catch { /* ignore */ }
  return false
}

function tryWebVibrate(level: HapticLevel): boolean {
  try {
    const v = (navigator as any)?.vibrate
    if (typeof v === 'function') {
      v.call(navigator, VIBRATE_PATTERN[level])
      return true
    }
  } catch { /* ignore */ }
  return false
}

// : 尊重系统 "减少动画" 偏好 (a11y) — 前庭功能障碍/晕动症用户对震动同样敏感.
// macOS/iOS/Android/Windows 系统设置开启后, 整个 app 静默不震.
// 缓存 + listener 自动更新, 避免 hot path 反复 matchMedia.
let _reducedMotion = false
if (typeof window !== 'undefined' && window.matchMedia) {
  try {
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)')
    _reducedMotion = mql.matches
    mql.addEventListener?.('change', e => { _reducedMotion = e.matches })
  } catch { /* ignore */ }
}

/**
 * 触发触觉反馈 (按通道优先级 fallback)
 */
function trigger(level: HapticLevel): void {
  if (_reducedMotion) return
  if (tryWebKitBridge(level)) return
  if (tryCapacitor(level)) return
  tryWebVibrate(level)
}

export const haptic = {
  // 6 级语义 API (推荐)
  light()   { trigger('light') },
  medium()  { trigger('medium') },
  heavy()   { trigger('heavy') },
  success() { trigger('success') },
  warning() { trigger('warning') },
  error()   { trigger('error') },

  // 向后兼容 alias (老代码继续可用)
  tap()    { trigger('light') },
  select() { trigger('medium') },
  notify() { trigger('success') },
}

export type { HapticLevel }
