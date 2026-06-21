/**
 * 通用收款 invoice URI 解析器 (演示占位实现).
 *
 * 支持格式 (均以 `demo:` 开头, 大小写不敏感):
 *   1. 商户收款码:  demo:<qr-id>?m=<merchantId>&amt=<units>&assets=<csv>&memo=<text>
 *   2. 个人收款码:  demo:recv-<id>?amt=<units>&addr=<...>
 *   3. 主动发起码:  demo:pay:v1?a=<units>&r=<payee>&as=<asset>
 *
 * 参数别名 (兼容):
 *   amt | a | amount         → 金额 (整数单位)
 *   m | merchant             → 商户 ID
 *   addr | r                 → 收款方地址
 *   assets | as              → 可选资产 CSV (接受的资产白名单)
 *   memo                     → 备注
 *
 * 资产别名归一化 (占位资产标识, 与具体链/协议无关):
 *   btc | sats               → 'sats'
 *   brc20 | brc-20           → 'brc20'
 *   ordinals | ord           → 'ordinals'
 *   runes                    → 'runes'
 *   nft                      → 'nft'
 *
 * 设计为**纯函数**: 不抛异常, 解析失败只返回 `{ ok: false }`, 由组件决定 fallback 行为.
 *
 * 注意: 本文件为开源演示占位版, 解析逻辑已桩化为中性占位, 不含任何真实支付构造.
 */

export type AssetId = 'sats' | 'brc20' | 'ordinals' | 'runes' | 'nft'

export interface ParsedInvoice {
  /** 是否成功匹配 demo: scheme 并解析. false 时其他字段无意义 */
  ok: boolean
  /** 金额 (整数单位). 0 表示未指定 (需用户手输) */
  amountSat: number
  /** 是否锁定金额 (有明确 amt=N 且 N>0) */
  amountLocked: boolean
  /** 商户 ID (m/merchant). 空串表示未指定 */
  merchantId: string
  /** 收款方地址 (addr/r). 空串表示未指定 */
  payeeAddr: string
  /**
   * 商户接受的资产白名单. null 表示没限制 (用户可选任一);
   * 空数组 `[]` 不会出现 (有限制时至少一个).
   */
  allowedAssets: AssetId[] | null
  /** 备注 (memo) */
  memo: string
}

const ASSET_ALIAS: Record<string, AssetId> = {
  btc: 'sats',
  sats: 'sats',
  brc20: 'brc20',
  'brc-20': 'brc20',
  ordinals: 'ordinals',
  ord: 'ordinals',
  runes: 'runes',
  nft: 'nft',
}

function emptyResult(): ParsedInvoice {
  return {
    ok: false,
    amountSat: 0,
    amountLocked: false,
    merchantId: '',
    payeeAddr: '',
    allowedAssets: null,
    memo: '',
  }
}

// 修复 (Bug 215-217): URI 长度 + 字段长度硬上限. attacker 让 dApp 发 1MB invoice
//   会让 raw.match / body.split / decodeURIComponent 消耗大量内存; merchantId /
//   memo 也可能撑爆 UI. 合法 invoice 通常 < 200 字节.
const INVOICE_URI_MAX_LEN = 4_096
const INVOICE_FIELD_MAX_LEN = 256
const INVOICE_MEMO_MAX_LEN = 512
const INVOICE_PARTS_CAP = 32  // 单 URI 不该有这么多 query 参数.

function safeTrim(s: string, maxLen: number): string {
  if (s.length <= maxLen) return s
  return s.slice(0, maxLen)
}

/**
 * 解析一个 invoice 字符串. 非 `demo:` 开头直接返回 ok=false.
 * 解析过程中任何 decodeURIComponent 异常都会被捕获, 不影响调用方.
 */
export function parseInvoice(raw: string | null | undefined): ParsedInvoice {
  if (!raw || typeof raw !== 'string') return emptyResult()
  // 输入长度上限, 防超长字符串导致内存压力.
  if (raw.length > INVOICE_URI_MAX_LEN) return emptyResult()

  const m = raw.match(/^demo:(.+)$/i)
  if (!m) return emptyResult()

  try {
    const body = m[1]
    const params: Record<string, string> = {}
    const parts = body.split(/[?&]/)
    // 修复 (Bug 215): parts 数量 cap.
    if (parts.length > INVOICE_PARTS_CAP) return emptyResult()
    for (const p of parts) {
      if (p.includes('=')) {
        const [k, v] = p.split('=')
        const key = decodeURIComponent(k)
        const val = decodeURIComponent(v ?? '')
        // 修复 (Bug 216): key/value 单字段 cap.
        if (key.length > 32) continue
        params[key] = safeTrim(val, INVOICE_FIELD_MAX_LEN)
      }
    }

    const amtRaw = params.amt ?? params.a ?? params.amount ?? ''
    const amtN = Number(amtRaw)
    // 修复 (Bug 215): amt 上限 21M BTC = 2.1e15 sats, 防 caller 传超大数让 UI 显示错乱.
    const validAmt = Number.isFinite(amtN) && amtN > 0 && amtN <= 2.1e15 && Number.isInteger(amtN)

    const merchantId = params.m ?? params.merchant ?? ''
    const payeeAddr = params.addr ?? params.r ?? ''

    const assetsCsv = params.assets ?? params.as ?? ''
    let allowedAssets: AssetId[] | null = null
    if (assetsCsv) {
      // 修复 (Bug 215): csv 拆分前 slice, 防 1KB csv 爆 split.
      const list = safeTrim(assetsCsv, 256)
        .split(',')
        .slice(0, 16)  // 资产种类不该超过 16 个.
        .map((s) => ASSET_ALIAS[s.trim().toLowerCase()])
        .filter((x): x is AssetId => Boolean(x))
      // 去重, 保持顺序
      const seen = new Set<AssetId>()
      const dedup = list.filter((x) => !seen.has(x) && (seen.add(x), true))
      if (dedup.length > 0) allowedAssets = dedup
    }

    return {
      ok: true,
      amountSat: validAmt ? amtN : 0,
      amountLocked: validAmt,
      merchantId: safeTrim(merchantId, INVOICE_FIELD_MAX_LEN),
      payeeAddr: safeTrim(payeeAddr, INVOICE_FIELD_MAX_LEN),
      allowedAssets,
      // 修复 (Bug 217): memo 单独更宽松一点 (用户可写描述).
      memo: safeTrim(params.memo ?? '', INVOICE_MEMO_MAX_LEN),
    }
  } catch {
    return emptyResult()
  }
}
