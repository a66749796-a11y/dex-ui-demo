/**
 * Lightning Network 服务 — 纯展示 demo 版本.
 *
 * [DEMO] 原版走 mempool.space 公开 LN API (statistics/latest + nodes/rankings)
 * 拉取全网 LN 统计. 展示版已掐断所有真实网络 I/O:
 *   - getLightningStats() 返回类型匹配的空 mock (全 0), 让 LN 页面渲染"空数据".
 *   - Bolt11 解析 (parseBolt11) 为纯本地逻辑, 不触网, 完整保留.
 *   - 格式化 helper (formatLnCapacity / formatLnCount) 为纯本地逻辑, 完整保留.
 */

export interface LightningStats {
  /** 全网总容量 (sat) */
  total_capacity: number
  /** 通道数 */
  channel_count: number
  /** 节点数 */
  node_count: number
  /** 平均通道容量 */
  avg_capacity: number
  /** 平均费率 (ppm) */
  avg_fee_rate: number
  /** 平均基础费 (msat) */
  avg_base_fee_mtokens: number
  /** Tor / clearnet 节点比例 */
  tor_nodes?: number
  clearnet_nodes?: number
  unannounced_nodes?: number
  /** 数据更新时间 */
  added: string
}

interface FetchOpts {
  signal?: AbortSignal
}

/**
 * [DEMO] 读取类: 原版 GET mempool.space /v1/lightning/statistics/latest.
 * 展示版掐断真实网络请求, 返回类型匹配的空 mock (全 0), 让 LN 统计页面
 * 渲染"空数据"而非抛未捕获错误.
 */
export async function getLightningStats(_opts?: FetchOpts): Promise<LightningStats> {
  return {
    total_capacity: 0,
    channel_count: 0,
    node_count: 0,
    avg_capacity: 0,
    avg_fee_rate: 0,
    avg_base_fee_mtokens: 0,
    tor_nodes: undefined,
    clearnet_nodes: undefined,
    unannounced_nodes: undefined,
    added: '',
  }
}

/**
 * 简化版 Bolt11 invoice 解析.
 *
 * 标准格式: lnbc{amount}{multiplier}1{timestamp+tagged_fields+signature}
 * 例: lnbc25u1p0xxx... = 2500 sats invoice
 *
 * 当前仅提取:
 *   - 网络 (mainnet=lnbc / testnet=lntb / regtest=lnbcrt)
 *   - amount (sat)
 *
 * 完整解析 (description / payee_pubkey / payment_hash / expiry) 待接入
 * `bolt11` npm 包.
 */
export interface Bolt11Parsed {
  network: 'mainnet' | 'testnet' | 'regtest' | 'unknown'
  amountSat: number | null  // null = 未指定金额 (any-amount invoice)
  /** 原始 invoice */
  raw: string
  /** 是否有效 (基本格式校验) */
  valid: boolean
  /** 错误信息 (如果 valid=false) */
  error?: string
}

const MULTIPLIERS: Record<string, number> = {
  'p': 1e-12,  // pico
  'n': 1e-9,   // nano
  'u': 1e-6,   // micro
  'm': 1e-3,   // milli
}

// 修复 (Bug 150): Bolt11 invoice 标准最长 ~1024 chars (BIP-0021 spec). 加 cap
//                防 attacker / 恶意 dApp 传 1MB 字符串让 toLowerCase + regex 卡死.
const BOLT11_MAX_LEN = 2_048

export function parseBolt11(invoice: string): Bolt11Parsed {
  // 修复 (Bug 150): 入参类型 + 长度校验.
  if (typeof invoice !== 'string') {
    return { network: 'unknown', amountSat: null, raw: '', valid: false, error: '非字符串' }
  }
  if (invoice.length > BOLT11_MAX_LEN) {
    return { network: 'unknown', amountSat: null, raw: '', valid: false, error: `invoice 过长 (>${BOLT11_MAX_LEN} chars)` }
  }
  const lower = invoice.toLowerCase().trim()
  const result: Bolt11Parsed = {
    network: 'unknown',
    amountSat: null,
    raw: invoice,
    valid: false,
  }

  if (!lower.startsWith('ln')) {
    result.error = '不是 Lightning invoice (应以 lnbc / lntb / lnbcrt 开头)'
    return result
  }

  // 检测网络 prefix
  let prefix = ''
  if (lower.startsWith('lnbcrt')) {
    result.network = 'regtest'
    prefix = 'lnbcrt'
  } else if (lower.startsWith('lnbc')) {
    result.network = 'mainnet'
    prefix = 'lnbc'
  } else if (lower.startsWith('lntb')) {
    result.network = 'testnet'
    prefix = 'lntb'
  } else {
    result.error = '未知网络 prefix'
    return result
  }

  // 提取 amount: prefix 后, 直到 '1' 分隔符
  const afterPrefix = lower.slice(prefix.length)
  const sep = afterPrefix.indexOf('1')
  if (sep === -1) {
    result.error = '缺失分隔符 1'
    return result
  }
  const amountPart = afterPrefix.slice(0, sep)
  if (!amountPart) {
    // 未指定金额 (any-amount invoice, 例 lnbc1p...)
    result.amountSat = null
    result.valid = true
    return result
  }

  // 解析数字 + 后缀 multiplier
  // 修复 (Bug 151): amount 数字部分限制 18 位 (够覆盖 21M BTC * 1e12 = 2.1e19).
  //                超长数字 parseInt 溢出 IEEE 754, 用户钱包可能显示假金额.
  const m = amountPart.match(/^(\d{1,18})([pnum]?)$/)
  if (!m) {
    result.error = `amount 格式错误: ${amountPart}`
    return result
  }
  const num = parseInt(m[1] ?? '0', 10)
  const mult = m[2] ?? ''
  let btc: number
  if (mult === '') {
    btc = num  // 无 multiplier = BTC 整数 (罕见, 通常会有)
  } else if (MULTIPLIERS[mult] !== undefined) {
    btc = num * (MULTIPLIERS[mult] ?? 1)
  } else {
    result.error = `未知 multiplier: ${mult}`
    return result
  }

  // 修复 (Bug 151): sanity check — 21M BTC = 2.1e15 sats 是绝对上限.
  const sats = Math.round(btc * 1e8)
  if (!isFinite(sats) || sats < 0 || sats > 2.1e15) {
    result.error = `amount 超出范围: ${sats}`
    return result
  }
  result.amountSat = sats
  result.valid = true
  return result
}

/** 格式化 LN 容量 (sats) */
export function formatLnCapacity(sats: number): string {
  // 修复 (Bug 333): NaN/Infinity 防御.
  if (typeof sats !== 'number' || !isFinite(sats) || sats <= 0) return '0 BTC'
  const btc = sats / 1e8
  if (btc >= 1000) return `${(btc / 1000).toFixed(2)}k BTC`
  if (btc >= 1) return `${btc.toFixed(2)} BTC`
  return `${(btc * 1000).toFixed(2)}m BTC`
}

/** 格式化通道/节点数 */
export function formatLnCount(n: number): string {
  if (typeof n !== 'number' || !isFinite(n) || n <= 0) return '0'
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return n.toLocaleString()
}
