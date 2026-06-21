import { ref, watch } from 'vue'

// 三种主题: dex(橘黄白, 默认) / light(纯白冷调) / dark(深色)
export type ThemeMode = 'dex' | 'light' | 'dark'

// 涨跌色规则 (P1 ):
//   'gr' = 绿涨红跌 (国际/加密惯例, 默认)
//   'rg' = 红涨绿跌 (A 股/国内习惯)
export type ColorRule = 'gr' | 'rg'

const STORAGE_KEY = 'dex-theme'
const COLOR_RULE_KEY = 'dex-color-rule'

const theme = ref<ThemeMode>(
  (localStorage.getItem(STORAGE_KEY) as ThemeMode) || 'dex'
)

const colorRule = ref<ColorRule>(
  (localStorage.getItem(COLOR_RULE_KEY) as ColorRule) || 'gr'
)

// 主题对应 status bar / PWA 框架色 (与 CSS token --color-bg 完全一致).
// 让 iOS Safari 顶栏 / Android 状态栏 / PWA 启动屏跟随用户手动切换.
const THEME_STATUS_COLOR: Record<ThemeMode, string> = {
  dex: '#FFFCF2',
  light: '#F5F7FA',
  dark: '#0B0E11',
}

function applyTheme(mode: ThemeMode) {
  const root = document.documentElement
  root.classList.remove('theme-dex', 'theme-light', 'theme-dark')
  root.classList.add(`theme-${mode}`)
  root.setAttribute('data-theme', mode)

  // 2026-05-10: 同步 meta theme-color, 让 status bar 跟手动切换走.
  // 原 index.html 只用 prefers-color-scheme media query, 用户在 light 系统下手动切
  // dark 时 status bar 仍是米黄, 出现 "深色页 + 米黄顶栏" 视觉割裂.
  const color = THEME_STATUS_COLOR[mode]
  // 移除所有带 media 属性的旧 meta (避免 media query 优先级覆盖手动设置)
  document.querySelectorAll('meta[name="theme-color"]').forEach((el) => {
    if (el.hasAttribute('media')) el.parentNode?.removeChild(el)
  })
  // 写/更新一个无 media 属性的 meta (优先级最高)
  let meta = document.querySelector('meta[name="theme-color"]:not([media])') as HTMLMetaElement | null
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.appendChild(meta)
  }
  meta.content = color
}

function applyColorRule(rule: ColorRule) {
  const root = document.documentElement
  root.classList.remove('color-rule-gr', 'color-rule-rg')
  root.classList.add(`color-rule-${rule}`)
  root.setAttribute('data-color-rule', rule)
}

// apply on init
applyTheme(theme.value)
applyColorRule(colorRule.value)

watch(theme, (v) => {
  localStorage.setItem(STORAGE_KEY, v)
  applyTheme(v)
})

watch(colorRule, (v) => {
  localStorage.setItem(COLOR_RULE_KEY, v)
  applyColorRule(v)
})

export function useThemeStore() {
  const setTheme = (mode: ThemeMode) => { theme.value = mode }
  const cycleTheme = () => {
    const order: ThemeMode[] = ['dex', 'light', 'dark']
    const idx = order.indexOf(theme.value)
    theme.value = order[(idx + 1) % order.length]
  }
  const setColorRule = (rule: ColorRule) => { colorRule.value = rule }
  const toggleColorRule = () => {
    colorRule.value = colorRule.value === 'gr' ? 'rg' : 'gr'
  }
  const themeOptions: Array<{ id: ThemeMode; label: string; icon: string }> = [
    { id: 'dex',  label: '比特调',  icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="#FFC107" stroke="none"><circle cx="12" cy="12" r="8"/></svg>' },
    { id: 'light', label: '清白调',  icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#ccc" stroke-width="2"><circle cx="12" cy="12" r="8"/></svg>' },
    { id: 'dark',  label: '深夜黑',  icon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="#333" stroke="none"><circle cx="12" cy="12" r="8"/></svg>' },
  ]
  const colorRuleOptions: Array<{ id: ColorRule; label: string; desc: string }> = [
    { id: 'gr', label: '绿涨红跌', desc: '国际 / 加密惯例' },
    { id: 'rg', label: '红涨绿跌', desc: 'A 股 / 国内习惯' },
  ]
  return { theme, setTheme, cycleTheme, themeOptions, colorRule, setColorRule, toggleColorRule, colorRuleOptions }
}
