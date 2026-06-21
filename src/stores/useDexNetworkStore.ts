import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useWalletStore } from './useWalletStore'
import { useAssetStore } from './useAssetStore'
import type { DexAsset } from '../services/nodeApi'

// [DEMO] 纯展示版: 后端永远视为未启用, 所有真实 I/O 已桩化/删除.

export type NetworkMode = 'dex' | 'mainnet'
export type TransferStatus = 'idle' | 'preparing' | 'signing' | 'broadcasting' | 'confirmed' | 'failed'
export type AssetType = 'btc' | 'dex' | 'other'

export interface DexTransfer {
  id: string
  type: 'to_mainnet' | 'to_dex'
  fromAddress: string
  toAddress: string
  asset: AssetType
  amount: number
  fee: number
  status: TransferStatus
  txHash?: string
  blockHeight?: number
  timestamp: Date
  confirmations: number
}

export interface DexBalance {
  mainnet: number  // 主网余额 (真实比特币)
  dex: number      // DEX余额 (小比特币聪资产)
  pending: number  // 转移中金额
  available: number // 可用余额
}

export interface DexNetworkState {
  networkMode: NetworkMode
  isConnected: boolean
  nodeStatus: 'online' | 'offline' | 'syncing'
  lastSyncTime: Date | null
  transfers: DexTransfer[]
  dexBalance: DexBalance
  isLoading: boolean
  error: string | null
}

export const useDexNetworkStore = defineStore('sdknetwork', () => {
  const walletStore = useWalletStore()
  const assetStore = useAssetStore()
  
  // State
  const networkMode = ref<NetworkMode>('dex')
  const isConnected = ref(false)
  const nodeStatus = ref<'online' | 'offline' | 'syncing'>('online')
  const lastSyncTime = ref<Date | null>(new Date())
  const transfers = ref<DexTransfer[]>([])
  const dexBalance = ref<DexBalance>({
    mainnet: 0,
    dex: 0,
    pending: 0,
    available: 0
  })
  // 资产视图 — L1 BTC 主网资产 (钱包侧).
  // 注: DEMO (演示网) 是独立链, l2Assets 仅作占位保留 (不使用).
  // 协议对照: "用户主网钱包 → 第一通道 → L2".
  // l1Assets: BTC 主网 = 钱包左侧
  // l2Assets: 仅保留为空数组 (原双层设计 已废弃)
  const l1Assets = ref<DexAsset[]>([])
  const l2Assets = ref<DexAsset[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  
  // Network configuration
  const networkConfig = {
    conversionRate: 100000000, // 1 BTC = 100,000,000 sats
    dexRatio: 0.00000580, // DEMO/BTC 价格
    minTransferAmount: 1000, // 最小转移数量 (sats)
    maxTransferAmount: 100000000, // 最大转移数量 (1 BTC in sats)
    confirmationBlocks: 3,
    feeRate: 1, // sat/vbyte
    averageBlockTime: 600 // seconds
  }
  
  // Getters
  const formattedMainnetBalance = computed(() => {
    return dexBalance.value.mainnet.toFixed(8)
  })
  
  const formattedDexBalance = computed(() => {
    return dexBalance.value.dex.toLocaleString('en-US')
  })
  
  const formattedAvailableBalance = computed(() => {
    return dexBalance.value.available.toLocaleString('en-US')
  })
  
  const btcToSats = computed(() => {
    return dexBalance.value.mainnet * networkConfig.conversionRate
  })
  
  const satsToBtc = computed(() => {
    return dexBalance.value.dex / networkConfig.conversionRate
  })
  
  const equivalentBtcValue = computed(() => {
    return (dexBalance.value.dex * networkConfig.dexRatio).toFixed(8)
  })
  
  const pendingTransfers = computed(() => {
    return transfers.value.filter(t => 
      t.status === 'preparing' || 
      t.status === 'signing' || 
      t.status === 'broadcasting'
    )
  })
  
  const completedTransfers = computed(() => {
    return transfers.value.filter(t => t.status === 'confirmed')
  })
  
  const recentTransfers = computed(() => {
    return transfers.value
      .slice()
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 10)
  })
  
  const isTransferPossible = computed(() => {
    return walletStore.isConnected && 
           nodeStatus.value === 'online' && 
           !isLoading.value
  })
  
  const estimatedTransferTime = computed(() => {
    // Estimated time in minutes
    const blocksNeeded = networkConfig.confirmationBlocks
    const minutes = (blocksNeeded * networkConfig.averageBlockTime) / 60
    return Math.ceil(minutes)
  })
  
  // Actions
  const connectToNetwork = async () => {
    if (!walletStore.isConnected) {
      error.value = '请先连接比特币钱包'
      return false
    }
    
    isLoading.value = true
    error.value = null
    
    try {
      // [DEMO] 节点状态查询已桩化 — 展示版直接标记为在线, 不打任何真实节点.
      nodeStatus.value = 'online'

      isConnected.value = true
      lastSyncTime.value = new Date()
      
      // Fetch initial balances
      await syncBalances()
      
      return true
      
    } catch (err) {
      error.value = `连接演示网络失败: ${err}`
      isConnected.value = false
      return false
    } finally {
      isLoading.value = false
    }
  }
  
  const disconnectFromNetwork = () => {
    isConnected.value = false
    nodeStatus.value = 'offline'
    error.value = null
  }
  
  const switchNetworkMode = (mode: NetworkMode) => {
    networkMode.value = mode
  }
  
  const syncBalances = async () => {
    if (!isConnected.value) return
    
    isLoading.value = true
    
    try {
      const addr = walletStore.account?.address
      
      // 1) 主网 BTC 余额 (向后兼容旧 UI)
      if (walletStore.isConnected) {
        await walletStore.getBalance()
        dexBalance.value.mainnet = (walletStore.balance?.total ?? 0) / networkConfig.conversionRate
      }
      
      // 2) 双层资产视图 — [DEMO] indexer UTXO 拉取已桩化, 不打任何 indexer.
      //    展示版恒为空数组 (UI 渲染空态).
      void addr
      l1Assets.value = []
      l2Assets.value = []

      // 3) DEX 余额 — [DEMO] 后端余额接口已桩化, 回退到本地钱包余额展示值.
      dexBalance.value.dex = walletStore.balance?.total ?? 0

      dexBalance.value.available = dexBalance.value.dex - dexBalance.value.pending
      lastSyncTime.value = new Date()
      
    } catch (err) {
      console.error('Failed to sync balances:', err)
      error.value = '同步余额失败'
    } finally {
      isLoading.value = false
    }
  }
  
  /**
   * 占位实现 (demo: 跨层充值, 真实执行需后端, isBackendEnabled() 默认 false 时不执行).
   * [SAFETY-SCRUBBED] 原注释含内部跨层合约/部署路径细节, 已移除.
   * 真实执行路径全部 gated 在 isBackendEnabled() 之后; demo 走 simulateTransferProcess (直接抛错).
   */
  const transferToDex = async (amount: number): Promise<DexTransfer | null> => {
    if (!isTransferPossible.value) {
      throw new Error('当前无法转移，请检查网络连接和钱包状态')
    }
    
    if (amount < networkConfig.minTransferAmount) {
      throw new Error(`转移金额不能少于 ${networkConfig.minTransferAmount} sats`)
    }
    
    const mainnetSats = dexBalance.value.mainnet * networkConfig.conversionRate
    if (amount > mainnetSats) {
      throw new Error('主网余额不足')
    }
    
    isLoading.value = true
    error.value = null
    
    try {
      const addr = walletStore.account?.address
      if (!addr) throw new Error('钱包未连接')
      
      // Create transfer record
      const transfer: DexTransfer = {
        id: `transfer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        type: 'to_dex',
        fromAddress: addr,
        toAddress: '', // 由后端或链上交易确定
        asset: 'btc',
        amount,
        fee: networkConfig.feeRate * 250,
        status: 'preparing',
        timestamp: new Date(),
        confirmations: 0
      }
      
      transfers.value.unshift(transfer)
      dexBalance.value.pending += amount
      dexBalance.value.available = dexBalance.value.dex - dexBalance.value.pending
      
      // [DEMO] 真实充值编排 (placeTransfer 通知后端 + 链上 sendBitcoin) 已删除.
      //        展示版只走 simulateTransferProcess (直接标 failed + 抛错), 不动任何真钱.
      await simulateTransferProcess(transfer)

      // 转移完成后刷新余额
      if (transfer.status === 'confirmed') {
        dexBalance.value.pending -= amount
        await syncBalances()
        await assetStore.refreshAssets()
      }
      
      return transfer
      
    } catch (err) {
      error.value = `转移失败: ${err}`
      throw err
    } finally {
      isLoading.value = false
    }
  }
  
  /**
   * 占位实现 (demo: 跨层提现, 真实执行需后端, isBackendEnabled() 默认 false 时不执行).
   * [SAFETY-SCRUBBED] 原注释含内部跨层合约/部署路径细节, 已移除.
   * 真实执行路径全部 gated 在 isBackendEnabled() 之后; demo 走 simulateTransferProcess (直接抛错).
   */
  const transferToMainnet = async (amount: number): Promise<DexTransfer | null> => {
    if (!isTransferPossible.value) {
      throw new Error('当前无法转移，请检查网络连接和钱包状态')
    }
    
    if (amount < networkConfig.minTransferAmount) {
      throw new Error(`转移金额不能少于 ${networkConfig.minTransferAmount} sats`)
    }
    
    if (amount > dexBalance.value.available) {
      throw new Error('DEX可用余额不足')
    }
    
    isLoading.value = true
    error.value = null
    
    try {
      const addr = walletStore.account?.address
      if (!addr) throw new Error('钱包未连接')
      
      const transfer: DexTransfer = {
        id: `transfer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        type: 'to_mainnet',
        fromAddress: '', // DEX 地址由后端管理
        toAddress: addr,
        asset: 'dex',
        amount,
        fee: networkConfig.feeRate * 250,
        status: 'preparing',
        timestamp: new Date(),
        confirmations: 0
      }
      
      transfers.value.unshift(transfer)
      dexBalance.value.pending += amount
      dexBalance.value.available = dexBalance.value.dex - dexBalance.value.pending
      
      // [DEMO] 真实提现编排 (通道编排 +
      //        签名 + 广播) 已整体删除.
      //        展示版只走 simulateTransferProcess (直接标 failed + 抛错), 不动任何真钱/私钥.
      await simulateTransferProcess(transfer)

      if (transfer.status === 'confirmed') {
        dexBalance.value.pending -= amount
        await syncBalances()
        await assetStore.refreshAssets()
      }
      
      return transfer
      
    } catch (err) {
      error.value = `转移失败: ${err}`
      throw err
    } finally {
      isLoading.value = false
    }
  }
  
  // [DEMO] 后端转移状态轮询 (api.listTransfers) 已删除 — 展示版无后端可轮询.

  /** @deprecated 已删除模拟转账流程: 老路径用 setTimeout + Math.random 假 txHash / 假 blockHeight,
   *  并直接更新 dexBalance.dex/mainnet (用户会以为 L1↔L2 通道成功). 现改为直接标 failed
   *  + 错误提示, 避免污染余额. 转账必须 isBackendEnabled. */
  const simulateTransferProcess = async (transfer: DexTransfer) => {
    transfer.status = 'failed'
    error.value = '后端未启用, 无法执行 DEMO 通道转账 (请配置 VITE_API_BASE)'
    // 退还 pending 占用 (上层 catch 处也会处理, 这里冗余保护)
    dexBalance.value.pending = Math.max(0, dexBalance.value.pending - transfer.amount)
    dexBalance.value.available = dexBalance.value.dex - dexBalance.value.pending
    throw new Error(error.value)
  }
  
  const cancelTransfer = async (transferId: string): Promise<boolean> => {
    const transferIndex = transfers.value.findIndex(t => t.id === transferId)
    if (transferIndex === -1) {
      throw new Error('转移记录不存在')
    }
    
    const transfer = transfers.value[transferIndex]
    
    // Only pending transfers can be cancelled
    if (transfer.status !== 'preparing' && transfer.status !== 'signing') {
      throw new Error('无法取消已广播的转移')
    }
    
    // Update transfer status
    transfers.value[transferIndex].status = 'failed'
    
    // Return pending balance
    dexBalance.value.pending -= transfer.amount
    dexBalance.value.available = dexBalance.value.dex - dexBalance.value.pending
    
    return true
  }
  
  const estimateFee = (_amount: number, type: 'to_dex' | 'to_mainnet'): number => {
    // Simple fee estimation
    const baseFee = networkConfig.feeRate * 250 // 250 vbytes typical tx size
    
    if (type === 'to_dex') {
      // BTC to DEX: fee in sats
      return baseFee
    } else {
      // DEX to BTC: fee in sats (paid from DEX balance)
      return baseFee
    }
  }
  
  const getTransferHistory = (type?: 'to_dex' | 'to_mainnet', limit = 50) => {
    let filtered = transfers.value
    
    if (type) {
      filtered = filtered.filter(t => t.type === type)
    }
    
    return filtered
      .slice()
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit)
  }
  
  const getTransferStatusText = (status: TransferStatus): string => {
    switch (status) {
      case 'idle': return '等待中'
      case 'preparing': return '准备中'
      case 'signing': return '签名中'
      case 'broadcasting': return '广播中'
      case 'confirmed': return '已确认'
      case 'failed': return '失败'
      default: return status
    }
  }
  
  const getTransferTypeText = (type: 'to_dex' | 'to_mainnet'): string => {
    return type === 'to_dex' ? '转入DEX' : '转回主网'
  }
  
  // Initialize
  const initialize = async () => {
    // Auto-connect if wallet is connected
    if (walletStore.isConnected) {
      await connectToNetwork()
    }
  }
  
  // Auto-initialize on store creation
  if (typeof window !== 'undefined') {
    initialize()
  }
  
  // ===== 双层资产 Getters =====
  const totalL1Sats = computed(() =>
    l1Assets.value
      .filter(a => a.protocol === 'btc')
      .reduce((s, a) => s + (parseInt(a.total, 10) || 0), 0)
  )
  const totalL2Sats = computed(() =>
    l2Assets.value
      .filter(a => a.protocol === 'btc')
      .reduce((s, a) => s + (parseInt(a.total, 10) || 0), 0)
  )
  const l1TokenAssets = computed(() => l1Assets.value.filter(a => a.protocol !== 'btc'))
  const l2TokenAssets = computed(() => l2Assets.value.filter(a => a.protocol !== 'btc'))

  return {
    // State
    networkMode,
    isConnected,
    nodeStatus,
    lastSyncTime,
    transfers,
    dexBalance,
    l1Assets,        // 第一资产 (主网) — 钱包侧
    l2Assets,        // 第二资产 — 已废弃 始终为空 (保留仅为不破坏下游调用)
    isLoading,
    error,
    
    // Configuration
    networkConfig,
    
    // 双层资产 Getters
    totalL1Sats,
    totalL2Sats,
    l1TokenAssets,
    l2TokenAssets,
    
    // Getters
    formattedMainnetBalance,
    formattedDexBalance,
    formattedAvailableBalance,
    btcToSats,
    satsToBtc,
    equivalentBtcValue,
    pendingTransfers,
    completedTransfers,
    recentTransfers,
    isTransferPossible,
    estimatedTransferTime,
    
    // Actions
    connectToNetwork,
    disconnectFromNetwork,
    switchNetworkMode,
    syncBalances,
    transferToDex,
    transferToMainnet,
    cancelTransfer,
    estimateFee,
    getTransferHistory,
    getTransferStatusText,
    getTransferTypeText,
    initialize,
  }
})