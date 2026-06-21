// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
/**
 * evmService.ts — EVM 钱包公开 API (已 neuter)
 *
 * 原本: 操作全部 await evmProxy (真实签名/派生), 并通过 eth_sendRawTransaction 真实广播.
 * 现已改为纯展示: 签名走假桩 proxy, 发送/广播一律返回假 txid 不上链, 仅保留只读查询.
 */

// FAKE: 明显假的广播结果 txid (绝不上链)
const DEMO_TX_HASH = 'demo' + '0'.repeat(60)

import * as proxy from './evmProxy'
import type { EvmSessionMeta, EvmEncryptedBlob } from './evmProxy'
import { DEFAULT_CHAINS } from '../../config/chains'
//  (F3): EVM 签名/广播 审计
import * as audit from '../../services/auditLog'
// P0.7: 通用多钱包 blob 存储 (v2 list).
import { createMultiBlobStorage } from '../multiBlobStorage'

export type { EvmSessionMeta, EvmEncryptedBlob }

// ---- 加密 blob 持久化 (v1 单 slot + v2 list) ----
const BLOB_KEY = 'dex_evm_blob'
const META_KEY = 'dex_evm_meta'
const V2_LIST_KEY = 'dex_evm_wallets_v2'

const blobStorage = createMultiBlobStorage<EvmEncryptedBlob>({
  blobKey: BLOB_KEY,
  v2ListKey: V2_LIST_KEY,
})

function saveBlob(blob: EvmEncryptedBlob): void { blobStorage.saveBlob(blob) }
function loadBlob(): EvmEncryptedBlob | null { return blobStorage.loadBlob() }
function removeBlob(): void { blobStorage.removeBlob() }

// ---- Session meta (主线程同步可读) ----
function saveMeta(meta: EvmSessionMeta): void {
  try { sessionStorage.setItem(META_KEY, JSON.stringify(meta)) } catch {}
}

export function getMeta(): EvmSessionMeta | null {
  try {
    const raw = sessionStorage.getItem(META_KEY)
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}

function clearMeta(): void {
  try { sessionStorage.removeItem(META_KEY) } catch {}
}

// ---- 公开 API ----

export function hasSavedWallet(): boolean {
  return loadBlob() !== null
}

export function isUnlocked(): boolean {
  return getMeta() !== null
}

export function getAddress(): string {
  const m = getMeta()
  return m?.address ?? ''
}

/**
 * 从同一助记词创建 EVM 钱包 (和 BTC 钱包共享助记词, 不同派生路径)
 */
export async function createFromMnemonic(
  mnemonic: string,
  password: string,
): Promise<EvmSessionMeta> {
  const res = await proxy.createFromMnemonic(mnemonic, password)
  saveBlob(res.encryptedBlob)
  saveMeta(res.meta)
  return res.meta
}

/**
 * 从裸 EVM 私钥 (64-char hex) 创建 single-key 小钱包.
 * 自动 saveBlob + saveMeta, 之后 unlock / exportPrivateKey 都走 blob.
 */
export async function createFromPrivateKey(
  privateKeyHex: string,
  password: string,
): Promise<EvmSessionMeta> {
  const res = await proxy.createFromPrivateKey(privateKeyHex, password)
  saveBlob(res.encryptedBlob)
  saveMeta(res.meta)
  return res.meta
}

/** 用密码解锁已持久化的 EVM 钱包 */
export async function unlock(password: string): Promise<EvmSessionMeta> {
  const blob = loadBlob()
  if (!blob) throw new Error('未找到已保存的 EVM 钱包')
  const meta = await proxy.unlock(blob, password)
  saveMeta(meta)
  return meta
}

export async function lock(): Promise<void> {
  // 修复 (Bug 46): 必须先同步清 meta, 再 await worker lock.
  //                原顺序 (先 await worker, 再 clearMeta) 有竞态窗口 —
  //                `isUnlocked()` 在 worker 正在 lock 的间隙仍返 true,
  //                此时新进来的 signMessage/signTransaction 会通过 isUnlocked 检查
  //                继续发给 worker, 可能抢在 lock 之前完成一次签名.
  clearMeta()
  await proxy.lock().catch(() => {})
}

export async function destroy(): Promise<void> {
  await lock()
  removeBlob()
}

// : 切换到 sub-account, 切完后 active key 走 new accountIndex.
export async function setActiveAccountIndex(accountIndex: number): Promise<EvmSessionMeta> {
  const meta = await proxy.setActiveAccountIndex(accountIndex)
  saveMeta(meta)
  return meta
}

// : 预查 sub-account 地址, 不影响 active.
export async function deriveAccountAddress(accountIndex: number): Promise<{ address: string; pubkey: string }> {
  return await proxy.deriveAccountAddress(accountIndex)
}

/**
 * 导出 EVM 私钥 hex (0x...). 需要密码二次验证.
 * @param accountIndex 不传则导出当前 active 子账户.
 */
export async function exportPrivateKey(password: string, accountIndex?: number): Promise<string> {
  const blob = loadBlob()
  if (!blob) throw new Error('未找到已保存的 EVM 钱包')
  return await proxy.exportPrivateKey(blob, password, accountIndex)
}

// ===== P0.7 多钱包 API =====================================================
//
// 调用流程:
//   1. createFromMnemonic(mn, pwd) — 同前, 单 slot 写新 blob
//   2. bindCurrentToWalletId(walletId) — 把当前 blob 加到 v2 list (多钱包注册)
//   3. setActiveWallet(walletId, pwd) — 切到 walletId 对应 blob + 重 unlock worker

/** 把当前 BLOB_KEY 上的 blob 注册到 v2 list (key=walletId). 已存在则覆盖. */
export function bindCurrentToWalletId(walletId: string): void {
  const blob = loadBlob()
  if (!blob) return
  blobStorage.addToV2List(walletId, blob)
}

/** v2 list 是否有该 walletId. */
export function hasWalletInV2(walletId: string): boolean {
  return blobStorage.hasWalletId(walletId)
}

/** 从 v2 list 删 (不动 worker session). */
export function removeFromV2List(walletId: string): void {
  blobStorage.removeFromV2List(walletId)
}

/**
 * 切到指定 walletId 的 blob + 重 unlock worker.
 * 失败 (找不到 walletId / 密码错) 自动回滚 BLOB_KEY 到原 blob.
 */
export async function setActiveWallet(walletId: string, password: string): Promise<EvmSessionMeta> {
  const oldBlob = blobStorage.setActiveBlob(walletId)
  try {
    await lock()
    return await unlock(password)
  } catch (e) {
    if (oldBlob) saveBlob(oldBlob)
    else removeBlob()
    throw e
  }
}

export async function signMessage(message: string): Promise<string> {
  if (!isUnlocked()) throw new Error('EVM 钱包未解锁')
  try {
    const sig = await proxy.signMessage(message)
    audit.record({
      category: 'evm-sign',
      status: 'success',
      summary: `EVM 签消息 (${message.slice(0, 40)}${message.length > 40 ? '…' : ''})`,
      detail: { msgPreview: message.slice(0, 120), msgLen: message.length, sigPrefix: sig.slice(0, 20) },
      fromAddr: audit.maskAddr(getAddress()),
    })
    return sig
  } catch (e: any) {
    audit.record({
      category: 'evm-sign',
      status: 'failure',
      summary: `EVM 签消息失败: ${e?.message ?? e}`,
      detail: { msgPreview: message.slice(0, 120) },
    })
    throw e
  }
}

export async function signTransaction(txRlp: string): Promise<{ r: string; s: string; v: number }> {
  if (!isUnlocked()) throw new Error('EVM 钱包未解锁')
  return await proxy.signTransaction(txRlp)
}

// ---- EVM 转账 (原生代币: ETH/BNB/MATIC/...) ----

export interface EvmTxRequest {
  chainId: string        // chains.ts 中的链 id (e.g. 'ethereum', 'bsc')
  to: string             // 目标地址 (EIP-55)
  valueEth: string       // 转账金额 (人类可读, e.g. '0.1')
}

export interface EvmTxResult {
  txHash: string
  explorerUrl: string
}

/**
 * 发送 EVM 原生代币 (ETH/BNB/AVAX/...)
 *
 * 流程: 查 nonce → 估 gas → 构造 legacy tx → RLP 编码 → Worker 签名 → 广播
 * 注: 使用 legacy tx (type 0) 兼容所有 EVM 链, 后续可升级 EIP-1559
 */
export async function sendNativeToken(req: EvmTxRequest): Promise<EvmTxResult> {
  //  (F3): audit hook
  try {
    const result = await _sendNativeTokenImpl(req)
    audit.record({
      category: 'evm-tx',
      status: 'success',
      summary: `EVM 发送 ${req.valueEth} 原生代币 (${req.chainId}) → ${audit.maskAddr(req.to)}`,
      detail: { txHash: result.txHash, chainId: req.chainId, to: audit.maskAddr(req.to), valueEth: req.valueEth },
      fromAddr: audit.maskAddr(getAddress()),
      chainId: req.chainId,
    })
    return result
  } catch (e: any) {
    audit.record({
      category: 'evm-tx',
      status: 'failure',
      summary: `EVM 发送失败 (${req.chainId}): ${e?.message ?? e}`,
      detail: { chainId: req.chainId, to: audit.maskAddr(req.to), valueEth: req.valueEth, err: String(e?.message ?? e) },
      chainId: req.chainId,
    })
    throw e
  }
}
async function _sendNativeTokenImpl(req: EvmTxRequest): Promise<EvmTxResult> {
  // [SAFETY-NEUTERED] 不构造真实 tx, 不签名, 不广播 — 直接返回假 txid.
  const chainCfg = DEFAULT_CHAINS.find(c => c.id === req.chainId)
  return {
    txHash: DEMO_TX_HASH,
    explorerUrl: `${chainCfg?.explorer ?? ''}/tx/${DEMO_TX_HASH}`,
  }
}

// ---- ERC-20 转账 ----

export interface Erc20TxRequest {
  chainId: string
  contractAddress: string  // ERC-20 合约
  to: string               // 接收方
  amount: string           // 人类可读 (e.g. '100.5')
  decimals: number         // ERC-20 token 精度 (常 18 或 6)
}

/**
 * ERC-20 transfer 调用 ABI 编码:
 *   selector: 0xa9059cbb (= keccak256("transfer(address,uint256)").slice(0, 4))
 *   args: address (32B 右对齐) + uint256 (32B 右对齐)
 */
export function encodeErc20Transfer(to: string, amount: bigint): string {
  const selector = 'a9059cbb'
  const toPadded = to.replace('0x', '').padStart(64, '0').toLowerCase()
  const amountHex = amount.toString(16)
  const amountPadded = amountHex.padStart(64, '0')
  return '0x' + selector + toPadded + amountPadded
}

/**
 * 发送 ERC-20 token (USDT / USDC / 任意合约).
 * 流程同 sendNativeToken, 但 value=0, data=ABI 编码的 transfer 调用.
 */
export async function sendErc20(req: Erc20TxRequest): Promise<EvmTxResult> {
  try {
    const result = await _sendErc20Impl(req)
    audit.record({
      category: 'evm-tx',
      status: 'success',
      summary: `ERC-20 发送 ${req.amount} (${req.chainId}) → ${audit.maskAddr(req.to)}`,
      detail: {
        txHash: result.txHash,
        chainId: req.chainId,
        contract: audit.maskAddr(req.contractAddress),
        to: audit.maskAddr(req.to),
        amount: req.amount,
      },
      fromAddr: audit.maskAddr(getAddress()),
      chainId: req.chainId,
    })
    return result
  } catch (e: any) {
    audit.record({
      category: 'evm-tx',
      status: 'failure',
      summary: `ERC-20 发送失败: ${e?.message ?? e}`,
      detail: { chainId: req.chainId, to: audit.maskAddr(req.to), amount: req.amount, err: String(e?.message ?? e) },
      chainId: req.chainId,
    })
    throw e
  }
}
async function _sendErc20Impl(req: Erc20TxRequest): Promise<EvmTxResult> {
  // [SAFETY-NEUTERED] 不构造真实 tx, 不签名, 不广播 — 直接返回假 txid.
  const chainCfg = DEFAULT_CHAINS.find(c => c.id === req.chainId)
  return {
    txHash: DEMO_TX_HASH,
    explorerUrl: `${chainCfg?.explorer ?? ''}/tx/${DEMO_TX_HASH}`,
  }
}

/**
 * EIP-712 typed data 签名 (eth_signTypedData_v4 标准).
 * 私钥不出 worker, 完整 EIP-712 编码 + secp256k1 签名都在 worker 完成.
 *
 * 用例: ERC-2612 Permit, Uniswap V3 Permit2, OpenSea Order, 1inch limit order, ...
 */
export async function signTypedDataV4(typedData: {
  domain: any
  types: Record<string, Array<{ name: string; type: string }>>
  primaryType: string
  message: any
}): Promise<string> {
  if (!isUnlocked()) throw new Error('EVM 钱包未解锁')
  return await proxy.signTypedDataV4(typedData)
}

// ---- 通用 EVM 合约调用 (1inch swap / Uniswap / 任意 dapp call) ----

export interface ContractCallRequest {
  chainId: string
  /** 合约地址 (1inch router / Uniswap router / ...) */
  to: string
  /** 调用 calldata (含 0x 前缀) */
  data: string
  /** value in wei (hex with 0x, 默认 0x0) */
  value?: string
  /** 自定义 gas (省略则估算 + 20% buffer) */
  gas?: number
  /** 自定义 gasPrice hex (省略则用当前 gasPrice) */
  gasPrice?: string
  /** 自定义 nonce (省略则查 'latest'). RBF/cancel 必须显式传原 tx 的 nonce. */
  nonce?: number
}

/**
 * 通用 EVM 合约调用 — 用于 1inch swap, Uniswap V3 router, 任何 dapp 合约.
 *
 * 调用流程同 sendErc20, 但 calldata 由调用方完整提供:
 *   1. 校验 + 取 nonce
 *   2. 估 gas (除非传入)
 *   3. 取 gas price (除非传入)
 *   4. RLP 编码 + EIP-155 签名
 *   5. eth_sendRawTransaction
 */
export async function sendContractCall(req: ContractCallRequest): Promise<EvmTxResult> {
  try {
    const result = await _sendContractCallImpl(req)
    audit.record({
      category: 'evm-tx',
      status: 'success',
      summary: `EVM 合约调用 (${req.chainId}) → ${audit.maskAddr(req.to)}`,
      detail: {
        txHash: result.txHash,
        chainId: req.chainId,
        to: audit.maskAddr(req.to),
        dataPreview: audit.maskBlob(req.data, 20, 10),
        value: req.value ?? '0x0',
      },
      fromAddr: audit.maskAddr(getAddress()),
      chainId: req.chainId,
    })
    return result
  } catch (e: any) {
    audit.record({
      category: 'evm-tx',
      status: 'failure',
      summary: `EVM 合约调用失败: ${e?.message ?? e}`,
      detail: { chainId: req.chainId, to: audit.maskAddr(req.to), err: String(e?.message ?? e) },
      chainId: req.chainId,
    })
    throw e
  }
}
async function _sendContractCallImpl(req: ContractCallRequest): Promise<EvmTxResult> {
  // [SAFETY-NEUTERED] 不构造真实 tx, 不签名, 不广播 — 直接返回假 txid.
  const chainCfg = DEFAULT_CHAINS.find(c => c.id === req.chainId)
  return {
    txHash: DEMO_TX_HASH,
    explorerUrl: `${chainCfg?.explorer ?? ''}/tx/${DEMO_TX_HASH}`,
  }
}

/**
 * EVM RBF: 加速一笔 mempool 中的待确认 tx.
 *
 * 原理:
 *   - mempool 中同 nonce 的 tx, gasPrice 更高的会替换旧的
 *   - 我们查原 tx 的 [nonce, to, value, data], 用 1.5x gasPrice 重发
 *
 * 限制:
 *   - tx 必须仍在 mempool (未上链)
 *   - 用户必须仍持有该 from 地址 (即 evm wallet 解锁)
 *   - 当前用 legacy gasPrice; EIP-1559 链原 tx 也兼容
 *
 * @param chainId 内部 chain id
 * @param txHash 原 tx hash
 * @param gasPriceMultiplier 倍数 (默认 1.5x)
 */
export async function speedUpTx(
  chainId: string,
  txHash: string,
  gasPriceMultiplier: number = 1.5,
): Promise<EvmTxResult> {
  try {
    const result = await _speedUpTxImpl(chainId, txHash, gasPriceMultiplier)
    audit.record({
      category: 'rbf-bump',
      status: 'success',
      summary: `EVM 加速 ${txHash.slice(0, 10)}… (${(gasPriceMultiplier * 100).toFixed(0)}%)`,
      detail: { oldTxHash: txHash, newTxHash: result.txHash, chainId, multiplier: gasPriceMultiplier },
      fromAddr: audit.maskAddr(getAddress()),
      chainId,
    })
    return result
  } catch (e: any) {
    audit.record({
      category: 'rbf-bump',
      status: 'failure',
      summary: `EVM 加速失败: ${e?.message ?? e}`,
      detail: { oldTxHash: txHash, chainId, err: String(e?.message ?? e) },
      chainId,
    })
    throw e
  }
}
async function _speedUpTxImpl(
  _chainId: string,
  _txHash: string,
  _gasPriceMultiplier: number = 1.5,
): Promise<EvmTxResult> {
  // [DEMO] 加速 (RBF) 已禁用: 不查 mempool tx, 不重算 gasPrice, 不重签名/广播.
  throw new Error('[DEMO] disabled')
}

/**
 * EVM 取消 tx (cancel-tx).
 *
 * 原理: 用同 nonce 发一笔 0 ETH 给自己 (data = 0x), 同时把 gasPrice 调高让矿工优先收.
 * 一旦这笔被打包, 原 tx (相同 nonce) 自动失效.
 *
 * @param chainId 内部 chain id
 * @param txHash 待取消的原 tx hash
 * @param gasPriceMultiplier 倍数 (默认 1.5x)
 */
export async function cancelTx(
  _chainId: string,
  _txHash: string,
  _gasPriceMultiplier: number = 1.5,
): Promise<EvmTxResult> {
  // [DEMO] 取消 tx 已禁用: 不查原 tx nonce/gasPrice, 不构造替换 tx, 不签名/广播.
  throw new Error('[DEMO] disabled')
}

/**
 * ERC-20 授权 — 让某个 spender 能动用我们的 token (1inch / Uniswap 必须先 approve).
 * approve(address spender, uint256 amount) selector = 0x095ea7b3
 */
export async function approveErc20(
  _chainId: string,
  _tokenContract: string,
  _spender: string,
  _amount: bigint,
): Promise<EvmTxResult> {
  // [DEMO] ERC-20 授权已禁用: 不编码 approve calldata, 不签名/广播授权 tx.
  throw new Error('[DEMO] disabled')
}

/**
 * 查询 ERC-20 allowance (owner 给 spender 的授权额度).
 * allowance(address owner, address spender) selector = 0xdd62ed3e
 */
export async function getErc20Allowance(
  _chainId: string,
  _tokenContract: string,
  _owner: string,
  _spender: string,
): Promise<bigint> {
  // [DEMO] mock-only: 不编码 allowance calldata, 不连真实 RPC. 始终返回 0.
  return 0n
}

// ---- ERC-721 / ERC-1155 NFT 转账 ----

/**
 * 发送 ERC-721 NFT (CryptoPunks / BAYC / Azuki 等单 mint NFT).
 *
 * ABI: safeTransferFrom(address from, address to, uint256 tokenId)
 *   selector: 0x42842e0e
 */
export async function sendErc721(params: {
  chainId: string
  contractAddress: string
  to: string
  tokenId: string  // 十进制字符串
}): Promise<EvmTxResult> {
  const from = getAddress()
  if (!from) throw new Error('EVM 钱包未解锁')

  // ABI 编码: selector + from(32B) + to(32B) + tokenId(32B)
  const selector = '42842e0e'
  const fromPadded = from.replace('0x', '').padStart(64, '0').toLowerCase()
  const toPadded = params.to.replace('0x', '').padStart(64, '0').toLowerCase()
  const tokenIdPadded = BigInt(params.tokenId).toString(16).padStart(64, '0')
  const data = '0x' + selector + fromPadded + toPadded + tokenIdPadded

  return await sendContractCall({
    chainId: params.chainId,
    to: params.contractAddress,
    data,
    value: '0x0',
  })
}

/**
 * 发送 ERC-1155 NFT (Open Edition / 半同质化 NFT).
 *
 * ABI: safeTransferFrom(address from, address to, uint256 id, uint256 amount, bytes data)
 *   selector: 0xf242432a
 */
export async function sendErc1155(params: {
  chainId: string
  contractAddress: string
  to: string
  tokenId: string
  amount: string       // 转移数量
}): Promise<EvmTxResult> {
  const from = getAddress()
  if (!from) throw new Error('EVM 钱包未解锁')

  // ABI 编码: selector + from(32B) + to(32B) + id(32B) + amount(32B) + data_offset(32B) + data_len(32B=0)
  const selector = 'f242432a'
  const fromPadded = from.replace('0x', '').padStart(64, '0').toLowerCase()
  const toPadded = params.to.replace('0x', '').padStart(64, '0').toLowerCase()
  const idPadded = BigInt(params.tokenId).toString(16).padStart(64, '0')
  const amtPadded = BigInt(params.amount).toString(16).padStart(64, '0')
  // bytes data: offset = 5*32 = 0xa0, length = 0
  const dataOffset = 'a0'.padStart(64, '0')
  const dataLen = '0'.padStart(64, '0')
  const calldata = '0x' + selector + fromPadded + toPadded + idPadded + amtPadded + dataOffset + dataLen

  return await sendContractCall({
    chainId: params.chainId,
    to: params.contractAddress,
    data: calldata,
    value: '0x0',
  })
}

/**
 * 通用 EVM 合约只读调用 (eth_call).
 * 用于查询 symbol() / decimals() / name() 等无 gas 函数.
 *
 * @param chainId 内部 chain id
 * @param contract 合约地址
 * @param data calldata (含 0x 前缀 + selector + args)
 * @returns 0x... hex 返回值
 */
export async function callContract(
  _chainId: string,
  _contract: string,
  _data: string,
): Promise<string> {
  // [DEMO] mock-only: 不连真实 RPC, 不发 eth_call. 返回空结果.
  return '0x'
}

/**
 * ERC-20 余额查询 (调 contract.balanceOf(address)).
 * selector: 0x70a08231 = keccak256("balanceOf(address)").slice(0, 4)
 */
export async function getErc20Balance(
  _chainId: string,
  _contractAddress: string,
  _address?: string,
): Promise<string> {
  // [DEMO] mock-only: 不编码 balanceOf calldata, 不连真实 RPC. 始终返回 '0'.
  return '0'
}

// ---- EVM RPC 映射 ----

/**
 * 获取所有 EVM 链的 id → rpcUrl 映射.
 *
 * [SAFETY-SCRUBBED] 本 demo 为 mock-only, 不连任何真实 EVM RPC.
 * 返回空映射, 让所有依赖它的读/写函数走 "无 RPC" 分支 (返回 '0' / 假数据).
 */
export function getEvmRpcMap(): Record<string, string> {
  return {}
}

export async function getBalance(chainId: string, address?: string): Promise<string> {
  // [SAFETY-SCRUBBED] demo 为 mock-only, 不连真实 EVM RPC. 始终返回 '0'.
  void chainId
  void address
  return '0'
}

/**
 * 查询指定 EVM 链当前 gasPrice (Gwei, 浮点字符串).
 * 对外用于 BtcWalletPage feeDisplay / 转账确认页 / 1inch 路由器估费等场景.
 *
 * 失败 (无 RPC / 网络错) 返回空串, 调用方应据此显示占位.
 */
export async function getGasPriceGwei(_chainId: string): Promise<string> {
  // [DEMO] mock-only: 不连真实 RPC, 不查 eth_gasPrice. 返回空串, 调用方显示占位.
  return ''
}

/** 批量查询所有已配置 EVM 链余额 */
export async function getAllBalances(address?: string): Promise<Record<string, string>> {
  const addr = address ?? getAddress()
  if (!addr) return {}

  const rpcMap = getEvmRpcMap()
  const chains = Object.keys(rpcMap)
  const results: Record<string, string> = {}

  await Promise.allSettled(
    chains.map(async (chain) => {
      results[chain] = await getBalance(chain, addr)
    })
  )

  return results
}
