<template>
  <div class="app">
    <PullToRefresh :on-refresh="refreshTradePage">
    <div class="top-safe"></div>
    <!--
      集成原则: 签约是毫秒级别的, 用户没感受到.
      删掉 "现货 / 通道合约" tab 切换, 整个交易页就是统一入口.
      用户点买卖, 后台自动走通道合约 (placeLimitOrderMatch), 用户不需要感知底层链/共识/合约类型.
    -->

    <div class="section">
      <div class="row">
        <div>
          <div class="pair-title" @click="showPairSelector = true">{{ pairDisplay }} ▾</div>
          <div class="change" :style="{ color: changeColor }">{{ change24h }}</div>
        </div>
        <!-- 顶栏高频按钮 (v2 inline SVG) -->
        <div class="topbar-actions">
          <button type="button"
                  :class="['ta-btn', { 'is-active': isPairFav, 'fav-bounce': favBouncing }]"
                  :aria-label="isPairFav ? t('trade.fav_added') : t('trade.fav_add')"
                  :title="isPairFav ? t('trade.fav_marked') : t('trade.fav_add')"
                  @click="toggleFavPair">
            <svg viewBox="0 0 24 24" :fill="isPairFav ? '#F7931A' : 'none'" :stroke="isPairFav ? '#F7931A' : 'currentColor'" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
            </svg>
          </button>
          <button type="button" class="ta-btn" :aria-label="t('alert.price_alert')" :title="t('alert.price_alert')" @click="goToPriceAlert">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
          </button>
          <!--
            折叠 / 展开内嵌迷你 K 线 (用户需求 2026-05-12 "内嵌 折叠可以有").
            默认收起, 点开看简洁主图; 需要专业功能 (周期/指标/全屏) 走旁边 K 线按钮跳独立页.
          -->
          <button type="button"
                  :class="['ta-btn', { 'is-active': showKlineMini }]"
                  :aria-label="showKlineMini ? '收起 K 线' : '展开 K 线'"
                  :title="showKlineMini ? '收起 K 线' : '展开 K 线'"
                  @click="toggleKlineMini">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="3" height="14" rx="0.5"/>
              <rect x="10.5" y="8" width="3" height="10" rx="0.5"/>
              <rect x="18" y="2" width="3" height="16" rx="0.5"/>
            </svg>
          </button>
          <button type="button" class="ta-btn" :aria-label="t('trade.kline_chart')" :title="t('trade.kline_chart')" @click="goToChart">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/>
              <polyline points="16 7 22 7 22 13"/>
            </svg>
          </button>
        </div>
      </div>
      <!--
        K 线折叠区 — 内嵌迷你版, 简洁省空间; 右上角小字提示可跳大图.
        数据接 api.getKlines, pair 变 / 周期切自动重拉.
      -->
      <div v-if="showKlineMini" class="mini-kline-wrap">
        <div class="mini-kline-bar">
          <div class="mini-kline-periods">
            <span
              v-for="p in klineMiniPeriods"
              :key="p"
              :class="['mini-kline-period', { active: klineMiniInterval === p }]"
              @click="klineMiniInterval = p">{{ p }}</span>
          </div>
          <span class="mini-kline-open" @click="goToChart">查看大图 →</span>
        </div>
        <KlineMiniChart
          :symbol="pairDisplay"
          :interval="klineMiniInterval"
          :limit="60"
          :height="160"
        />
      </div>
    </div>

    <!-- 交易页主体: 左边买卖表单/资金池, 右边五档买卖盘. 下方 K 线 + 委托区. -->
    <div class="trade-grid">
      <div class="trade-left">
        <div class="segment">
          <div 
            :class="['item', { active: tradeSide === 'buy', buy: tradeSide === 'buy' }]" 
            @click="setTradeSide('buy')">
            {{ t('trade.buy') }}
          </div>
          <div 
            :class="['item', { active: tradeSide === 'sell', sell: tradeSide === 'sell' }]" 
            @click="setTradeSide('sell')">
            {{ t('trade.sell') }}
          </div>
        </div>

        <div class="select-row" @click="toggleOrderType">
          {{ orderTypeLabel }} <span>▾</span>
        </div>

        <!-- 限价输入 (可编辑).
          2026-05-13 fix: 之前是只读 div, 当 ticker.last_price=0 (新交易对/PG trades 表空)
          时 currentPriceBTC=0 → quoteSats=0 → 前端 silent toast "need_amount" 永远挂不上
          单. 限价单语义本来就要让用户自己定价, 改成 input 解决根本问题.
          交互: 默认显示 currentPriceBTC 折算的 fiat 字符串, 点击后变可输入态;
                用户键盘输入 → onLimitPriceInput → 反向算 BTC → 设 currentPriceBTC. -->
        <div class="field price-field" @click="isEditingPrice = true">
          <label>{{ t('common.price') }}({{ fiat.code.value }})</label>
          <div class="val price-flash-target" id="priceVal"
               :class="[priceFlashClass, { editable: !isEditingPrice }]"
               v-show="!isEditingPrice">
            {{ currentPriceBTC > 0 ? currentPriceDisplay : t('trade.price.tap_to_set') }}
          </div>
          <div class="price-input-wrap" v-show="isEditingPrice" @click.stop>
            <input
              type="text"
              v-model="priceInputRaw"
              inputmode="decimal"
              ref="priceInputRef"
              class="price-input"
              :placeholder="t('trade.price.placeholder')"
              @input="onLimitPriceInput"
              @blur="isEditingPrice = false"
            />
          </div>
        </div>

        <!-- 输入DEMO数量 - 双层结构 -->
        <div class="dual-input-field" @click="isEditingDex = true">
          <div class="dual-label">{{ t('common.amount') }}</div>
          <div class="dual-display" v-show="!isEditingDex">
            <span :class="['display-value', dexQuantityFontClass]">{{ formattedDexQuantity }}</span>
            <span class="display-unit">{{ t('common.amount') }}</span>
          </div>
          <div class="dual-input-wrap" v-show="isEditingDex" @click.stop>
            <input 
              type="text" 
              :value="dexQuantityRaw"
              readonly
              inputmode="none"
              @click="openDexKeypad"
              ref="dexInputRef"
              class="dual-input light-bg"
              :placeholder="t('trade.placeholder_amount')"
            />
            <span class="input-unit">{{ t('common.amount') }}</span>
          </div>
        </div>

        <div class="slider-inline-wrap">
          <div class="slider-inline" id="sliderInline">
            <div class="slider-track-fill" :style="{ width: sliderPercentage + '%' }"></div>
            <div 
              v-for="step in sliderSteps" 
              :key="step.value"
              :class="['slider-step', { active: Math.abs(sliderPercentage - step.value) <= 12.5 }]"
              :style="{ left: step.value + '%' }"
              @click="setSliderValue(step.value)"
              :data-v="step.value"></div>
            <input 
              type="range" 
              id="ratioSlider" 
              v-model="sliderPercentage"
              min="0" 
              max="100" 
              step="1" 
              class="ratio-slider-overlay"
              @input="onSliderInput"
            />
          </div>
          <div class="slider-labels">
            <span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span>
          </div>
        </div>

        <!-- 交易额 - 双层结构 -->
        <div class="dual-input-field" @click="isEditingCny = true">
          <div class="dual-label">{{ t('inscription.turnover') }}</div>
          <div class="dual-display" v-show="!isEditingCny">
            <span :class="['display-value', cnyFontClass || 'small']">{{ formattedCnySpend }}</span>
            <span class="display-unit small">CNY</span>
          </div>
          <div class="dual-input-wrap" v-show="isEditingCny" @click.stop>
            <input 
              type="text" 
              :value="cnyBudgetRaw"
              readonly
              inputmode="none"
              @click="openCnyKeypad"
              ref="cnyInputRef"
              class="dual-input light-bg"
              :placeholder="t('trade.placeholder_total')"
            />
            <span class="input-unit">CNY</span>
          </div>
        </div>

        <div class="balance-info">
          <div class="balance-row">
            <span>{{ t('wallet.available_balance') }}</span>
            <span>{{ availableBalanceDisplay }}</span>
          </div>
          <div class="balance-row">
            <span>{{ maxTradeLabel }}</span>
            <span>{{ maxTradeAmountDisplay }}</span>
          </div>
        </div>

        <button
          :class="['cta', tradeSide, { submitted: orderSubmitted, loading: orderLoading }]"
          @click="showConfirmSheet = true"
          :disabled="orderLoading">
          <span v-if="orderLoading" class="cta-spinner"></span>
          {{ orderSubmitted ? t('trade.order_submitted') : (tradeSide === 'buy' ? t('trade.side.buy') : t('trade.side.sell')) + ' DEMO' }}
        </button>
      </div>

      <div class="orderbook-section">
        <div class="orderbook-head">
          <span>{{ t('common.price') }}<br>({{ fiat.code.value }})</span>
          <span class="r">{{ t('common.amount') }}<br>(DEMO)</span>
        </div>

        <div id="askRows" v-show="depthMode !== 'bid'">
          <!--
            ask 行 = 别人挂的卖单, 用户点击 = 以此价立即买入.
            单击 = 回填价格到买卖表单 (CEX 标准, 不变).
            右侧 ⚡ 图标 = 一键以此价立即吃单 (后台调 placeSwapFill).
            集成原则: 不显示 '合约/通道/签名' 字样, 用户感受到的就是 '点一下就成交'.
          -->
          <div
            v-for="(ask, index) in displayedAsks"
            :key="'ask-' + index"
            :class="['book-row', 'ask']"
            :data-w="ask.width"
            :data-btc="ask.btcPrice"
            @click="selectOrderBookPrice(ask.btcPrice, ask.quantity, 'sell')">
            <span class="price">{{ formatOrderBookPrice(ask.btcPrice) }}</span>
            <span class="r">
              <span class="qty-text">{{ ask.quantity }}</span>
              <!-- 2026-05-15: 暂时隐藏一键吃单按钮, 用户反馈不需要显示 -->
            </span>
          </div>
        </div>

        <div class="book-row middle-price" @click="goToOrderBook">
          <span class="price">
            <div class="mid-price-display">
              <div class="cny-price" :class="['trend-' + priceTrend, { flash: priceFlash }]">
                <span class="cny-num">{{ midPriceDisplay }}</span>
                <span v-if="priceTrend === 'up'" class="trend-arrow">▲</span>
                <span v-else-if="priceTrend === 'down'" class="trend-arrow">▼</span>
              </div>
              <div class="second-line">
                <span class="approx">≈</span>
                <span class="btc-equivalent">
                  <span class="btc-value">{{ midPriceBTC.toFixed(8) }}</span>
                  <span class="btc-unit"> BTC</span>
                </span>
              </div>
            </div>
          </span>
          <span class="r"></span>
        </div>

        <div id="bidRows" v-show="depthMode !== 'ask'">
          <!-- bid 行 = 别人挂的买单, 用户点击 ⚡ = 以此价立即卖出 -->
          <div
            v-for="(bid, index) in displayedBids"
            :key="'bid-' + index"
            :class="['book-row', 'bid']"
            :data-w="bid.width"
            :data-btc="bid.btcPrice"
            @click="selectOrderBookPrice(bid.btcPrice, bid.quantity, 'buy')">
            <span class="price">{{ formatOrderBookPrice(bid.btcPrice) }}</span>
            <span class="r">
              <span class="qty-text">{{ bid.quantity }}</span>
              <!-- 2026-05-15: 暂时隐藏一键吃单按钮, 用户反馈不需要显示 -->
            </span>
          </div>
        </div>

        <!-- 2026-05-14: 空盘口空态提示 — 真实后端无挂单时不要让 UI 看着像坏掉,
             给用户清晰说明 + 引导 (你来挂第一笔就是 maker, 价格自定). -->
        <div v-if="displayedAsks.length === 0 && displayedBids.length === 0" class="ob-empty">
          <div class="ob-empty-icon">📋</div>
          <div class="ob-empty-title">{{ t('trade.orderbook.empty_title') }}</div>
          <div class="ob-empty-desc">{{ t('trade.orderbook.empty_desc') }}</div>
        </div>

        <div class="depth-row">
          <div class="depth-select-wrap" ref="depthSelectWrapRef">
            <div class="depth-select" @click.stop="toggleDepth">{{ depthOptions[depthIndex] }} ▾</div>
            <div v-if="showDepthDropdown" class="depth-dropdown">
              <div 
                v-for="(option, index) in depthOptions" 
                :key="index"
                class="depth-option" 
                @click.stop="selectDepth(index)"
                :class="{ 'active': index === depthIndex }">
                {{ option }}
              </div>
            </div>
          </div>
          <button class="dm-btn-single" @click="cycleDepthMode" :title="depthModeTitle">
            <i :class="['dm-ico', depthMode]">
              <span :class="depthMode === 'ask' ? 'red' : 'red'" v-if="depthMode !== 'bid'"></span>
              <span :class="depthMode === 'bid' ? 'green' : 'green'" v-if="depthMode !== 'ask'"></span>
            </i>
          </button>
        </div>
      </div>
    </div>

    <!-- 底部 Tab + 全部撤单 (P0 INLINE-ORDERS ) -->
    <div class="bottom-tabs">
      <div 
        :class="{ active: activeBottomTab === 'orders' }" 
        @click="setBottomTab('orders')">
        {{ t('trade.tab.order_count', { n: orderCount }) }}
      </div>
      <div 
        :class="{ active: activeBottomTab === 'history' }" 
        @click="setBottomTab('history')">
        {{ t('nav.history') }}
      </div>
      <button class="cancel-all-btn"
              v-if="activeBottomTab === 'orders' && orderCount > 0"
              @click="cancelAllOrders">{{ t('trade.cancel_all') }}</button>
    </div>

    <div v-if="activeBottomTab === 'orders'" class="order-section">
      <!-- P0 空态 (无委托时) -->
      <EmptyState
        v-if="orderList.length === 0"
        preset="list"
        :title="t('trade.empty_orders_title')"
        :desc="t('trade.empty_orders_desc')"
        size="sm"
      />
      <div v-else class="order-list">
        <!-- 卡片重排 (P0 比例调优 v2): 参考主流交易所 3 层布局
             · 第1层 交易对 + 3 chip + 时间 + 撤单 (合并原 row-1 + row-2)
             · 第2层 价格(大字 1.4 权重) + 数量 + 总额 (总额上移)
             · 第3层 进度条 内联 + 已成交文字标签 -->
        <div class="order-item" v-for="(o, i) in orderList" :key="i">
          <!-- 第1层 -->
          <div class="o-row-1">
            <span class="o-pair">{{ o.pair }}</span>
            <span class="o-tag limit-tag">{{ t('trade.limit') }}</span>
            <span :class="['o-tag', o.side === 'buy' ? 'buy-tag' : 'sell-tag']">{{ o.side === 'buy' ? t('trade.side.buy') : t('trade.side.sell') }}</span>
            <span :class="['o-status-pill', statusMeta(o.status).cls]">{{ statusMeta(o.status).text }}</span>
            <span class="o-time">{{ formatTime(o.time) }}</span>
            <!--
              查看订单进度小图标 — 跟撤单按钮同高, 极简 ⓘ 风格.
              用户需求 2026-05-12: '用户只要感知 ui 点击了功能就行', 不需要醒目色块.
            -->
            <button
              v-if="o.isMatch && o.uuid"
              :class="['o-info-btn', { active: expandedOrderIdx === i }]"
              :title="expandedOrderIdx === i ? '收起进度' : '查看进度'"
              @click="toggleExpand(i)">ⓘ</button>
            <button class="o-cancel-btn"
                    v-if="o.status === 'active' || o.status === 'partial'"
                    @click="cancelOrder(i)" :title="t('order.cancel_order')">{{ t('order.cancel_order') }}</button>
          </div>

          <!-- 第2层: 价格大字 + 数量 + 总额 -->
          <div class="o-row-3">
            <div class="o-col o-col-price">
              <div class="o-col-label">{{ t('trade.col.order_price') }}</div>
              <div class="o-col-value-lg" :class="o.side">{{ formatOrderBookPrice(o.btcPrice) }}</div>
            </div>
            <div class="o-col">
              <div class="o-col-label">{{ t('order.commit_amount') }}</div>
              <div class="o-col-value">{{ getAmountNumber(o.amount) }}</div>
            </div>
            <div class="o-col">
              <div class="o-col-label">{{ t('trade.col.order_total') }}</div>
              <div class="o-col-value">{{ getOrderTotal(o) }}</div>
            </div>
          </div>

          <!-- 第3层: 进度条 内联 (已成交 X / Total ████ X%) — 仅 active/partial 显示 -->
          <div class="o-progress" v-if="o.status === 'active' || o.status === 'partial'">
            <span class="o-progress-label">{{ t('trade.filled_label', { n: getFilledNumber(o.filled) }) }}</span>
            <div class="o-progress-bar">
              <div :class="['o-progress-fill', o.status === 'partial' ? 'partial' : 'pending']"
                   :style="{ width: (o.fillPct || 0) + '%' }"></div>
            </div>
            <span class="o-progress-pct">{{ o.fillPct || 0 }}%</span>
          </div>

          <!--
            订单进度面板 — 点击第 1 层 ⓘ 按钮展开.
            集成原则 (2026-05-12 "用户只要感知 ui 点击了功能就行"): 入口极简, 不占独立行.
            打开后 SwapStagesPanel 调后端获取最新进度 (8s 轮询, 终态自动停).
          -->
          <div v-if="o.isMatch && o.uuid && expandedOrderIdx === i" class="o-通道-stages">
            <SwapStagesPanel
              :contract-url="o.uuid"
              :summary="o.summary ?? null"
              :auto-refresh-ms="8000"
            />
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="activeBottomTab === 'history'" class="history-section">
      <!-- 表头 -->
      <div class="history-header">
        <div class="h-col time-col">{{ t('common.time') }}</div>
        <div class="h-col side-col">{{ t('common.direction') }}</div>
        <div class="h-col price-col">{{ t('common.price') }}({{ fiat.code.value }})</div>
        <div class="h-col amount-col">{{ t('trade.col.amount_dex') }}</div>
      </div>
      
      <!-- 成交列表 -->
      <div class="history-list">
        <div class="history-item" v-for="(h, i) in tradeHistory" :key="i">
          <div class="h-col time-col">{{ formatTradeTime(h.time) }}</div>
          <div class="h-col side-col">
            <span :class="['h-side', h.side]">{{ h.side === 'buy' ? t('trade.side.buy') : t('trade.side.sell') }}</span>
          </div>
          <div class="h-col price-col" :class="h.side">{{ formatOrderBookPrice(h.btcPrice) }}</div>
          <div class="h-col amount-col">{{ getAmountNumber(h.amount) }}</div>
        </div>
      </div>
      
      <button class="history-btn" @click="router.push('/history')">{{ t('trade.history_view_all') }}</button>
    </div>

    <!-- 自定义数字键盘: 点数量/金额输入框时弹起, 不调起系统软键盘 -->
    <NumericKeypad
      :visible="keypadField === 'dex'"
      :value="dexQuantityRaw"
      :title="t('trade.dlg.amount_dex_title')"
      :max-decimals="8"
      @update:value="onKeypadDex"
      @close="closeKeypad"
    />
    <NumericKeypad
      :visible="keypadField === 'cny'"
      :value="cnyBudgetRaw"
      :title="t('trade.dlg.amount_cny_title')"
      :max-decimals="2"
      @update:value="onKeypadCny"
      @close="closeKeypad"
    />

    </PullToRefresh>

    <!-- 订单类型选择 BottomSheet -->
    <BottomSheet v-model:visible="showOrderTypeSheet" :title="t('order.order_type')">
      <div class="bs-options">
        <div
          v-for="opt in orderTypeOptions"
          :key="opt.value"
          :class="['bs-opt', { active: orderType === opt.value }]"
          @click="orderType = opt.value; showOrderTypeSheet = false">
          <span>{{ opt.label }}</span>
          <span v-if="orderType === opt.value" class="bs-check">✓</span>
        </div>
      </div>
    </BottomSheet>

    <!-- 下单确认 BottomSheet -->
    <BottomSheet v-model:visible="showConfirmSheet" :title="t('trade.confirm_order')">
      <div class="bs-confirm">
        <div class="bs-confirm-row"><span>{{ t('common.direction') }}</span><span :style="{ color: tradeSide === 'buy' ? 'var(--green)' : 'var(--red)' }">{{ tradeSide === 'buy' ? t('trade.side.buy') : t('trade.side.sell') }}</span></div>
        <div class="bs-confirm-row"><span>{{ t('market.pair') }}</span><span>{{ pairDisplay }}</span></div>
        <div class="bs-confirm-row"><span>{{ t('common.type') }}</span><span>{{ orderTypeLabel }}</span></div>
        <div class="bs-confirm-row"><span>{{ t('common.amount') }}</span><span>{{ formattedDexQuantity || '—' }} DEMO</span></div>
        <div class="bs-confirm-row"><span>{{ t('common.fiat_amount') }}</span><span>{{ fiat.fromCny(parseFloat(cnyBudget) || 0, { fractionDigits: 2 }) }}</span></div>
        <div class="bs-confirm-row fee-highlight"><span>{{ t('trade.fee_label') }}</span><span>≈ {{ fiat.fromCny(parseFloat(estimatedFee) || 0, { fractionDigits: 2 }) }}</span></div>
        <button :class="['bs-confirm-btn', tradeSide]" @click="confirmAndPlace">{{ tradeSide === 'buy' ? t('trade.confirm_buy') : t('trade.confirm_sell') }}</button>
      </div>
    </BottomSheet>

    <!-- 下单成功动画 -->
    <Transition name="success-pop">
      <div v-if="showSuccess" class="success-overlay" @click="showSuccess = false">
        <div class="success-ring">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#19C37D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        <span class="success-text">{{ t('trade.success_placed') }}</span>
      </div>
    </Transition>

    <!-- 交易对选择器 BottomSheet (通用) -->
    <BottomSheet v-model:visible="showPairSelector" :title="t('trade.choose_pair')">
      <div class="pair-selector">
        <div class="ps-search">
          <input v-model="pairSearchQuery" type="text" :placeholder="t('trade.search_pair_placeholder')" class="ps-input" />
        </div>
        <div class="ps-tabs">
          <span :class="['ps-tab', { active: pairFilterTab === 'all' }]" @click="pairFilterTab = 'all'">{{ t('common.all') }}</span>
          <span :class="['ps-tab', { active: pairFilterTab === 'fav' }]" @click="pairFilterTab = 'fav'">{{ t('home.tab.fav') }}</span>
          <span :class="['ps-tab', { active: pairFilterTab === 'btc' }]" @click="pairFilterTab = 'btc'">BTC</span>
        </div>
        <div class="ps-list">
          <div
            v-for="p in filteredPairList"
            :key="p.symbol"
            class="ps-item"
            :class="{ active: pairDisplay === p.symbol }"
            @click="selectPair(p)">
            <div class="ps-left">
              <!--
                修 (用户反馈): pair 选择器之前只有 DEMO 有真 logo, SATX/PIZZA 等
                掉到字符占位 (CG URL 多半 404). 加 kind="brc20" 触发 UniSat CDN 兜底,
                让所有 BRC-20 ticker 都能拿到统一图标.
              -->
              <TokenIcon :symbol="(p.symbol.split('/')[0] || p.symbol)" kind="brc20" :size="28" />
              <div class="ps-left-text">
                <span class="ps-name">{{ p.symbol }}</span>
                <span class="ps-vol">{{ t('trade.vol_24h_label', { v: p.vol }) }}</span>
              </div>
            </div>
            <div class="ps-right">
              <span class="ps-price">{{ p.price }}</span>
              <span :class="['ps-chg', p.chgVal >= 0 ? 'green' : 'red']">{{ p.chg }}</span>
            </div>
          </div>
        </div>
      </div>
    </BottomSheet>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick, onUnmounted, defineAsyncComponent } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { api, isBackendEnabled, type SwapOrderSummary } from '../api/backend'
import { authApi, isAuthed } from '../api/auth'
// 修复: 原来 import from walletProxy 绕过了 walletService 的 tripwire 检查 + audit 日志.
// 改走 walletService.signMessage — 若钱包自动锁定 (tripped) 会正确拒绝签名.
import { signMessage as walletSignMessage } from '../wallet/local/walletService'
import NumericKeypad from '../components/NumericKeypad.vue'
import BottomSheet from '../components/BottomSheet.vue'
import PullToRefresh from '../components/PullToRefresh.vue'
import EmptyState from '../components/EmptyState.vue'
import TokenIcon from '@/components/TokenIcon.vue'
import { toast } from '../stores/useToastStore'
import { useModal } from '@/composables/useModal'
import { useFiat } from '../utils/useFiat'
import { useWalletStore } from '../stores/useWalletStore'
import { useOpenOrdersStore } from '../stores/useOpenOrdersStore'
import { useFavoritesStore } from '../stores/useFavoritesStore'
import { useChannelStore } from '../stores/useChannelStore'
import { usePriceStore } from '../stores/usePriceStore'
import { useTickersStore } from '../stores/useTickersStore'
import { haptic } from '../utils/haptic'
import { usePriceFlash } from '@/composables/usePriceFlash'
import { useT } from '@/i18n'

// 委托行展开的订单进度卡 — 只有点击 '查看订单进度' 的那一行才加载.
// 底层走 api.getContractState (通道合约状态), 文案对用户白话化.
const SwapStagesPanel = defineAsyncComponent(() => import('@/components/SwapStagesPanel.vue'))

// 内嵌迷你 K 线 — 默认折叠, 点开才加载 klinecharts (省首屏 chunk).
const KlineMiniChart = defineAsyncComponent(() => import('@/components/KlineMiniChart.vue'))

const { t } = useT()

// 原可切到 wasm 钱包直签合约 / 链上直读订单簿, 绕过 REST 中转.
//   USE_WASM_DIRECT  : placeOrder 走 window.dex.invokeContractV2_Demo 直签
//   USE_CHAIN_DIRECT : 订单簿 askRows/bidRows 走 window.dex.getDeployedContractStatus 直读
// [SAFETY-SCRUBBED] demo 永不走 WASM 直签合约 / 不直读链, 强制 false →
//   全量走后端兜底路径 (demo 未配置后端时即纯 mock, UI 照常渲染, 不发起任何交易).
const USE_WASM_DIRECT = false
const USE_CHAIN_DIRECT = false



const walletStore = useWalletStore()
// 演示通道资产 (即"演示链资产")
// 用户在交易页看到的"可用余额"应该是 L2 通道里能立即撮合的 BTC, 而非 L1 BRC-20 ticker.
const channelStore = useChannelStore()

const router = useRouter()
const route = useRoute()

// 交易方向
const tradeSide = ref<'buy' | 'sell'>('buy')
const setTradeSide = (side: 'buy' | 'sell') => {
  haptic.select()
  tradeSide.value = side
  recalcFromCny()
}

// 订单类型 (P31: enum 英文化, UI 显示通过 t() i18n)
type OrderType = 'limit' | 'market'
const orderType = ref<OrderType>('limit')
const orderTypeOptions = computed<{ value: OrderType; label: string }[]>(() => [
  { value: 'limit',  label: t('trade.order_type.limit') },
  { value: 'market', label: t('trade.order_type.market') },
])
const orderTypeLabel = computed(() =>
  orderType.value === 'limit' ? t('trade.order_type.limit') : t('trade.order_type.market')
)
const toggleOrderType = () => {
  orderType.value = orderType.value === 'limit' ? 'market' : 'limit'
}

// === 交易对选择器 (通用) ===
const showPairSelector = ref(false)
const pairSearchQuery = ref('')
const pairFilterTab = ref('all')

interface PairItem { symbol: string; price: string; chg: string; chgVal: number; vol: string; fav: boolean }

// 接 tickersStore — 删原 8 条硬编码假交易对 (DEMO/BTC 0.2891, ORDI/BTC 0.000645, ...).
// tickers 来自 api.listTickers (HomePage / MarketsPage 共享 store), 收藏走 favStore.
const tickersStore = useTickersStore()
const favStore = useFavoritesStore()
const allPairList = computed<PairItem[]>(() => {
  return tickersStore.tickers.map(tk => {
    const change = parseFloat(tk.change_24h) || 0
    const vol = parseFloat(tk.volume_24h) || 0
    let volDisp = vol.toFixed(2)
    if (vol >= 1e6) volDisp = (vol / 1e6).toFixed(2) + 'M'
    else if (vol >= 1e3) volDisp = (vol / 1e3).toFixed(2) + 'K'
    return {
      symbol: tk.symbol,
      price: tk.last_price,
      chg: (change >= 0 ? '+' : '') + change.toFixed(2) + '%',
      chgVal: change,
      vol: volDisp,
      fav: favStore.isFavorite(tk.symbol),
    }
  })
})
const filteredPairList = computed(() => {
  let list = allPairList.value
  if (pairFilterTab.value === 'fav') list = list.filter(p => p.fav)
  if (pairSearchQuery.value) {
    const q = pairSearchQuery.value.toUpperCase()
    list = list.filter(p => p.symbol.includes(q))
  }
  return list
})
function selectPair(p: PairItem) {
  pairDisplay.value = p.symbol
  showPairSelector.value = false
  const slug = p.symbol.replace('/', '-').toLowerCase()
  router.replace({ path: `/trade/${slug}` })
  haptic.tap()
}

// 交易对信息
const pairDisplay = ref('DEMO/BTC')
const currentSymbol = computed(() => {
  return route.params.symbol as string | undefined
})

// 已知 base 资产的标准大小写 (DEMO 是 lowercase 's', 其余全大写)
const BASE_CASE_MAP: Record<string, string> = {
  dex: 'DEMO',
  sats: 'SATS',
  ordi: 'ORDI',
  rats: 'RATS',
  pizza: 'PIZZA',
  mubi: 'MUBI',
  trac: 'TRAC',
  pipe: 'PIPE',
  ordx: 'ORDX',
}
function prettyBase(s: string): string {
  const lower = s.toLowerCase()
  return BASE_CASE_MAP[lower] || s.toUpperCase()
}

// 更新交易对显示 (支持 'dex-btc' / 'sats' / 'DEMO/BTC' 多种入参)
const updateTradingPair = (symbol: string | undefined) => {
  if (!symbol) {
    pairDisplay.value = 'DEMO/BTC'
    return
  }
  // 已是 BASE/QUOTE 格式
  if (symbol.includes('/')) {
    const [b, q] = symbol.split('/')
    pairDisplay.value = `${prettyBase(b)}/${q.toUpperCase()}`
    return
  }
  // base-quote 格式 (HomePage 跳转用)
  if (symbol.includes('-')) {
    const [b, q] = symbol.split('-')
    pairDisplay.value = `${prettyBase(b)}/${q.toUpperCase()}`
    return
  }
  // 单 symbol (MarketsPage 跳转用): 默认计价币 BTC
  pairDisplay.value = `${prettyBase(symbol)}/BTC`
}

// 初始化时根据路由参数设置交易对
if (currentSymbol.value) {
  updateTradingPair(currentSymbol.value)
}

// 价格相关
// tradeHistory 改为 ref, 接 WS market.trades.{pair} 实时推; 初始 mock 兜底无后端时显示
//: btcPrice 存 BTC 数值, 模板通过 formatOrderBookPrice() 响应式渲染 (跟随 useFiat)
const tradeHistory = ref<{ side: string; pair: string; btcPrice: number; amount: string; time: string | number; status: string; sparkline?: string }[]>([])
// e: removed mock fallback — 委托列表只保留 openOrdersStore 本地挂单,
// 链上 listMyOrders 真订单拉取延到 P80 (wasm 钱包提供 getUserContracts 时再补).
// 没数据时 UI 显示空态 "暂无委托", 不再走 listOrdersByAddress / listOrderBookMatch 兜底.
const restOrderList = ref<any[]>([])

// 共享挂单 store: K 线图直接挂单 + TradePage 委托列表 数据互通
const openOrdersStore = useOpenOrdersStore()

// 委托列表: 图上挂单 (新, 置顶) + mock 历史 (后端启用时会被 backend 数据替换)
//: btcPrice 存数值, 模板用 formatOrderBookPrice() 响应式渲染
const orderList = computed<any[]>(() => {
  const fromStore = openOrdersStore.orders.value.map((o: any) => ({
    storeId: o.id, // 用于撤单
    side: o.side,
    pair: o.pair,
    btcPrice: o.price,
    amount: `${o.qty.toLocaleString('en-US')} DEMO`,
    filled: `${o.filled} DEMO`,
    fillPct: o.qty > 0 ? Math.min(100, Math.round((o.filled / o.qty) * 100)) : 0,
    time: new Date(o.createdAt).toTimeString().slice(0, 5),
    status: o.status,
  }))
  return [...fromStore, ...restOrderList.value]
})
// orderList 增强类型: 兼容原 mock 字段 + 后端 uuid + 通道补充字段.
// isMatch/summary: 标识该行来自通道合约, 点击 '查看进度' 展开 SwapStagesPanel.
type OrderRow = {
  uuid?: string
  side: string
  pair: string
  btcPrice: number
  amount: string
  filled: string
  fillPct: number
  time: string
  status: string
  isMatch?: boolean
  summary?: SwapOrderSummary
}

// 后端订单 → UI 行 ( btcPrice 数值)
function backendOrderToRow(o: { id: string; side: string; price: string; amount: string; filled: string; status: string; created_at: string }): OrderRow {
  const amt = parseFloat(o.amount) || 0
  const fl = parseFloat(o.filled) || 0
  const pct = amt > 0 ? Math.min(100, Math.round((fl / amt) * 100)) : 0
  const px = parseFloat(o.price) || 0
  // pair 从全局 pairDisplay 取 (后端没在 BackendOrder 里返 pair, 我们按当前 pair 渲染)
  return {
    uuid: o.id,
    side: o.side,
    pair: pairDisplay.value,
    btcPrice: px,
    amount: `${amt.toFixed(2)} ${pairDisplay.value.split('/')[0]}`,
    filled: `${fl.toFixed(2)} ${pairDisplay.value.split('/')[0]}`,
    fillPct: pct,
    time: o.created_at ? new Date(o.created_at).toTimeString().slice(0, 5) : '--:--',
    status: o.status === 'open' ? 'active' : o.status,
  }
}

// SwapOrderSummary → OrderRow.
// pair 取当前 pairDisplay (后端不返 pair). side 按 sellAsset 是不是 base 推.
// 保留原始 summary 到 row.summary, 让 SwapStagesPanel 能预渲染避免闪烁.
function swapSummaryToRow(s: SwapOrderSummary): OrderRow {
  const [base] = pairDisplay.value.split('/')
  const isSell = s.sellAsset === base
  // 价格 = quote per base. side=sell → price = buy/sell; side=buy → price = sell/buy.
  const px = isSell
    ? s.sellAmount > 0 ? s.buyAmount / s.sellAmount : 0
    : s.buyAmount > 0 ? s.sellAmount / s.buyAmount : 0
  const amtSats = isSell ? s.sellAmount : s.buyAmount
  const filledSats = isSell
    ? s.sellAmount - s.sellRemaining
    : (() => {
        // buy 单: 已成交比例同步 sellRemaining/sellAmount.
        if (s.sellAmount <= 0) return 0
        const pct = (s.sellAmount - s.sellRemaining) / s.sellAmount
        return Math.round(s.buyAmount * pct)
      })()
  const amt = amtSats / 1e8
  const fl = filledSats / 1e8
  const pct = amtSats > 0 ? Math.min(100, Math.round((filledSats / amtSats) * 100)) : 0
  const baseLabel = pairDisplay.value.split('/')[0]
  const statusMap: Record<string, string> = { open: 'active', closed: 'filled', expired: 'cancelled' }
  return {
    uuid: s.contractUrl,
    side: isSell ? 'sell' : 'buy',
    pair: pairDisplay.value,
    btcPrice: px,
    amount: `${amt.toFixed(2)} ${baseLabel}`,
    filled: `${fl.toFixed(2)} ${baseLabel}`,
    fillPct: pct,
    time: s.deployTime ? new Date(s.deployTime * 1000).toTimeString().slice(0, 5) : '--:--',
    status: statusMap[s.status ?? 'open'] ?? 'active',
    isMatch: true,
    summary: s,
  }
}

async function loadMyOrders() {
  // [SAFETY-SCRUBBED] 原走 window.dex.getDeployedContracts / getAddressStatusInContract
  // 从真实节点逐合约读用户挂单。demo 不连任何真实链/WASM 钱包, 直接置空 (我的挂单走本地 mock store)。
  void walletStore
  restOrderList.value = [] as any
}

const cancelOrder = async (i: number) => {
  const row = orderList.value[i] as OrderRow & { storeId?: string; isMatch?: boolean }
  // 1. 图上挂单 (store): 直接 store.remove, K 线页 chartOrders 会自动联动
  if (row?.storeId) {
    openOrdersStore.remove(row.storeId)
    return
  }
  // 2. 后端订单
  if (isBackendEnabled() && row?.uuid) {
    const addr = walletStore.account?.address
    if (!addr) {
      console.warn('[TradePage] cancelOrder requires imported wallet')
      restOrderList.value.splice(restOrderList.value.indexOf(row as any), 1)
      return
    }
    try {
      // 区分通道单 vs legacy. 通道单的 row.uuid 实际是 contractUrl
      // (见 swapSummaryToRow), 走新撤单端点; legacy/PSBT 单仍走老路径 (currently 410).
      if (row.isMatch) {
        // 撤单走 wasm: 通道单的 row.uuid 就是 contractUrl, 优先走
        // window.dex.invokeContract_Demo 钱包直签 → 合约 refund() 退回用户,
        // 不走后端 REST 软撤:
        //   invokeContract_Demo(contractUrl, JSON.stringify({action:'refund'}), feeRate)
        // wasm 未注入 / 调用失败 → fallback 老 api.cancelLimitMatch REST (保兼容).
        try {
          // [SAFETY-SCRUBBED] wasm 钱包直签合约 refund() 退回用户的路径已移除。
          // demo 不连任何 WASM 钱包/合约, 直接抛出 → 走下面诚实的"撤单暂不可用"提示。
          throw new Error('demo: 链上撤单不可用 (未连节点/合约)')
        } catch (wasmErr) {
          // 砍中心化软撤(不要假): wasm refund 失败=链上合约未就绪或钱包未注入,
          // 诚实报错, 不走中心化 REST 软撤. 链+合约就绪后撤单即退回用户.
          const m = (wasmErr as Error).message || String(wasmErr)
          console.warn('[TradePage] cancelOrder wasm refund 失败:', m)
          toast.warn('链上合约未就绪, 撤单暂不可用 (等 L2 出块后自动开通)')
          return
        }
      } else {
        await api.cancelOrder(row.uuid, addr)
      }
      await loadMyOrders()
      return
    } catch (e) {
      console.warn('[TradePage] cancelOrder fail:', e)
      // Reuse existing i18n key (myListings.toast_cancel_failed has {err} slot)
      // to avoid touching all 12 locale files for one new string.
      toast.error(t('myListings.toast_cancel_failed', { err: (e as Error).message || 'unknown' }))
      return
    }
  }
  // 3. mock 兜底
  const idx = restOrderList.value.indexOf(row as any)
  if (idx >= 0) restOrderList.value.splice(idx, 1)
}
// ===== P0 委托区增强 (INLINE-ORDERS ) =====
function statusMeta(status: string): { text: string; cls: string } {
  switch (status) {
    case 'active':    return { text: t('trade.status.pending'),   cls: 'status-pending' }
    case 'partial':   return { text: t('trade.status.partial'),   cls: 'status-partial' }
    case 'filled':    return { text: t('trade.status.filled'),    cls: 'status-filled' }
    case 'cancelled': return { text: t('trade.status.cancelled'), cls: 'status-cancelled' }
    default:          return { text: status || t('trade.status.unknown'), cls: 'status-pending' }
  }
}
function getOrderTotal(o: any): string {
  //: 委托总额 = btcPrice * amount, 通过 formatOrderBookPrice() 响应式走 fiat
  const px = typeof o.btcPrice === 'number' ? o.btcPrice : parseFloat(String(o.btcPrice ?? '0'))
  const amtStr = String(o.amount ?? '')
  const amt = parseFloat(amtStr.replace(/[^\d.\-]/g, ''))
  if (!isFinite(px) || !isFinite(amt) || px <= 0 || amt <= 0) return '—'
  return formatOrderBookPrice(px * amt)
}
const modal = useModal()
async function cancelAllOrders() {
  const cancelable = orderList.value.filter((o: any) => o.status === 'active' || o.status === 'partial')
  if (cancelable.length === 0) return
  const ok = await modal.confirmSimple({
    title: t('trade.cancel_dlg.title'),
    message: t('trade.cancel_dlg.message', { n: cancelable.length }),
    confirmText: t('trade.cancel_dlg.confirm'),
    danger: true,
  })
  if (!ok) return
  // 从后往前撤 避免 splice 索引漂移
  const indexes: number[] = []
  orderList.value.forEach((o: any, i: number) => {
    if (o.status === 'active' || o.status === 'partial') indexes.push(i)
  })
  for (let k = indexes.length - 1; k >= 0; k--) {
    try { await cancelOrder(indexes[k]) } catch (e) { console.warn('[TradePage] cancelAll item fail:', e) }
  }
}

const formatTime = (timeStr: string) => {
  if (!timeStr) return '--:--'
  // 简单格式化时间，如果是HH:MM格式，添加日期
  if (timeStr.includes('/')) return timeStr
  const now = new Date()
  const month = (now.getMonth() + 1).toString().padStart(2, '0')
  const day = now.getDate().toString().padStart(2, '0')
  return `${month}/${day} ${timeStr}`
}
const getAmountNumber = (amountStr: string) => {
  if (!amountStr) return '0'
  return amountStr.split(' ')[0] || '0'
}
const getFilledNumber = (filledStr: string) => {
  if (!filledStr) return '0'
  return filledStr.split(' ')[0] || '0'
}
const formatTradeTime = (timeVal: string | number) => {
  if (timeVal == null || timeVal === '') return '--:--'
  // WS 推 Unix ms, mock 是 'HH:mm' 字符串, 两种都得吃
  if (typeof timeVal === 'number') {
    const d = new Date(timeVal)
    return d.toTimeString().slice(0, 5) // HH:mm
  }
  if (timeVal.includes(':')) return timeVal
  return timeVal
}

// 当前交易对 BTC 计价 — 接 tickersStore (api.listTickers 行情).
// 找不到 ticker 时保持上次值或 0; URL ?price= 查询参数仍可覆盖 (深度图跳转传值).
//
// 2026-05-13 fix: 用户手动改价 (isEditingPrice / selectOrderBookPrice) 后
// userPriceTouched=true, ticker watcher 不再覆盖. 这样新交易对 ticker.last_price=0
// 不会把用户输入抹成 0; 用户也能 main maker 第一笔挂出市场价.
const currentPriceBTC = ref(0)
const userPriceTouched = ref(false)
function syncCurrentPriceFromTicker() {
  if (userPriceTouched.value) return
  const tk = tickersStore.tickers.find(x => x.symbol === pairDisplay.value)
  const v = tk ? parseFloat(tk.last_price) : NaN
  if (Number.isFinite(v) && v > 0) currentPriceBTC.value = v
}
// 切交易对回到 ticker-跟随模式 — 让用户在新 pair 重新看实时价
watch(() => pairDisplay.value, () => { userPriceTouched.value = false })
watch(
  () => [pairDisplay.value, tickersStore.tickers] as const,
  () => syncCurrentPriceFromTicker(),
  { immediate: true, deep: true },
)

// === 限价输入 (2026-05-13) ===
// priceInputRaw: 用户在 fiat (CNY/USD/...) 单位下键入的字符串
// onLimitPriceInput: 反向算 BTC = inputFiat / btcCnyRate (CNY) 或对应 fiat 汇率
const isEditingPrice = ref(false)
const priceInputRef = ref<HTMLInputElement | null>(null)
const priceInputRaw = ref('')
// 进入编辑态时把当前 BTC 价折算成 fiat 数字预填
watch(isEditingPrice, async (editing) => {
  if (editing) {
    if (currentPriceBTC.value > 0) {
      // BTC → 当前 fiat 数值 (无符号)
      const c = fiat.code.value
      let displayNum = 0
      if (c === 'BTC') displayNum = currentPriceBTC.value
      else if (c === 'SATS') displayNum = currentPriceBTC.value * 1e8
      else displayNum = currentPriceBTC.value * btcCnyRate.value * (c === 'CNY' ? 1 : (priceStore.bySymbol('BTC') as any)?.prices?.[c.toLowerCase()] / (priceStore.bySymbol('BTC') as any)?.cny || 1)
      priceInputRaw.value = displayNum > 0 ? displayNum.toString() : ''
    } else {
      priceInputRaw.value = ''
    }
    await nextTick()
    priceInputRef.value?.focus()
  }
})
// 反向: fiat 输入 → BTC 价
function onLimitPriceInput() {
  // 只允许数字 + 一个小数点
  priceInputRaw.value = priceInputRaw.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
  const v = parseFloat(priceInputRaw.value)
  if (!Number.isFinite(v) || v <= 0) return
  const c = fiat.code.value
  let btc = 0
  if (c === 'BTC') btc = v
  else if (c === 'SATS') btc = v / 1e8
  else if (c === 'CNY') btc = v / btcCnyRate.value
  else {
    // 其它 fiat: 通过 priceStore vs_currency 查 1 BTC = ? 当前货币
    const lc = c.toLowerCase()
    const rate = (priceStore.bySymbol('BTC') as any)?.prices?.[lc] ?? 0
    btc = rate > 0 ? v / rate : 0
  }
  if (btc > 0) {
    currentPriceBTC.value = btc
    userPriceTouched.value = true
    // 用户手动改价后, 同步重算 cny / dex 关联值
    if (cnyBudget.value && parseFloat(cnyBudget.value) > 0) {
      recalcFromCny()
    } else if (dexQuantityRaw.value && parseFloat(dexQuantityRaw.value.replace(/,/g, '')) > 0) {
      recalcFromDex()
    }
  }
}
// : 价格闪烁脉冲 — 涨绿跌红 0.6s 动画
const priceFlashClass = usePriceFlash(() => currentPriceBTC.value)
// v3.3 显示层 fiat: 内部统一用 CNY 作为业务基准, 显示时通过 fiat.fromCny 转当前货币
const fiat = useFiat()
// 接 BTC/CNY: usePriceStore (CoinGecko 30s 轮询).
// 值未拉到时 fallback 710_000 估算 (≈¥710K/BTC), 避免界面崩.
const priceStore = usePriceStore()
const BTC_CNY_FALLBACK = 710_000
const btcCnyRate = computed<number>(() => {
  const v = priceStore.bySymbol('BTC')?.cny
  return Number.isFinite(v) && (v as number) > 0 ? (v as number) : BTC_CNY_FALLBACK
})

//: 订单簿 / 当前价 / 中间价 全部走 fiat 响应式 —
// 切换计价单位 (CNY/USD/JPY/BTC/SATS) 时订单簿所有价格 & 表头跟随联动.
// askRows/bidRows/tradeHistory 内部保留 btcPrice (number), 渲染层用 formatOrderBookPrice()
function formatOrderBookPrice(btc: number): string {
  const native = fiat.isNative.value
  // BTC/SATS: 走默认精度 (BTC 8 位 / SATS 0 位)
  if (native) return fiat.fromBtc(btc)
  // Fiat: 小额 4 位, 大额 2 位
  const approx = fiat.toFiatNumber(btc * btcCnyRate.value)
  const digits = approx < 1 ? 4 : 2
  return fiat.fromBtc(btc, { fractionDigits: digits })
}
const currentPriceDisplay = computed(() => formatOrderBookPrice(currentPriceBTC.value))

// 订单簿中间价
// 2026-05-15 fix: 不能 fallback 到 currentPriceBTC (用户表单输入价),
// 否则用户改输入框价格时, 订单簿头部跟着变, 像「用户输入影响行情」 — 错的.
// 双边都有 → 中位价; 单边 → 该边价; 全空 → ticker 实时价 → 否则 0 (UI 兜底).
const midPriceBTC = computed(() => {
  const asks = askRows.value
  const bids = bidRows.value
  if (asks.length > 0 && bids.length > 0) {
    const askPrice = asks[asks.length - 1]?.btcPrice ?? 0
    const bidPrice = bids[0]?.btcPrice ?? 0
    return (askPrice + bidPrice) / 2
  }
  if (asks.length > 0) return asks[asks.length - 1]?.btcPrice ?? 0
  if (bids.length > 0) return bids[0]?.btcPrice ?? 0
  // 全空盘口 → 取 ticker last_price (与 currentPriceBTC 独立, 不受用户输入影响)
  const tk = tickersStore.tickers.find(x => x.symbol === pairDisplay.value)
  const last = tk ? parseFloat(tk.last_price) : NaN
  return Number.isFinite(last) && last > 0 ? last : 0
})

const midPriceDisplay = computed(() => formatOrderBookPrice(midPriceBTC.value))

// 中间价变化趋势 (跟买卖单颜色)
// ⚠ watch(midPriceBTC, ...) 在 setup 同步阶段注册时 vue 会立即调一次 computed getter
//   抓基线值, 而 midPriceBTC 依赖的 askRows / bidRows 在 940+ 行才声明 (TDZ),
//   所以必须把 watch 推迟到 onMounted (此时所有 ref 都已声明完毕).
const priceTrend = ref<'up' | 'down' | 'neutral'>('neutral')
const priceFlash = ref(false)
let _prevMid: number | null = null
let _flashTimer: ReturnType<typeof setTimeout> | null = null
onMounted(() => {
  // 初始趋势: 用 24h 涨跌方向着色, 避免首帧永远 neutral (黑色)
  const c24 = parseFloat(change24h.value)
  if (c24 > 0) priceTrend.value = 'up'
  else if (c24 < 0) priceTrend.value = 'down'

  watch(midPriceBTC, (v) => {
    if (_prevMid === null) { _prevMid = v; return }
    if (Math.abs(v - _prevMid) < 1e-12) return
    priceTrend.value = v > _prevMid ? 'up' : 'down'
    _prevMid = v
    // 闪烁高亮 0.6s
    priceFlash.value = false
    requestAnimationFrame(() => { priceFlash.value = true })
    if (_flashTimer) clearTimeout(_flashTimer)
    _flashTimer = setTimeout(() => { priceFlash.value = false }, 600)
  })
})

// 24小时变化 — 接 tickersStore.tickers (来自 /markets/tickers, change_24h 是
// -1~1 范围的小数, 后端缺失则 0). 没数据 fallback 显示 '—'.
// 之前是硬编码 '-0.95%' mock, 现在跟随行情联动.
const change24h = computed(() => {
  const tk = tickersStore.tickers.find(x => x.symbol === pairDisplay.value)
  if (!tk) return '—'
  const c = parseFloat(tk.change_24h)
  if (!Number.isFinite(c)) return '—'
  // change_24h 是小数 (0.0523 = +5.23%); 显示百分号
  const pct = c * 100
  return (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%'
})
const changeColor = computed(() => {
  if (change24h.value === '—') return 'var(--text-secondary)'
  return change24h.value.startsWith('-') ? 'var(--red)' : 'var(--green)'
})

// 预算输入
const cnyBudget = ref('100.00')
const cnyBudgetRaw = ref('100.00')
// 余额来源: useChannelStore.assets (演示通道资产)
// dex-api 路由: GET /demo-api/channels/assets?address={addr} (演示数据)
// 用户挂买卖单时"可用余额"= L2 通道内能立即撮合的 BTC, 单位 satoshi → 除 1e8 转 BTC.
// 钱包未连或通道未开时为 0, 不会再走老 useAssetStore 的 mock/dex-api 配错路径.
const availableBTC = computed<number>(() => {
  const a = channelStore.assets.find(x => {
    const s = (x.symbol || '').toUpperCase()
    return s === 'BTC' || s === 'DEMO'
  })
  const rawSats = a ? a.amountSat : 0
  // 扣掉本钱包 active 通道 maker 卖出还没成交的 BTC sats.
  // 用户挂买单 (side=buy, sellAsset=BTC) 时 sellRemaining 是 BTC sats 锁仓量;
  // 卖单 (side=sell) 锁的是 DEMO 不在这里扣. backend /channels/assets 是 indexer 视角
  // 不知道 off-chain maker lock, 前端 orderList (loadMyOrders) 已经拉到 own 单, 这里聚合.
  let lockedSats = 0
  for (const o of orderList.value as any[]) {
    if (!o?.isMatch) continue
    if (o.status !== 'active' && o.status !== 'partial') continue
    const s = o.summary
    if (!s) continue
    // BTC-locking 单: 用户作为 maker 押 BTC 等被吃. sellAsset 必须是 BTC.
    const sellSym = String(s.sellAsset || '').toUpperCase()
    if (sellSym !== 'BTC') continue
    const rem = Number(s.sellRemaining || 0)
    if (rem > 0) lockedSats += rem
  }
  const netSats = Math.max(0, rawSats - lockedSats)
  return netSats / 1e8
})
const dexQuantity = ref('')
const dexQuantityRaw = ref('')

// 编辑状态
const isEditingDex = ref(false)
const isEditingCny = ref(false)
const dexInputRef = ref<HTMLInputElement | null>(null)
const cnyInputRef = ref<HTMLInputElement | null>(null)

// 防止递归调用的标志
const isUpdating = ref(false)

// 计算值
const btcSpend = computed(() => {
  const cny = parseFloat(cnyBudget.value) || 0
  return cny / btcCnyRate.value
})

const cnySpend = computed(() => {
  return parseFloat(cnyBudget.value) || 0
})

const estimatedQuantity = computed(() => {
  // 铭文代币最小单位 1 (不可分割), 向下取整
  // 2026-05-14 fix: 价格 0 时回退 0 而非 Infinity (新交易对 last_price=0
  // 时滑块 25/50/100% 会让 dexQuantity 显示 "Infinity" 阻止下单)
  const price = currentPriceBTC.value
  if (!Number.isFinite(price) || price <= 0) return 0
  const raw = btcSpend.value / price
  if (!Number.isFinite(raw) || raw <= 0) return 0
  return Math.max(1, Math.floor(raw))
})

// 格式化显示值 (整数 + 千分位逗号)
// 2026-05-14 fix: 加 Number.isFinite 拦截 "Infinity" / 负值 — parseFloat 任何
// 旧脏值都回退到 "0" 而不是直接 Math.floor(Infinity)=Infinity 渲染出来
const formattedDexQuantity = computed(() => {
  const cleanValue = dexQuantity.value.replace(/,/g, '')
  const num = parseFloat(cleanValue)
  if (!Number.isFinite(num) || num <= 0) return '0'
  return Math.floor(num).toLocaleString('en-US')
})

// 数字越长字号越小, 保证完整显示不被截断 (用户偏好: 不要 ... 省略)
function pickFontClass(text: string): string {
  const len = (text || '').length
  if (len <= 8)  return ''           // 默认 xl
  if (len <= 11) return 'size-mid'   // lg
  if (len <= 14) return 'size-sm'    // md
  return 'size-tiny'                 // sm (15+ 位仍完整可见)
}
const dexQuantityFontClass = computed(() => pickFontClass(formattedDexQuantity.value))

const formattedCnySpend = computed(() => {
  const num = cnySpend.value
  // 大数加千分位; 始终 2 位小数
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
})
const cnyFontClass = computed(() => pickFontClass(formattedCnySpend.value))

// 余额相关 — 买入侧的"法币购买力"= 用户 BTC 余额 × 实时 BTC/CNY 价.
// 接: availableBTC (channelStore.assets) × btcCnyRate (priceStore CoinGecko 30s 行情).
// BTC 余额 0 → 购买力 0, 不再硬编码 50000 / 0 死值.
const availableCNY = computed<number>(() => availableBTC.value * btcCnyRate.value)

// 余额显示计算
const availableBalanceDisplay = computed(() => {
  if (tradeSide.value === 'buy') {
    return fiat.fromCny(availableCNY.value, { fractionDigits: 2 })
  } else {
    // 卖出时显示BTC余额，减少小数位数
    const btc = availableBTC.value
    if (btc >= 1000) {
      return `${btc.toFixed(2)} DEMO`
    } else if (btc >= 1) {
      return `${btc.toFixed(3)} DEMO`
    } else if (btc >= 0.01) {
      return `${btc.toFixed(4)} DEMO`
    } else {
      return `${btc.toFixed(6)} DEMO`
    }
  }
})

const maxTradeLabel = computed(() => {
  return tradeSide.value === 'buy' ? t('trade.max_buy') : t('trade.max_sell')
})

const maxTradeAmountDisplay = computed(() => {
  if (tradeSide.value === 'buy') {
    // 最大可买 = 可用CNY / (BTC价格 * 汇率)
    // 2026-05-13 fix: 无价时显示 "—" 而不是 Infinity
    const denom = currentPriceBTC.value * btcCnyRate.value
    if (!Number.isFinite(denom) || denom <= 0) return '— DEMO'
    const maxDex = availableCNY.value / denom
    if (!Number.isFinite(maxDex) || maxDex <= 0) return '0 DEMO'
    // 动态调整小数位数
    if (maxDex >= 1000) {
      return `${maxDex.toFixed(2)} DEMO`
    } else if (maxDex >= 1) {
      return `${maxDex.toFixed(3)} DEMO`
    } else if (maxDex >= 0.01) {
      return `${maxDex.toFixed(4)} DEMO`
    } else {
      return `${maxDex.toFixed(6)} DEMO`
    }
  } else {
    // 最大可卖 = 可用BTC余额
    const btc = availableBTC.value
    if (btc >= 1000) {
      return `${btc.toFixed(2)} DEMO`
    } else if (btc >= 1) {
      return `${btc.toFixed(3)} DEMO`
    } else if (btc >= 0.01) {
      return `${btc.toFixed(4)} DEMO`
    } else {
      return `${btc.toFixed(6)} DEMO`
    }
  }
})

// 根据DEMO数量重新计算CNY预算
const recalcFromDex = () => {
  if (isUpdating.value) return
  isUpdating.value = true
  
  try {
    const cleanValue = dexQuantityRaw.value.replace(/,/g, '')
    const dex = parseFloat(cleanValue) || 0
    const cny = dex * currentPriceBTC.value * btcCnyRate.value
    cnyBudget.value = cny.toFixed(2)
    cnyBudgetRaw.value = cny.toFixed(2)
    
    dexQuantity.value = dex.toString()
    
    updateSliderFromBudget()
  } finally {
    setTimeout(() => {
      isUpdating.value = false
    }, 0)
  }
}

// DEMO输入处理
const onDexInput = () => {
  dexQuantityRaw.value = dexQuantityRaw.value.replace(/[^\d,.]/g, '')
  recalcFromDex()
}

// === 自定义数字键盘 ===
// keypadField 记录当前哪个字段在被编辑, 点输入框设为 'dex'/'cny',
// 点挥开蒙层或完成设为 null. 同一时间只会有一个键盘可见.
const keypadField = ref<'dex' | 'cny' | null>(null)
function openDexKeypad() { keypadField.value = 'dex'; isEditingDex.value = true }
function openCnyKeypad()  { keypadField.value = 'cny';  isEditingCny.value  = true }
function closeKeypad()    { keypadField.value = null }
function onKeypadDex(v: string) {
  dexQuantityRaw.value = v
  // 复用原有 onDexInput 进行过滤 + 级联计算 (量 → 总额).
  onDexInput()
}
function onKeypadCny(v: string) {
  cnyBudgetRaw.value = v
  onCnyInput()
}

// CNY输入处理
const onCnyInput = () => {
  cnyBudgetRaw.value = cnyBudgetRaw.value.replace(/[^\d,.]/g, '')
  
  if (isUpdating.value) return
  isUpdating.value = true
  
  try {
    const cleanValue = cnyBudgetRaw.value.replace(/,/g, '')
    const cny = parseFloat(cleanValue) || 0
    cnyBudget.value = cny.toFixed(2)
    
    const dex = estimatedQuantity.value
    dexQuantity.value = dex.toString()
    dexQuantityRaw.value = dex.toString()
    
    updateSliderFromBudget()
  } finally {
    setTimeout(() => {
      isUpdating.value = false
    }, 0)
  }
}

// 根据CNY预算更新滑块位置
const updateSliderFromBudget = () => {
  const cny = parseFloat(cnyBudget.value) || 0
  const maxCNY = availableBTC.value * btcCnyRate.value
  if (maxCNY > 0) {
    sliderPercentage.value = Math.round((cny / maxCNY) * 100)
  }
}

// 初始化DEMO数量
const initDexQuantity = () => {
  const dex = estimatedQuantity.value
  dexQuantity.value = dex.toString()
  dexQuantityRaw.value = dex.toString()
}

// 滑块
const sliderPercentage = ref(0)
const sliderSteps = [
  { value: 0, label: '0%' },
  { value: 25, label: '25%' },
  { value: 50, label: '50%' },
  { value: 75, label: '75%' },
  { value: 100, label: '100%' }
]

const onSliderInput = () => {
  if (isUpdating.value) return
  isUpdating.value = true
  
  try {
    const percentage = sliderPercentage.value / 100
    const maxCNY = availableBTC.value * btcCnyRate.value
    const cny = maxCNY * percentage
    
    cnyBudget.value = cny.toFixed(2)
    cnyBudgetRaw.value = cny.toFixed(2)
    
    const dex = estimatedQuantity.value
    dexQuantity.value = dex.toString()
    dexQuantityRaw.value = dex.toString()
  } finally {
    setTimeout(() => {
      isUpdating.value = false
    }, 0)
  }
}

const setSliderValue = (value: number) => {
  sliderPercentage.value = value
  onSliderInput()
}

// 订单簿数据 —: 只存 btcPrice (number), 渲染层用 formatOrderBookPrice() 响应式.
// 修 (真实数据): 初始空数组. bindOrderBookFor() 调 backend.api.getDepth() 拿真订单簿,
// 订阅 WS market.depth.{pair} 实时增量. 无后端/无挂单时显示空态, 不再硬编码假深度
// (防误导用户看到不存在的盘口).
const askRows = ref<{ quantity: string; btcPrice: number; width: number }[]>([])
const bidRows = ref<{ quantity: string; btcPrice: number; width: number }[]>([])

// 深度选择
const depthOptions = ['0.1', '1', '10']
const depthIndex = ref(0)
const showDepthDropdown = ref(false)
const depthSelectWrapRef = ref<HTMLElement | null>(null)

const toggleDepth = () => {
  showDepthDropdown.value = !showDepthDropdown.value
}

// === 订单簿显示模式 (通用: 单按钮三态循环 both → bid → ask → both) ===
const depthMode = ref<'both' | 'ask' | 'bid'>('both')
const depthModeTitle = computed(() => {
  if (depthMode.value === 'both') return t('trade.depth_switch_to_bid')
  if (depthMode.value === 'bid') return t('trade.depth_switch_to_ask')
  return t('trade.depth_switch_to_both')
})
function cycleDepthMode() {
  depthMode.value = depthMode.value === 'both' ? 'bid' : depthMode.value === 'bid' ? 'ask' : 'both'
  haptic.tap()
}
// 一体模式各 5 档, 单边模式扩展到 10 档显示更多
const displayedAsks = computed(() => {
  return depthMode.value === 'ask' ? askRows.value.slice(0, 10) : askRows.value.slice(0, 5)
})
const displayedBids = computed(() => {
  return depthMode.value === 'bid' ? bidRows.value.slice(0, 10) : bidRows.value.slice(0, 5)
})

const selectDepth = (index: number) => {
  depthIndex.value = index
  showDepthDropdown.value = false
}

// 点击外部关闭下拉菜单
const handleClickOutside = (event: MouseEvent) => {
  if (showDepthDropdown.value && depthSelectWrapRef.value && !depthSelectWrapRef.value.contains(event.target as Node)) {
    showDepthDropdown.value = false
  }
}

// 添加全局点击事件监听
onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  // 预热 K 线页 chunk: 用户大概率会点 K 线, 提前 fetch
  if ('requestIdleCallback' in window) {
    (window as any).requestIdleCallback(() => {
      import('./TradeDepthViewPage.vue').catch(() => {})
    })
  } else {
    setTimeout(() => { import('./TradeDepthViewPage.vue').catch(() => {}) }, 1500)
  }
  // 拉 DEMO L2 通道资产 (availableBTC 余额来源). 钱包未连时 channelStore.loadAll 内部会走 mock 或直接返回, 不会抛.
  channelStore.loadAll().catch(() => {})
})

// 钱包地址变化时重新拉通道资产
watch(() => walletStore.account?.address, (addr, prev) => {
  if (addr && addr !== prev) channelStore.loadAll().catch(() => {})
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
})

// 底部标签 (P31: enum 英文化)
type BottomTab = 'orders' | 'history'
const activeBottomTab = ref<BottomTab>('orders')
// orderCount 自动跟 orderList 联动 (含 store 中的图上挂单 + mock + backend)
const orderCount = computed(() => orderList.value.filter((o: any) => o.status === 'active' || o.status === 'partial').length)

const setBottomTab = (tab: BottomTab) => {
  haptic.tap()
  activeBottomTab.value = tab
}

// 通道委托行 '查看进度' 展开状态. 同时只允许展开一行 (空间有限, 避免轮询多卡).
// 切 tab/换 pair/取消订单时不显式 reset, 因 v-if 解绑会自动停子组件轮询.
const expandedOrderIdx = ref<number | null>(null)
function toggleExpand(i: number) {
  haptic.tap()
  expandedOrderIdx.value = expandedOrderIdx.value === i ? null : i
}

// 方法
const recalcFromCny = () => {
  if (isUpdating.value) return
  isUpdating.value = true
  
  updateSliderFromBudget()
  const dex = estimatedQuantity.value
  dexQuantity.value = dex.toLocaleString('en-US')
  dexQuantityRaw.value = dex.toLocaleString('en-US')
  
  setTimeout(() => {
    isUpdating.value = false
  }, 0)
}

// 路由 query 预填: 来自 TradeDepthViewPage 点 ask/bid 行 → /trade?side=buy&price=0.0123
//   side  : 'buy' | 'sell'
//   price : 字符串数值, 用 BTC 计价 (与 currentPriceBTC 同口径)
//   pair  : 'DEMO/BTC' 等, 仅做记录
function applyPrefillFromQuery() {
  const q = route.query
  const sideQ = String(q.side ?? '')
  if (sideQ === 'buy' || sideQ === 'sell') tradeSide.value = sideQ
  const priceQ = parseFloat(String(q.price ?? ''))
  if (priceQ > 0 && isFinite(priceQ)) currentPriceBTC.value = priceQ
}

// 初始化组件数据
onMounted(() => {
  applyPrefillFromQuery()
  recalcFromCny()
  initDexQuantity()
})

const selectOrderBookPrice = (btcPrice: number, qty?: string, side?: 'buy' | 'sell') => {
  haptic.tap()
  currentPriceBTC.value = btcPrice
  userPriceTouched.value = true // 2026-05-13 fix: 点订单簿行也算用户意图, 阻止 ticker watcher 覆盖
  // 2026-05-15: 点击订单簿行同时填充数量, 方便用户快速挂对手单
  if (qty) {
    const cleanQty = qty.replace(/,/g, '')
    dexQuantity.value = cleanQty
    dexQuantityRaw.value = cleanQty
  }
  // 点 ask 行 (卖单) → 切到卖出; 点 bid 行 (买单) → 切到买入 (用户想对手方向挂单)
  // 2026-05-15 修正: 点 bid 行 → 用户想卖给这个买单 → 切到卖出
  //            点 ask 行 → 用户想买这个卖单 → 切到买入
  if (side === 'sell') tradeSide.value = 'buy'
  else if (side === 'buy') tradeSide.value = 'sell'
  recalcFromCny()
}

// ===== 内嵌迷你 K 线 (用户需求 2026-05-12 "内嵌 折叠可以有 跳转保留") =====
// 默认折叠. 展开后 KlineMiniChart 异步加载, klinecharts chunk 不算首屏.
// 周期切换只在迷你版生效; 想看专业版 (指标/全屏) 走右上角 K 线按钮跳独立页.
const showKlineMini = ref(false)
const klineMiniInterval = ref<'15m' | '1H' | '4H' | '1D'>('1H')
const klineMiniPeriods = ['15m', '1H', '4H', '1D'] as const
function toggleKlineMini() {
  haptic.tap()
  showKlineMini.value = !showKlineMini.value
}

// ===== 5 档一键吃单 (签约毫秒级, 用户没感受到) =====
// 流程: 调 listOrderBookMatch 找该 pair 上匹配的最优挂单 → 签 fill action → 调 placeSwapFill.
// 用户视角: 点 ⚡ 图标, 立刻成交, 不感知底层链/合约/共签.
const quickFilling = ref(false)

async function quickFillAtPrice(side: 'buy' | 'sell', priceBTC: number) {
  if (quickFilling.value) return
  if (!walletStore.isConnected || !walletStore.account?.compressedPublicKey) {
    toast.error('请先连接钱包')
    return
  }
  if (!isBackendEnabled()) {
    toast.error('后端未连接, 无法吃单')
    return
  }
  // pair 拆 base/quote. 如 "DEMO/SAT" → base=dex, quote=sat.
  const [baseRaw, quoteRaw] = (pairDisplay.value || '').split('/').map(s => s.trim())
  if (!baseRaw || !quoteRaw) {
    toast.error('交易对无效')
    return
  }
  const base = baseRaw.toLowerCase()
  const quote = quoteRaw.toLowerCase()
  // ask 行点击 = 我买 base (吃别人卖 base 的挂单) → filter.sell=base
  // bid 行点击 = 我卖 base (吃别人卖 quote 求 base 的挂单) → filter.sell=quote
  const wantSellAsset = side === 'buy' ? base : quote
  quickFilling.value = true
  try {
    const r = await api.listOrderBookMatch({ sell: wantSellAsset, status: 'open', limit: 50 })
    // 过滤剩余 > 0, 价格满足条件.
    // orderPrice = quote per base. ask: 我以 priceBTC 买入 → 找 orderPrice ≤ priceBTC 的 (价更便宜)
    //                                bid: 我以 priceBTC 卖出 → 找 orderPrice ≥ priceBTC 的 (价更高)
    const candidates = (r.orders || []).filter(o => {
      if (o.sellRemaining <= 0) return 0
      const sellLc = o.sellAsset.toLowerCase()
      const buyLc = o.buyAsset.toLowerCase()
      // 双向归一: orderPrice 一律按 base 单位价计
      let orderPrice: number
      if (sellLc === base) {
        // 别人在卖 base → price = buy/sell
        orderPrice = o.sellAmount > 0 ? o.buyAmount / o.sellAmount : 0
      } else if (sellLc === quote) {
        // 别人在卖 quote 求 base → price = sell/buy
        orderPrice = o.buyAmount > 0 ? o.sellAmount / o.buyAmount : 0
      } else {
        return false
      }
      // 跳过自己挂的单
      if (o.maker && walletStore.account?.address && o.maker === walletStore.account.address) return false
      // 价格匹配 (留 0.5% 容差应对舍入)
      if (side === 'buy') return orderPrice <= priceBTC * 1.005 && (buyLc === quote || sellLc === base)
      return orderPrice >= priceBTC * 0.995 && (buyLc === base || sellLc === quote)
    })
    if (candidates.length === 0) {
      toast.error('暂无可吃的对手单')
      return
    }
    // 取剩余量最大的 (最优深度)
    const best = candidates.reduce((acc, cur) =>
      (cur.sellRemaining > acc.sellRemaining ? cur : acc), candidates[0])
    // 整笔吃下: buyIn = 该订单的 buyAmount 全押 (后端会按 sellRemaining 自动 cap + refund)
    const buyIn = best.buyAmount
    let sigHex: string | undefined
    try {
      sigHex = await walletStore.signActionDigest(best.contractUrl, 'fill', { buyIn })
    } catch (e: any) {
      toast.error('签名失败: ' + (e?.message || e))
      return
    }
    const pubkey = walletStore.account!.compressedPublicKey!.replace(/^0x/i, '')
    const resp = await api.placeSwapFill({
      contract_url: best.contractUrl,
      buy_in: buyIn,
      pubkey_hex: pubkey,
      sig_hex: sigHex,
    })
    const outAmt = (resp.sellOut / 1e8).toFixed(8)
    const outAsset = best.sellAsset.toUpperCase()
    toast.success(`已成交: ${outAmt} ${outAsset}`)
    haptic.tap()
    // 刷新我的委托区
    void loadMyOrders()
  } catch (e: any) {
    toast.error(e?.message || '吃单失败, 请重试')
  } finally {
    quickFilling.value = false
  }
}

const goToChart = () => {
  router.push({ path: '/trade/depth/view', query: { pair: pairDisplay.value } })
}

// 顶栏高频按钮 v2
// favStore 已在 allPairList 处声明.
const isPairFav = computed(() => favStore.isFavorite(pairDisplay.value))
const favBouncing = ref(false)
function toggleFavPair() {
  favStore.toggle(pairDisplay.value)
  try { haptic?.tap?.() } catch (_) {}
  // 触发 bounce 动画 (0.32s)
  favBouncing.value = true
  setTimeout(() => { favBouncing.value = false }, 320)
  toast.info(isPairFav.value
    ? t('trade.toast.fav_added',   { pair: pairDisplay.value })
    : t('trade.toast.fav_removed', { pair: pairDisplay.value }))
}
function goToPriceAlert() {
  router.push({ path: '/price-alert', query: { pair: pairDisplay.value } })
}

const goToOrderBook = () => {
  router.push('/trade/detail/orderbook')
}

const orderSubmitted = ref(false)
const orderLoading = ref(false)
const showOrderTypeSheet = ref(false)
const showConfirmSheet = ref(false)
const showSuccess = ref(false)

const estimatedFee = computed(() => {
  const cny = parseFloat(cnyBudget.value) || 0
  return cny > 0 ? (cny * 0.001).toFixed(2) : '0.00'
})

async function refreshTradePage() {
  if (isBackendEnabled()) {
    await loadMyOrders()
  }
}

const confirmAndPlace = async () => {
  showConfirmSheet.value = false
  orderLoading.value = true
  try {
    await placeOrder()
    showSuccess.value = true
    setTimeout(() => { showSuccess.value = false }, 1800)
  } finally {
    orderLoading.value = false
  }
}

const placeOrder = async () => {
  haptic.select()
  orderSubmitted.value = true
  setTimeout(() => { orderSubmitted.value = false }, 1500)

  if (isBackendEnabled()) {
    // 2026-05-14 fix: 价格检查放最前 — 新交易对 last_price=0, 用户没设限价就直接点
    // "买入" 时, 如果先报 need_amount 就误导 (其实数量 0 是因为价格 0 算不出来).
    // 先报 need_price, 同时自动展开价格输入框, 给用户明确的下一步动作.
    if (!Number.isFinite(currentPriceBTC.value) || currentPriceBTC.value <= 0) {
      toast.warn(t('trade.toast.need_price'))
      isEditingPrice.value = true
      return
    }
    // 计算下单参数: amount 优先用用户输入的 DEMO 数量, 否则用估算
    const cleanQty = (dexQuantity.value || '').replace(/,/g, '')
    let amount = parseFloat(cleanQty)
    if (!Number.isFinite(amount)) amount = estimatedQuantity.value
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.warn(t('trade.toast.need_amount'))
      setBottomTab('orders')
      return
    }
    const addr = walletStore.account?.address
    if (!addr) {
      toast.warn(t('trade.toast.need_wallet'))
      return
    }

    // 1) 未登录就先跑 SIWB 流: challenge → 钱包签 message → verify → token.
    //    token 仅 in-memory + sessionStorage, tab 关即丢, 私钥永不出 Worker.
    if (!isAuthed(addr)) {
      try {
        await authApi.login(addr, (msg) => walletSignMessage(msg, 'bip322-simple'))
      } catch (e) {
        toast.error(t('trade.toast.login_failed', { msg: (e as Error).message || 'unknown' }))
        return
      }
    }

    // 2) 通道限价挂单: 直接调 /orders/limit-通道.
    //    Maker 提交 → 后端部署撮合合约;
    //    Taker 后续通过 PlaceSwapFill 吃单 (本流程不涉及).
    //    注: 旧的 prepare/sign/submit (PSBT 原子交换) + placeOrder (demo) 路径
    //        后端已禁用 (legacy_orderbook_disabled), 不再 fallback.
    try {
      const pubkeyHex = walletStore.account?.compressedPublicKey
      if (!pubkeyHex) {
        toast.error(t('trade.toast.place_failed', { msg: 'missing pubkey' }))
        return
      }
      // pair "DEMO/BTC" → base="DEMO", quote="BTC". 当前都按 1e8 sat 精度处理.
      const [baseAsset, quoteAsset] = pairDisplay.value.split('/')
      // 2026-05-13 fix: 先检查限价有效 — 价为 0 时明确提示用户输入价格而不是静默 "need_amount"
      if (!Number.isFinite(currentPriceBTC.value) || currentPriceBTC.value <= 0) {
        toast.warn(t('trade.toast.need_price'))
        isEditingPrice.value = true
        return
      }
      const baseSats = Math.round(amount * 1e8)
      const quoteSats = Math.round(amount * currentPriceBTC.value * 1e8)
      if (!baseSats || !quoteSats) {
        toast.warn(t('trade.toast.need_amount'))
        return
      }

      // [SAFETY-NEUTERED] wasm 钱包直签合约下单路径已移除。
      //   演示版不直签、不下单、不上链;下方分支仅保留 UI 占位反馈。
      if (USE_WASM_DIRECT) {
        try {
          throw new Error('[DEMO] swap disabled — UI showcase, no real on-chain order')
        } catch (wasmErr) {
          // 砍中心化软锁(不要假单): wasm 直签失败=链上合约未就绪或钱包未注入,
          // 诚实报错并停止, 不再穿透中心化 REST 软锁. 链+合约就绪后即上链成交.
          const m = (wasmErr as Error).message || String(wasmErr)
          console.warn('[TradePage] wasm 直签失败:', m)
          if (m.includes('通道合约') || m.includes('未注入') || m.includes('没找到') || m.includes('未找到')) {
            toast.warn('链上合约未就绪, 挂单暂不可用 (等 L2 出块 + 合约部署后自动开通)')
          } else {
            toast.error('挂单失败: ' + m)
          }
          return
        }
      }

      const req = tradeSide.value === 'sell'
        ? {
            side: 'sell' as const,
            sell_asset: baseAsset,
            buy_asset: quoteAsset,
            sell_amount: baseSats,
            buy_amount: quoteSats,
            pubkey_hex: pubkeyHex,
          }
        : {
            side: 'buy' as const,
            sell_asset: quoteAsset,
            buy_asset: baseAsset,
            sell_amount: quoteSats,
            buy_amount: baseSats,
            pubkey_hex: pubkeyHex,
          }
      const resp = await api.placeLimitOrderMatch(req)
      const cu = resp.contractUrl || ''
      if (cu) {
        toast.success(t('trade.toast.placed_chain', { txid: cu.slice(0, 12) }))
      } else {
        toast.success(t('trade.toast.placed'))
      }
      await loadMyOrders()
    } catch (e) {
      toast.error(t('trade.toast.place_failed', { msg: (e as Error).message || 'unknown' }))
    }
  } else {
    // mock 模式: 写入共享 store, orderList/orderCount 自动联动
    const cleanQty = (dexQuantity.value || '').replace(/,/g, '')
    const qty = Math.max(1, Math.floor(parseFloat(cleanQty) || estimatedQuantity.value || 1))
    const px = currentPriceBTC.value || 0
    openOrdersStore.add({ pair: pairDisplay.value, side: tradeSide.value as 'buy' | 'sell', price: px, qty })
  }
  setBottomTab('orders')
}

// 关注编辑状态变化，自动聚焦输入框
watch(isEditingDex, (newVal) => {
  if (newVal && dexInputRef.value) {
    nextTick(() => {
      dexInputRef.value?.focus()
      dexInputRef.value?.select()
    })
  }
})

watch(isEditingCny, (newVal) => {
  if (newVal && cnyInputRef.value) {
    nextTick(() => {
      cnyInputRef.value?.focus()
      cnyInputRef.value?.select()
    })
  }
})

// 监听路由参数变化
watch(
  () => route.params.symbol,
  (newSymbol) => {
    updateTradingPair(newSymbol as string | undefined)
    bindOrderBookFor(newSymbol as string | undefined)
  }
)

// ===== 订单簿 + 最近成交真流: REST 取初始快照 + WS 订阅增量推送 =====
//
// 1. depth:  /demo-api/markets/{base}-{quote}/depth?limit=5  → 初始 5 档
// 2. trades: /demo-api/markets/{base}-{quote}/trades?limit=20 → 初始最近成交
// 3. ws /ws  subscribe market.depth.{pair} + market.trades.{pair}
// VITE_API_BASE / VITE_WS_URL 没配时全 noop, askRows/bidRows/tradeHistory 保留 mock.

let ws: WebSocket | null = null
let currentTopics: { depth: string; trades: string } = { depth: '', trades: '' }

// 路由 params.symbol 是 'DEMO'/'SATS'/'ORDI'/'RATS', backend pair 是 '{symbol}/BTC'.
function pairSymbolOf(routeSym: string | undefined): string {
  if (!routeSym) return 'DEMO/BTC'
  return `${routeSym}/BTC`
}

// 把 backend Depth (price/amount 字符串) 映射成 askRows/bidRows 的渲染结构.
// width 用于 .book-row 横条宽度; 取该侧最大量为 100% 比例.
function applyDepth(bids: { price: string; amount: string }[], asks: { price: string; amount: string }[]) {
  // 2026-05-14 fix: backend depth amount 是 base 资产 raw 单位 (1e8 = 1 DEMO 给 8-decimal pair).
  // 历史 fmtQty 直接当成 display 单位渲染 → 1 DEMO 显示成 "100.000M". 这里按 base 资产 decimals
  // 折回 display 再格式化. DEMO/BTC pair base=DEMO (8 dec); 0-decimal 铭文 token 后续再分流.
  const baseSym = (pairDisplay.value.split('/')[0] || '').toUpperCase()
  const baseDecimals = (baseSym === 'DEMO' || baseSym === 'BTC') ? 8 : 0
  const scale = Math.pow(10, baseDecimals)
  const fmtQty = (raw: number) => {
    const n = scale > 1 ? raw / scale : raw
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(3) + 'M'
    if (n >= 1_000) return (n / 1_000).toFixed(2) + 'K'
    if (n >= 1) return n.toFixed(2)
    return n.toFixed(8).replace(/0+$/, '').replace(/\.$/, '')
  }
  const askMax = Math.max(1, ...asks.map(l => parseFloat(l.amount) || 0))
  const bidMax = Math.max(1, ...bids.map(l => parseFloat(l.amount) || 0))
  // backend 返回 asks 通常按价格升序 (低 → 高), 订单簿 UI 习惯 asks 从高到低排
  const asksSorted = [...asks].sort((a, b) => parseFloat(b.price) - parseFloat(a.price))
  // bids 按价高到低
  const bidsSorted = [...bids].sort((a, b) => parseFloat(b.price) - parseFloat(a.price))

  //: 不预格式化 price, 只存 btcPrice 数值, 模板 formatOrderBookPrice() 响应式渲染
  askRows.value = asksSorted.slice(0, 5).map(l => {
    const px = parseFloat(l.price); const amt = parseFloat(l.amount)
    return { quantity: fmtQty(amt), btcPrice: px, width: Math.round((amt / askMax) * 100) }
  })
  bidRows.value = bidsSorted.slice(0, 5).map(l => {
    const px = parseFloat(l.price); const amt = parseFloat(l.amount)
    return { quantity: fmtQty(amt), btcPrice: px, width: Math.round((amt / bidMax) * 100) }
  })
}

// backend Trade → tradeHistory row. ( btcPrice 存数值)
function tradeToRow(pair: string, t: { price: string; amount: string; side?: string; time?: number }) {
  const px = parseFloat(t.price) || 0
  const base = pair.split('/')[0] || 'DEMO'
  return {
    side: t.side === 'sell' ? 'sell' : 'buy',
    pair,
    btcPrice: px,
    amount: `${parseFloat(t.amount).toFixed(2)} ${base}`,
    time: typeof t.time === 'number' ? t.time : Date.now(),
    status: 'filled',
  }
}

function applyTrades(pair: string, trades: { price: string; amount: string; side?: string; time?: number }[], replace: boolean) {
  const rows = trades.map(t => tradeToRow(pair, t))
  if (replace) {
    // REST 返回升序 (老→新), 列表头部要最新, 反一下
    tradeHistory.value = rows.reverse().slice(0, 30)
  } else {
    // WS 推一笔或几笔, 插到头部
    tradeHistory.value = [...rows, ...tradeHistory.value].slice(0, 30)
  }
}

// 链上深度直读 — wasm 列 contracts → 拉合约 status → 解 sellDepth/buyDepth.
// [SAFETY-SCRUBBED] 链上直读链路已断开, 相关类型随之移除。
// demo 不连任何链/WASM 钱包, 直接返回 false → 订单簿走 mock/后端兜底 (后端在 demo 未配置)。
async function loadDepthFromChain(pair: string): Promise<boolean> {
  void pair; void applyDepth
  return false
}

async function bindOrderBookFor(routeSym: string | undefined) {
  const pair = pairSymbolOf(routeSym)
  let chainDepthOk = false
  // 1. 初始 REST 快照: depth + 最近成交
  if (isBackendEnabled()) {
    // 优先走 wasm 链上直读 (撮合页订单簿不可造假)
    if (USE_CHAIN_DIRECT) {
      try {
        chainDepthOk = await loadDepthFromChain(pair)
      } catch (chainErr) {
        console.warn('[TradePage] 链上直读失败, 回退 REST:', (chainErr as Error).message || chainErr)
      }
    }
    if (!chainDepthOk) try {
      // 同时拉 legacy depth (DB orderbook) + 通道单合并.
      // 通道单不存 DB → 单纯调 /depth 永远空, 用户看不到挂单.
      const [base, quote] = pair.split('/').map(s => s.toUpperCase())
      const [d, MatchBids, MatchAsks] = await Promise.all([
        api.getDepth(pair, 5).catch(() => ({ bids: [], asks: [] })),
        // Bid (买 base): sell=quote, buy=base (e.g. DEMO/BTC bid → sell=BTC buy=DEMO)
        api.listOrderBookMatch({ sell: quote, buy: base, status: 'open', limit: 50 }).catch(() => ({ orders: [] as any[] })),
        // Ask (卖 base): sell=base, buy=quote
        api.listOrderBookMatch({ sell: base, buy: quote, status: 'open', limit: 50 }).catch(() => ({ orders: [] as any[] })),
      ])
      // 通道单 → depth row 转换. amount 是 base 资产 raw (跟 legacy 一致, applyDepth /1e8 渲染),
      // price 是 quote/base decimal (sellAmount sats / buyAmount raw = BTC/DEMO).
      const MatchBidRows = (MatchBids.orders || []).map((o: any) => {
        const remBase = (o.buyAmount || 0) - (o.buyAccumulated || 0)  // base raw 剩余
        if (remBase <= 0) return null
        const price = (o.sellAmount || 0) / (o.buyAmount || 1)
        return { price: price.toFixed(10), amount: String(remBase) }
      }).filter(Boolean) as { price: string; amount: string }[]
      const MatchAskRows = (MatchAsks.orders || []).map((o: any) => {
        const remBase = o.sellRemaining ?? o.sellAmount ?? 0
        if (remBase <= 0) return null
        const price = (o.buyAmount || 0) / (o.sellAmount || 1)
        return { price: price.toFixed(10), amount: String(remBase) }
      }).filter(Boolean) as { price: string; amount: string }[]
      applyDepth(
        [...(d.bids ?? []), ...MatchBidRows],
        [...(d.asks ?? []), ...MatchAskRows],
      )
    } catch (e) {
      console.warn('[TradePage] getDepth fail, keeping mock:', e)
    }
    try {
      const t = await api.getRecentTrades(pair, 20)
      if (t.trades && t.trades.length) {
        applyTrades(pair, t.trades.map(x => ({
          price: x.price, amount: x.amount, side: x.side,
          time: x.created_at ? Date.parse(x.created_at) : undefined,
        })), true)
      }
    } catch (e) {
      console.warn('[TradePage] getRecentTrades fail, keeping mock:', e)
    }
  }
  // 2. WS 实时增量推送 (depth + trades)
  // [SAFETY-SCRUBBED] 原走 new WebSocket(buildWsUrl()) 真连后端 /ws, 订阅
  //   market.depth.{pair} / market.trades.{pair} 实时推订单簿与成交流。
  //   demo 纯展示版不建立任何真实连接: ws 恒为 null, 不拉真流。
  //   askRows/bidRows/tradeHistory 保留已有静态/mock 数据, 页面照常渲染。
  //   保留对 applyDepth / applyTrades / currentTopics 的引用以满足 noUnusedLocals。
  void applyDepth; void applyTrades; void currentTopics; void pair
  ws = null
}

onMounted(() => {
  bindOrderBookFor(route.params.symbol as string | undefined)
  loadMyOrders()
  // priceStore 由 App.vue 全局 start (CoinGecko 30s 轮询), 此处直接读 priceStore.bySymbol('BTC') 即可.
  // 防御: 若未拉到 (网络冷启动), 主动触发一次 fetchOnce 让 btcCnyRate 尽快显真值.
  if (!priceStore.bySymbol('BTC')?.cny) priceStore.fetchOnce()
  // 2026-05-14: 启 tickers 轮询 (10s) 让顶部 24h 涨跌幅 + 最新价 + 量 跟随 backend
  // /markets/tickers 真值更新. 离开页 stop 退引用计数.
  tickersStore.start(10000)
})

onUnmounted(() => {
  if (ws) {
    try { ws.close() } catch { /* ignore */ }
    ws = null
  }
  tickersStore.stop()
})
</script>

<style scoped>
/* 使用设计系统颜色变量，保持与其他页面一致的浅色主题 */
:root{
  --color-bg: #FFFFFF;
  --color-card: #FFFFFF;
  --color-soft: #FAFAFA;
  --color-line: #EAECEF;
  --color-text: #1E2329;
  --color-sub: #8B93A1;
  --color-green: #16C784;
  --color-red: #F45B73;
  --color-blue: #2b7fff;
  --bg: var(--color-bg);
  --panel: var(--color-card);
  --panel2: var(--color-soft);
  --line: var(--color-line);
  --text: var(--color-text);
  --muted: var(--color-sub);
  --green: var(--color-green);
  --red: var(--color-red);
  --blue: var(--color-blue);
}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
.app{max-width:100%;margin:0 auto;min-height:100dvh;background:var(--bg);position:relative;padding-bottom:92px;overflow-y:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;-ms-overflow-style:none}
.app::-webkit-scrollbar{display:none;width:0;height:0}
.top-safe{height:18px;background:var(--color-card)}
.topbar{background:var(--color-card);padding:8px 12px 10px;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:20}
.status{display:flex;justify-content:space-between;align-items:center;font-size:var(--font-size-md);margin-bottom:4px}
.tabs-head{display:flex;gap:14px;align-items:center;overflow:auto;white-space:nowrap;scrollbar-width:none}
.tabs-head::-webkit-scrollbar{display:none}
.tabs-head span{font-size:var(--font-size-xl);color:var(--color-sub);font-weight:600}
.tabs-head .active{color:var(--color-text);font-weight:800}
.section{padding:8px 8px 0}
.row{display:flex;align-items:center;justify-content:space-between}
.pair-title{font-size:var(--font-size-lg);font-weight:800;cursor:pointer;-webkit-tap-highlight-color:transparent}
.pair-title:active{opacity:0.7}
.change{font-size:10px;color:var(--green);font-weight:700;margin-top:var(--space-xxs)}
.quote-note{font-size:var(--font-size-xs);color:var(--muted);margin-top:5px;line-height:1.45}
.icon-btn{font-size:var(--font-size-xl);color:var(--color-sub);display:flex;flex-wrap:nowrap;gap:var(--space-xs);margin-left:auto;padding:var(--space-xxs) 0;margin-top:var(--space-xs)}
.icon-btn span{display:inline-flex;align-items:center;justify-content:center;width:var(--icon-size-lg);height:var(--icon-size-lg);border-radius:var(--radius-md);cursor:pointer;transition:all var(--transition-fast) ease;background:var(--color-soft)}
.icon-btn span:hover{background:var(--color-line);transform:translateY(-2px)}
.icon-btn span:active{transform:translateY(0);background:var(--color-sub);color:var(--color-text)}

/* ===== 顶栏高频按钮 v2 (inline SVG, GAP ) ===== */
.topbar-actions{display:flex;gap:2px;margin-left:auto;align-items:center}
.ta-btn{
  width:36px;height:36px;
  display:inline-flex;align-items:center;justify-content:center;
  background:transparent;border:none;border-radius:8px;
  color:var(--color-sub);
  cursor:pointer;padding:0;
  transition:background 0.18s ease, color 0.18s ease, transform 0.1s ease;
  -webkit-tap-highlight-color:transparent;
}
.ta-btn:hover{background:rgba(247, 147, 26, 0.10);color:var(--color-text)}
.ta-btn:active{transform:scale(0.92)}
.ta-btn svg{width:20px;height:20px;display:block}
.ta-btn.is-active{color:#F7931A}
.ta-btn.is-active:hover{background:rgba(247, 147, 26, 0.18)}
@keyframes fav-bounce{0%,100%{transform:scale(1)}45%{transform:scale(1.22)}70%{transform:scale(0.95)}}
.ta-btn.fav-bounce{animation:fav-bounce 0.32s ease}

/* 2026-05-14: grid 布局加固 — minmax(0, ...) 防止 grid item 内容把列宽撑爆;
   两列都加 min-width:0 + overflow:hidden, 否则窄屏幕下买卖卡 slider/dual-input
   可能溢出列宽, 把订单簿挤到屏外 (用户报告: 一输入价格时进度条拉到整屏) */
.trade-grid{display:grid;grid-template-columns:minmax(0, 44%) minmax(0, 56%);gap:6px;padding:6px 8px 0;align-items:stretch}
.trade-left{display:flex;flex-direction:column;height:100%;min-width:0;overflow:hidden}
.trade-left .cta{margin-top:auto}
.orderbook-section,.trade-grid > *:nth-child(2){min-width:0;overflow:hidden}
.orderbook-section{margin-top:12px;display:flex;flex-direction:column;height:100%}
.segment{display:grid;grid-template-columns:1fr 1fr;background:var(--color-soft);border-radius:10px;padding:3px;gap:3px;margin-bottom:6px;border:1px solid var(--line)}
.segment .item{padding:var(--space-xxs) 0;border-radius:var(--radius-sm);text-align:center;font-size:var(--font-size-md);font-weight:700;color:var(--color-sub)}
.segment .item.active.buy{background:var(--green);color:#04110b}
.segment .item.active.sell{background:var(--red);color:#19090c}
.select-row{display:flex;align-items:center;justify-content:space-between;background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:8px 10px;margin-bottom:6px;font-size:var(--font-size-md);font-weight:700;cursor:pointer}
.field{background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:6px 10px;margin-bottom:6px}
.compact-field{padding:4px 10px;margin-bottom:4px}
.field label{display:block;color:var(--muted);font-size:var(--font-size-sm);margin-bottom:4px;font-weight:600}
.field .val{font-size:var(--font-size-lg);font-weight:700}
.field .suffix{float:right;color:var(--color-text);font-size:var(--font-size-md);font-weight:700}

/* 2026-05-13: 限价可编辑输入 */
.price-field{cursor:pointer;transition:border-color var(--transition-fast) ease}
.price-field:hover{border-color:var(--color-sub)}
.price-field .val.editable{color:var(--color-text);opacity:.95}
.price-input-wrap{display:flex;align-items:center}
.price-input{
  flex:1;
  background:transparent;
  border:none;
  outline:none;
  font-size:var(--font-size-lg);
  font-weight:700;
  color:var(--color-text);
  padding:0;
  width:100%;
  caret-color:var(--color-primary);
}
.price-input::placeholder{color:var(--muted);font-weight:500;opacity:.7}

/* 双层输入字段样式 */
.dual-input-field{
  background:var(--panel2);
  border:1px solid var(--line);
  border-radius:8px;
  padding:6px 10px;
  margin-bottom:6px;
  cursor:pointer;
  transition:all var(--transition-fast) ease;
}
.dual-input-field:hover{
  border-color:var(--color-sub);
}
.dual-label{
  display:block;
  color:var(--muted);
  font-size:var(--font-size-sm);
  margin-bottom:2px;
  font-weight:600;
}
.dual-display{
  display:flex;
  justify-content:space-between;
  align-items:center;
  font-size:var(--font-size-xl);
  font-weight:700;
  min-height:28px;
  gap:6px;
  /* 不再 overflow:hidden, 让字号自适应保证数字完整可见 */
}
.dual-display .display-value{
  color:var(--color-text);
  flex:1 1 auto;
  min-width:0;
  font-variant-numeric:tabular-nums;
  white-space:nowrap;
  line-height:1.15;
  /* 关键: 不再 ellipsis 截断, 数字完整显示 */
}
.dual-display .display-unit{
  color:var(--color-text);
  font-size:var(--font-size-md);
  font-weight:700;
  flex:0 0 auto;
}
/* 字号自适应档 (越长越小) */
.dual-display .display-value.size-mid  { font-size: var(--font-size-lg); }
.dual-display .display-value.size-sm   { font-size: var(--font-size-md); }
.dual-display .display-value.size-tiny { font-size: var(--font-size-sm); }
/* 兼容老类名 .small (CNY 默认) */
.dual-display .display-value.small{
  font-size:var(--font-size-lg);
}
.dual-display .display-unit.small{
  font-size:var(--font-size-sm);
}
.dual-input-wrap{
  display:flex;
  align-items:center;
  justify-content:flex-start;
  gap:8px;
  min-height:28px;
  position:relative;
  z-index:10;
}
.dual-input{
  flex:1;
  max-width:calc(100% - 50px); /* 为右侧单位和间隙留出空间 */
  background:transparent;
  border:none;
  outline:none;
  color:var(--color-text);
  font-size:var(--font-size-xl);
  font-weight:700;
  padding:0;
  margin:0;
  overflow:hidden;
  text-overflow:ellipsis;
  white-space:nowrap;
  box-sizing:border-box;
}
.dual-input.light-bg{
  background-color:rgba(255,255,255,0.7);
  border-radius:4px;
  padding:4px 8px;
}
.input-unit{
  color:var(--color-text);
  font-size:var(--font-size-md);
  font-weight:700;
  min-width:30px;
}

.slider-inline-wrap{margin:var(--space-xxs) var(--space-xxs) var(--space-sm)}
.slider-inline{
  position:relative;
  height:var(--space-xs);
  border-radius:var(--radius-full);
  background:var(--color-line);
  overflow:visible;
}
.slider-track-fill{
  position:absolute;
  left:0; top:0; bottom:0;
  width:0%;
  border-radius:var(--radius-full);
  background:var(--color-sub);
}
.slider-step{
  position:absolute;
  top:50%;
  transform:translate(-50%,-50%);
  width:8px;
  height:8px;
  border-radius:999px;
  background:var(--color-soft);
  border:1px solid var(--color-sub);
  z-index:2;
  cursor:pointer;
  transition:var(--transition-fast) ease;
}
.slider-step.active{
  background:var(--color-sub);
  border-color:var(--color-sub);
}
.ratio-slider-overlay{
  position:absolute;
  inset:0;
  width:100%; height:100%;
  margin:0;
  opacity:0;
  cursor:pointer;
  z-index:3;
}
.slider-labels{
  display:flex;
  justify-content:space-between;
  margin-top:var(--space-xxs);
  font-size:var(--font-size-xs);
  color:var(--color-sub);
  font-weight:700;
}
.cta{
  width:100%;
  height:40px;             /* 统一高度, 与 depth-select / dm-btn 对齐 */
  border:none;
  border-radius:8px;
  font-size:var(--font-size-md);
  font-weight:800;
  padding:0;
  line-height:40px;
  cursor:pointer;
  transition:all var(--transition-fast);
  /* DEMO 风格: 橙色 focus 光晕 */
  outline:none;
}
.cta:focus-visible{
  box-shadow:0 0 0 3px rgba(247,147,26,0.20);
}
.cta:hover{
  opacity:.9;
}
.cta:active{
  transform:translateY(1px);
}
.cta.buy{
  background:var(--green);
  color:#04110b;
}
.cta.sell{
  background:var(--red);
  color:#19090c;
}
.cta.submitted{
  background:var(--color-sub);
  color:#fff;
}
.orderbook-head{display:grid;grid-template-columns:1fr 1fr;gap:6px;color:var(--color-sub);font-size:var(--font-size-sm);margin-bottom:3px}
.orderbook-head .r{text-align:right;padding-right:6px}
.book-row{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:3px 0;font-size:var(--font-size-md);position:relative;cursor:pointer}
.book-row .r{text-align:right;padding-right:6px;display:flex;align-items:center;justify-content:flex-end;gap:6px}
.book-row .r .qty-text{flex:1;text-align:right}
/* 一键吃单 ⚡ 按钮 — 单击 stop propagation, 不触发外层"回填价格"行为. 颜色跟买卖向同源. */
.quick-fill-btn{
  flex:none;width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;
  border:none;background:transparent;border-radius:50%;
  font-size:13px;cursor:pointer;opacity:0.55;transition:all 0.15s;padding:0;
  line-height:1;font-family:'SF Mono',monospace;font-weight:700;
}
.quick-fill-btn:hover{opacity:1;transform:scale(1.15)}
.quick-fill-btn:disabled{opacity:0.25;cursor:not-allowed}
.quick-fill-btn.buy{color:#16C784;background:rgba(22,199,132,0.10)}
.quick-fill-btn.buy:hover{background:rgba(22,199,132,0.22)}
.quick-fill-btn.sell{color:#F45B73;background:rgba(244,91,115,0.10)}
.quick-fill-btn.sell:hover{background:rgba(244,91,115,0.22)}
.book-row.middle-price{
  cursor:pointer;
  display:grid;
  grid-template-columns:1fr 1fr;
  gap:6px;
  padding:3px 0;
  margin:1px 0;
  position:relative;
}
.book-row.middle-price:hover{
  background:var(--color-soft);
  border-radius:var(--radius-sm);
}
.book-row.middle-price .price{
  display:flex;
  flex-direction:column;
  text-align:left;
}
.mid-price-display{
  display:flex;
  flex-direction:column;
  align-items:flex-start;
  gap:1px;
}
.cny-price{
  font-size:var(--font-size-2xl);
  font-weight:900;
  color:var(--color-text);
  line-height:1.2;
  display:inline-flex;
  align-items:center;
  gap:4px;
  padding:1px 4px;
  border-radius:6px;
  transition:color 0.25s ease, background-color 0.6s ease;
}
.cny-price.trend-up   { color: var(--green); }
.cny-price.trend-down { color: var(--red);   }
.cny-price.trend-neutral { color: var(--color-text); }
.cny-price.trend-up.flash {
  background: rgba(25, 195, 125, 0.15);
}
.cny-price.trend-down.flash {
  background: rgba(244, 91, 115, 0.15);
}
.trend-arrow{
  font-size: 12px;
  display:inline-block;
  animation: trend-pop 0.25s ease;
}
@keyframes trend-pop {
  0%   { transform: translateY(2px) scale(0.7); opacity: 0; }
  100% { transform: translateY(0) scale(1);     opacity: 1; }
}

.book-row.middle-price .r{
  display:flex;
  flex-direction:column;
  justify-content:center;
  align-items:flex-end;
  font-size:var(--font-size-sm);
  color:var(--color-sub);
  opacity:0.8;
}
.second-line{
  display:flex;
  flex-direction:row;
  align-items:baseline;
  gap:1px;
}
.approx{
  opacity:0.7;
  font-size:10px;
  line-height:1;
}
.btc-equivalent{
  display:flex;
  align-items:baseline;
  gap:0;
  font-size:10px;
  color:var(--color-sub);
  line-height:1;
}
.btc-value{
  font-size:10px;
}
.btc-unit{
  font-size:8px;
  opacity:0.8;
}
.book-row.ask::after,.book-row.bid::after{content:"";position:absolute;top:2px;bottom:2px;right:0}
.book-row.ask::after{background:rgba(244, 91, 115, .14)}
.book-row.bid::after{background:rgba(22,199,132,.12)}
.book-row.ask[data-w="80"]::after{width:80%}
.book-row.ask[data-w="72"]::after{width:72%}
.book-row.ask[data-w="66"]::after{width:66%}
.book-row.ask[data-w="58"]::after{width:58%}
.book-row.ask[data-w="20"]::after{width:20%}
.book-row.bid[data-w="90"]::after{width:90%}
.book-row.bid[data-w="74"]::after{width:74%}
.book-row.bid[data-w="68"]::after{width:68%}
.book-row.bid[data-w="46"]::after{width:46%}
.book-row.bid[data-w="28"]::after{width:28%}
.ask .price{color:var(--red);position:relative;z-index:1}
.bid .price{color:var(--green);position:relative;z-index:1}
.book-row .price{
  font-variant-numeric:tabular-nums;
  font-feature-settings:"tnum";
  vertical-align:middle;
}
.book-row span{position:relative;z-index:1}
/* 订单簿空盘提示 — 后端无挂单时给清晰说明而非纯空白
   box-sizing:border-box + width:100% 保证内边距不会把容器撑出 grid 列宽 */
.ob-empty{padding:16px 6px;text-align:center;color:var(--color-sub);font-size:var(--font-size-xs);box-sizing:border-box;width:100%}
.ob-empty-icon{font-size:20px;margin-bottom:4px;opacity:.6}
.ob-empty-title{color:var(--color-text);font-size:var(--font-size-sm);font-weight:500;margin-bottom:2px}
.ob-empty-desc{font-size:var(--font-size-xs);line-height:1.4;opacity:.8;word-break:break-word}
.depth-row{display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:12px;gap:8px}
.depth-select{background:var(--panel2);border:1px solid var(--line);border-radius:8px;height:40px;line-height:40px;padding:0 12px;font-size:var(--font-size-md);min-width:60px;text-align:center;cursor:pointer;box-sizing:border-box}

/* === 通用风格订单簿模式切换 (单按钮三态循环) === */
.dm-btn-single{
  width:40px;height:40px;border:1px solid var(--line);border-radius:8px;
  background:var(--panel2);cursor:pointer;display:flex;align-items:center;justify-content:center;
  padding:0;-webkit-tap-highlight-color:transparent;transition:all 0.12s;
  box-sizing:border-box;
  flex-shrink:0;
}
.dm-btn-single:active{transform:scale(0.92);background:var(--color-soft)}
.dm-ico{display:flex;flex-direction:column;gap:2px;width:14px;align-items:stretch}
.dm-ico span{display:block;height:4px;border-radius:1px}
.dm-ico .red{background:#F45B73}
.dm-ico .green{background:#19C37D}
.dm-ico.bid span{width:100%}
.dm-ico.ask span{width:100%}
.dm-ico.both span:first-child{width:60%}
.dm-ico.both span:last-child{width:100%}
.depth-select-wrap{position:relative}
.depth-dropdown{position:absolute;top:100%;left:0;right:0;background:var(--panel);border:1px solid var(--line);border-radius:8px;margin-top:4px;z-index:100;box-shadow:0 4px 12px rgba(0,0,0,0.08)}
.depth-option{padding:8px 10px;text-align:center;cursor:pointer;transition:background var(--transition-fast)}
.depth-option:hover{background:var(--color-soft)}
.depth-option.active{background:var(--color-soft);font-weight:700}
.balance-info{margin-top:8px;margin-bottom:8px}
.balance-row{display:flex;justify-content:space-between;font-size:var(--font-size-xs);color:var(--color-sub);margin-bottom:3px}
.balance-row:last-child{margin-bottom:0}
.bottom-tabs{display:flex;gap:26px;padding:12px 16px 0;background:var(--panel);border-top:1px solid var(--line);margin-top:12px}
.bottom-tabs div{cursor:pointer;color:var(--muted)}
.bottom-tabs .active{font-weight:800;position:relative;color:var(--color-text)}
.bottom-tabs .active::after{content:"";position:absolute;left:0;right:0;bottom:-10px;height:4px;border-radius:999px;background:linear-gradient(90deg, #F7931A, #F7931A)}
.empty{display:flex;flex-direction:column;align-items:center;justify-content:center;height:220px;color:var(--color-sub);font-size:var(--font-size-md)}
/* 最新成交/历史记录区域 - 缩小版高密度样式（可滚动） */
.history-section{padding:8px 12px;border-top:1px solid var(--color-line)}

/* 表头 */
.history-header{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:8px;padding:0 0 6px 0;border-bottom:1px solid #EEF2F5;margin-bottom:6px}
.h-col{font-size:11px;color:#8B93A1;font-weight:600}
.time-col{text-align:left}
.side-col{text-align:left}
.price-col{text-align:right}
.amount-col{text-align:right}

/* 成交列表 - 固定高度可滚动 */
.history-list{display:flex;flex-direction:column;max-height:280px;overflow-y:auto;scrollbar-width:none;-ms-overflow-style:none}
.history-list::-webkit-scrollbar{display:none;width:0;height:0}
.history-item{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:8px;padding:6px 0;border-bottom:1px solid #EEF2F5;align-items:center;min-height:28px}
.history-item:last-child{border-bottom:none}

/* 各列样式 */
.h-col{font-size:12px;color:#1E2329}
.h-col.time-col{color:#8B93A1}
.h-col.side-col .h-side{padding:1px 6px;border-radius:3px;font-size:11px;font-weight:600}
.h-col.side-col .h-side.buy{color:#16C784;background:rgba(22,199,132,0.08)}
.h-col.side-col .h-side.sell{color:#F45B73;background:rgba(244, 91, 115, 0.08)}
.h-col.price-col{font-family:'SF Mono',monospace;font-weight:600}
.h-col.price-col.buy{color:#16C784}
.h-col.price-col.sell{color:#F45B73}
.h-col.amount-col{font-family:'SF Mono',monospace;font-weight:600}

/* 查看全部历史按钮 */
.history-btn{display:block;width:100%;margin-top:8px;padding:8px;background:#2b7fff;color:#fff;font-size:12px;font-weight:700;border:none;border-radius:6px;cursor:pointer;text-align:center;transition:all 0.15s}
.history-btn:hover{opacity:0.9}
.history-btn:active{opacity:0.8}

/* 委托单区域 - 缩小版专业交易所浅色样式（无边框，紧贴边缘） */
/* 委托区: 透明继承外层米色 (#FAFAFA cream), 边框用暖黄 #F5E8C6 跟 DEMO 品牌色板一致, 不再纯白脱节 */
.order-section{padding:8px 0 0 0;border-top:1px solid #F5E8C6;background:transparent}
.order-list{display:flex;flex-direction:column;gap:0}
.order-item{padding:10px 14px;background:transparent;border-radius:0;margin-bottom:0;border-bottom:1px solid #F5E8C6}

/* 第一层：交易对 + 操作按钮 */
.o-row-1{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
.o-pair{font-size:14px;font-weight:700;color:var(--text)}
.o-actions{display:flex;gap:4px;align-items:center}
.o-action-btn{font-size:10px;color:#8B93A1;background:none;border:none;padding:2px 6px;cursor:pointer;border-radius:3px;transition:all 0.15s}
.o-action-btn:hover{background:var(--soft);color:var(--text)}
.o-cancel-btn{font-size:12px;color:#F45B73;background:none;border:1px solid rgba(244, 91, 115, 0.35);padding:4px 12px;cursor:pointer;border-radius:4px;font-weight:600;transition:all 0.15s;min-height:26px}
.o-cancel-btn:hover{background:rgba(244, 91, 115, 0.08);border-color:#F45B73}
.o-cancel-btn:active{transform:scale(0.96)}

/* 第二层：标签 + 时间 */
.o-row-2{display:flex;gap:4px;align-items:center;margin-bottom:8px}
.o-tag{font-size:10px;font-weight:600;padding:1px 6px;border-radius:4px}
.limit-tag{background:rgba(22,199,132,0.12);color:#16C784}
.buy-tag{background:rgba(22,199,132,0.08);color:#16C784}
.sell-tag{background:rgba(244, 91, 115, 0.08);color:#F45B73}
.o-time{font-size:10px;color:#B6BDC8;margin-left:auto}

/* 第三层：三列信息 (P0 v2: 价格列 1.4 权重突出) */
.o-row-3{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:8px;margin-bottom:0}
.o-col{display:flex;flex-direction:column}
.o-col-label{font-size:10px;color:#8B93A1;margin-bottom:3px;font-weight:500}
.o-col-value{font-size:12px;font-weight:600;font-family:'SF Mono',monospace;color:#1E2329}
.o-col-value-lg{font-size:15px;font-weight:800;font-family:'SF Mono',monospace;color:#1E2329;letter-spacing:-0.2px}
.o-col-value.buy,.o-col-value-lg.buy{color:#16C784}
.o-col-value.sell,.o-col-value-lg.sell{color:#F45B73}
.o-col:last-child .o-col-value{text-align:right}
.o-col:nth-child(2) .o-col-value{text-align:center}
.o-col:nth-child(2) .o-col-label{text-align:center}
.o-col:last-child .o-col-label{text-align:right}

/* ===== P0 委托区增强 CSS (INLINE-ORDERS ) ===== */
/* 全部撤单 按钮 (Tab 行右侧) */
.bottom-tabs .cancel-all-btn{margin-left:auto;font-size:11px;color:#F45B73;background:none;border:1px solid rgba(244, 91, 115, 0.3);padding:3px 10px;border-radius:4px;cursor:pointer;font-weight:600;transition:all 0.15s}
.bottom-tabs .cancel-all-btn:hover{background:rgba(244, 91, 115, 0.08);border-color:#F45B73}

/* 状态徽章 (4 色对齐站内 token: pending=sub灰 / partial=主题黄琥珀 / filled=green / cancelled=blue) */
.o-status-pill{font-size:10px;font-weight:600;padding:2px 6px;border-radius:3px;margin-left:4px}
.o-status-pill.status-pending{background:rgba(139,147,161,0.12);color:var(--color-sub)}
.o-status-pill.status-partial{background:rgba(247, 147, 26, 0.15);color:#C76E0A}
.o-status-pill.status-filled{background:rgba(22,199,132,0.12);color:var(--color-green)}
.o-status-pill.status-cancelled{background:rgba(43,127,255,0.10);color:var(--color-blue)}

/* 成交进度条 (P0 v2: 内联 已成交 X + bar + %, 渐变跟底部 Tab 黄琥珀同源, 边框/底色改暖黄成体) */
.o-progress{display:flex;align-items:center;gap:8px;margin-top:8px;padding-top:6px;border-top:0.5px dashed rgba(245,232,198,0.8)}
.o-progress-label{font-size:10px;color:var(--color-sub);white-space:nowrap;flex-shrink:0;font-family:'SF Mono',monospace}
.o-progress-bar{flex:1;height:3px;background:rgba(255,243,208,0.6);border-radius:1.5px;overflow:hidden}
.o-progress-fill{height:100%;border-radius:1.5px;transition:width 0.3s}
.o-progress-fill.pending{background:linear-gradient(90deg,#8B93A1,#B6BDC8)}
.o-progress-fill.partial{background:linear-gradient(90deg,#F7931A,#FFA000)}
.o-progress-pct{font-size:10px;color:var(--color-sub);font-family:'SF Mono',monospace;min-width:30px;text-align:right;flex-shrink:0;font-weight:600}
/* 查看订单进度小图标按钮 — 跟 .o-cancel-btn 同高同样式骨架, 颜色用橙琥珀区分 */
.o-info-btn{
  font-size:13px;line-height:1;color:#A86E1A;background:rgba(247,147,26,0.06);
  border:1px solid rgba(247,147,26,0.30);border-radius:50%;
  width:24px;height:24px;min-height:24px;padding:0;cursor:pointer;
  display:inline-flex;align-items:center;justify-content:center;
  transition:all 0.15s;font-weight:700;
}
.o-info-btn:hover{background:rgba(247,147,26,0.16);transform:scale(1.08)}
.o-info-btn.active{background:rgba(247,147,26,0.22);color:#F7931A;border-color:#F7931A}
.o-通道-stages{margin-top:8px}
/* 内嵌迷你 K 线折叠区 (默认收起, 用户点 K 线柱状图标展开) */
.mini-kline-wrap{margin-top:10px;padding:8px 12px;background:var(--color-card,#fff);border:1px solid var(--color-line,#EAECEF);border-radius:10px}
.mini-kline-bar{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
.mini-kline-periods{display:flex;gap:4px}
.mini-kline-period{font-size:11px;font-weight:600;color:var(--color-sub,#888);padding:3px 8px;border-radius:5px;cursor:pointer;transition:all 0.15s}
.mini-kline-period:hover{background:rgba(247,147,26,0.08)}
.mini-kline-period.active{background:rgba(247,147,26,0.15);color:#F7931A}
.mini-kline-open{font-size:11px;font-weight:600;color:#F7931A;cursor:pointer;padding:3px 6px;border-radius:5px;transition:background 0.15s}
.mini-kline-open:hover{background:rgba(247,147,26,0.12)}
.asset-section{padding:12px;border-top:1px solid var(--color-line)}
.asset-summary{margin-bottom:12px}
.asset-total{display:flex;justify-content:space-between;align-items:center;padding:8px 0}
.asset-total-label{font-size:12px;color:var(--color-sub)}
.asset-total-value{font-size:18px;font-weight:900;color:var(--color-text)}
.asset-list{display:flex;flex-direction:column;gap:8px;margin-bottom:12px}
.asset-item{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:var(--color-card);border:1px solid var(--color-line);border-radius:12px}
.asset-left{display:flex;align-items:center;gap:10px}
.asset-icon{width:36px;height:36px;border-radius:50%;background:var(--color-soft);display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:900}
.asset-name{font-size:14px;font-weight:700;color:var(--color-text)}
.asset-balance{font-size:11px;color:var(--color-sub);margin-top:2px}
.asset-right{text-align:right}
.asset-value{font-size:14px;font-weight:800;color:var(--color-text)}


.empty .icon{font-size:60px;opacity:.35;margin-bottom:10px}
.tab-nav-btn{background:var(--color-soft);border:1px solid var(--line);border-radius:8px;padding:8px 16px;font-size:var(--font-size-md);font-weight:700;color:var(--blue);cursor:pointer;transition:all var(--transition-fast)}
.tab-nav-btn:hover{background:var(--line)}

/* 手续费行 */
.fee-row{display:flex;justify-content:space-between;padding:6px 0;font-size:11px;color:var(--muted)}

/* BottomSheet 订单类型选项 */
.bs-options{display:flex;flex-direction:column;gap:4px}
.bs-opt{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-radius:10px;cursor:pointer;font-size:15px}
.bs-opt.active{background:var(--panel2);font-weight:700}
.bs-check{color:var(--green);font-weight:700}

/* BottomSheet 下单确认 */
.bs-confirm{padding:0 4px}
.bs-confirm-row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line);font-size:14px}
.bs-confirm-row:last-of-type{border-bottom:none}
.fee-highlight{color:var(--muted);font-size:12px}
.bs-confirm-btn{width:100%;margin-top:16px;padding:14px;border:none;border-radius:10px;font-size:16px;font-weight:800;color:#fff;cursor:pointer}
.bs-confirm-btn.buy{background:var(--green)}
.bs-confirm-btn.sell{background:var(--red)}

/* 成功动画 */
.success-overlay{position:fixed;inset:0;z-index:999;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(0,0,0,0.35);gap:12px}
.success-ring{width:72px;height:72px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 24px rgba(0,0,0,0.12)}
.success-text{font-size:16px;font-weight:700;color:#fff}
.success-pop-enter-active{transition:all .3s ease}
.success-pop-leave-active{transition:all .25s ease}
.success-pop-enter-from,.success-pop-leave-to{opacity:0;transform:scale(0.85)}

/* 加载态 */
.cta.loading{opacity:0.7;pointer-events:none}
.cta-spinner{display:inline-block;width:14px;height:14px;border:2px solid rgba(255,255,255,0.3);border-top-color:#fff;border-radius:50%;animation:spin .6s linear infinite;margin-right:6px;vertical-align:middle}
@keyframes spin{to{transform:rotate(360deg)}}

/* === 交易对选择器 === */
.pair-selector { padding: 0 4px; }
.ps-search { padding: 0 0 10px; }
.ps-input {
  width: 100%;
  height: 38px;
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  padding: 0 12px;
  font-size: 13px;
  outline: none;
  box-sizing: border-box;
}
.ps-input::placeholder { color: rgba(255,255,255,0.3); }
.ps-input:focus { border-color: #F7931A; }
.ps-tabs {
  display: flex;
  gap: 0;
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
  margin-bottom: 8px;
}
.ps-tab {
  flex: 1;
  text-align: center;
  padding: 8px 0;
  font-size: 12px;
  font-weight: 600;
  color: rgba(255,255,255,0.4);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.15s;
}
.ps-tab.active { color: #C76E0A; border-bottom-color: #F7931A; }
.ps-list { max-height: 340px; overflow-y: auto; scrollbar-width: none; -ms-overflow-style: none; }
.ps-list::-webkit-scrollbar { display: none; width: 0; height: 0; }
.ps-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 4px;
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.08);
  cursor: pointer;
  border-radius: 6px;
  transition: background 0.12s;
}
.ps-item:active { background: rgba(255, 255, 255, 0.08); }
.ps-item.active { background: rgba(247, 147, 26, 0.08); }
.ps-left { display: flex; align-items: center; gap: 10px; }
.ps-left-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.ps-name { font-size: 14px; font-weight: 700; color: #fff; font-family: 'SF Mono', monospace; }
.ps-vol { font-size: 10px; color: rgba(255,255,255,0.35); }
.ps-right { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
.ps-price { font-size: 13px; font-weight: 600; color: #fff; font-family: 'SF Mono', monospace; }
.ps-chg { font-size: 11px; font-weight: 600; padding: 2px 6px; border-radius: 4px; }
.ps-chg.green { color: #19C37D; background: rgba(25, 195, 125, 0.12); }
.ps-chg.red { color: #F45B73; background: rgba(244,91,115,0.12); }

</style>
