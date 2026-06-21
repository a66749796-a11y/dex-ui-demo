/**
 * securityScanner.ts — 链上安全扫描 (2026 钱包标配, 类 Blockaid/GoPlus).
 *
 * [DEMO] 纯展示版: 不连接任何真实安全 API, 扫描函数返回空结果 (null).
 *        原本对接第三方安全数据源的网络请求已全部移除, 仅保留本地校验/缓存校验逻辑。
 *
 * 用例:
 *   - 用户添加自定义代币 → 扫合约 (honeypot/owner_change/black_list 等)
 *   - dapp 请求 sendTransaction 给某地址 → 扫地址 (phishing/scam/blocklist)
 *   - 用户输入地址转账 → 扫地址
 *
 * 缓存: sessionStorage 本地校验逻辑保留 (demo 下不写入).
 */

interface CachedScan {
  data: any
  ts: number
  risk: 'safe' | 'warning' | 'dangerous'  // 修复 (Bug 134): 顶层冗余 risk 防 cache poisoning.
}
// 修复 (Bug 134): 安全扫描结果分级 cache.
//  - dangerous/warning: 30 分钟 (用户看完警告就长 cache, 反正显示警告也无害)
//  - safe: 5 分钟 (新加黑名单/钓鱼报告及时刷新, 防过期 safe 状态被信任)
const CACHE_TTL_DANGEROUS_MS = 30 * 60 * 1000
const CACHE_TTL_SAFE_MS = 5 * 60 * 1000

function cacheKey(prefix: string, chain: string, addr: string): string {
  return `gp_${prefix}_${chain}_${addr.toLowerCase()}`
}

// 修复 (Bug 134): cache schema 严格校验. attacker / XSS 写入伪 cache
//                {"data":{"risk":"safe"}} 让 UI 跳过钓鱼/制裁警告 → 用户被盗.
//                顶层 risk 字段必须跟 data.risk 一致, 否则视为伪造.
function isValidCachedScan(x: any): x is CachedScan {
  if (!x || typeof x !== 'object') return false
  if (typeof x.ts !== 'number' || !isFinite(x.ts) || x.ts < 0 || x.ts > Date.now() + 86_400_000) return false
  if (x.risk !== 'safe' && x.risk !== 'warning' && x.risk !== 'dangerous') return false
  if (!x.data || typeof x.data !== 'object') return false
  if (x.data.risk !== x.risk) return false  // 顶层 risk 必须跟 data.risk 一致.
  if (!Array.isArray(x.data.warnings)) return false
  return true
}

function cacheGet(key: string): any | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const c = JSON.parse(raw)
    if (!isValidCachedScan(c)) return null
    const ttl = c.risk === 'safe' ? CACHE_TTL_SAFE_MS : CACHE_TTL_DANGEROUS_MS
    if (Date.now() - c.ts > ttl) return null
    return c.data
  } catch { return null }
}

/** GoPlus chain id mapping (与 EVM chainId 一致, 部分非 EVM 链有特殊 ID) */
const GOPLUS_CHAIN_IDS: Record<string, string> = {
  ethereum:  '1',
  bsc:       '56',
  polygon:   '137',
  arbitrum:  '42161',
  optimism:  '10',
  base:      '8453',
  avalanche: '43114',
  solana:    'solana',  // GoPlus solana 用 'solana' 字符串
  tron:      'tron',
}

export interface TokenSecurityResult {
  /** 是否是蜜罐 (买进卖不出) */
  isHoneypot: boolean
  /** 持有者数 */
  holders?: number
  /** owner 是否能改余额 (高危) */
  ownerChangeBalance: boolean
  /** 是否在黑名单 */
  inBlacklist: boolean
  /** 综合风险 */
  risk: 'safe' | 'warning' | 'dangerous'
  /** 风险描述 */
  warnings: string[]
  /** 原始数据 */
  raw?: any
}

export async function scanTokenSecurity(
  chainId: string,
  contractAddress: string,
): Promise<TokenSecurityResult | null> {
  const gpChain = GOPLUS_CHAIN_IDS[chainId]
  if (!gpChain) return null
  if (!contractAddress) return null
  // 修复 (Bug 136): contractAddress 必须是合法字符 (无 / ? & 等让 URL 注入).
  //                EVM: 0x[a-fA-F0-9]{40}; Solana/TRON: base58 10-50 chars.
  if (!/^[0-9a-zA-Z]+$/.test(contractAddress) || contractAddress.length > 100) return null

  const key = cacheKey('token', gpChain, contractAddress)
  const cached = cacheGet(key)
  if (cached) return cached

  // [DEMO] 纯展示版: 已移除对真实安全 API 的网络请求, 返回空结果 (null),
  //        让上层页面按"无扫描数据"渲染而不报错。
  return null
}

export interface AddressSecurityResult {
  /** 综合风险 */
  risk: 'safe' | 'warning' | 'dangerous'
  /** 风险描述 */
  warnings: string[]
  /** 是否合约 */
  isContract?: boolean
  /** 原始数据 */
  raw?: any
}

/**
 * 扫地址 (用于 sendTransaction 接收方风险检测).
 */
export async function scanAddressSecurity(
  chainId: string,
  address: string,
): Promise<AddressSecurityResult | null> {
  const gpChain = GOPLUS_CHAIN_IDS[chainId]
  if (!gpChain) return null
  if (!address) return null
  // 修复 (Bug 136): address 必须是合法字符. URL 注入到 GoPlus API 不影响后端,
  //                但畸形输入让 cache key 不一致, 还可能导致 false negative.
  if (!/^[0-9a-zA-Z]+$/.test(address) || address.length < 14 || address.length > 100) return null

  const key = cacheKey('addr', gpChain, address)
  const cached = cacheGet(key)
  if (cached) return cached

  // [DEMO] 纯展示版: 已移除对真实安全 API 的网络请求, 返回空结果 (null),
  //        让上层页面按"无扫描数据"渲染而不报错。
  return null
}
