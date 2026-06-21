// alerts.ts — 价格预警 API (跨设备同步, 演示).
//
// 通过后端接口(演示)做跨设备同步.
// 之前: PriceAlertPage 用 localStorage (usePriceAlertStore.ts), 换设备就丢.
//
// [DEMO] 纯 UI 展示版: 价格预警接口已桩化, 直接抛错, 绝不发起真实请求,
//   调用方(UI)自行 catch 兜底(本地 localStorage / 空数据)。保留导出签名与类型。
const API = '' // [DEMO] 占位,不再用于真实请求

async function jget<T>(_url: string): Promise<T> {
  void API
  throw new Error('[demo] alerts api disabled: UI-only showcase, no real network requests')
}

async function jpost<T>(_url: string, _body: any): Promise<T> {
  void API
  throw new Error('[demo] alerts api disabled: UI-only showcase, no real network requests')
}

async function jdelete(_url: string): Promise<void> {
  void API
  throw new Error('[demo] alerts api disabled: UI-only showcase, no real network requests')
}

// === 类型 (演示) ===

export interface AlertRow {
  id: string
  address: string
  ticker: string
  price_target_sats: number
  direction: 'up' | 'down'
  triggered_at?: string // ISO8601, 触发后才有
  created_at: string    // ISO8601
}

export interface AlertsListResp {
  address: string
  alerts: AlertRow[]
  count: number
}

export interface CreateAlertReq {
  ticker: string
  price_target_sats: number
  direction: 'up' | 'down'
}

// === 3 个 endpoint ===

/** 列地址下所有 alert. limit 默认 100, 最大 200. */
export const listAlerts = (address: string, limit = 100) =>
  jget<AlertsListResp>(`/demo-api/users/${encodeURIComponent(address)}/alerts?limit=${limit}`)

/** 创建一条 alert (演示). */
export const createAlert = (address: string, req: CreateAlertReq) =>
  jpost<AlertRow>(`/demo-api/users/${encodeURIComponent(address)}/alerts`, req)

/** 按 id 删除一条 alert (演示). */
export const deleteAlert = (address: string, id: string) =>
  jdelete(`/demo-api/users/${encodeURIComponent(address)}/alerts/${encodeURIComponent(id)}`)
