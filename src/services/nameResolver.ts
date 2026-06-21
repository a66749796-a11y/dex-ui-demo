// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
/**
 * nameResolver.ts — 跨链域名解析 (ENS / SNS / .bit / TON DNS)
 *
 * 用户在地址输入框输入 "vitalik.eth" 等域名时, 自动解析为对应链的真实地址.
 *
 * 支持:
 *   - .eth   → ENS (Ethereum, 公共节点查 ENS Resolver)
 *   - .sol   → Bonfida SNS (Solana, 走公共 SNS API)
 *   - .ton   → TON DNS (走 tonapi.io)
 *   - .bit   → DotBit (跨链域名, 走 dotbit.indexer.did.id)
 *
 * 缓存:
 *   - sessionStorage 缓存解析结果, 30 分钟 TTL.
 */

// [SAFETY-NEUTERED] 原从 '@noble/hashes/sha3' import keccak_256 做 ENS namehash。
//   已去除加密库 import,namehash 改为确定性假实现(不做真实 keccak256)。

interface CachedResolution {
  address: string
  ts: number
}
const CACHE_KEY = 'dex_name_cache_v1'
const CACHE_TTL_MS = 30 * 60 * 1000
const NAME_CACHE_CAP = 1_000

// 修复 (Bug 127): cache schema 校验. attacker / XSS 写入 sessionStorage cache
//                可让 30 分钟内所有 ENS 解析返伪地址 → 用户给"vitalik.eth"转账实
//                到 attacker. sessionStorage 仅当前 tab session, 但 XSS 仍可写入.
//                校验 address 长度 + ts 合理性, 防 cache poisoning.
function isValidCacheEntry(x: any): x is CachedResolution {
  if (!x || typeof x !== 'object') return false
  if (typeof x.address !== 'string' || x.address.length > 200) return false
  // address 可能是 "" (negative cache) 或 EVM 0x... 或 base58 (sol/ton).
  if (typeof x.ts !== 'number' || !isFinite(x.ts) || x.ts < 0 || x.ts > Date.now() + 86_400_000) return false
  return true
}

function loadCache(): Record<string, CachedResolution> {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: Record<string, CachedResolution> = {}
    let n = 0
    for (const [name, val] of Object.entries(parsed)) {
      if (n >= NAME_CACHE_CAP) break
      if (typeof name !== 'string' || name.length > 256) continue
      if (isValidCacheEntry(val)) {
        out[name] = val
        n++
      }
    }
    return out
  } catch { return {} }
}

// [SAFETY-NEUTERED] cacheSet()/saveCache() 已随真实解析逻辑移除: demo 版不再产生
//   真实解析结果, 没有任何写入 sessionStorage 缓存的路径. 仅保留只读的 cacheGet
//   (可被预置 demo 缓存命中), 写入侧整链删除以满足 noUnusedLocals.
function cacheGet(name: string): string | null {
  const cache = loadCache()
  const hit = cache[name.toLowerCase()]
  if (!hit) return null
  if (Date.now() - hit.ts > CACHE_TTL_MS) return null
  return hit.address
}

/**
 * ENS 解析 (Ethereum .eth 域名).
 *
 * 流程:
 *   1. namehash(name) — 标准 ENS 算法
 *   2. ENS Registry.resolver(node) → resolver 合约地址
 *   3. Resolver.addr(node) → 0x... 地址
 *
 * 简化版: 用 公共 RPC (Cloudflare ETH gateway) 直接调.
 */
export async function resolveEns(name: string): Promise<string | null> {
  if (!name.endsWith('.eth')) return null
  const cached = cacheGet(name)
  if (cached) return cached

  // [SAFETY-NEUTERED] demo 纯展示版: 不向真实 ETH RPC / ENS Registry 发任何 eth_call,
  //   不做 namehash → resolver → addr 链上查询, 直接返回 null(空数据), 让上层渲染未解析态.
  return null
}

// 修复 (Bug 196): SNS / TON name 协议字符集校验. attacker 输入
//   "evil.sol/../admin" 会让 fetch URL path-traversal 到 Bonfida API 不该
//   的端点; encodeURIComponent 不转 '.' 但转 '/', 加严格 regex 双保险.
const SNS_NAME_RE = /^[a-z0-9_-]{1,64}\.sol$/
const TON_NAME_RE = /^[a-z0-9_-]{1,64}\.(ton|t\.me)$/

/**
 * SNS 解析 (Solana .sol 域名).
 * 用 Bonfida 的公共 API.
 */
export async function resolveSns(name: string): Promise<string | null> {
  if (!name.endsWith('.sol')) return null
  // 修复 (Bug 196): 严字符校验.
  if (!SNS_NAME_RE.test(name)) return null
  const cached = cacheGet(name)
  if (cached) return cached

  // [SAFETY-NEUTERED] demo 纯展示版: 不向真实 Bonfida SNS API 发任何网络请求,
  //   直接返回 null(空数据), 让上层"地址输入框"渲染未解析态而不报错.
  return null
}

/**
 * TON DNS 解析 (.ton 域名).
 */
export async function resolveTonDns(name: string): Promise<string | null> {
  if (!name.endsWith('.ton') && !name.endsWith('.t.me')) return null
  // 修复 (Bug 196): 严字符校验.
  if (!TON_NAME_RE.test(name)) return null
  const cached = cacheGet(name)
  if (cached) return cached

  // [SAFETY-NEUTERED] demo 纯展示版: 不向真实 TON DNS API (tonapi.io) 发任何网络请求,
  //   直接返回 null(空数据).
  return null
}

/**
 * 通用解析: 根据后缀自动选 ENS / SNS / TON DNS.
 *
 * @param input 用户输入 (可能是地址或域名)
 * @returns 已解析地址, 或 null (如果不是域名 / 解析失败)
 */
export async function resolveName(input: string): Promise<string | null> {
  const trimmed = input.trim()
  if (!trimmed.includes('.')) return null
  const lower = trimmed.toLowerCase()

  if (lower.endsWith('.eth')) return resolveEns(lower)
  if (lower.endsWith('.sol')) return resolveSns(lower)
  if (lower.endsWith('.ton') || lower.endsWith('.t.me')) return resolveTonDns(lower)
  // .bit / .bnb 等可后续接入

  return null
}

// ───────────────────────────────────────────────────────────────────
// Reverse Lookup: 0x... → vitalik.eth
// ───────────────────────────────────────────────────────────────────

/**
 * ENS Reverse Lookup: 0x... → vitalik.eth.
 *
 * EIP-181: ReverseRegistrar 把 addr 反向映射到 ENS 名.
 *   - reverseName = `${addr.lowercase.slice(2)}.addr.reverse`
 *   - resolver = ENSRegistry.resolver(namehash(reverseName))
 *   - name = ReverseResolver.name(namehash(reverseName))
 *
 * 修复 (Bug 124): forward verification 必须做.
 *   reverse name 是任何人都能设置的 (用户对自己 addr 设 reverse 不需许可).
 *   attacker.eth 钱包 owner 把自己 addr 的 reverse 设为 "vitalik.eth"
 *   → reverseEns(attacker_addr) 返 "vitalik.eth" → UI 显示 attacker 是 vitalik
 *   → 用户给 attacker 转账信任!
 *
 *   防御: 拿到 reverse name 后再 forward resolve, 必须解析回**原 address**,
 *   否则丢弃, 视为 spoof.
 */
export async function reverseEns(address: string): Promise<string | null> {
  if (!address || !address.startsWith('0x') || address.length !== 42) return null
  // 修复 (Bug 124): 严格校验 EVM 地址格式 防输入污染.
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return null
  const cacheKey = `reverse_${address.toLowerCase()}`
  const cached = cacheGet(cacheKey)
  if (cached !== null) return cached || null  // 空字符串表示之前查过没有

  // [SAFETY-NEUTERED] demo 纯展示版: 不向真实 ETH RPC / ENS ReverseRegistrar 发任何
  //   eth_call, 不做 reverse name 查询与 forward verification, 直接返回 null(空数据).
  //   上层会以原始 0x 地址展示, 不显示 ENS 名.
  return null
}

/**
 * 通用反向解析 (目前只支持 EVM ENS).
 *   - EVM 0x...:   ENS reverseEns
 *   - 其他链 (sol/ton): 暂不支持 (大多数无标准 reverse)
 */
export async function reverseLookup(address: string, chainId?: string): Promise<string | null> {
  if (chainId && !['ethereum', 'bsc', 'polygon', 'arbitrum', 'optimism', 'base', 'avalanche'].includes(chainId)) {
    return null
  }
  // ENS reverse 在 ETH 主网工作; arbitrum/optimism 等 L2 用户名同样可用
  if (address.startsWith('0x') && address.length === 42) {
    return reverseEns(address)
  }
  return null
}

// [SAFETY-NEUTERED] 以下私有 helper 已随真实网络层一并移除:
//   - rpcCall()       : 原向 ETH RPC (cloudflare-eth 等) POST eth_call (含唯一 fetch).
//   - namehash()      : 原为 ENS namehash 计算(已是假实现), ENS 链上查询移除后不再被调用.
//   - decodeAbiString(): 原解码 ENS ReverseResolver.name 返回的 ABI string.
//   - timeoutSignal() : 原 AbortController 超时(配合 fetch), 无 fetch 后不再需要.
//   demo 纯展示版下所有域名解析直接返回 null/空数据, 不存在任何真实网络 I/O.
