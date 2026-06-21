/**
 * addressValidator.test.ts
 *
 * 覆盖 ( D3 fix, 2026-05):
 *   - isMainnetBtcAddress / isTestnetBtcAddress 分类
 *   - isValidBtcAddress 任意网络通过
 *   - isValidBtcAddressForNetwork 网络感知校验
 */
import { describe, it, expect } from 'vitest'
import {
  isMainnetBtcAddress,
  isTestnetBtcAddress,
  isValidBtcAddress,
  isValidBtcAddressForNetwork,
} from './addressValidator'

// 真实 (经验证) BTC 地址样本
const SAMPLES = {
  // mainnet
  legacyMain: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',  // P2PKH (创世块)
  p2shMain: '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy',     // P2SH
  bech32Main: 'bc1qe8grz79ej3ywxkfcdchrncfl5antlc9tzmy5c2',
  taprootMain: 'bc1p6krr936crt847gjk4prfn3n0e686jeqtn6cp04enr0y26jsmnnrq4lhz9j',
  // testnet
  legacyTest: 'mzBc4XEFSdzCDcTxAgf6EZXgsZWpztRhef',    // m-prefix P2PKH
  legacyTest2: 'n2eMqTT929pb1RDNuqEnxdaLau1rxy3efi',   // n-prefix P2PKH
  p2shTest: '2NCj5BtdYytJzXCKAjsLyDk4kPgB7TbjQF9',    // P2SH testnet
  bech32Test: 'tb1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3qccfmv3',
  taprootTest: 'tb1pqqqqp399et2xygdj5xreqhjjvcmzhxw4aywxecjdzew6hylgvsesf3hn0c',
}

describe('isMainnetBtcAddress', () => {
  it('legacy 1xxx', () => {
    expect(isMainnetBtcAddress(SAMPLES.legacyMain)).toBe(true)
  })
  it('p2sh 3xxx', () => {
    expect(isMainnetBtcAddress(SAMPLES.p2shMain)).toBe(true)
  })
  it('bech32 bc1q', () => {
    expect(isMainnetBtcAddress(SAMPLES.bech32Main)).toBe(true)
  })
  it('taproot bc1p', () => {
    expect(isMainnetBtcAddress(SAMPLES.taprootMain)).toBe(true)
  })
  it('拒绝 testnet 地址', () => {
    expect(isMainnetBtcAddress(SAMPLES.bech32Test)).toBe(false)
    expect(isMainnetBtcAddress(SAMPLES.legacyTest)).toBe(false)
    expect(isMainnetBtcAddress(SAMPLES.p2shTest)).toBe(false)
  })
  it('拒绝空 / 非地址', () => {
    expect(isMainnetBtcAddress('')).toBe(false)
    expect(isMainnetBtcAddress('not-an-address')).toBe(false)
  })
})

describe('isTestnetBtcAddress', () => {
  it('legacy m', () => {
    expect(isTestnetBtcAddress(SAMPLES.legacyTest)).toBe(true)
  })
  it('legacy n', () => {
    expect(isTestnetBtcAddress(SAMPLES.legacyTest2)).toBe(true)
  })
  it('p2sh 2xxx', () => {
    expect(isTestnetBtcAddress(SAMPLES.p2shTest)).toBe(true)
  })
  it('bech32 tb1q', () => {
    expect(isTestnetBtcAddress(SAMPLES.bech32Test)).toBe(true)
  })
  it('taproot tb1p', () => {
    expect(isTestnetBtcAddress(SAMPLES.taprootTest)).toBe(true)
  })
  it('拒绝 mainnet 地址', () => {
    expect(isTestnetBtcAddress(SAMPLES.bech32Main)).toBe(false)
    expect(isTestnetBtcAddress(SAMPLES.legacyMain)).toBe(false)
    expect(isTestnetBtcAddress(SAMPLES.p2shMain)).toBe(false)
  })
})

describe('isValidBtcAddress (任意网络)', () => {
  it('mainnet 通过', () => {
    expect(isValidBtcAddress(SAMPLES.bech32Main)).toBe(true)
    expect(isValidBtcAddress(SAMPLES.taprootMain)).toBe(true)
  })
  it('testnet 通过', () => {
    expect(isValidBtcAddress(SAMPLES.bech32Test)).toBe(true)
    expect(isValidBtcAddress(SAMPLES.taprootTest)).toBe(true)
  })
  it('空字符串 / 垃圾不通过', () => {
    expect(isValidBtcAddress('')).toBe(false)
    expect(isValidBtcAddress('   ')).toBe(false)
    expect(isValidBtcAddress('0xdeadbeef')).toBe(false)
  })
  it('trim 处理空白', () => {
    expect(isValidBtcAddress(`  ${SAMPLES.bech32Main}  `)).toBe(true)
  })
})

describe('isValidBtcAddressForNetwork (网络感知)', () => {
  it('livenet 接受 mainnet 地址', () => {
    expect(isValidBtcAddressForNetwork(SAMPLES.bech32Main, 'livenet')).toBe(true)
    expect(isValidBtcAddressForNetwork(SAMPLES.taprootMain, 'livenet')).toBe(true)
    expect(isValidBtcAddressForNetwork(SAMPLES.legacyMain, 'livenet')).toBe(true)
  })
  it('livenet 拒绝 testnet 地址 (核心修复)', () => {
    expect(isValidBtcAddressForNetwork(SAMPLES.bech32Test, 'livenet')).toBe(false)
    expect(isValidBtcAddressForNetwork(SAMPLES.taprootTest, 'livenet')).toBe(false)
    expect(isValidBtcAddressForNetwork(SAMPLES.legacyTest, 'livenet')).toBe(false)
  })
  it('testnet 接受 testnet 地址', () => {
    expect(isValidBtcAddressForNetwork(SAMPLES.bech32Test, 'testnet')).toBe(true)
    expect(isValidBtcAddressForNetwork(SAMPLES.taprootTest, 'testnet')).toBe(true)
    expect(isValidBtcAddressForNetwork(SAMPLES.p2shTest, 'testnet')).toBe(true)
  })
  it('testnet 拒绝 mainnet 地址 (核心修复)', () => {
    expect(isValidBtcAddressForNetwork(SAMPLES.bech32Main, 'testnet')).toBe(false)
    expect(isValidBtcAddressForNetwork(SAMPLES.taprootMain, 'testnet')).toBe(false)
  })
  it('signet 与 testnet 等价 (前缀相同)', () => {
    expect(isValidBtcAddressForNetwork(SAMPLES.bech32Test, 'signet')).toBe(true)
    expect(isValidBtcAddressForNetwork(SAMPLES.bech32Main, 'signet')).toBe(false)
  })
  it('空 / 垃圾全部拒绝', () => {
    expect(isValidBtcAddressForNetwork('', 'livenet')).toBe(false)
    expect(isValidBtcAddressForNetwork('   ', 'livenet')).toBe(false)
    expect(isValidBtcAddressForNetwork('not-an-address', 'testnet')).toBe(false)
  })
})
