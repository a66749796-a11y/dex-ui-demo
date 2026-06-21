/**
 * nodeApi.ts — 统一 API 层 (纯 UI 展示版).
 *
 * [SAFETY-SCRUBBED] 本文件原本连接真实节点/索引器后端。
 * 开源展示版已彻底中性化:所有 fetch helper 直接抛错/返回空,
 * 绝不发起任何真实网络请求 (mock-only)。真实后端地址/部署细节已移除。
 *
 * 逻辑分层 (仅技术 key, 不指向任何真实主机, 全部为演示占位):
 *   Bitcoin Core JSON-RPC  (demo: 已禁用)
 *   BRC-20 REST API         (demo: 已禁用)
 *   BTC 主网数据源 (演示)    (demo: 已禁用)
 *   演示链数据源 (演示)      (demo: 已禁用)
 *
 * 命名约定:
 *   - 用户可见: "BTC 主网" / "演示链" / "演示撮合层"
 *   - 代码内 layer:'l1'|'l2' 是技术 key, 保留
 */

// ════════════════════════════════════════════
//  Bitcoin Core JSON-RPC
// ════════════════════════════════════════════

// [SAFETY-SCRUBBED] 真实 Bitcoin Core JSON-RPC 端点已移除 (mock-only demo).
// 原 const BTC_RPC / RpcResult / rpcId / timeoutSignal 等真实请求脚手架已删除.

async function btcRpc<T = any>(_method: string, _params: any[] = []): Promise<T> {
  // [SAFETY-SCRUBBED] mock-only demo: 绝不向真实 Bitcoin Core RPC 节点发请求/广播.
  // 真实 fetch(JSON-RPC) 调用体已删除 — 去掉 throw 也无法复活真实 I/O.
  markNodeUnavailable()
  throw new Error('[demo] Bitcoin Core RPC disabled (mock-only build)')
}

// --- 常用 RPC 封装 ---

export interface BlockchainInfo {
  blocks: number
  headers: number
  verificationprogress: number
  initialblockdownload: boolean
  size_on_disk: number
  chain: string
}

export async function getBlockchainInfo(): Promise<BlockchainInfo> {
  return btcRpc<BlockchainInfo>('getblockchaininfo')
}

export async function getBlockCount(): Promise<number> {
  return btcRpc<number>('getblockcount')
}

export interface FeeEstimate {
  feerate?: number  // BTC/kB
  errors?: string[]
  blocks: number
}

export async function estimateSmartFee(confTarget: number = 6): Promise<FeeEstimate> {
  return btcRpc<FeeEstimate>('estimatesmartfee', [confTarget])
}

/** 获取实时推荐费率 (sat/vB)，返回多档 */
export async function getFeeRates(): Promise<{ fast: number; medium: number; slow: number }> {
  if (!isNodeAvailable()) throw new Error('Node unavailable')
  const [fast, medium, slow] = await Promise.all([
    estimateSmartFee(1),
    estimateSmartFee(6),
    estimateSmartFee(24),
  ])
  // feerate 单位是 BTC/kB → 转 sat/vB: × 1e8 / 1000
  const toSatVb = (fe: FeeEstimate) => {
    if (!fe.feerate || fe.feerate <= 0) return 1
    return Math.ceil(fe.feerate * 1e8 / 1000)
  }
  return {
    fast: toSatVb(fast),
    medium: toSatVb(medium),
    slow: toSatVb(slow),
  }
}

/** 广播已签名交易 */
export async function sendRawTransaction(txHex: string): Promise<string> {
  return btcRpc<string>('sendrawtransaction', [txHex])
}

/** 获取 UTXO (通过 scantxoutset 或 listunspent — 需要钱包或 descriptor) */
export async function getAddressUtxos(address: string): Promise<any[]> {
  // [SAFETY] address 严校验: 合法 BTC 地址只含 [a-zA-Z0-9], 严校验防注入 (演示).
  if (typeof address !== 'string' || !/^[a-zA-Z0-9]+$/.test(address)) return []
  if (address.length < 14 || address.length > 100) return []
  // 后端接口 (演示): 按地址查询 UTXO
  try {
    const result = await btcRpc<{ unspents: any[]; total_amount: number }>(
      'scantxoutset',
      ['start', [`addr(${address})`]]
    )
    return result.unspents.map(u => ({
      txid: u.txid,
      vout: u.vout,
      value: Math.round(u.amount * 1e8), // BTC → sats
      scriptPubKey: u.scriptPubKey,
      height: u.height,
    }))
  } catch {
    // 后端接口 (演示) 不可用时返回空
    return []
  }
}

/** 获取地址总余额 (sats) */
export async function getAddressBalance(address: string): Promise<number> {
  const utxos = await getAddressUtxos(address)
  return utxos.reduce((sum, u) => sum + u.value, 0)
}

// ════════════════════════════════════════════
//  BRC-20 API
// ════════════════════════════════════════════

// [SAFETY-SCRUBBED] 真实 BRC-20 indexer 端点已移除 (mock-only demo).

async function brc20Get<T = any>(_path: string, _retries = 3): Promise<T> {
  // [SAFETY-SCRUBBED] mock-only demo: 绝不向真实 BRC-20 indexer 发请求.
  // 真实 fetch + 重试/退避调用体已删除 — 去掉 throw 也无法复活真实 I/O.
  throw new Error('[demo] BRC-20 API disabled (mock-only build)')
}

export async function getBrc20DbVersion(): Promise<number> {
  const v = await brc20Get<number>('demo-api/db-version')
  return v
}

export async function getBrc20BlockHeight(): Promise<number | null> {
  return brc20Get<number | null>('demo-api/block-height')
}

export interface Brc20Balance {
  ticker: string
  overall_balance: string
  available_balance: string
  transferable_balance: string
}

export async function getBrc20Balance(address: string, ticker: string): Promise<Brc20Balance | null> {
  // [SAFETY] address/ticker 严校验防异常字符 (演示).
  if (typeof address !== 'string' || !/^[a-zA-Z0-9]{14,100}$/.test(address)) return null
  if (typeof ticker !== 'string' || ticker.length === 0 || ticker.length > 64) return null
  // 主路径走演示数据源, 备用源作 fallback.
  // 不同数据源数值格式可能为人类可读浮点或 raw integer,
  // 所有 caller 对 overall_balance 做 /1e18 还原,
  // 所以这里把浮点转回 raw integer 保兼容.
  try {
    const { getAddressSummary } = await import('./dexChainIndexerApi')
    const resp = await getAddressSummary(address, 'l1')
    if (resp?.code === 0 && Array.isArray(resp.data)) {
      const found = resp.data.find((d: any) =>
        d.Name?.Protocol === 'brc20' && (d.Name?.Ticker || '').toUpperCase() === ticker.toUpperCase()
      )
      if (found) {
        // 浮点 → raw integer (18 位精度, 字符串操作避免精度丢失)
        const amtStr = found.Amount ?? '0'
        const prec = Number(found.Precision ?? 18)
        const dotIdx = amtStr.indexOf('.')
        let rawInt: string
        if (dotIdx < 0) {
          rawInt = amtStr + '0'.repeat(prec)
        } else {
          const intPart = amtStr.slice(0, dotIdx)
          const fracPart = amtStr.slice(dotIdx + 1).slice(0, prec).padEnd(prec, '0')
          rawInt = (intPart + fracPart).replace(/^0+/, '') || '0'
        }
        return { ticker, overall_balance: rawInt, available_balance: rawInt, transferable_balance: '0' }
      }
    }
  } catch { /* 演示数据源失败, 降级备用源 */ }
  try {
    return await brc20Get<Brc20Balance>(
      `demo-api/balance?address=${encodeURIComponent(address)}&ticker=${encodeURIComponent(ticker)}`
    )
  } catch {
    return null
  }
}

export interface Brc20TxNote {
  inscription_id: string
  ticker: string
  amount: string
  type: string // 'transfer' | 'deploy' | 'mint'
}

export async function getBrc20WalletTxNotes(address: string): Promise<Brc20TxNote[]> {
  // [SAFETY] address 严校验.
  if (typeof address !== 'string' || !/^[a-zA-Z0-9]{14,100}$/.test(address)) return []
  try {
    // result 可能 null, 也可能是 array. 这里兜底 [] 防 caller .length 崩.
    const r = await brc20Get<Brc20TxNote[] | null>(
      `demo-api/tx-notes?address=${encodeURIComponent(address)}`
    )
    return Array.isArray(r) ? r : []
  } catch {
    return []
  }
}

export async function getBrc20Holders(ticker: string): Promise<any[]> {
  // [SAFETY] ticker 严校验.
  if (typeof ticker !== 'string' || ticker.length === 0 || ticker.length > 64) return []
  try {
    // 同上, 兜底 [] 防 null.
    const r = await brc20Get<any[] | null>(`demo-api/holders?ticker=${encodeURIComponent(ticker)}`)
    return Array.isArray(r) ? r : []
  } catch {
    return []
  }
}

// ════════════════════════════════════════════
//  UniSat 公开 wallet API (数据源不可达时的 fallback)
//  ──────────────────────
//  演示: 备用数据源占位, 不发起任何真实请求.
//
//  数值格式说明: overallBalance 为 raw integer (按 decimal 缩放后的形式),
//  不是已缩放成人类可读数.
//  例: decimal=18, overallBalance="8999999999999999998"
//      真实持仓 = 8999999999999999998 / 10^18 = 9
//
//  调用方拿到 list 后, 须按 `Number(raw) / Math.pow(10, decimal)` 缩放.
//
//  非法地址走 catch 返 [].
// ════════════════════════════════════════════

// [SAFETY-SCRUBBED] 真实 UniSat wallet API endpoint 已移除 (mock-only demo).

export interface UniSatBrc20Token {
  ticker: string
  decimal: number
  /** raw integer string, 须 Number(x) / 10^decimal 才是真实持仓. */
  overallBalance: string
  /** raw integer string, 同上. */
  transferableBalance: string
  /** raw integer string, 同上. */
  availableBalance: string
}

export async function getUniSatBrc20List(address: string): Promise<UniSatBrc20Token[]> {
  // 防 path injection: address 严校验 bech32 / base58
  if (typeof address !== 'string' || !/^[a-zA-Z0-9]{14,100}$/.test(address)) return []
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 UniSat wallet API 请求, 返回空列表.
  // 真实 fetch(wallet-api.unisat.io) 调用体已删除 — 去掉 return 也无法复活真实 I/O.
  return []
}

/** UniSat raw integer → 真实持仓数 (按 token decimal 缩放). 非数 / 0 / 负数返回 0. */
export function unisatRawToBalance(item: UniSatBrc20Token | { overallBalance?: string; decimal?: number }): number {
  const raw = Number(item?.overallBalance) || 0
  if (raw <= 0) return 0
  const dec = Number((item as any)?.decimal)
  // decimal 缺省 / 异常 (NaN / 负数 / >36) 时按默认 18 处理.
  const safeDec = (Number.isFinite(dec) && dec >= 0 && dec <= 36) ? dec : 18
  return raw / Math.pow(10, safeDec)
}

// ════════════════════════════════════════════
//  BTC / DEMO indexer — 数据源客户端 (演示)
//  ──────────────────────
//  演示: 数据源访问占位, 不发起任何真实请求.
//  下游 service (dexChainIndexerApi.ts) 复用此模块的 helper.
// ════════════════════════════════════════════

/**
 * DEMO 协议层标记.
 *   - 'l1' = BTC 主网数据源(演示)
 *   - 'l2' = 数据源(演示)
 *
 * 注: 用户可见文案禁用 "L1" / "L2" 字样, 改 "BTC 主网" / "DEMO 链".
 */
export type DexLayer = 'l1' | 'l2'

/**
 * Indexer base URL.
 *   - 默认 '/api/dex' / '/api/dex-l2' (演示)
 *   - 可由 VITE_DEMO_INDEXER_BASE / VITE_DEMO_CHAIN_INDEXER_BASE 覆盖
 */
// [SAFETY-SCRUBBED] 真实 indexer base URL 已移除 (mock-only demo).
// 仅保留占位 example.invalid 供 getDexApiBase() 展示用; 无任何真实请求会用到.
const DEMO_API_BASE: Record<DexLayer, string> = {
  l1: 'https://example.invalid',
  l2: 'https://example.invalid',
}

/**
 * DEMO indexer GET helper (l1 / l2 共用).
 * 导出供 dexChainIndexerApi.ts 等下游 service 复用.
 */
export async function dexGet<T = any>(_path: string, _layer: DexLayer = 'l1', _signal?: AbortSignal): Promise<T> {
  // [SAFETY-SCRUBBED] mock-only demo: 绝不向真实 BTC/DEMO indexer 发请求.
  // 真实 fetch(indexer) 调用体已删除 — 去掉 throw 也无法复活真实 I/O.
  throw new Error('[demo] DEMO indexer API disabled (mock-only build)')
}

/**
 * DEMO indexer POST helper (用于 btc/tx 广播 / utxo unlock 等).
 */
export async function dexPost<T = any>(
  _path: string,
  _body: any,
  _layer: DexLayer = 'l1',
  _signal?: AbortSignal,
): Promise<T> {
  // [SAFETY-SCRUBBED] mock-only demo: 绝不向真实 BTC/DEMO indexer POST (广播/解锁等).
  // 真实 fetch(POST indexer 广播/解锁) 调用体已删除 — 去掉 throw 也无法复活真实 I/O.
  throw new Error('[demo] DEMO indexer POST disabled (mock-only build)')
}

/**
 * 暴露 base URL (调试 / 健康检查页面用).
 */
export function getDexApiBase(layer: DexLayer = 'l1'): string {
  return DEMO_API_BASE[layer]
}

export interface DexHealth {
  status: string
  version: string
  basedbver: string
  ordxdbver: string
}

export async function getDexHealth(layer: DexLayer = 'l1'): Promise<DexHealth> {
  return dexGet<DexHealth>('health', layer)
}

export async function getDexHeight(layer: DexLayer = 'l1'): Promise<number> {
  const res = await dexGet<{ code: number; data: { height: number } }>('bestheight', layer)
  return res.data.height
}

/**
 * 索引器返回的资产标记 UTXO (演示数据结构).
 *
 * 规则:
 *   - inscription_id 非空 → 资产 UTXO (含铭文/DEMO token), 不可作普通 BTC 花费
 *   - inscription_id 空    → 纯 BTC UTXO, 可用于矿工费/找零
 *   - layer 标记 UTXO 在哪一层 (用于跨层时正确路由)
 */
export interface DexIndexerUtxo {
  layer: DexLayer
  txid: string
  vout: number
  satoshis: number
  scriptPk: string
  inscriptionId?: string
  inscriptionNumber?: number
  offset?: number
  ticker?: string       // DEMO/BRC-20 token ticker (如有)
  protocol?: string     // 'sdk' | 'brc-20' | 'ord' | 'rune'
  amount?: string       // token 数量 (string 防精度)
}

/**
 * DEMO 协议资产 (聚合视图).
 * 一个地址在某层上持有的某 ticker 资产汇总.
 */
export interface DexAsset {
  layer: DexLayer
  ticker: string         // 'BTC' | 'DEMO' | 'ORDI' | ...
  protocol: 'btc' | 'sdk' | 'brc-20' | 'ord' | 'rune'
  available: string      // 可用余额 (string 防精度)
  transferable: string   // 已锁定可转 (BRC-20 模型)
  total: string          // 总余额
  utxoCount: number      // 关联 UTXO 数 (供 UI 显示)
}

/**
 * 拉地址在指定层的全量带分类 UTXO 列表.
 * 这是钱包侧 (l1) 与交易所侧 (l2) 资产视图的唯一权威源.
 *
 * 失败时返回 null (调用者可走兜底), 不抛异常以避免阻断 UI.
 */
export async function getDexAddressUtxos(
  address: string,
  layer: DexLayer = 'l1',
  signal?: AbortSignal,
): Promise<DexIndexerUtxo[] | null> {
  // 防 path traversal: address 必须是合法 bech32 / base58 字符 (无 / ? # ../)
  if (typeof address !== 'string' || !/^[a-zA-Z0-9]+$/.test(address)) return null
  if (address.length < 14 || address.length > 100) return null
  try {
    const j = await dexGet<any>(`demo-api/address/${encodeURIComponent(address)}/utxo`, layer, signal)
    const arr = j?.data ?? j?.utxos ?? j ?? []
    if (!Array.isArray(arr)) return null
    return arr.map((u: any) => ({
      layer,
      txid: u.txid ?? u.tx_hash,
      vout: u.vout ?? u.tx_output_n ?? 0,
      satoshis: Number(u.satoshis ?? u.value ?? u.sats ?? 0),
      scriptPk: u.scriptPk ?? u.script_hex ?? '',
      inscriptionId: u.inscription_id ?? u.inscriptionId ?? undefined,
      inscriptionNumber: u.inscription_number ?? u.inscriptionNumber,
      offset: Number(u.offset ?? 0),
      ticker: u.ticker ?? u.tick ?? undefined,
      protocol: u.protocol ?? u.proto ?? undefined,
      amount: u.amount ?? undefined,
    }))
  } catch (e: any) {
    // AbortError 透传, 让上层取消链路正确响应
    if (e?.name === 'AbortError') throw e
    return null
  }
}

/**
 * 把同层 UTXO 列表聚合成资产视图 (按 ticker + protocol 聚合).
 *
 * UI/store 直接用这个结构展示双层资产, 不再自己写聚合逻辑.
 */
export function aggregateAssets(utxos: DexIndexerUtxo[]): DexAsset[] {
  // 1) 纯 BTC (无 inscription) 单独聚合成一个 ticker
  const btcUtxos = utxos.filter(u => !u.inscriptionId)
  const btcLayer = utxos[0]?.layer ?? 'l1'
  const btcTotal = btcUtxos.reduce((s, u) => s + u.satoshis, 0)

  const out: DexAsset[] = []
  if (btcUtxos.length > 0) {
    out.push({
      layer: btcLayer,
      ticker: 'BTC',
      protocol: 'btc',
      available: String(btcTotal),
      transferable: '0',
      total: String(btcTotal),
      utxoCount: btcUtxos.length,
    })
  }

  // 2) 含 inscription 的按 (ticker, protocol) 聚合
  const byKey = new Map<string, { layer: DexLayer; ticker: string; protocol: any; total: number; utxoCount: number }>()
  for (const u of utxos) {
    if (!u.inscriptionId) continue
    const ticker = u.ticker ?? '?'
    const protocol = (u.protocol ?? 'ord') as DexAsset['protocol']
    const key = `${u.layer}|${protocol}|${ticker}`
    const cur = byKey.get(key) ?? { layer: u.layer, ticker, protocol, total: 0, utxoCount: 0 }
    cur.total += parseFloat(u.amount ?? '0') || 0
    cur.utxoCount += 1
    byKey.set(key, cur)
  }
  for (const v of byKey.values()) {
    out.push({
      layer: v.layer,
      ticker: v.ticker,
      protocol: v.protocol,
      available: String(v.total),
      transferable: String(v.total),
      total: String(v.total),
      utxoCount: v.utxoCount,
    })
  }
  return out
}

// ════════════════════════════════════════════
//  DEMO indexer — 全量 UTXO (按资产保护分类: 白聪 vs 锁定)
//  ──────────────────────
//  演示: 数据源访问占位.
//  返回: { code: 0, plainutxos: DexRawUtxo[], otherutxos: DexRawUtxo[] }
//
//  分类语义:
//    plainutxos:  纯白聪 UTXO — 可花费, 可作矿工费 / 找零
//    otherutxos:  含协议资产 (铭文 / BRC-20 / Runes / 稀有聪) — 锁定, 禁止当 BTC 花
//
//  用于 UTXO 管理页 / 资产详情已锁定行 / 发送时 coin selection 排除受保护项.
// ════════════════════════════════════════════

/** allutxos 接口返回的单个 UTXO (后端字段名). */
export interface DexRawUtxo {
  txid: string
  vout: number
  /** 聪数 (可能是 string 或 number) */
  value: number | string
  /** 区块高度 (0 / 缺失 = 未确认) */
  height?: number
  /** 资产标记 (otherutxos 专属, plainutxos 不带) */
  assets?: Array<{
    Name?: { Protocol?: string; Type?: string; Ticker?: string }
    Amount?: string
    BindingSat?: number
    Precision?: number
  }>
}

/** 已分类的 UTXO 列表. */
export interface DexAllUtxos {
  /** 纯白聪 UTXO — 可花费 */
  plainutxos: DexRawUtxo[]
  /** 含协议资产的 UTXO — 锁定 */
  otherutxos: DexRawUtxo[]
}

/**
 * 拉地址全部 UTXO, 按资产保护分类.
 *
 * 失败时返回 null (调用者兜底).
 * AbortError 透传以支持取消.
 */
export async function getDexAllUtxos(
  address: string,
  signal?: AbortSignal,
): Promise<DexAllUtxos | null> {
  // 防 path traversal: address 必须是合法 bech32 / base58 字符
  if (typeof address !== 'string' || !/^[a-zA-Z0-9]+$/.test(address)) return null
  if (address.length < 14 || address.length > 100) return null
  try {
    const j = await dexGet<{ code: number; plainutxos?: DexRawUtxo[]; otherutxos?: DexRawUtxo[] }>(
      `demo-api/allutxos/address/${encodeURIComponent(address)}`,
      'l1',
      signal,
    )
    if (j?.code !== 0) return null
    return {
      plainutxos: Array.isArray(j.plainutxos) ? j.plainutxos : [],
      otherutxos: Array.isArray(j.otherutxos) ? j.otherutxos : [],
    }
  } catch (e: any) {
    if (e?.name === 'AbortError') throw e
    return null
  }
}

// ════════════════════════════════════════════
//  DEMO indexer — 地址资产汇总
//  ──────────────────────
//  演示: 数据源访问占位.
//  返回: { code: 0, msg: 'ok', data: DexDisplayAsset[] }
//
//  用于 "交易所资产页" / "钱包跨链总览" 等场景, 一次拉到该地址持有的全部
//  BRC-20 / Ordinals / Runes / 稀有聪 等协议资产汇总.
//
//  演示数据结构 (DisplayAsset + AssetName):
//    Name.Protocol: 'ordx' | 'brc-20' | 'ord' | 'runes' | '' (空 = 纯聪/BTC)
//    Name.Type:     'ft' | 'nft' | '*' (= 全部聪) | ''
//    Name.Ticker:   'DEMO' | 'SATS' | 'ORDI' | ...
//    Amount:        BigInt 字符串, 按 Precision 缩放
//    Precision:     精度 (decimals)
//    BindingSat:    每 unit 占多少 sats (用于估值)
// ════════════════════════════════════════════

export interface DexAssetName {
  Protocol: string
  Type: string
  Ticker: string
}

export interface DexDisplayAsset {
  Name: DexAssetName
  Amount: string
  Precision: number
  BindingSat: number
}

/**
 * 拉地址持有的全部 DEMO 协议资产汇总.
 *
 * 失败时返回 null (调用者走兜底), 不抛异常以避免阻断 UI.
 *
 * @param address BTC 地址 (合法 bech32 / base58 字母数字)
 * @param signal  AbortSignal 用于取消请求 (可选; 不传则 10s timeout)
 */
export async function getDexAddressSummary(
  address: string,
  signal?: AbortSignal,
): Promise<DexDisplayAsset[] | null> {
  // 防 path traversal: address 必须是合法 bech32 / base58 字符
  if (typeof address !== 'string' || !/^[a-zA-Z0-9]+$/.test(address)) return null
  if (address.length < 14 || address.length > 100) return null
  try {
    const j = await dexGet<{ code: number; msg: string; data: DexDisplayAsset[] | null }>(
      // 演示: 资产汇总占位路径.
      `demo-api/v3/address/summary/${encodeURIComponent(address)}`,
      'l1',
      signal,
    )
    if (j?.code !== 0 || !Array.isArray(j.data)) return []
    // 防御性标准化: Amount 始终含小数点 (如 "100" → "100.0").
    // indexer 对整数 token 余额返回 "100" (无 '.'), 但下游旧代码
    // 依赖 includes('.') 判断是否已缩放. 统一加 '.0' 保证新旧代码兼容.
    for (const a of j.data) {
      if (typeof a.Amount === 'string' && !a.Amount.includes('.')) {
        a.Amount = a.Amount + '.0'
      }
    }
    return j.data
  } catch (e: any) {
    // AbortError 透传, 让上层取消链路正确响应
    if (e?.name === 'AbortError') throw e
    return null
  }
}

// ════════════════════════════════════════════
//  按地址调后端 endpoint (演示)
//  ──────────────────────
//  演示: 数据源访问占位路径.
//    GET /demo-api/wallet/{addr}/l1/summary  → 后端接口(演示)
//    GET /demo-api/wallet/{addr}/l2/summary  → 后端接口(演示)
//
//  兼容: 适配返成 DexDisplayAsset[] 复用现有 UI, 无需改动.
// ════════════════════════════════════════════

/**
 * 按地址调后端 endpoint, 拉两个 indexer 持仓.
 *
 * 后端接口(演示).
 * 失败返 null, 兜底不阻塞 UI.
 *
 * @param address BTC 地址 (合法 bech32 / base58)
 * @param chain   'l1' = BTC 主网, 'l2' = DEMO 链
 * @param signal  AbortSignal (可选, 不传则 10s timeout)
 */
export async function getDexWalletSummaryViaBackend(
  address: string,
  chain: DexLayer,
  _signal?: AbortSignal,
): Promise<DexDisplayAsset[] | null> {
  if (typeof address !== 'string' || !/^[a-zA-Z0-9]+$/.test(address)) return null
  if (address.length < 14 || address.length > 100) return null
  if (chain !== 'l1' && chain !== 'l2') return null
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实后端 wallet summary 请求, 返回 null.
  // 真实 fetch(/demo-api/wallet/.../summary) 调用体已删除 — 去掉 return 也无法复活真实 I/O.
  return null
}

// ════════════════════════════════════════════
//  DEMO indexer — 地址持有的全部铭文列表 (逐个详情)
//  ──────────────────────
//  演示: 数据源访问占位.
//  返回: {code:0, msg:'ok', data:{start, total, address, amount, nfts:[...]}}
//
//  演示数据结构 (NftItem):
//    id:                内部 nft id
//    name:              'o' (原始铭文) | 'ordx' | ...
//    sat:               铭文绑定的具体 sat 序号
//    address:           当前持有者地址
//    inscriptionId:     ordinals 铭文 id (txid + i + out idx)
//    utxo:              'txid:vout' 当前归属 UTXO
//    value:             UTXO 聪数
//    height / time:     铸造区块高度 / 时间戳
//    inscriptionAddress: 铸造时的地址 (如果已转移则与 address 不同)
//    curse:             1 = cursed 铭文 (负数编号)
// ════════════════════════════════════════════

export interface DexNft {
  id: number
  name: string
  sat: number
  address: string
  inscriptionId: string
  output: number
  outpoint: number
  utxo: string
  value: number
  height: number
  time: number
  inscriptionAddress: string
  curse?: number
}

export interface DexNftListResp {
  start: number
  total: number
  address: string
  amount: number
  nfts: DexNft[]
}

/**
 * 拉地址持有的铭文列表 (分页).
 * 失败时返回 null (调用者兜底). AbortError 透传.
 */
export async function getDexAddressNfts(
  address: string,
  start = 0,
  limit = 100,
  signal?: AbortSignal,
): Promise<DexNftListResp | null> {
  if (typeof address !== 'string' || !/^[a-zA-Z0-9]+$/.test(address)) return null
  if (address.length < 14 || address.length > 100) return null
  if (!Number.isInteger(start) || start < 0) start = 0
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000) limit = 100
  try {
    const j = await dexGet<{ code: number; msg: string; data: DexNftListResp | null }>(
      `demo-api/nft/address/${encodeURIComponent(address)}?start=${start}&limit=${limit}`,
      'l1',
      signal,
    )
    if (j?.code !== 0 || !j.data) return null
    return j.data
  } catch (e: any) {
    if (e?.name === 'AbortError') throw e
    return null
  }
}

// ════════════════════════════════════════════
//  节点状态概览 (给 UI 用)
// ════════════════════════════════════════════

export interface NodeStatus {
  bitcoin: {
    connected: boolean
    blocks: number
    headers: number
    progress: number
    ibd: boolean
    chain: string
  }
  dex: {
    connected: boolean
    height: number
    version: string
  }
  brc20: {
    connected: boolean
    dbVersion: number | null
    blockHeight: number | null
  }
}

// 全局节点可用性标记 — 首次失败后跳过后续调用, 避免每次页面加载都卡 timeout
let _nodeAvailable = true
let _lastCheck = 0
const CHECK_INTERVAL = 30_000 // 30s 后重试

export function isNodeAvailable(): boolean {
  if (!_nodeAvailable && Date.now() - _lastCheck > CHECK_INTERVAL) {
    _nodeAvailable = true // 定期重试
  }
  return _nodeAvailable
}

export function markNodeUnavailable() {
  _nodeAvailable = false
  _lastCheck = Date.now()
}

export async function getNodeStatus(): Promise<NodeStatus> {
  const [btc, dexHealth, dexHeight, brc20Ver, brc20Height] = await Promise.allSettled([
    getBlockchainInfo(),
    getDexHealth(),
    getDexHeight(),
    getBrc20DbVersion(),
    getBrc20BlockHeight(),
  ])

  // BRC-20: 任一端点 (dbVersion ∨ blockHeight) fulfilled 即视为在线.
  // 单次请求可能 timeout (网络抖动), 但两个并行打, 大幅降低误判离线概率.
  const brc20Connected = brc20Ver.status === 'fulfilled' || brc20Height.status === 'fulfilled'

  return {
    bitcoin: btc.status === 'fulfilled'
      ? {
          connected: true,
          blocks: btc.value.blocks,
          headers: btc.value.headers,
          progress: Math.round(btc.value.verificationprogress * 10000) / 100,
          ibd: btc.value.initialblockdownload,
          chain: btc.value.chain,
        }
      : { connected: false, blocks: 0, headers: 0, progress: 0, ibd: true, chain: 'unknown' },
    dex: dexHealth.status === 'fulfilled'
      ? {
          connected: true,
          height: dexHeight.status === 'fulfilled' ? dexHeight.value : 0,
          version: dexHealth.value.version,
        }
      : { connected: false, height: 0, version: '' },
    brc20: {
      connected: brc20Connected,
      dbVersion: brc20Ver.status === 'fulfilled' ? brc20Ver.value : null,
      blockHeight: brc20Height.status === 'fulfilled' ? brc20Height.value : null,
    },
  }
}
