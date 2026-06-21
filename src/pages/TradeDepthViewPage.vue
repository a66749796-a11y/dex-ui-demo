<template>
  <div class="trade-depth-view">
    <!-- 安全区域 -->
    <div class="safe-top"></div>

    <!-- ===== 顶部 Header ===== -->
    <div class="header">
      <div class="header-row">
        <button class="btn-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
        <div class="pair-block">
          <span class="pair-name">{{ symbol }}</span>
          <span class="pair-tag">{{ t('home.tab.spot') }}</span>
        </div>
        <div class="header-actions">
          <button class="icon-btn fav-btn" :class="{ active: isFavorited }" @click="toggleFavorite">{{ isFavorited ? '★' : '☆' }}</button>
        </div>
      </div>
      <div class="price-row" @click="copyPrice">
        <span :class="['price-main', priceDirection, priceFlash && `flash-${priceFlash}`]">{{ latestPrice }}</span>
        <span :class="['price-change', priceDirection]">{{ priceChangeText }}</span>
        <span class="copy-hint" v-if="showCopyHint">{{ t('common.copied') }}</span>
      </div>
      <div class="price-sub-row">
        <span class="price-fiat">≈ {{ fiat.symbol.value }}{{ fiatPrice }}</span>
        <span class="price-mark">{{ t('depth.price_mark') }} {{ latestPrice }}</span>
        <span class="price-tags">{{ t('depth.tag_main') }} | {{ t('depth.tag_layer1') }}</span>
      </div>
    </div>

    <!-- ===== 一级 Tab ===== -->
    <div class="primary-tabs">
      <div v-for="t in primaryTabs" :key="t.id"
           :class="['ptab', { active: activePTab === t.id }]"
           @click="switchTab(t.id)">
        {{ t.label }}
      </div>
    </div>

    <!-- ===== 公告横幅 ===== -->
    <div class="announce-banner" v-if="showAnnounceBanner">
      <span>{{ t('depth.announce_new_pair') }}</span>
      <button class="ann-close" @click="showAnnounceBanner = false">×</button>
    </div>

    <!-- ===== 可滚动内容主体 ===== -->
    <div class="scroll-body" ref="scrollRef">

      <!-- ===== 行情 Tab (v-show 保留 DOM, 避免 K 线图重建) ===== -->
      <div v-show="activePTab === 'market'">
      <!-- 24H 数据行 -->
      <div class="stats-row">
        <div class="stat-item">
          <span class="stat-label">{{ t('trade_depth.high_24h') }}</span>
          <span class="stat-val">{{ stats24h.high }}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">{{ t('trade_depth.low_24h') }}</span>
          <span class="stat-val">{{ stats24h.low }}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">{{ t('depth.stat_24h_vol', { ticker }) }}</span>
          <span class="stat-val">{{ stats24h.vol }}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">{{ t('depth.stat_24h_amount', { fiat: fiat.code.value }) }}</span>
          <span class="stat-val">{{ stats24h.amount }}</span>
        </div>
      </div>

      <!-- 24H 涨跌区间进度条 (P0: 当前价位于 24h 高低之间的位置) -->
      <div class="range-bar" v-if="stats24h.high !== '—' && stats24h.low !== '—'">
        <div class="range-bar-track">
          <div class="range-bar-fill" :style="{ left: rangePosition + '%' }"></div>
        </div>
        <div class="range-bar-labels">
          <span class="range-low">{{ stats24h.low }}</span>
          <span class="range-mid">{{ t('depth.range_now') }} {{ latestPrice }}</span>
          <span class="range-high">{{ stats24h.high }}</span>
        </div>
      </div>

      <!-- K线周期切换 (紧凑参考主流交易所) -->
      <div class="period-row">
        <div class="period-list">
          <span v-for="p in periods" :key="p"
                :class="['period-item', { active: activePeriod === p }]"
                @click="activePeriod = p">{{ p }}</span>
        </div>
        <div class="period-actions">
          <span class="period-countdown" :title="t('depth.period_remain_title', { p: activePeriod })">⏱ {{ countdownText }}</span>
          <span class="pa-btn" @click="showIndicatorPanel = !showIndicatorPanel" :title="t('depth.aria_indicator')">≡</span>
          <span class="pa-btn" @click="enterFullscreen" :title="t('depth.aria_fullscreen')">⛶</span>
        </div>
      </div>

      <!-- 指标选择面板 -->
      <div class="indicator-panel" v-if="showIndicatorPanel">
        <div class="ind-group">
          <span class="ind-title">{{ t('depth.indicator_main') }}</span>
          <div class="ind-chips">
            <span v-for="ind in mainIndicators" :key="ind"
                  :class="['ind-chip', { active: activeMainInd === ind }]"
                  @click="activeMainInd = ind">{{ ind === 'OFF' ? t('depth.ind_off') : ind }}</span>
          </div>
        </div>
        <div class="ind-group">
          <span class="ind-title">{{ t('depth.indicator_sub') }}</span>
          <div class="ind-chips">
            <span v-for="ind in subIndicators" :key="ind"
                  :class="['ind-chip', { active: activeSubInd === ind }]"
                  @click="activeSubInd = ind">{{ ind === 'OFF' ? t('depth.ind_off') : ind }}</span>
          </div>
        </div>
      </div>

      <!-- ===== K线主图 (klinecharts 引擎, ) ===== -->
      <!-- @touchstart.stop / @touchmove.stop: 阻止冒泡到 scroll-body, 让 klinecharts 独占手势 (缩放/左右滑) -->
      <!-- @dblclick: P0 双击重置缩放 (通用) -->
      <div class="chart-main" @touchstart.stop @touchmove.stop @dblclick="resetZoom">
        <div ref="klineContainerRef" class="kline-container">
          <!-- 图上下单浮层 (通用风格: 长按 K 线某点 → 该价位水平线 + 左右买卖胶囊 + 数量输入) -->
          <div
            v-if="hoverPrice !== null"
            class="chart-hover-line"
            :style="{ top: hoverY + 'px' }">
            <button class="hover-btn sell" @click.stop="quickPlace('sell')">
              <span class="hb-label">{{ t('depth.heat_sell') }}</span>
              <span class="hb-price">{{ hoverPrice.toFixed(4) }}</span>
            </button>
            <div class="hover-line">
              <input v-model="hoverQty" class="hb-qty-input" :placeholder="t('common.amount')" @click.stop />
            </div>
            <button class="hover-btn buy" @click.stop="quickPlace('buy')">
              <span class="hb-label">{{ t('depth.heat_buy') }}</span>
              <span class="hb-price">{{ hoverPrice.toFixed(4) }}</span>
            </button>
          </div>
        </div>
        <!-- 我的挂单列表 (通用风格: 持续显示在图表下方, 点 × 撤销) -->
        <div class="chart-orders-bar" v-if="chartOrders.length">
          <div
            v-for="o in chartOrders"
            :key="o.id"
            :class="['co-item', o.side]">
            <span class="co-side">{{ o.side === 'buy' ? t('depth.heat_buy') : t('depth.heat_sell') }}</span>
            <span class="co-price">{{ o.price.toFixed(4) }}</span>
            <span class="co-qty">×{{ o.qty }}</span>
            <button class="co-cancel" @click.stop="cancelChartOrder(o.id)">×</button>
          </div>
        </div>
      </div>

      <!-- ===== 二级 Tab ===== -->
      <div class="secondary-tabs">
        <div v-for="t in secondaryTabs" :key="t.id"
             :class="['stab', { active: activeSTab === t.id }]"
             @click="switchSTab(t.id)">
          {{ t.label }}
        </div>
      </div>

      <!-- ===== 订单簿 (左右镜像对称：同一行左买右卖) ===== -->
      <div class="orderbook-wrap">


        <!-- 订单表 -->
        <template v-if="activeSTab === 'orderbook'">
          <div class="ob-header">
            <span class="ob-col">{{ t('common.amount') }}</span>
            <span class="ob-col">{{ t('common.price') }}</span>
            <span class="ob-col-vert"></span>
            <span class="ob-col">{{ t('common.price') }}</span>
            <span class="ob-col">{{ t('common.amount') }}</span>
          </div>

          <!-- 合并行：每一行同时展示左买右卖 -->
          <div class="ob-rows">
            <div v-for="(row, i) in mergedOrderbook" :key="i" class="ob-row"
                 @click="selectRow(row)">
              <!-- 买盘深度条 (从中轴向左) -->
              <div class="ob-bar buy-bar" :style="{ width: row.bidDepth + '%' }"></div>
              <!-- 卖盘深度条 (从中轴向右) -->
              <div class="ob-bar sell-bar" :style="{ width: row.askDepth + '%' }"></div>

              <!-- 左侧：买盘 -->
              <span class="ob-buy-qty">{{ formatQuantity(row.bidQty) }}</span>
              <span class="ob-buy-price">{{ formatPrice(row.bidPrice) }}</span>

              <!-- 中轴 -->
              <span class="ob-axis"></span>

              <!-- 右侧：卖盘 -->
              <span class="ob-sell-price">{{ formatPrice(row.askPrice) }}</span>
              <span class="ob-sell-qty">{{ formatQuantity(row.askQty) }}</span>
            </div>
          </div>

          <!-- 底部紧凑价格参考 -->
          <div class="ob-foot">
            <span class="ob-foot-price green">{{ midPrice }}</span>
            <span :class="['ob-foot-change', priceDirection]">{{ priceChangeText }}</span>
            <span class="ob-foot-spread">{{ t('depth.spread_label') }} {{ spreadValue }}</span>
          </div>
        </template>

        <!-- 最新成交 -->
        <template v-if="activeSTab === 'trades'">
          <div class="trade-header">
            <span class="th-col">{{ t('depth.col_time') }}</span>
            <span class="th-col th-price">{{ t('depth.col_price_btc') }}</span>
            <span class="th-col th-qty">{{ t('depth.col_qty_ticker', { ticker }) }}</span>
            <span class="th-col th-total">{{ t('depth.col_total_btc') }}</span>
          </div>
          <div class="ob-rows">
            <div v-for="trade in trades" :key="trade.id" class="tr-row">
              <span class="td-time">{{ trade.time }}</span>
              <span :class="['td-price', trade.side]">{{ trade.price }}</span>
              <span class="td-qty">{{ trade.quantity }}</span>
              <span class="td-total">{{ trade.total }}</span>
            </div>
          </div>
        </template>
      </div>
      </div>

      <!-- ===== 概况 Tab (通用 铭文详情 ) ===== -->
      <div v-show="activePTab === 'overview'">
        <div class="overview-panel">
          <!-- 简介: 按 ticker + deploy 数据动态生成 -->
          <div class="info-section">
            <div class="info-title">{{ t('depth.coin_brief') }}</div>
            <div class="info-text">{{ overviewIntro }}</div>
          </div>

          <!-- 部署信息 9 项 (通用 铭文详情, 全接 brc20Deploy 数据) -->
          <div class="info-section">
            <div class="info-title">{{ t('depth.deploy_info') }}</div>
            <div class="info-grid">
              <div class="info-item"><span class="info-label">{{ t('depth.field_protocol') }}</span><span class="info-val">{{ overviewInfo.protocol }}</span></div>
              <div class="info-item"><span class="info-label">{{ t('depth.field_deploy_time') }}</span><span class="info-val">{{ overviewInfo.deployTime }}</span></div>
              <div class="info-item"><span class="info-label">{{ t('depth.field_max_supply') }}</span><span class="info-val">{{ overviewInfo.maxSupply }}</span></div>
              <div class="info-item"><span class="info-label">{{ t('depth.field_minted') }}</span><span class="info-val">{{ overviewInfo.minted }}</span></div>
              <div class="info-item"><span class="info-label">{{ t('depth.field_limit_mint') }}</span><span class="info-val">{{ overviewInfo.limitMint }}</span></div>
              <div class="info-item">
                <span class="info-label">{{ t('depth.field_deploy_block') }}</span>
                <span :class="['info-val', overviewInfo.deployHeight !== '—' ? 'link' : '']"
                      @click="overviewInfo.deployHeight !== '—' && openExplorer('block', String(overviewInfo.deployHeight))">
                  {{ overviewInfo.deployHeight }}
                </span>
              </div>
              <div class="info-item full-row">
                <span class="info-label">{{ t('depth.field_deploy_inscr') }}</span>
                <span :class="['info-val mono', overviewInfo.deployIns !== '—' ? 'link' : '']"
                      :title="overviewInfo.deployIns"
                      @click="overviewInfo.deployIns !== '—' && openExplorer('inscription', overviewInfo.deployIns)">
                  {{ shortInscriptionId(overviewInfo.deployIns) }}
                </span>
              </div>
              <div class="info-item full-row">
                <span class="info-label">{{ t('depth.field_deployer') }}</span>
                <span :class="['info-val mono', overviewInfo.deployer !== '—' ? 'link' : '']"
                      :title="overviewInfo.deployer"
                      @click="overviewInfo.deployer !== '—' && openExplorer('address', overviewInfo.deployer)">
                  {{ shortenAddress(overviewInfo.deployer) }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ t('depth.field_website') }}</span>
                <a class="info-val link" href="https://example.invalid" target="_blank" rel="noopener noreferrer">example.invalid →</a>
              </div>
            </div>
          </div>

          <!-- 状态卡 (完成 → banner; 未完成 → Mint CTA + 进度条) -->
          <div class="info-section" v-if="overviewInfo.completed && overviewInfo.completedTime">
            <div class="completed-banner">{{ t('depth.completed_banner', { time: overviewInfo.completedTime }) }}</div>
          </div>
          <div class="info-section" v-else-if="mintProgress && !mintProgress.completed">
            <div class="mint-cta">
              <div class="mint-cta-head">
                <span class="mint-cta-title">{{ t('depth.minting_title') }}</span>
                <span class="mint-cta-pct">{{ mintProgress.pct.toFixed(2) }}%</span>
              </div>
              <div class="mint-cta-bar">
                <div class="mint-cta-bar-fill" :style="{ width: mintProgress.pct + '%' }"></div>
              </div>
              <button class="mint-cta-btn" @click="router.push('/inscription/mint?ticker=' + ticker)">
                {{ t('depth.mint_now', { t: ticker }) }}
              </button>
            </div>
          </div>

          <!-- 动态标签 (协议 + 完成状态 + 持有人规模) -->
          <div class="info-section">
            <div class="info-title">{{ t('depth.tags_title') }}</div>
            <div class="tag-row">
              <span v-for="tag in dynamicTags" :key="tag" class="tag-chip">{{ tag }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- ===== 数据 Tab (通用 铭文深度板: Top 100 持有人 + 活动流 + Mint 进度) ===== -->
      <div v-show="activePTab === 'data'">
        <div class="data-panel">
          <!-- 市场数据 (brc20MarketStat + brc20Deploy 数据, 后端未启用则显 mock 占位) -->
          <div class="data-section">
            <div class="data-title">{{ t('depth.market_data') }}</div>
            <div class="data-grid">
              <div class="data-item"><span class="data-label">{{ t('depth.field_mcap') }}</span><span class="data-val">{{ marketCap }}</span></div>
              <div class="data-item"><span class="data-label">{{ t('depth.field_fdv') }}</span><span class="data-val">{{ fdv }}</span></div>
              <div class="data-item"><span class="data-label">{{ t('depth.field_circ_pct') }}</span><span class="data-val">{{ circulationPct }}</span></div>
              <div class="data-item"><span class="data-label">{{ t('depth.field_holders') }}</span><span class="data-val">{{ holdersCount.toLocaleString() }}</span></div>
            </div>
          </div>

          <!-- 24H 数据 (从 klineData + stats24h 真算, 替代原 mock) -->
          <div class="data-section">
            <div class="data-title">{{ t('depth.h24_data') }}</div>
            <div class="data-grid">
              <div class="data-item"><span class="data-label">{{ t('depth.field_h24_vol') }}</span><span class="data-val">{{ stats24h.vol }} {{ ticker }}</span></div>
              <div class="data-item"><span class="data-label">{{ t('depth.field_h24_amount') }}</span><span class="data-val">{{ fiat.symbol.value }}{{ stats24h.amount }}</span></div>
              <div class="data-item"><span class="data-label">{{ t('depth.field_h24_high') }}</span><span class="data-val green">{{ stats24h.high }}</span></div>
              <div class="data-item"><span class="data-label">{{ t('depth.field_h24_low') }}</span><span class="data-val red">{{ stats24h.low }}</span></div>
              <div class="data-item"><span class="data-label">{{ t('depth.field_h24_change') }}</span><span :class="['data-val', priceDirection]">{{ priceChangeText }}</span></div>
              <div class="data-item"><span class="data-label">{{ t('depth.field_h24_amplitude') }}</span><span class="data-val">{{ amplitude }}</span></div>
            </div>
          </div>

          <!-- Mint 进度 (P2: 仅未完成铭文显示, 完成的铭文自动跳过) -->
          <div class="data-section" v-if="mintProgress && !mintProgress.completed">
            <div class="data-title">{{ t('depth.mint_progress') }}</div>
            <div class="mint-bar">
              <div class="mint-bar-fill" :style="{ width: mintProgress.pct + '%' }">
                <span class="mint-bar-pct">{{ mintProgress.pct.toFixed(2) }}%</span>
              </div>
            </div>
            <div class="mint-detail">
              <span>{{ t('depth.mint_minted') }} <b>{{ mintProgress.minted.toLocaleString() }}</b></span>
              <span>{{ t('depth.mint_remaining') }} <b>{{ mintProgress.remaining.toLocaleString() }}</b></span>
              <span>{{ t('depth.mint_total') }} <b>{{ mintProgress.max.toLocaleString() }}</b></span>
            </div>
          </div>

          <!-- Top 100 持有人 (P0: 用户明确要求 - 实时链上地址前 100, 大额闪红) -->
          <div class="data-section">
            <HoldersTop100Panel :ticker="ticker" :refresh-ms="30000" />
          </div>

          <!-- 最近活动流 (P1: 通用 实时活动 - Mint/Transfer/Sale 筛选) -->
          <div class="data-section">
            <ActivityFeedPanel :ticker="ticker" :max-supply="deployInfo?.max_supply" :refresh-ms="15000" />
          </div>

          <!-- 资金流向 (2026-05-14: 从 trades.value 真聚合 - buy/sell 比例).
               后端 trade 没显式 side, 用价格相对 mid 推断 (loadTrades 已写 side).
               trades 空 → flow=0/0 → 隐藏条形, 显示 '—'. -->
          <div class="data-section">
            <div class="data-title">{{ t('depth.fund_flow_24h') }}</div>
            <div class="flow-bar" v-if="fundFlow.total > 0">
              <div class="flow-in" :style="{ width: fundFlow.inPct + '%' }"></div>
            </div>
            <div class="flow-labels" v-if="fundFlow.total > 0">
              <span class="green">{{ t('depth.flow_in_pct', { p: fundFlow.inPct }) }}</span>
              <span class="red">{{ t('depth.flow_out_pct', { p: fundFlow.outPct }) }}</span>
            </div>
            <div class="flow-labels" v-else>
              <span>—</span>
            </div>
            <div class="data-hint">{{ t('depth.flow_hint') }}</div>
          </div>
        </div>
      </div>

      <!-- 底部留白 -->
      <div class="scroll-bottom-spacer"></div>
    </div>

    <!-- ===== 固定底部操作区 (通用: 买入/卖出双色按钮 + 快捷入口) ===== -->
    <div class="bottom-bar">
      <div class="bb-actions">
        <button class="bb-btn buy" @click="router.push({ path: '/trade', query: { pair: symbol, side: 'buy' } })">{{ t('depth.btn_buy') }}</button>
        <button class="bb-btn sell" @click="router.push({ path: '/trade', query: { pair: symbol, side: 'sell' } })">{{ t('depth.btn_sell') }}</button>
      </div>
      <div class="quick-entries">
        <span class="quick-icon" @click="showAlertSheet = true">{{ t('depth.quick_alert') }}</span>
      </div>
    </div>
    <div class="safe-bottom"></div>

    <!-- 价格预警 BottomSheet -->
    <div v-if="showAlertSheet" class="alert-overlay" @click.self="showAlertSheet = false">
      <div class="alert-sheet">
        <div class="alert-header">
          <span class="alert-title">{{ t('depth.alert_title_with_pair', { pair: symbol }) }}</span>
          <span class="alert-close" @click="showAlertSheet = false">✕</span>
        </div>
        <div class="alert-form">
          <div class="af-row">
            <label>{{ t('depth.alert_target') }}</label>
            <input v-model="alertPrice" type="text" :placeholder="t('depth.alert_target_ph')" />
          </div>
          <div class="af-row">
            <label>{{ t('depth.alert_condition') }}</label>
            <div class="af-dir">
              <button :class="{ active: alertDir === 'above' }" @click="alertDir = 'above'">{{ t('depth.alert_above') }}</button>
              <button :class="{ active: alertDir === 'below' }" @click="alertDir = 'below'">{{ t('depth.alert_below') }}</button>
            </div>
          </div>
          <button class="af-submit" @click="submitAlert">{{ t('depth.alert_submit') }}</button>
        </div>
        <div class="alert-list" v-if="myAlerts.length > 0">
          <div class="al-title">{{ t('depth.alert_set_title') }}</div>
          <div class="al-item" v-for="a in myAlerts" :key="a.id">
            <span :class="a.direction === 'above' ? 'green' : 'red'">
              {{ a.direction === 'above' ? '↑' : '↓' }} {{ a.targetPrice }}
            </span>
            <span class="al-status">{{ a.triggered ? t('depth.alert_status_triggered') : a.enabled ? t('depth.alert_status_active') : t('depth.alert_status_paused') }}</span>
            <span class="al-del" @click="alertStore.removeAlert(a.id)">✕</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick, onActivated, onDeactivated } from 'vue'
import { useRouter } from 'vue-router'
import { haptic } from '@/utils/haptic'
import { safeBack } from '@/utils/navigation'
import { usePriceAlertStore } from '@/stores/usePriceAlertStore'
import { useOpenOrdersStore } from '@/stores/useOpenOrdersStore'
import { init, dispose, type Chart, type KLineData, LineType, CandleType, TooltipShowRule, TooltipShowType, YAxisPosition, ActionType } from 'klinecharts'
import { api, isBackendEnabled, type BackendKline, type BRC20MarketStat, type BRC20DeployInfo } from '@/api/backend'
import { useFiat } from '@/utils/useFiat'
import { fmtTime } from '@/utils/intlDate'
import HoldersTop100Panel from '@/components/HoldersTop100Panel.vue'
import ActivityFeedPanel from '@/components/ActivityFeedPanel.vue'
import { useWalletStore } from '@/stores/useWalletStore'
import { usePriceStore } from '@/stores/usePriceStore'
import { txExplorerUrl, addressExplorerUrl, blockExplorerUrl } from '@/utils/explorerUrl'

const router = useRouter()
const walletStore = useWalletStore()
const priceStore = usePriceStore()

// 状态
const activePTab = ref('market')
const activeSTab = ref('orderbook')
const activePeriod = ref('1D')

const showMoreMenu = ref(false)
const showAnnounceBanner = ref(false)

// === 指标面板 ===
const showIndicatorPanel = ref(false)
// '关闭' 重命为 'OFF' enum, 模板里提供 i18n 显示转换
const mainIndicators = ['MA', 'EMA', 'BOLL', 'SAR', 'OFF']
const subIndicators = ['VOL', 'MACD', 'RSI', 'KDJ', 'OBV', 'OFF']
const activeMainInd = ref('MA')
const activeSubInd = ref('VOL')

// === 收藏 ===
const isFavorited = ref(false)
const toggleFavorite = () => { isFavorited.value = !isFavorited.value; haptic.tap() }

// === 价格显示 (默认空态, 由 K 线汇总 / WS 推送 / 后端拉取真填) ===
// 删硬编码 0.2891 / +0.51% / 2.08 假数据 — 数据加载前显示 '—', 加载后覆盖.
const latestPrice = ref('—')
const priceDirection = ref<'green' | 'red'>('green')
const priceChangeText = ref('—')
const fiatPrice = ref('—')
const showCopyHint = ref(false)
function copyPrice() {
  navigator.clipboard?.writeText(latestPrice.value)
  showCopyHint.value = true
  haptic.tap()
  setTimeout(() => { showCopyHint.value = false }, 1200)
}

// === 24H 统计 (从 klineData 计算) ===
const stats24h = computed(() => {
  const arr = klineData.value
  if (!arr.length) return { high: '—', low: '—', vol: '—', amount: '—' }
  // 2026-05-14: backend kline.volume 是 base 资产 raw 单位. 这里同 toKLineData 折算,
  // 否则 24H 量级显示 "100M" 实际只是 1 DEMO.
  const scale = Math.pow(10, baseDecimalsForPair(symbol.value))
  let high = -Infinity, low = Infinity, vol = 0
  for (const k of arr) {
    const h = parseFloat(k.high), l = parseFloat(k.low), v = (parseFloat(k.volume) || 0) / scale
    if (h > high) high = h
    if (l < low) low = l
    vol += v
  }
  const last = parseFloat(arr[arr.length - 1].close)
  // 接 BTC/CNY 兑率 (CoinGecko 30s 轮询); 未拉到 fallback 710_000 (≈¥710K/BTC).
  // 老代码硬编码 50000 (¥5万/BTC) 严重偏离真实价格 (BTC 主网约 ¥710K), 计算量值会差 14 倍.
  const btcCny = priceStore.bySymbol('BTC')?.cny || 710_000
  const amountCny = vol * last * btcCny
  // 动态精度: 价格越小, 小数位越多 (避免 0.00000058 显示为 0.0000)
  const fmtPrice = (v: number) => {
    if (!isFinite(v) || v <= 0) return '—'
    if (v < 0.0001) return v.toFixed(8)
    if (v < 0.01) return v.toFixed(6)
    if (v < 1) return v.toFixed(4)
    return v.toFixed(2)
  }
  latestPrice.value = fmtPrice(last)
  const first = parseFloat(arr[0].open)
  const pct = first > 0 ? ((last - first) / first * 100) : 0
  priceChangeText.value = (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%'
  priceDirection.value = pct >= 0 ? 'green' : 'red'
  fiatPrice.value = (last * btcCny).toFixed(2)
  return {
    high: fmtPrice(high),
    low: fmtPrice(low),
    vol: vol > 1e6 ? (vol / 1e6).toFixed(2) + 'M' : vol > 1e3 ? (vol / 1e3).toFixed(1) + 'K' : vol.toFixed(0),
    amount: amountCny > 1e8 ? (amountCny / 1e8).toFixed(2) + t('depth.unit_yi') : amountCny > 1e4 ? (amountCny / 1e4).toFixed(0) + t('depth.unit_wan') : amountCny.toFixed(0),
  }
})

// === 交易面板增强 ===
const inlineOrderType = ref('limit')
function stepPrice(delta: number) {
  const cur = parseFloat(orderPrice.value) || 0
  orderPrice.value = Math.max(0, cur + delta).toFixed(4)
}

// === 图上下单 (通用: 触碰 K 线某价 → 浮现两侧买卖胶囊) ===
const hoverPrice = ref<number | null>(null)
const hoverY = ref(0)
let hoverHideTimer: ReturnType<typeof setTimeout> | null = null

// klinecharts crosshair 事件回调: 长按触发, 拿到 paneId='candle_pane' 的当前 y 坐标 + 价格
function onCrosshairChange(data: any) {
  // crosshair 退出 (光标消失) → data 可能是 {} 或 paneId 缺失, 这时不强制隐藏 (保留浮层)
  if (!data || !data.paneId) return
  if (data.paneId !== 'candle_pane') return
  const v = data?.kLineData?.close // 触碰处当根 K 线收盘价 (吸附行为)
  // 真实跟随手指的价格: 用 y 像素 → 价格转换更精确
  const yPx: number | undefined = data?.y
  if (klineChart && typeof yPx === 'number') {
    try {
      const pt = (klineChart as any).convertFromPixel?.([{ y: yPx }], { paneId: 'candle_pane' })
      const p0 = Array.isArray(pt) ? pt[0] : pt
      const realPrice = (p0 && typeof p0.value === 'number') ? p0.value : undefined
      if (typeof realPrice === 'number' && realPrice > 0) {
        hoverPrice.value = realPrice
        hoverY.value = yPx
      } else if (typeof v === 'number') {
        hoverPrice.value = v
        hoverY.value = yPx
      }
    } catch {
      if (typeof v === 'number') { hoverPrice.value = v; hoverY.value = yPx }
    }
  } else if (typeof v === 'number' && typeof yPx === 'number') {
    hoverPrice.value = v
    hoverY.value = yPx
  }
  // 自动隐藏: 5 秒不动则收起浮层
  if (hoverHideTimer) clearTimeout(hoverHideTimer)
  hoverHideTimer = setTimeout(() => { hoverPrice.value = null }, 5000)
  haptic.tap()
}

// === 图上挂单 (通用风格: 不跳页, 与 TradePage 委托列表共享 store) ===
const openOrdersStore = useOpenOrdersStore()
// 仅显示当前交易对的挂单
const chartOrders = computed(() => openOrdersStore.findByPair(symbol.value))
// 默认 100 是合理的快速下单"数量预填", 让用户点 buy/sell 不空; 不算假数据.
const hoverQty = ref('100')

async function quickPlace(side: 'buy' | 'sell') {
  if (hoverPrice.value === null) return
  haptic.notify()
  const price = hoverPrice.value
  const qty = Math.max(1, Math.floor(parseFloat(hoverQty.value) || 100))

  // 在 chart 上画一条挂单标记线 (priceLine overlay)
  let overlayId: string | null = null
  if (klineChart) {
    try {
      overlayId = (klineChart as any).createOverlay({
        name: 'priceLine',
        points: [{ value: price }],
        lock: true, // 不允许误拖
        styles: {
          line: {
            color: side === 'buy' ? '#19C37D' : '#F45B73',
            size: 1.5,
            style: 'solid',
          },
        },
      }) as string
    } catch (err) { console.warn('[ChartOrder] createOverlay failed:', err) }
  }

  // 后端走 api.placeOrder, 失败也保留 UI 标记 (mock 演示)
  if (isBackendEnabled()) {
    try {
      await api.placeOrder({
        symbol: symbol.value,
        side,
        type: 'limit',
        price: price.toFixed(4),
        amount: qty.toString(),
      } as any)
    } catch (e) { console.warn('[ChartOrder] placeOrder failed:', e) }
  }

  // 同时写入共享 store, TradePage 委托列表会自动看到
  openOrdersStore.add({ pair: symbol.value, side, price, qty, overlayId })
  hoverPrice.value = null
}

// 撤销挂单 (移除 overlay + store 条目)
function cancelChartOrder(id: string) {
  const o = openOrdersStore.remove(id)
  if (o && klineChart && o.overlayId) {
    try { (klineChart as any).removeOverlay(o.overlayId) } catch {}
  }
  haptic.tap()
}

// === klinecharts 引擎 ===
const klineContainerRef = ref<HTMLDivElement | null>(null)
let klineChart: Chart | null = null
// K 线数据: 接 api.getKlines, 失败/无后端 → 空数组 (UI 显空 K 线占位).
// 删除原 generateMockKlines (500 根 GBM 随机假 K 线) 防止用户看到无后端时的合成假行情.
const klineData = ref<BackendKline[]>([])

function periodMs(p: string): number {
  switch (p) {
    case '1m': return 60_000; case '3m': return 3 * 60_000
    case '5m': return 5 * 60_000; case '15m': return 15 * 60_000
    case '30m': return 30 * 60_000; case '1H': return 60 * 60_000
    case '2H': return 2 * 60 * 60_000; case '4H': return 4 * 60 * 60_000
    case '6H': return 6 * 60 * 60_000; case '12H': return 12 * 60 * 60_000
    case '1D': return 24 * 60 * 60_000; case '3D': return 3 * 24 * 60 * 60_000
    case '1W': return 7 * 24 * 60 * 60_000; case '1M': return 30 * 24 * 60 * 60_000
    default: return 60_000
  }
}
function toKLineData(arr: BackendKline[], p: string): KLineData[] {
  const step = periodMs(p)
  const now = Date.now()
  // 2026-05-14 fix: backend kline volume 是 base 资产 raw 单位 (raw sat). DEMO(8 dec) pair
  // 一根成交 1 DEMO 后端会返 100000000 → 渲染条形图夸大. 这里同步折算 display 单位.
  const scale = Math.pow(10, baseDecimalsForPair(symbol.value))
  return arr
    .map((k, i) => ({
      timestamp: k.time && k.time > 0 ? k.time : now - (arr.length - 1 - i) * step,
      open: parseFloat(k.open) || 0, high: parseFloat(k.high) || 0,
      low: parseFloat(k.low) || 0, close: parseFloat(k.close) || 0,
      volume: (parseFloat(k.volume) || 0) / scale,
    }))
    .filter(k => isFinite(k.open) && isFinite(k.close) && k.close > 0)
}

function initKlineChart() {
  if (!klineContainerRef.value || klineChart) return
  try {
  const c = init(klineContainerRef.value, {
    styles: {
      grid: {
        horizontal: { color: 'rgba(255,255,255,0.04)', size: 1, style: LineType.Dashed, dashedValue: [3, 3] },
        vertical: { color: 'rgba(255,255,255,0.04)', size: 1, style: LineType.Dashed, dashedValue: [3, 3] },
      },
      candle: {
        type: CandleType.CandleSolid,
        bar: {
          upColor: '#19C37D', downColor: '#F45B73',
          upBorderColor: '#19C37D', downBorderColor: '#F45B73',
          upWickColor: '#19C37D', downWickColor: '#F45B73',
          noChangeColor: '#888',
          noChangeBorderColor: '#888',
          noChangeWickColor: '#888',
        },
        priceMark: {
          show: true,
          high: { show: true, color: 'rgba(255,255,255,0.45)', textSize: 10 },
          low: { show: true, color: 'rgba(255,255,255,0.45)', textSize: 10 },
          last: {
            show: true,
            upColor: '#19C37D', downColor: '#F45B73', noChangeColor: '#888',
            line: { show: true, style: LineType.Dashed, dashedValue: [4, 4], size: 1 },
            text: { show: true, size: 11, paddingLeft: 4, paddingRight: 4, paddingTop: 2, paddingBottom: 2, borderRadius: 2 },
          },
        },
        tooltip: {
          showRule: TooltipShowRule.Always,
          showType: TooltipShowType.Standard,
          text: { size: 11, color: 'rgba(255,255,255,0.65)', marginLeft: 4, marginTop: 4, marginRight: 4, marginBottom: 0 },
        },
      },
      indicator: {
        tooltip: {
          showRule: TooltipShowRule.Always,
          showType: TooltipShowType.Standard,
          text: { size: 10, marginTop: 4, marginLeft: 4, marginRight: 4, marginBottom: 0 },
        },
      },
      crosshair: {
        show: true,
        horizontal: {
          show: true,
          line: { show: true, style: LineType.Dashed, dashedValue: [4, 2], size: 1, color: 'rgba(255,255,255,0.25)' },
          text: { show: true, color: '#111', borderColor: 'transparent', backgroundColor: '#F7931A', size: 11, borderRadius: 2, paddingLeft: 4, paddingRight: 4, paddingTop: 2, paddingBottom: 2 },
        },
        vertical: {
          show: true,
          line: { show: true, style: LineType.Dashed, dashedValue: [4, 2], size: 1, color: 'rgba(255,255,255,0.25)' },
          text: { show: true, color: '#111', borderColor: 'transparent', backgroundColor: '#F7931A', size: 11, borderRadius: 2, paddingLeft: 4, paddingRight: 4, paddingTop: 2, paddingBottom: 2 },
        },
      },
      xAxis: {
        show: true,
        axisLine: { color: 'rgba(255, 255, 255, 0.08)' },
        tickLine: { color: 'rgba(255, 255, 255, 0.08)' },
        tickText: { color: 'rgba(255,255,255,0.35)', size: 10 },
      },
      yAxis: {
        show: true,
        position: YAxisPosition.Right,
        axisLine: { color: 'rgba(255, 255, 255, 0.08)' },
        tickLine: { color: 'rgba(255, 255, 255, 0.08)' },
        tickText: { color: 'rgba(255,255,255,0.35)', size: 10 },
      },
      separator: {
        size: 1,
        color: 'rgba(255, 255, 255, 0.08)',
        activeBackgroundColor: 'rgba(255, 255, 255, 0.08)',
      },
    },
  })
  if (!c) return
  klineChart = c
  // 蜡烛宽度 + 右侧留白 (通用 紧凑视觉)
  try {
    ;(klineChart as any).setBarSpace?.(8)
    ;(klineChart as any).setOffsetRightDistance?.(40)
  } catch {}
  // 缩放范围: 最小 2px (极度缩小看全局趋势) ↔ 最大 50px (放大看细节), 
  try {
    ;(klineChart as any).setMinBarSpace?.(2)
    ;(klineChart as any).setMaxBarSpace?.(50)
  } catch {}
  // 左滑加载更多历史 (通用: 滑到最左自动拉取更早数据)
  try {
    klineChart.loadMore((timestamp: number | null) => {
      loadMoreHistory(timestamp)
    })
  } catch (e) { console.warn('[KLine] loadMore register fail:', e) }
  // MA(5,10,30,60) - 通用风格鲜艳配色
  try {
    klineChart.createIndicator({
      name: 'MA',
      calcParams: [5, 10, 30, 60],
      styles: {
        lines: [
          { color: '#FF9F43', size: 1 },
          { color: '#FF66C4', size: 1 },
          { color: '#3FB1FF', size: 1 },
          { color: '#9D5BFF', size: 1 },
        ],
      },
    } as any, false, { id: 'candle_pane' })
  } catch (e) { console.warn('[KLine] MA indicator fail:', e) }
  // VOL(5,10,20)
  try {
    klineChart.createIndicator({
      name: 'VOL',
      calcParams: [5, 10, 20],
    } as any)
  } catch (e) { console.warn('[KLine] VOL indicator fail:', e) }
  // 订阅光标变化 → 触发图上下单浮层
  try { klineChart.subscribeAction(ActionType.OnCrosshairChange, onCrosshairChange) } catch {}
  applyKlineData()
  } catch (e) { console.warn('[KLine] initKlineChart fail:', e) }
}

function applyKlineData() {
  if (!klineChart) return
  try {
    klineChart.applyNewData(toKLineData(klineData.value, activePeriod.value))
  } catch (e) { console.warn('[KLine] applyNewData fail:', e) }
  // 数据 apply 后强制 resize, 让 chart 适配当前容器尺寸
  // (路由 transition 期间容器尺寸可能是 0, init 之后再算正确尺寸)
  try { (klineChart as any).resize?.() } catch {}
}

// 左滑到底时加载更多历史 (: 到达左边界自动追加更早 K 线)
let loadMoreLock = false
async function loadMoreHistory(timestamp: number | null) {
  if (loadMoreLock || !klineChart) return
  loadMoreLock = true
  try {
    // 后端优先: 拿 timestamp 之前的 200 根
    if (isBackendEnabled() && timestamp) {
      try {
        const r = await api.getKlines(symbol.value, activePeriod.value, 200, timestamp)
        if (r.klines?.length) {
          klineChart.applyMoreData(toKLineData(r.klines, activePeriod.value), true)
          loadMoreLock = false
          return
        }
      } catch {}
    }
    // 后端无更早数据 → 不再生成假 K 线 (原 generateMockKlines 已删).
    // klinecharts 自带 "no more data" 提示, 让用户知道已到边界.
  } catch (e) {
    console.warn('[KLine] loadMoreHistory fail:', e)
  }
  loadMoreLock = false
}

let klineReqId = 0
async function loadKlineData() {
  if (isBackendEnabled()) {
    const myId = ++klineReqId
    const mySymbol = symbol.value
    const myPeriod = activePeriod.value
    try {
      const r = await api.getKlines(mySymbol, myPeriod, 200)
      // : 切 pair 或 period 后, 旧请求的响应丢弃
      if (myId !== klineReqId || mySymbol !== symbol.value || myPeriod !== activePeriod.value) return
      // 校验数据有效性: 至少要有一个 close > 0, 否则保留 mock (避免后端空数据覆盖)
      const valid = r.klines && r.klines.length && r.klines.some(k => parseFloat(k.close) > 0)
      if (valid) klineData.value = r.klines
    } catch (e) { console.warn('[KLine] getKlines fail:', e) }
  }
  applyKlineData()
}

function setMainIndicator(ind: string) {
  if (!klineChart) return
  const overlays = ['MA', 'EMA', 'BOLL', 'SAR']
  if (ind === 'OFF') {
    overlays.forEach(n => { try { klineChart!.removeIndicator('candle_pane', n) } catch {} })
    activeMainInd.value = 'OFF'
    return
  }
  overlays.forEach(n => { try { klineChart!.removeIndicator('candle_pane', n) } catch {} })
  try { klineChart.createIndicator(ind, false, { id: 'candle_pane' }) } catch (e) { console.warn('[KLine] main ind fail:', e) }
  activeMainInd.value = ind
}

function setSubIndicator(ind: string) {
  if (!klineChart) return
  const subs = ['VOL', 'MACD', 'RSI', 'KDJ', 'OBV']
  if (ind === 'OFF') {
    subs.forEach(n => { try { klineChart!.removeIndicator(n) } catch {} })
    activeSubInd.value = 'OFF'
    return
  }
  subs.forEach(n => { try { klineChart!.removeIndicator(n) } catch {} })
  try { klineChart.createIndicator(ind) } catch (e) { console.warn('[KLine] sub ind fail:', e) }
  activeSubInd.value = ind
}

// === K 线倒计时 (P0 #2: 本根剩余时间) ===
const countdownText = ref('--:--')
let countdownTimer: ReturnType<typeof setInterval> | null = null
function updateCountdown() {
  // 3D / 1W / 1M 不与 epoch 对齐, 跳过倒计时
  if (['3D', '1W', '1M'].includes(activePeriod.value)) {
    countdownText.value = '—'
    return
  }
  const ms = periodMs(activePeriod.value)
  const remaining = ms - (Date.now() % ms)
  const totalSec = Math.floor(remaining / 1000)
  if (totalSec >= 3600) {
    const h = Math.floor(totalSec / 3600)
    const m = Math.floor((totalSec % 3600) / 60)
    const s = totalSec % 60
    countdownText.value = `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  } else {
    const m = Math.floor(totalSec / 60)
    const s = totalSec % 60
    countdownText.value = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }
}

// === 双击重置缩放 (P0 #3) ===
function resetZoom() {
  if (!klineChart) return
  try {
    ;(klineChart as any).setBarSpace?.(8)
    ;(klineChart as any).scrollToRealTime?.()
    haptic.tap()
  } catch (e) { console.warn('[KLine] resetZoom fail:', e) }
}

// === 24h 涨跌区间位置 (P0 #4: 当前价位于 24h 高低之间的占比) ===
const rangePosition = computed(() => {
  if (stats24h.value.high === '—' || stats24h.value.low === '—') return 50
  const high = parseFloat(stats24h.value.high)
  const low = parseFloat(stats24h.value.low)
  const last = parseFloat(latestPrice.value)
  if (!isFinite(high) || !isFinite(low) || high <= low || !isFinite(last)) return 50
  const pct = ((last - low) / (high - low)) * 100
  return Math.max(0, Math.min(100, pct))
})

// === 价格跳动闪烁 (P0 #5: 价变动时 涨绿/跌红 闪一下) ===
const priceFlash = ref<'up' | 'down' | ''>('')
let flashTimer: ReturnType<typeof setTimeout> | null = null
let lastPriceForFlash = 0
watch(latestPrice, (newVal) => {
  const newNum = parseFloat(newVal)
  if (!isFinite(newNum)) return
  if (lastPriceForFlash > 0 && newNum !== lastPriceForFlash) {
    priceFlash.value = newNum > lastPriceForFlash ? 'up' : 'down'
    if (flashTimer) clearTimeout(flashTimer)
    flashTimer = setTimeout(() => { priceFlash.value = '' }, 500)
  }
  lastPriceForFlash = newNum
})

// === 横屏全屏 ===
function enterFullscreen() {
  const el = document.documentElement
  if (el.requestFullscreen) el.requestFullscreen()
  try { (screen.orientation as any).lock?.('landscape') } catch {}
  haptic.tap()
}

// 价格预警
const alertStore = usePriceAlertStore()
const showAlertSheet = ref(false)
const alertPrice = ref('')
const alertDir = ref<'above' | 'below'>('above')

const tradeSide = ref('buy')
// 默认空字符串, 让 input placeholder 提示用户填写, 不再硬编码 0.29 / 100 假初值.
const orderPrice = ref('')
const orderQuantity = ref('')
const hoveredAskIndex = ref(-1)
const hoveredBidIndex = ref(-1)

// Tab 数据 (label 走 i18n, 随切语言反应)
const primaryTabs = computed(() => [
  { id: 'market',   label: t('depth.tab_market') },
  { id: 'data',     label: t('depth.tab_data') },
  { id: 'overview', label: t('depth.tab_overview') }
])

const secondaryTabs = computed(() => [
  { id: 'orderbook', label: t('depth.subtab_orderbook') },
  { id: 'trades',    label: t('depth.subtab_trades') }
])

// P0: 周期补齐 (原 9 个 + 3m / 2H / 6H / 12H / 3D)
const periods = ['1m', '3m', '5m', '15m', '30m', '1H', '2H', '4H', '6H', '12H', '1D', '3D', '1W', '1M']

// 真订单簿: 由 loadDepth() 调 api.getDepth 真填. 后端不可用时保持空列表 (不再硬编码 12 条假深度).
type OrderBookRow = { price: number; quantity: number; total: number; depthPercent: number }
const bids = ref<OrderBookRow[]>([])
const asks = ref<OrderBookRow[]>([])


// 计算属性
const buyPercentage = computed(() => {
  const total = bids.value.reduce((s, b) => s + b.quantity, 0) + asks.value.reduce((s, a) => s + a.quantity, 0)
  const buyTotal = bids.value.reduce((s, b) => s + b.quantity, 0)
  return total > 0 ? Math.round((buyTotal / total) * 100) : 50
})

const sellPercentage = computed(() => 100 - buyPercentage.value)

const midPrice = computed(() => {
  if (asks.value.length && bids.value.length) {
    const lo = asks.value[asks.value.length - 1]?.price || 0.29
    const hi = bids.value[0]?.price || 0.289
    return ((lo + hi) / 2).toFixed(4)
  }
  return '0.2900'
})

const mergedOrderbook = computed(() => {
  const maxLen = Math.max(bids.value.length, asks.value.length)
  const result = []
  for (let i = 0; i < maxLen; i++) {
    const bid = bids.value[i] || { price: 0, quantity: 0, depthPercent: 0 }
    const ask = asks.value[i] || { price: 0, quantity: 0, depthPercent: 0 }
    result.push({
      bidPrice: bid.price,
      bidQty: bid.quantity,
      bidDepth: bid.depthPercent,
      askPrice: ask.price,
      askQty: ask.quantity,
      askDepth: ask.depthPercent
    })
  }
  return result
})

// 最新成交 — 接 api.getRecentTrades + WS 推送 (loadTradesData 在 onMounted/symbol watch 触发).
// 删原 20 条 0.2891/0.2890 等假初值, 后端不可用 → 空数组 (UI 空态).
// : trade row 加 stable id, 防 prepend 时 v-for index-key 错位
interface TradeRow { id: number; time: string; price: string; side: string; quantity: string; total: string }
let nextTradeId = 1
const trades = ref<TradeRow[]>([])

const spreadValue = computed(() => {
  if (asks.value.length && bids.value.length) {
    const lo = asks.value[asks.value.length - 1]?.price || 0.29
    const hi = bids.value[0]?.price || 0.289
    return (lo - hi).toFixed(4)
  }
  return '0.0010'
})

const calculateOrderTotal = computed(() => {
  return (parseFloat(orderPrice.value) || 0) * (parseFloat(orderQuantity.value) || 0)
})

// 方法
const switchTab = (id: string) => {
  haptic.tap()
  activePTab.value = id
}

const switchSTab = (id: string) => {
  haptic.tap()
  activeSTab.value = id
}

const goBack = () => safeBack(router, 'trade-depth-view')
const shareCoin = () => { showMoreMenu.value = false }
const goToFullscreen = () => { showMoreMenu.value = false }

// 价格预警方法
const myAlerts = computed(() => alertStore.alertsForSymbol(symbol.value))
const submitAlert = () => {
  const price = parseFloat(alertPrice.value)
  if (!price || price <= 0) return
  alertStore.addAlert(symbol.value, price, alertDir.value)
  alertPrice.value = ''
  haptic.notify()
}

const toggleIndicator = (name: string) => {
}

// 点击盘口行: 直接锁定该价并跳到 /trade 预填表单 (类主流交易所 "点价回填" 体验).
//   - 点 ask 行 (askQty>0): 默认买入 (吃挂单卖)
//   - 点 bid 行 (bidQty>0): 默认卖出 (吃挂单买)
const selectRow = (row: any) => {
  haptic.select()
  let price = 0
  let side: 'buy' | 'sell' = tradeSide.value as 'buy' | 'sell'
  if (row.askQty > 0) { price = row.askPrice; side = 'buy' }
  else if (row.bidQty > 0) { price = row.bidPrice; side = 'sell' }
  if (!(price > 0)) return
  orderPrice.value = price.toString()
  tradeSide.value = side
  router.push({ path: '/trade', query: { side, price: price.toString(), pair: symbol.value } })
}
const hoverAsk = (i: number) => { hoveredAskIndex.value = i }
const hoverBid = (i: number) => { hoveredBidIndex.value = i }

const placeOrder = () => {
  haptic.notify()
  router.push({ path: '/trade', query: { pair: symbol.value } })
}

const formatPrice = (p: number) => p.toFixed(4)
const formatQuantity = (q: number) => {
  if (q >= 1000000) return (q / 1000000).toFixed(2) + 'M'
  if (q >= 1000) return (q / 1000).toFixed(2) + 'K'
  return q.toString()
}
const formatTotal = (t: number) => t.toFixed(2)

// === 后端数据: 进页拉一次做初始填充 + WebSocket 实时推送 (无 WS 时退回 5s 轮询) ===
// 进页瞬间显示 mock, 后台静默替换. 失败不弹错, 静默跳过.
import { isWsEnabled, depthTopic, tradesTopic } from '../api/backend'
import { wsClient, type WsMessage } from '../api/ws'
import { useRoute } from 'vue-router'
import { useT } from '@/i18n'
import { useTickersStore } from '@/stores/useTickersStore'

const { t } = useT()
const tickersStore = useTickersStore()




const route = useRoute()

// 路由 query/param 没显式 pair 就走默认 DEMO/BTC, 与模板顶部展示一致.
const symbol = computed(() => String(route.query.pair ?? route.params.pair ?? 'DEMO/BTC'))

// P0: ticker 从 symbol 提取 (DEMO/BTC → DEMO), 供持有人/活动流/市场数据查询
const ticker = computed(() => (symbol.value.split('/')[0] || 'DEMO').trim())

// 市场 + deploy 数据 (60s 轮询)
const marketStat = ref<BRC20MarketStat | null>(null)
const deployInfo = ref<BRC20DeployInfo | null>(null)
let marketLoadTimer: ReturnType<typeof setInterval> | null = null
async function loadMarketStats() {
  if (!isBackendEnabled()) return
  try {
    const [m, d] = await Promise.all([
      api.brc20MarketStat(ticker.value).catch(() => null),
      api.brc20Deploy(ticker.value).catch(() => null),
    ])
    if (m) marketStat.value = m
    if (d) deployInfo.value = d
  } catch (e) {
    console.warn('[MarketData] load fail:', e)
  }
}

// v3.3 市值 = 地板价(sats) × 已铸 / 1e8 × CNY 汇率 (粗略 500000)
// formatCnyAmount 接收 CNY 数值, 目标货币走 fiat.symbol.value + fiat.fromCny
// 保留 万/亿 (中文) 或 K/B (英文) 单位 - 走 i18n 调度
const fiat = useFiat()
function formatCnyAmount(v: number): string {
  const sym = fiat.symbol.value
  if (!isFinite(v) || v <= 0) return `${sym}—`
  // 跟随货币重算: fiat.fromCny 返回带符号的完整字符串, 这里手工组装保留 万/亿
  const converted = fiat.toFiatNumber(v)
  if (converted >= 1e8) return `${sym}${(converted / 1e8).toFixed(2)}${t('depth.unit_yi')}`
  if (converted >= 1e4) return `${sym}${(converted / 1e4).toFixed(2)}${t('depth.unit_wan')}`
  return `${sym}${converted.toFixed(2)}`
}
// 价格源: 数据源 floor_price_sats (公开市场) 优先, 缺失退回
// tickersStore.last_price (BTC 单位 → ×1e8 = sats). DEMO 不在公开市场上, 走内部 ticker.
const effectiveFloorSats = computed<number>(() => {
  const fp = marketStat.value?.floor_price_sats ?? 0
  if (fp > 0) return fp
  const tk = tickersStore.bySymbol(ticker.value)
  const lp = tk ? parseFloat(tk.last_price) : 0
  return Number.isFinite(lp) && lp > 0 ? lp * 1e8 : 0
})

// 市值 / FDV — 接 priceStore.bySymbol('BTC').cny (CoinGecko), 替代原 500000 硬编码兑率.
// 算式: price (sats) × minted/max (token 数) ÷ 1e8 × BTC/CNY = 总市值 CNY
// 数据缺失 → '—' (不再返回硬编码 6069 万 CNY 假市值).
const marketCap = computed(() => {
  if (!deployInfo.value) return `${fiat.symbol.value}—`
  const fp = effectiveFloorSats.value
  const minted = parseFloat(deployInfo.value.minted)
  if (!fp || !isFinite(minted)) return `${fiat.symbol.value}—`
  const btcCny = priceStore.bySymbol('BTC')?.cny || 710_000
  return formatCnyAmount((fp * minted / 1e8) * btcCny)
})
const fdv = computed(() => {
  if (!deployInfo.value) return `${fiat.symbol.value}—`
  const fp = effectiveFloorSats.value
  const max = parseFloat(deployInfo.value.max_supply)
  if (!fp || !isFinite(max)) return `${fiat.symbol.value}—`
  const btcCny = priceStore.bySymbol('BTC')?.cny || 710_000
  return formatCnyAmount((fp * max / 1e8) * btcCny)
})
const circulationPct = computed(() => {
  if (!deployInfo.value) return '100%'
  const minted = parseFloat(deployInfo.value.minted)
  const max = parseFloat(deployInfo.value.max_supply)
  if (!isFinite(minted) || !isFinite(max) || max <= 0) return '—'
  return (minted / max * 100).toFixed(2) + '%'
})
const holdersCount = computed(() => deployInfo.value?.holders ?? 0)
// 振幅 = (高 - 低) / 低 × 100%
const amplitude = computed(() => {
  const h = parseFloat(stats24h.value.high)
  const l = parseFloat(stats24h.value.low)
  if (!isFinite(h) || !isFinite(l) || l <= 0) return '—'
  return ((h - l) / l * 100).toFixed(2) + '%'
})

// 2026-05-14: 资金流向 (24H) 从 trades.value 真聚合.
// trade.side 已在 loadTrades 写好 ('green' = 高于 mid = 买入推断, 'red' = 卖出推断).
// 注意: 后端 trade 不返显式 side, 这只是近似. 后续在成交阶段
// 写 maker_side / taker_side 列后可换成实际值.
const fundFlow = computed(() => {
  const ts = trades.value
  if (!ts.length) return { total: 0, inPct: 0, outPct: 0 }
  let inAmt = 0, outAmt = 0
  for (const t of ts) {
    // quantity 是已 .toLocaleString('en-US') 的字符串, 含千分位逗号 — parseFloat 仍可读
    const q = parseFloat(String(t.quantity).replace(/,/g, ''))
    if (!isFinite(q)) continue
    if (t.side === 'green') inAmt += q
    else outAmt += q
  }
  const total = inAmt + outAmt
  if (total <= 0) return { total: 0, inPct: 0, outPct: 0 }
  const inPct = Math.round(inAmt / total * 100)
  return { total, inPct, outPct: 100 - inPct }
})
// Mint 进度 (仅未完成铭文显示)
const mintProgress = computed(() => {
  if (!deployInfo.value) return null
  const minted = parseFloat(deployInfo.value.minted)
  const max = parseFloat(deployInfo.value.max_supply)
  if (!isFinite(minted) || !isFinite(max) || max <= 0) return null
  return {
    pct: (minted / max * 100),
    minted,
    max,
    remaining: max - minted,
    completed: deployInfo.value.completed,
  }
})

// ===== 概况 Tab helpers + computed =====
function pad2(n: number) { return n < 10 ? '0' + n : '' + n }
function formatTs(secOrMs: number): string {
  // brc20Deploy 字段是秒, 兼容毫秒
  if (!secOrMs) return '—'
  const ms = secOrMs > 1e12 ? secOrMs : secOrMs * 1000
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}
function shortenAddress(a: string): string {
  if (!a || a === '—') return '—'
  if (a.length <= 14) return a
  return a.slice(0, 6) + '...' + a.slice(-6)
}
function shortInscriptionId(id: string): string {
  if (!id || id === '—') return '—'
  // inscription_id 一般长 70+ 字符 (txid + 'i' + index), 取首 8 末 8
  if (id.length <= 20) return id
  return id.slice(0, 8) + '...' + id.slice(-8)
}
function openExplorer(kind: 'address' | 'block' | 'inscription' | 'tx', id: string) {
  if (!id || id === '—') return
  let url = ''
  const net = walletStore.network
  if (kind === 'address') url = addressExplorerUrl(id, net)
  else if (kind === 'block') url = blockExplorerUrl(id, net)
  else if (kind === 'tx') url = txExplorerUrl(id, net)
  else if (kind === 'inscription') url = `https://ord.io/${id}`
  if (url) window.open(url, '_blank', 'noopener')
}

const overviewIntro = computed(() => {
  // 注: 这里原本用 const t = ticker.value 遮蔽了外层 useT().t 翻译函数;
  // 重命为 tk 以使用 i18n.
  const tk = ticker.value
  const d = deployInfo.value
  if (!d) return t('depth.brief_default', { t: tk })
  const total = Number(d.max_supply).toLocaleString()
  const status = d.completed ? t('depth.status_completed') : t('depth.status_minting')
  return t('depth.brief_full', {
    t: tk,
    total,
    status,
    holders: d.holders.toLocaleString(),
  })
})

const overviewInfo = computed(() => {
  const d = deployInfo.value
  return {
    protocol:   'BRC-20',
    deployTime: d?.deploy_timestamp ? formatTs(d.deploy_timestamp) : '—',
    maxSupply:  d?.max_supply ? Number(d.max_supply).toLocaleString() : '—',
    minted:     d?.minted ? Number(d.minted).toLocaleString() : '—',
    limitMint:  d?.limit_per_mint ? Number(d.limit_per_mint).toLocaleString() : '—',
    deployHeight: (d?.deploy_height ?? null) !== null ? String(d!.deploy_height) : '—',
    deployer:   d?.deployer || '—',
    deployIns:  d?.deploy_inscription_id || '—',
    completed:  d?.completed ?? false,
    completedTime: d?.completed_timestamp ? formatTs(d.completed_timestamp) : null,
  }
})

const dynamicTags = computed(() => {
  const tags: string[] = [t('depth.tag_inscription'), t('depth.tag_brc20'), t('depth.tag_btc_eco')]
  const d = deployInfo.value
  if (!d) return tags
  if (d.completed) tags.push(t('depth.tag_minted'))
  else tags.push(t('depth.tag_minting'))
  if (d.holders > 10000) tags.push(t('depth.tag_holders_10k'))
  else if (d.holders > 1000) tags.push(t('depth.tag_holders_1k'))
  else if (d.holders > 100) tags.push(t('depth.tag_holders_100'))
  if (Number(d.max_supply) === 21_000_000) tags.push(t('depth.tag_btc_supply'))
  return tags
})

// : stale-response 防护 — 用户快速切 pair 时, 旧 pair 的 polling response
// 可能晚于新 pair 的 response 回来, 直接 .value = 会用旧数据覆盖新 UI.
// 用 reqId + symbol 双重 guard, 不一致即丢弃响应.
let depthReqId = 0
let tradesReqId = 0

// 2026-05-14 fix: backend depth/trades amount 是 base 资产 raw 单位.
// DEMO/BTC pair base=DEMO (8 dec, 同 BTC). 0-decimal 铭文 token (DENY 等) raw=display.
// 单点 helper 折算, 数据进 .value 前一次性转 display, 后面所有 formatQuantity/total
// 都按 display 单位算, 不再出现 "100.000M" 实际只是 1 DEMO 的错觉.
function baseDecimalsForPair(pair: string): number {
  const base = (pair.split('/')[0] || '').toUpperCase()
  return (base === 'DEMO' || base === 'BTC') ? 8 : 0
}

async function loadDepth() {
  if (!isBackendEnabled()) return
  const myId = ++depthReqId
  const mySymbol = symbol.value
  try {
    const d = await api.getDepth(mySymbol, 12)
    // 切 pair 或更晚的请求已发, 丢弃
    if (myId !== depthReqId || mySymbol !== symbol.value) return
    const dec = baseDecimalsForPair(mySymbol)
    const scale = Math.pow(10, dec)
    // 后端 BackendDepth: { bids: [{price, amount}, ...], asks: [...] } (字符串数值)
    const maxBidQty = Math.max(...d.bids.map(b => Number(b.amount) / scale), 1)
    const maxAskQty = Math.max(...d.asks.map(a => Number(a.amount) / scale), 1)
    bids.value = d.bids.map(b => {
      const price = Number(b.price), quantity = Number(b.amount) / scale
      return { price, quantity, total: +(price * quantity).toFixed(4), depthPercent: Math.round(quantity / maxBidQty * 100) }
    })
    asks.value = d.asks.map(a => {
      const price = Number(a.price), quantity = Number(a.amount) / scale
      return { price, quantity, total: +(price * quantity).toFixed(4), depthPercent: Math.round(quantity / maxAskQty * 100) }
    })
  } catch (e) {
    console.warn('[TradeDepthViewPage] getDepth fail, keep mock:', e)
  }
}

async function loadTrades() {
  if (!isBackendEnabled()) return
  const myId = ++tradesReqId
  const mySymbol = symbol.value
  try {
    const r = await api.getRecentTrades(mySymbol, 30)
    if (myId !== tradesReqId || mySymbol !== symbol.value) return
    const list = r.trades ?? []
    if (list.length === 0) return
    const scale = Math.pow(10, baseDecimalsForPair(mySymbol))
    trades.value = list.map((t: any) => {
      const price = Number(t.price)
      const qty = Number(t.amount) / scale
      return {
        // : stable id, 与 prepend 兼容 (用 autoincrement, 不用 index, 不用 time+price)
        id: nextTradeId++,
        time: fmtTime(t.created_at, { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        price: price.toFixed(4),
        // 后端 trade 没显式 side, 用相对 mid 推断 (近似)
        side: price >= Number(midPrice.value) ? 'green' : 'red',
        quantity: qty.toLocaleString('en-US'),
        total: (price * qty).toFixed(2),
      }
    })
  } catch (e) {
    console.warn('[TradeDepthViewPage] getRecentTrades fail, keep mock:', e)
  }
}

// === 实时推送: 优先 WS, 无 WS 退回 5s 轮询. 两种模式互斥. ===
let pollTimer: ReturnType<typeof setInterval> | null = null
const wsOffs: Array<() => void> = []

// WS depth 推送来的 payload 结构:
//   { bids: [{price, amount}, ...], asks: [...] }
// 与 api.getDepth 返回结构一致, 直接复用 loadDepth 的映射逻辑.
function onDepthMsg(msg: WsMessage) {
  const d = msg.data as { bids?: Array<{ price: string | number; amount: string | number }>; asks?: Array<{ price: string | number; amount: string | number }> } | null
  if (!d || !Array.isArray(d.bids) || !Array.isArray(d.asks)) return
  const scale = Math.pow(10, baseDecimalsForPair(symbol.value))
  const maxBidQty = Math.max(...d.bids.map(b => Number(b.amount) / scale), 1)
  const maxAskQty = Math.max(...d.asks.map(a => Number(a.amount) / scale), 1)
  bids.value = d.bids.map(b => {
    const price = Number(b.price), quantity = Number(b.amount) / scale
    return { price, quantity, total: +(price * quantity).toFixed(4), depthPercent: Math.round(quantity / maxBidQty * 100) }
  })
  asks.value = d.asks.map(a => {
    const price = Number(a.price), quantity = Number(a.amount) / scale
    return { price, quantity, total: +(price * quantity).toFixed(4), depthPercent: Math.round(quantity / maxAskQty * 100) }
  })
}

// WS trade 推送: settleRes.Trades 数组, 元素为 { price, amount, created_at, ... }
function onTradeMsg(msg: WsMessage) {
  const list = (msg.data as Array<{ price: string | number; amount: string | number; created_at?: string }> | null) ?? []
  if (list.length === 0) return
  const scale = Math.pow(10, baseDecimalsForPair(symbol.value))
  // prepend 增量, 保留最近 30 条, 避免无限增长导致重排卡顿
  const incoming = list.map(t => {
    const price = Number(t.price)
    const qty = Number(t.amount) / scale
    return {
      id: nextTradeId++,
      time: fmtTime(t.created_at ?? Date.now(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      price: price.toFixed(4),
      side: price >= Number(midPrice.value) ? 'green' : 'red',
      quantity: qty.toLocaleString('en-US'),
      total: (price * qty).toFixed(2),
    }
  })
  trades.value = [...incoming, ...trades.value].slice(0, 30)
}

// === 指标点击联动 klinecharts ===
watch(activeMainInd, (v) => setMainIndicator(v))
watch(activeSubInd, (v) => setSubIndicator(v))
watch(activePeriod, () => loadKlineData())

// 窗口/容器尺寸变化时让 chart 重新计算
let chartResizeObs: ResizeObserver | null = null
function setupChartResize() {
  if (!klineContainerRef.value || typeof ResizeObserver === 'undefined') return
  chartResizeObs = new ResizeObserver(() => {
    try { (klineChart as any)?.resize?.() } catch {}
  })
  chartResizeObs.observe(klineContainerRef.value)
}

// 双 RAF 等容器有真实宽高才 init, 解决路由 transition / v-show 期间宽高 0 导致 chart 空白
function initKlineWhenReady(retries = 10) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const el = klineContainerRef.value
    if (!el) {
      if (retries > 0) setTimeout(() => initKlineWhenReady(retries - 1), 50)
      return
    }
    const w = el.clientWidth, h = el.clientHeight
    if (w < 50 || h < 50) {
      // 容器还没布局完, 再等
      if (retries > 0) setTimeout(() => initKlineWhenReady(retries - 1), 50)
      return
    }
    initKlineChart()
    setupChartResize()
  }))
}

// === 暗色全屏页: 在 <html> 上切换 .dark-page class ===
// 所有背景覆盖由全局 CSS 规则处理, 移除 class 即刻恢复
function enterDarkPage() {
  document.documentElement.classList.add('dark-page')
}
function leaveDarkPage() {
  document.documentElement.classList.remove('dark-page')
}

onMounted(() => {
  enterDarkPage()
  // 进页先拉一次, 让数据立刻可见 (并行)
  loadDepth(); loadTrades()
  // 等容器有真实宽高再 init
  initKlineWhenReady()
  // 后端数据 (如有) 异步替换 mock, 不阻塞首屏
  if (isBackendEnabled()) {
    loadKlineData()
    // P1: 拉市场 + deploy 真实数据, 60s 轮询
    loadMarketStats()
    marketLoadTimer = setInterval(loadMarketStats, 60_000)
  }
  if (isWsEnabled()) {
    wsOffs.push(wsClient.subscribe(depthTopic(symbol.value), onDepthMsg))
    wsOffs.push(wsClient.subscribe(tradesTopic(symbol.value), onTradeMsg))
  } else {
    pollTimer = setInterval(() => { loadDepth(); loadTrades() }, 5000)
  }
  // P0: 启动 K 线倒计时 (每秒 tick)
  updateCountdown()
  countdownTimer = setInterval(updateCountdown, 1000)
})

// keep-alive 缓存激活时, resize + 重启 timer ( 修正: 原实现只 resize, 导致数据停更)
onActivated(() => {
  enterDarkPage()
  try { (klineChart as any)?.resize?.() } catch {}
  // 重启所有 timer (onDeactivated 已清理, 返回时需恢复轮询)
  if (isBackendEnabled() && !marketLoadTimer) {
    loadMarketStats()
    marketLoadTimer = setInterval(loadMarketStats, 60_000)
  }
  if (!isWsEnabled() && !pollTimer) {
    loadDepth(); loadTrades()
    pollTimer = setInterval(() => { loadDepth(); loadTrades() }, 5000)
  }
  if (!countdownTimer) {
    updateCountdown()
    countdownTimer = setInterval(updateCountdown, 1000)
  }
})
onDeactivated(() => {
  leaveDarkPage()
  // 离开页面: 暂停轮询, 但保留 chart 实例 (keep-alive 缓存)
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
  if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null }
  if (marketLoadTimer) { clearInterval(marketLoadTimer); marketLoadTimer = null }
})
onUnmounted(() => {
  leaveDarkPage()
  if (pollTimer) clearInterval(pollTimer)
  if (countdownTimer) clearInterval(countdownTimer)
  if (marketLoadTimer) clearInterval(marketLoadTimer)
  if (flashTimer) clearTimeout(flashTimer)
  while (wsOffs.length) wsOffs.pop()!()
  chartResizeObs?.disconnect()
  if (klineContainerRef.value) { try { dispose(klineContainerRef.value) } catch {} }
  klineChart = null
})
</script>

<style scoped>
/* ===== 全局 ===== */
.trade-depth-view {
  background: #000000;
  color: #ffffff;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', sans-serif;
}

.safe-top, .safe-bottom {
  height: env(safe-area-inset-top, 0px);
  flex-shrink: 0;
}
.safe-bottom {
  height: env(safe-area-inset-bottom, 0px);
  background: #000000;
}

.green { color: #19C37D; }
.red { color: #F45B73; }

/* ===== Header ===== */
.header {
  padding: 0 12px 6px;
  padding-top: calc(env(safe-area-inset-top, 0px) + 8px);
  flex-shrink: 0;
}

.header-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.btn-back {
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: #ffffff;
  font-size: 24px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pair-block {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
}

.pair-name {
  font-size: 18px;
  font-weight: 700;
  color: #ffffff;
}

.pair-tag {
  font-size: 10px;
  padding: 2px 6px;
  background: rgba(255,255,255,0.1);
  border-radius: 4px;
  color: rgba(255,255,255,0.6);
  font-weight: 500;
}

.header-actions {
  display: flex;
  gap: 4px;
}

.icon-btn {
  width: 32px;
  height: 32px;
  border: none;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  color: rgba(255,255,255,0.6);
  font-size: 16px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-btn.active { color: #F7931A; }

.price-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 4px;
}

.price-main {
  font-size: 20px;
  font-weight: 800;
  line-height: 1.1;
  font-family: 'SF Mono', 'Menlo', monospace;
  letter-spacing: -0.5px;
  padding: 0 4px;
  border-radius: 3px;
}

/* ===== P0: 价格跳动闪烁 (价变动时 闪一下) ===== */
.price-main.flash-up { animation: priceFlashUp 500ms ease-out; }
.price-main.flash-down { animation: priceFlashDown 500ms ease-out; }
@keyframes priceFlashUp {
  0%   { background: rgba(25, 195, 125, 0.0); }
  30%  { background: rgba(25, 195, 125, 0.35); }
  100% { background: rgba(25, 195, 125, 0.0); }
}
@keyframes priceFlashDown {
  0%   { background: rgba(244, 91, 115, 0.0); }
  30%  { background: rgba(244, 91, 115, 0.35); }
  100% { background: rgba(244, 91, 115, 0.0); }
}

.price-change {
  font-size: 12px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 3px;
}
.price-change.green { background: rgba(25, 195, 125, 0.12); }
.price-change.red { background: rgba(244,91,115,0.12); }

.price-sub-row {
  display: flex;
  gap: 8px;
  font-size: 10px;
  color: rgba(255,255,255,0.5);
  flex-wrap: wrap;
}

/* ===== 一级 Tab ===== */
.primary-tabs {
  display: flex;
  gap: 0;
  padding: 0 12px;
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
  flex-shrink: 0;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.primary-tabs::-webkit-scrollbar { display: none; }

.ptab {
  font-size: 13px;
  font-weight: 600;
  color: rgba(255,255,255,0.4);
  padding: 10px 14px;
  cursor: pointer;
  white-space: nowrap;
  position: relative;
  transition: color 0.2s;
  flex-shrink: 0;
}

.ptab.active {
  color: #ffffff;
}

.ptab.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 14px;
  right: 14px;
  height: 2px;
  background: #ffffff;
  border-radius: 1px;
}

/* ===== 公告 ===== */
.announce-banner {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  font-size: 11px;
  color: rgba(255,255,255,0.6);
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
  flex-shrink: 0;
}
.announce-banner .ann-close {
  border: none; background: none; color: rgba(255,255,255,0.4); font-size: 14px; cursor: pointer; padding: 2px; margin-left: auto;
}

.more-menu {
  display: flex;
  align-items: center;
  gap: 0;
  padding: 6px 12px;
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
  flex-shrink: 0;
  background: rgba(255,255,255,0.03);
}

.more-item {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  justify-content: center;
  padding: 6px 4px;
  border: none;
  background: transparent;
  color: rgba(255,255,255,0.6);
  font-size: 11px;
  cursor: pointer;
  border-radius: 4px;
  transition: all 0.15s;
}

.more-item:active {
  background: rgba(255, 255, 255, 0.08);
}

.more-icon { font-size: 14px; }
.more-label { font-size: 10px; font-weight: 500; white-space: nowrap; }

/* ===== 可滚动主体 ===== */
.scroll-body {
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  background: #000000;
}

.scroll-body::-webkit-scrollbar { width: 2px; }
.scroll-body::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 1px; }

.scroll-bottom-spacer {
  height: 40px;
  background: #000000;
}

/* ===== 24H 数据行 ===== */
.stats-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  padding: 6px 12px;
  gap: 2px;
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
}

.stat-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.stat-label {
  font-size: 10px;
  color: rgba(255,255,255,0.35);
}

.stat-val {
  font-size: 12px;
  font-weight: 700;
  color: rgba(255,255,255,0.9);
  font-family: 'SF Mono', 'Menlo', monospace;
  letter-spacing: -0.3px;
}

/* ===== K线周期切换 ===== */
.period-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
}

.period-list {
  display: flex;
  gap: 4px;
}

.period-item {
  font-size: 11px;
  font-weight: 600;
  color: rgba(255,255,255,0.4);
  padding: 5px 8px;
  cursor: pointer;
  border-radius: 4px;
  transition: all 0.15s;
  white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
}

.period-item.active {
  color: #F7931A;
  background: rgba(247, 147, 26, 0.1);
  font-weight: 700;
}

.period-item:hover {
  color: rgba(255,255,255,0.7);
}

.zoom-icon {
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: background 0.15s;
}

.zoom-icon:hover {
  background: rgba(255, 255, 255, 0.08);
}

.period-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* ===== P0: K 线倒计时 ===== */
.period-countdown {
  font-size: 10px;
  color: rgba(247, 147, 26, 0.85);
  padding: 3px 6px;
  font-family: 'SF Mono', 'Menlo', monospace;
  letter-spacing: 0.3px;
  font-weight: 600;
  user-select: none;
  white-space: nowrap;
  background: rgba(247, 147, 26, 0.06);
  border-radius: 3px;
}

/* ===== P0: 24H 涨跌区间进度条 ===== */
.range-bar {
  padding: 2px 12px 8px;
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
}
.range-bar-track {
  position: relative;
  height: 3px;
  background: linear-gradient(to right, rgba(244, 91, 115, 0.55) 0%, rgba(247, 147, 26, 0.45) 50%, rgba(25, 195, 125, 0.55) 100%);
  border-radius: 1.5px;
}
.range-bar-fill {
  position: absolute;
  top: -3px;
  width: 9px;
  height: 9px;
  background: #fff;
  border-radius: 50%;
  transform: translateX(-50%);
  box-shadow: 0 0 6px rgba(255,255,255,0.45), 0 0 0 1px rgba(0,0,0,0.3);
  transition: left 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94);
}
.range-bar-labels {
  display: flex;
  justify-content: space-between;
  margin-top: 5px;
  font-size: 10px;
  font-family: 'SF Mono', 'Menlo', monospace;
}
.range-bar-labels .range-low { color: rgba(244, 91, 115, 0.85); font-weight: 600; }
.range-bar-labels .range-mid { color: rgba(255,255,255,0.55); font-weight: 500; }
.range-bar-labels .range-high { color: rgba(25, 195, 125, 0.85); font-weight: 600; }

.chart-icon {
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  color: rgba(255,255,255,0.4);
  font-size: 12px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* ===== K线主图 (klinecharts) ===== */
.chart-main {
  padding: 0;
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
  position: relative;
  /* 阻止外层 scroll-body 吞掉手势, 由 klinecharts 自己处理 pinch/pan */
  touch-action: none;
  overscroll-behavior: contain;
}
.kline-container {
  width: 100%;
  height: 300px;
  background: #0b0e11;
  border-radius: 0;
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  -webkit-user-select: none;
  position: relative; /* 让浮层 absolute 锚点对齐 chart 像素坐标 */
}
.kline-container * {
  -webkit-tap-highlight-color: transparent;
}
/* klinecharts 内部 pane 容器默认白底, 强制覆盖为暗色 */
.kline-container div {
  background-color: #0b0e11;
}
.kline-container canvas {
  background-color: transparent;
}

/* === 图上下单浮层 (通用风格): 触碰价位 → 水平线 + 左右胶囊按钮 === */
.chart-hover-line {
  position: absolute;
  left: 0;
  right: 0;
  height: 26px;
  margin-top: -13px; /* 让浮层居中于 top 像素位置 */
  display: flex;
  align-items: center;
  pointer-events: none; /* 让 K 线手势穿透; 子元素 button 各自启用 pointer-events */
  z-index: 12;
}
.chart-hover-line .hover-line {
  flex: 1;
  height: 1px;
  background: rgba(255,255,255,0.45);
  /* 用 dashed 太细看不清, 给一个轻微发光 */
  box-shadow: 0 0 4px rgba(255,255,255,0.2);
}
.hover-btn {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 10px;
  border: none;
  border-radius: 12px;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  cursor: pointer;
  font-family: 'SF Mono', monospace;
  -webkit-tap-highlight-color: transparent;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.30);
  transition: transform 0.12s;
}
.hover-btn:active { transform: scale(0.94); }
.hover-btn.buy { background: linear-gradient(135deg,#19C37D,#08a468); border-radius: 0 12px 12px 0; }
.hover-btn.sell { background: linear-gradient(135deg,#F45B73,#d63648); border-radius: 12px 0 0 12px; }
.hover-btn .hb-label {
  background: rgba(255,255,255,0.22);
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 3px;
  font-weight: 800;
  letter-spacing: 0.5px;
}
.hover-btn .hb-price { font-weight: 700; letter-spacing: -0.3px; }

/* 数量输入框 (居中悬浮在水平线上) */
.chart-hover-line .hover-line { position: relative; }
.hb-qty-input {
  pointer-events: auto;
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 64px;
  height: 22px;
  background: rgba(20,22,28,0.92);
  border: 1px solid rgba(255,255,255,0.18);
  border-radius: 4px;
  color: #fff;
  text-align: center;
  font-size: 11px;
  font-family: 'SF Mono', monospace;
  outline: none;
  padding: 0 4px;
  box-sizing: border-box;
}
.hb-qty-input:focus { border-color: #F7931A; }

/* === 我的挂单列表 (通用风格底部条) === */
.chart-orders-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px 10px;
  background: rgba(11,14,17,0.92);
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
}
.co-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 6px 3px 8px;
  border-radius: 14px;
  font-size: 11px;
  font-family: 'SF Mono', monospace;
  border: 1px solid;
}
.co-item.buy { color: #19C37D; border-color: rgba(25, 195, 125, 0.4); background: rgba(25, 195, 125, 0.08); }
.co-item.sell { color: #F45B73; border-color: rgba(244,91,115,0.4); background: rgba(244,91,115,0.08); }
.co-side { font-weight: 800; font-size: 10px; }
.co-price { font-weight: 700; }
.co-qty { color: rgba(255,255,255,0.55); font-size: 10px; }
.co-cancel {
  border: none;
  background: rgba(255,255,255,0.1);
  color: rgba(255,255,255,0.7);
  width: 16px;
  height: 16px;
  border-radius: 50%;
  font-size: 11px;
  line-height: 1;
  cursor: pointer;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.co-cancel:active { background: rgba(255,255,255,0.2); }

/* ===== 收藏按钮 ===== */
.fav-btn { font-size: 18px !important; }
.fav-btn.active { color: #F7931A !important; }

/* ===== 价格复制提示 ===== */
.copy-hint {
  font-size: 10px;
  color: #19C37D;
  background: rgba(25, 195, 125, 0.15);
  padding: 1px 6px;
  border-radius: 4px;
  animation: fadeIn 0.2s ease;
}
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

/* ===== 交易面板扩展 ===== */
.order-type-row {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}
.ot-chip {
  flex: 1;
  text-align: center;
  padding: 6px 0;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255,255,255,0.5);
  cursor: pointer;
  transition: all 0.15s;
}
.ot-chip.active {
  background: rgba(247, 147, 26, 0.15);
  color: #F7931A;
}
.price-stepper {
  display: flex;
  align-items: center;
  gap: 0;
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 6px;
  overflow: hidden;
}
.price-stepper input {
  flex: 1;
  border: none;
  background: transparent;
  color: #fff;
  text-align: center;
  font-size: 13px;
  padding: 8px 4px;
  outline: none;
  font-family: 'SF Mono', monospace;
}
.price-stepper input:disabled {
  color: rgba(255,255,255,0.3);
}
.step-btn {
  width: 36px;
  height: 36px;
  border: none;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255,255,255,0.7);
  font-size: 16px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.step-btn:active { background: rgba(255,255,255,0.15); }
.form-balance {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: rgba(255,255,255,0.4);
  margin-bottom: 6px;
}

/* ===== 二级 Tab ===== */
.secondary-tabs {
  display: flex;
  gap: 0;
  padding: 0 12px;
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
}

.stab {
  font-size: 13px;
  font-weight: 600;
  color: rgba(255,255,255,0.4);
  padding: 10px 14px;
  cursor: pointer;
  position: relative;
  transition: color 0.2s;
}

.stab.active {
  color: #ffffff;
}

.stab.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 14px;
  right: 14px;
  height: 2px;
  background: #ffffff;
  border-radius: 1px;
}

/* ===== 订单簿 (中轴双向深度柱) ===== */
.orderbook-wrap {
  padding: 0;
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
  flex: 1;
  background: #000000;
}


.ob-header {
  display: grid;
  grid-template-columns: 1fr 1fr 12px 1fr 1fr;
  padding: 4px 12px;
  font-size: 10px;
  color: rgba(255,255,255,0.3);
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
}

.ob-col {
  text-align: center;
}
.ob-col:first-child { text-align: left; }
.ob-col:last-child { text-align: right; }

.ob-col-vert {
  text-align: center;
  color: rgba(255,255,255,0.15);
  font-size: 8px;
}

/* ===== 镜像行：同一行左买右卖 ===== */
.ob-rows {
  display: flex;
  flex-direction: column;
  max-height: 280px;
  overflow-y: auto;
}

.ob-rows::-webkit-scrollbar { width: 2px; }
.ob-rows::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 1px; }

.ob-row {
  display: grid;
  grid-template-columns: 1fr 1fr 12px 1fr 1fr;
  padding: 4px 12px;
  position: relative;
  cursor: pointer;
  height: 24px;
  align-items: center;
  transition: background-color 0.15s;
}

.ob-row:hover {
  background: rgba(255,255,255,0.03);
}

/* 深度条：从中轴向两边展开 */
.ob-bar {
  position: absolute;
  top: 0;
  bottom: 0;
  opacity: 0.15;
  transition: width 0.3s;
  pointer-events: none;
}

.buy-bar {
  right: 50%;
  background: #19C37D;
}

.sell-bar {
  left: 50%;
  background: #F45B73;
}

/* 左侧：买盘 */
.ob-buy-qty {
  font-size: 10px;
  font-weight: 600;
  font-family: 'SF Mono', monospace;
  color: rgba(255,255,255,0.7);
  text-align: left;
  position: relative;
  z-index: 1;
}

.ob-buy-price {
  font-size: 11px;
  font-weight: 700;
  font-family: 'SF Mono', monospace;
  color: #19C37D;
  text-align: right;
  padding-right: 4px;
  position: relative;
  z-index: 1;
}

/* 中轴 */
.ob-axis {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 12px;
  height: 100%;
  position: relative;
}

.ob-axis::after {
  content: '';
  position: absolute;
  top: 3px;
  bottom: 3px;
  left: 50%;
  width: 1px;
  background: rgba(255,255,255,0.1);
  transform: translateX(-50%);
}

/* 右侧：卖盘 */
.ob-sell-price {
  font-size: 11px;
  font-weight: 700;
  font-family: 'SF Mono', monospace;
  color: #F45B73;
  text-align: left;
  padding-left: 4px;
  position: relative;
  z-index: 1;
}

.ob-sell-qty {
  font-size: 10px;
  font-weight: 600;
  font-family: 'SF Mono', monospace;
  color: rgba(255,255,255,0.7);
  text-align: right;
  position: relative;
  z-index: 1;
}

/* 底部价格参考 (紧凑行，不切断订单簿) */
.ob-foot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 6px 12px;
  border-top: 0.5px solid rgba(255, 255, 255, 0.08);
  background: rgba(255,255,255,0.02);
}

.ob-foot-price {
  font-size: 12px;
  font-weight: 800;
  font-family: 'SF Mono', monospace;
}

.ob-foot-change {
  font-size: 10px;
  font-weight: 600;
}

.ob-foot-spread {
  font-size: 9px;
  color: rgba(255,255,255,0.35);
}

/* ===== 最新成交 ===== */
.trade-header {
  display: grid;
  grid-template-columns: 80px 1fr 1fr 1fr;
  padding: 4px 12px;
  font-size: 10px;
  color: rgba(255,255,255,0.3);
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
}
.th-col { text-align: left; }
.th-price { text-align: right; }
.th-qty { text-align: right; }
.th-total { text-align: right; }

.tr-row {
  display: grid;
  grid-template-columns: 80px 1fr 1fr 1fr;
  padding: 4px 12px;
  height: 24px;
  align-items: center;
  border-bottom: 0.5px solid rgba(255,255,255,0.03);
}

.td-time { font-size: 10px; color: rgba(255,255,255,0.4); font-family: 'SF Mono', monospace; }
.td-price { font-size: 11px; font-weight: 700; font-family: 'SF Mono', monospace; text-align: right; }
.td-qty { font-size: 10px; font-weight: 600; color: rgba(255,255,255,0.7); font-family: 'SF Mono', monospace; text-align: right; }
.td-total { font-size: 10px; color: rgba(255,255,255,0.5); font-family: 'SF Mono', monospace; text-align: right; }

/* ===== 底部操作区 ===== */
.bottom-bar {
  display: flex;
  align-items: center;
  padding: 6px 12px;
  padding-bottom: calc(6px + env(safe-area-inset-bottom, 0px));
  gap: 8px;
  border-top: 0.5px solid rgba(255, 255, 255, 0.08);
  background: #000000;
  flex-shrink: 0;
}

.bb-actions {
  display: flex;
  flex: 1;
  gap: 8px;
}
.bb-btn {
  flex: 1;
  height: 34px;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  cursor: pointer;
  transition: opacity 0.15s;
}
.bb-btn.buy { background: #19C37D; }
.bb-btn.sell { background: #F45B73; }
.bb-btn:active { opacity: 0.75; }

.quick-entries {
  display: flex;
  gap: 6px;
}

.quick-icon {
  font-size: 11px;
  font-weight: 600;
  color: rgba(255,255,255,0.5);
  padding: 6px 10px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  cursor: pointer;
  white-space: nowrap;
}

/* ===== 概况 Tab ===== */
.overview-panel, .data-panel { padding: 12px; }
.info-section, .data-section { margin-bottom: 20px; }
.info-title, .data-title { font-size: 14px; font-weight: 700; color: #fff; margin-bottom: 10px; }
.info-text { font-size: 12px; color: rgba(255,255,255,0.6); line-height: 1.6; }
.info-grid, .data-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 16px; }
.info-item, .data-item { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 0.5px solid rgba(255, 255, 255, 0.08); }
.info-label, .data-label { font-size: 11px; color: rgba(255,255,255,0.4); }
.info-val, .data-val { font-size: 11px; font-weight: 600; color: rgba(255,255,255,0.85); }
.info-val.link { color: #1e80ff; cursor: pointer; }
.tag-row { display: flex; gap: 6px; flex-wrap: wrap; }
.tag-chip { font-size: 10px; padding: 3px 8px; border-radius: 4px; background: rgba(255, 255, 255, 0.08); color: rgba(255,255,255,0.6); }
.info-item.full-row { grid-column: 1 / -1; }
.info-val.mono { font-family: 'SF Mono', Menlo, Consolas, monospace; font-size: 10px; }
a.info-val.link { text-decoration: none; }
.completed-banner {
  background: rgba(25, 195, 125, 0.1);
  border: 1px solid rgba(25, 195, 125, 0.3);
  color: #19C37D;
  text-align: center;
  padding: 10px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
}

/* P1: Mint CTA (未完成铭文显示) */
.mint-cta { background: rgba(255,165,0,0.06); border: 1px solid rgba(255,165,0,0.25); border-radius: 8px; padding: 12px; }
.mint-cta-head { display: flex; justify-content: space-between; margin-bottom: 8px; }
.mint-cta-title { font-size: 13px; font-weight: 700; color: #ffa500; }
.mint-cta-pct { font-size: 13px; font-weight: 700; color: #ffa500; }
.mint-cta-bar { height: 6px; background: rgba(255, 255, 255, 0.08); border-radius: 3px; overflow: hidden; margin-bottom: 10px; }
.mint-cta-bar-fill { height: 100%; background: linear-gradient(90deg, #ffa500, #ff6b35); border-radius: 3px; transition: width 0.4s; }
.mint-cta-btn { width: 100%; height: 36px; background: linear-gradient(90deg, #ffa500, #ff6b35); border: 0; border-radius: 6px; color: #fff; font-size: 13px; font-weight: 700; cursor: pointer; }
.mint-cta-btn:hover { opacity: 0.92; }

/* 资金流向 */
.flow-bar { height: 6px; border-radius: 3px; background: rgba(244, 91, 115, 0.3); margin: 8px 0 6px; overflow: hidden; }
.flow-in { height: 100%; background: #19C37D; border-radius: 3px; }
.flow-labels { display: flex; justify-content: space-between; font-size: 11px; font-weight: 600; }

/* ===== P2: Mint 进度条 (通用 铭文 mint 进度展示) ===== */
.mint-bar {
  position: relative;
  height: 22px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 4px;
  overflow: hidden;
  margin: 8px 0 6px;
}
.mint-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, rgba(25, 195, 125, 0.85) 0%, rgba(247, 147, 26, 0.85) 100%);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-right: 8px;
  transition: width 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  min-width: 36px;
}
.mint-bar-pct {
  font-size: 10px;
  font-weight: 700;
  color: #0b0e11;
  font-family: 'SF Mono', 'Menlo', monospace;
  white-space: nowrap;
}
.mint-detail {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: rgba(255,255,255,0.5);
  margin-top: 6px;
  gap: 6px;
}
.mint-detail b {
  color: rgba(255,255,255,0.9);
  font-family: 'SF Mono', 'Menlo', monospace;
  margin-left: 3px;
}

/* data-val 涨跌色 (P1 24H 涨跌幅动态色) */
.data-val.green { color: #19C37D; }
.data-val.red { color: #F45B73; }

/* 数据占位提示 */
.data-hint {
  margin-top: 8px;
  font-size: 10px;
  color: rgba(255,255,255,0.35);
  font-style: italic;
  line-height: 1.5;
}

/* ===== 交易 Tab ===== */
.trade-panel { padding: 12px; }
.trade-side-switch { display: flex; gap: 0; margin-bottom: 16px; border-radius: 8px; overflow: hidden; }
.side-btn { flex: 1; border: none; padding: 10px; font-size: 14px; font-weight: 700; cursor: pointer; background: rgba(255, 255, 255, 0.08); color: rgba(255,255,255,0.4); transition: all 0.2s; }
.side-btn.buy.active { background: #19C37D; color: #000; }
.side-btn.sell.active { background: #F45B73; color: #fff; }
.trade-form { display: flex; flex-direction: column; gap: 10px; }
.form-row { display: flex; flex-direction: column; gap: 4px; }
.form-row label { font-size: 11px; color: rgba(255,255,255,0.4); }
.form-row input { height: 40px; background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 0 12px; font-size: 14px; font-weight: 600; color: #fff; font-family: 'SF Mono', monospace; }
.form-row input:focus { border-color: rgba(255,255,255,0.3); outline: none; }
.form-total { display: flex; justify-content: space-between; font-size: 12px; color: rgba(255,255,255,0.5); padding: 4px 0; }
.form-total span:last-child { font-weight: 600; color: rgba(255,255,255,0.85); }
.pct-row { display: flex; gap: 6px; }
.pct-chip { flex: 1; text-align: center; font-size: 11px; font-weight: 600; padding: 6px; border-radius: 6px; background: rgba(255, 255, 255, 0.08); color: rgba(255,255,255,0.5); cursor: pointer; }
.pct-chip:active { background: rgba(255,255,255,0.12); }
.submit-btn { width: 100%; height: 44px; border: none; border-radius: 8px; font-size: 15px; font-weight: 700; cursor: pointer; margin-top: 4px; transition: opacity 0.2s; }
.submit-btn.buy { background: #19C37D; color: #000; }
.submit-btn.sell { background: #F45B73; color: #fff; }
.submit-btn:active { opacity: 0.85; }
.open-orders { margin-top: 24px; }
.section-title { font-size: 13px; font-weight: 700; color: #fff; margin-bottom: 8px; }
.empty-hint { font-size: 12px; color: rgba(255,255,255,0.3); text-align: center; padding: 20px 0; }

/* ===== 价格预警 Sheet ===== */
.alert-overlay { position: fixed; inset: 0; z-index: 200; background: rgba(0,0,0,0.5); display: flex; align-items: flex-end; justify-content: center; }
.alert-sheet { width: 100%; max-width: 500px; background: #1a1a1a; border-radius: 16px 16px 0 0; padding: 16px 16px calc(16px + env(safe-area-inset-bottom, 0px)); animation: sheet-up 0.3s ease; }
@keyframes sheet-up { from { transform: translateY(100%); } to { transform: translateY(0); } }
.alert-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.alert-title { font-size: 15px; font-weight: 700; color: #fff; }
.alert-close { font-size: 18px; color: rgba(255,255,255,0.4); cursor: pointer; padding: 4px; }
.alert-form { display: flex; flex-direction: column; gap: 12px; }
.af-row { display: flex; flex-direction: column; gap: 4px; }
.af-row label { font-size: 11px; color: rgba(255,255,255,0.4); }
.af-row input { height: 40px; background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 0 12px; font-size: 14px; font-weight: 600; color: #fff; font-family: 'SF Mono', monospace; }
.af-row input:focus { outline: none; border-color: rgba(255,255,255,0.3); }
.af-dir { display: flex; gap: 8px; }
.af-dir button { flex: 1; height: 36px; border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; background: transparent; color: rgba(255,255,255,0.5); font-size: 13px; font-weight: 600; cursor: pointer; }
.af-dir button.active { border-color: #19C37D; color: #19C37D; background: rgba(25, 195, 125, 0.08); }
.af-submit { height: 44px; border: none; border-radius: 8px; background: #19C37D; color: #000; font-size: 15px; font-weight: 700; cursor: pointer; margin-top: 4px; }
.af-submit:active { opacity: 0.85; }
.alert-list { margin-top: 16px; border-top: 0.5px solid rgba(255, 255, 255, 0.08); padding-top: 12px; }
.al-title { font-size: 12px; color: rgba(255,255,255,0.4); margin-bottom: 8px; }
.al-item { display: flex; align-items: center; gap: 8px; padding: 8px 0; border-bottom: 0.5px solid rgba(255, 255, 255, 0.08); font-size: 13px; }
.al-item .green { color: #19C37D; font-weight: 700; flex: 1; }
.al-item .red { color: #F45B73; font-weight: 700; flex: 1; }
.al-status { font-size: 11px; color: rgba(255,255,255,0.4); }
.al-del { color: rgba(255,255,255,0.3); cursor: pointer; padding: 4px; font-size: 14px; }

/* === 指标面板 === */
.indicator-panel {
  padding: 8px 12px;
  background: rgba(255,255,255,0.04);
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
}
.ind-group { margin-bottom: 6px; }
.ind-title { font-size: 10px; color: rgba(255,255,255,0.4); margin-bottom: 4px; display: block; }
.ind-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.ind-chip {
  font-size: 11px;
  padding: 4px 10px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255,255,255,0.6);
  cursor: pointer;
}
.ind-chip.active {
  background: rgba(247, 147, 26, 0.15);
  color: #F7931A;
  font-weight: 700;
}

/* === 周期行右侧按钮 === */
.period-actions {
  display: flex;
  gap: 6px;
}
.pa-btn {
  font-size: 16px;
  padding: 4px 8px;
  color: rgba(255,255,255,0.5);
  cursor: pointer;
  border-radius: 6px;
  transition: all 0.12s;
  -webkit-tap-highlight-color: transparent;
}
.pa-btn:active { background: rgba(255,255,255,0.1); color: #F7931A; }
</style>
