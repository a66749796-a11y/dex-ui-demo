/**
 * 智能 URI 识别 - 把扫描到的任意字符串识别为对应类型
 *
 * 支持类型:
 *   - WalletConnect URI    (wc:xxx@2?...)
 *   - BIP21                (bitcoin:bc1q...?amount=0.5)
 *   - EIP-681              (ethereum:0xabc...@1?value=...)
 *   - Solana Pay           (solana:address?amount=...)
 *   - UR / xpub            (Keystone air-gapped)
 *   - 纯 BTC 地址          (bc1q.../1.../3...)
 *   - 纯 EVM 地址          (0x40 hex)
 *   - 纯 Solana 地址       (Base58 32-44)
 *   - BIP39 助记词         (12/15/18/21/24 词)
 *   - WIF / hex 私钥
 *   - https URL
 *   - 未知字符串
 *
 * 用法:
 *   const parsed = parseScannedUri(value)
 *   parsed.kind        // 'walletconnect' | 'bip21' | ...
 *   parsed.address     // 提取的地址
 *   parsed.amount      // 金额 (如有)
 *   parsed.params      // 原始查询参数
 *   parsed.targetRoute // 推荐跳转路径 (含 query)
 */

export type UriKind =
  | 'walletconnect'
  | 'bip21'
  | 'eip681'
  | 'solana-pay'
  | 'ur'
  | 'xpub'
  | 'btc-address'
  | 'evm-address'
  | 'solana-address'
  | 'tron-address'
  | 'mnemonic'
  | 'private-key'
  | 'url'
  | 'dex-l2-invoice'
  | 'unknown'

export interface ParsedUri {
  kind: UriKind
  raw: string
  /** 主要值: 地址 / xpub / wc URI 等 */
  value: string
  /** 链网络 (如可推断) */
  chain?: 'bitcoin' | 'ethereum' | 'bsc' | 'solana' | 'tron' | 'polygon' | 'arbitrum' | 'optimism' | string
  /** 解析出的金额 */
  amount?: string
  /** 备注 / 标签 */
  label?: string
  /** message / memo */
  message?: string
  /** 原始查询参数 */
  params: Record<string, string>
  /** 推荐跳转路径 + query */
  targetRoute?: string
  /** 简短描述 (UI 显示用) */
  description: string
}

const HEX64 = /^[0-9a-fA-F]{64}$/
const HEX_VARIES = /^[0-9a-fA-F]{32,128}$/
const EVM_ADDR  = /^0x[a-fA-F0-9]{40}$/
const BTC_BECH32 = /^(bc1|tb1)[a-z0-9]{14,90}$/i
const BTC_LEGACY = /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/
const SOL_BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const TRON_ADDR  = /^T[1-9A-HJ-NP-Za-km-z]{33}$/
const XPUB       = /^([xyz]|tpub)pub[a-zA-Z0-9]{50,}$/i
const WIF_KEY    = /^[5KL][1-9A-HJ-NP-Za-km-z]{50,51}$/

// 修复 (Bug 220): raw 长度硬上限. 二维码扫描 / 剪贴板粘贴均可能携带攻击者
//   注入的超长字符串, 让所有 regex test + split 在 megabytes 上跑一遍, 内存
//   暴涨 + UI hang. WalletConnect URI 通常 < 500B; BIP21 < 200B; 助记词 < 200B;
//   xpub < 120B. 8KB 上限远超合理使用, 远低于内存爆炸阈值.
const PARSE_URI_MAX_LEN = 8_192

export function parseScannedUri(input: string): ParsedUri {
  // 修复 (Bug 220): 入参超长直接返 unknown, 防 DoS.
  if (typeof input !== 'string' || input.length > PARSE_URI_MAX_LEN) {
    return {
      kind: 'unknown',
      raw: '',
      value: '',
      params: {},
      description: typeof input !== 'string' ? '未知格式' : `输入过长 (>${PARSE_URI_MAX_LEN} chars)`,
    }
  }
  const raw = input.trim()
  const empty: ParsedUri = {
    kind: 'unknown',
    raw,
    value: raw,
    params: {},
    description: '未知格式',
  }
  if (!raw) return empty

  // 1. WalletConnect
  if (/^wc:[a-z0-9-]+@\d+\?/i.test(raw)) {
    return {
      kind: 'walletconnect',
      raw,
      value: raw,
      params: parseQuery(raw.split('?')[1] || ''),
      targetRoute: `/dapp/walletconnect?uri=${encodeURIComponent(raw)}`,
      description: 'WalletConnect 连接请求',
    }
  }

  // 2. UR (Keystone air-gap)
  if (/^ur:[a-z-]+\//i.test(raw)) {
    return {
      kind: 'ur',
      raw,
      value: raw,
      params: {},
      targetRoute: `/wallet/hardware?ur=${encodeURIComponent(raw)}`,
      description: 'Keystone UR 二维码',
    }
  }

  // 3. xpub / ypub / zpub / tpub
  if (XPUB.test(raw)) {
    return {
      kind: 'xpub',
      raw,
      value: raw,
      params: {},
      targetRoute: `/wallet/watch/add?xpub=${encodeURIComponent(raw)}`,
      description: '扩展公钥 (xpub)',
    }
  }

  // 4. BIP21 / EIP-681 / Solana Pay (含 scheme)
  const schemeMatch = raw.match(/^([a-z]+):([^?]+)(?:\?(.*))?$/i)
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase()
    const target = schemeMatch[2]
    const params = parseQuery(schemeMatch[3] || '')

    if (scheme === 'bitcoin') {
      return {
        kind: 'bip21',
        raw,
        value: target,
        chain: 'bitcoin',
        amount: params.amount,
        label: params.label,
        message: params.message,
        params,
        // : amount 必须 encode, 防 URL 注入 (`amount=0.5&evil=true` → 多余 query)
        targetRoute: `/send?address=${encodeURIComponent(target)}${params.amount ? `&amount=${encodeURIComponent(params.amount)}` : ''}`,
        description: `Bitcoin 收款${params.amount ? ` ${params.amount} BTC` : ''}`,
      }
    }
    if (scheme === 'ethereum') {
      // EIP-681: ethereum:<addr>[@<chainId>]/[transfer]?value=...&address=...
      const [addr, chainPart] = target.split('@')
      const chainId = chainPart?.split('/')[0]
      const chain = chainIdToName(chainId)
      return {
        kind: 'eip681',
        raw,
        value: addr,
        chain,
        amount: params.value || params.amount,
        params,
        targetRoute: `/send?address=${encodeURIComponent(addr)}&chain=${chain || 'ethereum'}`,
        description: `${chain || 'Ethereum'} 收款`,
      }
    }
    if (scheme === 'solana') {
      return {
        kind: 'solana-pay',
        raw,
        value: target,
        chain: 'solana',
        amount: params.amount,
        label: params.label,
        message: params.message,
        params,
        // : amount 必须 encode, 防 URL 注入
        targetRoute: `/send?address=${encodeURIComponent(target)}&chain=solana${params.amount ? `&amount=${encodeURIComponent(params.amount)}` : ''}`,
        description: `Solana 收款${params.amount ? ` ${params.amount} SOL` : ''}`,
      }
    }
    if (scheme === 'demo') {
      // 通用收款占位 scheme: demo:<id>?amt=<units>&memo=<text>
      // 演示占位实现, 不绑定任何具体支付协议.
      const merged: Record<string, string> = { ...params }
      const amt = merged.amt || merged.amount
      const memo = merged.memo || merged.label
      return {
        kind: 'dex-l2-invoice',
        raw,
        value: raw,
        chain: 'dex-l2',
        amount: amt,
        message: memo,
        params: merged,
        targetRoute: `/dex-l2?invoice=${encodeURIComponent(raw)}`,
        description: `收款${amt ? ` · ${amt}` : ''}${memo ? ` · ${memo}` : ''}`,
      }
    }
    if (scheme === 'http' || scheme === 'https') {
      return {
        kind: 'url',
        raw,
        value: raw,
        params,
        targetRoute: `/dapp/browser?url=${encodeURIComponent(raw)}`,
        description: `网页 ${target}`,
      }
    }
  }

  // 5. 纯地址 (按链格式优先级)
  if (BTC_BECH32.test(raw) || BTC_LEGACY.test(raw)) {
    return {
      kind: 'btc-address',
      raw,
      value: raw,
      chain: 'bitcoin',
      params: {},
      targetRoute: `/send?address=${encodeURIComponent(raw)}&chain=bitcoin`,
      description: 'Bitcoin 地址',
    }
  }
  if (EVM_ADDR.test(raw)) {
    return {
      kind: 'evm-address',
      raw,
      value: raw,
      chain: 'ethereum',
      params: {},
      targetRoute: `/send?address=${encodeURIComponent(raw)}&chain=ethereum`,
      description: 'EVM 地址 (Ethereum / BSC / Polygon)',
    }
  }
  if (TRON_ADDR.test(raw)) {
    return {
      kind: 'tron-address',
      raw,
      value: raw,
      chain: 'tron',
      params: {},
      targetRoute: `/send?address=${encodeURIComponent(raw)}&chain=tron`,
      description: 'Tron 地址',
    }
  }
  if (SOL_BASE58.test(raw) && !raw.includes(' ')) {
    return {
      kind: 'solana-address',
      raw,
      value: raw,
      chain: 'solana',
      params: {},
      targetRoute: `/send?address=${encodeURIComponent(raw)}&chain=solana`,
      description: 'Solana 地址',
    }
  }

  // 6. BIP39 助记词
  const words = raw.split(/\s+/).filter(Boolean)
  if ([12, 15, 18, 21, 24].includes(words.length) && words.every(w => /^[a-z]+$/i.test(w))) {
    return {
      kind: 'mnemonic',
      raw,
      value: raw,
      params: {},
      targetRoute: `/wallet/import?mnemonic=${encodeURIComponent(raw)}`,
      description: `BIP39 助记词 (${words.length} 词)`,
    }
  }

  // 7. WIF / hex 私钥
  if (WIF_KEY.test(raw) || HEX64.test(raw) || (HEX_VARIES.test(raw) && raw.length >= 32)) {
    return {
      kind: 'private-key',
      raw,
      value: raw,
      params: {},
      targetRoute: `/wallet/import?privateKey=${encodeURIComponent(raw)}`,
      description: '私钥',
    }
  }

  // 8. URL (无 scheme)
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(raw) && !raw.includes(' ')) {
    return {
      kind: 'url',
      raw,
      value: raw,
      params: {},
      targetRoute: `/dapp/browser?url=${encodeURIComponent('https://' + raw)}`,
      description: `网页 ${raw}`,
    }
  }

  // 9. unknown
  return empty
}

// === Helpers ===

function parseQuery(qs: string): Record<string, string> {
  const out: Record<string, string> = {}
  if (!qs) return out
  // 修复 (Bug 223): query 段拆分上限. raw 整体已 cap 到 8KB, 但 split('&') 仍能
  //   产出大量 part (例如 attacker 灌满 8KB 的 '&'), 加 parts cap.
  const parts = qs.split('&', 64)
  for (const part of parts) {
    if (!part || part.length > 1024) continue  // 单 part 过大丢弃 (合理 < 256).
    const eq = part.indexOf('=')
    const k = eq >= 0 ? part.slice(0, eq) : part
    const v = eq >= 0 ? part.slice(eq + 1) : ''
    if (!k || k.length > 64) continue  // key 长度限制.
    try {
      const dk = decodeURIComponent(k)
      const dv = decodeURIComponent(v)
      if (dv.length > 1024) continue  // value 长度限制.
      out[dk] = dv
    } catch {
      // decodeURIComponent 抛 URIError (含 % 但不合法), 跳过.
    }
  }
  return out
}

function chainIdToName(id?: string): string | undefined {
  if (!id) return 'ethereum'
  switch (id) {
    case '1':     return 'ethereum'
    case '56':    return 'bsc'
    case '137':   return 'polygon'
    case '42161': return 'arbitrum'
    case '10':    return 'optimism'
    case '43114': return 'avalanche'
    case '250':   return 'fantom'
    default:      return 'ethereum'
  }
}
