<template>
  <div class="scope-nft">
    <div class="phone">
      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">我的 NFT</div>
          </div>
          <div class="top-icons">
            <span class="search-icon" @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          </div>
        </div>

        <!-- 概览卡片 -->
        <div class="overview-card">
          <div class="overview-label">NFT 总价值</div>
          <div class="overview-value">{{ totalValue }}</div>
          <div class="overview-sub">共 {{ nftCount }} 个 NFT</div>
        </div>

        <!-- 分类标签 -->
        <div class="tabs">
          <span 
            v-for="tab in tabs" 
            :key="tab.id"
            :class="{ active: activeTab === tab.id }"
            @click="switchTab(tab.id)">
            {{ tab.label }}
          </span>
        </div>

        <!-- 收藏品 -->
        <div class="group" v-if="activeTab === 'collection'">
          <div class="group-title">收藏品</div>
          
          <div class="collection-grid">
            <div 
              v-for="collection in collections" 
              :key="collection.id"
              class="collection-card" 
              @click="goToCollection(collection.id)">
              <div class="collection-icon">{{ collection.icon }}</div>
              <div class="collection-name">{{ collection.name }}</div>
              <div class="collection-count">{{ collection.count }}</div>
            </div>
          </div>
        </div>

        <!-- 单个 NFT -->
        <div class="group" v-if="activeTab === 'single'">
          <div class="group-title">单个 NFT</div>
          
          <div class="nft-grid">
            <div 
              v-for="nft in singleNfts" 
              :key="nft.id"
              class="nft-card" 
              @click="goToNftDetail(nft.id)">
              <div class="nft-image">{{ nft.image }}</div>
              <div class="nft-name">{{ nft.name }}</div>
              <div class="nft-value">{{ fiat.symbol.value }}{{ nft.value }}</div>
            </div>
          </div>
        </div>

        <!-- 市场 -->
        <div class="group" v-if="activeTab === 'market'">
          <div class="group-title">NFT 市场</div>
          
          <div 
            v-for="item in marketItems" 
            :key="item.id"
            class="market-row" 
            @click="goToMarketItem(item.id)">
            <div class="market-left">
              <div class="market-icon">{{ item.icon }}</div>
              <div>
                <div class="market-name">{{ item.name }}</div>
                <div class="market-desc">{{ item.description }}</div>
              </div>
            </div>
            <div class="market-right">
              <div class="market-volume">{{ item.volume }}</div>
              <div class="market-items">{{ item.items }}</div>
            </div>
          </div>
        </div>

        <!-- 空状态 (统一 EmptyState) -->
        <EmptyState
          v-if="showEmptyState"
          preset="list"
          title="暂无 NFT 资产"
          desc="购买或铸造你的第一个 NFT"
          action-label="探索 NFT 市场"
          :action-fn="goToMarketplace"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { useFiat } from '../utils/useFiat'
import EmptyState from '@/components/EmptyState.vue'
import { api } from '../api/backend'

const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

// 后端数据 (演示数据源, ordinals NFT 走同一渠道)
// v3.3: totalValue 改为 computed 响应货币切换, sumCnyRaw 存 CNY 纯数值
const sumCnyRaw = ref(0)
const nftCount = ref(0)

const tabs = [
  { id: 'collection', label: '收藏品' },
  { id: 'single', label: '单个 NFT' },
  { id: 'market', label: '市场' }
]
const activeTab = ref('collection')

const collections = ref<{ id: string; name: string; icon: string; count: string }[]>([])
// v3.3 全局货币响应
const fiat = useFiat()
const singleNfts = ref<{ id: string; name: string; image: string; value: string }[]>([])
const totalValue = computed<string>(() => {
  if (sumCnyRaw.value <= 0) {
    return singleNfts.value.length > 0 ? '- (价格表未接)' : '-'
  }
  return fiat.fromCny(sumCnyRaw.value, { fractionDigits: 2 })
})

const loadNfts = async () => {
  const addr = walletStore.account?.address
  if (!addr) return
  try {
    const j = await api.brc20TransferableByAddress(addr)
    const items = (j?.items ?? []) as any[]
    // 单个 NFT 列表
    singleNfts.value = items.map((it: any) => ({
      id: it.inscription_id ?? '',
      name: `${String(it.tick ?? 'NFT').toUpperCase()} #${String(it.inscription_id ?? '').slice(-6)}`,
      image: '🟡',
      value: String(it.amount ?? '-'),
    }))
    // 按 tick 分组成 collections
    const byTick: Record<string, number> = {}
    for (const it of items) {
      const t = String(it.tick ?? 'unknown').toUpperCase()
      byTick[t] = (byTick[t] ?? 0) + 1
    }
    collections.value = Object.entries(byTick).map(([name, count]) => ({
      id: name, name, icon: '🟡', count: String(count),
    }))
    nftCount.value = items.length
    // 总价值 — 按 tick 从 listPairs 拿 mark price 加权求和
    let sumCny = 0
    try {
      const { pairs } = await api.listPairs()
      const priceMap: Record<string, number> = {}
      for (const p of pairs ?? []) {
        const t = String((p as any).base_asset ?? (p as any).base ?? '').toUpperCase()
        priceMap[t] = Number((p as any).last_price ?? (p as any).price ?? 0)
      }
      for (const it of items) {
        const tick = String(it.tick ?? '').toUpperCase()
        const amt = Number(it.amount ?? 0)
        const px = priceMap[tick] ?? 0
        if (amt > 0 && px > 0) sumCny += amt * px
      }
    } catch { /* ignore */ }
    sumCnyRaw.value = sumCny
  } catch { /* 后端没起就保持空 */ }
}
onMounted(loadNfts)

// 跨链 NFT 持仓 (EVM + Solana, 通过 Reservoir / Helius)
const evmNfts = ref<Array<{ id: string; chainId: string; name: string; image: string; collection: string; floor: string }>>([])
const loadCrossChainNfts = async () => {
  try {
    const evmSvc = await import('../wallet/evm/evmService')
    const evmAddr = evmSvc.getAddress()
    let solAddr: string | undefined
    try {
      const { call: solCall } = await import('../wallet/sol/solProxy')
      solAddr = await solCall<string>('getAddress')
    } catch { /* sol 未解锁 */ }

    if (!evmAddr && !solAddr) return

    const { getAllNfts } = await import('../services/nftService')
    const nfts = await getAllNfts(evmAddr, solAddr)
    evmNfts.value = nfts.map(n => ({
      id: n.id,
      chainId: n.chainId,
      name: n.name,
      image: n.imageUrl ?? '',
      collection: n.collectionName ?? '',
      floor: n.floorUsd ? `$${n.floorUsd.toFixed(2)}` : '',
    }))
    // 把跨链 NFT 也加到 singleNfts 里 (合并显示)
    if (nfts.length > 0) {
      const merged = nfts.slice(0, 50).map(n => ({
        id: n.id,
        name: n.name,
        image: n.imageUrl || '🖼',
        value: n.floorUsd ? `$${n.floorUsd.toFixed(2)}` : '-',
      }))
      singleNfts.value = [...singleNfts.value, ...merged]
      nftCount.value = (nftCount.value || 0) + nfts.length
      // 按 collection 去重
      const colMap: Record<string, number> = {}
      for (const n of nfts) {
        const k = n.collectionName || n.collection
        colMap[k] = (colMap[k] ?? 0) + 1
      }
      const newCols = Object.entries(colMap).map(([name, count]) => ({
        id: name, name, icon: '🖼', count: String(count),
      }))
      collections.value = [...collections.value, ...newCols]
    }
  } catch (err) {
    console.warn('[nft] cross-chain load failed:', err)
  }
}
onMounted(loadCrossChainNfts)

// NFT 市场聚合 — 实数据需 OpenSea / Blur API key, 默认空 + 提示用户配置
// 后端 .env 加 OPENSEA_API_KEY / BLUR_API_KEY 后, 由 backend 代理拉取避免 key 泄漏
const marketItems = ref<{ id: string; name: string; description: string; icon: string; volume: string; items: string }[]>([])
const loadMarkets = async () => {
  try {
    const fn = (api as any).listNftMarkets
    const j = typeof fn === 'function' ? await fn() : null
    if (j?.markets?.length) {
      marketItems.value = j.markets.map((m: any) => ({
        id: m.id ?? m.name,
        name: m.name ?? '-',
        description: m.description ?? '-',
        icon: m.icon ?? '�',
        volume: m.volume ?? '-',
        items: m.items ?? '-',
      }))
    }
  } catch { /* 后端未起 / 未配置 API key, 显示 empty */ }
}
onMounted(loadMarkets)

// 空状态判断
const showEmptyState = computed(() => {
  switch (activeTab.value) {
    case 'collection': return collections.value.length === 0
    case 'single': return singleNfts.value.length === 0
    case 'market': return marketItems.value.length === 0
    default: return true
  }
})

// 方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const openSearch = () => {
  router.push('/search')
}

const switchTab = (tabId: string) => {
  activeTab.value = tabId
}

const goToCollection = (id: string) => {
}

const goToNftDetail = (id: string) => {
}

const goToMarketItem = (id: string) => {
}

const goToMarketplace = () => {
  // 跳转到 NFT 市场
}
</script>

<style scoped>
.scope-nft {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --green: #19c37d;
  --red: #f45b73;
  --blue: #F7931A;
  --purple: #9c27b0;
}

.scope-nft * {
  box-sizing: border-box;
}

.scope-nft {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-nft .phone {
  width: 393px;
  min-height: 852px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.scope-nft .content {
  padding: 10px 16px 40px;
}

.scope-nft .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-nft .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-nft .back {
  font-size: 28px;
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
}

.scope-nft .back:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.scope-nft .back:active {
  background-color: rgba(0, 0, 0, 0.1);
}

.scope-nft .title {
  font-size: 32px;
  font-weight: 900;
  letter-spacing: -0.5px;
}

.scope-nft .top-icons {
  display: flex;
  gap: 14px;
  font-size: 22px;
  color: #333;
}

.scope-nft .search-icon {
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  transition: all 0.2s;
}

.scope-nft .search-icon:hover {
  background-color: rgba(0, 0, 0, 0.05);
  transform: scale(1.1);
}

.scope-nft .search-icon:active {
  background-color: rgba(0, 0, 0, 0.1);
  transform: scale(0.95);
}

.scope-nft .overview-card {
  margin-top: 18px;
  /* (2026-05-12 ) 透明浅灰底; 原紫色阴影 rgba(156,39,176) P5 漏 → 极轻灰 */
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 24px;
  padding: 18px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.scope-nft .overview-label {
  font-size: 14px;
  color: var(--sub);
}

.scope-nft .overview-value {
  margin-top: 10px;
  font-size: 32px;
  font-weight: 900;
  letter-spacing: -1.1px;
  line-height: 0.95;
}

.scope-nft .overview-sub {
  margin-top: 10px;
  font-size: 14px;
  color: var(--sub);
}

.scope-nft .tabs {
  display: flex;
  gap: 20px;
  align-items: flex-end;
  margin-top: 20px;
  padding: 0 2px 10px;
  white-space: nowrap;
  overflow: hidden;
}

.scope-nft .tabs span {
  font-size: 20px;
  font-weight: 800;
  color: #9aa1ad;
  cursor: pointer;
  padding: 4px 0;
  position: relative;
}

.scope-nft .tabs .active {
  color: #111;
}

.scope-nft .tabs .active:after {
  content: "";
  position: absolute;
  left: 0;
  bottom: -10px;
  width: 24px;
  height: 5px;
  border-radius: 999px;
  background: #111;
}

.scope-nft .group {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  overflow: hidden;
}

.scope-nft .group-title {
  padding: 16px 18px 8px;
  font-size: 14px;
  color: var(--sub);
  font-weight: 700;
}

.scope-nft .collection-grid {
  padding: 16px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.scope-nft .collection-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 16px 12px;
  border-radius: 12px;
  transition: all 0.2s;
}

.scope-nft .collection-card:hover {
  background: var(--soft);
  transform: translateY(-2px);
}

.scope-nft .collection-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
}

.scope-nft .collection-name {
  font-size: 12px;
  font-weight: 800;
  text-align: center;
}

.scope-nft .collection-count {
  font-size: 11px;
  color: var(--sub);
}

.scope-nft .nft-grid {
  padding: 16px;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.scope-nft .nft-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  cursor: pointer;
  padding: 12px;
  border-radius: 12px;
  transition: all 0.2s;
}

.scope-nft .nft-card:hover {
  background: var(--soft);
  transform: translateY(-2px);
}

.scope-nft .nft-image {
  width: 100%;
  aspect-ratio: 1;
  border-radius: 12px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32px;
}

.scope-nft .nft-name {
  font-size: 14px;
  font-weight: 800;
  text-align: center;
}

.scope-nft .nft-value {
  font-size: 12px;
  color: var(--green);
  text-align: center;
  font-weight: 700;
}

.scope-nft .market-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border-top: 1px solid #F5F5F5;
  cursor: pointer;
  transition: background-color 0.2s;
}

.scope-nft .market-row:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.scope-nft .market-row:first-of-type {
  border-top: none;
}

.scope-nft .market-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.scope-nft .market-icon {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex: none;
}

.scope-nft .market-name {
  font-size: 16px;
  font-weight: 800;
  line-height: 1.1;
}

.scope-nft .market-desc {
  margin-top: 4px;
  font-size: 14px;
  color: var(--sub);
}

.scope-nft .market-right {
  text-align: right;
}

.scope-nft .market-volume {
  font-size: 16px;
  font-weight: 800;
  color: var(--purple);
}

.scope-nft .market-items {
  margin-top: 4px;
  font-size: 12px;
  color: var(--sub);
}

.scope-nft .empty-state {
  margin-top: 60px;
  text-align: center;
}

.scope-nft .empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.scope-nft .empty-title {
  font-size: 18px;
  font-weight: 800;
  margin-bottom: 8px;
}

.scope-nft .empty-sub {
  font-size: 14px;
  color: var(--sub);
  margin-bottom: 20px;
}

.scope-nft .empty-btn {
  background: var(--purple);
  color: white;
  border: none;
  border-radius: 12px;
  padding: 12px 24px;
  font-size: 16px;
  font-weight: 800;
  cursor: pointer;
}

@media (max-width: 399px) {
  .scope-nft .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-nft .collection-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .scope-nft .nft-grid {
    grid-template-columns: repeat(1, 1fr);
  }
  
  .scope-nft .market-row {
    padding: 14px 16px;
  }
  
  .scope-nft .market-icon {
    width: 38px;
    height: 38px;
    font-size: 16px;
  }
  
  .scope-nft .market-name {
    font-size: 15px;
  }
}
</style>