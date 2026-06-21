/**
 * fetchWithTimeout / withTimeout — 统一带 timeout 的 fetch 工具.
 *
 * : 钱包/广播路径里的 fetch 没 timeout 会导致用户**永久卡死**:
 *   - mempool.space CDN 故障 / 节点 hang
 *   - 用户网络断 (TCP 半开)
 *   - DNS 慢 (移动网络/弱信号)
 *
 * 比 backend.ts 内部版本更通用 (无 backend baseURL 依赖), 可在 Worker / main / SSR 用.
 */

/** 生成带 timeout 的 AbortSignal. 优先用原生 AbortSignal.timeout (Safari 16+ / Chrome 103+), 兜底 setTimeout. */
export function withTimeout(ms: number): AbortSignal {
  if (typeof AbortSignal !== 'undefined' && typeof (AbortSignal as any).timeout === 'function') {
    return (AbortSignal as any).timeout(ms) as AbortSignal
  }
  const ac = new AbortController()
  setTimeout(() => ac.abort(new DOMException('TimeoutError', 'TimeoutError')), ms)
  return ac.signal
}

/**
 * fetch 包一层 timeout. 默认 8s — 钱包路径足够 (用户可接受), 又能在节点死的时候快速 fallback.
 *
 * 返回的 Response 跟原生一致, 可 .ok / .status / .text() / .json().
 * 超时 / 网络错误 都会 throw, 调用方 catch 走 fallback.
 *
 * 注意: 如果调用方自己传了 signal, 原生不支持合并, 我们就用调用方的 (信任调用方).
 */
export async function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit & { timeoutMs?: number }): Promise<Response> {
  // [DEMO] 纯展示版:网络总闸已掐断,所有真实请求一律拒绝。
  throw new Error('[demo] 网络请求已禁用')
  // eslint-disable-next-line no-unreachable
  const ms = init?.timeoutMs ?? 8_000
  const userSignal = init?.signal
  const signal = userSignal ?? withTimeout(ms)
  const cleanInit: RequestInit = { ...init, signal }
  delete (cleanInit as any).timeoutMs
  return fetch(input, cleanInit)
}
