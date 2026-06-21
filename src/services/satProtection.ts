/**
 * satProtection.ts — 稀有 sat 保护服务
 *
 * 核心:
 *   - 用户扫描自己的 utxo, 找到含稀有 sat 的 utxo
 *   - 标记这些 utxo 为"保护"
 *   - SendPage 转账 BTC 时, coin-selection 自动排除这些 utxo
 *     (避免误花掉 vintage / pizza / palindrome / uncommon+ sat)
 *
 * 数据结构:
 *   localStorage 'dex:sat-protection' = {
 *     "{txid}:{vout}": {
 *       reason: "uncommon" | "vintage" | "pizza" | "...",
 *       satNumber?: number,
 *       protectedAt: number  // 时间戳
 *     }
 *   }
 *
 * 通用 钱包"保护稀有 sat" 高级特性.
 */

const STORAGE_KEY = 'dex:sat-protection'

/** 单个保护的 utxo */
export interface ProtectedUtxo {
  /** UTXO 标识 = `${txid}:${vout}` */
  outpoint: string
  /** 保护原因 (rarity 或 special tag) */
  reason: string
  /** 关联的 sat 编号 (可选) */
  satNumber?: number
  /** 标记时间 */
  protectedAt: number
  /** 用户备注 (可选) */
  note?: string
}

interface StorageMap {
  [outpoint: string]: ProtectedUtxo
}

// 修复 (Bug 123): satProtection schema 校验. 稀有 sat 丢失不可逆 —
//                 attacker / XSS / 扩展写入畸形数据让 protectedOutpointSet() 返
//                 不正确的集合, 用户下次转账可能把稀有 sat 当普通 UTXO 花掉.
//                 严格校验 outpoint 格式 + 字段类型 + cap 数量 (防投毒 100 万条 OOM).
const OUTPOINT_RE = /^[0-9a-fA-F]{64}:[0-9]+$/
const SAT_PROTECTION_CAP = 10_000

function isValidProtected(x: any, key: string): x is ProtectedUtxo {
  if (!x || typeof x !== 'object') return false
  if (typeof x.outpoint !== 'string' || x.outpoint !== key) return false  // key 必须跟内部 outpoint 一致
  if (!OUTPOINT_RE.test(x.outpoint)) return false
  if (typeof x.reason !== 'string' || x.reason.length === 0 || x.reason.length > 64) return false
  if (typeof x.protectedAt !== 'number' || !isFinite(x.protectedAt) || x.protectedAt < 0) return false
  if (x.satNumber !== undefined && (typeof x.satNumber !== 'number' || !isFinite(x.satNumber) || x.satNumber < 0)) return false
  if (x.note !== undefined && (typeof x.note !== 'string' || x.note.length > 256)) return false
  return true
}

function load(): StorageMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: StorageMap = {}
    let n = 0
    for (const [key, val] of Object.entries(parsed)) {
      if (n >= SAT_PROTECTION_CAP) break  // 修复 (Bug 123): 防投毒 OOM.
      if (!OUTPOINT_RE.test(key)) continue
      if (isValidProtected(val, key)) {
        out[key] = val
        n++
      }
    }
    return out
  } catch {
    return {}
  }
}

function save(map: StorageMap): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch (e) {
    console.warn('[satProtection] save failed:', e)
  }
}

/** 获取所有受保护的 utxo */
export function listProtected(): ProtectedUtxo[] {
  return Object.values(load()).sort((a, b) => b.protectedAt - a.protectedAt)
}

/** 检查 utxo 是否受保护 */
export function isProtected(txid: string, vout: number): boolean {
  return `${txid}:${vout}` in load()
}

/** 受保护的 outpoints Set (供 coin-selection 快速 lookup) */
export function protectedOutpointSet(): Set<string> {
  return new Set(Object.keys(load()))
}

/** 添加一个 utxo 到保护列表 */
export function addProtection(p: Omit<ProtectedUtxo, 'protectedAt'>): void {
  // 修复 (Bug 123): 入参 outpoint 必须合法, 防 UI bug 写入畸形 key 让后续 load 丢弃
  //                → 用户以为已保护实际没保护 → 稀有 sat 被花.
  if (!p || typeof p.outpoint !== 'string' || !OUTPOINT_RE.test(p.outpoint)) {
    throw new Error(`无效的 outpoint 格式 (应为 txid:vout): "${p?.outpoint}"`)
  }
  const map = load()
  if (Object.keys(map).length >= SAT_PROTECTION_CAP && !(p.outpoint in map)) {
    throw new Error(`保护列表已达上限 (${SAT_PROTECTION_CAP})`)
  }
  map[p.outpoint] = {
    ...p,
    protectedAt: Date.now(),
  }
  save(map)
}

/** 批量添加 */
export function addProtections(list: Omit<ProtectedUtxo, 'protectedAt'>[]): number {
  // 修复 (Bug 200): 跟单条 addProtection 对齐校验. 之前批量路径不校验 outpoint 格式,
  //   list 里夹杂畸形项就直接写入 localStorage, 下次 load 被 isValidProtected 丢弃,
  //   用户以为已保护实际没保护 → 稀有 sat 被花.
  if (!Array.isArray(list)) return 0
  const map = load()
  const initialSize = Object.keys(map).length
  let n = 0
  for (const p of list) {
    if (!p || typeof p.outpoint !== 'string' || !OUTPOINT_RE.test(p.outpoint)) continue
    if (typeof p.reason !== 'string' || p.reason.length === 0 || p.reason.length > 64) continue
    if (p.note !== undefined && (typeof p.note !== 'string' || p.note.length > 256)) continue
    if (p.satNumber !== undefined && (typeof p.satNumber !== 'number' || !isFinite(p.satNumber) || p.satNumber < 0)) continue
    if (p.outpoint in map) continue
    if (initialSize + n >= SAT_PROTECTION_CAP) break
    map[p.outpoint] = { ...p, protectedAt: Date.now() }
    n++
  }
  save(map)
  return n
}

/** 移除单个 */
export function removeProtection(outpoint: string): void {
  const map = load()
  delete map[outpoint]
  save(map)
}

/** 清空所有保护 */
export function clearAll(): void {
  localStorage.removeItem(STORAGE_KEY)
}

/** 切换保护状态 */
export function toggleProtection(p: Omit<ProtectedUtxo, 'protectedAt'>): boolean {
  // 修复 (Bug 200): toggle 入口校验, 跟 addProtection 对齐.
  if (!p || typeof p.outpoint !== 'string' || !OUTPOINT_RE.test(p.outpoint)) {
    throw new Error(`无效的 outpoint 格式 (应为 txid:vout): "${p?.outpoint}"`)
  }
  const map = load()
  if (p.outpoint in map) {
    delete map[p.outpoint]
    save(map)
    return false
  }
  if (Object.keys(map).length >= SAT_PROTECTION_CAP) {
    throw new Error(`保护列表已达上限 (${SAT_PROTECTION_CAP})`)
  }
  map[p.outpoint] = { ...p, protectedAt: Date.now() }
  save(map)
  return true
}

/** 过滤一组 utxo, 返回未受保护的 (供 coin-selection 用) */
export function filterUnprotected<T extends { txid: string; vout: number }>(utxos: T[]): T[] {
  const protectedSet = protectedOutpointSet()
  return utxos.filter(u => !protectedSet.has(`${u.txid}:${u.vout}`))
}
