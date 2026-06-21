/**
 * usePendingTxWatcher.ts — pending tx 自动监控 (mempool poller).
 *
 * 当前 pendingTxs 写入后状态永远停留在 'broadcasting'. 本 composable 定期 poll
 * 每条链的 RPC 检查交易是否上链, 自动更新 status:
 *   broadcasting → mempool (RPC 返回了 tx 但 blockNumber=null)
 *   mempool → confirmed (blockNumber 非空)
 *   未找到超过 30 分钟 → failed (可能被 drop)
 *
 * 调用方:
 *   - main.ts 启动时 startPendingTxWatcher() (全局单例)
 *   - 30s 一轮, 仅 poll status==broadcasting/mempool 的 tx
 *
 * 不依赖任何外部 API, 完全用各链官方 RPC.
 */

import { usePendingTxs } from './usePendingTxs'

const POLL_INTERVAL_MS = 30 * 1000      // 30s 一轮
const FAILED_THRESHOLD_MS = 30 * 60_000 // 30 分钟未上链视作 failed

// [SAFETY-SCRUBBED] 原本这里维护一张真实链 RPC 端点表 (ethereum/bsc/polygon/
// arbitrum/optimism/base/avalanche 公共 RPC + Solana / Tron 节点) 供 pollOnce
// 轮询确认 tx 状态. 本 demo 为 mock-only, 该表与所有真实节点请求已整体移除.

let timer: number | null = null
let isRunning = false

/**
 * 启动定时轮询. 重复调用安全 (只启一个 timer).
 */
export function startPendingTxWatcher(): void {
  if (timer !== null) return
  // 启动时先跑一轮
  pollOnce().catch((e) => console.warn('[tx-watcher] first poll failed:', e))
  timer = window.setInterval(() => {
    pollOnce().catch((e) => console.warn('[tx-watcher] poll failed:', e))
  }, POLL_INTERVAL_MS)
}

export function stopPendingTxWatcher(): void {
  if (timer !== null) {
    window.clearInterval(timer)
    timer = null
  }
}

/** 类型 → 中文标签 */
function labelType(t: string): string {
  return ({
    mint: '铸造',
    buy: '购买',
    list: '挂单',
    cancel: '取消挂单',
    transfer: '转账',
    send: '发送',
    swap: '兑换',
    approve: '授权',
  } as Record<string, string>)[t] || '交易'
}

/**
 * 弹 toast (lazy import 避免 store 循环依赖).
 * 失败静默 — toast 只是 UX, 不能影响 watcher 主流程.
 */
function notify(level: 'success' | 'error' | 'info', tx: { ticker?: string; txid: string }, msg: string): void {
  import('../stores/useToastStore').then(({ toast }) => {
    const tag = tx.ticker ? `[${tx.ticker}] ` : ''
    const fullMsg = `${tag}${msg}`
    if (level === 'success') toast.success(fullMsg)
    else if (level === 'error') toast.error(fullMsg)
    else toast.info?.(fullMsg)
  }).catch(() => { /* 无 toast 也无所谓 */ })
}

/**
 * 单轮轮询.
 *
 * [SAFETY-SCRUBBED] 本 demo 为 mock-only: 不向任何真实链 RPC / mempool.space /
 * Solana / Tron / EVM 节点发请求. 原本会 poll 真实网络确认 tx 状态的逻辑已移除.
 * 仅保留纯本地的"超时未上链 → failed"演示逻辑 (不发网络请求), 以便 UI 徽章
 * 仍能体现状态流转. confirmed 转换由 UI / mock 流程自行驱动.
 */
async function pollOnce(): Promise<void> {
  if (isRunning) return  // 防止上一轮还没结束
  isRunning = true
  try {
    const { pendingTxs, updateTx } = usePendingTxs()
    const txs = pendingTxs.value.filter(t =>
      !t.status || t.status === 'broadcasting' || t.status === 'mempool'
    )
    if (txs.length === 0) return

    // 纯本地状态推进, 不发任何真实网络请求.
    for (const tx of txs) {
      const age = Date.now() - tx.timestamp
      if (age > FAILED_THRESHOLD_MS && tx.status !== 'failed') {
        updateTx(tx.txid, { status: 'failed' })
        notify('error', tx, `${labelType(tx.type)}超时未上链 (可能被替换或丢弃)`)
      }
    }
  } finally {
    isRunning = false
  }
}
