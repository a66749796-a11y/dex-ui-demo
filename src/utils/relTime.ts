/**
 * 相对时间格式化 — "刚刚" / "5分前" / "3小时前" / "2天前" / "1月前".
 *
 * 用途: 挂单上架时间 / activity 时间轴 / transfer 记录显示.
 *
 * 设计要点:
 *   - 默认 ms 单位 (unix ms). 传 'sec' 自动 * 1000
 *   - 允许传 now (ms), 便于测试
 *   - 超过 30 天显示绝对日期 (`YYYY-MM-DD`)
 *   - 毛头 5 秒统一为 '刚刚' — 避免 "0s 前" 这种怪
 *   - 未来时间也稳健 (显示 'just now', 不显示 '-5s 前')
 */

export type TimeUnit = 'ms' | 'sec'

export interface RelTimeOpts {
  /** 时间戳单位, 默认 'ms' */
  unit?: TimeUnit
  /** 当前时间 (ms), 测试时可注入 */
  now?: number
  /** 超过多少天后显示绝对日期 (默认 30) */
  absDaysThreshold?: number
}

export function formatRelTime(ts: number | null | undefined, opts: RelTimeOpts = {}): string {
  if (ts === null || ts === undefined || !isFinite(ts) || ts <= 0) return ''

  const unit = opts.unit ?? 'ms'
  const now = opts.now ?? Date.now()
  const absDays = opts.absDaysThreshold ?? 30

  const tsMs = unit === 'sec' ? ts * 1000 : ts
  const diffSec = Math.floor((now - tsMs) / 1000)

  // 未来时间 (钟偏差 / 刚上架) 统一为 '刚刚'
  if (diffSec < 5) return '刚刚'
  if (diffSec < 60) return `${diffSec}秒前`
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}分前`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}小时前`

  const diffDays = Math.floor(diffSec / 86400)
  if (diffDays <= absDays) return `${diffDays}天前`

  // 超过阈值 — 绝对日期
  const d = new Date(tsMs)
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

/**
 * 计算挂单相对于 floor 的溢价/折扣百分比.
 *
 * @returns e.g. +12.5 (高于 floor 12.5%) / -5.8 (低于 floor 5.8%) / null (数据不足)
 */
export function floorPremiumPct(
  unitPriceSats: number | null | undefined,
  floorPriceSats: number | null | undefined,
): number | null {
  if (!unitPriceSats || !floorPriceSats || floorPriceSats <= 0) return null
  const pct = ((unitPriceSats - floorPriceSats) / floorPriceSats) * 100
  if (!isFinite(pct)) return null
  return Math.round(pct * 10) / 10 // 保留 1 位小数
}

/**
 * 溢价百分比 → 带符号的显示字符串.
 *
 * @example formatPremium(+12.5) → "+12.5%"
 * @example formatPremium(-5.8)  → "-5.8%"
 * @example formatPremium(0)     → "floor"
 * @example formatPremium(null)  → ""
 */
export function formatPremium(pct: number | null): string {
  if (pct === null || !isFinite(pct)) return ''
  if (Math.abs(pct) < 0.1) return 'floor'
  return pct > 0 ? `+${pct.toFixed(1)}%` : `${pct.toFixed(1)}%`
}
