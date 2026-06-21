/**
 * useSatHunter — 钱包内 utxo 稀有 sat 扫描
 *
 * 工作流:
 *   1. 取用户当前 BTC 地址的所有 utxo (utxo 数据源, demo 版返回空)
 *   2. 对每个 utxo 调 ord API /output/{txid}:{vout} 拿 sat_ranges
 *   3. 对每个 range 取首 sat 调 /sat/{ord} 拿 rarity
 *   4. 收集 rarity > common 的展示, 按 rarity 排序
 *   5. 结果缓存 localStorage (按地址 + utxo 列表 hash, 24h 过期)
 *
 * 速率控制: 公开 ord 节点限流, 每秒 3-5 个请求.
 *
 * 完全钱包端实现, 不依赖交易所.
 */

import { ref, computed } from 'vue'
import { RARITY_WEIGHT, type SatDetail } from '../services/ordApi'

export interface RareSat {
  /** sat 编号 */
  number: number
  /** 稀有度 */
  rarity: SatDetail['rarity']
  /** sat 名称 (a..nvtdijuwxlp) */
  name?: string
  /** 出生区块 */
  block: number
  /** 度数表示 */
  degree?: string
  /** 所在 utxo */
  utxo: { txid: string; vout: number; value: number }
  /** 该 sat 上是否有 inscription */
  inscriptions?: string[]
}

export interface ScanProgress {
  total: number
  done: number
  current: string  // 正在扫描的 utxo 描述
}

const CACHE_KEY = 'dex:sat-hunter:cache:v1'
const CACHE_TTL_MS = 24 * 60 * 60 * 1000  // 24h

/**
 * 拉取地址的 utxo 列表.
 * [SAFETY-SCRUBBED] 本 demo 为 mock-only: 不向任何真实 utxo 数据源拉数据.
 * 原本的真实 fetch 逻辑及端点字面量已移除, 直接返回空列表.
 */
async function fetchAddressUtxos(_address: string): Promise<Array<{ txid: string; vout: number; value: number }>> {
  return []
}

interface CacheEntry {
  address: string
  utxoHash: string  // utxo 列表 hash 防止过期数据
  rareSats: RareSat[]
  scanned: number  // 已扫 utxo 数
  totalUtxos: number
  ts: number
}

function utxoListHash(utxos: Array<{ txid: string; vout: number }>): string {
  return utxos.map(u => `${u.txid}:${u.vout}`).sort().join('|').slice(0, 64)
}

function loadCache(address: string): CacheEntry | null {
  try {
    const raw = localStorage.getItem(`${CACHE_KEY}:${address}`)
    if (!raw) return null
    const entry = JSON.parse(raw) as CacheEntry
    if (Date.now() - entry.ts > CACHE_TTL_MS) return null
    return entry
  } catch {
    return null
  }
}

function saveCache(entry: CacheEntry) {
  try {
    localStorage.setItem(`${CACHE_KEY}:${entry.address}`, JSON.stringify(entry))
  } catch { /* ignore */ }
}

export function useSatHunter() {
  const scanning = ref(false)
  const progress = ref<ScanProgress>({ total: 0, done: 0, current: '' })
  const rareSats = ref<RareSat[]>([])
  const errorMsg = ref('')
  const lastScanTime = ref<number | null>(null)

  let abortCtrl: AbortController | null = null

  /** 按 rarity 权重排序 (legendary > epic > rare > uncommon) */
  const sortedRareSats = computed(() => {
    return [...rareSats.value].sort((a, b) => {
      const wDiff = RARITY_WEIGHT[b.rarity] - RARITY_WEIGHT[a.rarity]
      if (wDiff !== 0) return wDiff
      return a.number - b.number
    })
  })

  /** 加载缓存 */
  function loadFromCache(address: string): boolean {
    const entry = loadCache(address)
    if (!entry) return false
    rareSats.value = entry.rareSats
    lastScanTime.value = entry.ts
    progress.value = { total: entry.totalUtxos, done: entry.scanned, current: '' }
    return true
  }

  /** 启动扫描 (主动) */
  async function scan(
    address: string,
    options?: { rateMs?: number; maxUtxos?: number; network?: 'livenet' | 'testnet' },
  ) {
    if (scanning.value) return
    if (!address) { errorMsg.value = '钱包未连接'; return }
    // : sat rarity 是 mainnet Ordinal Theory 概念, testnet 没有
    // 等价供应模型 + ord 索引器仅 mainnet. 之前 testnet 调 scan 会拉空 / 404,
    // 转身报"扫描失败 4xx", 用户不知道根本不该尝试.
    const net = options?.network ?? 'livenet'
    if (net !== 'livenet') {
      errorMsg.value = '稀有聪扫描仅支持 mainnet 钱包 (testnet/signet 无 sat rarity 概念)'
      return
    }

    abortCtrl?.abort()
    abortCtrl = new AbortController()
    const signal = abortCtrl.signal

    scanning.value = true
    errorMsg.value = ''
    rareSats.value = []
    progress.value = { total: 0, done: 0, current: '加载 utxo...' }

    const rateMs = options?.rateMs ?? 250  // 每个请求间隔 (250ms = 4 req/s)
    const maxUtxos = options?.maxUtxos ?? 100  // 单次扫描上限

    try {
      // Step 1: 拉 utxo 列表
      const utxos = await fetchAddressUtxos(address)
      const limited = utxos.slice(0, maxUtxos)
      progress.value = { total: limited.length, done: 0, current: '开始扫描...' }

      const found: RareSat[] = []
      // [SAFETY-SCRUBBED] 本 demo 为 mock-only: 不调 ord 节点 /output /sat API
      // 查询 sat_ranges / rarity. 原本逐 utxo 拉取并筛选稀有聪的逻辑已移除.
      // fetchAddressUtxos 返回空, 故无可扫 utxo, 扫描结果为空 (UI 显示"未找到").
      void rateMs   // 速率参数保留 (中性化后不再使用)
      void signal   // abort signal 保留 (中性化后不再使用)

      rareSats.value = found
      lastScanTime.value = Date.now()

      // 缓存
      saveCache({
        address,
        utxoHash: utxoListHash(limited),
        rareSats: found,
        scanned: limited.length,
        totalUtxos: utxos.length,
        ts: Date.now(),
      })

      progress.value = { total: limited.length, done: limited.length, current: '完成' }
    } catch (e: any) {
      if (e.name !== 'AbortError') {
        errorMsg.value = `扫描失败: ${e.message ?? e}`
      }
    } finally {
      scanning.value = false
    }
  }

  /** 取消扫描 */
  function cancel() {
    abortCtrl?.abort()
    scanning.value = false
  }

  return {
    scanning,
    progress,
    rareSats: sortedRareSats,
    errorMsg,
    lastScanTime,
    scan,
    cancel,
    loadFromCache,
  }
}
