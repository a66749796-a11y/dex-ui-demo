/**
 * vibrate 单测.
 *
 * 覆盖:
 *   - 5 种预设模式数值正确
 *   - vibrate(num) 调用 navigator.vibrate
 *   - vibrate([n,n,n]) 数组模式
 *   - readonly array → mutable 转换
 *   - navigator.vibrate 不存在 → noop 返回 false
 *   - navigator.vibrate 抛错 → 静默 false (iOS Safari)
 *   - SSR (无 navigator) → 不 crash 返回 false
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { vibrate, VIBRATE_PATTERNS } from './vibrate'

describe('VIBRATE_PATTERNS 预设值', () => {
  it('scanRecognized = 15ms (扫码识别微震)', () => {
    expect(VIBRATE_PATTERNS.scanRecognized).toBe(15)
  })
  it('insufficientBalance = 20ms (余额不足警示)', () => {
    expect(VIBRATE_PATTERNS.insufficientBalance).toBe(20)
  })
  it('confirmTap = 30ms (点付款确认)', () => {
    expect(VIBRATE_PATTERNS.confirmTap).toBe(30)
  })
  it('paymentSuccess = [60, 40, 80] (双段成功)', () => {
    expect(VIBRATE_PATTERNS.paymentSuccess).toEqual([60, 40, 80])
  })
  it('paymentFailure = [50, 50, 50] (BUZZ 三连失败)', () => {
    expect(VIBRATE_PATTERNS.paymentFailure).toEqual([50, 50, 50])
  })
})

describe('vibrate() — Android 支持环境', () => {
  let vibrateMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vibrateMock = vi.fn(() => true)
    Object.defineProperty(navigator, 'vibrate', {
      value: vibrateMock,
      configurable: true,
      writable: true,
    })
  })

  afterEach(() => {
    delete (navigator as any).vibrate
  })

  it('调用 navigator.vibrate 并传入 number 模式', () => {
    const r = vibrate(30)
    expect(vibrateMock).toHaveBeenCalledWith(30)
    expect(r).toBe(true)
  })

  it('数组模式直接透传', () => {
    vibrate([60, 40, 80])
    expect(vibrateMock).toHaveBeenCalledWith([60, 40, 80])
  })

  it('readonly array (预设) 转 mutable 后透传', () => {
    vibrate(VIBRATE_PATTERNS.paymentSuccess)
    // navigator.vibrate 收到的是普通 number[]
    const calledWith = vibrateMock.mock.calls[0][0]
    expect(Array.isArray(calledWith)).toBe(true)
    expect(calledWith).toEqual([60, 40, 80])
  })

  it('使用预设: scanRecognized', () => {
    vibrate(VIBRATE_PATTERNS.scanRecognized)
    expect(vibrateMock).toHaveBeenCalledWith(15)
  })

  it('使用预设: confirmTap', () => {
    vibrate(VIBRATE_PATTERNS.confirmTap)
    expect(vibrateMock).toHaveBeenCalledWith(30)
  })

  it('使用预设: paymentFailure', () => {
    vibrate(VIBRATE_PATTERNS.paymentFailure)
    expect(vibrateMock).toHaveBeenCalledWith([50, 50, 50])
  })

  it('返回 navigator.vibrate 的返回值', () => {
    vibrateMock.mockReturnValue(false)
    expect(vibrate(10)).toBe(false)
    vibrateMock.mockReturnValue(true)
    expect(vibrate(10)).toBe(true)
  })
})

describe('vibrate() — 不支持环境 (iOS Safari/SSR)', () => {
  it('navigator.vibrate 不存在 → 返回 false 不 crash', () => {
    delete (navigator as any).vibrate
    expect(vibrate(30)).toBe(false)
  })

  it('navigator.vibrate 抛 SecurityError → 静默返回 false', () => {
    Object.defineProperty(navigator, 'vibrate', {
      value: () => { throw new Error('SecurityError') },
      configurable: true,
      writable: true,
    })
    expect(() => vibrate(30)).not.toThrow()
    expect(vibrate(30)).toBe(false)
    delete (navigator as any).vibrate
  })

  it('多次调用不 crash 不抛错', () => {
    Object.defineProperty(navigator, 'vibrate', {
      value: () => { throw new TypeError('mock') },
      configurable: true,
      writable: true,
    })
    expect(() => {
      for (let i = 0; i < 10; i++) vibrate(30)
    }).not.toThrow()
    delete (navigator as any).vibrate
  })
})
