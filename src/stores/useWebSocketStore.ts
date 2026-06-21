import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useTradeStore } from './useTradeStore'
import { useAssetStore } from './useAssetStore'

export type WebSocketState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error'
export type SubscriptionType = 'orderbook' | 'trades' | 'ticker' | 'user_orders' | 'user_balance'

export interface WebSocketMessage {
  type: string
  channel: string
  data: any
  timestamp: number
}

export interface Subscription {
  type: SubscriptionType
  pairId?: string
  active: boolean
  lastUpdate: Date | null
}

export interface WebSocketStoreState {
  state: WebSocketState
  url: string
  socket: WebSocket | null
  subscriptions: Subscription[]
  messageQueue: WebSocketMessage[]
  connectionAttempts: number
  lastConnectedAt: Date | null
  autoReconnect: boolean
  reconnectInterval: number
  error: string | null
}

export const useWebSocketStore = defineStore('websocket', () => {
  const tradeStore = useTradeStore()
  const assetStore = useAssetStore()
  
  // State
  const state = ref<WebSocketState>('disconnected')
  const url = ref('wss://example.invalid/ws') // [SAFETY-SCRUBBED] demo 占位 URL, connect() 为模拟连接不真连
  const socket = ref<WebSocket | null>(null)
  const subscriptions = ref<Subscription[]>([
    { type: 'orderbook', pairId: 'dex-btc', active: false, lastUpdate: null },
    { type: 'trades', pairId: 'dex-btc', active: false, lastUpdate: null },
    { type: 'ticker', pairId: 'dex-btc', active: false, lastUpdate: null },
    { type: 'user_orders', active: false, lastUpdate: null },
    { type: 'user_balance', active: false, lastUpdate: null }
  ])
  const messageQueue = ref<WebSocketMessage[]>([])
  const connectionAttempts = ref(0)
  const lastConnectedAt = ref<Date | null>(null)
  const autoReconnect = ref(true)
  const reconnectInterval = ref(5000) // 5 seconds
  const error = ref<string | null>(null)
  
  // Configuration
  const config = {
    maxReconnectAttempts: 10,
    heartbeatInterval: 30000, // 30 seconds
    messageTimeout: 10000, // 10 seconds
    maxQueueSize: 1000
  }
  
  // Getters
  const isConnected = computed(() => state.value === 'connected')
  const isConnecting = computed(() => state.value === 'connecting' || state.value === 'reconnecting')
  const canConnect = computed(() => state.value === 'disconnected' || state.value === 'error')
  
  const activeSubscriptions = computed(() => {
    return subscriptions.value.filter(sub => sub.active)
  })
  
  const subscriptionCount = computed(() => activeSubscriptions.value.length)
  
  const connectionStatusText = computed(() => {
    switch (state.value) {
      case 'disconnected': return '未连接'
      case 'connecting': return '连接中...'
      case 'connected': return '已连接'
      case 'reconnecting': return '重新连接中...'
      case 'error': return '连接错误'
      default: return state.value
    }
  })
  
  const connectionStatusColor = computed(() => {
    switch (state.value) {
      case 'connected': return 'var(--green)'
      case 'connecting': 
      case 'reconnecting': return 'var(--blue)'
      case 'error': return 'var(--red)'
      default: return 'var(--sub)'
    }
  })
  
  const lastUpdateTime = computed(() => {
    const activeSubs = activeSubscriptions.value
    if (activeSubs.length === 0) return null
    
    const latest = activeSubs.reduce((latest, sub) => {
      if (!sub.lastUpdate) return latest
      if (!latest) return sub.lastUpdate
      return sub.lastUpdate > latest ? sub.lastUpdate : latest
    }, null as Date | null)
    
    return latest
  })
  
  const formattedLastUpdate = computed(() => {
    if (!lastUpdateTime.value) return '从未更新'
    
    const now = new Date()
    const diff = now.getTime() - lastUpdateTime.value.getTime()
    const seconds = Math.floor(diff / 1000)
    
    if (seconds < 60) return `${seconds}秒前`
    if (seconds < 3600) return `${Math.floor(seconds / 60)}分钟前`
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}小时前`
    return `${Math.floor(seconds / 86400)}天前`
  })
  
  // Actions
  const connect = async (force = false): Promise<boolean> => {
    if (!canConnect.value && !force) {
      console.log('Already connecting or connected')
      return false
    }
    
    state.value = 'connecting'
    error.value = null
    
    return new Promise((resolve) => {
      try {
        // In real app, this would connect to actual WebSocket server
        // For now, simulate connection
        console.log('Connecting to WebSocket:', url.value)
        
        setTimeout(() => {
          // Simulate successful connection
          state.value = 'connected'
          socket.value = {
            readyState: 1,
            send: () => {},
            close: () => {}
          } as any
          
          lastConnectedAt.value = new Date()
          connectionAttempts.value = 0
          
          // Start heartbeat
          startHeartbeat()
          
          // Auto-subscribe to active subscriptions
          autoSubscribe()
          
          // 不再自动启动 mock ticker push — 真 WS 走 @/api/ws.ts (wsClient)
          // 此 store 仅 NetworkStatusPage 用作 demo 展示, 保留 connect()/subscribe() 但
          // 不再每 2s 推假 ticker 行情, 防止与真 WS 数据混淆.
          // startMockDataUpdates()
          
          resolve(true)
          
        }, 1500)
        
      } catch (err) {
        console.error('WebSocket connection failed:', err)
        error.value = `连接失败: ${err}`
        state.value = 'error'
        connectionAttempts.value++
        
        // Auto-reconnect if enabled
        if (autoReconnect.value && connectionAttempts.value < config.maxReconnectAttempts) {
          setTimeout(() => reconnect(), reconnectInterval.value)
        }
        
        resolve(false)
      }
    })
  }
  
  const disconnect = () => {
    if (socket.value) {
      // In real app: socket.value.close()
      console.log('Disconnecting WebSocket')
    }
    
    stopHeartbeat()
    stopMockDataUpdates()
    
    state.value = 'disconnected'
    socket.value = null
    
    // Deactivate all subscriptions
    subscriptions.value.forEach(sub => {
      sub.active = false
    })
  }
  
  const reconnect = () => {
    if (isConnecting.value) {
      console.log('Already reconnecting')
      return
    }
    
    disconnect()
    state.value = 'reconnecting'
    
    setTimeout(() => {
      connect(true)
    }, reconnectInterval.value)
  }
  
  const subscribe = (type: SubscriptionType, pairId?: string): boolean => {
    // Find or create subscription
    let subscription = subscriptions.value.find(sub => 
      sub.type === type && sub.pairId === pairId
    )
    
    if (!subscription) {
      subscription = {
        type,
        pairId,
        active: false,
        lastUpdate: null
      }
      subscriptions.value.push(subscription)
    }
    
    // Activate subscription
    subscription.active = true
    
    // In real app, send subscription message to WebSocket
    if (isConnected.value) {
      sendSubscriptionMessage(type, pairId, true)
    }
    
    return true
  }
  
  const unsubscribe = (type: SubscriptionType, pairId?: string): boolean => {
    const subscription = subscriptions.value.find(sub => 
      sub.type === type && sub.pairId === pairId
    )
    
    if (!subscription) return false
    
    subscription.active = false
    
    // In real app, send unsubscription message to WebSocket
    if (isConnected.value) {
      sendSubscriptionMessage(type, pairId, false)
    }
    
    return true
  }
  
  const sendSubscriptionMessage = (type: SubscriptionType, pairId?: string, subscribe = true) => {
    // In real app, this would send actual WebSocket message
    const message = {
      op: subscribe ? 'subscribe' : 'unsubscribe',
      channel: getChannelName(type, pairId),
      timestamp: Date.now()
    }
    
    console.log('WebSocket subscription:', message)
  }
  
  const getChannelName = (type: SubscriptionType, pairId?: string): string => {
    switch (type) {
      case 'orderbook':
        return `orderbook:${pairId || 'dex-btc'}`
      case 'trades':
        return `trades:${pairId || 'dex-btc'}`
      case 'ticker':
        return `ticker:${pairId || 'dex-btc'}`
      case 'user_orders':
        return 'user:orders'
      case 'user_balance':
        return 'user:balance'
      default:
        return type
    }
  }
  
  const autoSubscribe = () => {
    // Subscribe to ticker for selected pair
    if (tradeStore.selectedPair) {
      subscribe('ticker', tradeStore.selectedPair.id)
      subscribe('orderbook', tradeStore.selectedPair.id)
      subscribe('trades', tradeStore.selectedPair.id)
    }
    
    // Subscribe to user data
    subscribe('user_orders')
    subscribe('user_balance')
  }
  
  const sendMessage = (message: any) => {
    if (!isConnected.value || !socket.value) {
      console.error('Cannot send message: WebSocket not connected')
      return false
    }
    
    // In real app: socket.value.send(JSON.stringify(message))
    console.log('Sending WebSocket message:', message)
    return true
  }
  
  const handleMessage = (message: WebSocketMessage) => {
    // Add to queue
    messageQueue.value.unshift(message)
    
    // Limit queue size
    if (messageQueue.value.length > config.maxQueueSize) {
      messageQueue.value = messageQueue.value.slice(0, config.maxQueueSize)
    }
    
    // Update subscription last update time
    const subscription = subscriptions.value.find(sub => 
      getChannelName(sub.type, sub.pairId) === message.channel
    )
    
    if (subscription) {
      subscription.lastUpdate = new Date()
    }
    
    // Process message based on type
    processMessage(message)
  }
  
  const processMessage = (message: WebSocketMessage) => {
    switch (message.type) {
      case 'orderbook_update':
        processOrderBookUpdate(message.data)
        break
      case 'trade':
        processTradeUpdate(message.data)
        break
      case 'ticker':
        processTickerUpdate(message.data)
        break
      case 'user_order_update':
        processUserOrderUpdate(message.data)
        break
      case 'user_balance_update':
        processUserBalanceUpdate(message.data)
        break
      default:
        console.log('Unhandled WebSocket message type:', message.type)
    }
  }
  
  const processOrderBookUpdate = (data: any) => {
    // Update trade store order book
    if (data.bids && data.asks) {
      tradeStore.orderBook = {
        bids: data.bids.map((bid: any) => ({
          price: bid[0],
          amount: bid[1],
          total: bid[0] * bid[1],
          side: 'buy'
        })),
        asks: data.asks.map((ask: any) => ({
          price: ask[0],
          amount: ask[1],
          total: ask[0] * ask[1],
          side: 'sell'
        }))
      }
    }
  }
  
  const processTradeUpdate = (data: any) => {
    // Add to recent trades
    const trade = {
      id: `trade_${Date.now()}`,
      pairId: data.pairId || 'dex-btc',
      price: data.price,
      amount: data.amount,
      side: data.side,
      timestamp: new Date(data.timestamp || Date.now())
    }
    
    tradeStore.recentTrades.unshift(trade)
    
    // Keep only last 50 trades
    if (tradeStore.recentTrades.length > 50) {
      tradeStore.recentTrades = tradeStore.recentTrades.slice(0, 50)
    }
  }
  
  const processTickerUpdate = (data: any) => {
    // Update trading pair info
    if (tradeStore.selectedPair && tradeStore.selectedPair.id === data.pairId) {
      tradeStore.selectedPair.lastPrice = data.lastPrice
      tradeStore.selectedPair.change24h = data.change24h
      tradeStore.selectedPair.volume24h = data.volume24h
      tradeStore.selectedPair.high24h = data.high24h
      tradeStore.selectedPair.low24h = data.low24h
    }
  }
  
  const processUserOrderUpdate = (data: any) => {
    // Update user orders in trade store
    const orderIndex = tradeStore.userOrders.findIndex(o => o.id === data.id)
    
    if (orderIndex !== -1) {
      // Update existing order
      tradeStore.userOrders[orderIndex] = {
        ...tradeStore.userOrders[orderIndex],
        ...data,
        updatedAt: new Date()
      }
    } else if (data.status !== 'cancelled') {
      // Add new order
      tradeStore.userOrders.unshift({
        id: data.id,
        pairId: data.pairId,
        side: data.side,
        type: data.type,
        price: data.price,
        amount: data.amount,
        filled: data.filled || 0,
        total: data.total,
        status: data.status,
        createdAt: new Date(data.createdAt || Date.now()),
        updatedAt: new Date(data.updatedAt || Date.now())
      })
    }
  }
  
  const processUserBalanceUpdate = (data: any) => {
    // Update asset store balances
    assetStore.refreshAssets()
  }
  
  // Heartbeat management
  let heartbeatInterval: NodeJS.Timeout | null = null
  
  const startHeartbeat = () => {
    stopHeartbeat()
    
    heartbeatInterval = setInterval(() => {
      if (isConnected.value) {
        sendHeartbeat()
      }
    }, config.heartbeatInterval)
  }
  
  const stopHeartbeat = () => {
    if (heartbeatInterval) {
      clearInterval(heartbeatInterval)
      heartbeatInterval = null
    }
  }
  
  const sendHeartbeat = () => {
    const heartbeatMsg = {
      type: 'ping',
      timestamp: Date.now()
    }
    
    sendMessage(heartbeatMsg)
    
    // Simulate pong response
    setTimeout(() => {
      handleMessage({
        type: 'pong',
        channel: 'heartbeat',
        data: { timestamp: Date.now() },
        timestamp: Date.now()
      })
    }, 100)
  }
  
  // Mock data updates: 已废弃 (line 161 调用点已注释). 保留 stop 函数兼容外部 export,
  // start 函数改为 noop + 警告, 避免外部误用导致假行情污染真订阅. 真行情走 connect() 真 WS.
  let mockDataInterval: NodeJS.Timeout | null = null

  const startMockDataUpdates = () => {
    if (import.meta.env?.DEV) {
      console.warn('[useWebSocketStore] startMockDataUpdates 已废弃, 请使用真 WS connect()')
    }
  }

  const stopMockDataUpdates = () => {
    if (mockDataInterval) {
      clearInterval(mockDataInterval)
      mockDataInterval = null
    }
  }
  
  
  // Initialize
  const initialize = () => {
    // Auto-connect when store is created
    if (autoReconnect.value) {
      setTimeout(() => connect(), 1000)
    }
  }
  
  // Cleanup on store destruction
  const cleanup = () => {
    disconnect()
  }
  
  // Auto-initialize
  if (typeof window !== 'undefined') {
    initialize()
  }
  
  return {
    // State
    state,
    url,
    socket,
    subscriptions,
    messageQueue,
    connectionAttempts,
    lastConnectedAt,
    autoReconnect,
    reconnectInterval,
    error,
    
    // Configuration
    config,
    
    // Getters
    isConnected,
    isConnecting,
    canConnect,
    activeSubscriptions,
    subscriptionCount,
    connectionStatusText,
    connectionStatusColor,
    lastUpdateTime,
    formattedLastUpdate,
    
    // Actions
    connect,
    disconnect,
    reconnect,
    subscribe,
    unsubscribe,
    sendMessage,
    handleMessage,
    startHeartbeat,
    stopHeartbeat,
    startMockDataUpdates,
    stopMockDataUpdates,
    cleanup,
  }
})