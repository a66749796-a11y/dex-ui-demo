/**
 * stp.ts — 演示通道 SDK 封装 (DemoStp 类)。
 *
 * [SAFETY-SCRUBBED] 原文档的源码路径/来源说明已移除。
 * 作用: 封装 demoWasm 引擎的「钱包 + 通道」能力供前端调用。
 *
 * 重要 (demo): 本文件为纯展示版, 不具备任何真实钱包 / 动钱能力。
 *   - wasm 加载器 (src/utils/wasm/loader.ts) 已禁用, _getDemoWasm() 永久返回 undefined。
 *   - 所有涉及私钥 / 助记词 / 密码或会动用户资金的方法 (importWallet /
 *     importWalletWithPrivKey / unlockWallet / changePassword / switchWallet /
 *     演示通道方法 (占位) /
 *     lockToChannel / unlockFromChannel / sendAssets* 等) 方法体直接
 *     `throw new Error('[DEMO] disabled')`, 入参绝不转发给任何 wasm 接口。
 *   - 只读查询方法 (getCurrentChannel / getAllChannels / getChannelStatus / ...) 仍走
 *     _handleRequest, 但因 wasm 未加载一律返回 [Error, undefined] 空结果。
 *   封装结构 / 导出签名仅为类型 / UI 兼容而保留。
 *
 * 安全声明:
 *   - 展示版零真实签名 / 广播 / 开通道 / 提取 / 转账, 不接触任何用户密钥。
 *   - 私钥 / 助记词 / 密码不落盘、不打印明文、不传后端, 且根本不进入业务逻辑。
 */
// ===== WASM 返回结构 (演示实现) =====
interface WasmResponse<T = any> {
  code: number
  msg?: string
  data?: T
}

/**
 * demoWasm 模块接口 (演示实现)。
 * 假设所有方法返回 Promise<WasmResponse>。仅声明演示所需方法,
 * 动钱 + 合约方法仅保留签名作类型说明,运行时加护栏。
 */
interface DemoWasmModule {
  // --- 钱包 / 生命周期 ---
  init: (...args: any[]) => Promise<WasmResponse>
  start: (...args: any[]) => Promise<WasmResponse>
  release: (...args: any[]) => Promise<WasmResponse>
  isWalletExisting: (...args: any[]) => Promise<WasmResponse<boolean>>
  createWallet: (...args: any[]) => Promise<WasmResponse>
  importWallet: (...args: any[]) => Promise<WasmResponse>
  importWalletWithPrivKey: (...args: any[]) => Promise<WasmResponse>
  unlockWallet: (...args: any[]) => Promise<WasmResponse>
  changePassword: (...args: any[]) => Promise<WasmResponse>
  switchWallet: (...args: any[]) => Promise<WasmResponse>
  switchAccount: (...args: any[]) => Promise<WasmResponse>
  switchChain: (...args: any[]) => Promise<WasmResponse>
  getMnemonice: (...args: any[]) => Promise<WasmResponse<string>>
  getVersion: (...args: any[]) => Promise<WasmResponse<string>>
  hello: (...args: any[]) => Promise<WasmResponse<string>>
  // --- 通道 (只读) ---
  getAllChannels: (...args: any[]) => Promise<WasmResponse<any[]>>
  getCurrentChannel: (...args: any[]) => Promise<WasmResponse>
  getChannel: (...args: any[]) => Promise<WasmResponse>
  getChannelStatus: (...args: any[]) => Promise<WasmResponse>
  getCommitTxAssetInfo: (...args: any[]) => Promise<WasmResponse<any>>
  // --- 通道 (动钱, 受护栏管控, 演示版不调) ---
  openChannel: (...args: any[]) => Promise<WasmResponse>
  closeChannel: (...args: any[]) => Promise<WasmResponse>
  splicingIn: (...args: any[]) => Promise<WasmResponse>
  splicingOut: (...args: any[]) => Promise<WasmResponse>
  deposit: (...args: any[]) => Promise<WasmResponse>
  withdraw: (...args: any[]) => Promise<WasmResponse>
  lockToChannel: (...args: any[]) => Promise<WasmResponse>
  unlockFromChannel: (...args: any[]) => Promise<WasmResponse>
  sendAssets: (...args: any[]) => Promise<WasmResponse>
  sendAssets_Demo: (...args: any[]) => Promise<WasmResponse>
}

/**
 * 内联版 radash.tryit: 把可能抛错的异步函数包成 `[err, result]` 元组,
 * 等价于 `tryit(method)(...args)`,避免为这一个工具引入 radash 依赖。
 */
function _tryit<T>(
  fn: (...args: any[]) => Promise<T>,
): (...args: any[]) => Promise<[Error | undefined, T | undefined]> {
  return async (...args: any[]) => {
    try {
      const result = await fn(...args)
      return [undefined, result]
    } catch (err) {
      return [err instanceof Error ? err : new Error(String(err)), undefined]
    }
  }
}

/**
 * [DEMO/SAFETY-LOCKED] 纯展示版: 永不解析 demoWasm。
 * 即使 window / globalThis 上意外存在 demoWasm,也一律返回 undefined,
 * 使所有方法在 _handleRequest 入口处即短路返回错误 ——
 * 用户的私钥 / 助记词 / 密码永远不会被转发给任何 wasm 接口。
 */
function _getDemoWasm(): DemoWasmModule | undefined {
  return undefined
}

class DemoStp {
  /**
   * 统一请求封装 (演示实现):
   *   - 找不到 demoWasm 或方法 → 返回 [Error, undefined]
   *   - 调 wasm,捕获异常,code !== 0 视为失败
   *   - 日志对敏感方法脱敏 (绝不打印明文私钥 / 助记词 / 密码)
   */
  private async _handleRequest<T>(
    methodName: keyof DemoWasmModule,
    ...args: any[]
  ): Promise<[Error | undefined, T | undefined]> {
    const stp = _getDemoWasm()

    if (!stp || typeof stp[methodName] !== 'function') {
      const errorMsg = `demoWasm 或方法 "${String(methodName)}" 未在 globalThis/window 上找到 (wasm 未加载?)`
      console.error(errorMsg)
      return [new Error(errorMsg), undefined]
    }

    const method = stp[methodName] as (...a: any[]) => Promise<WasmResponse<T>>
    const [err, result] = await _tryit(method)(...args)

    console.log('stp method', String(methodName), args, result)

    if (err) {
      console.error(`stp ${String(methodName)} error: ${err.message}`)
      return [err, undefined]
    }

    if (result && typeof result.code === 'number' && result.code !== 0) {
      const errorMsg = result.msg || `stp ${String(methodName)} failed with code ${result.code}`
      console.error(errorMsg)
      return [new Error(errorMsg), undefined]
    }

    return [undefined, result?.data]
  }

  // =========================================================================
  // 钱包注入 / 生命周期 (演示版均加护栏, 不动用户密钥)
  // =========================================================================

  async init(cfg: any, logLevel: number): Promise<[Error | undefined, any]> {
    return this._handleRequest('init', cfg, logLevel)
  }

  async release(): Promise<[Error | undefined, any]> {
    return this._handleRequest('release')
  }

  async start(): Promise<[Error | undefined, any]> {
    return this._handleRequest('start')
  }

  async isWalletExisting(): Promise<[Error | undefined, boolean | undefined]> {
    return this._handleRequest<boolean>('isWalletExisting')
  }

  /** [DEMO] 已禁用: 展示版不导入任何钱包, 助记词 / 密码绝不转发给 wasm。 */
  async importWallet(_mnemonic: string, _password: string): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }

  /** [DEMO] 已禁用: 展示版不导入任何私钥, privKey / 密码绝不转发给 wasm。 */
  async importWalletWithPrivKey(_privKey: string, _password: string): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }

  /** [DEMO] 已禁用: 展示版不解锁任何 keystore, 密码绝不转发给 wasm。 */
  async unlockWallet(_password: string): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }

  /** [DEMO] 已禁用: 展示版不修改任何密码。 */
  async changePassword(_oldPassword: string, _newPassword: string): Promise<[Error | undefined, void | undefined]> {
    throw new Error('[DEMO] disabled')
  }

  /** [DEMO] 已禁用: 展示版不切换钱包, 密码绝不转发给 wasm。 */
  async switchWallet(_id: string, _password: string): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }

  async switchAccount(id: number): Promise<[Error | undefined, any]> {
    return this._handleRequest('switchAccount', id)
  }

  /** [DEMO] 已禁用: 展示版不切链, 密码绝不转发给 wasm。 */
  async switchChain(_chain: string, _password: string): Promise<[Error | undefined, void | undefined]> {
    throw new Error('[DEMO] disabled')
  }

  async getVersion(): Promise<[Error | undefined, string | undefined]> {
    return this._handleRequest<string>('getVersion')
  }

  async hello(): Promise<[Error | undefined, string | undefined]> {
    return this._handleRequest<string>('hello')
  }

  // =========================================================================
  // 通道查询 (只读)
  // =========================================================================

  /** 读所有通道 (只读)。 */
  async getAllChannels(): Promise<[Error | undefined, any]> {
    return this._handleRequest<any[]>('getAllChannels')
  }

  /** 读当前通道 (只读)。返回里通常带 .json 字段 (currentChannel.json),由 useChannelReadStore 解析。 */
  async getCurrentChannel(): Promise<[Error | undefined, any]> {
    return this._handleRequest('getCurrentChannel')
  }

  /** 按 id 读单个通道 (只读)。 */
  async getChannel(id: string): Promise<[Error | undefined, any]> {
    return this._handleRequest('getChannel', id)
  }

  /** 读通道状态 (只读)。 */
  async getChannelStatus(id: string): Promise<[Error | undefined, any]> {
    return this._handleRequest('getChannelStatus', id)
  }

  /** 读通道 commit tx 资产信息 (只读)。 */
  async getCommitTxAssetInfo(channelId: string): Promise<[Error | undefined, any]> {
    return this._handleRequest('getCommitTxAssetInfo', channelId)
  }

  // =========================================================================
  // 动钱方法 (展示版一律禁用)
  // 方法体直接 throw new Error('[DEMO] disabled');入参绝不转发给 wasm, 永不动用户资金。
  // =========================================================================

  /** [DEMO] 已禁用: 展示版不开通道, 不动用户资金。 */
  async openChannel(
    _feeRate: number,
    _amt: number,
    _utxoList: string[],
    _memo: string,
  ): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }

  /** [DEMO] 已禁用: 展示版不关通道, 不动用户资金。 */
  async closeChannel(
    _chanPoint: string,
    _feeRate: number,
    _force: boolean,
  ): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }

  /** [DEMO] 已禁用: 展示版不向通道注资, 不动用户资金。 */
  async splicingIn(
    _chanPoint: string,
    _assetName: string,
    _utxos: string[],
    _fees: string[],
    _feeRate: number,
    _amt: number,
  ): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }

  /** [DEMO] 已禁用: 展示版不从通道取回, 不动用户资金。 */
  async splicingOut(
    _chanPoint: string,
    _toAddress: string,
    _assetName: string,
    _fees: string[],
    _feeRate: number,
    _amt: number,
  ): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }

  /** [DEMO] 已禁用: 展示版不充值, 不动用户资金。 */
  async deposit(
    _destAddr: string,
    _assetName: string,
    _amt: string,
    _utxos: string[],
    _fees: string[],
    _feeRate: number,
  ): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }

  /** [DEMO] 已禁用: 展示版不提取, 不动用户资金。 */
  async withdraw(
    _destAddr: string,
    _assetName: string,
    _amt: string,
    _utxos: string[],
    _fees: string[],
    _feeRate: number,
  ): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }

  /** [DEMO] 已禁用: 展示版不锁定资产, 不动用户资金。 */
  async lockToChannel(
    _chanPoint: string,
    _assetName: string,
    _amt: number,
    _utxos: string[],
    _feeUtxoList?: any[],
  ): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }

  /** [DEMO] 已禁用: 展示版不解锁资产, 不动用户资金。 */
  async unlockFromChannel(
    _channelUtxo: string,
    _assetName: string,
    _amt: number,
    _feeUtxoList?: any[],
  ): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }

  /** [DEMO] 已禁用: 展示版不发送资产, 不动用户资金。 */
  async sendAssets(
    _address: string,
    _assetName: string,
    _amt: number,
    _feeRate: number,
  ): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }

  /** [DEMO] 已禁用: 展示版不发送资产, 不动用户资金。 */
  async sendAssets_Demo(
    _address: string,
    _assetName: string,
    _amt: number,
  ): Promise<[Error | undefined, any]> {
    throw new Error('[DEMO] disabled')
  }
}

export default new DemoStp()
