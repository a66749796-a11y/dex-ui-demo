/**
 * parseUri.test.ts · demo invoice 识别相关测试
 *
 * 这里只覆盖通用收款占位分支 (demo: scheme → 'dex-l2-invoice' kind).
 * 现有其他类型 (BIP21/EIP681/...) 的回归测试假设其他文件已有, 这里不重复造.
 */

import { describe, it, expect } from 'vitest'
import { parseScannedUri } from './parseUri'

describe('parseScannedUri · demo invoice', () => {
  it('识别商户码 (含 merchantId / amount / assets / memo)', () => {
    const raw = 'demo:mh-abc123?qr=qr-xyz&amt=8500&assets=btc,brc20&memo=coffee'
    const r = parseScannedUri(raw)
    expect(r.kind).toBe('dex-l2-invoice')
    expect(r.chain).toBe('dex-l2')
    expect(r.amount).toBe('8500')
    expect(r.message).toBe('coffee')
    expect(r.params.qr).toBe('qr-xyz')
    expect(r.params.assets).toBe('btc,brc20')
    expect(r.targetRoute).toContain('/dex-l2?invoice=')
    expect(r.targetRoute).toContain(encodeURIComponent(raw).slice(0, 30))
  })

  it('识别个人收款码 (qrId + 任意金额)', () => {
    const raw = 'demo:recv-12345?amt=100&addr=bc1q'
    const r = parseScannedUri(raw)
    expect(r.kind).toBe('dex-l2-invoice')
    expect(r.amount).toBe('100')
    expect(r.params.amt).toBe('100')
    expect(r.params.addr).toBe('bc1q')
    expect(r.description).toContain('100')
  })

  it('识别 any-amount 收款码 (无 amt 字段)', () => {
    const raw = 'demo:recv-12345?addr=tb1q'
    const r = parseScannedUri(raw)
    expect(r.kind).toBe('dex-l2-invoice')
    expect(r.amount).toBeFalsy()
  })

  it('备注会进 message 字段', () => {
    const raw = 'demo:mh-001?amt=500&memo=tea-table-A3'
    const r = parseScannedUri(raw)
    expect(r.kind).toBe('dex-l2-invoice')
    expect(r.message).toBe('tea-table-A3')
    expect(r.description).toContain('tea-table-A3')
  })

  it('description 简短可显示', () => {
    const raw = 'demo:mh-001?amt=8500&memo=咖啡'
    const r = parseScannedUri(raw)
    expect(r.description).toContain('8500')
    expect(r.description.length).toBeLessThan(60)
  })

  it('非 demo scheme 不触发 demo invoice (回归: bitcoin: scheme)', () => {
    const r = parseScannedUri('bitcoin:bc1qxyz?amount=0.5')
    expect(r.kind).toBe('bip21')
    expect(r.chain).toBe('bitcoin')
  })

  it('未知 scheme 不命中 demo invoice (向前兼容)', () => {
    // 留空间给未来其他子协议
    const r = parseScannedUri('other:l1:something')
    // 不识别为 demo invoice. schemeMatch 走完后没匹配, 会继续往下走或落到 unknown.
    expect(r.kind).not.toBe('dex-l2-invoice')
  })

  it('targetRoute 里 invoice query 是 URI-encoded', () => {
    const raw = 'demo:mh-001?memo=hello world'
    const r = parseScannedUri(raw)
    expect(r.targetRoute).toBeDefined()
    // hello world 里的空格在 targetRoute 里不能裸露
    expect(r.targetRoute).not.toContain('hello world')
  })
})

// D3 fix v12 (2026-05): URL 注入回归
//
// 攻击向量: 恶意 BIP21/Solana Pay URI 在 amount 里塞 `&` 或 `=` 注入额外 query.
//   bitcoin:bc1q...?amount=0.5%26evil%3Dtrue
// 旧实现直接拼接, 解码后 amount = "0.5&evil=true" → /send?amount=0.5&evil=true,
// 新增了 evil=true 参数. 修复: amount 必须 encodeURIComponent.
describe('parseScannedUri · URL 注入防护 ', () => {
  it('bitcoin:amount 含 & 不能注入额外 query', () => {
    // %26 = '&', 解码后 amount = '0.5&evil=true'
    const r = parseScannedUri('bitcoin:bc1qxyz?amount=0.5%26evil%3Dtrue')
    expect(r.kind).toBe('bip21')
    // amount 字段保留原值 (含 & 和 =)
    expect(r.amount).toBe('0.5&evil=true')
    // 但 targetRoute 必须是 encoded, 不能含原始 & 注入
    expect(r.targetRoute).toBeDefined()
    expect(r.targetRoute).not.toContain('&evil=true')
    // 应是 amount=0.5%26evil%3Dtrue (双重 encode)
    expect(r.targetRoute).toContain('amount=0.5%26evil%3Dtrue')
  })

  it('solana:amount 含 & 不能注入额外 query', () => {
    const r = parseScannedUri('solana:abc?amount=10%26evil%3D1')
    expect(r.kind).toBe('solana-pay')
    expect(r.amount).toBe('10&evil=1')
    expect(r.targetRoute).not.toContain('&evil=1')
    expect(r.targetRoute).toContain('amount=10%26evil%3D1')
  })

  it('bitcoin:amount 正常值 (无注入) encode 不影响数字', () => {
    const r = parseScannedUri('bitcoin:bc1qxyz?amount=0.5')
    // 普通数字 encode 后字符不变
    expect(r.targetRoute).toContain('amount=0.5')
  })
})
