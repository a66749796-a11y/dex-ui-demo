/**
 * dexAggregator.ts — 链感知的 DEX 报价聚合.
 *
 * 各链最佳路径:
 *   - BTC (UTXO):       dex 通道合约 AMM (本地 dex backend 已有)
 *   - EVM (ETH/BSC/...): 1inch v6 API (公共, 无需 API Key)
 *   - Solana:            Jupiter v6 API (公共, 无需 API Key)
 *
 * 注意:
 *   - 仅做"询价 (quote)" + 构造可签 tx; 真实签名 + 广播仍走钱包 worker.
 *   - 1inch 公共节点速率限: ~10 req/s; 大用户应自建 API key (passphrase 模式).
 *   - Jupiter 公共节点 (quote-api.jup.ag) 限速更宽松, 但响应时间稍长.
 *   - 所有 amount 输入用 raw integer (decimals 已应用) 字符串.
 */

// ───────────────────────────────────────────────────────────────────
// EVM · 1inch v6
// ───────────────────────────────────────────────────────────────────

// [SAFETY-SCRUBBED] 真实 1inch v6 API endpoint 及外部请求脚手架 (timeoutSignal/AbortController)
//                    已整体移除 (mock-only demo, 不连真实 DEX). 仅保留本地校验 + 缓存读取逻辑.

// 修复 (Bug 129): sessionStorage cache schema 校验.
//                attacker / XSS 写入伪 token list (symbol="USDT", contract=0xATTACKER)
//                让用户 swap 实际转给 attacker.
//                所有缓存读出的 token 必须经此函数校验.
function isValidAggregatorToken(t: any): t is AggregatorToken {
  if (!t || typeof t !== 'object') return false
  if (typeof t.symbol !== 'string' || t.symbol.length === 0 || t.symbol.length > 32) return false
  if (typeof t.name !== 'string' || t.name.length > 128) return false
  if (typeof t.decimals !== 'number' || !isFinite(t.decimals) || t.decimals < 0 || t.decimals > 30) return false
  if (typeof t.contractAddress !== 'string' || t.contractAddress.length === 0 || t.contractAddress.length > 100) return false
  return true
}

// 修复 (Bug 191): swap 入参校验. 这些函数把 amount/address 直接拼 URL 调外部
//                aggregator API. 非法值会让 1inch/Jupiter 返意外 calldata,
//                用户签了会丢币. 校验 = 第一道防线.
const EVM_ADDR_RE = /^0x[0-9a-fA-F]{40}$/
const EVM_NATIVE_PSEUDO = '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'  // 1inch 的原生币占位.
function isValidEvmAddress(a: any): boolean {
  if (typeof a !== 'string') return false
  // 容许 1inch 的原生币占位地址 (全 e).
  if (a.toLowerCase() === EVM_NATIVE_PSEUDO) return true
  return EVM_ADDR_RE.test(a)
}
// SPL mint 是 base58 32-44 字符.
const SOL_MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
function isValidSolMint(a: any): boolean {
  return typeof a === 'string' && SOL_MINT_RE.test(a)
}
// raw amount 字符串: 仅 0-9, 1-78 位 (覆盖 uint256 max ~78 digits).
const RAW_AMOUNT_RE = /^[0-9]{1,78}$/
function isValidRawAmount(a: any): boolean {
  if (typeof a !== 'string' || !RAW_AMOUNT_RE.test(a)) return false
  // 拒绝纯零 (会让 aggregator 报错或返 NaN amount).
  return !/^0+$/.test(a)
}

export interface AggregatorToken {
  symbol: string
  name: string
  decimals: number
  contractAddress: string  // ERC-20 / SPL token mint
  logoURI?: string
}

/**
 * 1inch 支持的 token list (按链).
 * 返回 1inch 在该链上接受的所有 swappable tokens.
 *
 * 缓存到 sessionStorage 避免每次重拉.
 */
export async function oneInchTokenList(chainId: number): Promise<AggregatorToken[]> {
  // 修复 (Bug 130): chainId 必须是合法 1inch chain id (整数, 1-2147483647).
  if (typeof chainId !== 'number' || !Number.isInteger(chainId) || chainId <= 0 || chainId > 2147483647) {
    return []
  }
  const cacheKey = `1inch_tokens_${chainId}`
  const cached = sessionStorage.getItem(cacheKey)
  if (cached) {
    try {
      const parsed = JSON.parse(cached)
      // 修复 (Bug 129): cache schema 校验 防 attacker 注入伪 token (symbol=USDT, contract=ATTACKER).
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(isValidAggregatorToken)
        if (valid.length > 0) return valid
      }
    } catch { /* fallthrough */ }
  }
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 1inch API 请求, 返回空 token list.
  //   (原 fetch + response 解析 + sessionStorage 写入逻辑已删除.)
  return []
}

export interface OneInchQuote {
  /** raw output amount (decimals 已应用) */
  toAmount: string
  /** estimated gas (gas units, not wei) */
  estimatedGas: number
  /** route description (聚合的协议路径) */
  protocols?: any[]
  /** 1inch 平均聚合时间 (ms), debug 用 */
  apiTimeMs?: number
}

/**
 * 1inch quote (链上报价, 不签名).
 *
 * @param chainId EVM chain id (1 = ETH, 56 = BSC, 137 = Polygon, ...)
 * @param fromTokenAddress  ERC-20 合约 (原生币用 0xeeee...eeee)
 * @param toTokenAddress    ERC-20 合约 (原生币用 0xeeee...eeee)
 * @param amount            raw input amount (decimals 已应用) 字符串
 */
export async function oneInchQuote(
  chainId: number,
  fromTokenAddress: string,
  toTokenAddress: string,
  amount: string,
): Promise<OneInchQuote> {
  // 修复 (Bug 191): chainId / token address / amount 严校验.
  if (typeof chainId !== 'number' || !Number.isInteger(chainId) || chainId <= 0 || chainId > 2147483647) {
    throw new Error(`invalid chainId: ${chainId}`)
  }
  if (!isValidEvmAddress(fromTokenAddress)) throw new Error(`invalid fromTokenAddress: ${fromTokenAddress}`)
  if (!isValidEvmAddress(toTokenAddress)) throw new Error(`invalid toTokenAddress: ${toTokenAddress}`)
  if (fromTokenAddress.toLowerCase() === toTokenAddress.toLowerCase()) {
    throw new Error('from/to token 不能相同')
  }
  if (!isValidRawAmount(amount)) throw new Error(`invalid amount: ${amount}`)
  // [SAFETY-SCRUBBED] mock-only demo: 绝不向真实 1inch 询价 (原 fetch + 解析逻辑已删除).
  throw new Error('[demo] 1inch quote disabled (mock-only build)')
}

export interface OneInchSwapTx {
  /** raw 交易数据, 直接 send 给 RPC */
  to: string
  data: string
  value: string  // hex with 0x
  gas: number
  gasPrice: string
  /** 实际拿到的 toAmount (decimals 已应用) */
  toAmount: string
}

/**
 * 1inch swap transaction (含 calldata, 待用户签名).
 *
 * @param fromAddress 用户钱包地址
 * @param slippage 0~50 (百分比)
 */
export async function oneInchBuildSwapTx(
  chainId: number,
  fromTokenAddress: string,
  toTokenAddress: string,
  amount: string,
  fromAddress: string,
  slippage: number = 1,
): Promise<OneInchSwapTx> {
  // 修复 (Bug 191): swap = 真正花钱, 入参全校验.
  if (typeof chainId !== 'number' || !Number.isInteger(chainId) || chainId <= 0 || chainId > 2147483647) {
    throw new Error(`invalid chainId: ${chainId}`)
  }
  if (!isValidEvmAddress(fromTokenAddress)) throw new Error(`invalid fromTokenAddress: ${fromTokenAddress}`)
  if (!isValidEvmAddress(toTokenAddress)) throw new Error(`invalid toTokenAddress: ${toTokenAddress}`)
  if (fromTokenAddress.toLowerCase() === toTokenAddress.toLowerCase()) {
    throw new Error('from/to token 不能相同')
  }
  if (!isValidRawAmount(amount)) throw new Error(`invalid amount: ${amount}`)
  if (!isValidEvmAddress(fromAddress) || fromAddress.toLowerCase() === EVM_NATIVE_PSEUDO) {
    throw new Error(`invalid fromAddress: ${fromAddress}`)
  }
  // 修复 (Bug 192): slippage clamp. 1inch v6 接受 0.01-50, 但若 caller
  //   传 99.99% / NaN, 用户损失放大. 这里 hard cap 50% (1inch 上限) + 防 NaN.
  if (typeof slippage !== 'number' || !isFinite(slippage) || slippage < 0 || slippage > 50) {
    throw new Error(`invalid slippage (must be 0-50): ${slippage}`)
  }
  // [SAFETY-SCRUBBED] mock-only demo: 绝不构造真实 1inch swap 交易 (原 fetch + 解析逻辑已删除).
  throw new Error('[demo] 1inch swap disabled (mock-only build)')
}

// ───────────────────────────────────────────────────────────────────
// Solana · Jupiter v6
// ───────────────────────────────────────────────────────────────────

// [SAFETY-SCRUBBED] 真实 Jupiter v6 API endpoint + token list URL 已整体移除 (mock-only demo).

/**
 * Jupiter verified token list (Solana 链).
 * 缓存到 sessionStorage.
 */
export async function jupiterTokenList(): Promise<AggregatorToken[]> {
  const cacheKey = 'jupiter_tokens'
  const cached = sessionStorage.getItem(cacheKey)
  if (cached) {
    try {
      // 修复 (Bug 129): 同 1inch — schema 校验防 cache poisoning.
      const parsed = JSON.parse(cached)
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(isValidAggregatorToken)
        if (valid.length > 0) return valid
      }
    } catch { /* fallthrough */ }
  }
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 Jupiter token list 请求, 返回空.
  //   (原 fetch + response 解析 + sessionStorage 写入逻辑已删除.)
  return []
}

export interface JupiterQuote {
  /** raw output amount */
  outAmount: string
  /** 滑点损失 (基点, 1bps=0.01%) */
  slippageBps: number
  /** 价格影响 (%) */
  priceImpactPct: string
  /** raw quote object (传给 swap endpoint) */
  rawQuote: any
}

/**
 * Jupiter quote.
 *
 * @param inputMint  SPL token mint (SOL: So11111111111111111111111111111111111111112)
 * @param outputMint SPL token mint
 * @param amount     raw amount (lamports / token raw units)
 * @param slippageBps 滑点 basis points (50 = 0.5%)
 */
export async function jupiterQuote(
  inputMint: string,
  outputMint: string,
  amount: string,
  slippageBps: number = 50,
): Promise<JupiterQuote> {
  // 修复 (Bug 191): mint / amount / slippage 严校验.
  if (!isValidSolMint(inputMint)) throw new Error(`invalid inputMint: ${inputMint}`)
  if (!isValidSolMint(outputMint)) throw new Error(`invalid outputMint: ${outputMint}`)
  if (inputMint === outputMint) throw new Error('inputMint/outputMint 不能相同')
  if (!isValidRawAmount(amount)) throw new Error(`invalid amount: ${amount}`)
  // 修复 (Bug 192): slippageBps 上限 5000 (50%). Jupiter 接受 0-10000, 但 50%
  //   以上的滑点 = 抢跑机器人收割. 我们硬卡到 50%.
  if (typeof slippageBps !== 'number' || !Number.isInteger(slippageBps) || slippageBps < 0 || slippageBps > 5000) {
    throw new Error(`invalid slippageBps (must be 0-5000): ${slippageBps}`)
  }
  // [SAFETY-SCRUBBED] mock-only demo: 绝不向真实 Jupiter 询价 (原 fetch + 解析逻辑已删除).
  throw new Error('[demo] jupiter quote disabled (mock-only build)')
}

export interface JupiterSwapTx {
  /** base64 编码的 versioned transaction (待签名) */
  swapTransaction: string
  lastValidBlockHeight: number
}

/**
 * Jupiter swap (构造 versioned tx, base64).
 * 用户签名后用 sendRawTransaction 广播.
 */
export async function jupiterBuildSwapTx(
  rawQuote: any,
  userPublicKey: string,
): Promise<JupiterSwapTx> {
  // 修复 (Bug 191): userPublicKey 校验 + rawQuote 基本 shape 校验.
  if (!isValidSolMint(userPublicKey)) throw new Error(`invalid userPublicKey: ${userPublicKey}`)
  if (!rawQuote || typeof rawQuote !== 'object' || Array.isArray(rawQuote)) {
    throw new Error('invalid rawQuote: 必须是 jupiterQuote 返回的 quoteResponse object')
  }
  // [SAFETY-SCRUBBED] mock-only demo: 绝不构造/广播真实 Jupiter swap 交易 (原 POST fetch + 解析逻辑已删除).
  throw new Error('[demo] jupiter swap disabled (mock-only build)')
}

// ───────────────────────────────────────────────────────────────────
// 通用入口 — 链感知, 自动路由到对应 aggregator
// ───────────────────────────────────────────────────────────────────

export type AggregatorKind = '1inch' | 'jupiter' | 'dex-amm' | 'unsupported'

/**
 * 根据链类型判断该用哪个 aggregator.
 * @param chainId 内部 chain ID (e.g. 'bitcoin', 'ethereum', 'solana', ...)
 */
export function selectAggregator(chainId: string): AggregatorKind {
  if (chainId === 'bitcoin') return 'dex-amm'
  if (chainId === 'solana') return 'jupiter'
  // EVM 系
  if ([
    'ethereum', 'bsc', 'polygon', 'arbitrum', 'optimism', 'avalanche', 'base',
    'fantom', 'gnosis', 'klaytn', 'aurora', 'zksync',
  ].includes(chainId)) return '1inch'
  return 'unsupported'
}

/** 1inch 支持的 EVM chain id mapping (内部 chain id → 1inch chain id) */
export const ONEINCH_CHAIN_IDS: Record<string, number> = {
  ethereum: 1,
  bsc: 56,
  polygon: 137,
  arbitrum: 42161,
  optimism: 10,
  avalanche: 43114,
  base: 8453,
  fantom: 250,
  gnosis: 100,
  klaytn: 8217,
  aurora: 1313161554,
  zksync: 324,
}
