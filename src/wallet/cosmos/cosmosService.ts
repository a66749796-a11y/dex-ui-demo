// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
import * as cosmosProxy from './cosmosProxy'

/**
 * cosmosService.ts — Cosmos 链服务层 (已 neuter)
 *
 * 只读: getBalance / getAccount / getTransaction 走公共 LCD REST API.
 * 子账户派生走假桩 cosmosProxy, 不进行任何真实签名/广播.
 */

// [SAFETY-SCRUBBED] mock-only: 原有真实 Cosmos LCD REST 端点已移除, 不连任何真实网络.

/** 查询 ATOM 余额 (uatom, 1 ATOM = 1e6 uatom). mock-only: 返回 0n, 不发真请求. */
export async function getBalance(_address: string): Promise<bigint> {
  // [SAFETY-SCRUBBED] demo 为 mock-only, 不连真实网络.
  return 0n
}

/** 余额 (ATOM 字符串) */
export async function getBalanceATOM(address: string): Promise<string> {
  const uatom = await getBalance(address)
  return (Number(uatom) / 1e6).toFixed(6)
}

/** 查 account info (account_number + sequence). mock-only: 返回 null. */
export async function getAccount(_address: string): Promise<{ accountNumber: string; sequence: string } | null> {
  // [SAFETY-SCRUBBED] demo 为 mock-only, 不连真实网络.
  return null
}

/** 查交易. mock-only: 返回 null. */
export async function getTransaction(_hash: string): Promise<any> {
  // [SAFETY-SCRUBBED] demo 为 mock-only, 不连真实网络.
  return null
}

// : 子账户派生 (m/44'/118'/{idx}'/0/0)
export function setActiveAccountIndex(accountIndex: number): Promise<{ address: string; pubkey: string; chainType: string }> {
  return cosmosProxy.call('setActiveAccountIndex', { accountIndex })
}

export function deriveAccountAddress(accountIndex: number): Promise<{ address: string; pubkey: string }> {
  return cosmosProxy.call('deriveAccountAddress', { accountIndex })
}
