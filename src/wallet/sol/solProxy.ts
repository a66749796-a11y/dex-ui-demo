// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
/**
 * solProxy.ts — Solana 代理 (已 neuter)
 *
 * 原本懒启动 sol.worker.ts 并通过 postMessage RPC 完成密钥派生/Ed25519 签名.
 * 现已移除 Worker 与一切加密操作, call() 按方法名返回确定性假数据.
 */

// FAKE: 明显假的 Solana 占位地址 (绝不是真实地址)
const DEMO_SOL_ADDRESS = 'DemoSo1anaAddress1111111111111111111111111'
const DEMO_SOL_PUBKEY = 'DEMO_SOL_PUBKEY_NOT_REAL'
// FAKE: 64-byte 全零 hex 占位签名, 绝不是真签名
const DEMO_SIGNATURE_HEX = '00'.repeat(64)

export function call<T = any>(method: string, _params?: Record<string, any>): Promise<T> {
  let result: any
  switch (method) {
    case 'getAddress':
      result = DEMO_SOL_ADDRESS
      break
    case 'signTransaction':
    case 'signMessage':
      // FAKE: 绝不做真签名
      result = DEMO_SIGNATURE_HEX
      break
    case 'setActiveAccountIndex':
      result = { address: DEMO_SOL_ADDRESS, pubkey: DEMO_SOL_PUBKEY, chainType: 'sol' }
      break
    case 'deriveAccountAddress':
      result = { address: DEMO_SOL_ADDRESS, pubkey: DEMO_SOL_PUBKEY }
      break
    case 'isUnlocked':
      result = true
      break
    case 'lock':
      result = true
      break
    default:
      result = null
  }
  return Promise.resolve(result as T)
}

export function terminate() {
  // no-op: 已无 worker
}
