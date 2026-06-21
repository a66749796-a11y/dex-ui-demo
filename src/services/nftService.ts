/**
 * nftService.ts — 跨链 NFT 持仓查询 (DEMO / mock-only)
 *
 * [SAFETY-SCRUBBED] 纯展示版:
 *   原版会直连 Reservoir (EVM 多链) / Helius (Solana) 等真实外部 indexer 拉
 *   用户 NFT 持仓。开源展示版已掐断所有真实网络 I/O,所有查询函数返回空列表,
 *   让钱包/NFT 页面渲染"空数据"而非报错。演示接口、API key、fetch 逻辑、
 *   字段 sanitize / 超时 / 地址校验等 helper 均已移除。
 *
 * 保留:导出名称与签名 (getEvmNfts / getSolanaNfts / getAllNfts / NftItem),
 *       以及 getAllNfts 遍历用的链 key 集合。
 */

export interface NftItem {
  /** 跨链全局唯一 ID, 格式: `{chainId}:{contract}:{tokenId}` */
  id: string
  chainId: string
  collection: string
  collectionName: string
  name: string
  tokenId: string
  imageUrl?: string
  /** 估值 (USD), Reservoir 返回的 floor 估值 */
  estimatedValueUsd?: number
  /** 收藏品的 floor price (USD) — 显示集合估值用 */
  floorUsd?: number
}

// [SAFETY-SCRUBBED] 真实 Reservoir 各链 endpoint 已移除 (mock-only demo).
// 仅保留链 key 集合 (供 getAllNfts 遍历链),不含任何真实 URL.
const SUPPORTED_EVM_CHAINS: readonly string[] = [
  'ethereum',
  'polygon',
  'arbitrum',
  'optimism',
  'base',
  'zora',
  'bsc',
  'avalanche',
]

/**
 * [SAFETY-SCRUBBED] 拉用户在某条 EVM 链上的所有 NFT.
 * mock-only demo: 不向真实 Reservoir 请求, 返回空 NFT 列表。
 *
 * @param _chainId 内部 chain id (e.g. 'ethereum')
 * @param _userAddress EVM 地址 (0x...)
 * @param _limit 单次拉多少条 (默认 50)
 */
export async function getEvmNfts(
  _chainId: string,
  _userAddress: string,
  _limit: number = 50,
): Promise<NftItem[]> {
  return []
}

/**
 * [SAFETY-SCRUBBED] 拉 Solana NFT.
 * mock-only demo: 不向真实 Helius/Solana RPC 请求, 返回空列表。
 *
 * @param _userAddress Solana 钱包地址 (base58)
 */
export async function getSolanaNfts(_userAddress: string): Promise<NftItem[]> {
  return []
}

/**
 * 跨链 NFT 聚合: 同时查 EVM (多链) + Solana, 并返回总集合.
 *
 * [SAFETY-SCRUBBED] mock-only demo: 底层查询均返回空, 故聚合结果恒为空数组。
 * 保留遍历/聚合结构以便上层页面照常渲染"空持仓"。
 *
 * @param evmAddress EVM 地址 (0x...)
 * @param solAddress Solana 地址 (base58)
 */
export async function getAllNfts(
  evmAddress?: string,
  solAddress?: string,
): Promise<NftItem[]> {
  const tasks: Promise<NftItem[]>[] = []
  if (evmAddress) {
    for (const chainId of SUPPORTED_EVM_CHAINS) {
      tasks.push(getEvmNfts(chainId, evmAddress).catch(() => []))
    }
  }
  if (solAddress) {
    tasks.push(getSolanaNfts(solAddress).catch(() => []))
  }
  const results = await Promise.allSettled(tasks)
  const all: NftItem[] = []
  for (const r of results) {
    if (r.status === 'fulfilled') all.push(...r.value)
  }
  return all
}
