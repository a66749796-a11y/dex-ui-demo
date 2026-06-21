// =====================================================================
// useTutorial — 一次性新手引导标记 (.6)
// =====================================================================
// 用法:
//   const { seen, markSeen } = useTutorial('kline-gestures')
//   if (!seen.value) showOverlay()
//   onClose: markSeen()
//
// localStorage key: 'dex:tutorial:<id>' = '1' 表示已看过
// =====================================================================

import { ref } from 'vue'

const STORAGE_PREFIX = 'dex:tutorial:'

export function useTutorial(id: string) {
  const key = STORAGE_PREFIX + id

  const seen = ref<boolean>(loadSeen(key))

  function markSeen() {
    seen.value = true
    try {
      localStorage.setItem(key, '1')
    } catch { /* ignore */ }
  }

  function reset() {
    seen.value = false
    try {
      localStorage.removeItem(key)
    } catch { /* ignore */ }
  }

  return { seen, markSeen, reset }
}

function loadSeen(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

/** 一次性重置所有引导 (供"重置引导"设置入口) */
export function resetAllTutorials() {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith(STORAGE_PREFIX)) keys.push(k)
    }
    keys.forEach(k => localStorage.removeItem(k))
  } catch { /* ignore */ }
}
