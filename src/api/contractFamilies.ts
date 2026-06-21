// contractFamilies.ts — 4 合约族读路径接口 (5 GET endpoint, 演示)
//
// 接口 (演示):
//   GET /demo-api/launchpool/{contractURL}/state             — 池子状态 + 注册数 + 奖励池
//   GET /demo-api/dao/{contractURL}/state                    — 捐赠 + 空投 + 投票
//   GET /demo-api/vault/{contractURL}/state                  — 存款 + 等待提取
//   GET /demo-api/vault/{contractURL}/balance/{address}      — 用户余额
//   GET /demo-api/recycle/{contractURL}/state                — 回收 + 奖励

// 纯 UI 展示版:合约族读端点在演示环境下直接抛错,绝不发起真实请求,
//   调用方(UI)自行 catch 兜底空数据。保留导出签名与类型。
const API = '' // 占位,不再用于真实请求

async function jget<T>(_url: string): Promise<T> {
  void API
  throw new Error('[demo] contract-families api disabled: UI-only showcase, no real network requests')
}

// ===== 通用返结构 (演示) =====

export interface ContractStateResp<S> {
  ok: boolean
  family: string
  contractUrl: string
  state: S
  fetchedAt: number
  source: string  // 演示数据来源标记
  note?: string
}

// ===== launchpool state (演示) =====

export interface LaunchpoolState {
  status: string                // "pending" / "open" / "closed" ...
  raisedSats: number
  hardCapSats: number
  softCapSats: number
  registrationCount: number
  rewardPoolSats: number
  startBlock: number
  endBlock: number
  vestingBlocks: number
}

// ===== dao state (演示) =====

export interface DaoState {
  status: string                // "running" ...
  donatedSats: number
  airdropPool: number
  activeProposals: number
  totalVotes: number
  quorumPct: number
  passThresholdPct: number
  votePeriodBlocks: number
}

// ===== vault state (演示) =====

export interface VaultState {
  status: string                // "running" ...
  totalDeposited: number
  pendingWithdraw: number
  yieldRateBps: number
  lockBlocks: number
  minDeposit: number
  maxDeposit: number
  depositorCount: number
}

// ===== vault balance (演示) =====

export interface VaultBalanceResp {
  ok: boolean
  family: string
  contractUrl: string
  address: string
  balance: number
  lockedUntil: number
  yieldEarned?: number
  fetchedAt: number
  source: string
  note?: string
}

// ===== recycle state (演示) =====

export interface RecycleState {
  status: string                // "running" ...
  recycledCount: number
  recycledSats: number
  rewardBps: number
  rewardPaidSats: number
  burnAddress: string
}

// ===== endpoint 封装 (演示) =====

/** GET /demo-api/launchpool/{contractURL}/state — 池子 + 注册数 + 奖励池 */
export const launchpoolState = (contractUrl: string) =>
  jget<ContractStateResp<LaunchpoolState>>(
    '/demo-api/launchpool/' + encodeURIComponent(contractUrl) + '/state'
  )

/** GET /demo-api/dao/{contractURL}/state — 捐赠 + 空投 + 投票 */
export const daoState = (contractUrl: string) =>
  jget<ContractStateResp<DaoState>>(
    '/demo-api/dao/' + encodeURIComponent(contractUrl) + '/state'
  )

/** GET /demo-api/vault/{contractURL}/state — 存款 + 等待提取 */
export const vaultState = (contractUrl: string) =>
  jget<ContractStateResp<VaultState>>(
    '/demo-api/vault/' + encodeURIComponent(contractUrl) + '/state'
  )

/** GET /demo-api/vault/{contractURL}/balance/{address} — 用户余额 */
export const vaultBalance = (contractUrl: string, address: string) =>
  jget<VaultBalanceResp>(
    '/demo-api/vault/' + encodeURIComponent(contractUrl) +
    '/balance/' + encodeURIComponent(address)
  )

/** GET /demo-api/recycle/{contractURL}/state — 回收 + 奖励 */
export const recycleState = (contractUrl: string) =>
  jget<ContractStateResp<RecycleState>>(
    '/demo-api/recycle/' + encodeURIComponent(contractUrl) + '/state'
  )
