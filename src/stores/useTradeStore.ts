import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useWalletStore } from './useWalletStore'
import { api as backendApi } from '../api/backend'
import type { BackendDepthLevel, BackendTrade } from '../api/backend'

export type OrderType = 'limit' | 'market'
export type OrderSide = 'buy' | 'sell'
export type OrderStatus = 'pending' | 'filled' | 'cancelled' | 'partial'

export interface TradingPair {
  id: string
  base: string
  quote: string
  baseSymbol: string
  quoteSymbol: string
  lastPrice: number
  change24h: number
  volume24h: number
  high24h: number
  low24h: number
}

export interface Order {
  id: string
  pairId: string
  side: OrderSide
  type: OrderType
  price: number
  amount: number
  filled: number
  total: number
  status: OrderStatus
  createdAt: Date
  updatedAt: Date
}

export interface OrderBookLevel {
  price: number
  amount: number
  total: number
  side: OrderSide
}

export interface Trade {
  id: string
  pairId: string
  price: number
  amount: number
  side: OrderSide
  timestamp: Date
}

export interface TradeState {
  selectedPair: TradingPair | null
  orderBook: {
    bids: OrderBookLevel[]
    asks: OrderBookLevel[]
  }
  recentTrades: Trade[]
  userOrders: Order[]
  isLoading: boolean
}

export const useTradeStore = defineStore('trade', () => {
  const walletStore = useWalletStore()
  
  // State
  const selectedPair = ref<TradingPair | null>(null)
  const orderBook = ref<{ bids: OrderBookLevel[]; asks: OrderBookLevel[] }>({
    bids: [],
    asks: []
  })
  const recentTrades = ref<Trade[]>([])
  const userOrders = ref<Order[]>([])
  const isLoading = ref(false)
  
  // 修 (2026-05-08): 删 4 条硬编码假交易对 (DEMO/BTC 0.00000580 +5.2% / SATS / ORID / ORDI).
  // 真交易对列表由各 page 直调 api.listPairs() / api.listTickers() 拉取.
  // 本 store 仅持有当前选中的 pair 对象 (可以是从 API 拿到的完整 BackendTicker).
  const tradingPairs = ref<TradingPair[]>([])
  
  // Getters
  const selectedPairDisplay = computed(() => {
    if (!selectedPair.value) return 'DEMO/BTC'
    return `${selectedPair.value.baseSymbol}/${selectedPair.value.quoteSymbol}`
  })
  
  const formattedLastPrice = computed(() => {
    // 修 (2026-05-08): fallback '0.00000580' 改 '—' (未选 pair 时不显示假价格).
    if (!selectedPair.value) return '—'
    return selectedPair.value.lastPrice.toLocaleString('en-US', {
      minimumFractionDigits: 8,
      maximumFractionDigits: 8
    })
  })
  
  const formattedChange24h = computed(() => {
    // 修 (2026-05-08): fallback '+5.2%' 改 '—'.
    if (!selectedPair.value) return '—'
    const sign = selectedPair.value.change24h >= 0 ? '+' : ''
    return `${sign}${selectedPair.value.change24h.toFixed(2)}%`
  })
  
  const changeColor = computed(() => {
    if (!selectedPair.value) return 'var(--green)'
    return selectedPair.value.change24h >= 0 ? 'var(--green)' : 'var(--red)'
  })
  
  const userBuyOrders = computed(() => {
    return userOrders.value.filter(order => order.side === 'buy' && order.status === 'pending')
  })
  
  const userSellOrders = computed(() => {
    return userOrders.value.filter(order => order.side === 'sell' && order.status === 'pending')
  })
  
  const totalOrderValue = computed(() => {
    return userOrders.value
      .filter(order => order.status === 'pending')
      .reduce((sum, order) => sum + order.total, 0)
  })
  
  const filledOrdersToday = computed(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return userOrders.value.filter(order => 
      order.status === 'filled' && 
      new Date(order.updatedAt) >= today
    ).length
  })
  
  // Actions
  //
  // 修 (真实数据): selectPair 调真后端 fetchXxx; 失败时数据置空 (不再 Math.random
  // 生成假数据). 当 VITE_API_BASE/VITE_DEX_API 没配时, request() 抛错触发 catch,
  // 此时数据留空表示 "无成交/无订单" 空态.
  const selectPair = (pairId: string) => {
    const pair = tradingPairs.value.find(p => p.id === pairId)
    if (pair) {
      selectedPair.value = pair
      const symbol = `${pair.baseSymbol}/${pair.quoteSymbol}`
      // 并行拉, 失败各自处理, 不互相阻塞. 只打 warn, 不抛错 (UI 继续可用).
      void fetchOrderBook(symbol)
      void fetchRecentTrades(symbol)
      void fetchUserOrders(pairId)
    }
  }
  
  /** @deprecated 已废弃: 真下单走 `api.placeOrder` (TradePage / TradeDepthViewPage / InscriptionListPage 三处直调).
   *  本函数只做参数校验, 不再生成假 order / 假成交 (那会污染 userOrders + recentTrades 让用户误以为真成交).
   *  保留导出兼容老代码, 但调用必抛 deprecated 错. */
  const placeOrder = async (
    side: OrderSide,
    type: OrderType,
    price: number,
    amount: number
  ): Promise<Order | null> => {
    if (!walletStore.isConnected) {
      throw new Error('请先导入钱包')
    }
    if (!selectedPair.value) {
      throw new Error('请选择交易对')
    }
    if (amount <= 0) {
      throw new Error('数量必须大于0')
    }
    if (type === 'limit' && price <= 0) {
      throw new Error('限价单价格必须大于0')
    }
    isLoading.value = true
    try {
      // 真下单调用方应直接用 `import { api } from '@/api/backend'; api.placeOrder({...})`
      // 这里抛错防止假数据污染 store.
      console.warn('[useTradeStore.placeOrder] 已废弃, 请直接调 api.placeOrder; 参数:', { side, type, price, amount })
      throw new Error('useTradeStore.placeOrder 已废弃, 请直接调 api.placeOrder (见 TradePage 实现)')
    } catch (error) {
      console.error('Failed to place order:', error)
      throw error
    } finally {
      isLoading.value = false
    }
  }
  
  const cancelOrder = async (orderId: string): Promise<boolean> => {
    isLoading.value = true
    
    try {
      const orderIndex = userOrders.value.findIndex(o => o.id === orderId)
      if (orderIndex === -1) {
        throw new Error('订单不存在')
      }
      
      // In real app, this would call the backend API
      userOrders.value[orderIndex].status = 'cancelled'
      userOrders.value[orderIndex].updatedAt = new Date()
      
      return true
      
    } catch (error) {
      console.error('Failed to cancel order:', error)
      throw error
    } finally {
      isLoading.value = false
    }
  }
  
  const cancelAllOrders = async (side?: OrderSide): Promise<number> => {
    const ordersToCancel = side 
      ? userOrders.value.filter(o => o.side === side && o.status === 'pending')
      : userOrders.value.filter(o => o.status === 'pending')
    
    let cancelledCount = 0
    
    for (const order of ordersToCancel) {
      try {
        await cancelOrder(order.id)
        cancelledCount++
      } catch (error) {
        console.error(`Failed to cancel order ${order.id}:`, error)
      }
    }
    
    return cancelledCount
  }
  
  // 修 (TS unused): 老接口签名带 pairId 但实现没用. 改 _pairId 表"特意忽略",
  // 保签名向后兼容. 真要按 pairId 拉, 应直接调 fetchOrderBook(symbol).
  const getOrderBook = (_pairId: string) => {
    return orderBook.value
  }

  const getRecentTrades = (_pairId: string) => {
    return recentTrades.value
  }
  
  const getUserOrders = (pairId?: string) => {
    if (pairId) {
      return userOrders.value.filter(o => o.pairId === pairId)
    }
    return userOrders.value
  }
  
  // 修 (真实数据): 3 个 fetchXxx 从真后端 (dex-api) 拉数据.
  //   - fetchOrderBook   → GET /demo-api/markets/{symbol}/depth
  //   - fetchRecentTrades → GET /demo-api/markets/{symbol}/trades
  //   - fetchUserOrders  → GET /demo-api/users/{address}/orders
  // 失败时:
  //   - isBackendEnabled()=false (dev-mem 模式): 留空数组, UI 显示 "暂无数据" 空态
  //   - 后端真连但报错: warn log + 留空, 避免假数据误导用户
  // 数据转 shape 以匹配 OrderBookLevel/Trade/Order 本 store 类型.
  const fetchOrderBook = async (symbol: string): Promise<void> => {
    try {
      const depth = await backendApi.getDepth(symbol, 20)
      const toLvl = (l: BackendDepthLevel, side: OrderSide): OrderBookLevel => {
        const price = parseFloat(l.price) || 0
        const amount = parseFloat(l.amount) || 0
        return { price, amount, total: price * amount, side }
      }
      const bids = (depth.bids || []).map((l: BackendDepthLevel) => toLvl(l, 'buy')).sort((a: OrderBookLevel, b: OrderBookLevel) => b.price - a.price)
      const asks = (depth.asks || []).map((l: BackendDepthLevel) => toLvl(l, 'sell')).sort((a: OrderBookLevel, b: OrderBookLevel) => a.price - b.price)
      orderBook.value = { bids, asks }
    } catch (e) {
      console.warn('[trade] fetchOrderBook fail, keep empty:', e)
      orderBook.value = { bids: [], asks: [] }
    }
  }

  const fetchRecentTrades = async (symbol: string): Promise<void> => {
    try {
      const resp = await backendApi.getRecentTrades(symbol, 30)
      const pairId = selectedPair.value?.id ?? ''
      recentTrades.value = (resp.trades || []).map((t: BackendTrade): Trade => ({
        id: String(t.id),
        pairId,
        price: parseFloat(t.price) || 0,
        amount: parseFloat(t.amount) || 0,
        side: (t.side === 'sell' ? 'sell' : 'buy') as OrderSide,
        timestamp: t.created_at ? new Date(t.created_at) : new Date(),
      })).sort((a: Trade, b: Trade) => b.timestamp.getTime() - a.timestamp.getTime())
    } catch (e) {
      console.warn('[trade] fetchRecentTrades fail, keep empty:', e)
      recentTrades.value = []
    }
  }

  const fetchUserOrders = async (pairId: string): Promise<void> => {
    // 未登录钱包 → 空, 不调后端 (省一次请求, 也避免 401 warn)
    const addr = (walletStore as any)?.address?.value ?? (walletStore as any)?.address ?? ''
    if (!addr || typeof addr !== 'string') {
      userOrders.value = []
      return
    }
    try {
      const resp = await backendApi.listOrdersByAddress(addr)
      const rows = (resp as any)?.orders ?? []
      userOrders.value = rows.map((o: any): Order => ({
        id: String(o.id ?? o.uuid ?? ''),
        pairId,
        side: (o.side === 'sell' ? 'sell' : 'buy') as OrderSide,
        type: (o.type === 'market' ? 'market' : 'limit') as OrderType,
        price: parseFloat(o.price) || 0,
        amount: parseFloat(o.amount) || 0,
        filled: parseFloat(o.filled ?? '0') || 0,
        total: (parseFloat(o.price) || 0) * (parseFloat(o.amount) || 0),
        status: (o.status as OrderStatus) || 'pending',
        createdAt: o.created_at ? new Date(o.created_at) : new Date(),
        updatedAt: o.updated_at ? new Date(o.updated_at) : new Date(),
      }))
    } catch (e) {
      console.warn('[trade] fetchUserOrders fail, keep empty:', e)
      userOrders.value = []
    }
  }
  
  // simulateOrderMatching 已删除: 老路径用 Math.random 70% 假成交污染 recentTrades,
  // 让用户以为真成交. 现在订单匹配走真后端 WS 推送 (handleMessage 'trade' / 'orderbook_update').

  // Initialize with default pair
  if (tradingPairs.value.length > 0 && !selectedPair.value) {
    selectPair('dex-btc')
  }
  
  return {
    // State
    selectedPair,
    orderBook,
    recentTrades,
    userOrders,
    isLoading,
    tradingPairs,
    
    // Getters
    selectedPairDisplay,
    formattedLastPrice,
    formattedChange24h,
    changeColor,
    userBuyOrders,
    userSellOrders,
    totalOrderValue,
    filledOrdersToday,
    
    // Actions
    selectPair,
    placeOrder,
    cancelOrder,
    cancelAllOrders,
    getOrderBook,
    getRecentTrades,
    getUserOrders,
  }
})