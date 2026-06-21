/**
 * runesApi.ts — Runes 协议服务起点 ( stub)
 *
 * 当前状态: stub 实现, 大部分方法 throw "NotImplemented"
 * 目标: 当后端 (索引器 / hiro / unisat / GeniiData) 接入后, 仅替换实现, 不动调用方
 *
 * 设计原则:
 *   1. 类型先行 — Runes 协议字段定义 (rune ID / etching / mint / edicts)
 *   2. service 接口稳定 — etching/mint/transfer/balance/list 5 个核心方法
 *   3. 数据源解耦 — 后端切换 (hiro/unisat/geniidata) 不影响 UI
 *
 * 参考:
 *   - Casey Rodarmor proposal: https://github.com/ordinals/ord/issues/3257
 *   - ord 实现: https://docs.ordinals.com/runes.html
 */

// ====================================================================
// 类型定义
// ====================================================================

/** Rune ID — 协议层唯一标识 (BLOCK:TX 格式) */
export interface RuneId {
  /** 包含 etching 的区块高度 */
  block: number
  /** etching 在区块内的 tx index */
  tx: number
}

/** Rune ID 字符串化 (例: "840000:1") */
export function runeIdToString(id: RuneId): string {
  return `${id.block}:${id.tx}`
}

export function parseRuneId(s: string): RuneId | null {
  const m = s.match(/^(\d+):(\d+)$/)
  if (!m) return null
  return { block: Number(m[1]), tx: Number(m[2]) }
}

/** Rune 元数据 (来自 etching) */
export interface Rune {
  id: RuneId
  /** 协议名 (大写, 仅 A-Z + bullet •, 例如 UNCOMMON•GOODS) */
  name: string
  /** 显示符号 (1 字符 unicode, 例如 ⧉) */
  symbol?: string
  /** 小数位数 (0~38) */
  divisibility: number
  /** premine 数量 (etching 时铸出, 仅 etching 钱包持有) */
  premine: bigint
  /** open mint 条款 (空 = 不能 mint) */
  terms?: RuneMintTerms
  /** etching 区块时间 (Unix sec) */
  etchedAt: number
  /** etching tx hash */
  etchingTxid: string
  /** 当前总供应 (premine + 已 mint) */
  totalSupply: bigint
  /** 总持有人数 */
  holderCount?: number
}

/** Open mint 条款 */
export interface RuneMintTerms {
  /** 单次 mint 数量 */
  amount: bigint
  /** 最大可 mint 次数 (空 = 无限) */
  cap?: bigint
  /** 已 mint 次数 */
  minted?: bigint
  /** mint 起始高度 (空 = etching 即可 mint) */
  heightStart?: number
  /** mint 截止高度 (空 = 永久) */
  heightEnd?: number
  /** mint 起始相对偏移 (相对 etching 高度) */
  offsetStart?: number
  /** mint 截止相对偏移 */
  offsetEnd?: number
}

/** 用户钱包内单个 rune 余额 */
export interface RuneBalance {
  rune: Rune
  /** 原始数量 (未除以 divisibility) */
  amount: bigint
  /** 持有于哪些 UTXO */
  utxos: Array<{
    txid: string
    vout: number
    amount: bigint
    /** UTXO 的 sat 值 (BTC) */
    satValue: number
  }>
}

/** Edict — 单笔 transfer 内的转账指令 */
export interface RuneEdict {
  /** 哪个 rune (id) */
  id: RuneId
  /** 转多少 (raw amount) */
  amount: bigint
  /** 转给哪个 output index (0 表示 OP_RETURN, 即销毁) */
  output: number
}

/** Etching 输入参数 */
export interface RuneEtchingParams {
  name: string
  symbol?: string
  divisibility: number
  premine?: bigint
  terms?: Omit<RuneMintTerms, 'minted'>
  /** etching 接收 premine 的地址 */
  receiverAddress: string
  /** fee rate (sat/vB) */
  feeRate: number
}

/** Mint 输入参数 */
export interface RuneMintParams {
  runeId: RuneId
  receiverAddress: string
  feeRate: number
}

/** Transfer 输入参数 */
export interface RuneTransferParams {
  fromAddress: string
  edicts: RuneEdict[]
  changeAddress?: string
  feeRate: number
}

// ====================================================================
// 服务接口 (stub)
// ====================================================================

export interface RunesService {
  /** 列表所有已 etch 的 rune (分页, 按市值/时间排序) */
  listRunes(opts?: {
    limit?: number
    offset?: number
    sortBy?: 'market_cap' | 'etched_at' | 'holders' | 'volume_24h'
    search?: string
  }): Promise<{ items: Rune[]; total: number }>

  /** 单个 rune 详情 */
  getRune(idOrName: string | RuneId): Promise<Rune | null>

  /** 用户地址下所有 rune 余额 */
  listBalances(address: string): Promise<RuneBalance[]>

  /** 构造 etching PSBT (待签名) */
  buildEtchingPsbt(params: RuneEtchingParams): Promise<{
    psbtBase64: string
    estimatedFee: number
  }>

  /** 构造 mint PSBT */
  buildMintPsbt(params: RuneMintParams): Promise<{
    psbtBase64: string
    estimatedFee: number
  }>

  /** 构造 transfer PSBT */
  buildTransferPsbt(params: RuneTransferParams): Promise<{
    psbtBase64: string
    estimatedFee: number
  }>
}

// ====================================================================
// Stub 实现 ( 占位)
// ====================================================================

class RunesNotImplementedError extends Error {
  constructor(method: string) {
    super(`Runes ${method} 尚未实现 ( 排期). 详见 /runes 占位 Hub.`)
    this.name = 'RunesNotImplementedError'
  }
}

export const runesService: RunesService = {
  async listRunes() {
    throw new RunesNotImplementedError('listRunes')
  },
  async getRune() {
    throw new RunesNotImplementedError('getRune')
  },
  async listBalances() {
    throw new RunesNotImplementedError('listBalances')
  },
  async buildEtchingPsbt() {
    throw new RunesNotImplementedError('buildEtchingPsbt')
  },
  async buildMintPsbt() {
    throw new RunesNotImplementedError('buildMintPsbt')
  },
  async buildTransferPsbt() {
    throw new RunesNotImplementedError('buildTransferPsbt')
  },
}

/**
 * 检测当前环境是否已激活 Runes 后端
 *
 * UI 应在调用 runesService 前先用此函数判断, 避免触发 NotImplemented.
 *  上线后改为 true.
 */
export function isRunesBackendReady(): boolean {
  return false
}

/**
 * 协议常识 (UI 教育页可用)
 */
export const RUNES_INFO = {
  /** 协议激活高度 (840000 = 2024 减半) */
  activatedAtHeight: 840000,
  activatedAt: '2024-04-20',
  designer: 'Casey Rodarmor',
  /** rune name 字符规则 */
  nameRegex: /^[A-Z•]+$/,
  /** rune name 最小长度 (按高度递减, 起始 13) */
  minNameLengthAtActivation: 13,
  /** divisibility 最大值 */
  maxDivisibility: 38,
  /** Rune symbol 是单 unicode 字符 */
  symbolMaxLength: 1,
  references: {
    proposal: 'https://github.com/ordinals/ord/issues/3257',
    docs: 'https://docs.ordinals.com/runes.html',
    explorer: 'https://geniidata.com/runes',
    market: 'https://magiceden.io/runes',
  },
} as const
