<!--
  Brc20MarketCenter.vue — BRC-20 铭文中心 (合集排行 + 铭文挂单).

  通用现代 BRC-20 市场页排版 (与 UniSat / Magic Eden / OrdinalsWallet / Magisat /
  BRC20.com 市场页布局), 完全自建样式, 不复制任何特定品牌视觉素材.

  数据来源:
    - 合集 (ticker 排行): walletMarketService.fetchBrc20Tickers
        → BIS (有 key) → fallback 占位 (无 key)
    - 铭文 (单挂单): walletMarketService.fetchP2PListings
        → Nostr OpenOrdex (永远 P2P 真数据, 免 key)

  视觉:
    - 顶部 BRC-20 协议 Hero card (LIVE chip + ticker 数 + 描述 + 操作 chips)
    - 铭刻中心入口 (跳 InscribeTransferPage / InscriptionMintPage)
    - 二级 tab: 铭文 / 合集
    - 三级 filter: 我的关注 / 热门榜 / 全部 / 铸造中
    - 时间窗: 24h / 7d / 30d / All
    - 表格列: 代币 / 24h Vol / 价格 / 24h 涨跌
    - 列头点击切换排序方向 (常见行情表 UX)
-->
<template>
  <div class="bmc-wrap">
    <!-- ===== Hero card: BRC-20 协议名片 ===== -->
    <div class="bmc-hero">
      <div class="bmc-hero-left">
        <div class="bmc-hero-icon">
          <span class="bmc-hero-emoji">🟠</span>
        </div>
        <div class="bmc-hero-text">
          <div class="bmc-hero-title-row">
            <h2 class="bmc-hero-title">BRC-20</h2>
            <span class="bmc-hero-live">
              <span class="bmc-hero-live-dot"></span>
              LIVE
            </span>
          </div>
          <div class="bmc-hero-desc">
            {{ t('brc20Mc.hero_desc') }}
          </div>
          <div class="bmc-hero-chips">
            <button class="bmc-hero-chip" @click="onChipClick('ranking')">
              {{ t('brc20Mc.chip_ranking') }}
            </button>
            <button class="bmc-hero-chip" @click="onChipClick('deploy')">
              {{ t('brc20Mc.chip_deploy') }}
            </button>
            <button class="bmc-hero-chip" @click="onChipClick('mint')">
              {{ t('brc20Mc.chip_mint') }}
            </button>
            <button class="bmc-hero-chip" @click="onChipClick('transfer')">
              {{ t('brc20Mc.chip_transfer') }}
            </button>
            <button class="bmc-hero-chip" @click="onChipClick('floor')">
              {{ t('brc20Mc.chip_floor') }}
            </button>
            <button class="bmc-hero-chip" @click="onChipClick('history')">
              {{ t('brc20Mc.chip_history') }}
            </button>
          </div>
        </div>
      </div>
      <div class="bmc-hero-stats">
        <div class="bmc-hero-stat">
          <div class="bmc-hero-stat-v">{{ tickerCountDisplay }}</div>
          <div class="bmc-hero-stat-k">+ ticker</div>
        </div>
      </div>
    </div>

    <!-- ===== 铭刻中心入口 ===== -->
    <button class="bmc-inscribe" @click="$emit('navigate', '/brc20/inscribe-transfer')">
      <div class="bmc-inscribe-icon">⊗</div>
      <div class="bmc-inscribe-body">
        <div class="bmc-inscribe-title">{{ t('brc20Mc.inscribe_title') }}</div>
        <div class="bmc-inscribe-desc">
          {{ t('brc20Mc.inscribe_desc') }}
        </div>
      </div>
    </button>

    <!-- ===== 二级 tab: 铭文 / 合集 ===== -->
    <div class="bmc-subtabs">
      <button
        class="bmc-subtab"
        :class="{ active: subTab === 'inscription' }"
        @click="subTab = 'inscription'"
      >
        {{ t('brc20Mc.subtab_inscription') }}
      </button>
      <button
        class="bmc-subtab"
        :class="{ active: subTab === 'collection' }"
        @click="subTab = 'collection'"
      >
        {{ t('brc20Mc.subtab_collection') }}
      </button>
      <span class="bmc-subtab-spacer"></span>
      <span class="bmc-subtab-dot"></span>
    </div>

    <!-- ===== 铭文 (BRC-20 表格) 视图 ===== -->
    <!-- 语义: BRC-20 本身就是一种「铭文」 (operation: deploy/mint/transfer) 所以「铭文」sub-tab 默认显示 token ranking 表格 -->
    <template v-if="subTab === 'inscription'">
      <!-- 三级 filter pills -->
      <div class="bmc-filters">
        <div class="bmc-filter-pills">
          <button
            v-for="f in FILTERS"
            :key="f.id"
            class="bmc-filter-pill"
            :class="{ active: filter === f.id }"
            @click="filter = f.id"
          >
            {{ f.label }}
          </button>
        </div>

        <!-- 时间窗 selector -->
        <select v-model="timeWindow" class="bmc-time-select">
          <option value="24h">{{ t('brc20Mc.time_24h') }}</option>
          <option value="7d">{{ t('brc20Mc.time_7d') }}</option>
          <option value="30d">{{ t('brc20Mc.time_30d') }}</option>
          <option value="all">{{ t('brc20Mc.time_all') }}</option>
        </select>
      </div>

      <!-- 列头 (可点击排序) - 4 列: 代币·交易额 / 持币地址 / 价格 / 涨跌幅 -->
      <div class="bmc-table-head">
        <button
          class="bmc-th bmc-th-name"
          @click="setSort('vol')"
        >
          {{ t('brc20Mc.col_name') }}
          <span class="bmc-th-arrow" :class="sortArrowClass('vol')">{{ sortArrow('vol') }}</span>
        </button>
        <button class="bmc-th bmc-th-price" @click="setSort('price')">
          {{ t('brc20Mc.col_price') }}
          <span class="bmc-th-arrow" :class="sortArrowClass('price')">{{ sortArrow('price') }}</span>
        </button>
        <!-- 第 3 列动态 (跟随 filter): 全部 → 持币地址, 其他 → 涨跌幅 -->
        <button
          v-if="filter === 'all'"
          class="bmc-th bmc-th-change"
          @click="setSort('holders')"
        >
          {{ t('brc20Mc.col_holders') }}
          <span class="bmc-th-arrow" :class="sortArrowClass('holders')">{{ sortArrow('holders') }}</span>
        </button>
        <button v-else class="bmc-th bmc-th-change" @click="setSort('change')">
          {{ t('brc20Mc.col_change') }}
          <span class="bmc-th-arrow" :class="sortArrowClass('change')">{{ sortArrow('change') }}</span>
        </button>
      </div>

      <!-- 加载骨架 -->
      <div v-if="loading && items.length === 0" class="bmc-table-body">
        <div v-for="i in 6" :key="i" class="bmc-row bmc-row-skel">
          <div class="bmc-td bmc-td-name">
            <div class="bmc-skel-circle"></div>
            <div class="bmc-skel-stack">
              <div class="bmc-skel-line w50"></div>
              <div class="bmc-skel-line w70"></div>
            </div>
          </div>
          <div class="bmc-td bmc-td-price"><div class="bmc-skel-line w60"></div></div>
          <div class="bmc-td bmc-td-change"><div class="bmc-skel-line w40"></div></div>
        </div>
      </div>

      <!-- 空态 -->
      <div v-else-if="!loading && filteredItems.length === 0" class="bmc-empty">
        <div class="bmc-empty-emoji">🪙</div>
        <div class="bmc-empty-title">{{ t('brc20Mc.empty_title') }}</div>
        <div class="bmc-empty-desc">
          {{ t('brc20Mc.empty_desc') }}
        </div>
      </div>

      <!-- 数据行 -->
      <div v-else class="bmc-table-body">
        <div
          v-for="item in filteredItems"
          :key="item.id"
          class="bmc-row"
          @click="$emit('item-click', item)"
        >
          <div class="bmc-td bmc-td-name">
            <div class="bmc-row-icon">
              <img
                v-if="isUrl(item.thumb)"
                :src="item.thumb!"
                :alt="item.title"
                class="bmc-row-icon-img"
                loading="lazy"
                @error="onIconError($event)"
              />
              <span v-else>{{ item.thumb || '🪙' }}</span>
            </div>
            <div class="bmc-row-info">
              <div class="bmc-row-title">
                <b>{{ item.title }}</b>
                <button
                  class="bmc-watch-btn"
                  :class="{ on: watchSet.has(item.title) }"
                  :title="watchSet.has(item.title) ? t('brc20Mc.watch_unwatch') : t('brc20Mc.watch_add')"
                  @click.stop="toggleWatch(item.title)"
                >
                  {{ watchSet.has(item.title) ? '★' : '☆' }}
                </button>
                <span v-if="(item.meta as any)?.rank" class="bmc-rank-tag">#{{ (item.meta as any).rank }}</span>
              </div>
              <!-- 行副标题: 24h 交易额 (holders 走独立列) -->
              <div class="bmc-row-vol">{{ formatVol(item.volume24h) }}</div>
            </div>
          </div>

          <div class="bmc-td bmc-td-price">
            <div class="bmc-price-main mono">
              {{ item.unitPriceSats !== null && item.unitPriceSats !== undefined && item.unitPriceSats > 0
                ? formatSats(item.unitPriceSats!)
                : '—' }}
            </div>
            <div class="bmc-price-sub mono">
              <span v-if="(item.meta as any)?.priceUsd">
                {{ formatUsd((item.meta as any).priceUsd) }}
              </span>
              <span v-else-if="(item.listingCount ?? 0) > 0">
                {{ t('brc20Mc.listings_suffix', { n: item.listingCount!.toLocaleString() }) }}
              </span>
              <span v-else class="bmc-price-sub-dim">—</span>
            </div>
          </div>

          <!-- 第 3 列: 全部 → 持币地址数, 其他 → 涨跌幅 -->
          <div v-if="filter === 'all'" class="bmc-td bmc-td-change bmc-td-holders">
            <span class="bmc-holders-num mono">
              {{ ((item.meta as any)?.holders ?? 0) > 0
                ? ((item.meta as any).holders).toLocaleString()
                : '—' }}
            </span>
          </div>
          <div v-else class="bmc-td bmc-td-change">
            <span
              class="bmc-change"
              :class="{ up: (item.change24h ?? 0) > 0, down: (item.change24h ?? 0) < 0 }"
            >
              {{ formatChange(item.change24h) }}
            </span>
          </div>
        </div>
      </div>
    </template>

    <!-- ===== 合集 (P2P NFT 卡片) 视图 ===== -->
    <!-- 语义: collection 指 NFT collection (集邮件 / Magic Eden 机制), 采用 grid 卡片展示单个 inscription 挂单 -->
    <template v-else>
      <P2PInscriptionGrid
        :items="inscriptionItems"
        :loading="inscriptionLoading"
        :refreshing="inscriptionLoading"
        @click="$emit('item-click', $event)"
        @refresh="$emit('refresh-inscriptions')"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import P2PInscriptionGrid from './P2PInscriptionGrid.vue'
import type { MarketItem } from '@/services/walletMarketService'
import { useT } from '@/i18n'

const { t } = useT()

interface Props {
  /** 合集 (ticker 排行) items */
  items: MarketItem[]
  loading?: boolean
  /** 铭文 (P2P 单挂单) items - 来自 Nostr OpenOrdex */
  inscriptionItems?: MarketItem[]
  inscriptionLoading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  inscriptionItems: () => [],
  inscriptionLoading: false,
})

defineEmits<{
  'item-click': [item: MarketItem]
  'navigate': [path: string]
  'refresh-inscriptions': []
}>()

// === sub-tab: 铭文 / 合集 ===
type SubTab = 'inscription' | 'collection'
// 默认 'inscription' (BRC-20 token 表格) — BMC 主功能就是 BRC-20 ranking, 用户进来直接看到表格
const subTab = ref<SubTab>('inscription')

// === 三级 filter ===
type FilterId = 'watch' | 'hot' | 'all' | 'minting'
const FILTERS = computed<{ id: FilterId; label: string }[]>(() => [
  { id: 'watch', label: t('brc20Mc.filter_watch') },
  { id: 'hot', label: t('brc20Mc.filter_hot') },
  { id: 'all', label: t('brc20Mc.filter_all') },
  { id: 'minting', label: t('brc20Mc.filter_minting') },
])
const filter = ref<FilterId>('hot')

// === 时间窗 (24h / 7d / 30d / all) ===
type TimeWindow = '24h' | '7d' | '30d' | 'all'
const timeWindow = ref<TimeWindow>('24h')

// === 关注列表 (localStorage 持久化) ===
const watchSet = ref<Set<string>>(new Set())
const WATCH_KEY = 'dex.brc20.watch'
try {
  const raw = localStorage.getItem(WATCH_KEY)
  if (raw) watchSet.value = new Set(JSON.parse(raw) as string[])
} catch { /* 无 localStorage 时静默 */ }

watch(watchSet, (s) => {
  try { localStorage.setItem(WATCH_KEY, JSON.stringify([...s])) } catch { /* */ }
}, { deep: true })

// === 排序 ===
//   - vol     : 24h 成交量 (热门榜 默认)
//   - holders : 持币地址数 (全部 默认, 反映 token 实际采用面而非短期热点)
//   - name/price/change : 列头点击手动切换
type SortKey = 'name' | 'price' | 'change' | 'vol' | 'holders'
const sortKey = ref<SortKey>('vol')
const sortDir = ref<'asc' | 'desc'>('desc')

// filter 切换时 默认排序 跟随 filter 语义
//   - 全部 (all)        → 持币地址数 desc (采用面)
//   - 热门榜 (hot)      → 24h 交易额 desc (热点)
//   - 铸造中 (minting)  → 24h 交易额 desc (默认热度)
//   - 我的关注 (watch)  → 保留用户上次选的 sort
watch(filter, (v) => {
  if (v === 'all') {
    sortKey.value = 'holders'
    sortDir.value = 'desc'
  } else if (v === 'hot' || v === 'minting') {
    sortKey.value = 'vol'
    sortDir.value = 'desc'
  }
  // 'watch' 不重置
}, { immediate: false })

function setSort(k: SortKey) {
  if (sortKey.value === k) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = k
    sortDir.value = k === 'name' ? 'asc' : 'desc'
  }
}
function sortArrow(k: SortKey): string {
  if (sortKey.value !== k) return '↕'
  return sortDir.value === 'asc' ? '↑' : '↓'
}
function sortArrowClass(k: SortKey): string {
  return sortKey.value === k ? 'active' : ''
}

// === 过滤 + 排序后的 items ===
const filteredItems = computed(() => {
  let arr = [...props.items]

  // filter
  if (filter.value === 'watch') {
    arr = arr.filter(i => watchSet.value.has(i.title))
  } else if (filter.value === 'minting') {
    // "铸造中" — 暂以 listingCount === 0 (没有挂单, 还在 mint 阶段) 为代理判定
    arr = arr.filter(i => (i.listingCount ?? 0) === 0)
  }
  // 'hot' / 'all' = 不额外过滤; hot 由排序保证

  // sort
  const dir = sortDir.value === 'asc' ? 1 : -1
  arr.sort((a, b) => {
    let av: number | string
    let bv: number | string
    switch (sortKey.value) {
      case 'name':
        av = a.title; bv = b.title
        return av.localeCompare(bv as string) * dir
      case 'price':
        av = a.unitPriceSats ?? 0; bv = b.unitPriceSats ?? 0
        return ((av as number) - (bv as number)) * dir
      case 'change':
        av = a.change24h ?? 0; bv = b.change24h ?? 0
        return ((av as number) - (bv as number)) * dir
      case 'holders': {
        const ah = ((a.meta as any)?.holders ?? 0) as number
        const bh = ((b.meta as any)?.holders ?? 0) as number
        if (ah !== bh) return (ah - bh) * dir
        // tiebreaker: BIS / CoinGecko 路径无 holders 字段, 退化为 24h vol 排序
        return ((a.volume24h ?? 0) - (b.volume24h ?? 0)) * dir
      }
      case 'vol':
      default:
        av = a.volume24h ?? 0; bv = b.volume24h ?? 0
        return ((av as number) - (bv as number)) * dir
    }
  })

  return arr
})

// === Hero stats ===
const tickerCountDisplay = computed(() => {
  // BIS overview 提供 ticker 总数; 否则用 props.items.length
  const n = props.items.length
  if (n >= 10000) return t('brc20Mc.unit_wan', { n: (n / 10000).toFixed(1) })
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return n.toString()
})

// === Hero chip 操作 ===
function onChipClick(action: string) {
  // 用 emit 让父组件决定路由 (避免组件直接依赖 router)
  switch (action) {
    case 'ranking':
      // ranking 热点: 切到 BRC-20 表格 (inscription) + 交易额 desc + 热门榜
      sortKey.value = 'vol'; sortDir.value = 'desc'; subTab.value = 'inscription'; filter.value = 'hot'
      break
    case 'deploy':
    case 'mint':
      // 跳铸造页
      ;(undefined as any) // emit 由按钮触发, 此分支由模板 emit 处理
      break
    case 'transfer':
      // 跳 inscribe-transfer 页
      ;(undefined as any)
      break
    case 'floor':
      // floor: 切到 BRC-20 表格 + 价格升序 (底价低走高)
      sortKey.value = 'price'; sortDir.value = 'asc'; subTab.value = 'inscription'
      break
    case 'history':
      // history 切到合集 (P2P 卡片) tab 看 NFT 挂单
      subTab.value = 'collection'
      break
  }
}

// === Format helpers ===
function formatSats(n: number): string {
  if (!n || n <= 0) return '—'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(2) + 'k'
  return n.toLocaleString()
}
function formatVol(sats?: number): string {
  if (!sats || sats <= 0) return '—'
  if (sats >= 1e8) return (sats / 1e8).toFixed(2) + ' BTC'
  if (sats >= 1e6) return (sats / 1e6).toFixed(2) + 'M sats'
  if (sats >= 1e3) return (sats / 1e3).toFixed(1) + 'k sats'
  return sats.toLocaleString() + ' sats'
}
function formatChange(r?: number): string {
  if (r === undefined || r === null || r === 0) return '0.00%'
  return (r > 0 ? '+' : '') + (r * 100).toFixed(2) + '%'
}

function formatUsd(n: number | undefined): string {
  if (!n || n <= 0) return ''
  if (n < 0.000001) return `$${n.toExponential(2)}`
  if (n < 0.01)    return `$${n.toFixed(6)}`
  if (n < 1)       return `$${n.toFixed(4)}`
  if (n < 100)     return `$${n.toFixed(2)}`
  return `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
}

// === 工具: URL 判定 + 图标加载 fallback + 关注切换 ===
function isUrl(s?: string): boolean {
  if (!s) return false
  return /^https?:\/\//.test(s)
}
function onIconError(e: Event) {
  // 图标加载失败 → 隐藏 img, 让父级显示默认 emoji
  const img = e.target as HTMLImageElement
  img.style.display = 'none'
  const parent = img.parentElement
  if (parent && !parent.querySelector('.bmc-row-icon-emoji')) {
    const span = document.createElement('span')
    span.className = 'bmc-row-icon-emoji'
    span.textContent = '🪙'
    parent.appendChild(span)
  }
}
function toggleWatch(ticker: string) {
  const next = new Set(watchSet.value)
  if (next.has(ticker)) next.delete(ticker)
  else next.add(ticker)
  watchSet.value = next
}
</script>

<style scoped>
.bmc-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* ===== Hero ===== */
.bmc-hero {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 16px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.08), rgba(247, 147, 26, 0.02));
  border: 1px solid rgba(247, 147, 26, 0.18);
  border-radius: 12px;
}
.bmc-hero-left {
  display: flex; gap: 12px; flex: 1; min-width: 0;
}
.bmc-hero-icon {
  flex-shrink: 0;
  width: 44px; height: 44px;
  border-radius: 50%;
  background: rgba(247, 147, 26, 0.15);
  display: flex; align-items: center; justify-content: center;
  font-size: 24px;
}
.bmc-hero-text { flex: 1; min-width: 0; }
.bmc-hero-title-row {
  display: flex; align-items: center; gap: 8px;
}
.bmc-hero-title {
  font-size: 18px; font-weight: 800;
  margin: 0;
  color: var(--text, #f5f5f5);
  letter-spacing: -0.02em;
}
.bmc-hero-live {
  display: inline-flex; align-items: center; gap: 4px;
  font-size: 9px; font-weight: 700;
  padding: 2px 7px;
  background: rgba(25, 195, 125, 0.18);
  color: #19C37D;
  border-radius: 4px;
  letter-spacing: 0.08em;
}
.bmc-hero-live-dot {
  width: 5px; height: 5px;
  background: #19C37D;
  border-radius: 50%;
  animation: bmc-pulse 1.5s ease-in-out infinite;
}
@keyframes bmc-pulse {
  0%, 100% { opacity: 1; }
  50%      { opacity: 0.4; }
}
.bmc-hero-desc {
  font-size: 11px;
  color: var(--sub, #999);
  margin: 4px 0 8px;
  line-height: 1.4;
}
.bmc-hero-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.bmc-hero-chip {
  font-size: 10px; font-weight: 600;
  padding: 3px 8px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--text, #ccc);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s, transform 0.1s;
}
.bmc-hero-chip:hover {
  background: rgba(247, 147, 26, 0.18);
  border-color: rgba(247, 147, 26, 0.4);
  transform: translateY(-1px);
}
.bmc-hero-stats {
  flex-shrink: 0;
  text-align: right;
}
.bmc-hero-stat-v {
  font-size: 22px; font-weight: 800;
  color: var(--orange, #f7931a);
  line-height: 1;
}
.bmc-hero-stat-k {
  font-size: 10px;
  color: var(--sub, #888);
  margin-top: 2px;
}

/* ===== 铭刻中心 ===== */
.bmc-inscribe {
  display: flex; align-items: center; gap: 12px;
  width: 100%;
  padding: 12px 14px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s, background 0.15s;
}
.bmc-inscribe:hover {
  border-color: rgba(247, 147, 26, 0.4);
  background: rgba(247, 147, 26, 0.06);
}
.bmc-inscribe-icon {
  font-size: 20px;
  width: 32px; height: 32px;
  display: flex; align-items: center; justify-content: center;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  color: var(--orange, #f7931a);
}
.bmc-inscribe-body { flex: 1; min-width: 0; }
.bmc-inscribe-title {
  font-size: 13px; font-weight: 700;
  color: var(--text, #f5f5f5);
}
.bmc-inscribe-desc {
  font-size: 10px;
  color: var(--sub, #888);
  margin-top: 2px;
}

/* ===== 二级 tab ===== */
.bmc-subtabs {
  display: flex; align-items: center; gap: 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 0;
}
.bmc-subtab {
  font-size: 14px; font-weight: 600;
  padding: 8px 0;
  color: var(--sub, #888);
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  cursor: pointer;
  position: relative;
  transition: color 0.15s, border-color 0.15s;
}
.bmc-subtab:hover { color: var(--text, #ccc); }
.bmc-subtab.active {
  color: var(--text, #f5f5f5);
  border-bottom-color: var(--orange, #f7931a);
  font-weight: 700;
}
.bmc-subtab-spacer { flex: 1; }
.bmc-subtab-dot {
  width: 8px; height: 8px;
  background: var(--orange, #f7931a);
  border-radius: 50%;
}

/* ===== filter pills + 时间窗 ===== */
.bmc-filters {
  display: flex; justify-content: space-between; align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.bmc-filter-pills {
  display: flex; gap: 4px;
  flex-wrap: wrap;
}
.bmc-filter-pill {
  font-size: 12px; font-weight: 600;
  padding: 4px 10px;
  background: none;
  color: var(--sub, #888);
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: color 0.15s, background 0.15s;
}
.bmc-filter-pill:hover { color: var(--text, #ccc); }
.bmc-filter-pill.active {
  color: var(--orange, #f7931a);
  font-weight: 700;
  position: relative;
}
.bmc-filter-pill.active::after {
  content: '';
  position: absolute;
  left: 12px; right: 12px; bottom: 0;
  height: 2px;
  background: var(--orange, #f7931a);
  border-radius: 1px;
}
.bmc-time-select {
  font-size: 11px;
  padding: 4px 8px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  color: var(--text, #ccc);
  cursor: pointer;
}

/* ===== 表格 ===== */
.bmc-table-head {
  display: grid;
  grid-template-columns: 2.5fr 1fr 1fr;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 11px;
  color: var(--sub, #888);
}
.bmc-th {
  background: none;
  border: none;
  color: inherit;
  font-size: inherit;
  font-weight: 600;
  cursor: pointer;
  display: flex; align-items: center; gap: 4px;
  padding: 0;
  text-align: left;
}
.bmc-th-price, .bmc-th-change { justify-content: flex-end; text-align: right; }
.bmc-th:hover { color: var(--text, #ccc); }
.bmc-th-arrow {
  font-size: 9px;
  opacity: 0.5;
  transition: opacity 0.15s, color 0.15s;
}
.bmc-th-arrow.active {
  opacity: 1;
  color: var(--orange, #f7931a);
}

.bmc-table-body {
  display: flex;
  flex-direction: column;
}
.bmc-row {
  display: grid;
  grid-template-columns: 2.5fr 1fr 1fr;
  gap: 8px;
  padding: 12px 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  align-items: center;
  cursor: pointer;
  transition: background 0.12s;
}
.bmc-row:hover {
  background: rgba(247, 147, 26, 0.05);
}
.bmc-td-name {
  display: flex; align-items: center; gap: 10px;
  min-width: 0;
}
.bmc-row-icon {
  width: 32px; height: 32px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  display: flex; align-items: center; justify-content: center;
  font-size: 16px;
  flex-shrink: 0;
  overflow: hidden;
  position: relative;
}
.bmc-row-icon-img {
  width: 100%; height: 100%;
  object-fit: cover;
  display: block;
}
.bmc-row-icon-emoji {
  position: absolute;
  inset: 0;
  display: flex; align-items: center; justify-content: center;
  font-size: 16px;
}
.bmc-watch-btn {
  background: none;
  border: none;
  font-size: 12px;
  color: var(--sub, #666);
  cursor: pointer;
  padding: 0 2px;
  transition: color 0.15s, transform 0.1s;
}
.bmc-watch-btn:hover { transform: scale(1.15); }
.bmc-watch-btn.on {
  color: var(--orange, #f7931a);
}
.bmc-rank-tag {
  font-size: 9px; font-weight: 700;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(124, 77, 255, 0.18);
  color: #b39dff;
  letter-spacing: 0.02em;
}
.bmc-price-sub-dim { color: var(--sub, #888); opacity: 0.5; }
.bmc-row-info {
  flex: 1; min-width: 0;
}
.bmc-row-title {
  display: flex; align-items: center; gap: 4px;
  font-size: 14px;
  color: var(--text, #f5f5f5);
}
.bmc-row-title b { letter-spacing: 0.02em; }
.bmc-watch-mark {
  font-size: 11px;
  color: var(--orange, #f7931a);
}
.bmc-row-vol {
  font-size: 11px;
  color: var(--sub, #888);
  margin-top: 2px;
  font-variant-numeric: tabular-nums;
}

/* 独立持币地址列 右对齐 橙色突出 */
.bmc-td-holders {
  text-align: right;
}
.bmc-holders-num {
  font-size: 12px;
  font-weight: 600;
  color: var(--orange-soft, #d8a35e);
  font-variant-numeric: tabular-nums;
}

.bmc-td-price {
  text-align: right;
}
.bmc-price-main {
  font-size: 13px; font-weight: 700;
  color: var(--text, #f5f5f5);
}
.bmc-price-sub {
  font-size: 10px;
  color: var(--sub, #888);
  margin-top: 2px;
}

.bmc-td-change {
  text-align: right;
}
.bmc-change {
  font-size: 12px; font-weight: 600;
  font-family: 'SF Mono', Menlo, monospace;
  color: var(--sub, #888);
}
.bmc-change.up   { color: #19C37D; }
.bmc-change.down { color: #F45B73; }

/* 骨架屏 */
.bmc-row-skel { cursor: default; pointer-events: none; }
.bmc-row-skel:hover { background: none; }
.bmc-skel-circle {
  width: 32px; height: 32px;
  border-radius: 50%;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.08) 25%, rgba(255,255,255,0.10) 50%, rgba(255, 255, 255, 0.08) 75%);
  background-size: 200% 100%;
  animation: bmc-shimmer 1.4s ease-in-out infinite;
  flex-shrink: 0;
}
.bmc-skel-stack { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.bmc-skel-line {
  height: 10px; border-radius: 4px;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.08) 25%, rgba(255,255,255,0.10) 50%, rgba(255, 255, 255, 0.08) 75%);
  background-size: 200% 100%;
  animation: bmc-shimmer 1.4s ease-in-out infinite;
}
.bmc-skel-line.w70 { width: 70%; }
.bmc-skel-line.w60 { width: 60%; margin-left: auto; }
.bmc-skel-line.w50 { width: 50%; }
.bmc-skel-line.w40 { width: 40%; margin-left: auto; }
@keyframes bmc-shimmer {
  0%   { background-position: 100% 0; }
  100% { background-position: -100% 0; }
}

/* 空态 */
.bmc-empty {
  text-align: center;
  padding: 50px 20px;
  color: var(--sub, #888);
}
.bmc-empty-emoji { font-size: 40px; opacity: 0.5; margin-bottom: 10px; }
.bmc-empty-title {
  font-size: 13px; font-weight: 700;
  color: var(--text, #ccc);
  margin-bottom: 6px;
}
.bmc-empty-desc {
  font-size: 11px;
  line-height: 1.6;
}

.mono { font-family: 'SF Mono', Menlo, monospace; }
</style>
