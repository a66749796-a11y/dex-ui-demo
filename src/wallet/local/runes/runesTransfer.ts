// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
/**
 * runesTransfer.ts — 原 Runes 协议转账 (BIP-141 OP_RETURN runestone payload),
 * 原通过运行时 dynamic import 加载 runelib + bitcoinjs-lib 构造 PSBT.
 *
 * 已 neuter: 删除 runelib 动态加载, 不构造任何真实 PSBT, 不读链上数据.
 * buildRuneTransferPsbt 返回明显假的占位 PSBT, fetchRuneUtxos 返回空数组.
 * 纯算术/解析的 RuneId 辅助函数保留原逻辑 (无害). 仅供 UI 展示.
 */

// 明显假的占位 PSBT base64, 一眼可辨, 绝不可广播.
const FAKE_PSBT_BASE64 = 'cHNidP8BDEMO_NOT_A_REAL_RUNES_PSBT_DO_NOT_BROADCAST=='

export interface RuneId {
  block: number
  tx: number
}

export function runeIdToString(id: RuneId): string {
  return `${id.block}:${id.tx}`
}

export function parseRuneId(s: string): RuneId | null {
  const m = s.match(/^(\d+):(\d+)$/)
  if (!m) return null
  return { block: Number(m[1]), tx: Number(m[2]) }
}

export interface RuneEdict {
  /** RuneId (e.g. "840000:1") */
  runeId: RuneId | string
  /** Transfer amount (raw bigint, 未除 divisibility) */
  amount: bigint
  /** Output vout index (0 = OP_RETURN burn) */
  output: number
}

export interface RuneTransferParams {
  /** 发送方 UTXO (BTC + 可能含 rune 的 UTXO 都传, 由协议自动计入) */
  inputUtxos: Array<{
    txid: string
    vout: number
    satoshis: number
    scriptPk: string
  }>
  /** 转账指令 */
  edicts: RuneEdict[]
  /** 接收方地址 (vout 1) */
  recipientAddress: string
  /** 找零地址 (vout 2, 含剩余 rune) */
  changeAddress: string
  /** 找零 BTC 数量 (sats) — 由 caller 算好 fee 后定 */
  changeSats: number
  /** 接收方 BTC postage (默认 546 dust) */
  postageSats?: number
  /** 网络: livenet / testnet */
  network: 'livenet' | 'testnet'
}

/**
 * 构造 Runes transfer 的未签 PSBT.
 *
 * 假桩: 删除 runelib 动态加载, 不构造任何真实 PSBT, 返回固定假 base64 + 0 fee.
 * 仅供 UI 流程跑通展示, 绝不可广播.
 */
export async function buildRuneTransferPsbt(_params: RuneTransferParams): Promise<{
  psbtBase64: string
  estimatedFee: number
}> {
  return { psbtBase64: FAKE_PSBT_BASE64, estimatedFee: 0 }
}

/**
 * 拉 rune-bearing UTXOs (含 rune 资产的 UTXO).
 *
 * 假桩: 不请求任何真实数据源, 直接返回空数组. // [SAFETY-SCRUBBED]
 */
export async function fetchRuneUtxos(_address: string): Promise<Array<{
  txid: string
  vout: number
  satoshis: number
  runeId: RuneId
  amount: bigint
}>> {
  return []
}
