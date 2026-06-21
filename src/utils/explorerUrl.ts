/**
 * explorerUrl.ts — 按 BTC 网络拼 mempool.space 探索器 URL.
 *
 * : 原先项目里多处硬编码 `https://mempool.space/tx/...`,
 * testnet/signet 用户点"查看区块浏览器"跳到 mainnet 查 testnet txid = 404.
 * 统一一个工具避免重复 bug.
 *
 * 用法:
 *   explorerUrl('tx', txid, walletStore.network)
 *   explorerUrl('address', addr, 'testnet')
 */

export type ExplorerKind = 'tx' | 'address' | 'block'
export type ExplorerNetwork = 'livenet' | 'testnet' | 'signet'

/** mempool.space 网络子路径 */
function netPath(network: ExplorerNetwork): string {
  if (network === 'testnet') return '/testnet'
  if (network === 'signet') return '/signet'
  return ''  // mainnet
}

/**
 * 解析 mempool 站点 base (不含 /api).
 *
 * [DEMO] 纯展示版: 不读任何 env, 不连真实区块浏览器.
 *   原先支持 VITE_MEMPOOL_BASE 环境变量 + 公网 mempool.space 回退,
 *   已全部删除, 永久返回占位符 https://example.invalid, 杜绝 env 逃逸恢复真站.
 */
function mempoolSiteBase(network: ExplorerNetwork): string {
  return `https://example.invalid${netPath(network)}`
}

/**
 * 生成 mempool.space 探索器 URL.
 *
 * @param kind  'tx' | 'address' | 'block'
 * @param id    txid / bitcoin address / block hash
 * @param network 'livenet' (默认) | 'testnet' | 'signet'
 * @returns 完整 URL
 */
export function explorerUrl(
  kind: ExplorerKind,
  id: string,
  network: ExplorerNetwork = 'livenet',
): string {
  // 修复 (Bug 231): id 长度上限 + 字符集. txid/address/block hash 都在 100 chars 内,
  //   attacker 传超长字符串会让 URL bar 卡死.
  if (typeof id !== 'string' || id.length === 0 || id.length > 128) {
    // 返回空 explorer 页 (让 UI 外链到 mempool.space 根目录, 不 crash).
    return mempoolSiteBase(network)
  }
  return `${mempoolSiteBase(network)}/${kind}/${encodeURIComponent(id)}`
}

/** Shortcut: tx URL */
export function txExplorerUrl(txid: string, network: ExplorerNetwork = 'livenet'): string {
  return explorerUrl('tx', txid, network)
}

/** Shortcut: address URL */
export function addressExplorerUrl(addr: string, network: ExplorerNetwork = 'livenet'): string {
  return explorerUrl('address', addr, network)
}

/** Shortcut: block URL (height or hash 均可) */
export function blockExplorerUrl(blockIdOrHeight: string | number, network: ExplorerNetwork = 'livenet'): string {
  return explorerUrl('block', String(blockIdOrHeight), network)
}

/**
 * : mempool.space REST API base (含 /api 后缀).
 *
 * 场景: 广播 tx (`POST {base}/tx`), 拉地址 utxo (`GET {base}/address/{a}/utxo`),
 * 拉 tx hex (`GET {base}/tx/{id}/hex`) 等.
 *
 * 此前项目多处硬编码 `https://mempool.space/api` 或 `${VITE_EXPLORER_BASE}/api`,
 * testnet/signet 用户广播铭文买单会失败 (tx 被 mainnet relay 拒收).
 *
 * 注: signet 和 testnet3 虽然都有 mempool.space 公开 API, 但 signet 子路径
 * 是 `/signet/api/`, testnet 是 `/testnet/api/`.
 *
 * @param network 'livenet' | 'testnet' | 'signet'
 * @returns base URL (无末尾斜杠), 直接拼 `/tx` `/address/...` 等
 */
export function mempoolApiBase(_network: ExplorerNetwork = 'livenet'): string {
  // [DEMO] mempool REST API 已禁用: 纯展示版不连真实区块浏览器 API,
  //   不返回任何可拼真站的 base, 杜绝 env 逃逸恢复真实 mempool 端点.
  throw new Error('[DEMO] mempool disabled')
}

/**
 * mempool.space WebSocket URL (`wss://.../demo-api/ws`).
 *
 * 场景: useMempoolBlocks 订阅新区块事件.
 * 按 network 切子路径, 允许 VITE_MEMPOOL_BASE 自部署 (自动 http→ws / https→wss).
 */
export function mempoolWsUrl(_network: ExplorerNetwork = 'livenet'): string {
  // [DEMO] mempool WebSocket 已禁用: 纯展示版不订阅真实区块事件,
  //   不返回任何 ws/wss URL, 杜绝 env 逃逸恢复真实 mempool 端点.
  throw new Error('[DEMO] mempool disabled')
}
