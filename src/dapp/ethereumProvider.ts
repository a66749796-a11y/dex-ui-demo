/**
 * Wallet — EIP-1193 Ethereum Provider
 *
 * 注入到 window.ethereum, 让 EVM dapp (Uniswap / OpenSea / Aave 等) 能连接.
 *
 * 兼容标准:
 *   - EIP-1193 (Ethereum Provider JavaScript API)
 *   - EIP-1102 (eth_requestAccounts)
 *   - EIP-3085 (wallet_addEthereumChain)
 *   - EIP-3326 (wallet_switchEthereumChain)
 *   - EIP-712 (eth_signTypedData_v4)
 *
 * 安全模型:
 *   - 私钥不出 evm.worker (closure)
 *   - 关键 method (eth_sendTransaction / personal_sign / eth_signTypedData_v4) 走授权 sheet
 *   - 已授权 origin 持久化在 useDappPermissionStore
 */

import { watch } from 'vue'
import * as evmService from '../wallet/evm/evmService'
import { useEvmStore } from '../stores/useEvmStore'
import { useChainStore } from '../stores/useChainStore'
import { useDappPermissionStore, type DappCapability } from '../stores/useDappPermissionStore'
import { useDappRequestStore } from '../stores/useDappRequestStore'
import { DEFAULT_CHAINS } from '../config/chains'

type EventName = 'accountsChanged' | 'chainChanged' | 'connect' | 'disconnect' | 'message'
type EventHandler = (...args: unknown[]) => void

interface RequestArguments {
  method: string
  params?: unknown[] | Record<string, unknown>
}

class DexEthereumProvider {
  // EIP-1193 标识
  // [SAFETY-SCRUBBED] 纯 UI 展示版:不再伪装成 MetaMask。原实现 isMetaMask=true
  //   会占用 dapp 的钱包探测让真实 dapp 误以为装了 MetaMask。展示版固定 false。
  readonly isMetaMask = false
  readonly isDex = true
  readonly isCoinbaseWallet = false
  readonly isInstalled = true

  /** 当前 chainId (EIP-1193 chainId, 0x 前缀 hex string) */
  chainId: string = '0x1'

  /** 当前账户地址 (lowercase). null 表示未连接 */
  private _selectedAddress: string | null = null

  get selectedAddress(): string | null {
    return this._selectedAddress
  }

  private listeners = new Map<EventName, Set<EventHandler>>()

  constructor() {
    // 初始化 chainId 从 store
    // 修复 (Bug 21): 还要 watch chainStore.activeChainId — 用户在钱包 UI 切链时
    //                同步给已连接的 dapp, 否则 dapp 调 eth_chainId 永远返回旧链 id.
    // 修复 (Bug 22): 同样 watch evmStore.address — 用户换账户 / lock / unlock 时
    //                给已连接 dapp emit accountsChanged.
    try {
      const chainStore = useChainStore()
      this.chainId = chainIdToHex(chainStore.activeChain.chainId ?? 1)
      watch(
        () => chainStore.activeChain.chainId,
        (newCid) => {
          if (typeof newCid !== 'number') return
          const hex = chainIdToHex(newCid)
          if (hex === this.chainId) return
          this.chainId = hex
          this._emit('chainChanged', hex)
        },
      )

      const evmStore = useEvmStore()
      watch(
        () => evmStore.address,
        (addr) => {
          const lower = addr ? addr.toLowerCase() : null
          if (lower === this._selectedAddress) return
          this._selectedAddress = lower
          this._emit('accountsChanged', lower ? [lower] : [])
        },
      )
    } catch { /* Pinia 还没 ready, 用默认 */ }
  }

  private get currentOrigin(): string {
    try { return window.location.origin } catch { return 'unknown' }
  }

  private async ensureCapability(cap: DappCapability): Promise<void> {
    const permStore = useDappPermissionStore()
    const origin = this.currentOrigin
    if (permStore.has(origin, cap)) {
      permStore.touch(origin)
      return
    }
    const reqStore = useDappRequestStore()
    const granted = await reqStore.submit<DappCapability[]>({
      type: 'request-permissions',
      origin,
      capabilities: [cap, 'accounts'],
    })
    permStore.grant(origin, granted)
  }

  /**
   * EIP-1193 主入口. dapp 通过 ethereum.request({ method, params }) 调用.
   */
  async request(args: RequestArguments): Promise<unknown> {
    const { method, params = [] } = args
    const p = Array.isArray(params) ? params : []

    switch (method) {
      // ─── 账户 ───
      case 'eth_requestAccounts':
      case 'eth_accounts': {
        if (method === 'eth_requestAccounts') {
          await this.ensureCapability('accounts')
        } else {
          // eth_accounts 只在已授权时返回, 没授权返空数组
          const permStore = useDappPermissionStore()
          if (!permStore.has(this.currentOrigin, 'accounts')) return []
        }
        const evmStore = useEvmStore()
        // 修复 (Bug 32): 用户在权限 sheet 点了批准, 但 EVM 钱包未解锁 → 原代码静默返 [],
        //                dapp 以为用户拒绝了授权, 永远连不上. 改抛 4100 (EIP-1193 unauthorized).
        if (!evmStore.address) {
          if (method === 'eth_requestAccounts') {
            const err: any = new Error('EVM 钱包未解锁, 请在钱包内先解锁/创建 EVM 账户')
            err.code = 4100
            throw err
          }
          // eth_accounts 是被动查询, 没 unlock 就只能返空
          return []
        }
        this._selectedAddress = evmStore.address.toLowerCase()
        return [this._selectedAddress]
      }

      // ─── chainId ───
      case 'eth_chainId':
        return this.chainId

      case 'net_version':
        return String(parseInt(this.chainId, 16))

      // ─── 链切换 ───
      case 'wallet_switchEthereumChain': {
        const target = (p[0] as { chainId: string })?.chainId
        if (!target) throw new Error('chainId required')
        const targetNum = parseInt(target, 16)
        const chainCfg = DEFAULT_CHAINS.find(
          c => c.kind === 'evm' && c.chainId === targetNum
        )
        if (!chainCfg) {
          // EIP-3085: chain not added
          const err: any = new Error('Unrecognized chain')
          err.code = 4902
          throw err
        }
        const chainStore = useChainStore()
        chainStore.switchChain(chainCfg.id)
        this.chainId = target
        this._emit('chainChanged', target)
        return null
      }

      case 'wallet_addEthereumChain': {
        // dapp 请求添加新链 — 我们要求用户在钱包内手动添加
        throw new Error('请在钱包内的「网络管理」中添加自定义链')
      }

      // ─── 余额 ───
      case 'eth_getBalance': {
        const addr = (p[0] as string) ?? this._selectedAddress
        if (!addr) return '0x0'
        const chainStore = useChainStore()
        const bal = await evmService.getBalance(chainStore.activeChainId, addr)
        return '0x' + BigInt(bal).toString(16)
      }

      // ─── 签名 ───
      // [SAFETY-SCRUBBED] 纯 UI 展示版:所有签名 / 发交易方法直接抛 demo 错误,
      //   绝不触达真实签名 worker / 真实链广播。原实现会经 useDappRequestStore 弹 sheet
      //   并真签名 / 真发交易,展示版整段断掉。
      case 'personal_sign':
      case 'eth_sign':
      case 'eth_signTypedData':
      case 'eth_signTypedData_v3':
      case 'eth_signTypedData_v4':
        throw new Error(`[demo] ${method} disabled: UI-only showcase, no real signing`)

      // ─── 发送交易 ───
      case 'eth_sendTransaction':
        throw new Error('[demo] eth_sendTransaction disabled: UI-only showcase, no real signing')

      case 'eth_sendRawTransaction': {
        // [SAFETY-SCRUBBED] 纯 UI 展示版:绝不把已签 raw tx 广播到任何真实链 RPC。
        //   原实现会 fetch(chainCfg.rpc) 真广播,这里直接抛 demo 错误,断掉真实执行。
        throw new Error('[demo] eth_sendRawTransaction disabled: UI-only showcase, no real broadcast')
      }

      // ─── 杂项 ───
      case 'eth_blockNumber':
      case 'eth_gasPrice':
      case 'eth_estimateGas':
      case 'eth_getTransactionCount':
      case 'eth_getTransactionByHash':
      case 'eth_getTransactionReceipt':
      case 'eth_call':
      case 'eth_getCode':
      case 'eth_getStorageAt':
      case 'eth_getLogs': {
        // [SAFETY-SCRUBBED] 纯 UI 展示版:不把 JSON-RPC 读请求代理到任何真实链 RPC。
        //   原实现 fetch(chainCfg.rpc) 真连 Ethereum/BSC 等,这里直接抛 demo 错误。
        //   保留 DEFAULT_CHAINS import 供其他 case (链切换) 使用。
        void DEFAULT_CHAINS
        throw new Error(`[demo] ${method} disabled: UI-only showcase, no real RPC proxy`)
      }

      case 'wallet_requestPermissions': {
        await this.ensureCapability('accounts')
        return [{ parentCapability: 'eth_accounts' }]
      }

      case 'wallet_getPermissions': {
        const permStore = useDappPermissionStore()
        if (permStore.has(this.currentOrigin, 'accounts')) {
          return [{ parentCapability: 'eth_accounts' }]
        }
        return []
      }

      default:
        throw new Error(`Method ${method} not supported`)
    }
  }

  // ─── EIP-1193 事件 ───

  on(event: EventName, handler: EventHandler): void {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set())
    this.listeners.get(event)!.add(handler)
  }

  removeListener(event: EventName, handler: EventHandler): void {
    this.listeners.get(event)?.delete(handler)
  }

  /** 内部触发事件给 dapp listeners */
  _emit(event: EventName, ...args: unknown[]): void {
    const set = this.listeners.get(event)
    if (!set) return
    for (const h of set) {
      try { h(...args) } catch { /* ignore */ }
    }
  }

  // ─── Legacy 兼容 (一些老 dapp 不用 request 而用 enable / send) ───

  async enable(): Promise<string[]> {
    return await this.request({ method: 'eth_requestAccounts' }) as string[]
  }

  // 修复 (Bug 41): send() 有 3 种历史调用风格, 原代码只支持 ethers v4 的
  //                send(method, params[]). 补齐另两种防老 dapp break.
  async send(
    methodOrPayload: string | RequestArguments,
    paramsOrCallback?: unknown[] | ((err: Error | null, result?: unknown) => void),
  ): Promise<unknown> {
    // case A: send('eth_chainId', []) — ethers v4
    if (typeof methodOrPayload === 'string') {
      return await this.request({
        method: methodOrPayload,
        params: (paramsOrCallback as unknown[]) ?? [],
      })
    }
    // case B: send({method, params}, callback) — 同步 sendAsync
    if (typeof paramsOrCallback === 'function') {
      this.sendAsync(methodOrPayload, paramsOrCallback)
      return
    }
    // case C: send({method, params}) — 无 callback 的 request 别名
    return await this.request(methodOrPayload)
  }

  sendAsync(
    args: RequestArguments,
    callback: (err: Error | null, result?: unknown) => void
  ): void {
    this.request(args)
      .then(result => callback(null, { id: 1, jsonrpc: '2.0', result }))
      .catch(err => callback(err))
  }

  // 修复 (Bug 41): MetaMask EIP-1193 提供 isConnected() — 返回 provider 是否能 RPC.
  //                部分 dapp (old web3.js / 某些 wagmi 版本) 调用前先检查这个.
  isConnected(): boolean {
    return true
  }
}

// ─────────────── 辅助 ───────────────

function chainIdToHex(id: number): string {
  return '0x' + id.toString(16)
}

// [SAFETY-SCRUBBED] 纯 UI 展示版:已移除 formatEip712Friendly() — 它原本把 dapp 传来的
//   EIP-712 typed data 解析成签名 sheet 的可读文本。展示版签名方法已整段禁用,故无需此辅助。

// ─────────────── 注入 (纯 UI 展示版: 已桩化) ───────────────

let injected: DexEthereumProvider | null = null

/**
 * [DEMO] 纯 UI 展示版桩。
 *
 * 原实现会:① new 一个 provider 并挂到 window.ethereum / window.dex.ethereum;
 *           ② 伪装 isMetaMask 占用 dapp 的钱包探测;③ 通过 EIP-6963
 *           announceProvider 主动向所有 dapp 广播自己。
 *
 * 展示版一律不做:不注入 window、不伪装 MetaMask、不 announce。仅返回一个
 * 最小 dummy 实例以保留导出签名 (供调用方做类型/引用,不会接触真实链)。
 * main.ts 已不再调用本函数。
 */
export function injectEthereumProvider(): DexEthereumProvider {
  // no-op: 绝不触碰 window,绝不 announce。仅缓存一个 dummy 供 useDexEthereumProvider 返回。
  if (!injected) injected = new DexEthereumProvider()
  return injected
}

export function useDexEthereumProvider(): DexEthereumProvider | null {
  return injected
}
