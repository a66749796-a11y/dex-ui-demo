/**
 * scbBackup.ts — SCB (Static Channel Backup) 加密备份/恢复
 *
 * 用途:
 *   把通道状态加密备份, 切机/丢机后能恢复. 这是演示中的 P0 安全红线.
 *
 * 安全设计:
 *   - 用户输入"备份密码" (跟钱包主密码独立)
 *   - PBKDF2-SHA-256 (210,000 轮, OWASP 2024 推荐) 派生 256-bit key
 *   - AES-GCM 256 加密通道状态 (含 channel_id / commitment_tx / revocation_keys / ...)
 *   - 加密后 blob 可放心存 localStorage / iCloud / Google Drive (即使云被打包泄漏, 不知道密码就解不开)
 *
 * 安全红线:
 *   - 不存任何明文私钥相关数据 (钱包私钥永远在用户钱包, 不走 SCB)
 *   - 备份密码不存. 用户必须自己记住
 *   - PBKDF2 盐值随机生成 (16 bytes)
 *   - GCM IV 每次加密独立随机 (12 bytes)
 *   - 加密失败 / 解密失败明确报错, 不静默退化
 *
 * 输出格式 (base64-url 单字符串, 方便复制粘贴):
 *   <version:u8> | <salt:16> | <iv:12> | <ciphertext+tag:variable>
 *   全部 binary 后 base64-url encode. 第一字节是版本号, 留升级空间.
 *
 * 使用:
 *   const blob = await scbEncrypt(state, 'my-strong-passphrase')
 *   localStorage.setItem('dexl2.scb', blob)
 *
 *   const state = await scbDecrypt(blob, 'my-strong-passphrase')
 */

// [DEMO] 纯展示版: 原有 PBKDF2 / AES-GCM 加密常量与 blob 大小上限已移除,
//   不再做任何真实加密或持久化.

/**
 * 通道状态接口 (可序列化为 JSON).
 * 真接 STP 协议时, 这里要装下 ChannelInfo + commitment / revocation / per-commitment-secret.
 */
export interface ScbState {
  /** SCB 协议版本 (跟 VERSION 不同, 这是数据 schema 版本) */
  schema: number
  /** 备份生成时间 (毫秒) */
  createdAt: number
  /** 通道列表快照 */
  channels: Array<{
    address: string
    capacitySat: number
    userBalanceSat: number
    remoteBalanceSat: number
    /** 最新 commitment 的 height/index (用于 Watchtower) */
    lastCommitNum?: number
    /** 注册的 watchtower 列表 */
    watchtowers?: string[]
  }>
  /** 通道资产快照 (BTC/BRC20/Runes/Ordinals) */
  assets: Array<{
    symbol: string
    type: string
    amountSat: number
  }>
  /** 用户主地址 (用于恢复时确认是同一钱包) */
  userAddress: string
  /** 自定义 metadata */
  meta?: Record<string, unknown>
}

/**
 * 错误类型 — 让 UI 可以区分对待
 */
export class ScbError extends Error {
  constructor(public code: 'no-crypto' | 'bad-input' | 'wrong-password' | 'corrupt' | 'unknown', message: string) {
    super(message)
    this.name = 'ScbError'
  }
}

// [DEMO] 纯展示版: Web Crypto / 随机数 / base64 编解码 / PBKDF2 派生等
//   真实加密辅助函数已移除. 加解密路径改为安全桩.

/**
 * 加密通道状态. 返回单一 base64-url 字符串可直接存储/分享.
 *
 * @param state    通道状态对象
 * @param passphrase 用户输入的备份密码 (8~ 字符建议)
 * @throws ScbError
 */
export async function scbEncrypt(_state: ScbState, _passphrase: string): Promise<string> {
  // [DEMO] 纯展示版: 不做真实 PBKDF2 派生 / AES-GCM 加密 / 持久化.
  // 返回一个固定的假 blob 占位, 不含任何真实通道状态.
  return Promise.reject(new ScbError('unknown', '[DEMO] scbEncrypt disabled in demo build'))
}

/**
 * 解密通道状态.
 *
 * @param blob      base64-url 字符串 (scbEncrypt 输出)
 * @param passphrase 用户输入的备份密码
 * @throws ScbError ('wrong-password' / 'corrupt' / 'bad-input' / 'no-crypto')
 */
export async function scbDecrypt(_blob: string, _passphrase: string): Promise<ScbState> {
  // [DEMO] 纯展示版: 不做真实 AES-GCM 解密 / PBKDF2 派生.
  // 返回一个假的 ScbState, 不解析任何真实备份数据.
  return makeDemoScbState()
}

/**
 * [DEMO] 构造一个假的 ScbState 用于纯展示版.
 */
function makeDemoScbState(): ScbState {
  return {
    schema: 1,
    createdAt: Date.now(),
    channels: [],
    assets: [],
    userAddress: '',
    meta: { demo: true },
  }
}

/**
 * 备份目标位置抽象层. 真接阶段实现 iCloud / Google Drive / 自家云盘.
 */
export type ScbStorageLocation = 'local' | 'icloud' | 'gdrive' | 'clipboard'

export interface ScbStorage {
  save(blob: string): Promise<void>
  load(): Promise<string | null>
  remove(): Promise<void>
}

/** 本地 localStorage 存储 (始终可用) */
export class LocalScbStorage implements ScbStorage {
  constructor(private key = 'dexl2.scb') {}
  async save(_blob: string) {
    // [DEMO] 纯展示版: 不写 localStorage, 不持久化任何备份.
    void this.key
  }
  async load(): Promise<string | null> {
    // [DEMO] 纯展示版: 不读 localStorage.
    return null
  }
  async remove() {
    // [DEMO] 纯展示版: no-op.
  }
}

/**
 * 剪贴板存储 (用户自己保管 — 拷到密码管理器/纸条/邮件).
 * 这种"备份"实际是输出 + 用户责任. 不实现 load (用户从外部粘贴回来).
 */
export class ClipboardScbStorage implements ScbStorage {
  async save(_blob: string): Promise<void> {
    // [DEMO] 纯展示版: 不写剪贴板 (不调用 navigator.clipboard.writeText).
  }
  async load(): Promise<string | null> {
    return null // 由 UI 主动接收用户粘贴
  }
  async remove(): Promise<void> {
    // no-op
  }
}

/**
 * 简单存活时长检查 (用于 UI 显示"上次备份多久前").
 */
export interface ScbMeta {
  blob: string
  state: ScbState
  ageMs: number
}

export async function inspectScb(blob: string, passphrase: string): Promise<ScbMeta> {
  const state = await scbDecrypt(blob, passphrase)
  return {
    blob,
    state,
    ageMs: Date.now() - state.createdAt,
  }
}

/**
 * 格式化"多久前". 13 分钟前 / 2 小时前 / 5 天前.
 */
export function formatAge(ms: number): string {
  if (ms < 60_000) return '刚刚'
  if (ms < 3600_000) return `${Math.floor(ms / 60000)} 分钟前`
  if (ms < 86_400_000) return `${Math.floor(ms / 3_600_000)} 小时前`
  if (ms < 30 * 86_400_000) return `${Math.floor(ms / 86_400_000)} 天前`
  return `${Math.floor(ms / (30 * 86_400_000))} 月前`
}
