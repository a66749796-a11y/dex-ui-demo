/**
 * stampchainApi — Bitcoin Stamps (SRC-20 / Counterparty 协议) 公开 API.
 *
 * **完全免 key, 真实链上数据 (Counterparty 协议)**.
 *
 * Stamps 是另一种 BTC 资产协议 (跟 Ordinals 平级):
 *   - 基于 Counterparty (XCP) 协议
 *   - 数据存于 OP_RETURN 多签 output (永久)
 *   - 与 Ordinals 互不相干, 各自独立生态
 *
 * Reference:
 *   - https://stampchain.io
 *   - https://docs.stampchain.io/api
 *
 * 实测可用 endpoints (2026-04):
 *   - GET /api/v2/stamps?limit=N           → 最新 stamps 列表 (含详情)
 *   - GET /api/v2/stamps/<stamp>           → 单个 stamp 详情
 *   - GET /api/v2/health                   → 健康检查
 */

// [SAFETY-SCRUBBED] 真实 stampchain.io endpoint 与所有网络 I/O 已移除 (mock-only demo).
// 本模块不再发起任何真实请求; 读取类函数返回空 mock, 写入/查询详情类函数 throw。

// limit 仍用于校验上层传入的参数 (即便不再拼真实 URL, 保留以维持签名行为一致).
function safeLimit(n: any, def: number, max: number): number {
  if (typeof n !== 'number' || !Number.isInteger(n) || n <= 0) return def
  return Math.min(n, max)
}

/** 单个 Stamp 的元数据 */
export interface StampItem {
  stamp: number                  // stamp 全局编号
  block_index: number            // 上链块高
  cpid: string                   // Counterparty asset ID (e.g. 'A1234567890123456789')
  creator: string                // 创建者 BTC 地址
  creator_name?: string          // 创建者 .btc 域名 (如有)
  divisible: 0 | 1               // 是否可分
  keyburn?: number | null
  locked: 0 | 1                  // 供应量是否锁定
  stamp_url: string              // stamp 预览页 URL
  stamp_mimetype: string         // text/html / image/png 等
  supply: number                 // 供应量
  block_time: string             // ISO 8601 时间戳
  tx_hash: string                // 上链 tx hash
  tx_index: number
  ident: 'STAMP' | 'SRC-20' | 'SRC-721' | string  // 协议类型
  stamp_hash?: string
  file_hash?: string
  /** 推断字段 (本地注入) */
  contentUrl?: string
  isImage?: boolean
}

/**
 * 拉最新 N 条 Stamps.
 *
 * @param limit 数量上限, 默认 24
 */
export async function fetchRecentStamps(opts?: {
  limit?: number
  signal?: AbortSignal
}): Promise<StampItem[]> {
  // 校验仍跑, 维持上层传参行为一致 (结果不再用于拼真实 URL).
  void safeLimit(opts?.limit, 24, 100)
  void opts?.signal
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 stampchain.io 请求, 返回空列表.
  return []
}

/** 拉单个 stamp 详情 */
export async function fetchStamp(stamp: number, _opts?: {
  signal?: AbortSignal
}): Promise<StampItem> {
  // 修复 (Bug 179): stamp number 必须是合法非负整数, 防 NaN/字符串注入 path.
  if (typeof stamp !== 'number' || !Number.isInteger(stamp) || stamp < 0 || stamp > 1e9) {
    throw new Error(`invalid stamp number: ${stamp}`)
  }
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 stampchain.io 请求 (单条详情查询类, 直接 throw).
  throw new Error('[DEMO] stampchain.io fetchStamp disabled (mock-only build)')
}

/** 健康检查 */
export async function isStampchainAvailable(): Promise<boolean> {
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 stampchain.io 请求, 健康检查恒 false.
  return false
}

/** Stamp ident 友好显示 */
export function identLabel(ident: string): { icon: string; name: string; color: string } {
  const map: Record<string, { icon: string; name: string; color: string }> = {
    'STAMP': { icon: '🎟', name: 'Stamp', color: '#ffc107' },
    'SRC-20': { icon: '🪙', name: 'SRC-20', color: '#ff9800' },
    'SRC-721': { icon: '🎨', name: 'SRC-721', color: '#9c27b0' },
  }
  return map[ident] ?? { icon: '📎', name: ident, color: '#9e9e9e' }
}

// ============================================================================
// SRC-20 Token (Counterparty 上的 BRC-20 等价物 — 完全真实链上数据)
// ============================================================================

/** 单个 SRC-20 操作 (DEPLOY/MINT/TRANSFER) */
export interface Src20Operation {
  tx_hash: string
  block_index: number
  p: 'SRC-20' | string
  op: 'DEPLOY' | 'MINT' | 'TRANSFER' | string
  tick: string                     // token ticker (如 'defai')
  creator: string                  // 来源地址
  destination?: string             // TRANSFER 目标地址
  amt?: string                     // 数量
  deci?: number                    // 小数位
  lim?: string | null              // 单次铸造上限 (DEPLOY)
  max?: string | null              // 总供应量 (DEPLOY)
  block_time: string
  creator_name?: string | null
  destination_name?: string | null
  /** ticker 全局聚合数据 (后端注入) */
  holders?: number                 // 持有者数
  progress?: string                // 已铸造进度 '0.00' - '100.00'
  minted_amt?: number              // 已铸造数量
  total_mints?: number             // 总铸造次数
  deploy_tx?: string               // 部署 tx
}

/**
 * 拉最新 N 条 SRC-20 操作 (DEPLOY / MINT / TRANSFER 全部).
 *
 * 这是 Counterparty 协议上的 BRC-20 等价物 — 完全真实链上数据, 跟 SRC-20 token 生态接通.
 *
 * @param limit 数量上限, 默认 24
 * @param op    可选: 仅过滤特定 op (DEPLOY / MINT / TRANSFER)
 */
export async function fetchRecentSrc20(opts?: {
  limit?: number
  op?: 'DEPLOY' | 'MINT' | 'TRANSFER'
  signal?: AbortSignal
}): Promise<Src20Operation[]> {
  // 校验仍跑, 维持上层传参行为一致 (结果不再用于拼真实 URL).
  void safeLimit(opts?.limit, 24, 100)
  void opts?.op
  void opts?.signal
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 stampchain.io 请求, 返回空列表.
  return []
}

/** SRC-20 op 友好显示 */
export function src20OpLabel(op: string): { icon: string; color: string } {
  const map: Record<string, { icon: string; color: string }> = {
    'DEPLOY':   { icon: '🚀', color: '#9c27b0' },
    'MINT':     { icon: '⛏',  color: '#4caf50' },
    'TRANSFER': { icon: '↗',  color: '#ff9800' },
  }
  return map[op] ?? { icon: '·', color: '#9e9e9e' }
}

/** SRC-20 ticker 部署/铸造状态 (来自 /api/v2/src20/tick/<tick>) */
export interface Src20MintStatus {
  max_supply: string         // 总供应量 (字符串以保精度)
  total_minted: string       // 已铸造量
  total_mints: number        // 总铸造次数
  progress: string           // '0' - '100'
  decimals: number
  limit: string              // 单次铸造上限
  tx_hash: string            // 部署 tx (deploy)
}

/** SRC-20 ticker 详情响应 */
export interface Src20TickerDetail {
  mint_status: Src20MintStatus
  data: Src20Operation[]     // 此 ticker 的所有操作历史 (倒序)
  total: number
  totalPages: number
  page: number
  limit: number
  last_block: number
}

/**
 * 拉某个 SRC-20 ticker 的详情 (含 mint 状态 + 全部操作历史).
 *
 * @param tick   ticker 名 (如 'stamp', 'defai', 'kevin')
 * @param limit  操作历史数量 (默认 100, max 500)
 */
export async function fetchSrc20Ticker(tick: string, _opts?: {
  limit?: number
  signal?: AbortSignal
}): Promise<Src20TickerDetail> {
  // 修复 (Bug 182): tick 必须合法长度, 防超长字符串拼 URL.
  if (typeof tick !== 'string' || tick.length === 0 || tick.length > 64) {
    throw new Error(`invalid SRC-20 tick: ${tick}`)
  }
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 stampchain.io 请求 (ticker 详情查询类, 直接 throw).
  throw new Error('[DEMO] stampchain.io fetchSrc20Ticker disabled (mock-only build)')
}
