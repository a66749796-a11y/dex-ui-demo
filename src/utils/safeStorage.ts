/**
 * : localStorage 安全封装 — 捕获 quota / security / disabled 错误,
 * 统一日志+ toast. 防止 silent failure (e.g. 钱包 keystore 写失败但 UI 看起来成功).
 *
 * 使用场景: 钱包 keystore / 用户配置 / 大体积 JSON.
 *
 * 返回 true=成功, false=失败 (已提示 toast). 调用方根据返回值决定是否 rollback.
 */
import { toast } from '../stores/useToastStore'

const SAMPLES = new Map<string, number>()  // key → lastLogTs, 节流 toast (10s)

function isQuotaError(e: unknown): boolean {
  if (!(e instanceof DOMException)) return false
  // Chrome/Firefox: 'QuotaExceededError'; Safari (私密模式): 'QuotaExceededError' or NS_ERROR_DOM_QUOTA_REACHED
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  )
}

function throttledToast(key: string, msg: string): void {
  const now = Date.now()
  const last = SAMPLES.get(key) ?? 0
  if (now - last < 10_000) return
  SAMPLES.set(key, now)
  toast.error(msg)
}

/** setItem with error handling. 返回 true=成功, false=失败. */
export function safeSetItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value)
    return true
  } catch (e) {
    if (isQuotaError(e)) {
      console.warn(`[safeStorage] quota exceeded for key=${key}, size=${value.length}B`, e)
      throttledToast('quota', '存储空间已满, 请清理浏览器数据或删除旧钱包')
    } else {
      console.warn(`[safeStorage] setItem failed for key=${key}:`, e)
      throttledToast('other', '本地存储写入失败 (可能浏览器为隐私模式)')
    }
    return false
  }
}

/** getItem with error handling. 失败返回 null. */
export function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch (e) {
    console.warn(`[safeStorage] getItem failed for key=${key}:`, e)
    return null
  }
}

/** removeItem with error handling. */
export function safeRemoveItem(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch (e) {
    console.warn(`[safeStorage] removeItem failed for key=${key}:`, e)
  }
}

/** JSON.stringify + safeSetItem 组合, 序列化失败也捕获. */
export function safeSetJSON<T>(key: string, value: T): boolean {
  try {
    return safeSetItem(key, JSON.stringify(value))
  } catch (e) {
    console.warn(`[safeStorage] JSON.stringify failed for key=${key}:`, e)
    throttledToast('serialize', '数据序列化失败 (包含循环引用?)')
    return false
  }
}

/** safeGetItem + JSON.parse 组合, 解析失败返回 fallback. */
export function safeGetJSON<T>(key: string, fallback: T): T {
  const raw = safeGetItem(key)
  if (raw === null) return fallback
  try {
    return JSON.parse(raw) as T
  } catch (e) {
    console.warn(`[safeStorage] JSON.parse failed for key=${key}:`, e)
    return fallback
  }
}
