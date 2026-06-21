<!--
  InscriptionRankingPage.vue — 铭文榜单 (通用 钱包「铭文」一级菜单)

  能力:
    - 搜索 (合集/铭文 ID/地址)
    - 铭刻中心入口 (跳到 InscriptionCreatePage)
    - 视图 tabs: 铭文 (BRC-20 ticker) / 合集 (Ordinals NFT collection)
    - 子 tabs: 我的关注 / 热门榜 / 全部 / 铸造中
    - 时间窗口选择 (1h / 24h / 7d / 30d)
    - 排序列: 代币/交易额 / 价格 / 涨跌幅
    - 列表: 名称 + 量 (BTC) + 价格 (CNY/sats) + 涨跌幅 %

  数据源:
    - 合集 view: Magic Eden API (popular / trending / search)
    - 铭文 view (BRC-20 ticker): TODO 接 UniSat / GeniiData / 交易所 indexer

  路由: /inscription/ranking
-->
<template>
  <div class="ir-page">
    <PullToRefresh :on-refresh="reload">
    <header class="ir-top">
      <button class="ir-back" @click="goBack">‹</button>
      <h1 class="ir-title">BRC-20 铭文中心</h1>
      <button class="ir-fav" @click="$router.push('/marketplace/magic-eden')" title="收藏夹">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
      </button>
    </header>

    <!-- 搜索栏 -->
    <div class="ir-search-box">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input
        v-model="searchQuery"
        type="text"
        class="ir-search-input"
        placeholder="搜索合集、铭文或地址"
        @input="onSearch"
      />
      <span v-if="searchQuery" class="ir-search-clear" @click="clearSearch">✕</span>
    </div>

    <!-- : 快捷入口条删除 (用户反馈: P2P/Stamps/我的挂单 不需要在此页显示) -->
    <div class="ir-quicklinks" v-if="false">
      <a class="ir-quick" @click="$router.push('/wallet/market?tab=p2p')">
        <span class="ir-quick-icon">🌐</span>
        <span class="ir-quick-text">{{ t('walletp2p.title') }}</span>
      </a>
      <a class="ir-quick" @click="$router.push('/wallet/market?tab=stamps')">
        <span class="ir-quick-icon">🎟</span>
        <span class="ir-quick-text">Stamps</span>
      </a>
      <a class="ir-quick" @click="$router.push('/wallet/market?tab=mine')">
        <span class="ir-quick-icon">📋</span>
        <span class="ir-quick-text">{{ t('walletmarket.tab.mine') }}</span>
      </a>
    </div>

    <!-- 铭刻中心大卡 -->
    <div class="ir-mint-card" @click="$router.push('/inscription/create')">
      <div class="ir-mint-icon">
        <svg viewBox="0 0 64 64" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <rect x="14" y="14" width="36" height="36" rx="6"/>
          <path d="M22 22l20 20M42 22L22 42"/>
          <circle cx="32" cy="32" r="14" stroke-dasharray="2 2"/>
        </svg>
      </div>
      <div class="ir-mint-text">
        <div class="ir-mint-title">铭刻中心 →</div>
        <div class="ir-mint-sub">一站式铭文铸造平台 · 任意 content (text/image/json/file)</div>
      </div>
    </div>

    <!-- 视图 tabs (铭文 / 合集) -->
    <div class="ir-view-tabs">
      <span :class="{ active: view === 'ticker' }" @click="view = 'ticker'">{{ t('asset.inscription') }}</span>
      <span :class="{ active: view === 'collection' }" @click="view = 'collection'">合集</span>
      <span class="ir-view-spacer"></span>
      <span class="ir-view-emoji">🟠</span>
    </div>

    <!-- 子 tabs + 时间窗口 -->
    <div class="ir-sub-row">
      <div class="ir-sub-tabs">
        <span :class="{ active: filter === 'fav' }" @click="setFilter('fav')">我的关注</span>
        <span :class="{ active: filter === 'hot' }" @click="setFilter('hot')">热门榜</span>
        <span :class="{ active: filter === 'all' }" @click="setFilter('all')">{{ t('common.all') }}</span>
        <span :class="{ active: filter === 'minting' }" @click="setFilter('minting')">铸造中</span>
      </div>
      <select v-model="timeWindow" class="ir-time-select" @change="reload">
        <option value="1h">1 小时</option>
        <option value="24h">24 小时</option>
        <option value="7d">7 天</option>
        <option value="30d">30 天</option>
      </select>
    </div>

    <!-- 列 headers -->
    <div class="ir-col-headers">
      <div class="ir-col-name" @click="setSort('name')">
        代币 / 交易额
        <span class="ir-col-sort">{{ sortBy === 'name' ? (sortDir === 'desc' ? '▾' : '▴') : '▴' }}</span>
      </div>
      <div class="ir-col-price" @click="setSort('price')">
        {{ t('common.price') }}
        <span class="ir-col-sort">{{ sortBy === 'price' ? (sortDir === 'desc' ? '▾' : '▴') : '▾' }}</span>
      </div>
      <div class="ir-col-change" @click="setSort('change')">
        {{ t('home.col.change') }}
        <span class="ir-col-sort">{{ sortBy === 'change' ? (sortDir === 'desc' ? '▾' : '▴') : '▾' }}</span>
      </div>
    </div>

    <!-- 加载 -->
    <div v-if="loading" class="ir-loading">
      <div class="ir-spinner"></div>
      {{ t('common.loading_dots') }}
    </div>
    <div v-else-if="errMsg" class="ir-error">⚠ {{ errMsg }}</div>

    <!-- 收藏空态 (统一 EmptyState) -->
    <EmptyState
      v-else-if="filter === 'fav' && rows.length === 0"
      preset="list"
      title="未关注任何合集 / ticker"
      desc="在热门榜点 ☆ 收藏后这里会显示"
    />

    <!-- 行列表 -->
    <div v-else class="ir-rows">
      <div
        v-for="(r, i) in rows"
        :key="r.symbol"
        class="ir-row"
        @click="onRowClick(r)"
      >
        <div class="ir-rank-cell">
          <div class="ir-rank-num">{{ i + 1 }}</div>
          <div class="ir-row-icon" :style="{ background: rowColor(r.symbol) }">
            <LazyImage v-if="r.imageURI" :src="r.imageURI" :alt="r.name" aspect="1/1" rounded="10px" />
            <span v-else>{{ r.name.charAt(0).toUpperCase() }}</span>
          </div>
        </div>
        <div class="ir-name-cell">
          <div class="ir-row-name">{{ r.symbol }}</div>
          <!-- 副行: 持有人数 + 累计 BTC 成交量 (持有人排名最重要 — 反应 token 真实热度).
               公开数据源不返 24h 字段所以 vol 用累计代理. 两者用 · 分隔. -->
          <div class="ir-row-volume">
            <span v-if="r.holders" class="ir-meta-holders">{{ r.holders.toLocaleString() }} 持有</span>
            <span v-if="r.holders && r.volume" class="ir-meta-sep"> · </span>
            <span v-if="r.volume">{{ formatBtc(r.volume) }}</span>
          </div>
        </div>
        <div class="ir-price-cell">
          <div class="ir-row-cny">{{ fiat.symbol.value }}{{ formatCny(r.priceCny) }}</div>
          <div class="ir-row-sats">{{ formatSats(r.priceSats) }}</div>
        </div>
        <div class="ir-change-cell" :class="r.change >= 0 ? 'up' : 'down'">
          {{ r.change >= 0 ? '+' : '' }}{{ r.change.toFixed(2) }}%
        </div>
      </div>
    </div>
    </PullToRefresh>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import PullToRefresh from '@/components/PullToRefresh.vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'

import {
  getPopularCollections,
  getTrendingCollections,
  searchCollections,
  type MeCollection,
} from '../services/magicEdenApi'
import {
  getIndexerTokens,
  isSelfIndexerEnabled,
  type IndexerToken,
} from '../services/selfIndexerApi'
import { fetchBrc20Tickers } from '../services/walletMarketService'
import { sdkBrc20 } from '@/api/sdkBrc20' // brc20/rankings 数据接口
import { usePriceStore } from '../stores/usePriceStore'
import { useFiat } from '../utils/useFiat'
import EmptyState from '@/components/EmptyState.vue'
import LazyImage from '@/components/LazyImage.vue'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()
const priceStore = usePriceStore()
const fiat = useFiat()

type View = 'ticker' | 'collection'
type Filter = 'fav' | 'hot' | 'all' | 'minting'
type SortBy = 'name' | 'price' | 'change'
type TimeWindow = '1h' | '24h' | '7d' | '30d'

// 默认进 'ticker' tab — 数据走自建 indexer 的 演示数据源 (10000 token).
// 'collection' tab 当前只能依赖 Magic Eden API, 上游频繁 503, 默认不走.
const view = ref<View>('ticker')
const filter = ref<Filter>('hot')
const sortBy = ref<SortBy>('change')
const sortDir = ref<'asc' | 'desc'>('desc')
const timeWindow = ref<TimeWindow>('24h')

const loading = ref(false)
const errMsg = ref('')

interface RankRow {
  symbol: string
  name: string
  imageURI?: string
  volume: number      // BTC sats (24h 成交)
  priceSats: number   // 当前 floor / price (sats), 允许浮点 (sub-sats 代币)
  priceCny: number    // 折算 CNY
  change: number      // 涨跌幅 % (按 timeWindow)
  // 额外 通用风格字段 (可选)
  holders?: number
  tx24h?: number
  marketCapUsd?: number
}

const rawRows = ref<RankRow[]>([])

// === 收藏 ===
const FAV_KEY_TICKER = 'dex:rank:fav:ticker:v1'
const FAV_KEY_COLL = 'dex:rank:fav:coll:v1'
function loadFavSet(view: View): Set<string> {
  try {
    const raw = localStorage.getItem(view === 'ticker' ? FAV_KEY_TICKER : FAV_KEY_COLL)
    return new Set(raw ? JSON.parse(raw) as string[] : [])
  } catch { return new Set() }
}
const favTicker = ref(loadFavSet('ticker'))
const favColl = ref(loadFavSet('collection'))
const favSet = computed(() => view.value === 'ticker' ? favTicker.value : favColl.value)

// === 排序后的行 ===
const rows = computed<RankRow[]>(() => {
  let list = rawRows.value.slice()
  // filter: 收藏
  if (filter.value === 'fav') {
    list = list.filter(r => favSet.value.has(r.symbol))
  }
  // 排序
  const dir = sortDir.value === 'desc' ? -1 : 1
  list.sort((a, b) => {
    let cmp = 0
    if (sortBy.value === 'name') cmp = a.name.localeCompare(b.name)
    else if (sortBy.value === 'price') cmp = a.priceSats - b.priceSats
    else if (sortBy.value === 'change') cmp = a.change - b.change
    return cmp * dir
  })
  return list
})

// === 搜索 ===
const searchQuery = ref('')
let searchTimer: number | null = null
function onSearch() {
  if (searchTimer) window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(() => reload(), 300)
}
function clearSearch() {
  searchQuery.value = ''
  reload()
}

// === 排序切换 ===
function setSort(by: SortBy) {
  if (sortBy.value === by) {
    sortDir.value = sortDir.value === 'desc' ? 'asc' : 'desc'
  } else {
    sortBy.value = by
    sortDir.value = 'desc'
  }
}

function setFilter(f: Filter) {
  filter.value = f
  if (f !== 'fav') reload()
}

// === 数据加载 ===
async function reload() {
  loading.value = true
  errMsg.value = ''
  try {
    if (view.value === 'collection') {
      await loadCollections()
    } else {
      await loadTickers()
    }
  } catch (e: any) {
    errMsg.value = e.message ?? String(e)
  } finally {
    loading.value = false
  }
}

async function loadCollections() {
  // ME API 当前返回 503 (上游故障) — 包一层 try, 失败时显示空集合而不是红色 Load failed.
  // TODO: ME 恢复后或通过 indexer 镜像 ME 集合, 这里改成 indexer 优先.
  let list: MeCollection[] = []
  try {
    if (searchQuery.value.trim()) {
      list = await searchCollections(searchQuery.value, 50)
    } else if (filter.value === 'hot' || filter.value === 'all') {
      if (filter.value === 'hot' && (timeWindow.value === '1h' || timeWindow.value === '24h' || timeWindow.value === '7d')) {
        list = await getTrendingCollections({ window: timeWindow.value, limit: 50 })
      } else {
        list = await getPopularCollections(50)
      }
    } else if (filter.value === 'minting') {
      // 新部署集合 — 暂用 popular fallback
      list = await getPopularCollections(50)
    }
  } catch (e) {
    // ME upstream 不可用 (503 / 502 等) — 静默降级, 不影响 BRC-20 子页
    console.warn('[ir] Magic Eden collections failed (will show empty):', e)
    list = []
  }
  const btcCny = priceStore.prices['bitcoin']?.cny || 600000
  rawRows.value = list.map(c => ({
    symbol: c.symbol,
    name: c.name,
    imageURI: c.imageURI,
    volume: c.volume24h ?? c.totalVolume ?? 0,
    priceSats: c.floorPrice ?? 0,
    priceCny: ((c.floorPrice ?? 0) / 1e8) * btcCny,
    // ME API 暂不直接返回涨跌幅, 暂留 0 / 用 mock
    change: 0,
  }))
}

async function loadTickers() {
  // ====================================================================
  // BRC-20 ticker 排行榜 (与钱包 P2P hub 同源):
  //   - 主路径: walletMarketService.fetchBrc20Tickers (聚合数据源 + BIS + CoinGecko)
  //     这样两个入口 (`/inscription/ranking` 和 `/wallet/market` 的 BRC-20 tab)
  //     行为完全一致, 都能享受 BIS 多市场聚合 / CoinGecko 真实价 / 自建 indexer.
  //   - 客户端排序: 当前的 sortBy / filter 映射到对应字段排序
  //   - 客户端搜索: 直接传给 fetchBrc20Tickers (search 参数 backend 也支持)
  //   - 兜底: 聚合层失败时 fallback indexer 直查, 再不行就 MOCK 保证 UI 不崩
  // ====================================================================
  const btcCny = priceStore.prices['bitcoin']?.cny || 600000
  const search = searchQuery.value.trim()

  let rows: RankRow[] = []

  // SWR 后台刷新 → 把新数据映射回 rows 并替换 rawRows.value (UI 自动 reactive 重渲染).
  // 抽出来供 fetchBrc20Tickers 同步路径 + onUpdate 异步路径共用.
  const mapResultToRows = (r: { items?: any[] }): RankRow[] => {
    if (!r.items || r.items.length === 0) return []
    return r.items.map((it: any) => {
      const priceSats = it.unitPriceSats ?? 0
      const meta = it.meta ?? {}
      return {
        symbol: it.title,
        name: it.title,
        imageURI: typeof it.thumb === 'string' && it.thumb.startsWith('http') ? it.thumb : undefined,
        volume: it.volume24h ?? 0,
        priceSats,
        priceCny: priceSats > 0 ? priceSats / 1e8 * btcCny : 0,
        change: (it.change24h ?? 0) * 100,
        holders: meta.holders,
        tx24h: meta.transactions24h,
        marketCapUsd: meta.marketCap,
      }
    })
  }

  // 优先调后端 /demo-api/L2/brc20/rankings (跟 ME/UniSat 无关).
  // 后端聚合成交数据 24h + BRC20 状态机. nil 或空就 fallback 老聚合层.
  try {
    const rk = await sdkBrc20.listRankings('24h', 100)
    if (rk?.rankings?.length) {
      rows = rk.rankings.map(r => {
        const priceSats = r.last_price_sats || 0
        return {
          symbol: r.ticker,
          name: r.ticker,
          imageURI: undefined,
          volume: r.volume_24h_sats || 0, // 真 sats 直接当 volume 渲染
          priceSats,
          priceCny: priceSats > 0 ? priceSats / 1e8 * btcCny : 0,
          change: (r.change_pct_bps_24h || 0) / 100, // 真 bps → %
          holders: r.holders,
          tx24h: r.trades_24h,
          marketCapUsd: undefined,
        }
      })
    }
  } catch (e) {
    console.warn('[ir] sdkBrc20.listRankings failed (fallback walletMarketService):', e)
  }

  // rankings 空 → fallback walletMarketService 聚合层 (BIS / CoinGecko / 数据源)
  if (rows.length === 0) try {
    const r = await fetchBrc20Tickers({
      search: search || undefined,
      // SWR: cache 命中时立即返旧数据 (秒开), 后台拉新数据后通过 onUpdate 覆盖 UI.
      // 用户只在切搜索关键字 / 5 分钟未刷新时会看到 loading; 多数情况秒开.
      onUpdate: (next) => {
        const updated = mapResultToRows(next)
        if (updated.length > 0) {
          // 后台拿到新数据, 客户端搜索过滤同步用最新 search
          const q = searchQuery.value.trim().toLowerCase()
          rawRows.value = q
            ? updated.filter(rw => rw.symbol.toLowerCase().includes(q) || rw.name.toLowerCase().includes(q))
            : updated
        }
      },
    })
    rows = mapResultToRows(r)
  } catch (e) {
    console.warn('[ir] fetchBrc20Tickers failed, fallback to indexer-direct:', e)
  }

  // 兜底: 聚合层空 → 直接打 indexer (演示数据源, 10000 token, 字段最全)
  if (rows.length === 0 && isSelfIndexerEnabled()) {
    let sortKey: 'btc_volume_24h' | 'holders' | 'floor_price_sats' | 'transactions_24h' = 'btc_volume_24h'
    if (filter.value === 'all') sortKey = 'holders'
    else if (filter.value === 'minting') sortKey = 'transactions_24h'
    if (sortBy.value === 'price') sortKey = 'floor_price_sats'
    else if (sortBy.value === 'change') sortKey = 'transactions_24h'

    let tokens: IndexerToken[] = []
    try {
      tokens = await getIndexerTokens({
        marketplace: 'okx',
        kind: 'brc20',
        sortBy: sortKey,
        order: 'desc',
        limit: 500,
      })
    } catch (e) { console.warn('[ir] indexer tokens failed:', e) }

    rows = tokens.map(t => {
      const priceSats = t.floor_price_sats ?? 0
      const change = (t.holders_change_24h != null ? t.holders_change_24h * 100 : 0) +
                     (t.price_change_24h != null ? t.price_change_24h * 100 : 0)
      return {
        symbol: t.ticker,                       // 保留原大小写 (DEMO / ordi / SATS 等)
        name: t.ticker,
        imageURI: t.icon_url ?? undefined,
        volume: (t.btc_volume_24h ?? 0) * 1e8,
        priceSats,
        priceCny: priceSats / 1e8 * btcCny,
        change,
        holders: t.holders ?? undefined,
        tx24h: t.transactions_24h ?? undefined,
        marketCapUsd: t.usd_market_cap ?? undefined,
      }
    })
  }

  // 客户端搜索过滤 (覆盖 fetchBrc20Tickers 没传 search 也能过滤)
  const q = search.toLowerCase()
  if (q) rows = rows.filter(r => r.symbol.toLowerCase().includes(q) || r.name.toLowerCase().includes(q))

  // 全部数据源都空 → 显示空状态 (而非 MOCK 假数据), 由 UI 层处理空 list 提示.
  // 之前在数据返空时 fallback 到 MOCK_BRC20_RANKING 会让用户误以为是实际行情.
  rawRows.value = rows
}

// 历史 mock 数据已删: 数据返空时由 EmptyState 提示,
// 不再用占位数组 fallback 让用户误以为是实际行情.

// === 行交互 ===
function onRowClick(r: RankRow) {
  if (view.value === 'collection') {
    // 跳到 Magic Eden 集合详情
    router.push({ path: '/marketplace/magic-eden', query: { symbol: r.symbol } })
  } else {
    // 跳 BRC-20 ticker 详情 — 与 P2P hub 同终点 (Brc20TokenMarketPage),
    // 而非旧的 /inscription/detail/:symbol (InscriptionDetailPage, 空数据).
    // 这样不管从 "比特生态" / P2P / 直链 进入, 详情页统一为 Brc20TokenMarketPage.
    router.push(`/brc20/token/${encodeURIComponent(r.symbol)}`)
  }
}

function rowColor(symbol: string): string {
  // 按 symbol hash 派色
  let h = 0
  for (let i = 0; i < symbol.length; i++) h = (h * 31 + symbol.charCodeAt(i)) | 0
  const hue = Math.abs(h) % 360
  return `linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${(hue + 40) % 360} 65% 50%))`
}

// === 格式化 ===
function formatBtc(sats: number): string {
  const btc = sats / 1e8
  if (btc >= 1) return `${btc.toFixed(4)} BTC`
  if (btc >= 0.0001) return `${btc.toFixed(6)} BTC`
  return `${sats.toLocaleString()} sats`
}
/**
 * 通用风格 0-counter 显示: 0.00000000168 → 0.0₈168
 *   - 极小数避免显示一长串 0
 *   - 下标表示 0 的个数 (从小数点后第一位算起)
 *   - 截取 displayDigits 位有效数字
 */
function formatSubDecimal(v: number, displayDigits = 3): string {
  if (!Number.isFinite(v) || v <= 0) return '0'
  if (v >= 0.01) return v.toFixed(4)         // 大于 0.01 直接小数
  // 找小数点后开头连续 0 的个数
  const s = v.toFixed(20)                    // 拆出 0.0000...123 完整串
  const dot = s.indexOf('.')
  if (dot < 0) return s
  let zeros = 0
  for (let i = dot + 1; i < s.length; i++) {
    if (s[i] === '0') zeros++
    else break
  }
  // 取后面 displayDigits 位有效数字
  const sig = s.slice(dot + 1 + zeros).replace(/0+$/, '').slice(0, displayDigits) || '0'
  if (zeros < 4) {
    // 0 不多就直接显示小数 (0.001234)
    return `0.${'0'.repeat(zeros)}${sig}`
  }
  // 0 ≥ 4 用零下标紧凑形式
  const subDigits = String(zeros).split('').map(d => '₀₁₂₃₄₅₆₇₈₉'[+d]).join('')
  return `0.0${subDigits}${sig}`
}

function formatCny(v: number): string {
  // v3.3 先按目标货币转换, 再格式化
  const t = fiat.toFiatNumber(v)
  if (t >= 1) return t.toLocaleString('en-US', { maximumFractionDigits: 4, minimumFractionDigits: 2 })
  if (t <= 0) return '0.00'
  return formatSubDecimal(t, 4)
}
function formatSats(s: number): string {
  if (!s || s <= 0) return '—'
  if (s >= 1) return `${Math.round(s).toLocaleString()} sats`
  // sub-sats 代币: 通用风格零下标紧凑 (0.0₅168)
  return `${formatSubDecimal(s, 3)} sats`
}

/** 紧凑数字: 12345 → 12.3K, 1234567 → 1.23M (通用风格) */
function formatCompact(n: number | undefined): string {
  if (!n || n <= 0) return '—'
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'
  return Math.round(n).toLocaleString()
}

function goBack() {
  safeBack(router, 'inscription-ranking')
}

onMounted(reload)
</script>

<style scoped>
.ir-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.ir-top {
  display: flex; align-items: center; gap: 8px;
  padding: 4px 0 12px;
}
.ir-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.ir-title {
  flex: 1; font-size: 17px; font-weight: 700; margin: 0;
  text-align: center;
}
.ir-fav {
  background: none; border: none;
  width: 32px; height: 32px;
  color: var(--text); cursor: pointer;
  display: flex; align-items: center; justify-content: center;
}

/* 搜索栏 */
.ir-search-box {
  display: flex; align-items: center; gap: 8px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 999px;
  padding: 10px 14px;
  margin-bottom: 14px;
  color: var(--sub, #707A8A);
}
.ir-search-input {
  flex: 1;
  background: none; border: none; outline: none;
  color: var(--text);
  font-size: 13px;
}
.ir-search-input::placeholder { color: var(--muted, #5b6068); }
.ir-search-clear {
  cursor: pointer; padding: 0 4px;
  font-size: 14px;
  color: var(--sub);
}

/* 次要市场快捷入口 (P2P / Stamps / 我的挂单) */
.ir-quicklinks {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}
.ir-quick {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 10px 8px;
  cursor: pointer;
  color: var(--text);
  text-decoration: none;
  transition: all 0.15s;
}
.ir-quick:hover {
  border-color: var(--orange, #f7931a);
  transform: translateY(-1px);
}
.ir-quick-icon { font-size: 16px; }
.ir-quick-text { font-size: 12px; font-weight: 600; }

/* 铭刻中心大卡 */
.ir-mint-card {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(25, 195, 125, 0.06));
  border: 1px solid rgba(247, 147, 26, 0.25);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 16px;
  cursor: pointer;
  transition: transform 0.1s;
}
.ir-mint-card:hover { transform: translateY(-1px); }

.ir-mint-icon {
  color: var(--orange, #f7931a);
  flex-shrink: 0;
}
.ir-mint-title {
  font-size: 15px; font-weight: 700;
}
.ir-mint-sub {
  font-size: 11px; color: var(--sub);
  margin-top: 4px;
}

/* 视图 tabs (铭文 / 合集) */
.ir-view-tabs {
  display: flex; align-items: center; gap: 20px;
  border-bottom: 1px solid var(--line);
  padding: 0 4px;
  margin-bottom: 12px;
}
.ir-view-tabs span {
  font-size: 15px; font-weight: 700;
  padding: 10px 0;
  cursor: pointer;
  color: var(--sub);
  border-bottom: 2px solid transparent;
}
.ir-view-tabs span.active {
  color: var(--text);
  border-bottom-color: var(--orange, #f7931a);
}
.ir-view-spacer { flex: 1; }
.ir-view-emoji {
  font-size: 14px;
  padding: 6px 0;
  cursor: default;
}

/* 子 tabs + 时间 */
.ir-sub-row {
  display: flex; align-items: center; gap: 12px;
  margin-bottom: 14px;
  padding: 0 4px;
}
.ir-sub-tabs {
  display: flex; gap: 16px;
  flex: 1;
  overflow-x: auto;
}
.ir-sub-tabs span {
  font-size: 12px; font-weight: 600;
  color: var(--sub);
  cursor: pointer;
  white-space: nowrap;
  padding: 4px 0;
  position: relative;
}
.ir-sub-tabs span.active {
  color: var(--text);
}
.ir-sub-tabs span.active::after {
  content: '';
  position: absolute;
  bottom: -2px; left: 0; right: 0;
  height: 3px;
  background: var(--orange, #f7931a);
  border-radius: 2px;
}
.ir-time-select {
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 11px;
  flex-shrink: 0;
}

/* 列 headers */
.ir-col-headers {
  display: flex; align-items: center;
  padding: 8px 4px;
  font-size: 11px;
  color: var(--sub, #707A8A);
  border-bottom: 1px solid var(--line);
}
.ir-col-name {
  flex: 1.2;
  cursor: pointer;
  padding-left: 56px;  /* 给 rank + icon 留位置 */
}
.ir-col-price {
  flex: 1;
  text-align: right;
  cursor: pointer;
}
.ir-col-change {
  flex: 0.6;
  text-align: right;
  cursor: pointer;
}
.ir-col-sort {
  display: inline-block;
  margin-left: 2px;
  color: var(--muted, #5b6068);
}

.ir-loading {
  display: flex; flex-direction: column; align-items: center;
  padding: 60px 0;
  color: var(--sub);
  font-size: 13px;
}
.ir-spinner {
  width: 28px; height: 28px;
  border: 3px solid var(--line);
  border-top-color: var(--orange);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 10px;
}
@keyframes spin { to { transform: rotate(360deg); } }
.ir-error {
  text-align: center;
  padding: 30px 16px;
  color: #F45B73;
  font-size: 12px;
}
.ir-empty {
  text-align: center;
  padding: 60px 20px;
  color: var(--sub);
}
.ir-empty-icon { font-size: 36px; margin-bottom: 8px; }
.ir-empty-sub { font-size: 11px; margin-top: 6px; }

/* 行列表 */
.ir-rows { display: flex; flex-direction: column; }
.ir-row {
  display: flex; align-items: center;
  padding: 12px 4px;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  transition: background-color 0.1s;
}
.ir-row:hover { background: rgba(255, 255, 255, 0.03); }

.ir-rank-cell {
  display: flex; align-items: center; gap: 8px;
  width: 56px;
  flex-shrink: 0;
}
.ir-rank-num {
  font-size: 11px;
  color: var(--muted);
  font-family: monospace;
  width: 16px;
  text-align: center;
}
.ir-row-icon {
  width: 32px; height: 32px;
  border-radius: 50%;
  overflow: hidden;
  display: flex; align-items: center; justify-content: center;
  color: #fff;
  font-weight: 700;
  font-size: 12px;
  flex-shrink: 0;
}
.ir-row-icon img { width: 100%; height: 100%; object-fit: cover; }

.ir-name-cell { flex: 1.2; min-width: 0; }
.ir-row-name {
  font-size: 13px; font-weight: 700;
  color: var(--text);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.ir-row-volume {
  font-size: 11px; color: var(--sub);
  margin-top: 2px;
}
.ir-row-meta {
  font-size: 10px; color: var(--sub);
  opacity: 0.75;
  margin-top: 2px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

.ir-price-cell {
  flex: 1;
  text-align: right;
}
.ir-row-cny {
  font-size: 13px; font-weight: 700;
  color: var(--text);
}
.ir-row-sats {
  font-size: 11px; color: var(--sub);
  margin-top: 2px;
}

.ir-change-cell {
  flex: 0.6;
  text-align: right;
  font-size: 13px; font-weight: 700;
}
.ir-change-cell.up { color: #19c37d; }
.ir-change-cell.down { color: #F45B73; }
</style>
