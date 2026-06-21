/**
 * parseInvoice 单测. 这是支付核心安全路径: 扫码识别金额/商户/资产错误会让用户多付钱/付错人.
 *
 * 覆盖:
 *   - scheme 验证 (demo: 开头, 大小写, 非法)
 *   - 金额 (amt/a/amount 别名, 0/负/小数/NaN/超大值)
 *   - 商户 + 收款地址 (m/merchant, addr/r 别名)
 *   - 资产白名单 (assets/as csv, 别名归一化, 去重, 未知值过滤)
 *   - memo (URL 编码)
 *   - 格式错误 / null / undefined / 空串
 */
import { describe, it, expect } from 'vitest'
import { parseInvoice } from './payInvoice'

describe('parseInvoice', () => {
  describe('scheme validation', () => {
    it('accepts "demo:..." (lowercase)', () => {
      expect(parseInvoice('demo:foo').ok).toBe(true)
    })
    it('accepts "Demo:..." (mixed case)', () => {
      expect(parseInvoice('Demo:foo').ok).toBe(true)
    })
    it('rejects non-demo scheme', () => {
      expect(parseInvoice('bitcoin:bc1q...').ok).toBe(false)
      expect(parseInvoice('lightning:lnbc...').ok).toBe(false)
      expect(parseInvoice('https://example.com').ok).toBe(false)
    })
    it('rejects empty/null/undefined', () => {
      expect(parseInvoice('').ok).toBe(false)
      expect(parseInvoice(null).ok).toBe(false)
      expect(parseInvoice(undefined).ok).toBe(false)
    })
    it('rejects plain text', () => {
      expect(parseInvoice('just some text').ok).toBe(false)
    })
  })

  describe('amount parsing', () => {
    it('parses "amt=N"', () => {
      const r = parseInvoice('demo:m123?amt=25500')
      expect(r.amountSat).toBe(25500)
      expect(r.amountLocked).toBe(true)
    })
    it('parses short alias "a=N"', () => {
      expect(parseInvoice('demo:pay:v1?a=1000').amountSat).toBe(1000)
    })
    it('parses "amount=N"', () => {
      expect(parseInvoice('demo:foo?amount=500').amountSat).toBe(500)
    })
    it('missing amount → 0 + unlocked', () => {
      const r = parseInvoice('demo:m123?addr=bc1q')
      expect(r.amountSat).toBe(0)
      expect(r.amountLocked).toBe(false)
    })
    it('amount=0 → unlocked (用户手输)', () => {
      expect(parseInvoice('demo:m123?amt=0').amountLocked).toBe(false)
    })
    it('negative amount → unlocked', () => {
      expect(parseInvoice('demo:m123?amt=-100').amountLocked).toBe(false)
    })
    it('decimal amount → unlocked (sats 必须整数)', () => {
      expect(parseInvoice('demo:m123?amt=1.5').amountLocked).toBe(false)
    })
    it('NaN amount → unlocked', () => {
      expect(parseInvoice('demo:m123?amt=abc').amountLocked).toBe(false)
    })
    it('huge amount (1 BTC = 100M sats) → locked', () => {
      const r = parseInvoice('demo:m123?amt=100000000')
      expect(r.amountSat).toBe(100_000_000)
      expect(r.amountLocked).toBe(true)
    })
  })

  describe('merchant & payee', () => {
    it('parses "m=xxx"', () => {
      expect(parseInvoice('demo:qr1?m=merchant-abc').merchantId).toBe('merchant-abc')
    })
    it('parses alias "merchant=xxx"', () => {
      expect(parseInvoice('demo:qr1?merchant=m2').merchantId).toBe('m2')
    })
    it('parses "addr=bc1..."', () => {
      const addr = 'bc1pxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
      expect(parseInvoice(`demo:pay:v1?addr=${addr}`).payeeAddr).toBe(addr)
    })
    it('parses short alias "r=..."', () => {
      expect(parseInvoice('demo:pay:v1?r=bc1q').payeeAddr).toBe('bc1q')
    })
    it('missing merchant/addr → empty strings', () => {
      const r = parseInvoice('demo:foo?amt=100')
      expect(r.merchantId).toBe('')
      expect(r.payeeAddr).toBe('')
    })
  })

  describe('allowedAssets', () => {
    it('missing → null (no restriction)', () => {
      expect(parseInvoice('demo:m1?amt=100').allowedAssets).toBe(null)
    })
    it('single asset', () => {
      expect(parseInvoice('demo:m1?assets=sats').allowedAssets).toEqual(['sats'])
    })
    it('CSV multiple', () => {
      expect(parseInvoice('demo:m1?assets=sats,brc20,runes').allowedAssets).toEqual([
        'sats',
        'brc20',
        'runes',
      ])
    })
    it('alias "btc" → "sats"', () => {
      expect(parseInvoice('demo:m1?assets=btc').allowedAssets).toEqual(['sats'])
    })
    it('alias "brc-20" → "brc20"', () => {
      expect(parseInvoice('demo:m1?assets=brc-20').allowedAssets).toEqual(['brc20'])
    })
    it('alias "ord" → "ordinals"', () => {
      expect(parseInvoice('demo:m1?assets=ord').allowedAssets).toEqual(['ordinals'])
    })
    it('case-insensitive', () => {
      expect(parseInvoice('demo:m1?assets=SATS,BRC20').allowedAssets).toEqual([
        'sats',
        'brc20',
      ])
    })
    it('dedupes repeated', () => {
      expect(parseInvoice('demo:m1?assets=btc,sats,btc').allowedAssets).toEqual(['sats'])
    })
    it('filters unknown values', () => {
      const r = parseInvoice('demo:m1?assets=sats,unknownasset,brc20')
      expect(r.allowedAssets).toEqual(['sats', 'brc20'])
    })
    it('all-unknown → null', () => {
      expect(parseInvoice('demo:m1?assets=foo,bar').allowedAssets).toBe(null)
    })
    it('short alias "as=..."', () => {
      expect(parseInvoice('demo:pay:v1?as=sats').allowedAssets).toEqual(['sats'])
    })
  })

  describe('memo', () => {
    it('plain memo', () => {
      expect(parseInvoice('demo:m1?memo=coffee').memo).toBe('coffee')
    })
    it('URL-encoded memo (中文)', () => {
      const encoded = encodeURIComponent('咖啡一杯')
      expect(parseInvoice(`demo:m1?memo=${encoded}`).memo).toBe('咖啡一杯')
    })
    it('URL-encoded memo with spaces', () => {
      const encoded = encodeURIComponent('Table 3')
      expect(parseInvoice(`demo:m1?memo=${encoded}`).memo).toBe('Table 3')
    })
    it('missing memo → empty string', () => {
      expect(parseInvoice('demo:m1?amt=100').memo).toBe('')
    })
  })

  describe('full scenario composition', () => {
    it('merchant QR with all params', () => {
      const r = parseInvoice(
        'demo:qr-abc123?m=coffeehouse&amt=25500&assets=sats,brc20&memo=Latte',
      )
      expect(r).toMatchObject({
        ok: true,
        amountSat: 25500,
        amountLocked: true,
        merchantId: 'coffeehouse',
        payeeAddr: '',
        allowedAssets: ['sats', 'brc20'],
        memo: 'Latte',
      })
    })
    it('individual receive QR', () => {
      const r = parseInvoice('demo:recv-xyz?amt=1000&addr=bc1q0000')
      expect(r.ok).toBe(true)
      expect(r.amountSat).toBe(1000)
      expect(r.payeeAddr).toBe('bc1q0000')
      expect(r.merchantId).toBe('')
    })
    it('active pay:v1', () => {
      const r = parseInvoice('demo:pay:v1?a=500&r=bc1p&as=sats')
      expect(r.ok).toBe(true)
      expect(r.amountSat).toBe(500)
      expect(r.payeeAddr).toBe('bc1p')
      expect(r.allowedAssets).toEqual(['sats'])
    })
    it('QR with no params (pure scheme) still ok', () => {
      const r = parseInvoice('demo:bare-id')
      expect(r.ok).toBe(true)
      expect(r.amountSat).toBe(0)
    })
  })
})
