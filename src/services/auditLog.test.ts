import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { record, list, clearAll, exportJSON, maskAddr, maskBlob, categoryLabel } from './auditLog'

describe('auditLog', () => {
  beforeEach(() => {
    // 用真实 localStorage (jsdom 提供)
    localStorage.clear()
  })
  afterEach(() => {
    localStorage.clear()
  })

  it('record + list 基本流程', () => {
    record({ category: 'sign-message', status: 'success', summary: '签了一条消息' })
    record({ category: 'send-btc',     status: 'success', summary: '发了 0.001 BTC', detail: { txid: 'abc' } })
    const all = list()
    expect(all).toHaveLength(2)
    // 新 → 旧排序
    expect(all[0].category).toBe('send-btc')
    expect(all[1].category).toBe('sign-message')
    expect(all[0].detail?.txid).toBe('abc')
    expect(all[0].ts).toBeGreaterThan(0)
  })

  it('list 按 category 过滤', () => {
    record({ category: 'sign-message', status: 'success', summary: 'x' })
    record({ category: 'send-btc',     status: 'success', summary: 'y' })
    record({ category: 'send-btc',     status: 'failure', summary: 'z' })
    expect(list({ category: 'send-btc' })).toHaveLength(2)
    expect(list({ category: ['sign-message', 'send-btc'] })).toHaveLength(3)
  })

  it('list 按 status 过滤', () => {
    record({ category: 'send-btc', status: 'success', summary: 'ok' })
    record({ category: 'send-btc', status: 'failure', summary: 'fail' })
    expect(list({ status: 'failure' })).toHaveLength(1)
    expect(list({ status: 'success' })).toHaveLength(1)
  })

  it('list 按 chainId 过滤', () => {
    record({ category: 'send-btc', status: 'success', summary: 'btc', chainId: 'bitcoin' })
    record({ category: 'evm-tx',   status: 'success', summary: 'eth', chainId: 'ethereum' })
    expect(list({ chainId: 'ethereum' })).toHaveLength(1)
    expect(list({ chainId: 'ethereum' })[0].chainId).toBe('ethereum')
  })

  it('list 按 limit 截断', () => {
    for (let i = 0; i < 5; i++) {
      record({ category: 'sign-message', status: 'success', summary: `msg-${i}` })
    }
    expect(list({ limit: 3 })).toHaveLength(3)
    expect(list({ limit: 3 })[0].summary).toBe('msg-4')  // 最新
  })

  it('clearAll 清空', () => {
    record({ category: 'sign-message', status: 'success', summary: 'x' })
    expect(list()).toHaveLength(1)
    clearAll()
    expect(list()).toHaveLength(0)
  })

  it('exportJSON 返合法 JSON', () => {
    record({ category: 'send-btc', status: 'success', summary: 'x', detail: { txid: 'abc' } })
    const json = exportJSON()
    const parsed = JSON.parse(json)
    expect(Array.isArray(parsed)).toBe(true)
    expect(parsed[0].category).toBe('send-btc')
  })

  it('Ring buffer cap 500 条', () => {
    // 跑 600 条, 检查只剩最新 500
    for (let i = 0; i < 600; i++) {
      record({ category: 'sign-message', status: 'success', summary: `msg-${i}` })
    }
    const all = list()
    expect(all).toHaveLength(500)
    // 最新那条是 msg-599
    expect(all[0].summary).toBe('msg-599')
    // 最旧那条是 msg-100 (前 100 条被砍)
    expect(all[all.length - 1].summary).toBe('msg-100')
  })

  it('maskAddr: 短地址原样返, 长地址前6后4', () => {
    expect(maskAddr('')).toBe('')
    expect(maskAddr('short')).toBe('short')
    expect(maskAddr('bc1qabcdefghijklmnop')).toBe('bc1qab…mnop')
  })

  it('maskBlob: 默认前16后8', () => {
    const long = 'a'.repeat(50) + 'b'.repeat(50)
    const masked = maskBlob(long)
    expect(masked.startsWith('aaaaaaaaaaaaaaaa')).toBe(true)
    expect(masked.endsWith('bbbbbbbb')).toBe(true)
    expect(masked).toContain('…')
  })

  it('categoryLabel 全枚举有定义', () => {
    const cats: Array<Parameters<typeof categoryLabel>[0]> = [
      'sign-message', 'sign-psbt', 'sign-action',
      'send-btc', 'send-batch', 'send-inscription', 'broadcast-raw', 'rbf-bump',
      'evm-tx', 'evm-sign', 'sol-tx', 'tron-tx',
      'wallet-create', 'wallet-import', 'wallet-unlock', 'wallet-lock',
      'wallet-destroy', 'wallet-export', 'inscribe', 'list', 'cancel', 'buy',
    ]
    for (const c of cats) {
      expect(categoryLabel(c)).toBeTruthy()
      expect(categoryLabel(c)).not.toBe(c)  // 应该有中文标签
    }
  })

  it('record 不抛错即使 localStorage 满 (用 mock 模拟)', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem')
      .mockImplementationOnce(() => { throw new DOMException('QuotaExceededError') })
      .mockImplementationOnce(() => { /* trim 重试成功 */ })
    expect(() => record({
      category: 'send-btc',
      status: 'success',
      summary: 'x',
    })).not.toThrow()
    setItemSpy.mockRestore()
  })
})
