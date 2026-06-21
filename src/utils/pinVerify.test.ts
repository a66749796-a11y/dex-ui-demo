/**
 * pinVerify 单测. 覆盖 PIN 验证所有边界.
 */
import { describe, it, expect } from 'vitest'
import { needsAuth, verifyPin, appendPinDigit, PIN_KEYPAD } from './pinVerify'

describe('needsAuth() — 是否需要 PIN 验证', () => {
  it('requireAuth=false → 永不验证 (demo 默认)', () => {
    expect(needsAuth({ requireAuth: false, amountSat: 0 })).toBe(false)
    expect(needsAuth({ requireAuth: false, amountSat: 1000000 })).toBe(false)
    expect(needsAuth({ requireAuth: false, authThreshold: 0, amountSat: 1 })).toBe(false)
  })

  it('requireAuth=true + authThreshold=0 (默认) → 所有金额都验证', () => {
    expect(needsAuth({ requireAuth: true, amountSat: 1 })).toBe(true)
    expect(needsAuth({ requireAuth: true, amountSat: 0 })).toBe(true) // 0 >= 0
    expect(needsAuth({ requireAuth: true, amountSat: 99999 })).toBe(true)
  })

  it('requireAuth=true + authThreshold=1000 (小额免密) → 只有 >=1000 验证', () => {
    expect(needsAuth({ requireAuth: true, authThreshold: 1000, amountSat: 999 })).toBe(false)
    expect(needsAuth({ requireAuth: true, authThreshold: 1000, amountSat: 1000 })).toBe(true)
    expect(needsAuth({ requireAuth: true, authThreshold: 1000, amountSat: 1001 })).toBe(true)
  })

  it('requireAuth=true + 大阈值 (微信 1000 元 ≈ 1亿 sats)', () => {
    const threshold = 100_000_000
    expect(needsAuth({ requireAuth: true, authThreshold: threshold, amountSat: 50_000_000 })).toBe(false)
    expect(needsAuth({ requireAuth: true, authThreshold: threshold, amountSat: 100_000_000 })).toBe(true)
  })
})

describe('verifyPin() — PIN 是否通过', () => {
  it('完整 6 位匹配 → 通过', () => {
    expect(verifyPin('123456', '123456')).toBe(true)
    expect(verifyPin('000000', '000000')).toBe(true)
    expect(verifyPin('999999', '999999')).toBe(true)
  })

  it('不匹配 → 不通过', () => {
    expect(verifyPin('123456', '654321')).toBe(false)
    expect(verifyPin('000000', '111111')).toBe(false)
  })

  it('位数不足 → 永不通过 (即使前缀匹配)', () => {
    expect(verifyPin('', '123456')).toBe(false)
    expect(verifyPin('1', '123456')).toBe(false)
    expect(verifyPin('12345', '123456')).toBe(false)
  })

  it('位数超长 → 不通过 (安全保险)', () => {
    expect(verifyPin('1234567', '123456')).toBe(false)
    expect(verifyPin('1234560', '123456')).toBe(false)
  })

  it('空 expected 只有空 input 通过 (但 6 位要求不允许空匹配)', () => {
    expect(verifyPin('', '')).toBe(false) // 空 input 直接 length 不是 6
    expect(verifyPin('123456', '')).toBe(false)
  })
})

describe('appendPinDigit() — 键盘状态转换', () => {
  it('空字符串 + 数字 → 1 位', () => {
    expect(appendPinDigit('', '1')).toBe('1')
    expect(appendPinDigit('', '9')).toBe('9')
  })

  it('已有 PIN + 数字 → 拼接', () => {
    expect(appendPinDigit('12', '3')).toBe('123')
    expect(appendPinDigit('12345', '6')).toBe('123456')
  })

  it('满 6 位 + 数字 → 不追加 (维持上限)', () => {
    expect(appendPinDigit('123456', '7')).toBe('123456')
    expect(appendPinDigit('999999', '0')).toBe('999999')
  })

  it('⌫ → 退一位', () => {
    expect(appendPinDigit('123', '⌫')).toBe('12')
    expect(appendPinDigit('1', '⌫')).toBe('')
    expect(appendPinDigit('123456', '⌫')).toBe('12345')
  })

  it('⌫ 空字符串 → 仍空 (不报错)', () => {
    expect(appendPinDigit('', '⌫')).toBe('')
  })

  it('空键 "" → 不变', () => {
    expect(appendPinDigit('123', '')).toBe('123')
    expect(appendPinDigit('', '')).toBe('')
  })

  it('非法字符 → 不变 (防污染)', () => {
    expect(appendPinDigit('12', 'a')).toBe('12')
    expect(appendPinDigit('12', '!')).toBe('12')
    expect(appendPinDigit('12', ' ')).toBe('12')
  })

  it('自定义 max 位数', () => {
    expect(appendPinDigit('1234', '5', 4)).toBe('1234')
    expect(appendPinDigit('123', '4', 4)).toBe('1234')
  })
})

describe('PIN_KEYPAD 布局常量', () => {
  it('12 个键 (3x4)', () => {
    expect(PIN_KEYPAD.length).toBe(12)
  })

  it('第 0-8 是 1-9 数字 (行顺)', () => {
    expect(PIN_KEYPAD.slice(0, 9)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9'])
  })

  it('末行: 空键 / 0 / ⌫', () => {
    expect(PIN_KEYPAD[9]).toBe('')
    expect(PIN_KEYPAD[10]).toBe('0')
    expect(PIN_KEYPAD[11]).toBe('⌫')
  })
})

describe('E2E · 完整 PIN 输入流程', () => {
  it('用户输 6 位 → 验证通过', () => {
    let pin = ''
    for (const k of ['1', '2', '3', '4', '5', '6']) {
      pin = appendPinDigit(pin, k)
    }
    expect(pin).toBe('123456')
    expect(verifyPin(pin, '123456')).toBe(true)
  })

  it('用户输错 + ⌫ 修正 → 重新验证', () => {
    let pin = ''
    for (const k of ['1', '2', '3']) pin = appendPinDigit(pin, k)
    pin = appendPinDigit(pin, '⌫') // 退 '3'
    for (const k of ['3', '4', '5', '6']) pin = appendPinDigit(pin, k)
    expect(pin).toBe('123456')
    expect(verifyPin(pin, '123456')).toBe(true)
  })

  it('用户输错密码 → 不通过', () => {
    let pin = ''
    for (const k of ['0', '0', '0', '0', '0', '0']) pin = appendPinDigit(pin, k)
    expect(verifyPin(pin, '123456')).toBe(false)
  })

  it('demo authThreshold 免密 → 500 sats 不触发验证', () => {
    const need = needsAuth({ requireAuth: true, authThreshold: 1000, amountSat: 500 })
    expect(need).toBe(false)
    // 免密后也不需要 verify 调用
  })
})
