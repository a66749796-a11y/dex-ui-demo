/**
 * dexL2 API — 纯 UI 展示版桩 (演示)
 *
 * 所有方法均为占位, 调用即抛 '[DEMO] dexL2 disabled', 不触达任何网络/资金路径。
 * 仅保留页面仍引用的最小面 (channels.assets / channels.payment) 与其类型。
 */

/** 演示后端是否已接真后端 — 永久 false。 */
export function isDexL2RealBackend(): boolean {
  return false
}

/** 单资产 (演示) */
export interface DexL2ChannelAsset {
  symbol: string
  type: 'btc' | 'brc20' | 'runes' | 'ordinals' | 'ordx'
  amountSat: number
  amountFormatted: string
  fiatValue: number
  protocol?: string
  ticker?: string
  precision?: number
  bindingSat?: number
  lockedAmountSat?: number
  lockedAmountFormatted?: string
}

/** 支付资产 (演示) */
export interface DexL2PaymentAsset {
  /** "brc20" | "runes" | "ordx" | "" (BTC) */
  protocol: string
  ticker: string
  /** 数字字符串, 不带小数 */
  amount: string
}

/** 支付响应 (演示) */
export interface DexL2PaymentResp {
  paymentId: string
  status: 'completed' | 'pending' | 'failed'
  txid?: string
  asset?: string
}

/**
 * dexL2 API (演示) — 全部桩化, 调用即抛 '[DEMO] dexL2 disabled'。
 * 页面调用方一律 catch 兜底, 走本地空数据。
 */
export const dexL2API = {
  channels: {
    assets(_address: string): Promise<{ assets: DexL2ChannelAsset[] }> {
      throw new Error('[DEMO] dexL2 disabled')
    },

    payment(_req: {
      invoice?: string
      amountSat?: number
      payerAddress?: string
      memo?: string
      asset?: DexL2PaymentAsset
      payeeAddress?: string
    }): Promise<DexL2PaymentResp> {
      throw new Error('[DEMO] dexL2 disabled')
    },
  },
}
