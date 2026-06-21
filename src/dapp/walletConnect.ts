/**
 * WalletConnect v2 集成骨架 (纯 UI 展示版: 已禁用)
 *
 * 让 dapp 通过 WalletConnect 协议连接钱包 (跨设备 / 移动端 dapp).
 *
 * 当前状态: **永久禁用**.
 *   纯 UI 展示版不连任何真实 WC relay 中继网络、不处理任何真实的
 *   dapp 签名 / 发交易请求。下列导出仅保留接口签名供调用方编译:
 *     - initWalletConnect(): no-op, 立即返回
 *     - pairWithUri():       永远抛 "未初始化"
 *     - listSessions():      读本地存的 (空) 列表
 *     - disconnectSession(): 仅清理本地记录
 */

// ─────────────── Types ───────────────

export interface WalletConnectSession {
  topic: string                   // session id
  peerName: string                // dapp 友好名
  peerUrl: string                 // dapp origin
  peerIcon?: string
  chains: string[]                // CAIP-2 chain id list, e.g. ['eip155:1']
  accounts: string[]              // CAIP-10 accounts, e.g. ['eip155:1:0x...']
  expiry: number
  createdAt: number
}

const STORAGE_KEY = 'dex.walletconnect.sessions'

let client: any = null  // 展示版恒为 null — 从不建立真实 WC 连接
let isInitialized = false

// ─────────────── 初始化 ───────────────

/**
 * 初始化 WalletConnect client.
 *
 * 纯 UI 展示版:永久禁用。不读 Project ID、不动态 import 任何 @walletconnect SDK、
 * 不连真实中继网络、不注册任何签名 / 发交易 handler。client 保持 null,
 * 故 pairWithUri 等按 "未初始化" 抛错。
 */
export async function initWalletConnect(): Promise<void> {
  if (isInitialized) return
  isInitialized = true
  console.warn('[walletconnect] [demo] WalletConnect disabled in UI-only showcase')
}

// ─────────────── Pairing (用户粘贴 URI / 扫码) ───────────────

/**
 * 粘贴 dapp 的 pairing URI 触发配对.
 * 展示版恒未初始化, 故总是抛错 — 不会发起任何真实配对.
 */
export async function pairWithUri(_uri: string): Promise<void> {
  await initWalletConnect()
  if (!client) throw new Error('[demo] WalletConnect disabled: UI-only showcase')
}

// ─────────────── Session 管理 (仅本地读写, 无真实连接) ───────────────

function loadSessions(): WalletConnectSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    return JSON.parse(raw)
  } catch {
    return []
  }
}

function deleteSession(topic: string): void {
  const list = loadSessions().filter(s => s.topic !== topic)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
}

// ─────────────── 公开 API ───────────────

export function listSessions(): WalletConnectSession[] {
  // 过滤过期 session 同时回写, 自动清理过期记录.
  const all = loadSessions()
  const nowSec = Math.floor(Date.now() / 1000)
  const alive = all.filter(s => !s.expiry || s.expiry > nowSec)
  if (alive.length !== all.length) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(alive)) } catch { /* ignore */ }
  }
  return alive
}

export async function disconnectSession(topic: string): Promise<void> {
  // 展示版无真实连接, 仅清理本地记录.
  deleteSession(topic)
}
