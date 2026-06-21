// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
/**
 * evmProxy.ts — EVM 代理 (已 neuter)
 *
 * 原本通过 postMessage RPC 与 evm.worker.ts 通信完成真实密钥派生/签名.
 * 现已移除 Worker 与一切加密操作, 全部返回确定性假数据用于纯展示.
 */

// FAKE: 明显假的 EVM 占位地址 (绝不是真实地址)
const DEMO_EVM_ADDRESS = '0xDEmo0000000000000000000000000000000000DEMO'
const DEMO_EVM_PUBKEY = '0xDEMO_PUBKEY_NOT_REAL'

// ===== 公开 API =====

export interface EvmSessionMeta {
  version: 1
  address: string
  pubkey: string
  chainType: 'evm'
}

export interface EvmEncryptedBlob {
  version: 2
  salt: string
  iv: string
  ct: string
}

function demoMeta(): EvmSessionMeta {
  return { version: 1, address: DEMO_EVM_ADDRESS, pubkey: DEMO_EVM_PUBKEY, chainType: 'evm' }
}

function demoBlob(): EvmEncryptedBlob {
  // FAKE: 非真实加密 blob, 仅占位
  return { version: 2, salt: 'DEMO', iv: 'DEMO', ct: 'DEMO' }
}

export function createFromMnemonic(
  _mnemonic: string,
  _password: string,
): Promise<{ meta: EvmSessionMeta; encryptedBlob: EvmEncryptedBlob }> {
  return Promise.resolve({ meta: demoMeta(), encryptedBlob: demoBlob() })
}

/**
 * 从裸 EVM 私钥 (64-char hex) 创建 single-key 小钱包.
 * 无 mnemonic — 不支持 sub-account 派生, lock/unlock 用加密后的 hex blob.
 */
export function createFromPrivateKey(
  _privateKeyHex: string,
  _password: string,
): Promise<{ meta: EvmSessionMeta; encryptedBlob: EvmEncryptedBlob }> {
  return Promise.resolve({ meta: demoMeta(), encryptedBlob: demoBlob() })
}

export function unlock(
  _blob: EvmEncryptedBlob,
  _password: string,
): Promise<EvmSessionMeta> {
  return Promise.resolve(demoMeta())
}

export function lock(): Promise<boolean> {
  return Promise.resolve(true)
}

export function isUnlocked(): Promise<boolean> {
  return Promise.resolve(true)
}

export function getAddress(): Promise<string> {
  return Promise.resolve(DEMO_EVM_ADDRESS)
}

export function signMessage(_message: string): Promise<string> {
  // FAKE: 绝不做真签名
  return Promise.resolve('DEMO_SIGNATURE_NOT_REAL')
}

export function signTransaction(_txRlp: string): Promise<{ r: string; s: string; v: number }> {
  // FAKE: 绝不做真签名
  return Promise.resolve({ r: '0xDEMO', s: '0xDEMO', v: 0 })
}

/**
 * EIP-712 typed data signing (eth_signTypedData_v4).
 * 返回 65 字节 hex (0x + r + s + v).
 */
export function signTypedDataV4(_typedData: any): Promise<string> {
  // FAKE: 绝不做真签名
  return Promise.resolve('DEMO_SIGNATURE_NOT_REAL')
}

// : 子账户切换 (BIP-44 m/44'/60'/0'/0/{idx})
export function setActiveAccountIndex(_accountIndex: number): Promise<EvmSessionMeta> {
  return Promise.resolve(demoMeta())
}

// : 预查 sub-account 地址 (不影响 active)
export function deriveAccountAddress(_accountIndex: number): Promise<{ address: string; pubkey: string }> {
  return Promise.resolve({ address: DEMO_EVM_ADDRESS, pubkey: DEMO_EVM_PUBKEY })
}

/**
 * 导出 EVM 私钥 hex (备份用). Stateless: 必须传 blob+password 二次验证.
 * @param accountIndex 不传则导出当前 active sub-account 的私钥.
 */
export function exportPrivateKey(
  _blob: EvmEncryptedBlob,
  _password: string,
  _accountIndex?: number,
): Promise<string> {
  // FAKE: 绝不导出真实私钥
  return Promise.resolve('DEMO-NOT-A-REAL-KEY')
}
