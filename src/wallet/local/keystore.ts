/**
 * 钱包会话内存模式 — 浏览器**绝不**持久化任何密钥相关数据.
 *
 * 用户安全模型:
 * - 私钥/助记词只在 JS 内存中, GC/刷新/关 tab 即清空
 * - 不写 IndexedDB / localStorage / sessionStorage / Cookie
 * - 用户每次会话都需重新导入助记词 (短暂解锁)
 * - 元信息 (公钥/地址) 可存 sessionStorage (非密钥, 关 tab 自清)
 *
 * 任何修改本文件的 PR 必须重新审计无私钥落盘.
 */

const SESSION_META_KEY = 'dex_wallet_session_meta'

export interface SessionMeta {
  version: 1
  /** 派生地址 — 公开数据, 仅用于 UI 显示 */
  address: string
  addressType: 'p2tr' | 'p2wpkh' | 'p2sh-p2wpkh' | 'p2pkh'
  network: 'livenet' | 'testnet'
  /** 公钥 hex — 公开数据 */
  pubkey: string
  unlockedAt: number
}

// 修复 (Bug 392-393): SessionMeta 严格 schema 校验.
//   攻击场景: XSS / 恶意扩展写入 sessionStorage 伪 meta, 让 getSessionMeta 返回
//   attacker controlled address. 用户看到 "钱包地址" 实际是 attacker 的 → 用户复
//   制收款地址给别人时把别人的钱转给 attacker.
const VALID_ADDRESS_TYPES = new Set(['p2tr', 'p2wpkh', 'p2sh-p2wpkh', 'p2pkh'])
const VALID_NETWORKS = new Set(['livenet', 'testnet'])
const ADDRESS_RE = /^[a-zA-Z0-9]{14,100}$/
const PUBKEY_HEX_RE = /^[a-fA-F0-9]{64,130}$/  // 32-byte x-only or 33-byte compressed or 65-byte uncompressed

function isValidSessionMeta(x: any): x is SessionMeta {
  if (!x || typeof x !== 'object') return false
  if (x.version !== 1) return false
  if (typeof x.address !== 'string' || !ADDRESS_RE.test(x.address)) return false
  if (typeof x.addressType !== 'string' || !VALID_ADDRESS_TYPES.has(x.addressType)) return false
  if (typeof x.network !== 'string' || !VALID_NETWORKS.has(x.network)) return false
  if (typeof x.pubkey !== 'string' || !PUBKEY_HEX_RE.test(x.pubkey)) return false
  if (typeof x.unlockedAt !== 'number' || !isFinite(x.unlockedAt) || x.unlockedAt < 0) return false
  return true
}

/**
 * 写会话元信息. 仅写公开字段 (地址/公钥/网络).
 * 用 sessionStorage 而非 localStorage: 关 tab 自动清空.
 *
 * 永远不接收 mnemonic / privateKey / WIF.
 */
export function setSessionMeta(meta: SessionMeta): void {
  // 修复 (Bug 393): 入参 schema 校验, 防 caller bug 写入畸形数据让后续 read 全丢弃.
  if (!isValidSessionMeta(meta)) {
    console.warn('[keystore] reject invalid session meta')
    return
  }
  try {
    sessionStorage.setItem(SESSION_META_KEY, JSON.stringify(meta))
  } catch {
    // 容忍 storage 不可用 (隐私模式 etc.); 不影响主流程
  }
}

/** 读取会话元信息. 仅返回公开字段. */
export function getSessionMeta(): SessionMeta | null {
  try {
    const raw = sessionStorage.getItem(SESSION_META_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    // 修复 (Bug 392): schema 校验防 XSS / 扩展注入伪 meta 让 UI 显示 attacker 地址.
    if (!isValidSessionMeta(parsed)) {
      // 不合法直接清掉, 强制用户重新解锁
      try { sessionStorage.removeItem(SESSION_META_KEY) } catch {}
      return null
    }
    return parsed
  } catch {
    return null
  }
}

/** 清除会话元信息 (锁定钱包时). */
export function clearSessionMeta(): void {
  try {
    sessionStorage.removeItem(SESSION_META_KEY)
  } catch {}
}

/**
 * 历史 IndexedDB 加密 keystore 已废弃 (用户安全模型升级到纯内存).
 * 提供 best-effort 清除, 帮老用户清残留.
 */
export async function purgeLegacyKeystore(): Promise<void> {
  try {
    const req = indexedDB.deleteDatabase('dex_local_wallet')
    await new Promise<void>((resolve) => {
      req.onsuccess = () => resolve()
      req.onerror = () => resolve()
      req.onblocked = () => resolve()
    })
  } catch {}
}
