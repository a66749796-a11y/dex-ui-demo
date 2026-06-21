<template>
  <div class="defi-page">
    <!-- 顶部栏 -->
    <div class="defi-topbar">
      <div class="defi-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
      <div class="defi-topbar-title">DeFi</div>
      <span class="defi-search" @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
    </div>

    <!-- 演示提示 -->
    <div class="defi-dev-banner">
      DeFi 为演示模块, 数据均为占位, 不构成任何投资建议.
    </div>

    <!-- 概览卡片 -->
    <div class="defi-hero">
      <div class="defi-hero-label">DeFi 总览</div>
      <div class="defi-hero-value">{{ totalValue }}</div>
      <div class="defi-hero-sub">今日数据 {{ todayEarnings }}</div>
    </div>

    <!-- 分类标签 -->
    <div class="defi-tabs">
      <span
        v-for="tab in tabs"
        :key="tab.id"
        :class="{ active: activeTab === tab.id }"
        @click="switchTab(tab.id)">{{ tab.label }}</span>
    </div>

    <!-- 借贷 -->
    <div class="defi-card" v-if="activeTab === 'lending'">
      <div class="defi-card-title">借贷演示</div>
      <div class="defi-row" v-for="item in lendingItems" :key="item.id" @click="goToLending(item.id)">
        <!-- 币种项 (symbol 存在) 走 TokenIcon 拿真图; 协议/类别项保留 emoji 圈. -->
        <TokenIcon v-if="item.symbol" :symbol="item.symbol" kind="brc20" :size="40" class="defi-icon" />
        <div v-else class="defi-icon">{{ item.icon }}</div>
        <div class="defi-info">
          <div class="defi-name">{{ item.name }}</div>
          <div class="defi-desc">{{ item.description }}</div>
        </div>
        <div class="defi-metric">
          <div class="defi-apy">{{ item.apy }}</div>
          <div class="defi-tvl">{{ item.tvl }}</div>
        </div>
      </div>
    </div>

    <!-- 质押 -->
    <div class="defi-card" v-if="activeTab === 'staking'">
      <div class="defi-card-title">质押演示</div>
      <div class="defi-row" v-for="item in stakingItems" :key="item.id" @click="goToStaking(item.id)">
        <TokenIcon v-if="item.symbol" :symbol="item.symbol" kind="brc20" :size="40" class="defi-icon" />
        <div v-else class="defi-icon">{{ item.icon }}</div>
        <div class="defi-info">
          <div class="defi-name">{{ item.name }}</div>
          <div class="defi-desc">{{ item.description }}</div>
        </div>
        <div class="defi-metric">
          <div class="defi-apy">{{ item.apy }}</div>
          <div class="defi-tvl">{{ item.tvl }}</div>
        </div>
      </div>
    </div>

    <!-- 交易 -->
    <div class="defi-card" v-if="activeTab === 'dex'">
      <div class="defi-card-title">去中心化交易</div>
      <div class="defi-row" v-for="item in dexItems" :key="item.id" @click="goToDex(item.id)">
        <div class="defi-icon">{{ item.icon }}</div>
        <div class="defi-info">
          <div class="defi-name">{{ item.name }}</div>
          <div class="defi-desc">{{ item.description }}</div>
        </div>
        <div class="defi-metric">
          <div class="defi-apy" style="color: var(--color-blue, #F7931A);">{{ item.volume }}</div>
          <div class="defi-tvl">{{ item.pairs }} 交易对</div>
        </div>
      </div>
    </div>

    <!-- 空状态 (统一 EmptyState) -->
    <EmptyState
      v-if="showEmptyState"
      preset="list"
      title="暂无 DeFi 数据"
      desc="DeFi 演示模块"
      action-label="探索 DeFi"
      :action-fn="goToExplore"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { usePriceStore } from '../stores/usePriceStore'
import { useFiat } from '../utils/useFiat'
import EmptyState from '@/components/EmptyState.vue'
import TokenIcon from '@/components/TokenIcon.vue'

const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()
const priceStore = usePriceStore()

// 总资产 (v3.3 跟随全局货币切换)
const fiat = useFiat()
const totalValue = computed(() => {
  const sats = walletStore.balance?.total ?? 0
  const btc = sats / 1e8
  return btc > 0 ? fiat.fromBtc(btc, { fractionDigits: 2 }) : '—'
})
const todayEarnings = ref('— (演示)')

// [SAFETY-SCRUBBED] 原本会 fetch DefiLlama (https://api.llama.fi/protocol/{slug}) 拉真实 TVL.
//   本 demo 为 mock-only, 不连任何第三方数据源: 直接返回 null (UI 显 "—"), 不发任何网络请求.
//   保留导出签名供调用方使用.
async function fetchLlamaTvl(_slug: string): Promise<number | null> {
  return null
}

function fmtTvl(usd: number | null): string {
  if (usd == null || !Number.isFinite(usd) || usd <= 0) return '—'
  // USD → CNY (粗略 7.2 兜底, 跟 priceStore.toCny 对齐)
  const cny = usd * 7.2
  if (cny >= 1e8) return '¥' + (cny / 1e8).toFixed(1) + '亿'
  if (cny >= 1e4) return '¥' + (cny / 1e4).toFixed(0) + '万'
  return '¥' + cny.toFixed(0)
}

async function loadDefiLlamaTvls() {
  // 各 DEX 协议 slug, 与 dexItems 一一对应.
  const dexSlugs: Record<string, string> = {
    dex1: 'uniswap',
    dex2: 'curve-finance',
    dex3: 'sushiswap',
  }
  await Promise.all(Object.entries(dexSlugs).map(async ([id, slug]) => {
    const tvl = await fetchLlamaTvl(slug)
    const item = dexItems.value.find(x => x.id === id)
    if (item) item.volume = fmtTvl(tvl)
  }))
}

onMounted(() => {
  priceStore.start()
  if (walletStore.isConnected) walletStore.getBalance()
  // 异步接 DeFi TVL, 不阻塞主渲染.
  void loadDefiLlamaTvls()
})

const tabs = [
  { id: 'lending', label: '借贷' },
  { id: 'staking', label: '质押' },
  { id: 'dex', label: '交易' }
]
const activeTab = ref('lending')

// DeFi 入口卡片 — 真 APY/TVL 数据需要接 DefiLlama / 各协议 subgraph 等第三方数据源.
// 当前未集成, APY/TVL 全部显 '—' 占位, 不再硬编码 8.5% APY / ¥1.2B 等假数据误导用户.
// 卡片本身仍可用 (点击跳转协议官网); 后续可调 DefiLlama API (https://api.llama.fi/protocols) 真接.
// `symbol` 字段 — 传给 TokenIcon 拿真 logo. 不传表示是协议/类别图标 (DEX), 保留 emoji.
const lendingItems = ref<Array<{ id: string; name: string; description: string; icon: string; symbol?: string; apy: string; tvl: string }>>([
  { id: 'lend1', name: 'BTC 借贷', description: '比特币借贷市场',     icon: '₿', symbol: 'BTC',  apy: '—', tvl: '—' },
  { id: 'lend2', name: 'DEMO 借贷', description: '小比特币借贷市场',  icon: 'Ⓢ', symbol: 'DEMO', apy: '—', tvl: '—' },
  { id: 'lend3', name: 'SATS 借贷', description: '聪借贷市场',         icon: 'S', symbol: 'SATS', apy: '—', tvl: '—' },
])

const stakingItems = ref<Array<{ id: string; name: string; description: string; icon: string; symbol?: string; apy: string; tvl: string }>>([
  { id: 'stake1', name: 'BTC 质押',      description: '比特币质押演示',    icon: '₿', symbol: 'BTC',  apy: '—', tvl: '—' },
  { id: 'stake2', name: 'DEMO 质押',     description: '小比特币质押演示',  icon: 'Ⓢ', symbol: 'DEMO', apy: '—', tvl: '—' },
  { id: 'stake3', name: 'DEX 代币质押',  description: '交易平台代币质押演示',  icon: '🔄', apy: '—', tvl: '—' },  // 类别图标, 无 symbol
])

const dexItems = ref([
  { id: 'dex1', name: 'Uniswap V3', description: '以太坊 DEX',  icon: '🦄', volume: '—', pairs: '—' },
  { id: 'dex2', name: 'Curve',      description: '稳定币交易',  icon: '📈', volume: '—', pairs: '—' },
  { id: 'dex3', name: 'SushiSwap',  description: '多链 DEX',    icon: '🍣', volume: '—', pairs: '—' },
])

// 空状态判断
const showEmptyState = computed(() => {
  switch (activeTab.value) {
    case 'lending': return lendingItems.value.length === 0
    case 'staking': return stakingItems.value.length === 0
    case 'dex': return dexItems.value.length === 0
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

const goToLending = (id: string) => {
}

const goToStaking = (id: string) => {
}

const goToDex = (id: string) => {
}

const goToExplore = () => {
  // 跳转到探索页面
}
</script>

<style scoped>
.defi-page {
  padding: 0 16px 32px;
  min-height: 100vh;
  background: var(--color-bg, #F5F5F5);
}

/* TopBar */
.defi-topbar {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 0 8px; position: sticky; top: 0;
  background: var(--color-bg, #F5F5F5); z-index: 10;
}
.defi-back {
  width: 36px; height: 36px; border-radius: 50%;
  background: var(--color-soft, #F5F5F5);
  display: flex; align-items: center; justify-content: center;
  font-size: 22px; font-weight: 900; cursor: pointer; flex: none;
}
.defi-back:active { background: var(--color-line, #EAECEF); }
.defi-topbar-title { font-size: 18px; font-weight: 900; flex: 1; }
.defi-search {
  width: 36px; height: 36px; border-radius: 50%;
  background: var(--color-soft, #F5F5F5);
  display: flex; align-items: center; justify-content: center;
  font-size: 18px; cursor: pointer;
}
.defi-search:active { background: var(--color-line, #EAECEF); }

/* Dev Banner */
.defi-dev-banner {
  background: #fffbf0; border: 1px solid #ffe0a0;
  border-radius: 12px; padding: 10px 14px;
  font-size: 12px; line-height: 1.6; color: #8a5a00;
  margin-top: 4px;
}

/* Hero */
.defi-hero {
  margin-top: 12px;
  background: linear-gradient(135deg, #F5F5F5 0%, #ffcc02 45%, #f5a623 100%);
  border-radius: 16px; padding: 20px;
  position: relative; overflow: hidden;
}
.defi-hero::after {
  content: ''; position: absolute; top: 0; left: -60%;
  width: 40%; height: 100%;
  background: linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.3) 50%, transparent 60%);
  animation: defiShimmer 5s ease-in-out infinite;
}
@keyframes defiShimmer { 0%,100%{left:-60%} 50%{left:120%} }
.defi-hero-label { font-size: 13px; color: rgba(0,0,0,0.45); font-weight: 600; }
.defi-hero-value {
  margin-top: 8px; font-size: 30px; font-weight: 900;
  color: #1a1a1a; letter-spacing: -1px;
}
.defi-hero-sub { margin-top: 6px; font-size: 13px; color: #19c37d; font-weight: 700; }

/* Tabs */
.defi-tabs {
  display: flex; gap: 0; margin-top: 18px; padding-bottom: 12px;
  border-bottom: 1px solid var(--color-line, #EAECEF);
}
.defi-tabs span {
  font-size: 15px; font-weight: 700; color: #707A8A;
  padding: 6px 16px; border-radius: 999px; cursor: pointer;
  transition: all 0.2s; -webkit-tap-highlight-color: transparent;
}
.defi-tabs .active {
  color: #1E2329;
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
  font-weight: 800;
}

/* Card */
.defi-card {
  margin-top: 14px;
  background: #fff; border-radius: 16px;
  border: 1px solid #EAECEF; overflow: hidden;
}
.defi-card-title {
  padding: 14px 16px 6px;
  font-size: 13px; color: #707A8A; font-weight: 700;
}

/* Row */
.defi-row {
  display: flex; align-items: center; gap: 12px;
  padding: 14px 16px; border-top: 1px solid #F5F5F5;
  cursor: pointer;
}
.defi-row:first-of-type { border-top: none; }
.defi-row:active { background: #F5F5F5; }

.defi-icon {
  width: 40px; height: 40px; border-radius: 12px;
  background: var(--color-soft, #F5F5F5);
  display: flex; align-items: center; justify-content: center;
  font-size: 18px; flex: none;
}
.defi-info { flex: 1; min-width: 0; }
.defi-name { font-size: 15px; font-weight: 800; color: #111; }
.defi-desc { font-size: 12px; color: #707A8A; margin-top: 2px; }
.defi-metric { text-align: right; flex: none; }
.defi-apy { font-size: 15px; font-weight: 800; color: #19c37d; }
.defi-tvl { font-size: 11px; color: #707A8A; margin-top: 2px; }

/* Empty */
.defi-empty {
  margin-top: 60px; text-align: center;
}
.defi-empty-title { font-size: 16px; font-weight: 800; margin-top: 12px; }
.defi-empty-sub { font-size: 13px; color: #707A8A; margin-top: 6px; }
.defi-empty-btn {
  margin-top: 16px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329; border: none; border-radius: 12px;
  padding: 10px 28px; font-size: 14px; font-weight: 800; cursor: pointer;
}
.defi-empty-btn:active { filter: brightness(0.95); }
</style>