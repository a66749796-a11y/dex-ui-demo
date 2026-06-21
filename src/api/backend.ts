// 后端 API 薄客户端(演示)。
//
// 设计原则:
//   - 不替换现有 mock:isBackendEnabled() 永久为 false,调用方(stores)走内置 mock 数据。
//   - 本文件仅保留接口签名与类型结构,供下游引用编译通过;不发起任何真实请求。
//
// 对应后端接口(演示)。

// [SAFETY-SCRUBBED] 纯 UI 展示版:所有演示接口常量永久置空,并移除 env 读取。
//   isBackendEnabled / isWsEnabled / isIndexerEnabled 全部返回 false,
//   request() / dexIndexerGet / opiBrc20Get 在守卫处直接 throw,绝不发起任何真实请求。
//   这些常量仅作占位以保持下游引用编译通过(运行时永不取到真实地址)。
//   原 API_BASE 已随真实 fetch 链路一并删除(无任何引用)。
//   显式标注 : string,避免空字符串字面量被收窄成 never(下游 .includes 等仍需编译通过)。
const WS_URL: string = ''
// 区块浏览器 base URL — 置空。explorerTxUrl / explorerAddressUrl 在 base 为空时返回 null,
// UI 据此隐藏"查看链上"按钮。
const EXPLORER_BASE: string = ''
// 索引器 / OPI base — 置空,纯 UI 展示版不连任何真实索引器。
const INDEXER_BASE: string = ''

// 演示: 后端接口开关占位。
export function isBackendEnabled(): boolean {
  // [SAFETY-LOCKED] 本仓库为纯 UI 展示版,已永久锁定为 mock-only:
  //   返回 false ⇒ request() 直接抛错,绝不发起任何真实后端请求;
  //   同时各 store 自动回落到内置 mock 数据(见各 store 的 useMock 分支)。
  // 不要改回 true —— 那会让这个前端重新具备连真交易所后端的能力。
  return false
}

export function isWsEnabled(): boolean {
  // [SAFETY-LOCKED] 纯 UI 展示版,WebSocket 实时推送永久关闭,不连任何真实行情源。
  return false
}

export interface BackendPair {
  id: number
  symbol: string
  base_asset: string
  quote_asset: string
  enabled: boolean
}

export interface BackendDepthLevel {
  price: string
  amount: string
}

export interface BackendDepth {
  bids: BackendDepthLevel[]
  asks: BackendDepthLevel[]
}

export interface BackendBalance {
  asset: string
  protocol: string
  amount: string
  available: string
  locked: string
}

export interface BackendBalancesResp {
  address: string
  source: 'indexer' | 'mock' | 'disabled'
  balances: BackendBalance[]
}

export interface BackendTrade {
  id: number
  price: string
  amount: string
  side?: 'buy' | 'sell'
  txid?: string
  created_at: string
}

export interface BackendKline {
  time: number    // 起始 ms
  open: string
  high: string
  low: string
  close: string
  volume: string
}

export interface BackendTransfer {
  id: string
  direction: 'in' | 'out'
  asset: string
  amount: string
  fee: string
  status: 'preparing' | 'pending' | 'completed' | 'failed'
  broadcast_txid?: string
  /**
   * 演示字段: 示意地址占位。纯 UI 展示版仅作占位,不涉及真实充值/提现流程。
   */
  funding_address?: string
  /**
   * 演示字段: 示意 ID 占位。仅供占位展示,无真实含义。
   */
  channel_id?: string
  /**
   * 演示字段: 示意模板占位。仅用于占位展示,不触发任何真实操作。
   */
  to_local_script?: string
  csv_delay?: number
  commit_psbt_template?: string
  created_at: string
  updated_at: string
}

export interface PlaceOrderReq {
  address: string
  pair: string
  side: 'buy' | 'sell'
  price: string
  amount: string
  psbt_base64: string
  utxo_outpoint: string
  expires_at?: string
}

export interface PlaceOrderResp {
  id: number
  uuid: string
  status: string
  filled: string
  created_at: string
}

// ===== 演示交易路径 =====
// 演示用占位接口, 不对接任何真实模块。

export interface AmmSwapReq {
  contract_url: string         // e.g. "contract:amm:abc123"
  dir: 'x->y' | 'y->x'
  in: number                    // 输入资产 sat 数量
  pubkey_hex: string           // 33-byte 压缩 pubkey, hex (从 wallet account.compressedPublicKey)
  sig_hex?: string             // 演示: 可空
}

export interface AmmState {
  reserveX: number
  reserveY: number
  feeBps: number
  totalShares?: number
  sharesByAddr?: Record<string, number>
  nameX?: string
  nameY?: string
}

export interface AmmSwapResp {
  contractUrl: string
  dir: 'x->y' | 'y->x'
  in: number
  out: number                  // 演示: 返回的成交输出
  proposalHash: string         // 演示哈希 (hex, 64 chars)
  newState?: AmmState | null   // 后端 best-effort 拉的池子新储备, 失败为 null
  executedAt: string           // RFC3339
}

export interface SwapFillReq {
  contract_url: string
  buy_in: number
  pubkey_hex: string
  sig_hex?: string
}

export interface SwapState {
  sellAsset?: string
  buyAsset?: string
  sellAmount: number
  buyAmount: number
  sellRemaining: number
  buyAccumulated: number
  filledBy?: Record<string, number>
}

export interface SwapFillResp {
  contractUrl: string
  buyIn: number
  sellOut: number
  proposalHash: string
  newState?: SwapState | null
  executedAt: string
}

// 后端接口(演示)— 返回 { contract_url, status, state },state 为模板特定 JSON。
export interface ContractStateResp {
  contract_url: string
  status: string                // "running" | "pending" | "rejected" | "closed"
  state: AmmState | SwapState | Record<string, unknown> | null
}

// ===== 演示订单簿 =====
// 演示: Maker 挂限价单,合约 URL 即订单 ID;Taker 通过 placeSwapFill 吃单。
// 订单簿来自 listOrderBookMatch。纯演示占位,不涉及任何真实撮合/结算流程。

export interface LimitOrderMatchReq {
  side: 'sell' | 'buy'        // sell = 我卖 sellAsset; buy = 我买 sellAsset (前端可双向语义,后端归一)
  sell_asset: string          // 卖出的资产 (演示)
  buy_asset: string           // 买入的资产 (演示)
  sell_amount: number         // sat units
  buy_amount: number          // sat units
  end_block?: number          // 0/省略 = 永不过期; 否则按演示高度自动取消
  pubkey_hex: string          // 33-byte 压缩 pubkey
  sig_hex?: string            // 演示: 可空
}

export interface LimitOrderMatchResp {
  contractUrl: string         // 订单 ID
  side: 'sell' | 'buy'
  sellAsset: string
  buyAsset: string
  sellAmount: number
  buyAmount: number
  endBlock?: number
  proposalHash: string        // 演示哈希 (hex)
  deployedAt: string          // RFC3339
}

// 演示: 异步确认形态。下单后立刻返回
// {pending_id, status:"pending", subscribe_topic},
// 随后通过 WS 推送 order_confirmed / order_failed 示意事件.
export interface LimitOrderMatchPendingResp {
  pending_id: string
  status: 'pending'
  subscribe_topic: string
  side?: 'sell' | 'buy'
  sellAsset?: string
  buyAsset?: string
  sellAmount?: number
  buyAmount?: number
  endBlock?: number
}

export type LimitOrderMatchApiResp = LimitOrderMatchResp | LimitOrderMatchPendingResp

export function isLimitOrderMatchPending(resp: LimitOrderMatchApiResp): resp is LimitOrderMatchPendingResp {
  return (
    typeof (resp as any)?.pending_id === 'string' &&
    (resp as any).status === 'pending' &&
    typeof (resp as any)?.subscribe_topic === 'string'
  )
}

export interface OrderConfirmedWsData {
  pending_id?: string
  contractUrl?: string
  proposalHash?: string
  side?: 'sell' | 'buy'
  sellAsset?: string
  buyAsset?: string
  sellAmount?: number
  buyAmount?: number
  endBlock?: number
  deployedAt?: string
}

export interface OrderFailedWsData {
  pending_id?: string
  error?: string
  message?: string
}

export interface SwapOrderSummary {
  contractUrl: string
  maker?: string
  sellAsset: string
  buyAsset: string
  sellAmount: number
  buyAmount: number
  sellRemaining: number
  buyAccumulated: number
  status?: 'open' | 'closed' | 'expired'
  deployTime?: number
}

export interface OrderBookMatchResp {
  pair: string                // 排序后的 pair key, 例如 "rune-x:sat"
  total: number
  orders: SwapOrderSummary[]
}

// ===== 三步原子交换 (prepare → sign → submit) =====

export interface PrepareOrderReq {
  address: string
  pair: string
  side: 'buy' | 'sell'
  price: string
  amount: string
}

export interface PrepareOrderResp {
  order_id: string           // 临时订单 ID (prepare 阶段)
  psbt_base64: string        // 未签名 PSBT (买家需签的部分)
  sign_indices: number[]     // 买家需要签名的 input 索引列表
  utxo_outpoints: string[]   // 锁定的 UTXO outpoints
  fee_sats: number           // 预估矿工费
  expires_at: string         // PSBT 过期时间
  details: {
    seller_address?: string
    inscription_id?: string
    inscription_sats: number
    seller_price_sats: number
    platform_fee_sats: number
  }
}

export interface SubmitOrderReq {
  order_id: string           // prepare 阶段返回的 order_id
  psbt_base64: string        // 已签名的 PSBT
}

export interface SubmitOrderResp {
  uuid: string
  txid: string               // 广播后的交易 ID
  status: 'broadcasting' | 'confirmed' | 'failed'
}

export interface ApiError {
  error: string
  message: string
}

// [SAFETY-SCRUBBED] 原超时 / 重试常量与 withTimeout(AbortSignal) helper 仅服务于真实
//   fetch 链路,真实 I/O 删除后一并移除,避免 noUnusedLocals 报错。

// 导出供 api/auth.ts 复用同一签名 (保持调用方编译; 运行时无条件抛 [DEMO] 错误).
export async function request<T>(_path: string, _init?: RequestInit): Promise<T> {
  // [SAFETY-LOCKED] 纯 UI 展示版:真实网络请求已彻底移除。
  //   isBackendEnabled() 永久为 false,本函数无条件抛错;真实 fetch / 重试 / auth
  //   header 注入逻辑已删除,代码体不存在。UI 各 store 自动回落到内置 mock 数据。
  throw new Error('[DEMO] backend request disabled: this is a UI-only showcase, no real network requests')
}

// 把前端的 "dex-btc" 形式转换成后端的 "DEMO/BTC"。
// 修复: pairId 历史 deprecated 但保留签名兼容 caller, 加 _ 前缀消 unused 警告.
export function symbolToBackend(_pairId: string, base: string, quote: string): string {
  return `${base}/${quote}`
}

// 把后端返回的 "DEMO/BTC" 转成 URL 路径段 "DEMO-BTC"。
function symbolToPath(sym: string): string {
  return sym.replace('/', '-')
}

// BackendTicker 24h 行情快照 (演示数据结构).
export interface BackendTicker {
  symbol: string
  base_asset: string
  quote_asset: string
  last_price: string
  change_24h: string
  volume_24h: string
}

export const api = {
  // 后端返回数组直接(无 wrapper). 历史上 TS 类型写错为 { pairs }, 这里改正以实际行为对齐.
  listPairs(): Promise<BackendPair[]> {
    return request('/demo-api/markets/pairs')
  },

  // 后端返 { source, tickers: BackendTicker[] } (套壳); 历史前端误当裸数组用,
  // store 的 Array.isArray(r) 判为 false -> 列表被置空. 这里解壳取 tickers.
  // 兼容旧格式: 万一后端返裸数组, 直接返回 (Array.isArray 兜底).
  async listTickers(): Promise<BackendTicker[]> {
    const res = await request<BackendTicker[] | { source?: string; tickers?: BackendTicker[] }>(
      '/demo-api/markets/tickers',
    )
    if (Array.isArray(res)) return res
    return res?.tickers ?? []
  },

  getDepth(symbol: string, limit = 20): Promise<BackendDepth> {
    return request(`/demo-api/markets/${symbolToPath(symbol)}/depth?limit=${limit}`)
  },

  getRecentTrades(symbol: string, limit = 50): Promise<{ trades: BackendTrade[] }> {
    return request(`/demo-api/markets/${symbolToPath(symbol)}/trades?limit=${limit}`)
  },

  // : 加 endTime (Unix ms) 用于 loadMoreHistory 加载更早 K 线.
  // 后端不支持时会忽略此参数 (无副作用), 与 limit 配合滚动分页.
  getKlines(symbol: string, interval = '1m', limit = 30, endTime?: number): Promise<{ interval: string; klines: BackendKline[] }> {
    let url = `/demo-api/markets/${symbolToPath(symbol)}/klines?interval=${encodeURIComponent(interval)}&limit=${limit}`
    if (endTime !== undefined) url += `&endTime=${endTime}`
    return request(url)
  },

  placeOrder(req: PlaceOrderReq): Promise<PlaceOrderResp> {
    return request('/demo-api/orders', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  // 演示: 准备订单
  prepareOrder(req: PrepareOrderReq): Promise<PrepareOrderResp> {
    return request('/demo-api/orders/prepare', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  // 演示: 提交订单
  submitOrder(req: SubmitOrderReq): Promise<SubmitOrderResp> {
    return request('/demo-api/orders/submit', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  // ===== 演示交易路径 =====
  // 演示撮合占位。

  // 后端接口(演示)— 池子 swap.
  placeAmmSwap(req: AmmSwapReq): Promise<AmmSwapResp> {
    return request('/demo-api/orders/amm-swap', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  // 后端接口(演示)— 订单 fill.
  placeSwapFill(req: SwapFillReq): Promise<SwapFillResp> {
    return request('/demo-api/orders/swap-fill', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  // 后端接口(演示)— 合约实时状态. 公开.
  getContractState(contractUrl: string): Promise<ContractStateResp> {
    return request(`/demo-api/markets/contracts/${encodeURIComponent(contractUrl)}/state`)
  },

  // 后端接口(演示)— 合约 URL 列表. 公开.
  listContracts(): Promise<{ source: 'backend' | 'disabled'; contract_urls: string[] }> {
    return request('/demo-api/markets/contracts')
  },

  // 后端接口(演示)— Maker 挂限价单.
  // 后端可能返回 pending 形态 (LimitOrderMatchPendingResp);当前前端走同步返回类型。
  placeLimitOrderMatch(req: LimitOrderMatchReq): Promise<LimitOrderMatchResp> {
    return request('/demo-api/orders/limit-通道', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  // 后端接口(演示)— 返回符合过滤条件的订单列表 (演示订单簿). 公开 read.
  // 默认 status="open". 不带 sell/buy 返回所有挂单.
  listOrderBookMatch(filter: {
    sell?: string
    buy?: string
    maker?: string
    status?: 'open' | 'closed' | 'expired' | ''
    limit?: number
    offset?: number
  } = {}): Promise<OrderBookMatchResp> {
    // [SAFETY-SCRUBBED] 纯 UI 展示版:演示订单簿读口永久返空。
    //   真实调用体已删除,不再向任何后端发起请求;filter 参数消未用告警。
    void filter
    return Promise.resolve({ orders: [], total: 0 } as unknown as OrderBookMatchResp)
  },

  getOrder(uuid: string): Promise<BackendOrder> {
    return request(`/demo-api/orders/${encodeURIComponent(uuid)}`)
  },

  // 单订单成交流水. 后端返回数组直接.
  listOrderTrades(uuid: string): Promise<BackendTrade[]> {
    return request(`/demo-api/orders/${encodeURIComponent(uuid)}/trades`)
  },

  cancelOrder(uuid: string, address: string): Promise<{ ok: boolean }> {
    // 修复 (Bug 377): uuid encodeURIComponent 防 attacker 注入 / 让 path 漂逸 (其他
    //   `/demo-api/orders/${uuid}/trades` 等路径都已正确 escape, 此处遗漏).
    return request(`/demo-api/orders/${encodeURIComponent(uuid)}`, {
      method: 'DELETE',
      body: JSON.stringify({ address }),
    })
  },

  // 演示: 撤单占位。row.uuid 是 contractUrl (e.g. "contract:abc123...")。
  // 纯 UI 展示版,不涉及真实撤单/结算流程。
  cancelLimitMatch(contractUrl: string, pubkeyHex?: string, sigHex?: string): Promise<{
    contractUrl: string; status: string; cancelledAt: string
  }> {
    return request(`/demo-api/orders/limit-通道/${encodeURIComponent(contractUrl)}`, {
      method: 'DELETE',
      body: JSON.stringify({
        pubkey_hex: pubkeyHex || '',
        sig_hex: sigHex || '',
      }),
    })
  },

  // auth: 钱包签名登录
  authChallenge(address: string): Promise<{ nonce: string; expires_at: string; message: string }> {
    return request('/demo-api/auth/challenge', {
      method: 'POST',
      body: JSON.stringify({ address }),
    })
  },
  authVerify(address: string, nonce: string, signature: string): Promise<{ token: string; address: string; expires_at: string }> {
    return request('/demo-api/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ address, nonce, signature }),
    })
  },

  // 演示: 充值/提现占位。
  // direction:in 时 pubkey 选填 (66 hex compressed secp256k1)。
  // 纯 UI 展示版,不涉及真实充值/提现流程。
  placeTransfer(req: {
    address: string;
    direction: 'in' | 'out';
    asset?: string;
    amount: string;
    pubkey?: string;
  }): Promise<BackendTransfer> {
    if (req?.pubkey !== undefined) {
      if (typeof req.pubkey !== 'string' || !/^[0-9a-fA-F]{66}$/.test(req.pubkey)) {
        throw new Error('pubkey must be 66-char hex (33B compressed secp256k1)')
      }
    }
    return request('/demo-api/transfers', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },
  listTransfers(address: string): Promise<{ address: string; transfers: BackendTransfer[] }> {
    return request(`/demo-api/users/${encodeURIComponent(address)}/transfers`)
  },

  // [DEMO] 充值/提现/通道相关后端接口已移除(纯 UI 展示版不含任何通道/L2 结算逻辑)。


  getBalances(address: string): Promise<BackendBalancesResp> {
    return request(`/demo-api/balances/${encodeURIComponent(address)}`)
  },

  listOrdersByAddress(address: string, status: 'all' | 'open' | 'filled' | 'cancelled' = 'all', limit = 50)
    : Promise<{ address: string; source: 'db' | 'disabled'; orders: BackendOrder[] }> {
    const qs = `?status=${encodeURIComponent(status)}&limit=${limit}`
    return request(`/demo-api/users/${encodeURIComponent(address)}/orders${qs}`)
  },

  listUtxos(address: string): Promise<BackendUtxosResp> {
    return request(`/demo-api/utxos/${encodeURIComponent(address)}`)
  },

  // ===== BRC-20 读路径 (演示数据源, 仅作占位) =====
  // 演示索引器返回 BRC20 余额汇总; 备选数据源仅在需要 inscription 级详情时静默降级使用.
  async brc20TransferableByAddress(address: string): Promise<{ items: BRC20TransferableItem[] }> {
    // 备选数据源提供 inscription 级 transferable 列表 (BRC20 send step2 需要 outpoint).
    // 演示索引器暂不返回此粒度, 仍走备选; 不可用时返空.
    try {
      const r = await opiBrc20Get<{
        unused_txes?: Array<{ inscription_id?: string; tick?: string; ticker?: string; amount?: string; outpoint?: string; genesis_height?: number; block_height?: number }>
      }>('/get_valid_tx_notes_of_wallet', { address })
      return {
        items: (r?.unused_txes ?? []).map(t => ({
          inscription_id: t.inscription_id ?? '',
          ticker: ((t.tick ?? t.ticker) ?? '').toUpperCase(),
          amount: t.amount ?? '0',
          outpoint: t.outpoint ?? '',
          created_height: Number(t.genesis_height ?? t.block_height ?? 0),
        })),
      }
    } catch { return { items: [] } }
  },
  async brc20TransferableByAddressTicker(address: string, ticker: string): Promise<{ items: BRC20TransferableItem[] }> {
    try {
      const r = await opiBrc20Get<{
        unused_txes?: Array<{ inscription_id?: string; tick?: string; ticker?: string; amount?: string; outpoint?: string; genesis_height?: number; block_height?: number }>
      }>('/get_valid_tx_notes_of_ticker', { address, ticker })
      return {
        items: (r?.unused_txes ?? []).map(t => ({
          inscription_id: t.inscription_id ?? '',
          ticker: ((t.tick ?? t.ticker) ?? ticker).toUpperCase(),
          amount: t.amount ?? '0',
          outpoint: t.outpoint ?? '',
          created_height: Number(t.genesis_height ?? t.block_height ?? 0),
        })),
      }
    } catch { return { items: [] } }
  },
  async brc20Balance(address: string, ticker: string): Promise<BRC20Balance> {
    // [SAFETY-SCRUBBED] 纯 UI 展示版:不连任何真实索引器。
    //   直接返回零余额占位,保留导出签名与返回结构。UI 走内置 mock 数据。
    void INDEXER_BASE
    return { address, ticker, available: '0', transferable: '0', total: '0' }
  },

  // @deprecated BRC-20 写路径已迁到本地钱包 (private key 不出 worker).
  //   调 walletService.inscribeBrc20Transfer({ ticker, amount, feeRate? }) 走 commit/reveal 两段广播.
  //   保留 stub 让 importing 不破坏, 任何调用直接抛错 (零生产调用方 — Brc20SendPage 已切到 walletService).
  brc20InscribeTransfer(_address: string, _ticker: string, _amount: string): Promise<{
    inscription_id: string; outpoint: string; ticker: string; amount: string; address: string
  }> {
    return Promise.reject(new Error(
      'api.brc20InscribeTransfer 已废弃: 改用 walletService.inscribeBrc20Transfer (本地 PSBT 链路)',
    ))
  },

  // @deprecated 同上, 调用 walletService.sendInscription 走本地 P2TR 转账.
  brc20Send(_from: string, _to: string, _inscriptionId: string): Promise<{
    txid: string; inscription_id: string; from: string; to: string; ticker: string; amount: string
  }> {
    return Promise.reject(new Error(
      'api.brc20Send 已废弃: 改用 walletService.sendInscription (本地 PSBT 链路)',
    ))
  },

  // ===== BRC-20 聚合端点 (演示索引器, 仅作占位) =====
  // 演示索引器与备选数据源互补: 备选提供 balance/transferable/holders 示意数据;
  // 演示索引器提供 deploy/status/history 等聚合接口.
  // 索引器没有数据的 ticker 会返 code=-1, .catch 兜底成空数据.
  brc20Deploy(ticker: string): Promise<BRC20DeployInfo> {
    return dexIndexerGet<DexTickerStatus>(`/tick/info/${encodeURIComponent(ticker)}`)
      .then(t => mapTickerStatusToDeploy(t, ticker))
      .catch(() => emptyBrc20Deploy(ticker))
  },

  // 部署列表 (按 progress / volume / minted_at 排序). 用于 Mint 页热门推荐.
  brc20DeployList(opts?: { sort?: 'progress' | 'volume' | 'new'; limit?: number; offset?: number }): Promise<{
    items: BRC20DeployInfo[]
    total: number
  }> {
    const params: Record<string, string> = {
      start: String(opts?.offset ?? 0),
      limit: String(opts?.limit ?? 50),
    }
    return dexIndexerGet<DexTickerStatusListData>('/tick/status', params)
      .then(d => ({
        items: (d?.detail ?? []).map(t => mapTickerStatusToDeploy(t, t.ticker)),
        total: d?.total ?? 0,
      }))
      .catch(() => ({ items: [], total: 0 }))
  },

  // 地板价 + 24h 变化 + 量 (演示数据).
  // 演示数据源提供 floor_price_sats / price_change_24h / btc_volume_24h 示意数据;
  // 未启用时退回零值占位 (与原行为一致).
  async brc20MarketStat(ticker: string): Promise<BRC20MarketStat> {
    try {
      const si = await import('../services/selfIndexerApi')
      if (si.isSelfIndexerEnabled()) {
        const tk = await si.getIndexerToken(ticker, 'okx')
        if (tk) {
          const floor = tk.floor_price_sats ?? 0
          // 演示数据源给的 price_change_24h 是百分比 (e.g. 5.23 表示 +5.23%);
          // BRC20MarketStat.change_24h 语义是 -1~1 小数, 调用方 ×100 才显示百分比.
          const change = tk.price_change_24h != null ? tk.price_change_24h / 100 : 0
          const vol24 = tk.btc_volume_24h != null ? tk.btc_volume_24h.toString() : '0'
          // 24h 前地板价实现: floor / (1+change) — 仅用于 UI 折线起点参考, 不影响主数据.
          const floor24h = change !== -1 ? Math.round(floor / (1 + change)) : floor
          // listing_count 演示: 数据源返该 ticker 当前在售列表数 (用 length 估; 失败 → 0).
          let listingCount = 0
          try {
            const rows = await si.getIndexerBrc20Listings({ ticker, limit: 200, marketplace: 'okx' })
            listingCount = rows.length
          } catch { /* 数据源偶发空返 */ }
          return {
            ticker,
            floor_price_sats: floor,
            floor_price_24h_sats: floor24h,
            change_24h: change,
            volume_24h_btc: vol24,
            volume_7d_btc: '0',  // 演示数据源不返 7d
            listing_count: listingCount,
            total_volume_btc: tk.btc_volume_total != null ? tk.btc_volume_total.toString() : undefined,
          }
        }
      }
    } catch (e) {
      console.warn('[brc20MarketStat] selfIndexer fail:', e)
    }
    // 演示数据源未启用 / 拉取失败: 返 0 占位 (UI 显 '-' 即可).
    return {
      ticker,
      floor_price_sats: 0,
      floor_price_24h_sats: 0,
      change_24h: 0,
      volume_24h_btc: '0',
      volume_7d_btc: '0',
      listing_count: 0,
    }
  },

  // 持有人 Top N. 用于详情页持有人榜 (演示索引器).
  // 数据源已按 total_balance 倒序返回; pct 用 totalMinted 做分母.
  async brc20Holders(ticker: string, limit: number = 10): Promise<{ items: BRC20HolderEntry[]; total_holders: number }> {
    try {
      const [holders, info] = await Promise.all([
        dexIndexerGet<DexHoldersData>(
          `/tick/holders/${encodeURIComponent(ticker)}`,
          { start: '0', limit: String(Math.max(limit, 1)) },
        ),
        dexIndexerGet<DexTickerStatus>(`/tick/info/${encodeURIComponent(ticker)}`).catch(() => null as DexTickerStatus | null),
      ])
      const detail = holders?.detail ?? []
      // totalMinted (流通供应) 优先, 否则用 holdersList 求和
      let totalSupply = 0n
      if (info?.totalMinted != null && info.totalMinted > 0) {
        totalSupply = BigInt(info.totalMinted)
      } else {
        try {
          totalSupply = detail.reduce((acc, h) => acc + BigInt(h.total_balance ?? 0), 0n)
        } catch { /* ignore */ }
      }
      return {
        items: detail.map((h, i): BRC20HolderEntry => {
          const amt = String(h.total_balance ?? '0')
          let pct = 0
          try {
            if (totalSupply > 0n) {
              // 取 6 位精度: amt * 1e8 / total / 1e6 = pct (0~100)
              pct = Number((BigInt(amt) * 100_000_000n) / totalSupply) / 1_000_000
            }
          } catch { /* ignore */ }
          return {
            rank: i + 1,
            address: h.wallet ?? '',
            amount: amt,
            pct,
          }
        }),
        total_holders: holders?.total ?? detail.length,
      }
    } catch {
      return { items: [], total_holders: 0 }
    }
  },

  // 历史活动 (mint / transfer / list / sale). 用于详情页活动 Tab.
  // 演示索引器仅含 mint, sale/list 为示意撮合层数据.
  brc20Activity(ticker: string, limit: number = 50): Promise<{ items: BRC20ActivityEntry[] }> {
    return dexIndexerGet<DexMintHistoryData>(
      `/tick/history/${encodeURIComponent(ticker)}`,
      { start: '0', limit: String(limit) },
    )
      .then(d => ({
        items: (d?.detail?.items ?? []).map(mapMintHistoryItemToActivity),
      }))
      .catch(() => ({ items: [] }))
  },

  // 用户某个 ticker 的 mint 历史 (commit/reveal txid 跟踪). 用于 Pending 同步.
  brc20MintHistory(address: string, ticker?: string): Promise<{ items: BRC20MintHistoryEntry[] }> {
    // 演示索引器不支持 wallet 全部 ticker 聚合, 必须指定 ticker 走 /address/history/:addr/:ticker
    if (!ticker) return Promise.resolve({ items: [] })
    return dexIndexerGet<DexMintHistoryData>(
      `/address/history/${encodeURIComponent(address)}/${encodeURIComponent(ticker)}`,
      { start: '0', limit: '50' },
    )
      .then(d => ({
        items: (d?.detail?.items ?? []).map(mapMintHistoryItemToMintEntry),
      }))
      .catch(() => ({ items: [] }))
  },

  // ===== Inscribe 端点 (commit + reveal 钱包侧, 索引器只构造 envelope) =====
  // 索引器只返回 inscription envelope (BRC-20 JSON 内容 + recommended fee), 钱包构造 commit/reveal PSBT.
  // 演示: 仅占位, envelope 构造逻辑未实现.
  buildBrc20MintEnvelope(_opts: {
    ticker: string
    amount: string
    feeRate: number
    recipientAddress: string
  }): Promise<BRC20MintEnvelope> {
    return Promise.reject(new Error('[DEMO] BRC-20 Mint 未实现: UI 展示版不构造 inscription envelope'))
  },
}

// ===== BRC-20 类型 (与索引器 /brc20/* 输出对齐) =====
export interface BRC20TransferableItem {
  inscription_id: string
  ticker: string
  amount: string
  outpoint: string
  created_height: number
}
export interface BRC20Balance {
  address: string
  ticker: string
  available: string
  transferable: string
  total: string
}

// 部署信息 (deploy 操作 + 累计统计)
export interface BRC20DeployInfo {
  ticker: string
  /** 总量 (string, 避免大数精度) */
  max_supply: string
  /** 已铸数量 */
  minted: string
  /** 单次铸造上限 */
  limit_per_mint: string
  /** 部署区块高度 */
  deploy_height: number
  /** 部署 inscription_id */
  deploy_inscription_id: string
  /** 部署者地址 */
  deployer: string
  /** 部署时间戳 (秒) */
  deploy_timestamp: number
  /** 当前持有人总数 */
  holders: number
  /** 是否完成铸造 */
  completed: boolean
  /** 完成铸造时间戳 (秒, 可选) */
  completed_timestamp?: number
}

// 市场统计 (地板价/24h 量/变化)
export interface BRC20MarketStat {
  ticker: string
  /** 地板价 (sats / 枚) */
  floor_price_sats: number
  /** 24h 之前的地板价 */
  floor_price_24h_sats: number
  /** 24h 变化率 (-1 ~ 1) */
  change_24h: number
  /** 24h 成交量 (BTC) */
  volume_24h_btc: string
  /** 7d 成交量 (BTC) */
  volume_7d_btc: string
  /** 在售挂单数 */
  listing_count: number
  /** 历史最高价 (sats) */
  ath_sats?: number
  /** 历史成交量 (BTC) */
  total_volume_btc?: string
}

// 持有人榜单条目
export interface BRC20HolderEntry {
  rank: number
  address: string
  amount: string
  /** 占总供应比例 (%) */
  pct: number
}

// 活动事件 (mint / transfer / list / sale)
export interface BRC20ActivityEntry {
  type: 'mint' | 'transfer' | 'list' | 'sale' | 'cancel'
  inscription_id?: string
  ticker: string
  amount: string
  /** 仅 transfer/sale */
  from?: string
  to?: string
  /** 仅 sale: 总价 sats */
  total_sats?: number
  txid: string
  block_height?: number
  /** 时间戳 (秒) */
  timestamp: number
}

// 用户某 ticker mint 历史 (跟踪 pending)
export interface BRC20MintHistoryEntry {
  inscription_id?: string
  /** commit txid */
  commit_txid: string
  /** reveal txid (可能 pending) */
  reveal_txid?: string
  ticker: string
  amount: string
  status: 'pending_commit' | 'pending_reveal' | 'confirmed' | 'failed'
  fee_rate: number
  total_fee_sats: number
  timestamp: number
}

// 索引器返回的 inscription envelope (用于钱包构造 commit/reveal)
export interface BRC20MintEnvelope {
  /** Inscription envelope content (JSON 序列化) */
  content: string
  /** Content type, 通常 'application/json' */
  content_type: string
  /** 推荐费率 (sat/vB) */
  recommended_fee_rate: number
  /** 估算的总成本 (commit + reveal vB * feeRate + 546 sats inscription dust) */
  estimated_cost_sats: number
  /** 索引器分配的 ephemeral commit address (P2TR taproot, witness 含 inscription envelope) */
  commit_address: string
  /** Commit address 的 internal pubkey (taproot script-spend) */
  commit_pubkey: string
  /** 客户端不要使用的内部追踪 ID */
  envelope_id?: string
}

export function isIndexerEnabled(): boolean {
  // [SAFETY-SCRUBBED] 纯 UI 展示版:索引器永久禁用,
  //   dexIndexerGet / opiBrc20Get 直接抛错,调用方 .catch 兜底返回空数据,
  //   绝不向任何真实索引器发起请求。
  return false
}

// ===== 索引器内部类型 (演示数据结构) =====
interface DexTickerStatus {
  id?: number
  ticker: string
  startBlock?: number
  endBlock?: number
  totalMinted?: number
  limit?: number
  n?: number
  selfmint?: number
  max?: number
  deployHeight?: number
  mintTimes?: number
  holdersCount?: number
}

interface DexTickerStatusListData {
  start?: number
  total?: number
  height?: number
  detail?: DexTickerStatus[]
}

interface DexMintHistoryItem {
  mintaddress?: string
  holderaddress?: string
  balance?: number
  inscriptionId?: string
  inscriptionNumber?: number
}

// /tick/holders/:ticker → { detail: [{ wallet, total_balance }] }
interface DexHolderItem {
  wallet?: string
  total_balance?: number | string
}

interface DexHoldersData {
  start?: number
  total?: number
  detail?: DexHolderItem[]
}

interface DexMintHistoryData {
  start?: number
  total?: number
  detail?: {
    type?: string
    ticker?: string
    total?: number
    start?: number
    limit?: number
    items?: DexMintHistoryItem[]
  }
}

// ===== mapper: 演示索引器 schema → 前端业务 schema =====
function mapTickerStatusToDeploy(t: DexTickerStatus, fallbackTicker: string): BRC20DeployInfo {
  const ticker = t.ticker || fallbackTicker
  const max = String(t.max ?? 0)
  const minted = String(t.totalMinted ?? 0)
  let completed = false
  try { completed = BigInt(minted) >= BigInt(max) && BigInt(max) > 0n } catch { /* ignore */ }
  return {
    ticker,
    max_supply: max,
    minted,
    limit_per_mint: String(t.limit ?? 0),
    deploy_height: t.deployHeight ?? 0,
    deploy_inscription_id: '', // 演示索引器 TickerStatus 不提供, 需要单独 /tick/info 拿 inscription
    deployer: '',
    deploy_timestamp: 0,
    holders: t.holdersCount ?? 0,
    completed,
  }
}

function emptyBrc20Deploy(ticker: string): BRC20DeployInfo {
  return {
    ticker,
    max_supply: '0',
    minted: '0',
    limit_per_mint: '0',
    deploy_height: 0,
    deploy_inscription_id: '',
    deployer: '',
    deploy_timestamp: 0,
    holders: 0,
    completed: false,
  }
}

/** inscriptionId 形如 `<txid>i<index>`, 提取 txid */
function txidFromInscriptionId(insId: string | undefined): string {
  if (!insId) return ''
  const idx = insId.lastIndexOf('i')
  return idx > 0 ? insId.slice(0, idx) : insId
}

function mapMintHistoryItemToActivity(it: DexMintHistoryItem): BRC20ActivityEntry {
  return {
    type: 'mint',
    inscription_id: it.inscriptionId,
    ticker: '', // 演示索引器 item 不带 ticker, 调用方知道上下文
    amount: String(it.balance ?? 0),
    to: it.holderaddress,
    from: it.mintaddress,
    txid: txidFromInscriptionId(it.inscriptionId),
    timestamp: 0, // 演示索引器 MintHistoryItem 不带时间戳
  }
}

function mapMintHistoryItemToMintEntry(it: DexMintHistoryItem): BRC20MintHistoryEntry {
  return {
    inscription_id: it.inscriptionId,
    commit_txid: txidFromInscriptionId(it.inscriptionId),
    ticker: '',
    amount: String(it.balance ?? 0),
    status: 'confirmed',
    fee_rate: 0,
    total_fee_sats: 0,
    timestamp: 0,
  }
}

/**
 * 演示索引器 API helper (占位).
 * Envelope 格式: { code: number, msg: string, data: T|null }
 *   - code === 0  ✓ 成功
 *   - code === -1 ✗ "can't find ticker xxx" 等业务错误 (返空给 UI)
 * 调用方用 .catch 兜底空返回, 让 UI 显示"暂无数据"而非崩溃.
 */
async function dexIndexerGet<T>(_idxPath: string, _params?: Record<string, string>): Promise<T> {
  // [SAFETY-SCRUBBED] 纯 UI 展示版:不连任何真实索引器。真实 fetch 与端点拼接
  //   已删除,无条件抛错;调用方均用 .catch 兜底返回空数据,UI 显示"暂无数据"。
  throw new Error('[DEMO] indexer disabled: UI-only showcase, no real indexer requests')
}

/**
 * BRC-20 演示数据源 helper (占位).
 * envelope 格式: { error: string|null, result: T|null }
 * 解包 result, envelope 错误 throw 出去 (调用方用 .catch 兜底).
 */
async function opiBrc20Get<T>(_opiPath: string, _params?: Record<string, string>): Promise<T> {
  // [SAFETY-SCRUBBED] 纯 UI 展示版:不连任何真实 OPI 服务。真实 fetch、端点拼接与重试
  //   逻辑已删除,无条件抛错;调用方均用 .catch 兜底返回空数据。
  throw new Error('[DEMO] OPI indexer disabled: UI-only showcase, no real indexer requests')
}

// indexerRequest (老 /brc20/* 直连 helper) 已全部替换:
//   - 读路径走 opiBrc20Get 或 dexIndexerGet (演示索引器)
//   - 写路径暂 reject "功能开发中", 等后端实现 BRC-20 写

// 后端 UTXO 返回结构 — 给前端 PSBT 构造器
export interface BackendUtxoAsset {
  ticker: string
  protocol: string
  amount: string
}

export interface BackendUtxo {
  txid: string
  vout: number
  sats: number
  confirmations: number
  script_hex: string
  assets?: BackendUtxoAsset[]
}

export interface BackendUtxosResp {
  address: string
  source: 'indexer' | 'mock' | 'disabled'
  utxos: BackendUtxo[]
}

// 后端订单 (PSBT 字段服务端 json:"-" 不返回)
export interface BackendOrder {
  id: string                  // uuid
  pair?: string               // "DEMO/BTC", join 自 pairs.symbol
  side: 'buy' | 'sell'
  type: 'limit' | 'market'
  price: string
  amount: string
  filled: string
  status: 'open' | 'partial' | 'filled' | 'cancelled' | 'expired' | 'failed'
  utxo_outpoint?: string
  expires_at?: string
  cancelled_at?: string
  filled_at?: string
  broadcast_txid?: string
  error_message?: string
  created_at: string
  updated_at: string
}

// WebSocket 帮助:subscribe/unsubscribe 基于 topic 字符串(演示)。
// 纯 UI 展示版,WebSocket 永久关闭,不连任何真实行情源。
export function buildWsUrl(): string | null {
  if (!isWsEnabled()) return null
  // 演示: 若本地存在 token 则附加为查询参数(占位逻辑)。
  try {
    const token = (typeof localStorage !== 'undefined') ? localStorage.getItem('sdk_token') : null
    if (token && WS_URL) {
      const sep = WS_URL.includes('?') ? '&' : '?'
      return WS_URL + sep + 'token=' + encodeURIComponent(token)
    }
  } catch {}
  return WS_URL
}

export function depthTopic(symbol: string): string {
  return `market.depth.${symbol}`
}

export function tradesTopic(symbol: string): string {
  return `market.trades.${symbol}`
}

// ===== 区块浏览器 helpers =====
//
// 给 UI "查看链上" 按钮生成 URL. 没 txid 时返 null, 调用方据此隐藏按钮.
//
// 默认指向公共区块浏览器, 自定义 esplora (/explorer/*) 时
// 设置 VITE_EXPLORER_BASE=/explorer 即可.

// 修复 (Bug 374): EXPLORER_BASE / 输入参数协议+格式校验, 防部署错误配置 /
//   attacker 注入 javascript: 协议让点击 link 执行 JS.
function isSafeExplorerBase(b: string): boolean {
  if (!b) return false
  // 允许 https://, http:// 或者相对路径 (/explorer 代理).
  return /^https?:\/\/[^\s<>"'`]+$/i.test(b) || /^\/[^\s<>"'`]*$/.test(b)
}

export function explorerTxUrl(txid: string | undefined | null): string | null {
  if (!txid || typeof txid !== 'string' || !/^[a-fA-F0-9]{64}$/.test(txid)) return null
  if (!isSafeExplorerBase(EXPLORER_BASE)) return null
  return `${EXPLORER_BASE}/tx/${encodeURIComponent(txid)}`
}

export function explorerAddressUrl(addr: string | undefined | null): string | null {
  if (!addr || typeof addr !== 'string' || !/^[a-zA-Z0-9]{14,100}$/.test(addr)) return null
  if (!isSafeExplorerBase(EXPLORER_BASE)) return null
  return `${EXPLORER_BASE}/address/${encodeURIComponent(addr)}`
}

export function explorerInscriptionUrl(insId: string | undefined | null): string | null {
  if (!insId || typeof insId !== 'string' || !/^[a-fA-F0-9]{64}i\d{1,4}$/.test(insId)) return null
  // [SAFETY-SCRUBBED] 纯 UI 展示版不连真实 inscription 浏览器,返回 null(UI 隐藏链接)。
  return null
}
