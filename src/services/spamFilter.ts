/**
 * spamFilter.ts — 铭文 spam 隐藏服务
 *
 * 解决 v4 GAP : 用户钱包收到大量空投/假币铭文, 影响列表可读性.
 *
 * 数据流:
 *   1. 用户在 BtcWalletPage 铭文 Tab 上对某 ticker 点 "隐藏" → addToBlacklist(ticker)
 *   2. BtcWalletPage 的 filteredInscriptions 自动跳过 blacklist 中的 ticker
 *   3. 用户可切 "显示全部" 看到隐藏的 → setShowSpam(true)
 *
 * 自动检测:
 *   - 通过 assetSafety.detectFakeTicker → suspicious-impersonation 自动加 spam
 *   - 用户可手动添加/移除
 *
 * localStorage:
 *   - 'dex:spam:blacklist' = string[] (大写 ticker 数组)
 *   - 'dex:spam:showSpam' = '0' | '1' (是否显示已隐藏的)
 */

const BLACKLIST_KEY = 'dex:spam:blacklist'
const SHOW_SPAM_KEY = 'dex:spam:showSpam'

// 修复 (Bug 137): cap blacklist 大小 + ticker 长度.
//   - 无 cap 让 attacker / 恶意 dApp 调 addToBlacklist 灌入巨大字符串,
//     localStorage 5MB 配额炸 → 后续助记词加密存储等关键写入全部失败.
//   - 单 ticker 长度: BRC-20 ticker 是 4 字节, runes 最长 26 字符, 给 64 上限.
const BLACKLIST_CAP = 5_000
const TICKER_MAX_LEN = 64

function isValidTicker(t: any): t is string {
  return typeof t === 'string' && t.length > 0 && t.length <= TICKER_MAX_LEN
}

/** 加载黑名单 (大写 ticker Set, 快速 lookup) */
function loadBlacklist(): Set<string> {
  try {
    const raw = localStorage.getItem(BLACKLIST_KEY)
    if (!raw) return new Set()
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return new Set()
    // 修复 (Bug 137): cap + 校验.
    const limited = arr.length > BLACKLIST_CAP ? arr.slice(0, BLACKLIST_CAP) : arr
    return new Set(limited.filter(isValidTicker).map((t: string) => t.toUpperCase()))
  } catch {
    return new Set()
  }
}

function saveBlacklist(set: Set<string>): void {
  try {
    localStorage.setItem(BLACKLIST_KEY, JSON.stringify(Array.from(set)))
  } catch (e) {
    console.warn('[spamFilter] save failed:', e)
  }
}

/** 是否在黑名单中 (大小写不敏感) */
export function isBlacklisted(ticker: string): boolean {
  if (!ticker) return false
  return loadBlacklist().has(ticker.toUpperCase())
}

/** 当前黑名单 ticker 列表 (大写, 字典序) */
export function listBlacklist(): string[] {
  return Array.from(loadBlacklist()).sort()
}

/** 添加到黑名单 */
export function addToBlacklist(ticker: string): void {
  // 修复 (Bug 137): 校验 ticker 长度 + cap, 防 dApp 调 addToBlacklist with 1MB string
  //                 撑爆 localStorage 让钱包关键写入失败.
  if (!isValidTicker(ticker)) return
  const set = loadBlacklist()
  if (set.size >= BLACKLIST_CAP && !set.has(ticker.toUpperCase())) return
  set.add(ticker.toUpperCase())
  saveBlacklist(set)
}

/** 从黑名单移除 */
export function removeFromBlacklist(ticker: string): void {
  if (!ticker) return
  const set = loadBlacklist()
  set.delete(ticker.toUpperCase())
  saveBlacklist(set)
}

/** 切换 (返回切换后是否在黑名单) */
export function toggleBlacklist(ticker: string): boolean {
  if (!isValidTicker(ticker)) return false  // 修复 (Bug 137).
  const set = loadBlacklist()
  const upper = ticker.toUpperCase()
  if (set.has(upper)) {
    set.delete(upper)
    saveBlacklist(set)
    return false
  }
  if (set.size >= BLACKLIST_CAP) return false  // 修复 (Bug 137).
  set.add(upper)
  saveBlacklist(set)
  return true
}

/** 清空黑名单 */
export function clearBlacklist(): void {
  localStorage.removeItem(BLACKLIST_KEY)
}

/** 是否当前应显示 spam (用户主动显示) */
export function shouldShowSpam(): boolean {
  return localStorage.getItem(SHOW_SPAM_KEY) === '1'
}

/** 设置是否显示 spam */
export function setShowSpam(show: boolean): void {
  localStorage.setItem(SHOW_SPAM_KEY, show ? '1' : '0')
}

/**
 * 过滤铭文列表 (通用): 排除黑名单中的 ticker.
 * 当 shouldShowSpam() = true 时, 不过滤 (用户想看到全部).
 */
export function filterSpam<T extends { name?: string; ticker?: string }>(items: T[]): T[] {
  if (shouldShowSpam()) return items
  const blacklist = loadBlacklist()
  if (blacklist.size === 0) return items
  return items.filter(i => {
    const t = (i.name ?? i.ticker ?? '').toUpperCase()
    return !blacklist.has(t)
  })
}

/**
 * 自动加 spam (基于 assetSafety 检测):
 * 调用方传入 ticker, 如果是 suspicious-impersonation, 自动加入黑名单.
 *
 * 返回: 是否被自动加 (用户可选择 undo).
 */
export async function autoDetectSpam(ticker: string): Promise<boolean> {
  if (!ticker || isBlacklisted(ticker)) return false
  try {
    const { detectFakeTicker } = await import('../utils/assetSafety')
    const r = detectFakeTicker(ticker)
    if (r === 'suspicious-impersonation') {
      addToBlacklist(ticker)
      return true
    }
  } catch { /* 静默 */ }
  return false
}
