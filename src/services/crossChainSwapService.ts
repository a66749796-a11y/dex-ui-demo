/**
 * crossChainSwapService.ts — 跨链 swap 报价 + 执行 (纯展示 / DEMO 版).
 *
 * [DEMO] 此模块在展示版中已掐断所有真实网络 I/O:
 *   - 报价 / 状态查询类函数返回空 (null), 让页面渲染"无数据"占位.
 *   - 执行 / 广播类函数直接 throw, 绝不发起真实授权或链上交易.
 * 保留了导出签名与纯本地逻辑 (链 id 校验), 仅供 UI 渲染演示.
 *
 * 支持链 (内部 id 映射保留):
 *   ETH / BSC / Polygon / Arbitrum / Optimism / Base / Avalanche / Fantom
 */

export interface CrossChainSwapQuote {
  /** 唯一报价 ID (LiFi route id) */
  id: string
  /** 源链 chainId (EVM 数字) */
  fromChainId: number
  /** 目标链 chainId */
  toChainId: number
  /** 源 token */
  fromToken: { address: string; symbol: string; decimals: number }
  /** 目标 token */
  toToken: { address: string; symbol: string; decimals: number }
  /** 源金额 (人类可读) */
  fromAmount: string
  /** 预计目标金额 (人类可读) */
  toAmountEstimated: string
  /** 最小目标金额 (含滑点) */
  toAmountMin: string
  /** 跨链总耗时估计 (秒) */
  estimatedDurationSec: number
  /** 路径上的步骤数 (e.g. swap on Arb → Across bridge → swap on Polygon = 3 步) */
  stepCount: number
  /** 总 gas 估算 (USD) */
  gasUsd: number
  /** 桥/聚合器名 (e.g. "Stargate", "Across") */
  bridgeUsed?: string
  /** 调用合约 (用户授权 + 触发跨链的 to 地址) */
  contractAddress: string
  /** 完整 calldata */
  calldata: string
  /** native value (wei hex) */
  value: string
  /** 估算 gas limit */
  gasLimit?: number
  /** 是否需要先 ERC-20 approve */
  needApprove: boolean
  /** approve 的 spender (= contractAddress 通常) */
  approveSpender?: string
  /** raw LiFi route 数据 (后续 /status 查询用) */
  rawRoute?: any
}

/** 内部 chainId → LiFi 数字 chainId 映射 */
const CHAIN_ID_MAP: Record<string, number> = {
  ethereum:  1,
  bsc:       56,
  polygon:   137,
  arbitrum:  42161,
  optimism:  10,
  base:      8453,
  avalanche: 43114,
  fantom:    250,
}

/**
 * 获取跨链 swap 报价.
 *
 * @param params 请求参数
 *   - fromChain: 源链 id (e.g. 'arbitrum')
 *   - toChain: 目标链 id (e.g. 'polygon')
 *   - fromToken: 源 token 合约 (native = 0xeeee...eeee per LiFi 约定)
 *   - toToken: 目标 token 合约
 *   - fromAmount: 源金额 (raw, 含 decimals)
 *   - fromAddress: 用户地址 (作为 sender + receiver)
 *   - slippage: 滑点容忍 (默认 0.005 = 0.5%)
 */
export async function getCrossChainQuote(params: {
  fromChain: string
  toChain: string
  fromToken: string
  toToken: string
  fromAmount: string  // raw bigint string
  fromAddress: string
  toAddress?: string  // 可选, 默认 fromAddress
  slippage?: number
}): Promise<CrossChainSwapQuote | null> {
  const fromChainId = CHAIN_ID_MAP[params.fromChain]
  const toChainId = CHAIN_ID_MAP[params.toChain]
  if (!fromChainId || !toChainId) return null

  // [DEMO] 纯展示版: 不向真实 LiFi 跨链聚合器发请求, 返回空报价让页面渲染"无可用路径".
  return null
}

/**
 * 执行跨链 swap (调 LiFi 给的 contractAddress + calldata).
 *
 * 流程:
 *   1. 如果 needApprove, 先 approve(approveSpender, fromAmount)
 *   2. 调 sendContractCall(contractAddress, calldata, value, gasLimit)
 *   3. 返回 txHash; 用户可用 trackCrossChainStatus(txHash) 跟踪
 */
export async function executeCrossChainSwap(
  _quote: CrossChainSwapQuote,
  _internalFromChainId: string,  // 'arbitrum' / 'polygon' 等
): Promise<{ txHash: string; explorerUrl: string }> {
  // [DEMO] 纯展示版: 绝不真正执行跨链 swap (无授权 / 无广播 / 无网络 I/O).
  throw new Error('[DEMO] cross-chain swap disabled in demo build')
}

/**
 * 跨链状态查询 (源链确认 / 桥处理 / 目标链到账).
 *
 * @param txHash 源链 tx hash
 * @returns 'PENDING' | 'DONE' | 'FAILED' | null
 */
export async function trackCrossChainStatus(
  _txHash: string,
  fromChain: string,
  toChain: string,
): Promise<{ status: 'PENDING' | 'DONE' | 'FAILED'; substatus?: string; toTxHash?: string } | null> {
  const fromChainId = CHAIN_ID_MAP[fromChain]
  const toChainId = CHAIN_ID_MAP[toChain]
  if (!fromChainId || !toChainId) return null

  // [DEMO] 纯展示版: 不向真实 LiFi 查跨链状态, 返回 null 让上层显示"未知/无状态".
  return null
}
