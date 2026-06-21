/**
 * : 热门代币 logo 注册表 (单一数据源).
 *
 * 用途:
 *   - DiscoverPage 热门代币卡片
 *   - HomePage 行情列表
 *   - TradePage 交易对头像
 *   - AssetsPage / WalletNftsPage / Brc20TokenMarketPage 等
 *
 * 设计:
 *   - 主流大币 (BTC/ETH/SOL/...) 用 DefiLlama tokens CDN (稳定)
 *   - BRC20 / Ordinals / Runes 用本地 public/ 已有 jpg/png
 *   - 任何 logo 加载失败, UI 应 onerror fallback 到 color+letter (跟原来一样)
 *
 * 命名:
 *   - key 用 symbol 大写 ('BTC', 'ETH', 'ORDI'). 多链同符号则用 chain:symbol ('eth:USDC')
 */

/**
 * [SAFETY-SCRUBBED] 原 llamaToken / coinbase / TOKEN_LOGO 指向真实第三方 logo CDN
 *   (icons.llamao.fi / coinbase.com / assets.coingecko.com), 渲染时会发真网络请求.
 *   本 demo 为 mock-only: 远程 CDN 已置空, 仅保留本地 public/ 资产路径,
 *   未命中的 token 由 UI 走 symbolToGradient 色块 fallback (0 网络请求).
 */

/** [SAFETY-SCRUBBED] 原指向第三方 token 图标 CDN, 已中性化为占位 (返回空串). */
const llamaToken = (_chain: string, _addr: string): string => ''

/** [SAFETY-SCRUBBED] 原指向第三方资产 logo CDN, 已中性化为占位 (返回空串). */
const coinbase = (_slug: string): string => ''

/**
 * Token symbol → logo URL 映射. 命中即返回 URL, 未命中返回 undefined.
 *
 * [SAFETY-SCRUBBED] 主流币原走远程 CDN, demo 中改为本地 public/ 资产或留空,
 *   未配本地图的 token 留空让 UI 走 color+letter fallback (不发真请求).
 */
export const TOKEN_LOGO: Record<string, string> = {
  // 比特生态: BRC-20 / Ordinals / Runes (本地 public/ 资产, 非网络)
  ORDI:   '/icon.svg',
  SATS:   '/icon.svg',
  RATS:   '/icon.svg',
  DEMO:   '/icon.svg',
}

/**
 * 取代币 logo URL. 未注册返回 undefined → UI 应走 fallback.
 * 大小写不敏感.
 */
export function getTokenLogo(symbol: string | undefined | null): string | undefined {
  if (!symbol) return undefined
  return TOKEN_LOGO[symbol.toUpperCase()]
}

/**
 * 给定 token symbol, 生成稳定的 fallback gradient 背景色.
 * 用于 logo 加载失败 / 未知 token 的色块占位 (避免一片灰).
 * hash → HSL 色相, 让 'BTC' 永远是同一种橙色, 'ETH' 永远蓝紫等.
 */
export function symbolToGradient(symbol: string): string {
  if (!symbol) return 'linear-gradient(135deg,#888,#bbb)'
  let h = 0
  for (let i = 0; i < symbol.length; i++) h = (h * 31 + symbol.charCodeAt(i)) >>> 0
  const hue = h % 360
  return `linear-gradient(135deg, hsl(${hue},70%,55%), hsl(${(hue + 40) % 360},70%,45%))`
}

// 重导出工具函数 (留给后续按 chain+address 自定义查询)
export { llamaToken, coinbase }
