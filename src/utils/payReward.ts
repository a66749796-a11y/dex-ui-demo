/**
 * w98 · 付款返现计算 (DEMO 品牌式红包彩蛋).
 *
 * 设计:
 *   - 随机比例 (0.5% - 2%) 模拟"不定额红包"惊喜感.
 *   - 下限 10 sats (防极小金额返 0 没意义), 上限 500 sats (防大额满溢).
 *   - 5% 概率不返现 (避免每次都返, 保持"彩蛋"稀缺性; 固定概率便于单测).
 *   - 仅 sats/brc20/runes 类 fungible 资产返现; ordinals/nft 非 fungible 不返.
 *
 * 所有参数都注入, 便于单测时 mock random.
 */

export type RewardAsset = 'sats' | 'brc20' | 'ordinals' | 'runes' | 'nft'

export interface ComputeRewardOpts {
  /** 付款金额 (单位 sats) */
  amountSat: number
  /** 付款资产 */
  asset: RewardAsset
  /** 随机数生成器, 默认 Math.random. 单测可注入 deterministic 函数. */
  rng?: () => number
  /** 返现下限 (sats), 默认 10 */
  minSats?: number
  /** 返现上限 (sats), 默认 500 */
  maxSats?: number
  /** 不返现概率 (0-1), 默认 0.05 (5% 概率无彩蛋) */
  skipChance?: number
}

/**
 * 计算本次付款返现 sats 数. 不返现时返回 0.
 */
export function computeReward(opts: ComputeRewardOpts): number {
  const {
    amountSat,
    asset,
    rng = Math.random,
    minSats = 10,
    maxSats = 500,
    skipChance = 0.05,
  } = opts

  // 修复 (Bug 218): NaN 防御. NaN <= 0 是 false, 后续运算让 reward 变 NaN
  //   会污染余额. 显式 isFinite 检查 + 上限防 Infinity.
  if (typeof amountSat !== 'number' || !isFinite(amountSat) || amountSat <= 0) return 0
  if (amountSat > 2.1e15) return 0  // 21M BTC 上限.
  if (asset === 'ordinals' || asset === 'nft') return 0

  // 5% 概率不返现 (稀缺彩蛋感)
  if (rng() < skipChance) return 0

  // 随机比例 0.5% - 2%
  const ratio = 0.005 + rng() * 0.015
  const raw = Math.floor(amountSat * ratio)

  // 钳制到 [minSats, maxSats]
  if (raw < minSats) {
    // 金额太小, 按比例算不到下限: 如果 amountSat 本身 < minSats*50 也直接不返
    // (例如付 100 sats 返 10 就是 10%, 过多; 改为不返)
    if (amountSat < minSats * 50) return 0
    return minSats
  }
  if (raw > maxSats) return maxSats
  return raw
}
