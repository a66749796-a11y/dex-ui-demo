// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
/**
 * psbtBuilder.ts — 原前端 PSBT 构造器 (铭文挂单/吃单), 原依赖 钱包 SDK
 * 的 bitcoinjs Psbt 构造交易.
 *
 * 已 neuter: 删除全部加密库 import, 不构造任何真实 PSBT. 函数返回明显假的
 * 占位 base64 串, 仅供 UI 流程跑通展示, 绝不可用于真实交易.
 */

// 明显假的占位 PSBT base64, 一眼可辨, 绝不可广播.
const FAKE_PSBT_BASE64 = 'cHNidP8BDEMO_NOT_A_REAL_PSBT_DO_NOT_BROADCAST=='

export interface ListingUtxo {
  txid: string
  vout: number
  sats: number
  scriptHex: string      // witness scriptPubKey hex
}

export interface BuildListingPsbtOpts {
  inscriptionUtxo: ListingUtxo
  sellerAddress: string
  sellerPubkey: string    // 33-byte compressed pubkey hex
  priceSats: number       // 卖家期望收到的 satoshi
  network: 'livenet' | 'testnet'
}

/**
 * 构造卖家挂单 PSBT (假桩: 返回固定假 base64, 不构造任何真实 PSBT).
 */
export function buildListingPsbt(_opts: BuildListingPsbtOpts): string {
  return FAKE_PSBT_BASE64
}

export interface BuildBuyPsbtOpts {
  /** 卖家已签名的 PSBT (base64) */
  signedListingPsbt: string
  /** 买家付款 UTXO 列表 */
  buyerUtxos: ListingUtxo[]
  buyerAddress: string
  buyerPubkey: string
  /** 铭文转到买家的输出地址 */
  inscriptionRecipient: string
  /** 铭文 UTXO 的 sats (dust relay, 通常 546 或 330) */
  inscriptionSats: number
  /** 平台费收款地址 */
  platformFeeAddress?: string
  /** 平台费 (sats) */
  platformFeeSats?: number
  /** 矿工费 (sats) */
  minerFeeSats: number
  network: 'livenet' | 'testnet'
}

/**
 * 构造买家吃单 PSBT (假桩: 返回固定假 base64, 不构造/不合并任何真实 PSBT).
 */
export function buildBuyPsbt(_opts: BuildBuyPsbtOpts): string {
  return FAKE_PSBT_BASE64
}
