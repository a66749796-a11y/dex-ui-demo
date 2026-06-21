/**
 * coinGeckoBrc20Api.ts — CoinGecko BRC-20 category 公开 API 客户端 (DEMO 阉割版).
 *
 * 原用途: 当用户没配 BIS API key 时, 用 CoinGecko 免 key 公开端点拉真实 BRC-20
 * token 数据 (logo / 实时价格 / 24h 成交 / 24h 涨跌).
 *
 * [SAFETY-SCRUBBED] 本文件为纯展示 demo: 所有指向 api.coingecko.com 的真实 fetch
 * 网络请求 (含响应解析 / 字段清洗) 已整段移除, 端点常量与 helper 一并删除.
 * 导出名称与签名保持不变, 读取类函数返回类型匹配的空 mock (空数组 / null), 让上层
 * 页面渲染 "暂无数据" 而不报未捕获错误.
 */

/** CoinGecko 单 token 字段 (只列我们用到的, 真实返回更多) */
export interface CgBrc20Token {
  /** CoinGecko 内部 id, e.g. "ordinals" / "sats-ordinals" */
  id: string
  /** ticker 大写, e.g. "ORDI" / "SATS" */
  symbol: string
  /** 显示名 */
  name: string
  /** logo CDN URL */
  image: string
  /** 当前 USD 价 */
  current_price: number
  /** 市值 (USD) */
  market_cap: number
  /** 市值排名 (BRC-20 内) */
  market_cap_rank: number | null
  /** 24h USD 成交额 */
  total_volume: number
  /** 24h 高点 / 低点 (USD) */
  high_24h: number | null
  low_24h: number | null
  /** 24h 涨跌 (绝对值, USD) */
  price_change_24h: number | null
  /** 24h 涨跌百分比 (例如 30.35 表示 +30.35%) */
  price_change_percentage_24h: number | null
  /** 流通量 / 总量 / 最大量 */
  circulating_supply: number | null
  total_supply: number | null
  max_supply: number | null
  /** ATH / ATL */
  ath: number
  ath_change_percentage: number
  /** 数据时间 ISO 字符串 */
  last_updated: string
}

/**
 * 拉 BRC-20 category 全部 token (按市值降序, 最多 100 个).
 *
 * [SAFETY-SCRUBBED] 真实 CoinGecko fetch 已移除; 返回空列表.
 */
export async function fetchBrc20Markets(_opts: {
  signal?: AbortSignal
  timeoutMs?: number
  limit?: number
} = {}): Promise<CgBrc20Token[]> {
  // [SAFETY-SCRUBBED] mock-only demo: 真实 CoinGecko 网络请求 (fetch + 解析) 已整段移除,
  //   返回空列表让上层页面渲染 "暂无数据" 而不报未捕获错误.
  return []
}

/**
 * 把 USD 价换成 sats (单位: sats per token).
 *
 * 用 BTC/USD 价反算: tokenSats = tokenUSD / btcUSD * 1e8
 * (纯本地计算, 保留)
 */
export function usdToSats(usdAmount: number, btcUsd: number): number {
  if (!btcUsd || btcUsd <= 0 || !usdAmount || usdAmount <= 0) return 0
  return Math.round((usdAmount / btcUsd) * 1e8)
}

/** 单 token 详情 (来自 /coins/{id}, 比 markets 多了 links/desc/ath/categories) */
export interface CgTokenDetails {
  id: string
  symbol: string
  name: string
  /** 英文描述 (可能含 markdown 链接) */
  description: string
  /** 分类标签数组, e.g. ['BRC-20', 'Meme', 'Bitcoin Ecosystem'] */
  categories: string[]
  /** 主页 URL (第一个非空值) */
  homepage: string
  /** 真实 Twitter 用户名 (不含 @) */
  twitterScreenName: string
  /** Telegram 频道 id */
  telegramId: string
  /** subreddit URL */
  subredditUrl: string
  /** 市值 (BTC) */
  marketCapBtc: number
  /** 流通量 / 总量 / 最大量 */
  circulatingSupply: number | null
  totalSupply: number | null
  maxSupply: number | null
  /** 历史最高 (BTC) + 时间 */
  athBtc: number
  athDate: string
  /** 距离 ATH 的百分比 (负数表示已从 ATH 回落, e.g. -50 = 已腰斩) */
  athChangePercentage: number
  /** 创世日期 */
  genesisDate: string
  /** Twitter 粉丝数 */
  twitterFollowers: number | null
}

/**
 * 拉单个 CG token 完整详情 (links / desc / ath / categories / community).
 *
 * [SAFETY-SCRUBBED] 真实 CoinGecko fetch 已移除; 返回 null.
 *
 * @param _cgId CoinGecko 内部 id (从 fetchBrc20Markets 返回的 token.id)
 * @returns demo 桩固定返回 null
 */
export async function fetchCgTokenDetails(
  _cgId: string,
  _opts: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<CgTokenDetails | null> {
  // [SAFETY-SCRUBBED] mock-only demo: 真实 CoinGecko 网络请求 (fetch + 解析) 已整段移除,
  //   返回 null 让上层页面渲染 "无详情" 而不报未捕获错误.
  return null
}
