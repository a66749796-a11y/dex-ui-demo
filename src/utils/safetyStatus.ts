/**
 * w99 · DEMO 安全兜底 4 项全绿判定 (从 DexL2HubPage allSafetyOk 抽出, 便于单测).
 *
 * 4 金刚:
 *   - watchtower: count > 0
 *   - SCB: scbBackedUp = true
 *   - Unilateral close: unilateralCloseReady = true
 *   - L1 Checkpoint: 总绿 (lastL1CheckpointAt 不影响 ok 判定, 仅用于"X 小时前"展示)
 */

export interface SafetyStatusInput {
  watchtowerCount: number
  scbBackedUp: boolean
  unilateralCloseReady: boolean
}

/**
 * 是否全部安全机制就绪 (driving HubPage 入口行的 🟢 / ⚠️ dot).
 *
 * 设计: 任一前 3 项异常 → 不 ok; L1 Checkpoint 不参与 ok 计算 (只是时间展示).
 */
export function isAllSafetyOk(s: SafetyStatusInput): boolean {
  return s.watchtowerCount > 0 && s.scbBackedUp && s.unilateralCloseReady
}

/**
 * 计算异常项数量 (用于 "存在 N 项异常" 提示, 当前未直接使用但供未来扩展).
 */
export function countSafetyIssues(s: SafetyStatusInput): number {
  let n = 0
  if (s.watchtowerCount <= 0) n++
  if (!s.scbBackedUp) n++
  if (!s.unilateralCloseReady) n++
  return n
}
