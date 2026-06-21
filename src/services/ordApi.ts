/**
 * ord API service — 调用公开 ord 节点 API.
 *
 * 来源: https://docs.ordinals.com/recursion.html (ord 0.18+ JSON API)
 *
 * 本服务**只读**, 完全前端调用 (可降级到 ord.io / ordinals.com / 自定义 ord 端点).
 *
 * 主要用途:
 *   - 单 inscription 详情 (metadata / sat / parent / children / charms)
 *   - sat 详细信息 (rarity / name / decimal / cycle / epoch / period / block)
 *   - utxo → sat ranges 查询 (用于 sat hunting)
 */

import { computeSat } from '../utils/satRarity'
import { type ExplorerNetwork } from '../utils/explorerUrl'

// [DEMO] 真实 ord 节点 (ordinals.com) endpoint 与所有 URL 字面量已移除 (纯展示版, 不连任何真实节点).

/** Inscription 详情 (ord API /inscription/{id}) */
export interface InscriptionDetail {
  /** 全网编号 (negative = cursed) */
  inscription_number: number
  /** 所在的 sat 编号 (sat-centric Ordinals) */
  sat?: number
  /** 父 inscription (recursive Ordinals) */
  parent?: string
  /** 子 inscription 列表 */
  children?: string[]
  /** 内容 MIME type */
  content_type?: string
  /** 内容长度 (字节) */
  content_length?: number
  /** 占用 satoshis */
  output_value?: number
  /** 当前持有地址 */
  address?: string
  /** 创建 (genesis) tx */
  genesis_transaction?: string
  /** Genesis fee (sat) */
  genesis_fee?: number
  /** Genesis 区块高度 */
  genesis_block_height?: number
  /** Charms (cursed/palindrome/nineball/lost/...) — 特殊属性 */
  charms?: string[]
  /** 出价铭文 (delegate) */
  delegate?: string
  /** 元数据 (CBOR 解码后, 任意 JSON) */
  metadata?: unknown
  /** Reinscription 标记 */
  reinscription?: boolean
}

/** Sat 详情 (ord API /sat/{ordinal_number}) */
export interface SatDetail {
  /** sat 编号 (0..2.1e15) */
  number: number
  /** 稀有度: common/uncommon/rare/epic/legendary/mythic */
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic'
  /** 出生区块 */
  block: number
  /** 区块内偏移 */
  offset: number
  /** 周期 (4 年) */
  cycle: number
  /** 纪元 (210000 块) */
  epoch: number
  /** Halving 期 */
  period: number
  /** Decimal 表示 (e.g. "0.0.0.0") */
  decimal?: string
  /** Degree 表示 (cycle°epoch′period″offset‴) */
  degree?: string
  /** Sat 名称 (a..nvtdijuwxlp 字典) */
  name?: string
  /** 关联的 inscriptions */
  inscriptions?: string[]
}

/** UTXO Output 详情 (ord API /output/{txid}:{vout}) */
export interface OutputDetail {
  txid: string
  vout: number
  value: number
  script_pubkey: string
  /** 包含的 sat 范围列表 [[start, end), ...] */
  sat_ranges?: Array<[number, number]>
  /** 关联的 inscriptions */
  inscriptions?: string[]
  /** 当前地址 */
  address?: string
  /** 是否 spent */
  spent?: boolean
}

/**
 * Ord recursive endpoint fetch.
 *
 *  D3 fix v10 (2026-05): 错误带 status + 人话 message.
 *   原 `ord 404: /r/inscription/abc...` 用户一脸懵, 现按 status 区分:
 *   - 404 → "未找到 (可能已被剪除或不存在)"
 *   - 429 → "ord 节点限流"
 *   - 5xx → "ord 节点暂时不可用"
 *   .status 字段挂在 error 上, 调用方可据此走分支 (如 404 静默 fallback).
 */
async function ordFetch<T>(path: string, _signal?: AbortSignal): Promise<T> {
  // [DEMO] 纯展示版: 绝不向真实 ord 节点发请求, 真实 fetch + response 解析已删除.
  //   抛 404 风格错误, 调用方既有 try-catch/fallback 自动走纯前端计算或空态.
  const _err = new Error('[DEMO] ord API disabled')
  ;(_err as any).status = 404
  ;(_err as any).path = path
  throw _err
}

/**
 * Recursive endpoint 原始响应 (`/r/inscription/<id>`).
 * 与 InscriptionDetail 字段名不同, 需 normalize.
 */
interface RecursiveInscriptionResponse {
  number: number          // → inscription_number
  sat?: number
  charms?: string[]
  content_type?: string
  content_length?: number
  delegate?: string
  fee?: number            // → genesis_fee
  height?: number
  id: string              // = "<txid>i<index>"
  output?: string
  satpoint?: string
  timestamp?: number
  value?: number          // → output_value
  address?: string
}

/**
 * 拉 inscription 完整详情.
 *
 *  D3 fix v7 (2026-05): 切换到 recursive endpoints.
 *
 * 历史: 走 `/inscription/<id>` JSON API. 但 ordinals.com 公开节点已将该 endpoint
 * 禁用 (HTTP 406 "JSON API disabled", 与 `/sat/`、`/output/` 一致, 2026 年 ord 节点
 * 公开 JSON 收紧). 整个 InscriptionSinglePage 自此打不开 — 在 watch-only 点 inscription
 * 必报错.
 *
 * 现在: 走 recursive endpoints (永久承诺不会被禁), 三个并发:
 *   - /r/inscription/<id>  : 基本 metadata (number, sat, fee, value, ...)
 *   - /r/children/<id>     : 子 inscription IDs
 *   - /r/parents/<id>      : 父 inscription IDs
 *
 * 字段映射 (recursive → InscriptionDetail):
 *   number  → inscription_number
 *   value   → output_value
 *   fee     → genesis_fee
 *   id      → genesis_transaction (取前 64 hex)
 *   parents.ids[0] → parent
 *   children.ids   → children
 */
export async function getInscription(id: string, signal?: AbortSignal): Promise<InscriptionDetail> {
  const safeId = encodeURIComponent(id)

  const [raw, childrenRes, parentsRes, metadataRes] = await Promise.all([
    ordFetch<RecursiveInscriptionResponse>(`/r/inscription/${safeId}`, signal),
    ordFetch<{ ids: string[] }>(`/r/children/${safeId}/inscriptions`, signal).catch(() =>
      ordFetch<{ ids: string[] }>(`/r/children/${safeId}`, signal).catch(() => ({ ids: [] })),
    ),
    ordFetch<{ ids: string[] }>(`/r/parents/${safeId}`, signal).catch(() => ({ ids: [] })),
    // metadata 大多数 inscription 没有, 404 当 undefined 处理
    ordFetch<unknown>(`/r/metadata/${safeId}`, signal).catch(() => undefined),
  ])

  // id 格式: "<hex txid>i<index>"  e.g. "abc...defi0"
  // txid 全是 hex (不含 'i'), index 是数字, 用 regex 严格匹配, 不匹配回退整个 id (防御).
  const idMatch = raw.id.match(/^([0-9a-fA-F]+)i\d+$/)
  const txid = idMatch ? idMatch[1] : raw.id

  return {
    inscription_number: raw.number,
    sat: raw.sat,
    parent: parentsRes.ids[0],
    children: childrenRes.ids,
    content_type: raw.content_type,
    content_length: raw.content_length,
    output_value: raw.value,
    address: raw.address,
    genesis_transaction: txid,
    genesis_fee: raw.fee,
    genesis_block_height: raw.height,
    timestamp: raw.timestamp,
    charms: raw.charms,
    delegate: raw.delegate,
    metadata: metadataRes,
    output: raw.output,
    satpoint: raw.satpoint,
  } as InscriptionDetail
}

/**
 * 拉 sat 完整详情 (rarity / name / decimal / cycle / epoch / period / inscriptions).
 *
 * v2 (2026-05): ordinals.com 公开节点 `/sat/<num>` JSON API 已 disabled (HTTP 406).
 * 实现切换为:
 *   1. metadata (rarity/block/offset/cycle/epoch/period/decimal/degree/name) 走前端
 *      纯计算 (Ordinal Theory 是确定性算法, 见 utils/satRarity.ts)
 *   2. inscriptions on sat 走 recursive endpoint `/r/sat/<num>` (公开节点仍可用)
 *
 * @param ordinalNumber sat 编号 (number 或 string, 自动转 BigInt)
 * @param signal AbortSignal 用于取消 inscription 列表请求
 */
export async function getSat(
  ordinalNumber: number | string,
  signal?: AbortSignal,
): Promise<SatDetail> {
  // metadata 全前端算
  const computed = computeSat(BigInt(ordinalNumber))

  // inscriptions on sat 走 recursive endpoint
  let inscriptions: string[] = []
  try {
    const r = await ordFetch<{ ids: string[] }>(`/r/sat/${ordinalNumber}`, signal)
    inscriptions = r.ids ?? []
  } catch (e: any) {
    // AbortError 透传
    if (e?.name === 'AbortError') throw e
    // 其他错误 (节点离线) 静默, inscriptions 留空
  }

  return {
    number: computed.number,
    rarity: computed.rarity,
    block: computed.block,
    offset: computed.offset,
    cycle: computed.cycle,
    epoch: computed.epoch,
    period: computed.period,
    decimal: computed.decimal,
    degree: computed.degree,
    name: computed.name,
    inscriptions,
  }
}

/**
 * 拉 output 详情 (含 sat ranges, 用于 sat hunting).
 *
 * /78: ordinals.com 公开节点 `/output/<txid:vout>` JSON API 已 disabled
 * (返回 "JSON API disabled" 文本而非 JSON, 同 `/sat/`、`/inscription/`).
 * 之前 InscriptionSendPage 拿不到 UTXO value/scriptPubKey, fallback 到 dust 546
 * 可能导致矿工费估算错误.
 *
 * 现在两层:
 *   1. 优先 ord (自定义 ord 端点 via VITE_ORD_BASE 仍可用)
 *   2. 降级到 mempool.space `/api/tx/{txid}` 取 vout[i] (公开免 key)
 *      只能拿 value + script_pubkey, sat_ranges 留空 (mempool 无 ord 索引)
 *
 * sat hunting 流程依赖 sat_ranges, 在公开节点环境下无法工作 (需自定义 ord 端点).
 * 普通 inscription send / 余额查询场景 fallback 后正常.
 */
export async function getOutput(
  txid: string,
  vout: number,
  signal?: AbortSignal,
  network: ExplorerNetwork = 'livenet',
): Promise<OutputDetail> {
  try {
    return await ordFetch<OutputDetail>(`/output/${txid}:${vout}`, signal)
  } catch (e: any) {
    if (e?.name === 'AbortError') throw e
    // ord 节点不可用 (404 / 406 disabled) → 降级 mempool.space
    // : 按 network 走 mainnet / testnet mempool, 避免 testnet tx 查 404.
    return await fetchOutputFromMempool(txid, vout, signal, network)
  }
}

/**
 * mempool.space fallback (公开免 key, 无 ord 索引).
 * 返回的 OutputDetail 缺 sat_ranges (sat hunting 用), 但有 value 和 script_pubkey
 * 足够支撑 inscription send 等核心场景.
 */
async function fetchOutputFromMempool(
  txid: string,
  vout: number,
  _signal?: AbortSignal,
  _network: ExplorerNetwork = 'livenet',
): Promise<OutputDetail> {
  // [DEMO] 纯展示版: 不向真实 mempool.space 发请求, 真实 fetch + response 解析已删除.
  //   返回类型匹配的占位 output (dust 546, 空 scriptPubKey), 让上层 send 流程能渲染空态.
  return {
    txid,
    vout,
    value: 546,
    script_pubkey: '',
    address: undefined,
    spent: undefined,
    inscriptions: undefined,
    sat_ranges: undefined,
  }
}

/** Inscription content URL (内联渲染) — [DEMO] 不连真实 ord 节点, 返回空串渲染占位/空态 */
export function inscriptionContentUrl(_id: string): string {
  return ''
}

/** Inscription preview (sandbox 渲染) — [DEMO] 不连真实 ord 节点, 返回空串渲染占位/空态 */
export function inscriptionPreviewUrl(_id: string): string {
  return ''
}

/** Rarity → 等级权重 (sat hunting 排序用) */
export const RARITY_WEIGHT: Record<SatDetail['rarity'], number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
  mythic: 5,
}

/** Rarity → 显示颜色 */
export const RARITY_COLOR: Record<SatDetail['rarity'], string> = {
  common: '#888',
  uncommon: '#19c37d',  // 绿
  rare: '#4a90ff',      // 蓝
  epic: '#a855f7',      // 紫
  legendary: '#f7931a', // 橙
  mythic: '#ff5b9b',    // 粉
}

/** Rarity → 中文名 */
export const RARITY_LABEL: Record<SatDetail['rarity'], string> = {
  common: '普通',
  uncommon: '不寻常',
  rare: '稀有',
  epic: '史诗',
  legendary: '传奇',
  mythic: '神话',
}
