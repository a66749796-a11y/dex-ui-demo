/**
 * devicePassword — 设备绑定的"自动密码", 让钱包从用户视角"无密码".
 *
 * 设计 (通用风格 无密码 UX):
 *   - 第一次创建/导入钱包时自动生成 256-bit 强随机, 持久化在 localStorage
 *   - 后续所有需要密码的地方 (unlock / export mnemonic / export pk / switchProfile / addAccount / sign)
 *     静默调用 getDevicePassword() 取并传给 worker, 不再弹密码框
 *   - 用户从未感知到"密码"的存在, 一键创建一键备份一键导出
 *
 * 安全权衡:
 *   - 浏览器本地存储 (localStorage) 仍是设备级隔离 (同源策略 + 系统沙箱)
 *   - 攻击者拿到 localStorage 内容即可解密钱包 — 这是 OKX 等主流热钱包通用模型
 *   - 真正高安全用户可去 ChangePasswordPage 设置自定义密码, 此后 device pw 失效, 走老的 unlock 流程
 *
 * 兼容老用户:
 *   - 老钱包 blob 用用户输入密码加密, 此 device pw 解不出
 *   - UnlockWalletPage 检测到 auto-unlock 失败时 fallback 到密码输入框, 解锁成功后
 *     setDevicePassword(用户密码) 实现"一次输入终身免输"的迁移
 */

const KEY = 'dex_device_pw_v1'

/** 取设备密码; 不存在则生成新的并落盘. */
export function getDevicePassword(): string {
  let pw = ''
  try { pw = localStorage.getItem(KEY) || '' } catch {}
  if (pw && pw.length >= 32) return pw
  // 生成 256-bit 强随机 (32 bytes hex = 64 chars)
  const arr = new Uint8Array(32)
  crypto.getRandomValues(arr)
  pw = Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('')
  try { localStorage.setItem(KEY, pw) } catch {}
  return pw
}

/** 是否已有设备密码 (用于决定是否走 auto-unlock 流程). */
export function hasDevicePassword(): boolean {
  try { return !!(localStorage.getItem(KEY) || '').length } catch { return false }
}

/**
 * 显式设置设备密码 (老钱包 fallback 解锁后调用, 把用户密码记入 device pw,
 * 下次 auto-unlock 不再问).
 *
 * 注意: 不会主动加密老 blob — 老 blob 仍是用户密码加密, device pw 只是缓存了
 * "解开它的钥匙". 后续 changePassword 把 blob 重新用 device pw 加密.
 */
export function setDevicePassword(pw: string): void {
  if (!pw) return
  try { localStorage.setItem(KEY, pw) } catch {}
}

/** 清除设备密码 (用户主动设置自定义密码 / 退出钱包时调用). */
export function clearDevicePassword(): void {
  try { localStorage.removeItem(KEY) } catch {}
}
