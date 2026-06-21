/**
 * addressValidator — 各链地址格式校验.
 *
 * : 统一散落各处的 startsWith / regex 检测, 防止不完整校验漏过非法地址.
 *
 * 注意: 这些是**格式**校验, 不是 checksum 校验 (需要 bitcoinjs-lib 等 heavyweight 库).
 * 仍可防 90% 误粘贴 (长度 + 字符集 + 前缀). 致命错误还需要发送前端侧签名/后端侧重验.
 */

export type ChainKind = 'btc' | 'evm' | 'sol' | 'tron'

/** BTC 网络. signet 与 testnet 共享地址前缀, 校验上等价处理. */
export type BtcNetwork = 'livenet' | 'testnet' | 'signet'

/**
 * 判断是否 mainnet (主网) BTC 地址.
 *
 * Base58 长度区间 {25,34}: P2PKH/P2SH 标准 26-35 字符 (前缀 + 25-34 后缀).
 * (历史上写过 {25,33}, 漏掉 35 字符 P2SH, 已修.)
 */
export function isMainnetBtcAddress(a: string): boolean {
  if (/^1[1-9A-HJ-NP-Za-km-z]{25,34}$/.test(a)) return true
  if (/^3[1-9A-HJ-NP-Za-km-z]{25,34}$/.test(a)) return true
  if (/^bc1q[ac-hj-np-z02-9]{38,58}$/i.test(a)) return true
  if (/^bc1p[ac-hj-np-z02-9]{38,58}$/i.test(a)) return true
  return false
}

/** 判断是否 testnet/signet BTC 地址. */
export function isTestnetBtcAddress(a: string): boolean {
  if (/^[mn][1-9A-HJ-NP-Za-km-z]{25,34}$/.test(a)) return true
  if (/^2[1-9A-HJ-NP-Za-km-z]{25,34}$/.test(a)) return true
  if (/^tb1q[ac-hj-np-z02-9]{38,58}$/i.test(a)) return true
  if (/^tb1p[ac-hj-np-z02-9]{38,58}$/i.test(a)) return true
  return false
}

/** BTC 地址格式校验 (任意网络通过即接受). */
export function isValidBtcAddress(s: string): boolean {
  const a = s.trim()
  if (!a) return false
  return isMainnetBtcAddress(a) || isTestnetBtcAddress(a)
}

/**
 * 网络感知的 BTC 地址校验.
 *
 * 用于钱包当前在 testnet 时拒绝粘贴 mainnet 地址 (避免误以为成功后调用拉数据 404).
 *
 * @param s 输入地址
 * @param network 当前网络
 */
export function isValidBtcAddressForNetwork(s: string, network: BtcNetwork): boolean {
  const a = s.trim()
  if (!a) return false
  if (network === 'livenet') return isMainnetBtcAddress(a)
  // testnet 与 signet 地址前缀相同
  return isTestnetBtcAddress(a)
}

/** EVM (Ethereum / BSC / Polygon / Arbitrum / etc). 仅校验格式, 不验 EIP-55 checksum. */
export function isValidEvmAddress(s: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(s.trim())
}

/** Solana (Base58, 32-44 char). */
export function isValidSolAddress(s: string): boolean {
  const a = s.trim()
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)
}

/** Tron (Base58, T 开头, 34 char). */
export function isValidTronAddress(s: string): boolean {
  return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(s.trim())
}

/** 根据链类型派发. */
export function isValidAddress(address: string, kind: ChainKind): boolean {
  switch (kind) {
    case 'btc': return isValidBtcAddress(address)
    case 'evm': return isValidEvmAddress(address)
    case 'sol': return isValidSolAddress(address)
    case 'tron': return isValidTronAddress(address)
    default: return false
  }
}

/** 易读的错误提示 (针对无效地址). */
export function addressErrorMsg(address: string, kind: ChainKind): string {
  const a = address.trim()
  if (!a) return '请输入接收地址'
  switch (kind) {
    case 'btc':
      return '比特币地址格式无效 (支持 1/3/bc1q/bc1p 及 testnet tb1q/tb1p/m/n/2)'
    case 'evm':
      if (!a.startsWith('0x')) return 'EVM 地址必须以 0x 开头'
      if (a.length !== 42) return `EVM 地址长度应为 42 (当前 ${a.length})`
      return 'EVM 地址包含非法字符 (仅 0-9 a-f)'
    case 'sol':
      return 'Solana 地址无效 (应为 32-44 位 Base58)'
    case 'tron':
      if (!a.startsWith('T')) return 'TRON 地址应以 T 开头'
      return 'TRON 地址长度应为 34 (Base58)'
    default:
      return '地址格式无效'
  }
}

/** 金额校验. 返回 null 表示有效, 否则返回错误信息. */
export interface AmountValidateOptions {
  /** 最小金额 (含). 默认 0, 需要 > 0. */
  min?: number
  /** 最大金额 (含). 不指定表示无上限. */
  max?: number
  /** 最多小数位. 默认 8 (BTC). */
  maxDecimals?: number
}

export function validateAmount(raw: string, opts: AmountValidateOptions = {}): string | null {
  const s = String(raw ?? '').trim()
  if (!s) return '请输入金额'
  if (!/^\d+(\.\d+)?$/.test(s)) return '金额格式无效 (仅数字 + 小数点)'
  const n = parseFloat(s)
  if (!isFinite(n)) return '金额无效'
  const min = opts.min ?? 0
  if (n <= min) return min === 0 ? '金额必须大于 0' : `金额必须大于 ${min}`
  if (opts.max != null && n > opts.max) return `超过可用余额 ${opts.max}`
  const maxDec = opts.maxDecimals ?? 8
  const decPart = s.split('.')[1] ?? ''
  if (decPart.length > maxDec) return `小数位数不能超过 ${maxDec}`
  return null
}
