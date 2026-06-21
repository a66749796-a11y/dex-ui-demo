/**
 * usePendingTxs.test.ts
 *
 *  回归: PendingTx 的 `network` 字段必须被 addPendingTx 透传保留,
 * usePendingTxWatcher 才能按 network 切 mempool.space 子路径 (避免 testnet tx
 * 永远 404 → 30 分钟后被错误标 'failed').
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { usePendingTxs } from './usePendingTxs'

describe('usePendingTxs · network 字段透传 ()', () => {
  beforeEach(() => {
    const { pendingTxs } = usePendingTxs()
    pendingTxs.value = []
    // 同时清理 localStorage, 避免跨 test 污染
    try { localStorage.removeItem('dex.pendingTxs.v1') } catch {}
  })

  it('addPendingTx 保留 network: livenet', () => {
    const { addPendingTx, pendingTxs } = usePendingTxs()
    addPendingTx({
      txid: 'aa'.repeat(32),
      chainId: 'bitcoin',
      type: 'send',
      network: 'livenet',
    })
    expect(pendingTxs.value[0]?.network).toBe('livenet')
  })

  it('addPendingTx 保留 network: testnet', () => {
    const { addPendingTx, pendingTxs } = usePendingTxs()
    addPendingTx({
      txid: 'bb'.repeat(32),
      chainId: 'bitcoin',
      type: 'send',
      network: 'testnet',
    })
    expect(pendingTxs.value[0]?.network).toBe('testnet')
  })

  it('addPendingTx 保留 network: signet', () => {
    const { addPendingTx, pendingTxs } = usePendingTxs()
    addPendingTx({
      txid: 'cc'.repeat(32),
      chainId: 'bitcoin',
      type: 'send',
      network: 'signet',
    })
    expect(pendingTxs.value[0]?.network).toBe('signet')
  })

  it('未传 network 时字段为 undefined (向后兼容旧数据)', () => {
    const { addPendingTx, pendingTxs } = usePendingTxs()
    addPendingTx({
      txid: 'dd'.repeat(32),
      chainId: 'bitcoin',
      type: 'send',
    })
    // watcher 会用 `tx.network ?? 'livenet'` 兜底, 所以这里 undefined OK
    expect(pendingTxs.value[0]?.network).toBeUndefined()
  })
})
