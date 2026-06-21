/**
 * 多链支持配置 (参考主流交易所 Web3 钱包 / MetaMask / Trust Wallet)
 *
 * 每条链包含:
 * - id: 唯一标识 (用于 store / route)
 * - name: 显示名称
 * - shortName: 短名 (chip 显示)
 * - symbol: 原生代币符号
 * - kind: 链类型 (utxo / evm / sol / tron / lightning)
 * - chainId: EVM chainId (仅 EVM 链)
 * - color: 品牌色 (用于 chip / icon)
 * - emoji: 图标占位 (没有 SVG 时用)
 * - rpc: 默认 RPC URL
 * - explorer: 区块浏览器 URL
 * - addressFormat: 地址格式说明
 * - testnet: 是否测试网
 */

export type ChainKind =
  | 'utxo'       // BTC, DOGE, LTC, BCH
  | 'evm'        // ETH, BSC, Polygon, Arbitrum, OP, Base, Avalanche, zkSync, ...
  | 'sol'        // Solana
  | 'tron'       // TRON
  | 'lightning'  // Bitcoin Lightning
  | 'ton'        // TON
  | 'cosmos'     // Cosmos SDK (ATOM, SEI, INJ, ...)
  | 'aptos'      // Aptos (Move)
  | 'sui'        // Sui (Move)
  | 'near'       // NEAR Protocol
  | 'polkadot'   // Polkadot / Substrate
  | 'filecoin'   // Filecoin

export interface ChainConfig {
  id: string
  name: string
  shortName: string
  symbol: string
  kind: ChainKind
  chainId?: number
  color: string                // 主色
  bgGradient: string           // chip 背景渐变
  emoji: string                // emoji fallback (logoUrl 加载失败时用)
  /** 链 logo URL (推荐用 jsdelivr/trustwallet CDN). 加载失败回退到 emoji */
  logoUrl?: string
  rpc?: string
  explorer: string
  addressFormat: string        // 地址格式简介
  /** 可选副标题/注解。设了则 ChainSwitchSheet 等位置优先显示代替 addressFormat. */
  subtitle?: string
  testnet?: boolean
  enabled: boolean             // 是否启用 (用户可在 NetworksPage 关闭)
}

/**
 * 构造 trustwallet/assets 的 logo CDN URL.
 * 来源: https://github.com/trustwallet/assets/tree/master/blockchains/<id>/info/logo.png
 * 用 jsdelivr 镜像加 CDN.
 */
// [SAFETY-SCRUBBED] 纯 UI 展示版:置空 trustwallet/jsdelivr CDN 真实图片源,
// 不向 cdn.jsdelivr.net 发起真实网络请求。logoUrl 返回空串后 UI 自动回退到 emoji。
const tw = (_chain: string) => ''

// === 主网链列表 (按常见顺序) ===
export const DEFAULT_CHAINS: ChainConfig[] = [
  {
    id: 'bitcoin',
    name: 'Bitcoin',
    shortName: 'BTC',
    symbol: 'BTC',
    kind: 'utxo',
    color: '#F7931A',
    bgGradient: 'linear-gradient(135deg, #F7931A, #FFB446)',
    emoji: '₿',
    // 改用本地 /icon.svg (TrustWallet CDN 加载失败回退到 emoji 后视觉不一致)
    logoUrl: '/icon.svg',
    // [SAFETY-SCRUBBED] 纯 UI 展示版:置空 mempool.space 等真实第三方网络源,不发起真实链上请求。
    rpc: '',
    explorer: '',
    addressFormat: 'bc1q... / bc1p... / 1... / 3...',
    enabled: true,
  },
  // DemoChain — 演示链 + 通道层撮合.
  // 资产层: BTC mainnet (不发独立 L1 节点, 资产用 BTC + BRC-20/Runes 铭文协议)
  // 撮合层(演示)
  // 同地址多网络: 地址格式与 BTC 主网相同 (bc1p...), BIP-86 同路径.
  // 
  {
    id: 'dex-l2',
    name: 'DemoChain',
    shortName: 'DemoChain',
    symbol: 'BTC',
    kind: 'utxo',
    color: '#F7931A',
    // 与 Bitcoin 同款橙色渐变 (jpg 加载失败时 fallback 也保持视觉一致, )
    bgGradient: 'linear-gradient(135deg, #F7931A, #FFB446)',
    emoji: '₿',
    logoUrl: '/icon.svg',  // 演示链独立 logo, 不跟 BTC 主网混淆
    subtitle: '演示链',  // 在链列表等位置作为副标题显示
    rpc: '',  // 由环境变量注入 (演示端口)
    explorer: '',  // 演示 explorer
    addressFormat: 'bc1p... (与 BTC 主网相同)',
    enabled: true,
  },
  {
    id: 'lightning',
    name: 'Lightning',
    shortName: 'BTC ⚡',
    symbol: 'BTC',
    kind: 'lightning',
    color: '#FCD535',
    bgGradient: 'linear-gradient(135deg, #FCD535, #F7931A)',
    emoji: '⚡',
    explorer: 'https://1ml.com',
    addressFormat: 'lnbc1... (invoice)',
    enabled: false,
  },
  {
    id: 'ethereum',
    name: 'Ethereum',
    shortName: 'ETH',
    symbol: 'ETH',
    kind: 'evm',
    chainId: 1,
    color: '#627EEA',
    bgGradient: 'linear-gradient(135deg, #627EEA, #8FA5F3)',
    emoji: 'Ξ',
    logoUrl: tw('ethereum'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://etherscan.io',
    addressFormat: '0x...',
    enabled: true,
  },
  {
    id: 'bsc',
    name: 'BNB Chain',
    shortName: 'BNB',
    symbol: 'BNB',
    kind: 'evm',
    chainId: 56,
    color: '#F0B90B',
    bgGradient: 'linear-gradient(135deg, #F0B90B, #FFD135)',
    emoji: 'B',
    logoUrl: tw('smartchain'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://bscscan.com',
    addressFormat: '0x...',
    enabled: true,
  },
  {
    id: 'polygon',
    name: 'Polygon',
    shortName: 'POL',
    symbol: 'POL',
    kind: 'evm',
    chainId: 137,
    color: '#8247E5',
    bgGradient: 'linear-gradient(135deg, #8247E5, #A66FFF)',
    emoji: '⬢',
    logoUrl: tw('polygon'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://polygonscan.com',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'arbitrum',
    name: 'Arbitrum',
    shortName: 'ARB',
    symbol: 'ETH',
    kind: 'evm',
    chainId: 42161,
    color: '#28A0F0',
    bgGradient: 'linear-gradient(135deg, #28A0F0, #5AB8F5)',
    emoji: 'A',
    logoUrl: tw('arbitrum'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://arbiscan.io',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'optimism',
    name: 'Optimism',
    shortName: 'OP',
    symbol: 'ETH',
    kind: 'evm',
    chainId: 10,
    color: '#FF0420',
    bgGradient: 'linear-gradient(135deg, #FF0420, #FF5A6F)',
    emoji: 'O',
    logoUrl: tw('optimism'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://optimistic.etherscan.io',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'base',
    name: 'Base',
    shortName: 'BASE',
    symbol: 'ETH',
    kind: 'evm',
    chainId: 8453,
    color: '#0052FF',
    bgGradient: 'linear-gradient(135deg, #0052FF, #4A86FF)',
    emoji: 'B',
    logoUrl: tw('base'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://basescan.org',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'solana',
    name: 'Solana',
    shortName: 'SOL',
    symbol: 'SOL',
    kind: 'sol',
    color: '#9945FF',
    bgGradient: 'linear-gradient(135deg, #9945FF, #14F195)',
    emoji: '◎',
    logoUrl: tw('solana'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://solscan.io',
    addressFormat: 'Base58 编码',
    enabled: true,
  },
  {
    id: 'tron',
    name: 'TRON',
    shortName: 'TRX',
    symbol: 'TRX',
    kind: 'tron',
    color: '#FF060A',
    bgGradient: 'linear-gradient(135deg, #FF060A, #FF4F4F)',
    emoji: 'T',
    logoUrl: tw('tron'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://tronscan.org',
    addressFormat: 'T... (Base58)',
    enabled: true,
  },
  {
    id: 'avalanche',
    name: 'Avalanche',
    shortName: 'AVAX',
    symbol: 'AVAX',
    kind: 'evm',
    chainId: 43114,
    color: '#E84142',
    bgGradient: 'linear-gradient(135deg, #E84142, #FF6E70)',
    emoji: '▲',
    logoUrl: tw('avalanchec'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://snowtrace.io',
    addressFormat: '0x...',
    enabled: false,
  },

  // ═══ EVM L2 / Side Chains ═══
  // 注: BTC L2 (Rootstock/Bitlayer/Merlin/B²/BEVM/Fractal Bitcoin) 属于交易所范畴,
  //     这些链有自己独立的技术栈, 钱包端不直接管理.
  {
    id: 'zksync',
    name: 'zkSync Era',
    shortName: 'zkSync',
    symbol: 'ETH',
    kind: 'evm',
    chainId: 324,
    color: '#8C8DFC',
    bgGradient: 'linear-gradient(135deg, #8C8DFC, #4E529A)',
    emoji: 'z',
    logoUrl: tw('zksync'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://explorer.zksync.io',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'linea',
    name: 'Linea',
    shortName: 'LINEA',
    symbol: 'ETH',
    kind: 'evm',
    chainId: 59144,
    color: '#121212',
    bgGradient: 'linear-gradient(135deg, #61DFFF, #121212)',
    emoji: 'L',
    logoUrl: tw('linea'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://lineascan.build',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'scroll',
    name: 'Scroll',
    shortName: 'SCROLL',
    symbol: 'ETH',
    kind: 'evm',
    chainId: 534352,
    color: '#FFEEDA',
    bgGradient: 'linear-gradient(135deg, #FFEEDA, #D4A574)',
    emoji: '📜',
    logoUrl: tw('scroll'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://scrollscan.com',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'mantle',
    name: 'Mantle',
    shortName: 'MNT',
    symbol: 'MNT',
    kind: 'evm',
    chainId: 5000,
    color: '#000000',
    bgGradient: 'linear-gradient(135deg, #65B3AE, #000000)',
    emoji: 'M',
    logoUrl: tw('mantle'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://mantlescan.xyz',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'blast',
    name: 'Blast',
    shortName: 'BLAST',
    symbol: 'ETH',
    kind: 'evm',
    chainId: 81457,
    color: '#FCFC03',
    bgGradient: 'linear-gradient(135deg, #FCFC03, #000000)',
    emoji: '💥',
    logoUrl: tw('blast'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://blastscan.io',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'mode',
    name: 'Mode',
    shortName: 'MODE',
    symbol: 'ETH',
    kind: 'evm',
    chainId: 34443,
    color: '#DFFE00',
    bgGradient: 'linear-gradient(135deg, #DFFE00, #75DF00)',
    emoji: 'M',
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://explorer.mode.network',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'manta',
    name: 'Manta Pacific',
    shortName: 'MANTA',
    symbol: 'ETH',
    kind: 'evm',
    chainId: 169,
    color: '#0F4FFF',
    bgGradient: 'linear-gradient(135deg, #0F4FFF, #4A86FF)',
    emoji: '🐠',
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://pacific-explorer.manta.network',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'taiko',
    name: 'Taiko',
    shortName: 'TAIKO',
    symbol: 'ETH',
    kind: 'evm',
    chainId: 167000,
    color: '#E81899',
    bgGradient: 'linear-gradient(135deg, #E81899, #FF5BB8)',
    emoji: '🥁',
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://taikoscan.io',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'berachain',
    name: 'Berachain',
    shortName: 'BERA',
    symbol: 'BERA',
    kind: 'evm',
    chainId: 80094,
    color: '#7E5C28',
    bgGradient: 'linear-gradient(135deg, #7E5C28, #C19850)',
    emoji: '🐻',
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://berascan.com',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'fantom',
    name: 'Fantom',
    shortName: 'FTM',
    symbol: 'FTM',
    kind: 'evm',
    chainId: 250,
    color: '#1969FF',
    bgGradient: 'linear-gradient(135deg, #1969FF, #6BA0FF)',
    emoji: 'F',
    logoUrl: tw('fantom'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://ftmscan.com',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'cronos',
    name: 'Cronos',
    shortName: 'CRO',
    symbol: 'CRO',
    kind: 'evm',
    chainId: 25,
    color: '#002D74',
    bgGradient: 'linear-gradient(135deg, #002D74, #1A5BC4)',
    emoji: 'C',
    logoUrl: tw('cronos'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://cronoscan.com',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'gnosis',
    name: 'Gnosis',
    shortName: 'xDAI',
    symbol: 'xDAI',
    kind: 'evm',
    chainId: 100,
    color: '#04795B',
    bgGradient: 'linear-gradient(135deg, #04795B, #3EA98F)',
    emoji: '🦉',
    logoUrl: tw('xdai'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://gnosisscan.io',
    addressFormat: '0x...',
    enabled: false,
  },
  {
    id: 'celo',
    name: 'Celo',
    shortName: 'CELO',
    symbol: 'CELO',
    kind: 'evm',
    chainId: 42220,
    color: '#FCFF52',
    bgGradient: 'linear-gradient(135deg, #FCFF52, #35D07F)',
    emoji: '🌿',
    logoUrl: tw('celo'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://celoscan.io',
    addressFormat: '0x...',
    enabled: false,
  },

  // ═══ Non-EVM 主流公链 ═══
  {
    id: 'ton',
    name: 'TON',
    shortName: 'TON',
    symbol: 'TON',
    kind: 'ton',
    color: '#0098EA',
    bgGradient: 'linear-gradient(135deg, #0098EA, #33B5FF)',
    emoji: '💎',
    logoUrl: tw('ton'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://tonviewer.com',
    addressFormat: 'EQ... / UQ...',
    enabled: true,
  },
  {
    id: 'cosmos',
    name: 'Cosmos Hub',
    shortName: 'ATOM',
    symbol: 'ATOM',
    kind: 'cosmos',
    color: '#2E3148',
    bgGradient: 'linear-gradient(135deg, #6F7390, #2E3148)',
    emoji: '⚛',
    logoUrl: tw('cosmos'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://mintscan.io/cosmos',
    addressFormat: 'cosmos1...',
    enabled: true,
  },
  {
    id: 'aptos',
    name: 'Aptos',
    shortName: 'APT',
    symbol: 'APT',
    kind: 'aptos',
    color: '#4DD9A4',
    bgGradient: 'linear-gradient(135deg, #4DD9A4, #2FBFA0)',
    emoji: '🅰',
    logoUrl: tw('aptos'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://aptoscan.com',
    addressFormat: '0x... (64 hex)',
    enabled: false,
  },
  {
    id: 'sui',
    name: 'Sui',
    shortName: 'SUI',
    symbol: 'SUI',
    kind: 'sui',
    color: '#4DA2FF',
    bgGradient: 'linear-gradient(135deg, #4DA2FF, #6FBCFF)',
    emoji: '🌊',
    logoUrl: tw('sui'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://suiscan.xyz',
    addressFormat: '0x... (64 hex)',
    enabled: false,
  },
  {
    id: 'near',
    name: 'NEAR',
    shortName: 'NEAR',
    symbol: 'NEAR',
    kind: 'near',
    color: '#00C08B',
    bgGradient: 'linear-gradient(135deg, #00C08B, #6CE6B4)',
    emoji: 'N',
    logoUrl: tw('near'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://nearblocks.io',
    addressFormat: 'xxx.near / hex implicitAccountId',
    enabled: false,
  },
  {
    id: 'polkadot',
    name: 'Polkadot',
    shortName: 'DOT',
    symbol: 'DOT',
    kind: 'polkadot',
    color: '#E6007A',
    bgGradient: 'linear-gradient(135deg, #E6007A, #FF4DAB)',
    emoji: '●',
    logoUrl: tw('polkadot'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://polkadot.subscan.io',
    addressFormat: '1... (SS58)',
    enabled: false,
  },
  {
    id: 'sei',
    name: 'Sei',
    shortName: 'SEI',
    symbol: 'SEI',
    kind: 'cosmos',
    color: '#9B1C2E',
    bgGradient: 'linear-gradient(135deg, #9B1C2E, #D44A5C)',
    emoji: 'S',
    logoUrl: tw('sei'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://seistream.app',
    addressFormat: 'sei1...',
    enabled: false,
  },

  // ═══ UTXO 链 ═══
  {
    id: 'dogecoin',
    name: 'Dogecoin',
    shortName: 'DOGE',
    symbol: 'DOGE',
    kind: 'utxo',
    color: '#C2A633',
    bgGradient: 'linear-gradient(135deg, #C2A633, #EDD36E)',
    emoji: '🐕',
    logoUrl: tw('doge'),
    explorer: 'https://dogechain.info',
    addressFormat: 'D... / A...',
    enabled: true,
  },
  {
    id: 'litecoin',
    name: 'Litecoin',
    shortName: 'LTC',
    symbol: 'LTC',
    kind: 'utxo',
    color: '#345D9D',
    bgGradient: 'linear-gradient(135deg, #345D9D, #6B9CCF)',
    emoji: 'Ł',
    logoUrl: tw('litecoin'),
    explorer: 'https://litecoinspace.org',
    addressFormat: 'ltc1... / L... / M...',
    enabled: true,
  },
  {
    id: 'filecoin',
    name: 'Filecoin',
    shortName: 'FIL',
    symbol: 'FIL',
    kind: 'filecoin',
    color: '#0090FF',
    bgGradient: 'linear-gradient(135deg, #0090FF, #42B0FF)',
    emoji: '📁',
    logoUrl: tw('filecoin'),
    rpc: '' /* [SAFETY-SCRUBBED] 真RPC已移除 */,
    explorer: 'https://filfox.info',
    addressFormat: 'f1... / f4...',
    enabled: false,
  },
]

// 按 ID 快速查找
export const CHAIN_MAP: Record<string, ChainConfig> = DEFAULT_CHAINS.reduce(
  (acc, c) => { acc[c.id] = c; return acc },
  {} as Record<string, ChainConfig>
)

// 默认主链
export const DEFAULT_CHAIN_ID = 'bitcoin'
