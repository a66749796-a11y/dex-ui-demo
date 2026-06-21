/**
 * dexChainIndexerApi.ts — DEMO 链 / BTC 主网 indexer 客户端 (纯 UI 展示版)
 *
 * [SAFETY-SCRUBBED] 展示版: 本模块所有 indexer 调用本体已删除, 每个 API 桩化为
 * throw('[DEMO] ...') 或返回类型匹配的空 mock。真实 indexer 主机/端口/端点字面量/
 * 部署细节均已移除, 绝不发真实请求。
 *
 * 逻辑分层 (仅技术 key):
 *   - layer 'l1' → BTC 主网 indexer  (demo: 已禁用)
 *   - layer 'l2' → DEMO 链 indexer    (demo: 已禁用)
 *
 * 默认 layer = 'l2' (DEMO 链账本视图)。
 * 命名约定: 用户可见 "BTC 主网" / "DEMO 链"; 代码内 layer:'l1'|'l2' 是技术 key, 保留。
 */

import { type DexLayer } from './nodeApi'

// ════════════════════════════════════════════
//  类型定义
// ════════════════════════════════════════════

/**
 * 通用 indexer 响应封装.
 * 所有 v3 端点形如 { code: 0, msg: 'ok', data: T }.
 */
export interface DexIndexerResp<T> {
  code: number
  msg: string
  data: T | null
}

/**
 * 稀有聏 (exotic sat) UTXO.
 * 字段对齐 数据源(演示) /exotic/address/{addr} 输出.
 */
export interface RareUtxo {
  utxo: string         // 'txid:vout'
  value: number        // 聏数 (sats)
  rarity?: string      // 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic'
  name?: string        // 命名 (如 'pizza')
  type?: string        // 'pizza' | 'palindrome' | 'block-reward' ...
  satNumber?: string
}

/**
 * UTXO range 上的协议资产标记.
 */
export interface UtxoAssets {
  utxo: string
  value: number
  assets?: Array<{
    ticker: string
    protocol: 'sdk' | 'brc-20' | 'ord' | 'rune'
    amount: string
    inscription_id?: string
  }>
}

/**
 * 命名空间名持有信息.
 */
export interface NsName {
  name: string
  fullName: string
  owner: string
  utxo: string
  value: number
  inscriptionId?: string
}

/**
 * Ticker 持有者条目.
 */
export interface TickerHolder {
  address: string
  amount: string
  pct?: number
}

/**
 * 矿工信息 (DEMO 链矿工 / L2 referrer).
 */
export interface MinerInfo {
  pubkey: string
  address?: string
  name?: string
  totalReward?: string
  blocksMined?: number
}

/**
 * BTC tx 广播请求体.
 */
export interface PushTxReq {
  SignedTxHex: string
}

/**
 * BTC tx 广播响应.
 */
export interface PushTxResp {
  code: number
  msg: string
  data: { txid: string } | null
}

/**
 * 一个 indexer 数据库软锁的 UTXO 记录 (实际返回结构).
 *
 * 这是上游索引器 v3/utxos/locked/{addr} 的真实返回结构:
 * 用户主动调 v3/utxo/lock (或铭文协议自动锁) 后, indexer 写入数据库, 这里返回.
 *
 * 跟 BIP65 OP_CLTV 链上硬锁**不同**: 这是 indexer 层面的"防误花标签", 链上 UTXO 仍可花,
 * 钱包 UI 看到这个列表后自动避开 (防用户误花稀有 sat / 铭文 UTXO).
 *
 * 字段大小写 (Pascal) 是 indexer 直接序列化 Go struct 出来的, 不要改成 camelCase.
 */
export interface LockedUtxo {
  /** indexer 内部 UTXO id (uint64). 可用于跟 getAllUtxos 等接口对齐. */
  UtxoId: number
  /** "txid:vout" 形式的 outpoint, 钱包 coin-selection 主要用此字段排除. */
  Outpoint: string
  /** UTXO 金额 (satoshi). */
  Value: number
  /** Base64 scriptPubKey (一般不需要, 钱包不解析). */
  PkScript?: string
  /** 该 UTXO 内含的协议资产 (inscriptions / runes / brc20 等). 空数组 = 纯 sats 锁. */
  Assets?: Array<{
    Name: { Protocol: string; Type: string; Ticker: string }
    Amount: string
    Precision?: number
    BindingSat?: number
    Offsets?: Array<{ Start: number; End: number }>
  }>
}

/**
 * UTXO 选取响应 (钱包构造 PSBT 凑金额用).
 */
export interface UtxoSelectResp {
  utxos: Array<{ utxo: string; value: number }>
  total: number
}

// ════════════════════════════════════════════
//  端点封装
// ════════════════════════════════════════════

// [DEMO] indexer host / port / 部署细节 / 所有端点字面量已移除.
// 展示版不发任何真实网络请求: 每个 API 桩化为 throw 或返回类型匹配的 mock.
// 导出名称与签名保持不变, 供 UI 类型对齐; layer/signal 等参数在桩里不再使用.

/**
 * 健康检查. [DEMO disabled]
 */
export async function getHealth(_layer: DexLayer = 'l2', _signal?: AbortSignal): Promise<{ status: string; version: string }> {
  throw new Error('[DEMO] getHealth disabled')
}

/**
 * indexer 同步高度. [DEMO disabled]
 */
export async function getBestHeight(_layer: DexLayer = 'l2', _signal?: AbortSignal): Promise<number> {
  return 0
}

/**
 * 地址资产汇总 (聚合视图, 钱包页主拉接口). [DEMO disabled]
 */
export async function getAddressSummary(
  _address: string,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<DexIndexerResp<any[]>> {
  return { code: -1, msg: '[DEMO] getAddressSummary disabled', data: null }
}

/**
 * 全部 UTXO (含资产标记). [DEMO disabled]
 */
export async function getAllUtxos(
  _address: string,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<DexIndexerResp<any>> {
  return { code: -1, msg: '[DEMO] getAllUtxos disabled', data: null }
}

/**
 * 普通 BTC UTXO (排除资产 UTXO, 钱包矿工费 / 找零专用). [DEMO disabled]
 */
export async function getPlainUtxos(
  _address: string,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<DexIndexerResp<any>> {
  return { code: -1, msg: '[DEMO] getPlainUtxos disabled', data: null }
}

/**
 * 稀有聏 UTXO (exotic sat). [DEMO disabled]
 */
export async function getRareUtxos(
  _address: string,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<DexIndexerResp<RareUtxo[]>> {
  return { code: -1, msg: '[DEMO] getRareUtxos disabled', data: null }
}

/**
 * 单 UTXO 上的协议资产标记 (utxo='txid:vout'). [DEMO disabled]
 */
export async function getUtxoByRange(
  _utxo: string,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<DexIndexerResp<UtxoAssets>> {
  return { code: -1, msg: '[DEMO] getUtxoByRange disabled', data: null }
}

/**
 * 凑足金额的 UTXO 选取 (钱包构造 PSBT 输入). [DEMO disabled]
 */
export async function selectUtxos(
  _address: string,
  _value: number,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<DexIndexerResp<UtxoSelectResp>> {
  return { code: -1, msg: '[DEMO] selectUtxos disabled', data: null }
}

/**
 * 命名空间名查询 (L2 ns). [DEMO disabled]
 */
export async function getNsName(
  _name: string,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<DexIndexerResp<NsName>> {
  return { code: -1, msg: '[DEMO] getNsName disabled', data: null }
}

/**
 * 地址持有的命名空间名列表. [DEMO disabled]
 */
export async function getAddressNs(
  _address: string,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<DexIndexerResp<NsName[]>> {
  return { code: -1, msg: '[DEMO] getAddressNs disabled', data: null }
}

/**
 * 地址某 ticker 资产详情 (单协议视图). [DEMO disabled]
 */
export async function getAddressTickerAssets(
  _address: string,
  _ticker: string,
  _layer: DexLayer = 'l2',
  _start = 0,
  _limit = 50,
  _signal?: AbortSignal,
): Promise<DexIndexerResp<any>> {
  return { code: -1, msg: '[DEMO] getAddressTickerAssets disabled', data: null }
}

/**
 * Ticker 全网持有者列表. [DEMO disabled]
 */
export async function getTickerHolders(
  _ticker: string,
  _layer: DexLayer = 'l2',
  _start = 0,
  _limit = 50,
  _signal?: AbortSignal,
): Promise<DexIndexerResp<TickerHolder[]>> {
  return { code: -1, msg: '[DEMO] getTickerHolders disabled', data: null }
}

/**
 * 矿工信息. [DEMO disabled]
 */
export async function getMinerInfo(
  _pubkey: string,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<DexIndexerResp<MinerInfo>> {
  return { code: -1, msg: '[DEMO] getMinerInfo disabled', data: null }
}

/**
 * 推荐人查询. [DEMO disabled]
 */
export async function getReferrerByAddress(
  _address: string,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<DexIndexerResp<{ name?: string; address?: string }>> {
  return { code: -1, msg: '[DEMO] getReferrerByAddress disabled', data: null }
}

/**
 * 锁定 UTXO 列表 (防误花稀有聏 / 铭文). [DEMO disabled]
 */
export async function getLockedUtxos(
  _address: string,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<DexIndexerResp<LockedUtxo[]>> {
  return { code: -1, msg: '[DEMO] getLockedUtxos disabled', data: null }
}

/**
 * 拉原始 tx hex. [DEMO disabled] (真实 BTC RPC 代理已移除)
 */
export async function getRawTx(
  _txid: string,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<DexIndexerResp<{ hex: string }>> {
  return { code: -1, msg: '[DEMO] getRawTx disabled', data: null }
}

/**
 * 广播签好的 tx. [DEMO disabled] (真实链上广播已移除)
 */
export async function pushTx(
  _signedTxHex: string,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<PushTxResp> {
  throw new Error('[DEMO] pushTx broadcast disabled')
}

/**
 * 解锁 ordinals UTXO. [DEMO disabled] (真实签名解锁请求已移除)
 */
export async function unlockOrdinals(
  _utxos: string[],
  _pubKey: string,
  _sig: string,
  _layer: DexLayer = 'l2',
  _signal?: AbortSignal,
): Promise<DexIndexerResp<{ unlocked: string[] }>> {
  throw new Error('[DEMO] unlockOrdinals disabled')
}

// ════════════════════════════════════════════
//  默认导出: 一个对象集合, 便于按需 import.
// ════════════════════════════════════════════

export const dexChainIndexerApi = {
  getHealth,
  getBestHeight,
  getAddressSummary,
  getAllUtxos,
  getPlainUtxos,
  getRareUtxos,
  getUtxoByRange,
  selectUtxos,
  getNsName,
  getAddressNs,
  getAddressTickerAssets,
  getTickerHolders,
  getMinerInfo,
  getReferrerByAddress,
  getLockedUtxos,
  getRawTx,
  pushTx,
  unlockOrdinals,
}

export default dexChainIndexerApi
