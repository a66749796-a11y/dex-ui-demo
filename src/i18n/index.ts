/**
 * i18n — Minimal lightweight 多语言基础设施 (零额外依赖)
 *
 * 设计:
 *   - 不引 vue-i18n 包. 自家实现 ~60 行代码, 满足钱包简洁需求.
 *   - locale 用 Pinia store 管理, 持久化 localStorage.
 *   - 字典分文件: zh.ts / en.ts / ja.ts / ko.ts / es.ts / fr.ts / de.ts / ru.ts /
 *     pt.ts / ar.ts / vi.ts / th.ts / id.ts / tr.ts (共 14 种主流语言).
 *   - 按业务域命名空间组织 (e.g. home.title / common.confirm).
 *   - 提供 t(key) 函数 + useT() composable, 任何组件用 {{ t('home.title') }} 即可.
 *   - 缺失 key 三级 fallback: 当前 locale → zh → key 本身.
 *   - 阿拉伯语自动启用 RTL (document.dir = 'rtl').
 *
 * 使用:
 *   ```vue
 *   <script setup>
 *   import { useT } from '@/i18n'
 *   const { t } = useT()
 *   </script>
 *   <template>{{ t('home.welcome') }}</template>
 *   ```
 */
import { computed, ref } from 'vue'
import { useLocaleStore, type LocaleCode } from '../stores/useLocaleStore'
// 性能优化: 低带宽场景下, 14 个语言全 sync import 让 main bundle
// 涨到 3MB (每个 ~220KB × 14). 实际 SUPPORTED_LOCALES 只对外暴露 zh + en, 其它 12 种是
// 翻译进度占位 (大量 fallback 到 zh/en). 改成:
//   - zh + en: sync import (首屏立即可用, ~450KB)
//   - 其它 12 种: dynamic import (用户切语言时按需 lazy load, 各自一个 chunk)
import { dictZh } from './zh'
import { dictEn } from './en'

export type Dict = Record<string, string>

// dynamic loader map: 用户切到非 zh/en 时按需加载, chunk 由 vite 自动拆.
// 加载完后写进 ALL_DICTS, 后续 t() 自动取到.
const lazyLoaders: Record<Exclude<LocaleCode, 'zh' | 'en'>, () => Promise<Dict>> = {
  ja: () => import('./ja').then(m => m.dictJa),
  ko: () => import('./ko').then(m => m.dictKo),
  es: () => import('./es').then(m => m.dictEs),
  fr: () => import('./fr').then(m => m.dictFr),
  de: () => import('./de').then(m => m.dictDe),
  ru: () => import('./ru').then(m => m.dictRu),
  pt: () => import('./pt').then(m => m.dictPt),
  ar: () => import('./ar').then(m => m.dictAr),
  vi: () => import('./vi').then(m => m.dictVi),
  th: () => import('./th').then(m => m.dictTh),
  id: () => import('./id').then(m => m.dictId),
  tr: () => import('./tr').then(m => m.dictTr),
}

export const ALL_DICTS: Partial<Record<LocaleCode, Dict>> = {
  zh: dictZh,
  en: dictEn,
}

/** 用 ref 触发响应式 reload (lazy 加载完后 t() 自动重渲染) */
const lazyDictTick = ref(0)

/** Lazy load 非内置 (zh/en) 字典. 重复调用幂等. 用 i18n setLocale 内自动调. */
export async function ensureLocaleLoaded(code: LocaleCode): Promise<void> {
  if (ALL_DICTS[code]) return
  const loader = (lazyLoaders as any)[code]
  if (!loader) return
  try {
    const dict = await loader()
    ALL_DICTS[code] = dict
    lazyDictTick.value++
  } catch (e) {
    console.warn('[i18n] lazy load failed for', code, e)
  }
}

/**
 * 翻译函数 (函数式调用).
 *
 * @param key 字典 key, 如 'home.welcome'
 * @param fallbackOrVars 若为字符串: 缺 key 时回退字符串;
 *                      若为对象: 插值变量, 字典值里 `{name}` 会被替换
 *
 * 用法:
 *   t('btc_wallet.floor_price', { price: 100 })
 *     → zh: '地板 100 sats'   en: 'Floor 100 sats'
 */
export function t(key: string, fallbackOrVars?: string | Record<string, string | number>): string {
  // 触发 lazyDictTick 依赖 — lazy 加载完字典后 ensureLocaleLoaded 改 tick, 让 t() 重新执行
  void lazyDictTick.value
  const store = useLocaleStore()
  // 非 zh/en 字典 lazy 加载: 取不到先 fallback en → zh, 同时触发后台加载 (不 await, 下次 t() 拿到)
  const dict = ALL_DICTS[store.locale] ?? ALL_DICTS.zh!
  if (!ALL_DICTS[store.locale] && (lazyLoaders as any)[store.locale]) {
    void ensureLocaleLoaded(store.locale)
  }
  // fallback 链 — current locale → en → zh → fallback → key 自己.
  // 原先直接 zh 兜底导致非中文用户大量看到中文. en 为通用次优 (99 keys → 437 keys 覆盖).
  let raw = dict[key]
  if (!raw && store.locale !== 'en') raw = ALL_DICTS.en![key]
  if (!raw && store.locale !== 'zh') raw = ALL_DICTS.zh![key]
  if (!raw) {
    return typeof fallbackOrVars === 'string' ? fallbackOrVars : key
  }
  // 插值 {name} 替换
  if (fallbackOrVars && typeof fallbackOrVars === 'object') {
    raw = raw.replace(/\{(\w+)\}/g, (_, name) => {
      const v = (fallbackOrVars as Record<string, string | number>)[name]
      return v != null ? String(v) : `{${name}}`
    })
  }
  return raw
}

/** Composable: 在组件 setup 中获取 t() 与响应式 locale */
export function useT() {
  const store = useLocaleStore()
  const locale = computed(() => store.locale)
  return { t, locale, setLocale: store.setLocale }
}

/**
 * 全部支持的语言元数据 (供 LanguagePickerSheet 等 UI 使用).
 *
 * 排序: 按用户基数 (中文 → 英文 → 西/葡 → 日韩 → 阿拉伯/俄 → 东南亚/欧洲).
 */
export interface LocaleMeta {
  code: LocaleCode
  /** 本地语言名 (Native, 让用户能识别自己的语言) */
  native: string
  /** 英文名 (副标题) */
  english: string
  /** Emoji 国旗 (代表性国家) */
  flag: string
  /** 是否 RTL (Right-To-Left) */
  rtl?: boolean
}

/**
 * P101 修 (D): 用户可在 UI 里选择的语言列表.
 *
 * 背景: en/zh 各 4000+ key 完整翻译, 其余 12 种 (ja/ko/es/fr/pt/de/ru/ar/vi/th/id/tr) 仅 99-103 key,
 * 未补齐前若暴露给用户, 会出现 99% UI 走 fallback 显示英文/中文, 体验反而更差.
 *
 * 方案:
 * - SUPPORTED_LOCALES 当前只列 zh + en (用户可选).
 * - FULL_LOCALES 保留 14 种完整元数据, 供 i18n 机器翻译管线 / 开发者工具读取.
 * - 翻译补齐某语言后, 可随时把它从 FULL_LOCALES 移回 SUPPORTED_LOCALES 顶部, 无其他改动.
 */
export const SUPPORTED_LOCALES: LocaleMeta[] = [
  { code: 'zh', native: '中文',           english: 'Chinese',     flag: '🇨🇳' },
  { code: 'en', native: 'English',        english: 'English',     flag: '🇺🇸' },
]

/** 所有已占坑的语言元数据 (含暂未对外开放的). 机翻脚本 / 语言选择器高级模式使用. */
export const FULL_LOCALES: LocaleMeta[] = [
  ...SUPPORTED_LOCALES,
  { code: 'ja', native: '日本語',         english: 'Japanese',    flag: '��' },
  { code: 'ko', native: '한국어',         english: 'Korean',      flag: '�🇷' },
  { code: 'es', native: 'Español',        english: 'Spanish',     flag: '��' },
  { code: 'pt', native: 'Português',      english: 'Portuguese',  flag: '�🇷' },
  { code: 'fr', native: 'Français',       english: 'French',      flag: '��' },
  { code: 'de', native: 'Deutsch',        english: 'German',      flag: '��' },
  { code: 'ar', native: 'العربية',         english: 'Arabic',      flag: '��', rtl: true },
  { code: 'ru', native: 'Русский',         english: 'Russian',     flag: '��' },
  { code: 'vi', native: 'Tiếng Việt',     english: 'Vietnamese',  flag: '🇻🇳' },
  { code: 'th', native: 'ภาษาไทย',         english: 'Thai',        flag: '🇹🇭' },
  { code: 'id', native: 'Bahasa Indonesia', english: 'Indonesian', flag: '🇮🇩' },
  { code: 'tr', native: 'Türkçe',         english: 'Turkish',     flag: '🇹🇷' },
]

/** 按 code 查 LocaleMeta */
export function getLocaleMeta(code: LocaleCode): LocaleMeta | undefined {
  return SUPPORTED_LOCALES.find(l => l.code === code)
}

/**
 * 把 LocaleCode 映射为 BCP 47 Intl locale 标签.
 * 用途: new Date(x).toLocaleString(getIntlLocale()) / Number(n).toLocaleString(getIntlLocale())
 * 非响应式 (每次调用时读 store), 适合在事件回调 / computed getter 内使用.
 */
const LOCALE_BCP47: Record<LocaleCode, string> = {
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

export function getIntlLocale(): string {
  const code = useLocaleStore().locale
  return LOCALE_BCP47[code] ?? 'en-US'
}
