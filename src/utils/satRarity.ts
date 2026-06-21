/**
 * satRarity.ts — Ordinal Theory 前端纯计算
 *
 * 背景 ( D3 fix v3, 2026-05):
 *   ordinals.com 公开节点的 `/sat/<num>` JSON API 已 disabled (HTTP 406 "JSON API disabled").
 *   但 sat → metadata 是确定性算法 (BIP/Ordinal Theory), 完全可前端计算.
 *
 *   覆盖字段:
 *     · rarity (mythic/legendary/epic/rare/uncommon/common)
 *     · block / offset / cycle / epoch / period
 *     · decimal ("block.offset")
 *     · degree ("cycle°epoch_position′period_offset″block_offset‴")
 *     · name (sat 反向 base26)
 *
 *   不覆盖 (需服务器):
 *     · inscriptions on sat — 由 `/r/sat/<num>` recursive endpoint 提供 (公开节点仍可用)
 *
 * 算法对齐 ord daemon Rust 实现 (crates/ordinals/src/{sat,rarity,degree}.rs).
 */

/** Bitcoin 协议常量 */
const SUBSIDY_HALVING_INTERVAL = 210_000
const CYCLE_EPOCHS = 6
const DIFFCHANGE_INTERVAL = 2016
const COIN = 50n * 100_000_000n  // 50 BTC = 5e9 sats (epoch 0 subsidy)

/** Bitcoin 总供应 sats (硬上限) — 用于 name 反向计算 */
export const SAT_SUPPLY = 2_099_999_997_690_000n

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic'

/** sat 完整 metadata (与 ordApi SatDetail 对齐) */
export interface SatComputed {
  number: number
  rarity: Rarity
  block: number
  offset: number
  cycle: number
  epoch: number
  period: number
  decimal: string
  degree: string
  name: string
}

/** 给定 epoch 索引 → 该 epoch 的起始 sat number */
function epochStartingSat(epoch: number): bigint {
  let start = 0n
  for (let e = 0; e < epoch; e++) {
    start += BigInt(SUBSIDY_HALVING_INTERVAL) * (COIN >> BigInt(e))
  }
  return start
}

/** 给定 sat number → 所在 epoch (二分但 epoch ≤ 33, 线性即可) */
function epochOfSat(sat: bigint): number {
  for (let e = 0; e < 34; e++) {
    if (epochStartingSat(e + 1) > sat) return e
  }
  return 33
}

/** 给定 epoch → 该 epoch 内每个 block 的 subsidy (sats) */
function subsidyOfEpoch(epoch: number): bigint {
  return COIN >> BigInt(epoch)
}

/**
 * 计算 sat 的 height (所在 block 编号).
 * 公式: epoch_starting_height + floor(epoch_position / epoch_subsidy)
 */
function heightOfSat(sat: bigint): number {
  const e = epochOfSat(sat)
  const epochStart = epochStartingSat(e)
  const epochPos = sat - epochStart
  const subsidy = subsidyOfEpoch(e)
  const blockOffset = Number(epochPos / subsidy)
  return e * SUBSIDY_HALVING_INTERVAL + blockOffset
}

/** sat 在 block 内的偏移 (third) */
function thirdOfSat(sat: bigint): bigint {
  const e = epochOfSat(sat)
  const epochPos = sat - epochStartingSat(e)
  return epochPos % subsidyOfEpoch(e)
}

/** Ordinal name (a..z 反向 base26 编码, sat 越大字典序越小) */
export function satName(sat: bigint): string {
  let n = SAT_SUPPLY - sat
  let name = ''
  while (n > 0n) {
    name = String.fromCharCode(97 + Number((n - 1n) % 26n)) + name
    n = (n - 1n) / 26n
  }
  return name
}

/**
 * 给定 sat number → 完整 metadata.
 *
 * @param satNumber sat 编号 (number 或 bigint, [0, SAT_SUPPLY))
 * @returns 完整计算字段
 * @throws RangeError 当 satNumber 超出 [0, SAT_SUPPLY)
 */
export function computeSat(satNumber: number | bigint): SatComputed {
  // 修复 (Bug 220): BigInt(NaN/Infinity/3.14) 会抛 RangeError/SyntaxError, 用户拿
  //   到的不是统一可读错误. 这里前置校验给出明确范围错误.
  let sat: bigint
  if (typeof satNumber === 'bigint') {
    sat = satNumber
  } else {
    if (typeof satNumber !== 'number' || !isFinite(satNumber) || !Number.isInteger(satNumber)) {
      throw new RangeError(`sat number must be finite integer: ${satNumber}`)
    }
    sat = BigInt(satNumber)
  }
  if (sat < 0n || sat >= SAT_SUPPLY) {
    throw new RangeError(`sat number out of range: ${sat}`)
  }

  const block = heightOfSat(sat)
  const third = Number(thirdOfSat(sat))
  const epoch = Math.floor(block / SUBSIDY_HALVING_INTERVAL)
  const cycle = Math.floor(epoch / CYCLE_EPOCHS)
  const period = Math.floor(block / DIFFCHANGE_INTERVAL)

  // degree 四元组 (与 ord 算法严格一致)
  const minute = block % SUBSIDY_HALVING_INTERVAL  // epoch 内 block offset
  const second = block % DIFFCHANGE_INTERVAL       // difficulty period 内 block offset

  // rarity 判定 (照搬 ord rust 顺序)
  let rarity: Rarity
  if (cycle === 0 && minute === 0 && second === 0 && third === 0) rarity = 'mythic'
  else if (minute === 0 && second === 0 && third === 0) rarity = 'legendary'
  else if (minute === 0 && third === 0) rarity = 'epic'
  else if (second === 0 && third === 0) rarity = 'rare'
  else if (third === 0) rarity = 'uncommon'
  else rarity = 'common'

  return {
    number: Number(sat),
    rarity,
    block,
    offset: third,
    cycle,
    epoch,
    period,
    decimal: `${block}.${third}`,
    degree: `${cycle}°${minute}′${second}″${third}‴`,
    name: satName(sat),
  }
}
