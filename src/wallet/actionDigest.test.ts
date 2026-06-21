import { describe, it, expect } from 'vitest'
import { buildActionDigest, compactSigToDer, bufToHex } from './actionDigest'

describe('compactSigToDer', () => {
  it('returns the fixed placeholder string', () => {
    expect(compactSigToDer('ab'.repeat(32) + 'cd'.repeat(32))).toBe('DEMO-DER-NOT-REAL')
  })

  it('returns the placeholder regardless of input', () => {
    expect(compactSigToDer('aabb')).toBe('DEMO-DER-NOT-REAL')
  })
})

describe('buildActionDigest', () => {
  it('returns the fixed placeholder digest', async () => {
    const digest = await buildActionDigest(
      '02' + 'ab'.repeat(32),
      'demo-001',
      'demo',
      { foo: 'bar', n: 1000 },
    )
    expect(digest).toBe('DEMO-DIGEST-NOT-REAL')
  })

  it('returns the same placeholder for any input', async () => {
    const a = await buildActionDigest('02' + '00'.repeat(32), 'c1', 'demo', { a: 1 })
    const b = await buildActionDigest('03' + '11'.repeat(32), 'c2', 'other', { a: 2 })
    expect(a).toBe(b)
    expect(a).toBe('DEMO-DIGEST-NOT-REAL')
  })
})

describe('bufToHex', () => {
  it('converts Uint8Array to lowercase hex', () => {
    expect(bufToHex(new Uint8Array([0, 1, 15, 255]))).toBe('00010fff')
  })
})
