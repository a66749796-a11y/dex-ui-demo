// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
/**
 * utxoProxy.ts — 原本通过 new Worker(utxo.worker) 做 DOGE + LTC 钱包 RPC.
 *
 * 已 neuter: 不再起任何 Worker, 不做任何真实密码学操作. call() 按方法名返回
 * 确定性的假数据, 仅供前端构建运行与 UI 展示.
 */

// 明显假的占位 DOGE/LTC 地址 + 公钥, 一眼可辨, 绝不上链.
const FAKE_UTXO_ADDRESS = 'DEMOxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxdemo'
const FAKE_UTXO_PUBKEY = '02demo00000000000000000000000000000000000000000000000000000000demo'

export function call<T = any>(method: string, params?: Record<string, any>): Promise<T> {
  // 假桩: 不起 worker, 不发任何消息, 按方法名给齐字段的假返回.
  switch (method) {
    case 'setActiveAccountIndex':
      return Promise.resolve({
        address: FAKE_UTXO_ADDRESS,
        pubkey: FAKE_UTXO_PUBKEY,
        chainId: (params?.chainId as string) ?? 'dogecoin',
      } as unknown as T)
    case 'deriveAccountAddress':
      return Promise.resolve({
        address: FAKE_UTXO_ADDRESS,
        pubkey: FAKE_UTXO_PUBKEY,
      } as unknown as T)
    default:
      return Promise.resolve(null as unknown as T)
  }
}

export function terminate() {
  // 假桩: 无 worker 可终止, 直接 noop.
}
