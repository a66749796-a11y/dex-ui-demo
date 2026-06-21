/**
 * : DApp 注册表 + 频率统计
 * 参考主流交易所 设计: 按使用频率排序, 集中维护单一数据源
 *
 * 用途:
 *   - DiscoverPage (发现页): 横向 logo bar, 显示前 N 个常用 DApp
 *   - DappBrowserPage (/dapp): 完整列表 + 浏览器
 *   - 任何 DApp 入口跳转, 都应调用 recordDappClick(id) 记录频率
 */

export interface DappEntry {
  id: string
  name: string
  symbol: string
  category: string
  color: string  // CSS gradient (logo 加载失败时 fallback 用)
  url: string
  /** logo 图 URL (优先 DefiLlama icon CDN, 次选官方 logo). 加载失败时 UI 回退到 color+symbol 字母色块. */
  logo?: string
}

/**
 * dApp logo 策略.
 * [SAFETY-SCRUBBED] 原实现从第三方 favicon / 图标 CDN 拉真实 logo (会发真网络请求).
 *   本 demo 为 mock-only, logo 取数已中性化为占位: getDappLogo 一律返回 undefined,
 *   UI 走 fallback (color gradient + symbol 字母色块, 0 网络请求).
 */
const LLAMA = (_slug: string): string => '' // [SAFETY-SCRUBBED] 原指向真实图标 CDN, 已置空占位

/** 取 dApp logo URL: demo 中一律返回 undefined, 让 UI 走 color+symbol fallback (不发真请求). */
export function getDappLogo(_d: { logo?: string; url: string }): string | undefined {
  // [SAFETY-SCRUBBED] 不再向第三方 favicon 服务发请求.
  return undefined
}

// 默认顺序 = 用户没点击过时的兜底排序 (按 BTC 生态 → 主流 DEX/NFT)
export const DAPP_REGISTRY: DappEntry[] = [
  { id: 'unisat',     name: 'Unisat',      symbol: 'U', category: '钱包',     color: 'linear-gradient(135deg,#F7931A,#FFB446)', url: 'https://unisat.io',                                  logo: LLAMA('unisat-wallet') },
  { id: 'magiceden',  name: 'Magic Eden',  symbol: 'M', category: '铭文市场', color: 'linear-gradient(135deg,#a855f7,#ec4899)', url: 'https://magiceden.io/ordinals',                       logo: LLAMA('magic-eden') },
  { id: 'okx-mp',     name: 'OKX 市场',    symbol: 'O', category: 'NFT',     color: 'linear-gradient(135deg,#000,#404040)',    url: 'https://www.okx.com/web3/marketplace/ordinals',       logo: LLAMA('okx') },
  { id: 'mempool',    name: 'Mempool',     symbol: 'M', category: '浏览器',   color: 'linear-gradient(135deg,#1f6bff,#42c98b)', url: 'https://example.invalid',                            logo: '' /* [SAFETY-SCRUBBED] 原指向真实站点 favicon */ },
  { id: 'uniswap',    name: 'Uniswap',     symbol: 'U', category: 'DEX',     color: 'linear-gradient(135deg,#FF007A,#FF6BAA)', url: 'https://app.uniswap.org',                            logo: LLAMA('uniswap') },
  { id: 'opensea',    name: 'OpenSea',     symbol: 'O', category: 'NFT',     color: 'linear-gradient(135deg,#2081E2,#5AB8F5)', url: 'https://opensea.io',                                 logo: LLAMA('opensea') },
  { id: '1inch',      name: '1inch',       symbol: '1', category: 'DEX 聚合', color: 'linear-gradient(135deg,#1B314F,#2D5982)', url: 'https://app.1inch.io',                              logo: LLAMA('1inch') },
  { id: 'pancake',    name: 'PancakeSwap', symbol: 'P', category: 'DEX',     color: 'linear-gradient(135deg,#D1884F,#E8B27E)', url: 'https://pancakeswap.finance',                        logo: LLAMA('pancakeswap') },
  { id: 'aave',       name: 'Aave',        symbol: 'A', category: '借贷',     color: 'linear-gradient(135deg,#B6509E,#2EBAC6)', url: 'https://app.aave.com',                              logo: LLAMA('aave') },
  { id: 'lido',       name: 'Lido',        symbol: 'L', category: '质押',     color: 'linear-gradient(135deg,#00A3FF,#33B4FF)', url: 'https://lido.fi',                                   logo: LLAMA('lido') },
]

const FREQ_KEY = 'dapp_freq_v1'
// 修复 (Bug 211-212): freq 表 schema 校验 + cap, 防 attacker / 恶意 dApp 注
//   入巨大 id 撑爆 localStorage 让钱包关键写入失败.
const FREQ_ID_MAX_LEN = 64
const FREQ_TABLE_CAP = 200
const FREQ_VALUE_MAX = 1_000_000  // 单 id 计数上限, 防 overflow.

function loadFreq(): Record<string, number> {
  try {
    const raw = localStorage.getItem(FREQ_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: Record<string, number> = {}
    let n = 0
    for (const [k, v] of Object.entries(parsed)) {
      if (n >= FREQ_TABLE_CAP) break
      if (typeof k !== 'string' || k.length === 0 || k.length > FREQ_ID_MAX_LEN) continue
      const num = typeof v === 'number' ? v : 0
      if (!isFinite(num) || num < 0 || num > FREQ_VALUE_MAX) continue
      out[k] = num
      n++
    }
    return out
  } catch {
    return {}
  }
}

function saveFreq(f: Record<string, number>) {
  try { localStorage.setItem(FREQ_KEY, JSON.stringify(f)) } catch { /* quota or private mode */ }
}

/** 用户每次点击 DApp 调用 — 频率 +1 */
export function recordDappClick(id: string) {
  // 修复 (Bug 212): 入参校验. 仅接受 DAPP_REGISTRY 中已知的 id, 防 caller 传任意
  //   字符串撑爆 freq 表. 未知 id 静默 ignore.
  if (typeof id !== 'string' || id.length === 0 || id.length > FREQ_ID_MAX_LEN) return
  if (!DAPP_REGISTRY.some(d => d.id === id)) return
  const f = loadFreq()
  const cur = f[id] ?? 0
  if (cur >= FREQ_VALUE_MAX) return  // 已到上限, 跳过.
  f[id] = cur + 1
  saveFreq(f)
}

/**
 * 按频率降序返回 dapp 列表
 * 同频率/未点击时按 DAPP_REGISTRY 默认顺序
 */
export function getDappsByFrequency(): DappEntry[] {
  const f = loadFreq()
  const indexOf = (id: string) => DAPP_REGISTRY.findIndex(x => x.id === id)
  return [...DAPP_REGISTRY].sort((a, b) => {
    const diff = (f[b.id] || 0) - (f[a.id] || 0)
    if (diff !== 0) return diff
    return indexOf(a.id) - indexOf(b.id)
  })
}

/** 取前 N 个常用 DApp (默认 6 个, 适合发现页一屏看完) */
export function getTopDapps(n = 6): DappEntry[] {
  return getDappsByFrequency().slice(0, n)
}

/** 用户主动重置频率 (e.g., 设置 → 清空个性化) */
export function resetDappFrequency() {
  try { localStorage.removeItem(FREQ_KEY) } catch { /* noop */ }
}
