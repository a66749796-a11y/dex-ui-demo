/**
 *  (OKX 钱包管理 gap 闭合): per-wallet 备份状态.
 *
 * 旧版 v1: 'dex_backup_status_v1' = single BackupStatus (单钱包时代遗留)
 * 新版 v2: 'dex_backup_status_v2' = Record<walletId, BackupStatus>
 *
 * 启动时: 如有 v1 但无 v2, 把 v1 当 'default' walletId 的 status 写到 v2 (lossless migration).
 *
 * 用法:
 *   - getBackupStatus(walletId): 读单 wallet 的备份状态
 *   - setBackupStatus(walletId, method): 标记 wallet 已备份
 *   - clearBackupStatus(walletId): 清单 wallet 状态 (改密 / 重置后调用)
 *   - isWalletBackedUp(walletId): 简单 bool 判断
 */

const V1_KEY = 'dex_backup_status_v1'
const V2_KEY = 'dex_backup_status_v2'

export type BackupMethod = 'mnemonic' | 'privateKey' | 'file' | 'icloud'
export interface BackupStatus {
  walletId: string
  method: BackupMethod
  at: number
}

type V2Map = Record<string, BackupStatus>

function loadV2Map(): V2Map {
  try {
    const raw = localStorage.getItem(V2_KEY)
    if (raw) {
      const m = JSON.parse(raw)
      if (m && typeof m === 'object') return m as V2Map
    }
  } catch { /* ignore */ }
  return {}
}

function saveV2Map(m: V2Map): void {
  try { localStorage.setItem(V2_KEY, JSON.stringify(m)) } catch { /* ignore */ }
}

/** 启动时一次性 migrate v1 → v2 (idempotent). */
let migrationDone = false
function migrateOnce(): void {
  if (migrationDone) return
  migrationDone = true
  try {
    const v2 = loadV2Map()
    if (Object.keys(v2).length > 0) return  // 已有 v2 数据 — 不覆盖
    const v1Raw = localStorage.getItem(V1_KEY)
    if (!v1Raw) return
    const v1: BackupStatus = JSON.parse(v1Raw)
    if (v1?.method && v1?.at) {
      // 老的 walletId='default' migrate 到 'default'; 后期 caller 知道真 walletId 时可以补
      v2[v1.walletId || 'default'] = v1
      saveV2Map(v2)
    }
  } catch { /* ignore */ }
}

/**
 * 读某 wallet 的备份状态.
 * 同时支持 fallback: walletId 不存在但 'default' 存在 → 视为 'default' 也是该 wallet (兼容老用户单钱包).
 */
export function getBackupStatus(walletId: string): BackupStatus | null {
  migrateOnce()
  const m = loadV2Map()
  if (m[walletId]) return m[walletId]
  // fallback: 老用户从未多钱包过, 'default' = 该 wallet
  if (walletId !== 'default' && m['default']) {
    return m['default']
  }
  return null
}

export function isWalletBackedUp(walletId: string): boolean {
  return getBackupStatus(walletId) !== null
}

/**
 * 标记某 wallet 已备份 (多钱包时代必须传 walletId).
 *
 * 同时也写老的 v1 key (single status), 兼容尚未升级的 caller.
 */
export function setBackupStatus(walletId: string, method: BackupMethod): BackupStatus {
  migrateOnce()
  const status: BackupStatus = { walletId, method, at: Date.now() }
  const m = loadV2Map()
  m[walletId] = status
  saveV2Map(m)
  // legacy compat: 老的 v1 也同时写 (BtcWalletPage refreshBackupStatus 还在读 v1)
  try { localStorage.setItem(V1_KEY, JSON.stringify(status)) } catch { /* ignore */ }
  return status
}

/** 清除某 wallet 的备份状态 (改密 / wallet 删除时调用) */
export function clearBackupStatus(walletId: string): void {
  migrateOnce()
  const m = loadV2Map()
  if (m[walletId]) {
    delete m[walletId]
    saveV2Map(m)
  }
  // 如果当前 'default' = 该 walletId, v1 也清
  try {
    const v1Raw = localStorage.getItem(V1_KEY)
    if (v1Raw) {
      const v1: BackupStatus = JSON.parse(v1Raw)
      if (v1?.walletId === walletId) {
        localStorage.removeItem(V1_KEY)
      }
    }
  } catch { /* ignore */ }
}

/** 列所有已备份的 walletId (UI 渲染列表小红点用) */
export function listBackedUpIds(): string[] {
  migrateOnce()
  return Object.keys(loadV2Map())
}
