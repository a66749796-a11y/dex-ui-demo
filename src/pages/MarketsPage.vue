<template>
  <div class="scope-markets">
    <PullToRefresh :on-refresh="loadMarkets">
    <div class="phone">
      <div class="content">
        <div class="topbar">
          <div class="title">{{ t('market.title') }}</div>
          <div class="top-icons">
            <span @click="showInlineSearch = !showInlineSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          </div>
        </div>

        <div class="search" @click="$router.push('/search')">
          <div class="search-left">
            <span style="font-size:var(--font-size-2xl);"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
            <span>{{ t('common.search') }}</span>
          </div>
          <div style="font-size:var(--font-size-2xl);color:var(--color-sub);">↗</div>
        </div>

        <div class="category-tabs">
          <span 
            v-for="(tab, index) in categoryTabs" 
            :key="index"
            :class="{ active: activeCategory === tab }"
            @click="activeCategory = tab">
            {{ tab }}
          </span>
        </div>

        <div class="inline-search" v-if="showInlineSearch">
          <input v-model="inlineSearchQ" type="text" placeholder="搜索交易对..." class="inline-search-input" ref="inlineSearchRef" />
          <span class="inline-search-close" @click="showInlineSearch = false; inlineSearchQ = ''">✕</span>
        </div>

        <div class="subtabs">
          <div 
            v-for="(pill, index) in subtabs" 
            :key="index"
            class="pill" 
            :class="{ active: activeSubtab === pill }"
            @click="activeSubtab = pill">
            {{ pill }}
          </div>
        </div>

        <div class="table-head">
          <div @click="toggleSort('name')">名称 {{ sortArrow('name') }}</div>
          <div @click="toggleSort('price')">价格/涨跌幅 {{ sortArrow('price') }}</div>
        </div>

        <div class="list">
          <div 
            v-for="item in sortedMarketData" 
            :key="item.id"
            class="row" 
            @click="goToTrade(item.symbol)">
            <div class="fav-star" @click.stop="toggleFav(item.symbol)">{{ isFav(item.symbol) ? '★' : '☆' }}</div>
            <div class="pairbox">
              <img 
                :class="['coin', item.coinClass]" 
                :src="getCoinIcon(item.coinClass)" 
                :alt="item.symbol"
                loading="lazy"
                decoding="async"
                @error="handleImageError($event, item.coinClass)"
              />
              <div>
                <div class="pair-main">{{ item.pair }}</div>
                <div class="pair-sub">{{ item.name }}</div>
              </div>
            </div>
            <svg class="sparkline" :viewBox="`0 0 ${item.spark.length * 6} 28`" preserveAspectRatio="none">
              <polyline
                :points="item.spark.map((v: number, i: number) => `${i * 6},${28 - v}`).join(' ')"
                fill="none"
                :stroke="item.changeClass === 'up' ? '#19C37D' : '#f45b73'"
                stroke-width="1.5"
                stroke-linejoin="round"
                stroke-linecap="round"
              />
            </svg>
            <div class="price-stack">
              <div class="price">{{ item.price }}</div>
              <div :class="['chg', item.changeClass]">{{ item.change }}</div>
            </div>
          </div>
        </div>


      </div>

      <!-- Bottom nav is in App.vue -->
    </div>
    </PullToRefresh>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onActivated, onUnmounted, onDeactivated } from 'vue'
import type { BackendTicker } from '@/api/backend'
import { useRouter } from 'vue-router'
import PullToRefresh from '@/components/PullToRefresh.vue'
import { useTickersStore } from '@/stores/useTickersStore'

const router = useRouter()

// Coin icon URLs with multiple fallback sources - Updated with correct Bitcoin ecosystem BRC20 token logos
const coinIconSources = {
  dex: [
    '/icon.svg',  // 用户提供的DEMO logo
    '',
    '',
    ''
  ],
  ordi: [
    '/icon.svg',  // 用户提供的ORDI logo
    '',
    '',
    ''
  ],
  sats: [
    '/icon.svg',  // 用户提供的SATS logo
    '',
    '',
    ''
  ],
  rats: [
    '/icon.svg',  // 用户提供的RATS logo
    '',
    '',
    ''
  ],
  ordx: [
    '',
    '',
    ''
  ],

}

// Track current source index for each coin type
const currentIconIndex = ref<Record<string, number>>({})

const getCoinIcon = (coinType: string) => {
  const sources = coinIconSources[coinType as keyof typeof coinIconSources]
  if (!sources || sources.length === 0) return ''
  
  // Get current index or default to 0
  const index = currentIconIndex.value[coinType] || 0
  
  // If index is beyond available sources, return empty
  if (index >= sources.length) return ''
  
  return sources[index]
}

const handleImageError = (event: Event, coinType: string) => {
  const img = event.target as HTMLImageElement
  
  // Get current index and sources
  const currentIndex = currentIconIndex.value[coinType] || 0
  const sources = coinIconSources[coinType as keyof typeof coinIconSources]
  
  if (!sources || currentIndex + 1 >= sources.length) {
    // No more sources to try, show fallback
    const parent = img.parentElement
    if (!parent) return
    
    // Hide the broken image
    img.style.display = 'none'
    
    // Create a fallback div
    const fallback = document.createElement('div')
    fallback.className = 'coin-fallback'
    
    // Set the symbol based on coin type
    const symbols: Record<string, string> = {
      dex: '₿',
      ordi: 'O',
      sats: 'S',
      orid: 'D',  // ORID使用D作为备选符号
      rats: 'R',
      ordx: 'X'
    }
    
    fallback.textContent = symbols[coinType] || coinType.charAt(0).toUpperCase()
    
    // Insert the fallback after the image
    parent.insertBefore(fallback, img.nextSibling)
    return
  }
  
  // Try next source
  currentIconIndex.value[coinType] = currentIndex + 1
  
  // Update image src to try next URL
  img.src = getCoinIcon(coinType)
  
  // Reset display in case it was hidden
  img.style.display = 'block'
  
  // Remove any existing fallback element
  const parent = img.parentElement
  if (parent) {
    const existingFallback = parent.querySelector('.coin-fallback')
    if (existingFallback) {
      parent.removeChild(existingFallback)
    }
  }
}

// 2026-06-02: 删死 tab '现货'/'榜单'(点了无过滤逻辑, sortedMarketData 只认 '自选' 触发收藏过滤).
// 当前只有 DEMO/BTC 一个交易对, '现货'/'榜单' 无意义. 留 '自选'(真过滤)+'全部'(不过滤=全展示).
const categoryTabs = ['自选', '现货', '榜单']
const activeCategory = ref('现货')

// === 搜索 + 收藏 ===
const showInlineSearch = ref(false)
const inlineSearchQ = ref('')
const inlineSearchRef = ref<HTMLInputElement | null>(null)
import { useFavoritesStore } from '@/stores/useFavoritesStore'
import { useT } from '@/i18n'

const { t } = useT()




const favStore = useFavoritesStore()
function isFav(symbol: string) { return favStore.isFavorite(symbol) }
function toggleFav(symbol: string) { favStore.toggle(symbol) }

// 2026-06-02: 删死 pill '24h ▾'(无排序逻辑). 留真有 sort 的 涨幅榜/成交额/新上线 + '全部'(走表头排序).
const subtabs = ['全部', '涨幅榜', '成交额', '新上线', '24h']
const activeSubtab = ref('全部')

// === 行情数据 — 从 useTickersStore 读 (与 HomePage 共享) ===
// 之前 Markets 单独调 listPairs() + getRecentTrades() × N 推补, 与 Home 的 listTickers()
// 走不同路径, 导致两页看到的币种数量、价格、涨跌可能不一致. 现全部走
const tickersStore = useTickersStore()

// Sparkline 数据接 tickersStore.ensureSparkline (24 个 1H 收盘价).
// 拿到真 closes 后归一化到 0..28px 作为 polyline y 坐标; 收盘价为空时退化为占位水平线.
function normalizeSparkPts(closes: number[], trend: 'up' | 'down'): number[] {
  if (!closes || closes.length < 2) {
    // 无真数据 fallback: 用 24h 涨跌方向画一条单调示意线 (不是 Math.random 随机起伏).
    const pts: number[] = []
    const start = trend === 'up' ? 6 : 22
    const end = trend === 'up' ? 22 : 6
    for (let i = 0; i < 24; i++) {
      pts.push(start + ((end - start) * i) / 23)
    }
    return pts
  }
  let lo = Infinity, hi = -Infinity
  for (const c of closes) { if (c < lo) lo = c; if (c > hi) hi = c }
  const span = hi - lo || 1
  // y 坐标系: 上方 0, 下方 28. 收盘价高 → y 小. (UI 模板 svg 已是上小下大)
  return closes.map(c => 28 - ((c - lo) / span) * 26 - 1)
}

// UI 装饰元数据 (币中文名 / icon 类 / 首字符 fallback) — 不是行情, 不变.
// 后端 tickers 带出的 base_asset 名去查, 查不到就用 base_asset 自身 + 首字符.
const COIN_META: Record<string, { coinClass: string; coinSymbol: string; name: string }> = {
  DEMO: { coinClass: 'dex', coinSymbol: '₿', name: '小比特币' },
  SATS: { coinClass: 'sats', coinSymbol: 'S', name: 'Satoshi' },
  ORDI: { coinClass: 'ordi', coinSymbol: 'O', name: 'Ordinals' },
  RATS: { coinClass: 'rats', coinSymbol: 'R', name: 'Rats' },
  ORDX: { coinClass: 'ordx', coinSymbol: 'X', name: 'Ord-X' },
  MUBI: { coinClass: 'mubi', coinSymbol: 'M', name: 'Mubi' },
  BTC:  { coinClass: 'btc',  coinSymbol: '₿', name: 'Bitcoin' },
}

function formatPriceDisplay(p: string): string {
  const n = parseFloat(p) || 0
  if (n === 0) return '—'
  if (n < 0.0001) return n.toFixed(10)
  if (n < 1) return n.toFixed(8)
  return n.toFixed(4)
}
function formatVolDisplay(v: string): string {
  const n = parseFloat(v) || 0
  if (n === 0) return '—'
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(2) + 'K'
  return n.toFixed(2)
}
function formatChangeDisplay(c: string): string {
  const n = parseFloat(c) || 0
  return (n >= 0 ? '+' : '') + n.toFixed(2) + '%'
}

// 从 tickersStore 拼出 MarketsPage 需要的 UI 形状.
// 添加 spark 是 UI 装饰, 后端未提供 7d K线点, 暂以随机点表现趋势 (跳动仅 mock).
//
// 2026-05-09 需求: 行情页 / 首页币种源**完全一体**. 这里读 coreTickers
// (白名单, 当前只 DEMO), 与 HomePage displayedPairs 完全同源同数量.
// 详见 useTickersStore.coreTickers 注释.
const marketData = computed(() => {
  return tickersStore.coreTickers.map((t, idx) => {
    const meta = COIN_META[t.base_asset] ?? {
      coinClass: t.base_asset.toLowerCase(),
      coinSymbol: t.base_asset.charAt(0).toUpperCase(),
      name: t.base_asset,
    }
    const change = parseFloat(t.change_24h) || 0
    // 排序用原始数值 (UI 显示字段已被 format* 加了 +/%/B/K 后缀, 不能直接比大小).
    // deployTime: 后端 ticker 暂无该字段, 兜底取 (后端补字段后自动生效), 缺省 0.
    const volumeNum = parseFloat(t.volume_24h) || 0
    const deployTime = Number(
      (t as unknown as { deployTime?: number | string; created_at?: number | string }).deployTime
      ?? (t as unknown as { created_at?: number | string }).created_at
      ?? 0,
    ) || 0
    return {
      id: idx + 1,
      symbol: t.base_asset,
      coinClass: meta.coinClass,
      coinSymbol: meta.coinSymbol,
      pair: t.symbol,
      name: meta.name,
      price: formatPriceDisplay(t.last_price),
      volume: formatVolDisplay(t.volume_24h),
      change: formatChangeDisplay(t.change_24h),
      changeClass: (change >= 0 ? 'up' : 'down') as 'up' | 'down',
      // 排序原始值
      changePct: change,
      volumeNum,
      deployTime,
      spark: normalizeSparkPts(tickersStore.getSparkline(t.symbol), change >= 0 ? 'up' : 'down'),
    }
  })
})

// 滚动到可视区时按需拉取该 symbol 的 24h K 线; 只对核心币种拉 (coreTickers).
// 后端 listTickers 通常 < 50 对, coreTickers 当前 1~3 个, 并发可控 (5min TTL 缓在 store).
watch(() => tickersStore.coreTickers, (list: BackendTicker[]) => {
  list.forEach((t: BackendTicker) => { void tickersStore.ensureSparkline(t.symbol) })
}, { immediate: true })

const goToTrade = (symbol: string) => {
  router.push(`/trade/${symbol}`)
}

// 排序功能
const sortField = ref<'name' | 'price' | ''>('')
const sortDir = ref<'asc' | 'desc'>('asc')

function toggleSort(field: 'name' | 'price') {
  if (sortField.value === field) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortField.value = field
    sortDir.value = field === 'price' ? 'desc' : 'asc'
  }
}

function sortArrow(field: string) {
  if (sortField.value !== field) return ''
  return sortDir.value === 'asc' ? '↑' : '↓'
}

const sortedMarketData = computed(() => {
  let data = [...marketData.value]
  // 自选 tab 过滤
  if (activeCategory.value === '自选') {
    data = data.filter(d => isFav(d.symbol))
  }
  // 搜索过滤
  if (inlineSearchQ.value) {
    const q = inlineSearchQ.value.toUpperCase()
    data = data.filter(d => d.pair.toUpperCase().includes(q) || d.name.toUpperCase().includes(q))
  }
  // 榜单 pill (activeSubtab) 排序: 涨幅榜/成交额/新上线按对应原始数值降序;
  // '全部' 不强制排序 (保留表头 sortField 手动排序结果).
  // 之前还有个 '24h ▾' pill 无排序逻辑 (死按钮), 已于 2026-06-02 删除.
  if (activeSubtab.value === '涨幅榜') {
    return data.sort((a, b) => b.changePct - a.changePct)
  }
  if (activeSubtab.value === '成交额') {
    return data.sort((a, b) => b.volumeNum - a.volumeNum)
  }
  if (activeSubtab.value === '新上线') {
    return data.sort((a, b) => b.deployTime - a.deployTime)
  }
  if (activeSubtab.value === '24h') {
    // 24h 视图: 按 24h 涨跌幅降序 (常见交易所 24h tab 排序)
    return data.sort((a, b) => b.changePct - a.changePct)
  }
  if (activeCategory.value === '榜单') {
    // 榜单: 默认按 24h 涨跌幅排行 (subtab 可再细分)
    return data.sort((a, b) => b.changePct - a.changePct)
  }
  // '现货'/'全部': 走表头点击排序 (name/price), 没点则原序.
  if (!sortField.value) return data
  return data.sort((a, b) => {
    let cmp = 0
    if (sortField.value === 'name') {
      cmp = a.pair.localeCompare(b.pair)
    } else if (sortField.value === 'price') {
      cmp = parseFloat(a.price) - parseFloat(b.price)
    }
    return sortDir.value === 'asc' ? cmp : -cmp
  })
})

// 下拉刷新 — PullToRefresh 调 store.fetch.
async function loadMarkets() {
  await tickersStore.fetch()
}

onMounted(() => {
  tickersStore.start(30_000) // 启动轮询 (内部 ref-count, 与 Home 共享同一个 timer)
})
onUnmounted(() => {
  tickersStore.stop()
})

// keep-alive: 缓存中暂停轮询, 激活时恢复 (防后台空耗资源).
onDeactivated(() => { tickersStore.stop() })
onActivated(() => { tickersStore.start(30_000) })
</script>

<style scoped>
.scope-markets {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --green: #19c37d;
  --red: #f45b73;
  --blue: #F7931A;
}

.scope-markets * {
  box-sizing: border-box;
}

.scope-markets {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: var(--bg);
  display: flex;
  width: 100%;
  min-height: 100dvh;
  justify-content: center;
  padding: 0;
  color: var(--text);
}

.scope-markets .phone {
  width: 100%;
  min-height: 100dvh;
  background: var(--bg);
  position: relative;
}

.scope-markets .status {
  height: var(--button-height-md); /* 36px */
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 var(--space-lg) var(--space-xs); /* 0 18px 6px */
  font-size: var(--font-size-md); /* 13px */
  font-weight: 700;
}

.scope-markets .content {
  padding: var(--space-sm) var(--space-md) var(--space-md);
}

.scope-markets .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-xs) 0 var(--space-sm); /* 6px 0 10px */
}

.scope-markets .title {
  font-size: var(--font-size-2xl); /* 20px - 更小一点 */
  font-weight: 900;
  letter-spacing: -0.5px;
}

.scope-markets .top-icons {
  display: flex;
  gap: var(--space-md); /* 14px */
  font-size: var(--font-size-2xl); /* 22px - 稍微大一些 */
  color: #333;
}

.scope-markets .search {
  margin-top: var(--space-xs); /* 8px */
  background: var(--soft);
  border-radius: var(--radius-xl); /* 20px */
  height: var(--button-height-xl); /* 52px */
  padding: 0 var(--space-md); /* 0 14px */
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
}

.scope-markets .search-left {
  display: flex;
  align-items: center;
  gap: var(--space-sm); /* 10px */
  color: #a0a7b3;
  font-size: var(--font-size-md); /* 13px - 缩小搜索字体 */
  font-weight: 700;
}

.scope-markets .category-tabs {
  display: flex;
  gap: var(--space-xl); /* 24px */
  align-items: flex-end;
  margin-top: var(--space-lg); /* 20px */
  padding: 0 var(--space-xxs) var(--space-md); /* 0 4px 16px */
  white-space: nowrap;
  overflow: hidden;
}

.scope-markets .category-tabs span {
  font-size: var(--font-size-xl); /* 17px - 缩小分类标签字体 */
  font-weight: 800;
  color: #9aa1ad;
  cursor: pointer;
}

.scope-markets .category-tabs .active {
  color: #111;
  position: relative;
}

.scope-markets .category-tabs .active:after {
  content: "";
  position: absolute;
  left: 0;
  bottom: -16px;
  width: 24px;
  height: var(--space-xxs); /* 4px */
  border-radius: 999px;
  background: linear-gradient(90deg, #F7931A, #F7931A); /* DEMO 橘黄 */
}

.scope-markets .subtabs {
  margin-top: var(--space-lg); /* 20px */
  display: flex;
  gap: var(--space-sm); /* 12px */
  overflow: hidden;
}

.scope-markets .pill {
  height: var(--button-height-md); /* 36px */
  padding: 0 var(--space-md); /* 0 16px */
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-sm); /* 12px */
  font-weight: 700;
  color: #586170;
  white-space: nowrap;
  cursor: pointer;
}

.scope-markets .pill.active {
  /* 柔和浅橙底 + 橙描边 + 橙文字 (与界面整体浅色调统一) */
  background: rgba(247, 147, 26, 0.10);
  border: 1px solid rgba(247, 147, 26, 0.4);
  color: #F7931A;
}

.scope-markets .table-head {
  margin-top: var(--space-lg); /* 20px */
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: var(--space-sm); /* 12px */
  color: var(--sub);
  font-size: var(--font-size-md); /* 12px */
  padding-bottom: var(--space-sm); /* 12px */
  border-bottom: 1px solid var(--line);
  user-select: none;
}
.scope-markets .table-head div { cursor: pointer; }

.scope-markets .table-head div:nth-child(2) {
  text-align: right;
}

.scope-markets .list {
  margin-top: 4px;
}

.scope-markets .row {
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: var(--space-sm); /* 12px */
  align-items: center;
  padding: var(--space-md) 0; /* 16px 0 */
  border-bottom: 1px solid #f0f2f5;
  cursor: pointer;
}

.scope-markets .pairbox {
  display: flex;
  align-items: center;
  gap: var(--space-sm); /* 12px */
  min-width: 0;
  flex: 1;
}

.scope-markets .coin {
  width: var(--icon-size-sm); /* 18px - 再次缩小图标 */
  height: var(--icon-size-sm); /* 18px - 再次缩小图标 */
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-xs); /* 8px - 再次缩小字体 */
  font-weight: 900;
  color: #fff;
  flex: none;
  object-fit: cover;
  background: #F5F5F5; /* Fallback background */
}

.scope-markets .coin-fallback {
  width: var(--icon-size-sm); /* 18px - 再次缩小图标 */
  height: var(--icon-size-sm); /* 18px - 再次缩小图标 */
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-xs); /* 8px - 再次缩小字体 */
  font-weight: 900;
  color: #fff;
  flex: none;
  background: #6c7480; /* Default fallback background */
}

.scope-markets .coin.dex {
  background: transparent;
}

.scope-markets .coin.ordi {
  background: transparent;
}

.scope-markets .coin.sats {
  background: transparent;
}

.scope-markets .coin.rats {
  background: transparent;
}

.scope-markets .coin.mubi {
  background: transparent;
}

.scope-markets .coin.ordx {
  background: transparent;
}

.scope-markets .pair-main {
  font-size: var(--font-size-md); /* 12px - 再次缩小字体 */
  font-weight: 800;
  line-height: 1.1;
}

.scope-markets .pair-sub {
  margin-top: var(--space-xxs); /* 4px */
  font-size: var(--font-size-md); /* 12px */
  color: var(--sub);
}

/* === Mini Sparkline (通用风格 7日趋势线) === */
.scope-markets .sparkline {
  width: 56px;
  height: 28px;
  flex-shrink: 0;
  margin-left: auto;
  margin-right: 8px;
}

.scope-markets .price-stack {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--space-xxs); /* 4px */
  flex-shrink: 0;
}

.scope-markets .price {
  font-size: var(--font-size-md); /* 12px - 再次缩小字体 */
  font-weight: 800;
  line-height: 1.1;
}

.scope-markets .chg {
  font-size: var(--font-size-sm);
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 4px;
  color: #fff;
  min-width: 64px;
  text-align: center;
  line-height: 1.3;
}

.scope-markets .chg.up {
  background: #19C37D;
  color: #fff;
}

.scope-markets .chg.down {
  background: #f45b73;
  color: #fff;
}

.scope-markets .notice {
  margin-top: var(--space-lg); /* 20px */
  background: transparent;
  border: 1px solid var(--line);
  border-radius: var(--radius-xl); /* 20px */
  padding: var(--space-md) var(--space-md); /* 16px 16px */
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm); /* 12px */
  cursor: pointer;
}

.scope-markets .notice-left {
  display: flex;
  align-items: center;
  gap: var(--space-sm); /* 12px */
}

.scope-markets .dot {
  width: var(--space-xs); /* 8px */
  height: var(--space-xs); /* 8px */
  border-radius: 50%;
  background: transparent;
}

.scope-markets .notice-main {
  font-size: var(--font-size-md); /* 12px */
  font-weight: 700;
  color: #333;
}

/* === 收藏星标 === */
.scope-markets .fav-star {
  font-size: 16px;
  color: #ccc;
  cursor: pointer;
  padding: 4px;
  margin-right: 4px;
  flex-shrink: 0;
  -webkit-tap-highlight-color: transparent;
}
.scope-markets .row { display: flex; align-items: center; }

/* === 行内搜索 === */
.scope-markets .inline-search {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  padding: 0 2px;
}
.scope-markets .inline-search-input {
  flex: 1;
  height: 36px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--soft);
  color: var(--text);
  padding: 0 12px;
  font-size: 13px;
  outline: none;
  box-sizing: border-box;
}
.scope-markets .inline-search-input:focus { border-color: var(--blue); }
.scope-markets .inline-search-close {
  font-size: 14px;
  color: var(--sub);
  cursor: pointer;
  padding: 4px;
}
</style>
