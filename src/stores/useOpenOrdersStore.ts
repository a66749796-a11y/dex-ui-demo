/**
 * 共享开仓订单 store - K 线图上挂单 + TradePage 委托列表 同一数据源
 *
 * 轻量级 (无后端依赖, 无 localStorage 持久化), 仅用于 mock/演示场景下
 * 让两个页面看到同一份"我的挂单"数据.
 *
 * 真后端环境下应优先用 useTradeStore.userOrders, 该 store 由后端推送/拉取保持一致.
 */
import { ref } from 'vue'

export interface OpenOrder {
  id: string
  pair: string         // e.g. 'DEMO/BTC'
  side: 'buy' | 'sell'
  price: number
  qty: number
  filled: number       // 已成交数量, mock 演示一律 0
  status: 'active' | 'partial' | 'filled' | 'cancelled'
  createdAt: number    // ms
  overlayId?: string | null  // klinecharts overlay id (撤单时用于移除图上标记)
}

const orders = ref<OpenOrder[]>([])

export function useOpenOrdersStore() {
  function add(o: Omit<OpenOrder, 'id' | 'filled' | 'status' | 'createdAt'>): OpenOrder {
    const order: OpenOrder = {
      id: `oo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      filled: 0,
      status: 'active',
      createdAt: Date.now(),
      ...o,
    }
    orders.value.unshift(order) // 新单置顶
    return order
  }

  function remove(id: string): OpenOrder | null {
    const idx = orders.value.findIndex(x => x.id === id)
    if (idx < 0) return null
    const [removed] = orders.value.splice(idx, 1)
    return removed
  }

  function findByPair(pair: string): OpenOrder[] {
    return orders.value.filter(x => x.pair === pair && x.status === 'active')
  }

  return { orders, add, remove, findByPair }
}
