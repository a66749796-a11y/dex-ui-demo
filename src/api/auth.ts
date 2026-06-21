// 认证流 (演示): challenge → 钱包签名 → verify → token
//
// 后端接口(演示)约定:
//   1. 请求 challenge → 返回待签名 message
//   2. 客户端用钱包对 message 做签名 (本地 Worker, 私钥永不出 Worker scope)
//   3. 提交签名 verify → 返回 token
//   4. 之后需要登录的请求带 token
//
// 安全:
//   - token 仅放 in-memory + sessionStorage. localStorage 会在多 tab/重启间持久化, 风险更高.
//   - 主 tab 关闭即丢, 用户重新打开会触发再登录, 体感上几乎无感 (一次签名).

import { request as backendRequest } from './backend'

export interface AuthChallenge {
  address: string
  nonce: string
  message: string
  expires_at: string
}

export interface AuthSession {
  token: string
  address: string
  expires_at: string
}

const TOKEN_KEY = 'dex.dex.token.v1'
const ADDR_KEY = 'dex.dex.token.addr.v1'
const EXP_KEY = 'dex.dex.token.exp.v1'

let memToken: string | null = null
let memAddr: string | null = null
let memExp = 0

// 修复 (Bug 378, 383): session token / addr / exp 严格校验, 防 attacker (XSS / 同源
//   恶意扩展) 注入伪 sessionStorage 字段让 getToken() 返 attacker controlled token.
//   - token: base64url + 点分格式; 长度 32-2048 字节.
//   - addr: BTC 地址 alphanumeric 14-100 字符 (跟其他校验对齐).
//   - exp: 必须 finite 且不超过当前时间 + 7 天 (合理 token 寿命上限).
const TOKEN_RE = /^[A-Za-z0-9_\-.]{32,2048}$/
const ADDR_RE = /^[a-zA-Z0-9]{14,100}$/
const MAX_EXP_LOOKAHEAD_MS = 7 * 24 * 3600 * 1000

// 从 sessionStorage 复原 (页面刷新场景), 缺失就保持 null.
function rehydrate() {
  if (memToken !== null) return
  try {
    const t = sessionStorage.getItem(TOKEN_KEY)
    const a = sessionStorage.getItem(ADDR_KEY)
    const e = sessionStorage.getItem(EXP_KEY)
    if (typeof t !== 'string' || !TOKEN_RE.test(t)) return
    if (typeof a !== 'string' || !ADDR_RE.test(a)) return
    const expN = e ? Number(e) : 0
    if (!isFinite(expN) || expN < 0 || expN > Date.now() + MAX_EXP_LOOKAHEAD_MS) return
    memToken = t
    memAddr = a
    memExp = expN
  } catch {
    /* sessionStorage 不可用就 in-memory only */
  }
}

/** 当前是否已登录且未过期; address 给入则要求匹配. */
export function isAuthed(address?: string): boolean {
  rehydrate()
  if (!memToken) return false
  if (memExp && Date.now() > memExp) return false
  if (address && memAddr && address !== memAddr) return false
  return true
}

export function getToken(): string | null {
  rehydrate()
  return memToken
}

export function getAuthAddress(): string | null {
  rehydrate()
  return memAddr
}

function persist(s: AuthSession) {
  // 修复 (Bug 379, 381): 后端返回字段校验, 防被妥协后端注入恶意 token / 超长 expiry.
  if (!s || typeof s.token !== 'string' || !TOKEN_RE.test(s.token)) {
    throw new Error('auth: invalid token format from backend')
  }
  if (typeof s.address !== 'string' || !ADDR_RE.test(s.address)) {
    throw new Error('auth: invalid address format from backend')
  }
  const expRaw = new Date(s.expires_at).getTime()
  // 修复 (Bug 379): expires_at cap 在 7 天内, 防后端返 1000 年 expiry 让过期 token 永不过期.
  const maxExp = Date.now() + MAX_EXP_LOOKAHEAD_MS
  const exp = isFinite(expRaw) && expRaw > Date.now() && expRaw < maxExp
    ? expRaw : (Date.now() + 23 * 3600_000)
  memToken = s.token
  memAddr = s.address
  memExp = exp
  try {
    sessionStorage.setItem(TOKEN_KEY, memToken)
    sessionStorage.setItem(ADDR_KEY, memAddr)
    sessionStorage.setItem(EXP_KEY, String(memExp))
  } catch {
    /* in-memory 已存, 即使 storage 失败也能用直到 tab 关 */
  }
}

export function clearToken() {
  memToken = null
  memAddr = null
  memExp = 0
  try {
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(ADDR_KEY)
    sessionStorage.removeItem(EXP_KEY)
  } catch { /* ignore */ }
}

export const authApi = {
  challenge(address: string): Promise<AuthChallenge> {
    return backendRequest<AuthChallenge>('/demo-api/auth/challenge', {
      method: 'POST',
      body: JSON.stringify({ address }),
    })
  },
  verify(address: string, nonce: string, signature: string): Promise<AuthSession> {
    return backendRequest<AuthSession>('/demo-api/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ address, nonce, signature }),
    })
  },
  /**
   * 完整登录流: 调 challenge, 用 signMessage 函数签 message, 调 verify, 存 token.
   * signMessage 的实现由调用方传入 (一般是 walletProxy.signMessage), 隔离测试 + 避免循环依赖.
   */
  async login(address: string, signMessage: (msg: string) => Promise<string>): Promise<AuthSession> {
    // 修复 (Bug 381): address 入参校验.
    if (typeof address !== 'string' || !ADDR_RE.test(address)) {
      throw new Error(`auth: invalid address format: ${address}`)
    }
    const ch = await this.challenge(address)
    // 修复 (Bug 382): challenge 字段校验, 防中间人篡改让用户签错 message.
    if (!ch || typeof ch.message !== 'string' || ch.message.length === 0 || ch.message.length > 4096) {
      throw new Error('auth: invalid challenge message')
    }
    if (typeof ch.nonce !== 'string' || ch.nonce.length === 0 || ch.nonce.length > 256) {
      throw new Error('auth: invalid challenge nonce')
    }
    const sig = await signMessage(ch.message)
    if (typeof sig !== 'string' || sig.length === 0 || sig.length > 4096) {
      throw new Error('auth: invalid signature from wallet')
    }
    const sess = await this.verify(address, ch.nonce, sig)
    persist(sess)
    return sess
  },
  async logout(): Promise<void> {
    if (!memToken) return
    try {
      await backendRequest('/demo-api/auth/logout', { method: 'POST' })
    } catch {
      /* token 已存 sessionStorage, 后端 logout 失败也强制本地清 */
    }
    clearToken()
  },
}
