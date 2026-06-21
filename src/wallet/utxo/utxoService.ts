import * as utxoProxy from './utxoProxy'

/**
 * utxoService.ts — DOGE / LTC 余额查询服务 (mock-only demo)
 *
 * [SAFETY-SCRUBBED] 原使用公共区块浏览器 API 查余额; 本 demo 为 mock-only,
 * 不连任何真实网络, getBalance 直接返回 '0'.
 */

interface ChainEndpoint {
  getBalance: (address: string) => Promise<string>
}

// mock-only: 不连任何真实区块浏览器 API, 所有链余额返回 '0'. // [SAFETY-SCRUBBED]
const ENDPOINTS: Record<string, ChainEndpoint> = {
  dogecoin: {
    async getBalance(_address: string): Promise<string> {
      return '0'
    },
  },
  litecoin: {
    async getBalance(_address: string): Promise<string> {
      return '0'
    },
  },
}

/** 查余额 (返回主币字符串). mock-only: 始终返回 '0', 不发真请求. */
export async function getBalance(chainId: string, address: string): Promise<string> {
  const endpoint = ENDPOINTS[chainId]
  if (!endpoint) {
    console.warn(`[utxo] 未知链 ${chainId}`)
    return '0'
  }
  try {
    return await endpoint.getBalance(address)
  } catch (e) {
    console.warn(`[utxo] ${chainId} getBalance failed:`, e)
    return '0'
  }
}

// : 子账户派生 (m/44'/{coinType}'/{idx}'/0/0)
export function setActiveAccountIndex(chainId: string, accountIndex: number): Promise<{ address: string; pubkey: string; chainId: string }> {
  return utxoProxy.call('setActiveAccountIndex', { chainId, accountIndex })
}

export function deriveAccountAddress(chainId: string, accountIndex: number): Promise<{ address: string; pubkey: string }> {
  return utxoProxy.call('deriveAccountAddress', { chainId, accountIndex })
}
