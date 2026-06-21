/**
 * channelApi — 通道 sig#2 补签 client (纯展示 DEMO 版)
 *
 * 纯展示版说明:
 *   - 本文件原本负责把钱包补签完成的 splicing-out PSBT 提交回后端广播上链.
 *   - 开源展示版已移除全部真实网络调用与后端端点, submitWithdrawSig 改为 throw 桩.
 *   - 仅保留纯本地工具 psbtHexToBase64 (无任何 I/O) 与类型定义, 维持签名兼容.
 *
 * 保留的导出 (签名不变, 仅函数体桩化):
 *   - submitWithdrawSig(channelId, reservationId, fullySignedTxHex)
 *   - psbtHexToBase64(hex)
 */
/** splicing-out 返回 (schema 扩展, 老字段保留兼容) */
export interface SplicingOutAwaitingSig {
  /** demo 路径临时 txId (占位 id) */
  txId: string
  /**
   * sig#2 补签字段:
   *   awaiting_user_sig — 已构 partialTxHex, 等用户钱包补签
   *   broadcasting     — 老 demo 路径 status
   *   completed        — 老 demo 路径 status
   */
  status: 'awaiting_user_sig' | 'broadcasting' | 'completed'
  /** PSBT hex, awaiting_user_sig 路径返 */
  partialTxHex?: string
  /** funding utxo 引用, 供前端展示 + 防错签 */
  fundingUtxo?: { txid: string; vout: number; sats: number }
  /** 提现 vbytes × fee_rate, 供前端 confirm 摘要 */
  feeSat?: number
  /** reservation id, 提交补签时回传 */
  reservationId?: number | string
}

/** submit-withdraw-sig 返回 */
export interface SubmitWithdrawSigResp {
  /** 链上 hash (用于区块浏览器链接展示) */
  txId: string
}

/**
 * 提交本地钱包补签完成的 splicing-out PSBT (sig#2 步骤).
 *
 * 纯展示版: 真实提交/广播已禁用, 调用即 throw. 不连任何网络 / 后端 / RPC / mempool.
 *
 * @param channelId    通道 id
 * @param reservationId reservation id
 * @param fullySignedTxHex 钱包 worker finalize 后的 rawHex
 */
export async function submitWithdrawSig(
  _channelId: string,
  _reservationId: number | string,
  _fullySignedTxHex: string,
): Promise<SubmitWithdrawSigResp> {
  // [DEMO] 纯展示版: 真实补签提交 (上链广播) 已禁用, 不连任何后端 / RPC / mempool.
  throw new Error('[DEMO] submitWithdrawSig disabled')
}

/**
 * PSBT hex → base64 真转 (worker 真只吃 base64).
 *
 * 浏览器 / happy-dom test 真兼容: 用 Uint8Array → btoa (Buffer polyfill 项目已 alias).
 */
export function psbtHexToBase64(hex: string): string {
  if (typeof hex !== 'string' || !/^[0-9a-fA-F]+$/.test(hex) || hex.length % 2 !== 0) {
    throw new Error('channelApi.psbtHexToBase64: 真 invalid hex')
  }
  const len = hex.length / 2
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i++) {
    bytes[i] = parseInt(hex.substr(i * 2, 2), 16)
  }
  // btoa 真走 binary string, 真兼容浏览器 + happy-dom
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}
