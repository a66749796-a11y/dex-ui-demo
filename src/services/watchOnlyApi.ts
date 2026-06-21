/**
 * Watch-Only 服务 — 输入 BTC 地址即可观察资产 (余额/UTXO/铭文/历史)
 *
 * 数据源:
 *   - mempool.space 公开 API (BTC 余额/UTXO/历史) — 网络感知 (mainnet/testnet/signet)
 *   - 演示索引器 (铭文/DEMO token, 通过 nodeApi.getDexAddressUtxos)
 *
 * 不持私钥, 不能签名.
 *
 * 用途:
 *   - 关注大佬地址 / 项目方地址
 *   - 把冷钱包地址加进来观察 (不导入私钥)
 *   - 在不解锁钱包的情况下查看任意地址资产
 *
 * 历史 (v1 → v2 重构, 2026-05):
 *   v1 调用 ord daemon `/inscriptions/<addr>`, 但 ordinals.com 公开节点把 path
 *   段解析为 page-number (u32), 收到地址 → HTTP 400 → 函数静默返回空 → 用户
 *   永远看不到铭文. 同时 `/output/<txid:vout>` JSON API 也已 disabled.
 *   2026-03-09 后 Hiro Ordinals API 也已 sunset (410 Gone).
 *   v2 改走演示索引器 (可用时), 含
 *   inscription_id 分类. indexer 离线时降级为只显示 BTC 部分.
 */

import { getInscription } from './ordApi'
import type { InscriptionDetail } from './ordApi'
import { getDexAddressUtxos, type DexIndexerUtxo } from './nodeApi'

/** 支持的网络 (与 useWalletStore.NetworkType 对齐) */
export type WatchNetwork = 'livenet' | 'testnet' | 'signet'

/**
 * 解析 mempool.space base URL.
 *
 * [DEMO] 纯展示版: 不连任何真实 mempool.space 端点, 返回空串.
 * 保留函数签名以兼容既有 import.
 */
export function resolveMempoolBase(_network: WatchNetwork = 'livenet'): string {
  return ''
}

/** mempool.space /address/{addr} 响应 */
export interface AddressStats {
  address: string
  chain_stats: {
    funded_txo_count: number
    funded_txo_sum: number
    spent_txo_count: number
    spent_txo_sum: number
    tx_count: number
  }
  mempool_stats: {
    funded_txo_count: number
    funded_txo_sum: number
    spent_txo_count: number
    spent_txo_sum: number
    tx_count: number
  }
}

export interface AddressUtxo {
  txid: string
  vout: number
  value: number  // sats
  status: {
    confirmed: boolean
    block_height?: number
    block_time?: number
  }
}

export interface AddressTx {
  txid: string
  fee: number
  vin: Array<{
    prevout?: {
      scriptpubkey_address?: string
      value: number
    }
  }>
  vout: Array<{
    scriptpubkey_address?: string
    value: number
  }>
  status: {
    confirmed: boolean
    block_height?: number
    block_time?: number
  }
}

/** 接口 fetch 选项 */
export interface FetchOpts {
  signal?: AbortSignal
  /** 网络: 默认 livenet */
  network?: WatchNetwork
}

// [DEMO] 纯展示版: 原 memFetch / memErrorMessage / watchTimeoutSignal /
// MEM_RESPONSE_MAX 全部移除 — 它们承载了对 mempool.space 的真实 fetch
// (含 AbortController 超时 / 状态码翻译 / OOM 预检). 现在 watch-only 读取
// 函数直接返回类型匹配的空 mock, 不发任何真实网络请求.

/**
 * 把 mempool 返回 normalize 成完整 shape, 避免上层 `.field` 读到 undefined.
 * (2026-05): mempool 老版 / 网关代理 偶尔漏字段 → undefined + undefined = NaN.
 */
function normalizeStats(raw: any): AddressStats {
  const num = (x: any): number => (typeof x === 'number' && Number.isFinite(x)) ? x : 0
  const cs = raw?.chain_stats ?? {}
  const ms = raw?.mempool_stats ?? {}
  return {
    address: String(raw?.address ?? ''),
    chain_stats: {
      funded_txo_count: num(cs.funded_txo_count),
      funded_txo_sum:   num(cs.funded_txo_sum),
      spent_txo_count:  num(cs.spent_txo_count),
      spent_txo_sum:    num(cs.spent_txo_sum),
      tx_count:         num(cs.tx_count),
    },
    mempool_stats: {
      funded_txo_count: num(ms.funded_txo_count),
      funded_txo_sum:   num(ms.funded_txo_sum),
      spent_txo_count:  num(ms.spent_txo_count),
      spent_txo_sum:    num(ms.spent_txo_sum),
      tx_count:         num(ms.tx_count),
    },
  }
}

// 修复 (Bug 172): 入口处快速地址校验, 防 caller 传任意字符串调 mempool API.
//                BTC 地址有效字符集: legacy [1-9A-HJ-NP-Za-km-z], bech32 全 ASCII alnum.
//                这里只做基础形态 + 长度校验 (严格校验在 addressValidator).
function isPlausibleBtcAddress(addr: any): boolean {
  if (typeof addr !== 'string') return false
  if (addr.length < 14 || addr.length > 100) return false
  return /^[a-zA-Z0-9]+$/.test(addr)
}

/** 拉地址 stats (余额/总收入/总支出/tx 数) */
export async function getAddressStats(address: string, _opts?: FetchOpts): Promise<AddressStats> {
  if (!isPlausibleBtcAddress(address)) throw new Error(`invalid btc address: ${address}`)
  // [DEMO] 纯展示版: 不连 mempool.space, 返回零值 stats (余额=0), 让页面渲染"空资产".
  return normalizeStats({ address })
}

/** 拉地址 UTXO 列表 */
export async function getAddressUtxos(address: string, _opts?: FetchOpts): Promise<AddressUtxo[]> {
  if (!isPlausibleBtcAddress(address)) throw new Error(`invalid btc address: ${address}`)
  // [DEMO] 纯展示版: 不连 mempool.space, 返回空 UTXO 列表.
  return []
}

/** 拉地址 txs (最近 25 个, mempool.space 默认) */
export async function getAddressTxs(address: string, _opts?: FetchOpts): Promise<AddressTx[]> {
  if (!isPlausibleBtcAddress(address)) throw new Error(`invalid btc address: ${address}`)
  // [DEMO] 纯展示版: 不连 mempool.space, 返回空交易历史.
  return []
}

/** 当前余额 (sats) = funded - spent (含 mempool) */
/**
 * 余额计算 = chain confirmed + mempool unconfirmed (sats).
 *
 *  D3 fix v6 (2026-05): NaN 防御
 *   mempool API 偏离表现 / 字段缺失 → 原实现返 NaN
 *   → UI 显示 "0.NaN BTC". 现在字段未定义 → 走 0.
 */
export function calcBalance(stats: AddressStats): number {
  const cs = stats?.chain_stats ?? ({} as any)
  const ms = stats?.mempool_stats ?? ({} as any)
  const num = (x: any): number => (typeof x === 'number' && Number.isFinite(x)) ? x : 0
  const chain = num(cs.funded_txo_sum) - num(cs.spent_txo_sum)
  const mempool = num(ms.funded_txo_sum) - num(ms.spent_txo_sum)
  return chain + mempool
}

/** 拉地址持有的 inscription IDs */
export interface AddressInscriptions {
  ids: string[]
  more: boolean
  page_index: number
  /** 数据源标记: 'dex-indexer' | 'unavailable' */
  source: 'dex-indexer' | 'unavailable'
}

/**
 * 拉地址持有的 inscription IDs.
 *
 * 走演示索引器 (`/api/dex/address/<addr>/utxo`),
 * 因为 ordinals.com 公开节点的 by-address 与 by-output JSON API 都已 disabled.
 *
 * indexer 离线时返回 `source: 'unavailable'`, 调用者应显示明确提示
 * (而非错误地展示空数据).
 *
 * @param address BTC 地址
 * @param opts 含 signal
 */
export async function getAddressInscriptions(
  address: string,
  opts?: FetchOpts,
): Promise<AddressInscriptions> {
  // 网络 testnet/signet 时, 演示索引器也在 mainnet 命名空间下,
  // 暂未支持 testnet 铭文索引 → 直接降级
  if (opts?.network && opts.network !== 'livenet') {
    return { ids: [], more: false, page_index: 0, source: 'unavailable' }
  }
  // signal 透传, 用户切换地址时正确取消旧请求
  const utxos = await getDexAddressUtxos(address, 'l1', opts?.signal)
  if (!utxos) {
    return { ids: [], more: false, page_index: 0, source: 'unavailable' }
  }
  const ids = utxos
    .filter((u: DexIndexerUtxo) => !!u.inscriptionId)
    .map((u: DexIndexerUtxo) => u.inscriptionId as string)
  // 去重 (同一 inscription 可能被复制到多 utxo, 理论上不应发生但兜底)
  const dedup = Array.from(new Set(ids))
  return {
    ids: dedup,
    more: false,
    page_index: 0,
    source: 'dex-indexer',
  }
}

/** 批量拉 inscription 详情 (用于 Watch-Only 缩略图) */
export async function getInscriptionDetails(ids: string[], maxConcurrent = 5): Promise<InscriptionDetail[]> {
  // 修复 (Bug 173): ids cap 防 caller 传 100K 让 watch 页面 hang. 每个 ids 入参也校验,
  //                 避免 attacker 在 ids 里夹 path-traversal 字符串.
  if (!Array.isArray(ids)) return []
  const INSCRIPTION_ID_RE = /^[0-9a-fA-F]{64}i\d{1,4}$/
  const filtered = ids.filter(id => typeof id === 'string' && INSCRIPTION_ID_RE.test(id)).slice(0, 200)
  const concurrency = Math.min(Math.max(1, maxConcurrent | 0), 10)
  const results: InscriptionDetail[] = []
  for (let i = 0; i < filtered.length; i += concurrency) {
    const batch = filtered.slice(i, i + concurrency)
    const list = await Promise.all(batch.map(id => getInscription(id).catch(() => null)))
    for (const d of list) if (d) results.push(d)
  }
  return results
}

/** 关注地址列表 (localStorage 持久化) */
const WATCH_KEY = 'dex:watch:addresses:v1'

export interface WatchedAddress {
  address: string
  label?: string
  addedAt: number  // unix ms
  /**
   *  D3 fix v6 (2026-05): 绑定 network
   *
   * 老数据无此字段 → 默认 'livenet' (以前仅支持 mainnet)
   * 新增记录一定带 network, 避免跨网 fetch 4xx.
   */
  network?: WatchNetwork
}

/** 上限保护 — 单个用户的观察列表不应过大 (UI 渲染 + localStorage quota 双角度) */
export const WATCH_LIST_MAX = 200

/**
 * 保存失败原因.
 *   'quota'      = localStorage 5MB 配额耗尽
 *   'unavailable'= localStorage 不可用 (隐私模式 / 禁用)
 */
export type SaveWatchListError = 'quota' | 'unavailable'

// 修复 (Bug 169-170): watch list schema 严格校验防 attacker 注入恶意 entry
//   (例如 label 是 javascript: 链接, 或 address 含路径/控制字符).
//   也防 attacker 灌 100k 条吃 localStorage quota.
function isValidWatched(x: any): x is WatchedAddress {
  if (!x || typeof x !== 'object') return false
  if (typeof x.address !== 'string' || x.address.length < 14 || x.address.length > 100) return false
  if (!/^[a-zA-Z0-9]+$/.test(x.address)) return false
  if (x.label !== undefined && (typeof x.label !== 'string' || x.label.length > 80)) return false
  if (typeof x.addedAt !== 'number' || !isFinite(x.addedAt) || x.addedAt < 0) return false
  if (x.network !== undefined && x.network !== 'livenet' && x.network !== 'testnet' && x.network !== 'signet') return false
  return true
}

export function loadWatchList(): WatchedAddress[] {
  try {
    const raw = localStorage.getItem(WATCH_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    // 修复 (Bug 170): 先 cap 再 validate, 防 attacker 灌 1M 条让 filter 卡线程.
    const limited = arr.length > WATCH_LIST_MAX ? arr.slice(0, WATCH_LIST_MAX) : arr
    return limited.filter(isValidWatched)
  } catch {
    return []
  }
}

/**
 * 保存观察列表.
 *
 * 失败时**抛出**而不是静默吞错 (历史 silent-fail 让用户以为加成功但实际丢失).
 * 调用者 (addWatched) 负责把失败原因转成可读 toast.
 *
 * @throws SaveWatchListError
 */
export function saveWatchList(list: WatchedAddress[]): void {
  try {
    localStorage.setItem(WATCH_KEY, JSON.stringify(list))
  } catch (e: any) {
    // QuotaExceededError 在不同浏览器命名不同 (code 22, 1014, name 各异)
    const isQuota =
      e?.name === 'QuotaExceededError' ||
      e?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      e?.code === 22 ||
      e?.code === 1014
    const reason: SaveWatchListError = isQuota ? 'quota' : 'unavailable'
    const err = new Error(`watchlist save failed: ${reason}`)
    ;(err as any).reason = reason
    throw err
  }
}

/**
 * 加入观察列表.
 *
 * 行为:
 *   - 已存在 (同 address + 同 network) → 静默返回原列表
 *   - 超过 WATCH_LIST_MAX → 抛 Error('list-full') 让 UI 提示
 *   - 写 storage 失败 → 抛 SaveWatchListError ('quota' | 'unavailable')
 *
 *  D3 fix v6: 同地址不同 network 视为不同记录 (testnet 与 mainnet 可同时存)
 */
export function addWatched(
  address: string,
  label?: string,
  network: WatchNetwork = 'livenet',
): WatchedAddress[] {
  // 修复 (Bug 171): 入参校验防把畸形数据写进 localStorage.
  if (!isPlausibleBtcAddress(address)) {
    throw new Error(`invalid btc address: ${address}`)
  }
  if (label !== undefined && (typeof label !== 'string' || label.length > 80)) {
    throw new Error(`invalid label: must be string ≤80 chars`)
  }
  if (network !== 'livenet' && network !== 'testnet' && network !== 'signet') {
    throw new Error(`invalid network: ${network}`)
  }
  const list = loadWatchList()
  // 同 address 同 network 视为重复
  if (list.some(w => w.address === address && (w.network ?? 'livenet') === network)) {
    return list
  }
  if (list.length >= WATCH_LIST_MAX) {
    const err = new Error(`watchlist full: max ${WATCH_LIST_MAX} entries`)
    ;(err as any).reason = 'list-full'
    throw err
  }
  const next = [...list, { address, label, addedAt: Date.now(), network }]
  saveWatchList(next)
  return next
}

/**
 * 返回仅当前网络下的观察地址 (老记录无 network 视作 livenet).
 */
export function loadWatchListByNetwork(network: WatchNetwork): WatchedAddress[] {
  return loadWatchList().filter(w => (w.network ?? 'livenet') === network)
}

/**
 * 移除观察地址.
 *
 *  D3 fix v6: 当 network 指定时仅删该 (address, network) 组合,
 * 不指定时删所有 network 下的同地址 (向后兼容).
 */
export function removeWatched(address: string, network?: WatchNetwork): WatchedAddress[] {
  const list = loadWatchList().filter(w => {
    if (w.address !== address) return true
    if (network === undefined) return false  // 老行为: 删所有 network
    return (w.network ?? 'livenet') !== network
  })
  saveWatchList(list)
  return list
}

/**
 * BTC 地址校验 (: 统一到 addressValidator, 含 testnet + 严格字符集).
 * @deprecated prefer importing from '@/utils/addressValidator'
 */
export { isValidBtcAddress } from '../utils/addressValidator'

/** 格式化 sats → BTC 显示 */
/**
 * Sats → 人话 BTC/sats 字符串.
 *
 * 规则:
 *   - 非有限数 / 0 → "0 BTC"
 *   - 负数: 视作绝对值并保留符号 (理论 mempool 不会, 但 NaN→0 后用户可能输入异常)
 *   - >= 10_000 sats (= 0.0001 BTC) → "0.00010000 BTC" (BTC 8 位小数)
 *   - <  10_000 sats → "1,234 sats" (本币显示, 避免 0.0000XXXX 长串)
 *
 *  D3 fix v8 (2026-05): 老实现两条 if 分支返回完全相同字符串 (死代码), 简化.
 */
export function formatSatsBtc(sats: number): string {
  if (!Number.isFinite(sats) || sats === 0) return '0 BTC'
  const sign = sats < 0 ? '-' : ''
  const abs = Math.abs(sats)
  if (abs < 10_000) return `${sign}${abs.toLocaleString()} sats`
  return `${sign}${(abs / 1e8).toFixed(8)} BTC`
}
