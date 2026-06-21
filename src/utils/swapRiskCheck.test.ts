import { describe, expect, it } from 'vitest'
import { checkSwapRisks, maxRiskLevel, tokenKey } from './swapRiskCheck'

const defaults = new Set([
  tokenKey('ETH'),  // native
  tokenKey('USDT', '0xdAC17F958D2ee523a2206206994597C13D831ec7'),
  tokenKey('USDC', '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'),
])

describe('swapRiskCheck', () => {
  it('两个主流币 + 低 priceImpact 无风险', () => {
    const risks = checkSwapRisks({
      fromSymbol: 'ETH',
      toSymbol: 'USDT',
      toContract: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
      defaultTokenKeys: defaults,
      priceImpactPct: 0.3,
    })
    expect(risks).toHaveLength(0)
    expect(maxRiskLevel(risks)).toBeNull()
  })

  it('to 是非主流币 → danger', () => {
    const risks = checkSwapRisks({
      fromSymbol: 'ETH',
      toSymbol: 'SCAM',
      toContract: '0xdeadbeef000000000000000000000000deadbeef',
      defaultTokenKeys: defaults,
    })
    expect(risks.some(r => r.code === 'UNCOMMON_TO' && r.level === 'danger')).toBe(true)
    expect(maxRiskLevel(risks)).toBe('danger')
  })

  it('from 是非主流币 → warn', () => {
    const risks = checkSwapRisks({
      fromSymbol: 'OBSCURE',
      fromContract: '0xabc',
      toSymbol: 'ETH',
      defaultTokenKeys: defaults,
    })
    expect(risks.some(r => r.code === 'UNCOMMON_FROM' && r.level === 'warn')).toBe(true)
    // to 是主流, 整体 warn
    expect(maxRiskLevel(risks)).toBe('warn')
  })

  it('priceImpact 5-10 → warn (PRICE_IMPACT_MODERATE)', () => {
    const risks = checkSwapRisks({
      fromSymbol: 'ETH',
      toSymbol: 'USDT',
      toContract: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
      defaultTokenKeys: defaults,
      priceImpactPct: 7.5,
    })
    expect(risks.some(r => r.code === 'PRICE_IMPACT_MODERATE')).toBe(true)
    expect(maxRiskLevel(risks)).toBe('warn')
  })

  it('priceImpact ≥10 → danger (PRICE_IMPACT_HIGH)', () => {
    const risks = checkSwapRisks({
      fromSymbol: 'ETH',
      toSymbol: 'USDT',
      toContract: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
      defaultTokenKeys: defaults,
      priceImpactPct: 15,
    })
    expect(risks.some(r => r.code === 'PRICE_IMPACT_HIGH' && r.level === 'danger')).toBe(true)
    expect(maxRiskLevel(risks)).toBe('danger')
  })

  it('contract 大小写不同也能识别 default token', () => {
    const risks = checkSwapRisks({
      fromSymbol: 'ETH',
      toSymbol: 'USDT',
      toContract: '0xDAC17F958D2EE523A2206206994597C13D831EC7'.toUpperCase(),
      defaultTokenKeys: defaults,
    })
    // default 用 lowercase, tokenKey 也 lowercase, 应该匹配
    expect(risks.filter(r => r.code === 'UNCOMMON_TO')).toHaveLength(0)
  })

  it('maxRiskLevel: danger > warn > info > null', () => {
    expect(maxRiskLevel([])).toBeNull()
    expect(maxRiskLevel([{ level: 'info', title: '', detail: '', code: 'X' }])).toBe('info')
    expect(maxRiskLevel([
      { level: 'info', title: '', detail: '', code: 'X' },
      { level: 'warn', title: '', detail: '', code: 'Y' },
    ])).toBe('warn')
    expect(maxRiskLevel([
      { level: 'warn', title: '', detail: '', code: 'X' },
      { level: 'danger', title: '', detail: '', code: 'Y' },
    ])).toBe('danger')
  })
})
