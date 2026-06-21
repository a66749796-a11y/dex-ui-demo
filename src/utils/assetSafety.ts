/**
 * 资产安全工具 — 假币检测 + Dust attack 防护.
 *
 * 通用钱包资产 spam filter:
 *   - **fake ticker**: 索引器返回的 ticker 名字与已知正版重名 (大小写/全角/相似字符)
 *   - **dust attack**: 攻击者向用户地址塞 < 546 sats 的 inscription 或 1 wei token
 *   - **never-active**: 索引器/CoinGecko 没数据的 token (可能是新创合约骗局)
 */
import { t } from '@/i18n'
import { useDisplayCurrencyStore } from '@/stores/useDisplayCurrencyStore'
import { usePriceStore } from '@/stores/usePriceStore'

/**
 * CNY 阈值 → 当前 displayCurrency 字符串 (含货币符号).
 * 用于 small_hidden 文案 e.g. "< ¥1" / "< $0.14" / "< 0.00000016 BTC"
 */
function fiatThresholdDisplay(thresholdCny: number): string {
  try {
    const cs = useDisplayCurrencyStore()
    const ps = usePriceStore()
    const info = cs.getCurrencyInfo()
    const code = info.id
    if (code === 'CNY') return `¥${thresholdCny}`
    const btcCny = ps.byId('bitcoin')?.cny ?? 0
    if (btcCny <= 0) return `¥${thresholdCny}` // 价格未就绪, 保持 CNY 兜底
    const btc = thresholdCny / btcCny
    if (code === 'BTC') return `${btc.toFixed(8)} BTC`
    if (code === 'SATS') return `${Math.round(btc * 1e8).toLocaleString('en-US')} SATS`
    const lc = code.toLowerCase()
    const rate = ps.byId('bitcoin')?.prices?.[lc] ?? 0
    if (rate <= 0) return `¥${thresholdCny}`
    return `${info.icon}${(btc * rate).toFixed(2)}`
  } catch {
    return `¥${thresholdCny}`
  }
}

// === 已知正版 BRC-20 ticker 白名单 (社区广泛认知, 索引器返回的可信) ===
const KNOWN_BRC20_TICKERS = new Set([
  'ORDI', 'SATS', 'RATS', 'MUBI', 'PIPE', 'PIZZA', 'MEME', 'DEMO', 'TRAC',
  'OXBT', 'WZRD', 'BBBB', 'CATS', 'DOGE', 'SHIB', 'ANTS', 'NODE', 'BANK',
  'BITM', 'POPS', 'DOMO', 'FROG', 'OXBT', 'PUNK', 'VMPX', 'BVM',
])

/** 全角 → 半角 + 去 NFKC 归一化 */
function normalize(s: string): string {
  return s.normalize('NFKC').toUpperCase().replace(/[\u200b-\u200d\ufeff]/g, '')
}

/** 视觉相似字符替换 (Cyrillic / Greek 替换 ASCII) */
function deconfuse(s: string): string {
  const map: Record<string, string> = {
    'А': 'A', 'В': 'B', 'С': 'C', 'Е': 'E', 'Н': 'H', 'К': 'K', 'М': 'M',
    'О': 'O', 'Р': 'P', 'Т': 'T', 'Х': 'X', 'У': 'Y',
    '0': 'O', '1': 'I', // 简单视觉混淆
  }
  return s.split('').map(c => map[c] ?? c).join('')
}

/**
 * 检测一个 ticker 是否是 fake (与已知 ticker 高度相似但不完全相等).
 *
 * 返回:
 *   - 'authentic': 完全匹配已知 ticker
 *   - 'suspicious-impersonation': 视觉极度相似的山寨 (高风险)
 *   - 'unknown': 不在白名单, 也不像山寨 (可能是新 ticker, 中等风险)
 */
export function detectFakeTicker(ticker: string): 'authentic' | 'suspicious-impersonation' | 'unknown' {
  // 修复 (Bug 208): input length 硬上限. attacker / 索引器 bug 传入 1MB ticker
  //   会让 levenshtein 矩阵 OOM (虽然 length 差异早期返 continue 实际不会进入,
  //   但 normalize/deconfuse 仍要 split→map→join 字符串 = 全长 O(n) 内存).
  if (typeof ticker !== 'string' || ticker.length === 0 || ticker.length > 64) return 'unknown'
  const norm = normalize(ticker)
  if (KNOWN_BRC20_TICKERS.has(norm)) return 'authentic'

  const decon = deconfuse(norm)
  if (KNOWN_BRC20_TICKERS.has(decon) && decon !== norm) {
    return 'suspicious-impersonation'  // "ОRDI" (Cyrillic O) 假冒 "ORDI"
  }

  // 计算与每个白名单的 Levenshtein 距离, ≤ 1 视为高仿
  for (const known of KNOWN_BRC20_TICKERS) {
    if (Math.abs(known.length - decon.length) > 1) continue
    if (levenshtein(decon, known) <= 1 && decon !== known) {
      return 'suspicious-impersonation'
    }
  }

  return 'unknown'
}

function levenshtein(a: string, b: string): number {
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length
  const m: number[][] = []
  for (let i = 0; i <= a.length; i++) m[i] = [i]
  for (let j = 0; j <= b.length; j++) m[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      m[i][j] = a[i - 1] === b[j - 1]
        ? m[i - 1][j - 1]
        : 1 + Math.min(m[i - 1][j], m[i][j - 1], m[i - 1][j - 1])
    }
  }
  return m[a.length][b.length]
}

// === Dust 防护 ===

/** Bitcoin 标准 dust 阈值 (P2WPKH/P2TR ~ 546 sats). 严格夹塞攻击者上限. */
export const DUST_THRESHOLD_SATS = 546

/**
 * 判断一个 inscription/UTXO 是否是 dust attack.
 * - amount = 0 或者 ridiculously small (< 1) 直接 spam
 * - sat value < 546 是协议级 dust
 * - 单个 inscription 但 fees 远高于 value 的可疑攻击
 */
export function isDustAttack(opts: {
  inscriptionValue?: number  // 该 inscription 锁定的 sat 数
  amount?: string | number    // BRC-20 amount
  feePaidSats?: number        // mint 时支付的 fee (如有)
}): boolean {
  if (opts.inscriptionValue !== undefined && opts.inscriptionValue < DUST_THRESHOLD_SATS) {
    return true
  }
  if (opts.amount !== undefined) {
    const amt = typeof opts.amount === 'string' ? parseFloat(opts.amount) : opts.amount
    if (!Number.isFinite(amt) || amt <= 0) return true
  }
  // fee 远高于 value: 攻击者付费让用户收到, 利益不对等
  if (opts.feePaidSats && opts.inscriptionValue) {
    if (opts.feePaidSats > opts.inscriptionValue * 100) return true
  }
  return false
}

// === 显示决策 ===

export interface AssetDisplayDecision {
  /** 是否在主列表显示 */
  show: boolean
  /** 风险标签 (UI 显示红/黄角标) */
  risk: 'safe' | 'spam' | 'fake' | 'dust'
  /** 用户面提示 (鼠标悬停) */
  reason?: string
}

/**
 * 综合评估一个 BRC-20 资产是否应展示 + 风险等级.
 */
export function evaluateBrc20Asset(opts: {
  ticker: string
  amount: string | number
  inscriptionValue?: number
  hideSmall?: boolean          // 用户开关: 隐藏小额
  smallThresholdCny?: number   // 法币阈值
  fiatValueCny?: number        // 当前估值
}): AssetDisplayDecision {
  // Dust attack
  if (isDustAttack({
    inscriptionValue: opts.inscriptionValue,
    amount: opts.amount,
  })) {
    return { show: false, risk: 'dust', reason: t('asset.dust') }
  }

  // Fake ticker
  const fake = detectFakeTicker(opts.ticker)
  if (fake === 'suspicious-impersonation') {
    return {
      show: true,
      risk: 'fake',
      reason: t('asset.fake_ticker', { ticker: opts.ticker }),
    }
  }
  if (fake === 'unknown') {
    // 不在白名单 — 仍显示, 标记 spam 让用户警惕
    return { show: true, risk: 'spam', reason: t('asset.unknown_ticker') }
  }

  // 隐藏小额
  if (opts.hideSmall && opts.fiatValueCny !== undefined) {
    const threshold = opts.smallThresholdCny ?? 1
    if (opts.fiatValueCny < threshold) {
      // 文案 i18n + 货币符号跟随 displayCurrency
      const reason = t('asset.small_hidden', { v: fiatThresholdDisplay(threshold) })
      return { show: false, risk: 'safe', reason }
    }
  }

  return { show: true, risk: 'safe' }
}
