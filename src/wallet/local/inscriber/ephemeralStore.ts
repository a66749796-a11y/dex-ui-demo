/**
 * ephemeralStore.ts — Worker 端 IndexedDB 持久化, 支持崩溃恢复
 *
 * 关键时序:
 *   1. Worker 生成 ephemeral keypair
 *   2. Worker 派生 commit_addr + envelope_script
 *   3. **存 IndexedDB (state = 'pending_commit')**  ← 关键: 必须在广播 commit 之前
 *   4. 用户钱包签 commit + Worker 广播 commit
 *   5. Worker 更新 state = 'committed' (附 commit_txid)
 *   6. Worker 用 ephemeral 私钥签 reveal + 广播
 *   7. Worker 删除 store record (state = 'completed' 然后 delete)
 *
 * 崩溃恢复 (页面刷新 / 浏览器关闭重开):
 *   - Worker 启动时调 loadOrphanedStates()
 *   - 对每条 'pending_commit' 状态: 通过 mempool API 查 commit_addr 是否有 UTXO
 *     → 如有 → 推进到 'committed' → 续跑 reveal
 *     → 如无 (用户根本没签) → 保留 24h 后过期清理
 *   - 对每条 'committed' 状态: 直接续跑 reveal (commit 已上链, ephemeral 必须用)
 *
 * 安全:
 *   - 私钥只在 Worker 进程 + IndexedDB (origin-bound, sandbox 隔离)
 *   - 不进 localStorage / sessionStorage / 主线程
 *   - 完成后立即删除
 */

const DB_NAME = 'dex-inscriber'
// 2026-05-18 wallet-cursed-fix: 版本从 1 -> 2, onupgradeneeded 新增 inscribe-history 表
// 用于 Layer 1 修法: 拒绝把任何 commit-change / reveal-output 当作 BTC UTXO 复用,
// 否则同一 sat 序列上反复 inscribe 会被 ord 协议判 cursed (reinscription).
const DB_VERSION = 2
const STORE_NAME = 'ephemeral-inscriptions'
const HISTORY_STORE = 'inscribe-history'

export type InscribeState = 'pending_commit' | 'committed' | 'completed'

/**
 * 2026-05-18 wallet-cursed-fix:
 * Inscribe 黑名单记录 — 标记哪些 outpoint 是之前 inscribe 流程产生 (commit 找零 / reveal output),
 * 这些 sat 已被 ord 协议 "标记" 过, 再以 commit input 复用就 cursed.
 *
 * key = `${txid}:${vout}`, 复合主键.
 */
export interface InscribeHistoryRecord {
  /** `${txid}:${vout}` 复合主键. */
  outpoint: string
  /** 拆开后的 txid. */
  txid: string
  /** 拆开后的 vout. */
  vout: number
  /** 这条来自 inscribe 流程的哪一步 — commit 找零回主地址 / reveal 输出. */
  kind: 'commit-change' | 'reveal-output'
  /** 写入时间 (epoch ms). */
  createdAt: number
  /** 钱包主地址 (调试用). */
  address: string
}

export interface EphemeralRecord {
  /** 唯一 id (uuid). */
  id: string
  /** 创建时间 (epoch ms). */
  createdAt: number
  /** 最后更新时间. */
  updatedAt: number
  /** 当前状态. */
  state: InscribeState
  /** 网络. */
  network: 'livenet' | 'testnet'
  /** Ephemeral 私钥 hex (仅 Worker + IndexedDB 持有). */
  privHex: string
  /** Ephemeral xonly pubkey hex. */
  xOnlyHex: string
  /** Commit P2TR address. */
  commitAddress: string
  /** Commit scriptPK hex. */
  commitScriptHex: string
  /** Envelope script hex (= reveal witness 中的 script). */
  envelopeScriptHex: string
  /** Control block hex (33 bytes). */
  controlBlockHex: string
  /** Commit output sats (= postage + reveal_fee). */
  commitOutputSats: number
  /** 估算的 reveal vbytes (用于交易调试). */
  revealVbytes: number
  /** Inscription 接收地址 (用户主地址). */
  recipientAddress: string
  /** BRC-20 元数据 JSON (审计/UI 显示用). */
  brc20Json: string
  /** Commit txid (在状态推进到 'committed' 后填). */
  commitTxid?: string
  /** Commit vout (默认 0). */
  commitVout?: number
  /** 最终的 inscription_id (在 reveal 广播后填, completed 状态). */
  inscriptionId?: string
  /** Reveal txid. */
  revealTxid?: string
}

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        store.createIndex('byState', 'state', { unique: false })
        store.createIndex('byCreatedAt', 'createdAt', { unique: false })
      }
      // 2026-05-18 wallet-cursed-fix: 新增 inscribe 黑名单表 (DB_VERSION 2)
      // 已有 DB 版本 1 的浏览器升级到 2 时会触发 onupgradeneeded, 加新表不影响老数据.
      if (!db.objectStoreNames.contains(HISTORY_STORE)) {
        const hist = db.createObjectStore(HISTORY_STORE, { keyPath: 'outpoint' })
        hist.createIndex('byTxid', 'txid', { unique: false })
        hist.createIndex('byCreatedAt', 'createdAt', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

  return dbPromise
}

function txStore(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return openDb().then(db => db.transaction(STORE_NAME, mode).objectStore(STORE_NAME))
}

/** Insert a fresh ephemeral state (pending_commit). */
export async function saveEphemeral(rec: EphemeralRecord): Promise<void> {
  const store = await txStore('readwrite')
  await wrap(store.put(rec))
}

/** Update by id (keeps existing fields, merges patch). */
export async function updateEphemeral(id: string, patch: Partial<EphemeralRecord>): Promise<void> {
  const store = await txStore('readwrite')
  const existing = await wrap<EphemeralRecord | undefined>(store.get(id))
  if (!existing) throw new Error(`updateEphemeral: id ${id} not found`)
  const updated: EphemeralRecord = { ...existing, ...patch, updatedAt: Date.now() }
  await wrap(store.put(updated))
}

/** Delete a record (after successful reveal broadcast). */
export async function deleteEphemeral(id: string): Promise<void> {
  const store = await txStore('readwrite')
  await wrap(store.delete(id))
}

export async function getEphemeral(id: string): Promise<EphemeralRecord | undefined> {
  const store = await txStore('readonly')
  return wrap<EphemeralRecord | undefined>(store.get(id))
}

/**
 * 取所有未完成的 ephemeral state (用于 worker 启动时崩溃恢复).
 * Optionally 过滤掉超过 ttlMs 的过期 record (默认 24h, 由调用方决定是否删).
 */
export async function loadOrphanedStates(ttlMs?: number): Promise<EphemeralRecord[]> {
  const store = await txStore('readonly')
  const all = await wrap<EphemeralRecord[]>(getAll(store))
  if (ttlMs == null) return all.filter(r => r.state !== 'completed')

  const cutoff = Date.now() - ttlMs
  return all.filter(r => r.state !== 'completed' && r.createdAt >= cutoff)
}

/** Sweep expired records (state pending_commit older than ttlMs). */
export async function sweepExpired(ttlMs: number): Promise<number> {
  const store = await txStore('readwrite')
  const all = await wrap<EphemeralRecord[]>(getAll(store))
  const cutoff = Date.now() - ttlMs
  let cnt = 0
  for (const r of all) {
    if (r.state === 'pending_commit' && r.createdAt < cutoff) {
      await wrap(store.delete(r.id))
      cnt++
    }
  }
  return cnt
}

// --- helpers --------------------------------------------------------

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function getAll(store: IDBObjectStore): IDBRequest<EphemeralRecord[]> {
  return store.getAll() as IDBRequest<EphemeralRecord[]>
}

// =====================================================================
// 2026-05-18 wallet-cursed-fix: inscribe 黑名单 CRUD
// =====================================================================

/**
 * 一次性把多个 outpoint 加入黑名单 — 原子化, 全部成功 / 全部失败.
 *
 * 在 selfHostInscribe 成功 broadcast 后调用. 失败 broadcast 不调,
 * 保证 IndexedDB 与链上状态一致 (没上链的 tx 不进黑名单).
 */
export async function addInscribeHistoryBatch(records: InscribeHistoryRecord[]): Promise<void> {
  if (records.length === 0) return
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE, 'readwrite')
    const store = tx.objectStore(HISTORY_STORE)
    for (const r of records) {
      store.put(r)
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error ?? new Error('addInscribeHistoryBatch aborted'))
  })
}

/**
 * 读全表黑名单 outpoint 集合 — 用于 fetchUtxosClassified filter.
 *
 * 返回 Set<`${txid}:${vout}`> 以 O(1) lookup. 全表通常 < 1000 条 (单用户多次刻录),
 * 一次性读不会成为瓶颈.
 */
export async function loadInscribeHistoryOutpoints(): Promise<Set<string>> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE, 'readonly')
    const store = tx.objectStore(HISTORY_STORE)
    const req = store.getAll() as IDBRequest<InscribeHistoryRecord[]>
    req.onsuccess = () => {
      const set = new Set<string>()
      for (const r of req.result || []) set.add(r.outpoint)
      resolve(set)
    }
    req.onerror = () => reject(req.error)
  })
}

/** 读全表 (调试 / 单元测试 / UI 显示用). */
export async function loadInscribeHistoryAll(): Promise<InscribeHistoryRecord[]> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE, 'readonly')
    const store = tx.objectStore(HISTORY_STORE)
    const req = store.getAll() as IDBRequest<InscribeHistoryRecord[]>
    req.onsuccess = () => resolve(req.result || [])
    req.onerror = () => reject(req.error)
  })
}

/** 清空全表 (测试用, 生产不建议调用). */
export async function clearInscribeHistory(): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE, 'readwrite')
    const store = tx.objectStore(HISTORY_STORE)
    const req = store.clear()
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}
