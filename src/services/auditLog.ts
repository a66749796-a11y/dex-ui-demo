/**
 * auditLog — 钱包安全事件本地审计日志.
 *
 *  (F3): 钱包内所有 签名 / 广播 / 导出种子 等敏感操作均落地一条
 *   审计记录, 用户可在 me / settings 页查看. 用于:
 *     - 用户事后排查 "我什么时候签过这个交易"
 *     - 异常检测 ("最近 1h 有 50 次签名? 是否被劫持?")
 *     - 合规 (有些用户/地区需要完整操作日志)
 *
 * 安全原则:
 *   1. **绝不**记录 plaintext mnemonic / private key / password
 *   2. PSBT / digest 仅记录 hex 前缀 (够定位但不泄密)
 *   3. localStorage ring buffer cap 500 条 (避免无限增长)
 *   4. 用户可一键清除; 也可导出 JSON 用于审计备份
 *
 * 不依赖任何 store / Vue 上下文, 可在 worker / main / SSR 用.
 */

export type AuditCategory =
  | 'sign-message'
  | 'sign-psbt'
  | 'sign-action'
  | 'send-btc'
  | 'send-batch'
  | 'send-inscription'
  | 'broadcast-raw'
  | 'rbf-bump'
  | 'evm-tx'
  | 'evm-sign'
  | 'sol-tx'
  | 'tron-tx'
  | 'wallet-create'
  | 'wallet-import'
  | 'wallet-unlock'
  | 'wallet-lock'
  | 'wallet-destroy'
  | 'wallet-export'
  | 'inscribe'
  | 'list'
  | 'cancel'
  | 'buy'

export type AuditStatus = 'success' | 'failure'

export interface AuditEntry {
  /** epoch ms */
  ts: number
  category: AuditCategory
  status: AuditStatus
  /** 简要描述 (UI 直接显示) */
  summary: string
  /**
   * 详细元数据 (UI 详情视图).
   * 仅放非敏感字段: txid, addr, amount, errMessage, fee.
   * **绝不放** mnemonic / privateKey / password / fullPsbtBase64.
   */
  detail?: Record<string, unknown>
  /** 链 (用于过滤) */
  chainId?: string
  /** 地址 (脱敏: 前 6 后 4) */
  fromAddr?: string
}

const STORAGE_KEY = 'dex.auditLog.v1'
const CAP = 500

// 修复 (Bug 120): 严格 schema 校验. 之前 load() 只查 ts/category 类型, attacker
//                可写入 50万条伪记录让 UI 卡死, 或 status / category 含畸形值
//                让 categoryLabel 返 raw string (XSS 风险, 虽 Vue 模板默认转义).
const VALID_CATEGORIES: ReadonlySet<AuditCategory> = new Set([
  'sign-message', 'sign-psbt', 'sign-action',
  'send-btc', 'send-batch', 'send-inscription',
  'broadcast-raw', 'rbf-bump',
  'evm-tx', 'evm-sign', 'sol-tx', 'tron-tx',
  'wallet-create', 'wallet-import', 'wallet-unlock', 'wallet-lock',
  'wallet-destroy', 'wallet-export',
  'inscribe', 'list', 'cancel', 'buy',
])
const VALID_STATUS: ReadonlySet<AuditStatus> = new Set(['success', 'failure'])
const NOW = () => Date.now()

function isValidEntry(x: any): x is AuditEntry {
  if (!x || typeof x !== 'object') return false
  if (typeof x.ts !== 'number' || !isFinite(x.ts) || x.ts < 0 || x.ts > NOW() + 86_400_000) return false
  // 未来 ts 1 天内允许 (跨时区 + 时钟漂移); 更未来的视为伪造.
  if (typeof x.category !== 'string' || !VALID_CATEGORIES.has(x.category as AuditCategory)) return false
  if (typeof x.status !== 'string' || !VALID_STATUS.has(x.status as AuditStatus)) return false
  if (typeof x.summary !== 'string' || x.summary.length > 1024) return false
  if (x.chainId !== undefined && (typeof x.chainId !== 'string' || x.chainId.length > 64)) return false
  if (x.fromAddr !== undefined && (typeof x.fromAddr !== 'string' || x.fromAddr.length > 200)) return false
  // detail 必须是普通对象 (拒数组 / 函数 / 巨大对象)
  if (x.detail !== undefined) {
    if (typeof x.detail !== 'object' || x.detail === null || Array.isArray(x.detail)) return false
  }
  return true
}

function load(): AuditEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    // 修复 (Bug 120): cap 数量防 attacker 投毒 50 万条卡死 UI.
    const limited = arr.length > CAP ? arr.slice(-CAP) : arr
    return limited.filter(isValidEntry)
  } catch {
    return []
  }
}

function save(list: AuditEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch (e) {
    // 配额满时直接 trim 一半重试一次
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-Math.floor(CAP / 2))))
    } catch { /* 静默 */ }
    console.warn('[auditLog] save failed', e)
  }
}

/**
 * 脱敏地址: 前 6 + ... + 后 4. 用于 detail / fromAddr 字段, 防全屏截图泄露.
 *
 * 例: bc1ql23...abcd -> bc1ql2...abcd
 */
export function maskAddr(addr: string | undefined | null): string {
  if (!addr) return ''
  if (addr.length <= 12) return addr
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`
}

/**
 * 脱敏 hex/base64: 仅留前 16 + 后 8 字符 (够定位, 不泄密).
 */
export function maskBlob(blob: string | undefined | null, prefix = 16, suffix = 8): string {
  if (!blob) return ''
  if (blob.length <= prefix + suffix) return blob
  return `${blob.slice(0, prefix)}…${blob.slice(-suffix)}`
}

/**
 * 追加一条审计记录. 静默失败 (不抛错), 因为审计日志失败**绝不能**阻塞主流程.
 */
export function record(entry: Omit<AuditEntry, 'ts'>): void {
  try {
    const fullEntry: AuditEntry = { ts: Date.now(), ...entry }
    // 修复 (Bug 202): 写入前校验, 防 caller bug 让畸形数据驱赶真实日志.
    if (!isValidEntry(fullEntry)) {
      // 用原始 entry (避开 type guard narrow 后 fullEntry 变 never).
      console.warn('[auditLog] reject invalid entry:', (entry as any)?.category)
      return
    }
    // 修复 (Bug 203): detail 字段大小 cap (序列化后), 防 caller 传入巨大对象
    //   撑爆 localStorage 把真实关键日志驱赶 + record 调用本身失败级联到主流程.
    if (fullEntry.detail !== undefined) {
      try {
        const detailStr = JSON.stringify(fullEntry.detail)
        if (detailStr.length > 4_096) {
          // 详情太大就丢掉 detail 字段保留主记录, 而非整条 reject.
          fullEntry.detail = { _truncated: true, _bytes: detailStr.length }
        }
      } catch {
        fullEntry.detail = { _truncated: true, _serializeError: true }
      }
    }
    const list = load()
    list.push(fullEntry)
    // Ring buffer: 超 cap 砍掉最早的
    while (list.length > CAP) list.shift()
    save(list)
  } catch (e) {
    console.warn('[auditLog] record failed', e)
  }
}

/** 列出所有审计记录 (新→旧). */
export function list(opts?: {
  category?: AuditCategory | AuditCategory[]
  chainId?: string
  status?: AuditStatus
  /** 最多多少条; 默认全部 */
  limit?: number
}): AuditEntry[] {
  let arr = load().slice().reverse()
  if (opts?.category) {
    const cats = Array.isArray(opts.category) ? opts.category : [opts.category]
    arr = arr.filter(e => cats.includes(e.category))
  }
  if (opts?.chainId) {
    arr = arr.filter(e => e.chainId === opts.chainId)
  }
  if (opts?.status) {
    arr = arr.filter(e => e.status === opts.status)
  }
  if (opts?.limit) {
    arr = arr.slice(0, opts.limit)
  }
  return arr
}

/** 清空全部审计日志. */
export function clearAll(): void {
  try { localStorage.removeItem(STORAGE_KEY) } catch { /* 静默 */ }
}

/** 导出 JSON (供用户备份 / 给客服). */
export function exportJSON(): string {
  return JSON.stringify(load(), null, 2)
}

/** 中文 category 标签 (UI 用). */
export function categoryLabel(c: AuditCategory): string {
  const map: Record<AuditCategory, string> = {
    'sign-message': '签消息',
    'sign-psbt': '签 PSBT',
    'sign-action': '签 DEX 动作',
    'send-btc': '发送 BTC',
    'send-batch': '批量发送',
    'send-inscription': '转账铭文',
    'broadcast-raw': '广播原始 tx',
    'rbf-bump': 'RBF 加速',
    'evm-tx': 'EVM 交易',
    'evm-sign': 'EVM 签名',
    'sol-tx': 'Solana 交易',
    'tron-tx': 'TRON 交易',
    'wallet-create': '创建钱包',
    'wallet-import': '导入钱包',
    'wallet-unlock': '解锁钱包',
    'wallet-lock': '锁定钱包',
    'wallet-destroy': '删除钱包',
    'wallet-export': '导出种子/私钥',
    'inscribe': '铭刻',
    'list': '挂单',
    'cancel': '撤单',
    'buy': '买入',
  }
  return map[c] ?? c
}
