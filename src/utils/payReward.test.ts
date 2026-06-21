/**
 * w98 · payReward 单测. 使用 deterministic rng 注入, 0 flakiness.
 */
import { describe, it, expect } from 'vitest'
import { computeReward } from './payReward'

// deterministic rng: 依次返回给定序列, 超出则循环从头
function seqRng(values: number[]): () => number {
  let i = 0
  return () => values[i++ % values.length]
}

describe('computeReward() — 边界 + 返现规则', () => {
  it('amountSat<=0 → 返 0', () => {
    expect(computeReward({ amountSat: 0, asset: 'sats' })).toBe(0)
    expect(computeReward({ amountSat: -100, asset: 'sats' })).toBe(0)
  })

  it('非 fungible 资产 (ordinals/nft) → 永返 0', () => {
    expect(computeReward({ amountSat: 100000, asset: 'ordinals' })).toBe(0)
    expect(computeReward({ amountSat: 100000, asset: 'nft' })).toBe(0)
  })

  it('5% 不返现概率 → rng=0.01 (<0.05) 返 0', () => {
    // 第一次 rng 用于 skipChance 判断, 命中 → 返 0
    const rng = seqRng([0.01, 0.5])
    expect(computeReward({ amountSat: 100000, asset: 'sats', rng })).toBe(0)
  })

  it('5% 边界: rng=0.05 (=threshold) 不跳过, 继续计算', () => {
    // 0.05 < 0.05 为 false, 继续算. 第二次 rng=0.5 → ratio=0.005+0.5*0.015=0.0125
    const rng = seqRng([0.05, 0.5])
    const r = computeReward({ amountSat: 100000, asset: 'sats', rng })
    // raw = floor(100000 * 0.0125) = 1250, 被 maxSats=500 钳制
    expect(r).toBe(500)
  })
})

describe('computeReward() — 随机比例区间 0.5%-2%', () => {
  it('rng=0 最小比例 0.5% → 25000*0.005=125 sats', () => {
    const rng = seqRng([0.5, 0])
    expect(computeReward({ amountSat: 25000, asset: 'sats', rng })).toBe(125)
  })

  it('rng=1 最大比例 2% → 25000*0.02=500 sats (刚好满 max)', () => {
    // 0.5 用于 skipChance 不跳过, 0.9999 约等于 1
    const rng = seqRng([0.5, 0.9999])
    const r = computeReward({ amountSat: 25000, asset: 'sats', rng })
    // ratio ≈ 0.005 + 0.9999 * 0.015 ≈ 0.02, 25000*0.02=500
    expect(r).toBeGreaterThanOrEqual(499)
    expect(r).toBeLessThanOrEqual(500)
  })

  it('rng=0.5 中位比例 1.25%', () => {
    const rng = seqRng([0.5, 0.5])
    const r = computeReward({ amountSat: 25000, asset: 'sats', rng })
    // ratio = 0.005 + 0.5*0.015 = 0.0125; 25000*0.0125 = 312.5 → 312
    expect(r).toBe(312)
  })
})

describe('computeReward() — 下限 10 sats 钳制', () => {
  it('amount=1000 + 0.5% ratio → raw=5 < 10 → 按下限 10 (如果 amount 够大)', () => {
    const rng = seqRng([0.5, 0])
    // 1000 * 0.005 = 5, < 10 → 因 1000 < 10*50=500 为假 (1000>=500), 所以返 minSats=10
    expect(computeReward({ amountSat: 1000, asset: 'sats', rng })).toBe(10)
  })

  it('amount<500 (minSats*50) + 小 ratio → 不返 (防 10% 返现离谱)', () => {
    const rng = seqRng([0.5, 0])
    // 100 * 0.005 = 0, < 10, 100<500 → 返 0 (不按下限)
    expect(computeReward({ amountSat: 100, asset: 'sats', rng })).toBe(0)
    // 499 亦不返
    expect(computeReward({ amountSat: 499, asset: 'sats', rng })).toBe(0)
  })

  it('amount=500 正好 → 返下限 10 (5 < 10 但 500>=500)', () => {
    const rng = seqRng([0.5, 0])
    expect(computeReward({ amountSat: 500, asset: 'sats', rng })).toBe(10)
  })
})

describe('computeReward() — 上限 500 sats 钳制', () => {
  it('大额 + 2% → 钳制到 500', () => {
    const rng = seqRng([0.5, 1])
    // 10,000,000 * 0.02 = 200,000 → 钳制 500
    expect(computeReward({ amountSat: 10_000_000, asset: 'sats', rng })).toBe(500)
  })

  it('自定义 maxSats=1000', () => {
    const rng = seqRng([0.5, 1])
    expect(computeReward({ amountSat: 10_000_000, asset: 'sats', rng, maxSats: 1000 })).toBe(1000)
  })
})

describe('computeReward() — 自定义参数', () => {
  it('minSats=50 maxSats=200', () => {
    const rng = seqRng([0.5, 1])
    expect(computeReward({
      amountSat: 10_000_000, asset: 'sats', rng, minSats: 50, maxSats: 200,
    })).toBe(200)
  })

  it('skipChance=1 → 总是跳过返 0', () => {
    const rng = seqRng([0.99, 0.5])
    expect(computeReward({ amountSat: 100000, asset: 'sats', rng, skipChance: 1 })).toBe(0)
  })

  it('skipChance=0 → 永不跳过', () => {
    const rng = seqRng([0, 0.5])
    // rng=0 < 0 false → 不跳过
    const r = computeReward({ amountSat: 100000, asset: 'sats', rng, skipChance: 0 })
    expect(r).toBeGreaterThan(0)
  })
})

describe('computeReward() — fungible 资产全部可返', () => {
  it('sats/brc20/runes 都能返现', () => {
    const rng = seqRng([0.5, 0.5])
    expect(computeReward({ amountSat: 10000, asset: 'sats', rng })).toBeGreaterThan(0)

    const rng2 = seqRng([0.5, 0.5])
    expect(computeReward({ amountSat: 10000, asset: 'brc20', rng: rng2 })).toBeGreaterThan(0)

    const rng3 = seqRng([0.5, 0.5])
    expect(computeReward({ amountSat: 10000, asset: 'runes', rng: rng3 })).toBeGreaterThan(0)
  })
})

describe('computeReward() — 默认 Math.random 也能跑 (smoke)', () => {
  it('不传 rng → 不 crash, 返 0 或 [10, 500]', () => {
    for (let i = 0; i < 20; i++) {
      const r = computeReward({ amountSat: 100000, asset: 'sats' })
      expect(r === 0 || (r >= 10 && r <= 500)).toBe(true)
    }
  })
})
