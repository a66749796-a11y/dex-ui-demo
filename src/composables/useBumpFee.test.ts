import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

// 不能在 mock 之前 import composable, 否则 walletService mock 不生效
vi.mock('../wallet/local/walletService', () => ({
  bumpFee: vi.fn(),
  cpfpBump: vi.fn(),
}))
vi.mock('../wallet/evm/evmService', () => ({
  speedUpTx: vi.fn(),
}))
// useFeeRates 不能跑在 jsdom 外, 给个简单 mock
vi.mock('./useFeeRates', () => ({
  useFeeRates: () => ({
    rates: { value: { fast: 30, medium: 20, slow: 10, urgent: 50, source: 'mempool.space', fetchedAt: Date.now() } },
    loading: { value: false },
    error: { value: '' },
    refresh: vi.fn(),
    lastFetchedSec: () => 0,
  }),
}))

// jsdom 缺 IntersectionObserver — 但 useBumpFee 不需要
// 加 toast spy
const toastCalls: Array<{ kind: string; msg: string }> = []
vi.mock('../stores/useToastStore', () => ({
  toast: {
    info:    (msg: string) => { toastCalls.push({ kind: 'info', msg }) },
    success: (msg: string) => { toastCalls.push({ kind: 'success', msg }) },
    warn:    (msg: string) => { toastCalls.push({ kind: 'warn', msg }) },
    error:   (msg: string) => { toastCalls.push({ kind: 'error', msg }) },
  },
}))

import { useBumpFee } from './useBumpFee'
import * as walletService from '../wallet/local/walletService'
import { usePendingTxs } from './usePendingTxs'

describe('useBumpFee', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    toastCalls.length = 0
    vi.clearAllMocks()
    // 清空 pending list (该 composable 用 module-level state, 但 usePendingTxs 也是)
    const { pendingTxs } = usePendingTxs()
    pendingTxs.value = []
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('canBump: BTC 有 feeRate 才允许加速', () => {
    const { canBump } = useBumpFee()
    expect(canBump({ txid: 'a', timestamp: Date.now(), type: 'send', feeRate: 10 } as any)).toBe(true)
    expect(canBump({ txid: 'b', timestamp: Date.now(), type: 'send' } as any)).toBe(false)
    expect(canBump({ txid: 'c', timestamp: Date.now(), type: 'send', feeRate: 0 } as any)).toBe(false)
  })

  it('canBump: EVM 链总是允许', () => {
    const { canBump } = useBumpFee()
    expect(canBump({ txid: '0x1', timestamp: Date.now(), type: 'send', chainId: 'ethereum' } as any)).toBe(true)
    expect(canBump({ txid: '0x2', timestamp: Date.now(), type: 'send', chainId: 'arbitrum' } as any)).toBe(true)
  })

  it('canBump: 未知链不允许', () => {
    const { canBump } = useBumpFee()
    expect(canBump({ txid: 'x', timestamp: Date.now(), type: 'send', chainId: 'solana' } as any)).toBe(false)
  })

  it('onBumpClick(txid): pending list 没有 → toast info', () => {
    const { onBumpClick, bumpSheetOpen } = useBumpFee()
    onBumpClick('non-existent-txid')
    expect(bumpSheetOpen.value).toBe(false)
    expect(toastCalls.some(c => c.kind === 'info' && c.msg.includes('已不在 mempool'))).toBe(true)
  })

  it('onBumpClick(txid): 找到 pending 则打开 sheet', () => {
    const { pendingTxs } = usePendingTxs()
    pendingTxs.value = [{
      txid: 'abc', timestamp: Date.now(), type: 'send', feeRate: 10,
    } as any]
    const { onBumpClick, bumpSheetOpen, bumpTarget } = useBumpFee()
    onBumpClick('abc')
    expect(bumpSheetOpen.value).toBe(true)
    expect(bumpTarget.value?.txid).toBe('abc')
  })

  it('onBumpConfirm: BTC 成功 → toast success + markReplaced', async () => {
    vi.mocked(walletService.bumpFee).mockResolvedValue({
      oldTxid: 'old', newTxid: 'newxxx', oldFee: 1000, newFee: 2000,
      feeDelta: 1000, changeBefore: 5000, changeAfter: 4000,
    })
    const { pendingTxs } = usePendingTxs()
    pendingTxs.value = [{
      txid: 'old', timestamp: Date.now(), type: 'send', feeRate: 10,
    } as any]
    const { onBumpClick, onBumpConfirm } = useBumpFee()
    onBumpClick('old')
    await onBumpConfirm(20)
    expect(walletService.bumpFee).toHaveBeenCalledWith({ txid: 'old', newFeeRate: 20 })
    expect(toastCalls.some(c => c.kind === 'success' && c.msg.includes('已加速'))).toBe(true)
  })

  it('onBumpConfirm: RBF 未启用 → 自动 fallback CPFP + 成功 (D2)', async () => {
    vi.mocked(walletService.bumpFee).mockRejectedValue(
      new Error('原交易未启用 RBF (sequence ≥ 0xfffffffe)'),
    )
    vi.mocked(walletService.cpfpBump).mockResolvedValue({
      parentTxid: 'old',
      childTxid: 'childdeadbeef',
      parentFee: 1000, parentVb: 200,
      childFee: 3000, childVbEstimate: 120,
      combinedRate: 12.5,
      ownedVoutIndex: 1, ownedValue: 10000, childOutput: 7000,
    })
    const { pendingTxs } = usePendingTxs()
    pendingTxs.value = [{
      txid: 'old', timestamp: Date.now(), type: 'send', feeRate: 10,
    } as any]
    const { onBumpClick, onBumpConfirm } = useBumpFee()
    onBumpClick('old')
    await onBumpConfirm(20)
    // 两个都被调了
    expect(walletService.bumpFee).toHaveBeenCalled()
    expect(walletService.cpfpBump).toHaveBeenCalledWith({ txid: 'old', newFeeRate: 20 })
    // 提示 toast: 先 info (尝试中), 再 success (成功)
    expect(toastCalls.some(c => c.kind === 'info' && c.msg.includes('CPFP'))).toBe(true)
    expect(toastCalls.some(c => c.kind === 'success' && c.msg.includes('CPFP'))).toBe(true)
  })

  it('onBumpConfirm: RBF 未启用 + CPFP 也失败 → 友好错误 (D2)', async () => {
    vi.mocked(walletService.bumpFee).mockRejectedValue(new Error('原交易未启用 RBF'))
    vi.mocked(walletService.cpfpBump).mockRejectedValue(
      new Error('父交易中无属于本钱包的 output, 无法 CPFP (需接收方加速)'),
    )
    const { pendingTxs } = usePendingTxs()
    pendingTxs.value = [{
      txid: 'old', timestamp: Date.now(), type: 'send', feeRate: 10,
    } as any]
    const { onBumpClick, onBumpConfirm } = useBumpFee()
    onBumpClick('old')
    await onBumpConfirm(20)
    expect(toastCalls.some(c => c.kind === 'error' && c.msg.includes('无法加速'))).toBe(true)
  })

  it('onBumpConfirm: change 不足 → 友好错误', async () => {
    vi.mocked(walletService.bumpFee).mockRejectedValue(
      new Error('Change 余额 500 sats 不够支付额外 1000 sats 费用'),
    )
    const { pendingTxs } = usePendingTxs()
    pendingTxs.value = [{
      txid: 'old', timestamp: Date.now(), type: 'send', feeRate: 10,
    } as any]
    const { onBumpClick, onBumpConfirm } = useBumpFee()
    onBumpClick('old')
    await onBumpConfirm(20)
    expect(toastCalls.some(c => c.kind === 'error' && c.msg.includes('Change'))).toBe(true)
  })

  it('onBumpConfirm: 已确认 → toast info', async () => {
    vi.mocked(walletService.bumpFee).mockRejectedValue(
      new Error('交易已确认, 无法 RBF'),
    )
    const { pendingTxs } = usePendingTxs()
    pendingTxs.value = [{
      txid: 'old', timestamp: Date.now(), type: 'send', feeRate: 10,
    } as any]
    const { onBumpClick, onBumpConfirm } = useBumpFee()
    onBumpClick('old')
    await onBumpConfirm(20)
    expect(toastCalls.some(c => c.kind === 'info' && c.msg.includes('已确认'))).toBe(true)
  })

  it('onBumpCancel: 关闭 sheet + 清 target', () => {
    const { pendingTxs } = usePendingTxs()
    pendingTxs.value = [{
      txid: 'abc', timestamp: Date.now(), type: 'send', feeRate: 10,
    } as any]
    const { onBumpClick, onBumpCancel, bumpSheetOpen, bumpTarget } = useBumpFee()
    onBumpClick('abc')
    expect(bumpSheetOpen.value).toBe(true)
    onBumpCancel()
    expect(bumpSheetOpen.value).toBe(false)
    expect(bumpTarget.value).toBeNull()
  })
})
