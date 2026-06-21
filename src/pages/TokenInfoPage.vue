<template>
  <div class="scope-token_info_static_v1">
    <div class="phone">
      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" 
                 @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title" 
                 @click="onTitleClick">代币信息</div>
          </div>
          <div class="top-icons">
            <span class="share-icon" 
                  @click="shareTokenInfo">↗</span>
            <span class="star-icon" 
                  @click="toggleFavorite">★</span>
          </div>
        </div>

        <!-- 代币概览卡片 -->
        <div class="card overview" 
             @click="onCardClick('overview')">
          <div class="token-header" 
               @click="onTokenHeaderClick">
            <div class="token-icon">T</div>
            <div class="token-info">
              <div class="token-name">DEMO</div>
              <div class="token-symbol" 
                   @click.stop="onTokenSymbolClick">Bitcoin Satoshis · BTC 生态</div>
            </div>
            <div class="token-price" 
                 @click.stop="onTokenPriceClick">
              <div class="price" 
                   @click.stop="onPriceClick">{{ priceCny }}</div>
              <div :class="['change', changePositive ? 'positive' : 'negative']" 
                   @click.stop="onChangeClick">{{ change24h }}</div>
            </div>
          </div>
          
          <!-- 代币标签 -->
          <div class="token-tags" 
               @click="onTokenTagsClick">
            <span class="tag" 
                  @click.stop="onTagClick('tradable')">可交易</span>
            <span class="tag" 
                  @click.stop="onTagClick('mainnet')">主网资产</span>
            <span class="tag" 
                  @click.stop="onTagClick('btc')">BTC 生态</span>
          </div>
        </div>

        <!-- 价格图表区域 -->
        <div class="card chart" 
             @click="onCardClick('chart')">
          <div class="chart-header" 
               @click="onChartHeaderClick">
            <div class="chart-title">价格图表</div>
            <div class="chart-periods" 
                 @click="onChartPeriodsClick">
              <span class="period active" 
                    @click.stop="onPeriodClick('1D')">1D</span>
              <span class="period" 
                    @click.stop="onPeriodClick('1W')">1W</span>
              <span class="period" 
                    @click.stop="onPeriodClick('1M')">1M</span>
              <span class="period" 
                    @click.stop="onPeriodClick('1Y')">1Y</span>
            </div>
          </div>
          <div class="chart-area" 
               @click="onChartAreaClick">
            <!-- 简化的图表占位符 -->
            <div class="chart-placeholder" 
                 @click="onChartPlaceholderClick">
              📈 价格图表区域
            </div>
          </div>
          <div class="chart-stats" 
               @click="onChartStatsClick">
            <div class="stat" 
                 @click="onStatClick('high')">
              <div class="stat-label">24h 最高</div>
              <div class="stat-value">{{ high24h }}</div>
            </div>
            <div class="stat" 
                 @click="onStatClick('low')">
              <div class="stat-label">24h 最低</div>
              <div class="stat-value">{{ low24h }}</div>
            </div>
            <div class="stat" 
                 @click="onStatClick('volume')">
              <div class="stat-label">24h 交易量</div>
              <div class="stat-value">{{ volume24h }}</div>
            </div>
          </div>
        </div>

        <!-- 代币指标网格 -->
        <div class="card metrics" 
             @click="onCardClick('metrics')">
          <div class="card-title">代币指标</div>
          <div class="metrics-grid" 
               @click="onMetricsGridClick">
            <!-- 市值 -->
            <div class="metric" 
                 @click="onMetricClick('marketCap')">
              <div class="metric-label">{{ t('market.market_cap') }}</div>
              <div class="metric-value">—</div>
            </div>

            <!-- 流通供应 -->
            <div class="metric" 
                 @click="onMetricClick('circulating')">
              <div class="metric-label">流通供应</div>
              <div class="metric-value">—</div>
            </div>

            <!-- 总供应 -->
            <div class="metric" 
                 @click="onMetricClick('totalSupply')">
              <div class="metric-label">{{ t('brc20.max_supply') }}</div>
              <div class="metric-value">{{ totalSupplyText }}</div>
            </div>

            <!-- 持币地址 -->
            <div class="metric" 
                 @click="onMetricClick('holders')">
              <div class="metric-label">持币地址</div>
              <div class="metric-value">{{ holdersText }}</div>
            </div>
          </div>
        </div>

        <!-- 交易对列表 -->
        <div class="card pairs" 
             @click="onCardClick('pairs')">
          <div class="card-title">主要交易对</div>
          <div class="pairs-list" 
               @click="onPairsListClick">
            <!-- 真交易对列表 (从 api.listPairs 过滤同 base) -->
            <div
              v-for="p in relatedPairs"
              :key="p.symbol"
              class="pair"
              @click="onRelatedPairClick(p)">
              <div class="pair-left">
                <div class="pair-icons">
                  <span class="icon base">{{ (p.base_asset || '?').slice(0, 1) }}</span>
                  <span class="icon quote">{{ (p.quote_asset || '?').slice(0, 1) }}</span>
                </div>
                <div class="pair-info">
                  <div class="pair-name">{{ p.symbol }}</div>
                  <div class="pair-volume">24h 交易量: {{ p._volStr }}</div>
                </div>
              </div>
              <div class="pair-right">
                <div class="pair-price">{{ p._priceStr }}</div>
                <div class="pair-change" :class="p._chgPositive ? 'positive' : 'negative'">{{ p._chgStr }}</div>
              </div>
            </div>
            <div v-if="relatedPairs.length === 0" class="empty-pairs">—</div>
            <!-- 修 (2026-05-08): 删 v-if="false" 死代码 (2 条 DEMO/BTC 假交易对 +1.23% / -0.45% 假涨跌) -->
          </div>
        </div>

        <!-- 修 (2026-05-08): 删持币分布 v-if="false" 死代码 (3 条假分布 42%/68%/32%, 后端无 holder distribution 接口) -->

        <!-- 信息提示 -->
        <div class="info" 
             @click="onInfoClick">
          {{ infoText }}
        </div>
      </div>

      <!-- 底部按钮栏 -->
      <div class="bottom">
        <button class="btn light" 
                @click="viewMarkets">查看行情</button>
        <button class="btn primary" 
                @click="startTrade">开始交易</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { api } from '../api/backend'
import { useFiat } from '../utils/useFiat'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()

// 行情数据 — 从路由 token 名拉
// v3.3 价格纯数值 ref + computed 格式化, 跟随货币切换
const fiat = useFiat()
const tokenSymbol = String(route.params.symbol ?? route.query.symbol ?? 'DEMO')
const priceCnyRaw = ref(0)
const high24hRaw = ref(0)
const low24hRaw = ref(0)
const volume24h = ref('-')
const change24h = ref('-')
const changePositive = ref(true)
const priceCny = computed(() => priceCnyRaw.value > 0 ? fiat.fromCny(priceCnyRaw.value, { fractionDigits: 6 }) : '-')
const high24h = computed(() => high24hRaw.value > 0 ? fiat.fromCny(high24hRaw.value, { fractionDigits: 6 }) : '-')
const low24h = computed(() => low24hRaw.value > 0 ? fiat.fromCny(low24hRaw.value, { fractionDigits: 6 }) : '-')

const fmtVol = (v: number) => {
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`
  if (v >= 1e3) return `${(v / 1e3).toFixed(2)}K`
  return v.toFixed(2)
}

// 相关交易对 (同 base) — 真 api.listPairs 渲染
interface RelatedPair {
  symbol: string
  base_asset: string
  quote_asset: string
  _priceStr: string
  _volStr: string
  _chgStr: string
  _chgPositive: boolean
}
const relatedPairs = ref<RelatedPair[]>([])
// 后端目前没有 totalSupply / holders 接口, 占位.
const totalSupplyText = ref('—')
const holdersText = ref('—')
const lastUpdate = ref<Date | null>(null)
const infoText = computed(() => {
  if (!lastUpdate.value) return '数据加载中…'
  try {
    const t = lastUpdate.value.toLocaleString(undefined, { hour12: false })
    return `数据更新于 ${t}, 仅供参考, 实际交易请以实时数据为准。`
  } catch {
    return '数据已更新, 仅供参考。'
  }
})

const loadPrice = async () => {
  try {
    const pairs = await api.listPairs()
    const all: any[] = Array.isArray(pairs) ? pairs : ((pairs as any)?.pairs ?? [])
    const wanted = tokenSymbol.toUpperCase()
    const same = all.filter(x => String(x.base_asset ?? x.base ?? '').toUpperCase() === wanted)
    const p = same[0]
    if (!p) return
    const x = p as any
    const price = Number(x.last_price ?? x.price ?? 0)
    priceCnyRaw.value = price
    const high = Number(x.high_24h ?? x.high24h ?? 0)
    const low = Number(x.low_24h ?? x.low24h ?? 0)
    const vol = Number(x.volume_24h ?? x.volume24h ?? 0)
    const chg = Number(x.change_24h ?? x.change24h ?? 0)
    high24hRaw.value = high
    low24hRaw.value = low
    volume24h.value = vol > 0 ? `${fmtVol(vol)} ${tokenSymbol}` : '-'
    if (Number.isFinite(chg)) {
      changePositive.value = chg >= 0
      change24h.value = `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%`
    }
    // 相关 pair 列表
    relatedPairs.value = same.map((y: any): RelatedPair => {
      const px = Number(y.last_price ?? y.price ?? 0)
      const pv = Number(y.volume_24h ?? y.volume24h ?? 0)
      const pc = Number(y.change_24h ?? y.change24h ?? 0)
      return {
        symbol: y.symbol ?? `${y.base_asset}/${y.quote_asset}`,
        base_asset: y.base_asset ?? y.base ?? '',
        quote_asset: y.quote_asset ?? y.quote ?? '',
        _priceStr: px > 0 ? `${px} ${y.quote_asset ?? ''}`.trim() : '—',
        _volStr: pv > 0 ? `${fmtVol(pv)} ${y.base_asset ?? ''}`.trim() : '—',
        _chgStr: Number.isFinite(pc) ? `${pc >= 0 ? '+' : ''}${pc.toFixed(2)}%` : '—',
        _chgPositive: Number.isFinite(pc) ? pc >= 0 : true,
      }
    })
    lastUpdate.value = new Date()
  } catch { /* ignore */ }
}
onMounted(loadPrice)

function onRelatedPairClick(p: RelatedPair) {
  router.push({ path: '/trade', query: { pair: p.symbol } })
}

// 页面导航方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const shareTokenInfo = () => {
}

const toggleFavorite = () => {
}

const viewMarkets = () => {
  router.push('/markets')
}

const startTrade = () => {
  router.push('/trade')
}

// 状态栏交互

// 顶部标题栏交互

// 卡片通用交互

// 代币概览卡片交互

// 价格图表卡片交互

// 代币指标卡片交互

// 交易对卡片交互

// 持币分布卡片交互

// 信息提示交互

// 底部按钮交互

// noop handlers (auto-generated)
const onBarContainerClick = (_a: any) => {}
const onBarItemClick = (_a: any) => {}
const onBaseIconClick2 = () => {}
const onCardClick = (_a: any) => {}
const onChangeClick = () => {}
const onChartAreaClick = () => {}
const onChartHeaderClick = () => {}
const onChartPeriodsClick = () => {}
const onChartPlaceholderClick = () => {}
const onChartStatsClick = () => {}
const onDistributionBarsClick = () => {}
const onInfoClick = () => {}
const onMetricClick = (_a: any) => {}
const onMetricsGridClick = () => {}
const onPairChangeClick = (_a: any) => {}
const onPairClick = (_a: any) => {}
const onPairIconsClick = (_a: any) => {}
const onPairInfoClick = (_a: any) => {}
const onPairLeftClick = (_a: any) => {}
const onPairNameClick = (_a: any) => {}
const onPairPriceClick = (_a: any) => {}
const onPairRightAreaClick = (_a: any) => {}
const onPairVolumeClick = (_a: any) => {}
const onPairsListClick = () => {}
const onPeriodClick = (_a: any) => {}
const onPriceClick = () => {}
const onQuoteIconClick2 = () => {}
const onStatClick = (_a: any) => {}
const onTagClick = (_a: any) => {}
const onTitleClick = () => {}
const onTokenHeaderClick = () => {}
const onTokenPriceClick = () => {}
const onTokenSymbolClick = () => {}
const onTokenTagsClick = () => {}
</script>

<style scoped>
.scope-token_info_static_v1 {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --blue: #F7931A;
  --green: #19c37d;
  --red: #f45b73;
  --amber: #F7931A;
}

.scope-token_info_static_v1 * {
  box-sizing: border-box;
}

.scope-token_info_static_v1 {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-token_info_static_v1 .phone {
  width: 390px;
  min-height: 844px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

/* 状态栏 */
.scope-token_info_static_v1 .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

.scope-token_info_static_v1 .status .time-status,
.scope-token_info_static_v1 .status .signal-status {
  cursor: pointer;
  transition: all 0.2s;
  padding: 4px 8px;
  border-radius: 8px;
}

.scope-token_info_static_v1 .status .time-status:hover,
.scope-token_info_static_v1 .status .signal-status:hover {
  background: rgba(0, 0, 0, 0.05);
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .content {
  padding: 10px 16px 104px;
}

/* 顶部标题栏 */
.scope-token_info_static_v1 .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-token_info_static_v1 .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-token_info_static_v1 .back {
  font-size: var(--font-size-4xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
}

.scope-token_info_static_v1 .back:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .title {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  letter-spacing: -0.5px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .title:hover {
  color: var(--blue);
}

.scope-token_info_static_v1 .top-icons {
  display: flex;
  gap: 14px;
  font-size: var(--font-size-2xl);
  color: #333;
}

.scope-token_info_static_v1 .share-icon,
.scope-token_info_static_v1 .star-icon {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .share-icon:hover,
.scope-token_info_static_v1 .star-icon:hover {
  background: var(--line);
  transform: translateY(-2px);
}

/* 卡片 */
.scope-token_info_static_v1 .card {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px 18px 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .card:hover {
  border-color: var(--blue);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.08);
  transform: translateY(-4px);
}

.scope-token_info_static_v1 .card-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  margin-bottom: 10px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .card-title:hover {
  color: var(--blue);
}

/* 代币概览卡片 */
.scope-token_info_static_v1 .overview .token-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .overview .token-header:hover {
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .token-icon {
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-3xl);
  font-weight: 900;
  color: #fff;
  flex: none;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .token-icon:hover {
  transform: scale(1.1);
  box-shadow: 0 8px 24px rgba(255, 140, 0, 0.3);
}

.scope-token_info_static_v1 .token-info {
  flex: 1;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .token-info:hover {
  transform: translateX(4px);
}

.scope-token_info_static_v1 .token-name {
  font-size: var(--font-size-2xl);
  font-weight: 900;
  line-height: 1.15;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .token-name:hover {
  color: var(--blue);
}

.scope-token_info_static_v1 .token-symbol {
  margin-top: 4px;
  font-size: var(--font-size-md);
  color: var(--sub);
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .token-symbol:hover {
  color: var(--blue);
}

.scope-token_info_static_v1 .token-price {
  text-align: right;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .token-price:hover {
  transform: translateX(4px);
}

.scope-token_info_static_v1 .price {
  font-size: var(--font-size-2xl);
  font-weight: 900;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .price:hover {
  color: var(--blue);
}

.scope-token_info_static_v1 .change {
  margin-top: 4px;
  font-size: var(--font-size-md);
  font-weight: 800;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .change:hover {
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .change.positive {
  color: var(--green);
}

.scope-token_info_static_v1 .change.negative {
  color: var(--red);
}

.scope-token_info_static_v1 .token-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .token-tags:hover {
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .tag {
  min-height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-sm);
  font-weight: 800;
  color: #596270;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .tag:hover {
  background: var(--line);
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

/* 价格图表卡片 */
.scope-token_info_static_v1 .chart .chart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .chart .chart-header:hover {
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .chart-periods {
  display: flex;
  gap: 10px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .chart-periods:hover {
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .period {
  min-height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-sm);
  font-weight: 800;
  color: #596270;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .period:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .period.active {
  background: #111;
  color: #fff;
}

.scope-token_info_static_v1 .period.active:hover {
  background: #333;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.scope-token_info_static_v1 .chart-area {
  height: 160px;
  border-radius: 18px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .chart-area:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .chart-placeholder {
  font-size: var(--font-size-xl);
  color: #7f8895;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .chart-placeholder:hover {
  color: var(--blue);
  transform: scale(1.05);
}

.scope-token_info_static_v1 .chart-stats {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .chart-stats:hover {
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .stat {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .stat:hover {
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .stat-label {
  font-size: var(--font-size-sm);
  color: var(--sub);
  margin-bottom: 6px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .stat-label:hover {
  color: var(--blue);
}

.scope-token_info_static_v1 .stat-value {
  font-size: var(--font-size-md);
  font-weight: 800;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .stat-value:hover {
  color: var(--blue);
}

/* 代币指标网格 */
.scope-token_info_static_v1 .metrics-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .metrics-grid:hover {
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .metric {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .metric:hover {
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .metric-label {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 6px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .metric-label:hover {
  color: var(--blue);
}

.scope-token_info_static_v1 .metric-value {
  font-size: var(--font-size-lg);
  font-weight: 800;
  line-height: 1.45;
  word-break: break-word;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .metric-value:hover {
  color: var(--blue);
}

/* 交易对列表 */
.scope-token_info_static_v1 .pairs-list {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .pairs-list:hover {
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .pair {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  border-top: 1px solid #F5F5F5;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .pair:first-child {
  border-top: none;
}

.scope-token_info_static_v1 .pair:hover {
  background: #fafbfd;
  transform: translateY(-2px);
  border-radius: 12px;
  padding: 12px;
  margin: 0 -12px;
}

.scope-token_info_static_v1 .pair-left {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .pair-left:hover {
  transform: translateX(4px);
}

.scope-token_info_static_v1 .pair-icons {
  position: relative;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .pair-icons:hover {
  transform: scale(1.1);
}

.scope-token_info_static_v1 .pair-icons .icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md);
  font-weight: 900;
  position: absolute;
  top: 0;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .pair-icons .icon:hover {
  background: var(--line);
  transform: scale(1.1);
}

.scope-token_info_static_v1 .pair-icons .icon.base {
  left: 0;
  z-index: 2;
}

.scope-token_info_static_v1 .pair-icons .icon.quote {
  left: 18px;
  z-index: 1;
}

.scope-token_info_static_v1 .pair-info {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .pair-info:hover {
  transform: translateX(4px);
}

.scope-token_info_static_v1 .pair-name {
  font-size: var(--font-size-xl);
  font-weight: 800;
  line-height: 1.15;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .pair-name:hover {
  color: var(--blue);
}

.scope-token_info_static_v1 .pair-volume {
  margin-top: 4px;
  font-size: var(--font-size-sm);
  color: var(--sub);
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .pair-volume:hover {
  color: var(--blue);
}

.scope-token_info_static_v1 .pair-right {
  text-align: right;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .pair-right:hover {
  transform: translateX(4px);
}

.scope-token_info_static_v1 .pair-price {
  font-size: var(--font-size-lg);
  font-weight: 800;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .pair-price:hover {
  color: var(--blue);
}

.scope-token_info_static_v1 .pair-change {
  margin-top: 4px;
  font-size: var(--font-size-sm);
  font-weight: 800;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .pair-change:hover {
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .pair-change.positive {
  color: var(--green);
}

.scope-token_info_static_v1 .pair-change.negative {
  color: var(--red);
}

/* 持币分布卡片 */
.scope-token_info_static_v1 .distribution-bars {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .distribution-bars:hover {
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .bar-item {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .bar-item:last-child {
  margin-bottom: 0;
}

.scope-token_info_static_v1 .bar-item:hover {
  transform: translateY(-2px);
}

.scope-token_info_static_v1 .bar-label {
  width: 80px;
  font-size: var(--font-size-md);
  color: var(--sub);
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .bar-label:hover {
  color: var(--blue);
}

.scope-token_info_static_v1 .bar-container {
  flex: 1;
  height: 20px;
  border-radius: 10px;
  background: var(--soft);
  overflow: hidden;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .bar-container:hover {
  background: var(--line);
  transform: scale(1.02);
}

.scope-token_info_static_v1 .bar-fill {
  height: 100%;
  background: var(--orange); /* () 橙→蓝双色 → 单色橙 */
  border-radius: 10px;
  transition: width 0.3s ease;
}

.scope-token_info_static_v1 .bar-value {
  width: 40px;
  font-size: var(--font-size-md);
  font-weight: 800;
  text-align: right;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-token_info_static_v1 .bar-value:hover {
  color: var(--blue);
}

/* 信息提示 */
.scope-token_info_static_v1 .info {
  margin-top: 18px;
  background: #fff;
  border: 1px dashed #dbe2ec;
  border-radius: 18px;
  padding: 14px 16px;
  color: #5e6774;
  font-size: var(--font-size-md);
  line-height: 1.65;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .info:hover {
  background: var(--soft);
  border-color: var(--line);
  transform: translateY(-2px);
}

/* 底部按钮栏 */
.scope-token_info_static_v1 .bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 82px;
  background: #fff;
  border-top: 1px solid var(--line);
  display: grid;
  grid-template-columns: 120px 1fr;
  align-items: center;
  gap: 12px;
  padding: 0 16px;
}

.scope-token_info_static_v1 .btn {
  height: 52px;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-xl);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-token_info_static_v1 .btn:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);
}

.scope-token_info_static_v1 .btn.light {
  background: var(--soft);
  color: #333;
}

.scope-token_info_static_v1 .btn.light:hover {
  background: var(--line);
}

.scope-token_info_static_v1 .btn.primary {
  background: var(--blue);
  color: #fff;
}

.scope-token_info_static_v1 .btn.primary:hover {
  background: #C76E0A;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.12);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .scope-token_info_static_v1 .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-token_info_static_v1 .content {
    padding: 10px 14px 100px;
  }
  
  .scope-token_info_static_v1 .topbar .title {
    font-size: var(--font-size-3xl);
  }
  
  .scope-token_info_static_v1 .token-name {
    font-size: var(--font-size-2xl);
  }
  
  .scope-token_info_static_v1 .price {
    font-size: var(--font-size-2xl);
  }
  
  .scope-token_info_static_v1 .chart-area {
    height: 140px;
  }
  
  .scope-token_info_static_v1 .card-title {
    font-size: var(--font-size-lg);
  }
  
  .scope-token_info_static_v1 .pair-name {
    font-size: var(--font-size-lg);
  }
  
  .scope-token_info_static_v1 .pair-price {
    font-size: var(--font-size-lg);
  }
  
  .scope-token_info_static_v1 .bar-label {
    width: 70px;
    font-size: var(--font-size-sm);
  }
  
  .scope-token_info_static_v1 .info {
    font-size: var(--font-size-md);
  }
  
  .scope-token_info_static_v1 .btn {
    height: 48px;
    font-size: var(--font-size-lg);
  }
  
  .scope-token_info_static_v1 .bottom {
    grid-template-columns: 110px 1fr;
  }
}
</style>
