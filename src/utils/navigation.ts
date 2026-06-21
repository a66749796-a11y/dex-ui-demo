/**
 * 统一页面返回导航工具
 * 解决：白屏、返回路径不一致、返回层级错误等问题
 *
 * 核心原则：
 * - 交易相关子页面 → 统一返回到 /trade
 * - 其他子页面 → 使用 router.back()，若无可返回历史则跳转到父级或首页
 */

import type { Router, RouteLocationNormalized } from 'vue-router'

/** vue-router meta 字段类型扩展. 路由可通过 `meta: { navMode: 'wallet' }` 声明式指定所属模式, 优先于前缀表. */
declare module 'vue-router' {
  interface RouteMeta {
    /** 路由所属导航模式. 未声明时走 detectNavMode 前缀表推断 (向后兼容). */
    navMode?: 'dex' | 'wallet'
  }
}

// =====================================================================
// Tab 导航数据 (DEX / Wallet 两套 5 Tab)
// =====================================================================
// 单一真相源: App.vue 的 dexNavigation/walletNavigation 和 mainRouteNames 都从这里派生,
// 避免新增/重命名 Tab 时漏改多处.
// =====================================================================

export interface TabNavItem {
  /** route.name 用于精确高亮 / mainRouteNames 判断 */
  id: string
  /** 显示名 */
  label: string
  /** icon key (App.vue 的 SVG switch) */
  icon: 'home' | 'chart' | 'swap' | 'wallet' | 'user' | 'compass' | 'trending' | 'zap' | 'settings' | 'payment'
  /** 点击后跳转 route path */
  route: string
  /** 是否中间凸起 (只能有一个, 通常是核心动作 Tab) */
  center?: boolean
}

/** DEX 5 Tab (中间 trade 凸起) */
export const DEX_NAVIGATION: readonly TabNavItem[] = [
  { id: 'home',    label: '首页', icon: 'home',   route: '/' },
  { id: 'markets', label: '行情', icon: 'chart',  route: '/markets' },
  { id: 'trade',   label: '交易', icon: 'swap',   route: '/trade',   center: true },
  { id: 'assets',  label: '资产', icon: 'wallet', route: '/assets' },
  { id: 'me',      label: '我的', icon: 'user',   route: '/me' },
] as const

/** 主网钱包 5 Tab (中间 payment 凸起 — 2026-05-16 需求: 兑换功能移到币种详情页, 中间按钮换成 "支付") */
export const WALLET_NAVIGATION: readonly TabNavItem[] = [
  { id: 'btc-wallet',      label: '资产', icon: 'wallet',   route: '/wallet/btc' },
  { id: 'discover',        label: '发现', icon: 'compass',  route: '/discover' },
  { id: 'dex-l2-hub',     label: '支付', icon: 'payment',  route: '/dex-l2',         center: true },
  { id: 'defi',            label: 'DeFi', icon: 'zap',      route: '/defi' },
  { id: 'wallet-settings', label: '我的', icon: 'settings', route: '/wallet/settings' },
] as const

/** 所有主 Tab 的 route.name 集合 (用于 showBottomNav 判断). 自动派生, 无需手维护. */
export const MAIN_TAB_ROUTE_NAMES: ReadonlySet<string> = new Set(
  [...DEX_NAVIGATION, ...WALLET_NAVIGATION].map((n) => n.id)
)

// 子页面 → 父级路由映射（用于 history 为空时的降级跳转）
const parentRouteMap: Record<string, string> = {
  // 交易相关
  'trade-data': '/trade',
  'trade-overview': '/trade',
  'trade-trade': '/trade',
  'trade-depth-view': '/trade',
  'trade-detail-depth': '/trade',
  'trade-detail-orderbook': '/trade',
  'pair-intro': '/trade',
  'trade-more': '/trade',
  'filter-overlay': '/trade',

  // 资产相关 (DEX 域)
  'asset-detail': '/assets',
  'bill': '/assets',
  'deposit-detail': '/assets',
  // dex-transfer / transfer-in / transfer-out: wallet 域 ( 改 → /wallet/btc, 见下)

  // 订单/历史
  'orders': '/orders',
  'order-detail': '/orders',
  'order-detail-dynamic': '/orders',
  'help-orders': '/orders',
  'history': '/orders',
  'tx-hash-detail': '/history',

  // dex 域辅助页 → /me
  'announcement': '/me',
  'announcement-detail': '/me',
  'display-currency': '/me',
  'faq': '/me',
  'submit-feedback': '/me',
  'token-info': '/me',

  // : wallet 域子页 → wallet 父页 (避免刷新 back 跳到 DEX /me)
  'address-detail': '/address-book',
  'authorization-detail': '/permissions/current',
  'current-permissions': '/wallet/settings',
  'messages': '/wallet/btc',
  'mode-switch': '/wallet/settings',
  'network-status': '/wallet/settings',
  'risk-detail': '/risk-checker',
  'wallet-backup': '/wallet/management',
  'wallet-create': '/wallet/management',
  'wallet-import': '/wallet/management',
  'wallet-management': '/wallet/settings',
  'wallet-switch': '/wallet/management',
  'btc-wallet': '/wallet/btc',

  // 搜索
  'search': '/',

  // : wallet 域发送/接收/收发系列 fallback → /wallet/btc
  // (fromDex 场景已在页面层 backToDex helper 中优先处理 router.back)
  'send': '/wallet/btc',
  'receive': '/wallet/btc',
  'brc20-send': '/wallet/btc',
  'send-chain': '/wallet/btc',
  'send-nft': '/wallet/btc',
  'batch-send': '/wallet/btc',
  'dex-transfer': '/wallet/btc',
  'create-wallet': '/wallet/management',
  'import-key': '/wallet/management',
  'hardware-wallet': '/wallet/management',
  'unlock-wallet': '/wallet/btc',
  'networks': '/wallet/settings',
  'wallet-detail': '/wallet/management',

  // 主标签页
  'assets': '/',
  'home': '/',
  'markets': '/',
  'me': '/',
  'trade': '/',

  // 其他
  'edit-profile': '/me',
  'dapp': '/wallet/btc',           // wallet 域 (DApp 浏览器)
  'defi': '/wallet/btc',           // wallet 5 Tab
  'nft': '/wallet/btc',            // wallet 域 (NFT 持仓)
  'inscriptions': '/',             // dex 域 (旧路径列表页)
  'touch-demo': '/',

  // 补充缺失映射
  'price-alert': '/trade',
  'settings-main': '/wallet/settings',
  'reminder-settings': '/wallet/settings',
  'risk-alerts': '/risk-checker',
  'depth-settings': '/trade',
}

/**
 * Dev-only: 校验 parentRouteMap 的所有 key 都是 router 中实际存在的 route.name.
 * 在路由 rename / 删除时及时发现失效条目, 避免 safeBack 走兜底.
 *
 * 调用时机: App.vue onMounted, 仅 import.meta.env.DEV 下生效.
 *
 * @param router Vue Router 实例
 */
export function validateParentRouteMap(router: Router): void {
  const knownNames = new Set(
    router.getRoutes().map((r) => r.name).filter((n): n is string => typeof n === 'string')
  )
  const stale = Object.keys(parentRouteMap).filter((k) => !knownNames.has(k))
  if (stale.length > 0) {
    console.warn(
      `[navigation] parentRouteMap 含 ${stale.length} 条失效 key (路由已被 rename/删除):`,
      stale,
    )
  }
}

/**
 * 安全返回 - 防止白屏 ( 导航逻辑)
 *
 * 优先级:
 *   1. 优先 router.back() - 回到调用方页面 (含 query/state)
 *   2. 无历史时 fallback 到 parentRouteMap 中定义的父级路由
 *   3. 兜底回首页
 *
 * @param router Vue Router 实例
 * @param routeName 当前路由名 (用于无历史时的 fallback)
 * @returns true 表示已处理
 */
export function safeBack(router: Router, routeName?: string): boolean {
  // 优先 Vue Router 历史: 浏览器后退包含完整 query/state, 体验最好
  // history.length > 1 + history.state.back 都判断, 避免在 SSR/iframe 等极端环境误判
  const hasBack = (history.state?.back !== undefined && history.state?.back !== null)
                  || window.history.length > 1
  if (hasBack) {
    router.back()
    return true
  }

  // 无历史 (用户直接打开链接 / 刷新页面): 走父级映射, 防止白屏
  if (routeName) {
    const parent = parentRouteMap[routeName]
    if (parent) {
      router.push(parent)
      return true
    }
  }

  // 都找不到: 回首页
  router.push('/')
  return true
}

// =====================================================================
// 导航模式检测 (DEX vs Wallet 双子系统)
// =====================================================================
// 之前 App.vue 硬编码 walletPaths. 抽到这里方便维护 + 加准确度.
//
// 设计原则:
// - DEX 模式: 仅 5 个核心 tab (/, /markets, /trade, /assets, /me)
// - Wallet 模式: 所有跟钱包/转账/铭文/发现/DeFi 相关的子路径
// - 未匹配 (e.g. /search, /scan): 保持当前模式 (sessionStorage)
// =====================================================================

/** Wallet 子系统路径前缀. 任何子路径以此开头 → 切换到 Wallet 模式
 *
 * P23 重新分类 (演示规则):
 * - 移除 12 条假 wallet 前缀 (铭文市场 / 撮合订单 / 多市场聚合 等), 它们属于交易所
 * - 真 wallet 只保留 4 类: 持有 / 收发 / 生态 / 管理
 */
export const WALLET_PATH_PREFIXES = [
  // === 主网钱包 5 Tab 直达 ( 修复直链丢失模式) ===
  '/discover',        // /discover (主网钱包 Tab — 发现)
  '/defi',            // /defi (主网钱包 Tab — DeFi)

  // === 持有 + 收发 + 管理 (核心 wallet) ===
  '/wallet',          // /wallet/btc, /wallet/import, /wallet/backup, /wallet/management, ...
  '/transfer',        // /transfer/in, /transfer/out (跨链桥)
  '/sdk',           // /L2/transfer
  '/send',            // /send, /send/batch, /send/chain, /send/nft, /send/brc20
  '/receive',         // /receive
  '/scan',            // /scan (全屏扫码)
  '/messages',        // /messages (通知)
  '/address-book',    // /address-book (在 /wallet/* 下也覆盖, 但单独写更安全)
  '/address',         // /address/detail (地址详情, 通常从地址簿或收款页进入)
  '/authorization',   // /authorization/detail (DApp 授权详情, 钱包安全域)

  // === BTC 生态 (主网钱包专属能力) ===
  '/btc-eco',         // BTC 生态 Hub (将来作为"生态" Tab 主页)
  '/runes',
  '/atomicals',       // /atomicals Atomicals 协议 hub (AtomicalsHubPage)
  '/sat-tools',
  '/about/roadmap',
  '/btc-dapps',       // BTC DApp 中心
  '/lightning',       // 闪电网络
  '/staking',         // /staking/babylon Babylon 质押
  '/sat-hunter',      // 稀有 sat 扫描
  '/sat-protect',     // 稀有 sat 保护
  '/risk-checker',    // 假币 / dust attack 检测 (持仓风险)
  '/watch-only',      // 观察地址
  '/name-service',    // .sats / .bitmap 解析
  '/nft',             // NFT 持仓 (非市场)
  '/risk',            // /risk/detail, /risk/alerts (持仓风险扫描)
  '/permissions',     // /permissions/current (DApp 授权管理)
  '/deposit',         // /deposit/detail (充值详情)

  // === DApp 浏览器 (中频, 钱包内能力) ===
  '/dapp',            // /dapp/browser, /dapp/walletconnect

  // === wallet 5 Tab: /swap (兑换) ===
  // (第二轮误从 DEX_SUB 移除并设为 null, 导致 DEX deeplink 打开 /swap 时 TabBar 无高亮)
  // 实际入口仅 BtcWalletPage / DiscoverPage, DEX 域无入口, 应归 wallet.
  '/swap',
] as const

/** DEX 模式 5 大 Tab 路径 (精确匹配) */
export const DEX_TAB_PATHS = ['/', '/markets', '/trade', '/assets', '/me'] as const

/** 子路径细节路径 (DEX 子页), 仍属 DEX 模式
 *
 * P23 扩展: 加入从 wallet 移走的 12 条交易所路径 (铭文市场 / 撮合订单 / 多市场聚合 / 价格预警)
 */
export const DEX_SUB_PATH_PREFIXES = [
  // === DEX 主体 ===
  '/markets',         // /markets
  '/trade',           // /trade/:symbol, /trade/depth, ...
  '/assets',          // /assets, /asset/:id
  '/asset',           // /asset/:id
  // '/swap' 归 wallet (见 WALLET_PATH_PREFIXES, DEX 无入口)
  '/amm',             // /amm/:contractUrl
  '/orders',          // /orders (DEX 订单)
  '/orderbook-match', // /orderbook-match/:pair
  '/me',              // /me
  '/bill',            // /bill (账单)
  '/history',         // /history
  '/tx',              // /tx/:id

  // === 通用辅助页 (DEX) ===
  '/about',           // /about/dex
  '/help',            // /help/feedback, /help/orders
  '/faq',
  '/feedback',
  '/announcement',
  '/edit-profile',
  '/profile',         // /profile/edit (DEX Me 头像 → EditProfilePage)
  '/settings',

  // === 12 条假 wallet → 真 DEX (P23 新增) ===
  '/inscription',     // /inscription/single, /inscription/mint, /inscription/market, /inscription/ranking, /inscription/list, /inscription/create, /inscription/send
  '/inscriptions',    // 列表页 (旧路径)
  '/onchain-brc20',   // /onchain-brc20/:tick BRC-20 ticker 详情
  '/stamp',           // /stamp/:stamp Stamp 详情
  '/src20',           // /src20/:tick SRC-20 详情
  '/marketplace',     // /marketplace/magic-eden Magic Eden 集成
  '/listings',        // /listings 多市场聚合
  '/market-compare',  // /market-compare 多市场比价
  '/my-listings',     // /my-listings (我的挂单, 交易所)
  '/favorites',       // /favorites (收藏的市场集合)
  '/price-alerts',    // /price-alerts 价格预警
  '/price-alert',     // /price-alert 单条预警
  '/mint',            // /mint/brc20 BRC-20 铸造
  '/brc20',           // /brc20/inscribe-transfer BRC-20 铭刻
  '/order',           // /order/:id, /order/nostr/:id (P2P 挂单详情)

  // === NFT 市场 (DEX) ===
  '/ordinals',        // /ordinals NFT 市场入口 (OrdinalsNftMarketPage)
  '/stamps',          // /stamps Stamps 市场 (StampsMarketPage)
  '/token',           // /token/info Token 详情 (DEX 行情可点)
  '/pair',            // /pair/intro 交易对介绍
  '/pair-intro',      // /pair-intro (旧路径兼容)
  '/depth',           // /depth/settings 深度图设置
  '/filter',          // /filter/overlay 筛选 overlay
] as const

export type NavMode = 'dex' | 'wallet'

// =====================================================================
// sessionStorage 安全包装 (Safari 隐私模式 / Capacitor / quota 异常防御)
// =====================================================================
const NAV_MODE_KEY = 'nav-mode'

/** 安全读 nav-mode. 异常时返回 null (调用方需用 || 'dex' 兜底). */
export function safeReadNavMode(): NavMode | null {
  try {
    const v = sessionStorage.getItem(NAV_MODE_KEY)
    return v === 'dex' || v === 'wallet' ? v : null
  } catch {
    return null
  }
}

/** 安全写 nav-mode. 异常时静默 (Safari 隐私模式可能 throw). */
export function safeWriteNavMode(mode: NavMode): void {
  try {
    sessionStorage.setItem(NAV_MODE_KEY, mode)
  } catch {
    /* private browsing / quota exceeded / SSR — 静默 */
  }
}

// =====================================================================
// : keepNavMode 跨路由标志 (一次性, 消费即清零)
// =====================================================================
// 问题: gotoWallet({ keepNavMode: true }) 希望 nav-mode 保持当前值,
//        但 App.vue 的 watch(route.path) 会用 detectNavMode 覆盖. 
// 方案: gotoWallet 设置一次性标志 → watcher 消费后跳过 auto-detect, 
//        只同步 sessionStorage 与当前 navMode 对齐.
// =====================================================================
let _skipNextModeDetect = false
let _skipTimerId: ReturnType<typeof setTimeout> | null = null

/** 标记"下一次路由变化跳过 nav-mode 自动推断" (gotoWallet/gotoDex 内部用).
 *
 * 超时兜底: 若 200ms 内未被消费 (e.g. router.push 被 guard 阻止 / navigation 失败),
 * 自动清零, 避免残留 flag 影响下一次真实路由变化. */
export function markSkipNextModeDetect(): void {
  _skipNextModeDetect = true
  if (_skipTimerId !== null) clearTimeout(_skipTimerId)
  _skipTimerId = setTimeout(() => {
    _skipNextModeDetect = false
    _skipTimerId = null
  }, 200)
}

/** 一次性消费该标志. watcher 每次路由变化调用一次. */
export function consumeSkipModeDetect(): boolean {
  if (_skipNextModeDetect) {
    _skipNextModeDetect = false
    if (_skipTimerId !== null) {
      clearTimeout(_skipTimerId)
      _skipTimerId = null
    }
    return true
  }
  return false
}

/**
 * 从 wallet 域 back 到 DEX 域 (用于 fromDex query 标记的 wallet 页, 例如
 * /receive?from=dex, /send?from=dex, /L2/transfer?from=dex, /transfer/in?from=dex).
 *
 * 逻辑:
 *   1. 设 sessionStorage nav-mode=dex (确保 TabBar 切回 DEX)
 *   2. 优先 router.back() 回原 dex 来源页 (含 query/state)
 *   3. 无历史时 push fallbackPath (默认 /assets)
 *
 * @param router Vue Router 实例
 * @param fallbackPath 无历史时跳哪 (默认 /assets)
 */
export function backToDex(router: Router, fallbackPath = '/assets'): void {
  safeWriteNavMode('dex')
  if (window.history.state?.back) {
    router.back()
  } else {
    router.push(fallbackPath)
  }
}

/**
 * 根据当前路由 / 路径推断应当显示的导航模式.
 *
 * 算法 (优先级从高到低):
 * 1. `route.meta.navMode` 声明式指定 (推荐新路由使用) → 直接返回
 * 2. 精确命中 DEX 5 Tab → 'dex'
 * 3. 命中 wallet 前缀 → 'wallet'
 * 4. 命中 DEX 子前缀 → 'dex'
 * 5. 都没有 → null (保留当前模式, 让调用方决定)
 *
 * @param input 当前路径字符串 或 RouteLocationNormalized 对象.
 *              传 route 对象可使用 meta.navMode 声明式规则 (优先级最高).
 * @returns 'dex' | 'wallet' | null
 */
export function detectNavMode(input: string | RouteLocationNormalized): NavMode | null {
  // 1. route.meta.navMode 优先 (声明式, 绕过前缀表)
  if (typeof input !== 'string') {
    const metaMode = input.meta?.navMode
    if (metaMode === 'dex' || metaMode === 'wallet') return metaMode
  }
  const path = typeof input === 'string' ? input : input.path

  // 2. 精确命中 DEX 5 Tab
  if ((DEX_TAB_PATHS as readonly string[]).includes(path)) return 'dex'

  // 3. 命中 wallet 前缀
  for (const p of WALLET_PATH_PREFIXES) {
    if (path === p || path.startsWith(p + '/')) return 'wallet'
  }

  // 4. 命中 DEX 子前缀
  for (const p of DEX_SUB_PATH_PREFIXES) {
    if (path === p || path.startsWith(p + '/')) return 'dex'
  }

  return null
}

/**
 * 显式从主网钱包跳交易所页面 (P23 v3 边界严格).
 *
 * 用户在 wallet 模式下点了一个交易所入口 (e.g. 铭文市场 / 铸造):
 *   1. sessionStorage 立即标记 nav-mode=dex (避免底部 nav 闪烁)
 *   2. 弹 toast "已切换到交易所" (用户感知模式切换)
 *   3. router.push 跳转
 *
 * 注意: detectNavMode 在 watch route.path 时也会自动 detect 切回 dex,
 *       但显式 helper 提前更新避免视觉闪烁 + 给用户明确提示.
 *
 * @param router Vue Router 实例
 * @param path 目标路径 (必须是 dex 模式路径, 例如 /inscription/market)
 * @param showToast 是否显示提示 toast (默认 true)
 */
export function gotoDex(router: Router, path: string, showToast = true): void {
  safeWriteNavMode('dex')
  if (showToast) {
    // 异步 import 避免循环依赖
    import('../stores/useToastStore').then((m) => {
      m.toast.info('已切换到交易所')
    }).catch(() => { /* 静默 */ })
  }
  router.push(path)
}

// =====================================================================
// gotoWallet: 从 DEX 或其他模式跳到 wallet 域页面 (与 gotoDex 对称)
// =====================================================================
// 用途: DEX 首页 / MePage / AssetsPage / AssetDetailPage 等触发
//       "发送 / 接收 / 一键发提" 等钱包动作时, 无损传递上下文.
//
// 解决 3 个问题:
//   1. 模式污染: keepNavMode=true 时不切 sessionStorage, 底部 nav 不抖
//   2. 上下文丢失: from/ticker 通过 query 带到目标页, 目标页读 route.query
//   3. 返回失控: 目标页可据 from=dex 显式返回 /assets 等 DEX 页
// =====================================================================

export interface GotoWalletOptions {
  /** 来源标记, 让目标页能判断回到哪里 (默认 'dex'). */
  from?: 'dex' | 'mainnet'
  /** 预选资产符号 (例如 'BTC' / 'ORDI'). */
  ticker?: string
  /** 额外 query 参数透传 (例如 dir=in 预选一键发提方向). */
  extraQuery?: Record<string, string | number | undefined>
  /** 是否显示 "已打开..." toast (默认 false, 从 DEX 内部动作不提示, 避免打扰). */
  showToast?: boolean
  /** true = 不切 sessionStorage nav-mode, 保持当前模式 (推荐 DEX 内部动作开启). */
  keepNavMode?: boolean
}

/**
 * 显式从 DEX 或其他模式跳转到 wallet 域页面, 与 gotoDex 对称.
 *
 * 典型用法:
 * ```ts
 * // DEX AssetsPage 点"充值" (一键发提进阶路径)
 * gotoWallet(router, '/receive', { from: 'dex', ticker: 'ORDI', keepNavMode: true })
 *
 * // DEX 一键发提深链
 * gotoWallet(router, '/L2/transfer', {
 *   from: 'dex',
 *   keepNavMode: true,
 *   extraQuery: { dir: 'in' }
 * })
 * ```
 *
 * @param router Vue Router 实例
 * @param path 目标路径 (必须是 wallet 模式路径, e.g. /send, /receive, /L2/transfer)
 * @param options 来源 / 资产 / 保留模式 等
 */
export function gotoWallet(
  router: Router,
  path: string,
  options: GotoWalletOptions = {},
): void {
  if (!options.keepNavMode) {
    safeWriteNavMode('wallet')
  } else {
    //  fix: keepNavMode=true 时标记下一次路由变化跳过 detectNavMode,
    // 否则 App.vue watcher 会用 path 推断覆盖当前 nav-mode.
    markSkipNextModeDetect()
  }
  if (options.showToast) {
    import('../stores/useToastStore').then((m) => {
      m.toast.info(options.from === 'dex' ? '已打开钱包动作' : '已切换到主网钱包')
    }).catch(() => { /* 静默 */ })
  }
  const qs = new URLSearchParams()
  if (options.from) qs.set('from', options.from)
  if (options.ticker) qs.set('ticker', options.ticker)
  if (options.extraQuery) {
    for (const [k, v] of Object.entries(options.extraQuery)) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v))
    }
  }
  const fullPath = qs.toString() ? `${path}?${qs.toString()}` : path
  router.push(fullPath)
}
