import { describe, it, expect } from 'vitest'
import { decodeCalldata } from './txSimulator'

const TOKEN = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'  // USDC

describe('decodeCalldata ( D3)', () => {
  it('返回 null 对空 / 非标准 data', () => {
    expect(decodeCalldata(TOKEN, undefined)).toBeNull()
    expect(decodeCalldata(TOKEN, '0x')).toBeNull()
    expect(decodeCalldata(TOKEN, '0xdeadbeef')).toBeNull() // 未知 selector
  })

  it('解码 transfer(address, uint256)', () => {
    // transfer(0x1111…1111, 1000)
    const data =
      '0xa9059cbb' +
      '000000000000000000000000' + '1111111111111111111111111111111111111111' +
      '00000000000000000000000000000000000000000000000000000000000003e8'  // 1000
    const r = decodeCalldata(TOKEN, data)
    expect(r).toEqual({
      kind: 'transfer',
      token: TOKEN,
      to: '0x1111111111111111111111111111111111111111',
      amount: 1000n,
    })
  })

  it('解码 approve(address, uint256) — 普通额度', () => {
    // approve(0x222…222, 5000)
    const data =
      '0x095ea7b3' +
      '000000000000000000000000' + '2222222222222222222222222222222222222222' +
      '0000000000000000000000000000000000000000000000000000000000001388'  // 5000
    const r = decodeCalldata(TOKEN, data)
    expect(r?.kind).toBe('approve')
    expect(r?.spender).toBe('0x2222222222222222222222222222222222222222')
    expect(r?.amount).toBe(5000n)
    expect(r?.isUnlimited).toBe(false)
  })

  it('解码 approve unlimited — max uint256 标记 isUnlimited', () => {
    const data =
      '0x095ea7b3' +
      '000000000000000000000000' + '3333333333333333333333333333333333333333' +
      'f'.repeat(64)  // max uint256
    const r = decodeCalldata(TOKEN, data)
    expect(r?.kind).toBe('approve')
    expect(r?.isUnlimited).toBe(true)
  })

  it('解码 approve half-max 也视为 unlimited (常见 DEX 套路)', () => {
    // 2^255: 也算 unlimited
    const halfMax = (1n << 255n).toString(16).padStart(64, '0')
    const data =
      '0x095ea7b3' +
      '000000000000000000000000' + '4444444444444444444444444444444444444444' +
      halfMax
    const r = decodeCalldata(TOKEN, data)
    expect(r?.isUnlimited).toBe(true)
  })

  it('解码 transferFrom(from, to, amount)', () => {
    const data =
      '0x23b872dd' +
      '000000000000000000000000' + 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' +
      '000000000000000000000000' + 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' +
      '00000000000000000000000000000000000000000000000000000000000007d0'  // 2000
    const r = decodeCalldata(TOKEN, data)
    expect(r).toEqual({
      kind: 'transfer-from',
      token: TOKEN,
      from: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      to: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      amount: 2000n,
    })
  })

  it('解码 EIP-2612 permit(owner, spender, value, deadline, v, r, s)', () => {
    const data =
      '0xd505accf' +
      '000000000000000000000000' + 'cccccccccccccccccccccccccccccccccccccccc' + // owner
      '000000000000000000000000' + 'dddddddddddddddddddddddddddddddddddddddd' + // spender
      '00000000000000000000000000000000000000000000000000000000000003e8' +  // value 1000
      '0000000000000000000000000000000000000000000000000000000065f00000' +  // deadline
      '000000000000000000000000000000000000000000000000000000000000001b' +  // v
      '0000000000000000000000000000000000000000000000000000000000000000' +  // r
      '0000000000000000000000000000000000000000000000000000000000000000'    // s
    const r = decodeCalldata(TOKEN, data)
    expect(r?.kind).toBe('approve')
    expect(r?.spender).toBe('0xdddddddddddddddddddddddddddddddddddddddd')
    expect(r?.amount).toBe(1000n)
    expect(r?.isUnlimited).toBe(false)
  })

  it('数据长度不足 → 返回 null (defensive)', () => {
    expect(decodeCalldata(TOKEN, '0xa9059cbb' + 'aa')).toBeNull()
    expect(decodeCalldata(TOKEN, '0x23b872dd' + 'bb')).toBeNull()
  })
})
