// community.ts — 社区 / 空投 / banner 演示接口
//
// 接口 (演示):
//   GET  /demo-api/community              — Overview  社区概览
//   GET  /demo-api/community/pool         — Pool      资金池
//   GET  /demo-api/community/airdrop/list — AirdropList 空投列表 (可加 ?status= 过滤)
//   POST /demo-api/community/airdrop/apply— AirdropApply 申请空投
//   GET  /demo-api/banner                 — Banner    首页 banner

// DAO 演示动作
import {
  signPsbtBase64,
  finalizeAndExtract,
  broadcastRawHex,
  getAddress,
} from '../wallet/local/walletService'

// [SAFETY-SCRUBBED] 纯 UI 展示版:社区/DAO/空投/捐赠等端点原本用 raw fetch(同源相对路径)
//   绕过 backend 的 isBackendEnabled() 锁直连真实后端(含返回待签 PSBT 的金融动作)。
//   这里改成直接抛错,绝不发起任何真实请求,调用方(UI)自行 catch 兜底。保留导出签名。
const API = '' // [SAFETY-SCRUBBED] 占位,不再用于真实请求

async function jget<T>(_url: string): Promise<T> {
  void API
  throw new Error('[demo] community api disabled: UI-only showcase, no real network requests')
}

async function jpost<T>(_url: string, _body: any): Promise<T> {
  void API
  throw new Error('[demo] community api disabled: UI-only showcase, no real network requests')
}

// ===== 类型 (跟后端社区/DAO 模块字段对齐) =====

export interface CommunityOverview {
  members_active: number
  donations_total: number
  donations_sat_total: number
  airdrops_pending: number
  validators: string
  protocol: string
  submit_endpoints: Record<string, string>
  updated_at: number
}

export interface CommunityPool {
  pool_balance_sat: number
  recent_donations: any[]
  contract_url: string
  how_to_donate: string
  validators: string[]
  approve_threshold: string
  updated_at: number
}

export interface AirdropApplyReq {
  applicant_uid: string
  applicant_addr: string
  proposed_sat: number
  reason: string
}

export interface AirdropApplyResp {
  ok: boolean
  airdrop_id: number
  status: string
  need_approve: string
  applied_at: number
  next_step: string
}

export interface AirdropListResp {
  airdrops: any[]
  total: number
  filter: string
}

export interface BannerItem {
  id: number
  title: string
  subtitle: string
  image: string
  link: string
}

export interface BannerResp {
  banners: BannerItem[]
  updated_at: number
}

// ===== endpoint 封装 (演示) =====

/** GET /demo-api/community — 社区概览 */
export const communityOverview = () =>
  jget<CommunityOverview>('/demo-api/community')

/** GET /demo-api/community/pool — 资金池 */
export const communityPool = () =>
  jget<CommunityPool>('/demo-api/community/pool')

/** GET /demo-api/community/airdrop/list — 空投列表 (status 选填: pending/approved/rejected) */
export const airdropList = (status?: string) => {
  const qs = status ? `?status=${encodeURIComponent(status)}` : ''
  return jget<AirdropListResp>('/demo-api/community/airdrop/list' + qs)
}

/** POST /demo-api/community/airdrop/apply — 申请空投 (reason ≤ 280 字符) */
export const airdropApply = (req: AirdropApplyReq) =>
  jpost<AirdropApplyResp>('/demo-api/community/airdrop/apply', req)

/** GET /demo-api/banner — 首页 banner */
export const banner = () =>
  jget<BannerResp>('/demo-api/banner')

// ===================================================================
// DAO 演示动作�� 注册成员 / 捐赠资金 / 验证审核
//   演示: community/register|donate|validate 返 PSBT hex.
//   前端走本地钱包 (walletService, 本地 keystore worker) 签 + 广播,
//   PSBT 签名只走 window.dex / 本地 keystore.
//
// 接口契约 (演示):
//   请求 body: { contractUrl, address, amount?, asset?, memo?, params? }
//             contractUrl + address 必填
//   响应:     { ok, family, action, psbt, txId?, note, next_step }
//             psbt 为待签 PSBT hex (接口签名 psbtHex string)
// ===================================================================

/** 社区合约族动作请求 (演示) */
export interface CommunityActionReq {
  contractUrl: string
  address: string
  amount?: number
  asset?: string
  memo?: string
  params?: Record<string, any>
}

/** 社区合约族动作响应 (演示) */
export interface CommunityActionResp {
  ok: boolean
  family: string
  action: string
  psbt?: string        // 待签 PSBT (hex)
  txId?: string
  note?: string
  next_step?: string
}

/** 社区资金池默认合约 url (来自 GET /community/pool contract_url) */
export const COMMUNITY_POOL_CONTRACT = 'dao:dex:community_pool:v1'

/** POST /demo-api/community/register — 注册成员 (演示, 返 PSBT) */
export const communityRegister = (req: CommunityActionReq) =>
  jpost<CommunityActionResp>('/demo-api/community/register', req)

/** POST /demo-api/community/donate — 捐赠资金 (演示, 返 PSBT) */
export const communityDonate = (req: CommunityActionReq) =>
  jpost<CommunityActionResp>('/demo-api/community/donate', req)

/** POST /demo-api/community/validate — 验证审核 (admin, 演示) */
export const communityValidate = (req: CommunityActionReq) =>
  jpost<CommunityActionResp>('/demo-api/community/validate', req)

// ---- hex / base64 互转 (后端给 PSBT hex, walletService 吃 base64) ----
function psbtHexToBase64(hex: string): string {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex
  const bytes = new Uint8Array(clean.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.substr(i * 2, 2), 16)
  }
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

/**
 * 本地钱包签 PSBT + 广播 — 只走本地 keystore worker.
 * 复用 walletProxy 推荐三步:
 *   signPsbtBase64(b64, false) → finalizeAndExtract(b64) → broadcastRawHex(hex)
 * @param psbtHex 后端返回的待签 PSBT (hex)
 * @returns 广播后的 txid
 */
export async function signAndBroadcastPsbt(psbtHex: string): Promise<string> {
  const psbtBase64 = psbtHexToBase64(psbtHex)
  // 1. 本地钱包签 (autoFinalized=false, 留给 finalizeAndExtract 统一收尾)
  const signedBase64 = await signPsbtBase64(psbtBase64, false)
  // 2. finalize + extract raw tx
  const { rawHex } = await finalizeAndExtract(signedBase64)
  // 3. 走自家 mempool 广播
  return await broadcastRawHex(rawHex)
}

/** 拿当前解锁钱包地址 (填 action 请求的 address 字段) */
export function currentWalletAddress(): string {
  return getAddress()
}
