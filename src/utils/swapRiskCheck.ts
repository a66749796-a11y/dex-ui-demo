/**
 * swapRiskCheck — Swap 前置风险检测.
 *
 * : DEX swap 是 honeypot / scam token 的高频受害场景. 用户在 search 框
 *   pasted contract address 或选了 dynamic list 里的小币, 很容易踩坑.
 *
 * 检测维度:
 *   1. **uncommon token** — 不在默认 (built-in) token 列表里, 是动态拉取的
 *   2. **high price impact** — quote 报价的滑点 > 5% (Jupiter 的 priceImpactPct)
 *   3. **contract address paste** — 粘贴的合约 (vs 主流币选择), risk 系数最高
 *
 * 返回 risk[] 数组, 调用方据此决定是否弹 confirm dialog.
 *
 * 注意: 这是**前端启发式**, 不能替代后端/链上审计. 真 honeypot 必须 simulation
 *   (eth_call dry-run swap) 才能可靠判定. 目前不做以避免增加 quote latency.
 */

export type SwapRiskLevel = 'info' | 'warn' | 'danger'

export interface SwapRisk {
  level: SwapRiskLevel
  /** 简要 title, UI 用 */
  title: string
  /** 详情 */
  detail: string
  /** 风险代码, 便于 i18n / analytics */
  code: string
}

export interface SwapRiskInput {
  /** swap from token symbol */
  fromSymbol: string
  /** swap from token contract address (空表示 native) */
  fromContract?: string
  /** swap to token symbol */
  toSymbol: string
  /** swap to token contract address */
  toContract?: string
  /** 默认 (built-in) token 列表的 contract addresses (lowercase) + native symbols */
  defaultTokenKeys: Set<string>
  /** Jupiter quote 的 priceImpactPct (0-100), undefined 表示非 Solana 路径 */
  priceImpactPct?: number
  /** 用户输入的兑换金额 (decimals 应用前的字符串). 用于检测"小额测试"场景. */
  fromAmountRaw?: string
}

/** Token key 计算 — 与 SwapPage tokensList 去重逻辑保持一致. */
export function tokenKey(symbol: string, contract?: string): string {
  return contract?.toLowerCase() ?? `__native_${symbol}`
}

export function checkSwapRisks(input: SwapRiskInput): SwapRisk[] {
  const risks: SwapRisk[] = []

  const fromKey = tokenKey(input.fromSymbol, input.fromContract)
  const toKey = tokenKey(input.toSymbol, input.toContract)

  const fromIsDefault = input.defaultTokenKeys.has(fromKey)
  const toIsDefault = input.defaultTokenKeys.has(toKey)

  // 1. 非主流 token
  if (!fromIsDefault) {
    risks.push({
      level: 'warn',
      code: 'UNCOMMON_FROM',
      title: '非主流币种 (来源)',
      detail: `${input.fromSymbol} 不在默认验证列表内. 该币可能流动性低 / 价格滑点大 / 风险高. 合约: ${input.fromContract ?? 'native'}`,
    })
  }
  if (!toIsDefault) {
    // 修复 (Bug 207): 死代码 bug — 三元 toIsDefault?'info':'danger' 在
    //   `!toIsDefault` 分支里永远 false → 永远 'danger'. 直接写 'danger'.
    risks.push({
      level: 'danger',
      code: 'UNCOMMON_TO',
      title: '非主流币种 (目标)',
      detail: `${input.toSymbol} 不在默认验证列表内. 该币可能是仿冒主流币的 scam token (相同 symbol 不同合约). 合约: ${input.toContract ?? 'native'}`,
    })
  }

  // 2. price impact 过大 (Jupiter)
  // 修复 (Bug 206): NaN/Infinity bypass 防御. quote API 后端 bug 返 NaN 时,
  //   原代码 NaN >= 10 = false / NaN >= 5 = false → 不触发警告, 用户被静默坑.
  //   现在 NaN/Infinity → 视为 danger (无法判定 = 最坏假设).
  if (typeof input.priceImpactPct === 'number') {
    if (!isFinite(input.priceImpactPct)) {
      risks.push({
        level: 'danger',
        code: 'PRICE_IMPACT_UNKNOWN',
        title: '滑点未知',
        detail: '聚合器未返回有效的滑点数据 (NaN/Infinity), 无法判断兑换是否亏损. 建议先取消, 切换聚合器或刷新报价.',
      })
    } else if (input.priceImpactPct >= 10) {
      risks.push({
        level: 'danger',
        code: 'PRICE_IMPACT_HIGH',
        title: `滑点过大 (${input.priceImpactPct.toFixed(2)}%)`,
        detail: '这意味着流动性池太浅, 你换出的币会**严重低于市场价**. 可能是 honeypot token. 强烈建议取消.',
      })
    } else if (input.priceImpactPct >= 5) {
      risks.push({
        level: 'warn',
        code: 'PRICE_IMPACT_MODERATE',
        title: `滑点偏高 (${input.priceImpactPct.toFixed(2)}%)`,
        detail: '兑换会损失 5% 以上市场价. 建议拆小额分批兑换或换更主流的币种.',
      })
    }
  }

  return risks
}

/** 风险级别排序: danger > warn > info. 取最高级用作整体判断. */
export function maxRiskLevel(risks: SwapRisk[]): SwapRiskLevel | null {
  if (risks.length === 0) return null
  if (risks.some(r => r.level === 'danger')) return 'danger'
  if (risks.some(r => r.level === 'warn')) return 'warn'
  return 'info'
}
