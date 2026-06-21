/**
 * Anti-phishing 短语 — 反钓鱼安全机制 (与 主流交易所 钱包对齐).
 *
 * 用户设置一个只有自己知道的短语 (如 "我的安全口令"), 之后:
 *   - 钱包 UI 顶部常显这个短语
 *   - 钓鱼网站克隆 UI 时, 不知道用户的短语, 无法显示
 *   - 用户看到 UI 没有自己的短语 → 警觉
 *
 * 持久化在 localStorage, 用户主动设置才生效.
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

const STORAGE_KEY = 'dex.antiPhishingPhrase'
const MAX_LEN = 32

function load(): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || ''
    // 修复 (Bug 237): load 校验 — attacker / XSS 可写入 100MB phrase 让 UI 顶部渲染
    //   卡死. 长度上限 + 类型检查.
    if (typeof raw !== 'string' || raw.length > MAX_LEN) return ''
    return raw
  } catch {
    return ''
  }
}

function save(phrase: string) {
  try {
    if (phrase) localStorage.setItem(STORAGE_KEY, phrase)
    else localStorage.removeItem(STORAGE_KEY)
  } catch { /* ignore */ }
}

export const useAntiPhishingStore = defineStore('antiPhishing', () => {
  const phrase = ref<string>(load())

  const enabled = computed(() => phrase.value.length > 0)

  function setPhrase(newPhrase: string): { ok: boolean; error?: string } {
    const trimmed = newPhrase.trim()
    if (trimmed.length === 0) {
      phrase.value = ''
      save('')
      return { ok: true }
    }
    if (trimmed.length > MAX_LEN) {
      return { ok: false, error: `短语长度不能超过 ${MAX_LEN} 个字符` }
    }
    if (trimmed.length < 4) {
      return { ok: false, error: `短语至少 4 个字符 (建议 8+ 提升识别度)` }
    }
    phrase.value = trimmed
    save(trimmed)
    return { ok: true }
  }

  function clear() {
    phrase.value = ''
    save('')
  }

  return {
    phrase,
    enabled,
    setPhrase,
    clear,
  }
})
