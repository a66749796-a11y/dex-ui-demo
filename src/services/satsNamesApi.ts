/**
 * Sats Names + Bitmap 服务 — 解析 .sats 域名和 .bitmap 区块字符
 *
 * 概念:
 *   - .sats 域名: 在 BTC 链上的 inscription, content = "name.sats" (例: "satoshi.sats")
 *     按规则: 第一个铭刻该 name 的 inscription 持有者 = 域名所有者
 *   - .bitmap: 在 BTC 链上的 inscription, content = "{block_height}.bitmap" (例: "840000.bitmap")
 *     每个区块号只能被铭刻一次, 第一个 = 该区块的 owner
 *
 * [SAFETY-SCRUBBED] 纯展示 demo: 真实 GeniiData / ordinals.com 网络请求已全部移除,
 *   所有查询函数返回类型匹配的空 mock, 上层页面渲染"空数据"而非报错.
 */

// [SAFETY-SCRUBBED] 真实 GeniiData / ordinals.com endpoint 已移除 (mock-only demo).
const ORD_BASE = ''

interface FetchOpts {
  signal?: AbortSignal
}

// 修复 (Bug 174): .sats name 协议规则: 仅 [a-z0-9_-]+, 严校验防 path-traversal.
const SATS_NAME_RE = /^[a-z0-9_-]{1,64}$/
// 修复 (Bug 176): BTC 地址快速校验.
function isPlausibleBtcAddress(addr: any): boolean {
  if (typeof addr !== 'string') return false
  if (addr.length < 14 || addr.length > 100) return false
  return /^[a-zA-Z0-9]+$/.test(addr)
}

export interface SatsName {
  /** 域名 (含 .sats 后缀) */
  name: string
  /** Inscription ID (创世) */
  inscription_id: string
  /** Inscription number */
  inscription_number?: number
  /** 当前持有地址 */
  owner_address: string
  /** 关联的 sat number */
  sat?: number
  /** 创建时间 (unix s) */
  created_at?: number
  /** 注册区块高度 */
  block_height?: number
}

export interface BitmapInfo {
  /** 区块高度 */
  block_height: number
  /** Inscription ID */
  inscription_id: string
  /** Inscription number */
  inscription_number?: number
  /** 当前持有地址 */
  owner_address: string
  /** 该区块包含的交易数 (该 bitmap 的"district" 数) */
  district_count?: number
  /** 创建时间 */
  created_at?: number
}

/**
 * 解析 .sats 域名 → 持有人 + inscription
 * 例: "satoshi.sats" / "satoshi"
 *
 * [SAFETY-SCRUBBED] mock-only demo: 不向真实 GeniiData 请求, 始终返回 null.
 */
export async function lookupSatsName(name: string, _opts?: FetchOpts): Promise<SatsName | null> {
  if (typeof name !== 'string') return null
  const cleaned = name.trim().toLowerCase().replace(/\.sats$/, '')
  // 修复 (Bug 174): 严格协议字符集校验, 防 attacker 传 "../../admin" 注入 path.
  if (!SATS_NAME_RE.test(cleaned)) return null

  // 真实网络请求已移除, 返回空结果.
  return null
}

/**
 * 反查地址持有的所有 .sats 域名
 *
 * [SAFETY-SCRUBBED] mock-only demo: 不向真实 GeniiData 请求, 始终返回空列表.
 */
export async function getAddressSatsNames(address: string, _opts?: FetchOpts): Promise<SatsName[]> {
  // 修复 (Bug 176): 校验地址防注入.
  if (!isPlausibleBtcAddress(address)) return []
  // 真实网络请求已移除, 返回空列表.
  return []
}

/**
 * 解析 .bitmap → 持有人 + inscription
 * 例: "840000.bitmap" / 840000
 *
 * [SAFETY-SCRUBBED] mock-only demo: 不向真实 GeniiData 请求, 始终返回 null.
 */
export async function lookupBitmap(heightOrName: string | number, _opts?: FetchOpts): Promise<BitmapInfo | null> {
  let height: number
  if (typeof heightOrName === 'number') {
    height = heightOrName
  } else {
    const cleaned = heightOrName.trim().toLowerCase().replace(/\.bitmap$/, '')
    height = parseInt(cleaned, 10)
    if (Number.isNaN(height)) return null
  }
  if (height < 0 || height > 1_000_000) return null

  // 真实网络请求已移除, 返回空结果.
  return null
}

/**
 * 校验输入 — 自动判断是 .sats / .bitmap / 其他
 */
export function detectQueryType(input: string): 'sats' | 'bitmap' | 'unknown' {
  const s = input.trim().toLowerCase()
  if (!s) return 'unknown'
  if (s.endsWith('.sats')) return 'sats'
  if (s.endsWith('.bitmap')) return 'bitmap'
  // 纯数字 → 可能是 bitmap (区块高度)
  if (/^\d+$/.test(s) && parseInt(s, 10) <= 1_000_000) return 'bitmap'
  // 字母 (不含 .) → 可能是 .sats 简写
  if (/^[a-z0-9_-]+$/.test(s)) return 'sats'
  return 'unknown'
}

export function formatTimeAgo(unixSec?: number): string {
  if (!unixSec) return '—'
  const diff = Date.now() / 1000 - unixSec
  if (diff < 60) return '刚刚'
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)} 天前`
  if (diff < 86400 * 365) return `${Math.floor(diff / 86400 / 30)} 月前`
  return `${Math.floor(diff / 86400 / 365)} 年前`
}

export { ORD_BASE }
