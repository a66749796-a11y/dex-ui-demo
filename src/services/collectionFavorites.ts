/**
 * 集合收藏服务 — 用户关注的 BRC-20 / Ordinals 集合本地持久化.
 *
 * 跨页通用 (MagicEdenPage / InscriptionRankingPage / FavoritesPage 共享).
 *
 * 数据完全前端 localStorage, 不依赖交易所.
 */

const STORAGE_KEY = 'dex:favorite:collections:v1'
const LEGACY_ME_KEY = 'dex:me:favorites:v1'  // MagicEdenPage v1 (仅存 symbols)

let migrated = false

/** 一次性迁移: ME 旧 key → 新统一 key (仅 symbols 升级为 FavoriteCollection) */
function migrateLegacyMe(): void {
  if (migrated) return
  migrated = true
  try {
    const legacyRaw = localStorage.getItem(LEGACY_ME_KEY)
    if (!legacyRaw) return
    const symbols = JSON.parse(legacyRaw) as string[]
    if (!Array.isArray(symbols) || symbols.length === 0) {
      localStorage.removeItem(LEGACY_ME_KEY)
      return
    }
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as FavoriteCollection[]
    const existingIds = new Set(existing.map(x => x.id))
    const merged = [...existing]
    for (const s of symbols) {
      if (!existingIds.has(s)) {
        merged.push({
          id: s,
          name: s,  // 临时, 后续 FavoritesPage 拉 ME 详情会显示真实 name
          symbol: s,
          addedAt: Date.now(),
        })
      }
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged))
    localStorage.removeItem(LEGACY_ME_KEY)
  } catch { /* ignore */ }
}

export interface FavoriteCollection {
  /** 唯一 id (优先 symbol, fallback 到 name) */
  id: string
  /** 显示名称 */
  name: string
  /** 集合 symbol (Magic Eden 用) */
  symbol?: string
  /** 缩略图 URL */
  image?: string
  /** floor 价格 (sats) — 添加时的快照, 用于显示 "+ X% / - X%" 涨跌 */
  snapshotFloor?: number
  /** 收藏时间 (unix ms) */
  addedAt: number
  /** 备注 */
  note?: string
}

// 修复 (Bug 140-141): schema 校验 + cap.
//   - attacker 写入 image: "javascript:alert(1)" 让 UI 加载图片时 XSS,
//   - 或注入 1MB id 字段把 5MB localStorage 撑爆让助记词存储失败.
//   - image URL 必须是 http(s):/data:image/* 协议白名单, 拒绝 javascript:.
const FAVORITES_CAP = 1_000

function isValidImageUrl(s: string | undefined): boolean {
  if (s === undefined) return true
  if (typeof s !== 'string' || s.length === 0 || s.length > 2_000) return false
  // 修复 (Bug 140): 拒绝 javascript: / vbscript: / file: 协议防 XSS.
  const lower = s.toLowerCase().trim()
  return lower.startsWith('http://') || lower.startsWith('https://') ||
         lower.startsWith('data:image/') || lower.startsWith('/')
}

function isValidFavorite(x: any): x is FavoriteCollection {
  if (!x || typeof x !== 'object') return false
  if (typeof x.id !== 'string' || x.id.length === 0 || x.id.length > 128) return false
  if (typeof x.name !== 'string' || x.name.length === 0 || x.name.length > 256) return false
  if (x.symbol !== undefined && (typeof x.symbol !== 'string' || x.symbol.length > 64)) return false
  if (!isValidImageUrl(x.image)) return false
  if (x.snapshotFloor !== undefined && (typeof x.snapshotFloor !== 'number' || !isFinite(x.snapshotFloor) || x.snapshotFloor < 0)) return false
  if (typeof x.addedAt !== 'number' || !isFinite(x.addedAt) || x.addedAt < 0) return false
  if (x.note !== undefined && (typeof x.note !== 'string' || x.note.length > 512)) return false
  return true
}

/** 加载所有收藏 */
export function loadFavorites(): FavoriteCollection[] {
  migrateLegacyMe()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    // 修复 (Bug 141): cap + schema 校验.
    const limited = parsed.length > FAVORITES_CAP ? parsed.slice(0, FAVORITES_CAP) : parsed
    return limited.filter(isValidFavorite)
  } catch {
    return []
  }
}

function save(list: FavoriteCollection[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch { /* quota */ }
}

/** 添加到收藏 */
export function addFavorite(c: Omit<FavoriteCollection, 'addedAt'>): FavoriteCollection[] {
  const list = loadFavorites()
  if (list.some(x => x.id === c.id)) return list  // 已存在
  const candidate: FavoriteCollection = { ...c, addedAt: Date.now() }
  // 修复 (Bug 140): 入参也校验, 拒绝 javascript: 等危险 image URL.
  if (!isValidFavorite(candidate)) {
    console.warn('[collectionFavorites] reject invalid favorite:', c)
    return list
  }
  // 修复 (Bug 141): cap 防灌满 localStorage.
  if (list.length >= FAVORITES_CAP) return list
  const next = [...list, candidate]
  save(next)
  return next
}

/** 移除收藏 */
export function removeFavorite(id: string): FavoriteCollection[] {
  const list = loadFavorites().filter(x => x.id !== id)
  save(list)
  return list
}

/** 切换 (toggle) — 已收藏则移除, 未收藏则添加 */
export function toggleFavorite(c: Omit<FavoriteCollection, 'addedAt'>): { list: FavoriteCollection[]; added: boolean } {
  const list = loadFavorites()
  const exists = list.some(x => x.id === c.id)
  if (exists) {
    return { list: removeFavorite(c.id), added: false }
  }
  return { list: addFavorite(c), added: true }
}

/** 检查是否已收藏 */
export function isFavorite(id: string): boolean {
  return loadFavorites().some(x => x.id === id)
}

/** 收藏数量 */
export function favoriteCount(): number {
  return loadFavorites().length
}

/** 更新收藏的 floor 快照 (用于触发涨跌提示, 不影响 list 顺序) */
export function updateFavoriteFloor(id: string, currentFloor: number): void {
  const list = loadFavorites()
  const f = list.find(x => x.id === id)
  if (f && f.snapshotFloor === undefined) {
    // 仅在首次有 floor 时打快照
    f.snapshotFloor = currentFloor
    save(list)
  }
}

/** 计算 floor 涨跌幅 (从收藏快照到当前) */
export function calcFloorPct(snapshot: number | undefined, current: number): number | null {
  if (!snapshot || !current) return null
  return ((current - snapshot) / snapshot) * 100
}
