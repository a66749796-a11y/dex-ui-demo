import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useWalletStore } from './useWalletStore'
import { useBRC20Store } from './useBRC20Store'
import { usePriceStore } from './usePriceStore'
import { useTickersStore } from './useTickersStore'
import { isIndexerEnabled } from '../api/backend'

export interface Asset {
  id: string
  symbol: string
  name: string
  balance: number
  locked: number
  available: number
  price: number
  value: number
  change24h: number
}

export interface AssetTransfer {
  id: string
  assetId: string
  type: 'deposit' | 'withdrawal' | 'transfer'
  amount: number
  status: 'pending' | 'completed' | 'failed'
  timestamp: Date
  txHash?: string
}

export interface AssetState {
  assets: Asset[]
  transfers: AssetTransfer[]
  isLoading: boolean
  selectedAsset: Asset | null
}

export const useAssetStore = defineStore('asset', () => {
  // State — 初始空, 由 refreshPrices() 从 walletStore + priceStore 动态构建
  const assets = ref<Asset[]>([])
  const transfers = ref<AssetTransfer[]>([])
  
  const isLoading = ref(false)
  const selectedAsset = ref<Asset | null>(null)
  
  // Getters
  const totalAssetValue = computed(() => {
    return assets.value.reduce((sum, asset) => sum + asset.value, 0)
  })
  
  const formattedTotalValue = computed(() => {
    return totalAssetValue.value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
  })
  
  const todayProfitLoss = computed(() => {
    return assets.value.reduce((sum, a) => {
      if (!a.change24h || !a.value) return sum
      const prevValue = a.value / (1 + a.change24h / 100)
      return sum + (a.value - prevValue)
    }, 0)
  })
  
  const profitLossPercentage = computed(() => {
    if (totalAssetValue.value === 0) return 0
    return (todayProfitLoss.value / totalAssetValue.value) * 100
  })
  
  const formattedProfitLoss = computed(() => {
    const sign = todayProfitLoss.value >= 0 ? '+' : ''
    return `${sign}${todayProfitLoss.value.toFixed(2)}`
  })
  
  const formattedProfitLossPercentage = computed(() => {
    const sign = profitLossPercentage.value >= 0 ? '+' : ''
    return `${sign}${profitLossPercentage.value.toFixed(2)}%`
  })
  
  const profitLossColor = computed(() => {
    return todayProfitLoss.value >= 0 ? 'var(--green)' : 'var(--red)'
  })
  
  const recentTransfers = computed(() => {
    return transfers.value
      .slice()
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 10)
  })
  
  const getAssetById = (assetId: string) => {
    return assets.value.find(asset => asset.id === assetId)
  }

  /**
   * refreshPrices: 从 walletStore + priceStore 动态构建资产列表.
   * 调用时机: AssetsPage onMounted / pull-to-refresh.
   *
   * 24h 涨跌数据源 (优先级 fallback):
   *   1. priceStore (CoinGecko 法币 24h, BTC 等主流币有真值)
   *   2. tickersStore (后端 BTC 计价 24h, BRC-20 在自家 dex 上的)
   *   → 让 home/markets/assets 三页对同一币种显示同一 24h%, 不再各显示各自的.
   */
  function refreshPrices() {
    const priceStore = usePriceStore()
    const tickersStore = useTickersStore()
    const ws = useWalletStore()
    const list: Asset[] = []

    /** 取 24h 涨跌: priceStore 优先, fallback 到 tickersStore. */
    function getChange24h(symbol: string): number {
      const p = priceStore.bySymbol(symbol)
      if (p?.change24h != null && Number.isFinite(p.change24h)) return p.change24h
      const t = tickersStore.bySymbol(symbol)
      if (t) {
        const n = parseFloat(t.change_24h)
        if (Number.isFinite(n)) return n
      }
      return 0
    }

    // BTC 主链
    const btcP = priceStore.bySymbol('BTC')
    const sats = ws.isConnected ? (ws.balance?.total ?? 0) : 0
    const btcBal = sats / 1e8
    const btcPrice = btcP?.cny ?? 0
    list.push({
      id: 'btc', symbol: 'BTC', name: 'Bitcoin',
      balance: btcBal,
      available: ws.isConnected ? ((ws.balance?.confirmed ?? sats) / 1e8) : 0,
      locked: 0,
      price: btcPrice,
      value: btcBal * btcPrice,
      change24h: getChange24h('BTC'),
    })
    if (list[0].balance > 0) list[0].locked = list[0].balance - list[0].available

    // 已有非 BTC 资产保留 (BRC-20 等, 由 BtcWalletPage 通过 backend 拉入)
    for (const a of assets.value) {
      if (a.id === 'btc') continue
      const p = priceStore.bySymbol(a.symbol)
      if (p) a.price = p.cny
      a.change24h = getChange24h(a.symbol)
      a.value = a.balance * a.price
      list.push(a)
    }

    assets.value = list
  }
  
  // Actions
  const selectAsset = (assetId: string) => {
    const asset = getAssetById(assetId)
    if (asset) {
      selectedAsset.value = asset
    }
  }
  
  /** @deprecated 老 mock: 假 setTimeout 3s 后自动 completed + 凭空加余额. 充值靠链上确认 +
   *  loadFromBackend 重新拉. 调用必抛, 防止 UI 误以为充值已完成. */
  const depositAsset = async (_assetId: string, _amount: number): Promise<AssetTransfer> => {
    throw new Error('useAssetStore.depositAsset 已废弃, 请用 ReceivePage 拿地址走链上充值')
  }
  
  /** @deprecated 已废弃: 真提币走 walletService.sendBitcoin / sendInscription / EVM evmService.sendContractCall.
   *  老路径假 setTimeout 5s 后用 Math.random txHash 标 completed, 假更新 balance/value, 全是 mock.
   *  保留导出兼容签名, 调用必抛 deprecated. */
  const withdrawAsset = async (_assetId: string, _amount: number, _address: string): Promise<AssetTransfer> => {
    throw new Error('useAssetStore.withdrawAsset 已废弃, 请使用 walletService 真提币路径 (SendPage / ChainSendPage)')
  }
  
  /** @deprecated 老 mock: 假 setTimeout 4s 完成 + 跨资产汇率用价格比直接换算. 真跨钱包转账走
   *  channelStore.transferIn/Out (DEMO L2 通道) 或 walletService.sendBitcoin. 调用必抛. */
  const transferBetweenWallets = async (
    _fromAssetId: string,
    _toAssetId: string,
    _amount: number
  ): Promise<AssetTransfer> => {
    throw new Error('useAssetStore.transferBetweenWallets 已废弃, 请用 channelStore (通道层) 或 walletService')
  }
  
  /**
   * 从索引器拉 BRC-20 余额覆盖 mock.
   *
   * 当前 dex 行情/资产里 BTC 之外全是 BRC-20 铭文代币 (DEMO / SATS / ORDI / RATS),
   * 这些 ticker 的 available/transferable/total 都从 indexer 取值;
   * BTC 主网余额本身不归 BRC-20 indexer 管, 保留 mock.
   *
   * VITE_INDEXER_BASE 没配时 isIndexerEnabled() = false, 直接返回不动 mock,
   * 让本地纯前端开发不受影响.
   */
  const loadBRC20Balances = async (address: string) => {
    if (!isIndexerEnabled() || !address) return

    const brc20 = useBRC20Store()
    // assetStore.id (小写) → indexer ticker (大写, BRC-20 协议规范化形式).
    const map: Array<{ id: string; ticker: string }> = [
      { id: 'dex', ticker: 'DEMO' },
      { id: 'sats', ticker: 'SATS' },
      { id: 'ordi', ticker: 'ORDI' },
      { id: 'rats', ticker: 'RATS' },
    ]

    isLoading.value = true
    try {
      await Promise.all(
        map.map(async ({ id, ticker }) => {
          await brc20.loadBalance(address, ticker)
          const bal = brc20.balances[`${address}|${ticker}`]
          if (!bal) return
          const idx = assets.value.findIndex(a => a.id === id)
          if (idx === -1) return
          // BRC-20 amount 是 BigInt 字符串. 直接 Number(..) 在 4_850_000_000 量级
          // 还在 safe-integer 范围内, 暂可放心. 真上线再考虑 bn.js.
          const total = Number(bal.total)
          const transferable = Number(bal.transferable)
          const available = Number(bal.available)
          assets.value[idx] = {
            ...assets.value[idx],
            balance: total,
            locked: transferable,
            available,
            value: total * assets.value[idx].price,
          }
        }),
      )
    } finally {
      isLoading.value = false
    }
  }

  const refreshAssets = async () => {
    // 纯 UI 展示版: loadFromBackend() 已掐断真实余额拉取 (no-op), 此处保留调用兼容
    // 外部触发方 (network/websocket store), 不发起任何真实网络请求.
    await loadFromBackend()
  }
  
  const getAssetTransfers = (assetId?: string) => {
    if (assetId) {
      return transfers.value.filter(t => t.assetId === assetId)
    }
    return transfers.value
  }
  
  // Initialize with first asset selected
  if (assets.value.length > 0 && !selectedAsset.value) {
    selectAsset('btc')
  }

  /**
   * loadFromBackend: 纯 UI 展示版已掐断余额拉取 (原从后端
   * 余额接口拉余额并覆盖 assets — 接口与 fetch 已移除).
   *
   * 现为 no-op: 保留本地 demo 数据 (refreshPrices 从 walletStore + priceStore 构建),
   * 不发起任何真实网络请求. 保留导出与返回类型, 让 AssetsPage / AssetDetailPage 调用方不破坏.
   * 固定返回 'no_backend', 调用方据此走纯展示分支.
   */
  async function loadFromBackend(): Promise<'db' | 'indexer' | 'mock' | 'disabled' | 'no_address' | 'no_backend' | 'error'> {
    // [DEMO] real balance fetch disabled — 余额接口与 api.getBalances 调用已删除.
    // 不覆盖 assets.value, 保留本地 demo 数据.
    return 'no_backend'
  }

  return {
    // State
    assets,
    transfers,
    isLoading,
    selectedAsset,
    
    // Getters
    totalAssetValue,
    formattedTotalValue,
    todayProfitLoss,
    profitLossPercentage,
    formattedProfitLoss,
    formattedProfitLossPercentage,
    profitLossColor,
    recentTransfers,
    getAssetById,
    
    // Actions
    selectAsset,
    depositAsset,
    withdrawAsset,
    transferBetweenWallets,
    refreshAssets,
    getAssetTransfers,
    loadBRC20Balances,
    loadFromBackend,
    refreshPrices,
  }
})