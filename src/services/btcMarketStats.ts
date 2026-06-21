/**
 * BTC 主网实时市场状态服务 (纯展示 demo 版)
 *
 * [SAFETY-SCRUBBED] 原本直连 alternative.me (恐贪指数) 与 mempool.space
 * (内存池 / 推荐 fee / 区块高度 / hashrate / 难度调整) 的真实网络 I/O 已全部移除。
 * 所有查询函数返回空 mock (null), 上层页面渲染"空数据"而非报错。
 */

interface FetchOpts { signal?: AbortSignal }

/** 恐贪指数 (alternative.me) */
export interface FearGreedIndex {
  /** 0-100 */
  value: number
  /** Extreme Fear / Fear / Neutral / Greed / Extreme Greed */
  value_classification: string
  /** 更新时间 (unix s) */
  timestamp: number
}

export async function getFearGreed(_opts?: FetchOpts): Promise<FearGreedIndex | null> {
  // [SAFETY-SCRUBBED] 真实 alternative.me 请求已移除 (mock-only demo).
  return null
}

/** mempool 推荐 fee (sat/vB) */
export interface MempoolFees {
  fastestFee: number   // 1 块内确认
  halfHourFee: number  // 30 分钟
  hourFee: number      // 1 小时
  economyFee: number   // 经济
  minimumFee: number
}

export async function getRecommendedFees(_opts?: FetchOpts): Promise<MempoolFees | null> {
  // [SAFETY-SCRUBBED] 真实 mempool.space 请求已移除 (mock-only demo).
  return null
}

/** 当前区块高度 */
export async function getBlockHeight(_opts?: FetchOpts): Promise<number | null> {
  // [SAFETY-SCRUBBED] 真实 mempool.space 请求已移除 (mock-only demo).
  return null
}

/** 内存池统计 */
export interface MempoolStats {
  /** 待确认 tx 数 */
  count: number
  /** 待打包 vsize (vB) */
  vsize: number
  /** 总待付 fee (sat) */
  total_fee: number
}

export async function getMempoolStats(_opts?: FetchOpts): Promise<MempoolStats | null> {
  // [SAFETY-SCRUBBED] 真实 mempool.space 请求已移除 (mock-only demo).
  return null
}

/** 难度调整 (本轮进度 + 距下次调整剩余块数 + 估计变化) */
export interface DifficultyAdjustment {
  progressPercent: number
  difficultyChange: number  // % (正负)
  remainingBlocks: number
  remainingTime: number     // ms 估算
  estimatedRetargetDate: number  // unix ms
  previousRetarget: number
  nextRetargetHeight: number
}

export async function getDifficultyAdjustment(_opts?: FetchOpts): Promise<DifficultyAdjustment | null> {
  // [SAFETY-SCRUBBED] 真实 mempool.space 请求已移除 (mock-only demo).
  return null
}

/**
 * 计算下次减半倒计时 (4 年一次, 每 210000 块)
 * @param currentHeight 当前区块高度
 */
export function calcHalvingCountdown(currentHeight: number) {
  // 修复 (Bug 371): currentHeight NaN/Infinity/超值防御.
  if (typeof currentHeight !== 'number' || !isFinite(currentHeight) || currentHeight < 0 || currentHeight > 1e9) {
    currentHeight = 0
  }
  const HALVING_INTERVAL = 210_000
  const AVG_BLOCK_TIME_S = 600  // 10 min

  const epoch = Math.floor(currentHeight / HALVING_INTERVAL)
  const nextHalvingHeight = (epoch + 1) * HALVING_INTERVAL
  const remainingBlocks = nextHalvingHeight - currentHeight
  const remainingSeconds = remainingBlocks * AVG_BLOCK_TIME_S

  // 当前每块奖励 (从 50 → 减半 epoch 次)
  const currentReward = 50 / Math.pow(2, epoch)
  const nextReward = 50 / Math.pow(2, epoch + 1)

  return {
    epoch,
    currentReward,
    nextReward,
    nextHalvingHeight,
    remainingBlocks,
    remainingSeconds,
    estimatedDate: Date.now() + remainingSeconds * 1000,
  }
}

/** 格式化倒计时 (天/时/分) */
export function formatCountdown(seconds: number): string {
  if (seconds <= 0) return '已到达'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d} 天 ${h} 小时`
  if (h > 0) return `${h} 小时 ${m} 分`
  return `${m} 分钟`
}

/** 恐贪 → 颜色 */
export function fearGreedColor(value: number): string {
  if (value < 25) return '#f44336'   // Extreme Fear (红)
  if (value < 45) return '#ff9800'   // Fear (橙)
  if (value < 55) return '#ffc107'   // Neutral (黄)
  if (value < 75) return '#8bc34a'   // Greed (青)
  return '#19c37d'                   // Extreme Greed (绿)
}

/** 恐贪 → 中文 */
export function fearGreedLabel(classification: string): string {
  const map: Record<string, string> = {
    'Extreme Fear': '极度恐慌',
    'Fear': '恐慌',
    'Neutral': '中性',
    'Greed': '贪婪',
    'Extreme Greed': '极度贪婪',
  }
  return map[classification] ?? classification
}
