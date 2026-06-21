/**
 * Hiro Ordinals API — 公开免 key 的 BRC-20 + 铭文 indexer.
 *
 * 文档: https://docs.hiro.so/en/apis/ordinals-api
 * Base: https://api.hiro.so/ordinals/v1
 *
 * 重要说明:
 * - **完全免 key** (free tier 有 rate limit, 50 RPS, 普通 UI 流量绰绰有余)
 * - 提供 BRC-20 token 元数据 (供应量 / 持有者 / 铭刻进度 / 部署时间)
 * - **不提供挂单价** (Hiro 只是协议 indexer 不是市场)
 * - 想拿挂单价请 fallback 到 Magic Eden / BIS / UniSat
 *
 * 用途:
 * - InscriptionMarketPage 后端为空时, 拉真实 BRC-20 token 列表 (ORDI/SATS/RATS/...)
 * - 每个 token 卡片可显示供应进度 / 持有者数, 点击跳到 ListingsAggregatedPage 看价格
 *
 * **2026-05 状态: API 已彻底 410 GONE 弃用** ( D3 fix v12 verified).
 *
 * 历史: 注释里 "2026-03-09 后弃用" 早过期. 之前每次 InscriptionMarketPage 加载都会
 * 尝试 fetch 一次 (虽然有 try-catch fallback), 浪费请求 + 用户网络. 现在 service
 * 层直接抛错短路, 调用方按 try-catch 走下一个 fallback (Magic Eden / 演示数据).
 *
 * 后续替代源:
 *   - 钱包后端 (优先, 见 isBackendEnabled())
 *   - BIS Pro (需 VITE_BIS_API_KEY)
 *   - Xverse Ordinals API (待集成)
 */

// [DEMO] 纯展示版: 真实 Hiro endpoint 与全局 fetch 调用已彻底移除.
// 读取类函数返回空 mock, 让上层页面渲染"空数据"而不报未捕获错误.

/** Hiro API fetch 选项 */
export interface HiroFetchOpts {
  /** AbortSignal 用于取消 */
  signal?: AbortSignal
}

/** BRC-20 Token 元数据 */
export interface HiroBrc20Token {
  /** ticker (4 字符) */
  ticker: string
  /** 部署铭文 ID */
  id: string
  /** 部署时区块高度 */
  block_height: number
  /** 部署时 Unix 毫秒时间 */
  tx_id: string
  /** 部署地址 */
  address: string
  /** 总供应量 (字符串避免精度损失) */
  max_supply: string
  /** 单次铸造上限 */
  mint_limit?: string | null
  /** 小数位 */
  decimals: number
  /** 已铸造量 */
  minted_supply: string
  /** 持有者数 */
  tx_count: number
  /** 部署时间 (ISO) */
  deploy_timestamp: number
}

/**
 * 拉 BRC-20 token 列表 (按部署时间倒序, 即最新铸造的 token).
 *
 * @param opts.limit 默认 60, 最大 60
 * @param opts.offset 分页 offset
 * @param opts.orderBy 'tx_count' (按持有者数) | 'index' (按部署时间, 默认)
 */
export async function listBrc20Tokens(_opts: {
  limit?: number
  offset?: number
  orderBy?: 'tx_count' | 'index'
} & HiroFetchOpts = {}): Promise<HiroBrc20Token[]> {
  // [DEMO] 真实 Hiro fetch 已移除, 返回空列表 (上层走演示数据 fallback).
  return []
}

/**
 * 单 BRC-20 token 详情 (含供应量、持有者数等).
 */
export async function getBrc20TokenDetails(_ticker: string, _opts?: HiroFetchOpts): Promise<HiroBrc20Token | null> {
  // [DEMO] 真实 Hiro fetch 已移除, 返回 null (上层按"未找到"处理).
  return null
}

/**
 * 拉热门 BRC-20 token (按持有者数倒序).
 * 这是 InscriptionMarketPage 空态展示的主要数据源.
 */
export function listPopularBrc20(limit = 30, opts?: HiroFetchOpts): Promise<HiroBrc20Token[]> {
  return listBrc20Tokens({ limit, orderBy: 'tx_count', ...opts })
}

/**
 * 计算铸造进度 (0-1).
 * 用于 UI 上的 progress bar.
 */
export function mintProgress(token: HiroBrc20Token): number {
  const minted = parseFloat(token.minted_supply) || 0
  const max = parseFloat(token.max_supply) || 0
  if (max <= 0) return 0
  return Math.min(1, minted / max)
}

/**
 * 格式化大数 (1234567 → 1.23M).
 */
export function formatBigNum(s: string | number): string {
  const n = typeof s === 'string' ? parseFloat(s) : s
  if (!Number.isFinite(n)) return '0'
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'
  return String(Math.floor(n))
}
