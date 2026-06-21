<template>
  <div class="nft-page">
    <PullToRefresh :on-refresh="onPullRefresh">
    <div class="phone">
      <div class="nft-content">
        <header class="nft-top">
          <button class="nft-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
          <h1 class="nft-title">NFT 收藏</h1>
          <button class="nft-view-toggle" @click="toggleView" :title="view === 'grid' ? '切换列表' : '切换网格'">
            {{ view === 'grid' ? '☰' : '⊞' }}
          </button>
        </header>

        <!-- 链筛选 -->
        <div class="nft-chain-filter">
          <button
            class="nft-chain-pill"
            :class="{ active: chainFilter === 'all' }"
            @click="chainFilter = 'all'">
            {{ t('common.all') }}
            <span class="nft-count-badge">{{ allNfts.length }}</span>
          </button>
          <button
            v-for="c in availableChains"
            :key="c.id"
            class="nft-chain-pill"
            :class="{ active: chainFilter === c.id }"
            @click="chainFilter = c.id">
            <span class="nft-chip" :style="{ background: c.bgGradient }">{{ c.emoji }}</span>
            <span>{{ c.shortName }}</span>
            <span class="nft-count-badge">{{ countByChain(c.id) }}</span>
          </button>
        </div>

        <!-- 类型筛选 -->
        <div class="nft-type-filter">
          <span
            v-for="t in typeFilters"
            :key="t.id"
            :class="{ active: typeFilter === t.id }"
            @click="typeFilter = t.id as any">
            {{ t.label }}
          </span>
        </div>

        <!-- NFT 网格 -->
        <div v-if="view === 'grid' && filteredNfts.length > 0" class="nft-grid">
          <div
            v-for="nft in filteredNfts"
            :key="nft.id"
            class="nft-grid-item"
            @click="onNftClick(nft)">
            <div class="nft-thumb" :style="{ background: nft.thumb }">
              <LazyImage v-if="nft.contentUrl" :src="nft.contentUrl" aspect="1/1" rounded="10px" class="nft-thumb-img" />
              <span class="nft-thumb-emoji">{{ nft.emoji }}</span>
              <span class="nft-thumb-chain" :style="{ background: nft.chain.bgGradient }" :title="nft.chain.name">
                {{ nft.chain.emoji }}
              </span>
            </div>
            <div class="nft-grid-info">
              <div class="nft-grid-name">{{ nft.name }}</div>
              <div class="nft-grid-collection">{{ nft.collection }}</div>
              <div class="nft-grid-price">{{ nft.floorPrice }}</div>
            </div>
          </div>
        </div>

        <!-- NFT 列表 -->
        <div v-else-if="view === 'list' && filteredNfts.length > 0" class="nft-list">
          <div
            v-for="nft in filteredNfts"
            :key="nft.id"
            class="nft-list-item"
            @click="onNftClick(nft)">
            <div class="nft-list-thumb" :style="{ background: nft.thumb }">
              <LazyImage v-if="nft.contentUrl" :src="nft.contentUrl" aspect="1/1" rounded="8px" class="nft-thumb-img" />
              <span class="nft-thumb-emoji">{{ nft.emoji }}</span>
            </div>
            <div class="nft-list-info">
              <div class="nft-list-name">
                <span>{{ nft.name }}</span>
                <span class="nft-list-chip" :style="{ background: nft.chain.bgGradient }">{{ nft.chain.emoji }}</span>
              </div>
              <div class="nft-list-collection">{{ nft.collection }}</div>
              <div class="nft-list-meta">
                <span class="nft-meta-label">{{ t('inscription.floor_price') }}</span>
                <span class="nft-meta-val">{{ nft.floorPrice }}</span>
                <span class="nft-meta-dot">·</span>
                <span class="nft-meta-label">#{{ nft.tokenId }}</span>
              </div>
            </div>
            <div class="nft-list-action">›</div>
          </div>
        </div>

        <!-- 空状态 (统一 EmptyState 组件) -->
        <EmptyState
          v-else
          preset="list"
          title="没有 NFT"
          desc="在该筛选下没有找到任何收藏品"
          action-label="逛 DApp 市场"
          action-to="/dapp/browser"
        />

        <!-- 总览 -->
        <div v-if="filteredNfts.length > 0" class="nft-summary">
          <div class="nft-summary-row">
            <span>共</span>
            <span class="nft-summary-num">{{ filteredNfts.length }}</span>
            <span>个 NFT</span>
          </div>
          <div class="nft-summary-row">
            <span>估值合计</span>
            <span class="nft-summary-fiat">{{ fiat.fromCny(totalFloor, { fractionDigits: 2 }) }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- NFT 详情 sheet -->
    <div v-if="selectedNft" class="nft-mask" @click="selectedNft = null">
      <div class="nft-detail-sheet" @click.stop>
        <div class="nft-handle"></div>
        <div class="nft-detail-thumb" :style="{ background: selectedNft.thumb }">
          <span class="nft-detail-emoji">{{ selectedNft.emoji }}</span>
        </div>
        <div class="nft-detail-name">{{ selectedNft.name }}</div>
        <div class="nft-detail-collection">
          {{ selectedNft.collection }} · #{{ selectedNft.tokenId }}
        </div>

        <div class="nft-detail-grid">
          <div class="nft-detail-cell">
            <span class="nft-cell-label">所在链</span>
            <span class="nft-cell-val">{{ selectedNft.chain.name }}</span>
          </div>
          <div class="nft-detail-cell">
            <span class="nft-cell-label">{{ t('common.type') }}</span>
            <span class="nft-cell-val">{{ selectedNft.standard }}</span>
          </div>
          <div class="nft-detail-cell">
            <span class="nft-cell-label">{{ t('inscription.floor_price') }}</span>
            <span class="nft-cell-val">{{ selectedNft.floorPrice }}</span>
          </div>
          <div class="nft-detail-cell">
            <span class="nft-cell-label">最近成交</span>
            <span class="nft-cell-val">{{ selectedNft.lastSale }}</span>
          </div>
        </div>

        <div class="nft-detail-actions">
          <button class="nft-act-btn" @click="onSendNft">↑ 发送</button>
          <button class="nft-act-btn" @click="onListSell">💰 挂卖</button>
          <button class="nft-act-btn" @click="onViewExplorer">🔍 浏览器</button>
        </div>

        <button class="nft-close-btn" @click="selectedNft = null">{{ t('nav.close') }}</button>
      </div>
    </div>
    </PullToRefresh>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useChainStore } from '@/stores/useChainStore'
import { useWalletStore } from '@/stores/useWalletStore'
import { useFiat } from '@/utils/useFiat'
import { CHAIN_MAP, type ChainConfig } from '@/config/chains'
import { api, isIndexerEnabled } from '@/api/backend'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import EmptyState from '@/components/EmptyState.vue'
import PullToRefresh from '@/components/PullToRefresh.vue'
import LazyImage from '@/components/LazyImage.vue'
import { useT } from '@/i18n'

const { t } = useT()


async function onPullRefresh() {
  await Promise.all([loadInscriptionNfts(), loadEvmNfts()])
}




const router = useRouter()
const route = useRoute()
const chainStore = useChainStore()
const walletStore = useWalletStore()
const fiat = useFiat()

type NftItem = {
  id: string
  name: string
  collection: string
  tokenId: string
  emoji: string
  thumb: string
  contentUrl: string
  chain: ChainConfig
  floorPrice: string
  lastSale: string
  standard: string
  type: 'inscription' | 'erc721' | 'erc1155' | 'spl'
}

const allNfts = ref<NftItem[]>([])
const nftLoading = ref(false)

async function loadInscriptionNfts() {
  const addr = walletStore.account?.address
  if (!addr || !isIndexerEnabled()) return
  nftLoading.value = true
  try {
    const r = await api.brc20TransferableByAddress(addr)
    const items = (r.items ?? []).map((item, _i) => ({
      id: item.inscription_id,
      name: `${item.ticker} #${item.created_height}`,
      collection: `BRC-20 ${item.ticker}`,
      tokenId: String(item.created_height),
      emoji: '₿',
      thumb: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
      contentUrl: `https://ordinals.com/content/${item.inscription_id}`,
      chain: CHAIN_MAP.bitcoin,
      floorPrice: `${item.amount} ${item.ticker}`,
      lastSale: '—',
      standard: 'Inscription',
      type: 'inscription' as const,
    }))
    allNfts.value = items
  } catch { /* 静默 */ }
  nftLoading.value = false
}

// 链筛选
const chainFilter = ref<string>('all')
const availableChains = computed<ChainConfig[]>(() => {
  // 仅显示当前钱包持有 NFT 的链
  const chainIds = new Set(allNfts.value.map(n => n.chain.id))
  return chainStore.allChains.filter(c => chainIds.has(c.id))
})

function countByChain(id: string) {
  return allNfts.value.filter(n => n.chain.id === id).length
}

// 类型筛选
const typeFilter = ref<'all' | 'inscription' | 'erc721' | 'spl'>('all')
const typeFilters = [
  { id: 'all',          label: '全部' },
  { id: 'inscription',  label: '铭文' },
  { id: 'erc721',       label: 'ERC-721' },
  { id: 'spl',          label: 'Solana' },
]

// 视图切换
const view = ref<'grid' | 'list'>('grid')
function toggleView() {
  haptic.tap()
  view.value = view.value === 'grid' ? 'list' : 'grid'
}

// 过滤
const filteredNfts = computed(() => {
  return allNfts.value.filter(n => {
    if (chainFilter.value !== 'all' && n.chain.id !== chainFilter.value) return false
    if (typeFilter.value !== 'all' && n.type !== typeFilter.value) return false
    return true
  })
})

const totalFloor = computed(() => {
  return filteredNfts.value.length
})

// === 详情 sheet ===
const selectedNft = ref<NftItem | null>(null)

function onNftClick(nft: NftItem) {
  haptic.tap()
  selectedNft.value = nft
}
function onSendNft() {
  haptic.tap()
  if (!selectedNft.value) return
  // BRC-20 inscription 走旧的 brc20 send 路径
  if (selectedIns()) {
    router.push({ path: '/send/brc20', query: { ticker: selectedNft.value.collection?.replace('BRC-20 ', '') } })
    selectedNft.value = null
    return
  }
  // EVM ERC-721 / ERC-1155: 跳到通用 NftSendPage
  if (selectedNft.value.type === 'erc721' || selectedNft.value.type === 'erc1155') {
    // id 格式: `${chainId}:${contract}:${tokenId}` (来自 nftService)
    const parts = selectedNft.value.id.split(':')
    if (parts.length >= 3) {
      const [chain, contract, tokenId] = parts
      router.push({
        path: '/send/nft',
        query: {
          chain,
          contract,
          tokenId,
          standard: selectedNft.value.type,
          name: selectedNft.value.name,
        },
      })
      selectedNft.value = null
      return
    }
  }
  // Solana SPL / 其他: 待实现
  toast.info('该 NFT 类型暂不支持发送')
  selectedNft.value = null
}
function onListSell() {
  haptic.tap()
  if (selectedIns()) {
    router.push({ path: '/inscription/list', query: { ticker: selectedNft.value?.collection?.replace('BRC-20 ', '') } })
  } else {
    toast.info('NFT 挂卖开发中')
  }
  selectedNft.value = null
}
function selectedIns() {
  return selectedNft.value?.type === 'inscription'
}
function onViewExplorer() {
  if (!selectedNft.value) return
  window.open(selectedNft.value.chain.explorer, '_blank', 'noopener,noreferrer')
}

function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}

/**
 * 拉 EVM 链上 NFT (Reservoir 公共 API).
 * 仅在 evmStore.address 存在时调用; 失败静默.
 */
async function loadEvmNfts() {
  try {
    const evmSvc = await import('../wallet/evm/evmService')
    const evmAddr = evmSvc.getAddress()
    if (!evmAddr) return
    const { getEvmNfts } = await import('../services/nftService')

    const supportedChains = ['ethereum', 'polygon', 'arbitrum', 'optimism', 'base', 'bsc']
    const all = await Promise.all(
      supportedChains.map(cid => getEvmNfts(cid, evmAddr).catch(() => []))
    )
    const flat: NftItem[] = []
    for (const list of all) {
      for (const n of list) {
        const chainCfg = CHAIN_MAP[n.chainId]
        if (!chainCfg) continue
        flat.push({
          id: n.id,  // {chainId}:{contract}:{tokenId} - NftSendPage 解析用
          name: n.name,
          collection: n.collectionName || n.collection,
          tokenId: n.tokenId,
          emoji: '🖼️',
          thumb: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
          contentUrl: n.imageUrl ?? '',
          chain: chainCfg,
          floorPrice: typeof n.floorUsd === 'number' ? `${n.floorUsd.toFixed(2)}` : '—',
          lastSale: '—',
          standard: 'ERC-721',
          type: 'erc721',
        })
      }
    }
    if (flat.length > 0) {
      allNfts.value = [...allNfts.value, ...flat]
    }
  } catch (err) {
    console.warn('[nft] EVM loader failed:', err)
  }
}

onMounted(() => {
  loadInscriptionNfts()
  loadEvmNfts()
})
</script>

<style scoped>
.nft-page { background: var(--bg); color: var(--text); min-height: 100%; }
.nft-page .phone { background: var(--bg); }
.nft-content { padding: 0 14px 32px; }

.nft-top {
  display: grid;
  grid-template-columns: 32px 1fr 32px;
  align-items: center;
  padding: 12px 0;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 5;
}
.nft-back, .nft-view-toggle {
  width: 32px; height: 32px;
  border: none;
  background: transparent;
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
  cursor: pointer;
  border-radius: 999px;
}
.nft-back:active, .nft-view-toggle:active { background: var(--soft); transform: scale(0.95); }
.nft-title { font-size: 16px; font-weight: 800; margin: 0; text-align: center; }

/* 链筛选 */
.nft-chain-filter {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding: 4px 0 8px;
  margin-bottom: 6px;
  scrollbar-width: none;
}
.nft-chain-filter::-webkit-scrollbar { display: none; }
.nft-chain-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
  color: var(--text);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: all 0.15s;
}
.nft-chain-pill:active { transform: scale(0.97); }
.nft-chain-pill.active {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  border-color: #F7931A;
}
.nft-chip {
  width: 18px; height: 18px;
  border-radius: 5px;
  display: grid;
  place-items: center;
  font-size: 10px;
  color: #fff;
  font-weight: 900;
}
.nft-count-badge {
  font-size: 10px;
  font-weight: 800;
  background: rgba(0,0,0,0.06);
  padding: 1px 5px;
  border-radius: 999px;
  margin-left: 2px;
}
.nft-chain-pill.active .nft-count-badge {
  background: rgba(247, 147, 26, 0.15);
}

/* 类型筛选 */
.nft-type-filter {
  display: flex;
  gap: 16px;
  border-bottom: 1px solid var(--line);
  padding: 4px 4px 8px;
  margin-bottom: 12px;
}
.nft-type-filter span {
  font-size: 13px;
  font-weight: 700;
  color: var(--sub);
  cursor: pointer;
  padding: 6px 0;
  position: relative;
}
.nft-type-filter .active {
  color: var(--text);
  font-weight: 800;
}
.nft-type-filter .active::after {
  content: '';
  position: absolute;
  left: 0; right: 0;
  bottom: -9px;
  height: 3px;
  border-radius: 2px;
  background: linear-gradient(90deg, #F7931A, #F7931A);
}

/* 网格视图 */
.nft-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.nft-grid-item {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  overflow: hidden;
  cursor: pointer;
  transition: all 0.15s;
}
.nft-grid-item:active { transform: scale(0.98); }
.nft-thumb {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  font-size: 56px;
}
.nft-thumb-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  z-index: 1;
}
.nft-thumb-emoji { z-index: 2; position: relative; }
.nft-thumb-chain {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 24px; height: 24px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  color: #fff;
  font-weight: 900;
  font-size: 12px;
  box-shadow: 0 2px 6px rgba(0,0,0,0.18);
}
.nft-grid-info {
  padding: 10px 12px;
}
.nft-grid-name {
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nft-grid-collection {
  font-size: 10px;
  color: var(--sub);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nft-grid-price {
  font-size: 12px;
  font-weight: 700;
  color: #C76E0A;
  margin-top: 6px;
}

/* 列表视图 */
.nft-list { display: grid; gap: 8px; }
.nft-list-item {
  display: grid;
  grid-template-columns: 60px 1fr 24px;
  gap: 12px;
  align-items: center;
  padding: 10px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
}
.nft-list-item:active { background: var(--soft); }
.nft-list-thumb {
  width: 60px; height: 60px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-size: 30px;
}
.nft-list-info { min-width: 0; overflow: hidden; }
.nft-list-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nft-list-chip {
  width: 18px; height: 18px;
  border-radius: 5px;
  display: inline-grid;
  place-items: center;
  color: #fff;
  font-weight: 900;
  font-size: 10px;
  flex-shrink: 0;
}
.nft-list-collection {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
}
.nft-list-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--sub);
  margin-top: 4px;
}
.nft-meta-val { color: #C76E0A; font-weight: 700; }
.nft-meta-dot { color: var(--line); }
.nft-list-action { font-size: 18px; color: var(--sub); }

/* 空状态 */
.nft-empty {
  text-align: center;
  padding: 60px 20px;
}
.nft-empty-icon { font-size: 56px; margin-bottom: 12px; opacity: 0.6; }
.nft-empty-title { font-size: 14px; font-weight: 800; color: var(--text); margin-bottom: 6px; }
.nft-empty-sub { font-size: 12px; color: var(--sub); margin-bottom: 24px; }
.nft-empty-btn {
  padding: 10px 20px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.15);
}

/* 总览 */
.nft-summary {
  margin-top: 18px;
  padding: 12px 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.06), rgba(247, 147, 26, 0.02));
  border-left: 3px solid #F7931A;
  border-radius: 10px;
}
.nft-summary-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 0;
  font-size: 12px;
  color: var(--sub);
}
.nft-summary-row:last-child {
  font-size: 13px;
  font-weight: 800;
  padding-top: 8px;
  border-top: 1px dashed rgba(247, 147, 26, 0.2);
  margin-top: 4px;
}
.nft-summary-num { color: var(--text); font-weight: 900; padding: 0 4px; }
.nft-summary-fiat { color: #C76E0A; }

/* 详情 sheet */
.nft-mask {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.6);
  z-index: 200;
  display: flex;
  align-items: flex-end;
}
:root.is-desktop .nft-mask { position: absolute; }
.nft-detail-sheet {
  width: 100%;
  background: var(--card);
  color: var(--text);
  border-radius: 18px 18px 0 0;
  padding: 8px 18px 22px;
  max-height: 92vh;
  overflow-y: auto;
}
.nft-handle {
  width: 40px; height: 4px;
  background: var(--line);
  border-radius: 2px;
  margin: 0 auto 16px;
}
.nft-detail-thumb {
  width: 100%;
  aspect-ratio: 1;
  max-height: 280px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  margin-bottom: 14px;
}
.nft-detail-emoji {
  font-size: 100px;
}
.nft-detail-name {
  font-size: 18px;
  font-weight: 900;
  color: var(--text);
  margin-bottom: 4px;
}
.nft-detail-collection {
  font-size: 12px;
  color: var(--sub);
  margin-bottom: 16px;
}
.nft-detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 16px;
}
.nft-detail-cell {
  background: var(--soft);
  border-radius: 10px;
  padding: 10px 12px;
}
.nft-cell-label { display: block; font-size: 10px; color: var(--sub); }
.nft-cell-val { display: block; font-size: 13px; font-weight: 800; margin-top: 2px; color: var(--text); }
.nft-detail-actions {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 12px;
}
.nft-act-btn {
  padding: 12px 8px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card);
  color: var(--text);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.nft-act-btn:active { transform: scale(0.97); background: var(--soft); }
.nft-close-btn {
  width: 100%;
  padding: 12px;
  border: none;
  border-radius: 12px;
  background: var(--soft);
  color: var(--text);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}
</style>
