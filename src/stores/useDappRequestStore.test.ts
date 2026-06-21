import { describe, it, expect, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useDappRequestStore } from './useDappRequestStore'

describe('useDappRequestStore ( D1)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('submit request-permissions → active 被填充', () => {
    const s = useDappRequestStore()
    const p = s.submit<string[]>({
      type: 'request-permissions',
      origin: 'https://dapp.example',
      capabilities: ['accounts', 'sign'],
    })
    // Promise 应是挂起的 (未 approve/reject)
    expect(p).toBeInstanceOf(Promise)
    expect(s.active).not.toBeNull()
    expect(s.active?.type).toBe('request-permissions')
    expect(s.active?.origin).toBe('https://dapp.example')
    expect((s.active as any).capabilities).toEqual(['accounts', 'sign'])
    expect(s.active?.id).toMatch(/^req-/)
    expect(s.active?.createdAt).toBeGreaterThan(0)
  })

  it('submit sign-psbt 变体', () => {
    const s = useDappRequestStore()
    s.submit<string>({
      type: 'sign-psbt',
      origin: 'https://magiceden.io',
      psbtBase64: 'cHNidP8BAH0CAAAAAZWfp+E4...',
      options: { autoFinalized: false },
    })
    expect(s.active?.type).toBe('sign-psbt')
    expect((s.active as any).psbtBase64.startsWith('cHNidP8')).toBe(true)
    expect((s.active as any).options.autoFinalized).toBe(false)
  })

  it('submit sign-message 变体 + EIP-712 typedData', () => {
    const s = useDappRequestStore()
    s.submit<string>({
      type: 'sign-message',
      origin: 'https://uniswap.org',
      message: '{"domain":...}',
      signType: 'ecdsa',
      typedData: {
        domain: { name: 'Uniswap', chainId: 1 },
        types: { EIP712Domain: [], Permit: [] },
        primaryType: 'Permit',
        message: { owner: '0xabc' },
      },
    })
    expect(s.active?.type).toBe('sign-message')
    expect((s.active as any).signType).toBe('ecdsa')
    expect((s.active as any).typedData?.primaryType).toBe('Permit')
  })

  it('submit send-evm-tx 变体 (D1 新增)', () => {
    const s = useDappRequestStore()
    s.submit<string>({
      type: 'send-evm-tx',
      origin: 'https://app.uniswap.org',
      chainId: 'ethereum',
      to: '0x1111111254EEB25477B68fb85Ed929f73A960582',
      value: '0x0',
      data: '0x7c025200deadbeef',
      gas: 150000,
    })
    expect(s.active?.type).toBe('send-evm-tx')
    expect((s.active as any).chainId).toBe('ethereum')
    expect((s.active as any).to).toBe('0x1111111254EEB25477B68fb85Ed929f73A960582')
    expect((s.active as any).data).toBe('0x7c025200deadbeef')
    expect((s.active as any).gas).toBe(150000)
  })

  it('submit send-bitcoin 变体', () => {
    const s = useDappRequestStore()
    s.submit<string>({
      type: 'send-bitcoin',
      origin: 'https://ordinals.market',
      toAddress: 'bc1q...',
      satoshis: 10000,
      feeRate: 20,
    })
    expect(s.active?.type).toBe('send-bitcoin')
    expect((s.active as any).satoshis).toBe(10000)
  })

  it('submit send-inscription 变体', () => {
    const s = useDappRequestStore()
    s.submit<string>({
      type: 'send-inscription',
      origin: 'https://magiceden.io',
      toAddress: 'bc1q...',
      inscriptionId: '1234abcd...i0',
    })
    expect(s.active?.type).toBe('send-inscription')
    expect((s.active as any).inscriptionId).toBe('1234abcd...i0')
  })

  it('approve 解析 Promise + 推进队列', async () => {
    const s = useDappRequestStore()
    const p1 = s.submit<number>({
      type: 'request-permissions',
      origin: 'https://dapp1',
      capabilities: ['accounts'],
    })
    const p2 = s.submit<number>({
      type: 'sign-message',
      origin: 'https://dapp2',
      message: 'hi',
    })
    // 第一个 active, 第二个进队列
    expect(s.active?.origin).toBe('https://dapp1')
    expect(s.queue.length).toBe(1)

    s.approve(42)
    await expect(p1).resolves.toBe(42)

    // 第二个应变成 active
    expect(s.active?.origin).toBe('https://dapp2')
    expect(s.queue.length).toBe(0)

    s.approve(99)
    await expect(p2).resolves.toBe(99)
    expect(s.active).toBeNull()
  })

  it('reject 拒绝 Promise', async () => {
    const s = useDappRequestStore()
    const p = s.submit({
      type: 'request-permissions',
      origin: 'https://x',
      capabilities: ['sign'],
    })
    s.reject('用户拒绝')
    await expect(p).rejects.toThrow('用户拒绝')
    expect(s.active).toBeNull()
  })

  it('clearAll 拒绝当前 + 队列所有 pending', async () => {
    const s = useDappRequestStore()
    const p1 = s.submit({ type: 'request-permissions', origin: 'a', capabilities: ['accounts'] })
    const p2 = s.submit({ type: 'sign-message', origin: 'b', message: 'm' })
    const p3 = s.submit({ type: 'sign-message', origin: 'c', message: 'n' })
    s.clearAll('钱包锁定')
    await expect(p1).rejects.toThrow('钱包锁定')
    await expect(p2).rejects.toThrow('钱包锁定')
    await expect(p3).rejects.toThrow('钱包锁定')
    expect(s.active).toBeNull()
    expect(s.queue.length).toBe(0)
  })

  it('updateActive 填补 PSBT diff 不触发 resolver', () => {
    const s = useDappRequestStore()
    s.submit({
      type: 'sign-psbt',
      origin: 'x',
      psbtBase64: 'abc',
    })
    expect((s.active as any).diff).toBeUndefined()
    s.updateActive({ diff: { inputs: [], outputs: [], netSats: 0, feeSats: 0 } as any })
    expect((s.active as any).diff).toBeTruthy()
  })
})

// ============================================================
// Bug 83: 队列 DoS / 疲劳钓鱼防护
//   - MAX_QUEUE_PER_ORIGIN = 8 (active + queued, 同 origin)
//   - MAX_QUEUE_TOTAL = 24 (active + queued, 全部)
//   - 超额 reject 给 EIP-1474 code -32005
// ============================================================
describe('Bug 83: submit 队列 DoS 防护', () => { 
  beforeEach(() => { setActivePinia(createPinia()) })
  const makeReq = (origin: string) =>
    ({ type: 'sign-message' as const, origin, message: 'm' })

  /**
   * 立即挂 .catch 静音 unhandled rejection — pinia Proxy.wrappedAction
   * 会把 resolver.reject 同步派发, 等到 await Promise.allSettled 已经晚了.
   */
  function submitSilent<T = unknown>(s: ReturnType<typeof useDappRequestStore>, req: any): Promise<T> {
    const p = s.submit<T>(req)
    p.catch(() => { /* silence */ })
    return p
  }

  /** 用 try/catch 捕获 reject 值 (Error 实例 message 不可被 toMatchObject 匹配) */
  async function caught(p: Promise<unknown>): Promise<any> {
    try { await p; throw new Error('应该 reject 却 resolve') }
    catch (e) { return e }
  }

  it('单 origin 达到 8 个 (1 active + 7 queued) 仍可接受; 第 9 个 reject', async () => {
    const s = useDappRequestStore()
    for (let i = 0; i < 8; i++) submitSilent(s, makeReq('https://evil.xyz'))
    expect(s.active?.origin).toBe('https://evil.xyz')
    expect(s.queue.length).toBe(7)

    // 第 9 个应被 reject, 队列长度不变
    const err = await caught(submitSilent(s, makeReq('https://evil.xyz')))
    expect(err.code).toBe(-32005)
    expect(err.message).toContain('https://evil.xyz')
    expect(err.message).toContain('8')
    expect(s.queue.length).toBe(7)
  })

  it('origin A 占 8 个不影响 origin B 独立入队', async () => {
    const s = useDappRequestStore()
    for (let i = 0; i < 8; i++) submitSilent(s, makeReq('https://a.com'))
    // origin B 的第 1 个应成功入队 (total 9 < 24, per-origin 1 < 8)
    submitSilent(s, makeReq('https://b.com'))
    expect(s.queue.length).toBe(8) // 7 from A + 1 from B

    // 但 origin A 再来一个仍然被拒
    const err = await caught(submitSilent(s, makeReq('https://a.com')))
    expect(err.code).toBe(-32005)
    expect(err.message).toContain('https://a.com')
  })

  it('总队列达 24 (跨 origin 各 3 × 8 个) 后第 25 个 reject', async () => {
    const s = useDappRequestStore()
    // 3 个 origin × 8 = 24, 不触发 per-origin 限制
    for (const origin of ['https://o1.com', 'https://o2.com', 'https://o3.com']) {
      for (let i = 0; i < 8; i++) submitSilent(s, makeReq(origin))
    }
    expect(s.active).not.toBeNull()
    expect(s.queue.length).toBe(23) // 24 - 1 active

    // 第 25 个 (新 origin, per-origin 0/8 OK, 但 total 24/24 满)
    const err = await caught(submitSilent(s, makeReq('https://o4.com')))
    expect(err.code).toBe(-32005)
    expect(err.message).toContain('24')
  })

  it('approve 释放 slot 后同 origin 可再入队', async () => {
    const s = useDappRequestStore()
    const p1 = submitSilent<string>(s, makeReq('https://site.com'))
    for (let i = 1; i < 8; i++) submitSilent(s, makeReq('https://site.com'))
    // 第 9 次先试探一下: 确认被拒
    const rejErr = await caught(submitSilent(s, makeReq('https://site.com')))
    expect(rejErr.code).toBe(-32005)

    // approve 当前 active, 队列前进
    s.approve('ok')
    await expect(p1).resolves.toBe('ok')
    expect(s.queue.length).toBe(6) // 原 7 - 1 被移入 active

    // 现在 per-origin = 7 (1 active + 6 queue), 第 9 次应能入队
    submitSilent(s, makeReq('https://site.com'))
    expect(s.queue.length).toBe(7) // 6 + 1
  })

  it('reject 释放 slot 同理能复用', async () => {
    const s = useDappRequestStore()
    const first = submitSilent(s, makeReq('https://x.com'))
    for (let i = 1; i < 8; i++) submitSilent(s, makeReq('https://x.com'))

    s.reject('user rejected') // active reject, 队列前进
    await expect(first).rejects.toThrow('user rejected')
    // per-origin 回到 7, 可再入队
    submitSilent(s, makeReq('https://x.com'))
    expect(s.queue.length).toBe(7)
  })

  it('origin 缺失时归 "unknown" 桶, 同样受 8 限制', async () => {
    const s = useDappRequestStore()
    // origin: '' → falsy → (req as any).origin ?? 'unknown' → 'unknown' ✗
    //   注意: `'' ?? 'unknown'` = `''` (?? 只在 null/undefined 回退)
    //   所以空字符串不会归 unknown. 用 undefined 才触发 'unknown' 桶.
    for (let i = 0; i < 8; i++) {
      submitSilent(s, { type: 'sign-message', origin: undefined, message: 'm' })
    }
    const err = await caught(
      submitSilent(s, { type: 'sign-message', origin: undefined, message: 'm' }),
    )
    expect(err.code).toBe(-32005)
    expect(err.message).toContain('unknown')
  })
})
