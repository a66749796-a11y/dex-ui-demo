/**
 * satRarity.test.ts — Ordinal Theory 算法验证
 *
 * 测试值与 ordinals.com `/r/sat/<num>` + ord cli 输出对照.
 * 数据来源:
 *   - sat 0 (creation, "nvtdijuwxlp" name) — 创世块第一颗 sat
 *   - sat 5_000_000_000 — block 1 第一颗 (uncommon)
 *   - sat 1_050_000_000_000_000 — block 210000 第一颗 = epoch 1 起点 (epic, 因为 minute=0 third=0)
 *   - sat 1_575_000_000_000_000 — block 420000 第一颗 = epoch 2 起点 (epic)
 *   - sat at block 2016 (period 1 起点)
 *   - sat at cycle 1 起点 (block 1260000) — cycle 起点 (legendary, 因 minute=0 second=0 third=0)
 */
import { describe, it, expect } from 'vitest'
import { computeSat, satName, SAT_SUPPLY } from './satRarity'

describe('computeSat — 创世 / 边界', () => {
  it('sat 0 = mythic (创世第一颗)', () => {
    const r = computeSat(0)
    expect(r.rarity).toBe('mythic')
    expect(r.block).toBe(0)
    expect(r.offset).toBe(0)
    expect(r.cycle).toBe(0)
    expect(r.epoch).toBe(0)
    expect(r.period).toBe(0)
    expect(r.decimal).toBe('0.0')
    expect(r.degree).toBe('0°0′0″0‴')
  })

  it('sat 1 = common (创世第二颗)', () => {
    const r = computeSat(1)
    expect(r.rarity).toBe('common')
    expect(r.block).toBe(0)
    expect(r.offset).toBe(1)
  })

  it('sat 5e9 = uncommon (block 1 第一颗, third=0 但其他非 0)', () => {
    const r = computeSat(5_000_000_000)
    expect(r.rarity).toBe('uncommon')
    expect(r.block).toBe(1)
    expect(r.offset).toBe(0)
  })

  it('sat 5e9+1 = common', () => {
    const r = computeSat(5_000_000_001)
    expect(r.rarity).toBe('common')
    expect(r.block).toBe(1)
    expect(r.offset).toBe(1)
  })
})

describe('computeSat — difficulty period (rare)', () => {
  it('block 2016 第一颗 = rare (period offset=0, third=0)', () => {
    // epoch 0 subsidy = 5e9, block 2016 起始 sat = 2016 * 5e9 = 1.008e13
    const sat = 2016n * 5_000_000_000n
    const r = computeSat(sat)
    expect(r.rarity).toBe('rare')
    expect(r.block).toBe(2016)
    expect(r.offset).toBe(0)
    expect(r.period).toBe(1)
  })
})

describe('computeSat — epoch (epic)', () => {
  it('block 210000 第一颗 = epic (epoch 1 起点)', () => {
    // epoch 0 满: 210000 * 5e9 = 1.05e15 sat 总数
    const sat = 1_050_000_000_000_000n  // = 210000 * 5e9
    const r = computeSat(sat)
    expect(r.rarity).toBe('epic')
    expect(r.block).toBe(210_000)
    expect(r.offset).toBe(0)
    expect(r.epoch).toBe(1)
    expect(r.cycle).toBe(0)
  })

  it('epoch 1 第二个 block (block 210001) = uncommon', () => {
    // epoch 1 subsidy = 2.5e9, sat = 1.05e15 + 2.5e9
    const sat = 1_050_000_000_000_000n + 2_500_000_000n
    const r = computeSat(sat)
    expect(r.rarity).toBe('uncommon')
    expect(r.block).toBe(210_001)
    expect(r.offset).toBe(0)
  })
})

describe('computeSat — cycle (legendary)', () => {
  it('cycle 1 起点 (block 6*210000 = 1260000) = legendary', () => {
    // cycle 间隔 = 6 epochs. block 1260000 是 cycle 1 起点.
    // 此 block 处于 epoch 6, subsidy = COIN >> 6 = 78125000
    // sat = sum(epoch 0..5 sats) = sum(210000 * 5e9 / 2^e for e in 0..5)
    //     = 210000 * 5e9 * (1 + 1/2 + 1/4 + 1/8 + 1/16 + 1/32)
    //     = 210000 * 5e9 * 63/32
    //     ≈ 2.067e15
    let satStart = 0n
    for (let e = 0; e < 6; e++) {
      satStart += 210_000n * (50n * 100_000_000n >> BigInt(e))
    }
    const r = computeSat(satStart)
    expect(r.rarity).toBe('legendary')
    expect(r.block).toBe(6 * 210_000)
    expect(r.offset).toBe(0)
    expect(r.cycle).toBe(1)
    expect(r.epoch).toBe(6)
  })
})

describe('computeSat — degree 字符串', () => {
  it('sat 0 degree = "0°0′0″0‴"', () => {
    expect(computeSat(0).degree).toBe('0°0′0″0‴')
  })

  it('sat 5e9 degree = "0°1′1″0‴" (block 1, period offset 1)', () => {
    // block 1: epoch 内偏移 = 1 (minute), period 内偏移 = 1 (second), third = 0
    expect(computeSat(5_000_000_000).degree).toBe('0°1′1″0‴')
  })

  it('sat 5e9+5 degree = "0°1′1″5‴"', () => {
    expect(computeSat(5_000_000_005).degree).toBe('0°1′1″5‴')
  })
})

describe('computeSat — decimal', () => {
  it('sat 0 decimal = "0.0"', () => {
    expect(computeSat(0).decimal).toBe('0.0')
  })

  it('sat 5e9+42 decimal = "1.42"', () => {
    expect(computeSat(5_000_000_042).decimal).toBe('1.42')
  })
})

describe('satName — Ordinal name 算法', () => {
  it('sat 0 = "nvtdijuwxlp" (创世块第一颗的官方 name)', () => {
    // ord cli 验证: ord wallet sat 0 → name: nvtdijuwxlp
    expect(satName(0n)).toBe('nvtdijuwxlp')
  })

  it('sat (SUPPLY-1) = "a" (最后一颗 sat)', () => {
    expect(satName(SAT_SUPPLY - 1n)).toBe('a')
  })

  it('sat (SUPPLY-2) = "b"', () => {
    expect(satName(SAT_SUPPLY - 2n)).toBe('b')
  })

  it('sat (SUPPLY-27) = "aa"', () => {
    expect(satName(SAT_SUPPLY - 27n)).toBe('aa')
  })

  it('sat (SUPPLY-26) = "z"', () => {
    expect(satName(SAT_SUPPLY - 26n)).toBe('z')
  })
})

describe('computeSat — 异常处理', () => {
  it('负数 → 抛 RangeError', () => {
    expect(() => computeSat(-1)).toThrow(RangeError)
  })

  it('超过 SUPPLY → 抛 RangeError', () => {
    expect(() => computeSat(SAT_SUPPLY)).toThrow(RangeError)
    expect(() => computeSat(SAT_SUPPLY + 1n)).toThrow(RangeError)
  })

  it('SUPPLY-1 (最后一颗 sat) 不抛', () => {
    expect(() => computeSat(SAT_SUPPLY - 1n)).not.toThrow()
  })

  it('支持 bigint 输入', () => {
    expect(computeSat(0n).rarity).toBe('mythic')
    expect(computeSat(BigInt(5_000_000_000)).rarity).toBe('uncommon')
  })
})

describe('computeSat — 真实 inscription sat 数据交叉验证', () => {
  it('sat 391707590568 (mainnet 实测): block ≈ 78, offset ≈ 391707590568 - 78*5e9', () => {
    // 来自之前 curl: inscription 3ffe1e0c... 的 sat = 391707590568
    // height = floor(391707590568 / 5e9) = 78 (block 78)
    // offset = 391707590568 - 78 * 5e9 = 391707590568 - 390000000000 = 1707590568
    const r = computeSat(391_707_590_568)
    expect(r.block).toBe(78)
    expect(r.offset).toBe(1_707_590_568)
    expect(r.rarity).toBe('common')
    expect(r.epoch).toBe(0)
    expect(r.cycle).toBe(0)
    expect(r.period).toBe(0)  // block 78 < 2016
  })
})
