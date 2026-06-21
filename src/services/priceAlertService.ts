/**
 * 价格预警服务 — 接通 priceStore 实时数据 + 浏览器 Notification + Toast 触发
 *
 * 设计:
 *   1. 用户在 PriceAlertsListPage / PriceAlertPage 添加预警
 *   2. 走 localStorage 持久化 (跨刷新有效)
 *   3. usePriceStore 每次拉到新价格 → 调 checkAlerts() → 触发 fired alert
 *   4. 触发: toast 提示 + (已授权时) 浏览器 Notification
 *   5. 触发后自动标记 fired (避免重复触发, 直到价格再次跨过阈值)
 *
 * 不依赖交易所. 仅前端 service.
 */

import { toast } from '../stores/useToastStore'

const STORAGE_KEY = 'dex:price:alerts:v1'

/** 预警类型 */
export type AlertCondition =
  | 'above'         // 上穿 (lastSeen < threshold && now >= threshold)
  | 'below'         // 下穿
  | 'change_pct'    // 24h 涨跌幅超过

/** 价格预警条目 */
export interface PriceAlert {
  /** 唯一 id (uuid 或 timestamp) */
  id: string
  /** CoinGecko coin id (bitcoin / ethereum / ...) */
  coinId: string
  /** 显示符号 (BTC / ETH) */
  symbol: string
  /** 触发条件 */
  condition: AlertCondition
  /** 阈值 (USD 价 或 涨跌 %) */
  threshold: number
  /** 货币基准 (above/below 用) */
  currency: 'usd' | 'cny'
  /** 是否已触发 (avoid 重复) */
  fired: boolean
  /** 上次触发时间 (unix ms) */
  firedAt?: number
  /** 上次见到的价格 (用于检测跨越) */
  lastSeenPrice?: number
  /** 创建时间 */
  createdAt: number
  /** 备注 */
  note?: string
  /** 是否启用 */
  enabled: boolean
}

// 修复 (Bug 121): localStorage schema 校验. 无校验会让 attacker / 扩展写入
//                伪 alert (如 threshold=-Infinity 让 checkAlerts 永远触发 toast spam).
//                也防 XSS: symbol 用于 UI notification 标题, 必须限长 + 类型检查.
const VALID_CONDITIONS: ReadonlySet<AlertCondition> = new Set(['above', 'below', 'change_pct'])
const VALID_CURRENCIES: ReadonlySet<'usd' | 'cny'> = new Set(['usd', 'cny'])
const ALERT_CAP = 500

function isValidAlert(x: any): x is PriceAlert {
  if (!x || typeof x !== 'object') return false
  if (typeof x.id !== 'string' || x.id.length === 0 || x.id.length > 64) return false
  if (typeof x.coinId !== 'string' || x.coinId.length === 0 || x.coinId.length > 64) return false
  if (typeof x.symbol !== 'string' || x.symbol.length === 0 || x.symbol.length > 32) return false
  if (!VALID_CONDITIONS.has(x.condition)) return false
  if (typeof x.threshold !== 'number' || !isFinite(x.threshold)) return false
  if (!VALID_CURRENCIES.has(x.currency)) return false
  if (typeof x.fired !== 'boolean') return false
  if (typeof x.enabled !== 'boolean') return false
  if (typeof x.createdAt !== 'number' || !isFinite(x.createdAt) || x.createdAt < 0) return false
  if (x.firedAt !== undefined && (typeof x.firedAt !== 'number' || !isFinite(x.firedAt))) return false
  if (x.lastSeenPrice !== undefined && (typeof x.lastSeenPrice !== 'number' || !isFinite(x.lastSeenPrice))) return false
  if (x.note !== undefined && (typeof x.note !== 'string' || x.note.length > 512)) return false
  return true
}

/** 加载所有预警 */
export function loadAlerts(): PriceAlert[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    // 修复 (Bug 121): cap 数量 + 严格 schema 校验.
    const limited = parsed.length > ALERT_CAP ? parsed.slice(0, ALERT_CAP) : parsed
    return limited.filter(isValidAlert)
  } catch {
    return []
  }
}

/** 保存预警列表 */
export function saveAlerts(list: PriceAlert[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch { /* quota exceeded — ignore */ }
}

/** 添加预警 */
export function addAlert(input: Omit<PriceAlert, 'id' | 'fired' | 'createdAt' | 'enabled'> & { enabled?: boolean }): PriceAlert {
  const list = loadAlerts()
  // 修复 (Bug 121): 用 crypto.randomUUID() 替代 Math.random() — 并发创建时防碰撞.
  //                fallback 到 ts+random 以支持老浏览器.
  const id = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`
  const newAlert: PriceAlert = {
    id,
    fired: false,
    createdAt: Date.now(),
    enabled: input.enabled ?? true,
    ...input,
  }
  // 修复 (Bug 195): addAlert 入口处用 isValidAlert 二次校验. 之前只在
  //                loadAlerts 出口处过滤, 但 add 阶段返回给 caller 的 newAlert
  //                可能含 NaN/超长字段, 让 caller 立即用它产生异常 (toast / state 错乱).
  if (!isValidAlert(newAlert)) {
    throw new Error('预警参数非法 (threshold/symbol/condition 字段不合法)')
  }
  // 修复 (Bug 121): cap 防用户无限添加 (UI bug / 批量导入 attacker csv).
  if (list.length >= ALERT_CAP) {
    throw new Error(`预警数量达上限 (${ALERT_CAP}), 请先删除旧预警`)
  }
  list.push(newAlert)
  saveAlerts(list)
  return newAlert
}

/** 删除预警 */
export function removeAlert(id: string): void {
  saveAlerts(loadAlerts().filter(a => a.id !== id))
}

/** 启用/禁用 */
export function toggleAlert(id: string, enabled: boolean): void {
  const list = loadAlerts()
  const a = list.find(x => x.id === id)
  if (a) {
    a.enabled = enabled
    if (!enabled) a.fired = false  // 重新启用时允许再次触发
    saveAlerts(list)
  }
}

/** 重置触发状态 (用户主动 reset) */
export function resetFiredAlert(id: string): void {
  const list = loadAlerts()
  const a = list.find(x => x.id === id)
  if (a) {
    a.fired = false
    a.firedAt = undefined
    saveAlerts(list)
  }
}

/**
 * 浏览器 Notification 授权请求 (用户主动开启预警时调)
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) return 'denied'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  try {
    return await Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

/** 弹一个 Notification (静默降级到 toast) */
function fireNotification(title: string, body: string) {
  // Toast 永远显示 (UI 反馈)
  toast.success(`${title} — ${body}`)
  // 浏览器系统通知 (如已授权)
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: 'price-alert',
      })
    } catch { /* ignore */ }
  }
}

/**
 * 价格更新数据 (来自 priceStore.byId)
 */
export interface PriceSample {
  coinId: string
  symbol: string
  usd: number
  cny: number
  change24h: number  // 百分比
}

/**
 * 检查所有预警 — 由 priceStore 在每次拉到新价格时调用
 *
 * @param samples 当前所有币种最新价格样本
 * @returns 触发的 alerts (用于 UI 反馈, 通常已经 fireNotification 过了)
 */
export function checkAlerts(samples: PriceSample[]): PriceAlert[] {
  const list = loadAlerts()
  const fired: PriceAlert[] = []
  let dirty = false

  for (const a of list) {
    if (!a.enabled || a.fired) continue
    const sample = samples.find(s => s.coinId === a.coinId)
    if (!sample) continue

    let triggered = false
    let msg = ''

    if (a.condition === 'above') {
      const price = a.currency === 'cny' ? sample.cny : sample.usd
      const last = a.lastSeenPrice ?? price
      // 上穿: 上次低于阈值, 当前 >= 阈值
      if (last < a.threshold && price >= a.threshold) {
        triggered = true
        msg = `${a.symbol} 上穿 ${formatPrice(a.threshold, a.currency)} — 当前 ${formatPrice(price, a.currency)}`
      }
      a.lastSeenPrice = price
      dirty = true
    } else if (a.condition === 'below') {
      const price = a.currency === 'cny' ? sample.cny : sample.usd
      const last = a.lastSeenPrice ?? price
      if (last > a.threshold && price <= a.threshold) {
        triggered = true
        msg = `${a.symbol} 下破 ${formatPrice(a.threshold, a.currency)} — 当前 ${formatPrice(price, a.currency)}`
      }
      a.lastSeenPrice = price
      dirty = true
    } else if (a.condition === 'change_pct') {
      // |24h 涨跌| 超过阈值 (绝对值)
      if (Math.abs(sample.change24h) >= Math.abs(a.threshold)) {
        triggered = true
        const sign = sample.change24h >= 0 ? '+' : ''
        msg = `${a.symbol} 24h 波动 ${sign}${sample.change24h.toFixed(2)}% (阈值 ±${Math.abs(a.threshold)}%)`
      }
    }

    if (triggered) {
      a.fired = true
      a.firedAt = Date.now()
      fireNotification(`📊 ${a.symbol} 价格预警`, msg + (a.note ? ` · ${a.note}` : ''))
      fired.push({ ...a })
      dirty = true
    }
  }

  if (dirty) saveAlerts(list)
  return fired
}

function formatPrice(v: number, currency: 'usd' | 'cny'): string {
  if (currency === 'cny') return '¥' + v.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
  return '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2 })
}

/**
 * 获取某 coin 的所有预警 (用于交易对详情页显示)
 */
export function getAlertsForCoin(coinId: string): PriceAlert[] {
  return loadAlerts().filter(a => a.coinId === coinId)
}

/** 清空所有触发记录 */
export function resetAllFired(): void {
  const list = loadAlerts()
  for (const a of list) {
    a.fired = false
    a.firedAt = undefined
  }
  saveAlerts(list)
}
