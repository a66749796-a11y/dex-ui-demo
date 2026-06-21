import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

/**
 * 钱包锁定 store.
 *  - autoLockMs: 多久无操作后锁定 (默认 5 分钟)
 *  - locked: 当前是否锁定
 *  - bioEnabled: 用户是否启用了生物识别
 *
 * 监听用户操作 (touch/click/keypress) 自动重置计时.
 */

const STORAGE_BIO    = 'dex.lock.bioEnabled'
const STORAGE_AUTO   = 'dex.lock.autoLockMs'
const DEFAULT_AUTO   = 5 * 60_000  // 5 分钟
// 修复 (Bug 240-241): autoLockMs 上下限. attacker XSS 写入 MAX_SAFE_INTEGER 会
//   让自动锁永不触发 = 钱包永远解锁状态. 也防用户误设 1 毫秒让钱包一直在锁屏.
const MIN_AUTO_LOCK_MS = 30_000        // 最低 30s
const MAX_AUTO_LOCK_MS = 24 * 3600_000 // 最高 24 小时

function loadAutoLockMs(): number {
  const raw = localStorage.getItem(STORAGE_AUTO)
  const n = raw ? Number(raw) : NaN
  // 修复 (Bug 240): 严格校验 finite + 范围.
  if (!isFinite(n) || n < MIN_AUTO_LOCK_MS || n > MAX_AUTO_LOCK_MS) return DEFAULT_AUTO
  return n
}

export const useLockStore = defineStore('lockStore', () => {
  const locked = ref(false)
  const bioEnabled = ref(localStorage.getItem(STORAGE_BIO) === '1')
  const autoLockMs = ref(loadAutoLockMs())

  let timer: ReturnType<typeof setTimeout> | null = null

  function lock() {
    if (!bioEnabled.value) return
    locked.value = true
  }

  function unlock() {
    locked.value = false
    resetTimer()
  }

  function setBioEnabled(v: boolean) {
    bioEnabled.value = v
    localStorage.setItem(STORAGE_BIO, v ? '1' : '0')
    if (v) startWatching()
    else stopWatching()
  }

  function setAutoLockMs(ms: number) {
    // 修复 (Bug 241): 入参校验 + 上下限 clamp. 防 NaN / Infinity / 1 年让钱包永不锁.
    if (typeof ms !== 'number' || !isFinite(ms)) return
    const clamped = Math.min(MAX_AUTO_LOCK_MS, Math.max(MIN_AUTO_LOCK_MS, Math.floor(ms)))
    autoLockMs.value = clamped
    localStorage.setItem(STORAGE_AUTO, String(clamped))
    resetTimer()
  }

  function resetTimer() {
    if (timer) clearTimeout(timer)
    if (!bioEnabled.value || locked.value) return
    timer = setTimeout(() => lock(), autoLockMs.value)
  }

  let active = false
  // : handler 提升到闭包以便 stopWatching 能 removeEventListener.
  // 原实现匿名 handler 导致 stopWatching 无法清除 listener, 造成泄漏.
  let onActivity: (() => void) | null = null
  let onVisibilityChange: (() => void) | null = null

  function startWatching() {
    if (active) return
    active = true

    onActivity = () => resetTimer()
    window.addEventListener('touchstart', onActivity, { passive: true })
    window.addEventListener('mousedown', onActivity)
    window.addEventListener('keypress', onActivity)
    window.addEventListener('scroll', onActivity, { passive: true })

    onVisibilityChange = () => {
      if (document.visibilityState === 'visible') resetTimer()
      else lock() // 切到后台立即锁 (lock 内部会 check bioEnabled)
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    resetTimer()
  }

  function stopWatching() {
    if (timer) clearTimeout(timer)
    timer = null
    if (onActivity) {
      window.removeEventListener('touchstart', onActivity)
      window.removeEventListener('mousedown', onActivity)
      window.removeEventListener('keypress', onActivity)
      window.removeEventListener('scroll', onActivity)
      onActivity = null
    }
    if (onVisibilityChange) {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      onVisibilityChange = null
    }
    active = false
  }

  const autoLockLabel = computed(() => {
    const m = autoLockMs.value / 60_000
    if (m < 1) return `${autoLockMs.value / 1000} 秒`
    return `${m} 分钟`
  })

  return {
    locked,
    bioEnabled,
    autoLockMs,
    autoLockLabel,
    lock,
    unlock,
    setBioEnabled,
    setAutoLockMs,
    startWatching,
    stopWatching,
  }
})
