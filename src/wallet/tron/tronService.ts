// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
/**
 * tronService.ts — TRON 链服务层 (已 neuter)
 *
 * 原本: sendTRX / sendTRC20 构造 + 签名 + 广播真实交易.
 * 现已改为纯展示: 发送类一律返回假 txid 不上链, 仅保留只读查询.
 */

import * as tronProxy from './tronProxy'

// FAKE: 明显假的广播结果 txid (绝不上链)
const DEMO_TX_ID = 'demo' + '0'.repeat(60)

// [SAFETY-SCRUBBED] mock-only: 原有真实 TRON 节点端点 (trongrid 等) 已移除, 不连任何真实网络.

// ===== 公开 API =====

/** 查询 TRX 余额 (返回 SUN, 1 TRX = 1e6 SUN). mock-only: 返回 0n, 不发真请求. */
export async function getBalance(_address: string): Promise<bigint> {
  // [SAFETY-SCRUBBED] demo 为 mock-only, 不连真实网络.
  return 0n
}

/** 查询 TRX 余额 (返回 TRX 字符串) */
export async function getBalanceTRX(address: string): Promise<string> {
  const sun = await getBalance(address)
  return (Number(sun) / 1e6).toFixed(6)
}

/** 发送 TRX */
export async function sendTRX(_toAddress: string, _amountSun: bigint): Promise<string> {
  // [SAFETY-NEUTERED] 不创建真实 tx, 不签名, 不广播 — 直接返回假 txid.
  return DEMO_TX_ID
}

// ===== TRC-20 (合约 token, USDT/USDC 等) =====

/**
 * TRC-20 余额查询.
 *
 * 调 wallet/triggerconstantcontract balanceOf(address).
 * @returns raw balance (without decimals)
 */
export async function getTrc20Balance(
  _contractAddress: string,
  _ownerAddress: string,
): Promise<bigint> {
  // [SAFETY-SCRUBBED] demo 为 mock-only, 不连真实网络.
  return 0n
}

/**
 * 查询 TRC-20 元信息 (decimals + symbol). mock-only: 返回默认值, 不发真请求.
 */
export async function getTrc20Meta(
  _contractAddress: string,
  _ownerAddress: string,
): Promise<{ decimals: number; symbol: string }> {
  // [SAFETY-SCRUBBED] demo 为 mock-only, 不连真实网络.
  return { decimals: 6, symbol: '' }
}

/**
 * 发送 TRC-20 token (USDT-TRC20 等).
 *
 * @param contractAddress 合约地址 (如 USDT TRC-20: TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t)
 * @param toAddress 收款地址 (Base58 T...)
 * @param amount 整数 raw amount (decimals 已应用, 调用方负责)
 */
export async function sendTRC20(
  _contractAddress: string,
  _toAddress: string,
  _amount: bigint,
): Promise<string> {
  // [SAFETY-NEUTERED] 不构造真实 tx, 不签名, 不广播 — 直接返回假 txid.
  return DEMO_TX_ID
}

// ===== =====

/** 查询交易状态. mock-only: 返回 null. */
export async function getTransaction(_txId: string): Promise<any> {
  // [SAFETY-SCRUBBED] demo 为 mock-only, 不连真实网络.
  return null
}

/** 确认交易. mock-only: 返回 false. */
export async function confirmTransaction(_txId: string, _timeoutMs = 30000): Promise<boolean> {
  // [SAFETY-SCRUBBED] demo 为 mock-only, 不连真实网络.
  return false
}

// 子账户切换 (m/44'/195'/{idx}'/0/0)
export function setActiveAccountIndex(accountIndex: number): Promise<{ address: string; pubkey: string; chainType: string }> {
  return tronProxy.call('setActiveAccountIndex', { accountIndex })
}

// 预查 sub-account 地址
export function deriveAccountAddress(accountIndex: number): Promise<{ address: string; pubkey: string }> {
  return tronProxy.call('deriveAccountAddress', { accountIndex })
}
