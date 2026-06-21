/**
 * useSubmitGuard — 钱包关键操作 (发送/签名/swap/mint) 防双击 mutex.
 *
 * Vue ref 是 reactive, 但赋值后 UI 重渲染要等下一帧;
 *   用户在同帧内多次 click (尤其移动端长按 / 键盘 enter) 会重复触发 async 函数,
 *   导致钱包**重复广播交易, 重复扣款**.
 *
 * 用法:
 *   const guard = useSubmitGuard()
 *   async function send() {
 *     if (!guard.acquire()) return // 已有 in-flight, 直接 return
 *     try {
 *       await broadcastTx(...)
 *     } finally {
 *       guard.release()
 *     }
 *   }
 *
 * 或 wrap:
 *   const safeSend = guard.wrap(async () => { ... })
 *   <button @click="safeSend">发送</button>
 *
 * 设计:
 *   - 用普通 let (非 ref), 仅做并发互斥, 不需要 reactive (UI 用其他 isLoading ref).
 *   - acquire() 返回 boolean: true 拿到锁, false 已被占用.
 *   - finally 内必须 release(), 否则永久锁死 (用 try/finally 保证).
 */

export interface SubmitGuard {
  /** 尝试获锁; 返回 true 成功, false 已被占用 (调用方 return). */
  acquire(): boolean
  /** 释放锁. 必须在 try/finally 的 finally 内调用. */
  release(): void
  /** 是否锁定 (供调试 / UI 备用 disable 状态). */
  readonly locked: () => boolean
  /**
   * 包装一个 async 函数, 自动加 mutex.
   * 已锁定时直接 return undefined; 解锁失败/异常 finally 自动释放.
   */
  wrap<T>(fn: () => Promise<T>): () => Promise<T | undefined>
}

export function useSubmitGuard(): SubmitGuard {
  let inFlight = false

  return {
    acquire() {
      if (inFlight) return false
      inFlight = true
      return true
    },
    release() {
      inFlight = false
    },
    locked() {
      return inFlight
    },
    wrap<T>(fn: () => Promise<T>) {
      return async () => {
        if (inFlight) return undefined
        inFlight = true
        try {
          return await fn()
        } finally {
          inFlight = false
        }
      }
    },
  }
}
