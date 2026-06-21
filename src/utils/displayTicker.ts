/**
 * displayTicker — BRC-20 / Runes ticker 显示规范化.
 *
 * Indexer (BIS / OPI / OKX) 返的 BRC-20 ticker 大小写敏感, 但前端列表/卡片
 * 长期 toUpperCase 显示. 个别 ticker 需保留特殊大小写形式时, 在 SPECIAL_CASE
 * map 中登记 (按 upper key 查 → 返特殊形态).
 *
 * 规则:
 *   1. SPECIAL_CASE map 命中 (按 upper key 查) → 直接返特殊形态
 *   2. 长度 ≤ 4 → toUpperCase (与 ORDI/SATS/RATS/MUBI 等 BRC-20 主流惯例一致)
 *   3. 其它 → 原样返回 (例如 ordinals 名/Runes 含点号 'DOG·GO·TO·THE·MOON')
 *
 * 调用约定:
 *   - 仅用于 UI 显示层. 任何 store key / API 入参 / 排序去重仍用 toUpperCase
 *     做归一化 (大小写敏感比较是 indexer 侧的 source of truth).
 *
 * 例:
 *   displayTicker('ordi')   → 'ORDI'
 *   displayTicker('sats')   → 'SATS'
 *   displayTicker('Hello')  → 'Hello' (>4 字符, 保留原样)
 */

const SPECIAL_CASE: Record<string, string> = {}

export function displayTicker(raw: string): string {
  if (!raw) return ''
  const upper = raw.toUpperCase()
  // 1. 特殊大小写 (SPECIAL_CASE 命中)
  if (SPECIAL_CASE[upper]) return SPECIAL_CASE[upper]
  // 2. ≤ 4 字符 BRC-20 主流 ticker 惯例全大写
  if (raw.length <= 4) return upper
  // 3. 其它 (Runes 长名 / 自定义 token / 链原生货币) 保留原样
  return raw
}

/**
 * displayTickerWithProtocol — 加协议后缀防撞名(决策 #069 D-9).
 *
 * 资产页 "DEMO (BRC-20) 100" vs "DEMO (L2 链) 0.000016" 是两个完全不同的币
 * 巧合同名, UI 不带协议后缀用户以为是同一个币以为合约对不上.
 *
 * 协议映射(资产协议字段 AssetName.Protocol 的标准取值):
 *   ""        → "BTC (L2 链)"
 *   "brc-20"  → "<ticker> (BRC-20)"
 *   "brc20"   → "<ticker> (BRC-20)"
 *   "ordx"    → "<ticker> (ORDX)"
 *   "runes"   → "<ticker> (Runes)"
 *   "rune"    → "<ticker> (Runes)"
 *   "ord"     → "<ticker> (Ordinals)"
 *   "ordinals"→ "<ticker> (Ordinals)"
 *   其他      → "<ticker> (<Protocol>)"
 */
export function displayTickerWithProtocol(ticker: string, protocol?: string): string {
  const p = (protocol || "").toLowerCase().trim()
  if (!ticker && !p) return "BTC (L2 链)"
  if (!ticker) return "BTC (L2 链)"
  const t = displayTicker(ticker)
  if (!p || p === "") return t
  switch (p) {
    case "brc-20":
    case "brc20":
      return `${t} (BRC-20)`
    case "ordx":
      return `${t} (ORDX)`
    case "runes":
    case "rune":
      return `${t} (Runes)`
    case "ord":
    case "ordinals":
      return `${t} (Ordinals)`
    default:
      return `${t} (${p.toUpperCase()})`
  }
}
