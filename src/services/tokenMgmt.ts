/**
 * tokenMgmt.ts — 全局 token 隐藏 / 钉住列表 (跨 profile 共享, 不依赖钱包解锁状态)
 *
 * 背景:
 *   2026-05-09 用户痛点: 在 /wallet/token-manage 页点 "−" / "+" 按钮没反应.
 *   原因: 旧实现用 walletProfileStore.{toggleHiddenToken, togglePinnedToken},
 *         里面 `if (!pid) return` 在 activeProfileId == null (用户没解锁/没导入)
 *         时直接早 return. 按钮 click 触发但 state 不变 → UI 纹丝不动.
 *
 * 设计:
 *   - 独立 service, **不**依赖 walletProfileStore / activeProfileId.
 *   - localStorage `dex_token_mgmt_v1` 存 { hidden: string[], pinned: string[] }
 *   - 大小写敏感统一: symbol 内部全部 toUpperCase 比较 / 存储.
 *   - reactive 信号: tokenMgmtTick ref, 任何 computed access .value 即可订阅.
 *   - 跨 tab: window 'storage' 事件触发 bumpTokenMgmtTick.
 *
 * 跨 profile 共享是预期行为 (用户隐藏 SATS = 我所有钱包都不再看到 SATS).
 * 老 walletProfile.{hiddenTokens, pinnedTokens} 字段保留但不再使用 (无破坏).
 */
import { ref } from 'vue'

const STORAGE_KEY = 'dex_token_mgmt_v1'

interface TokenMgmtState {
  hidden: string[]
  pinned: string[]
}

/** 任何 isHidden/isPinned/listHidden/listPinned 的消费 computed 应在 effect 内
 *  访问一次 .value 来订阅变化. */
export const tokenMgmtTick = ref(0)

function bump(): void {
  tokenMgmtTick.value++
}

function load(): TokenMgmtState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { hidden: [], pinned: [] }
    const obj = JSON.parse(raw)
    return {
      hidden: Array.isArray(obj?.hidden) ? obj.hidden.filter((x: any) => typeof x === 'string') : [],
      pinned: Array.isArray(obj?.pinned) ? obj.pinned.filter((x: any) => typeof x === 'string') : [],
    }
  } catch {
    return { hidden: [], pinned: [] }
  }
}

function save(s: TokenMgmtState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
  } catch (e) {
    console.warn('[tokenMgmt] persist failed:', e)
  }
}

function norm(symbol: string): string {
  return (symbol || '').toUpperCase()
}

/** 是否被隐藏 (大小写无关) */
export function isHidden(symbol: string): boolean {
  if (!symbol) return false
  tokenMgmtTick.value  // subscribe (no-op for callers, but keeps reactive readers honest)
  return load().hidden.includes(norm(symbol))
}

/** 是否被钉住 (大小写无关) */
export function isPinned(symbol: string): boolean {
  if (!symbol) return false
  tokenMgmtTick.value
  return load().pinned.includes(norm(symbol))
}

/** Hide on / off. 写后 bump tick. */
export function toggleHidden(symbol: string): boolean {
  if (!symbol) return false
  const sym = norm(symbol)
  const s = load()
  const has = s.hidden.includes(sym)
  s.hidden = has ? s.hidden.filter(x => x !== sym) : [...s.hidden, sym]
  // 钉住与隐藏互斥: 隐藏时自动取消钉住
  if (!has) s.pinned = s.pinned.filter(x => x !== sym)
  save(s)
  bump()
  return !has  // 返回新状态 (true = 现在被隐藏了)
}

/** Pin on / off. 写后 bump tick. */
export function togglePinned(symbol: string): boolean {
  if (!symbol) return false
  const sym = norm(symbol)
  const s = load()
  const has = s.pinned.includes(sym)
  s.pinned = has ? s.pinned.filter(x => x !== sym) : [...s.pinned, sym]
  // 钉住时自动取消隐藏
  if (!has) s.hidden = s.hidden.filter(x => x !== sym)
  save(s)
  bump()
  return !has
}

/** 主动恢复 (从隐藏取出 + 同时 pin, 给 trending + 按钮用) */
export function unhideAndPin(symbol: string): void {
  if (!symbol) return
  const sym = norm(symbol)
  const s = load()
  s.hidden = s.hidden.filter(x => x !== sym)
  if (!s.pinned.includes(sym)) s.pinned = [...s.pinned, sym]
  save(s)
  bump()
}

/** 清空隐藏 (UI "全部显示" 入口) */
export function clearHidden(): void {
  const s = load()
  s.hidden = []
  save(s)
  bump()
}

/** 全部隐藏 symbol 列表 */
export function listHidden(): string[] {
  tokenMgmtTick.value
  return load().hidden.slice()
}

/** 全部 pinned symbol 列表 */
export function listPinned(): string[] {
  tokenMgmtTick.value
  return load().pinned.slice()
}

/** 跨 tab 同步 */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) bump()
  })
}
