/**
 * useDexChainAssets.ts — 拉 DEMO 链账本资产并写入 store 的 hook (P1.4)
 *
 * 职责:
 *   1. 监听 walletStore.account.address
 *   2. 地址变化时自动 reset + refetch
 *   3. 调 dexChainIndexerApi.getAddressSummary 拉资产汇总 (演示)
 *   4. 按 Name.Protocol 分桶写到 useDexChainAssetsStore
 *   5. 暴露 refresh() 给页面手动触发刷新
 *
 * 数据源 = 演示数据源. 未启用时后端接口(演示)返回空, hook 静默兜底显示 0.
 *
 * 命名约定: 用户可见 "DEMO 链".
 */

import { onMounted, onUnmounted, ref, watch } from 'vue'
import {
  getAddressSummary as getChainAddressSummary,
  getRareUtxos as getChainRareUtxos,
} from '@/services/dexChainIndexerApi'
import type { DexDisplayAsset } from '@/services/nodeApi'
import { useDexChainAssetsStore, type DexChainAssetItem } from '@/stores/useDexChainAssetsStore'
import { useWalletStore } from '@/stores/useWalletStore'

// ════════════════════════════════════════════
//  分桶器
// ════════════════════════════════════════════

/**
 * DexDisplayAsset Protocol 字段标准化.
 * 索引器返回的 Protocol 字段大小写不一, 统一规范化.
 */
function normalizeProtocol(p?: string): string {
  return (p || '').trim().toLowerCase()
}

/**
 * 把 DexDisplayAsset[] 按 Protocol 字段分桶.
 * 桶: plain | sdk | brc20 | runes | ord | other
 *
 * Protocol 字段语义 (演示):
 *   ''                   → plain BTC (无协议标记的纯聪)
 *   'ordx' / 'sdk'     → sdk 桶
 *   'brc-20' / 'brc20'   → BRC-20
 *   'runes'              → Runes
 *   'ord'                → 通用 Ordinals 铭文
 *   其他                 → other 桶
 */
export function bucketAssetsByProtocol(assets: DexDisplayAsset[]) {
  const plain: DexChainAssetItem[] = []
  const L2: DexChainAssetItem[] = []
  const brc20: DexChainAssetItem[] = []
  const runes: DexChainAssetItem[] = []
  const ord: DexChainAssetItem[] = []
  const other: DexChainAssetItem[] = []

  for (const a of assets) {
    const ty = a?.Name?.Type
    // 资产汇总解析 (演示实现):
    //   Type === '*' 是"全部聪总计"虚拟行 (= totalSats), 不是真 UTXO, 不进任何资产桶,
    //     否则 plain 桶里会多一条和真 plain 行重复的脏行 (截图里的 "BTC[BTC] 500").
    //   Type === 'n' 直接 continue 跳过 (命名空间名, 非可花资产).
    if (ty === '*' || ty === 'n') continue
    const p = normalizeProtocol(a?.Name?.Protocol)
    const item: DexChainAssetItem = {
      ticker: a?.Name?.Ticker,
      protocol: p,
      type: ty,
      amount: a?.Amount,
      precision: a?.Precision,
      bindingSat: a?.BindingSat,
    }
    if (!p) plain.push(item)
    else if (p === 'ordx' || p === 'sdk') L2.push(item)
    else if (p === 'brc-20' || p === 'brc20') brc20.push(item)
    else if (p === 'runes' || p === 'rune') runes.push(item)
    else if (p === 'ord' || p === 'ordinals') ord.push(item)
    else other.push(item)
  }
  return { plain, sdk, brc20, runes, ord, other }
}

/**
 * 取 DEMO 链 BTC 总余额 (聪), 用于 hero / 主余额显示.
 *
 * 资产汇总解析 (演示实现):
 *   summary.data 里 Name.Type === '*' 那一条的 Amount 就是"该地址全部聪总计",
 *   直接 `assetsStore.setTotalSats(item.Amount)`.
 *
 * 实测 indexer 返回 (示例地址):
 *   [{Name:{Protocol:'',Type:'',  Ticker:''}, Amount:'12345'},   ← plain BTC 行
 *    {Name:{Protocol:'',Type:'*', Ticker:''}, Amount:'12345'}]   ← 总计虚拟行 (取这条)
 *
 * 注意: 不能把所有行 Amount 累加 — '*' 行本身就是总计, 和 plain 行重复, 累加会翻倍 (21000).
 *
 * 兜底: 万一某些地址没有 '*' 行 (旧 indexer), 退回累加 plain 行 (Type !== '*' 且 Type !== 'n'
 * 且 Protocol === '' 的纯聪), 仍按"BTC = 纯聪"语义, 不混协议资产.
 */
export function estimateTotalSats(assets: DexDisplayAsset[]): number {
  if (!Array.isArray(assets)) return 0
  // 主路径: 取 Type === '*' 那条总计行 (设置总聪数).
  const starRow = assets.find((a) => a?.Name?.Type === '*')
  if (starRow) {
    const amt = Number(starRow.Amount ?? 0)
    return Number.isFinite(amt) ? Math.floor(amt) : 0
  }
  // 兜底: 无 '*' 行时累加纯聪 plain 行 (Protocol==='' 且非 '*'/'n').
  let total = 0
  for (const a of assets) {
    const ty = a?.Name?.Type
    if (ty === '*' || ty === 'n') continue
    if ((a?.Name?.Protocol || '') !== '') continue
    const amt = Number(a?.Amount ?? 0)
    if (!Number.isFinite(amt)) continue
    total += amt
  }
  return Math.floor(total)
}

// ════════════════════════════════════════════
//  Hook
// ════════════════════════════════════════════

export interface UseDexChainAssetsOpts {
  /** 自动跟随 walletStore.account.address 变化拉数据 (默认 true). */
  autoWatch?: boolean
  /** 挂载时立即拉一次 (默认 true). */
  fetchOnMount?: boolean
  /** 是否同时拉稀有聏 UTXO (默认 true). */
  includeRare?: boolean
  /** indexer 层标识 (演示). 默认 'l1'. */
  layer?: 'l1' | 'l2'
}

export function useDexChainAssets(opts: UseDexChainAssetsOpts = {}) {
  const { autoWatch = true, fetchOnMount = true, includeRare = true, layer = 'l1' } = opts

  const store = useDexChainAssetsStore()
  const walletStore = useWalletStore()

  /** 当前正在飞行的 abort controller (取消上一次请求). */
  let abortCtl: AbortController | null = null

  /** 地址 ref (从 walletStore.account 提取). */
  const address = ref<string>('')
  const updateAddress = () => {
    address.value = walletStore.account?.address || ''
  }
  updateAddress()

  /**
   * 拉资产并写到 store. 无 address 时清空.
   */
  async function refresh(): Promise<void> {
    updateAddress()
    const addr = address.value
    if (!addr) {
      store.reset()
      return
    }

    // 取消上一次未完成请求
    if (abortCtl) {
      try { abortCtl.abort() } catch {}
    }
    abortCtl = new AbortController()
    const signal = abortCtl.signal

    store.setLoading(true)
    store.setError('')
    store.setCurrentAddress(addr)

    try {
      // 1. 主拉: address summary (按协议分桶的全量资产)
      const summaryResp = await getChainAddressSummary(addr, layer, signal)
      const data = (summaryResp?.data ?? []) as DexDisplayAsset[]

      // [DEMO] 纯 UI 展示版: 此处原有一段资产余额修正逻辑 (演示), 已移除.
      // 直接展示索引器原始数据, 不做修正, 不发任何请求.

      const buckets = bucketAssetsByProtocol(data)

      store.setAssetList(buckets.plain.concat(buckets.sdk, buckets.brc20, buckets.runes, buckets.ord, buckets.other))
      store.setUniqueAssetList(dedupeByTicker(store.assetList))
      store.setPlainList(buckets.plain)
      store.setL2List(buckets.sdk)
      store.setBrc20List(buckets.brc20)
      store.setRunesList(buckets.runes)
      store.setOrdList(buckets.ord)
      store.setTotalSats(estimateTotalSats(data))

      // 2. 副拉: 稀有聏 UTXO (单独端点; 失败不中断主流程)
      if (includeRare) {
        try {
          const rareResp = await getChainRareUtxos(addr, layer, signal)
          const rareItems: DexChainAssetItem[] = ((rareResp?.data ?? []) as any[]).map((u) => ({
            utxo: u?.utxo,
            ticker: u?.name || u?.type,
            amount: u?.value,
            rarity: u?.rarity,
          }))
          store.setExoticList(rareItems)
        } catch {
          // 稀有聏失败不影响主资产展示
          store.setExoticList([])
        }
      }

      store.markFetched()
    } catch (e: any) {
      // AbortError 是正常取消, 不写错误
      if (e?.name === 'AbortError') return
      store.setError(String(e?.message || e))
      // 失败时保持上一帧数据, 不清 (避免 UI 闪烁)
    } finally {
      store.setLoading(false)
    }
  }

  /**
   * 主动 reset (切钱包 / 登出时调用).
   */
  function reset() {
    if (abortCtl) {
      try { abortCtl.abort() } catch {}
    }
    abortCtl = null
    store.reset()
  }

  // ─── 自动拉取 ────────────────────────────
  let stopWatch: (() => void) | null = null
  if (autoWatch) {
    stopWatch = watch(
      () => walletStore.account?.address,
      (newAddr, oldAddr) => {
        if (newAddr !== oldAddr) {
          // 地址切换 = 完全 reset 后重拉
          store.reset()
          if (newAddr) refresh()
        }
      },
    )
  }

  onMounted(() => {
    if (fetchOnMount && address.value) {
      refresh()
    }
  })

  onUnmounted(() => {
    if (abortCtl) {
      try { abortCtl.abort() } catch {}
    }
    if (stopWatch) stopWatch()
  })

  return {
    address,
    refresh,
    reset,
    // store proxy (页面可直接读)
    store,
  }
}

// ════════════════════════════════════════════
//  辅助
// ════════════════════════════════════════════

function dedupeByTicker(list: DexChainAssetItem[]): DexChainAssetItem[] {
  const seen = new Set<string>()
  const out: DexChainAssetItem[] = []
  for (const item of list) {
    const key = `${item.protocol || ''}:${item.ticker || ''}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
}
