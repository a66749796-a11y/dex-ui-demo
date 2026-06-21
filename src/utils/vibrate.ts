/**
 * 安全的 navigator.vibrate 封装 + 5 种支付路径预设模式.
 *
 * 设计:
 *   - 所有调用都用 try/catch 包, iOS Safari 抛 SecurityError 也不会 crash.
 *   - SSR (no window) / 不支持 vibrate API 的浏览器: 静默 noop, 返回 false.
 *   - 5 个预设跟 PayConfirmSheet 4 phase 反馈一一对应 (`PaymentVibratePattern`).
 *
 * 用法:
 *   import { vibrate, VIBRATE_PATTERNS } from './vibrate'
 *   vibrate(VIBRATE_PATTERNS.scanRecognized)   // 扫码识别成功 (15ms 微震)
 *   vibrate(VIBRATE_PATTERNS.paymentSuccess)   // 付款成功 (双段 60+40+80)
 *   vibrate(30)                                // 自定义模式 (任意 number/array)
 */

/**
 * 支付路径震动反馈模式预设.
 *
 *   scanRecognized      = 扫码识别瞬间 (15ms, 几乎不可感, 只是"哦识别上了"的微反馈)
 *   insufficientBalance = 用户输入金额超过余额 (20ms, 警示)
 *   confirmTap          = 点 "立即付款" 主按钮 (30ms, "咚"一声确认感)
 *   paymentSuccess      = 付款成功 (60-40-80 双段, 跟微信"叮咚"两声一致)
 *   paymentFailure      = 付款失败 (50-50-50 BUZZ, 系统错误反馈)
 */
export const VIBRATE_PATTERNS = {
  scanRecognized: 15,
  insufficientBalance: 20,
  confirmTap: 30,
  paymentSuccess: [60, 40, 80] as const,
  paymentFailure: [50, 50, 50] as const,
} as const

export type VibratePattern = number | number[] | readonly number[]

/**
 * 安全调用 navigator.vibrate.
 *
 * @param pattern 单次毫秒 (number) 或 [震动, 暂停, 震动, ...] 模式 (number[])
 * @returns true = 调用成功 (不代表设备真震动了, iOS Safari 调成功但无震动); false = 不支持
 */
export function vibrate(pattern: VibratePattern): boolean {
  try {
    if (typeof navigator === 'undefined' || !('vibrate' in navigator)) {
      return false
    }
    // readonly array → mutable for navigator.vibrate signature
    const p = Array.isArray(pattern) ? Array.from(pattern) : pattern
    return navigator.vibrate(p as number | number[])
  } catch {
    /* iOS Safari 抛 SecurityError 等, 静默忽略 */
    return false
  }
}
