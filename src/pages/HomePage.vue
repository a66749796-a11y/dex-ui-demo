<template>
  <div class="scope-home_static_v5">
    <PullToRefresh :on-refresh="onPullRefresh">
    <div class="phone">
      <div class="content">
        <div class="top">
          <div class="avatar" @click="onAvatarClick" title="DEMO">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            </div>
          <div class="mode">
            <span :class="{ active: activeMode === 'dex' }" @click="goToDex">{{ t('btc_wallet.mode.dex') }}</span>
            <span :class="{ active: activeMode === 'mainnet' }" @click="goToMainnet">{{ t('btc_wallet.mode.mainnet') }}</span>
          </div>
        </div>

        <div class="search" @click="$router.push('/search')">
          <div class="left">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <span :style="{ color: searchBarChgClass === 'up' ? '#57c892' : '#ef4444', fontSize: 'var(--font-size-md)' }">{{ searchBarChgClass === 'up' ? '↗' : '↘' }}</span>
            <span>{{ searchBarLabel }}</span>
          </div>
          <div style="font-size: var(--font-size-xl);">↗</div>
        </div>

        <div class="overview">
          <div class="head-row">
            <div>
              <div class="label" @click="onTotalAssetClick">{{ t('btc_wallet.total_value') }} <span @click.stop="togglePrivacy" style="cursor:pointer;vertical-align:middle;margin-left:4px">
                  <svg v-if="showBalance" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#9aa1ad" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                </span>
                <!-- 2026-05-08: 删除 scope-pill (所有钱包切换) 按需求.
                     资产作用域锁定为 'wallet' (当前钱包 跨链汇总),
                     仅保留 wallet-mgmt-pill (黄色 钱包列表按钮) 作为钱包切换入口. -->
                <button
                  class="wallet-mgmt-pill"
                  type="button"
                  :aria-label="t('wallet.management')"
                  @click.stop="gotoWallet(router, '/wallet/switch', { from: 'dex', keepNavMode: true })"
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 7h-3a2 2 0 0 0-2 2v0a2 2 0 0 0 2 2h3"/><path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M17 12h.01"/></svg>
                  <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                </button>
              </div>
              <div class="value-row">
                <div class="value">{{ showBalance ? totalAssetValue : '****' }}</div>
                <div class="currency" @click="onCurrencyClick" :title="t('home.toggle_currency')">{{ selectedCurrency }} ▾</div>
              </div>
              <div class="daily">
                <span class="name">{{ t('home.daily_pnl') }}</span>
                <span class="num" :class="showBalance ? pnl24hClass : ''">{{ showBalance ? (pnl24hValueDisplay + pnl24hPctDisplay) : '****' }}</span>
              </div>
            </div>
            <div class="trend">
              <svg viewBox="0 0 124 66" fill="none">
                <path d="M8 44 C18 30, 28 26, 38 18 S56 18, 66 22 S82 34, 94 28 S108 26, 116 24"
                  stroke="#19C37D" stroke-width="4" stroke-linecap="round"/>
                <path d="M8 52 C18 40, 28 38, 38 30 S56 30, 66 34 S82 42, 94 38 S108 36, 116 35"
                  fill="url(#g)" opacity=".2"/>
                <defs>
                  <linearGradient id="g" x1="0" x2="0" y1="0" y2="1">
                    <stop stop-color="#19C37D"/>
                    <stop offset="1" stop-color="#19C37D" stop-opacity="0"/>
                  </linearGradient>
                </defs>
              </svg>
            </div>
          </div>
        </div>

        <div class="quick">
          <div class="q" @click="onQuickSend">
            <div class="qtitle">{{ t('home.qtitle.send') }}</div>
          </div>
          <div class="q" @click="onQuickReceive">
            <div class="qtitle">{{ t('home.qtitle.receive') }}</div>
          </div>
        </div>

        <div class="banner-carousel">
          <div class="banner-track" :style="{ transform: `translateX(-${bannerIdx * 100}%)` }">
                        <!-- 闪电网络功能演示卡 -->
            <div class="banner-slide grad-1" style="background: linear-gradient(135deg,#7c3aed,#3b82f6);" @click="$router.push('/lightning')">
              <div class="banner-icon"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg></div>
              <div>
                <div class="t1">⚡ 闪电网络</div>
                <div class="t2">Lightning 界面演示</div>
              </div>
            </div>
            <!-- 2026-05-26 加: NFT / 铭文市场入口 -->
            <div class="banner-slide grad-1" style="background: linear-gradient(135deg,#10b981,#06b6d4);" @click="$router.push('/wallet/nfts')">
              <div class="banner-icon"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg></div>
              <div>
                <div class="t1">🎨 NFT / 铭文市场</div>
                <div class="t2">Inscriptions · BRC-20 · Runes · Atomicals</div>
              </div>
            </div>
            <div class="banner-slide grad-1" @click="$router.push('/announcement/detail')">
              <div class="banner-icon"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></div>
              <div>
                <div class="t1">{{ t('home.banner1.title') }}</div>
                <div class="t2" v-html="t('home.banner1.sub')"></div>
              </div>
            </div>
            <div class="banner-slide grad-2" @click="$router.push('/markets')">
              <div class="banner-icon"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg></div>
              <div>
                <div class="t1">{{ t('home.banner2.title') }}</div>
                <div class="t2" v-html="t('home.banner2.sub')"></div>
              </div>
            </div>
            <div class="banner-slide grad-3" @click="gotoWallet(router, '/defi', { from: 'dex' })">
              <div class="banner-icon"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg></div>
              <div>
                <div class="t1">{{ t('home.banner3.title') }}</div>
                <div class="t2" v-html="t('home.banner3.sub')"></div>
              </div>
            </div>
          </div>
          <div class="banner-dots">
            <span v-for="i in 6" :key="i" :class="{ active: bannerIdx === i - 1 }" @click="bannerIdx = i - 1"></span>
          </div>
        </div>

    <!-- BTC 生态实时信息流 (5 卡片) 已移到主网钱包"生态" Tab (BtcEcosystemHubPage)
         这里属于 DEX 模式首页, 不再展示生态信息. 用户可顶部 toggle 切到主网钱包查看. -->

    <!-- P2 通用风格 Top Holdings — 持仓 top 5, scope 敏感, 跨链聚合 + sparkline -->
    <div v-if="topHoldings.length > 0" class="top-holdings-card">
      <div class="th-head">
        <div class="th-head-left">
          <span class="th-title">{{ t('home.top_holdings.title', '我的持仓') }}</span>
        </div>
        <span class="th-more" @click="gotoWallet(router, '/wallet', { from: 'dex', keepNavMode: true })">
          {{ t('home.top_holdings.see_all', '查看全部') }} ›
        </span>
      </div>
      <div class="th-list">
        <div
          v-for="h in topHoldings"
          :key="h.symbol + '-' + h.chainId"
          class="th-row"
          @click="onHoldingClick(h)"
        >
          <div
            class="th-icon"
            :style="{ background: 'linear-gradient(135deg,' + h.chainColor + ',' + h.chainColor + 'aa)' }"
          >
            <img v-if="getTokenLogo(h.symbol)" :src="getTokenLogo(h.symbol)" :alt="h.symbol" loading="lazy" referrerpolicy="no-referrer" @error="onTokenLogoError" />
            <span class="th-icon-letter">{{ h.symbol.charAt(0) }}</span>
          </div>
          <div class="th-mid">
            <div class="th-name-row">
              <span class="th-sym">{{ h.symbol }}</span>
              <span class="th-net">{{ h.chainName }}</span>
            </div>
            <div class="th-bal">{{ showBalance ? formatHoldingBalance(h.balance) + ' ' + h.symbol : '****' }}</div>
          </div>
          <div class="th-right">
            <div class="th-fiat">{{ showBalance ? fiat.fromCny(h.fiatCny, { fractionDigits: 2 }) : '****' }}</div>
            <div class="th-spark-row">
              <TokenSparkline :symbol="h.symbol" :height="18" :width="46" class="th-spark"/>
              <span v-if="h.change24h !== 0" :class="['th-chg', h.change24h >= 0 ? 'up' : 'down']">
                {{ h.change24h >= 0 ? '+' : '' }}{{ h.change24h.toFixed(2) }}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 市场列表导航 (两级结构) -->
    <div class="market-head">
      <div class="mh-tabs">
        <span :class="{ active: primaryTab === 'fav' }" @click="setPrimaryTab('fav')">{{ t('home.tab.fav') }}</span>
        <span :class="{ active: primaryTab === 'spot' }" @click="setPrimaryTab('spot')">{{ t('home.tab.spot') }}</span>
        <span :class="{ active: primaryTab === 'rank' }" @click="setPrimaryTab('rank')">{{ t('home.tab.rank') }}</span>
      </div>
      <!-- 二级 Tab (现货) -->
      <div v-if="primaryTab === 'spot'" class="mh-sub-tabs">
        <span :class="{ active: spotSub === 'all' }" @click="spotSub = 'all'">{{ t('btc_wallet.tab.all') }}</span>
        <span :class="{ active: spotSub === 'main' }" @click="spotSub = 'main'">{{ t('home.market.main') }}</span>
      </div>
      <!-- 二级 Tab (榜单) -->
      <div v-if="primaryTab === 'rank'" class="mh-sub-tabs">
        <span :class="{ active: rankSub === 'gainers' }" @click="rankSub = 'gainers'">{{ t('home.market.gainers') }}</span>
        <span :class="{ active: rankSub === 'losers' }" @click="rankSub = 'losers'">{{ t('home.market.losers') }}</span>
        <span :class="{ active: rankSub === 'volume' }" @click="rankSub = 'volume'">{{ t('home.market.volume') }}</span>
      </div>
      <div class="mh-cols">
        <span class="mh-col mh-pair">{{ t('home.col.pair') }}</span>
        <span class="mh-col mh-price">{{ t('home.col.price') }}</span>
        <span class="mh-col mh-chg" @click="toggleHomeSort">
          {{ t('home.col.change') }}
          <span class="sort-arrow" :class="homeSortDir">{{ homeSortDir === 'asc' ? '↑' : homeSortDir === 'desc' ? '↓' : '⇅' }}</span>
        </span>
      </div>
    </div>

    <div class="market-list">
      <!-- : loading 用 Skeleton 骨架而非 "加载中" 文本 -->
      <div v-if="pairsLoading" class="mk-skeleton">
        <div v-for="n in 6" :key="'home-sk-'+n" class="mk-sk-row">
          <div class="mk-sk-icon"><Skeleton width="28px" height="28px" rounded="50%" /></div>
          <div class="mk-sk-info">
            <Skeleton width="60%" height="13px" />
            <Skeleton width="35%" height="11px" style="margin-top:6px" />
          </div>
          <div class="mk-sk-right">
            <Skeleton width="64px" height="13px" />
            <Skeleton width="42px" height="11px" style="margin-top:6px" />
          </div>
        </div>
      </div>
      <div v-else-if="displayedPairs.length === 0" class="mk-empty">{{ primaryTab === 'fav' ? t('home.fav.empty') : t('home.empty') }}</div>
      <template v-else>
        <!-- 修 (2026-05-10): 删除原 v8 "padding skeleton 填底" 逻辑.
             原版数据 < 6 条时补 shimmer 骨架行, 用户反馈"以为还在加载".
             现在加载完成后即使只有 1 条也不补假骨架, 诚实 UX. -->
        <div
          v-for="p in displayedPairs"
          :key="p.symbol"
          class="mk-row"
          @click="$router.push('/trade/' + p.base_asset.toLowerCase() + '-' + p.quote_asset.toLowerCase())">
          <div class="mk-fav" @click.stop="toggleHomeFav(p.base_asset)">
            {{ isHomeFav(p.base_asset) ? '★' : '☆' }}
          </div>
          <div class="mk-pair">
            <div class="mk-icon">
              <img
                :src="getCoinIcon(p.base_asset.toLowerCase())"
                :alt="p.base_asset"
                loading="lazy"
                @error="(e) => handleImageError(e, p.base_asset.toLowerCase())"
              />
            </div>
            <div class="mk-info">
              <div class="mk-name">
                <span class="mk-base">{{ p.base_asset }}</span>
                <span class="mk-quote">/{{ p.quote_asset }}</span>
              </div>
              <div class="mk-vol">24h {{ formatVol(p.volume_24h) }}</div>
            </div>
          </div>
          <div class="mk-price">
            <div class="mk-last">{{ formatPrice(p.last_price) }}</div>
            <div class="mk-quote-est">≈ {{ formatPriceEst(p.last_price, p.quote_asset) }}</div>
          </div>
          <div class="mk-chg" :class="changeClass(p.change_24h)">
            {{ formatChange(p.change_24h) }}
          </div>
        </div>
        <!-- 静态 footer 提示 — 不带动画, 表明列表已结束 -->
        <div class="mk-list-end">{{ t('home.listEnd') }}</div>
      </template>
    </div>
      </div>

      <!-- Bottom nav is in App.vue -->
    </div>
    </PullToRefresh>
  </div>
</template>

<script setup lang="ts">
import { useRouter, useRoute } from 'vue-router'
import { useWalletStore } from '@/stores/useWalletStore'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import { useDisplayCurrencyStore } from '@/stores/useDisplayCurrencyStore'
import { usePriceStore } from '@/stores/usePriceStore'
import { useChannelStore } from '@/stores/useChannelStore'
import { useInscriptionFloorStore } from '@/stores/useInscriptionFloorStore'
import { useTickersStore } from '@/stores/useTickersStore'
import { useFavoritesStore } from '@/stores/useFavoritesStore'
import { useFiat } from '@/utils/useFiat'
import { displayTicker } from '@/utils/displayTicker'
import { useT } from '@/i18n'
import { ref, computed, onMounted, onUnmounted, onActivated, onDeactivated, watch } from 'vue'
import PullToRefresh from '@/components/PullToRefresh.vue'
import Skeleton from '@/components/Skeleton.vue'
import TokenSparkline from '@/components/TokenSparkline.vue'
import { gotoWallet } from '@/utils/navigation'
import { getTokenLogo } from '@/utils/tokenLogos'

/** 持仓 token logo 加载失败 → 隐藏 img 让色块字母兜底显示. */
function onTokenLogoError(e: Event) {
  const img = e.target as HTMLImageElement | null
  if (img) img.style.display = 'none'
}

// 下拉刷新: 一次刷新行情 + 总资产. 并发以加速体验.
async function onPullRefresh() {
  await Promise.all([tickersStore.fetch(), refreshBalance()])
}

const router = useRouter()

// DEX 首页快捷 "发送/接收" — 裸跳 /send /receive, 对齐 DEMO 钱包 BtcWalletPage 4 大块交互
// (方案 A: 取消浮层, 对齐钱包)
function onQuickSend() {
  gotoWallet(router, '/send', { from: 'dex', keepNavMode: true })
}
function onQuickReceive() {
  gotoWallet(router, '/receive', { from: 'dex', keepNavMode: true })
}
const walletStore = useWalletStore()
const walletProfileStore = useWalletProfileStore()
const displayCurrencyStore = useDisplayCurrencyStore()
const priceStore = usePriceStore()
const tickersStore = useTickersStore()
// v3.2 全局响应: 货币切换后所有 fiat 显示自动跟随
const fiat = useFiat()
const { t } = useT()

// === 演示-1: 资产显示作用域 (Account / Wallet / All Wallets) ===
//
//  Wallet "Portfolio" 视图: 默认显示当前钱包跨所有链的总资产, 用户可切到
// "All Wallets" (多 seed 钱包累加) 或 "Current Account" (仅当前 sub).
//   - account     当前 sub-account 跨所有链 (= activeAccountTotalFiat)
//   - wallet      当前 wallet 所有 sub × 所有链 (= activeWalletTotalFiat)  ← 默认
//   - allWallets  所有 wallet 所有 sub × 所有链 (= allWalletsTotalFiat)
//
// localStorage 持久化, 切换刷新立即生效 (无 API 调用).
type AssetScope = 'account' | 'wallet' | 'allWallets'
const SCOPE_KEY = 'home.totalAssetScope'
const assetScope = ref<AssetScope>(
  (localStorage.getItem(SCOPE_KEY) as AssetScope | null) ?? 'wallet',
)
watch(assetScope, (v) => { try { localStorage.setItem(SCOPE_KEY, v) } catch {} })
// 2026-05-08: scope-pill 删了 (需求删除"所有钱包"切换按钮).
//   原 cycleAssetScope() / assetScopeLabel computed 一并删除避免 TS unused.
//   assetScope ref 仍保留 (锁定为默认 'wallet'), 给 totalAssetValue / pnl24h
//   按 scope 计算逻辑继续兜底, 不破坏其它跨链汇总路径.

// === Banner 轮播 ===
const bannerIdx = ref(0)
const BANNER_COUNT = 3
let bannerTimer: ReturnType<typeof setInterval> | null = null
let bannerTouchX = 0
function startBannerTimer() {
  stopBannerTimer()
  bannerTimer = setInterval(() => { bannerIdx.value = (bannerIdx.value + 1) % BANNER_COUNT }, 4000)
}
function stopBannerTimer() { if (bannerTimer) { clearInterval(bannerTimer); bannerTimer = null } }
function onBannerTouchStart(e: TouchEvent) { bannerTouchX = e.touches[0].clientX; stopBannerTimer() }
function onBannerTouchEnd(e: TouchEvent) {
  const dx = e.changedTouches[0].clientX - bannerTouchX
  if (dx < -40) bannerIdx.value = Math.min(bannerIdx.value + 1, BANNER_COUNT - 1)
  else if (dx > 40) bannerIdx.value = Math.max(bannerIdx.value - 1, 0)
  startBannerTimer()
}
onMounted(startBannerTimer)
onUnmounted(stopBannerTimer)

// 5 个 BTC 生态卡片 (链上铭文 / Stamps / Nostr P2P / BRC-20 / mempool)
// 已迁移到 src/components/BtcEcosystemFeed.vue, 由主网钱包"生态" Tab 引用.
// 用户决策: 这些是钱包/生态属性内容, 不应在交易所首页 (DEX 模式).


// === 交易对 + 24h 行情 (演示数据) ===
// 改用 useTickersStore (单源) — 与 MarketsPage 共享同一份 BackendTicker[].
// 用户在 home 看到的 DEMO 价格 = 切到 markets 看到的 DEMO 价格 (同一秒抓的).
// store 内部 30s 轮询 + ref-count: 多页 mount 时只起一个 timer, 不重复请求.
//
// 用户 2026-05-09 要求: 行情页 / 首页币种源**完全一体**, 都读 coreTickers
// (白名单过滤, 只留 DEMO/BTC 这一核心交易对). 后端返的 PIZZA/SATX 历史 mock
// 不暴露给 UI. 详见 useTickersStore.coreTickers 注释.
const pairs = computed(() => tickersStore.coreTickers)
const pairsLoading = computed(() => tickersStore.loading)
const pairsError = computed(() => tickersStore.error)

// 搜索栏 DEMO 实时行情标签 (替代之前硬编码 'DEMO/BTC +0.92%')
const searchBarLabel = computed(() => {
  const tk = tickersStore.coreTickers[0]
  if (!tk) return 'DEMO/BTC'
  const chg = Number(tk.change_24h ?? 0)
  const sign = chg >= 0 ? '+' : ''
  return `DEMO/BTC ${sign}${chg.toFixed(2)}%`
})
const searchBarChgClass = computed(() => {
  const tk = tickersStore.coreTickers[0]
  return (Number(tk?.change_24h ?? 0)) >= 0 ? 'up' : 'down'
})

onMounted(() => {
  priceStore.start()
  tickersStore.start(30_000) // 内部 ref-count, 自动 fetch 一次 + 30s 轮询
})
onUnmounted(() => {
  tickersStore.stop()
})

// : keep-alive 生命周期 — 缓存中暂停轮询, 激活时恢复 (防后台空耗资源)
onDeactivated(() => { stopBannerTimer(); tickersStore.stop() })
onActivated(() => { startBannerTimer(); tickersStore.start(30_000) })

// === 交易所 (DEX 模式) 资产视图 — 严格只显示 DEMO L2 通道资产 ===
//
//  (2026-05-09):
//   "交易所...就是DEMO链的资产。主网钱包资产又不能在交易所用 显示干嘛。
//    他得充值到DEMO网才会显示 通过通道过来"
//
// 旧版错误地用 walletProfileStore.activeWalletTotalFiat (跨 BTC L1 + EVM + SOL +
// TRON + TON + Cosmos 等所有链汇总), 把无关的主网钱包资产算进交易所首页. 不正确.
//
// 正确语义:
//   - 交易所 = 演示链 — 用户必须先 通道充值
//             把 L1 资产送进通道, 才能在交易所交易/挂单/支付
//   - HomePage 仅显示 channelStore.assets (演示数据)
//     totalFiatValue / 持仓列表 / 24h 盈亏全部跟此源对齐
//   - 主网钱包资产 (BTC L1 / BRC-20 / EVM / SOL ...) 严格不进本页
//     用户切到 /wallet/btc (主网钱包模式) 才能看到, 那里跨链汇总
//
// assetScope ref 保留只是为了不破坏老代码读取 (锁定 'wallet'),
// 实际值不再影响交易所首页显示 (channelStore.totalFiatValue 直接读).
const channelStore = useChannelStore()
const floorStore = useInscriptionFloorStore()

// 2026-05-13 fix: 首页总资产估值 — 跟 AssetsPage / MePage 同源重算 (priceStore + floor 兜底),
// 不再直接读 channelStore.totalFiatValue (后端 fiatValue 经常返 0, 小众 BRC-20 几元法币丢失).
// 三处现在都走同一套 tokenCnyLocal 算法.
function homeTokenCny(symbol: string, amount: number, type: string): number {
  if (!symbol || !Number.isFinite(amount) || amount <= 0) return 0
  // 1) priceStore (CG 主流币法币价)
  const direct = priceStore.bySymbol(symbol)
  if (direct && direct.cny > 0) return amount * direct.cny
  // 2) 纯 BTC (type='btc') → 用 BTC 价. 注意: DEMO BRC-20 代币 (type='brc20') 不走这里,
  //    走 step 3 floor 价. 只有 L2 原生 gas (type='btc', symbol 含 BTC/DEMO) 才 1:1.
  if (type === 'btc') {
    const pBtc = priceStore.bySymbol('BTC')
    if (pBtc && pBtc.cny > 0) return amount * pBtc.cny
  }
  // 3) floor 兜底: 交易所 floor sats × BTC 价 / 1e8
  const floorSats = floorStore.getFloor(symbol)
  if (floorSats > 0) {
    const pBtc = priceStore.bySymbol('BTC')
    if (pBtc && pBtc.cny > 0) return amount * floorSats * pBtc.cny / 1e8
  }
  return 0
}

const totalAssetCny = computed<number>(() => {
  // 余额源已切到演示链账本 (channelStore.assets = 链上聪),
  // 不再依赖 DEX 通道存在性 (非托管: 有链上聪即可). 旧 channels 托管守卫会把
  // 示例余额误清为 0, 已删.
  let total = 0
  for (const a of channelStore.assets) {
    if (a.type === 'ordinals') continue
    const balance = a.type === 'btc' ? a.amountSat / 1e8 : a.amountSat
    if (balance <= 0) continue
    const v = homeTokenCny(a.symbol, balance, a.type) || a.fiatValue || 0
    total += v
  }
  return total
})
const totalAssetValue = computed<string>(() => {
  const cny = totalAssetCny.value
  if (cny <= 0) return '—'
  return fiat.fromCny(cny, { fractionDigits: 2 })
})

// === 24h 盈亏 — 仅 channelStore.assets, 不读跨链 walletProfileStore ===
//
// 算法: prev_i = cur_i / (1 + change_i / 100), pnl = Σ(cur_i - prev_i),
// pct = pnl / Σ prev_i × 100. 缺 24h 行情的资产 (小众 BRC-20) 当 0% 不影响其他.
// CNY 单位 (与 totalAssetCny 一致, 由 fiat.fromCny 显示时再转用户偏好货币).
const pnl24h = computed<{ value: number; pct: number }>(() => {
  let value = 0
  let prevTotal = 0
  for (const a of channelStore.assets) {
    const cur = a.fiatValue || 0
    if (cur <= 0) continue
    const p = priceStore.bySymbol(a.symbol)
    const ch = p?.change24h
    if (!Number.isFinite(ch) || ch === 0) {
      // 没行情 → 当 0% 变动, prev = cur, 不贡献 pnl 但参与 prevTotal 分母
      prevTotal += cur
      continue
    }
    const prev = cur / (1 + (ch as number) / 100)
    value += cur - prev
    prevTotal += prev
  }
  const pct = prevTotal > 0 ? (value / prevTotal) * 100 : 0
  return { value, pct }
})
const pnl24hValueDisplay = computed<string>(() => {
  const v = pnl24h.value.value
  if (!Number.isFinite(v) || Math.abs(v) < 0.01) return '— ' + selectedCurrency.value
  const sign = v > 0 ? '+' : ''
  return sign + fiat.fromCny(v, { fractionDigits: 2 })
})
const pnl24hPctDisplay = computed<string>(() => {
  const pct = pnl24h.value.pct
  if (!Number.isFinite(pct) || Math.abs(pct) < 0.01) return ''
  const sign = pct > 0 ? '+' : ''
  return ` (${sign}${pct.toFixed(2)}%)`
})
const pnl24hClass = computed<string>(() => {
  const v = pnl24h.value.value
  if (!Number.isFinite(v) || Math.abs(v) < 0.01) return ''
  return v > 0 ? 'pnl-pos' : 'pnl-neg'
})

// === Top Holdings — 仅 DEMO L2 通道资产, 按 fiatValue 降序 top 5 ===
//
// : 交易所首页只看通道里的资产 (通道充值过来的). 跨链 (EVM/SOL/TRON 等)
// native 持仓是主网钱包域, 切到 /wallet/btc 看. 这里严格 channelStore.assets 转行.
//
// 字段映射 → 模板 .th-row 期待:
//   chainId / chainName / chainColor — 全部固定 'dex-l2' / 'DEMO' / '#f7931a'
//   symbol / balance / fiatCny / change24h
const topHoldings = computed<Array<{
  chainId: string
  chainName: string
  chainColor: string
  symbol: string
  balance: number
  fiatCny: number
  change24h: number
}>>(() => {
  return channelStore.assets
    .filter(a => (a.fiatValue || 0) > 0)
    .map(a => {
      const balance = a.type === 'btc' ? a.amountSat / 1e8 : a.amountSat
      const p = priceStore.bySymbol(a.symbol)
      return {
        chainId: 'dex-l2',
        chainName: 'DEMO',
        chainColor: '#f7931a',
        symbol: displayTicker(a.symbol),  // DEMO 大小写规范
        balance,
        fiatCny: a.fiatValue || 0,
        change24h: p?.change24h ?? 0,
      }
    })
    .sort((a, b) => b.fiatCny - a.fiatCny)
    .slice(0, 5)
})

// 点击持仓行 → 跳到 DEMO L2 hub 详情 (Splicing-In/Out / 支付 / 收款 全部入口)
function onHoldingClick(_h: { chainId: string; symbol: string }) {
  router.push('/receive')
}

// Holding 余额格式化 — 大数千分位, 小数保 4 位有效位
function formatHoldingBalance(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0'
  if (n >= 1) return n.toLocaleString('en-US', { maximumFractionDigits: 4 })
  if (n >= 0.0001) return n.toFixed(4)
  return n.toPrecision(2)
}

// 独立副作用: 交易所首页数据源 = channelStore (DEMO L2 通道资产), 严格不含 L1.
async function refreshBalance() {
  const addr = walletStore.account?.address
  if (!addr) return
  try { await channelStore.loadAll() } catch { /* 静默, 让 hero 走 0 */ }
}
onMounted(refreshBalance)
watch(() => walletStore.account?.address, refreshBalance)
// Fix: auto-unlock 完成时 isConnected 从 false → true, 补拉余额 (跟 SendPage 同理)
watch(() => walletStore.isConnected, (now, prev) => {
  if (now && !prev) refreshBalance()
})

// === 两级 Tab (通用风格) ===

const homeFavStore = useFavoritesStore()

type PrimaryTab = 'fav' | 'spot' | 'rank'
const primaryTab = ref<PrimaryTab>('spot')
const spotSub = ref<'all' | 'main'>('all')
const rankSub = ref<'gainers' | 'losers' | 'volume'>('gainers')
const homeSortDir = ref<'' | 'asc' | 'desc'>('')

function setPrimaryTab(t: PrimaryTab) { primaryTab.value = t; homeSortDir.value = '' }
function isHomeFav(symbol: string) { return homeFavStore.isFavorite(symbol) }
function toggleHomeFav(symbol: string) { homeFavStore.toggle(symbol) }
function toggleHomeSort() {
  if (homeSortDir.value === '') homeSortDir.value = 'desc'
  else if (homeSortDir.value === 'desc') homeSortDir.value = 'asc'
  else homeSortDir.value = ''
}

// 分类标签 (mock): 主流/Meme 按 base_asset 分类
const MAIN_COINS = new Set(['BTC', 'DEMO', 'ORDI', 'SATS'])

// === 列表格式化 (通用风格) ===
function formatPrice(p: string | number): string {
  const n = Number(p) || 0
  if (n === 0) return '—'
  // 大数: 千分位 + 2 位小数; 小数: 保留有效位 (最多 8 位)
  if (n >= 1) return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })
  if (n >= 0.01) return n.toFixed(4)
  if (n >= 0.0001) return n.toFixed(6)
  return n.toFixed(8)
}
// v3.2 价格 ≈ 法币估值 (跟随用户偏好货币)
function formatPriceEst(p: string | number, quote: string): string {
  const n = Number(p) || 0
  if (n === 0) return '— ' + fiat.code.value
  // 先转成 BTC 量, 再依赖 useFiat 输出当前货币价格
  let btcAmount = 0
  if (quote === 'BTC') {
    btcAmount = n
  } else if (quote === 'USDT') {
    const btcUsd = priceStore.bySymbol('BTC')?.usd ?? 65000
    btcAmount = btcUsd > 0 ? n / btcUsd : 0
  } else {
    return '≈ ' + fiat.symbol.value + n.toFixed(2)
  }
  const digits = btcAmount * (priceStore.bySymbol('BTC')?.cny ?? 480000) >= 1 ? 2 : 4
  return '≈ ' + fiat.fromBtc(btcAmount, { fractionDigits: digits })
}
// 24h 量: 大数缩写 K/M/B
function formatVol(v: string | number): string {
  const n = Number(v) || 0
  if (n === 0) return '—'
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(2) + 'K'
  return n.toFixed(2)
}
function changeClass(c: string | number): 'up' | 'down' | 'flat' {
  const n = Number(c) || 0
  if (n > 0) return 'up'
  if (n < 0) return 'down'
  return 'flat'
}
function formatChange(c: string | number): string {
  const n = Number(c) || 0
  if (n === 0) return '0.00%'
  return (n > 0 ? '+' : '') + n.toFixed(2) + '%'
}

const displayedPairs = computed(() => {
  // 2026-05-09: 核心币种过滤已上提至 useTickersStore.coreTickers (DEMO only),
  // pairs 此处已是过滤后白名单. 这里只剩 tab/sort 二级处理.
  let list = pairs.value

  // 一级 Tab 筛选
  if (primaryTab.value === 'fav') {
    list = list.filter(p => isHomeFav(p.base_asset))
  } else if (primaryTab.value === 'spot') {
    // 二级筛选
    if (spotSub.value === 'main') list = list.filter(p => MAIN_COINS.has(p.base_asset))
  } else if (primaryTab.value === 'rank') {
    // 榜单自动按指标排序
    if (rankSub.value === 'gainers') list = [...list].sort((a, b) => (Number(b.change_24h) || 0) - (Number(a.change_24h) || 0))
    else if (rankSub.value === 'losers') list = [...list].sort((a, b) => (Number(a.change_24h) || 0) - (Number(b.change_24h) || 0))
    else if (rankSub.value === 'volume') list = [...list].sort((a, b) => (Number(b.volume_24h) || 0) - (Number(a.volume_24h) || 0))
  }

  // 手动排序覆盖
  if (homeSortDir.value) {
    list = [...list].sort((a, b) => {
      const ca = Number(a.change_24h) || 0
      const cb = Number(b.change_24h) || 0
      return homeSortDir.value === 'asc' ? ca - cb : cb - ca
    })
  }
  return list
})

// 交易所/主网 active 跟随路由 (全局 SSOT)
const route = useRoute()
const activeMode = computed<'dex' | 'mainnet'>(() =>
  route.path === '/wallet/btc' ? 'mainnet' : 'dex'
)
const showBalance = ref(true) // true: show balance, false: hide balance (privacy mode)
// 使用store中的币种选择
// v3.2: 改 computed 保证响应式 (原代码静态值在切换时不更新)
const selectedCurrency = computed(() => displayCurrencyStore.selectedCurrency)

// 交易所 / 主网切换 (双向独立点击, activeMode 由路由 computed 自动更新):
const goToDex = () => {
  if (activeMode.value === 'dex') return    // 已在首页, 无操作
  router.push('/')
}
const goToMainnet = () => {
  if (activeMode.value === 'mainnet') return // 已在主网, 无操作
  // : 顶部 tab 切模式应显式 gotoWallet (切 nav-mode + toast)
  gotoWallet(router, '/wallet/btc', { showToast: true })
}


// Handle avatar click
const onAvatarClick = () => {
  router.push('/profile/edit')
}

// Handle total asset label click
const onTotalAssetClick = () => {
  router.push('/assets')
}

// Handle eye icon click (privacy toggle)
const togglePrivacy = () => {
  showBalance.value = !showBalance.value
}

// Handle currency selector click
const onCurrencyClick = () => {
  try {
    // 使用命名路由而不是路径，更安全
    router.push({ name: 'display-currency' })
  } catch (error) {
    console.error('Navigation error:', error)
    // 如果导航失败，尝试使用路径方式
    try {
      router.push('/display/currency')
    } catch (fallbackError) {
      console.error('Fallback navigation also failed:', fallbackError)
      // 如果都失败，重定向到首页
      router.push('/')
    }
  }
}

// Coin icon URLs with multiple fallback sources
// 优先使用本地文件，CDN作为后备
const coinIconSources = {
  btc: [
    '/icon.svg',
    ''
  ],
  dex: [
    '/icon.svg',
    '',
    ''
  ],
  sats: [
    '/icon.svg',
    '',
    '',
    ''
  ],
  ordi: [
    '/icon.svg',
    '',
    '',
    ''
  ],
  rats: [
    '/icon.svg',
    '',
    '',
    ''
  ],
  mubi: [
    '',
    '',
    ''
  ],
  ordx: [
    '',
    '',
    ''
  ]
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
      btc: '₿',
      dex: '₿s',
      orid: 'D',
      ordi: 'O',
      sats: 'S',
      rats: 'R',
      mubi: 'M',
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

</script>

<style scoped>
/* CSS for home page (demo implementation) */
.scope-home_static_v5 {
  --bg: #f6f7f9;
  --soft: #eef0f3;
  --line: #e8ebef;
  --text: #1E2329;
  --sub: #707A8A;
  --green: #19C37D;
  --red: #f45b73;
  --blue: #F7931A;
}
:root.theme-dark .scope-home_static_v5 {
  --bg: #111114;
  --soft: #1c1c21;
  --line: #2a2a30;
  --text: #e8e8ec;
  --sub: #707A8A;
  --green: #19C37D;
  --red: #f45b73;
  --blue: #4d8eff;
}

.scope-home_static_v5 * {
  box-sizing: border-box;
}

.scope-home_static_v5 {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: transparent;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 0;
  color: var(--text);
}

.scope-home_static_v5 .phone {
  width: 100%;
  flex: 1;
  display: flex;
  flex-direction: column;
  background: var(--bg);
  overflow: hidden;
  position: relative;
}

.scope-home_static_v5 .phone .content {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.scope-home_static_v5 .phone .content > .list {
  flex: 1;
}

.scope-home_static_v5 .status {
  height: 28px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 8px 2px;
  font-size: var(--font-size-sm);
  font-weight: 700;
}


.scope-home_static_v5 .content {
  padding: 8px 8px 0;
}

.scope-home_static_v5 .top {
  display: grid;
  grid-template-columns: 1fr auto 1fr;  /* 左右对称，中间自适应 */
  align-items: center;
  gap: 4px;
}

.scope-home_static_v5 .avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  /* 中性灰底 + 品牌橙 stroke icon (从 橘黄渐变铺底 变到 中性风格) */
  background: var(--soft);
  color: var(--dex-orange);
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  justify-self: start;
  border: 1px solid var(--line);
  cursor: pointer;
  transition: transform 0.15s, background 0.15s;
}
.scope-home_static_v5 .avatar:hover { background: var(--line); }
.scope-home_static_v5 .avatar:active { transform: scale(0.92); }

.scope-home_static_v5 .mode {
  justify-self: center;
  background: var(--soft);
  border-radius: 999px;
  padding: 4px;
  display: flex;
  gap: 4px;
}

.scope-home_static_v5 .mode span {
  min-width: 52px;
  height: 24px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md);
  font-weight: 800;
  color: #7c8592;
}

.scope-home_static_v5 .mode .active {
  /* segmented control 样式 - 深色填充 + 白字 (取代橘黄渐变) */
  background: var(--text);
  color: var(--card);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

/* 钱包管理 pill (跟 BtcWalletPage hero 同款入口, 跳 /wallet/switch) */
.scope-home_static_v5 .wallet-mgmt-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 24px;
  padding: 0 9px 0 8px;
  margin-left: 6px;
  border: 1px solid var(--line);
  border-radius: 999px;
  /* outlined pill 样式 (中性轮廓 + 文字主色, 取代饱和橘黄渐变) */
  background: var(--card);
  color: var(--text);
  cursor: pointer;
  vertical-align: middle;
  transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease;
}
.scope-home_static_v5 .wallet-mgmt-pill:hover {
  background: var(--soft);
  border-color: var(--dex-orange);
  color: var(--dex-orange);
}
.scope-home_static_v5 .wallet-mgmt-pill:active {
  transform: translateY(1px) scale(0.96);
}

/* 演示-1: 资产作用域 pill (Account / Wallet / All Wallets), 中性灰风格 */
.scope-home_static_v5 .scope-pill {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 10px;
  margin-left: 6px;
  border: 1px solid var(--border, #2d3340);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  color: var(--sub, #9aa1ad);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  vertical-align: middle;
  letter-spacing: 0.2px;
  transition: background 0.15s ease, color 0.15s ease, transform 0.1s ease;
}
.scope-home_static_v5 .scope-pill:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text, #e6e9ef);
}
.scope-home_static_v5 .scope-pill:active {
  transform: scale(0.96);
}

.scope-home_static_v5 .search {
  margin-top: 12px;
  background: var(--soft);
  border-radius: 14px;
  height: 44px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #a0a7b3;
  cursor: pointer;
}

.scope-home_static_v5 .search .left {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--font-size-md);
  font-weight: 700;
}

.scope-home_static_v5 .overview {
  margin-top: 18px;
}

.scope-home_static_v5 .label {
  color: var(--sub);
  font-size: var(--font-size-md);
  margin-bottom: 6px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.scope-home_static_v5 .head-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.scope-home_static_v5 .head-row > div:first-child {
  padding-left: 8px;
}

.scope-home_static_v5 .value-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  min-width: 0; /* Enable text truncation in flex child */
}

.scope-home_static_v5 .value {
  font-size: var(--font-size-4xl); /* Increased from 24px to 28px */
  font-weight: 900;
  letter-spacing: -1.0px; /* Increased from -0.8px */
  line-height: 1.0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.scope-home_static_v5 .currency {
  font-size: var(--font-size-md); /* Reduced from 16px */
  font-weight: 800;
  padding-bottom: 2px;
  flex-shrink: 0; /* Prevent currency from shrinking */
  cursor: pointer;
  color: var(--blue);
  transition: opacity 0.2s;
}

.scope-home_static_v5 .currency:hover {
  opacity: 0.8;
}

.scope-home_static_v5 .daily {
  margin-top: 8px;
  font-size: var(--font-size-md);
  display: flex;
  gap: 8px;
  align-items: center;
}

.scope-home_static_v5 .daily .name {
  color: var(--sub);
}

.scope-home_static_v5 .daily .num {
  color: var(--sub, #9aa1ad);  /* 默认中性 (无数据 / 无变化) */
  font-weight: 800;
}
/* 演示-2: 24h P&L 颜色 — 上涨绿, 下跌红 (与 BtcWalletPage hero 一致) */
.scope-home_static_v5 .daily .num.pnl-pos {
  color: var(--green, #57c892);
}
.scope-home_static_v5 .daily .num.pnl-neg {
  color: var(--red, #ff5252);
}

.scope-home_static_v5 .trend {
  width: 124px;
  height: 66px;
}

.scope-home_static_v5 .trend svg {
  width: 100%;
  height: 100%;
}

.scope-home_static_v5 .quick {
  margin: 12px 14px 0;  /* 上边距12px，左右外边距14px (减小) */
  display: flex;
  gap: 10px;  /* 按钮间距减小 */
}

.scope-home_static_v5 .q {
  flex: 1;  /* 等宽 */
  height: 30px;  /* 高度减少至少一倍，宽度不变 */
  border-radius: 9999px;  /* 超大圆角，胶囊形 */
  background: #2F7D16;  /* 深绿色，偏稳重 */
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.15s ease;
  /* 无阴影，无描边，纯色填充 */
}

.scope-home_static_v5 .q:active {
  background: #246712;  /* 按下时颜色变深 */
  /* 无缩放 */
}

.scope-home_static_v5 .qtitle {
  font-size: 13px;  /* 减小字体大小以适应更小的高度 */
  font-weight: 700;  /* 中等偏粗，清晰但不过黑 */
  color: #fff;  /* 纯白 */
  white-space: nowrap;
  text-align: center;
}

/* 移除 .qicon 样式，因为图标元素已删除 */

/* === Banner Carousel === */
.scope-home_static_v5 .banner-carousel {
  margin: 10px 0 0 0;
  border-radius: 14px;
  overflow: hidden;
  position: relative;
}

.scope-home_static_v5 .banner-track {
  display: flex;
  transition: transform 0.45s cubic-bezier(0.4, 0, 0.2, 1);
  will-change: transform;
}

.scope-home_static_v5 .banner-slide {
  min-width: 100%;
  padding: 16px 18px 14px;
  display: flex;
  gap: 14px;
  align-items: center;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  user-select: none;
}

/* 微光扫过动画 */
.scope-home_static_v5 .banner-slide::after {
  content: '';
  position: absolute;
  top: 0; left: -60%;
  width: 40%; height: 100%;
  background: linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.35) 50%, transparent 60%);
  animation: bannerShimmer 4s ease-in-out infinite;
}
@keyframes bannerShimmer {
  0%, 100% { left: -60%; }
  50% { left: 120%; }
}

/* 3 套中性卡背景 + 以 left-border accent stripe 作为身份识别
 * 从三色饱和渐变 变为 中性风格中性卡, 避免全页一片橙黄
 * (原色: grad-1 金黄 / grad-2 橙 / grad-3 红橙 → 改为 accent stripe 色 + 白底) */
.scope-home_static_v5 .grad-1,
.scope-home_static_v5 .grad-2,
.scope-home_static_v5 .grad-3 {
  background: var(--card);
  border: 1px solid var(--line);
}
.scope-home_static_v5 .grad-1 { border-left: 3px solid #F7931A; } /* 金色 (品牌推广) */
.scope-home_static_v5 .grad-2 { border-left: 3px solid var(--dex-orange); } /* BTC 橙 (行情) */
.scope-home_static_v5 .grad-3 { border-left: 3px solid #19C37D; } /* () DeFi 改为涨绿, 归口三色 */

.scope-home_static_v5 .banner-icon {
  width: 48px; height: 48px;
  border-radius: 14px;
  /* 中性 icon 底 (从半透明白 变为跟随父卡体系) */
  background: var(--soft);
  color: var(--text);
  display: flex; align-items: center; justify-content: center;
  font-size: 24px;
  flex: none;
  animation: bannerIconPulse 3s ease-in-out infinite;
}
@keyframes bannerIconPulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.06); }
}

.scope-home_static_v5 .banner-slide .t1 {
  font-size: 11px;
  color: var(--sub);
  font-weight: 600;
  letter-spacing: 0.5px;
}

.scope-home_static_v5 .banner-slide .t2 {
  font-size: 14px;
  font-weight: 800;
  line-height: 1.45;
  margin-top: 3px;
  color: var(--text);
}

.scope-home_static_v5 .banner-dots {
  position: absolute;
  bottom: 6px; left: 50%;
  transform: translateX(-50%);
  display: flex; gap: 6px;
}
.scope-home_static_v5 .banner-dots span {
  width: 6px; height: 6px;
  border-radius: 50%;
  background: var(--line);
  transition: all 0.3s ease;
  cursor: pointer;
}
.scope-home_static_v5 .banner-dots span.active {
  width: 18px;
  border-radius: 3px;
  background: var(--dex-orange);
}



/* ═══════════════════════════════════════════════════════════════
   P2 通用风格 Top Holdings 卡片
   banner 和 market list 之间显示当前 scope 下的 top 5 native 持仓.
   每行: [icon] symbol/network + balance | fiat + sparkline + change%
   ═══════════════════════════════════════════════════════════════ */
.scope-home_static_v5 .top-holdings-card {
  margin-top: 14px;
  padding: 12px 14px 10px;
  background: var(--card, #fff);
  border: 1px solid var(--line);
  border-radius: 14px;
}
.scope-home_static_v5 .th-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.scope-home_static_v5 .th-head-left { display: flex; align-items: baseline; gap: 6px; }
.scope-home_static_v5 .th-title { font-size: 14px; font-weight: 700; color: var(--text); }
.scope-home_static_v5 .th-sub { font-size: 11px; color: var(--sub); }
.scope-home_static_v5 .th-more {
  font-size: 12px;
  color: var(--sub);
  cursor: pointer;
  user-select: none;
}
.scope-home_static_v5 .th-more:hover { color: var(--text); }

.scope-home_static_v5 .th-list { display: flex; flex-direction: column; }
.scope-home_static_v5 .th-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  transition: background 0.15s;
}
.scope-home_static_v5 .th-row:last-child { border-bottom: none; }
.scope-home_static_v5 .th-row:hover { background: var(--fill, rgba(0,0,0,0.02)); }
.scope-home_static_v5 .th-row:active { transform: scale(0.997); }

.scope-home_static_v5 .th-icon {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 800;
  color: #fff;
  text-shadow: 0 1px 1px rgba(0,0,0,0.25);
  flex-shrink: 0;
  position: relative;
  overflow: hidden;
}
.scope-home_static_v5 .th-icon img {
  position: absolute; inset: 0;
  width: 100%; height: 100%;
  object-fit: cover;
  z-index: 2;
}
.scope-home_static_v5 .th-icon-letter { position: relative; z-index: 1; }

.scope-home_static_v5 .th-mid { flex: 1; min-width: 0; }
.scope-home_static_v5 .th-name-row { display: flex; align-items: baseline; gap: 6px; }
.scope-home_static_v5 .th-sym { font-size: 14px; font-weight: 700; color: var(--text); }
.scope-home_static_v5 .th-net { font-size: 11px; color: var(--sub); }
.scope-home_static_v5 .th-bal {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
  font-family: 'SF Mono', Menlo, monospace;
}

.scope-home_static_v5 .th-right { text-align: right; flex-shrink: 0; }
.scope-home_static_v5 .th-fiat {
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
}
.scope-home_static_v5 .th-spark-row {
  display: flex;
  align-items: center;
  gap: 6px;
  justify-content: flex-end;
  margin-top: 3px;
}
.scope-home_static_v5 .th-spark { opacity: 0.85; }
.scope-home_static_v5 .th-chg {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 4px;
  border-radius: 4px;
  font-family: 'SF Mono', Menlo, monospace;
}
.scope-home_static_v5 .th-chg.up { color: var(--green, #16a34a); background: rgba(25, 195, 125, 0.1); }
.scope-home_static_v5 .th-chg.down { color: var(--red, #dc2626); background: rgba(244,91,115,0.1); }

.scope-home_static_v5 .market-head {
  margin-top: 18px;
  padding: 6px 4px 4px;
  border-bottom: 1px solid var(--line);
}

/* 一级 Tab */
.scope-home_static_v5 .mh-tabs {
  display: flex;
  align-items: center;
  gap: 22px;
  padding: 4px 0 10px;
}
.scope-home_static_v5 .mh-tabs span {
  font-size: 15px;
  color: var(--sub);
  font-weight: 600;
  cursor: pointer;
  position: relative;
  padding: 4px 0;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.2s;
}
.scope-home_static_v5 .mh-tabs .active {
  color: var(--text);
  font-weight: 900;
  font-size: 18px;
}
.scope-home_static_v5 .mh-tabs .active::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -6px;
  transform: translateX(-50%);
  width: 20px;
  height: 3px;
  border-radius: 2px;
  /* 主 tab active 下划线 从黄渐变改为比特币官方橙 (跟品牌色一致) */
  background: var(--dex-orange);
}
/* 二级 Sub-Tab */
.scope-home_static_v5 .mh-sub-tabs {
  display: flex;
  gap: 0;
  padding: 0 0 8px;
}
.scope-home_static_v5 .mh-sub-tabs span {
  font-size: 12px;
  color: var(--sub);
  font-weight: 600;
  cursor: pointer;
  padding: 4px 12px;
  border-radius: 999px;
  transition: all 0.2s;
  -webkit-tap-highlight-color: transparent;
}
.scope-home_static_v5 .mh-sub-tabs .active {
  /* 二级 sub-tab 从浅黄背棕字 改为 中性 pill 样式 (中性 chip + 主文字) */
  color: var(--text);
  background: var(--soft);
  font-weight: 700;
}
.scope-home_static_v5 .mh-cols {
  display: grid;
  grid-template-columns: 24px 1fr 90px 76px;
  gap: 8px;
  align-items: center;
  padding: 6px 4px;
  font-size: 11px;
  color: var(--sub);
}
.scope-home_static_v5 .mh-col { font-weight: 500; }
.scope-home_static_v5 .mh-pair { grid-column: 2; }
.scope-home_static_v5 .mh-price { text-align: right; }
.scope-home_static_v5 .mh-chg {
  text-align: right;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
}
.scope-home_static_v5 .sort-arrow { font-size: 10px; color: var(--sub); }
.scope-home_static_v5 .sort-arrow.asc,
.scope-home_static_v5 .sort-arrow.desc { color: var(--text); }

.scope-home_static_v5 .market-list {
  /* 修 (PWA 沉浸式 v7): flex:1 撑满到 TabBar 上方, 数据少时不再有大片米黄空白.
     之前现货页只有 1 行 (DEMO/BTC), 列表只占小高度, 下方 ~30% viewport 是
     .phone 容器米黄背景, 视觉上像"空白区". */
  flex: 1;
  min-height: 0;
  padding-bottom: 16px;
}
.scope-home_static_v5 .mk-empty {
  text-align: center;
  color: var(--sub);
  padding: 32px 0;
  font-size: 13px;
}
/* 修 (2026-05-10): 列表结束静态提示 — 替代原 shimmer 填充骨架.
   纯文字, 无动画, 表明 "已加载完毕", 不会被误认为加载中. */
.scope-home_static_v5 .mk-list-end {
  text-align: center;
  color: var(--sub);
  opacity: 0.55;
  padding: 20px 0 28px;
  font-size: 12px;
  letter-spacing: 0.5px;
  user-select: none;
}

/* : 行情骨架屏 */
.scope-home_static_v5 .mk-skeleton { padding: 4px 0; }
.scope-home_static_v5 .mk-sk-row {
  display: grid;
  grid-template-columns: 28px 1fr 90px;
  gap: 10px;
  align-items: center;
  padding: 12px 4px;
  border-bottom: 1px solid var(--line);
}
.scope-home_static_v5 .mk-sk-icon { display: flex; }
.scope-home_static_v5 .mk-sk-info { min-width: 0; }
.scope-home_static_v5 .mk-sk-right { text-align: right; }
.scope-home_static_v5 .mk-row {
  display: grid;
  grid-template-columns: 24px 1fr 90px 76px;
  gap: 8px;
  align-items: center;
  padding: 12px 4px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  border-bottom: 1px solid var(--line);
}
.scope-home_static_v5 .mk-row:active { background: var(--soft); }
.scope-home_static_v5 .mk-fav {
  font-size: 16px;
  color: var(--sub);
  opacity: 0.5;
  text-align: center;
  cursor: pointer;
}
.scope-home_static_v5 .mk-fav:active { transform: scale(0.85); }
.scope-home_static_v5 .mk-pair {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.scope-home_static_v5 .mk-icon {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  overflow: hidden;
  background: var(--soft);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.scope-home_static_v5 .mk-icon img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.scope-home_static_v5 .mk-info { min-width: 0; }
.scope-home_static_v5 .mk-name {
  font-size: 14px;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
}
.scope-home_static_v5 .mk-base { color: var(--text); }
.scope-home_static_v5 .mk-quote { color: var(--sub); font-weight: 500; font-size: 12px; }
.scope-home_static_v5 .mk-vol {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.scope-home_static_v5 .mk-price {
  text-align: right;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
}
.scope-home_static_v5 .mk-last {
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
  line-height: 1.2;
}
.scope-home_static_v5 .mk-quote-est {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
  font-family: -apple-system, BlinkMacSystemFont, sans-serif;
}
.scope-home_static_v5 .mk-chg {
  height: 32px;
  min-width: 76px;
  padding: 0 8px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 13px;
  color: #fff;
  font-feature-settings: "tnum"; /* 等宽数字 */
}
.scope-home_static_v5 .mk-chg.up   { background: var(--green); }
.scope-home_static_v5 .mk-chg.down { background: var(--red); }
.scope-home_static_v5 .mk-chg.flat { background: #c1c9d2; }

/* ======= 首页内容区调试背景高亮 ======= */
.scope-home_static_v5 .phone {
  background: var(--bg, #FFFAF2);
}
</style>
