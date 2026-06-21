<template>
  <div class="im">
    <PullToRefresh :on-refresh="onPullRefresh">
    <!-- 顶部栏 -->
    <header class="im-top">
      <button class="im-back" @click="goBack">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
      <h1 class="im-title">{{ t('inscription.market.title') }}</h1>
      <div class="im-top-actions">
        <button class="im-mint" @click="goMint">{{ t('brc20.mint') }}</button>
        <button class="im-my" @click="goMyOrders">{{ t('nav.orders') }}</button>
      </div>
    </header>

    <!-- 模式 Tab (一级) — BRC-20 / Nostr P2P / 链上铭文 -->
    <div class="im-mode-tabs">
      <button
        class="im-mode-tab"
        :class="{ active: marketMode === 'brc20' }"
        @click="marketMode = 'brc20'"
      >🪙 {{ t('inscription.market.tab.brc20') }}</button>
      <button
        class="im-mode-tab nostr"
        :class="{ active: marketMode === 'nostr' }"
        @click="switchToNostrMode"
      >
        🌐 {{ t('inscription.market.tab.nostr') }} P2P
        <span v-if="nostrListings.length > 0" class="im-mode-cnt">{{ nostrListings.length }}</span>
      </button>
      <button
        class="im-mode-tab onchain"
        :class="{ active: marketMode === 'onchain' }"
        @click="switchToOnchainMode"
      >
        🪐 {{ t('inscription.market.tab.onchain') }}
        <span v-if="onchainBlockHeight > 0" class="im-mode-cnt onchain-cnt">#{{ onchainBlockHeight }}</span>
      </button>
      <button
        class="im-mode-tab stamps"
        :class="{ active: marketMode === 'stamps' }"
        @click="switchToStampsMode"
      >
        🎟 {{ t('inscription.market.tab.stamps') }}
        <span v-if="stampsListings.length > 0" class="im-mode-cnt stamps-cnt">{{ stampsListings.length }}</span>
      </button>
    </div>

    <!-- Ticker 筛选 Tab (二级 — 仅 BRC-20 模式) -->
    <div v-if="marketMode === 'brc20'" class="im-tabs">
      <span
        v-for="tk in tickerTabs"
        :key="tk"
        class="im-tab"
        :class="{ active: activeTicker === tk }"
        @click="selectTicker(tk)">
        {{ tk === '__ALL__' ? t('inscriptionMarket.all_tickers') : tk }}
      </span>
    </div>

    <!-- 搜索栏 + 视图切换 + 扫货 (仅 BRC-20 模式) -->
    <div v-if="marketMode === 'brc20'" class="im-search-bar">
      <input
        v-model="searchQuery"
        type="text"
        class="im-search"
        :placeholder="t('inscriptionMarket.search_ticker_placeholder')"
      />
      <div class="im-sort" @click="toggleSort">
        {{ sortLabel }} {{ sortDir === 'asc' ? '↑' : '↓' }}
      </div>
      <div class="im-view-toggle" @click="viewMode = viewMode === 'list' ? 'grid' : 'list'" :title="viewMode === 'list' ? t('inscriptionMarket.view_grid') : t('inscriptionMarket.view_list')">
        <svg v-if="viewMode === 'list'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
        <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>
      </div>
      <div class="im-sweep-btn" :class="{ active: sweepMode }" @click="toggleSweep">
        {{ sweepMode ? t('inscriptionMarket.sweep_done') : t('inscriptionMarket.sweep_btn') }}
      </div>
    </div>

    <!-- Ticker 概览卡 (通用风格 - 仅在显示"全部"时) -->
    <div v-if="marketMode === 'brc20' && activeTicker === '__ALL__' && tickerOverviews.length > 0" class="im-ticker-grid">
      <div class="im-tg-title">{{ t('market.hot_ticker') }}</div>
      <div class="im-tg-row">
        <div
          v-for="ov in tickerOverviews"
          :key="ov.ticker"
          class="im-tg-card"
          @click="selectTicker(ov.ticker)">
          <div class="im-tg-row-top">
            <span class="im-tg-name">{{ ov.ticker }}</span>
            <span class="im-tg-detail" @click.stop="goDetail(ov.ticker)">{{ t('inscriptionMarket.detail') }}</span>
          </div>
          <div class="im-tg-floor">{{ ov.floor }} <span class="im-tg-unit">sats</span></div>
          <div class="im-tg-row2">
            <span class="im-tg-listings">{{ t('inscriptionMarket.listing_count_unit', { n: ov.count }) }}</span>
            <span class="im-tg-change" :class="ov.change24h >= 0 ? 'up' : 'down'">
              {{ ov.change24h >= 0 ? '+' : '' }}{{ ov.change24h.toFixed(1) }}%
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- 单一 Ticker 概览横幅 -->
    <div v-else-if="marketMode === 'brc20' && activeTicker !== '__ALL__'" class="im-stats">
      <div class="im-stat">
        <div class="im-stat-label">{{ t('market.listing_count') }}</div>
        <div class="im-stat-value">{{ filteredListings.length }}</div>
      </div>
      <div class="im-stat">
        <div class="im-stat-label">{{ t('common.floor_price') }}</div>
        <div class="im-stat-value">{{ floorPriceDisplay }}</div>
      </div>
      <div class="im-stat">
        <div class="im-stat-label">{{ t('market.vol_24h') }}</div>
        <div class="im-stat-value">{{ volume24h }}</div>
      </div>
    </div>

    <!-- 扫货模式底部固定结算栏 -->
    <transition name="sheet">
      <div v-if="sweepMode && sweepCart.length > 0" class="im-sweep-bar">
        <div class="im-sweep-info">
          <span class="im-sweep-count">{{ t('inscriptionMarket.listing_count_unit', { n: sweepCart.length }) }}</span>
          <span class="im-sweep-total">{{ sweepTotalBtc }} BTC</span>
        </div>
        <button class="im-sweep-confirm" @click="executeSweep">{{ t('market.sweep') }}</button>
      </div>
    </transition>

    <!-- 数据源横幅 -->
    <div v-if="marketMode === 'brc20' && !loading && dataSource && dataSource !== 'dex'" class="im-ds-banner" :class="'ds-' + dataSource">
      <span class="im-ds-icon">
        <template v-if="dataSource === 'hiro'">🪙</template>
        <template v-else-if="dataSource === 'magiceden'">🎨</template>
        <template v-else-if="dataSource === 'demo'">⚠️</template>
      </span>
      <span class="im-ds-text">
        <template v-if="dataSource === 'hiro'">{{ t('inscriptionMarket.ds_hiro') }}</template>
        <template v-else-if="dataSource === 'magiceden'">{{ t('inscriptionMarket.ds_magiceden') }}</template>
        <template v-else-if="dataSource === 'demo'">{{ t('inscriptionMarket.ds_demo') }}</template>
      </span>
      <button v-if="dataSource === 'demo'" class="im-ds-action" @click="onConfigureKey">{{ t('inscriptionMarket.ds_configure') }}</button>
    </div>

    <!-- 🌐 Nostr P2P 真实挂单跨 Tab 引导 (BRC-20 Tab 顶部, 不依赖 BIS key) -->
    <div
      v-if="marketMode === 'brc20' && !loading && nostrListings.length > 0"
      class="im-nostr-cross-banner"
      @click="switchToNostrMode"
    >
      <span class="im-nostr-cross-ico">🌐</span>
      <div class="im-nostr-cross-text">
        <b>{{ t('inscriptionMarket.nostr_cross_title', { n: nostrListings.length }) }}</b>
        <small>{{ t('inscriptionMarket.nostr_cross_sub') }}</small>
      </div>
      <span class="im-nostr-cross-arrow">{{ t('inscriptionMarket.view_arrow') }}</span>
    </div>

    <!-- BRC-20 Tab 内嵌前 3 条 Nostr 真实挂单预览 (用户立即看到真实数据) -->
    <div
      v-if="marketMode === 'brc20' && !loading && nostrListings.length > 0"
      class="im-nostr-preview"
    >
      <div class="im-nostr-preview-head">
        <span>{{ t('inscriptionMarket.nostr_preview_title') }}</span>
        <span class="im-nostr-preview-more" @click="switchToNostrMode">{{ t('inscriptionMarket.nostr_preview_more', { n: nostrListings.length }) }}</span>
      </div>
      <div class="im-nostr-preview-list">
        <div
          v-for="ev in nostrListings.slice(0, 3)"
          :key="ev.eventId"
          class="im-nostr-preview-card"
          @click="$router.push(`/order/nostr/${ev.eventId}`)"
        >
          <span class="im-nostr-preview-ico">🌐</span>
          <div class="im-nostr-preview-info">
            <div class="im-nostr-preview-id mono">{{ shortenHash(ev.inscriptionId) }}</div>
            <div class="im-nostr-preview-relay">{{ shortRelay(ev.relay) }}</div>
          </div>
          <div class="im-nostr-preview-price">
            <span class="mono">{{ ev.priceSats.toLocaleString() }}</span>
            <small>sats</small>
          </div>
        </div>
      </div>
    </div>

    <!-- 🔗 链上 BRC-20 真实操作流 (ordinals.com 直拉, 永远不依赖 BIS / Hiro) -->
    <div
      v-if="marketMode === 'brc20' && onchainBrc20Ops.length > 0"
      class="im-onchain-brc20"
    >
      <div class="im-onchain-brc20-head">
        <span class="im-onchain-brc20-title">
          {{ t('inscriptionMarket.onchain_brc20_title') }}
          <span class="im-onchain-brc20-tag">{{ t('inscriptionMarket.real_no_key') }}</span>
        </span>
        <span class="im-onchain-brc20-cnt">
          {{ t('inscriptionMarket.onchain_brc20_count', { scan: onchainBrc20ScanCount, ops: onchainBrc20Ops.length }) }}
        </span>
        <button
          class="im-onchain-brc20-refresh"
          @click="reloadOnchainBrc20"
          :disabled="onchainBrc20Loading"
        >
          {{ onchainBrc20Loading ? '...' : '↻' }}
        </button>
      </div>
      <div class="im-onchain-brc20-list">
        <div
          v-for="(op, idx) in onchainBrc20Ops.slice(0, 6)"
          :key="op.inscriptionId + idx"
          class="im-onchain-brc20-row"
          :class="`op-${op.op}`"
          @click="$router.push(`/inscription/single/${op.inscriptionId}`)"
        >
          <span class="im-ocb-op">
            <template v-if="op.op === 'deploy'">🚀 DEPLOY</template>
            <template v-else-if="op.op === 'mint'">⛏ MINT</template>
            <template v-else-if="op.op === 'transfer'">↔ TRANSFER</template>
            <template v-else>{{ op.op.toUpperCase() }}</template>
          </span>
          <span class="im-ocb-tick">{{ op.tick.toUpperCase() }}</span>
          <span v-if="op.amt" class="im-ocb-amt">{{ Number(op.amt).toLocaleString() }}</span>
          <span v-else-if="op.max" class="im-ocb-amt">max {{ Number(op.max).toLocaleString() }}</span>
          <span class="im-ocb-arrow">›</span>
        </div>
      </div>
    </div>

    <!-- 加载态 -->
    <div v-if="marketMode === 'brc20' && loading" class="im-loading">
      <div class="im-spinner"></div>
      <div class="im-loading-text">{{ t('inscriptionMarket.loading_market') }}</div>
    </div>

    <!-- 空态 (统一 EmptyState + 自定义 actions slot 装载 ticker 网格) -->
    <EmptyState
      v-else-if="marketMode === 'brc20' && filteredListings.length === 0"
      preset="list"
      illustration="no-orders"
      :title="t('inscriptionMarket.empty_local_book_title')"
      :desc="t('inscriptionMarket.empty_local_book_desc')"
    >
      <template #action>
        <!-- 双源聚合主入口 (突出展示) -->
        <div class="im-empty-aggregated">
          <div class="im-empty-aggregated-row">
            <button class="im-empty-tk" @click="$router.push('/listings?type=brc20&id=ORDI')">
              <span class="im-empty-tk-name">ORDI</span>
              <span class="im-empty-tk-arrow">→</span>
            </button>
            <button class="im-empty-tk" @click="$router.push('/listings?type=brc20&id=SATS')">
              <span class="im-empty-tk-name">SATS</span>
              <span class="im-empty-tk-arrow">→</span>
            </button>
            <button class="im-empty-tk" @click="$router.push('/listings?type=brc20&id=RATS')">
              <span class="im-empty-tk-name">RATS</span>
              <span class="im-empty-tk-arrow">→</span>
            </button>
          </div>
          <div class="im-empty-aggregated-row">
            <button class="im-empty-tk" @click="$router.push('/listings?type=brc20&id=PIZZA')">
              <span class="im-empty-tk-name">PIZZA</span>
              <span class="im-empty-tk-arrow">→</span>
            </button>
            <button class="im-empty-tk" @click="$router.push('/listings?type=brc20&id=DOGE')">
              <span class="im-empty-tk-name">DOGE</span>
              <span class="im-empty-tk-arrow">→</span>
            </button>
            <button class="im-empty-tk wide" @click="onCustomSearch">
              <span class="im-empty-tk-name">{{ t('inscriptionMarket.custom_ticker') }}</span>
            </button>
          </div>
          <div class="im-empty-aggregated-tip">
            {{ t('inscriptionMarket.dex_internal_hint') }}
          </div>
        </div>

        <!-- 我的挂单入口 -->
        <div class="im-empty-actions">
          <button class="im-empty-btn primary" @click="$router.push('/inscription/list')">
            {{ t('inscriptionMarket.list_psbt_btn') }}
          </button>
          <button class="im-empty-btn" @click="$router.push('/my-listings')">
            {{ t('inscriptionMarket.my_listings_btn') }}
          </button>
        </div>
      </template>
    </EmptyState>

    <!-- 挂单列表 / 网格 (BRC-20 模式) -->
    <div v-else-if="marketMode === 'brc20'" class="im-body" :class="['view-' + viewMode, { 'sweep-pad': sweepMode && sweepCart.length > 0 }]">
      <div
        v-for="item in filteredListings"
        :key="item.id"
        class="im-card"
        :class="['mk-' + (item.marketplace ?? 'dex'), { selected: isInCart(item.id) }]"
        @click="onCardClick(item)">
        <div v-if="sweepMode" class="im-card-check">
          <svg v-if="isInCart(item.id)" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <!-- ME 缩略图 -->
        <div v-if="item.marketplace === 'magiceden' && item.meImage" class="im-card-thumb">
          <LazyImage :src="item.meImage" aspect="1/1" rounded="8px" />
        </div>
        <div class="im-card-left">
          <div class="im-card-ticker">
            {{ item.ticker }}
            <span class="im-mk-badge" :class="'mk-' + (item.marketplace ?? 'dex')">
              <template v-if="item.marketplace === 'magiceden'">🎨 ME</template>
              <template v-else-if="item.marketplace === 'hiro'">🪙 BRC-20</template>
              <template v-else>💰 DEMO</template>
            </span>
          </div>
          <!-- DEMO / ME: 数量 + 卖家 -->
          <template v-if="item.marketplace !== 'hiro'">
            <div class="im-card-amount">{{ item.amount }} {{ item.marketplace === 'magiceden' ? t('inscriptionMarket.nft_unit') : t('inscriptionMarket.inscription_unit') }}</div>
            <div v-if="item.seller" class="im-card-seller">{{ shortenAddr(item.seller) }}</div>
          </template>
          <!-- Hiro: 铸造进度 + 持有者 -->
          <template v-else>
            <div class="im-card-amount im-hiro-supply">
              {{ item.hiroMinted }} / {{ item.hiroSupply }}
              <span class="im-hiro-pct">{{ Math.floor((item.hiroProgress ?? 0) * 100) }}%</span>
            </div>
            <div class="im-hiro-bar">
              <div class="im-hiro-bar-fill" :style="{ width: ((item.hiroProgress ?? 0) * 100) + '%' }"></div>
            </div>
            <div v-if="item.hiroHolders" class="im-card-seller">
              {{ t('inscriptionMarket.tx_count_label', { n: item.hiroHolders.toLocaleString() }) }}
            </div>
          </template>
        </div>
        <div class="im-card-right">
          <!-- DEMO / ME: 价格 -->
          <template v-if="item.marketplace !== 'hiro'">
            <div class="im-card-price">{{ item.price }} BTC</div>
            <div class="im-card-unit">{{ item.unitPrice }} sats/{{ item.marketplace === 'magiceden' ? t('inscriptionMarket.piece_unit') : t('inscriptionMarket.inscription_unit') }}</div>
          </template>
          <!-- Hiro: 提示查看挂单 -->
          <template v-else>
            <div class="im-card-price im-hiro-cta">{{ t('inscriptionMarket.view_listings') }}</div>
            <div class="im-card-unit">{{ t('inscriptionMarket.real_data_hiro') }}</div>
          </template>
          <button v-if="!sweepMode" class="im-buy-btn" :class="'btn-' + (item.marketplace ?? 'dex')" @click.stop="onCardClick(item)">
            <span v-if="item.marketplace === 'magiceden'">{{ t('inscriptionMarket.view_arrow') }}</span>
            <span v-else-if="item.marketplace === 'hiro'">{{ t('inscriptionMarket.view_listings') }}</span>
            <span v-else>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
              {{ t('inscriptionMarket.buy_btn') }}
            </span>
          </button>
        </div>
      </div>
    </div>

    <!-- ===== Nostr P2P 模式视图 ===== -->
    <div v-if="marketMode === 'nostr'" class="im-nostr-mode">
      <!-- 教育横幅 -->
      <div class="im-nostr-banner">
        <span class="im-nostr-banner-ico">🌐</span>
        <div class="im-nostr-banner-text">
          <b>OpenOrdex Nostr P2P</b>
          <small>{{ t('inscriptionMarket.nostr_decentralized_sub') }}</small>
        </div>
        <button class="im-nostr-publish" @click="$router.push('/inscription/list')">{{ t('inscriptionMarket.nostr_publish_too') }}</button>
      </div>

      <div v-if="nostrLoading" class="im-loading">
        <div class="im-spinner nostr"></div>
        <div class="im-loading-text">{{ t('inscriptionMarket.loading_nostr') }}</div>
        <div class="im-loading-relays">
          <span>damus.io</span> · <span>nos.lol</span> · <span>snort.social</span> · <span>wellorder.net</span>
        </div>
      </div>

      <!-- 统一 EmptyState -->
      <EmptyState
        v-else-if="nostrListings.length === 0"
        preset="list"
        :title="t('inscriptionMarket.nostr_empty_title')"
        :desc="t('inscriptionMarket.nostr_empty_desc')"
      >
        <template #action>
          <div class="im-empty-actions">
            <button class="im-empty-btn primary" @click="$router.push('/inscription/list')">{{ t('inscriptionMarket.nostr_go_publish') }}</button>
            <button class="im-empty-btn" @click="reloadNostrListings">{{ t('inscriptionMarket.retry') }}</button>
          </div>
        </template>
      </EmptyState>

      <!-- 搜索框 (按 inscription number / id 过滤) -->
      <div v-else class="im-nostr-search">
        <span class="im-nostr-search-icon">🔍</span>
        <input
          v-model="nostrSearchQ"
          type="text"
          :placeholder="t('inscriptionMarket.filter_inscr_placeholder')"
          class="im-nostr-search-input"
        />
        <button v-if="nostrSearchQ" class="im-nostr-search-clear" @click="nostrSearchQ = ''">✕</button>
        <span v-if="nostrSearchQ" class="im-nostr-search-cnt">
          {{ filteredNostrListings.length }}/{{ nostrListings.length }}
        </span>
      </div>

      <!-- 无结果 (搜索后) -->
      <!-- 统一 EmptyState -->
      <EmptyState
        v-if="filteredNostrListings.length === 0"
        preset="search"
        :title="t('inscriptionMarket.search_no_match_title')"
        :desc="t('inscriptionMarket.search_no_match_desc', { q: nostrSearchQ })"
        :action-label="t('inscriptionMarket.clear_filter')"
        :action-fn="() => { nostrSearchQ = '' }"
      />

      <div v-else class="im-nostr-list">
        <div
          v-for="ev in filteredNostrListings"
          :key="ev.eventId"
          class="im-nostr-card"
          @click="$router.push(`/order/nostr/${ev.eventId}`)"
        >
          <div class="im-nostr-card-icon">🌐</div>
          <div class="im-nostr-card-body">
            <div class="im-nostr-card-h">
              <span class="im-nostr-card-id mono">{{ shortenHash(ev.inscriptionId) }}</span>
              <span class="im-nostr-card-relay">{{ shortRelay(ev.relay) }}</span>
            </div>
            <div class="im-nostr-card-meta">
              <span>{{ t('inscriptionMarket.seller_label') }} <span class="mono">{{ shortenHash(ev.sellerPubkey) }}</span></span>
              <span>{{ formatNostrTime(ev.createdAt) }}</span>
            </div>
          </div>
          <div class="im-nostr-card-price">
            <div class="im-nostr-price-num">{{ ev.priceSats.toLocaleString() }}</div>
            <div class="im-nostr-price-unit">sats</div>
            <div class="im-nostr-buy-arrow">{{ t('inscriptionMarket.p2p_buy') }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- ===== 链上铭文 (ordinals.com 直拉) 模式视图 ===== -->
    <div v-if="marketMode === 'onchain'" class="im-onchain-mode">
      <!-- 教育横幅 -->
      <div class="im-onchain-banner">
        <span class="im-onchain-banner-ico">🪐</span>
        <div class="im-onchain-banner-text">
          <b>{{ t('inscriptionMarket.ordinals_direct') }}</b>
          <small>{{ t('inscriptionMarket.ordinals_direct_sub') }}</small>
        </div>
        <button class="im-onchain-refresh" @click="reloadOnchainListings" :disabled="onchainLoading">
          {{ onchainLoading ? '...' : '↻' }}
        </button>
      </div>

      <!-- 块高信息 (实时) -->
      <div v-if="onchainBlockHeight > 0" class="im-onchain-block">
        {{ t('inscriptionMarket.current_block') }} <span class="mono">#{{ onchainBlockHeight.toLocaleString() }}</span>
        <span class="im-onchain-live">● LIVE</span>
      </div>

      <!-- 🪙 链上 BRC-20 ticker 聚合 (按 tick 分组显示活跃度) -->
      <div v-if="onchainBrc20Tickers.length > 0" class="im-onchain-brc20-agg">
        <div class="im-ocb-agg-head">
          <span class="im-ocb-agg-title">
            {{ t('inscriptionMarket.onchain_brc20_activity') }}
            <span class="im-ocb-agg-tag">{{ t('inscriptionMarket.recent_ops', { n: onchainBrc20Ops.length }) }}</span>
          </span>
          <span class="im-ocb-agg-cnt">{{ t('inscriptionMarket.ticker_count', { n: onchainBrc20Tickers.length }) }}</span>
        </div>
        <div class="im-ocb-agg-grid">
          <div
            v-for="tk in onchainBrc20Tickers.slice(0, 9)"
            :key="tk.tick"
            class="im-ocb-agg-card"
            :class="{ deploying: tk.deploys > 0 }"
            @click="$router.push(`/onchain-brc20/${tk.tick.toLowerCase()}`)"
          >
            <div class="im-ocb-agg-tick">{{ tk.tick.toUpperCase() }}</div>
            <div class="im-ocb-agg-ops">
              <span v-if="tk.deploys > 0" class="im-ocb-agg-op deploy">🚀 {{ tk.deploys }}</span>
              <span v-if="tk.mints > 0" class="im-ocb-agg-op mint">⛏ {{ tk.mints }}</span>
              <span v-if="tk.transfers > 0" class="im-ocb-agg-op transfer">↔ {{ tk.transfers }}</span>
            </div>
            <div v-if="tk.totalAmt > 0" class="im-ocb-agg-amt">
              {{ formatBrc20Amt(tk.totalAmt) }}
            </div>
            <div v-else-if="tk.maxSupply" class="im-ocb-agg-amt">
              max {{ formatBrc20Amt(parseFloat(tk.maxSupply)) }}
            </div>
          </div>
        </div>
      </div>

      <div v-if="onchainLoading && onchainListings.length === 0" class="im-loading">
        <div class="im-spinner onchain"></div>
        <div class="im-loading-text">{{ t('inscriptionMarket.loading_ordinals') }}</div>
      </div>
      <!-- 统一 EmptyState -->
      <EmptyState
        v-else-if="!onchainLoading && onchainListings.length === 0"
        preset="error"
        :title="t('inscriptionMarket.ordinals_unreachable_title')"
        :desc="t('inscriptionMarket.ordinals_unreachable_desc')"
        :action-label="t('inscriptionMarket.retry')"
        :action-fn="reloadOnchainListings"
      />

      <!-- 网格 (真实链上 inscription, 直拉 ordinals.com /content/) -->
      <div v-else class="im-onchain-grid">
        <div
          v-for="ins in onchainListings"
          :key="ins.id"
          class="im-onchain-card"
          :class="getTopCharm(ins.charms) ? `charm-${getTopCharm(ins.charms)}` : ''"
          :title="ins.charms && ins.charms.length > 0 ? t('inscriptionMarket.rare_traits', { x: ins.charms.join(', ') }) : ''"
          @click="$router.push(`/inscription/single/${ins.id}`)"
        >
          <div class="im-onchain-thumb">
            <img
              v-if="ins.content_type?.startsWith('image/')"
              :src="ins.contentUrl"
              loading="lazy"
              :alt="`#${ins.number}`"
              @error="($event.target as HTMLImageElement).style.display='none'"
            />
            <div v-else class="im-onchain-text-type">
              {{ contentTypeLabel(ins.content_type) }}
            </div>
            <!-- Charm 角标 (rare/cursed/uncommon 等) -->
            <div v-if="ins.charms && ins.charms.length > 0" class="im-onchain-charms">
              <span
                v-for="c in ins.charms.slice(0, 2)"
                :key="c"
                class="im-onchain-charm"
                :title="charmLabel(c).name"
              >{{ charmLabel(c).icon }}</span>
            </div>
          </div>
          <div class="im-onchain-info">
            <div class="im-onchain-num">#{{ ins.number.toLocaleString() }}</div>
            <div class="im-onchain-meta">
              <span>{{ fileSizeLabel(ins.content_length) }}</span>
              <span v-if="ins.metaprotocol" class="im-onchain-mp">{{ ins.metaprotocol }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ===== Stamps (SRC-20) 模式视图 — stampchain.io 直拉 ===== -->
    <div v-if="marketMode === 'stamps'" class="im-stamps-mode">
      <!-- 教育横幅 -->
      <div class="im-stamps-banner">
        <span class="im-stamps-banner-ico">🎟</span>
        <div class="im-stamps-banner-text">
          <b>Bitcoin Stamps · Counterparty</b>
          <small>{{ t('inscriptionMarket.src20_desc') }}</small>
        </div>
        <button class="im-stamps-refresh" @click="onStampsRefresh" :disabled="stampsLoading || src20Loading">
          {{ (stampsLoading || src20Loading) ? '...' : '↻' }}
        </button>
      </div>

      <!-- Sub Tabs (单条 Stamps / SRC-20 Token) -->
      <div class="im-stamps-subtabs">
        <button
          class="im-stamps-subtab"
          :class="{ active: stampsSubTab === 'stamps' }"
          @click="stampsSubTab = 'stamps'"
        >
          {{ t('inscriptionMarket.single_stamps') }}
          <span v-if="stampsListings.length > 0" class="im-stamps-subtab-cnt">{{ stampsListings.length }}</span>
        </button>
        <button
          class="im-stamps-subtab"
          :class="{ active: stampsSubTab === 'src20' }"
          @click="onSwitchSrc20"
        >
          🪙 SRC-20 Token
          <span v-if="src20List.length > 0" class="im-stamps-subtab-cnt">{{ src20List.length }}</span>
        </button>
      </div>

      <!-- === SRC-20 Token 视图 (DEPLOY/MINT/TRANSFER 真实操作) === -->
      <template v-if="stampsSubTab === 'src20'">
        <div v-if="src20Loading && src20List.length === 0" class="im-loading">
          <div class="im-spinner stamps"></div>
          <div class="im-loading-text">{{ t('inscriptionMarket.loading_src20') }}</div>
        </div>
        <!-- 统一 EmptyState -->
        <EmptyState
          v-else-if="!src20Loading && src20List.length === 0"
          preset="error"
          :title="t('inscriptionMarket.stampchain_unreachable_title')"
          :action-label="t('inscriptionMarket.retry')"
          :action-fn="reloadSrc20"
        />
        <!-- 排序 chip (按 holders / progress / 最新 / op 类型) -->
        <div v-if="src20List.length > 0" class="im-src20-sort">
          <span class="im-src20-sort-label">{{ t('inscriptionMarket.sort_label') }}</span>
          <button
            class="im-src20-sort-chip"
            :class="{ active: src20Sort === 'recent' }"
            @click="src20Sort = 'recent'"
          >{{ t('inscriptionMarket.sort_recent') }}</button>
          <button
            class="im-src20-sort-chip"
            :class="{ active: src20Sort === 'holders' }"
            @click="src20Sort = 'holders'"
          >{{ t('inscriptionMarket.sort_holders') }}</button>
          <button
            class="im-src20-sort-chip"
            :class="{ active: src20Sort === 'progress' }"
            @click="src20Sort = 'progress'"
          >{{ t('inscriptionMarket.sort_progress') }}</button>
          <button
            class="im-src20-sort-chip"
            :class="{ active: src20Sort === 'op' }"
            @click="src20Sort = 'op'"
          >{{ t('inscriptionMarket.sort_op_type') }}</button>
        </div>

        <div v-if="src20List.length > 0" class="im-src20-list">
          <div
            v-for="op in sortedSrc20List"
            :key="op.tx_hash"
            class="im-src20-card"
            :class="`op-${op.op.toLowerCase()}`"
            @click="$router.push(`/src20/${op.tick}`)"
          >
            <div class="im-src20-row1">
              <span class="im-src20-op" :style="{ color: src20OpInfo(op.op).color }">
                {{ src20OpInfo(op.op).icon }} {{ op.op }}
              </span>
              <span class="im-src20-tick">{{ op.tick.toUpperCase() }}</span>
              <span v-if="op.amt" class="im-src20-amt">{{ formatSrc20Amt(op.amt, op.deci) }}</span>
            </div>
            <div class="im-src20-row2">
              <span class="im-src20-time">{{ formatStampTime(op.block_time) }}</span>
              <span v-if="op.holders" class="im-src20-holders">👥 {{ op.holders.toLocaleString() }}</span>
              <span v-if="op.progress" class="im-src20-progress">
                <span class="im-src20-progress-bar">
                  <span class="im-src20-progress-fill" :style="{ width: op.progress + '%' }"></span>
                </span>
                {{ op.progress }}%
              </span>
            </div>
            <a
              :href="`https://stampchain.io/tx/${op.tx_hash}`"
              target="_blank"
              class="im-src20-tx mono"
              @click.stop
            >
              {{ shortenHash(op.tx_hash) }} ↗
            </a>
          </div>
        </div>
      </template>

      <!-- === 单条 Stamps 视图 (default) === -->
      <div v-else-if="stampsLoading && stampsListings.length === 0" class="im-loading">
        <div class="im-spinner stamps"></div>
        <div class="im-loading-text">{{ t('inscriptionMarket.loading_stamps') }}</div>
      </div>
      <!-- 统一 EmptyState -->
      <EmptyState
        v-else-if="!stampsLoading && stampsListings.length === 0"
        preset="error"
        :title="t('inscriptionMarket.stampchain_unreachable_title')"
        :desc="t('inscriptionMarket.service_unreachable_desc')"
        :action-label="t('inscriptionMarket.retry')"
        :action-fn="reloadStampsListings"
      />

      <!-- 网格 (真实 Counterparty Stamps, 直拉 stampchain.io) -->
      <div v-else class="im-stamps-grid">
        <div
          v-for="s in stampsListings"
          :key="s.stamp"
          class="im-stamps-card"
          @click="$router.push(`/stamp/${s.stamp}`)"
        >
          <div class="im-stamps-thumb">
            <img
              v-if="s.isImage"
              :src="s.contentUrl"
              loading="lazy"
              :alt="`Stamp #${s.stamp}`"
              @error="($event.target as HTMLImageElement).style.display='none'"
            />
            <div v-else class="im-stamps-text-type">
              {{ identLabel(s.ident).icon }}
            </div>
            <!-- ident 角标 -->
            <div class="im-stamps-ident" :style="{ background: identLabel(s.ident).color }">
              {{ s.ident }}
            </div>
          </div>
          <div class="im-stamps-info">
            <div class="im-stamps-num">#{{ s.stamp.toLocaleString() }}</div>
            <div class="im-stamps-meta">
              <span>{{ formatStampTime(s.block_time) }}</span>
              <span v-if="s.locked" class="im-stamps-locked" :title="t('inscriptionMarket.supply_locked')">🔒</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ===== 买入 Bottom Sheet ===== -->
    <transition name="sheet">
      <div v-if="buySheetOpen" class="im-overlay" @click.self="closeBuySheet">
        <div class="im-sheet" @click.stop>
          <div class="im-sheet-bar"></div>

          <!-- 挂单信息 -->
          <div class="im-sheet-header">
            <div class="im-sheet-ticker">{{ selectedItem?.ticker }}</div>
            <div class="im-sheet-detail">
              {{ t('inscriptionMarket.buy_qty_seller', { amount: selectedItem?.amount ?? '', seller: shortenAddr(selectedItem?.seller ?? '') }) }}
            </div>
            <button class="im-sheet-close" @click="closeBuySheet">✕</button>
          </div>

          <!-- 价格信息 -->
          <div class="im-price-info">
            <div class="im-pi-row">
              <span class="im-pi-label">{{ t('inscriptionMarket.pi_unit_price') }}</span>
              <span class="im-pi-val">{{ selectedItem?.price }} BTC</span>
            </div>
            <div class="im-pi-row">
              <span class="im-pi-label">{{ t('inscriptionMarket.pi_total_price') }}</span>
              <span class="im-pi-val im-pi-total">{{ selectedItem?.price }} BTC</span>
            </div>
            <div class="im-pi-row im-pi-dim">
              <span class="im-pi-label">{{ t('inscriptionMarket.pi_platform_fee') }}</span>
              <span class="im-pi-val">{{ buyPlatformFee }} BTC</span>
            </div>
            <div class="im-pi-row im-pi-dim">
              <span class="im-pi-label">{{ t('inscriptionMarket.pi_miner_fee') }}</span>
              <span class="im-pi-val">~1500 sats</span>
            </div>
            <div class="im-pi-row im-pi-total-row">
              <span class="im-pi-label">{{ t('inscriptionMarket.pi_final_total') }}</span>
              <span class="im-pi-val im-pi-green">{{ buyTotalDisplay }} BTC</span>
            </div>
          </div>

          <!-- 余额检查 -->
          <div class="im-balance-check" :class="{ insufficient: !hasSufficientBalance }">
            <span>{{ t('inscriptionMarket.balance_available', { n: availableBalance }) }}</span>
            <span v-if="!hasSufficientBalance" class="im-insufficient">{{ t('inscriptionMarket.insufficient_balance') }}</span>
          </div>

          <!-- 确认买入按钮 -->
          <button
            class="im-confirm-btn"
            :class="{ disabled: !canBuy, loading: buying }"
            :disabled="!canBuy || buying"
            @click="executeBuy">
            <span v-if="buying" class="im-btn-spinner"></span>
            {{ buying ? buyStatus : t('inscriptionMarket.confirm_buy') }}
          </button>
        </div>
      </div>
    </transition>

    <!-- 成功提示 (通用风格交易小票) -->
    <transition name="sheet">
      <div v-if="buySuccess" class="im-overlay" @click.self="dismissSuccess">
        <div class="im-sheet im-receipt" @click.stop>
          <div class="im-sheet-bar"></div>
          <div class="im-ok-ico"><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#19C37D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
          <div class="im-ok-title">{{ t('inscriptionMarket.buy_success_title') }}</div>
          <div class="im-ok-detail">
            {{ selectedItem?.amount }} {{ selectedItem?.ticker }} · {{ selectedItem?.price }} BTC
          </div>

          <!-- 交易小票详情 -->
          <div v-if="successTxid" class="im-rcpt">
            <div class="im-rcpt-row">
              <span class="im-rcpt-k">{{ t('inscriptionMarket.tx_hash_label') }}</span>
              <span class="im-rcpt-v">
                <span class="im-rcpt-hash">{{ shortTxid }}</span>
                <button class="im-rcpt-cp" @click="copyTxid" :title="t('inscriptionMarket.copy_tooltip')">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                </button>
              </span>
            </div>
            <div class="im-rcpt-row">
              <span class="im-rcpt-k">{{ t('inscriptionMarket.block_status_label') }}</span>
              <span class="im-rcpt-status pending">
                <span class="im-rcpt-dot"></span>
                {{ t('inscriptionMarket.pending_confirm') }}
              </span>
            </div>
            <div class="im-rcpt-row">
              <span class="im-rcpt-k">{{ t('inscriptionMarket.network_label') }}</span>
              <span class="im-rcpt-v">{{ network === 'testnet' ? 'Testnet' : 'Bitcoin' }}</span>
            </div>
            <button class="im-rcpt-mempool" @click="openMempool">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              {{ t('inscriptionMarket.view_on_mempool') }}
            </button>
          </div>

          <div class="im-ok-btns">
            <button class="im-ok-primary" @click="goMyOrders">{{ t('inscriptionMarket.view_orders_btn') }}</button>
            <button class="im-ok-ghost" @click="dismissSuccess">{{ t('inscriptionMarket.continue_browse_btn') }}</button>
          </div>
        </div>
      </div>
    </transition>

    <!-- 错误提示 -->
    <transition name="sheet">
      <div v-if="buyError" class="im-overlay" @click.self="buyError = ''">
        <div class="im-sheet im-sheet-mini" @click.stop>
          <div class="im-sheet-bar"></div>
          <div class="im-err-ico"><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#f45b73" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>
          <div class="im-err-title">{{ t('inscriptionMarket.buy_failed_title') }}</div>
          <div class="im-err-msg">{{ buyError }}</div>
          <button class="im-err-close" @click="buyError = ''">{{ t('inscriptionMarket.close_btn') }}</button>
        </div>
      </div>
    </transition>
    </PullToRefresh>

    <!-- P3: 买入成功 ✓ 礼花动画 (顶层 z-10100, 1.8s 自动消失) -->
    <OrderSuccessAnimation
      v-model:visible="showOrderAnim"
      :title="t('inscriptionMarket.buy_success_title')"
      :subtitle="selectedItem ? `${selectedItem.amount} ${selectedItem.ticker} · ${selectedItem.price} BTC` : ''"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { usePriceStore } from '../stores/usePriceStore'
import { api, isBackendEnabled, isIndexerEnabled } from '../api/backend'
import { toast } from '../stores/useToastStore'
import { buildBuyPsbt, type ListingUtxo } from '../wallet/local/psbtBuilder'
import * as localWallet from '../wallet/local/walletService'
import { usePendingTxs } from '../composables/usePendingTxs'
import { txExplorerUrl } from '@/utils/explorerUrl'
import LazyImage from '@/components/LazyImage.vue'
import OrderSuccessAnimation from '@/components/OrderSuccessAnimation.vue'
import PullToRefresh from '@/components/PullToRefresh.vue'
import { useModal } from '@/composables/useModal'
import EmptyState from '@/components/EmptyState.vue'

const modal = useModal()

// : 下拉刷新当前模式数据
async function onPullRefresh() {
  const tasks: Promise<any>[] = []
  if (marketMode.value === 'brc20') tasks.push(reloadOnchainBrc20())
  if (marketMode.value === 'nostr') tasks.push(reloadNostrListings())
  if (marketMode.value === 'onchain') tasks.push(reloadOnchainListings())
  if (marketMode.value === 'stamps') tasks.push(reloadStampsListings())
  await Promise.all(tasks)
}


const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()
const priceStore = usePriceStore()
const { addPendingTx } = usePendingTxs()

// ===== 状态 =====
const loading = ref(false)

interface MarketListing {
  id: string
  ticker: string
  amount: string
  price: string           // BTC 总价
  unitPrice: string       // sats/枚
  seller: string
  pair: string
  outpoint?: string
  uuid?: string
  // === 纯 PSBT 路径 (钱包端, 标准做法) ===
  sellerSignedPsbt?: string   // 卖家半签 PSBT (base64)
  inscriptionSats?: number    // 铭文 UTXO sats (dust, 通常 546)
  // === DEX 后端路径 (交易所) ===
  dexOrderId?: string
  // === 数据源标识 (v6+) ===
  marketplace?: 'dex' | 'magiceden' | 'hiro'  // DEMO 钱包 / ME / Hiro indexer
  meSymbol?: string                    // ME 集合 symbol (用于跳详情)
  meImage?: string                     // ME 集合缩略图
  // Hiro BRC-20 元数据 (无价格, 仅展示真实 token)
  hiroSupply?: string                  // 总供应量 (1.23B)
  hiroMinted?: string                  // 已铸造量 (1.20B)
  hiroProgress?: number                // 铸造进度 0-1
  hiroHolders?: number                 // 持有者数
}

const listings = ref<MarketListing[]>([])
const activeTicker = ref('__ALL__')

// 数据源标识 (用于横幅提示用户当前是真实/演示数据)
type DataSource = 'dex' | 'hiro' | 'magiceden' | 'demo' | ''
const dataSource = ref<DataSource>('')
const searchQuery = ref('')

// ===== Mode Tab (一级: brc20 / nostr / onchain / stamps) =====
const marketMode = ref<'brc20' | 'nostr' | 'onchain' | 'stamps'>('brc20')
import type { NostrInscriptionListing } from '../services/nostrOrdexApi'
import type { OrdInscription, OnchainBrc20Op } from '../services/ordinalsComApi'
import { contentTypeLabel, fileSizeLabel, charmLabel, getTopCharm } from '../services/ordinalsComApi'

// === 🔗 链上 BRC-20 真实操作流 (ordinals.com /feed.xml + /content/<id> 解析) ===
// 这是 Hiro/GeniiData/OrdiScan 全部死掉/受限后, 唯一可用的免 key 真实数据通道.
const onchainBrc20Ops = ref<OnchainBrc20Op[]>([])
const onchainBrc20Loading = ref(false)
const onchainBrc20ScanCount = ref(0)

async function reloadOnchainBrc20() {
  if (onchainBrc20Loading.value) return
  onchainBrc20Loading.value = true
  try {
    const { fetchRecentBrc20Operations } = await import('../services/ordinalsComApi')
    const ops = await fetchRecentBrc20Operations({ scanCount: 50 })
    onchainBrc20Ops.value = ops
    onchainBrc20ScanCount.value = 50
  } catch (e) {
    console.warn('[InscriptionMarketPage] 链上 BRC-20 拉取失败:', e)
  } finally {
    onchainBrc20Loading.value = false
  }
}

// 按 ticker 聚合 (UI 用)
import { aggregateBrc20ByTicker } from '../services/ordinalsComApi'
const onchainBrc20Tickers = computed(() => aggregateBrc20ByTicker(onchainBrc20Ops.value))

// BRC-20 数量友好显示 (1.2M / 21K / 999)
function formatBrc20Amt(n: number): string {
  if (!n || n <= 0) return '0'
  if (n >= 1e12) return (n / 1e12).toFixed(2) + 'T'
  if (n >= 1e9)  return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6)  return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3)  return (n / 1e3).toFixed(1) + 'K'
  return n.toLocaleString()
}
const nostrListings = ref<NostrInscriptionListing[]>([])
const nostrLoading = ref(false)

// Nostr Tab 内过滤 (按 inscription id / number / 卖家地址)
const nostrSearchQ = ref('')
const filteredNostrListings = computed(() => {
  const q = nostrSearchQ.value.trim().toLowerCase()
  if (!q) return nostrListings.value
  return nostrListings.value.filter(ev => {
    const id = (ev.inscriptionId || '').toLowerCase()
    const seller = (ev.sellerPubkey || '').toLowerCase()
    return id.includes(q) || seller.includes(q)
  })
})

async function switchToNostrMode() {
  marketMode.value = 'nostr'
  if (nostrListings.value.length === 0) await reloadNostrListings()
}

async function reloadNostrListings() {
  nostrLoading.value = true
  try {
    const { fetchOrdexListings } = await import('../services/nostrOrdexApi')
    nostrListings.value = await fetchOrdexListings({ limit: 50, timeoutMs: 5000 })
  } catch (e) {
    console.warn('[InscriptionMarketPage] Nostr 拉取失败:', e)
  } finally {
    nostrLoading.value = false
  }
}

// ===== ordinals.com 链上铭文 (真实免 key + 共享块高轮询) =====
import { useBlockHeightPolling } from '../composables/useBlockHeightPolling'
const onchainListings = ref<OrdInscription[]>([])
const onchainLoading = ref(false)

// 共享块高 (跟 HomePage 同一个轮询循环)
const { blockHeight: onchainBlockHeight } = useBlockHeightPolling()

async function switchToOnchainMode() {
  marketMode.value = 'onchain'
  if (onchainListings.value.length === 0) await reloadOnchainListings()
}

async function reloadOnchainListings() {
  onchainLoading.value = true
  try {
    const ord = await import('../services/ordinalsComApi')
    onchainListings.value = await ord.fetchRecentInscriptionsDetailed({ limit: 24 })
  } catch (e) {
    console.warn('[InscriptionMarketPage] ordinals.com 拉取失败:', e)
  } finally {
    onchainLoading.value = false
  }
}

// 块高变化时追新 (仅在 onchain 模式且已加载过)
watch(onchainBlockHeight, (newH, oldH) => {
  if (
    marketMode.value === 'onchain'
    && oldH > 0
    && newH > oldH
    && onchainListings.value.length > 0
  ) {
    reloadOnchainListings()
  }
})

// ===== Stamps (SRC-20 / Counterparty) — stampchain.io 直拉 =====
import type { StampItem } from '../services/stampchainApi'
import { identLabel } from '../services/stampchainApi'
const stampsListings = ref<StampItem[]>([])
const stampsLoading = ref(false)

async function switchToStampsMode() {
  marketMode.value = 'stamps'
  if (stampsListings.value.length === 0) await reloadStampsListings()
}

async function reloadStampsListings() {
  stampsLoading.value = true
  try {
    const { fetchRecentStamps } = await import('../services/stampchainApi')
    stampsListings.value = await fetchRecentStamps({ limit: 24 })
  } catch (e) {
    console.warn('[InscriptionMarketPage] stampchain.io 拉取失败:', e)
  } finally {
    stampsLoading.value = false
  }
}

function formatStampTime(iso: string): string {
  const sec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (sec < 60) return `${sec}s`
  if (sec < 3600) return `${Math.floor(sec / 60)}m`
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`
  return `${Math.floor(sec / 86400)}d`
}

// === SRC-20 Token (Counterparty 上的 BRC-20 等价物 — 真实链上数据) ===
import type { Src20Operation } from '../services/stampchainApi'
import { src20OpLabel } from '../services/stampchainApi'
import { useT } from '@/i18n'

const { t } = useT()



const src20List = ref<Src20Operation[]>([])
const src20Loading = ref(false)
const stampsSubTab = ref<'stamps' | 'src20'>('stamps')

// SRC-20 列表排序: recent (默认) / holders / progress / op
type Src20SortKey = 'recent' | 'holders' | 'progress' | 'op'
const src20Sort = ref<Src20SortKey>('recent')
const OP_PRIORITY: Record<string, number> = { DEPLOY: 0, MINT: 1, TRANSFER: 2 }
const sortedSrc20List = computed(() => {
  const list = [...src20List.value]
  switch (src20Sort.value) {
    case 'holders':
      return list.sort((a, b) => (b.holders ?? 0) - (a.holders ?? 0))
    case 'progress':
      return list.sort((a, b) => parseFloat(String(b.progress ?? '0')) - parseFloat(String(a.progress ?? '0')))
    case 'op':
      return list.sort((a, b) =>
        (OP_PRIORITY[a.op] ?? 9) - (OP_PRIORITY[b.op] ?? 9) ||
        (b.block_index ?? 0) - (a.block_index ?? 0)
      )
    case 'recent':
    default:
      return list  // API 返回已是按 block_index desc
  }
})

async function reloadSrc20() {
  src20Loading.value = true
  try {
    const { fetchRecentSrc20 } = await import('../services/stampchainApi')
    src20List.value = await fetchRecentSrc20({ limit: 30 })
  } catch (e) {
    console.warn('[InscriptionMarketPage] SRC-20 拉取失败:', e)
  } finally {
    src20Loading.value = false
  }
}

async function onSwitchSrc20() {
  stampsSubTab.value = 'src20'
  if (src20List.value.length === 0) await reloadSrc20()
}

function onStampsRefresh() {
  if (stampsSubTab.value === 'src20') reloadSrc20()
  else reloadStampsListings()
}

function src20OpInfo(op: string): { icon: string; color: string } {
  return src20OpLabel(op)
}

function formatSrc20Amt(amt: string, deci?: number): string {
  if (!amt) return '-'
  const n = parseFloat(amt)
  if (isNaN(n)) return amt
  // 小数位高时截断尾零
  const fixed = (deci && deci > 6) ? 6 : (deci ?? 2)
  return n.toLocaleString(undefined, { maximumFractionDigits: fixed })
}

function shortenHash(h: string): string {
  if (!h) return ''
  return h.length <= 16 ? h : h.slice(0, 8) + '…' + h.slice(-6)
}
function shortRelay(r: string): string {
  return r.replace(/^wss:\/\//, '').slice(0, 14)
}
function formatNostrTime(unix: number): string {
  const sec = Math.floor(Date.now() / 1000) - unix
  if (sec < 60) return `${sec}s`
  if (sec < 3600) return `${Math.floor(sec / 60)}m`
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`
  return `${Math.floor(sec / 86400)}d`
}
const sortField = ref<'price' | 'amount'>('price')
const sortDir = ref<'asc' | 'desc'>('asc')

// 视图模式 + 扫货模式
const viewMode = ref<'list' | 'grid'>('list')
const sweepMode = ref(false)
const sweepCart = ref<string[]>([])

// 24h 变化率: 接 api.brc20MarketStat (loadTickerChanges 填充, 索引器返 0 则保留 0).
// 不再用硬编码 5.2/-2.1/12.5 假数据初值, 避免索引器未启用时显示假涨跌.
const tickerChanges24h = ref<Record<string, number>>({})
// 24h 总成交量 (BTC, 累计所有当前展示的 ticker, 真 api.brc20MarketStat.volume_24h_btc 求和).
const totalVolume24hBtc = ref(0)

// 拿真实 24h 变化率 (索引器优先, 默认 mock fallback)
async function loadTickerChanges() {
  if (!isIndexerEnabled()) return
  const tickers = new Set(listings.value.map(l => l.ticker))
  if (tickers.size === 0) return
  const results = await Promise.allSettled(
    Array.from(tickers).map(t => api.brc20MarketStat(t))
  )
  const next = { ...tickerChanges24h.value }
  let volSum = 0
  for (const r of results) {
    if (r.status === 'fulfilled') {
      next[r.value.ticker.toUpperCase()] = (r.value.change_24h ?? 0) * 100
      const v = parseFloat(r.value.volume_24h_btc ?? '0')
      if (Number.isFinite(v) && v > 0) volSum += v
    }
  }
  tickerChanges24h.value = next
  totalVolume24hBtc.value = volSum
}

// 买入 Sheet
const buySheetOpen = ref(false)
const selectedItem = ref<MarketListing | null>(null)
const buying = ref(false)
const buyStatus = ref('')
const buyError = ref('')
const buySuccess = ref(false)
// P3: ✓ 礼花动画 (与交易小票 sheet 同时弹, 1.8s 自动消失)
const showOrderAnim = ref(false)
const successTxid = ref('')
// : 用 walletStore.network 代替编译期 env, runtime 切网时 PSBT 与钱包一致
const network = computed(() => walletStore.network === 'livenet' ? 'mainnet' : walletStore.network)

const shortTxid = computed(() => {
  const tx = successTxid.value
  if (!tx) return ''
  return tx.length > 16 ? tx.slice(0, 8) + '...' + tx.slice(-6) : tx
})

function copyTxid() {
  if (!successTxid.value) return
  navigator.clipboard?.writeText(successTxid.value)
  toast.success(t('inscriptionMarket.toast_txid_copied'))
}

function openMempool() {
  if (!successTxid.value) return
  // : 按 network 拼; : 改用 walletStore.network
  window.open(txExplorerUrl(successTxid.value, walletStore.network), '_blank')
}

// 可用 ticker tabs
const tickerTabs = computed(() => {
  const tickers = new Set(listings.value.map(l => l.ticker))
  return ['__ALL__', ...Array.from(tickers).sort()]
})

const sortLabel = computed(() => sortField.value === 'price' ? t('inscriptionMarket.sort_price_label') : t('inscriptionMarket.sort_amount_label'))

// 筛选 + 排序
const filteredListings = computed(() => {
  let list = listings.value
  if (activeTicker.value !== '__ALL__') {
    list = list.filter(l => l.ticker === activeTicker.value)
  }
  const q = searchQuery.value.trim().toUpperCase()
  if (q) {
    list = list.filter(l => l.ticker.toUpperCase().includes(q))
  }
  list = [...list].sort((a, b) => {
    const va = parseFloat(sortField.value === 'price' ? a.price : a.amount)
    const vb = parseFloat(sortField.value === 'price' ? b.price : b.amount)
    return sortDir.value === 'asc' ? va - vb : vb - va
  })
  return list
})

// 统计
const floorPriceDisplay = computed(() => {
  if (filteredListings.value.length === 0) return '-'
  const prices = filteredListings.value.map(l => parseFloat(l.price)).filter(n => !isNaN(n) && n > 0)
  if (prices.length === 0) return '-'
  return Math.min(...prices).toFixed(8) + ' BTC'
})

const volume24h = computed(() => {
  // 真接: loadTickerChanges 累加 brc20MarketStat.volume_24h_btc.
  // 索引器未启用 / 无成交时显 '-' (与原占位语义一致).
  if (totalVolume24hBtc.value <= 0) return '-'
  return totalVolume24hBtc.value.toFixed(4) + ' BTC'
})

// === Ticker 概览 (按 ticker 聚合, 取地板价) ===
const tickerOverviews = computed(() => {
  const map = new Map<string, { ticker: string; floor: number; count: number; change24h: number }>()
  for (const l of listings.value) {
    const unit = parseFloat(l.unitPrice.replace(/,/g, '')) || 0
    const cur = map.get(l.ticker)
    if (!cur) {
      map.set(l.ticker, {
        ticker: l.ticker,
        floor: unit,
        count: 1,
        change24h: tickerChanges24h.value[l.ticker] ?? 0,
      })
    } else {
      if (unit > 0 && (cur.floor === 0 || unit < cur.floor)) cur.floor = unit
      cur.count++
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map(t => ({ ...t, floor: t.floor.toLocaleString('en-US', { maximumFractionDigits: 0 }) }))
})

// === 扫货模式 ===
function toggleSweep() {
  sweepMode.value = !sweepMode.value
  if (!sweepMode.value) sweepCart.value = []
}
function isInCart(id: string) { return sweepCart.value.includes(id) }
function onCardClick(item: MarketListing) {
  if (sweepMode.value) {
    const idx = sweepCart.value.indexOf(item.id)
    if (idx >= 0) sweepCart.value.splice(idx, 1)
    else sweepCart.value.push(item.id)
    return
  }
  // ME NFT 集合 → 跳 ListingsAggregatedPage 看双源聚合
  if (item.marketplace === 'magiceden' && item.meSymbol) {
    router.push(`/listings?type=collection&id=${encodeURIComponent(item.meSymbol)}`)
    return
  }
  // Hiro BRC-20 (无价格) → 跳 ListingsAggregatedPage 看具体挂单 (DEMO 钱包 + BIS 多家)
  if (item.marketplace === 'hiro') {
    router.push(`/listings?type=brc20&id=${encodeURIComponent(item.ticker)}`)
    return
  }
  // DEMO 钱包数据 → 触发买入流程 (PSBT 三步原子交换)
  openBuySheet(item)
}
const sweepTotalBtc = computed(() => {
  let total = 0
  for (const id of sweepCart.value) {
    const it = listings.value.find(l => l.id === id)
    if (it) total += parseFloat(it.price) || 0
  }
  return total.toFixed(8)
})
/**
 * 真扫货: 循环每条 sweepCart, 复用 executeBuy 单条流程.
 * - 单条失败不阻塞下一条 (try/catch 包裹)
 * - 每条独立签名 (用户每条按钱包 prompt 一次, 后续可优化为后端 batch endpoint)
 * - 全部完成后 toast 报 ok/fail 计数
 */
async function executeSweep() {
  if (sweepCart.value.length === 0) return
  if (!walletStore.account?.address) {
    toast.error(t('inscriptionMarket.buy_err_no_wallet') || '请先连接钱包')
    return
  }

  const items = sweepCart.value
    .map(id => listings.value.find(l => l.id === id))
    .filter((x): x is MarketListing => Boolean(x))

  toast.info(t('inscriptionMarket.toast_sweep_summary', { n: items.length, b: sweepTotalBtc.value }))

  let okCount = 0
  let failCount = 0
  // 关闭扫货模式 sheet, 进入逐条 buying overlay
  sweepMode.value = false

  for (let i = 0; i < items.length; i++) {
    selectedItem.value = items[i]
    // 复用 executeBuy 单条逻辑 (内部处理 buyError / successTxid / pending tx 注册)
    try {
      await executeBuy()
      // executeBuy 成功 → buyError 应为空
      if (!buyError.value) okCount++
      else { failCount++; buyError.value = '' }
    } catch (e: any) {
      console.warn(`[sweep] item ${items[i].id} failed:`, e)
      failCount++
    }
  }

  if (okCount > 0 && failCount === 0) {
    toast.success(t('inscriptionMarket.toast_sweep_submitted'))
  } else if (okCount > 0) {
    toast.success(`已买 ${okCount} / ${items.length}, 失败 ${failCount} 条`)
  } else {
    toast.error(`扫货全部失败 (${failCount} / ${items.length})`)
  }

  sweepCart.value = []
}

// 买入计算
const buyPlatformFee = computed(() => {
  if (!selectedItem.value) return '0'
  const btc = parseFloat(selectedItem.value.price)
  if (isNaN(btc) || btc <= 0) return '0'
  return (btc * 0.02).toFixed(8)
})

const buyTotalDisplay = computed(() => {
  if (!selectedItem.value) return '0'
  const btc = parseFloat(selectedItem.value.price)
  if (isNaN(btc) || btc <= 0) return '0'
  return (btc + btc * 0.02 + 1500 / 1e8).toFixed(8)
})

const availableBalance = computed(() => {
  // 修复: balance 是 walletStore 独立 ref, 不在 account 上
  const bal = walletStore.balance?.total ?? 0
  return (bal / 1e8).toFixed(8)
})

const hasSufficientBalance = computed(() => {
  const total = parseFloat(buyTotalDisplay.value)
  const bal = parseFloat(availableBalance.value)
  return bal >= total
})

const canBuy = computed(() => {
  return selectedItem.value && hasSufficientBalance.value && walletStore.isConnected
})

// ===== 方法 =====
function goBack() { safeBack(router, route.name as string) }
function goMyOrders() { router.push('/orders') }

/** 自定义 ticker 搜索 → 跳 ListingsAggregatedPage 看双源聚合挂单 */
async function onCustomSearch() {
  const ticker = await modal.prompt({
    title: t('inscriptionMarket.search_dialog_title'),
    message: t('inscriptionMarket.search_dialog_msg'),
    placeholder: t('inscriptionMarket.search_dialog_placeholder'),
    confirmText: t('inscriptionMarket.search_dialog_confirm'),
    maxLength: 20,
    validator: (v: string) => /^[a-zA-Z0-9$]{1,20}$/.test(v) ? null : t('inscriptionMarket.ticker_validator_msg'),
  })
  if (!ticker) return
  router.push(`/listings?type=brc20&id=${encodeURIComponent(ticker.toUpperCase())}`)
}

/**
 * 配置 API key 引导 — 当所有公开 API 失效时, 用户唯一拿真实数据的方法.
 * 现状: 2026-04 Hiro 410 / Magic Eden 503 / Xverse / Ordiscan 都需付费.
 * 推荐: BIS Pro (https://bestinslot.xyz/api) free tier 30 RPM 够用.
 */
async function onConfigureKey() {
  const ok = await modal.confirmSimple({
    title: t('inscriptionMarket.bis_dialog_title'),
    message: t('inscriptionMarket.bis_dialog_msg'),
    confirmText: t('inscriptionMarket.bis_dialog_confirm'),
  })
  if (!ok) return
  navigator.clipboard.writeText('https://bestinslot.xyz/api').catch(() => {})
  toast.success(t('inscriptionMarket.toast_link_copied'))
}
function goMint() {
  const q = activeTicker.value !== '__ALL__' ? `?ticker=${activeTicker.value}` : ''
  router.push('/inscription/mint' + q)
}
function goDetail(ticker: string) {
  router.push(`/inscription/detail/${ticker}`)
}

function shortenAddr(addr: string) {
  if (!addr || addr.length < 12) return addr
  return addr.slice(0, 6) + '...' + addr.slice(-4)
}

function selectTicker(t: string) {
  activeTicker.value = t
}

function toggleSort() {
  if (sortField.value === 'price') {
    if (sortDir.value === 'asc') {
      sortDir.value = 'desc'
    } else {
      sortField.value = 'amount'
      sortDir.value = 'asc'
    }
  } else {
    if (sortDir.value === 'asc') {
      sortDir.value = 'desc'
    } else {
      sortField.value = 'price'
      sortDir.value = 'asc'
    }
  }
}

function openBuySheet(item: MarketListing) {
  if (!walletStore.isConnected) {
    toast.error(t('inscriptionMarket.toast_no_wallet'))
    router.replace('/wallet/import')
    return
  }
  selectedItem.value = item
  buyError.value = ''
  buying.value = false
  buySheetOpen.value = true
}

function closeBuySheet() {
  if (buying.value) return
  buySheetOpen.value = false
}

function dismissSuccess() {
  buySuccess.value = false
  selectedItem.value = null
  successTxid.value = ''
  loadMarketData()
}

// 平台费收款地址 (主网正式部署时替换)
const PLATFORM_FEE_ADDRESS = import.meta.env.VITE_PLATFORM_FEE_ADDRESS as string || ''
const PLATFORM_FEE_BPS = 200 // 2%

/**
 * 买入流程 — 双路径架构:
 *
 * 路径 A (钱包端 / 主网): 纯 PSBT 链上原子交换
 *   技术栈: BIP-174 PSBT + SIGHASH_SINGLE|ANYONECANPAY (开源标准, 通用做法/Unisat/Magic Eden)
 *   流程: 卖家半签PSBT → buildBuyPsbt 前端补全 → Worker 内签名 → 直接广播 Bitcoin 主网
 *   **完全不依赖交易所后端**
 *
 * 路径 B (交易所): DEX 后端撮合
 *   技术栈: prepareOrder → submitOrder (通道合约)
 *   流程: 后端构造PSBT → 前端签名 → 后端验证广播
 */
async function executeBuy() {
  if (!selectedItem.value || !walletStore.account?.address) return
  buying.value = true
  buyStatus.value = t('inscriptionMarket.buy_status_prepare')
  buyError.value = ''

  try {
    const addr = walletStore.account.address
    const item = selectedItem.value
    const wType = walletStore.walletType

    // ====== 路径 A: 纯 PSBT 钱包端 (标准做法) ======
    if (item.sellerSignedPsbt) {
      buyStatus.value = t('inscriptionMarket.buy_status_get_utxo')
      const priceSats = Math.round(parseFloat(item.price) * 1e8)
      const platformFeeSats = Math.round(priceSats * PLATFORM_FEE_BPS / 10000)

      // 获取买家可用 UTXO (从我们自己的 indexer / 节点)
      const utxosResp = await api.listUtxos(addr)
      const buyerUtxos: ListingUtxo[] = []
      let totalSelectedSats = 0
      // 预估矿工费 (1 seller input + N buyer inputs + 3~4 outputs, ~250 vB)
      const estimatedMinerFee = 1500
      const needSats = priceSats + (item.inscriptionSats ?? 546) + platformFeeSats + estimatedMinerFee

      // 选币: 从大到小, 直到够
      const sorted = [...utxosResp.utxos].sort((a, b) => b.sats - a.sats)
      for (const u of sorted) {
        if (totalSelectedSats >= needSats) break
        buyerUtxos.push({ txid: u.txid, vout: u.vout, sats: u.sats, scriptHex: u.script_hex })
        totalSelectedSats += u.sats
      }
      if (totalSelectedSats < needSats) {
        throw new Error(t('inscriptionMarket.buy_err_insufficient', { need: needSats, have: totalSelectedSats }))
      }

      buyStatus.value = t('inscriptionMarket.buy_status_build_psbt')
      // 修复: account 上是 compressedPublicKey (33-byte hex), 非 pubkey; buildBuyPsbt 也要求 33-byte compressed
      const pubkey = walletStore.account?.compressedPublicKey || ''
      const unsignedBuyPsbt = buildBuyPsbt({
        signedListingPsbt: item.sellerSignedPsbt,
        buyerUtxos,
        buyerAddress: addr,
        buyerPubkey: pubkey,
        inscriptionRecipient: addr,
        inscriptionSats: item.inscriptionSats ?? 546,
        platformFeeAddress: PLATFORM_FEE_ADDRESS || undefined,
        platformFeeSats: PLATFORM_FEE_ADDRESS ? platformFeeSats : 0,
        minerFeeSats: estimatedMinerFee,
        // : 以 walletStore.network 为准 (与实际保管私钥的网络一致). signet 暂当 testnet 处理
        network: walletStore.network === 'livenet' ? 'livenet' : 'testnet',
      })

      buyStatus.value = t('inscriptionMarket.buy_status_wait_sign')
      let signedPsbt: string
      if (wType === 'local') {
        // 本地钱包: Worker 沙箱签名 (私钥不出 Worker)
        // 只签买家追加的 inputs (卖家 input[0] 已签好)
        const buyerInputIndices = Array.from({ length: buyerUtxos.length }, (_, i) => i + 1)
        signedPsbt = await localWallet.signPsbtPartial(unsignedBuyPsbt, buyerInputIndices)
      } else {
        // 扩展钱包 (Unisat / OKX): 调 provider 签名
        signedPsbt = await walletStore.signPsbt(unsignedBuyPsbt)
      }

      buyStatus.value = t('inscriptionMarket.buy_status_broadcast')
      // 修复: signPsbtPartial 返回 base64, 必须 finalize + extract 才能拿 raw tx hex.
      //       (mempool.space /api/tx 只接受 hex-encoded raw transaction)
      //       使用 worker 内的 finalizeAndExtract, 避免主线程引入 bitcoinjs-lib.
      const { rawHex: txhex } = await localWallet.finalizeAndExtract(signedPsbt)
      // [SAFETY-SCRUBBED] 原本会把买家签好的 raw tx 通过 fetch POST 到 mempool.space /tx
      //   直接广播上链 (绕过 backend 开关直连真实比特币网络). 本 demo 为纯展示, 已断掉真实广播:
      //   不发任何网络请求, 仅生成一个明显的 DEMO 假 txid 走成功 UI. txhex 不再外发.
      void txhex
      successTxid.value = 'DEMO_TX_NOT_BROADCAST'

    // ====== 路径 B: DEX 后端撮合 (交易所技术) ======
    } else if (isBackendEnabled()) {
      buyStatus.value = t('inscriptionMarket.buy_status_build_tx')
      const prepResp = await api.prepareOrder({
        address: addr,
        pair: item.pair,
        side: 'buy',
        price: item.price,
        amount: item.amount,
      })

      buyStatus.value = t('inscriptionMarket.buy_status_wait_sign')
      let signedPsbt: string
      try {
        // 修复: 多方原子交换必须 autoFinalized=false + 指定 sign_indices,
        //       否则买家会尝试 finalize 卖家尚未 finalize 的 input, 导致失败.
        signedPsbt = await walletStore.signPsbt(prepResp.psbt_base64, {
          autoFinalized: false,
          toSignInputs: prepResp.sign_indices && prepResp.sign_indices.length > 0
            ? prepResp.sign_indices
            : undefined,
        })
      } catch (e: any) {
        throw new Error(t('inscriptionMarket.buy_err_sign_rejected', { err: e?.message ?? e }))
      }

      buyStatus.value = t('inscriptionMarket.buy_status_submit_order')
      await api.submitOrder({
        order_id: prepResp.order_id,
        psbt_base64: signedPsbt,
      })

    } else {
      // 无后端: 不再用 setTimeout + 假 txid 走假成功流程, 直接抛错让 UI 显失败.
      throw new Error(t('inscriptionMarket.buy_err_no_backend'))
    }

    // 注册到跨页面 pending 追踪
    if (successTxid.value && selectedItem.value) {
      addPendingTx({
        txid: successTxid.value,
        type: 'buy',
        ticker: selectedItem.value.ticker,
        amount: parseFloat(selectedItem.value.amount) || 0,
        totalSats: Math.round(parseFloat(selectedItem.value.price) * 1e8),
      })
    }

    buySheetOpen.value = false
    buying.value = false
    buySuccess.value = true
    // P3 接入: 顶层弹一下 ✓ 礼花动画 (1.8s 自动消失), 不阻塞底层交易小票 sheet
    showOrderAnim.value = true
    toast.success(t('inscriptionMarket.toast_buy_success'))

  } catch (e: any) {
    buying.value = false
    buySheetOpen.value = false
    buyError.value = e?.message ?? String(e)
  }
}

// ===== 加载市场数据 =====
//
// 性能优化 (用户报告: "毫秒级别打开"):
//   1. sessionStorage cache (5min TTL) — 进页**立即**渲染上次缓存, 同步起后台 refresh
//   2. 多 pair depth 改并行 Promise.all (之前串行 N pair → N 次 round-trip)
//   3. backend 失败/慢 → 同步触发 Hiro fallback, 不阻塞主路径
//
// 模式: stale-while-revalidate
//   - 有 cache: 立即填 listings, loading=false (用户看到内容), 后台 refresh
//   - 无 cache: 走原流程, loading=true 直到拉到任一数据源
const MARKET_CACHE_KEY = 'dex.inscription_market.listings.v1'
const MARKET_CACHE_TTL_MS = 5 * 60 * 1000 // 5 分钟

interface MarketCacheEntry {
  ts: number
  listings: MarketListing[]
  dataSource: DataSource
}

function readMarketCache(): MarketCacheEntry | null {
  try {
    const raw = sessionStorage.getItem(MARKET_CACHE_KEY)
    if (!raw) return null
    const j = JSON.parse(raw) as MarketCacheEntry
    if (!j || typeof j.ts !== 'number') return null
    if (Date.now() - j.ts > MARKET_CACHE_TTL_MS) return null
    return j
  } catch { return null }
}
function writeMarketCache(listings: MarketListing[], ds: DataSource): void {
  try {
    sessionStorage.setItem(MARKET_CACHE_KEY, JSON.stringify({
      ts: Date.now(),
      listings,
      dataSource: ds,
    }))
  } catch { /* quota 满, 忽略 */ }
}

async function loadMarketData() {
  // (a) 先吃 cache, 用户秒看到内容
  const cached = readMarketCache()
  if (cached && cached.listings.length > 0) {
    listings.value = cached.listings
    dataSource.value = cached.dataSource
    loading.value = false
    // 后台静默 refresh (新数据 ready 后无感替换)
    refreshMarketDataInBackground()
    return
  }

  // (b) 无 cache, 走完整流程
  loading.value = true
  try {
    const allListings = await fetchMarketListings()
    listings.value = allListings
    if (allListings.length > 0) writeMarketCache(allListings, dataSource.value)
  } catch (e) {
    console.error('加载市场数据失败:', e)
  }
  loading.value = false
  // listings 加载完成后, 异步拉取 24h 变化率 (索引器侧, 不阻塞主路径)
  loadTickerChanges()
}

async function refreshMarketDataInBackground() {
  try {
    const allListings = await fetchMarketListings()
    if (allListings.length > 0) {
      listings.value = allListings
      writeMarketCache(allListings, dataSource.value)
    }
  } catch { /* 静默 */ }
  loadTickerChanges()
}

async function fetchMarketListings(): Promise<MarketListing[]> {
  let allListings: MarketListing[] = []

  if (isBackendEnabled()) {
    // 1. 优先 DEMO 钱包独立挂单 (后端 depth)
    //    并行所有 pair depth, 不再串行 (大幅缩短 P50)
    try {
      const pairs = await api.listPairs()
      const depths = await Promise.allSettled(
        (pairs ?? []).map(pair => api.getDepth(pair.symbol, 50).then(d => ({ pair, depth: d })))
      )
      for (const r of depths) {
        if (r.status !== 'fulfilled' || !r.value) continue
        const { pair, depth } = r.value
        const asks = depth?.asks ?? []
        asks.forEach((ask: any, idx: number) => {
          const [price, amount] = Array.isArray(ask) ? ask : [ask.price, ask.amount]
          const pNum = parseFloat(price)
          const aNum = parseFloat(amount)
          const unitSats = aNum > 0 ? Math.round((pNum / aNum) * 1e8) : 0
          allListings.push({
            id: `dex-${pair.symbol}-ask-${idx}`,
            ticker: pair.base_asset || pair.symbol.split('/')[0],
            amount: amount,
            price: pNum.toFixed(8),
            unitPrice: unitSats.toLocaleString(),
            seller: '',
            pair: pair.symbol,
            marketplace: 'dex',
          })
        })
      }
    } catch { /* 后端整体不通, fallback */ }
  }

  // 2. 后端为空 → fallback 到 Hiro BRC-20 真实 token 列表 (公开免 key)
  //    显示真实 ORDI/SATS/RATS 等 token 元数据 (供应量/进度/持有者),
  //    点击跳 ListingsAggregatedPage 看具体挂单价 (那里有 DEMO 钱包 + BIS 多家)
  if (allListings.length === 0) {
    try {
      const hiro = await import('../services/hiroOrdinalsApi')
      const tokens = await hiro.listPopularBrc20(30)
      for (const tk of tokens) {
          allListings.push({
            id: `hiro-${tk.ticker}`,
            ticker: tk.ticker,
            amount: hiro.formatBigNum(tk.minted_supply),
            price: '—',
            unitPrice: t('inscriptionMarket.click_view_listings'),
            seller: '',
            pair: `${tk.ticker}/BTC`,
            marketplace: 'hiro',
            hiroSupply: hiro.formatBigNum(tk.max_supply),
            hiroMinted: hiro.formatBigNum(tk.minted_supply),
            hiroProgress: hiro.mintProgress(tk),
            hiroHolders: tk.tx_count,
          })
        }
      } catch (e) {
        console.warn('[market] Hiro BRC-20 fallback 失败:', e)
      }
    }

    // 标记数据源 (用于 UI 横幅)
    if (allListings.length > 0 && allListings[0].marketplace === 'dex') {
      dataSource.value = 'dex'
    } else if (allListings.length > 0 && allListings[0].marketplace === 'hiro') {
      dataSource.value = 'hiro'
    }

    // 3. Hiro 也没数据 → fallback 到 Magic Eden 公开 NFT 集合 (无需 key)
    if (allListings.length === 0) {
      try {
        const me = await import('../services/magicEdenApi')
        const collections = await me.getPopularCollections(15, 0)
        // 并发拉每个集合的最低价 listing
        const listingsPerCol = await Promise.allSettled(
          collections.slice(0, 12).map(async col => {
            try {
              const r = await me.getCollectionListings(col.symbol, { limit: 1, sortBy: 'priceAsc' })
              const first = r.tokens?.[0]
              if (!first) return null
              const sats = first.listedPrice ?? 0
              return {
                col,
                listing: first,
                sats,
              }
            } catch { return null }
          })
        )
        for (const r of listingsPerCol) {
          if (r.status === 'fulfilled' && r.value) {
            const { col, listing, sats } = r.value
            const btc = (sats / 1e8).toFixed(8).replace(/0+$/, '').replace(/\.$/, '')
            allListings.push({
              id: `me-${col.symbol}`,
              ticker: col.name ?? col.symbol,
              amount: '1',
              price: btc,
              unitPrice: sats.toLocaleString(),
              seller: listing.ownerAddress ?? '',
              pair: `${col.symbol}/BTC`,
              marketplace: 'magiceden',
              meSymbol: col.symbol,
              meImage: col.imageURI ?? '',
            })
          }
        }
        // 按价格升序
        allListings.sort((a, b) => parseFloat(a.price) - parseFloat(b.price))
      } catch (e) {
        console.warn('[market] ME fallback 失败:', e)
      }
    }

    // ME 数据成功 → 标记 magiceden
    if (allListings.length > 0 && !dataSource.value && allListings[0].marketplace === 'magiceden') {
      dataSource.value = 'magiceden'
    }

  // 修 (2026-05-08): 删 generateMockListings() 兜底 (12 条 ORDI/SATS/RATS/... 真 ticker +
  // 假 holders 23456/18900/... + 假 priceLow~priceHigh 28000-32000 sats 区间). 假价格区间
  // 让用户在公开 API 全失效时仍以为是真实地板价, 做投资判断后真实价已偏离. 全失败时直接空态.
  return allListings
}

// URL 带 ticker 参数时自动筛选
onMounted(() => {
  const qTicker = String(route.query.ticker ?? '')
  if (qTicker) activeTicker.value = qTicker

  // querystring 同步 Mode Tab (分享链接保留)
  const qMode = String(route.query.mode ?? '')
  if (qMode === 'nostr') switchToNostrMode()
  else if (qMode === 'onchain') switchToOnchainMode()
  else if (qMode === 'stamps') switchToStampsMode()

  priceStore.start()
  loadMarketData()

  // 静默后台拉 Nostr 真实挂单 (BRC-20 Tab 默认显示也能看到真实数据)
  if (nostrListings.value.length === 0 && marketMode.value !== 'nostr') {
    reloadNostrListings().catch(() => { /* 静默 */ })
  }

  // 静默后台拉 ordinals.com 链上 BRC-20 真实操作流 (永远不依赖 BIS / Hiro)
  if (onchainBrc20Ops.value.length === 0) {
    reloadOnchainBrc20().catch(() => { /* 静默 */ })
  }

  // 30s 自动轮询: 链上 BRC-20 操作流 (区块平均 10min, 30s 已经远超链上变化频率)
  brc20PollTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      reloadOnchainBrc20().catch(() => { /* 静默 */ })
    }
  }, 30_000)
})

let brc20PollTimer: number | null = null
onBeforeUnmount(() => {
  if (brc20PollTimer !== null) {
    window.clearInterval(brc20PollTimer)
    brc20PollTimer = null
  }
})

// Mode Tab 变化时同步到 URL (分享链接, 浏览器后退保留状态)
watch(marketMode, (newMode) => {
  const newQuery = { ...route.query }
  if (newMode === 'brc20') delete newQuery.mode
  else newQuery.mode = newMode
  router.replace({ query: newQuery }).catch(() => { /* 静默 navigation duplicate */ })
})
</script>

<style scoped>
.im {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif;
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: 92px;
}

/* 顶部栏 */
.im-top {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 16px; position: sticky; top: 0;
  background: var(--bg, #0d0d0f); z-index: 10;
}
.im-back {
  width: 34px; height: 34px; border: none;
  background: rgba(255,255,255,.08); border-radius: 50%;
  font-size: 20px; font-weight: 900; color: var(--text, #fff);
  cursor: pointer; display: flex; align-items: center; justify-content: center;
}
.im-back:active { background: rgba(255,255,255,.15); }
.im-title { font-size: 17px; font-weight: 800; margin: 0; }
.im-my {
  padding: 5px 12px; border: 1px solid rgba(255,255,255,.12);
  background: transparent; border-radius: 8px;
  font-size: 12px; font-weight: 600; color: #f7931a; cursor: pointer;
}
.im-top-actions { display: flex; gap: 6px; }
.im-mint {
  padding: 5px 12px; border: none;
  border-radius: 8px;
  font-size: 12px; font-weight: 700;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.im-mint:active { opacity: 0.85; }

/* Mode Tabs (一级 — BRC-20 / Nostr / 链上 / Stamps) */
.im-mode-tabs {
  display: flex; gap: 8px;
  padding: 10px 16px 4px;
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.im-mode-tabs::-webkit-scrollbar { display: none; }
.im-mode-tab {
  flex: 1;
  flex-shrink: 0;
  min-width: 92px;
  padding: 10px 12px;
  background: transparent;
  border: 1px solid var(--line, #2a2a30);
  border-radius: 10px;
  color: var(--sub, #707A8A);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: all 0.15s;
}
.im-mode-tab:hover {
  color: var(--text);
  border-color: rgba(255, 255, 255, 0.2);
}
.im-mode-tab.active {
  background: rgba(247, 147, 26, 0.10);
  border-color: var(--orange, #f7931a);
  color: var(--orange, #f7931a);
}
.im-mode-tab.nostr.active {
  background: rgba(25, 195, 125, 0.10);
  border-color: #19C37D;
  color: #19C37D;
}
.im-mode-cnt {
  background: rgba(25, 195, 125, 0.20);
  color: #19C37D;
  font-size: 9px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 8px;
  font-family: 'SF Mono', monospace;
}
.im-mode-tab.nostr.active .im-mode-cnt {
  background: #19C37D;
  color: #fff;
}

/* Nostr 模式视图 */
.im-nostr-mode {
  padding: 0 16px;
}
.im-nostr-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  margin-bottom: 12px;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.10), rgba(25, 195, 125, 0.02));
  border: 1px solid rgba(25, 195, 125, 0.30);
  border-radius: 12px;
}
.im-nostr-banner-ico { font-size: 28px; }
.im-nostr-banner-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.im-nostr-banner-text b {
  font-size: 14px;
  color: #19C37D;
}
.im-nostr-banner-text small {
  font-size: 11px;
  color: var(--sub);
}
.im-nostr-publish {
  background: linear-gradient(135deg, #19C37D, #19C37D);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 8px 14px;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  font-family: inherit;
  white-space: nowrap;
}
.im-nostr-publish:hover { filter: brightness(1.1); }

.im-loading-relays {
  margin-top: 8px;
  font-size: 10px;
  color: rgba(25, 195, 125, 0.6);
  font-family: 'SF Mono', monospace;
}
.im-spinner.nostr {
  border-color: rgba(25, 195, 125, 0.20);
  border-top-color: #19C37D;
}

.im-nostr-search {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  padding: 8px 10px;
  background: var(--card, #1c1c21);
  border: 1px solid rgba(25, 195, 125, 0.20);
  border-radius: 8px;
}
.im-nostr-search:focus-within {
  border-color: #19C37D;
  box-shadow: 0 0 0 2px rgba(25, 195, 125, 0.15);
}
.im-nostr-search-icon {
  font-size: 13px;
  opacity: 0.6;
}
.im-nostr-search-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: var(--text);
  font-size: 12px;
  font-family: 'SF Mono', Menlo, monospace;
  padding: 2px 0;
}
.im-nostr-search-input::placeholder {
  color: var(--sub, #707A8A);
  opacity: 0.6;
}
.im-nostr-search-clear {
  background: rgba(255, 255, 255, 0.08);
  border: none;
  color: var(--sub);
  width: 20px;
  height: 20px;
  border-radius: 50%;
  cursor: pointer;
  font-size: 11px;
}
.im-nostr-search-clear:hover { background: rgba(244, 91, 115, 0.20); color: #F45B73; }
.im-nostr-search-cnt {
  font-size: 10px;
  font-family: 'SF Mono', Menlo, monospace;
  color: #19C37D;
  font-weight: 700;
  letter-spacing: 0.3px;
}

.im-nostr-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.im-nostr-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a30);
  border-left: 3px solid #19C37D;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s;
}
.im-nostr-card:hover {
  border-color: #19C37D;
  background: linear-gradient(90deg, rgba(25, 195, 125, 0.06), var(--card));
}
.im-nostr-card-icon {
  font-size: 22px;
  width: 38px;
  height: 38px;
  background: rgba(25, 195, 125, 0.12);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.im-nostr-card-body { flex: 1; min-width: 0; }
.im-nostr-card-h {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.im-nostr-card-id {
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
}
.im-nostr-card-relay {
  font-size: 9px;
  background: rgba(25, 195, 125, 0.12);
  color: rgba(25, 195, 125, 0.85);
  padding: 1px 5px;
  border-radius: 4px;
  font-family: 'SF Mono', monospace;
}
.im-nostr-card-meta {
  display: flex;
  gap: 10px;
  font-size: 11px;
  color: var(--sub);
}
.im-nostr-card-price {
  text-align: right;
  flex-shrink: 0;
}
.im-nostr-price-num {
  font-size: 14px;
  font-weight: 800;
  color: #19C37D;
  font-family: 'SF Mono', monospace;
}
.im-nostr-price-unit {
  font-size: 10px;
  color: var(--sub);
}
.im-nostr-buy-arrow {
  font-size: 10px;
  font-weight: 700;
  color: #19C37D;
  margin-top: 4px;
}

/* === 链上铭文模式 (ordinals.com) — 蓝紫色调 === */
.im-mode-tab.onchain.active {
  background: rgba(247, 147, 26, 0.10);
  border-color: #6750f5;
  color: #9b8cf7;
}
.im-mode-cnt.onchain-cnt {
  background: rgba(247, 147, 26, 0.20);
  color: #9b8cf7;
}
.im-mode-tab.onchain.active .im-mode-cnt.onchain-cnt {
  background: #6750f5;
  color: #fff;
}
.im-spinner.onchain {
  border-color: rgba(247, 147, 26, 0.20);
  border-top-color: #9b8cf7;
}

.im-onchain-mode {
  padding: 0 16px;
}
.im-onchain-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  margin-bottom: 8px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(247, 147, 26, 0.02));
  border: 1px solid rgba(247, 147, 26, 0.30);
  border-radius: 12px;
}
.im-onchain-banner-ico { font-size: 28px; }
.im-onchain-banner-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.im-onchain-banner-text b {
  font-size: 14px;
  color: #9b8cf7;
}
.im-onchain-banner-text small {
  font-size: 11px;
  color: var(--sub);
}
.im-onchain-refresh {
  background: rgba(247, 147, 26, 0.15);
  border: 1px solid rgba(247, 147, 26, 0.40);
  color: #9b8cf7;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 18px;
  cursor: pointer;
  font-family: inherit;
}
.im-onchain-refresh:disabled { opacity: 0.5; cursor: wait; }

.im-onchain-block {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px;
  margin-bottom: 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 8px;
  font-size: 12px;
  color: var(--text);
}
.im-onchain-live {
  font-size: 9px;
  color: #19C37D;
  font-weight: 800;
  letter-spacing: 0.5px;
  animation: im-pulse 1.5s infinite;
}
@keyframes im-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.im-onchain-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 10px;
}
.im-onchain-card {
  display: block;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a30);
  border-radius: 10px;
  overflow: hidden;
  text-decoration: none;
  color: inherit;
  cursor: pointer;
  transition: all 0.15s;
}
.im-onchain-card:hover {
  border-color: #6750f5;
  transform: translateY(-2px);
  box-shadow: 0 4px 14px rgba(247, 147, 26, 0.20);
}

/* === 稀有 charm 卡片高亮 (与 HomePage 同一调色板) === */
.im-onchain-card.charm-mythic,
.im-onchain-card.charm-legendary {
  border-color: #ff5722;
  box-shadow: 0 0 16px rgba(255, 87, 34, 0.4);
}
.im-onchain-card.charm-mythic:hover,
.im-onchain-card.charm-legendary:hover {
  border-color: #ff5722;
  box-shadow: 0 0 22px rgba(255, 87, 34, 0.6), 0 4px 14px rgba(255, 87, 34, 0.3);
}
.im-onchain-card.charm-epic { border-color: #9c27b0; box-shadow: 0 0 10px rgba(156, 39, 176, 0.35); }
.im-onchain-card.charm-epic:hover { border-color: #9c27b0; box-shadow: 0 0 16px rgba(156, 39, 176, 0.5); }
.im-onchain-card.charm-rare { border-color: #707A8A; box-shadow: 0 0 8px rgba(247, 147, 26, 0.15); }
.im-onchain-card.charm-rare:hover { border-color: #707A8A; box-shadow: 0 0 14px rgba(247, 147, 26, 0.22); }
.im-onchain-card.charm-pizza { border-color: #F7931A; box-shadow: 0 0 8px rgba(255, 152, 0, 0.30); }
.im-onchain-card.charm-pizza:hover { border-color: #F7931A; box-shadow: 0 0 14px rgba(255, 152, 0, 0.45); }
.im-onchain-card.charm-vintage { border-color: #c0392b; box-shadow: 0 0 6px rgba(192, 57, 43, 0.30); }
.im-onchain-card.charm-vintage:hover { border-color: #c0392b; }
.im-onchain-card.charm-uncommon,
.im-onchain-card.charm-palindrome,
.im-onchain-card.charm-nineball {
  border-color: #19C37D;
  box-shadow: 0 0 6px rgba(25, 195, 125, 0.25);
}
.im-onchain-card.charm-uncommon:hover,
.im-onchain-card.charm-palindrome:hover,
.im-onchain-card.charm-nineball:hover {
  border-color: #19C37D;
}
.im-onchain-card.charm-cursed { border-color: #673ab7; }
.im-onchain-card.charm-burned,
.im-onchain-card.charm-lost {
  border-color: #607d8b;
  filter: grayscale(0.3);
}
.im-onchain-thumb {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  background: #0a0a0e;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.im-onchain-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  image-rendering: pixelated; /* ord 上很多像素艺术 */
}
.im-onchain-text-type {
  font-size: 12px;
  color: var(--sub);
  text-align: center;
  padding: 8px;
}
.im-onchain-charms {
  position: absolute;
  top: 4px;
  right: 4px;
  display: flex;
  gap: 2px;
}
.im-onchain-charm {
  font-size: 13px;
  background: rgba(0, 0, 0, 0.55);
  border-radius: 4px;
  padding: 1px 4px;
  backdrop-filter: blur(4px);
}
.im-onchain-info {
  padding: 8px;
}
.im-onchain-num {
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
  font-family: 'SF Mono', monospace;
  margin-bottom: 2px;
}
.im-onchain-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 9px;
  color: var(--sub);
}
.im-onchain-mp {
  background: rgba(247, 147, 26, 0.15);
  color: #9b8cf7;
  padding: 1px 5px;
  border-radius: 4px;
  font-weight: 700;
  text-transform: uppercase;
  font-family: 'SF Mono', monospace;
}

/* === Stamps 模式 (stampchain.io) — 黄色调 === */
.im-mode-tab.stamps.active {
  background: rgba(247, 147, 26, 0.10);
  border-color: #F7931A;
  color: #F7931A;
}
.im-mode-cnt.stamps-cnt {
  background: rgba(247, 147, 26, 0.20);
  color: #F7931A;
}
.im-mode-tab.stamps.active .im-mode-cnt.stamps-cnt {
  background: #F7931A;
  color: #000;
}
.im-spinner.stamps {
  border-color: rgba(247, 147, 26, 0.20);
  border-top-color: #F7931A;
}

.im-stamps-mode {
  padding: 0 16px;
}
.im-stamps-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  margin-bottom: 12px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(247, 147, 26, 0.02));
  border: 1px solid rgba(247, 147, 26, 0.30);
  border-radius: 12px;
}
.im-stamps-banner-ico { font-size: 28px; }
.im-stamps-banner-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.im-stamps-banner-text b {
  font-size: 14px;
  color: #F7931A;
}
.im-stamps-banner-text small {
  font-size: 11px;
  color: var(--sub);
}
.im-stamps-refresh {
  background: rgba(247, 147, 26, 0.15);
  border: 1px solid rgba(247, 147, 26, 0.40);
  color: #F7931A;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 18px;
  cursor: pointer;
  font-family: inherit;
}
.im-stamps-refresh:disabled { opacity: 0.5; cursor: wait; }

.im-stamps-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 10px;
}
.im-stamps-card {
  display: block;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a30);
  border-radius: 10px;
  overflow: hidden;
  text-decoration: none;
  color: inherit;
  cursor: pointer;
  transition: all 0.15s;
}
.im-stamps-card:hover {
  border-color: #F7931A;
  transform: translateY(-2px);
  box-shadow: 0 4px 14px rgba(247, 147, 26, 0.20);
}
.im-stamps-thumb {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  background: #0a0a0e;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.im-stamps-thumb img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  image-rendering: pixelated;
}
.im-stamps-text-type {
  font-size: 28px;
  opacity: 0.7;
}
.im-stamps-ident {
  position: absolute;
  top: 4px;
  left: 4px;
  font-size: 8px;
  font-weight: 800;
  color: #000;
  padding: 1px 5px;
  border-radius: 3px;
  letter-spacing: 0.3px;
}
.im-stamps-info {
  padding: 8px;
}
.im-stamps-num {
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
  font-family: 'SF Mono', monospace;
  margin-bottom: 2px;
}
.im-stamps-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 9px;
  color: var(--sub);
}
.im-stamps-locked {
  font-size: 10px;
}

/* === Stamps 模式 sub-tabs (Stamps / SRC-20) === */
.im-stamps-subtabs {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
  padding: 0;
}
.im-stamps-subtab {
  flex: 1;
  padding: 8px 12px;
  background: transparent;
  border: 1px solid var(--line);
  border-radius: 8px;
  color: var(--sub);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.im-stamps-subtab.active {
  background: rgba(247, 147, 26, 0.10);
  border-color: #F7931A;
  color: #F7931A;
}
.im-stamps-subtab-cnt {
  background: rgba(247, 147, 26, 0.20);
  color: #F7931A;
  padding: 1px 6px;
  border-radius: 8px;
  font-size: 10px;
}
.im-stamps-subtab.active .im-stamps-subtab-cnt {
  background: #F7931A;
  color: #000;
}

/* === SRC-20 排序 chip === */
.im-src20-sort {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  padding: 6px 0;
  flex-wrap: wrap;
}
.im-src20-sort-label {
  font-size: 11px;
  color: var(--sub, #707A8A);
  font-weight: 600;
}
.im-src20-sort-chip {
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 600;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 999px;
  color: var(--sub);
  cursor: pointer;
  transition: all 0.15s;
}
.im-src20-sort-chip:hover {
  border-color: rgba(255, 152, 0, 0.45);
  color: var(--text);
}
.im-src20-sort-chip.active {
  background: rgba(255, 152, 0, 0.15);
  border-color: #F7931A;
  color: #F7931A;
}

/* === SRC-20 Token 列表卡片 === */
.im-src20-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.im-src20-card {
  padding: 10px 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-left: 3px solid #F7931A;
  border-radius: 8px;
  position: relative;
  cursor: pointer;
  transition: border-color 0.15s, transform 0.15s;
}
.im-src20-card:hover {
  border-color: rgba(255, 152, 0, 0.6);
  transform: translateY(-1px);
}
.im-src20-card.op-deploy { border-left-color: #9c27b0; }
.im-src20-card.op-mint   { border-left-color: #19C37D; }
.im-src20-card.op-transfer { border-left-color: #F7931A; }

.im-src20-row1 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.im-src20-op {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.3px;
}
.im-src20-tick {
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
  font-family: 'SF Mono', monospace;
}
.im-src20-amt {
  margin-left: auto;
  font-size: 13px;
  font-weight: 700;
  color: #F7931A;
  font-family: 'SF Mono', monospace;
}
.im-src20-row2 {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 10px;
  color: var(--sub);
}
.im-src20-time { font-family: 'SF Mono', monospace; }
.im-src20-holders { font-weight: 600; }
.im-src20-progress {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  font-family: 'SF Mono', monospace;
}
.im-src20-progress-bar {
  flex: 1;
  height: 4px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 2px;
  overflow: hidden;
}
.im-src20-progress-fill {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #F7931A, #F7931A);
}
.im-src20-tx {
  position: absolute;
  top: 8px;
  right: 10px;
  font-size: 9px;
  color: var(--sub);
  text-decoration: none;
  font-family: 'SF Mono', monospace;
}
.im-src20-tx:hover { color: #F7931A; }

/* === 🔗 链上 BRC-20 真实操作流 (ordinals.com 直拉) === */
.im-onchain-brc20 {
  margin: 8px 16px;
  padding: 12px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.06), rgba(247, 147, 26, 0.02));
  border: 1px solid rgba(247, 147, 26, 0.25);
  border-radius: 12px;
}
.im-onchain-brc20-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.im-onchain-brc20-title {
  font-size: 13px;
  font-weight: 800;
  color: #9c8aff;
  display: flex;
  align-items: center;
  gap: 8px;
}
.im-onchain-brc20-tag {
  font-size: 9px;
  font-family: 'SF Mono', monospace;
  color: rgba(247, 147, 26, 0.85);
  background: rgba(247, 147, 26, 0.15);
  padding: 2px 6px;
  border-radius: 4px;
  letter-spacing: 0.3px;
  font-weight: 700;
}
.im-onchain-brc20-cnt {
  font-size: 11px;
  color: var(--sub, #707A8A);
  flex: 1;
}
.im-onchain-brc20-refresh {
  background: rgba(247, 147, 26, 0.15);
  border: 1px solid rgba(247, 147, 26, 0.30);
  color: #9c8aff;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 700;
  transition: all 0.15s;
}
.im-onchain-brc20-refresh:hover:not(:disabled) {
  background: rgba(247, 147, 26, 0.25);
  border-color: #6750f5;
}
.im-onchain-brc20-refresh:disabled { opacity: 0.5; cursor: not-allowed; }
.im-onchain-brc20-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.im-onchain-brc20-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;
}
.im-onchain-brc20-row:hover {
  border-color: rgba(247, 147, 26, 0.45);
  background: rgba(247, 147, 26, 0.06);
  transform: translateX(2px);
}
.im-onchain-brc20-row.op-deploy { border-left: 3px solid #F45B73; }
.im-onchain-brc20-row.op-mint   { border-left: 3px solid #19C37D; }
.im-onchain-brc20-row.op-transfer { border-left: 3px solid #707A8A; }
.im-ocb-op {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.3px;
  font-family: 'SF Mono', Menlo, monospace;
  min-width: 90px;
}
.im-onchain-brc20-row.op-deploy .im-ocb-op { color: #F45B73; }
.im-onchain-brc20-row.op-mint .im-ocb-op { color: #19C37D; }
.im-onchain-brc20-row.op-transfer .im-ocb-op { color: #707A8A; }
.im-ocb-tick {
  font-size: 14px;
  font-weight: 800;
  color: var(--text, #fff);
  letter-spacing: 0.5px;
  text-transform: uppercase;
}
.im-ocb-amt {
  flex: 1;
  font-size: 11px;
  color: var(--sub, #707A8A);
  font-family: 'SF Mono', Menlo, monospace;
  text-align: right;
}
.im-ocb-arrow {
  font-size: 16px;
  color: var(--sub, #707A8A);
  font-weight: 700;
  margin-left: 4px;
}

/* === 🪙 链上 BRC-20 ticker 聚合卡 (onchain mode 顶部) === */
.im-onchain-brc20-agg {
  margin: 8px 0 12px;
  padding: 12px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.06), rgba(247, 147, 26, 0.02));
  border: 1px solid rgba(247, 147, 26, 0.25);
  border-radius: 12px;
}
.im-ocb-agg-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.im-ocb-agg-title {
  font-size: 13px;
  font-weight: 800;
  color: #9c8aff;
  display: flex;
  align-items: center;
  gap: 8px;
}
.im-ocb-agg-tag {
  font-size: 9px;
  font-family: 'SF Mono', monospace;
  color: rgba(247, 147, 26, 0.85);
  background: rgba(247, 147, 26, 0.15);
  padding: 2px 6px;
  border-radius: 4px;
  letter-spacing: 0.3px;
  font-weight: 700;
}
.im-ocb-agg-cnt {
  font-size: 11px;
  color: var(--sub, #707A8A);
  margin-left: auto;
  font-family: 'SF Mono', monospace;
}
.im-ocb-agg-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
@media (max-width: 480px) {
  .im-ocb-agg-grid { grid-template-columns: repeat(2, 1fr); }
}
.im-ocb-agg-card {
  padding: 10px 8px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.im-ocb-agg-card:hover {
  border-color: rgba(247, 147, 26, 0.50);
  background: rgba(247, 147, 26, 0.08);
  transform: translateY(-1px);
}
.im-ocb-agg-card.deploying {
  border-color: rgba(244, 91, 115, 0.30);
  background: linear-gradient(135deg, rgba(244, 91, 115, 0.06), rgba(244, 91, 115, 0.02));
}
.im-ocb-agg-tick {
  font-size: 14px;
  font-weight: 800;
  color: var(--text, #fff);
  letter-spacing: 0.5px;
  text-transform: uppercase;
}
.im-ocb-agg-ops {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 4px;
  font-size: 10px;
  font-family: 'SF Mono', Menlo, monospace;
  font-weight: 600;
}
.im-ocb-agg-op { padding: 1px 4px; border-radius: 3px; }
.im-ocb-agg-op.deploy { color: #ff7878; background: rgba(244, 91, 115, 0.12); }
.im-ocb-agg-op.mint { color: #6bd76b; background: rgba(25, 195, 125, 0.12); }
.im-ocb-agg-op.transfer { color: #6cb5ff; background: rgba(247, 147, 26, 0.12); }
.im-ocb-agg-amt {
  font-size: 10px;
  color: var(--sub, #707A8A);
  font-family: 'SF Mono', Menlo, monospace;
}

/* === BRC-20 Tab 跨 Tab 引导 (Nostr 真实挂单) === */
.im-nostr-cross-banner {
  margin: 8px 16px;
  padding: 12px 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.10), rgba(25, 195, 125, 0.02));
  border: 1px solid rgba(25, 195, 125, 0.30);
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s;
}
.im-nostr-cross-banner:hover {
  border-color: #19C37D;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.16), rgba(25, 195, 125, 0.04));
}
.im-nostr-cross-ico {
  font-size: 22px;
}
.im-nostr-cross-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.im-nostr-cross-text b {
  font-size: 13px;
  color: #19C37D;
}
.im-nostr-cross-text small {
  font-size: 10px;
  color: var(--sub);
}
.im-nostr-cross-arrow {
  font-size: 12px;
  font-weight: 700;
  color: #19C37D;
}

/* BRC-20 Tab 内嵌 Nostr 预览前 3 条 */
.im-nostr-preview {
  margin: 0 16px 12px;
  padding: 12px;
  background: var(--card, #1c1c21);
  border: 1px solid rgba(25, 195, 125, 0.25);
  border-radius: 10px;
}
.im-nostr-preview-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-size: 11px;
  font-weight: 700;
  color: rgba(25, 195, 125, 0.85);
}
.im-nostr-preview-more {
  cursor: pointer;
  color: #19C37D;
}
.im-nostr-preview-more:hover { text-decoration: underline; }
.im-nostr-preview-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.im-nostr-preview-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  background: rgba(25, 195, 125, 0.05);
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;
}
.im-nostr-preview-card:hover {
  background: rgba(25, 195, 125, 0.12);
}
.im-nostr-preview-ico {
  font-size: 16px;
}
.im-nostr-preview-info {
  flex: 1;
  min-width: 0;
}
.im-nostr-preview-id {
  font-size: 11px;
  font-weight: 700;
  color: var(--text);
  font-family: 'SF Mono', monospace;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.im-nostr-preview-relay {
  font-size: 9px;
  color: var(--sub);
  margin-top: 2px;
}
.im-nostr-preview-price {
  text-align: right;
  flex-shrink: 0;
}
.im-nostr-preview-price span {
  font-size: 13px;
  font-weight: 700;
  color: #19C37D;
}
.im-nostr-preview-price small {
  font-size: 9px;
  color: var(--sub);
  margin-left: 2px;
}

/* Ticker Tabs */
.im-tabs {
  display: flex; gap: 6px; padding: 6px 16px;
  overflow-x: auto; white-space: nowrap;
}
.im-tab {
  padding: 6px 14px; border-radius: 20px;
  font-size: 13px; font-weight: 600;
  background: rgba(255,255,255,.06); color: var(--sub, #707A8A);
  cursor: pointer; flex-shrink: 0;
  transition: all 0.15s;
}
.im-tab.active {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; font-weight: 700;
}

/* 搜索栏 */
.im-search-bar {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 16px;
}
.im-search {
  flex: 1; height: 36px;
  border: 1px solid rgba(255,255,255,.1); border-radius: 10px;
  padding: 0 12px; font-size: 13px;
  background: rgba(255,255,255,.05); color: var(--text, #fff);
  outline: none;
}
.im-search:focus { border-color: #f7931a; }
.im-sort {
  padding: 6px 12px; border-radius: 8px;
  font-size: 12px; font-weight: 600;
  background: rgba(255,255,255,.06); color: var(--sub, #707A8A);
  cursor: pointer; white-space: nowrap;
}
.im-sort:active { background: rgba(255,255,255,.12); }

.im-view-toggle {
  width: 36px; height: 36px; border-radius: 8px;
  background: rgba(255,255,255,.06); color: var(--sub, #707A8A);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; flex-shrink: 0;
  -webkit-tap-highlight-color: transparent;
}
.im-view-toggle:active { background: rgba(255,255,255,.12); }

.im-sweep-btn {
  padding: 7px 14px; border-radius: 8px;
  font-size: 12px; font-weight: 700;
  background: rgba(247,147,26,.1); color: #f7931a;
  border: 1px solid rgba(247,147,26,.3);
  cursor: pointer; white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
}
.im-sweep-btn.active {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; border-color: transparent;
}
.im-sweep-btn:active { opacity: 0.8; }

/* Ticker 概览卡 (通用风格) */
.im-ticker-grid { padding: 4px 16px 8px; }
.im-tg-title { font-size: 13px; font-weight: 700; padding: 8px 0 6px; }
.im-tg-row {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 8px;
  overflow-x: auto;
}
.im-tg-card {
  background: rgba(255,255,255,.04);
  border: 1px solid rgba(255,255,255,.08);
  border-radius: 12px; padding: 10px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: border-color 0.15s;
}
.im-tg-card:active { border-color: #f7931a; }
.im-tg-row-top {
  display: flex; align-items: center; justify-content: space-between;
}
.im-tg-name { font-size: 13px; font-weight: 800; }
.im-tg-detail {
  font-size: 10px; font-weight: 700;
  color: #f7931a;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.im-tg-detail:active { opacity: 0.7; }
.im-tg-floor {
  font-size: 16px; font-weight: 800;
  color: #f7931a;
  font-family: 'SF Mono', Menlo, monospace;
  margin-top: 4px;
}
.im-tg-unit { font-size: 10px; color: var(--sub, #707A8A); font-weight: 600; }
.im-tg-row2 {
  display: flex; justify-content: space-between; align-items: center;
  margin-top: 6px;
  font-size: 11px;
}
.im-tg-listings { color: var(--sub, #707A8A); }
.im-tg-change.up { color: #19C37D; font-weight: 700; }
.im-tg-change.down { color: #f45b73; font-weight: 700; }

/* 扫货底部固定栏 */
.im-sweep-bar {
  position: fixed; bottom: 0; left: 0; right: 0;
  display: flex; align-items: center; justify-content: space-between;
  gap: 12px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
  background: var(--card, #18181b);
  border-top: 1px solid rgba(255,255,255,.1);
  z-index: 50;
  box-shadow: 0 -4px 16px rgba(0,0,0,0.3);
}
.im-sweep-info { display: flex; flex-direction: column; gap: 2px; }
.im-sweep-count { font-size: 12px; color: var(--sub, #707A8A); }
.im-sweep-total {
  font-size: 16px; font-weight: 800;
  font-family: 'SF Mono', Menlo, monospace;
  color: #f7931a;
}
.im-sweep-confirm {
  flex: 1;
  padding: 12px 24px; border-radius: 10px; border: none;
  font-size: 14px; font-weight: 800;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.im-sweep-confirm:active { opacity: 0.85; }

.im-body.sweep-pad { padding-bottom: 80px; }

/* 网格视图 */
.im-body.view-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  padding: 4px 16px;
}
.im-body.view-grid .im-card {
  flex-direction: column !important;
  align-items: flex-start !important;
}
.im-body.view-grid .im-card-left,
.im-body.view-grid .im-card-right {
  width: 100%;
  text-align: left !important;
}
.im-body.view-grid .im-buy-btn { width: 100%; justify-content: center; }

/* 多选选中态 */
.im-card.selected {
  border-color: #f7931a !important;
  background: rgba(247,147,26,0.08) !important;
}
.im-card-check {
  position: absolute; top: 8px; right: 8px;
  width: 20px; height: 20px; border-radius: 50%;
  background: rgba(247,147,26,0.9);
  display: flex; align-items: center; justify-content: center;
}
.im-card.selected .im-card-check { background: #f7931a; }
.im-card { position: relative; }

/* 统计 */
.im-stats {
  display: flex; gap: 8px; padding: 8px 16px;
}
.im-stat {
  flex: 1; background: rgba(255,255,255,.04);
  border: 1px solid rgba(255,255,255,.06);
  border-radius: 10px; padding: 10px 12px;
  text-align: center;
}
.im-stat-label { font-size: 11px; color: var(--sub, #707A8A); margin-bottom: 4px; }
.im-stat-value { font-size: 13px; font-weight: 700; font-family: 'SF Mono', Menlo, monospace; }

/* 加载态 */
.im-loading { text-align: center; padding: 60px 20px; }
.im-spinner {
  width: 32px; height: 32px; margin: 0 auto 12px;
  border: 3px solid rgba(255,255,255,.1);
  border-top-color: #f7931a; border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.im-loading-text { font-size: 13px; color: var(--sub, #707A8A); }

/* 数据源横幅 */
.im-ds-banner {
  display: flex; align-items: center; gap: 8px;
  margin: 0 16px 12px;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
}
.im-ds-banner.ds-hiro {
  background: rgba(247, 147, 26, 0.10);
  border: 1px solid rgba(247, 147, 26, 0.30);
  color: #707A8A;
}
.im-ds-banner.ds-magiceden {
  background: rgba(247, 147, 26, 0.10);
  border: 1px solid rgba(247, 147, 26, 0.30);
  color: #a855f7;
}
.im-ds-banner.ds-demo {
  background: rgba(255, 152, 0, 0.10);
  border: 1px solid rgba(255, 152, 0, 0.30);
  color: #F7931A;
}
.im-ds-icon { font-size: 14px; }
.im-ds-text { flex: 1; }
.im-ds-action {
  background: rgba(255, 152, 0, 0.20);
  border: 1px solid rgba(255, 152, 0, 0.40);
  color: #F7931A;
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
}
.im-ds-action:hover { background: rgba(255, 152, 0, 0.30); }

/* 空态 */
.im-empty { text-align: center; padding: 30px 20px 60px; }
.im-empty-ico { font-size: 48px; margin-bottom: 12px; }
.im-empty-h { font-size: 16px; font-weight: 800; margin-bottom: 6px; }
.im-empty-p { font-size: 13px; color: var(--sub, #707A8A); margin-bottom: 24px; }

.im-empty-aggregated {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.06), rgba(28, 28, 33, 0.5));
  border: 1px solid rgba(247, 147, 26, 0.30);
  border-radius: 14px;
  padding: 16px 14px;
  margin-bottom: 14px;
}
.im-empty-aggregated-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 8px;
}
.im-empty-tk {
  display: flex; align-items: center; justify-content: center; gap: 6px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a30);
  border-radius: 8px;
  padding: 12px 8px;
  font-size: 13px;
  font-weight: 700;
  color: var(--text, #f5f5f5);
  cursor: pointer;
  font-family: inherit;
  transition: all 0.15s;
}
.im-empty-tk:hover {
  border-color: var(--orange, #f7931a);
  background: rgba(247, 147, 26, 0.08);
}
.im-empty-tk.wide { grid-column: span 2; }
.im-empty-tk-name { font-family: 'SF Mono', monospace; }
.im-empty-tk-arrow { color: var(--orange, #f7931a); }
.im-empty-aggregated-tip {
  font-size: 10px;
  color: var(--sub, #707A8A);
  text-align: center;
  margin-top: 12px;
  line-height: 1.5;
}

.im-empty-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.im-empty-btn {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a30);
  border-radius: 10px;
  padding: 14px 16px;
  font-size: 13px;
  font-weight: 700;
  color: var(--text, #f5f5f5);
  cursor: pointer;
  font-family: inherit;
}
.im-empty-btn:hover { filter: brightness(1.15); }
.im-empty-btn.primary {
  background: linear-gradient(135deg, var(--orange, #f7931a), #F7931A);
  border: none;
  color: #fff;
}

/* 挂单卡片列表 */
.im-body { padding: 0 16px; }
.im-card {
  display: flex; align-items: center; justify-content: space-between;
  background: rgba(255,255,255,.04);
  border: 1px solid rgba(255,255,255,.06);
  border-radius: 12px; padding: 14px 16px;
  margin-bottom: 8px; cursor: pointer;
  transition: all 0.15s;
}
.im-card:active { background: rgba(255,255,255,.08); transform: scale(0.99); }
.im-card-ticker {
  font-size: 16px; font-weight: 800; color: #f7931a;
  display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
}
.im-card-amount { font-size: 13px; font-weight: 600; margin-top: 2px; }
.im-card-seller { font-size: 11px; color: var(--sub, #707A8A); margin-top: 2px; font-family: monospace; }

/* marketplace badge */
.im-mk-badge {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 9px;
  font-weight: 700;
}
.im-mk-badge.mk-dex {
  background: rgba(247, 147, 26, 0.15);
  color: #f7931a;
  border: 1px solid rgba(247, 147, 26, 0.30);
}
.im-mk-badge.mk-magiceden {
  background: rgba(247, 147, 26, 0.15);
  color: #a855f7;
  border: 1px solid rgba(247, 147, 26, 0.30);
}
.im-mk-badge.mk-hiro {
  background: rgba(247, 147, 26, 0.15);
  color: #707A8A;
  border: 1px solid rgba(247, 147, 26, 0.30);
}

/* Hiro 卡片: 进度条 + CTA */
.im-card.mk-hiro {
  border-color: rgba(247, 147, 26, 0.20);
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.04), rgba(28, 28, 33, 0.6));
}
.im-card.mk-hiro:hover { border-color: rgba(247, 147, 26, 0.45); }
.im-hiro-supply {
  display: flex; align-items: baseline; gap: 8px;
  font-family: 'SF Mono', monospace;
  font-size: 12px;
}
.im-hiro-pct {
  background: rgba(247, 147, 26, 0.15);
  color: #707A8A;
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 4px;
  font-weight: 700;
}
.im-hiro-bar {
  width: 100%;
  max-width: 160px;
  height: 4px;
  background: rgba(247, 147, 26, 0.10);
  border-radius: 2px;
  margin-top: 4px;
  overflow: hidden;
}
.im-hiro-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #707A8A, #64b5f6);
  border-radius: 2px;
  transition: width 0.3s;
}
.im-hiro-cta {
  color: #707A8A !important;
  font-size: 13px !important;
}
.im-buy-btn.btn-hiro {
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
}
.im-buy-btn.btn-magiceden {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
}

/* ME 缩略图 */
.im-card-thumb {
  width: 44px; height: 44px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  margin-right: 10px;
  background: rgba(247, 147, 26, 0.10);
}
.im-card-thumb img {
  width: 100%; height: 100%;
  object-fit: cover;
}

/* ME 卡片背景渐变 */
.im-card.mk-magiceden {
  border-color: rgba(247, 147, 26, 0.20);
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.04), rgba(28, 28, 33, 0.6));
}
.im-card.mk-magiceden:hover {
  border-color: rgba(247, 147, 26, 0.45);
}
.im-card-right { text-align: right; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.im-card-price { font-size: 14px; font-weight: 700; font-family: 'SF Mono', Menlo, monospace; }
.im-card-unit { font-size: 11px; color: var(--sub, #707A8A); }
.im-buy-btn {
  padding: 5px 16px; border: none; border-radius: 6px;
  background: linear-gradient(135deg, #19C37D, #19C37D);
  color: #fff; font-size: 12px; font-weight: 700;
  cursor: pointer; margin-top: 2px;
}
.im-buy-btn:active { opacity: 0.8; }

/* ===== Sheet ===== */
.im-overlay {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.65);
  z-index: 100; display: flex;
  align-items: flex-end; justify-content: center;
}
.im-sheet {
  width: 100%; max-width: 430px;
  background: var(--card, #1c1c21);
  border-radius: 20px 20px 0 0;
  padding: 0 20px 34px;
  max-height: 80vh; overflow-y: auto;
}
.im-sheet-mini { padding-bottom: 24px; }
.im-sheet-bar {
  width: 36px; height: 4px;
  background: rgba(255,255,255,.15);
  border-radius: 2px; margin: 10px auto 16px;
}

.im-sheet-header {
  display: flex; align-items: center; gap: 12px;
  margin-bottom: 16px; position: relative;
}
.im-sheet-ticker { font-size: 20px; font-weight: 800; color: #f7931a; }
.im-sheet-detail { font-size: 13px; color: var(--sub, #707A8A); flex: 1; }
.im-sheet-close {
  width: 28px; height: 28px; border: none;
  background: rgba(255,255,255,.08); border-radius: 50%;
  font-size: 14px; color: var(--text, #fff);
  cursor: pointer; display: flex; align-items: center; justify-content: center;
}

/* 价格信息 */
.im-price-info {
  background: rgba(255,255,255,.04);
  border: 1px solid rgba(255,255,255,.06);
  border-radius: 12px; padding: 12px 14px;
  margin-bottom: 12px;
}
.im-pi-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 6px 0; font-size: 13px;
}
.im-pi-label { color: var(--sub, #707A8A); }
.im-pi-val { font-weight: 600; font-family: 'SF Mono', Menlo, monospace; }
.im-pi-total { font-weight: 800; font-size: 15px; }
.im-pi-dim { opacity: 0.6; font-size: 12px; }
.im-pi-total-row { border-top: 1px solid rgba(255,255,255,.08); padding-top: 10px; margin-top: 4px; }
.im-pi-green { color: #19C37D; font-weight: 800; }

/* 余额检查 */
.im-balance-check {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 14px; margin-bottom: 14px;
  background: rgba(255,255,255,.04); border-radius: 10px;
  font-size: 13px; color: var(--sub, #707A8A);
}
.im-balance-check.insufficient { border: 1px solid rgba(244,91,115,.3); }
.im-insufficient { color: #f45b73; font-weight: 700; }

/* 确认按钮 */
.im-confirm-btn {
  width: 100%; height: 48px; border: none; border-radius: 12px;
  background: linear-gradient(135deg, #19C37D, #19C37D);
  color: #fff; font-size: 16px; font-weight: 800;
  cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px;
  transition: all 0.15s;
}
.im-confirm-btn:active { transform: scale(0.98); }
.im-confirm-btn.disabled { opacity: 0.4; cursor: not-allowed; }
.im-confirm-btn.loading { background: rgba(255,255,255,.1); }
.im-btn-spinner {
  width: 18px; height: 18px;
  border: 2px solid rgba(255,255,255,.2);
  border-top-color: #fff; border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

/* 成功 Sheet */
.im-ok-ico {
  width: 56px; height: 56px; margin: 0 auto 12px;
  background: linear-gradient(135deg, #19C37D, #19C37D);
  border-radius: 50%; display: flex; align-items: center; justify-content: center;
  font-size: 28px; font-weight: 800; color: #fff;
}
.im-ok-title { text-align: center; font-size: 18px; font-weight: 800; margin-bottom: 8px; }
.im-ok-detail { text-align: center; font-size: 14px; color: var(--sub, #707A8A); margin-bottom: 20px; }
.im-ok-btns { display: flex; gap: 10px; }
.im-ok-primary {
  flex: 1; height: 44px; border: none; border-radius: 10px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; font-size: 14px; font-weight: 700; cursor: pointer;
}
.im-ok-ghost {
  flex: 1; height: 44px; border: 1px solid rgba(255,255,255,.12);
  background: transparent; border-radius: 10px;
  color: var(--text, #fff); font-size: 14px; font-weight: 600; cursor: pointer;
}

/* 错误 Sheet */
.im-err-ico { font-size: 48px; text-align: center; margin-bottom: 8px; }
.im-err-title { text-align: center; font-size: 18px; font-weight: 800; margin-bottom: 8px; }
.im-err-msg {
  text-align: center; font-size: 13px; color: var(--sub, #707A8A);
  margin-bottom: 16px; line-height: 1.6; word-break: break-all;
}
.im-err-close {
  width: 100%; height: 44px; border: 1px solid rgba(255,255,255,.12);
  background: transparent; border-radius: 10px;
  color: var(--text, #fff); font-size: 14px; font-weight: 600; cursor: pointer;
}

/* Sheet 动画 */
.sheet-enter-active, .sheet-leave-active { transition: all 0.3s ease; }
.sheet-enter-from .im-sheet, .sheet-leave-to .im-sheet { transform: translateY(100%); }
.sheet-enter-from, .sheet-leave-to { opacity: 0; }

/* === 交易小票 (通用风格) === */
.im-receipt { padding: 16px 16px 24px; }
.im-rcpt {
  margin: 16px 0;
  background: rgba(255,255,255,.04);
  border: 1px solid rgba(255,255,255,.08);
  border-radius: 12px;
  padding: 12px 14px;
}
.im-rcpt-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid rgba(255,255,255,.04);
  font-size: 12px;
}
.im-rcpt-row:last-of-type { border-bottom: none; }
.im-rcpt-k { color: var(--sub, #707A8A); }
.im-rcpt-v {
  display: flex; align-items: center; gap: 6px;
  font-weight: 700;
  font-family: 'SF Mono', Menlo, monospace;
}
.im-rcpt-hash { font-size: 12px; }
.im-rcpt-cp {
  width: 24px; height: 24px; border: none;
  background: rgba(255,255,255,.08);
  border-radius: 6px;
  cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  color: var(--sub);
  -webkit-tap-highlight-color: transparent;
}
.im-rcpt-cp:active { background: rgba(255,255,255,.16); color: #f7931a; }
.im-rcpt-status {
  display: flex; align-items: center; gap: 5px;
  padding: 3px 9px; border-radius: 99px;
  font-size: 11px; font-weight: 700;
}
.im-rcpt-status.pending {
  background: rgba(247,147,26,.12);
  color: #f7931a;
}
.im-rcpt-dot {
  width: 5px; height: 5px; border-radius: 50%;
  background: #f7931a;
  animation: pulse 1.5s infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
.im-rcpt-mempool {
  width: 100%;
  margin-top: 8px;
  padding: 9px;
  background: rgba(255,255,255,.06);
  border: 1px solid rgba(255,255,255,.1);
  border-radius: 8px;
  font-size: 12px; font-weight: 700;
  color: var(--text);
  cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: 6px;
  -webkit-tap-highlight-color: transparent;
}
.im-rcpt-mempool:active {
  background: rgba(247,147,26,.1);
  color: #f7931a;
  border-color: #f7931a;
}
</style>
