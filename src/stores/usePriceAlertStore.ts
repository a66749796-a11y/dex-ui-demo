import { ref, watch } from 'vue'

export interface PriceAlert {
  id: string
  symbol: string
  targetPrice: number
  direction: 'above' | 'below'
  enabled: boolean
  triggered: boolean
  createdAt: number
}

const STORAGE_KEY = 'dex-price-alerts'

function load(): PriceAlert[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}

const alerts = ref<PriceAlert[]>(load())

watch(alerts, (v) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(v))
}, { deep: true })

export function usePriceAlertStore() {
  const addAlert = (symbol: string, targetPrice: number, direction: 'above' | 'below') => {
    alerts.value.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      symbol,
      targetPrice,
      direction,
      enabled: true,
      triggered: false,
      createdAt: Date.now(),
    })
  }

  const removeAlert = (id: string) => {
    alerts.value = alerts.value.filter(a => a.id !== id)
  }

  const toggleAlert = (id: string) => {
    const a = alerts.value.find(x => x.id === id)
    if (a) a.enabled = !a.enabled
  }

  const checkPrice = (symbol: string, currentPrice: number) => {
    for (const a of alerts.value) {
      if (!a.enabled || a.triggered || a.symbol !== symbol) continue
      if (a.direction === 'above' && currentPrice >= a.targetPrice) {
        a.triggered = true
        notify(a, currentPrice)
      } else if (a.direction === 'below' && currentPrice <= a.targetPrice) {
        a.triggered = true
        notify(a, currentPrice)
      }
    }
  }

  const notify = (alert: PriceAlert, price: number) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(`${alert.symbol} 价格预警`, {
        body: `当前价格 ${price}，已${alert.direction === 'above' ? '突破' : '跌破'} ${alert.targetPrice}`,
        icon: '/favicon.ico',
      })
    }
  }

  const alertsForSymbol = (symbol: string) => alerts.value.filter(a => a.symbol === symbol)

  return { alerts, addAlert, removeAlert, toggleAlert, checkPrice, alertsForSymbol }
}
