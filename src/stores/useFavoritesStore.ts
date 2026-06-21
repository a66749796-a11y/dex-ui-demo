import { ref, watch } from 'vue'

const STORAGE_KEY = 'dex-favorites'
// 修复 (Bug 238-239): schema + cap + input validation.
//   没 cap 让 attacker XSS 塞 100k 条让 favorites Array.includes 变慢;
//   没校验 symbol 格式让 UI 渲染/路由拼接处暴露未知字符.
const FAVORITES_CAP = 500
const SYMBOL_RE = /^[a-zA-Z0-9_-]{1,32}$/

function isValidSymbol(s: any): s is string {
  return typeof s === 'string' && SYMBOL_RE.test(s)
}

function load(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    // 先 cap 再 filter, 防 attacker 灌 1M 条让 filter 卡线程.
    const limited = parsed.length > FAVORITES_CAP ? parsed.slice(0, FAVORITES_CAP) : parsed
    return limited.filter(isValidSymbol)
  } catch { return [] }
}

const favorites = ref<string[]>(load())

watch(favorites, (v) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v))
  } catch { /* quota - ignore */ }
}, { deep: true })

export function useFavoritesStore() {
  const isFavorite = (symbol: string) => {
    if (!isValidSymbol(symbol)) return false
    return favorites.value.includes(symbol)
  }

  const toggle = (symbol: string) => {
    // 修复 (Bug 239): symbol 合法性校验.
    if (!isValidSymbol(symbol)) return
    const idx = favorites.value.indexOf(symbol)
    if (idx >= 0) {
      favorites.value.splice(idx, 1)
    } else {
      // 修复 (Bug 238): cap 防无限增长撑爆 localStorage.
      if (favorites.value.length >= FAVORITES_CAP) return
      favorites.value.push(symbol)
    }
  }

  return { favorites, isFavorite, toggle }
}
