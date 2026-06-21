/**
 * txHistory.ts — 本地 BTC 交易历史 + Pending Tx 跟踪
 *
 * 解决 v4 GAP : 用户做了 BTC 转账后无法查看历史 / pending 状态.
 *
 * 数据流:
 *   1. SendPage / InscriptionSendPage / Brc20SendPage 转账成功后调 add()
 *   2. usePendingTxs() composable 自动轮询 mempool.space, 更新 confirmations
 *   3. PendingTxBanner / PendingTxPage 显示 pending 列表 + RBF 按钮
 *
 * localStorage 'dex:tx-history' = TxRecord[]
 * 上限 200 笔, FIFO 淘汰.
 */

import { type ExplorerNetwork } from '../utils/explorerUrl'

const STORAGE_KEY = 'dex:tx-history'
const MAX_RECORDS = 200

// : 扩充跨链 TxKind
export type TxKind = 'btc-send' | 'btc-receive' | 'inscription-send' | 'inscribe-mint' | 'inscribe-transfer' | 'brc20-send' | 'brc20-channel-send' | 'evm-send' | 'evm-receive' | 'erc20-send' | 'erc20-receive' | 'sol-send' | 'sol-receive' | 'spl-send' | 'spl-receive' | 'tron-send' | 'tron-receive' | 'ton-send' | 'ton-receive' | 'cosmos-send' | 'cosmos-receive' | 'utxo-send' | 'utxo-receive' | 'unknown'
export type TxStatus = 'pending' | 'confirming' | 'confirmed' | 'failed' | 'replaced'

export interface TxRecord {
  /** 交易 txid (新 RBF 后会变, 旧 txid 移到 replacedBy) */
  txid: string
  /** 类型 */
  kind: TxKind
  /** 时间戳 (ms, 创建时) */
  timestamp: number
  /** 接收方地址 (可选, 仅 send 类型有意义) */
  to?: string
  /** 发送金额 (sats, 仅 BTC send 有效) */
  amountSats?: number
  /** 矿工费 (sats) */
  feeSats?: number
  /** 当前状态 */
  status: TxStatus
  /** 当前 confirmations (轮询更新) */
  confirmations?: number
  /** 区块高度 (确认后) */
  blockHeight?: number
  /** 关联的 inscription id (如适用) */
  inscriptionId?: string
  /** BRC-20 ticker (如适用) */
  ticker?: string
  /** BRC-20 amount string (如适用) */
  brc20Amount?: string
  /** 备注 (用户可填) */
  note?: string
  /** 如果被 RBF 替代, 这里存新 txid */
  replacedBy?: string
  /** 如果是 RBF 后的新 tx, 这里存原 txid */
  replaces?: string
  /**
   * BTC 网络 ().
   *
   * 老记录 (v1 前) 无此字段 → 默认 'livenet' (向后兼容; 那时项目仅 mainnet).
   * 新记录写入时由 walletStore.network 填入, 避免跨网 4xx 被错误标记 'failed'.
   */
  network?: ExplorerNetwork
  /**
   * : 所属链 id (跨链 Activity 聚合用).
   * 老记录 · BTC kind 默认 'bitcoin'; EVM/SOL/等链记录填对应 chainId.
   * 不填 = legacy BTC (向后兼容).
   */
  chainId?: string
  /** : 发送人地址 (跨链记录须区分 sender/receiver). */
  from?: string
  /** : 资产代币符号 (BTC, ETH, USDT, SOL...). UI 显示用. */
  symbol?: string
  /** : amount in human-readable units (BTC=0.05 / ETH=1.2). */
  amount?: string
}

function load(): TxRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const list = JSON.parse(raw) as TxRecord[]
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function save(list: TxRecord[]): void {
  try {
    // 限制大小 (按时间倒序保留前 N 条)
    const sorted = [...list].sort((a, b) => b.timestamp - a.timestamp).slice(0, MAX_RECORDS)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted))
  } catch (e) {
    console.warn('[txHistory] save failed:', e)
  }
}

/** 添加一条记录 (转账成功后调用) */
export function add(rec: Omit<TxRecord, 'status' | 'timestamp'> & { status?: TxStatus; timestamp?: number }): TxRecord {
  const full: TxRecord = {
    ...rec,
    timestamp: rec.timestamp ?? Date.now(),
    status: rec.status ?? 'pending',
  }
  const list = load()
  const exist = list.find(r => r.txid === full.txid)
  if (exist) {
    Object.assign(exist, full)
  } else {
    list.push(full)
  }
  save(list)
  return full
}

/** 获取所有记录 (按时间倒序) */
export function listAll(): TxRecord[] {
  return load().sort((a, b) => b.timestamp - a.timestamp)
}

/**
 * : 按链筛选 tx 记录. chainId='all' 返回全部.
 * legacy 老记录 (无 chainId) 默认归 'bitcoin' (跨链聚合场景 BTC 是主).
 */
export function listByChain(chainId: string): TxRecord[] {
  const all = listAll()
  if (chainId === 'all' || !chainId) return all
  return all.filter(r => (r.chainId ?? 'bitcoin') === chainId)
}

/** : 按 (chainId, address) 筛选. 用于跨链 Activity 聚合页表. */
export function listForAddress(chainId: string, address: string): TxRecord[] {
  if (!address) return []
  const al = address.toLowerCase()
  return listByChain(chainId).filter(r => (r.to?.toLowerCase() === al) || (r.from?.toLowerCase() === al))
}

/** 获取所有 pending 记录 (主页面 banner 用) */
export function listPending(): TxRecord[] {
  return load()
    .filter(r => r.status === 'pending' || r.status === 'confirming')
    .sort((a, b) => b.timestamp - a.timestamp)
}

/** 取一条 */
export function get(txid: string): TxRecord | null {
  return load().find(r => r.txid === txid) ?? null
}

/** 更新一条 (轮询用) */
export function update(txid: string, patch: Partial<TxRecord>): TxRecord | null {
  const list = load()
  const r = list.find(x => x.txid === txid)
  if (!r) return null
  Object.assign(r, patch)
  save(list)
  return r
}

/** 标记为 RBF 替代 (旧 tx → replacedBy=新 txid; 新 tx → replaces=旧 txid) */
export function markReplaced(oldTxid: string, newTxid: string): void {
  const list = load()
  const oldR = list.find(r => r.txid === oldTxid)
  if (oldR) {
    oldR.status = 'replaced'
    oldR.replacedBy = newTxid
  }
  // 如果新 tx 已存在, 标记 replaces; 否则等 caller 用 add() 创建
  const newR = list.find(r => r.txid === newTxid)
  if (newR) newR.replaces = oldTxid
  save(list)
}

/** 删除一条 (用户主动清理) */
export function remove(txid: string): void {
  const list = load().filter(r => r.txid !== txid)
  save(list)
}

/** 清空 */
export function clearAll(): void {
  localStorage.removeItem(STORAGE_KEY)
}

/**
 * 从 mempool.space 拉一条 tx 的当前状态, 返回 confirmations + status.
 *
 * 纯展示版 (mock-only demo): 已掐断对真实 mempool.space 的网络查询,
 * 直接返回 null. 上层轮询拿到 null 即不更新, pending 列表保持原状.
 *
 * 保留签名 (txid / network / createdAt) 以兼容现有调用方.
 *
 * @param _txid
 * @param _network 按 tx 所在网络查对应 mempool endpoint (demo 版未用)
 * @param _createdAt tx 创建时间戳 (ms) (demo 版未用)
 */
export async function fetchTxStatus(
  _txid: string,
  _network: ExplorerNetwork = 'livenet',
  _createdAt?: number,
): Promise<{
  confirmations: number
  blockHeight?: number
  status: TxStatus
} | null> {
  // [DEMO] mock-only: 不向真实 mempool.space 查 tx 状态, 返回 null (空 mock).
  return null
}

/**
 * 批量拉所有 pending tx 状态, 返回更新数.
 *
 * : 按每条记录的 rec.network 查对应 mempool endpoint.
 * : 传 rec.timestamp 给 fetchTxStatus, 使节点同步延迟窗内的 404 保持 pending.
 */
export async function pollAllPending(): Promise<number> {
  const pending = listPending()
  if (pending.length === 0) return 0
  let updated = 0
  for (const rec of pending) {
    const s = await fetchTxStatus(rec.txid, rec.network ?? 'livenet', rec.timestamp)
    if (!s) continue
    update(rec.txid, {
      confirmations: s.confirmations,
      blockHeight: s.blockHeight,
      status: s.status,
    })
    updated++
  }
  return updated
}
