/**
 * Nostr Ordex API — 真正去中心化、永远免 key 的铭文挂单网络.
 *
 * 协议: OpenOrdex (https://github.com/orenyomtov/openordex)
 *   - Nostr event kind: 802
 *   - content: 卖家半签 PSBT (base64)
 *   - tags:
 *     - ["i", inscriptionId] — 挂出来的铭文 ID
 *     - ["s", priceSats]      — 售价 (sats)
 *     - ["n", "btc"]          — 货币
 *
 * 优势:
 *   - **完全免 key** — 任何 Nostr relay 都能用
 *   - **完全去中心化** — 没有任何公司/服务可以关停
 *   - **真实链上数据** — PSBT 直接可上链
 *   - 挂单不跳外站
 *
 * 公共 Nostr relays (社区维护, 免费):
 *   - wss://relay.damus.io
 *   - wss://nos.lol
 *   - wss://relay.snort.social
 *   - wss://nostr-pub.wellorder.net
 *
 * 实现策略:
 *   - 原生 WebSocket (不引入 nostr-tools, 减包体积)
 *   - Promise 化 + AbortSignal 支持取消
 *   - 多 relay 并发查询 + 合并结果
 *
 * Reference:
 *   - https://en.nftexpress.io/article/openordex-nft-ordinals-marketplace-psbt/
 *   - OpenOrdex 协议规范
 */

// [SAFETY-SCRUBBED] 真实 Nostr 公共 relay 已移除 (mock-only demo, 不连任何 P2P 中继).
const PUBLIC_RELAYS = [
  'wss://example.invalid',
] as const

/** Nostr Event 通用结构 (NIP-01) */
interface NostrEvent {
  id: string
  pubkey: string
  created_at: number
  kind: number
  tags: string[][]
  content: string
  sig: string
}

/** OpenOrdex 挂单 (从 kind 802 事件解析) */
export interface NostrInscriptionListing {
  /** Nostr event id */
  eventId: string
  /** 卖家 nostr pubkey (hex) */
  sellerPubkey: string
  /** 挂单时间 (unix seconds) */
  createdAt: number
  /** Inscription ID */
  inscriptionId: string
  /** 售价 (sats) */
  priceSats: number
  /** 卖家半签 PSBT (base64) */
  signedPsbt: string
  /** 来源 relay URL */
  relay: string
}

/**
 * 订阅 Nostr relay 拉取 OpenOrdex 挂单 (kind 802).
 *
 * @param opts.relay relay URL
 * @param opts.limit 最多拉多少条, 默认 50
 * @param opts.inscriptionId 过滤特定铭文 ID (可选)
 * @param opts.signal AbortSignal 取消
 * @param opts.timeoutMs 单 relay 超时 (默认 5s)
 */
async function fetchFromRelay(opts: {
  relay: string
  limit?: number
  inscriptionId?: string
  signal?: AbortSignal
  timeoutMs?: number
}): Promise<NostrInscriptionListing[]> {
  // [DEMO] 纯 UI 展示版: Nostr relay 订阅已禁用, 不打开任何 WebSocket, 直接返回空挂单.
  // 原实现 new WebSocket(relay) 订阅 kind 802 事件, 已整体移除 (含 relay 端点/REQ/EVENT 解析).
  void opts
  return Promise.resolve([])
}

// 修复 (Bug 158-160): 加 schema 校验防 attacker 灌 spam / 伪事件填爆 UI.
//   关键风险: attacker 发任意 event 到 relay 声明任何 pubkey, 买家 UI 拉到挂
//   单页面如果解析逻辑有 bug 可能误导买家 (例如显示价 100 但 input 实际 1000).
//   完整 schnorr sig 校验 = 异步, 这里先做严字段格式校验防 spam + 内存
//   爆炸; 真正的 sig 验证应该在 caller 侧买家点击 "购买" 时再做.
// Inscription ID 格式: 64-char txid + 'i' + decimal index. 容许 1-3 位 index.
const INSCRIPTION_ID_RE = /^[0-9a-fA-F]{64}i\d{1,4}$/
const NOSTR_PSBT_MAX_LEN = 200_000  // 跟 wallet.worker / nostrLocalHistory 一致.
const NOSTR_PRICE_SATS_MAX = 2.1e15  // 21M BTC = 绝对上限.

// [DEMO] parseOpenOrdexEvent() 已整体删除 — 原本把 Nostr relay 推来的 kind 802 事件
// 解析为挂单, 仅被已移除的 WebSocket 订阅代码调用; 纯 UI 展示版不接收任何 relay 事件.

/**
 * 多 relay 并发拉取 OpenOrdex 挂单, 合并去重 (按 eventId).
 *
 * @param opts.relays 自定义 relay 列表, 默认用 PUBLIC_RELAYS
 * @param opts.limit 每个 relay 最多拉多少条
 * @param opts.inscriptionId 过滤特定 inscription
 * @param opts.timeoutMs 单 relay 超时
 */
export async function fetchOrdexListings(opts: {
  relays?: string[]
  limit?: number
  inscriptionId?: string
  timeoutMs?: number
  signal?: AbortSignal
} = {}): Promise<NostrInscriptionListing[]> {
  // 修复 (Bug 165): caller 传 relays 时硬限制 8 个, 防同时建 1000 WebSocket DoS UI.
  let relays = opts.relays ?? [...PUBLIC_RELAYS]
  if (Array.isArray(relays)) {
    relays = relays.filter(r => typeof r === 'string' && /^wss?:\/\//i.test(r) && r.length <= 200).slice(0, 8)
  }
  if (relays.length === 0) relays = [...PUBLIC_RELAYS]
  // 修复 (Bug 159): 验 inscriptionId 格式防 attacker 在 filter 里注入恶意标签.
  if (opts.inscriptionId !== undefined && !INSCRIPTION_ID_RE.test(opts.inscriptionId)) {
    return []
  }
  const results = await Promise.allSettled(
    relays.map(r => fetchFromRelay({
      relay: r,
      limit: opts.limit,
      inscriptionId: opts.inscriptionId,
      timeoutMs: opts.timeoutMs,
      signal: opts.signal,
    }))
  )

  // 合并去重
  const merged = new Map<string, NostrInscriptionListing>()
  for (const r of results) {
    if (r.status === 'fulfilled') {
      for (const l of r.value) {
        // 同一 eventId 跨 relay 重复 — 保留首个
        if (!merged.has(l.eventId)) {
          merged.set(l.eventId, l)
        }
      }
    }
  }

  // 按价格升序
  return [...merged.values()].sort((a, b) => a.priceSats - b.priceSats)
}

/**
 * 按 event id 拉取单条 OpenOrdex 挂单 (跨多 relay 查找, 首个成功返回).
 * 用于 OrderViewPage 显示具体挂单详情.
 */
export async function fetchOrdexEventById(opts: {
  eventId: string
  relays?: string[]
  timeoutMs?: number
}): Promise<NostrInscriptionListing | null> {
  // [DEMO] 纯 UI 展示版: 按 event id 跨 relay 查挂单已禁用, 不打开任何 WebSocket, 直接返回 null.
  // 原实现 new WebSocket(relay) 发 REQ {ids,kinds:[802]}, 已整体移除 (含 relay 端点).
  void opts
  return null
}

/**
 * 检查是否启用 Nostr (始终 true — 公共 relay 免费).
 * 留出 hook 让用户在 .env 里关闭 (例如 VITE_NOSTR_ENABLED=false).
 */
export function isNostrEnabled(): boolean {
  // [SAFETY-LOCKED] 纯 UI 展示版:不连接任何 Nostr 中继(P2P/OTC 挂单网络),永久关闭。
  return false
}

// ============================================================================
// 发布 (publish) 部分 — 用户成为 Nostr P2P 网络的发布者
// ============================================================================

/**
 * 发布 OpenOrdex 挂单到 Nostr public relays.
 *
 * 设计原则:
 *   - **Ephemeral keypair**: 每次发布生成全新 secp256k1 keypair, 私钥用完即弃
 *   - **不暴露用户 BTC 身份**: Nostr pubkey 跟 BTC 钱包无关联
 *   - **多 relay 容错**: 任意一个成功即认为发布成功
 *   - **链上交易才是真实成交**: 挂单本身只是"广告", 想"撤回" → 把 inscription 转走即可
 *
 * @param opts.signedPsbt 卖家半签 PSBT (sighash=0x83), base64
 * @param opts.inscriptionId 铭文 ID
 * @param opts.priceSats 售价 (sats)
 * @param opts.relays 自定义 relays (默认 PUBLIC_RELAYS)
 * @returns 发布结果 (event id + 成功的 relays)
 */
export async function publishOrdexListing(opts: {
  signedPsbt: string
  inscriptionId: string
  priceSats: number
  relays?: string[]
}): Promise<{ eventId: string; pubkey: string; published: string[]; failed: string[] }> {
  // 修复 (Bug 166): publish 入参严校验. signedPsbt / inscriptionId / priceSats
  //                关系到 Nostr event 内容 (会被全网中继永久存档), 不能传畸形.
  if (typeof opts.signedPsbt !== 'string' || opts.signedPsbt.length < 10 || opts.signedPsbt.length > NOSTR_PSBT_MAX_LEN) {
    throw new Error(`invalid signedPsbt size: ${opts.signedPsbt?.length}`)
  }
  if (!/^[A-Za-z0-9+/=]+$/.test(opts.signedPsbt)) {
    throw new Error('signedPsbt 不是 base64')
  }
  if (typeof opts.inscriptionId !== 'string' || !INSCRIPTION_ID_RE.test(opts.inscriptionId)) {
    throw new Error(`invalid inscriptionId: ${opts.inscriptionId}`)
  }
  if (typeof opts.priceSats !== 'number' || !isFinite(opts.priceSats) || opts.priceSats <= 0 || opts.priceSats > NOSTR_PRICE_SATS_MAX) {
    throw new Error(`invalid priceSats: ${opts.priceSats}`)
  }
  // 修复 (Bug 165): relays cap + protocol 校验.
  if (opts.relays !== undefined) {
    if (!Array.isArray(opts.relays)) throw new Error('relays 必须是数组')
    opts.relays = opts.relays.filter(r => typeof r === 'string' && /^wss?:\/\//i.test(r) && r.length <= 200).slice(0, 8)
  }
  // [SAFETY-NEUTERED] 纯 UI 展示版:发布 P2P 挂单需要 Schnorr 签名并向 Nostr 全网中继广播
  // 一笔真实卖单(写操作),已禁用。原实现用 @noble/curves 生成临时密钥+签名后 publishToRelay,
  // 这里不再 import 任何加密库、不签名、不向任何 relay 广播。
  void opts
  throw new Error('[demo] publishing P2P/OTC listings is disabled in this UI-only showcase')
}

// [DEMO] publishToRelay() 已整体删除 — 原本用 new WebSocket(relay) 向 Nostr 中继广播
// ["EVENT", event] 写操作, 纯 UI 展示版不向任何 relay 发布.
