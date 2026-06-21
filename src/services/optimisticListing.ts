/**
 * 乐观挂单 (optimistic listing) 服务
 *
 * 用途:
 *   用户挂单 PSBT 已广播但 indexer 还没扫到时, 在前端 listings UI 顶部
 *   立即显示一条 "我的待确认挂单", 给用户即时反馈.
 *
 * 流程:
 *   1. 挂单流程成功广播 tx 后, 调 `addOptimisticListing(ticker, listing)` 持久化到 sessionStorage
 *   2. Brc20TokenMarketPage mount 时调 `getOptimisticListings(ticker)` 读取 + 订阅事件
 *   3. 渲染列表时合并 optimistic + 真实 indexer listings (前者排在最上方, 带 pending 标记)
 *   4. 真实 listing (相同 inscription_id) 入库后, 自动调 `removeOptimisticListing()`
 *   5. 30 分钟自动过期清理 (避免脏数据残留)
 *
 * 存储:
 *   sessionStorage 键名: `dex:optimistic_listings:${tickerLower}`
 *   值: JSON.stringify(OptimisticListing[])
 *
 * 跨页通知:
 *   使用 BroadcastChannel 'dex:optimistic-listings'
 *   也通过 window event 'dex:optimistic-listing-changed' 兼容老浏览器.
 */

const STORAGE_KEY_PREFIX = 'dex:optimistic_listings:'
const CHANNEL_NAME = 'dex:optimistic-listings'
const EVENT_NAME = 'dex:optimistic-listing-changed'
const MAX_AGE_MS = 30 * 60 * 1000  // 30 分钟自动过期

/**
 * 一条乐观挂单 (与最终 DetailedListing 兼容的最小字段).
 * 用户可见的字段都是必需, 其他附加为 optional.
 */
export interface OptimisticListing {
  /** 唯一标识, 用于乐观 upsert + 真实 listing 入库后去重 */
  inscriptionId: string
  ticker: string
  /** 数量 (BRC-20 transfer inscription 的 amount, 字符串防精度) */
  amount: string
  /** 单价 (sats/单位) */
  unitPriceSats: number
  /** 总价 (sats) */
  priceSats: number
  /** 卖家地址 */
  ownerAddr: string
  /** 钱包广播 tx 时间 (unix ms), 用于过期清理 */
  createdAt: number
  /** 哪个市场触发的 ('dex-wallet' | 'nostr' | 'unisat' 等) */
  marketplace?: string
  /** tx hash, 链上扫描查询用 */
  txHash?: string | null
  /** 备用元数据 */
  meta?: Record<string, unknown>
}

function storageKey(ticker: string): string {
  return STORAGE_KEY_PREFIX + ticker.toLowerCase()
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null
    return window.sessionStorage
  } catch {
    return null
  }
}

function getChannel(): BroadcastChannel | null {
  try {
    if (typeof BroadcastChannel === 'undefined') return null
    return new BroadcastChannel(CHANNEL_NAME)
  } catch {
    return null
  }
}

// 修复 (Bug 133): optimistic listing schema 严格校验.
//                attacker / XSS 写入伪 listing → UI 把它显示在列表顶部, 用户点
//                "买入" 时若买入路径不重新查 indexer 校验, 可能给 attacker 转钱.
//                即使买入路径安全, 伪 listing 也能制造视觉欺骗 (USDT @ -1 sats).
const LISTING_CAP_PER_TICKER = 200
function isValidOptimisticListing(x: any): x is OptimisticListing {
  if (!x || typeof x !== 'object') return false
  if (typeof x.inscriptionId !== 'string' || x.inscriptionId.length === 0 || x.inscriptionId.length > 200) return false
  if (typeof x.ticker !== 'string' || x.ticker.length === 0 || x.ticker.length > 32) return false
  if (typeof x.amount !== 'string' || x.amount.length === 0 || x.amount.length > 80) return false
  // unitPriceSats / priceSats 必须是非负有限数字.
  if (typeof x.unitPriceSats !== 'number' || !isFinite(x.unitPriceSats) || x.unitPriceSats < 0) return false
  if (typeof x.priceSats !== 'number' || !isFinite(x.priceSats) || x.priceSats < 0) return false
  if (typeof x.ownerAddr !== 'string' || x.ownerAddr.length === 0 || x.ownerAddr.length > 200) return false
  if (typeof x.createdAt !== 'number' || !isFinite(x.createdAt) || x.createdAt < 0) return false
  if (x.marketplace !== undefined && (typeof x.marketplace !== 'string' || x.marketplace.length > 64)) return false
  if (x.txHash !== undefined && x.txHash !== null && (typeof x.txHash !== 'string' || x.txHash.length > 100)) return false
  return true
}

function readAll(ticker: string): OptimisticListing[] {
  const s = getStorage()
  if (!s) return []
  try {
    const raw = s.getItem(storageKey(ticker))
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    // 修复 (Bug 133): cap 数量 + 严格 schema 校验. 伪 listing 直接丢弃.
    const limited = arr.length > LISTING_CAP_PER_TICKER ? arr.slice(0, LISTING_CAP_PER_TICKER) : arr
    const valid = limited.filter(isValidOptimisticListing)
    // 自动过期清理
    const now = Date.now()
    const fresh = valid.filter((l) => now - l.createdAt < MAX_AGE_MS)
    if (fresh.length !== arr.length) writeAll(ticker, fresh)
    return fresh
  } catch {
    return []
  }
}

function writeAll(ticker: string, list: OptimisticListing[]): void {
  const s = getStorage()
  if (!s) return
  try {
    if (list.length === 0) {
      s.removeItem(storageKey(ticker))
    } else {
      s.setItem(storageKey(ticker), JSON.stringify(list))
    }
  } catch {
    // 配额溢出 / 隐私模式失败, 忽略
  }
}

/** 派发一次变化通知 (channel + window event). */
function broadcastChange(ticker: string, kind: 'add' | 'remove' | 'clear'): void {
  const detail = { ticker: ticker.toLowerCase(), kind }
  try {
    const ch = getChannel()
    if (ch) {
      ch.postMessage(detail)
      ch.close()
    }
  } catch { /* */ }
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail }))
    }
  } catch { /* */ }
}

/**
 * 添加一条乐观挂单 (覆盖同 inscription_id 的旧版本).
 */
export function addOptimisticListing(listing: OptimisticListing): void {
  // 修复 (Bug 133): 入参先 normalize createdAt 后整体 schema 校验, 防 caller bug
  //                 写入畸形数据让后续 readAll 把整个 ticker 列表丢弃.
  const merged: OptimisticListing = {
    ...listing,
    createdAt: listing?.createdAt || Date.now(),
  }
  if (!isValidOptimisticListing(merged)) {
    console.warn('[optimisticListing] reject invalid listing:', listing)
    return
  }
  const list = readAll(merged.ticker)
  const idx = list.findIndex((l) => l.inscriptionId === merged.inscriptionId)
  if (idx >= 0) list[idx] = merged
  else list.unshift(merged)   // 新加的在最前
  // 修复 (Bug 133): cap 防同一 ticker 累计无限增长.
  if (list.length > LISTING_CAP_PER_TICKER) list.length = LISTING_CAP_PER_TICKER
  writeAll(merged.ticker, list)
  broadcastChange(merged.ticker, 'add')
}

/** 移除单条 (真实 indexer listing 已入库后调用). */
export function removeOptimisticListing(ticker: string, inscriptionId: string): boolean {
  const list = readAll(ticker)
  const idx = list.findIndex((l) => l.inscriptionId === inscriptionId)
  if (idx < 0) return false
  list.splice(idx, 1)
  writeAll(ticker, list)
  broadcastChange(ticker, 'remove')
  return true
}

/** 清空某 ticker 全部. */
export function clearOptimisticListings(ticker: string): void {
  writeAll(ticker, [])
  broadcastChange(ticker, 'clear')
}

/** 读取某 ticker 当前全部 optimistic listings (已自动过期清理). */
export function getOptimisticListings(ticker: string): OptimisticListing[] {
  return readAll(ticker)
}

/**
 * 订阅某 ticker 的变化, 返回 unsubscribe 函数.
 * Pages 在 mounted 时订阅, beforeUnmount 时取消.
 */
export function subscribeOptimisticListings(
  ticker: string,
  callback: (list: OptimisticListing[]) => void,
): () => void {
  const tickerLc = ticker.toLowerCase()
  let ch: BroadcastChannel | null = null
  const handleMsg = (msg: { ticker: string; kind: string } | undefined) => {
    if (!msg || msg.ticker !== tickerLc) return
    callback(readAll(ticker))
  }
  // BroadcastChannel
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(CHANNEL_NAME)
      ch.onmessage = (ev: MessageEvent) => handleMsg(ev.data)
    }
  } catch { /* */ }
  // window event fallback
  const winListener = (ev: Event) => {
    const ce = ev as CustomEvent<{ ticker: string; kind: string }>
    handleMsg(ce.detail)
  }
  try {
    if (typeof window !== 'undefined') {
      window.addEventListener(EVENT_NAME, winListener as EventListener)
    }
  } catch { /* */ }

  // 立即触发一次
  callback(readAll(ticker))

  return () => {
    try {
      ch?.close()
    } catch { /* */ }
    try {
      if (typeof window !== 'undefined') {
        window.removeEventListener(EVENT_NAME, winListener as EventListener)
      }
    } catch { /* */ }
  }
}

/**
 * 把一组真实 indexer listings 与本地 optimistic 合并去重.
 * 同 inscriptionId 已有真实 -> 自动 prune optimistic.
 *
 * 返回值: 合并后的 listings, optimistic 在最前.
 */
export function mergeOptimisticIntoListings<T extends { inscriptionId?: string | null }>(
  ticker: string,
  realListings: T[],
): { merged: T[]; pendingIds: string[] } {
  const optimistic = readAll(ticker)
  if (optimistic.length === 0) return { merged: realListings, pendingIds: [] }

  const realIdSet = new Set(
    realListings
      .map((l) => l.inscriptionId)
      .filter((x): x is string => Boolean(x)),
  )

  // 真实已入库的 optimistic 自动 prune
  const stillPending = optimistic.filter((o) => !realIdSet.has(o.inscriptionId))
  if (stillPending.length !== optimistic.length) {
    writeAll(ticker, stillPending)
    broadcastChange(ticker, 'remove')
  }

  // 把 stillPending 转 cast 成 T (调用方要保证 cast 安全, 我们只用最小字段)
  const merged = [...(stillPending as unknown as T[]), ...realListings]
  return { merged, pendingIds: stillPending.map((o) => o.inscriptionId) }
}
