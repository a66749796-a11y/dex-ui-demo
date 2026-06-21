// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
import * as tonProxy from './tonProxy'

/**
 * tonService.ts — TON 链服务层 (已 neuter)
 *
 * 只读: getBalance / getJettons / getTransaction 走公共 API.
 * 写操作 (sendJetton) 不构造 BOC、不签名、不广播.
 * 子账户派生走假桩 tonProxy.
 */

// [SAFETY-SCRUBBED] mock-only: 原有真实 TON 公共 API 端点已移除, 不连任何真实网络.

/** 查余额 (nanotons, 1 TON = 1e9 nanotons). mock-only: 返回 0n, 不发真请求. */
export async function getBalance(_address: string): Promise<bigint> {
  // [SAFETY-SCRUBBED] demo 为 mock-only, 不连真实网络.
  return 0n
}

/** 余额 (TON 字符串) */
export async function getBalanceTON(address: string): Promise<string> {
  const nano = await getBalance(address)
  return (Number(nano) / 1e9).toFixed(9)
}

// ===== Jetton (TON 上的 token, USDT-TON / NOT 等) =====

export interface JettonBalance {
  jettonAddress: string  // jetton master contract
  symbol: string
  name: string
  decimals: number
  balance: bigint        // raw amount
  imageUrl?: string
  usdValue?: number
}

/**
 * 查询账户持有的所有 Jetton (TON 上的 fungible token). mock-only: 返回空数组, 不发真请求.
 */
export async function getJettons(_address: string): Promise<JettonBalance[]> {
  // [SAFETY-SCRUBBED] demo 为 mock-only, 不连真实 TON API.
  return []
}

/**
 * Jetton 单 token 余额 (人类可读字符串).
 */
export async function getJettonBalance(
  ownerAddress: string,
  jettonMasterAddress: string,
): Promise<string> {
  const jettons = await getJettons(ownerAddress)
  const found = jettons.find(j => j.jettonAddress === jettonMasterAddress)
  if (!found) return '0'
  return (Number(found.balance) / (10 ** found.decimals)).toString()
}

/**
 * 发送 Jetton (TON 上的 token).
 *
 * TODO: 完整实现需要构造 BOC (Bag of Cells), 包括:
 *   1. 用 jettonMaster + owner 推导 owner 的 jetton wallet 地址 (StateInit hash)
 *   2. 构造 internal_message 调用 jetton wallet 的 transfer (op=0x0f8a7ea5)
 *   3. payload: query_id + amount + destination + response_destination + custom_payload + forward_ton_amount + forward_payload
 *   4. 包装为 ext_in_message + 用 v3R2 / v4R2 wallet 签名
 *
 * 当前版本: 抛"暂不支持". 用户可点击"在 TON DApp 中转账"跳转到 ston.fi 等.
 */
export async function sendJetton(
  _jettonMasterAddress: string,
  _toAddress: string,
  _amount: string,
): Promise<string> {
  // [SAFETY-NEUTERED] 不构造 BOC, 不签名, 不广播 — 直接返回假 txid.
  return 'demo' + '0'.repeat(60)
}

/** 查交易. mock-only: 返回 null. */
export async function getTransaction(_hash: string): Promise<any> {
  // [SAFETY-SCRUBBED] demo 为 mock-only, 不连真实网络.
  return null
}

// : 子账户派生 (TON m/44'/607'/{idx}')
export function setActiveAccountIndex(accountIndex: number): Promise<{ address: string; pubkey: string; chainType: string }> {
  return tonProxy.call('setActiveAccountIndex', { accountIndex })
}

export function deriveAccountAddress(accountIndex: number): Promise<{ address: string; pubkey: string }> {
  return tonProxy.call('deriveAccountAddress', { accountIndex })
}
