<!--
  BtcDappsPage.vue — BTC 生态 DApp 入口聚合 (BTC DApp 聚合入口)

  分类导航: 全部 / 市场 / 索引器 / 工具 / DeFi / L2 / Lightning
  每个 DApp 卡: 图标 / 名称 / 简介 / 标签, 点击新窗口打开

  路由: /btc-dapps
-->
<template>
  <div class="bd-page">
    <header class="bd-top">
      <button class="bd-back" @click="goBack">‹</button>
      <h1 class="bd-title">{{ t('btcDapps.page_title') }}</h1>
      <span class="bd-count">{{ filteredDapps.length }}</span>
    </header>

    <!-- Hero -->
    <div class="bd-hero">
      <div class="bd-hero-emoji">🌐</div>
      <div class="bd-hero-text">
        <div class="bd-hero-title">{{ t('btcDapps.hero_title') }}</div>
        <div class="bd-hero-sub">{{ t('btcDapps.hero_sub', { n: allDapps.length }) }}</div>
      </div>
    </div>

    <!-- 分类 chips -->
    <div class="bd-categories">
      <span
        v-for="c in categories"
        :key="c.id"
        :class="{ active: activeCategory === c.id }"
        @click="activeCategory = c.id"
      >
        {{ c.icon }} {{ c.name }}
        <small>{{ countByCategory(c.id) }}</small>
      </span>
    </div>

    <!-- 搜索 -->
    <input
      v-model="searchQ"
      type="text"
      class="bd-search"
      :placeholder="t('btcDapps.search_placeholder')"
    />

    <!-- DApp 网格 (统一 EmptyState) -->
    <EmptyState
      v-if="filteredDapps.length === 0"
      preset="search"
      :title="t('btcDapps.empty_title')"
      :desc="t('btcDapps.empty_desc')"
    />
    <div v-else class="bd-grid">
      <a
        v-for="d in filteredDapps"
        :key="d.url"
        :href="d.url"
        target="_blank"
        rel="noopener noreferrer"
        class="bd-card"
      >
        <div class="bd-card-icon" :style="{ background: d.color || 'var(--card)' }">
          <img class="bd-card-img" :src="dappFavicon(d.url)" :alt="d.name" loading="lazy" referrerpolicy="no-referrer" @error="onLogoError" />
          <span class="bd-card-icon-fb">{{ d.icon }}</span>
        </div>
        <div class="bd-card-body">
          <div class="bd-card-name">
            {{ d.name }}
            <span v-if="d.featured" class="bd-card-feat">⭐</span>
          </div>
          <div class="bd-card-desc">{{ d.desc }}</div>
          <div class="bd-card-tags">
            <span v-for="t in d.tags" :key="t" class="bd-tag">{{ t }}</span>
          </div>
        </div>
        <div class="bd-card-arrow">↗</div>
      </a>
    </div>

    <!-- 底部说明 -->
    <div class="bd-footer">
      <span>{{ t('btcDapps.footer_tip') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import EmptyState from '@/components/EmptyState.vue'
import { useT } from '@/i18n'

const { t } = useT()
const router = useRouter()

/** 取每个 dApp 的官方 favicon (Google s2 service, 任何 URL 都能拿到, 稳定, 0 维护). */
function dappFavicon(url: string): string {
  try { return `data:,${new URL(url).hostname}&sz=128` }
  catch { return '' }
}
/** img 加载失败 → 隐藏自身, 让 emoji fallback 显示. */
function onLogoError(e: Event) {
  const img = e.target as HTMLImageElement | null
  if (img) img.style.display = 'none'
}

type Category = 'all' | 'market' | 'indexer' | 'tool' | 'defi' | 'l2' | 'lightning' | 'wallet'

interface BtcDapp {
  name: string
  icon: string
  color?: string
  url: string
  desc: string
  tags: string[]
  category: Exclude<Category, 'all'>
  featured?: boolean
}

const categories = computed<{ id: Category; name: string; icon: string }[]>(() => [
  { id: 'all',       name: t('btcDapps.cat_all'),     icon: '🌐' },
  { id: 'market',    name: t('btcDapps.cat_market'),     icon: '🛒' },
  { id: 'indexer',   name: t('btcDapps.cat_indexer'),   icon: '🔎' },
  { id: 'tool',      name: t('btcDapps.cat_tool'),     icon: '🛠' },
  { id: 'defi',      name: 'DeFi',    icon: '💰' },
  { id: 'l2',        name: 'L2',      icon: '⚡' },
  { id: 'lightning', name: 'Lightning', icon: '⚡' },
  { id: 'wallet',    name: t('btcDapps.cat_wallet'),     icon: '👛' },
])

const allDapps = computed<BtcDapp[]>(() => [
  // === Market ===
  { name: 'Magic Eden', icon: '🪄', color: '#7C3AED', url: 'https://magiceden.io/ordinals', desc: t('btcDapps.desc_magic_eden'), tags: ['Ordinals', 'BRC-20', 'Runes'], category: 'market', featured: true },
  { name: 'OrdinalsWallet', icon: '📜', color: '#F59E0B', url: 'https://ordinalswallet.com', desc: t('btcDapps.desc_ordinals_wallet'), tags: ['Ordinals'], category: 'market' },
  { name: t('btcDapps.name_okx_ord'), icon: '🟠', color: '#000', url: 'https://www.okx.com/web3/marketplace/ordinals', desc: t('btcDapps.desc_okx_ord'), tags: ['Ordinals', 'BRC-20'], category: 'market' },
  { name: 'Unisat Marketplace', icon: '🟣', color: '#9333EA', url: 'https://unisat.io/market', desc: t('btcDapps.desc_unisat_market'), tags: ['BRC-20', 'Runes'], category: 'market', featured: true },
  { name: 'OrdSwap', icon: '🔄', url: 'https://ordswap.io', desc: t('btcDapps.desc_ordswap'), tags: ['AMM'], category: 'market' },

  // === Indexer ===
  { name: 'GeniiData', icon: '📊', color: '#19C37D', url: 'https://geniidata.com', desc: t('btcDapps.desc_geniidata'), tags: ['Indexer', 'Analytics'], category: 'indexer', featured: true },
  { name: 'ord.io', icon: '🔍', color: '#F7931A', url: 'https://ord.io', desc: t('btcDapps.desc_ord_io'), tags: ['Explorer'], category: 'indexer' },
  { name: 'Ordiscan', icon: '📡', url: 'https://ordiscan.com', desc: t('btcDapps.desc_ordiscan'), tags: ['Explorer'], category: 'indexer' },
  { name: 'mempool.space', icon: '🌊', color: '#1E40AF', url: 'https://mempool.space', desc: t('btcDapps.desc_mempool_space'), tags: ['Mempool', 'Fee'], category: 'indexer', featured: true },
  { name: 'Best in Slot', icon: '🎰', url: 'https://bestinslot.xyz', desc: t('btcDapps.desc_best_in_slot'), tags: ['API'], category: 'indexer' },

  // === Tools ===
  { name: 'Sats Names', icon: '🏷️', color: '#A855F7', url: 'https://www.satsnames.org', desc: t('btcDapps.desc_sats_names'), tags: ['Names'], category: 'tool' },
  { name: 'Bitmap', icon: '▦', color: '#19C37D', url: 'https://bitmap.community', desc: t('btcDapps.desc_bitmap'), tags: ['Bitmap'], category: 'tool' },
  { name: 'OrdinalsBot', icon: '🤖', url: 'https://ordinalsbot.com', desc: t('btcDapps.desc_ordinalsbot'), tags: ['Mint'], category: 'tool' },
  { name: 'Gamma', icon: '🎨', url: 'https://gamma.io', desc: 'Ordinals NFT mint launchpad', tags: ['Mint', 'Launch'], category: 'tool' },
  { name: 'Inscribe Pizza', icon: '🍕', url: 'https://inscribe.pizza', desc: t('btcDapps.desc_inscribe_pizza'), tags: ['Mint'], category: 'tool' },

  // === DeFi ===
  { name: 'Alex Lab', icon: '🅰️', url: 'https://app.alexlab.co', desc: t('btcDapps.desc_alex_lab'), tags: ['DeFi', 'Stacks'], category: 'defi' },
  { name: 'Velar', icon: '🟢', url: 'https://velar.com', desc: 'Stacks DEX (sBTC / STX)', tags: ['DEX', 'Stacks'], category: 'defi' },

  // === L2 ===
  { name: 'DEMO', icon: '🟧', color: '#F7931A', url: 'https://docs.dex.org', desc: t('btcDapps.desc_dex_l2'), tags: ['L2'], category: 'l2', featured: true },
  { name: 'Stacks', icon: '🪧', color: '#5546FF', url: 'https://www.stacks.co', desc: t('btcDapps.desc_stacks'), tags: ['L1', 'Smart Contract'], category: 'l2' },
  { name: 'Babylon', icon: '🟢', color: '#19C37D', url: 'https://babylonchain.io', desc: t('btcDapps.desc_babylon'), tags: ['Staking'], category: 'l2', featured: true },
  { name: 'BOB Chain', icon: '🔵', url: 'https://www.gobob.xyz', desc: t('btcDapps.desc_bob'), tags: ['L2', 'EVM'], category: 'l2' },
  { name: 'Merlin Chain', icon: '🟣', url: 'https://merlinchain.io', desc: 'Bitcoin EVM L2', tags: ['L2', 'EVM'], category: 'l2' },

  // === Lightning ===
  { name: 'Wallet of Satoshi', icon: '⚡', color: '#FFD93D', url: 'https://www.walletofsatoshi.com', desc: t('btcDapps.desc_wallet_of_satoshi'), tags: ['Wallet'], category: 'lightning' },
  { name: 'Phoenix', icon: '🔥', color: '#F97316', url: 'https://phoenix.acinq.co', desc: t('btcDapps.desc_phoenix'), tags: ['Wallet'], category: 'lightning' },
  { name: 'Boltz', icon: '⚡', url: 'https://boltz.exchange', desc: 'Lightning ↔ on-chain swap', tags: ['Swap'], category: 'lightning' },
  { name: '1ML', icon: '📈', url: 'https://1ml.com', desc: t('btcDapps.desc_1ml'), tags: ['Explorer'], category: 'lightning' },

  // === Wallet ===
  { name: 'Unisat Wallet', icon: '🟣', color: '#9333EA', url: 'https://unisat.io', desc: t('btcDapps.desc_unisat_wallet'), tags: ['Wallet'], category: 'wallet' },
  { name: 'Xverse', icon: '🟧', url: 'https://www.xverse.app', desc: t('btcDapps.desc_xverse'), tags: ['Wallet'], category: 'wallet' },
  { name: 'Leather', icon: '🟫', url: 'https://leather.io', desc: t('btcDapps.desc_leather'), tags: ['Wallet'], category: 'wallet' },
  { name: 'Sparrow', icon: '🐦', url: 'https://sparrowwallet.com', desc: t('btcDapps.desc_sparrow'), tags: ['Wallet', 'Desktop'], category: 'wallet' },
])

const activeCategory = ref<Category>('all')
const searchQ = ref('')

const filteredDapps = computed(() => {
  let list = allDapps.value
  if (activeCategory.value !== 'all') {
    list = list.filter(d => d.category === activeCategory.value)
  }
  const q = searchQ.value.trim().toLowerCase()
  if (q) {
    list = list.filter(d =>
      d.name.toLowerCase().includes(q) ||
      d.desc.toLowerCase().includes(q) ||
      d.tags.some(tag => tag.toLowerCase().includes(q))
    )
  }
  // featured 排前
  return [...list].sort((a, b) => Number(b.featured ?? 0) - Number(a.featured ?? 0))
})

function countByCategory(c: Category): number {
  if (c === 'all') return allDapps.value.length
  return allDapps.value.filter(d => d.category === c).length
}

function goBack() {
  safeBack(router, 'btc-dapps')
}
</script>

<style scoped>
.bd-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.bd-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.bd-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.bd-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.bd-count {
  font-size: 11px; font-weight: 600;
  background: rgba(247, 147, 26, 0.15);
  color: var(--orange, #f7931a);
  padding: 4px 10px;
  border-radius: 999px;
}

.bd-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(28, 28, 33, 0.5));
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.bd-hero-emoji { font-size: 36px; }
.bd-hero-title { font-size: 14px; font-weight: 700; }
.bd-hero-sub { font-size: 11px; color: var(--sub); margin-top: 4px; }

.bd-categories {
  display: flex; gap: 6px;
  overflow-x: auto;
  padding-bottom: 4px;
  margin-bottom: 12px;
  scrollbar-width: none;
}
.bd-categories::-webkit-scrollbar { display: none; }
.bd-categories span {
  flex-shrink: 0;
  padding: 6px 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 999px;
  font-size: 11px; font-weight: 600;
  color: var(--sub);
  cursor: pointer;
  white-space: nowrap;
}
.bd-categories span:hover {
  border-color: rgba(247, 147, 26, 0.3);
}
.bd-categories span.active {
  background: var(--orange);
  color: #fff;
  border-color: var(--orange);
}
.bd-categories small {
  font-size: 9px;
  margin-left: 3px;
  opacity: 0.7;
}

.bd-search {
  width: 100%;
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px 14px;
  font-size: 12px;
  outline: none;
  margin-bottom: 12px;
  box-sizing: border-box;
}
.bd-search:focus { border-color: var(--orange); }

.bd-empty {
  text-align: center;
  padding: 50px 20px;
  color: var(--sub);
}
.bd-empty-icon { font-size: 36px; margin-bottom: 8px; }
.bd-empty-sub { font-size: 11px; margin-top: 6px; }

.bd-grid {
  display: flex; flex-direction: column;
  gap: 8px;
}
.bd-card {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px;
  text-decoration: none;
  color: var(--text);
  transition: transform 0.1s, border-color 0.15s;
}
.bd-card:hover {
  border-color: rgba(247, 147, 26, 0.4);
  transform: translateY(-1px);
}
.bd-card-icon {
  width: 44px; height: 44px;
  border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  font-size: 22px;
  flex-shrink: 0;
  position: relative; overflow: hidden;
}
.bd-card-img {
  position: absolute; inset: 0;
  width: 100%; height: 100%;
  object-fit: cover;
  z-index: 2;
}
.bd-card-icon-fb {
  position: relative; z-index: 1;
}
.bd-card-body {
  flex: 1;
  min-width: 0;
}
.bd-card-name {
  font-size: 13px; font-weight: 700;
  display: flex; align-items: center; gap: 5px;
}
.bd-card-feat {
  font-size: 10px;
  color: #F7931A;
}
.bd-card-desc {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.bd-card-tags {
  display: flex; gap: 4px;
  margin-top: 4px;
  flex-wrap: wrap;
}
.bd-tag {
  font-size: 9px;
  padding: 1px 6px;
  border-radius: 3px;
  background: rgba(112, 122, 138, 0.15);
  color: var(--sub);
}
.bd-card-arrow {
  font-size: 16px;
  color: var(--sub);
  flex-shrink: 0;
}
.bd-card:hover .bd-card-arrow { color: var(--orange); }

.bd-footer {
  font-size: 10px;
  color: var(--muted, #5b6068);
  text-align: center;
  margin-top: 16px;
  padding: 10px;
  border-top: 1px dashed var(--line);
}
</style>
