/**
 * ordinalsComApi — ordinals.com 官方 ord daemon 公开 API.
 *
 * **2026 年仍活跃且完全免 key 的真实链上 ord 数据源**.
 *
 * 这是 Bitcoin Ordinals 协议作者 Casey Rodarmor 维护的公开 ord 节点实例,
 * 直接读自家 ord daemon, 数据 100% 真实链上 (跟你自己跑 ord 一样).
 *
 * 实测可用的端点 (2026-04 验证):
 *   - GET /inscriptions (Accept: application/json)  → 最新 99 条 inscription IDs
 *   - GET /inscription/<id> (Accept: application/json) → 单条详情 (number/type/parents/children)
 *   - GET /r/blockheight                          → 当前最新块高 (text)
 *   - GET /r/blockinfo/<n>                        → 块信息 (JSON)
 *   - GET /r/sat/<sat>                            → sat 信息
 *   - GET /r/children/<id>                        → 子铭文
 *   - GET /content/<id>                           → 实际铭文内容 (二进制, 直接当 img src)
 *   - GET /preview/<id>                           → 预览页 (HTML)
 *
 * **失效的端点** (返回 "JSON API disabled" 或 404):
 *   - /inscriptions/<page>     (翻页 disabled)
 *   - /runes                   (runes 列表 disabled)
 *
 * 这是一个真正"无 key, 无门槛, 无中间人"的链上数据源 ⭐
 *
 * Reference:
 *   - https://github.com/ordinals/ord  Casey 官方实现
 *   - https://docs.ordinals.com  最新 API 文档
 */

// [SAFETY-SCRUBBED] 真实 ordinals.com ord daemon endpoint / readBodyCapped /
//                   ordTimeoutSignal 真实网络 helper 已整体移除 (mock-only demo).
//                   本模块所有导出函数返回 mock 或 throw, 不发起任何真实请求.

// 修复 (Bug 184): inscription ID 格式严校验 (64-char hex + iN). 防 attacker
//                传任意字符串触发 ord 节点 path-error. (纯本地校验, 保留.)
const ORD_INSCRIPTION_ID_RE = /^[0-9a-fA-F]{64}i\d{1,4}$/

/** 最近 inscription 列表响应 (来自 /inscriptions Accept: JSON) */
interface RecentInscriptionsResp {
  ids: string[]
  page_index: number
  more: boolean
}

/** 单个 inscription 完整信息 (来自 /inscription/<id> Accept: JSON) */
export interface OrdInscription {
  id: string
  number: number
  address: string
  content_type: string
  effective_content_type?: string
  content_length: number
  fee: number
  height: number
  charms?: string[]              // ['reinscription', 'vindicated', 'cursed', ...]
  parents: string[]
  children: string[]
  child_count: number
  metaprotocol?: string | null   // 'brc-20' / 'rune' / null
  next?: string | null
  previous?: string | null
  sat?: number
  sat_rarity?: string
  satpoint?: string
  timestamp?: number
  /** ordinals.com 加的 properties (gallery 等) */
  properties?: Record<string, any>
  /** 用于本地展示, 非协议字段 */
  contentUrl?: string
  previewUrl?: string
}

/** 块信息 (来自 /r/blockinfo) */
export interface BlockInfo {
  height: number
  hash: string
  difficulty: number
  confirmations: number
  average_fee: number
  average_fee_rate: number
  median_fee: number
  median_time: number
  feerate_percentiles: number[]
  max_fee: number
  max_fee_rate: number
  max_tx_size: number
  bits: number
  chainwork: string
}

/**
 * 拉最新 99 条 inscription IDs (按 inscription number 倒序).
 */
export async function fetchRecentInscriptions(_opts?: {
  signal?: AbortSignal
}): Promise<RecentInscriptionsResp> {
  // [SAFETY-SCRUBBED] mock-only demo: 不向真实 ordinals.com 请求, 返回空列表.
  return { ids: [], page_index: 0, more: false }
}

/**
 * 拉单个 inscription 的完整元数据.
 *
 *  D3 fix v11 (2026-05): 公开节点 `/inscription/<id>` JSON 已 disabled (HTTP 406),
 *   这导致 `fetchRecentInscriptionsDetailed` 永远返空数组, 首页 "最新链上铭文" 显示
 *   "无法连接 ordinals.com" — 实际是 ord 端 API 变更而非网络问题.
 *
 *   修: 切到 recursive endpoint `/r/inscription/<id>` (公开节点仍可用) + 并发拉
 *   parents/children. 字段不全的 (next/previous/metaprotocol/sat_rarity) 留 undefined,
 *   UI 不依赖这些字段 (BtcEcosystemFeed / InscriptionMarketPage 只用 id/number/charms/
 *   content_type/contentUrl).
 *
 * @param id inscription ID (64-char hex + iN suffix, e.g. abc...123i0)
 */
export async function fetchInscription(id: string, _opts?: {
  signal?: AbortSignal
}): Promise<OrdInscription> {
  // 修复 (Bug 184): 入口校验 inscription ID 格式. (纯本地校验, 保留.)
  if (typeof id !== 'string' || !ORD_INSCRIPTION_ID_RE.test(id)) {
    throw new Error(`invalid inscription id: ${id}`)
  }
  // [SAFETY-SCRUBBED] mock-only demo: 真实 /r/inscription /r/parents /r/children
  //                   网络请求体已整体移除, 不向真实 ordinals.com 请求.
  throw new Error('[DEMO] ordinals.com API disabled (mock-only build)')
}

/**
 * 拉最新 N 条 inscription **完整数据** (并发批量).
 *
 * 注意: ordinals.com 没限流但建议 N <= 20.
 */
export async function fetchRecentInscriptionsDetailed(opts?: {
  limit?: number
  signal?: AbortSignal
}): Promise<OrdInscription[]> {
  const limit = opts?.limit ?? 20
  const list = await fetchRecentInscriptions({ signal: opts?.signal })
  const ids = list.ids.slice(0, limit)
  const results = await Promise.allSettled(
    ids.map(id => fetchInscription(id, { signal: opts?.signal }))
  )
  return results
    .filter((r): r is PromiseFulfilledResult<OrdInscription> => r.status === 'fulfilled')
    .map(r => r.value)
}

/**
 * 拉当前块高 (返回数字).
 */
export async function fetchBlockHeight(): Promise<number> {
  // [SAFETY-SCRUBBED] mock-only demo: 真实 /r/blockheight 请求体已移除, 返回占位块高.
  return 0
}

/**
 * 拉块信息.
 */
export async function fetchBlockInfo(height: number): Promise<BlockInfo> {
  // 修复 (Bug 184): height 必须合法非负整数.
  if (typeof height !== 'number' || !Number.isInteger(height) || height < 0 || height > 1e9) {
    throw new Error(`invalid block height: ${height}`)
  }
  // [SAFETY-SCRUBBED] mock-only demo: 真实 /r/blockinfo 请求体已移除, 不向真实 ordinals.com 请求.
  throw new Error('[DEMO] ordinals.com blockinfo disabled (mock-only build)')
}

/**
 * 当前 ordinals.com 是否可用 (尝试拉一次 blockheight).
 */
export async function isOrdinalsComAvailable(): Promise<boolean> {
  try {
    const h = await fetchBlockHeight()
    return h > 800000
  } catch {
    return false
  }
}

/** 内容类型友好显示 */
export function contentTypeLabel(ct?: string): string {
  if (!ct) return '?'
  const c = ct.toLowerCase()
  if (c.startsWith('image/')) return '🖼 ' + c.split('/')[1].toUpperCase()
  if (c.startsWith('text/plain')) return '📝 文本'
  if (c.startsWith('text/html')) return '🌐 HTML'
  if (c.startsWith('application/json')) return '{} JSON'
  if (c.startsWith('audio/')) return '🎵 音频'
  if (c.startsWith('video/')) return '🎬 视频'
  if (c.startsWith('model/')) return '📦 3D 模型'
  if (c.includes('javascript') || c.includes('typescript')) return '⚙ 代码'
  return '📎 ' + c
}

/** 文件大小友好显示 */
export function fileSizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

/** Charm 友好显示 (ord 协议特殊属性) */
export function charmLabel(charm: string): { icon: string; name: string; color: string } {
  const map: Record<string, { icon: string; name: string; color: string }> = {
    coin: { icon: '🪙', name: '硬币', color: '#ffb74d' },
    cursed: { icon: '👹', name: '诅咒', color: '#673ab7' },
    epic: { icon: '🎯', name: '史诗', color: '#9c27b0' },
    legendary: { icon: '👑', name: '传奇', color: '#ff5722' },
    mythic: { icon: '🐉', name: '神话', color: '#ff5722' },
    lost: { icon: '🌑', name: '丢失', color: '#607d8b' },
    nineball: { icon: '🎱', name: '九球', color: '#4caf50' },
    rare: { icon: '💎', name: '稀有', color: '#2196f3' },
    reinscription: { icon: '🔁', name: '重铭', color: '#795548' },
    unbound: { icon: '🔓', name: '解绑', color: '#ffd54f' },
    uncommon: { icon: '✨', name: '罕见', color: '#4caf50' },
    vindicated: { icon: '⚖', name: '正名', color: '#00bcd4' },
    palindrome: { icon: '🔄', name: '回文', color: '#4caf50' },
    pizza: { icon: '🍕', name: '披萨', color: '#ff9800' },
    vintage: { icon: '🍷', name: '远古', color: '#c0392b' },
    burned: { icon: '🔥', name: '焚毁', color: '#607d8b' },
  }
  return map[charm] ?? { icon: '🏷', name: charm, color: '#9e9e9e' }
}

/**
 * 取最高优先级 charm (按稀有度排序, 用于 UI 高亮决策).
 * mythic > legendary > epic > rare > pizza > vintage > uncommon > 其它
 */
export function getTopCharm(charms?: string[]): string | null {
  if (!charms || charms.length === 0) return null
  const priority = [
    'mythic', 'legendary', 'epic', 'rare',
    'pizza', 'vintage', 'uncommon',
    'palindrome', 'nineball',
    'cursed', 'lost', 'burned', 'vindicated', 'reinscription', 'unbound', 'coin',
  ]
  for (const p of priority) {
    if (charms.includes(p)) return p
  }
  return charms[0]
}

// ============================================================================
// 🪙 BRC-20 真实链上数据 (从 feed.xml 抓最新 inscription IDs + /content/<id> 解析)
// ============================================================================
//
// 这是 2026 年最后一个公开免 key 的 BRC-20 真实数据通道:
//   - Hiro API:        废弃 (Gone)
//   - GeniiData:       404
//   - OrdiScan:        cloudflare 拦截
//   - Unisat open API: 需 Bearer token
//   - ordapi.xyz:      空响应
//
// 直接从 ordinals.com /feed.xml (最近 N 条 inscription RSS) + /content/<id>
// (raw bytes) 解析, 所有数据 = 自家 ord daemon = 100% 真实链上.

/** 单条 BRC-20 操作 (DEPLOY / MINT / TRANSFER) */
export interface OnchainBrc20Op {
  inscriptionId: string
  inscriptionNumber?: number
  /** RSS feed 中 pubDate (Unix ms 时间戳) — 用于时间排序/分桶 */
  timestamp?: number
  p: 'brc-20'
  op: 'deploy' | 'mint' | 'transfer' | string
  tick: string
  /** deploy 字段 */
  max?: string
  lim?: string
  dec?: string
  /** mint/transfer 字段 */
  amt?: string
}

/**
 * 从 ordinals.com /feed.xml 拉最新 N 条 inscription IDs (RSS, 公开).
 * feed 默认返回近 ~60 条新 inscription. limit 限制数量.
 */
export async function fetchInscriptionIdsFromFeed(opts?: {
  limit?: number
  signal?: AbortSignal
}): Promise<string[]> {
  const items = await fetchInscriptionFeedItems(opts)
  return items.map(i => i.id)
}

/** Feed 中单条 inscription RSS item (含 pubDate 时间戳) */
export interface InscriptionFeedItem {
  id: string
  /** RSS pubDate 解析为 Unix ms; 如果 feed 没有 pubDate 则 undefined */
  timestamp?: number
}

/**
 * 从 ordinals.com /feed.xml 拉最新 N 条 inscription RSS items (含 pubDate).
 *
 * RSS 结构:
 * ```xml
 * <item>
 *   <title>Inscription #...</title>
 *   <link>/inscription/abc...123i0</link>
 *   <pubDate>Wed, 15 Nov 2023 12:34:56 GMT</pubDate>
 * </item>
 * ```
 *
 * 部分 ord 实例可能没有 <pubDate>, 此时 timestamp 字段为 undefined.
 */
export async function fetchInscriptionFeedItems(_opts?: {
  limit?: number
  signal?: AbortSignal
}): Promise<InscriptionFeedItem[]> {
  // [SAFETY-SCRUBBED] mock-only demo: 真实 /feed.xml 请求与 RSS 解析体已整体移除,
  //                   不向真实 ordinals.com 请求, 返回空列表.
  return []
}

/** 拉单个 inscription 的 content (raw text, 用于解析 BRC-20 JSON) */
export async function fetchInscriptionContent(id: string, _opts?: {
  signal?: AbortSignal
}): Promise<string> {
  // 修复 (Bug 184): id 格式校验 (纯本地校验, 保留).
  if (typeof id !== 'string' || !ORD_INSCRIPTION_ID_RE.test(id)) {
    throw new Error(`invalid inscription id: ${id}`)
  }
  // [SAFETY-SCRUBBED] mock-only demo: 真实 /content/<id> 请求体已移除, 返回空内容.
  return ''
}

/** 按 ticker 聚合的 BRC-20 活跃度 */
export interface OnchainBrc20TickerStats {
  tick: string
  totalOps: number
  deploys: number
  mints: number
  transfers: number
  /** 该 ticker 的 mint/transfer 总量 (sum of amt) */
  totalAmt: number
  /** 最近一次操作的 inscription ID (用于跳详情) */
  latestInscriptionId: string
  /** deploy 信息 (如有) */
  maxSupply?: string
  limitPerMint?: string
}

/**
 * 把 OnchainBrc20Op[] 按 ticker 分组聚合.
 *
 * 用于 UI 显示"哪些 ticker 在 X 条新 inscription 中最活跃".
 * 返回按 totalOps 倒序排列的 ticker 列表.
 */
export function aggregateBrc20ByTicker(ops: OnchainBrc20Op[]): OnchainBrc20TickerStats[] {
  const map = new Map<string, OnchainBrc20TickerStats>()
  for (const op of ops) {
    const key = op.tick.toLowerCase()
    let s = map.get(key)
    if (!s) {
      s = {
        tick: op.tick,
        totalOps: 0,
        deploys: 0,
        mints: 0,
        transfers: 0,
        totalAmt: 0,
        latestInscriptionId: op.inscriptionId,
      }
      map.set(key, s)
    }
    s.totalOps++
    if (op.op === 'deploy') {
      s.deploys++
      if (op.max) s.maxSupply = op.max
      if (op.lim) s.limitPerMint = op.lim
    } else if (op.op === 'mint') {
      s.mints++
      const a = parseFloat(op.amt ?? '0')
      // 修复 (Bug 348): 校验 amount 是有限正数, 防 attacker 注入 "1e308" 让 totalAmt 变 Infinity.
      if (isFinite(a) && a >= 0 && a < 1e18) s.totalAmt += a
    } else if (op.op === 'transfer') {
      s.transfers++
      const a = parseFloat(op.amt ?? '0')
      if (isFinite(a) && a >= 0 && a < 1e18) s.totalAmt += a
    }
  }
  return Array.from(map.values()).sort((a, b) => b.totalOps - a.totalOps)
}

/**
 * 拉最新 N 条 inscription, 解析其中的 BRC-20 JSON 操作.
 *
 * 返回的是真实链上 BRC-20 操作流 (deploy/mint/transfer + ticker + 数量).
 *
 * 实现:
 *   1. /feed.xml 拿最新 inscription IDs (~50 条)
 *   2. 并发拉每个的 /content/<id>
 *   3. 尝试 JSON.parse, 检查 p="brc-20"
 *   4. 返回有效 BRC-20 操作 (BRC-20 占新 inscription 通常 5-30%)
 *
 * @param opts.scanCount 扫描多少条 inscription (默认 50, 越大返回越多 BRC-20)
 */
export async function fetchRecentBrc20Operations(opts?: {
  scanCount?: number
  signal?: AbortSignal
}): Promise<OnchainBrc20Op[]> {
  const scanCount = opts?.scanCount ?? 50
  const items = await fetchInscriptionFeedItems({ limit: scanCount, signal: opts?.signal })
  const tsById = new Map<string, number>()
  for (const it of items) {
    if (it.timestamp !== undefined) tsById.set(it.id, it.timestamp)
  }
  const contents = await Promise.allSettled(
    items.map(it => fetchInscriptionContent(it.id, { signal: opts?.signal }).then(c => ({ id: it.id, c })))
  )
  const ops: OnchainBrc20Op[] = []
  // 修复 (Bug 346-347): BRC-20 字段长度 cap 防 attacker 灌 1MB ticker/amount.
  //   - tick: spec 4 字符, 给 12 余度 (BRC-20 v2 可能放宽)
  //   - amt/max/lim: 大数字字符串, BTC 总供应 21M = 2.1e15, 18 位 + decimals 足够
  const TICK_MAX = 12
  const AMOUNT_STR_MAX = 32
  const OP_MAX = 16
  const OP_WHITELIST = new Set(['deploy', 'mint', 'transfer'])
  for (const r of contents) {
    if (r.status !== 'fulfilled') continue
    const { id, c } = r.value
    const trimmed = c.trim()
    // BRC-20 必为 JSON 起始 { + 包含 "brc-20"
    if (!trimmed.startsWith('{') || !trimmed.includes('brc-20')) continue
    try {
      const j = JSON.parse(trimmed)
      if (j && j.p === 'brc-20' && typeof j.op === 'string' && typeof j.tick === 'string') {
        const op = String(j.op).toLowerCase().slice(0, OP_MAX)
        const tick = String(j.tick).slice(0, TICK_MAX)
        // 修复 (Bug 346): 仅放行白名单 op, 防 attacker 自定义 op 撑爆 aggregator.
        if (!OP_WHITELIST.has(op)) continue
        if (tick.length === 0) continue
        ops.push({
          inscriptionId: id,
          timestamp: tsById.get(id),
          p: 'brc-20',
          op: op as 'deploy' | 'mint' | 'transfer',
          tick,
          max: j.max ? String(j.max).slice(0, AMOUNT_STR_MAX) : undefined,
          lim: j.lim ? String(j.lim).slice(0, AMOUNT_STR_MAX) : undefined,
          dec: j.dec ? String(j.dec).slice(0, 4) : undefined,
          amt: j.amt ? String(j.amt).slice(0, AMOUNT_STR_MAX) : undefined,
        })
      }
    } catch {
      // 非合法 JSON, 跳过
    }
  }
  return ops
}
