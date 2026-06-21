// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
/**
 * inscriber.ts — 原 BRC-20 / ord 铭文两阶段刻录核心, 原依赖 钱包 SDK
 * 的 bitcoinjs Psbt 与 @noble/secp256k1 生成 ephemeral key / Schnorr 签名.
 *
 * 已 neuter: 删除全部加密库 import. 不生成任何真实密钥, 不派生真实地址, 不签名,
 * 不构造交易. 所有函数返回明显假的占位数据, 仅供 UI 展示流程跑通.
 */

import {
  type Brc20Inscription,
  type Brc20Op,
  type Envelope,
  encodeEnvelopeScript,
  estimateRevealVbytes,
  newBrc20Envelope,
  newGenericEnvelope,
} from './envelope'

export type { Brc20Inscription, Brc20Op, Envelope }

// 明显假的占位常量, 一眼可辨, 绝不上链.
// 注意: 这些 hex 串需保持合法 hex (会被 Buffer.from(_, 'hex') 解析), 因此用
// 重复的 'de' 字节 ("DEMO" 谐音) 而非含非法 hex 字符的 "demo".
const FAKE_PRIV_HEX = 'de'.repeat(32)            // 32-byte 假私钥, 非真实
const FAKE_PUB_HEX = '02' + 'de'.repeat(32)      // 33-byte 假压缩公钥, 非真实
const FAKE_XONLY_HEX = 'de'.repeat(32)           // 32-byte 假 x-only 公钥, 非真实
const FAKE_TXID = 'demo' + '0'.repeat(60)
const FAKE_COMMIT_ADDRESS = 'bc1pdemo000000000000000000000000000000000000000000000000000000demo'
// scriptPubKey: 5120 (OP_1 PUSH32) + 32 假字节
const FAKE_COMMIT_SCRIPT_HEX = '5120' + 'de'.repeat(32)

/** Postage = inscription dust UTXO 大小, ord 协议默认 546 sats. */
export const INSCRIPTION_POSTAGE = 546

/** 单 inscription 的 ephemeral state. */
export interface EphemeralKeypair {
  /** 32-byte secret (hex). */
  privHex: string
  /** 33-byte compressed pubkey (hex). */
  pubHex: string
  /** 32-byte x-only pubkey (hex). */
  xOnlyHex: string
}

/**
 * 生成新的 ephemeral keypair — 假桩: 返回固定假密钥对, 不做任何真实随机/密码学.
 */
export function newEphemeralKeypair(): EphemeralKeypair {
  // 假桩: 固定占位, 非真实密钥.
  return {
    privHex: FAKE_PRIV_HEX,
    pubHex: FAKE_PUB_HEX,
    xOnlyHex: FAKE_XONLY_HEX,
  }
}

/** Commit 阶段输出 (派生 P2TR 地址 + envelope script + reveal cost). */
export interface CommitParams {
  /** 给定的 ephemeral xonly pubkey (hex). */
  ephemeralXOnlyHex: string
  /** envelope (BRC-20 元数据 + ephemeral pubkey). */
  envelope: Envelope
  /** 网络: livenet | testnet. */
  network: 'livenet' | 'testnet'
  /** 矿工费率 (sat/vB), 用于估 reveal cost. */
  feeRate: number
}

export interface CommitDerived {
  /** P2TR 地址 (bc1p... / tb1p...). */
  commitAddress: string
  /** scriptPubKey hex (5120 + output_key). */
  commitScriptHex: string
  /** envelope script bytes (用于 reveal tx 的 witness). */
  envelopeScript: Buffer
  /** Control block for script-path spend (33 bytes). */
  controlBlock: Buffer
  /** 估算的 reveal tx vbytes. */
  revealVbytes: number
  /** reveal tx 矿工费 sats. */
  revealFeeSats: number
  /** commit output 应填多少 sats (= postage + revealFeeSats). */
  commitOutputSats: number
}

/**
 * 派生 commit P2TR 地址 + reveal cost 估算.
 *
 * 假桩: 不再用 bitcoinjs-lib payments.p2tr 做任何真实 taproot tweak / 地址派生.
 * 返回明显假的占位地址 / 脚本 / control block. fee 估算仍走纯算术 (无害).
 */
export function deriveCommit(p: CommitParams): CommitDerived {
  // 仍调 (已 neuter 的) encodeEnvelopeScript 拿假脚本, 保持 vbytes 估算流程一致.
  const envelopeScript = encodeEnvelopeScript(p.envelope)
  const revealVbytes = estimateRevealVbytes(envelopeScript.length)
  const revealFeeSats = Math.ceil(revealVbytes * (p.feeRate || 0))
  const commitOutputSats = INSCRIPTION_POSTAGE + revealFeeSats

  return {
    commitAddress: FAKE_COMMIT_ADDRESS,
    commitScriptHex: FAKE_COMMIT_SCRIPT_HEX,
    envelopeScript,
    // 假桩: 33 字节占位 control block, 非真实.
    controlBlock: Buffer.alloc(33),
    revealVbytes,
    revealFeeSats,
    commitOutputSats,
  }
}

/** Build reveal tx 输入. */
export interface RevealParams {
  /** 已上链 / mempool 的 commit txid. */
  commitTxid: string
  /** commit tx 中的目标 vout. */
  commitVout: number
  /** commit output 的 sats. */
  commitOutputSats: number
  /** commit output scriptPK hex. */
  commitScriptHex: string
  /** envelope script. */
  envelopeScript: Buffer
  /** Control block. */
  controlBlock: Buffer
  /** ephemeral keypair. */
  ephemeral: EphemeralKeypair
  /** inscription 最终接收地址 (用户主地址). */
  recipientAddress: string
  /** Postage sats (默认 INSCRIPTION_POSTAGE = 546). */
  postageSats?: number
  /** 网络. */
  network: 'livenet' | 'testnet'
}

export interface RevealResult {
  /** 已签好 + finalized 的 reveal tx, ready 广播. */
  rawTxHex: string
  /** Reveal txid. */
  revealTxid: string
  /** Inscription ID = revealTxid + "i0" (ord 协议). */
  inscriptionId: string
}

/**
 * 构造 + 签名 + finalize reveal tx.
 *
 * 假桩: 不构造任何交易, 不做 Schnorr 签名, 不提取 raw tx. 返回明显假的占位
 * raw hex / txid / inscriptionId. 绝不可广播.
 */
export async function buildAndSignReveal(_p: RevealParams): Promise<RevealResult> {
  return {
    rawTxHex: 'demo',
    revealTxid: FAKE_TXID,
    inscriptionId: `${FAKE_TXID}i0`,
  }
}

// --- 高阶: 一次性构造 BRC-20 transfer/mint inscription 的所有阶段元数据 ---

export interface PrepareBrc20Result {
  ephemeral: EphemeralKeypair
  envelope: Envelope
  derived: CommitDerived
}

export function prepareBrc20Inscription(
  brc20: Brc20Inscription,
  network: 'livenet' | 'testnet',
  feeRate: number,
): PrepareBrc20Result {
  const ephemeral = newEphemeralKeypair()
  const xOnly = Buffer.from(ephemeral.xOnlyHex, 'hex')
  const envelope = newBrc20Envelope(brc20, xOnly)
  const derived = deriveCommit({
    ephemeralXOnlyHex: ephemeral.xOnlyHex,
    envelope,
    network,
    feeRate,
  })
  return { ephemeral, envelope, derived }
}

/**
 * 通用 inscription 准备 — 任意 content_type + body (假桩, 复用上面假数据流).
 */
export function prepareGenericInscription(params: {
  contentType: string
  body: Uint8Array
  network: 'livenet' | 'testnet'
  feeRate: number
}): PrepareBrc20Result {
  const ephemeral = newEphemeralKeypair()
  const xOnly = Buffer.from(ephemeral.xOnlyHex, 'hex')
  const envelope = newGenericEnvelope(params.contentType, params.body, xOnly)
  const derived = deriveCommit({
    ephemeralXOnlyHex: ephemeral.xOnlyHex,
    envelope,
    network: params.network,
    feeRate: params.feeRate,
  })
  return { ephemeral, envelope, derived }
}
