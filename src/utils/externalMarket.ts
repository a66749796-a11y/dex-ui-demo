/**
 * 外部市场跳转 helper (OKX / UniSat / Magic Eden / OrdSwap / OrdinalsWallet 等
 * 不开放 buy PSBT API 的平台 — 我们没法 in-app 完成成交, 只能跳第三方原站).
 *
 * 痛点 (改之前):
 *   1. 没提示用户该用哪个钱包确认 → 用户跳过去懵, 还以为要重新连一次
 *   2. 跳回 APP 时仍显示旧余额, 用户误以为没成交
 *   3. detail_url 跳到 ticker 表头, 不是具体那条 (已在 indexer 改完)
 *
 * 改进:
 *   1. 跳转前 toast 提示 "用之前在 [marketLabel] 连过的钱包确认即可"
 *   2. 监听 visibilitychange, 用户切回 APP 标签时自动调 walletStore.getBalance()
 *   3. 30s 内没切回就自动清理监听器, 防内存泄漏
 *   4. 并发安全: 同一标签页连续跳多次时, 只挂一个监听器
 *
 * 限制 (技术真相):
 *   - 跨域 iframe + SOP 阻止注入 window.dex 给 OKX 网页
 *   - 想真正 in-app 一次确认 → 需要 Native APP (Tauri/Capacitor) 包装 + WebView 注入
 *
 * 注: detail_url 由数据源拼成 ?selectTab=1&tokenId={inscriptionId} 形式,
 *     让第三方市场 SPA 自动滚到 + 高亮那条挂单 (demo 中为 mock 数据, 不连真站).
 */

import { toast } from '../stores/useToastStore'

export interface OpenExternalOpts {
  detailUrl: string
  /** 显示给用户的市场名 — 'OKX' / 'UniSat' / 'Magic Eden' */
  marketLabel: string
  /** 跳回多久 (ms) 后自动调 getBalance, 默认 1500 (链上 propagate buffer) */
  refreshDelayMs?: number
  /** 多久 (ms) 后自动清理监听器 (无切回也释放), 默认 30000 */
  listenerTtlMs?: number
}

/**
 * 在新标签页打开外部市场挂单详情, 跳回时自动刷新钱包余额.
 */
export function openExternalListing(opts: OpenExternalOpts): void {
  // [DEMO] 纯展示版: 不跳转外部市场, 不打开新窗口, 不刷新真实钱包余额.
  void opts
  toast.info('演示版不支持跳转外部市场')
}

/**
 * 把 marketplace 字符串映射到面向用户的友好标签.
 * 用于 toast 文案 + UI 显示.
 */
export function marketplaceLabel(mp: string): string {
  switch (mp) {
    case 'okx':            return 'OKX'
    case 'unisat':         return 'UniSat'
    case 'magiceden':      return 'Magic Eden'
    case 'ordswap':        return 'OrdSwap'
    case 'ordinalswallet': return 'OrdinalsWallet'
    case 'bestinslot':     return 'BestInSlot'
    case 'dex-wallet':    return 'DEMO Wallet'
    case 'nostr':          return 'Nostr P2P'
    default:               return mp
  }
}
