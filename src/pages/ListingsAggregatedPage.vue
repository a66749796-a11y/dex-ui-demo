<!--
  ListingsAggregatedPage.vue — 多市场聚合挂单详情 (P1+)

  聚合多市场挂单 UX:
    - 用户输入 ticker → 拉具体每条 inscription 在哪些市场挂单
    - 每条显示: 各家价格对比 + 直接成交链接 (含多市场)
    - 排序: 跨家最低单价 / 单家排序 / OKX 排序
    - 用户点击 "OKX 4,200 sats" → 直接跳 OKX 完成购买

  路由: /listings?ticker=ORDI[&type=brc20|collection]

  数据源: BIS Pro Plan API (需 VITE_BIS_API_KEY).
          没 key 时显示提示 + 回退到 marketAggregator floor 信息.
-->
<template>
  <div class="la-page">
    <header class="la-top">
      <button class="la-back" @click="goBack">‹</button>
      <h1 class="la-title">{{ t('listingsAggregated.title') }}</h1>
      <button v-if="listings.length > 0" class="la-refresh" @click="loadListings">↻</button>
    </header>

    <!-- Hero -->
    <div class="la-hero">
      <div class="la-hero-emoji">🛒</div>
      <div class="la-hero-text">
        <div class="la-hero-title">{{ t('listingsAggregated.hero_title') }}</div>
        <div class="la-hero-sub">
          {{ t('listingsAggregated.hero_sub') }}
        </div>
      </div>
    </div>

    <!-- 输入 -->
    <section class="la-section">
      <label class="la-label">{{ t('listingsAggregated.id_label') }}</label>
      <div class="la-input-row">
        <input
          v-model="identifier"
          type="text"
          class="la-input"
          placeholder="ORDI / NODEMONKES / bitcoin-frogs"
          @keyup.enter="loadListings"
        />
        <select v-model="kind" class="la-select">
          <option value="brc20">BRC-20</option>
          <option value="collection">{{ t('listingsAggregated.kind_nft') }}</option>
        </select>
        <button
          class="la-btn"
          :disabled="!identifier.trim() || loading"
          @click="loadListings"
        >{{ loading ? '...' : t('listingsAggregated.search') }}</button>
      </div>

      <!-- 排序 -->
      <div v-if="listings.length > 0" class="la-sort">
        <span class="la-sort-label">{{ t('market.sort_by') }}</span>
        <button
          v-for="opt in sortOptions"
          :key="opt.id"
          class="la-sort-chip"
          :class="{ active: sortBy === opt.id }"
          @click="sortBy = opt.id; loadListings()"
        >{{ opt.label }}</button>
      </div>
    </section>

    <!-- BIS 未配置提示 -->
    <section v-if="!isBisOn" class="la-section">
      <div class="la-warn">
        <div class="la-warn-icon">🔑</div>
        <div class="la-warn-text">
          <b>{{ t('listingsAggregated.bis_missing_title') }}</b><br>
          {{ t('listingsAggregated.bis_missing_desc1') }}
          <a href="https://bestinslot.xyz/api" target="_blank" rel="noopener">bestinslot.xyz/api</a>,
          {{ t('listingsAggregated.bis_missing_desc2') }} <code>VITE_BIS_API_KEY=...</code>.
          <br>
          <span class="la-warn-fallback">
            {{ t('listingsAggregated.bis_missing_fallback') }}
          </span>
        </div>
      </div>
    </section>

    <!-- 加载中 (: Skeleton 骨架屏列表) -->
    <section v-if="loading" class="la-section">
      <div class="la-loading-sk">
        <div v-for="n in 4" :key="n" class="la-sk-card">
          <Skeleton variant="circle" width="36px" height="36px" />
          <div class="la-sk-text">
            <Skeleton width="55%" height="13px" />
            <Skeleton width="35%" height="11px" style="margin-top:6px" />
          </div>
          <div class="la-sk-right">
            <Skeleton width="60px" height="13px" />
            <Skeleton width="42px" height="11px" style="margin-top:6px" />
          </div>
        </div>
      </div>
    </section>

    <!-- 错误 (有显式 error 时优先显示) -->
    <section v-else-if="!loading && lastError" class="la-section">
      <div class="la-error">
        <div class="la-error-icon">⚠️</div>
        <div class="la-error-title">{{ t('listingsAggregated.err_title') }}</div>
        <div class="la-error-msg mono">{{ lastError }}</div>
        <button class="la-retry" @click="loadListings">{{ t('market.retry') }}</button>
      </div>
    </section>

    <!-- 空 (统一 EmptyState) -->
    <section v-else-if="!loading && listings.length === 0 && hasSearched" class="la-section">
      <EmptyState
        preset="search"
        :title="t('listingsAggregated.empty_title', { id: identifier.toUpperCase() })"
        :desc="t('listingsAggregated.empty_desc')"
      >
        <template #extra-fields>
          <button class="la-retry" @click="loadListings">{{ t('market.retry') }}</button>
        </template>
      </EmptyState>
    </section>

    <!-- 挂单列表 -->
    <section v-else-if="listings.length > 0" class="la-section">
      <!-- 数据源透明度 chip strip -->
      <div class="la-source-strip">
        <span class="la-source-label">{{ t('listingsAggregated.source_label') }}</span>
        <span
          class="la-source-chip"
          :class="{ on: isSelfIndexerOn }"
          :title="isSelfIndexerOn ? t('listingsAggregated.self_indexer_on') : t('listingsAggregated.self_indexer_off')"
        >
          {{ isSelfIndexerOn ? '✓' : '○' }} {{ t('listingsAggregated.self_indexer_short') }}
        </span>
        <span
          class="la-source-chip"
          :class="{ on: isBisOn }"
          :title="isBisOn ? t('listingsAggregated.bis_on') : t('listingsAggregated.bis_off')"
        >
          {{ isBisOn ? '✓' : '○' }} BIS
        </span>
        <span
          v-for="src in sourceLabels"
          :key="src.key"
          v-show="sourceCounts[src.key]"
          class="la-source-chip on"
          :title="t('listingsAggregated.source_count_title', { label: src.label, n: sourceCounts[src.key] })"
        >
          {{ src.emoji }} {{ src.label }} <b>{{ sourceCounts[src.key] }}</b>
        </span>
      </div>

      <div class="la-stats">
        <span>{{ t('listingsAggregated.total_listings', { n: listings.length }) }}</span>
        <span v-if="walletListingCount > 0" class="la-stats-wallet">
          {{ t('listingsAggregated.wallet_buyable', { n: walletListingCount }) }}
        </span>
        <span v-if="bestUnitPrice > 0">{{ t('listingsAggregated.best_unit', { price: bestUnitPrice.toLocaleString() }) }}</span>
        <!-- 视图切换 -->
        <div class="la-view-toggle">
          <button
            class="la-view-btn"
            :class="{ active: viewMode === 'rows' }"
            @click="viewMode = 'rows'"
            :title="t('listingsAggregated.view_rows_title')"
          >{{ t('listingsAggregated.view_rows_label') }}</button>
          <button
            class="la-view-btn"
            :class="{ active: viewMode === 'cards' }"
            @click="viewMode = 'cards'"
            :title="t('listingsAggregated.view_cards_title')"
          >{{ t('listingsAggregated.view_cards_label') }}</button>
        </div>
      </div>

      <!-- ===== 行情表视图 (默认) ===== -->
      <div v-if="viewMode === 'rows'" class="la-rows-table">
        <div class="la-rows-head">
          <div class="la-rh la-rh-num">#</div>
          <div class="la-rh la-rh-id">{{ t('listingsAggregated.col_inscr_seller') }}</div>
          <div class="la-rh la-rh-amt" v-if="kind === 'brc20'">{{ t('listingsAggregated.col_amount') }}</div>
          <div class="la-rh la-rh-price">{{ t('listingsAggregated.col_unit_total') }}</div>
          <div class="la-rh la-rh-mkts">{{ t('listingsAggregated.col_markets') }}</div>
          <div class="la-rh la-rh-act">{{ t('listingsAggregated.col_actions') }}</div>
        </div>

        <div
          v-for="(l, idx) in listings"
          :key="l.inscriptionId"
          class="la-row"
          :class="{ best: idx === 0 }"
        >
          <div class="la-rd la-rd-num">#{{ idx + 1 }}</div>

          <div class="la-rd la-rd-id">
            <div class="la-rd-id-line">
              <span class="la-listing-hash mono">{{ shortId(l.inscriptionId) }}</span>
              <button class="la-copy-btn" :title="t('listingsAggregated.copy_inscr_id')" @click.stop="copyId(l.inscriptionId)">📋</button>
              <span
                v-if="listingSpreadPct(l) >= 5"
                class="la-spread"
                :class="{ hot: listingSpreadPct(l) >= 20, warm: listingSpreadPct(l) >= 10 && listingSpreadPct(l) < 20 }"
                :title="t('listingsAggregated.spread_tip', { n: listingSpreadPct(l) })"
              >{{ t('listingsAggregated.spread_label', { n: listingSpreadPct(l) }) }}</span>
            </div>
            <!-- 卖家 · 上架时间 (通用风格 meta 行) -->
            <div class="la-rd-id-sub mono">
              <span>{{ shortAddr(l.ownerAddr) }}</span>
              <template v-if="l.earliestListedAt">
                <span class="la-meta-sep">·</span>
                <span class="la-listed-time">{{ formatRelTime(l.earliestListedAt) }}</span>
              </template>
            </div>
          </div>

          <div class="la-rd la-rd-amt mono" v-if="kind === 'brc20'">
            {{ l.amount || '—' }}
          </div>

          <div class="la-rd la-rd-price">
            <div class="la-rd-price-main mono">
              <template v-if="bestMarket(l)?.unitPrice">
                {{ bestMarket(l)!.unitPrice!.toLocaleString() }}<small> sats/u</small>
              </template>
              <template v-else>
                {{ bestMarket(l)?.price?.toLocaleString() }}<small> sats</small>
              </template>
            </div>
            <div v-if="bestMarket(l)?.unitPrice" class="la-rd-price-sub mono">
              {{ t('listingsAggregated.price_total_prefix') }} {{ bestMarket(l)!.price.toLocaleString() }}
            </div>
            <!-- floor premium chip — 红(高于 floor) / 灰(=floor, 第一行) -->
            <div
              v-if="listingFloorPremium(l) !== null"
              class="la-floor-premium"
              :class="premiumClass(listingFloorPremium(l))"
            >
              {{ formatPremium(listingFloorPremium(l)) }}
            </div>
          </div>

          <div class="la-rd la-rd-mkts">
            <span
              v-for="(m, mi) in l.markets.slice(0, 4)"
              :key="m.marketplace"
              class="la-mkt-chip"
              :class="[m.marketplace, { best: mi === 0 }]"
              :title="`${marketShort(m.marketplace).label}: ${m.price.toLocaleString()} sats${marketPremiumPct(l, m.price) > 0 ? ` (+${marketPremiumPct(l, m.price)}%)` : ''}`"
            >
              {{ marketShort(m.marketplace).emoji }}
            </span>
            <span v-if="l.markets.length > 4" class="la-mkt-more">+{{ l.markets.length - 4 }}</span>
          </div>

          <div class="la-rd la-rd-act">
            <button
              class="la-buy-btn"
              :class="bestMarket(l)?.marketplace"
              :disabled="bestMarket(l)?.marketplace === 'magiceden' && meBusy"
              @click="bestMarket(l) && executeMarket(l, bestMarket(l)!)"
            >
              <span class="la-buy-btn-name">
                {{ marketShort(bestMarket(l)?.marketplace || '').emoji }}
                {{ marketShort(bestMarket(l)?.marketplace || '').label }}
              </span>
              <span class="la-buy-btn-go">{{ t('listingsAggregated.buy_arrow') }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- ===== 卡片视图 (备选) ===== -->
      <div v-else class="la-listings">
        <div
          v-for="(l, idx) in listings"
          :key="l.inscriptionId"
          class="la-listing"
          :class="{ best: idx === 0 }"
        >
          <div class="la-listing-head">
            <div class="la-listing-id">
              <span class="la-listing-num">#{{ idx + 1 }}</span>
              <span class="la-listing-hash mono">{{ shortId(l.inscriptionId) }}</span>
              <button class="la-copy-btn" :title="t('listingsAggregated.copy_inscr_id')" @click="copyId(l.inscriptionId)">📋</button>
              <!-- 跨家差价 badge (仅多家挂单时显示) -->
              <span
                v-if="listingSpreadPct(l) >= 5"
                class="la-spread"
                :class="{
                  hot: listingSpreadPct(l) >= 20,
                  warm: listingSpreadPct(l) >= 10 && listingSpreadPct(l) < 20,
                }"
                :title="t('listingsAggregated.card_spread_title', { n: listingSpreadPct(l) })"
              >
                {{ t('listingsAggregated.card_spread_label', { n: listingSpreadPct(l) }) }}
              </span>
            </div>
            <div v-if="l.amount" class="la-listing-amt">
              <b class="mono">{{ l.amount }}</b> {{ identifier.toUpperCase() }}
            </div>
          </div>

          <!-- 各家市场报价 -->
          <div class="la-markets">
            <template v-for="(m, mi) in l.markets" :key="m.marketplace">
              <!-- DEMO 钱包: 内部路由跳 OrderViewPage 一键直购 -->
              <button
                v-if="m.marketplace === 'dex-wallet'"
                class="la-market wallet-buy"
                :class="{ best: mi === 0 }"
                @click="goWalletOrder(m.detailUrl)"
              >
                <span class="la-market-name">
                  🛒 {{ m.marketplaceName }}
                  <span v-if="marketPremiumPct(l, m.price) > 0" class="la-premium">+{{ marketPremiumPct(l, m.price) }}%</span>
                </span>
                <span class="la-market-price mono">
                  <span v-if="m.unitPrice">{{ m.unitPrice.toLocaleString() }}<small> sats/u</small></span>
                  <span v-else>{{ m.price.toLocaleString() }}<small> sats</small></span>
                </span>
                <span class="la-market-go">{{ t('listingsAggregated.wallet_card_go') }}</span>
              </button>
              <!-- Magic Eden: 钱包内一键购买 (调 ME getBuyPsbt + submitSignedBuyPsbt) -->
              <button
                v-else-if="m.marketplace === 'magiceden'"
                class="la-market me-buy"
                :class="{ best: mi === 0 }"
                :disabled="meBusy"
                @click="onBuyMe(l, m)"
              >
                <span class="la-market-name">
                  🎨 {{ m.marketplaceName }}
                  <span v-if="marketPremiumPct(l, m.price) > 0" class="la-premium">+{{ marketPremiumPct(l, m.price) }}%</span>
                </span>
                <span class="la-market-price mono">{{ m.price.toLocaleString() }}<small> sats</small></span>
                <span class="la-market-go">{{ meBusy ? t('listingsAggregated.me_processing') : t('listingsAggregated.wallet_card_go') }}</span>
              </button>
              <!-- Nostr P2P: 真正去中心化, 永远免 key (OpenOrdex 协议) -->
              <button
                v-else-if="m.marketplace === 'nostr'"
                class="la-market nostr-buy"
                :class="{ best: mi === 0 }"
                @click="goWalletOrder(m.detailUrl)"
              >
                <span class="la-market-name">
                  {{ m.marketplaceName }}
                  <span v-if="marketPremiumPct(l, m.price) > 0" class="la-premium">+{{ marketPremiumPct(l, m.price) }}%</span>
                </span>
                <span class="la-market-price mono">{{ m.price.toLocaleString() }}<small> sats</small></span>
                <span class="la-market-go">{{ t('listingsAggregated.p2p_card_go') }}</span>
              </button>
              <!-- 其他 (OKX/UniSat/...): 跳第三方 (toast 提示 + 跳回自动刷新余额) -->
              <button
                v-else
                type="button"
                class="la-market"
                :class="[m.marketplace, { best: mi === 0 }]"
                @click="openExternalListing({
                  detailUrl: m.detailUrl,
                  marketLabel: marketplaceLabel(m.marketplace),
                })"
              >
                <span class="la-market-name">
                  {{ m.marketplaceName }}
                  <span v-if="marketPremiumPct(l, m.price) > 0" class="la-premium">+{{ marketPremiumPct(l, m.price) }}%</span>
                </span>
                <span class="la-market-price mono">
                  <span v-if="m.unitPrice">{{ m.unitPrice.toLocaleString() }}<small> sats/u</small></span>
                  <span v-else>{{ m.price.toLocaleString() }}<small> sats</small></span>
                </span>
                <span class="la-market-go">↗</span>
              </button>
            </template>
          </div>

          <!-- 卖家 · 上架时间 · floor 溢价 (通用风格 meta 行) -->
          <div class="la-listing-foot">
            <span>
              {{ t('listingsAggregated.seller_prefix') }}
              <span class="mono">{{ shortAddr(l.ownerAddr) }}</span>
            </span>
            <template v-if="l.earliestListedAt">
              <span class="la-meta-sep">·</span>
              <span class="la-listed-time">{{ formatRelTime(l.earliestListedAt) }}</span>
            </template>
            <span
              v-if="listingFloorPremium(l) !== null"
              class="la-floor-premium"
              :class="premiumClass(listingFloorPremium(l))"
            >
              {{ formatPremium(listingFloorPremium(l)) }} vs floor
            </span>
          </div>
        </div>
      </div>
    </section>

    <!-- 说明 -->
    <section v-if="!hasSearched" class="la-section">
      <div class="la-info">
        <div class="la-info-title">{{ t('listingsAggregated.info_title') }}</div>
        <ul class="la-info-list">
          <li><b>{{ t('listingsAggregated.info_item1_prefix') }}</b>: {{ t('listingsAggregated.info_item1') }}</li>
          <li><b>{{ t('listingsAggregated.info_item2_prefix') }}</b>: {{ t('listingsAggregated.info_item2') }}</li>
          <li><b>{{ t('listingsAggregated.info_item3_prefix') }}</b>: {{ t('listingsAggregated.info_item3') }}</li>
          <li><b>{{ t('listingsAggregated.info_item4_prefix') }}</b>: {{ t('listingsAggregated.info_item4') }}</li>
        </ul>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import {
  getBrc20DetailedListings,
  getCollectionDetailedListings,
  type DetailedListing,
} from '../services/marketAggregator'
import { isBisEnabled } from '../services/bisAggregatorApi'
import { isSelfIndexerEnabled } from '../services/selfIndexerApi'
import { toast } from '../stores/useToastStore'
import { useMagicEdenBuy } from '../composables/useMagicEdenBuy'
import { openExternalListing, marketplaceLabel } from '../utils/externalMarket'
import { formatRelTime, floorPremiumPct, formatPremium } from '../utils/relTime'
import EmptyState from '@/components/EmptyState.vue'
import Skeleton from '@/components/Skeleton.vue'
import { useModal } from '@/composables/useModal'
import { useT } from '@/i18n'

const { t } = useT()



const modal = useModal()

const router = useRouter()
const route = useRoute()

// 接受 ?ticker= 或 ?id= (不同入口历史命名不同, 统一向下兼容)
const identifier = ref(
  (((route.query.ticker as string) ?? (route.query.id as string) ?? '')).toUpperCase()
)
const kind = ref<'brc20' | 'collection'>(
  (route.query.type as 'brc20' | 'collection') ?? 'brc20'
)
const loading = ref(false)
const listings = ref<DetailedListing[]>([])
const hasSearched = ref(false)
const isBisOn = ref(isBisEnabled())
const isSelfIndexerOn = ref(isSelfIndexerEnabled())
const lastError = ref<string | null>(null)

/**
 * 数据源透明度: 按 marketplace 统计当前结果集中各家来源数量.
 * 用户一眼看到当前聚合广度 (BIS / 自建 indexer / Nostr / ME / 钱包内).
 */
const sourceCounts = computed(() => {
  const counts: Record<string, number> = {}
  for (const l of listings.value) {
    for (const m of l.markets) {
      counts[m.marketplace] = (counts[m.marketplace] ?? 0) + 1
    }
  }
  return counts
})

const sourceLabels = computed<Array<{ key: string; label: string; emoji: string }>>(() => [
  { key: 'dex-wallet', label: t('listingsAggregated.source_dex_wallet'), emoji: '🟢' },
  { key: 'nostr', label: 'Nostr P2P', emoji: '🌐' },
  { key: 'magiceden', label: 'Magic Eden', emoji: '🟣' },
  { key: 'okx', label: 'OKX', emoji: '⚫' },
  { key: 'unisat', label: 'UniSat', emoji: '🟡' },
  { key: 'ordswap', label: 'OrdSwap', emoji: '🔵' },
  { key: 'ordinalswallet', label: 'OrdinalsWallet', emoji: '🟠' },
])

type SortKey = 'min_price' | 'min_unit_price' | 'okx_unit_price' | 'magiceden_unit_price' | 'unisat_unit_price' | 'okx_price' | 'magiceden_price' | 'unisat_price'
const sortBy = ref<SortKey>(((route.query.sort as SortKey) ?? 'min_unit_price'))

const sortOptions = computed(() => {
  if (kind.value === 'brc20') {
    return [
      { id: 'min_unit_price' as SortKey, label: t('listingsAggregated.sort_cross_lowest') },
      { id: 'okx_unit_price' as SortKey, label: t('listingsAggregated.sort_okx_lowest') },
      { id: 'magiceden_unit_price' as SortKey, label: t('listingsAggregated.sort_me_lowest') },
      { id: 'unisat_unit_price' as SortKey, label: t('listingsAggregated.sort_unisat_lowest') },
    ]
  }
  return [
    { id: 'min_price' as SortKey, label: t('listingsAggregated.sort_cross_lowest') },
    { id: 'okx_price' as SortKey, label: t('listingsAggregated.sort_okx_lowest') },
    { id: 'magiceden_price' as SortKey, label: t('listingsAggregated.sort_me_lowest') },
    { id: 'unisat_price' as SortKey, label: t('listingsAggregated.sort_unisat_lowest') },
  ]
})

const bestUnitPrice = computed(() => {
  if (listings.value.length === 0) return 0
  return listings.value[0]?.minUnitPrice ?? listings.value[0]?.minPrice ?? 0
})

/**
 * 挂单 vs 该 ticker 当前 floor (= 最便宜挂单单价) 的 premium %.
 * floor 用 bestUnitPrice 估算 — 同 ticker 内"最便宜的那条 = floor", 后续挂单按价排.
 *   > 0 → 高于 floor 几 %
 *   < 0 → 不可能 (因为 floor 就是最低)
 *   ≈ 0 → 这条就是 floor (会显示 "floor" chip)
 */
function listingFloorPremium(l: DetailedListing): number | null {
  const lp = l.minUnitPrice ?? l.minPrice
  if (!lp || !bestUnitPrice.value) return null
  return floorPremiumPct(lp, bestUnitPrice.value)
}

/** premium chip 颜色 class — 同 Brc20TokenMarketPage 风格 */
function premiumClass(pct: number | null): string {
  if (pct === null || !isFinite(pct)) return ''
  if (Math.abs(pct) < 0.1) return 'premium-floor'
  return pct > 0 ? 'premium-above' : 'premium-below'
}

/**
 * 单挂单内跨家差价: (最贵 - 最便宜) / 最便宜.
 * 返回百分比数字 (0 = 只有 1 家 / 无差价).
 */
function listingSpreadPct(l: DetailedListing): number {
  if (!l.markets || l.markets.length < 2) return 0
  const prices = l.markets.map(m => m.price).filter(p => p > 0)
  if (prices.length < 2) return 0
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  if (min <= 0) return 0
  return Math.round(((max - min) / min) * 100)
}

/**
 * 单条 market 相对该挂单最低价的溢价百分比.
 * 用于在每家报价上标 "+N%", 最便宜家返回 0.
 */
function marketPremiumPct(l: DetailedListing, price: number): number {
  if (!l.markets || l.markets.length < 2 || price <= 0) return 0
  const min = Math.min(...l.markets.map(m => m.price).filter(p => p > 0))
  if (min <= 0 || price <= min) return 0
  return Math.round(((price - min) / min) * 100)
}

// === 视图模式: rows (行情表, 默认) / cards (卡片堆) ===
type ViewMode = 'rows' | 'cards'
const VIEW_MODE_KEY = 'dex.la.viewMode'
const viewMode = ref<ViewMode>(((): ViewMode => {
  try {
    const v = localStorage.getItem(VIEW_MODE_KEY)
    if (v === 'cards' || v === 'rows') return v
  } catch { /* */ }
  return 'rows'
})())
watch(viewMode, (v) => {
  try { localStorage.setItem(VIEW_MODE_KEY, v) } catch { /* */ }
})

/** 取该挂单最便宜家 (markets 已按 price 升序). 用于 row 模式的主 CTA. */
function bestMarket(l: DetailedListing) {
  return l.markets && l.markets.length > 0 ? l.markets[0] : null
}

/** 统一路由不同 marketplace 的购买行为 (rows 模式 CTA 复用) */
function executeMarket(l: DetailedListing, m: { marketplace: string; price: number; detailUrl: string }) {
  if (m.marketplace === 'dex-wallet' || m.marketplace === 'nostr') {
    goWalletOrder(m.detailUrl)
  } else if (m.marketplace === 'magiceden') {
    onBuyMe(l, m as any)
  } else if (m.detailUrl) {
    // OKX / UniSat / OrdSwap / OrdinalsWallet / BestInSlot 等不开放 buy PSBT API 的平台:
    // 跳第三方 + toast 提示 + 跳回自动刷新余额
    openExternalListing({
      detailUrl: m.detailUrl,
      marketLabel: marketplaceLabel(m.marketplace),
    })
  }
}

/** marketplace 短显示 + emoji */
const MARKET_DISPLAY: Record<string, { emoji: string; label: string }> = {
  'dex-wallet': { emoji: '🛒', label: 'Wallet' },
  'magiceden':   { emoji: '🎨', label: 'ME' },
  'nostr':       { emoji: '🌐', label: 'P2P' },
  'okx':         { emoji: '⚫', label: 'OKX' },
  'unisat':      { emoji: '🟡', label: 'UniSat' },
  'ordswap':     { emoji: '🔵', label: 'OrdSwap' },
  'ordinalswallet': { emoji: '🟠', label: 'OW' },
}
function marketShort(mp: string): { emoji: string; label: string } {
  return MARKET_DISPLAY[mp] || { emoji: '◼', label: mp }
}

const walletListingCount = computed(() =>
  listings.value.filter(l => l.markets.some(m => m.marketplace === 'dex-wallet')).length
)

async function loadListings() {
  const id = identifier.value.trim()
  if (!id) return
  loading.value = true
  hasSearched.value = true
  lastError.value = null

  // === UX-5: URL 同步 — 让搜索态可分享 / 浏览器后退能恢复 ===
  // 用 replace 而非 push, 避免每次搜索堆叠到 history (用户按返回会回到搜索前)
  router.replace({
    query: {
      ...route.query,
      ticker: id,
      type: kind.value,
      sort: sortBy.value,
    },
  }).catch(() => { /* 同样路由 replace 报错可忽略 */ })

  try {
    if (kind.value === 'brc20') {
      listings.value = await getBrc20DetailedListings({
        ticker: id,
        sortBy: sortBy.value as 'min_unit_price' | 'okx_unit_price' | 'magiceden_unit_price' | 'unisat_unit_price',
        count: 50,
      })
    } else {
      listings.value = await getCollectionDetailedListings({
        collectionSymbol: id.toLowerCase(),
        sortBy: sortBy.value as 'min_price' | 'okx_price' | 'magiceden_price' | 'unisat_price',
        count: 50,
      })
    }
  } catch (e: any) {
    const msg = e?.message ?? String(e ?? t('listingsAggregated.unknown_err'))
    lastError.value = msg
    listings.value = []
    toast.error(t('listingsAggregated.toast_query_failed', { msg: msg.slice(0, 60) }))
  } finally {
    loading.value = false
  }
}

function shortId(id: string): string {
  if (!id) return ''
  return id.length <= 16 ? id : id.slice(0, 8) + '…' + id.slice(-6)
}
function shortAddr(addr: string): string {
  if (!addr) return ''
  return addr.length <= 12 ? addr : addr.slice(0, 6) + '…' + addr.slice(-4)
}

async function copyId(id: string) {
  try {
    await navigator.clipboard.writeText(id)
    toast.success(t('listingsAggregated.toast_id_copied'))
  } catch { /* 静默 */ }
}

/** 跳到 OrderViewPage 钱包内成交 (内部路由, 不跳外站) */
function goWalletOrder(detailUrl: string) {
  // detailUrl 格式: "/order/:id"
  router.push(detailUrl)
}

// ===== Magic Eden 钱包内购买 (提升体验: ME 挂单不跳外站) =====
const { busy: meBusy, buyMeListing } = useMagicEdenBuy()

async function onBuyMe(
  listing: DetailedListing,
  m: { marketplace: string; price: number },
) {
  const ok = await modal.confirmSimple({
    title: t('listingsAggregated.buy_me_dialog_title'),
    message: t('listingsAggregated.buy_me_dialog_msg', {
      price: m.price.toLocaleString(),
      inscr: listing.inscriptionId.slice(0, 12) + '...',
    }),
    confirmText: t('listingsAggregated.buy_me_confirm'),
  })
  if (!ok) return
  await buyMeListing({
    inscriptionId: listing.inscriptionId,
    priceSats: m.price,
  })
}

function goBack() {
  safeBack(router, 'listings-aggregated')
}

onMounted(() => {
  if (identifier.value) loadListings()
})
</script>

<style scoped>
.la-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}

.la-top { display: flex; align-items: center; gap: 8px; padding: 8px 0 12px; }
.la-back { background: none; border: none; font-size: 28px; color: var(--text); width: 32px; height: 32px; cursor: pointer; }
.la-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.la-refresh { background: none; border: 1px solid var(--line); color: var(--text); width: 32px; height: 32px; border-radius: 50%; cursor: pointer; font-size: 16px; }

.la-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(28, 28, 33, 0.5));
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.la-hero-emoji { font-size: 36px; }
.la-hero-title { font-size: 14px; font-weight: 700; }
.la-hero-sub { font-size: 11px; color: var(--sub); margin-top: 4px; line-height: 1.5; }

.la-section { margin-bottom: 16px; }
.la-label { font-size: 11px; color: var(--sub); margin-bottom: 8px; display: block; }

.la-input-row { display: flex; gap: 8px; }
.la-input {
  flex: 1; min-width: 0;
  background: var(--card); color: var(--text);
  border: 1px solid var(--line); border-radius: 10px;
  padding: 12px 14px; font-size: 14px;
  font-family: 'SF Mono', monospace; outline: none;
}
.la-input:focus { border-color: var(--orange); }
.la-select {
  background: var(--card); color: var(--text);
  border: 1px solid var(--line); border-radius: 10px;
  padding: 0 10px; font-size: 12px; outline: none;
  cursor: pointer;
}
.la-btn {
  background: var(--orange); color: #fff;
  border: none; border-radius: 10px;
  padding: 0 18px; font-size: 13px; font-weight: 700;
  cursor: pointer; white-space: nowrap;
}
.la-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.la-sort { margin-top: 10px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.la-sort-label { font-size: 10px; color: var(--sub); }
.la-sort-chip {
  background: var(--card); border: 1px solid var(--line);
  color: var(--text);
  padding: 4px 10px; border-radius: 12px;
  font-size: 11px; cursor: pointer;
}
.la-sort-chip.active {
  border-color: var(--orange);
  background: rgba(247, 147, 26, 0.08);
  color: var(--orange);
}

.la-warn {
  display: flex; gap: 12px;
  background: rgba(255, 152, 0, 0.05);
  border: 1px solid rgba(255, 152, 0, 0.20);
  border-radius: 10px;
  padding: 12px 14px;
}
.la-warn-icon { font-size: 22px; flex-shrink: 0; }
.la-warn-text { font-size: 12px; line-height: 1.6; color: var(--sub); }
.la-warn-text b { color: #F7931A; }
.la-warn-text a { color: var(--orange); text-decoration: none; }
.la-warn-text code {
  background: rgba(112, 122, 138, 0.15);
  padding: 1px 5px; border-radius: 3px;
  font-size: 10px;
}
.la-warn-fallback {
  display: block; margin-top: 6px;
  font-size: 10px; color: var(--sub);
  font-style: italic;
}

/*  Skeleton 列表骨架 */
.la-loading-sk {
  display: flex; flex-direction: column; gap: 10px;
  padding: 4px 0 0;
}
.la-sk-card {
  display: flex; align-items: center; gap: 12px;
  background: var(--card, #fff);
  border-radius: 14px;
  padding: 12px 14px;
  border: 1px solid var(--line, #e6e8ee);
}
.la-sk-text { flex: 1; min-width: 0; }
.la-sk-right { text-align: right; min-width: 70px; }

.la-empty { text-align: center; padding: 40px 20px; }
.la-empty-icon { font-size: 36px; margin-bottom: 10px; }
.la-empty-title { font-size: 14px; font-weight: 700; margin-bottom: 8px; }
.la-empty-sub { font-size: 11px; color: var(--sub); line-height: 1.7; margin-bottom: 16px; }

.la-error { text-align: center; padding: 30px 20px; }
.la-error-icon { font-size: 36px; margin-bottom: 10px; }
.la-error-title {
  font-size: 14px; font-weight: 700;
  color: #ff5252; margin-bottom: 8px;
}
.la-error-msg {
  font-size: 11px; color: var(--sub);
  background: rgba(244, 91, 115, 0.08);
  border: 1px solid rgba(244, 91, 115, 0.20);
  border-radius: 6px;
  padding: 8px 12px;
  margin: 0 16px 16px;
  word-break: break-all;
  text-align: left;
}
.la-retry {
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 8px 20px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.la-retry:hover {
  filter: brightness(1.1);
}

/* === UX-1+2: 跨家差价 badge + 单家溢价 tag === */
.la-spread {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 7px;
  margin-left: 6px;
  font-size: 10px;
  font-weight: 700;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-dim, #888);
  border: 1px solid rgba(255, 255, 255, 0.08);
  white-space: nowrap;
}
.la-spread.warm {
  background: rgba(255, 165, 0, 0.12);
  color: #ffb94d;
  border-color: rgba(255, 165, 0, 0.35);
}
.la-spread.hot {
  background: linear-gradient(135deg, rgba(255, 75, 75, 0.2), rgba(255, 160, 0, 0.18));
  color: #ff7a3a;
  border-color: rgba(255, 90, 30, 0.45);
  animation: la-spread-pulse 2.2s ease-in-out infinite;
}
@keyframes la-spread-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(255, 90, 30, 0.3); }
  50%      { box-shadow: 0 0 0 4px rgba(255, 90, 30, 0); }
}

.la-premium {
  display: inline-flex;
  align-items: center;
  margin-left: 6px;
  padding: 1px 5px;
  font-size: 9px;
  font-weight: 700;
  border-radius: 999px;
  background: rgba(255, 99, 99, 0.18);
  color: #ff8080;
  border: 1px solid rgba(255, 99, 99, 0.3);
  vertical-align: middle;
  letter-spacing: 0.02em;
}

.la-source-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
}
.la-source-label {
  font-size: 11px;
  color: var(--text-dim, #888);
  font-weight: 600;
  margin-right: 4px;
}
.la-source-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  font-size: 11px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-dim, #888);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.la-source-chip.on {
  background: rgba(25, 195, 125, 0.12);
  color: #b6e3b8;
  border-color: rgba(25, 195, 125, 0.3);
}
.la-source-chip b { color: #fff; font-weight: 700; }

.la-stats {
  display: flex; justify-content: space-between;
  flex-wrap: wrap; gap: 6px;
  align-items: center;
  font-size: 12px; color: var(--sub);
  margin-bottom: 10px;
  padding: 0 4px;
}
.la-stats b { color: var(--text); font-weight: 700; }
.la-stats .la-best { color: #19C37D; }
.la-stats-wallet {
  background: rgba(247, 147, 26, 0.10);
  border: 1px solid rgba(247, 147, 26, 0.30);
  color: var(--orange);
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 700;
}
.la-stats-wallet b { color: var(--orange); }

/* === 视图切换按钮 === */
.la-view-toggle {
  display: inline-flex;
  margin-left: auto;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  overflow: hidden;
}
.la-view-btn {
  font-size: 11px; font-weight: 600;
  padding: 4px 10px;
  background: none;
  color: var(--sub);
  border: none;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.la-view-btn:hover { color: var(--text); background: rgba(255, 255, 255, 0.04); }
.la-view-btn.active {
  background: var(--orange, #f7931a);
  color: #fff;
}

/* === 行情表 === */
.la-rows-table {
  background: var(--card);
  border: 1px solid var(--line, rgba(255, 255, 255, 0.08));
  border-radius: 10px;
  overflow: hidden;
}
.la-rows-head {
  display: grid;
  grid-template-columns: 32px 1.6fr 0.7fr 1fr 1fr 1fr;
  gap: 6px;
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.025);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 10px;
  color: var(--sub, #888);
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
/* 当 kind=collection 没有数量列, 5 列 */
.la-rows-head:not(:has(.la-rh-amt)) { grid-template-columns: 32px 1.8fr 1fr 1fr 1fr; }

.la-rh-price, .la-rh-act { text-align: right; }
.la-rh-mkts { text-align: center; }

.la-row {
  display: grid;
  grid-template-columns: 32px 1.6fr 0.7fr 1fr 1fr 1fr;
  gap: 6px;
  padding: 10px;
  align-items: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  transition: background 0.12s;
}
.la-row:has(.la-rd-amt:nth-child(2)) { /* fallback */ }
.la-rows-table .la-row:not(:has(.la-rd-amt)) { grid-template-columns: 32px 1.8fr 1fr 1fr 1fr; }
.la-row:hover { background: rgba(247, 147, 26, 0.04); }
.la-row.best { background: rgba(25, 195, 125, 0.04); }
.la-row.best:hover { background: rgba(25, 195, 125, 0.08); }
.la-row:last-child { border-bottom: none; }

.la-rd-num {
  font-size: 11px;
  color: var(--sub, #888);
  font-weight: 600;
}
.la-row.best .la-rd-num { color: #19C37D; }

.la-rd-id { min-width: 0; }
.la-rd-id-line {
  display: flex; align-items: center; gap: 4px;
  font-size: 12px;
  overflow: hidden;
}
.la-rd-id-line .la-listing-hash { font-size: 12px; }
.la-rd-id-line .la-spread { margin-left: 4px; padding: 1px 5px; font-size: 9px; }
.la-rd-id-sub {
  font-size: 10px;
  color: var(--sub, #888);
  margin-top: 2px;
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  min-width: 0;
}
.la-rd-id-sub > span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

/* 通用风格 meta 字段 (上架时间 / floor 溢价 chip) — rows + cards 共用 */
.la-meta-sep { color: var(--color-line, rgba(0,0,0,0.1)); margin: 0 1px; flex-shrink: 0; }
.la-listed-time { color: var(--sub, #888); flex-shrink: 0; }

.la-floor-premium {
  font-size: 9px;
  padding: 1px 5px;
  border-radius: 3px;
  font-weight: 600;
  display: inline-block;
  flex-shrink: 0;
  margin-top: 2px;
}
.la-floor-premium.premium-above { background: rgba(244, 91, 115, 0.12);  color: #dc2626; }
.la-floor-premium.premium-below { background: rgba(25, 195, 125, 0.12);  color: #16a34a; }
.la-floor-premium.premium-floor { background: rgba(0, 0, 0, 0.06);     color: var(--sub, #888); }

.la-rd-amt {
  font-size: 13px;
  font-weight: 600;
  color: var(--text, #f5f5f5);
}

.la-rd-price { text-align: right; }
.la-rd-price-main {
  font-size: 13px;
  font-weight: 700;
  color: var(--text, #f5f5f5);
}
.la-rd-price-main small { font-size: 9px; color: var(--sub, #888); font-weight: 400; }
.la-rd-price-sub {
  font-size: 10px;
  color: var(--sub, #888);
  margin-top: 2px;
}

.la-rd-mkts {
  display: flex; flex-wrap: wrap; gap: 3px;
  justify-content: center;
  align-items: center;
}
.la-mkt-chip {
  display: inline-flex; align-items: center; justify-content: center;
  width: 22px; height: 22px;
  font-size: 12px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 50%;
  border: 1px solid transparent;
  cursor: help;
  transition: transform 0.1s, border-color 0.15s;
}
.la-mkt-chip:hover { transform: scale(1.15); }
.la-mkt-chip.best { border-color: #19C37D; box-shadow: 0 0 0 1px rgba(25, 195, 125, 0.3); }
.la-mkt-more {
  font-size: 9px;
  color: var(--sub, #888);
  font-weight: 700;
  margin-left: 2px;
}

.la-rd-act { text-align: right; }
.la-buy-btn {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  padding: 5px 10px;
  background: var(--orange, #f7931a);
  color: #fff;
  border: none;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
  transition: filter 0.12s, transform 0.1s;
  white-space: nowrap;
  min-width: 70px;
}
.la-buy-btn:hover:not(:disabled) { filter: brightness(1.1); transform: translateY(-1px); }
.la-buy-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.la-buy-btn.dex-wallet { background: #19C37D; }
.la-buy-btn.nostr { background: #7c4dff; }
.la-buy-btn.magiceden { background: #e91e63; }
.la-buy-btn.unisat { background: #F7931A; }
.la-buy-btn.okx { background: #424242; }
.la-buy-btn-name { font-size: 10px; line-height: 1.2; }
.la-buy-btn-go { font-size: 9px; opacity: 0.85; line-height: 1; }

/* 移动端: 紧凑布局, 隐藏次要列 */
@media (max-width: 600px) {
  .la-rows-head { grid-template-columns: 28px 1fr 1fr 1fr; padding: 6px 8px; }
  .la-rows-head:not(:has(.la-rh-amt)) { grid-template-columns: 28px 1fr 1fr 1fr; }
  .la-rh-amt, .la-rh-mkts { display: none; }
  .la-row { grid-template-columns: 28px 1fr 1fr 1fr; padding: 8px; }
  .la-rows-table .la-row:not(:has(.la-rd-amt)) { grid-template-columns: 28px 1fr 1fr 1fr; }
  .la-rd-amt, .la-rd-mkts { display: none; }
  .la-buy-btn { padding: 5px 8px; min-width: 60px; }
}

.la-listings {
  display: flex; flex-direction: column;
  gap: 10px;
}
.la-listing {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 12px 14px;
}
.la-listing.best {
  border-color: rgba(25, 195, 125, 0.5);
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.04), var(--card));
}

.la-listing-head {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 8px;
}
.la-listing-id { display: flex; align-items: center; gap: 6px; }
.la-listing-num {
  font-size: 10px; color: var(--sub);
  background: rgba(112, 122, 138, 0.10);
  padding: 1px 6px; border-radius: 3px;
}
.la-listing-hash { font-size: 11px; color: var(--text); }
.la-copy-btn {
  background: none; border: none;
  color: var(--sub); cursor: pointer;
  font-size: 12px; padding: 0; opacity: 0.6;
}
.la-copy-btn:hover { opacity: 1; }
.la-listing-amt {
  font-size: 12px; color: var(--orange);
  font-weight: 700;
}

.la-markets {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.la-market {
  display: flex; align-items: center; gap: 6px;
  padding: 8px 10px;
  background: rgba(112, 122, 138, 0.04);
  border: 1px solid var(--line);
  border-radius: 8px;
  text-decoration: none;
  color: var(--text);
  font-size: 11px;
  cursor: pointer;
  transition: all 0.15s;
}
.la-market:hover {
  background: rgba(247, 147, 26, 0.06);
  border-color: rgba(247, 147, 26, 0.30);
}
.la-market.best {
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.10), rgba(25, 195, 125, 0.02));
  border-color: rgba(25, 195, 125, 0.40);
}
/* OKX 高亮蓝 */
.la-market.okx { background: linear-gradient(135deg, rgba(247, 147, 26, 0.06), transparent); }
.la-market.okx .la-market-name { color: #F7931A; font-weight: 700; }
.la-market.magiceden .la-market-name { color: #a855f7; font-weight: 700; }
.la-market.unisat .la-market-name { color: #f7931a; font-weight: 700; }

/* DEMO 钱包独立挂单 — 橙色高亮 + 钱包内购买强调 */
.la-market.wallet-buy {
  grid-column: 1 / -1; /* 占满整行, 突出 */
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.14), rgba(247, 147, 26, 0.04));
  border: 1.5px solid rgba(247, 147, 26, 0.40);
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
}
.la-market.wallet-buy:hover {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.20), rgba(247, 147, 26, 0.08));
  border-color: var(--orange);
  filter: brightness(1.05);
}
.la-market.wallet-buy .la-market-name {
  color: var(--orange);
  font-weight: 700;
}
.la-market.wallet-buy .la-market-go {
  color: var(--orange);
  font-size: 10px;
  font-weight: 700;
}

/* Nostr P2P 挂单 — 绿色高亮 (永远免 key, 真正去中心化) */
.la-market.nostr-buy {
  grid-column: 1 / -1;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.14), rgba(25, 195, 125, 0.04));
  border: 1.5px solid rgba(25, 195, 125, 0.40);
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
}
.la-market.nostr-buy:hover {
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.20), rgba(25, 195, 125, 0.08));
  border-color: #19C37D;
  filter: brightness(1.05);
}
.la-market.nostr-buy .la-market-name { color: #19C37D; font-weight: 700; }
.la-market.nostr-buy .la-market-go { color: #19C37D; font-size: 10px; font-weight: 700; }

/* Magic Eden 钱包内购买 — 紫色高亮 (提升体验, ME 不跳外站) */
.la-market.me-buy {
  grid-column: 1 / -1; /* 占满整行 */
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.14), rgba(247, 147, 26, 0.04));
  border: 1.5px solid rgba(247, 147, 26, 0.40);
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
}
.la-market.me-buy:hover:not(:disabled) {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.20), rgba(247, 147, 26, 0.08));
  border-color: #a855f7;
  filter: brightness(1.05);
}
.la-market.me-buy:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.la-market.me-buy .la-market-name {
  color: #a855f7;
  font-weight: 700;
}
.la-market.me-buy .la-market-go {
  color: #a855f7;
  font-size: 10px;
  font-weight: 700;
}

.la-market-name { flex: 1; font-size: 11px; }
.la-market-price { font-weight: 700; font-size: 12px; }
.la-market-price small { font-size: 9px; color: var(--sub); margin-left: 2px; font-weight: 500; }
.la-market-go { font-size: 11px; color: var(--sub); flex-shrink: 0; }

.la-listing-foot {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--line);
  font-size: 10px;
  color: var(--sub);
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.la-info {
  background: rgba(247, 147, 26, 0.05);
  border: 1px solid rgba(247, 147, 26, 0.18);
  border-radius: 8px;
  padding: 12px 14px;
}
.la-info-title { font-size: 11px; font-weight: 700; color: #707A8A; margin-bottom: 8px; }
.la-info-list { font-size: 10px; color: var(--sub); line-height: 1.7; padding-left: 16px; margin: 0; }

.mono { font-family: 'SF Mono', monospace; }
</style>
