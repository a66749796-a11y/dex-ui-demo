/**
 * usePendingTxs.ts — 跨页面共享的「待确认交易」追踪.
 *
 * 用户提交 BRC-20 mint / 铭文买入 / 挂单 撤单 等交易后:
 *   addPendingTx({ txid, type, ticker?, amount?, ... })
 *
 * BtcWalletPage / OrdersPage / 任意页面都能 reactive 读到
 * pendingTxs.value & pendingCount.value 来显示徽章.
 *
 * 数据持久化在 localStorage (同标签页关闭后还在).
 * 实际场景: 应每隔 30s 拉一次 mempool/api 检查 status, 已确认就移除.
 */

import { ref, computed } from 'vue'

export interface PendingTx {
  txid: string
  /**
   * 链 id (默认 bitcoin, 向后兼容).
   * 影响: explorer URL, RBF 模式 (BTC sequence vs EVM nonce+gasPrice).
   */
  chainId?: string
  type: 'mint' | 'buy' | 'list' | 'cancel' | 'transfer' | 'send' | 'swap' | 'approve'
  ticker?: string
  amount?: number
  totalSats?: number
  /** 提交时间戳 (ms) */
  timestamp: number
  /** 状态 */
  status?: 'broadcasting' | 'mempool' | 'confirmed' | 'failed' | 'replaced'
  /** 提交时使用的费率 (sat/vB for BTC; gwei for EVM 显示用) */
  feeRate?: number
  /** 是否启用了 RBF (BTC sequence < 0xfffffffe) */
  rbfEnabled?: boolean
  /** RBF 链路: 如果是替换交易, 指向被替换的 txid */
  replacedBy?: string
  /** 反向: 如果被替换, 指向新 txid */
  replaces?: string
  /** 接收方地址 (用于 RBF 重构 tx) */
  toAddress?: string
  // ─── EVM 专用 (链 RBF / cancel 用) ───
  /** EVM nonce (跟着 from address 累加) */
  nonce?: number
  /** EVM gasPrice (hex), 用于 1.5x 计算 */
  gasPriceHex?: string
  /**
   * : BTC 网络 ('livenet' | 'testnet' | 'signet').
   * 旧数据没这字段, 默认 livenet (向后兼容).
   * watcher 用这字段决定 mempool.space 子路径, 避免 testnet tx 被 mainnet 404
   * 误判 "30 分钟超时 → failed" (data corruption).
   */
  network?: 'livenet' | 'testnet' | 'signet'
}

const STORAGE_KEY = 'dex.pendingTxs.v1'
const MAX_PENDING = 50

function load(): PendingTx[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    // 自动清理 24h 之前的 (假设区块已确认或失败)
    const cutoff = Date.now() - 24 * 3600 * 1000
    return arr.filter((t: PendingTx) => t && t.timestamp > cutoff)
  } catch {
    return []
  }
}

function save(arr: PendingTx[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(arr.slice(-MAX_PENDING)))
  } catch { /* 静默 */ }
}

const pendingTxs = ref<PendingTx[]>(load())

export function usePendingTxs() {
  const pendingCount = computed(() =>
    pendingTxs.value.filter(t => t.status !== 'confirmed' && t.status !== 'failed').length
  )

  function addPendingTx(tx: Omit<PendingTx, 'timestamp' | 'status'> & { status?: PendingTx['status'] }) {
    pendingTxs.value.push({
      ...tx,
      timestamp: Date.now(),
      status: tx.status ?? 'mempool',
    })
    save(pendingTxs.value)
  }

  function markConfirmed(txid: string) {
    const t = pendingTxs.value.find(x => x.txid === txid)
    if (t) { t.status = 'confirmed'; save(pendingTxs.value) }
  }

  function markFailed(txid: string) {
    const t = pendingTxs.value.find(x => x.txid === txid)
    if (t) { t.status = 'failed'; save(pendingTxs.value) }
  }

  /**
   * RBF 替换: 老 tx 标记 'replaced', replacedBy 指向新 tx.
   * 同时把新 tx 加入列表, replaces 指向老 tx.
   */
  function markReplaced(oldTxid: string, newTx: Omit<PendingTx, 'timestamp' | 'status'> & { status?: PendingTx['status'] }) {
    const old = pendingTxs.value.find(x => x.txid === oldTxid)
    if (old) { old.status = 'replaced'; old.replacedBy = newTx.txid }
    pendingTxs.value.push({
      ...newTx,
      timestamp: Date.now(),
      status: newTx.status ?? 'mempool',
      replaces: oldTxid,
    })
    save(pendingTxs.value)
  }

  function removePendingTx(txid: string) {
    pendingTxs.value = pendingTxs.value.filter(t => t.txid !== txid)
    save(pendingTxs.value)
  }

  function clearAll() {
    pendingTxs.value = []
    save(pendingTxs.value)
  }

  /**
   * 通用 patch: 部分字段覆盖 (e.g. status, blockNumber).
   * 用于 mempool watcher 自动更新 broadcasting → mempool → confirmed.
   */
  function updateTx(txid: string, patch: Partial<PendingTx>) {
    const t = pendingTxs.value.find(x => x.txid === txid)
    if (t) {
      Object.assign(t, patch)
      save(pendingTxs.value)
    }
  }

  return {
    pendingTxs,
    pendingCount,
    addPendingTx,
    markConfirmed,
    markFailed,
    markReplaced,
    removePendingTx,
    clearAll,
    updateTx,
  }
}
