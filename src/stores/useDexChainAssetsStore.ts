/**
 * useDexChainAssetsStore.ts — DEMO 链账本资产 store (P1.3)
 *
 * 对应 DEMO 链上同地址的资产视图. [SAFETY-SCRUBBED] 原注释含内部节点 host:port, 已移除.
 * 按  步骤 ②: 用户从 BTC 主网 splice-in 锚定后, 在 DEMO 链同地址 mint 等额 BTC + 锚来的协议资产.
 *
 * 数据源 = src/services/dexChainIndexerApi.ts (默认 layer='l2', base='/api/dex-l2').
 * 拉数据集中在 src/composables/useDexChainAssets.ts hook (P1.4).
 *
 * 字段说明(演示): L2 store:
 *   plainList     普通 BTC UTXO (可入矿工费 / 找零)
 *   sdkList     L2 协议资产
 *   brc20List     BRC-20 资产
 *   runesList     Runes 资产
 *   ordList       Ordinals / 铭文
 *   exoticList    稀有聏 (rare sat) — 本项目额外加, 参考实现没单独存
 *   plainUtxos    普通 BTC UTXO 原始列表 (PSBT 选取用)
 *   assetList     全部协议资产汇总 (扁平)
 *   uniqueAssetList 去重协议资产
 *   totalSats     总聏数 (含所有协议)
 *
 * 命名约定: 用户可见禁用 "L2", 改 "DEMO 链".
 */

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

/** 通用资产条目 (从 indexer summary 反序列化, 字段宽松). */
export interface DexChainAssetItem {
  ticker?: string
  protocol?: string
  amount?: string | number
  utxo?: string
  inscription_id?: string
  [k: string]: any
}

export const useDexChainAssetsStore = defineStore('dex-chain-assets', () => {
  // ─── 当前归属 ─────────────────────────────────
  /** 当前 store 数据归属的地址 (切账户/切钱包要 reset). */
  const currentAddress = ref<string>('')

  // ─── 资产列表 (按协议分桶) ────────────────────
  const assetList = ref<DexChainAssetItem[]>([])
  const uniqueAssetList = ref<DexChainAssetItem[]>([])
  const sdkList = ref<DexChainAssetItem[]>([])
  const plainList = ref<DexChainAssetItem[]>([])
  const plainUtxos = ref<DexChainAssetItem[]>([])
  const runesList = ref<DexChainAssetItem[]>([])
  const brc20List = ref<DexChainAssetItem[]>([])
  const ordList = ref<DexChainAssetItem[]>([])
  const exoticList = ref<DexChainAssetItem[]>([])
  const totalSats = ref<number>(0)

  // ─── 拉取状态 ────────────────────────────────
  const isLoading = ref<boolean>(false)
  const lastFetchedAt = ref<number>(0)        // ms timestamp
  const lastError = ref<string>('')

  // ─── 派生值 ──────────────────────────────────

  /** BTC 总余额 (sats), 仅 plain BTC 部分 (不含协议资产). */
  const balance = computed<number>(() =>
    plainList.value?.reduce((acc, item) => acc + Number(item.amount ?? 0), 0) ?? 0,
  )

  /** 是否有任何资产. */
  const hasAnyAsset = computed<boolean>(() =>
    (plainList.value?.length ?? 0) > 0 ||
    (sdkList.value?.length ?? 0) > 0 ||
    (brc20List.value?.length ?? 0) > 0 ||
    (runesList.value?.length ?? 0) > 0 ||
    (ordList.value?.length ?? 0) > 0 ||
    (exoticList.value?.length ?? 0) > 0,
  )

  /** 资产分类计数 (用于 tab badge). */
  const counts = computed(() => ({
    plain: plainList.value?.length ?? 0,
    L2: sdkList.value?.length ?? 0,
    brc20: brc20List.value?.length ?? 0,
    runes: runesList.value?.length ?? 0,
    ord: ordList.value?.length ?? 0,
    exotic: exoticList.value?.length ?? 0,
    total:
      (plainList.value?.length ?? 0) +
      (sdkList.value?.length ?? 0) +
      (brc20List.value?.length ?? 0) +
      (runesList.value?.length ?? 0) +
      (ordList.value?.length ?? 0) +
      (exoticList.value?.length ?? 0),
  }))

  // ─── Setters (按字段单独, 跟参考实现风格一致) ──
  const setCurrentAddress = (a: string) => (currentAddress.value = a || '')
  const setAssetList = (list: DexChainAssetItem[]) => (assetList.value = list || [])
  const setUniqueAssetList = (list: DexChainAssetItem[]) => (uniqueAssetList.value = list || [])
  const setL2List = (list: DexChainAssetItem[]) => (sdkList.value = list || [])
  const setPlainList = (list: DexChainAssetItem[]) => (plainList.value = list || [])
  const setPlainUtxos = (list: DexChainAssetItem[]) => (plainUtxos.value = list || [])
  const setRunesList = (list: DexChainAssetItem[]) => (runesList.value = list || [])
  const setBrc20List = (list: DexChainAssetItem[]) => (brc20List.value = list || [])
  const setOrdList = (list: DexChainAssetItem[]) => (ordList.value = list || [])
  const setExoticList = (list: DexChainAssetItem[]) => (exoticList.value = list || [])
  const setTotalSats = (total: number) => (totalSats.value = Number.isFinite(total) ? total : 0)
  const setLoading = (v: boolean) => (isLoading.value = !!v)
  const markFetched = () => (lastFetchedAt.value = Date.now())
  const setError = (msg: string) => (lastError.value = msg || '')

  /** 完整重置 (切账户 / 切钱包 / 登出时调用). */
  const reset = () => {
    currentAddress.value = ''
    assetList.value = []
    uniqueAssetList.value = []
    sdkList.value = []
    plainList.value = []
    plainUtxos.value = []
    runesList.value = []
    brc20List.value = []
    ordList.value = []
    exoticList.value = []
    totalSats.value = 0
    isLoading.value = false
    lastFetchedAt.value = 0
    lastError.value = ''
  }

  return {
    // state
    currentAddress,
    assetList,
    uniqueAssetList,
    sdkList,
    plainList,
    plainUtxos,
    runesList,
    brc20List,
    ordList,
    exoticList,
    totalSats,
    isLoading,
    lastFetchedAt,
    lastError,
    // computed
    balance,
    hasAnyAsset,
    counts,
    // actions
    setCurrentAddress,
    setAssetList,
    setUniqueAssetList,
    setL2List,
    setPlainList,
    setPlainUtxos,
    setRunesList,
    setBrc20List,
    setOrdList,
    setExoticList,
    setTotalSats,
    setLoading,
    markFetched,
    setError,
    reset,
  }
})

export type DexChainAssetsStore = ReturnType<typeof useDexChainAssetsStore>
