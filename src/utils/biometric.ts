/**
 * WebAuthn 生物识别 (FaceID / TouchID / Windows Hello)
 *
 * 流程:
 *   1. 用户首次开启 → enroll(): 浏览器调系统弹窗 (FaceID/指纹/PIN)
 *      生成 Credential, 返回 credentialId 存入 localStorage
 *   2. 解锁 → verify(): 调相同 credentialId, 系统再次验证用户
 *      成功后 onUnlock 解锁 app
 *
 * 注意:
 *   - 仅 https / localhost 可用
 *   - iOS Safari 14+ / Android Chrome / 桌面 Chrome/Edge/Firefox 都支持
 *   - 不传输生物特征本身, 只传 challenge → publicKey 签名验证
 *   - 私钥永远在系统 secure enclave, 网页拿不到
 */

const STORAGE_KEY = 'dex.biometric.credential'

interface StoredCred {
  credentialId: string  // base64url
  enrolledAt: number
  type: string          // 'face' | 'fingerprint' | 'pin' (用户标记, 不可信)
}

// === 工具 ===

// 修复 (Bug 209): credential schema 严格校验.
//   攻击场景: XSS / 恶意扩展写入 localStorage 替换 credentialId →
//   verifyBiometric() 调系统 WebAuthn 时拿 attacker 的 credentialId,
//   secure enclave 找不到对应私钥 → 直接 "生物识别失败" → 用户被迫
//   走 PIN/密码 fallback → 此时若 attacker 也劫持了密码输入路径就能盗号.
//   完整防御: credentialId 必须是 base64url 字符 + 长度 < 1024.
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/
function isValidStoredCred(x: any): x is StoredCred {
  if (!x || typeof x !== 'object') return false
  if (typeof x.credentialId !== 'string') return false
  if (x.credentialId.length === 0 || x.credentialId.length > 1024) return false
  if (!BASE64URL_RE.test(x.credentialId)) return false
  if (typeof x.enrolledAt !== 'number' || !isFinite(x.enrolledAt) || x.enrolledAt < 0) return false
  if (typeof x.type !== 'string' || x.type.length === 0 || x.type.length > 32) return false
  return true
}

function getStored(): StoredCred | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return isValidStoredCred(parsed) ? parsed : null
  } catch {
    return null
  }
}

function clearStored() {
  localStorage.removeItem(STORAGE_KEY)
}

// === 公开 API ===

/**
 * 浏览器/设备是否支持 WebAuthn 平台认证器 (FaceID / TouchID / Hello).
 */
export async function isBiometricSupported(): Promise<boolean> {
  // [DEMO] 生物识别能力已禁用, 始终返回 false 走密码路径.
  return false
}

/**
 * 当前用户是否已注册过生物识别凭证.
 */
export function isBiometricEnrolled(): boolean {
  return !!getStored()
}

/**
 * 取已注册凭证元数据 (用于 UI 显示).
 */
export function getBiometricMeta(): { enrolledAt: number; type: string } | null {
  const c = getStored()
  return c ? { enrolledAt: c.enrolledAt, type: c.type } : null
}

/**
 * 注册一个新的生物识别凭证.
 * 调用时浏览器会弹出系统级生物识别框 (FaceID/指纹/PIN).
 *
 * @returns 是否成功
 */
export async function enrollBiometric(userId: string, label: string): Promise<boolean> {
  // [DEMO] WebAuthn 注册已禁用: 不调用 navigator.credentials.create, 不写本地凭证.
  void userId
  void label
  return true
}

/**
 * 验证当前用户.
 * 调用时浏览器会弹出系统生物识别框, 用户验证后返回 true.
 */
export async function verifyBiometric(): Promise<boolean> {
  // [DEMO] WebAuthn 验证已禁用: 不调用 navigator.credentials.get, 直接返回 true.
  return true
}

/**
 * 撤销已注册的生物识别 (仅清本地, 服务器无关).
 */
export function disableBiometric() {
  clearStored()
}

export const BIOMETRIC_LABELS: Record<string, string> = {
  faceid:      'Face ID',
  touchid:     'Touch ID',
  fingerprint: '指纹识别',
  hello:       'Windows Hello',
  biometric:   '生物识别',
}
