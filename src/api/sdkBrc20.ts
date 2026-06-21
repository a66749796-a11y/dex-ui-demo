// BRC-20 接口 (演示)
//
// 演示接口, 不连接任何外部官方服务。

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? ''

// BRC-20 接口 (演示)

export interface BRC20DeployReq {
  tick: string   // 4 字符 ticker, 例 "dex"
  max: string    // 总供应上限
  lim: string    // 单次 mint 上限
  dec: string    // 小数位数
  height: number // 块高(链上确认前 mempool 高度)
}

export interface BRC20DeployResp {
  ok: boolean
  tick: string
  max: string
  height: number
}

export interface BRC20MintReq {
  tick: string
  amt: string       // 这次铸币数量
  recipient: string // 铸币接收方地址
  height: number
}

export interface BRC20MintResp {
  ok: boolean
  tick: string
  recipient: string
  minted: string
  balance: string  // 铸币后 recipient 余额
}

export interface BRC20TransferReq {
  tick: string
  amt: string
  sender: string
  recipient: string
  insc_id: string // inscription id, 防止重复花费
  height: number
}

export interface BRC20TransferResp {
  ok: boolean
  tick: string
  sender: string
  recipient: string
  amount: string
  sender_balance: string
  recv_balance: string
}

export interface BRC20State {
  tick: string
  deploy: {
    p: string
    op: string
    tick: string
    max: string
    lim: string
    dec: string
  } | null
  total_minted: string
  holders_count: number
  transfer_inscs: number
  last_updated_height: number
}

export interface BRC20Balance {
  tick: string
  address: string
  balance: string
}

export interface BRC20Stats {
  deployed_tickers: string[]
  total_count: number
  total_holders: number
}

export interface L2Action {
  type: string
  desc: string
}

export interface L2ActionsResp {
  total: number
  actions: L2Action[]
}

// BRC-20 24h Rankings (演示)
//
// 数据源: 成交流水过去 24h + BRC20 状态机 (holders/mint progress, 演示).
export interface BRC20RankingRow {
  ticker: string
  last_price_sats: number
  first_price_sats: number
  change_pct_bps_24h: number  // 如 +5.26% = 526
  volume_24h_sats: number
  trades_24h: number
  // 合并 BRC-20 状态机维度 (可选, state 空就没)
  holders?: number
  total_minted?: string
  max_supply?: string
  mint_progress_bps?: number  // 如 4.76% = 476
}

export interface BRC20RankingsResp {
  period: string
  limit: number
  rankings: BRC20RankingRow[]
  count: number
}

export interface SweepEstimateReq {
  role: 'client' | 'server'
  commit_value: number
  fee_rate: number
  csv_delay?: number
}

export interface SweepEstimateResp {
  role: string
  estimated_vsize: number
  fee: number
  fee_rate: number
  commit_value: number
  output_sats: number
  viable: boolean
  warning?: string
  csv_delay?: number
  note?: string
  next_step: string
}

// === helper ===

// [SAFETY-SCRUBBED] 纯 UI 展示版:BRC-20 deploy/mint/transfer 等是真实金融操作。
//   这里改成直接抛错,绝不发起任何真实请求,更不可能真发币/铸币/转账。
//   保留所有导出函数签名与类型,调用方(UI)自行 catch 兜底 mock/空数据。
async function sdkRequest<T>(_path: string, _init?: RequestInit): Promise<T> {
  void API_BASE
  throw new Error('[demo] brc20 api disabled: UI-only showcase, no real network requests')
}

// === 5 个 BRC-20 endpoint + 1 个 sweep + 1 个 actions ===

export const sdkBrc20 = {
  /** 发币 — 5 字符 tick 上限 + 总量校验,失败抛错 (演示). */
  async deploy(req: BRC20DeployReq): Promise<BRC20DeployResp> {
    return sdkRequest<BRC20DeployResp>('/demo-api/L2/brc20/deploy', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  /** 铸币 — 单次 mint 不超 MintLimit,失败抛错 (演示). */
  async mint(req: BRC20MintReq): Promise<BRC20MintResp> {
    return sdkRequest<BRC20MintResp>('/demo-api/L2/brc20/mint', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  /** 转账 — inscription id 防重花,失败抛错 (演示). */
  async transfer(req: BRC20TransferReq): Promise<BRC20TransferResp> {
    return sdkRequest<BRC20TransferResp>('/demo-api/L2/brc20/transfer', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  /** 查某 tick 状态(总供应 / holder 数). */
  async state(tick: string): Promise<BRC20State> {
    return sdkRequest<BRC20State>(`/demo-api/L2/brc20/state/${encodeURIComponent(tick)}`)
  },

  /** 查某地址某 tick 余额. */
  async balance(tick: string, address: string): Promise<BRC20Balance> {
    return sdkRequest<BRC20Balance>(
      `/demo-api/L2/brc20/balance/${encodeURIComponent(tick)}/${encodeURIComponent(address)}`
    )
  },

  /** 查全局 BRC-20 总览. */
  async stats(): Promise<BRC20Stats> {
    return sdkRequest<BRC20Stats>('/demo-api/L2/brc20/stats')
  },

  /**
   * BRC-20 24h 排行榜 (演示).
   *
   * 数据源:成交流水过去 24h, 按 sell_asset 分组聚合 volume + last_price,
   * 合并 BRC-20 状态机维度 (holders / mint progress).
   *
   * @param period - 当前只支持 '24h' (后续接 7d/30d).
   * @param limit - 默认 50, 最大 200.
   */
  async listRankings(period: string = '24h', limit: number = 50): Promise<BRC20RankingsResp> {
    const qs = `?period=${encodeURIComponent(period)}&limit=${limit}`
    return sdkRequest<BRC20RankingsResp>('/demo-api/L2/brc20/rankings' + qs)
  },
}

export const sdkSweep = {
  /** 估算 sweep tx fee + 输出,不签字 — 签名由系统离线完成 (演示). */
  async estimate(req: SweepEstimateReq): Promise<SweepEstimateResp> {
    return sdkRequest<SweepEstimateResp>('/demo-api/L2/sweep/estimate', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },
}

export const sdkActions = {
  /** 查 13 个 ActionType 完整列表(矿工抵押 / 通道开关仓 / 付款 / 合约调用). */
  async list(): Promise<L2ActionsResp> {
    return sdkRequest<L2ActionsResp>('/demo-api/L2/actions')
  },
}
