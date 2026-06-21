/**
 * 特殊 sat 检测 — 在标准 5 级 rarity 之外, 发现 Vintage / Pizza / Palindrome 等收藏品类.
 *
 * 数据基于:
 *   - Ordinals 协议: 第一个 sat 编号 = 0, 每区块 50 BTC * 1e8 sats (前 4 年)
 *   - 历史事件: laszlo pizza tx (2010-05-22), Block 9 (中本聪首笔交易)
 *
 * 完全前端计算, 不依赖任何 API.
 */

/** 特殊 sat 类型 */
export type SpecialSatKind =
  | 'vintage'      // Block < 1000 (Genesis 时代, 极稀有)
  | 'block-9'      // Block 9 (中本聪首笔 BTC 交易, 转给 Hal Finney)
  | 'pizza'        // Laszlo Pizza Tx 涉及的 sats (2010-05-22, 10000 BTC)
  | 'block-78'     // Block 78 之前 (Casey "vintage" 严格定义)
  | 'palindrome'   // sat number 是回文数 (e.g. 12321)
  | 'sequential'   // sat number 全部相同 (e.g. 333333)
  | 'milestone'    // 整十/百/千万亿等里程碑 (e.g. 1000000)
  | 'jpeg'         // 范围在第一个 inscription (Block 767430) 之前 (vs jpeg 时代)
  | 'name-short'   // sat name 极短 (≤ 3 字符)
  | 'sat-666'      // 含 666 (cursed)

export interface SpecialSatDetection {
  kind: SpecialSatKind
  label: string
  emoji: string
  /** 加分权重 (用于综合排序) */
  weight: number
  /** 详情说明 */
  description: string
}

/** Block 0 = 中本聪 Genesis Block. 但 Genesis sat 不可花费 (协议规定). */
const BLOCK_0_RANGE_END = 50 * 1e8  // 5,000,000,000 sats
const BLOCK_9_START = 9 * 50 * 1e8   // Block 9 起始 sat
const BLOCK_9_END = 10 * 50 * 1e8    // Block 9 结束
const VINTAGE_THRESHOLD = 78 * 50 * 1e8  // Block 78 (Casey 定义的 "vintage")

// Laszlo Pizza Tx (2010-05-22): Block 57043, 转 10000 BTC
// 实际涉及的 sat ranges 复杂, 这里用 block range 估算
const PIZZA_BLOCK_START = 57000
const PIZZA_BLOCK_END = 57100
const PIZZA_SAT_START = PIZZA_BLOCK_START * 50 * 1e8
const PIZZA_SAT_END = PIZZA_BLOCK_END * 50 * 1e8

// 第一个 inscription 在 Block 767430 (2022-12-14) 之前 = "jpeg 之前" sats
const PRE_INSCRIPTION_BLOCK = 767430

/**
 * 检测一个 sat 的特殊属性 (可能多个, 例: Block 9 同时是 vintage)
 *
 * @param satNumber sat 编号
 * @param block     出生区块 (可选, 没有则从 satNumber 推算)
 * @param satName   sat 名 (来自 ord API SatDetail.name, 用于 short-name 检测)
 */
export function detectSpecialSats(
  satNumber: number,
  block?: number,
  satName?: string,
): SpecialSatDetection[] {
  const results: SpecialSatDetection[] = []
  const numStr = satNumber.toString()

  // Block 0 (Genesis, 不可花费)
  if (satNumber < BLOCK_0_RANGE_END) {
    results.push({
      kind: 'vintage',
      label: 'Genesis',
      emoji: '🌱',
      weight: 100,
      description: 'Block 0 (中本聪 Genesis Block, 协议不可花费)',
    })
  }
  // Block 9 (Hal Finney 首笔)
  else if (satNumber >= BLOCK_9_START && satNumber < BLOCK_9_END) {
    results.push({
      kind: 'block-9',
      label: 'Block 9',
      emoji: '🎩',
      weight: 80,
      description: 'Block 9 — 中本聪转给 Hal Finney 的首笔 BTC 交易',
    })
  }
  // Vintage (Block < 78)
  else if (satNumber < VINTAGE_THRESHOLD) {
    const b = Math.floor(satNumber / (50 * 1e8))
    results.push({
      kind: 'block-78',
      label: 'Vintage',
      emoji: '🏛',
      weight: 60,
      description: `出生于 Block ${b} (Casey "vintage" 定义: < Block 78)`,
    })
  }

  // Pizza (laszlo 历史)
  if (satNumber >= PIZZA_SAT_START && satNumber < PIZZA_SAT_END) {
    results.push({
      kind: 'pizza',
      label: 'Pizza',
      emoji: '🍕',
      weight: 50,
      description: 'Laszlo Pizza Tx 时代 (2010-05-22, 10000 BTC = 2 张披萨)',
    })
  }

  // 回文数 (≥ 5 位)
  if (numStr.length >= 5 && isPalindrome(numStr)) {
    results.push({
      kind: 'palindrome',
      label: '回文',
      emoji: '🔁',
      weight: 30,
      description: `sat number 是 ${numStr.length} 位回文数: ${numStr}`,
    })
  }

  // 全部相同 (≥ 4 位)
  if (numStr.length >= 4 && /^(\d)\1+$/.test(numStr)) {
    results.push({
      kind: 'sequential',
      label: '同字',
      emoji: '🎯',
      weight: 40,
      description: `sat number 全部相同: ${numStr}`,
    })
  }

  // 里程碑 (整 10^n)
  if (/^[1-9]0+$/.test(numStr) && numStr.length >= 6) {
    results.push({
      kind: 'milestone',
      label: '里程碑',
      emoji: '🏁',
      weight: 25,
      description: `整 ${numStr.length - 1} 位 0 的里程碑 sat`,
    })
  }

  // 含 666 (cursed-ish 文化)
  if (numStr.includes('666')) {
    results.push({
      kind: 'sat-666',
      label: '666',
      emoji: '😈',
      weight: 10,
      description: 'sat number 含 "666" (Cursed 文化)',
    })
  }

  // pre-inscription 时代 (jpeg-free)
  if (block !== undefined && block < PRE_INSCRIPTION_BLOCK) {
    results.push({
      kind: 'jpeg',
      label: 'pre-jpeg',
      emoji: '🛡️',
      weight: 15,
      description: `出生于 Block ${block} (第一个 inscription Block 767430 之前)`,
    })
  }

  // sat name 极短 (3 字符及以下)
  if (satName && satName.length > 0 && satName.length <= 3) {
    results.push({
      kind: 'name-short',
      label: '短名',
      emoji: '📛',
      weight: 35,
      description: `sat name "${satName}" 仅 ${satName.length} 字符 (极稀有)`,
    })
  }

  return results
}

function isPalindrome(s: string): boolean {
  const len = s.length
  for (let i = 0; i < Math.floor(len / 2); i++) {
    if (s[i] !== s[len - 1 - i]) return false
  }
  return true
}

/** 综合特殊度评分 (用于排序) */
export function specialSatScore(detections: SpecialSatDetection[]): number {
  return detections.reduce((sum, d) => sum + d.weight, 0)
}
