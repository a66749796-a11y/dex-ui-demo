/**
 * Dapp 请求队列 — 当 Provider 收到 dapp 调用时, 把待处理的"用户决定"
 * push 到这里. App.vue 监听并弹出对应 Sheet (授权 / 签名 / ...).
 *
 * 用法:
 *   const reqStore = useDappRequestStore()
 *   const result = await reqStore.requestApproval({
 *     type: 'sign-psbt',
 *     origin: 'https://magiceden.io',
 *     psbtBase64: '...',
 *   })
 */

import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { PsbtDiff } from '../wallet/local/psbtAnalyzer'
import type { DappCapability } from './useDappPermissionStore'

export type DappRequestType =
  | 'request-permissions'  // 请求授权 (accounts / sign / auto-sign)
  | 'sign-message'
  | 'sign-psbt'
  | 'sign-psbts'
  | 'send-bitcoin'
  | 'send-inscription'
  | 'send-evm-tx'

/**
 * Distributed Omit — 把 `Omit<U, K>` 作用于 union 的每个成员而非整个 union.
 * 关键点: TypeScript 默认 `Omit<A | B, K>` 不会分发到 `Omit<A, K> | Omit<B, K>`,
 * 导致 object literal 在 strict mode 下被 excess-property check 拒绝
 * (e.g. provider.ts 传 `{ type: 'sign-psbt', psbtBase64 }` 会报错).
 *
 * 这个工具类型用 `T extends T ?` 触发分发, 让每个 variant 独立 Omit.
 */
type DistributiveOmit<T, K extends keyof any> = T extends T ? Omit<T, K> : never

interface BaseRequest {
  id: string
  type: DappRequestType
  origin: string
  /** dapp 友好名 */
  name?: string
  /** 创建时间 */
  createdAt: number
}

export interface PermissionRequest extends BaseRequest {
  type: 'request-permissions'
  capabilities: DappCapability[]
}

export interface SignMessageRequest extends BaseRequest {
  type: 'sign-message'
  message: string
  signType?: 'bip322-simple' | 'ecdsa'
  /**
   * 链类别 — 决定用哪条 worker 签:
   *   'btc'  (默认): 走 BTC worker signMessage (BIP-322 / Bitcoin-ECDSA)
   *   'evm':         走 EVM worker signMessage (EIP-191 personal_sign, keccak256+secp256k1)
   *
   * 修复 (Bug 16): 原代码 handler 无论签 personal_sign 还是 BIP-322 都走 BTC worker,
   *                EVM dapp 的 personal_sign / eth_sign 会用 BTC 私钥签 → dapp 验证必败.
   */
  chainKind?: 'btc' | 'evm'
  /** EIP-712 typed data (若是 typed data signing) — 用于结构化展示 */
  typedData?: {
    domain?: {
      name?: string
      version?: string
      chainId?: number | string
      verifyingContract?: string
    }
    types?: Record<string, Array<{ name: string; type: string }>>
    primaryType?: string
    message?: Record<string, any>
  }
}

export interface SignPsbtRequest extends BaseRequest {
  type: 'sign-psbt'
  psbtBase64: string
  /** 解析后的 diff (异步填充) */
  diff?: PsbtDiff | null
  /** PSBT 解析中错误 */
  diffError?: string
  options?: {
    autoFinalized?: boolean
    toSignInputs?: { index: number; publicKey: string }[]
  }
}

export interface SendBitcoinRequest extends BaseRequest {
  type: 'send-bitcoin'
  toAddress: string
  satoshis: number
  feeRate?: number
}

export interface SendInscriptionRequest extends BaseRequest {
  type: 'send-inscription'
  toAddress: string
  inscriptionId: string
  feeRate?: number
}

/**
 * EVM 交易请求 (eth_sendTransaction).
 *
 * dapp 给的字段是 hex (除了 chainId 我们在 provider 层补成内部 chain id),
 * 实际签名 + 广播在 evmService.sendContractCall 里完成.
 * 此 request 用于 UI 弹窗展示给用户审核 (类似 PSBT 的 diff).
 */
export interface SendEvmTxRequest extends BaseRequest {
  type: 'send-evm-tx'
  /** 内部 chain id (e.g. 'ethereum', 'arbitrum') */
  chainId: string
  to: string
  /** hex, 默认 '0x0' */
  value?: string
  /** hex calldata, 默认 '0x' */
  data?: string
  /** 估算 gas (decimal) */
  gas?: number
  /** legacy gas price (hex) */
  gasPrice?: string
}

export type DappRequest =
  | PermissionRequest
  | SignMessageRequest
  | SignPsbtRequest
  | SendBitcoinRequest
  | SendInscriptionRequest
  | SendEvmTxRequest

/** submit() 入参 — 各 variant 减去 id/createdAt (distributive). */
export type DappRequestInput = DistributiveOmit<DappRequest, 'id' | 'createdAt'>

interface PendingResolver {
  resolve: (value: unknown) => void
  reject: (reason: Error) => void
}

export const useDappRequestStore = defineStore('dappRequests', () => {
  /** 当前正在等待用户处理的请求 (单一活跃, 队列设计) */
  const active = ref<DappRequest | null>(null)
  /** 等待中的请求队列 */
  const queue = ref<DappRequest[]>([])

  /** 请求 id -> resolver. 内存级, 不持久化. */
  const resolvers = new Map<string, PendingResolver>()

  function nextId(): string {
    return `req-${Date.now()}-${Math.floor(Math.random() * 1e6)}`
  }

  /**
   * 提交一个请求, 等待用户决定.
   * Provider 调用此函数; App.vue 看 active 弹窗; 用户操作后调 approve/reject.
   */
  // 修复 (Bug 83): dapp 可 spam 上千个 sign 请求做"疲劳钓鱼" — 用户随便点一个
  //                就被骗签. 每个 origin queue 限 8 个; 整体 queue 限 24.
  //                实测主流钱包也有类似限制(上限 10).
  const MAX_QUEUE_PER_ORIGIN = 8
  const MAX_QUEUE_TOTAL = 24

  function submit<T = unknown>(req: DappRequestInput): Promise<T> {
    // 修复 (Bug 83): 规范化 origin (空字符串/undefined 都归 unknown 桶).
    // 必须在 full 创建前应用, 否则 active.origin === '' 与 'unknown' 比较永远不命中.
    const origin = (req as any).origin || 'unknown'
    const full = { ...req, origin, id: nextId(), createdAt: Date.now() } as DappRequest
    return new Promise<T>((resolve, reject) => {
      const totalForOrigin =
        (active.value?.origin === origin ? 1 : 0) +
        queue.value.filter(q => q.origin === origin).length
      if (totalForOrigin >= MAX_QUEUE_PER_ORIGIN) {
        const err: any = new Error(`origin ${origin} 队列已满 (${MAX_QUEUE_PER_ORIGIN}), 请先处理已有请求`)
        err.code = -32005 // EIP-1474 limit exceeded
        reject(err)
        return
      }
      if ((active.value ? 1 : 0) + queue.value.length >= MAX_QUEUE_TOTAL) {
        const err: any = new Error(`钱包请求队列已满 (${MAX_QUEUE_TOTAL})`)
        err.code = -32005
        reject(err)
        return
      }
      resolvers.set(full.id, {
        resolve: resolve as (v: unknown) => void,
        reject,
      })
      if (active.value === null) active.value = full
      else queue.value.push(full)
    })
  }

  /** 用户批准当前 active 请求. value 是返回给 dapp 的结果. */
  function approve(value: unknown) {
    if (!active.value) return
    const r = resolvers.get(active.value.id)
    if (r) {
      r.resolve(value)
      resolvers.delete(active.value.id)
    }
    advance()
  }

  /** 用户拒绝当前 active 请求. */
  function reject(reason = '用户拒绝', code = 4001) {
    if (!active.value) return
    const r = resolvers.get(active.value.id)
    if (r) {
      // 修复 (Bug 42): EIP-1193 / MetaMask 约定 — user rejection = code 4001.
      //                wagmi / rainbowkit / web3modal 都 switch(error.code) 展示不同 UI.
      //                不挂 code dapp 只能当作未知错误, 常见后果: dapp 进入 "loading" 死循环.
      const err: any = new Error(reason)
      err.code = code
      r.reject(err)
      resolvers.delete(active.value.id)
    }
    advance()
  }

  /**
   * 部分更新当前 active 请求的字段 (例如 PSBT diff 解析完成时填回).
   * 不会触发 resolver, 只更新视图状态.
   */
  function updateActive(patch: Partial<DappRequest>) {
    if (!active.value) return
    active.value = { ...active.value, ...(patch as any) }
  }

  function advance() {
    active.value = queue.value.shift() ?? null
  }

  /** 清空所有请求 (例如钱包锁定时全部 reject). */
  function clearAll(reason = '钱包已锁定') {
    // 修复 (Bug 42): 钱包锁定 = provider disconnected, EIP-1193 code 4900.
    const makeErr = () => {
      const e: any = new Error(reason)
      e.code = 4900
      return e
    }
    if (active.value) {
      const r = resolvers.get(active.value.id)
      if (r) r.reject(makeErr())
      resolvers.delete(active.value.id)
    }
    for (const q of queue.value) {
      const r = resolvers.get(q.id)
      if (r) r.reject(makeErr())
      resolvers.delete(q.id)
    }
    active.value = null
    queue.value = []
  }

  return {
    active,
    queue,
    submit,
    approve,
    reject,
    updateActive,
    clearAll,
  }
})
