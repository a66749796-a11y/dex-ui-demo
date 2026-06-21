/**
 * classifyPayError 单测.
 * 覆盖 6 个分类 + 英文/中文关键字 + 大小写无关 + null/undefined/空输入.
 */
import { describe, it, expect } from 'vitest'
import { classifyPayError } from './payError'

describe('classifyPayError', () => {
  describe('insufficient (余额不足)', () => {
    it('matches English "liquidity_insufficient"', () => {
      const info = classifyPayError('liquidity_insufficient: balance 518000 < needed 6000000')
      expect(info.category).toBe('insufficient')
      expect(info.accentColor).toBe('#DC2626')
      expect(info.primaryAction).toBe('goto-hub')
      expect(info.primaryLabel).toBe('前往充值')
      expect(info.suggestions.length).toBeGreaterThanOrEqual(2)
    })
    it('matches Chinese "不足"', () => {
      expect(classifyPayError('通道余额不足').category).toBe('insufficient')
    })
    it('matches "balance low"', () => {
      expect(classifyPayError('balance low, please top up').category).toBe('insufficient')
    })
  })

  describe('congested (通道拥堵)', () => {
    it('matches "congest"', () => {
      const info = classifyPayError('channel_congested: retry later')
      expect(info.category).toBe('congested')
      expect(info.accentColor).toBe('#F7931A')
      expect(info.primaryAction).toBe('retry-input')
    })
    it('matches "busy"', () => {
      expect(classifyPayError('validators busy').category).toBe('congested')
    })
    it('matches Chinese "繁忙"', () => {
      expect(classifyPayError('节点繁忙').category).toBe('congested')
    })
  })

  describe('rejected (签名被拒)', () => {
    it('matches "rejected"', () => {
      const info = classifyPayError('validator_rejected: suspicious amount')
      expect(info.category).toBe('rejected')
      expect(info.accentColor).toBe('#8B5CF6')
      expect(info.primaryAction).toBe('goto-validators')
      expect(info.primaryLabel).toBe('查看详情')
    })
    it('matches "blacklist"', () => {
      expect(classifyPayError('payee on blacklist').category).toBe('rejected')
    })
    it('matches "denied"', () => {
      expect(classifyPayError('request denied by rule engine').category).toBe('rejected')
    })
  })

  describe('timeout (请求超时)', () => {
    it('matches "timeout"', () => {
      const info = classifyPayError('request timeout after 5s')
      expect(info.category).toBe('timeout')
      expect(info.accentColor).toBe('#3B82F6')
      expect(info.primaryAction).toBe('retry-input')
    })
    it('matches "timed out"', () => {
      expect(classifyPayError('operation timed out').category).toBe('timeout')
    })
    it('matches Chinese "超时"', () => {
      expect(classifyPayError('连接超时').category).toBe('timeout')
    })
  })

  describe('wallet (钱包未连接)', () => {
    it('matches "wallet_not_connected"', () => {
      const info = classifyPayError('wallet_not_connected: please connect')
      expect(info.category).toBe('wallet')
      expect(info.accentColor).toBe('#0EA5E9')
      expect(info.primaryAction).toBe('connect-wallet')
    })
    it('matches "not connected"', () => {
      expect(classifyPayError('user not connected').category).toBe('wallet')
    })
    it('matches Chinese "钱包"', () => {
      expect(classifyPayError('钱包未授权').category).toBe('wallet')
    })
  })

  describe('default (fallback)', () => {
    it('unknown error falls back to default', () => {
      const info = classifyPayError('some weird internal error XYZ')
      expect(info.category).toBe('default')
      expect(info.emoji).toBe('⚠️')
      expect(info.primaryAction).toBe('retry-input')
    })
    it('empty string falls back', () => {
      expect(classifyPayError('').category).toBe('default')
    })
    it('null falls back', () => {
      expect(classifyPayError(null).category).toBe('default')
    })
    it('undefined falls back', () => {
      expect(classifyPayError(undefined).category).toBe('default')
    })
  })

  describe('priority (when multiple keywords match)', () => {
    // insufficient 优先级最高 (最常见场景)
    it('"insufficient liquidity timeout" → insufficient wins', () => {
      expect(classifyPayError('insufficient liquidity, timeout').category).toBe('insufficient')
    })
    // congested 优先于 timeout
    it('"busy timeout" → congested wins', () => {
      expect(classifyPayError('busy, may timeout').category).toBe('congested')
    })
  })

  describe('shape contract', () => {
    it('every category returns non-empty required fields', () => {
      const samples = [
        'insufficient',
        'congested',
        'rejected',
        'timeout',
        'wallet not connected',
        'random',
      ]
      for (const msg of samples) {
        const info = classifyPayError(msg)
        expect(info.emoji).toBeTruthy()
        expect(info.accentColor).toMatch(/^#[0-9A-F]{6}$/i)
        expect(info.title).toBeTruthy()
        expect(info.desc.length).toBeGreaterThan(10)
        expect(info.suggestions.length).toBeGreaterThanOrEqual(2)
        expect(info.primaryLabel).toBeTruthy()
        expect(info.primaryAction).toBeTruthy()
      }
    })
  })
})
