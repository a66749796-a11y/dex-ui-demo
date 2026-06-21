/**
 * useLocaleStore — UI 语言 store (Pinia, 持久化 localStorage)
 *
 * 支持 14 种主流国家语言:
 *   zh / en / ja / ko / es / fr / de / ru / pt / ar / vi / th / id / tr
 *
 * locale 变更后所有用 t() 的组件自动响应 (Pinia state reactive).
 */
import { defineStore } from 'pinia'

export type LocaleCode =
  | 'zh'  // 中文 (简体)
  | 'en'  // English
  | 'ja'  // 日本語
  | 'ko'  // 한국어
  | 'es'  // Español
  | 'fr'  // Français
  | 'de'  // Deutsch
  | 'ru'  // Русский
  | 'pt'  // Português
  | 'ar'  // العربية (RTL)
  | 'vi'  // Tiếng Việt
  | 'th'  // ภาษาไทย
  | 'id'  // Bahasa Indonesia
  | 'tr'  // Türkçe

const ALL_CODES: LocaleCode[] = [
  'zh', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'ru', 'pt', 'ar', 'vi', 'th', 'id', 'tr',
]

const STORAGE_KEY = 'dex.ui.locale'

/** 自动检测浏览器语言, 匹配到支持的 locale; 否则回退到 zh */
function detectBrowserLocale(): LocaleCode {
  try {
    const lang = (navigator.language || 'zh').toLowerCase()
    for (const code of ALL_CODES) {
      if (lang.startsWith(code)) return code
    }
  } catch {
    /* navigator 不可用, 静默 */
  }
  return 'zh'
}

function loadInitial(): LocaleCode {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v && (ALL_CODES as string[]).includes(v)) return v as LocaleCode
  } catch {
    /* localStorage 不可用, 静默 */
  }
  // 未持久化 → 自动检测浏览器语言
  return detectBrowserLocale()
}

export const useLocaleStore = defineStore('locale', {
  state: () => ({
    locale: loadInitial() as LocaleCode,
  }),
  actions: {
    setLocale(code: LocaleCode) {
      this.locale = code
      try {
        localStorage.setItem(STORAGE_KEY, code)
      } catch {
        /* 静默 */
      }
      // RTL 支持: 阿拉伯语切换到 rtl
      try {
        document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr'
        document.documentElement.lang = code
      } catch {
        /* 静默 */
      }
    },
    /** 在 zh ↔ en 之间快速切换 (历史 toggle, 保留兼容) */
    toggle() {
      this.setLocale(this.locale === 'zh' ? 'en' : 'zh')
    },
  },
})
