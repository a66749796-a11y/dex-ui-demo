/**
 * useFiat — 全局 fiat 显示格式化 composable (v3.2)
 *
 * 使用 useDisplayCurrencyStore.selectedCurrency 作为响应式输入,
 * 输出当前用户偏好货币 (法币 / BTC / SATS) 的格式化字符串.
 *
 * 替代散落各页面的 '¥' + cny.toLocaleString(...) 写死逻辑.
 *
 * 用法:
 *   const fiat = useFiat()
 *   <span>{{ fiat.fromBtc(0.0185) }}</span>      // ¥1,234.56 / $172.50 / 0.01850000 BTC
 *   <span>{{ fiat.fromUsd(100) }}</span>         // 自动按当前货币转换
 *   <span>{{ fiat.symbol }}{{ fiat.code }}</span> // 当前符号 / 代码
 */
import { computed } from 'vue'
import { useDisplayCurrencyStore } from '@/stores/useDisplayCurrencyStore'
import { usePriceStore } from '@/stores/usePriceStore'

export interface FiatFormatOptions {
  /** 小数位数, 默认 2 (BTC 默认 8, SATS 默认 0) */
  fractionDigits?: number
  /** 是否显示符号前缀, 默认 true */
  withSymbol?: boolean
}

export function useFiat() {
  const cs = useDisplayCurrencyStore()
  const ps = usePriceStore()

  /** 当前偏好货币元信息 (响应式) */
  const info = computed(() => cs.getCurrencyInfo())
  /** 当前货币 ID (CNY/USD/EUR/.../BTC/SATS) */
  const code = computed(() => info.value.id)
  /** 当前货币符号 (¥/$/€/.../₿/S) */
  const symbol = computed(() => info.value.icon)
  /** 是否原生币种 (BTC 或 SATS, 不走法币汇率) */
  const isNative = computed(() => info.value.category === 'native')

  /** 把 BTC 数量转换为当前货币显示字符串 */
  function fromBtc(btcAmount: number, options: FiatFormatOptions = {}): string {
    const withSymbol = options.withSymbol ?? true
    const c = code.value
    if (c === 'BTC') {
      const digits = options.fractionDigits ?? 8
      return `${btcAmount.toFixed(digits)}${withSymbol ? ' BTC' : ''}`
    }
    if (c === 'SATS') {
      const sats = Math.round(btcAmount * 1e8)
      return `${sats.toLocaleString('en-US')}${withSymbol ? ' SATS' : ''}`
    }
    // Fiat: 用 PriceStore 的 prices map (vs_currency lowercase)
    const lc = c.toLowerCase()
    const btcInfo = ps.byId('bitcoin')
    const rate = btcInfo?.prices?.[lc]
    const digits = options.fractionDigits ?? 2
    if (rate && rate > 0) {
      const local = btcAmount * rate
      const num = local.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
      return withSymbol ? `${symbol.value}${num}` : num
    }
    // P80: CNY 无汇率时不回落 USD/$ — 用 710000 兜底汇率算出人民币数, 前缀 ¥, 避免首屏 $0.00 误导
    if (c === 'CNY' || c === 'cny') {
      const BTC_CNY_FALLBACK = 710_000
      const local = btcAmount * BTC_CNY_FALLBACK
      const num = local.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
      return withSymbol ? `≈¥${num}` : num
    }
    // 其他币种无汇率降级 — 回落 USD 并加 "≈$" 前缀, 避免用 VND/TRY 等符号套 USD 数值误导用户
    const usdRate = btcInfo?.usd ?? 0
    const usd = btcAmount * usdRate
    const num = usd.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    return withSymbol ? `≈$${num}` : num
  }

  /** 把 USD 数量转换为当前货币显示字符串 (USD 中转, 用于已是 USD 的源数据) */
  function fromUsd(usdAmount: number, options: FiatFormatOptions = {}): string {
    const withSymbol = options.withSymbol ?? true
    const c = code.value
    if (c === 'USD') {
      const digits = options.fractionDigits ?? 2
      const num = usdAmount.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
      return withSymbol ? `$${num}` : num
    }
    if (c === 'BTC') {
      const btcUsd = ps.byId('bitcoin')?.usd ?? 0
      const btc = btcUsd > 0 ? usdAmount / btcUsd : 0
      const digits = options.fractionDigits ?? 8
      return `${btc.toFixed(digits)}${withSymbol ? ' BTC' : ''}`
    }
    if (c === 'SATS') {
      const btcUsd = ps.byId('bitcoin')?.usd ?? 0
      const sats = btcUsd > 0 ? Math.round((usdAmount / btcUsd) * 1e8) : 0
      return `${sats.toLocaleString('en-US')}${withSymbol ? ' SATS' : ''}`
    }
    // Fiat → Fiat: USD * (target/USD)
    const lc = c.toLowerCase()
    const btcInfo = ps.byId('bitcoin')
    const usdRate = btcInfo?.usd ?? 0
    const targetRate = btcInfo?.prices?.[lc] ?? 0
    const digits = options.fractionDigits ?? 2
    if (usdRate > 0 && targetRate > 0) {
      const local = (usdAmount / usdRate) * targetRate
      const num = local.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
      return withSymbol ? `${symbol.value}${num}` : num
    }
    // 无汇率降级 — 回落 USD 并加 "≈$" 前缀
    const num = usdAmount.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    return withSymbol ? `≈$${num}` : num
  }

  /** 把 CNY 数量转换为当前货币显示字符串 (兼容旧代码: 数据已是 CNY 数字) */
  function fromCny(cnyAmount: number, options: FiatFormatOptions = {}): string {
    if (code.value === 'CNY') {
      const digits = options.fractionDigits ?? 2
      const num = cnyAmount.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
      return options.withSymbol === false ? num : `¥${num}`
    }
    // 用 BTC 中介: cny → btc → target
    const btcCny = ps.byId('bitcoin')?.cny ?? 0
    if (btcCny <= 0) return options.withSymbol === false ? '0.00' : `${symbol.value}0.00`
    const btcAmount = cnyAmount / btcCny
    return fromBtc(btcAmount, options)
  }

  /**
   * 把 CNY 数值转为当前货币的纯数值 (不带符号, 不格式化)
   * 适用于需要自定义单位 (万/亿/K/M/B) 或自定义精度的场景
   */
  function toFiatNumber(cnyAmount: number): number {
    const c = code.value
    if (c === 'CNY') return cnyAmount
    const btcCny = ps.byId('bitcoin')?.cny ?? 0
    if (btcCny <= 0) return 0
    const btc = cnyAmount / btcCny
    if (c === 'BTC') return btc
    if (c === 'SATS') return btc * 1e8
    const lc = c.toLowerCase()
    const targetRate = ps.byId('bitcoin')?.prices?.[lc] ?? 0
    return btc * targetRate
  }

  /**
   * 压缩数字为 K/M/B 后缀 (学 主流交易所 风格).
   * 不加货币符号 (调用方自己加), 只返回数字字符串.
   *
   * @example formatCompact(1_888_304_198) → '1.88B'
   * @example formatCompact(3515.63) → '3.52K'
   * @example formatCompact(34.21) → '34.21'
   */
  function formatCompact(n: number, digits = 2): string {
    if (!Number.isFinite(n) || n === 0) return '0'
    const abs = Math.abs(n)
    const sign = n < 0 ? '-' : ''
    if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(digits)}T`
    if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(digits)}B`
    if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(digits)}M`
    if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(digits)}K`
    if (abs >= 1) return `${sign}${abs.toFixed(digits)}`
    // 小于 1 保留更多精度
    return `${sign}${abs.toFixed(Math.max(digits, 4))}`
  }

  /**
   * 把 BTC 金额换算到当前货币, 再压缩成 K/M/B 格式, 带货币符号.
   * BTC / SATS 原生货币不压缩 (按原格式).
   *
   * @example fromBtcCompact(0.03) (CNY, 1 BTC = ¥720k) → '¥21.60K'
   */
  function fromBtcCompact(btcAmount: number): string {
    const c = code.value
    if (c === 'BTC' || c === 'SATS') return fromBtc(btcAmount)
    const lc = c.toLowerCase()
    const btcInfo = ps.byId('bitcoin')
    const rate = btcInfo?.prices?.[lc]
    if (rate && rate > 0) {
      const local = btcAmount * rate
      return `${symbol.value}${formatCompact(local)}`
    }
    // 无汇率降级 — USD 数值 + ≈$ 前缀
    const usd = btcAmount * (btcInfo?.usd ?? 0)
    return `≈$${formatCompact(usd)}`
  }

  /**
   * 把 USD 金额换算到当前货币, 再压缩成 K/M/B 格式, 带货币符号.
   */
  function fromUsdCompact(usdAmount: number): string {
    const c = code.value
    if (c === 'USD') return `$${formatCompact(usdAmount)}`
    if (c === 'BTC' || c === 'SATS') return fromUsd(usdAmount)
    const btcInfo = ps.byId('bitcoin')
    const usdRate = btcInfo?.usd ?? 0
    const lc = c.toLowerCase()
    const targetRate = btcInfo?.prices?.[lc] ?? 0
    if (usdRate > 0 && targetRate > 0) {
      const local = (usdAmount / usdRate) * targetRate
      return `${symbol.value}${formatCompact(local)}`
    }
    // 无汇率降级 — USD 数值 + ≈$ 前缀
    return `≈$${formatCompact(usdAmount)}`
  }

  return {
    info,
    code,
    symbol,
    isNative,
    fromBtc,
    fromUsd,
    fromCny,
    toFiatNumber,
    formatCompact,
    fromBtcCompact,
    fromUsdCompact,
  }
}
