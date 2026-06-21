/**
 * w96 · PIN 验证逻辑纯函数 (抽自 PayConfirmSheet, 便于单测).
 *
 * 设计:
 *   - 不依赖 Vue / Pinia / DOM, 纯 TS 输入输出.
 *   - PayConfirmSheet 内部复用这些函数, 保持行为一致.
 *
 * 主要 API:
 *   - needsAuth({ requireAuth, authThreshold, amountSat }): 是否需要 PIN 验证
 *   - verifyPin(input, expected): PIN 是否通过
 *   - appendPinDigit(current, key, max): 键盘处理状态转换 (纯函数)
 */

/**
 * 计算是否需要 PIN 验证.
 *
 * 规则:
 *   - requireAuth=false: 永不验证
 *   - requireAuth=true + authThreshold=0 (默认): 所有金额都验证
 *   - requireAuth=true + authThreshold=N: 金额 >= N 才验证 (小额免密)
 */
export function needsAuth(opts: {
  requireAuth: boolean
  authThreshold?: number
  amountSat: number
}): boolean {
  if (!opts.requireAuth) return false
  const threshold = opts.authThreshold ?? 0
  return opts.amountSat >= threshold
}

/**
 * 修复 (Bug 204): constant-time 字符串比较.
 *   `input === expected` 在 V8 里是短路比较, 第一个字符不同就返 false. 在
 *   web 浏览器场景 timing attack 实际不可行 (网络/GC 噪声), 但 PIN 比较
 *   走 constant-time 是 best practice, 防未来 caller 把它复用到 server-side.
 */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

/** PIN 是否通过. 空字符串/长度不是 6 永远不通过. */
export function verifyPin(input: string, expected: string): boolean {
  // 修复 (Bug 205): 严校验入参类型, 防 caller 传 null/undefined/object 触发隐式
  //   coercion (例如 String({}) === "[object Object]"). 同时 expected 长度
  //   也 enforce 6 位数字, 避免 caller 误传空字符串让 input == expected.
  if (typeof input !== 'string' || typeof expected !== 'string') return false
  if (input.length !== 6) return false
  if (expected.length !== 6) return false
  if (!/^[0-9]{6}$/.test(input) || !/^[0-9]{6}$/.test(expected)) return false
  return constantTimeEqual(input, expected)
}

/**
 * PIN 键盘输入状态转换.
 *
 * @param current 当前已输入 PIN (0-6 位字符串)
 * @param key 按键: '0'-'9' / '⌫' / '' (空键无效)
 * @param max 最大位数 (默认 6)
 * @returns 新的 PIN 字符串
 */
export function appendPinDigit(current: string, key: string, max: number = 6): string {
  if (!key) return current
  if (key === '⌫') return current.slice(0, -1)
  if (current.length >= max) return current
  // 只接受数字字符
  if (!/^[0-9]$/.test(key)) return current
  return current + key
}

/** PIN 键盘布局常量 (3x4, 跟支付宝/微信一致). '' 是占位空键. */
export const PIN_KEYPAD: readonly string[] = [
  '1', '2', '3',
  '4', '5', '6',
  '7', '8', '9',
  '',  '0', '⌫',
] as const
