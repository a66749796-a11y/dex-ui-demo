import { createRouter, createWebHistory } from "vue-router";
import { safeReadNavMode } from "../utils/navigation";
import { dexl2Routes } from "./dexl2.routes";

// ===== 全部页面: 懒加载 (按需拆 chunk, main bundle 缩到最小) =====
// 低带宽下, 首屏 5 个 eager 页让 main bundle 涨到 3.3MB,
// 加载需 60s+. 改全部 lazy 后, 浏览器只需先下 main shell (~200KB) 就能挂 app,
// 然后并行下载首页 chunk + vendor + ...
const p = (name: string) => () => import(`../pages/${name}.vue`);

const HomePage = p("HomePage");
const MarketsPage = p("MarketsPage");
const TradePage = p("TradePage");
const AssetsPage = p("AssetsPage");
const MePage = p("MePage");

const WalletSwitchPage = p("WalletSwitchPage");
const BtcWalletPage = p("BtcWalletPage");
const DexWalletPage = p("DexWalletPage");
const DexTransferPage = p("DexTransferPage");
const NetworkStatusPage = p("NetworkStatusPage");
const OrdersPage = p("OrdersPage");
const SearchOverlayPage = p("SearchOverlayPage");
const ReceivePage = p("ReceivePage");
// [SAFETY-NEUTERED] BuyCryptoPage(法币入金)已删除。
const SendPage = p("SendPage");
const PairIntroPage = p("PairIntroPage");
const FilterOverlayPage = p("FilterOverlayPage");
const OrderDetailPage = p("OrderDetailPage");
const DisplayCurrencyPage = p("DisplayCurrencyPage");
const WalletManagementPage = p("WalletManagementPage");
const CreateWalletPage = p("CreateWalletPage");
// 通用 UX: 币种管理页面 (替代老的 sheet/AddTokenPage 路径)
const WalletTokenManagePage = p("WalletTokenManagePage");
const WalletAddTokenPage = p("WalletAddTokenPage");
const WalletRecentlyRemovedPage = p("WalletRecentlyRemovedPage");
const WalletCustomTokensPage = p("WalletCustomTokensPage");
const CurrentPermissionsPage = p("CurrentPermissionsPage");
const WalletWatchAddPage = p("WalletWatchAddPage");
const AddressBookPage = p("AddressBookPage");
const ChangePasswordPage = p("ChangePasswordPage");
const NetworksPage = p("NetworksPage");
const WalletDetailPage = p("WalletDetailPage");
const AddTokenPage = p("AddTokenPage");
const DappBrowserPage = p("DappBrowserPage");
const WalletConnectPage = p("WalletConnectPage");
const WalletNftsPage = p("WalletNftsPage");
const InscriptionMintPage = p("InscriptionMintPage");
const InscriptionDetailPage = p("InscriptionDetailPage");
const HardwareWalletPage = p("HardwareWalletPage");
const GlobalScanPage = p("GlobalScanPage");
const ImportKeyPage = p("ImportKeyPage");
const WalletImportLoadingPage = p("WalletImportLoadingPage");
const WalletSecurityTipsPage = p("WalletSecurityTipsPage");
const WalletManageListPage = p("WalletManageListPage");
const WalletAddPage = p("WalletAddPage");
const WalletInfoPage = p("WalletInfoPage");
const AccountDetailPage = p("AccountDetailPage");
const WalletAccountPrivateKeysPage = p("WalletAccountPrivateKeysPage");
const WalletSecurityNoticePage = p("WalletSecurityNoticePage");
const WalletBackupMnemonicPage = p("WalletBackupMnemonicPage");
const UnlockWalletPage = p("UnlockWalletPage");
const RiskDetailPage = p("RiskDetailPage");
const AuthorizationDetailPage = p("AuthorizationDetailPage");
const FaqPage = p("FaqPage");
const SubmitFeedbackPage = p("SubmitFeedbackPage");
const AnnouncementPage = p("AnnouncementPage");
const AddressDetailPage = p("AddressDetailPage");
const WalletBackupPage = p("WalletBackupPage");
const TokenInfoPage = p("TokenInfoPage");
const AnnouncementDetailPage = p("AnnouncementDetailPage");
const BillPage = p("BillPage");
const DepositDetailPage = p("DepositDetailPage");
const AssetDetailPage = p("AssetDetailPage");
const UtxoManagementPage = p("UtxoManagementPage");
const HelpOrdersPage = p("HelpOrdersPage");
const HistoryPage = p("HistoryPage");
const TxHashDetailPage = p("TxHashDetailPage");
const ModeSwitchPage = p("ModeSwitchPage");
const MessagesPage = p("MessagesPage");
const TouchDemoPage = p("TouchDemoPage");
const InscriptionsPage = p("InscriptionsPage");
const DefiPage = p("DefiPage");
const DappPage = p("DappPage");
const NftPage = p("NftPage");
const EditProfilePage = p("EditProfilePage");
const TradeDepthViewPage = p("TradeDepthViewPage");
const AmmSwapPage = p("AmmSwapPage");
const SwapPage = p("SwapPage");
const BatchSendPage = p("BatchSendPage");
const ChainSendPage = p("ChainSendPage");
const ApprovalsPage = p("ApprovalsPage");
const NftSendPage = p("NftSendPage");
const CrossChainSwapPage = p("CrossChainSwapPage");
const Brc20MintPage = p("Brc20MintPage");
const BtcEcosystemHubPage = p("BtcEcosystemHubPage");
const SatToolsHubPage = p("SatToolsHubPage");
const StakingHubPage = p("StakingHubPage");
const AboutRoadmapPage = p("AboutRoadmapPage");
const RunesHubPage = p("RunesHubPage");
const WalletMarketHubPage = p("WalletMarketHubPage");
// [SAFETY-NEUTERED] WalletP2POrderPage(P2P/OTC 成交)已删除。
const InscriptionSinglePage = p("InscriptionSinglePage");
const StampDetailPage = p("StampDetailPage");
const Src20TickerPage = p("Src20TickerPage");
const SatHunterPage = p("SatHunterPage");
const MagicEdenPage = p("MagicEdenPage");
const InscriptionCreatePage = p("InscriptionCreatePage");
const BabylonStakingPage = p("BabylonStakingPage");
const InscriptionRankingPage = p("InscriptionRankingPage");
const OrdinalsNftMarketPage = p("OrdinalsNftMarketPage");
const StampsMarketPage = p("StampsMarketPage");
const AtomicalsHubPage = p("AtomicalsHubPage");
const LightningPage = p("LightningPage");
const WatchOnlyPage = p("WatchOnlyPage");
const NameServicePage = p("NameServicePage");
const PriceAlertsListPage = p("PriceAlertsListPage");
const BtcDappsPage = p("BtcDappsPage");
const RiskCheckerPage = p("RiskCheckerPage");
const FavoritesPage = p("FavoritesPage");
const InscriptionSendPage = p("InscriptionSendPage");
const MyListingsPage = p("MyListingsPage");
const SatProtectPage = p("SatProtectPage");
const InscribeTransferPage = p("InscribeTransferPage");
const MarketComparePage = p("MarketComparePage");
const ListingsAggregatedPage = p("ListingsAggregatedPage");
const OrderViewPage = p("OrderViewPage");
const OrderBookMatchPage = p("OrderBookMatchPage");
const Brc20SendPage = p("Brc20SendPage");
const InscriptionListPage = p("InscriptionListPage");
const InscriptionMarketPage = p("InscriptionMarketPage");
const PriceAlertPage = p("PriceAlertPage");
const SettingsMainPage = p("SettingsMainPage");
const ReminderSettingsPage = p("ReminderSettingsPage");
const RiskAlertsPage = p("RiskAlertsPage");
const DepthSettingsPage = p("DepthSettingsPage");
const WalletSettingsPage = p("WalletSettingsPage");
const WalletHistoryPage = p("WalletHistoryPage");
const WalletApprovalsPage = p("WalletApprovalsPage");  // 
const DiscoverPage = p("DiscoverPage");
const UxShowcasePage = p("UxShowcasePage");
const PsbtToolPage = p("PsbtToolPage");
// [SAFETY-SCRUBBED] AboutFraudProofPage 已随页面删除一并移除(纯 UI 展示版),避免死路由。
const LaunchpoolPage = p("LaunchpoolPage"); // 列表展示(演示)
const VaultPage = p("VaultPage");           // 金库界面(演示)
const RecyclePage = p("RecyclePage");       //  Recycle 真回收(recycleState)

const routes = [
  { path: '/lightning/hub', component: () => import('@/pages/LightningHubPage.vue'), meta: { title: 'LN 控制台' } },
  // 运维入口: 给某资产开 撮合合约 撮合市场 (一资产一市场). 不在普通用户挂单流程里, 直接访问 /open-market.
  { path: '/open-market', name: 'open-market', component: () => import('@/pages/OpenMarketPage.vue'), meta: { title: '开市场' } },
  {
    path: "/",
    name: "home",
    component: HomePage,
  },
  {
    path: "/markets",
    name: "markets",
    component: MarketsPage,
  },
  {
    path: "/trade/:symbol?",
    name: "trade",
    component: TradePage,
  },
  // Match · 通道合约 AMM swap. contractUrl 在路径段里, vue-router 自动 decodeURIComponent.
  // 见 src/pages/AmmSwapPage.vue + 后端handler/模块.
  {
    path: "/amm/:contractUrl",
    name: "amm-swap",
    component: AmmSwapPage,
  },
  // 通用风格币币兑换 (DEX aggregator) — 钱包内按链选最佳路径
  // BTC: dex 通道 AMM / EVM: 1inch (TODO) / SOL: Jupiter (TODO)
  {
    path: "/swap",
    name: "swap",
    component: SwapPage,
    meta: { navMode: 'wallet' as const },
  },
  // 钱包内批量转账 (一对多 BTC PSBT)
  {
    path: "/send/batch",
    name: "send-batch",
    component: BatchSendPage,
  },
  // 跨链通用发送 (BTC / EVM / SOL / TRON, 含 token), 接 AddressInput (ENS/SNS 解析)
  {
    path: "/send/chain",
    name: "send-chain",
    component: ChainSendPage,
  },
  // ERC-20 授权管理 (授权管理). 列出已 approve 的 token, 一键 revoke.
  {
    path: "/wallet/approvals",
    name: "wallet-approvals",
    component: ApprovalsPage,
  },
  // NFT 发送 (ERC-721 / ERC-1155 EVM 各链). query: chain/contract/tokenId/standard
  {
    path: "/send/nft",
    name: "send-nft",
    component: NftSendPage,
  },
  // 跨链交换 (LiFi 聚合 30+ 桥, 支持 8 EVM 链)
  {
    path: "/swap/cross-chain",
    name: "cross-chain-swap",
    component: CrossChainSwapPage,
  },
  // BRC-20 铸造 (commit + reveal 双段广播, 走 dex-indexer)
  // query: ticker / amount 可预填
  {
    path: "/mint/brc20",
    name: "brc20-mint",
    component: Brc20MintPage,  },
  // 比特生态总入口 Hub
  {
    path: "/btc-eco",
    name: "btc-eco-hub",
    component: BtcEcosystemHubPage,
  },
  // P25f IA 重构: 二级 Hub - Sat / 安全工具 (5 tabs: hunter/protect/risk/watch/name)
  {
    path: "/sat-tools",
    alias: ["/wallet/eco/sat-tools"],
    name: "sat-tools-hub",
    component: SatToolsHubPage,
  },
  // P25f IA 重构: 二级 Hub - 质押 / BTC DeFi (3 tabs: babylon/lst/lending)
  {
    path: "/staking",
    alias: ["/wallet/eco/staking"],
    name: "staking-hub",
    component: StakingHubPage,
  },
  // P25f IA 重构: 产品路线图 (/3/4) — 从 BtcEcosystemHubPage 分离
  {
    path: "/about/roadmap",
    name: "about-roadmap",
    component: AboutRoadmapPage,
  },
  // P25f IA 重构: Runes 协议 Hub ( 占位 + 教育)
  {
    path: "/runes",
    alias: ["/wallet/eco/runes"],
    name: "runes-hub",
    component: RunesHubPage,
  },
  // P25g 钱包市场 Hub (BRC-20 / Ordinals / Runes / Stamps / P2P / 我的)
  {
    path: "/wallet/market",
    alias: ["/btc-eco/market"],
    name: "wallet-market",
    component: WalletMarketHubPage,
  },
  // [SAFETY-NEUTERED] 钱包内 P2P 挂单详情路由已移除(纯 UI 展示版不含 P2P/OTC 成交)。
  // 单 inscription 详情页 — ord API 拉 metadata/sat/parent/children/charms
  {
    path: "/inscription/single/:insId",
    name: "inscription-single",
    component: InscriptionSinglePage,
  },
  // 单 Stamp 详情页 (SRC-20 / Counterparty) — stampchain.io API
  {
    path: "/stamp/:stamp",
    name: "stamp-detail",
    component: StampDetailPage,
  },
  // 单 SRC-20 ticker 详情 (Counterparty 上的 BRC-20 等价物) — stampchain.io API
  {
    path: "/src20/:tick",
    name: "src20-ticker",
    component: Src20TickerPage,
  },
  // 链上 BRC-20 ticker 详情 (ordinals.com /feed.xml + /content/<id> 直拉)
  {
    path: "/onchain-brc20/:tick",
    name: "onchain-brc20-ticker",
    component: () => import("../pages/OnchainBrc20TickerPage.vue"),
  },
  // BRC-20 单币种市场详情 — 铭文详情页风格 (hero + stats + tabs + listings)
  // 数据: BIS market_info + CoinGecko BRC-20 + Hiro Ordinals + 自建 indexer 挂单
  {
    path: "/brc20/token/:ticker",
    name: "brc20-token",
    component: () => import("../pages/Brc20TokenMarketPage.vue"),
  },
  // Sat Hunter — 钱包内 utxo 稀有 sat 扫描 (uncommon → mythic)
  // P23: 主网钱包生态 Tab 子页, 同时保留旧路径 alias
  {
    path: "/sat-hunter",
    alias: ["/wallet/eco/sat-hunter"],
    name: "sat-hunter",
    component: SatHunterPage,
  },
  // Magic Eden 铭文市场集成 — 走公开 REST API, 不依赖交易所
  {
    path: "/marketplace/magic-eden",
    name: "magic-eden",
    component: MagicEdenPage,
  },
  // Inscription 通用创建 (任意 content: text/image/json/file) — P0 #1
  {
    path: "/inscription/create",
    name: "inscription-create",
    component: InscriptionCreatePage,
  },
  // Babylon BTC 原生质押入口 — 走 Babylon 公开 API
  // P23: 主网钱包生态 Tab 子页
  {
    path: "/staking/babylon",
    alias: ["/wallet/eco/babylon"],
    name: "babylon-staking",
    component: BabylonStakingPage,
  },
  // 铭文榜单 — 通用 「铭文」一级菜单 (涨跌榜/热门/收藏/铸造中)
  {
    path: "/inscription/ranking",
    name: "inscription-ranking",
    component: InscriptionRankingPage,
  },
  // : Ordinals NFT 市场 — NFT 市场风格 grid (独立于 BRC-20 ranking)
  // Gap doc: docs/INLINE-ORDINALS-NFT-GAP.md
  {
    path: "/ordinals",
    name: "ordinals-nft",
    component: OrdinalsNftMarketPage,
  },
  // : Stamps / SRC-20 协议中心 — Stamps grid + SRC-20 ranking, 真实数据来自 stampchain.io
  // Gap doc: docs/STAMPS-PLATFORMS-GAP.md
  {
    path: "/stamps",
    name: "stamps-market",
    component: StampsMarketPage,
  },
  // : Atomicals / ARC-20 协议中心 — UTXO 原生协议预览 (与 Runes 并列)
  // 子协议: ARC-20 (token) / Realms (.btc) / Dmint (POW) / Containers (NFT)
  {
    path: "/atomicals",
    name: "atomicals-hub",
    component: AtomicalsHubPage,
  },
  // Lightning Network — 全网 stats + Bolt11 解析 + 外部钱包引导 (v1)
  // P23: 主网钱包生态 Tab 子页
  {
    path: "/lightning",
    alias: ["/wallet/eco/lightning"],
    name: "lightning",
    component: LightningPage,
  },
  // Watch-Only 模式 — 输入 BTC 地址观察资产 (余额/UTXO/铭文), 不持私钥
  // P23: 主网钱包生态 Tab 子页 (极低频)
  {
    path: "/watch-only",
    alias: ["/wallet/eco/watch-only"],
    name: "watch-only",
    component: WatchOnlyPage,
  },
  // Sats Names + Bitmap 命名服务 — .sats / .bitmap 解析
  // P23: 主网钱包生态 Tab 子页
  {
    path: "/name-service",
    alias: ["/wallet/eco/name-service"],
    name: "name-service",
    component: NameServicePage,
  },
  // 价格预警中心 — localStorage 持久化 + Notification API + priceStore 接通
  {
    path: "/price-alerts",
    name: "price-alerts-list",
    component: PriceAlertsListPage,
  },
  // BTC DApp 中心 — 精选 BTC 生态 30+ 个 DApp 入口
  // P23: 主网钱包生态 Tab 子页
  {
    path: "/btc-dapps",
    alias: ["/wallet/eco/btc-dapps"],
    name: "btc-dapps",
    component: BtcDappsPage,
  },
  // 铭文 / BRC-20 安全卸士 — 假币 / dust attack / 视觉伪装检测
  // P23: 主网钱包生态 Tab 子页 (持仓风险扫描)
  {
    path: "/risk-checker",
    alias: ["/wallet/eco/risk-checker"],
    name: "risk-checker",
    component: RiskCheckerPage,
  },
  // 我的收藏 — 关注的 BRC-20 / Ordinals 集合 + 实时 floor + 涵跌
  {
    path: "/favorites",
    name: "favorites",
    component: FavoritesPage,
  },
  // 铭文转账 (单/批量) — 补 P0 缺口, ?id=xxx 或 ?ids=xxx,yyy
  {
    path: "/inscription/send",
    name: "inscription-send",
    component: InscriptionSendPage,
  },
  // 我的挂单 — Magic Eden 挂单管理 (查看/改价/撤单)
  {
    path: "/my-listings",
    name: "my-listings",
    component: MyListingsPage,
  },
  // 稀有 Sat 保护 — 扫描钱包中的稀有 sat 并标记 utxo 保护
  // P23: 主网钱包生态 Tab 子页
  {
    path: "/sat-protect",
    alias: ["/wallet/eco/sat-protect"],
    name: "sat-protect",
    component: SatProtectPage,
  },
  // BRC-20 铭刻 Transfer 铭文 — 转账前置步骤 (available → transferable)
  {
    path: "/brc20/inscribe-transfer",
    name: "brc20-inscribe-transfer",
    component: InscribeTransferPage,
  },
  // 多市场比价 — Magic Eden + UniSat + 交易所 floor 价 同步对比
  {
    path: "/market-compare",
    name: "market-compare",
    component: MarketComparePage,
  },
  // 多市场具体挂单聚合 — BIS 拉 OKX/UniSat/ME/...八家市场具体挂单, 点击直购
  {
    path: "/listings",
    name: "listings-aggregated",
    component: ListingsAggregatedPage,
  },
  // Nostr OpenOrdex P2P 挂单详情 — 真正去中心化, 永远免 key
  {
    path: "/order/nostr/:id",
    name: "nostr-order-view",
    component: () => import('../pages/NostrOrderViewPage.vue'),
    meta: { navMode: 'wallet' as const },
  },
  // 挂单分享页 — 卖家分享链接后, 朋友点开进入仅看详情 + 一键购买 (钱包独立挂单 P2P 载体)
  // meta.navMode='wallet': /order 前缀默认归 DEX, 此路由是 wallet P2P 功能, 用 meta 显式覆盖.
  {
    path: "/order/:id",
    name: "order-view",
    component: OrderViewPage,
    meta: { navMode: 'wallet' as const },
  },
  // Match · 主路径订单簿 (撮合合约 限价单). pair 形如 "rune-x:sat".
  // 见 src/pages/OrderBookMatchPage.vue + 后端handler/模块.
  {
    path: "/orderbook-match/:pair",
    name: "orderbook-match",
    component: OrderBookMatchPage,
  },
  {
    path: "/assets",
    name: "assets",
    component: AssetsPage,
  },
  {
    path: "/asset/:id",
    name: "asset-detail",
    component: AssetDetailPage,
  },
  {
    path: "/me",
    name: "me",
    component: MePage,
  },
  {
    path: "/wallet/switch",
    name: "wallet-switch",
    component: WalletSwitchPage,
  },
  {
    path: "/wallet/btc",
    name: "btc-wallet",
    component: BtcWalletPage,
  },
  // 交易所专属 DEMO 钱包页 (2026-05-09): L2 式子钱包 + DEMO 链资产视图
  {
    path: "/dex-wallet",
    alias: ["/wallet/dex"],
    name: "dex-wallet",
    component: DexWalletPage,
  },
  // 通用做法 UTXO 管理 (BTC 币种详情页 → UTXO 按钮 入口)
  {
    path: "/wallet/btc/utxos",
    alias: ["/btc/utxos"],
    name: "utxo-management",
    component: UtxoManagementPage,
  },
  // P23: 主网钱包 "我的" Tab 子页 (极低频 → 3 级嵌套)
  {
    path: "/wallet/watch/add",
    alias: ["/wallet/me/watch-add"],
    name: "wallet-watch-add",
    component: WalletWatchAddPage,
  },
  {
    path: "/wallet/address-book",
    name: "address-book",
    component: AddressBookPage,
  },
  // P23: 安全设置 (低频)
  {
    path: "/wallet/change-password",
    alias: ["/wallet/me/security/password"],
    name: "change-password",
    component: ChangePasswordPage,
  },
  // P23: 网络管理
  {
    path: "/wallet/networks",
    alias: ["/wallet/me/networks"],
    name: "networks",
    component: NetworksPage,
  },
  {
    path: "/wallet/detail/:id?",
    name: "wallet-detail",
    component: WalletDetailPage,
  },
  {
    path: "/wallet/add-token",
    name: "add-token",
    component: AddTokenPage,
  },
  {
    path: "/dapp/browser",
    name: "dapp-browser",
    component: DappBrowserPage,
  },
  {
    path: "/dapp/walletconnect",
    name: "wallet-connect",
    component: WalletConnectPage,
  },
  {
    path: "/wallet/nfts",
    name: "wallet-nfts",
    component: WalletNftsPage,
  },
  {
    path: "/inscription/mint",
    name: "inscription-mint",
    component: InscriptionMintPage,
  },
  {
    path: "/inscription/detail/:ticker",
    name: "inscription-detail",
    component: InscriptionDetailPage,
  },
  // P23: 硬件钱包 (极低频)
  {
    path: "/wallet/hardware",
    alias: ["/wallet/me/security/hardware"],
    name: "wallet-hardware",
    component: HardwareWalletPage,
  },
  {
    // : PSBT 工具 (离线签名工作流 / cold wallet 支持)
    path: "/wallet/psbt",
    alias: ["/wallet/tools/psbt"],
    name: "wallet-psbt-tool",
    component: PsbtToolPage,
  },
  {
    //  (F3): 本地审计日志
    path: "/wallet/audit-log",
    name: "wallet-audit-log",
    component: () => import("../pages/AuditLogPage.vue"),
  },
  {
    path: "/scan",
    name: "global-scan",
    component: GlobalScanPage,
  },
  {
    path: "/L2/transfer",
    name: "dex-transfer",
    component: DexTransferPage,
  },
  {
    path: "/network/status",
    name: "network-status",
    component: NetworkStatusPage,
  },
  {
    path: "/orders",
    name: "orders",
    component: OrdersPage,
  },
  // : 原 /order/:id 与 OrderViewPage (P2P 挂单分享) 冲突, 后注册覆盖前者导致
  // P2P 分享链接全部跳到 OrderDetailPage. 改用 /order/detail/:id 区分 DEX 订单详情.
  {
    path: "/order/detail/:id",
    name: "order-detail-dynamic",
    component: OrderDetailPage,
  },
  {
    path: "/search",
    name: "search",
    component: SearchOverlayPage,
  },
  {
    path: "/trade/detail/chart",
    redirect: "/trade/depth/view",
  },
  {
    path: "/trade/depth/view",
    name: "trade-depth-view",
    component: TradeDepthViewPage,
  },
  {
    path: "/receive",
    name: "receive",
    component: ReceivePage,
  },
  // [SAFETY-NEUTERED] 法币买币(/buy-crypto)路由已移除(纯 UI 展示版不含法币入金)。
  {
    path: "/send",
    name: "send",
    component: SendPage,
  },
  {
    path: "/send/brc20",
    name: "brc20-send",
    component: Brc20SendPage,
  },
  {
    path: "/inscription/list",
    name: "inscription-list",
    component: InscriptionListPage,
  },
  {
    path: "/inscription/market",
    name: "inscription-market",
    component: InscriptionMarketPage,
  },
  // [SAFETY-SCRUBBED] /fraud-proof 路由已移除(AboutFraudProofPage 页面已删除,避免死路由)。
  {
    // Launchpool 列表展示页(演示)
    path: "/launchpool",
    name: "launchpool",
    component: LaunchpoolPage,
  },
  {
    //  Vault 真金库 (模块 vaultState + vaultBalance)
    path: "/vault",
    name: "vault",
    component: VaultPage,
  },
  {
    //  Recycle 真回收 (模块 recycleState)
    path: "/recycle",
    name: "recycle",
    component: RecyclePage,
  },
  {
    path: "/pair/intro",
    name: "pair-intro",
    component: PairIntroPage,
  },
  {
    path: "/filter/overlay",
    name: "filter-overlay",
    component: FilterOverlayPage,
  },
  {
    path: "/order/detail",
    name: "order-detail",
    component: OrderDetailPage,
  },
  {
    path: "/mode/switch",
    name: "mode-switch",
    component: ModeSwitchPage,
  },
  {
    path: "/display/currency",
    name: "display-currency",
    component: DisplayCurrencyPage,
  },
  // P23: 钱包管理 (中频, 钱包列表)
  {
    path: "/wallet/management",
    alias: ["/wallet/me/management"],
    name: "wallet-management",
    component: WalletManagementPage,
  },
  // P23: 创建新钱包 (低频)
  {
    path: "/wallet/create",
    alias: ["/wallet/me/create"],
    name: "wallet-create",
    component: CreateWalletPage,
  },
  // 通用 UX: 币种管理 (币种管理页面)
  {
    path: "/wallet/token-manage",
    name: "wallet-token-manage",
    component: WalletTokenManagePage,
  },
  {
    path: "/wallet/token-manage/add",
    name: "wallet-add-token",
    component: WalletAddTokenPage,
  },
  {
    path: "/wallet/token-manage/recently-removed",
    name: "wallet-recently-removed",
    component: WalletRecentlyRemovedPage,
  },
  {
    path: "/wallet/token-manage/custom",
    name: "wallet-custom-tokens",
    component: WalletCustomTokensPage,
  },
  {
    path: "/permissions/current",
    name: "current-permissions",
    component: CurrentPermissionsPage,
  },
  {
    path: "/help/orders",
    name: "help-orders",
    component: HelpOrdersPage,
  },
  // P23: 导入钱包 (低频)
  {
    path: "/wallet/import",
    alias: ["/wallet/me/import"],
    name: "wallet-import",
    component: ImportKeyPage,
  },
  // 导入流程 — 加载中过渡页 (截图 2: mosaic + "钱包正在加载")
  // 1.2s 后自动跳到 /wallet/security-tips
  {
    path: "/wallet/import/loading",
    name: "wallet-import-loading",
    component: WalletImportLoadingPage,
  },
  // — 安全提示页 (截图 3: 像素艺术盾牌 + 谨防钓鱼/保管助记词 + "我知道了")
  // 来源 ?from=import|create|manual 决定 confirm 后去处
  {
    path: "/wallet/security-tips",
    name: "wallet-security-tips",
    component: WalletSecurityTipsPage,
  },
  // — 钱包管理列表页 (基于用户 2026-05-08 提供截图):
  // 父子结构 + 真实数据源 + ⋯ 操作菜单 + ☰ 拖拽 + 🔴 删除
  // 入口: /wallet/switch 顶栏右上"钱包管理"文字按钮
  {
    path: "/wallet/manage-list",
    name: "wallet-manage-list",
    component: WalletManageListPage,
  },
  // — 添加钱包独立页 4 选项 (创建/导入/硬件/观察)
  // 入口: /wallet/switch 底部"添加钱包"绿 pill
  {
    path: "/wallet/add-wallet",
    name: "wallet-add-wallet",
    component: WalletAddPage,
  },
  // — 钱包详情页 钱包名 ✏️ + 钱包备份 section + 账户 section + 删除钱包
  // 入口: /wallet/manage-list 父钱包行点击 → /wallet/info?id=xxx
  {
    path: "/wallet/info",
    name: "wallet-info",
    component: WalletInfoPage,
  },
  // 需求 (2026-05-08, image 4): 子账户详情页 — mosaic + 账户名 + 多链地址 + 查看私钥
  // 入口: /wallet/manage-list 子账户行 ⋯ → /wallet/account/detail?profile=xxx&account=N
  {
    path: "/wallet/account/detail",
    name: "wallet-account-detail",
    component: AccountDetailPage,
  },
  // 需求 (2026-05-08 二轮): 账户多链私钥页 (image 1/2/3) — 点开金链展示完整地址 + 安全复制/完整复制
  // 入口: /wallet/account/detail "查看私钥" → /wallet/account/private-keys?profile=xxx&account=N
  {
    path: "/wallet/account/private-keys",
    name: "wallet-account-private-keys",
    component: WalletAccountPrivateKeysPage,
  },
  // — 创建钱包前 3 步安全提示页 
  // 入口: CreateWalletPage 创建成功后 → /wallet/security-notice?step=1&id=xxx
  {
    path: "/wallet/security-notice",
    name: "wallet-security-notice",
    component: WalletSecurityNoticePage,
  },
  // — 抄写备份助记词页 
  // 入口: WalletSecurityNoticePage step=3 → 立即备份 → /wallet/backup-mnemonic?id=xxx
  {
    path: "/wallet/backup-mnemonic",
    name: "wallet-backup-mnemonic",
    component: WalletBackupMnemonicPage,
  },
  {
    path: "/wallet/unlock",
    name: "wallet-unlock",
    component: UnlockWalletPage,
  },
  {
    path: "/risk/detail",
    name: "risk-detail",
    component: RiskDetailPage,
  },
  {
    path: "/authorization/detail",
    name: "authorization-detail",
    component: AuthorizationDetailPage,
  },
  {
    path: "/faq",
    name: "faq",
    component: FaqPage,
  },
  {
    path: "/feedback/submit",
    name: "submit-feedback",
    component: SubmitFeedbackPage,
  },
  {
    path: "/announcement",
    name: "announcement",
    component: AnnouncementPage,
  },
  {
    path: "/address/detail",
    name: "address-detail",
    component: AddressDetailPage,
  },
  // P23: 备份助记词 (极低频, 但安全关键)
  {
    path: "/wallet/backup",
    alias: ["/wallet/me/security/backup"],
    name: "wallet-backup",
    component: WalletBackupPage,
  },
  {
    path: "/token/info",
    name: "token-info",
    component: TokenInfoPage,
  },
  {
    path: "/announcement/detail",
    name: "announcement-detail",
    component: AnnouncementDetailPage,
  },
  {
    path: "/history",
    name: "history",
    component: HistoryPage,
  },
  {
    path: "/tx/:id",
    name: "tx-hash-detail",
    component: TxHashDetailPage,
  },
  {
    path: "/bill",
    name: "bill",
    component: BillPage,
  },
  {
    path: "/deposit/detail",
    name: "deposit-detail",
    component: DepositDetailPage,
  },
  {
    path: "/messages",
    name: "messages",
    component: MessagesPage,
  },
  {
    path: "/inscriptions",
    name: "inscriptions",
    component: InscriptionsPage,
  },
  {
    path: "/defi",
    name: "defi",
    component: DefiPage,
    meta: { navMode: 'wallet' as const },
  },
  {
    path: "/dapp",
    name: "dapp",
    component: DappPage,
  },
  // /touch-demo 仅开发环境暴露, 防止生产构建中泄漏 demo 页
  ...(import.meta.env.DEV
    ? [{ path: "/touch-demo", name: "touch-demo", component: TouchDemoPage }]
    : []),
  {
    path: "/nft",
    name: "nft",
    component: NftPage,
  },
  {
    path: "/profile/edit",
    name: "edit-profile",
    component: EditProfilePage,
  },

  // 补充缺失的高频路由
  {
    path: "/price-alert",
    name: "price-alert",
    component: PriceAlertPage,
  },
  {
    path: "/settings/main",
    name: "settings-main",
    component: SettingsMainPage,
  },
  {
    path: "/reminder/settings",
    name: "reminder-settings",
    component: ReminderSettingsPage,
  },
  {
    path: "/risk/alerts",
    name: "risk-alerts",
    component: RiskAlertsPage,
  },
  {
    path: "/depth/settings",
    name: "depth-settings",
    component: DepthSettingsPage,
  },
  {
    path: "/wallet/settings",
    name: "wallet-settings",
    component: WalletSettingsPage,
  },
  {
    path: "/wallet/history",
    name: "wallet-history",
    component: WalletHistoryPage,
  },
  // : Token Approvals / Revoke
  {
    path: "/wallet/approvals",
    name: "wallet-approvals",
    component: WalletApprovalsPage,
  },
  {
    path: "/discover",
    name: "discover",
    component: DiscoverPage,
    meta: { navMode: 'wallet' as const },
  },
  // UX 微交互原子件实况演示 (P0/P1, 对应 docs/INLINE-UX-MICRO-INTERACTION-GAP.md)
  // /ux-demo 仅开发环境暴露, 防止生产构建中泄漏 demo 页
  ...(import.meta.env.DEV
    ? [{ path: "/ux-demo", name: "ux-showcase", component: UxShowcasePage }]
    : []),
  // ===== DEMO 支付 Hub (独立模块, 见 dexl2.routes.ts) =====
  // 包含 /dex-l2 (Hub 主页) /dex-l2/validators (节点池) /dex-l2/merchant (商户)
  ...dexl2Routes,

  // 兼容路径重定向
  {
    path: "/trade/detail/orderbook",
    redirect: "/trade/depth/view",
  },
  {
    path: "/trade/more",
    redirect: "/trade/depth/view",
  },
  {
    path: "/pair-intro",
    redirect: "/pair/intro",
  },
  {
    path: "/help/faq",
    redirect: "/faq",
  },
  // 捕获所有未匹配路由 - 解决白屏问题
  // : 按当前 nav-mode 决定 fallback, 避免 wallet 用户意外被甩到 DEX 首页
  {
    path: "/:pathMatch(.*)*",
    redirect: () => {
      const mode = safeReadNavMode()
      return mode === 'wallet' ? '/wallet/btc' : '/'
    },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  // : iOS 原生行为对齐 — back 恢复位置, forward 滚顶, hash 滚锚点
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition  // 浏览器 back/forward
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    return { top: 0 }  // 新页面滚顶
  },
});

// : 纵深防御 — 锁屏态下阻止进入敏感路由.
// 原设计仅 LockScreen overlay (z-index: 9999) UI 覆盖, 但 router-view 下的
// 组件仍 mount+polling+暴露在 Vue DevTools. 这里加 router guard, 锁屏时
// 敏感路由强制 redirect 到 unlock (或 wallet 首页). 非敏感路由放行以便
// 用户切到其他 tab 仅看公开信息 (与 UI overlay 行为一致).
const SENSITIVE_ROUTE_NAMES = new Set<string>([
  'wallet-backup',         // 助记词导出
  'change-password',       // 改密码
  'wallet-import',         // 导入助记词
  'wallet-create',         // 新建钱包 (生成助记词)
  'send',                  // 转账
  'send-batch',
  'send-chain',
  'brc20-send',
  'send-nft',
  'dex-transfer',
  'inscription-send',
  'dapp-browser',          // DApp 签名
  'wallet-connect',        // WC 签名
  'hardware-wallet',
])
router.beforeEach(async (to) => {
  // 懒加载, 避免 circular dep (pinia 还没初始化时 import router)
  const { useLockStore } = await import('../stores/useLockStore')
  const lock = useLockStore()
  if (!lock.locked) return true
  const name = typeof to.name === 'string' ? to.name : ''
  if (SENSITIVE_ROUTE_NAMES.has(name)) {
    // 已在 unlock 页面或非敏感页面, 否则强制跳 wallet 首页 (LockScreen 仍覆盖)
    return { name: 'btc-wallet' }
  }
  return true
})

export default router;
