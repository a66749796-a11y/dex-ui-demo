/**
 * explorerUrl.test.ts — 区块浏览器 URL 拼接回归锁
 *
 * 散落全项目的硬编码 explorer URL 曾在 testnet/signet 下用户点链接跳 mainnet 404.
 * 这个 util 收口 + 测锁行为.
 *
 * [SAFETY-SCRUBBED] demo 默认 base 已从真实区块浏览器改为 https://example.invalid 占位符,
 *   测试断言同步更新为占位符, 不再指向真实网络.
 */
import { describe, it, expect } from 'vitest'
import {
  explorerUrl,
  txExplorerUrl,
  addressExplorerUrl,
  blockExplorerUrl,
  mempoolApiBase,
} from './explorerUrl'

describe('explorerUrl · 按 network 拼子路径', () => {
  it('livenet (默认) — 无子路径', () => {
    expect(txExplorerUrl('abc')).toBe('https://example.invalid/tx/abc')
    expect(addressExplorerUrl('bc1p'))
      .toBe('https://example.invalid/address/bc1p')
  })

  it('testnet — /testnet 子路径', () => {
    expect(txExplorerUrl('abc', 'testnet'))
      .toBe('https://example.invalid/testnet/tx/abc')
    expect(addressExplorerUrl('tb1q', 'testnet'))
      .toBe('https://example.invalid/testnet/address/tb1q')
  })

  it('signet — /signet 子路径', () => {
    expect(txExplorerUrl('abc', 'signet'))
      .toBe('https://example.invalid/signet/tx/abc')
  })

  it('kind=block 也能工作', () => {
    expect(explorerUrl('block', '0000abc', 'testnet'))
      .toBe('https://example.invalid/testnet/block/0000abc')
  })

  it('blockExplorerUrl shortcut — 支持 height (number) 和 hash (string)', () => {
    expect(blockExplorerUrl(850000))
      .toBe('https://example.invalid/block/850000')
    expect(blockExplorerUrl('0000abc', 'signet'))
      .toBe('https://example.invalid/signet/block/0000abc')
  })

  it('特殊字符被 encode (防 XSS / path injection)', () => {
    // address 里含 '?' '#' 会破路由, 必须 encode
    expect(addressExplorerUrl('bc1p?x=1', 'livenet'))
      .toBe('https://example.invalid/address/bc1p%3Fx%3D1')
  })
})

describe('mempoolApiBase · REST API base 按网络', () => {
  it('livenet (默认) — /api', () => {
    expect(mempoolApiBase()).toBe('https://example.invalid/api')
    expect(mempoolApiBase('livenet')).toBe('https://example.invalid/api')
  })

  it('testnet — /testnet/api', () => {
    expect(mempoolApiBase('testnet')).toBe('https://example.invalid/testnet/api')
  })

  it('signet — /signet/api', () => {
    expect(mempoolApiBase('signet')).toBe('https://example.invalid/signet/api')
  })

  it('拼广播端点: base + /tx', () => {
    // POST {base}/tx 广播; 回归锁: 确保 testnet 不会走 mainnet relay
    expect(`${mempoolApiBase('testnet')}/tx`)
      .toBe('https://example.invalid/testnet/api/tx')
  })

  it('拼地址 utxo 端点: base + /address/{addr}/utxo', () => {
    expect(`${mempoolApiBase('signet')}/address/tb1qfoo/utxo`)
      .toBe('https://example.invalid/signet/api/address/tb1qfoo/utxo')
  })
})
