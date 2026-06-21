// =====================================================================
// numberFormat.ts — 统一数字格式化工具
// =====================================================================
// 解决:
// - 大数字 K/M/B/万/亿 缩写
// - 千分位
// - 价格主数 + 尾灰 (split for 视觉权重)
// - 涨跌幅 +/- 符号
// =====================================================================

/**
 * 千分位分隔
 */
export function withCommas(n: number, decimals = 2): string {
  if (!Number.isFinite(n)) return '—'
  const fixed = n.toFixed(decimals)
  const [intPart, decPart] = fixed.split('.')
  const intC = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return decPart ? `${intC}.${decPart}` : intC
}

/**
 * 紧凑大数字: 国际版 K/M/B/T
 *   1500    → "1.5K"
 *   1234567 → "1.23M"
 */
export function formatCompactEN(n: number, decimals = 2): string {
  if (!Number.isFinite(n)) return '—'
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs < 1_000) return sign + abs.toFixed(decimals).replace(/\.?0+$/, '')
  if (abs < 1_000_000) return sign + (abs / 1_000).toFixed(decimals) + 'K'
  if (abs < 1_000_000_000) return sign + (abs / 1_000_000).toFixed(decimals) + 'M'
  if (abs < 1_000_000_000_000) return sign + (abs / 1_000_000_000).toFixed(decimals) + 'B'
  return sign + (abs / 1_000_000_000_000).toFixed(decimals) + 'T'
}

/**
 * 紧凑大数字: 中文 万 / 亿
 *   1234     → "1,234"
 *   12,345   → "1.23万"
 *   12,345,678 → "1234.57万"
 *   1.23e8   → "1.23亿"
 */
export function formatCompactCN(n: number, decimals = 2): string {
  if (!Number.isFinite(n)) return '—'
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs < 10_000) return sign + withCommas(abs, decimals < 2 ? decimals : 2).replace(/\.?0+$/, '')
  if (abs < 100_000_000) return sign + (abs / 10_000).toFixed(decimals) + '万'
  if (abs < 1_000_000_000_000) return sign + (abs / 100_000_000).toFixed(decimals) + '亿'
  return sign + (abs / 1_000_000_000_000).toFixed(decimals) + '万亿'
}

/**
 * 自动按 locale 选 EN/CN
 */
export function formatCompact(n: number, locale = 'zh-CN', decimals = 2): string {
  return locale.startsWith('zh') ? formatCompactCN(n, decimals) : formatCompactEN(n, decimals)
}

/**
 * 价格智能小数位
 *   < 0.0001  → 8 位
 *   < 0.01    → 6 位
 *   < 1       → 4 位
 *   < 100     → 2 位
 *   >= 100    → 2 位 (千分位)
 */
export function priceDecimals(n: number): number {
  const abs = Math.abs(n)
  if (abs < 0.0001) return 8
  if (abs < 0.01) return 6
  if (abs < 1) return 4
  return 2
}

/**
 * 价格主黑+尾灰 split
 *   0.00012345 with sigDigits=5
 *   → { head: '0.00012', tail: '345' }
 *
 * sigDigits = 主数有效位 (从第一个非零开始算), 尾巴自动 split
 * 整数部分始终在 head 内
 */
export function splitPriceText(
  n: number,
  sigDigits = 5,
): { head: string; tail: string; raw: string } {
  if (!Number.isFinite(n)) return { head: '—', tail: '', raw: '—' }
  const dec = priceDecimals(n)
  const raw = withCommas(n, dec)
  const dotIdx = raw.indexOf('.')
  if (dotIdx < 0) return { head: raw, tail: '', raw }
  const intPart = raw.slice(0, dotIdx)
  const decPart = raw.slice(dotIdx + 1)
  // 计算有效位起点 (跳过前导 0)
  let firstNonZero = 0
  while (firstNonZero < decPart.length && decPart[firstNonZero] === '0') firstNonZero++
  const headDecLen = Math.min(decPart.length, firstNonZero + sigDigits)
  const headDec = decPart.slice(0, headDecLen)
  const tail = decPart.slice(headDecLen)
  const head = headDec ? `${intPart}.${headDec}` : intPart
  return { head, tail, raw }
}

/**
 * 涨跌幅格式化: +5.23% / -1.82%
 */
export function formatPercent(n: number, decimals = 2): string {
  if (!Number.isFinite(n)) return '—'
  const sign = n > 0 ? '+' : ''
  return `${sign}${n.toFixed(decimals)}%`
}
