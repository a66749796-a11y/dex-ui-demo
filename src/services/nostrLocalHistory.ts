/**
 * nostrLocalHistory — 本地持久化 Nostr P2P 挂单/收藏历史.
 *
 * 设计原则:
 *   - **纯本地**: 只用 localStorage, 不上传任何服务器
 *   - **匿名 ephemeral**: 不关联用户 BTC 钱包地址
 *   - **统一 schema**: 自家发的 / 收藏的他人挂单 用同一种结构, type 字段区分
 *   - **容量有限**: 最多保留 200 条, 超出按 createdAt 滚动淘汰
 *
 * 应用场景:
 *   1. InscriptionListPage 发布成功 → record(type='published')
 *   2. NostrOrderViewPage 用户点 ❤ → record(type='favorited')
 *   3. MyListingsPage Nostr Tab 列出全部
 */

const STORAGE_KEY = 'dex:nostr:history:v1'
const MAX_ENTRIES = 200

export interface NostrHistoryEntry {
  /** Nostr event id (主键) */
  eventId: string
  /** 'published' = 我发的; 'favorited' = 收藏他人的 */
  type: 'published' | 'favorited'
  /** Inscription ID */
  inscriptionId: string
  /** 售价 sats */
  priceSats: number
  /** Ticker (如果是 BRC-20) */
  ticker?: string
  /** 数量 (如果是 BRC-20) */
  amount?: string
  /** 发布到的 relays (仅 published) */
  publishedRelays?: string[]
  /** 卖家 ephemeral pubkey (仅 published 时是自己生成的) */
  sellerPubkey?: string
  /** 半签 PSBT (仅 published, 用于查看) */
  signedPsbt?: string
  /** 创建时间 (unix ms) */
  createdAt: number
  /** 状态: active=还在 relay 上 | spent=底层 UTXO 被花了 (PSBT 失效) | unknown */
  status?: 'active' | 'spent' | 'unknown'
}

// 修复 (Bug 142-143): nostr 历史 schema 严格校验.
//   关键安全风险: signedPsbt 字段保存我方半签 PSBT, 是真金白银. attacker / XSS
//   写入伪 entry 把 signedPsbt 替换成恶意 PSBT (花用户的 UTXO 给 attacker),
//   用户在 MyListings 页点 "查看半签", UI 解析这个 PSBT 时可能误导用户后续广播
//   = 用户被盗. 必须严格 schema 校验 + 字段长度上限.
//   priceSats 必须非负 finite (防 NaN 让 UI 显示 "NaN sats" 或负价奇异 UX).
//   eventId 是 64-char hex (Nostr event id), 严格校验.
const NOSTR_EVENT_ID_RE = /^[0-9a-fA-F]{64}$/
const NOSTR_PSBT_MAX_LEN = 200_000  // 半签 PSBT base64 上限 (跟 worker 一致)
const NOSTR_RELAYS_CAP = 32

function isValidRelay(r: any): r is string {
  if (typeof r !== 'string' || r.length === 0 || r.length > 200) return false
  // 必须 wss:// 或 ws:// — 防 javascript: / file: 等危险协议.
  return /^wss?:\/\//i.test(r)
}

function isValidEntry(x: any): x is NostrHistoryEntry {
  if (!x || typeof x !== 'object') return false
  if (!NOSTR_EVENT_ID_RE.test(x.eventId)) return false
  if (x.type !== 'published' && x.type !== 'favorited') return false
  if (typeof x.inscriptionId !== 'string' || x.inscriptionId.length === 0 || x.inscriptionId.length > 200) return false
  if (typeof x.priceSats !== 'number' || !isFinite(x.priceSats) || x.priceSats < 0) return false
  if (x.ticker !== undefined && (typeof x.ticker !== 'string' || x.ticker.length > 64)) return false
  if (x.amount !== undefined && (typeof x.amount !== 'string' || x.amount.length > 80)) return false
  if (x.publishedRelays !== undefined) {
    if (!Array.isArray(x.publishedRelays) || x.publishedRelays.length > NOSTR_RELAYS_CAP) return false
    if (!x.publishedRelays.every(isValidRelay)) return false
  }
  if (x.sellerPubkey !== undefined) {
    // Nostr pubkey 也是 64-char hex.
    if (typeof x.sellerPubkey !== 'string' || !NOSTR_EVENT_ID_RE.test(x.sellerPubkey)) return false
  }
  if (x.signedPsbt !== undefined) {
    if (typeof x.signedPsbt !== 'string' || x.signedPsbt.length === 0 || x.signedPsbt.length > NOSTR_PSBT_MAX_LEN) return false
  }
  if (typeof x.createdAt !== 'number' || !isFinite(x.createdAt) || x.createdAt < 0) return false
  if (x.status !== undefined && x.status !== 'active' && x.status !== 'spent' && x.status !== 'unknown') return false
  return true
}

function read(): NostrHistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    // 修复 (Bug 143): 先 cap 再校验, 防 attacker 灌 100K 条让 sort+slice 卡线程.
    const limited = arr.length > MAX_ENTRIES ? arr.slice(0, MAX_ENTRIES) : arr
    return limited.filter(isValidEntry)
  } catch {
    return []
  }
}

function write(entries: NostrHistoryEntry[]) {
  try {
    // 按 createdAt 倒序 + 滚动淘汰
    const sorted = [...entries].sort((a, b) => b.createdAt - a.createdAt).slice(0, MAX_ENTRIES)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted))
  } catch (e) {
    console.warn('[nostrLocalHistory] write 失败 (可能 quota 满):', e)
  }
}

/** 添加 / 更新一条记录 (按 eventId 去重) */
export function addEntry(entry: NostrHistoryEntry): void {
  // 修复 (Bug 142): 入参校验. 防 caller bug 写入畸形数据让后续 read 全丢弃,
  //                或 signedPsbt 字段被 dapp 注入恶意值.
  if (!isValidEntry(entry)) {
    console.warn('[nostrLocalHistory] reject invalid entry:', (entry as any)?.eventId)
    return
  }
  const list = read()
  const idx = list.findIndex(e => e.eventId === entry.eventId)
  if (idx >= 0) {
    // 合并时再校验, 防部分字段被注入畸形.
    const merged = { ...list[idx], ...entry }
    if (!isValidEntry(merged)) return
    list[idx] = merged
  } else {
    list.unshift(entry)
  }
  write(list)
}

/** 移除某条 */
export function removeEntry(eventId: string): void {
  write(read().filter(e => e.eventId !== eventId))
}

/** 全部读取 (按 createdAt 倒序) */
export function listAll(): NostrHistoryEntry[] {
  return read()
}

/** 按类型过滤 */
export function listByType(type: NostrHistoryEntry['type']): NostrHistoryEntry[] {
  return read().filter(e => e.type === type)
}

/** 仅自己发布的 */
export function listPublished(): NostrHistoryEntry[] {
  return listByType('published')
}

/** 仅收藏的 */
export function listFavorited(): NostrHistoryEntry[] {
  return listByType('favorited')
}

/** 是否已收藏某挂单 */
export function isFavorited(eventId: string): boolean {
  return read().some(e => e.eventId === eventId && e.type === 'favorited')
}

/** 切换收藏状态 (toggle), 返回新状态 */
export function toggleFavorite(entry: Omit<NostrHistoryEntry, 'type' | 'createdAt'>): boolean {
  if (isFavorited(entry.eventId)) {
    removeEntry(entry.eventId)
    return false
  }
  addEntry({ ...entry, type: 'favorited', createdAt: Date.now() })
  return true
}

/** 标记某挂单 status (例如发现底层 UTXO 已花费) */
export function markStatus(eventId: string, status: NostrHistoryEntry['status']): void {
  const list = read()
  const e = list.find(x => x.eventId === eventId)
  if (e) {
    e.status = status
    write(list)
  }
}

/** 全清 (开发/调试用) */
export function clearAll(): void {
  try { localStorage.removeItem(STORAGE_KEY) } catch {}
}
