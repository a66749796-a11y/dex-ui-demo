<template>
  <div class="scope-dapp">
    <header class="dp-top">
      <button class="dp-icon" type="button" :aria-label="t('nav.back')" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
      <h1 class="dp-title">DApp 浏览器</h1>
      <button class="dp-icon" type="button" :aria-label="t('common.search')" @click="openSearch">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      </button>
    </header>

    <main class="dp-content">
      <!-- 搜索框 -->
      <div class="dp-search" @click="openDappSearch">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <span>搜索 DApp 或输入网址</span>
      </div>

      <!-- 开发中细条 -->
      <div class="dp-banner">
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>
        DApp 浏览器开发中, 接入 BIP-322 + WebView2 中, 不影响交易主路径
      </div>

      <!-- 常用 DApp -->
      <section class="dp-section">
        <div class="dp-section-head">
          <span class="dp-section-title">常用 DApp</span>
          <button class="dp-link" type="button" @click="openDappExplore">全部 ›</button>
        </div>
        <div class="dp-fav-grid">
          <button
            v-for="dapp in favoriteDapps"
            :key="dapp.id"
            type="button"
            class="dp-fav"
            @click="openDapp(dapp.url)"
          >
            <div class="dp-fav-icon">
              <img
                class="dp-fav-img"
                :src="dappLogo(dapp.url)"
                :alt="dapp.name"
                loading="lazy"
                decoding="async"
                referrerpolicy="no-referrer"
                @error="onLogoError"
              />
              <span class="dp-fav-fb" :style="{ background: dapp.brand }">{{ dapp.name.slice(0, 1) }}</span>
            </div>
            <div class="dp-fav-name">{{ dapp.name }}</div>
          </button>
        </div>
      </section>

      <!-- 分类 -->
      <section class="dp-section">
        <div class="dp-section-head">
          <span class="dp-section-title">分类</span>
        </div>
        <div class="dp-cat-grid">
          <button
            v-for="c in categories"
            :key="c.id"
            type="button"
            class="dp-cat"
            :style="{ '--cat-bg': c.brand, '--cat-ink': c.ink }"
            @click="goToCategory(c.id)"
          >
            <span class="dp-cat-ico" v-html="c.icon"></span>
            <span class="dp-cat-info">
              <span class="dp-cat-name">{{ c.name }}</span>
              <span class="dp-cat-count" v-if="c.count">{{ c.count }}</span>
            </span>
          </button>
        </div>
      </section>

      <!-- 热门 DApp -->
      <section class="dp-section">
        <div class="dp-section-head">
          <span class="dp-section-title">热门 DApp</span>
        </div>
        <ul class="dp-pop-list">
          <li
            v-for="dapp in popularDapps"
            :key="dapp.id"
            class="dp-pop"
            @click="openDapp(dapp.url)"
          >
            <div class="dp-pop-icon">
              <img
                class="dp-pop-img"
                :src="dappLogo(dapp.url)"
                :alt="dapp.name"
                loading="lazy"
                decoding="async"
                referrerpolicy="no-referrer"
                @error="onLogoError"
              />
              <span class="dp-pop-fb" :style="{ background: dapp.brand }">{{ dapp.name.slice(0, 1) }}</span>
            </div>
            <div class="dp-pop-info">
              <div class="dp-pop-name">{{ dapp.name }}</div>
              <div class="dp-pop-desc">{{ dapp.description }}</div>
            </div>
            <div class="dp-pop-right">
              <div class="dp-pop-users" v-if="dapp.users">{{ dapp.users }}</div>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>
            </div>
          </li>
        </ul>
      </section>

      <EmptyState
        v-if="showEmptyState"
        preset="list"
        title="暂无 DApp 记录"
        desc="开始探索去中心化应用"
        action-label="探索 DApp"
        :action-fn="openDappExplore"
      />
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import EmptyState from '@/components/EmptyState.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()

// 常用 DApp (品牌色 chip)
const si = (d: string, w = 20) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`
const favoriteDapps = ref([
  { id: 'uniswap',  name: 'Uniswap',  brand: 'linear-gradient(135deg,#FF007A,#FF6FAF)', icon: si('<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>'), url: 'https://app.uniswap.org' },
  { id: 'opensea',  name: 'OpenSea',  brand: 'linear-gradient(135deg,#2081E2,#74B0FF)', icon: si('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>'), url: 'https://opensea.io' },
  { id: 'aave',     name: 'Aave',     brand: 'linear-gradient(135deg,#B6509E,#D38AC1)', icon: si('<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>'), url: 'https://app.aave.com' },
  { id: 'compound', name: 'Compound', brand: 'linear-gradient(135deg,#00D395,#38E5B8)', icon: si('<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>'), url: 'https://compound.finance' },
  { id: 'curve',    name: 'Curve',    brand: 'linear-gradient(135deg,#3465A4,#6FA8DC)', icon: si('<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>'), url: 'https://curve.fi' },
  { id: 'sushi',    name: 'Sushi',    brand: 'linear-gradient(135deg,#FA52A0,#FCAFCB)', icon: si('<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/>'), url: 'https://app.sushi.com' },
])

// DApp 分类 (品牌色淡背景 + 深色字)
const categories = ref([
  // 修 (2026-05-08): 删硬编码假分类数 (128/256/89/42/67/34), 真值需查 dapp registry, 暂留空 (template v-if 隐藏).
  { id: 'defi',     name: 'DeFi',     count: '', brand: '#fff6d6', ink: '#8a5c00', icon: si('<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>') },
  { id: 'nft',      name: 'NFT',      count: '', brand: '#f4e4f7', ink: '#7a3c8c', icon: si('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>') },
  { id: 'game',     name: 'GameFi',   count: '',  brand: '#e0f6ea', ink: '#0f7d59', icon: si('<circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/>') },
  { id: 'social',   name: 'Social',   count: '',  brand: '#dbe8fe', ink: '#1f4ed8', icon: si('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>') },
  { id: 'tool',     name: '工具',      count: '',  brand: '#eeeef2', ink: '#3c3c44', icon: si('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09"/>') },
  { id: 'exchange', name: '交易所',    count: '',  brand: '#fde2e7', ink: '#a01837', icon: si('<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>') },
])

// 热门 DApp
const popularDapps = ref([
  { id: 'pancake', name: 'PancakeSwap',  description: 'BSC 上最大的 DEX',     brand: 'linear-gradient(135deg,#D1884F,#F5C896)', icon: si('<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>'),                                                                            url: 'https://pancakeswap.finance', users: '' },
  { id: 'maker',   name: 'MakerDAO',     description: '去中心化稳定币',          brand: 'linear-gradient(135deg,#1AAB9B,#5BC9BC)', icon: si('<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>'),                  url: 'https://makerdao.com',         users: '' },
  { id: 'rarible', name: 'Rarible',      description: 'NFT 交易市场',           brand: 'linear-gradient(135deg,#FEDA03,#FFE863)', icon: si('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>'), url: 'https://rarible.com',         users: '' },
  { id: 'yearn',   name: 'Yearn Finance', description: '收益聚合器',           brand: 'linear-gradient(135deg,#006AE3,#4A8BF0)', icon: si('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06"/>'), url: 'https://yearn.finance',     users: '' },
])

// 空状态判断
const showEmptyState = computed(() => {
  return favoriteDapps.value.length === 0 && popularDapps.value.length === 0
})

// 方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const openSearch = () => {
  router.push('/search')
}

const openDappSearch = () => {
  // 跳转到 DApp 搜索页面
}

const dappLogo = (url: string) => {
  try {
    const u = new URL(url)
    return `data:,${u.hostname}&sz=128`
  } catch {
    return ''
  }
}

const onLogoError = (e: Event) => {
  const img = e.target as HTMLImageElement
  const parent = img.parentElement
  if (parent) parent.dataset.noLogo = 'true'
}

const openDapp = (url: string) => {
  // 直接外开新标签页, 由系统浏览器/移动端外部 webview 接管
  window.open(url, '_blank', 'noopener,noreferrer')
}

const goToCategory = (categoryId: string) => {
  // 跳转到分类页面
}

const openDappExplore = () => {
  // 跳转到 DApp 探索页面
}
</script>

<style scoped>
.scope-dapp {
  --bg: #F5F5F5;
  --surface: #ffffff;
  --ink: #0b0b0e;
  --muted: #737380;
  --line: #ececf0;
  --fill: #f5f5f7;
  --brand: #f2c94c;
  --brand-2: #ffdd72;
  min-height: 100dvh;
  background: var(--bg);
  color: var(--ink);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
}
.scope-dapp * { box-sizing: border-box; }
.scope-dapp button { font: inherit; }

/* 顶栏 */
.dp-top {
  position: sticky; top: 0; z-index: 5;
  display: grid; grid-template-columns: 40px 1fr 40px;
  align-items: center;
  padding: 10px 12px;
  background: rgba(247, 248, 250, 0.86);
  backdrop-filter: saturate(180%) blur(14px);
  -webkit-backdrop-filter: saturate(180%) blur(14px);
  border-bottom: 1px solid var(--line);
}
.dp-icon {
  width: 40px; height: 40px;
  border: 0; border-radius: 12px;
  background: transparent;
  color: var(--ink);
  display: inline-flex; align-items: center; justify-content: center;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}
.dp-icon:hover { background: var(--fill); }
.dp-icon:active { transform: scale(0.94); }
.dp-title {
  margin: 0;
  text-align: center;
  font-size: 16px; font-weight: 800;
  color: var(--ink);
}

/* 内容容器 */
.dp-content {
  width: min(460px, 100%);
  margin: 0 auto;
  padding: 14px 16px 32px;
}

/* 搜索框 */
.dp-search {
  display: flex; align-items: center; gap: 10px;
  height: 44px;
  padding: 0 14px;
  border-radius: 14px;
  background: var(--surface);
  border: 1px solid var(--line);
  color: var(--muted);
  font-size: 14px;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.dp-search:hover {
  border-color: rgba(15, 15, 17, 0.18);
  box-shadow: 0 6px 16px rgba(15, 15, 17, 0.05);
}

/* 开发中细条 */
.dp-banner {
  margin-top: 10px;
  display: flex; align-items: center; gap: 6px;
  padding: 8px 12px;
  border-radius: 10px;
  background: #fff6d6;
  color: #8a5c00;
  font-size: 12px; line-height: 1.4;
}

/* Section */
.dp-section { margin-top: 22px; }
.dp-section-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 2px 10px;
}
.dp-section-title {
  font-size: 14px; font-weight: 800;
  color: var(--ink);
}
.dp-link {
  border: 0; background: transparent;
  color: var(--muted);
  font-size: 12px; font-weight: 700;
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 6px;
}
.dp-link:hover { color: var(--ink); background: var(--fill); }

/* 常用 DApp 4 列 */
.dp-fav-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px 8px;
  padding: 16px 14px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
}
.dp-fav {
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  border: 0; background: transparent;
  cursor: pointer;
  color: inherit;
  transition: transform 0.15s ease;
}
.dp-fav:hover { transform: translateY(-2px); }
.dp-fav-icon {
  position: relative;
  width: 48px; height: 48px;
  border-radius: 16px;
  background: var(--surface);
  border: 1px solid var(--line);
  display: inline-flex; align-items: center; justify-content: center;
  overflow: hidden;
  box-shadow: 0 6px 16px rgba(15, 15, 17, 0.06);
}
.dp-fav-img {
  width: 70%; height: 70%;
  object-fit: contain;
  display: block;
}
.dp-fav-fb {
  display: none;
  position: absolute; inset: 0;
  align-items: center; justify-content: center;
  font-size: 18px; font-weight: 900;
  color: #ffffff;
  text-transform: uppercase;
}
.dp-fav-icon[data-no-logo="true"] .dp-fav-img { display: none; }
.dp-fav-icon[data-no-logo="true"] .dp-fav-fb { display: flex; }
.dp-fav-name {
  font-size: 12px; font-weight: 700;
  color: var(--ink);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  max-width: 100%;
}

/* 分类 2x3 */
.dp-cat-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.dp-cat {
  display: grid;
  grid-template-columns: 36px 1fr;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  border: 0;
  border-radius: 14px;
  background: var(--cat-bg, var(--fill));
  color: var(--cat-ink, var(--ink));
  text-align: left;
  cursor: pointer;
  transition: transform 0.15s ease;
}
.dp-cat:hover { transform: translateY(-2px); }
.dp-cat-ico {
  width: 36px; height: 36px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.6);
  display: inline-flex; align-items: center; justify-content: center;
}
.dp-cat-ico :deep(svg) { display: block; }
.dp-cat-info { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.dp-cat-name { font-size: 13px; font-weight: 800; }
.dp-cat-count { font-size: 11px; opacity: 0.78; font-variant-numeric: tabular-nums; }

/* 热门 DApp 列表 */
.dp-pop-list {
  list-style: none;
  margin: 0;
  padding: 4px 4px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  display: grid;
  gap: 2px;
}
.dp-pop {
  display: grid;
  grid-template-columns: 44px 1fr auto;
  gap: 12px;
  align-items: center;
  padding: 10px 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: background 0.15s ease;
}
.dp-pop:hover { background: var(--fill); }
.dp-pop-icon {
  position: relative;
  width: 44px; height: 44px;
  border-radius: 14px;
  background: var(--surface);
  border: 1px solid var(--line);
  display: inline-flex; align-items: center; justify-content: center;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(15, 15, 17, 0.05);
}
.dp-pop-img {
  width: 70%; height: 70%;
  object-fit: contain;
  display: block;
}
.dp-pop-fb {
  display: none;
  position: absolute; inset: 0;
  align-items: center; justify-content: center;
  font-size: 16px; font-weight: 900;
  color: #ffffff;
  text-transform: uppercase;
}
.dp-pop-icon[data-no-logo="true"] .dp-pop-img { display: none; }
.dp-pop-icon[data-no-logo="true"] .dp-pop-fb { display: flex; }
.dp-pop-info { min-width: 0; overflow: hidden; }
.dp-pop-name {
  font-size: 14px; font-weight: 800;
  color: var(--ink);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.dp-pop-desc {
  margin-top: 2px;
  font-size: 12px; color: var(--muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.dp-pop-right {
  display: flex; align-items: center; gap: 6px;
  color: var(--muted);
  font-size: 12px; font-weight: 700;
  white-space: nowrap;
}
</style>