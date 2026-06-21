/**
 * 各链默认显示的 token 列表 (默认代币展示).
 *
 * 用途:
 *   - WalletTokenManagePage 的 "已添加币种" PRESET 兜底
 *   - BtcWalletPage 主网资产页同步显示 (即使 0 余额, 作为占位行)
 *
 * 设计原则: 所有 chain 的默认 token 统一在这里维护, 两个页面共享同一数据源,
 * 避免 "币种管理添加了但主网页看不到" 的感知不一致.
 *
 * kind 值说明:
 *   - brc20 : BTC 主网 BRC-20 (DEMO / SATS / ORDI …)
 *   - erc20 : EVM 系 (Ethereum / BSC / Polygon / Arbitrum / Optimism / Base)
 *   - spl   : Solana
 *   - trc20 : TRON
 *   - jetton: TON (预留)
 *   - cw20  : Cosmos (预留)
 */

export interface PresetToken {
  symbol: string
  name: string
  kind: 'brc20' | 'erc20' | 'spl' | 'trc20' | 'jetton' | 'cw20'
  color: string
  /** EVM/SOL/TRON 合约地址 (可选; BRC-20 不需要) */
  contract?: string
}

export const PRESET_TOKENS: Record<string, PresetToken[]> = {
  // BTC 主网: 默认显示几个热门 BRC-20, 即使余额 0 也占位 (跟 通用做法)
  bitcoin: [
    { symbol: 'DEMO', name: 'DEMO', kind: 'brc20', color: '#F7931A' },
    { symbol: 'SATS', name: 'SATS', kind: 'brc20', color: '#FFB833' },
    { symbol: 'ORDI', name: 'ORDI', kind: 'brc20', color: '#FF6B00' },
    { symbol: 'RATS', name: 'RATS', kind: 'brc20', color: '#888888' },
  ],
  ethereum: [
    { symbol: 'USDT', name: 'Tether USD', kind: 'erc20', color: '#26A17B' },
    { symbol: 'USDC', name: 'USD Coin', kind: 'erc20', color: '#2775CA' },
    { symbol: 'DAI', name: 'Dai Stablecoin', kind: 'erc20', color: '#F4B731' },
    { symbol: 'WBTC', name: 'Wrapped BTC', kind: 'erc20', color: '#F09242' },
    { symbol: 'UNI', name: 'Uniswap', kind: 'erc20', color: '#FF007A' },
    { symbol: 'LINK', name: 'Chainlink', kind: 'erc20', color: '#2A5ADA' },
  ],
  bsc: [
    { symbol: 'USDT', name: 'Tether USD', kind: 'erc20', color: '#26A17B' },
    { symbol: 'USDC', name: 'USD Coin', kind: 'erc20', color: '#2775CA' },
    { symbol: 'BUSD', name: 'Binance USD', kind: 'erc20', color: '#F0B90B' },
  ],
  polygon: [
    { symbol: 'USDT', name: 'Tether USD', kind: 'erc20', color: '#26A17B' },
    { symbol: 'USDC', name: 'USD Coin', kind: 'erc20', color: '#2775CA' },
  ],
  arbitrum: [
    { symbol: 'USDT', name: 'Tether USD', kind: 'erc20', color: '#26A17B' },
    { symbol: 'USDC', name: 'USD Coin', kind: 'erc20', color: '#2775CA' },
    { symbol: 'ARB', name: 'Arbitrum', kind: 'erc20', color: '#28A0F0' },
  ],
  optimism: [
    { symbol: 'USDT', name: 'Tether USD', kind: 'erc20', color: '#26A17B' },
    { symbol: 'USDC', name: 'USD Coin', kind: 'erc20', color: '#2775CA' },
    { symbol: 'OP', name: 'Optimism', kind: 'erc20', color: '#FF0420' },
  ],
  solana: [
    { symbol: 'USDC', name: 'USD Coin', kind: 'spl', color: '#2775CA' },
    { symbol: 'USDT', name: 'Tether USD', kind: 'spl', color: '#26A17B' },
    { symbol: 'JUP', name: 'Jupiter', kind: 'spl', color: '#FFA500' },
    { symbol: 'BONK', name: 'Bonk', kind: 'spl', color: '#FF6B00' },
  ],
  tron: [
    { symbol: 'USDT', name: 'Tether USD', kind: 'trc20', color: '#26A17B' },
    { symbol: 'USDC', name: 'USD Coin', kind: 'trc20', color: '#2775CA' },
    { symbol: 'JST', name: 'JUST', kind: 'trc20', color: '#0AA5F0' },
  ],
}

/** 获取某链的 PRESET 列表 (无则返回空数组). */
export function getPresetTokens(chainId: string): PresetToken[] {
  return PRESET_TOKENS[chainId] || []
}
