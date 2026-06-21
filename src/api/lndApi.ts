// lndApi.ts — LN / 合约族 / LP 全套 endpoint (演示)
// 演示接口, 不发起真实请求

// [SAFETY-SCRUBBED] 纯 UI 展示版:LN / AMM-LP / 合约族 / splicing / broadcast 等
//   全部走 jget/jpost 这两个底座。原实现用 raw fetch(同源相对路径)绕过 backend
//   的 isBackendEnabled() 锁直连真实后端——这里改成直接抛错,绝不发起任何真实请求。
//   保留所有导出函数签名,调用方(UI)自行 catch 兜底 mock/空数据。
const API = ''  // [SAFETY-SCRUBBED] 占位,不再用于真实请求

async function jget<T>(_url: string): Promise<T> {
  void API
  throw new Error('[demo] lnd api disabled: UI-only showcase, no real network requests')
}

async function jpost<T>(_url: string, _body: any): Promise<T> {
  void API
  throw new Error('[demo] lnd api disabled: UI-only showcase, no real network requests')
}

// ===== LN 模块审计 =====
export const lndManifest        = () => jget<any>('/demo-api/lightning/manifest')
export const lndStats           = () => jget<any>('/demo-api/lightning/lnd/stats')
export const lndFeatureBits     = () => jget<any>('/demo-api/lightning/lnd/feature/bits')
export const lndDecodeInvoice   = (invoice: string, network = 'mainnet') =>
  jpost<any>('/demo-api/lightning/lnd/invoice/decode-strict', { invoice, network })

// ===== Watchtower ( 9911 端口) =====
export const watchtowerStatus   = () => jget<any>('/demo-api/lightning/watchtower/status')

// ===== Wallet seed (P37 aezeed) =====
export const seedGenerate       = (password?: string) =>
  jpost<{mnemonic: string[]; birthday_unix: number; note: string}>('/demo-api/wallet/seed/generate', { password: password || '' })
export const seedVerify         = (mnemonic: string[], password?: string) =>
  jpost<{valid: boolean; birthday_unix?: number; error?: string}>('/demo-api/wallet/seed/verify', { mnemonic, password: password || '' })

// ===== AMM LP (P48 5 endpoint) =====
export const ammAddLiq    = (p: {contractUrl: string; address: string; amount: number; assetA?: string; assetB?: string}) =>
  jpost<any>('/demo-api/amm/addliq', p)
export const ammRemoveLiq = (p: {contractUrl: string; address: string; amount: number}) =>
  jpost<any>('/demo-api/amm/removeliq', p)
export const ammStake     = (p: {contractUrl: string; address: string; amount: number}) =>
  jpost<any>('/demo-api/amm/stake', p)
export const ammUnstake   = (p: {contractUrl: string; address: string; amount: number}) =>
  jpost<any>('/demo-api/amm/unstake', p)
export const ammProfit    = (p: {contractUrl: string; address: string}) =>
  jpost<any>('/demo-api/amm/profit', p)

// ===== 4 大合约族 (P49 14 endpoint) =====
export const launchpoolAction = (action: 'register'|'stake'|'unstake'|'reward'|'refund', p: any) =>
  jpost<any>('/demo-api/launchpool/' + action, p)
export const daoAction        = (action: 'donate'|'airdrop'|'validate'|'bind'|'profit', p: any) =>
  jpost<any>('/demo-api/dao/' + action, p)
export const recycleAction    = (action: 'recycle'|'reward', p: any) =>
  jpost<any>('/demo-api/recycle/' + action, p)
export const vaultAction      = (action: 'deposit'|'withdraw', p: any) =>
  jpost<any>('/demo-api/vault/' + action, p)

// ===== Runtime metrics () =====
export const runtimeMetrics   = () => jget<any>('/demo-api/metrics/runtime')

// ===== 修补的 4 个 () =====
export const l2TxBroadcast    = (txHex: string) => jpost<any>('/demo-api/dex-l2/tx/broadcast', { txHex })
export const lnNodesRankings  = () => jget<any>('/demo-api/lightning/nodes/rankings')
export const lnStatsLatest    = () => jget<any>('/demo-api/lightning/statistics/latest')
export const marketsAnchors   = () => jget<any>('/demo-api/markets/anchors')

// ===== 12 个业务 endpoint (演示) =====
export const htlcStats          = () => jget<any>('/demo-api/htlc/stats')
export const findRoute          = (dest: string, amount: number) =>
  jget<any>('/demo-api/payments/find-route?dest=' + encodeURIComponent(dest) + '&amount=' + amount)
export const graphStats         = () => jget<any>('/demo-api/payments/graph/stats')
export const marketKlines       = (symbol: string, interval = '1h') =>
  jget<any>('/demo-api/markets/' + encodeURIComponent(symbol) + '/klines?interval=' + interval)
export const feesRecommended    = () => jget<any>('/demo-api/fees/recommended')
export const fraudProofInfo     = () => jget<any>('/demo-api/fraud-proof/challenge-info')
export const watchtowerStats    = () => jget<any>('/demo-api/watchtower/stats')
export const multisigNodes    = () => jget<any>('/demo-api/multisig/nodes')
export const sweepEstimate      = (address: string, feeRate = 50) =>
  jget<any>('/demo-api/sweep/estimate/' + encodeURIComponent(address) + '?fee_rate=' + feeRate)
export const splicingInBatch    = (body: any) =>
  jpost<any>('/demo-api/channels/splicing-in-batch', body)
export const channelPersistList = () => jget<any>('/demo-api/channels/persist/list')
export const matchMatchHistory  = () => jget<any>('/demo-api/markets/match-history')

// ===== LN 子系统 5 个 stats endpoint (演示) =====
// 注: watchtowerStatus 已在上方定义 (line 31), 不再重复定义.
//     htlcStats 打 /demo-api/htlc/stats; lnHtlcStats 打 /demo-api/lightning/htlc/stats.
export const lnHtlcStats          = () => jget<any>('/demo-api/lightning/htlc/stats')
export const lnChainNotifierStats = () => jget<any>('/demo-api/lightning/chain-notifier/stats')
export const lnWtClientStats      = () => jget<any>('/demo-api/lightning/wtclient/stats')
export const lnRebroadcasterStats = () => jget<any>('/demo-api/lightning/rebroadcaster/stats')
// watchtowerStatus 打 /demo-api/lightning/watchtower/status (line 31 已定义, 复用)

// ===== LN RPC method invoke 3 个 endpoint (演示) =====
// 演示: lnd-rpc method invoke (26 个核心 method) + 控制台.
//   - GET  /demo-api/lnd-rpc/methods/business      — 核心 method catalog
//   - GET  /demo-api/lnd-rpc/method/{name}/invoke  — 简单 GET (无 body)
//   - POST /demo-api/lnd-rpc/method/{name}/invoke  — 带 body invoke
export const lndRpcMethodsBusiness = () => jget<any>('/demo-api/lnd-rpc/methods/business')
export const lndRpcInvokeGet       = (name: string) =>
  jget<any>('/demo-api/lnd-rpc/method/' + encodeURIComponent(name) + '/invoke')
export const lndRpcInvokePost      = (name: string, body: any) =>
  jpost<any>('/demo-api/lnd-rpc/method/' + encodeURIComponent(name) + '/invoke', body)
