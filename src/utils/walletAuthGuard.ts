/**
 * walletAuthGuard — 「动钱操作授权拦截」统一护栏 (去中心化通道 Phase 1)
 *
 * 背景:
 *   demoWasm SDK (src/utils/channelSdk.ts) 封装了一批会真正动用户资金 / 触发链上交易 /
 *   要求私钥签名的「危险方法」: openChannel / splicingIn / splicingOut / deposit /
 *   withdraw / closeChannel / lockToChannel / unlockFromChannel / sendAssets ...
 *
 *   这些方法绝不能被代码「自动」调用 — 任何一次调用都意味着用户的钱要被移动。
 *   本护栏是一道强制前置闸门: stp.ts 里每个动钱方法在真正调 wasm 之前,都要先 await
 *   requireMoneyMoveAuthorization(...)。未获显式授权 → 直接抛 AuthorizationDeniedError,
 *   wasm 永远不会被调到。
 *
 * Phase 1 行为 (本阶段):
 *   - 护栏「就位但不触发」: 因为 Phase 1 根本不调任何动钱方法 (只调只读的
 *     getCurrentChannel / getAllChannels / getChannelStatus),所以这道闸门此刻不会被走到。
 *   - 默认授权器 = `denyAllAuthorizer`: 在没有 UI 显式注册授权回调之前,
 *     任何动钱请求一律拒绝 (fail-closed)。这保证「即便有人误接了调用点,也动不了钱」。
 *
 * Phase 2/3 接入方式 (后续):
 *   UI 层在启动时调 `setMoneyMoveAuthorizer(fn)` 注册一个真实的授权器,
 *   该 fn 负责弹「需用户显式授权」确认框 (展示操作类型 / 金额 / 目标地址 / 手续费),
 *   用户点「确认」才 resolve(true),点「取消」或超时 resolve(false)。
 *   绝不允许注册一个「自动返回 true」的授权器 (那等于自动签 = 红线)。
 *
 * 安全红线:
 *   - 本文件不接触私钥 / 助记词 / 密码,只做「是否允许这次动钱」的布尔决策。
 *   - 不落盘、不打印任何敏感信息 (request 里只有操作类型 / 金额 / 地址等公开信息)。
 */

/** 受护栏管控的动钱操作类型 (与 stp.ts 危险方法一一对应) */
export type MoneyMoveAction =
  | 'openChannel'
  | 'closeChannel'
  | 'splicingIn'
  | 'splicingOut'
  | 'deposit'
  | 'withdraw'
  | 'lockToChannel'
  | 'unlockFromChannel'
  | 'sendAssets'
  | 'sendAssets_Demo'

/**
 * 一次动钱授权请求的上下文。
 * 只携带「给用户看的」公开信息 (操作类型 + 摘要),绝不含私钥 / 助记词 / 密码。
 */
export interface MoneyMoveAuthRequest {
  /** 动钱操作类型 */
  action: MoneyMoveAction
  /** 给用户看的一句话摘要 (UI 弹窗标题用) */
  summary: string
  /** 可选: 金额 (sats 或资产数量,字符串以避免精度问题) */
  amount?: string
  /** 可选: 资产名 */
  assetName?: string
  /** 可选: 目标地址 / 通道点 */
  target?: string
  /** 可选: 手续费率 */
  feeRate?: number | string
}

/**
 * 授权器签名: 收到一次动钱请求,返回是否放行。
 * 返回 true = 用户已显式授权; false / reject = 拒绝 (护栏将抛错阻断)。
 */
export type MoneyMoveAuthorizer = (req: MoneyMoveAuthRequest) => Promise<boolean>

/** 授权被拒绝时抛出的专用错误 (调用方可据此区分「用户取消」与「真实失败」)。 */
export class AuthorizationDeniedError extends Error {
  readonly action: MoneyMoveAction
  constructor(action: MoneyMoveAction, reason?: string) {
    super(reason || `动钱操作「${action}」未获用户授权,已被安全护栏拦截`)
    this.name = 'AuthorizationDeniedError'
    this.action = action
  }
}

/**
 * 默认授权器 = 全部拒绝 (fail-closed)。
 * 在 UI 显式 setMoneyMoveAuthorizer 注册真实授权器之前,任何动钱请求一律拒绝。
 * 这确保 Phase 1「护栏就位、绝不自动签」: 没有人为确认,钱就动不了。
 */
const denyAllAuthorizer: MoneyMoveAuthorizer = async (req) => {
  console.warn(
    `[auth-guard] 动钱操作「${req.action}」被默认护栏拒绝 (尚未注册授权 UI)。` +
      `Phase 1 不应走到这里 — 本阶段只做只读通道查询。`,
  )
  return false
}

/** 当前生效的授权器。模块级单例,UI 启动时通过 setMoneyMoveAuthorizer 替换。 */
let currentAuthorizer: MoneyMoveAuthorizer = denyAllAuthorizer

/**
 * 注册真实的动钱授权器 (Phase 2/3 由 UI 层调用)。
 *
 * 传入的 fn 必须真正弹确认框、等用户点击,绝不允许「自动返回 true」。
 * 传 null 可恢复为「全部拒绝」的安全默认 (例如登出 / 锁钱包时)。
 */
export function setMoneyMoveAuthorizer(fn: MoneyMoveAuthorizer | null): void {
  currentAuthorizer = fn ?? denyAllAuthorizer
}

/**
 * 动钱前置闸门。stp.ts 每个危险方法在调 wasm 之前必须先 await 它。
 *
 * 流程:
 *   1. 把请求交给当前授权器 (默认 = 全拒)。
 *   2. 授权器返回 true → 静默放行 (函数正常 resolve)。
 *   3. 返回 false / 抛错 → 抛 AuthorizationDeniedError,调用方 (stp.ts 方法) 直接中断,
 *      wasm 的 open/splicing/deposit/withdraw/close 永远不会被调到。
 *
 * @throws {AuthorizationDeniedError} 未获授权时
 */
export async function requireMoneyMoveAuthorization(
  req: MoneyMoveAuthRequest,
): Promise<void> {
  let granted = false
  try {
    granted = await currentAuthorizer(req)
  } catch (e) {
    // 授权器内部异常 (例如 UI 报错) 一律视为「未授权」,fail-closed。
    console.warn('[auth-guard] 授权器异常,按未授权处理:', e)
    granted = false
  }
  if (!granted) {
    throw new AuthorizationDeniedError(req.action)
  }
}
