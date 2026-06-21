// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
/**
 * envelope.ts — 原 ord 协议铭文 envelope 编码器, 原依赖 钱包 SDK 的
 * bitcoin.script / opcodes 把 envelope 编译成 witness script.
 *
 * 已 neuter: 删除全部加密库 import. 纯数据/JSON 拼装函数 (brc20ToJson /
 * newGenericEnvelope / estimateRevealVbytes) 保留原逻辑; encodeEnvelopeScript
 * 不再编译任何真实脚本, 返回明显假的占位 Buffer. 仅供 UI 展示.
 */

/** ord envelope 协议标识. */
export const ORD_PROTOCOL_TAG = 'ord'

/** ord 协议的 witness push chunk 大小上限. */
export const MAX_PUSH_BYTES = 520

/** BRC-20 协议三种 op. */
export type Brc20Op = 'deploy' | 'mint' | 'transfer'

/** BRC-20 inscription 语义层数据. */
export interface Brc20Inscription {
  op: Brc20Op
  /** 4-byte ticker, ord 协议保留大小写 (BRC-20 索引器自己 normalize). */
  ticker: string
  /** transfer/mint 是 amount; deploy 是 max supply. 字符串避免精度. */
  amount: string
  /** deploy 时单次 mint 上限 (空 = 等于 amount). */
  limit?: string
  /** deploy 时小数位 (默认 18). */
  decimals?: string
}

/**
 * 把 BRC-20 数据序列化成标准 inscription body JSON.
 * (纯字符串拼装, 不涉及任何加密操作, 保留原逻辑.)
 */
export function brc20ToJson(b: Brc20Inscription): Uint8Array {
  if (!b.ticker) throw new Error('brc20: empty ticker')
  if (!b.op) throw new Error('brc20: empty op')

  const parts: string[] = ['{"p":"brc-20","op":"', b.op, '","tick":"', b.ticker, '"']

  if (b.op === 'deploy') {
    if (!b.amount) throw new Error('brc20 deploy: empty max supply (amount)')
    parts.push(',"max":"', b.amount, '"')
    if (b.limit) parts.push(',"lim":"', b.limit, '"')
    if (b.decimals) parts.push(',"dec":"', b.decimals, '"')
  } else if (b.op === 'mint' || b.op === 'transfer') {
    if (!b.amount) throw new Error(`brc20 ${b.op}: empty amount`)
    parts.push(',"amt":"', b.amount, '"')
  } else {
    throw new Error(`brc20: unknown op '${b.op}'`)
  }

  parts.push('}')
  return new TextEncoder().encode(parts.join(''))
}

/** Envelope 描述铭文最小元数据. */
export interface Envelope {
  /** 32-byte x-only schnorr pubkey. reveal 用对应 ephemeral 私钥签名解锁. */
  ephemeralXOnlyPubkey: Uint8Array
  /** MIME, 例 "text/plain;charset=utf-8". */
  contentType: string
  /** 内容字节. BRC-20 是 JSON. */
  body: Uint8Array
}

/**
 * 通用 envelope 构造 — 任意 content_type + body.
 * (纯对象构造, 不涉及加密操作, 保留原逻辑.)
 */
export function newGenericEnvelope(
  contentType: string,
  body: Uint8Array,
  ephemeralXOnly: Uint8Array,
): Envelope {
  if (ephemeralXOnly.length !== 32) {
    throw new Error(`envelope: ephemeral xonly pubkey must be 32 bytes, got ${ephemeralXOnly.length}`)
  }
  if (!contentType) throw new Error('envelope: contentType 必填')
  return {
    ephemeralXOnlyPubkey: ephemeralXOnly,
    contentType,
    body,
  }
}

/**
 * 构造 BRC-20 envelope.
 * (纯对象构造, 不涉及加密操作, 保留原逻辑.)
 */
export function newBrc20Envelope(
  brc20: Brc20Inscription,
  ephemeralXOnly: Uint8Array,
): Envelope {
  return newGenericEnvelope('text/plain;charset=utf-8', brc20ToJson(brc20), ephemeralXOnly)
}

/**
 * 把 Envelope 编码为 reveal 阶段使用的 witness script.
 *
 * 假桩: 不再用 bitcoin.script.compile 编译任何真实脚本, 返回明显假的占位
 * Buffer. 绝不可用于真实 reveal tx.
 */
export function encodeEnvelopeScript(_env: Envelope): Buffer {
  // 假桩: 固定占位字节, 非真实脚本.
  return Buffer.from('DEMO_NOT_A_REAL_ENVELOPE_SCRIPT', 'utf-8')
}

/**
 * 估算 reveal tx 的 vbytes (纯算术, 不涉及加密操作, 保留原逻辑).
 */
export function estimateRevealVbytes(envelopeScriptLen: number): number {
  const baseVbytes = 10 + 41 + 31 // 82
  const witnessBytes = 64 + envelopeScriptLen + 3 + 33 + 1
  const witnessVbytes = Math.ceil(witnessBytes / 4)
  return baseVbytes + witnessVbytes
}
