/**
 * Babylon BTC Staking API service.
 *
 * 文档: https://docs.babylonlabs.io/
 * Mainnet API: https://staking-api.babylonlabs.io/v1/
 *
 * Babylon = BTC 原生质押协议, 用户用 BIP-322 锁仓 BTC 给 PoS 链 (Cosmos 系) 提供安全, 拿质押收益.
 * 钱包侧职责: 显示 stats + finality providers + 用户质押 history + (未来) 触发 staking PSBT.
 *
 * 本 service 只读, 完全前端调用, 不依赖交易所.
 */

// [SAFETY-SCRUBBED] 真实 Babylon staking API endpoint + 所有 fetch() 网络 I/O 已移除 (mock-only demo).
// 本 service 不再发起任何真实网络请求; 读取类函数返回类型匹配的空 mock, 让页面渲染"空数据"。

/** 网络全局统计 */
export interface BabylonStats {
  /** 当前活跃 staking BTC 总量 (sat) */
  active_tvl: number
  /** 总 BTC 质押量 (含 unbonding) */
  total_tvl: number
  /** 活跃 stakers 数 */
  active_stakers: number
  /** 总 stakers 数 */
  total_stakers: number
  /** 活跃 delegations 数 */
  active_delegations: number
  /** 总 delegations 数 */
  total_delegations: number
}

/** Finality Provider (PoS 验证人) */
export interface FinalityProvider {
  /** Schnorr public key (32 byte, x-only) hex */
  btc_pk: string
  /** Babylon 链上注册的描述 */
  description?: {
    moniker?: string
    identity?: string
    website?: string
    security_contact?: string
    details?: string
  }
  /** 佣金率 (0-1) */
  commission?: number
  /** 当前 voting power (sat) */
  active_tvl?: number
  /** 总质押量 */
  total_tvl?: number
  /** 当前活跃 delegators */
  active_delegations?: number
  /** 是否被 slashed */
  slashed?: boolean
}

// 调用方签名保留 (signal 不再使用, 因为已无真实网络 I/O).
interface BabylonFetchOpts {
  signal?: AbortSignal
}

/**
 * 拉取全局 stats (TVL / stakers / delegations).
 * [DEMO] 真实 fetch 已移除, 返回零值 mock 让页面渲染空统计而非报错.
 */
export function getStats(_opts?: BabylonFetchOpts): Promise<BabylonStats> {
  return Promise.resolve({
    active_tvl: 0,
    total_tvl: 0,
    active_stakers: 0,
    total_stakers: 0,
    active_delegations: 0,
    total_delegations: 0,
  })
}

/**
 * 拉取 finality provider 列表.
 * [DEMO] 真实 fetch 已移除, 返回空数组.
 */
export function getFinalityProviders(
  _options?: { limit?: number; pagination_key?: string } & BabylonFetchOpts,
): Promise<FinalityProvider[]> {
  return Promise.resolve([])
}

/** 拉取用户当前 staking delegations (按用户 BTC 公钥查) */
export interface BabylonDelegation {
  staking_tx_hash_hex: string
  staker_pk_hex: string
  finality_provider_pk_hex: string
  state: 'pending' | 'active' | 'unbonding' | 'unbonded' | 'withdrawn' | 'slashed'
  staking_value: number  // sats
  staking_time: number  // blocks
  start_height: number
  end_height: number
}

export function getUserDelegations(stakerBtcPkHex: string, _opts?: BabylonFetchOpts): Promise<BabylonDelegation[]> {
  // 保留纯本地校验: BTC Schnorr x-only pubkey 必须是 32-byte hex (64 chars).
  if (typeof stakerBtcPkHex !== 'string' || !/^[0-9a-fA-F]{64}$/.test(stakerBtcPkHex)) {
    return Promise.reject(new Error(`invalid Schnorr pubkey: ${stakerBtcPkHex}`))
  }
  // [DEMO] 真实 fetch 已移除, 返回空数组.
  return Promise.resolve([])
}

/** 格式化 BTC 数量 (sats → 显示用) */
export function formatBtc(sats: number): string {
  // 修复 (Bug 351): NaN/Infinity 防御.
  if (typeof sats !== 'number' || !isFinite(sats) || sats <= 0) return '0 BTC'
  const btc = sats / 1e8
  if (btc >= 1) return `${btc.toFixed(4)} BTC`
  if (btc >= 0.001) return `${btc.toFixed(6)} BTC`
  return `${sats.toLocaleString()} sats`
}
