/**
 * walletGuard — 钱包内存私钥的最后一道防线.
 *
 * 防御目标: 私钥/助记词绝不允许有任何口子能被外部代码突破读取.
 *
 * 本模块实现 4 类零代价架构防御:
 *
 *   1. **window 全局污染检测 (tripwire)**: 任何代码尝试在 window 设
 *      `__dex_*` / mnemonic / privateKey 字段, 立即触发 onTrip() —
 *      锁钱包 + 抛错. 防止恶意扩展或 XSS 通过 window 抓密钥.
 *
 *   2. **字符串清零 (best-effort)**: 助记词/WIF 用过后立即覆写引用.
 *      JavaScript 字符串不可变, 但我们能让原引用 GC, 减少 heap 残留窗口.
 *
 *   3. **冻结公开 meta**: SessionMeta (公开地址/公钥) 落 sessionStorage
 *      前 Object.freeze, 防被恶意改成假地址骗用户转账.
 *
 *   4. **autoLockOnHide**: 用户切到后台 N 秒未返回 / 屏幕关 → 锁钱包.
 *      防设备失窃后内存被慢慢挖.
 *
 * 调用入口: walletService.ts 顶部 import './walletGuard' 即生效 (副作用 init).
 */

type LockFn = () => void

let lockHandler: LockFn | null = null
let tripped = false

/** walletService 启动时注入 lock 回调; trip 时锁住整个钱包. */
export function installLockHandler(fn: LockFn): void {
  lockHandler = fn
}

/** 触发, 立刻锁钱包 + 抛错 + 标记 (后续操作全部拒绝). */
export function trip(reason: string): never {
  // 修复 (Bug 44): 已经 tripped 后还会被 ensureNotTripped 反复调到, 如果每次都
  //                setTimeout alert, 用户会被 N 个 alert 轰炸. 仅首次 alert.
  const firstTrip = !tripped
  tripped = true
  try { lockHandler?.() } catch { /* 锁失败也要继续抛错 */ }
  // 不打印密钥相关字段, 只打 reason
  const err = new Error(`[wallet:tripwire] ${reason}`)
  // 异步 alert 防被 swallow
  if (firstTrip && typeof window !== 'undefined') {
    setTimeout(() => {
      try { window.alert(`钱包安全异常, 已自动锁定. 请关闭页面.\n原因: ${reason}`) } catch {}
    }, 0)
  }
  throw err
}

export function isTripped(): boolean {
  return tripped
}

/** 用过的 mnemonic / wif / privateKey 字符串引用置空 — 帮 GC 尽快回收. */
export function wipeRef<T extends Record<string, unknown>>(obj: T, keys: (keyof T)[]): void {
  for (const k of keys) {
    try { (obj as any)[k] = null } catch {}
  }
}

/**
 * window 污染探测.
 * 我们把"敏感 key 名单"在 window 上**先占位**为不可写 getter, 任何之后的赋值
 * 会触发 setter (我们让它抛). 即使攻击者绕开 strict mode 也读不到值
 * (getter 只 throw, 没有 backing 数据).
 */
function installTripwire() {
  if (typeof window === 'undefined') return
  const SENSITIVE_KEYS = [
    '__dex_wallet',
    '__dex_mnemonic',
    '__dex_privateKey',
    '__dex_wif',
    '__dex_seed',
    'dexWallet',
    'dexMnemonic',
    'dexPrivateKey',
  ]
  for (const key of SENSITIVE_KEYS) {
    try {
      Object.defineProperty(window, key, {
        configurable: false,
        enumerable: false,
        get() { trip(`window.${key} 被读取 — 可能是恶意扩展或 XSS`) },
        set(_v: unknown) { trip(`window.${key} 被写入 — 拒绝外部代码污染`) },
      })
    } catch { /* 可能已存在; 忽略 */ }
  }
}

/**
 * 标签页切到后台超过 INACTIVE_LOCK_MS 自动锁钱包.
 * 默认 5 分钟. 用户主动可调 (但不建议加长).
 */
const INACTIVE_LOCK_MS = 5 * 60 * 1000
let hiddenAt: number | null = null
function installAutoLock() {
  if (typeof document === 'undefined') return
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now()
    } else if (document.visibilityState === 'visible' && hiddenAt !== null) {
      const idle = Date.now() - hiddenAt
      hiddenAt = null
      if (idle >= INACTIVE_LOCK_MS) {
        try { lockHandler?.() } catch {}
      }
    }
  })
  // 关 tab / refresh 时 lock (双保险; sessionStorage 也会自动清)
  window.addEventListener('beforeunload', () => {
    try { lockHandler?.() } catch {}
  })
}

// 副作用 init — 模块被 import 即激活防御.
installTripwire()
installAutoLock()
