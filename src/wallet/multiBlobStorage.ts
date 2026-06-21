/**
 * multiBlobStorage.ts — 通用多钱包加密 blob 存储 helper.
 *
 * 各链 service (EVM/SOL/TRON/TON/COSMOS/UTXO/BTC) 都有相同模式:
 *   单 blob_key (localStorage) + worker session.
 *
 * P0.7 通用风格多钱包: 每条链都需要 v2 list (walletId-keyed encrypted blobs),
 *   切钱包时 setActiveBlob(walletId) 把目标 blob 写回 BLOB_KEY, 再 unlock(password).
 *
 * 这个 helper 把"v2 list + setActiveBlob"那套逻辑抽出来, 让 6 条链不重复写.
 *
 * 使用方法:
 *   const storage = createMultiBlobStorage<SolEncryptedBlob>({
 *     blobKey: 'sol_encrypted_blob',
 *     v2ListKey: 'dex_sol_wallets_v2',
 *   })
 *   // 创建钱包后:
 *   storage.saveBlob(blob)  // 兼容老 single-slot
 *   storage.addToV2List(walletId, blob)  // 加到 list
 *   // 切钱包:
 *   storage.setActiveBlob(walletId)  // BLOB_KEY := list[walletId].blob, caller 接着 unlock(password)
 */

export interface V2ListEntry<TBlob> {
  /** profile/wallet ID, 跨链唯一. */
  walletId: string
  /** 加密 blob (chain-specific 形态). */
  blob: TBlob
  /** 入 list 时间, 用于排序 / debug. */
  createdAt: number
}

export interface MultiBlobStorageOptions {
  /** localStorage 单 slot key (兼容老用户), 当前活动 blob 永远写在这. */
  blobKey: string
  /** localStorage v2 list key (P0.7 多钱包). */
  v2ListKey: string
}

export interface MultiBlobStorage<TBlob> {
  /** 单 slot read/write/remove (兼容老 single-wallet 流程, 当前活动 blob). */
  loadBlob(): TBlob | null
  saveBlob(blob: TBlob): void
  removeBlob(): void
  /** v2 list (多钱包). */
  loadV2List(): V2ListEntry<TBlob>[]
  saveV2List(list: V2ListEntry<TBlob>[]): void
  /** 加/更新 (walletId 重复则覆盖). 会自动 saveBlob 让单 slot 也指向最新. */
  addToV2List(walletId: string, blob: TBlob): void
  /** 删 (从 list 删, 不动单 slot). */
  removeFromV2List(walletId: string): void
  /** 取指定 walletId 的 blob (找不到返回 null). */
  getBlobByWalletId(walletId: string): TBlob | null
  /**
   * 切活动 blob: 把 list[walletId].blob 写回单 slot BLOB_KEY.
   * 调用方接着调 unlock(password) 让 worker 解密.
   * 找不到 walletId 抛错.
   * 返回 oldBlob (失败回滚用).
   */
  setActiveBlob(walletId: string): TBlob | null
  /** 列 v2 list 的 walletId (轻量, 不返回 blob 本身). */
  listWalletIds(): string[]
  /** v2 list 是否有该 walletId. */
  hasWalletId(walletId: string): boolean
}

export function createMultiBlobStorage<TBlob>(
  opts: MultiBlobStorageOptions,
): MultiBlobStorage<TBlob> {
  const { blobKey, v2ListKey } = opts

  function loadBlob(): TBlob | null {
    try {
      const raw = localStorage.getItem(blobKey)
      return raw ? (JSON.parse(raw) as TBlob) : null
    } catch { return null }
  }

  function saveBlob(blob: TBlob): void {
    try { localStorage.setItem(blobKey, JSON.stringify(blob)) } catch {}
  }

  function removeBlob(): void {
    try { localStorage.removeItem(blobKey) } catch {}
  }

  function loadV2List(): V2ListEntry<TBlob>[] {
    try {
      const raw = localStorage.getItem(v2ListKey)
      if (!raw) return []
      const arr = JSON.parse(raw)
      return Array.isArray(arr) ? arr : []
    } catch { return [] }
  }

  function saveV2List(list: V2ListEntry<TBlob>[]): void {
    try { localStorage.setItem(v2ListKey, JSON.stringify(list)) } catch {}
  }

  function addToV2List(walletId: string, blob: TBlob): void {
    if (!walletId) return
    const list = loadV2List()
    const idx = list.findIndex(e => e.walletId === walletId)
    const entry: V2ListEntry<TBlob> = {
      walletId,
      blob,
      createdAt: idx >= 0 ? list[idx].createdAt : Date.now(),
    }
    if (idx >= 0) list[idx] = entry
    else list.push(entry)
    saveV2List(list)
    // 单 slot 同步指向最新 (兼容 unlock 流程)
    saveBlob(blob)
  }

  function removeFromV2List(walletId: string): void {
    const list = loadV2List().filter(e => e.walletId !== walletId)
    saveV2List(list)
  }

  function getBlobByWalletId(walletId: string): TBlob | null {
    const e = loadV2List().find(x => x.walletId === walletId)
    return e?.blob ?? null
  }

  function setActiveBlob(walletId: string): TBlob | null {
    const target = loadV2List().find(e => e.walletId === walletId)
    if (!target) throw new Error(`未找到 walletId=${walletId} 的加密 blob`)
    const oldBlob = loadBlob()
    saveBlob(target.blob)
    return oldBlob
  }

  function listWalletIds(): string[] {
    return loadV2List().map(e => e.walletId)
  }

  function hasWalletId(walletId: string): boolean {
    return loadV2List().some(e => e.walletId === walletId)
  }

  return {
    loadBlob, saveBlob, removeBlob,
    loadV2List, saveV2List,
    addToV2List, removeFromV2List, getBlobByWalletId,
    setActiveBlob,
    listWalletIds, hasWalletId,
  }
}
