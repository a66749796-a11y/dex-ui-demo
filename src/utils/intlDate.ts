/**
 * intlDate — 统一日期 / 时间格式化, 跟随当前 i18n locale.
 *
 * 替代散落各处硬编码的 'zh-CN' / 'en-US' toLocaleDateString.
 *
 * BCP 47 locale 映射: i18n LocaleCode (zh/en/ja/...) → Intl 标准 (zh-CN/en-US/ja-JP/...).
 *
 * 用法 (普通 function — 不需要 setup):
 *   import { fmtDate, fmtDateTime, fmtTime, fmtRelative } from '@/utils/intlDate'
 *   fmtDate(Date.now())                   // "2026/5/3"
 *   fmtDateTime(Date.now())               // "2026/5/3 5:30"
 *   fmtTime(Date.now(), { hour12: false })// "05:30:21"
 *   fmtRelative(Date.now() - 60_000)      // "1 minute ago" / "1 分钟前"
 *
 * 在 setup 内若需响应 locale 切换, 用 ref(currentLocale) + computed.
 */
import { useLocaleStore, type LocaleCode } from '../stores/useLocaleStore'

const BCP47: Record<LocaleCode, string> = {
  zh: 'zh-CN',
  en: 'en-US',
  ja: 'ja-JP',
  ko: 'ko-KR',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  ru: 'ru-RU',
  pt: 'pt-BR',
  ar: 'ar-SA',
  vi: 'vi-VN',
  th: 'th-TH',
  id: 'id-ID',
  tr: 'tr-TR',
}

/** 安全获取当前 BCP47 locale (Pinia 未初始化时 fallback en-US). */
function currentLocale(): string {
  try {
    const store = useLocaleStore()
    return BCP47[store.locale] ?? 'en-US'
  } catch {
    return 'en-US'
  }
}

/** 日期 (年/月/日) */
export function fmtDate(input: number | Date | string, opts: Intl.DateTimeFormatOptions = {}): string {
  const d = input instanceof Date ? input : new Date(input)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString(currentLocale(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...opts,
  })
}

/** 时间 (时:分, 默认 24h) */
export function fmtTime(input: number | Date | string, opts: Intl.DateTimeFormatOptions = {}): string {
  const d = input instanceof Date ? input : new Date(input)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleTimeString(currentLocale(), {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    ...opts,
  })
}

/** 日期 + 时间 */
export function fmtDateTime(input: number | Date | string, opts: Intl.DateTimeFormatOptions = {}): string {
  const d = input instanceof Date ? input : new Date(input)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleString(currentLocale(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    ...opts,
  })
}

/** 相对时间 (3 minutes ago / 3 分钟前). 用 Intl.RelativeTimeFormat (现代浏览器原生支持). */
export function fmtRelative(input: number | Date | string): string {
  const d = input instanceof Date ? input : new Date(input)
  if (isNaN(d.getTime())) return '—'
  const diffMs = d.getTime() - Date.now()
  const absSec = Math.abs(diffMs / 1000)
  let val: number, unit: Intl.RelativeTimeFormatUnit
  if (absSec < 60) { val = Math.round(diffMs / 1000); unit = 'second' }
  else if (absSec < 3600) { val = Math.round(diffMs / 60_000); unit = 'minute' }
  else if (absSec < 86400) { val = Math.round(diffMs / 3_600_000); unit = 'hour' }
  else if (absSec < 2_592_000) { val = Math.round(diffMs / 86_400_000); unit = 'day' }
  else if (absSec < 31_536_000) { val = Math.round(diffMs / 2_592_000_000); unit = 'month' }
  else { val = Math.round(diffMs / 31_536_000_000); unit = 'year' }
  try {
    return new Intl.RelativeTimeFormat(currentLocale(), { numeric: 'auto' }).format(val, unit)
  } catch {
    return fmtDate(d)
  }
}
