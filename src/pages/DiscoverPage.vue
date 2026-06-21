<template>
  <div class="dp-page">
    <!-- 顶栏: 标题 + 搜索/扫码 -->
    <header class="dp-top">
      <h1 class="dp-title">{{ t('nav.discover') }}</h1>
      <div class="dp-top-actions">
        <span class="dp-icon-btn" @click="goSearch" :title="t('common.search')">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        </span>
        <span class="dp-icon-btn" @click="goScan" :title="t('common.scan')">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2h-3"/><path d="M23 5a2 2 0 0 0-2-2h-3"/><path d="M1 19a2 2 0 0 0 2 2h3"/><path d="M1 5a2 2 0 0 1 2-2h3"/><line x1="1" y1="12" x2="23" y2="12"/></svg>
        </span>
      </div>
    </header>

    <!-- 搜索 chip -->
    <div class="dp-search" @click="goSearch">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <span>搜索 DApp / Token / 地址</span>
    </div>

    <!-- Banner 横滑 (通用风) -->
    <div class="dp-banner-row" v-if="banners.length">
      <div
        v-for="b in banners"
        :key="b.id"
        class="dp-banner"
        :class="`bn-${b.theme}`"
        @click="b.dex ? gotoDex(router, b.url) : openUrl(b.url)"
      >
        <div class="dp-banner-text">
          <div class="dp-banner-title">{{ b.title }}</div>
          <div class="dp-banner-sub">{{ b.subtitle }}</div>
        </div>
        <div class="dp-banner-icon" v-html="b.icon"></div>
      </div>
    </div>

    <!-- 快捷入口 (彩色渐变 icon) -->
    <div class="dp-shortcuts">
      <div class="dp-shortcut" v-for="s in shortcuts" :key="s.id" @click="s.action()">
        <div class="dp-sc-icon" :class="`sc-${s.id}`" v-html="s.icon"></div>
        <div class="dp-sc-name">{{ s.name }}</div>
      </div>
    </div>

    <!-- BTC 能力 (3 卡, 渐变 icon) -->
    <div class="dp-section">
      <div class="dp-section-head">
        <span class="dp-section-title">BTC 能力</span>
        <span class="dp-section-tag">原生</span>
      </div>
      <div class="dp-btc-grid">
        <div class="dp-btc-card" @click="$router.push('/staking')">
          <div class="dp-btc-icon b-stake">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>
          </div>
          <div class="dp-btc-body">
            <div class="dp-btc-name">{{ t('btceco.section.staking') }}</div>
            <div class="dp-btc-desc">Babylon · LST</div>
          </div>
        </div>
        <div class="dp-btc-card" @click="$router.push('/lightning')">
          <div class="dp-btc-icon b-light">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          </div>
          <div class="dp-btc-body">
            <div class="dp-btc-name">闪电</div>
            <div class="dp-btc-desc">Bolt11 · 通道</div>
          </div>
        </div>
        <div class="dp-btc-card" @click="$router.push('/btc-dapps')">
          <div class="dp-btc-icon b-eco">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15 15 0 0 1 0 20"/><path d="M12 2a15 15 0 0 0 0 20"/></svg>
          </div>
          <div class="dp-btc-body">
            <div class="dp-btc-name">生态</div>
            <div class="dp-btc-desc">30+ DApp</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 常用 DApp (chips 过滤 + 横滑 logo bar) -->
    <div class="dp-section">
      <div class="dp-section-head">
        <span class="dp-section-title">常用 DApp</span>
        <span class="dp-section-more" @click="goDappList">查看全部 ›</span>
      </div>
      <div class="dp-chips">
        <div
          v-for="c in chips"
          :key="c"
          class="dp-chip"
          :class="{ active: activeChip === c }"
          @click="activeChip = c"
        >{{ c }}</div>
      </div>
      <div class="dp-dapp-bar">
        <div
          v-for="d in topDapps"
          :key="d.id"
          class="dp-dapp-bar-item"
          @click="onOpenDapp(d)"
        >
          <div class="dp-dapp-bar-logo" :style="{ background: d.color }">
            <img v-if="getDappLogo(d)" :src="getDappLogo(d)" :alt="d.name" @error="onLogoError" loading="lazy" referrerpolicy="no-referrer" />
            <span class="dp-dapp-bar-letter">{{ d.symbol }}</span>
          </div>
          <div class="dp-dapp-bar-name">{{ d.name }}</div>
        </div>
        <div v-if="topDapps.length === 0" class="dp-dapp-empty">该分类暂无 DApp</div>
      </div>
    </div>

    <!-- 热门代币 (横滑卡片) -->
    <div class="dp-section">
      <div class="dp-section-head">
        <span class="dp-section-title">热门代币</span>
        <span class="dp-section-more" @click="goMarkets">行情 ›</span>
      </div>
      <div class="dp-token-row">
        <div
          v-for="t in hotTokens"
          :key="t.symbol"
          class="dp-token-card"
          @click="goTokenInfo(t.symbol)"
        >
          <div class="dp-token-head">
            <div class="dp-token-logo" :style="{ background: t.color }">
              <img v-if="t.logo" :src="t.logo" :alt="t.symbol" @error="onLogoError" loading="lazy" />
              <span v-else class="dp-token-letter">{{ t.symbol[0] }}</span>
            </div>
            <div class="dp-token-name">{{ t.symbol }}</div>
          </div>
          <div class="dp-token-price">{{ t.price }}</div>
          <div class="dp-token-change" :class="t.change >= 0 ? 'up' : 'down'">
            {{ t.change >= 0 ? '+' : '' }}{{ t.change.toFixed(2) }}%
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { usePriceStore } from '@/stores/usePriceStore'
import { useFiat } from '@/utils/useFiat'
import { gotoDex } from '@/utils/navigation'
import { getDappsByFrequency, recordDappClick, getDappLogo, type DappEntry } from '@/utils/dappRegistry'
import { getTokenLogo } from '@/utils/tokenLogos'
import { useT } from '@/i18n'

/** 共用 onerror handler: img 加载失败 → 隐藏自身, 让 v-else 的色块字母兜底显示 */
function onLogoError(e: Event) {
  const img = e.target as HTMLImageElement | null
  if (img) img.style.display = 'none'
}

const { t } = useT()





const router = useRouter()
const priceStore = usePriceStore()
const fiat = useFiat()
const si = (d: string, w = 20) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`

// : Banner 简化为单张主推 (比特生态)
// DeFi/闪电入口已存在于 BTC 能力卡和快捷入口, 不重复
const banners = ref([
  { id: 1, title: '比特生态', subtitle: '铭文 · BRC-20 · Ordinals · Runes', theme: 'orange', icon: si('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>', 36), url: '/inscription/market', dex: true },
])

// : 删除跨链. 隐藏 兑换(AMM/LP swap) 入口 — 演示版只保留限价单 (在 /trade), 不做 LP 池. 4 项 grid
const shortcuts = ref([
  { id: 'nft', name: 'NFT', icon: si('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>'), action: () => gotoDex(router, '/inscription/list') },
  { id: 'dapp', name: 'DApp', icon: si('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2"/>'), action: () => router.push('/dapp') },
  { id: 'earn', name: '理财', icon: si('<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>'), action: () => router.push('/defi') },
  { id: 'scan', name: '扫码', icon: si('<path d="M23 19a2 2 0 0 1-2 2h-3"/><path d="M23 5a2 2 0 0 0-2-2h-3"/><path d="M1 19a2 2 0 0 0 2 2h3"/><path d="M1 5a2 2 0 0 1 2-2h3"/><line x1="1" y1="12" x2="23" y2="12"/>'), action: () => router.push('/scan') },
])

// : 行业分类 chips (通用风, 联动过滤 dapp)
const chips = ['全部', 'DEX', 'NFT', '借贷', '工具']
const activeChip = ref<string>('全部')

const CHIP_TO_CATEGORIES: Record<string, string[]> = {
  'DEX':   ['DEX', 'DEX 聚合'],
  'NFT':   ['NFT', '铭文市场'],
  '借贷':  ['借贷', '质押'],
  '工具':  ['钱包', '浏览器'],
}

const topDapps = computed<DappEntry[]>(() => {
  const all = getDappsByFrequency()
  if (activeChip.value === '全部') return all.slice(0, 6)
  const cats = CHIP_TO_CATEGORIES[activeChip.value] ?? []
  return all.filter(d => cats.includes(d.category)).slice(0, 6)
})

function onOpenDapp(d: DappEntry) {
  recordDappClick(d.id)
  if (d.url.startsWith('/')) router.push(d.url)
  else window.open(d.url, '_blank', 'noopener,noreferrer')
}

const hotTokenSymbols = ['BTC', 'ETH', 'SOL', 'ORDI', 'BNB']
const TOKEN_COLOR: Record<string, string> = {
  BTC:  'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
  ETH:  'linear-gradient(135deg,#627EEA,#9DA9F0)',
  SOL:  'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
  ORDI: 'linear-gradient(135deg,#1a1a1a,#404040)',
  BNB:  'linear-gradient(135deg,#F3BA2F,#FCD848)',
}
const hotTokens = computed(() => hotTokenSymbols.map(sym => {
  const p = priceStore.bySymbol(sym)
  return {
    symbol: sym,
    color: TOKEN_COLOR[sym] ?? 'linear-gradient(135deg,#888,#aaa)',
    logo: getTokenLogo(sym),
    price: p ? fiat.fromCny(p.cny, { fractionDigits: p.cny >= 1 ? 2 : 6 }) : '—',
    change: p?.change24h ?? 0,
  }
}))

const goScan = () => router.push('/scan')
const goSearch = () => router.push('/search')
const goDappList = () => router.push('/dapp')
const goMarkets = () => router.push('/markets')
const goTokenInfo = (symbol: string) => router.push({ path: '/token/info', query: { symbol } })
const openUrl = (url: string) => {
  if (url.startsWith('/')) router.push(url)
  else window.open(url, '_blank')
}
</script>

<style scoped>
/* : 重做 — 通用风格 + DEMO 橙色融入 */
.dp-page {
  --dp-bg: var(--bg, #F5F5F5);
  --dp-card: var(--card, #fff);
  --dp-text: var(--text, #111);
  --dp-sub: var(--sub, #707A8A);
  --dp-line: var(--line, #EAECEF);
  --dp-blue: var(--blue, #F7931A);
  --dp-orange: #F7931A;
  --dp-green: var(--green, #19C37D);
  --dp-red: var(--red, #f45b73);
  min-height: 100vh; background: var(--dp-bg);
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif;
  padding-bottom: 80px;
}

/* === 顶栏 === */
.dp-top {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px 4px; background: var(--dp-bg);
}
.dp-title {
  font-size: 24px; font-weight: 800; color: var(--dp-text);
  margin: 0; letter-spacing: -0.02em;
}
.dp-top-actions { display: flex; gap: 8px; }
.dp-icon-btn {
  width: 36px; height: 36px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  color: var(--dp-text); cursor: pointer;
  background: var(--dp-card);
  transition: background 0.15s, transform 0.1s;
  -webkit-tap-highlight-color: transparent;
}
.dp-icon-btn:active { background: var(--dp-line); transform: scale(0.92); }

/* === 搜索条 === */
.dp-search {
  display: flex; align-items: center; gap: 8px;
  margin: 6px 16px 14px; padding: 11px 14px;
  border-radius: 12px;
  background: var(--dp-card); color: var(--dp-sub);
  font-size: 14px; cursor: pointer;
  border: 1px solid var(--dp-line);
  transition: border-color 0.15s;
}
.dp-search:active { border-color: var(--dp-orange); }

/* === Banner 横滑 (通用风格大卡, 多主题渐变) === */
.dp-banner-row {
  display: flex; gap: 10px;
  padding: 0 16px 4px;
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  scroll-snap-type: x mandatory;
}
.dp-banner-row::-webkit-scrollbar { display: none; }
.dp-banner {
  flex: 0 0 100%;
  display: flex; justify-content: space-between; align-items: center;
  padding: 18px 20px;
  border-radius: 18px;
  color: #fff; cursor: pointer;
  scroll-snap-align: center;
  scroll-snap-stop: always;
  position: relative; overflow: hidden;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.08);
  transition: transform 0.15s;
  -webkit-tap-highlight-color: transparent;
}
.dp-banner:active { transform: scale(0.97); }
.dp-banner::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 50%);
  pointer-events: none;
}
.bn-orange { background: linear-gradient(135deg, #F7931A 0%, #F7931A 50%, #ff6f00 100%); }
.bn-blue   { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }
.bn-gold   { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }
.dp-banner-text { z-index: 1; }
.dp-banner-title { font-size: 17px; font-weight: 800; letter-spacing: -0.01em; }
.dp-banner-sub { font-size: 12px; opacity: 0.85; margin-top: 4px; }
.dp-banner-icon { opacity: 0.5; flex-shrink: 0; z-index: 1; }

/* === 快捷入口 5 列 (彩色渐变 icon, 通用风) === */
.dp-shortcuts {
  display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px;
  padding: 16px 12px 8px; text-align: center;
}
.dp-shortcut {
  cursor: pointer; padding: 6px 0;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.15s;
}
.dp-shortcut:active { transform: scale(0.92); }
.dp-sc-icon {
  width: 44px; height: 44px; border-radius: 14px;
  margin: 0 auto 8px;
  display: flex; align-items: center; justify-content: center;
  color: #fff;
  position: relative; overflow: hidden;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.06);
}
.dp-sc-icon::before {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 55%);
  pointer-events: none;
}
.sc-swap   { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }
.sc-bridge { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }
.sc-nft    { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }
.sc-dapp   { background: linear-gradient(135deg, #19C37D, #19C37D); }
.sc-earn   { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }
.sc-scan   { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }
.dp-sc-name {
  font-size: 11px; color: var(--dp-text);
  font-weight: 600; line-height: 1.2;
}

/* === Section === */
.dp-section { margin-top: 8px; }
.dp-section-head {
  display: flex; align-items: center;
  padding: 14px 16px 10px;
}
.dp-section-title {
  font-size: 17px; font-weight: 800; color: var(--dp-text);
  letter-spacing: -0.01em;
}
.dp-section-tag {
  margin-left: 8px;
  padding: 2px 8px; border-radius: 999px;
  font-size: 10px; font-weight: 700;
  background: rgba(247, 147, 26, 0.12);
  color: var(--dp-orange);
}
.dp-section-more {
  margin-left: auto;
  font-size: 13px; color: var(--dp-sub);
  cursor: pointer; font-weight: 600;
  -webkit-tap-highlight-color: transparent;
}
.dp-section-more:active { color: var(--dp-orange); }

/* === BTC 能力 (3 卡, 渐变 icon) === */
.dp-btc-grid {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;
  padding: 0 16px;
}
.dp-btc-card {
  display: flex; flex-direction: column; gap: 10px;
  background: var(--dp-card);
  border: 1px solid var(--dp-line);
  border-radius: 14px;
  padding: 14px 12px;
  cursor: pointer;
  transition: all 0.15s;
  -webkit-tap-highlight-color: transparent;
}
.dp-btc-card:active { transform: scale(0.97); }
.dp-btc-card:hover {
  transform: translateY(-2px);
  border-color: rgba(247, 147, 26, 0.3);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.06);
}
.dp-btc-icon {
  width: 36px; height: 36px; border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  position: relative; overflow: hidden;
  flex-shrink: 0;
}
.dp-btc-icon::before {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 55%);
  pointer-events: none;
}
.b-stake { background: linear-gradient(135deg, #19C37D, #19C37D); box-shadow: 0 4px 10px rgba(25, 195, 125, 0.28); }
.b-light { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); box-shadow: 0 4px 10px rgba(247, 147, 26, 0.28); }
.b-eco   { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); box-shadow: 0 4px 10px rgba(247, 147, 26, 0.28); }
.dp-btc-body { flex: 1; }
.dp-btc-name {
  font-size: 14px; font-weight: 800; color: var(--dp-text);
  margin-bottom: 2px;
}
.dp-btc-desc { font-size: 11px; color: var(--dp-sub); line-height: 1.3; }

/* === 行业 chips (横滑切换, 标志特征) === */
.dp-chips {
  display: flex; gap: 8px;
  padding: 0 16px 10px;
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.dp-chips::-webkit-scrollbar { display: none; }
.dp-chip {
  flex-shrink: 0;
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--dp-card);
  border: 1px solid var(--dp-line);
  color: var(--dp-sub);
  font-size: 12px; font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
  -webkit-tap-highlight-color: transparent;
}
.dp-chip:active { transform: scale(0.95); }
.dp-chip.active {
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
  border-color: transparent;
  color: #fff;
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.18);
}

/* === 常用 DApp 横向 logo bar === */
.dp-dapp-bar {
  display: flex; gap: 14px;
  padding: 4px 16px 8px;
  overflow-x: auto;
  scroll-snap-type: x proximity;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  min-height: 88px;
}
.dp-dapp-bar::-webkit-scrollbar { display: none; }
.dp-dapp-bar-item {
  flex-shrink: 0;
  width: 60px;
  display: flex; flex-direction: column;
  align-items: center; gap: 6px;
  cursor: pointer;
  scroll-snap-align: start;
  transition: transform 0.15s;
  -webkit-tap-highlight-color: transparent;
}
.dp-dapp-bar-item:active { transform: scale(0.92); }
.dp-dapp-bar-logo {
  width: 52px; height: 52px;
  border-radius: 16px;
  display: flex; align-items: center; justify-content: center;
  font-size: 22px; font-weight: 800; color: #fff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  position: relative; overflow: hidden;
}
.dp-dapp-bar-logo::before {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 55%);
  pointer-events: none;
}
.dp-dapp-bar-logo img {
  width: 100%; height: 100%; object-fit: cover;
  position: relative; z-index: 1;
}
.dp-dapp-bar-letter { position: relative; z-index: 1; }
.dp-dapp-bar-name {
  font-size: 11px; font-weight: 600;
  color: var(--dp-text);
  text-align: center;
  width: 100%;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  line-height: 1.3;
}
.dp-dapp-empty {
  font-size: 12px; color: var(--dp-sub);
  padding: 24px 16px;
  width: 100%; text-align: center;
}

/* === 热门代币 (横滑卡片) === */
.dp-token-row {
  display: flex; gap: 10px;
  padding: 0 16px 8px;
  overflow-x: auto;
  scroll-snap-type: x proximity;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.dp-token-row::-webkit-scrollbar { display: none; }
.dp-token-card {
  flex: 0 0 calc(45% - 5px);
  min-width: 130px;
  background: var(--dp-card);
  border: 1px solid var(--dp-line);
  border-radius: 14px;
  padding: 12px 14px;
  cursor: pointer;
  scroll-snap-align: start;
  transition: all 0.15s;
  -webkit-tap-highlight-color: transparent;
}
.dp-token-card:active { transform: scale(0.97); }
.dp-token-card:hover { border-color: rgba(247, 147, 26, 0.3); }
.dp-token-head {
  display: flex; align-items: center; gap: 8px;
  margin-bottom: 8px;
}
.dp-token-logo {
  width: 26px; height: 26px; border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
  color: #fff; font-size: 13px; font-weight: 800;
  position: relative; overflow: hidden;
}
.dp-token-logo::before {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 55%);
  pointer-events: none;
}
.dp-token-logo img {
  width: 100%; height: 100%; object-fit: cover;
  position: relative; z-index: 1;
}
.dp-token-letter { position: relative; z-index: 1; }
.dp-token-name {
  font-size: 14px; font-weight: 800; color: var(--dp-text);
}
.dp-token-price {
  font-size: 14px; color: var(--dp-text);
  margin: 2px 0 4px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.dp-token-change {
  font-size: 12px; font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.dp-token-change.up { color: var(--dp-green); }
.dp-token-change.down { color: var(--dp-red); }
</style>
