/**
 * Wallet DApp Provider — 注入到 window.dex.bitcoin (window 命名空间为代码标识, 保留).
 *
 * 提供标准钱包注入接口
 * (`window.unisat`) 对齐, 让 dapp 一行代码切换:
 *
 *   const provider = window.dex?.bitcoin ?? window.okxwallet?.bitcoin ?? window.unisat
 *
 * 安全模型:
 *   - 私钥永不离开 wallet.worker (worker scope, 主线程也读不到)
 *   - 调签名/广播前, 必须用户在 PsbtSignSheet / SignMessageSheet 确认
 *   - 已授权 origin 走 useDappPermissionStore 持久化
 *   - origin 检测 = `location.origin` 内嵌 dapp / postMessage 来源
 *
 * 注入时机: main.ts 在 createApp 之前注入, 确保 dapp 加载时已可用.
 */

import { watch } from 'vue'
import * as walletService from '../wallet/local/walletService'
import { useDappPermissionStore, type DappCapability } from '../stores/useDappPermissionStore'
import { useDappRequestStore } from '../stores/useDappRequestStore'
import { useWalletStore } from '../stores/useWalletStore'
import { mempoolApiBase, type ExplorerNetwork } from '../utils/explorerUrl'

// ─────────────── 类型 (与主流钱包对齐) ───────────────

export interface ProviderAccountsInfo {
  address: string
  publicKey: string
  network: string
  addressType: string
}

export type EventName = 'accountsChanged' | 'networkChanged' | 'disconnect'
export type EventHandler = (...args: unknown[]) => void

// ─────────────── Provider 实现 ───────────────

class DexBitcoinProvider {
  /** 标识自己, dapp 用此判断 provider. */
  readonly isDex = true
  readonly isInstalled = true

  private listeners: Map<EventName, Set<EventHandler>> = new Map()

  constructor() {
    // 修复 (Bug 22): watch walletStore 的账户 / 网络变化, emit accountsChanged / networkChanged,
    //                让已连接 dapp 同步 (原 provider 无 watch, dapp 永远看到连接瞬间的账户).
    try {
      const walletStore = useWalletStore()
      watch(
        () => walletStore.account?.address,
        (addr) => { this._emit('accountsChanged', addr ? [addr] : []) },
      )
      watch(
        () => walletStore.network,
        (net) => { this._emit('networkChanged', net) },
      )
    } catch { /* Pinia 还没 ready */ }
  }

  /** 当前 origin (window.location.origin). 嵌入式 dapp 是父域. */
  private get currentOrigin(): string {
    try {
      return window.location.origin
    } catch {
      return 'unknown'
    }
  }

  /** 检查授权. 没授权时弹窗请求. */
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
      capabilities: [cap, 'accounts'], // accounts 是基础, 总要的
    })

    permStore.grant(origin, granted, undefined)
  }

  // ─── 账户 ───

  async requestAccounts(): Promise<string[]> {
    await this.ensureCapability('accounts')
    const meta = await walletService.getStoredMeta()
    if (!meta) throw new Error('钱包未解锁')
    return [meta.address]
  }

  async getAccounts(): Promise<string[]> {
    const permStore = useDappPermissionStore()
    if (!permStore.has(this.currentOrigin, 'accounts')) return []
    const meta = await walletService.getStoredMeta()
    return meta ? [meta.address] : []
  }

  async getNetwork(): Promise<string> {
    const meta = await walletService.getStoredMeta()
    if (!meta) throw new Error('钱包未解锁')
    // OKX 兼容: 'livenet' / 'testnet'
    return meta.network
  }

  async switchNetwork(network: string): Promise<void> {
    // 验证网络名, 接受 通用风格 'livenet'|'mainnet'|'testnet'
    const normalized = network === 'mainnet' ? 'livenet' : network
    if (normalized !== 'livenet' && normalized !== 'testnet') {
      throw new Error(`不支持的 BTC 网络: ${network}`)
    }
    const walletStore = useWalletStore()
    if (walletStore.network === normalized) return
    // BTC 私钥派生路径与 network 绑定, 无法在不重新解锁的情况下"运行时切换".
    // 弹 ConfirmSheet 让用户决定: 同意则跳钱包设置页让用户重导入对应网络的钱包,
    // 不同意则按 EIP-1193 规范抛 4001 user rejected.
    const { useModal } = await import('@/composables/useModal')
    const ok = await useModal().confirmSimple({
      title: '切换 BTC 网络',
      message: `dapp ${this.currentOrigin || '请求方'} 请求切换到 ${normalized === 'livenet' ? '主网 (livenet)' : '测试网 (testnet)'}.\n\nBTC 私钥派生路径与网络绑定, 无法运行时切换. 是否前往钱包设置, 用对应网络的助记词重新导入?`,
      confirmText: '前往设置',
      cancelText: '拒绝',
    })
    if (!ok) {
      const err: any = new Error('用户拒绝切换网络')
      err.code = 4001 // EIP-1193 user rejected
      throw err
    }
    try {
      const { useRouter } = await import('vue-router')
      const router = useRouter()
      if (router) router.push('/wallet/management')
    } catch { /* 不在 vue 上下文则静默 */ }
    // 抛错让 dapp 立即知道请求未完成 (因为切换需要用户线下导入新钱包后再连)
    const err: any = new Error(`请在钱包里导入 ${normalized === 'livenet' ? '主网' : '测试网'} 钱包后重连 dapp`)
    err.code = 4900 // disconnected
    throw err
  }

  async getPublicKey(): Promise<string> {
    await this.ensureCapability('accounts')
    const meta = await walletService.getStoredMeta()
    if (!meta) throw new Error('钱包未解锁')
    return meta.pubkey
  }

  // ─── 余额 / 资产 ───

  async getBalance(): Promise<{ confirmed: number; unconfirmed: number; total: number }> {
    await this.ensureCapability('accounts')
    const meta = await walletService.getStoredMeta()
    if (!meta) throw new Error('钱包未解锁')
    // [SAFETY-SCRUBBED] 纯 UI 展示版:不再向 mempool.space 等真实区块浏览器发起余额查询。
    //   原实现 fetch(mempoolApiBase) 拉 confirmed/unconfirmed。改为只走 walletService
    //   (内部 mock/本地数据),保留 ExplorerNetwork / mempoolApiBase import 不破坏其他引用。
    void mempoolApiBase
    void (meta.network as ExplorerNetwork)
    const total = await walletService.getBalanceSats(meta.address)
    return { confirmed: total, unconfirmed: 0, total }
  }

  // 接索引器拉用户铭文 — 走 walletService.fetchInscriptionUtxos 复用 worker 里已有逻辑
  async getInscriptions(cursor = 0, size = 100): Promise<{ list: unknown[]; total: number }> {
    await this.ensureCapability('accounts')
    const meta = await walletService.getStoredMeta()
    if (!meta) return { list: [], total: 0 }
    try {
      const all = await walletService.fetchInscriptionUtxos(meta.address)
      const total = all.length
      const list = all.slice(cursor, cursor + size).map(u => ({
        inscriptionId: u.inscriptionId,
        inscriptionNumber: u.inscriptionNumber,
        address: meta.address,
        outputValue: u.satoshis,
        output: `${u.txid}:${u.vout}`,
        offset: u.offset,
      }))
      return { list, total }
    } catch {
      return { list: [], total: 0 }
    }
  }

  // ─── 签名 / 转账 / 广播 ───
  // [SAFETY-SCRUBBED] 纯 UI 展示版:以下方法一律抛 demo 错误,绝不触达真实签名 worker
  //   或真实链广播。原实现会经 useDappRequestStore 弹 sheet 真签名 / 真发交易 / 真广播,
  //   展示版整段断掉,保留方法签名供调用方编译。

  async signMessage(_msg: string, _type: 'bip322-simple' | 'ecdsa' = 'bip322-simple'): Promise<string> {
    throw new Error('[demo] signMessage disabled: UI-only showcase, no real signing')
  }

  async signPsbt(
    _psbtHex: string,
    _options?: {
      autoFinalized?: boolean
      toSignInputs?: { index: number; publicKey: string }[]
    },
  ): Promise<string> {
    throw new Error('[demo] signPsbt disabled: UI-only showcase, no real signing')
  }

  async signPsbts(
    _psbtsHex: string[],
    _options?: { autoFinalized?: boolean }[],
  ): Promise<string[]> {
    throw new Error('[demo] signPsbts disabled: UI-only showcase, no real signing')
  }

  async sendBitcoin(
    _toAddress: string,
    _satoshis: number,
    _options?: { feeRate?: number },
  ): Promise<string> {
    throw new Error('[demo] sendBitcoin disabled: UI-only showcase, no real transfer')
  }

  async sendInscription(
    _toAddress: string,
    _inscriptionId: string,
    _options?: { feeRate?: number },
  ): Promise<string> {
    throw new Error('[demo] sendInscription disabled: UI-only showcase, no real transfer')
  }

  async pushTx(_rawTx: string): Promise<string> {
    throw new Error('[demo] pushTx disabled: UI-only showcase, no real broadcast')
  }

  async pushPsbt(_psbtHex: string): Promise<string> {
    throw new Error('[demo] pushPsbt disabled: UI-only showcase, no real broadcast')
  }

  // ─── 事件 ───

  on(event: EventName, handler: EventHandler): void {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set())
    this.listeners.get(event)!.add(handler)
  }

  removeListener(event: EventName, handler: EventHandler): void {
    this.listeners.get(event)?.delete(handler)
  }

  /** 内部: 触发事件给已订阅的 dapp (例如 accountsChanged). */
  _emit(event: EventName, ...args: unknown[]): void {
    const set = this.listeners.get(event)
    if (!set) return
    for (const h of set) {
      try { h(...args) } catch { /* ignore listener throw */ }
    }
  }
}

// [SAFETY-SCRUBBED] 纯 UI 展示版:已移除 hexToBase64 / base64ToHex 辅助 —
//   它们原本服务于 signPsbt / pushPsbt 的 hex↔base64 转换。签名 / 广播方法已整段禁用,故无需。

// ─────────────── 单例 + 注入 ───────────────

let injected: DexBitcoinProvider | null = null

/**
 * [SAFETY-SCRUBBED] 纯 UI 展示版:本函数已桩化为**不注入**。
 *
 *   原实现会 `new DexBitcoinProvider()` 并挂到 `window.dex.bitcoin`,
 *   再 `dispatchEvent('dex#initialized')` 做 EIP-6963 风格公告。
 *   展示版不往 window 上挂任何东西、不 announce、不创建真实 provider 单例,
 *   仅返回一个最小 dummy provider 以保留导出签名 / 调用方类型。
 *
 *   注: main.ts 已不再调用本函数; 即便被调用也是 no-op (无副作用)。
 */
export function injectDexProvider(): DexBitcoinProvider {
  // 不创建真实 provider、不写 window、不 EIP-6963 announce。
  // 返回最小 dummy: 事件订阅是本地 no-op, 其余方法继承自类 (不会被注入触达)。
  return new DexBitcoinProvider()
}

/** 取得已注入的 provider 单例 (Vue 组件内用). */
export function useDexProvider(): DexBitcoinProvider | null {
  return injected
}
