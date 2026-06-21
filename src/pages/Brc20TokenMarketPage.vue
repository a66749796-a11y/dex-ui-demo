<template>
  <div class="btm-page">
    <!-- ===== 顶栏 (back + 收藏 + 分享) ===== -->
    <div class="btm-topbar">
      <button class="btm-icon-btn" :aria-label="t('nav.back')" @click="goBack">‹</button>
      <div class="btm-topbar-r">
        <button
          class="btm-icon-btn"
          :class="{ watched: isWatched }"
          :aria-label="isWatched ? t('brc20Token.unwatch') : t('brc20Token.watch')"
          @click="toggleWatch"
        >
          <span v-if="isWatched">★</span><span v-else>☆</span>
        </button>
        <button class="btm-icon-btn" :aria-label="t('common.share')" @click="onShare">⤴</button>
      </div>
    </div>

    <!-- ===== Hero 卡 (logo + 名称 + BRC-20 标签 + contract id + X + 上架) ===== -->
    <div class="btm-hero">
      <div class="btm-hero-l">
        <div class="btm-hero-icon">
          <img
            v-show="heroImage && heroImageLoaded"
            :src="heroImage"
            :alt="ticker"
            class="btm-hero-icon-img"
            referrerpolicy="no-referrer"
            @load="heroImageLoaded = true"
            @error="onHeroImgError"
          />
          <span v-show="!heroImage || !heroImageLoaded" class="btm-hero-icon-fallback">
            {{ tickerInitial }}
          </span>
        </div>
        <div class="btm-hero-info">
          <div class="btm-hero-name">
            <b>{{ ticker }}</b><span class="btm-hero-arrow">›</span>
            <span
              v-if="priceChange24hText"
              class="btm-hero-change"
              :class="priceChange24h >= 0 ? 'up' : 'down'"
            >{{ priceChange24hText }}</span>
          </div>
          <div class="btm-hero-tag-row">
            <span class="btm-hero-tag">BRC-20</span>
            <span v-if="cgToken?.market_cap_rank" class="btm-hero-tag rank">#{{ cgToken.market_cap_rank }}</span>
          </div>
          <div v-if="deployId" class="btm-hero-contract" @click="copyContract">
            <span class="btm-hero-contract-text mono">{{ shortContract }}</span>
            <span class="btm-hero-contract-copy">⎘</span>
          </div>
          <div class="btm-hero-socials">
            <a
              v-if="xUrl"
              :href="xUrl"
              target="_blank"
              rel="noopener"
              class="btm-hero-x"
              :class="{ verified: xIsOfficial }"
              :aria-label="xIsOfficial ? `@${cgDetails?.twitterScreenName}` : t('brc20Token.search_on_x')"
              :title="xIsOfficial ? `@${cgDetails?.twitterScreenName}` : t('brc20Token.search_on_x')"
            >𝕏</a>
            <a
              v-if="homepageUrl"
              :href="homepageUrl"
              target="_blank"
              rel="noopener"
              class="btm-hero-x btm-hero-hp"
              :aria-label="t('brc20Token.homepage')"
              :title="t('brc20Token.homepage')"
            >⚯</a>
          </div>
        </div>
      </div>
      <div class="btm-hero-r">
        <button class="btm-cta-list" @click="onList">{{ t('brc20Token.list') }}</button>
      </div>
    </div>

    <!-- ===== 统计网格 (24h 成交 / 交易额 / 市值 / 持有人 / 地板价 / 铸造进度) ===== -->
    <div class="btm-stats-grid">
      <div class="btm-stat">
        <div class="btm-stat-label">{{ t('brc20Token.vol_24h') }}</div>
        <div class="btm-stat-primary">
          <span class="btm-btc-mark">₿</span>
          <span class="mono">{{ stat24hBtc }}</span>
        </div>
        <div class="btm-stat-sub mono">{{ stat24hFiat }}</div>
      </div>
      <div class="btm-stat">
        <div class="btm-stat-label">{{ t('inscription.turnover') }}</div>
        <div class="btm-stat-primary">
          <span class="btm-btc-mark">₿</span>
          <span class="mono">{{ statAllBtc }}</span>
        </div>
        <div class="btm-stat-sub mono">{{ statAllFiat }}</div>
      </div>

      <div class="btm-stat">
        <div class="btm-stat-label">{{ t('market.market_cap') }}</div>
        <div class="btm-stat-primary">
          <span class="btm-btc-mark">₿</span>
          <span class="mono">{{ statMcapBtc }}</span>
        </div>
        <div class="btm-stat-sub mono">{{ statMcapFiat }}</div>
      </div>
      <div class="btm-stat">
        <div class="btm-stat-label">{{ t('inscription.holders') }}</div>
        <div class="btm-stat-primary mono">{{ statHolders }}</div>
        <div class="btm-stat-sub">{{ statHolderSub }}</div>
      </div>

      <div class="btm-stat">
        <div class="btm-stat-label">{{ t('common.floor_price') }}</div>
        <div class="btm-stat-primary mono">{{ statFloorFiat }}</div>
        <div class="btm-stat-sub mono">{{ statFloorSats }}</div>
      </div>
      <div class="btm-stat">
        <div class="btm-stat-label btm-stat-label-clickable" @click="onMintProgressTap">
          {{ t('order.mint_progress') }} <span class="btm-hero-arrow-sm">›</span>
        </div>
        <div class="btm-stat-primary mono">{{ statMintPctText }}</div>
        <div class="btm-mint-bar">
          <div class="btm-mint-bar-fill" :style="{ width: statMintPctBarWidth }"></div>
        </div>
      </div>
    </div>

    <!-- ===== Tabs ===== -->
    <div class="btm-tabs">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        class="btm-tab"
        :class="{ active: activeTab === tab.id }"
        @click="activeTab = tab.id"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- ===== Tab: 市场 ===== -->
    <template v-if="activeTab === 'market'">
      <!-- 排序 + 扫货 -->
      <div class="btm-toolbar">
        <div class="btm-sort-wrap">
          <label class="btm-sort-label">{{ t('brc20Token.sort_price') }}</label>
          <select v-model="sortBy" class="btm-sort-select">
            <option value="unit_asc">{{ t('brc20Token.sort_unit_asc') }}</option>
            <option value="unit_desc">{{ t('brc20Token.sort_unit_desc') }}</option>
            <option value="amount_desc">{{ t('brc20Token.sort_amount_desc') }}</option>
            <option value="amount_asc">{{ t('brc20Token.sort_amount_asc') }}</option>
          </select>
        </div>
        <button class="btm-sweep-btn" @click="onSweep">📦 {{ t('brc20Token.sweep') }}</button>
      </div>

      <!-- 挂单列表 (: Skeleton 骨架屏) -->
      <div v-if="listingsLoading && listings.length === 0" class="btm-loading-sk">
        <div v-for="n in 5" :key="n" class="btm-sk-row">
          <Skeleton variant="circle" width="32px" height="32px" />
          <div class="btm-sk-col">
            <Skeleton width="60%" height="13px" />
            <Skeleton width="36%" height="11px" style="margin-top:6px" />
          </div>
          <div class="btm-sk-right">
            <Skeleton width="58px" height="13px" />
            <Skeleton width="40px" height="11px" style="margin-top:6px" />
          </div>
        </div>
      </div>

      <div v-else-if="!listingsLoading && listings.length === 0" class="btm-empty">
        <div class="btm-empty-emoji">🎐</div>
        <div class="btm-empty-title">{{ t('brc20Token.empty_title', { ticker }) }}</div>
        <div class="btm-empty-sub">
          {{ t('brc20Token.empty_sub') }}
        </div>
        <div class="btm-empty-actions">
          <button class="btm-empty-btn" @click="reloadListings">{{ t('brc20Token.empty_reload') }}</button>
          <button class="btm-empty-btn primary" @click="onList">{{ t('brc20Token.empty_list_mine') }}</button>
          <a href="https://bestinslot.xyz/api" target="_blank" rel="noopener" class="btm-empty-btn">{{ t('brc20Token.empty_apply_bis') }}</a>
        </div>
      </div>

      <div v-else class="btm-listings">
        <div
          v-for="(l, idx) in sortedListings"
          :key="l.inscriptionId || idx"
          class="btm-listing-card"
          @click="onListingClick(l)"
        >
          <!-- Top row: logo + amount + buy -->
          <div class="btm-listing-top">
            <div class="btm-listing-icon">
              <img
                v-show="heroImage && heroImageLoaded"
                :src="heroImage"
                :alt="ticker"
                class="btm-listing-icon-img"
                referrerpolicy="no-referrer"
              />
              <span v-show="!heroImage || !heroImageLoaded" class="btm-listing-icon-fallback">
                {{ tickerInitial }}
              </span>
            </div>
            <div class="btm-listing-top-mid">
              <div class="btm-listing-amount">
                <b class="mono">{{ formatAmount(l.amount) }}</b>
                <span class="btm-listing-ticker">{{ ticker }}</span>
              </div>
              <!-- inscription# · 卖家 · 上架时间 (通用风格 meta 行) -->
              <div class="btm-listing-inscr mono">
                <span>{{ formatInscription(l.inscriptionId) }}</span>
                <template v-if="l.ownerAddr">
                  <span class="btm-listing-meta-sep">·</span>
                  <span class="btm-listing-seller">{{ shortAddress(l.ownerAddr) }}</span>
                </template>
                <template v-if="l.earliestListedAt">
                  <span class="btm-listing-meta-sep">·</span>
                  <span class="btm-listing-time">{{ formatRelTime(l.earliestListedAt) }}</span>
                </template>
              </div>
            </div>
            <button class="btm-listing-buy" @click.stop="onBuy(l)">{{ t('brc20Token.buy') }}</button>
          </div>

          <!-- Bottom row: 单价 (+ floor 溢价) / 总价 -->
          <div class="btm-listing-row">
            <div class="btm-listing-kv">
              <div class="btm-listing-kv-label">{{ t('market.unit_price') }}</div>
              <div class="btm-listing-kv-val mono">{{ formatUnitFiat(l) }}</div>
              <div class="btm-listing-kv-sub mono">
                {{ l.minUnitPrice ? l.minUnitPrice.toLocaleString() : '—' }} sats/{{ ticker }}
              </div>
              <div
                v-if="listingFloorPremium(l) !== null"
                class="btm-listing-premium"
                :class="premiumClass(listingFloorPremium(l))"
              >
                {{ formatPremium(listingFloorPremium(l)) }} vs floor
              </div>
            </div>
            <div class="btm-listing-kv">
              <div class="btm-listing-kv-label">{{ t('market.total_price') }}</div>
              <div class="btm-listing-kv-val mono">{{ formatTotalFiat(l) }}</div>
              <div class="btm-listing-kv-sub mono">
                <span class="btm-btc-mark-sm">₿</span>
                {{ formatBtc(l.minPrice) }} BTC
              </div>
            </div>
          </div>

          <!-- Markets badges — 永远显示来源 (单市场也显示 chip; 多市场展开 4 个) -->
          <div v-if="l.markets && l.markets.length > 0" class="btm-listing-markets">
            <span
              v-for="m in l.markets.slice(0, 4)"
              :key="m.marketplace"
              class="btm-market-badge"
              :class="`mp-${m.marketplace}`"
              :title="`${m.marketplaceName} · ${m.price.toLocaleString()} sats`"
            >
              {{ marketEmoji(m.marketplace) }} {{ m.marketplaceName }}
            </span>
            <span v-if="l.markets.length > 4" class="btm-market-badge more">+{{ l.markets.length - 4 }}</span>
            <span v-if="isWalletInternalMarket(l)" class="btm-market-badge mp-wallet-internal">
              ⚡ {{ t('brc20Token.wallet_internal') }}
            </span>
          </div>
        </div>
      </div>
    </template>

    <!-- ===== Tab: 数据分析 ===== -->
    <template v-else-if="activeTab === 'analytics'">
      <div class="btm-analytics">
        <!-- 项目介绍 (CG description + categories) -->
        <div v-if="cgDetails && (cgDetails.description || cgDetails.categories.length)" class="btm-analytics-card">
          <div class="btm-analytics-h">{{ t('brc20Token.intro') }}</div>
          <div v-if="cgDetails.categories.length" class="btm-cat-row">
            <span
              v-for="cat in cgDetails.categories.slice(0, 6)"
              :key="cat"
              class="btm-cat-chip"
            >{{ cat }}</span>
          </div>
          <div v-if="cgDetails.description" class="btm-desc">
            <span v-if="!descExpanded">{{ descShort }}</span>
            <span v-else v-html="descSafeHtml"></span>
            <button
              v-if="cgDetails.description.length > 180"
              class="btm-desc-toggle"
              @click="descExpanded = !descExpanded"
            >{{ descExpanded ? t('brc20Token.collapse') : t('brc20Token.expand') }}</button>
          </div>
          <div class="btm-analytics-rows" style="margin-top: 8px;">
            <div v-if="cgDetails.genesisDate" class="btm-analytics-row">
              <span>{{ t('brc20Token.genesis_date') }}</span>
              <span class="mono">{{ cgDetails.genesisDate }}</span>
            </div>
            <div v-if="cgDetails.twitterFollowers" class="btm-analytics-row">
              <span>{{ t('brc20Token.twitter_followers') }}</span>
              <span class="mono">{{ formatNum(cgDetails.twitterFollowers) }}</span>
            </div>
          </div>
        </div>

        <!-- 历史最高 (CG ATH) -->
        <div v-if="cgDetails && cgDetails.athBtc > 0" class="btm-analytics-card">
          <div class="btm-analytics-h">{{ t('brc20Token.ath_btc') }}</div>
          <div class="btm-ath">
            <div class="btm-ath-val">
              <span class="btm-btc-mark-sm">₿</span>
              <span class="mono">{{ cgDetails.athBtc.toExponential(4) }}</span>
            </div>
            <div class="btm-ath-meta">
              <span class="btm-ath-date">{{ athDateText }}</span>
              <span
                class="btm-ath-drop"
                :class="cgDetails.athChangePercentage >= 0 ? 'up' : 'down'"
              >{{ athDropText }}</span>
            </div>
          </div>
        </div>

        <div class="btm-analytics-card">
          <div class="btm-analytics-h">{{ t('brc20Token.supply_mint') }}</div>
          <div class="btm-analytics-rows">
            <div class="btm-analytics-row">
              <span>{{ t('brc20Token.max_supply') }}</span>
              <span class="mono">{{ maxSupplyDisplay }}</span>
            </div>
            <div class="btm-analytics-row">
              <span>{{ t('brc20Token.minted') }}</span>
              <span class="mono">{{ mintedSupplyDisplay }}</span>
            </div>
            <div class="btm-analytics-row">
              <span>{{ t('brc20Token.mint_limit') }}</span>
              <span class="mono">{{ mintLimitDisplay }}</span>
            </div>
            <div class="btm-analytics-row">
              <span>{{ t('brc20Token.deploy_time') }}</span>
              <span class="mono">{{ deployTimeDisplay }}</span>
            </div>
            <div v-if="tokenDecimalDisplay !== '—'" class="btm-analytics-row">
              <span>{{ t('brc20Token.decimal') }}</span>
              <span class="mono">{{ tokenDecimalDisplay }}</span>
            </div>
            <div v-if="deployerAddressDisplay !== '—'" class="btm-analytics-row">
              <span>{{ t('brc20Token.deployer_addr') }}</span>
              <span
                class="mono btm-deployer-addr"
                :title="deployerAddressDisplay"
                @click="copy(deployerAddressDisplay)"
              >{{ deployerAddressDisplay.slice(0, 6) }}…{{ deployerAddressDisplay.slice(-4) }}</span>
            </div>
          </div>
        </div>
        <div class="btm-analytics-card">
          <div class="btm-analytics-h">{{ t('brc20Token.cross_market_price') }}</div>
          <div v-if="crossMarketRows.length > 0" class="btm-analytics-rows">
            <div
              v-for="row in crossMarketRows"
              :key="row.marketplace"
              class="btm-analytics-row"
            >
              <span>{{ row.name }}</span>
              <span class="mono">{{ row.unitPriceText }}</span>
            </div>
          </div>
          <div v-else class="btm-analytics-empty">
            {{ t('brc20Token.no_cross_market') }}
          </div>
        </div>
        <div class="btm-analytics-card">
          <div class="btm-analytics-h">{{ t('brc20Token.data_sources') }}</div>
          <div class="btm-analytics-sources">
            <div class="btm-analytics-source" :class="{ on: sources.bis }">
              <span class="btm-source-dot"></span>BIS API
              <span class="btm-source-hint">{{ sources.bis ? t('brc20Token.bis_configured') : t('brc20Token.bis_unconfigured') }}</span>
            </div>
            <div class="btm-analytics-source" :class="{ on: sources.selfIndexer }">
              <span class="btm-source-dot"></span>{{ t('brc20Token.self_indexer') }}
              <span class="btm-source-hint">{{ sources.selfIndexer ? t('brc20Token.self_indexer_on') : t('brc20Token.self_indexer_off') }}</span>
            </div>
            <div class="btm-analytics-source" :class="{ on: sources.coingecko }">
              <span class="btm-source-dot"></span>CoinGecko
              <span class="btm-source-hint">{{ sources.coingecko ? t('brc20Token.cg_on') : t('brc20Token.cg_off') }}</span>
            </div>
            <div class="btm-analytics-source" :class="{ on: sources.hiro }">
              <span class="btm-source-dot"></span>Hiro Ordinals
              <span class="btm-source-hint">{{ sources.hiro ? t('brc20Token.hiro_on') : t('brc20Token.hiro_off') }}</span>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ===== Tab: 交易动态 ===== -->
    <template v-else-if="activeTab === 'activity'">
      <div class="btm-analytics">
        <!-- ===== 成交动态(演示)ndexer activities 表, navigation 抓取) ===== -->
        <div class="btm-analytics-card">
          <div class="btm-analytics-h">
            <span>{{ t('brc20Token.okx_live') }}</span>
            <span v-if="activitiesLoading" class="btm-source-hint">{{ t('brc20Token.loading') }}</span>
            <span v-else-if="activities.length > 0" class="btm-source-hint">{{ t('brc20Token.rows_count', { n: activities.length }) }}</span>
          </div>
          <div v-if="!activitiesLoading && activities.length === 0" class="btm-act-empty">
            {{ t('brc20Token.no_activity') }}
          </div>
          <div v-else class="btm-act-list">
            <div v-for="a in activities.slice(0, 30)" :key="a.id" class="btm-act-row">
              <div class="btm-act-row-l">
                <span class="btm-act-tag" :class="`evt-${a.event_type.toLowerCase()}`">
                  {{ a.event_type === 'Sold' ? '🛒' : a.event_type === 'Listed' ? '📌' : a.event_type === 'Cancelled' ? '✕' : a.event_type === 'Transfer' ? '🔄' : '◆' }}
                  {{ a.event_type }}
                </span>
                <span class="btm-act-amount mono">{{ a.amount }} {{ ticker }}</span>
              </div>
              <div class="btm-act-row-m">
                <div v-if="a.from_addr" class="btm-act-addr mono" :title="a.from_addr">
                  <span class="btm-act-addr-label">From</span> {{ shortAddrLocal(a.from_addr) }}
                </div>
                <div v-if="a.to_addr" class="btm-act-addr mono" :title="a.to_addr">
                  <span class="btm-act-addr-label">To</span> {{ shortAddrLocal(a.to_addr) }}
                </div>
              </div>
              <div class="btm-act-row-r">
                <div v-if="a.total_price_sats" class="btm-act-price mono">
                  {{ a.total_price_sats.toLocaleString() }} sats
                </div>
                <div v-if="a.usd_price" class="btm-act-usd mono">
                  ≈ ${{ formatUsd(a.usd_price) }}
                </div>
                <div class="btm-act-time">{{ formatRelTime(a.created_at) }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 24h 行情 (CG real data) -->
        <div v-if="cgToken" class="btm-analytics-card">
          <div class="btm-analytics-h">{{ t('brc20Token.market_24h') }}</div>
          <div class="btm-analytics-rows">
            <div class="btm-analytics-row">
              <span>{{ t('brc20Token.cur_price') }}</span>
              <span class="mono">${{ formatUsd(cgToken.current_price) }}</span>
            </div>
            <div v-if="cgToken.high_24h" class="btm-analytics-row">
              <span>{{ t('brc20Token.high_24h') }}</span>
              <span class="mono">${{ formatUsd(cgToken.high_24h) }}</span>
            </div>
            <div v-if="cgToken.low_24h" class="btm-analytics-row">
              <span>{{ t('brc20Token.low_24h') }}</span>
              <span class="mono">${{ formatUsd(cgToken.low_24h) }}</span>
            </div>
            <div class="btm-analytics-row">
              <span>{{ t('brc20Token.change_24h') }}</span>
              <span
                class="mono"
                :class="priceChange24h >= 0 ? 'btm-text-up' : 'btm-text-down'"
              >{{ priceChange24hText || '—' }}</span>
            </div>
            <div v-if="cgToken.last_updated" class="btm-analytics-row">
              <span>{{ t('brc20Token.update_time') }}</span>
              <span class="mono">{{ formatRelTime(cgToken.last_updated) }}</span>
            </div>
          </div>
        </div>
        <!-- 外部资源链接 (近期成交 / 链上历史) -->
        <div class="btm-analytics-card">
          <div class="btm-analytics-h">{{ t('brc20Token.external_history') }}</div>
          <div class="btm-ext-links">
            <a
              v-if="cgDetails"
              :href="`https://www.coingecko.com/en/coins/${cgDetails.id}`"
              target="_blank"
              rel="noopener"
              class="btm-ext-link"
            >
              <span class="btm-ext-icon">📊</span>
              <span class="btm-ext-name">CoinGecko</span>
              <span class="btm-ext-arrow">›</span>
            </a>
            <a
              :href="`https://ordiscan.com/brc20/${ticker.toLowerCase()}`"
              target="_blank"
              rel="noopener"
              class="btm-ext-link"
            >
              <span class="btm-ext-icon">🔍</span>
              <span class="btm-ext-name">Ordiscan</span>
              <span class="btm-ext-arrow">›</span>
            </a>
            <a
              :href="`https://magiceden.io/ordinals/marketplace/${ticker.toLowerCase()}`"
              target="_blank"
              rel="noopener"
              class="btm-ext-link"
            >
              <span class="btm-ext-icon">🌐</span>
              <span class="btm-ext-name">Magic Eden</span>
              <span class="btm-ext-arrow">›</span>
            </a>
            <a
              :href="`https://unisat.io/market/brc20?tick=${encodeURIComponent(ticker)}`"
              target="_blank"
              rel="noopener"
              class="btm-ext-link"
            >
              <span class="btm-ext-icon">🦄</span>
              <span class="btm-ext-name">UniSat</span>
              <span class="btm-ext-arrow">›</span>
            </a>
            <router-link :to="`/onchain-brc20/${ticker}`" class="btm-ext-link">
              <span class="btm-ext-icon">⛓️</span>
              <span class="btm-ext-name">{{ t('brc20Token.onchain_history') }}</span>
              <span class="btm-ext-arrow">›</span>
            </router-link>
          </div>
        </div>
      </div>
    </template>

    <!-- ===== Tab: 持币人 (通用风格 Holders ranking) ===== -->
    <template v-else-if="activeTab === 'holders'">
      <div class="btm-analytics">
        <!-- 累计统计 (从 activities 表 SUM 出来) -->
        <div class="btm-analytics-card">
          <div class="btm-analytics-h">{{ t('brc20Token.cumulative_stats') }}</div>
          <div class="btm-stats-grid btm-holders-stats">
            <div class="btm-stat">
              <div class="btm-stat-label">{{ t('brc20Token.cumulative_count') }}</div>
              <div class="btm-stat-primary mono">{{ soldCountAll.toLocaleString() }}</div>
            </div>
            <div class="btm-stat">
              <div class="btm-stat-label">{{ t('brc20Token.cumulative_sats') }}</div>
              <div class="btm-stat-primary mono">{{ formatBtc(totalVolumeSats) }}</div>
            </div>
            <div class="btm-stat">
              <div class="btm-stat-label">{{ t('brc20Token.cumulative_usd') }}</div>
              <div class="btm-stat-primary mono">${{ formatUsd(totalVolumeUsd) }}</div>
            </div>
            <div class="btm-stat">
              <div class="btm-stat-label">{{ t('brc20Token.total_holders_okx') }}</div>
              <div class="btm-stat-primary mono">{{ statHolders }}</div>
            </div>
          </div>
        </div>

        <!-- 活跃地址 ranking -->
        <div class="btm-analytics-card">
          <div class="btm-analytics-h">
            <span>{{ t('brc20Token.top_holders') }}</span>
            <span class="btm-source-hint">{{ t('brc20Token.top_holders_hint') }}</span>
          </div>
          <div v-if="holdersLoading" class="btm-act-empty">{{ t('brc20Token.loading') }}</div>
          <div v-else-if="topHolders.length === 0" class="btm-act-empty">
            {{ t('brc20Token.no_holders') }}
          </div>
          <div v-else class="btm-holders-list">
            <div
              v-for="(h, i) in topHolders"
              :key="h.address"
              class="btm-holder-row"
            >
              <div class="btm-holder-rank">{{ i + 1 }}</div>
              <div class="btm-holder-addr mono" :title="h.address" @click="copy(h.address)">
                {{ shortAddrLocal(h.address) }}
              </div>
              <div class="btm-holder-stat">
                <span class="btm-holder-sold" v-if="h.sold_count > 0">{{ t('brc20Token.sold') }} {{ h.sold_count }}</span>
                <span class="btm-holder-bought" v-if="h.bought_count > 0">{{ t('brc20Token.bought') }} {{ h.bought_count }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ===== Tab: 我的挂单 ===== -->
    <template v-else-if="activeTab === 'mine'">
      <!-- 钱包未连接 -->
      <div v-if="!walletConnected" class="btm-activity-empty">
        <div class="btm-empty-emoji">�</div>
        <div class="btm-empty-title">{{ t('brc20Token.connect_wallet') }}</div>
        <div class="btm-empty-sub">
          {{ t('brc20Token.connect_wallet_hint', { ticker }) }}
        </div>
        <router-link to="/wallet" class="btm-empty-btn primary">{{ t('brc20Token.go_wallet') }}</router-link>
      </div>
      <!-- 钱包已连接, 加载中 (: Skeleton) -->
      <div v-else-if="listingsLoading" class="btm-loading-sk">
        <div v-for="n in 3" :key="n" class="btm-sk-row">
          <Skeleton variant="circle" width="32px" height="32px" />
          <div class="btm-sk-col">
            <Skeleton width="55%" height="13px" />
            <Skeleton width="32%" height="11px" style="margin-top:6px" />
          </div>
          <div class="btm-sk-right">
            <Skeleton width="58px" height="13px" />
            <Skeleton width="40px" height="11px" style="margin-top:6px" />
          </div>
        </div>
      </div>
      <!-- 钱包已连接, 无挂单 -->
      <div v-else-if="myListings.length === 0" class="btm-activity-empty">
        <div class="btm-empty-emoji">🙋</div>
        <div class="btm-empty-title">{{ t('brc20Token.no_my_listings', { ticker }) }}</div>
        <div class="btm-empty-sub mono" style="font-size: 11px;">
          {{ shortAddress(myAddress) }}
        </div>
        <button class="btm-empty-btn primary" @click="onList">{{ t('brc20Token.list_mine_ticker', { ticker }) }}</button>
      </div>
      <!-- 钱包已连接, 有挂单 (复用 listing card 模板) -->
      <div v-else class="btm-listings">
        <div
          v-for="(l, idx) in myListings"
          :key="l.inscriptionId || idx"
          class="btm-listing-card"
          @click="onListingClick(l)"
        >
          <div class="btm-listing-top">
            <div class="btm-listing-icon">
              <img
                v-show="heroImage && heroImageLoaded"
                :src="heroImage"
                :alt="ticker"
                class="btm-listing-icon-img"
                referrerpolicy="no-referrer"
              />
              <span v-show="!heroImage || !heroImageLoaded" class="btm-listing-icon-fallback">
                {{ tickerInitial }}
              </span>
            </div>
            <div class="btm-listing-top-mid">
              <div class="btm-listing-amount">
                <b class="mono">{{ formatAmount(l.amount) }}</b>
                <span class="btm-listing-ticker">{{ ticker }}</span>
              </div>
              <div class="btm-listing-inscr mono">
                {{ formatInscription(l.inscriptionId) }}
              </div>
            </div>
            <span class="btm-mine-badge">{{ t('brc20Token.mine_badge') }}</span>
          </div>
          <div class="btm-listing-row">
            <div class="btm-listing-kv">
              <div class="btm-listing-kv-label">{{ t('market.unit_price') }}</div>
              <div class="btm-listing-kv-val mono">{{ formatUnitFiat(l) }}</div>
              <div class="btm-listing-kv-sub mono">
                {{ l.minUnitPrice ? l.minUnitPrice.toLocaleString() : '—' }} sats/{{ ticker }}
              </div>
            </div>
            <div class="btm-listing-kv">
              <div class="btm-listing-kv-label">{{ t('market.total_price') }}</div>
              <div class="btm-listing-kv-val mono">{{ formatTotalFiat(l) }}</div>
              <div class="btm-listing-kv-sub mono">
                <span class="btm-btc-mark-sm">₿</span>
                {{ formatBtc(l.minPrice) }} BTC
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { safeBack } from '@/utils/navigation'
import { copy } from '@/utils/clipboard'
import { useFiat } from '@/utils/useFiat'
import {
  getBrc20DetailedListings,
  type DetailedListing,
} from '@/services/marketAggregator'
import * as cg from '@/services/coinGeckoBrc20Api'
import * as hiro from '@/services/hiroOrdinalsApi'
import { getIndexerToken, enrichIndexerToken, triggerFullScan, type IndexerToken } from '@/services/selfIndexerApi'
import { usePriceStore } from '@/stores/usePriceStore'
import { useWalletStore } from '@/stores/useWalletStore'
import { toast } from '@/stores/useToastStore'
import { marketplaceLabel } from '@/utils/externalMarket'
import { floorPremiumPct, formatPremium } from '@/utils/relTime'
import Skeleton from '@/components/Skeleton.vue'
import { useT } from '@/i18n'

const { t } = useT()

const route = useRoute()
const router = useRouter()
const fiat = useFiat()
const priceStore = usePriceStore()
const walletStore = useWalletStore()

// === Ticker 来自路由 ===
const ticker = computed(() => {
  const raw = (route.params.ticker as string | undefined) ?? ''
  return raw.toUpperCase()
})

// === 状态 ===
// 通用风格 5 tab: 市场 / 成交动态 / 持币人 / 数据分析 / 我的挂单
type TabId = 'market' | 'activity' | 'holders' | 'analytics' | 'mine'
const tabs = computed<{ id: TabId; label: string }[]>(() => [
  { id: 'market', label: t('brc20Token.tab_market') },
  { id: 'activity', label: t('brc20Token.tab_activity') },
  { id: 'holders', label: t('brc20Token.tab_holders') },
  { id: 'analytics', label: t('brc20Token.tab_analytics') },
  { id: 'mine', label: t('brc20Token.tab_mine') },
])
const activeTab = ref<TabId>('market')

// === Activity 历史成交 (从 indexer activities 表) ===
interface ActivityRow {
  id: number
  marketplace: string
  ticker: string
  event_type: string         // Sold / Listed / Cancelled / Transfer / Mint
  inscription_id: string | null
  inscription_num: string | null
  amount: string | null
  from_addr: string | null
  to_addr: string | null
  total_price_sats: number | null
  unit_price_sats: number | null
  usd_price: number | null
  tx_hash: string | null
  platform_name: string | null
  created_at: number
}
const activities = ref<ActivityRow[]>([])
const activitiesLoading = ref(false)

// === Holders 持币人 ranking (从 indexer /stats/ticker/:ticker 聚合) ===
interface HolderRow {
  address: string
  sold_count: number
  bought_count: number
}
const topHolders = ref<HolderRow[]>([])
const holdersLoading = ref(false)
const totalVolumeSats = ref(0)
const totalVolumeUsd = ref(0)
const soldCountAll = ref(0)
const sortBy = ref<'unit_asc' | 'unit_desc' | 'amount_desc' | 'amount_asc'>('unit_asc')

// === 数据源状态 (用于右侧 "数据来源" 显示) ===
const sources = ref({
  bis: false,
  selfIndexer: false,
  coingecko: false,
  hiro: false,
})

// === CoinGecko token info (logo, price_usd, mcap, 24h vol/change) ===
const cgToken = ref<cg.CgBrc20Token | null>(null)

// === CoinGecko token details (二次拉, 含 links/desc/ath/categories/community) ===
const cgDetails = ref<cg.CgTokenDetails | null>(null)

// === BIS market_info (min_unit_price / volume_24h / listing_count / change_24h) ===
interface BisInfo {
  min_unit_price: number
  volume_24h: number
  volume_7d: number
  volume_all: number
  change_24h: number
  listing_count: number
  okx_unit_price?: number | null
  magiceden_unit_price?: number | null
  unisat_unit_price?: number | null
  ordinalswallet_unit_price?: number | null
}
const bisInfo = ref<BisInfo | null>(null)

// === Hiro token (max_supply / minted_supply / tx_count / deploy_timestamp / deploy tx_id) ===
const hiroToken = ref<hiro.HiroBrc20Token | null>(null)

// === Indexer token 元数据 (演示数据源, 最高优先) ===
// holders / 24h vol / market_cap / floor / mint_progress / deployer 都优先从这里拿,
// CG / Hiro / BIS 作为后备 (在 OKX 不在概 / indexer 未启用时 fallback).
const idxToken = ref<IndexerToken | null>(null)

// === 挂单列表 ===
const listings = ref<DetailedListing[]>([])
const listingsLoading = ref(false)

// === 收藏 (localStorage, 与 Brc20MarketCenter 共享同一 key) ===
const WATCH_KEY = 'dex.brc20.watch'
const watchList = ref<string[]>([])
const isWatched = computed(() => watchList.value.includes(ticker.value))
function loadWatch() {
  try {
    const raw = localStorage.getItem(WATCH_KEY)
    if (raw) watchList.value = JSON.parse(raw) as string[]
  } catch { /* ignore */ }
}
function saveWatch() {
  try { localStorage.setItem(WATCH_KEY, JSON.stringify(watchList.value)) } catch { /* ignore */ }
}
function toggleWatch() {
  const i = watchList.value.indexOf(ticker.value)
  if (i >= 0) watchList.value.splice(i, 1)
  else watchList.value.push(ticker.value)
  saveWatch()
}

// === 数据拉取 ===
async function fetchHeroData() {
  const tk = ticker.value
  if (!tk) return
  // 并发拉 indexer + CG + BIS + Hiro, 每家 best-effort (失败不影响整体)
  await Promise.all([
    (async () => {
      try {
        const t = await getIndexerToken(tk, 'okx')
        if (t) {
          idxToken.value = t
          sources.value.selfIndexer = true
          // Lazy enrich: 缺 deployer / decimal 时, 后台触发 聚合数据源补全,
          // 不阻塞 UI; enrich 成功后再 reload 一次 token row.
          if (!t.deployer_address || t.decimal == null) {
            enrichIndexerToken(tk).then(async ok => {
              if (!ok) return
              const t2 = await getIndexerToken(tk, 'okx').catch(() => null)
              if (t2) idxToken.value = t2
            })
          }
        }
      } catch (e) { console.warn('[brc20-token] indexer token failed:', e) }
    })(),
    (async () => {
      try {
        const list = await cg.fetchBrc20Markets({ limit: 250, timeoutMs: 8000 })
        const match = list.find(x => x.symbol.toUpperCase() === tk)
        if (match) {
          cgToken.value = match
          sources.value.coingecko = true
          // 拿到 CG id 后, 二次拉详情 (links/desc/ath). 失败不影响 markets 数据.
          const details = await cg.fetchCgTokenDetails(match.id, { timeoutMs: 8000 })
          if (details) cgDetails.value = details
        }
      } catch (e) { console.warn('[brc20-token] CG failed:', e) }
    })(),
    // (第三方聚合器路径已移除 — 数据源已镜像全量, 不再调外部 key)
    (async () => {
      try {
        const t = await hiro.getBrc20TokenDetails(tk)
        if (t) {
          hiroToken.value = t
          sources.value.hiro = true
        }
      } catch (e) {
        // Hiro 410 Gone — 正常降级, 不打扰用户
      }
    })(),
  ])
}

async function fetchListings() {
  const tk = ticker.value
  if (!tk) return
  listingsLoading.value = true
  try {
    const si = await import('@/services/selfIndexerApi')
    sources.value.selfIndexer = si.isSelfIndexerEnabled()
    // 第一次拉 (从 DB 现有挂单)
    const rows = await getBrc20DetailedListings({ ticker: tk, count: 200 })
    listings.value = rows

    // ===== Lazy 全量抓: 后台 fire-and-forget =====
    // 聚合多市场挂单(演示).
    // 用户当前列表先看到现有数据, 不阻塞 UI; 5-15s 内补到全量.
    if (si.isSelfIndexerEnabled()) {
      // 50 页 × 50 条 = 2500 条挂单/ticker (OKX 大热门 ticker 实际通常 1000-3000 条)
      triggerFullScan(tk, 50).then(async result => {
        if (!result || !result.ok) return
        // 完成后 reload (新挂单已入 DB)
        try {
          const fresh = await getBrc20DetailedListings({ ticker: tk, count: 500 })
          if (fresh.length > listings.value.length) listings.value = fresh
        } catch { /* ignore */ }
      }).catch(() => { /* ignore */ })
    }
  } catch (e) {
    console.warn('[brc20-token] listings failed:', e)
    listings.value = []
  } finally {
    listingsLoading.value = false
  }
}

async function reloadListings() {
  await fetchListings()
}

// === 派生显示数据 ===
const heroImage = ref('')
const heroImageLoaded = ref(false)
watch(cgToken, v => {
  if (v?.image) {
    heroImage.value = v.image
    heroImageLoaded.value = false  // 等 <img> 触发 @load
  }
}, { immediate: true })

function onHeroImgError() {
  heroImage.value = ''
  heroImageLoaded.value = false
}

/** 没图时的字母 fallback (一闪则示) */
const tickerInitial = computed(() => {
  const t = ticker.value
  if (!t) return '·'
  // 取前 4 字母, 1–2 字体在圆圈内看起来最均衡
  return t.slice(0, t.length <= 2 ? t.length : 2)
})

const deployId = computed(() => hiroToken.value?.id ?? '')
const shortContract = computed(() => {
  const id = deployId.value
  if (!id) return ''
  if (id.length <= 10) return id
  return `${id.slice(0, 4)}...${id.slice(-4)}`
})

// Twitter / X — 优先真实账号 (CG details), 否则退化到搜索 URL
const xUrl = computed(() => {
  const handle = cgDetails.value?.twitterScreenName
  if (handle) return `https://twitter.com/${handle}`
  if (cgToken.value) return `https://twitter.com/search?q=%24${encodeURIComponent(ticker.value)}+BRC-20`
  return ''
})
const xIsOfficial = computed(() => !!cgDetails.value?.twitterScreenName)

// 官网
const homepageUrl = computed(() => cgDetails.value?.homepage ?? '')

// 24h 价格涨跌百分比 (正数 +x% 绿, 负数 -x% 红)
const priceChange24h = computed(() => cgToken.value?.price_change_percentage_24h ?? 0)
const priceChange24hText = computed(() => {
  const v = priceChange24h.value
  if (!v) return ''
  const sign = v >= 0 ? '+' : ''
  return `${sign}${v.toFixed(2)}%`
})

// === 项目介绍 (CG details description) ===
const descExpanded = ref(false)
const descShort = computed(() => {
  const d = cgDetails.value?.description ?? ''
  if (d.length <= 180) return d
  return d.slice(0, 180) + '…'
})
/** CG description 常含 markdown link: [text](url). 简单转 <a> 渲染, 但用 v-html 需转义 HTML. */
const descSafeHtml = computed(() => {
  const d = cgDetails.value?.description ?? ''
  if (!d) return ''
  // 1) escape HTML
  const esc = d
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  // 2) 转 markdown link [label](url) → <a>
  return esc.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener">$1</a>',
  )
})

// === ATH (历史最高, CG BTC 计价) ===
const athDateText = computed(() => {
  const iso = cgDetails.value?.athDate
  if (!iso) return ''
  try {
    const d = new Date(iso)
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
  } catch { return '' }
})
const athDropText = computed(() => {
  const pct = cgDetails.value?.athChangePercentage ?? 0
  if (!pct) return ''
  const sign = pct >= 0 ? '+' : ''
  return `${sign}${pct.toFixed(1)}% ${t('brc20Token.vs_current')}`
})

// 通用数字格式 (用于 Twitter 粉丝等大数)
function formatNum(n: number | null | undefined): string {
  if (!n && n !== 0) return '—'
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'
  return n.toLocaleString()
}

// 24h 成交额 (sats) — 优先 indexer (OKX) > BIS > CG
const vol24hSats = computed(() => {
  if (idxToken.value?.btc_volume_24h) return Math.round(idxToken.value.btc_volume_24h * 1e8)
  if (bisInfo.value?.volume_24h) return bisInfo.value.volume_24h
  if (cgToken.value && cgToken.value.total_volume && btcUsd.value > 0) {
    return Math.round((cgToken.value.total_volume / btcUsd.value) * 1e8)
  }
  return 0
})
const volAllSats = computed(() => bisInfo.value?.volume_all ?? 0)

// BTC/USD 从 PriceStore
const btcUsd = computed(() => priceStore.byId('bitcoin')?.usd ?? 0)

// 市值 sats — 优先 indexer (BTC 计价) > CG (USD 转)
const mcapSats = computed(() => {
  if (idxToken.value?.market_cap_btc) return Math.round(idxToken.value.market_cap_btc * 1e8)
  if (!cgToken.value?.market_cap || btcUsd.value <= 0) return 0
  return Math.round((cgToken.value.market_cap / btcUsd.value) * 1e8)
})

const stat24hBtc = computed(() => formatBtc(vol24hSats.value))
const stat24hFiat = computed(() =>
  vol24hSats.value > 0 ? fiat.fromBtcCompact(vol24hSats.value / 1e8) : '—',
)
const statAllBtc = computed(() => formatBtc(volAllSats.value))
const statAllFiat = computed(() =>
  volAllSats.value > 0 ? fiat.fromBtcCompact(volAllSats.value / 1e8) : (bisInfo.value ? '—' : t('brc20Token.bis_disabled')),
)
const statMcapBtc = computed(() => formatBtc(mcapSats.value))
const statMcapFiat = computed(() => {
  if (idxToken.value?.usd_market_cap) return fiat.fromUsdCompact(idxToken.value.usd_market_cap)
  if (cgToken.value?.market_cap) return fiat.fromUsdCompact(cgToken.value.market_cap)
  return '—'
})

// 持有人 — 优先 indexer (真实 OKX holders) > Hiro tx_count
const statHolders = computed(() => {
  if (idxToken.value?.holders != null) return idxToken.value.holders.toLocaleString()
  if (hiroToken.value?.tx_count) return hiroToken.value.tx_count.toLocaleString()
  return '—'
})
const statHolderSub = computed(() => {
  if (idxToken.value?.transactions_24h != null) return t('brc20Token.tx_count_24h', { n: idxToken.value.transactions_24h.toLocaleString() })
  if (bisInfo.value?.listing_count) return t('brc20Token.listings_count', { n: bisInfo.value.listing_count.toLocaleString() })
  if (cgToken.value?.market_cap_rank) return t('brc20Token.rank_num', { n: cgToken.value.market_cap_rank })
  return t('brc20Token.rank_fallback')
})

// 地板价 (优先 indexer OKX > BIS > CG 换算)
const floorSats = computed(() => {
  if (idxToken.value?.floor_price_sats != null && idxToken.value.floor_price_sats > 0) return idxToken.value.floor_price_sats
  if (bisInfo.value?.min_unit_price) return bisInfo.value.min_unit_price
  // CG 的 current_price 是 USD / token, 换算 sats/token
  if (cgToken.value && btcUsd.value > 0) {
    return Math.round((cgToken.value.current_price / btcUsd.value) * 1e8)
  }
  return 0
})
const statFloorSats = computed(() => {
  const s = floorSats.value
  if (!s || s <= 0) return '—'
  // 子 sats 代币 (SATS / RATS / 1000SATS): 保留 4-6 位小数
  if (s < 1) return `${s.toFixed(s < 0.001 ? 6 : 4)} sats`
  return `${Math.round(s).toLocaleString()} sats`
})
const statFloorFiat = computed(() =>
  floorSats.value > 0 ? fiat.fromBtc(floorSats.value / 1e8) : '—',
)

// 铸造进度 — 优先 indexer (basis-points), 然后 Hiro, 最后 CG
const mintPct = computed(() => {
  if (idxToken.value?.minted_progress != null) return Math.min(1, idxToken.value.minted_progress / 10000)
  if (hiroToken.value) return hiro.mintProgress(hiroToken.value)
  const cg = cgToken.value
  if (cg?.circulating_supply && cg?.max_supply && cg.max_supply > 0) {
    return Math.min(1, cg.circulating_supply / cg.max_supply)
  }
  return 0
})
const hasMintData = computed(() =>
  idxToken.value?.minted_progress != null
  || !!hiroToken.value
  || !!(cgToken.value?.circulating_supply && cgToken.value?.max_supply),
)
const statMintPctText = computed(() => {
  if (!hasMintData.value) return '—'
  return `${(mintPct.value * 100).toFixed(2)}%`
})
const statMintPctBarWidth = computed(() => `${Math.round(mintPct.value * 100)}%`)

// 分析 Tab — 优先 indexer (OKX), 然后 Hiro, 最后 CG
const maxSupplyDisplay = computed(() => {
  if (idxToken.value?.max_supply) return hiro.formatBigNum(Number(idxToken.value.max_supply))
  if (hiroToken.value) return hiro.formatBigNum(hiroToken.value.max_supply)
  if (cgToken.value?.max_supply) return hiro.formatBigNum(cgToken.value.max_supply)
  return '—'
})
const mintedSupplyDisplay = computed(() => {
  const minted = idxToken.value?.confirmed_minted ?? idxToken.value?.total_minted
  if (minted) return hiro.formatBigNum(Number(minted))
  if (hiroToken.value) return hiro.formatBigNum(hiroToken.value.minted_supply)
  if (cgToken.value?.circulating_supply) return hiro.formatBigNum(cgToken.value.circulating_supply)
  return '—'
})
const mintLimitDisplay = computed(() => {
  if (idxToken.value?.limit_per_mint) return hiro.formatBigNum(Number(idxToken.value.limit_per_mint))
  if (hiroToken.value?.mint_limit) return hiro.formatBigNum(hiroToken.value.mint_limit)
  return '—'
})
const deployTimeDisplay = computed(() => {
  // indexer.deployed_time 是 unix sec; hiro.deploy_timestamp 是 unix ms
  const ts = idxToken.value?.deployed_time
    ? idxToken.value.deployed_time * 1000
    : hiroToken.value?.deploy_timestamp
  if (!ts) return '—'
  try {
    return new Date(ts).toLocaleDateString()
  } catch { return '—' }
})
const deployerAddressDisplay = computed(() => idxToken.value?.deployer_address ?? '—')
const tokenDecimalDisplay = computed(() => idxToken.value?.decimal != null ? String(idxToken.value.decimal) : '—')

interface CrossRow { marketplace: string; name: string; unitPriceText: string }
const crossMarketRows = computed<CrossRow[]>(() => {
  if (!bisInfo.value) return []
  const rows: CrossRow[] = []
  const add = (mp: string, name: string, price?: number | null) => {
    if (price && price > 0) rows.push({ marketplace: mp, name, unitPriceText: `${price.toLocaleString()} sats/${ticker.value}` })
  }
  add('okx', 'OKX', bisInfo.value.okx_unit_price)
  add('magiceden', 'Magic Eden', bisInfo.value.magiceden_unit_price)
  add('unisat', 'UniSat', bisInfo.value.unisat_unit_price)
  add('ordinalswallet', 'OrdinalsWallet', bisInfo.value.ordinalswallet_unit_price)
  return rows
})

// === 钱包连接状态 + 我的挂单过滤 ===
const walletConnected = computed(() => walletStore.isConnected && !!walletStore.account?.address)
const myAddress = computed(() => walletStore.account?.address ?? '')
const myListings = computed<DetailedListing[]>(() => {
  const addr = myAddress.value
  if (!addr) return []
  return listings.value.filter(l => l.ownerAddr === addr)
})

// === 排序后的挂单 ===
const sortedListings = computed(() => {
  const rows = [...listings.value]
  rows.sort((a, b) => {
    switch (sortBy.value) {
      case 'unit_desc':
        return (b.minUnitPrice ?? 0) - (a.minUnitPrice ?? 0)
      case 'amount_desc':
        return parseFloat(b.amount || '0') - parseFloat(a.amount || '0')
      case 'amount_asc':
        return parseFloat(a.amount || '0') - parseFloat(b.amount || '0')
      case 'unit_asc':
      default:
        return (a.minUnitPrice ?? a.minPrice) - (b.minUnitPrice ?? b.minPrice)
    }
  })
  return rows
})

// === 数字格式化 helpers ===
function formatBtc(sats: number): string {
  if (!sats || sats <= 0) return '0'
  const btc = sats / 1e8
  if (btc >= 1000) return btc.toLocaleString('en-US', { maximumFractionDigits: 2 })
  if (btc >= 1) return btc.toFixed(3)
  if (btc >= 0.01) return btc.toFixed(5)
  return btc.toFixed(8)
}

function formatAmount(a: string | undefined): string {
  const n = parseFloat(a || '0')
  if (!Number.isFinite(n) || n === 0) return '0'
  return n.toLocaleString('en-US', { maximumFractionDigits: 4 })
}

function formatInscription(id: string): string {
  if (!id) return '—'
  // inscription 格式: "abc123...i0" 取尾部数字序号 (如 #122810738); 若无数字则截短
  const m = id.match(/i(\d+)$/)
  if (m) return `#${m[1]}`
  return `#${id.slice(0, 8)}...`
}

function formatUsd(n: number | null | undefined): string {
  if (!n && n !== 0) return '—'
  if (n >= 1) return n.toLocaleString('en-US', { maximumFractionDigits: 2 })
  if (n >= 0.01) return n.toFixed(4)
  return n.toFixed(8)
}

function formatRelTime(input: string | number | null | undefined): string {
  if (input === null || input === undefined || input === '') return ''
  try {
    const ts = typeof input === 'number' ? input : new Date(input).getTime()
    if (!Number.isFinite(ts) || ts <= 0) return ''
    const diff = Date.now() - ts
    if (diff < 60_000) return t('brc20Token.just_now')
    if (diff < 3_600_000) return t('brc20Token.mins_ago', { n: Math.floor(diff / 60_000) })
    if (diff < 86_400_000) return t('brc20Token.hours_ago', { n: Math.floor(diff / 3_600_000) })
    if (diff < 30 * 86_400_000) return t('brc20Token.days_ago', { n: Math.floor(diff / 86_400_000) })
    return t('brc20Token.months_ago', { n: Math.floor(diff / (30 * 86_400_000)) })
  } catch {
    return ''
  }
}

function shortAddress(addr: string): string {
  if (!addr) return ''
  if (addr.length <= 14) return addr
  return `${addr.slice(0, 8)}…${addr.slice(-6)}`
}

/**
 * 挂单单价相对于 ticker floor 的溢价/折扣 — 用于 listing card "±% vs floor" chip.
 * floor 走统一 floorSats computed (indexer > BIS > CG 换算).
 */
function listingFloorPremium(l: DetailedListing): number | null {
  return floorPremiumPct(l.minUnitPrice, floorSats.value)
}

/** premium chip 的 class: 正(溢价)红色, 负(折扣)绿色, 接近 floor 灰. */
function premiumClass(pct: number | null): string {
  if (pct === null || !isFinite(pct)) return ''
  if (Math.abs(pct) < 0.1) return 'premium-floor'
  return pct > 0 ? 'premium-above' : 'premium-below'
}

/** Activity tab 用 — 短地址 (8 + 6 字符), 同 shortAddress, 别名方便模板理解 */
function shortAddrLocal(addr: string | null | undefined): string {
  return shortAddress(addr ?? '')
}

/** 各市场对应的 emoji 标识 (ranking 行 chip + 订单 modal 一致) */
const MARKETPLACE_EMOJI_MAP: Record<string, string> = {
  'dex-wallet': '🟢',
  nostr: '🌐',
  okx: '⚫',
  magiceden: '🟣',
  unisat: '🟡',
  ordswap: '🔵',
  ordinalswallet: '🟠',
  bestinslot: '🔷',
  ordiscan: '🔍',
}
function marketEmoji(mp: string): string {
  return MARKETPLACE_EMOJI_MAP[mp] ?? '🪙'
}

/** 该挂单是否是"钱包内成交" (DEMO 钱包 / Nostr P2P) — 用于显示 ⚡ 标签 */
function isWalletInternalMarket(l: DetailedListing): boolean {
  if (!l.markets || l.markets.length === 0) return false
  return l.markets.some(m => m.marketplace === 'dex-wallet' || m.marketplace === 'nostr')
}

function formatUnitFiat(l: DetailedListing): string {
  const unit = l.minUnitPrice ?? 0
  if (unit <= 0) return '—'
  return fiat.fromBtc(unit / 1e8)
}

function formatTotalFiat(l: DetailedListing): string {
  if (l.minPrice <= 0) return '—'
  return fiat.fromBtc(l.minPrice / 1e8)
}

// === 交互 ===
function goBack() {
  safeBack(router, 'wallet-market')
}

async function copyContract() {
  if (!deployId.value) return
  await copy(deployId.value, t('brc20Token.contract_copied'))
}

function onShare() {
  const url = window.location.href
  if (navigator.share) {
    navigator.share({ title: `${ticker.value} · BRC-20`, url }).catch(() => { /* user canceled */ })
  } else {
    copy(url, t('brc20Token.link_copied'))
  }
}

function onList() {
  router.push({
    path: '/brc20/inscribe-transfer',
    query: { ticker: ticker.value },
  }).catch(() => { /* dup nav */ })
}

function onSweep() {
  router.push({
    path: '/listings',
    query: { type: 'brc20', id: ticker.value, mode: 'sweep' },
  }).catch(() => { /* dup nav */ })
}

function onMintProgressTap() {
  router.push(`/onchain-brc20/${ticker.value}`).catch(() => { /* dup nav */ })
}

async function onListingClick(l: DetailedListing) {
  // 统一走订单确认 Modal — 用户看到完整订单 / 卖家 / 金额 / 跳转市场后, 再点"前往支付"
  const first = l.markets?.[0]
  if (!first) return

  const modal = await import('@/composables/useModal').then(m => m.useModal())
  const BuyOrderConfirmSheet = (await import('@/components/BuyOrderConfirmSheet.vue')).default

  const confirmed = await modal.open<boolean>(BuyOrderConfirmSheet, {
    ticker: ticker.value,
    amount: l.amount,
    inscriptionId: l.inscriptionId,
    iconUrl: heroImage.value || undefined,
    market: {
      marketplace: first.marketplace,
      marketplaceName: first.marketplaceName,
      price: first.price,
      unitPrice: first.unitPrice,
      detailUrl: first.detailUrl,
      ownerAddr: l.ownerAddr,
    },
    markets: l.markets,
  })

  if (!confirmed) return

  // 用户点了"前往支付"
  if (first.marketplace === ('dex-wallet' as any) || first.marketplace === ('nostr' as any)) {
    // 内部原子成交 — router.push 到钱包订单页 (PSBT 三步)
    router.push(first.detailUrl)
  } else if (first.detailUrl) {
    // 外部市场 (OKX/UniSat 等) — 新窗口打开 + 跳转前 toast + 持仓监听
    // 1. toast 让用户清楚: 不要再连一次钱包, 用之前在该平台连过的就行
    // 2. startPaymentReturnWatcher 已实现切回 tab 时自动刷新 listings + 持仓 + activity
    toast.info(`正在打开 ${marketplaceLabel(first.marketplace)}, 用之前在该平台连过的钱包确认即可`, 4500)
    window.open(first.detailUrl, '_blank', 'noopener,noreferrer')
    startPaymentReturnWatcher()
  }
}

function onBuy(l: DetailedListing) {
  // 复用点击逻辑 (statement for click anywhere on row / buy btn)
  onListingClick(l)
}

/**
 * 启动外站支付"回归监听": 用户跳外站支付后, 回到本页或钱包页时自动刷新持仓 + listings.
 * - visibilitychange: 切回本 tab 时触发
 * - 5-10s 后单次轮询以应对链上延迟 (OKX/ME 成交通常 ≤ 1 个区块 ≈ 10 min)
 * - 只激活一次, 避免永久占内存
 */
let paymentWatcherActive = false
function startPaymentReturnWatcher() {
  if (paymentWatcherActive) return
  paymentWatcherActive = true
  let tries = 0
  const maxTries = 8

  const onVis = async () => {
    if (document.visibilityState !== 'visible') return
    tries++
    // 重新拉 listings (用户刚买的挂单会从 active 消失 / 变 sold)
    try { await fetchListings() } catch { /* */ }
    // 刷新钱包持仓 (用户回到钱包就能看到刚买的资产)
    try {
      const ws = walletStore as any
      if (typeof ws?.refresh === 'function') await ws.refresh()
      else if (typeof ws?.syncBalances === 'function') await ws.syncBalances()
    } catch { /* */ }
    // 刷新 activity
    try { await fetchActivities() } catch { /* */ }
    if (tries >= maxTries) {
      document.removeEventListener('visibilitychange', onVis)
      paymentWatcherActive = false
    }
  }
  document.addEventListener('visibilitychange', onVis)

  // 立即触发一次 (兜底: 用户不切 tab 只在原页等)
  setTimeout(() => {
    if (document.visibilityState === 'visible') onVis()
  }, 8000)
}

// === Activity / Holders 数据拉取 ===
const INDEXER_BASE = '' /* [SAFETY-LOCKED] */

async function fetchActivities() {
  activities.value = [] /* [SAFETY-LOCKED] demo: no network */
}

async function fetchTickerStats() {
  return /* [SAFETY-LOCKED] demo: no network */
}

/** Lazy 触发 indexer 拉 OKX activity (后台 navigation, 完成后 reload UI) */
async function triggerActivityRefresh() {
  return /* [SAFETY-LOCKED] demo: no network */
}

// === 实时同步: focus 注册 + 1.5s 轮询 (≤ 1s OKX 同步) ===
let focusHeartbeatTimer: ReturnType<typeof setInterval> | null = null
let listingsPollTimer: ReturnType<typeof setInterval> | null = null
let lastFocusedTicker = ''

async function registerFocus(tk: string) {
  void tk /* [SAFETY-LOCKED] demo: no network */
}
async function unregisterFocus(tk: string) {
  void tk /* [SAFETY-LOCKED] demo: no network */
}

function startRealtimeSync() {
  stopRealtimeSync()
  const tk = ticker.value
  if (!tk || !INDEXER_BASE) return
  lastFocusedTicker = tk

  // 1) 立即注册 + 每 5s 续约
  registerFocus(tk)
  focusHeartbeatTimer = setInterval(() => {
    registerFocus(ticker.value)
  }, 5000)

  // 2) 每 1.5s 拉新 listings (从 indexer DB; 聚合后台拉取, 数据延迟 ≤ 2.5s)
  listingsPollTimer = setInterval(async () => {
    if (document.visibilityState !== 'visible') return  // tab 不可见时省流
    try {
      const fresh = await getBrc20DetailedListings({ ticker: ticker.value, count: 200 })
      // 仅当数据有变化时才更新 (避免 v-for 频繁重排)
      if (didListingsChange(listings.value, fresh)) {
        listings.value = fresh
      }
    } catch { /* */ }
  }, 1500)
}

function stopRealtimeSync() {
  if (focusHeartbeatTimer) { clearInterval(focusHeartbeatTimer); focusHeartbeatTimer = null }
  if (listingsPollTimer) { clearInterval(listingsPollTimer); listingsPollTimer = null }
  if (lastFocusedTicker) {
    unregisterFocus(lastFocusedTicker)
    lastFocusedTicker = ''
  }
}

function didListingsChange(a: DetailedListing[], b: DetailedListing[]): boolean {
  if (a.length !== b.length) return true
  // 比较前 20 条的 inscription_id + price (足够检测新挂单 / 取消 / 改价)
  const n = Math.min(a.length, 20)
  for (let i = 0; i < n; i++) {
    if (a[i].inscriptionId !== b[i].inscriptionId) return true
    if (a[i].minPrice !== b[i].minPrice) return true
  }
  return false
}

// === lifecycle ===
onMounted(() => {
  loadWatch()
  fetchHeroData()
  fetchListings()
  fetchActivities()
  fetchTickerStats()
  // 后台触发 OKX activity 真实数据 navigate (lazy 不阻塞)
  triggerActivityRefresh()
  // 启动实时同步 (1.5s listings poll + 5s focus heartbeat)
  startRealtimeSync()
})

onBeforeUnmount(() => {
  stopRealtimeSync()
})

watch(ticker, (newTk, oldTk) => {
  // ticker 切换时, 释放旧 focus + 重启实时同步
  if (oldTk && oldTk !== newTk) unregisterFocus(oldTk)
  cgToken.value = null
  cgDetails.value = null
  bisInfo.value = null
  hiroToken.value = null
  idxToken.value = null
  listings.value = []
  activities.value = []
  topHolders.value = []
  totalVolumeSats.value = 0
  totalVolumeUsd.value = 0
  soldCountAll.value = 0
  descExpanded.value = false
  fetchHeroData()
  fetchListings()
  fetchActivities()
  fetchTickerStats()
  triggerActivityRefresh()
  startRealtimeSync()
})
</script>

<style scoped>
.btm-page {
  min-height: 100vh;
  background: var(--color-bg);
  color: var(--color-text);
  padding-bottom: 32px;
}

.mono { font-family: 'SF Mono', Menlo, Consolas, monospace; font-variant-numeric: tabular-nums; }

/* ===== 顶栏 ===== */
.btm-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 8px 2px;
  background: var(--color-bg);
  position: sticky;
  top: 0;
  z-index: 10;
}
.btm-topbar-r { display: flex; gap: 0; }
.btm-icon-btn {
  background: transparent;
  border: none;
  width: 32px; height: 32px;
  font-size: 18px;
  color: var(--color-text);
  cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  border-radius: 50%;
  transition: background 120ms;
}
.btm-icon-btn:hover { background: var(--color-soft); }
.btm-icon-btn.watched { color: var(--dex-orange); }

/* ===== Hero ===== */
.btm-hero {
  display: flex; justify-content: space-between; align-items: flex-start;
  padding: 2px 12px 12px;
}
.btm-hero-l { display: flex; gap: 10px; flex: 1; min-width: 0; }
.btm-hero-icon {
  width: 44px; height: 44px;
  border-radius: 50%;
  background: var(--dex-orange);
  color: #fff;
  display: flex; align-items: center; justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
  font-weight: 800;
  letter-spacing: -0.02em;
  position: relative;
}
.btm-hero-icon-img {
  width: 100%; height: 100%; object-fit: cover;
  position: absolute; inset: 0;
}
.btm-hero-icon-fallback { font-size: 16px; line-height: 1; }
.btm-hero-info {
  display: flex; flex-direction: column;
  gap: 3px; min-width: 0; padding-top: 0;
}
.btm-hero-name {
  display: flex; align-items: center; gap: 2px;
  font-size: 17px; font-weight: 700; line-height: 1.15;
  color: var(--color-text);
}
.btm-hero-arrow { color: var(--color-sub); font-size: 15px; font-weight: 400; }
.btm-hero-arrow-sm { color: var(--color-sub); font-size: 11px; }
.btm-hero-tag-row { display: flex; gap: 5px; flex-wrap: wrap; align-items: center; }
.btm-hero-tag {
  background: var(--color-soft);
  color: var(--color-text);
  font-size: 10px; font-weight: 500;
  padding: 1px 6px;
  border-radius: 3px;
  line-height: 1.5;
}
.btm-hero-tag.rank {
  background: var(--dex-yellow-soft);
  color: var(--dex-orange-dark);
  font-family: 'SF Mono', Menlo, Consolas, monospace;
}
.btm-hero-contract {
  display: inline-flex; align-items: center; gap: 3px;
  color: var(--color-sub); font-size: 11px;
  cursor: pointer;
  margin-top: 1px;
  align-self: flex-start;
  padding: 1px 0;
}
.btm-hero-contract:hover { color: var(--color-text); }
.btm-hero-contract-copy { font-size: 12px; opacity: 0.7; }
.btm-hero-x {
  display: inline-flex;
  align-items: center; justify-content: center;
  width: 18px; height: 18px;
  background: var(--color-text);
  color: var(--color-bg);
  font-size: 10px; font-weight: 700;
  border-radius: 4px;
  text-decoration: none;
  margin-top: 2px;
  align-self: flex-start;
  transition: opacity 120ms;
}
.btm-hero-x:hover { opacity: 0.85; }
.btm-hero-x.verified {
  background: var(--dex-orange);
  color: #fff;
  box-shadow: 0 0 0 1.5px var(--dex-yellow-soft);
}
.btm-hero-socials { display: flex; gap: 4px; margin-top: 2px; }
.btm-hero-hp {
  font-size: 11px !important;
  font-weight: 900 !important;
  background: var(--color-soft) !important;
  color: var(--color-text) !important;
}
.btm-hero-change {
  display: inline-flex; align-items: center;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px; font-weight: 600;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
  line-height: 1.5;
}
.btm-hero-change.up { color: var(--color-green); background: var(--up-bg); }
.btm-hero-change.down { color: var(--color-red); background: var(--down-bg); }

.btm-hero-r { flex-shrink: 0; padding-top: 4px; }
.btm-cta-list {
  background: var(--color-text);
  color: var(--color-bg);
  border: none;
  padding: 7px 18px;
  border-radius: 999px;
  font-size: 13px; font-weight: 600;
  cursor: pointer;
  transition: opacity 120ms;
}
.btm-cta-list:hover { opacity: 0.85; }

/* ===== 统计网格 ===== */
.btm-stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px 12px;
  padding: 8px 12px 12px;
  background: var(--color-bg);
}
.btm-stat { display: flex; flex-direction: column; gap: 1px; }
.btm-stat-label { color: var(--color-sub); font-size: 11px; line-height: 1.4; }
.btm-stat-label-clickable { cursor: pointer; display: inline-flex; align-items: center; gap: 2px; }
.btm-stat-label-clickable:hover { color: var(--color-text); }
.btm-stat-primary {
  display: flex; align-items: center; gap: 4px;
  font-size: 16px; font-weight: 700; line-height: 1.3;
  color: var(--color-text);
}
.btm-btc-mark {
  display: inline-flex; align-items: center; justify-content: center;
  width: 14px; height: 14px;
  background: var(--dex-orange);
  color: #fff;
  border-radius: 50%;
  font-size: 9px; font-weight: 700;
  flex-shrink: 0;
}
.btm-btc-mark-sm {
  display: inline-flex; align-items: center; justify-content: center;
  width: 11px; height: 11px;
  background: var(--dex-orange);
  color: #fff;
  border-radius: 50%;
  font-size: 7px; font-weight: 700;
  vertical-align: text-bottom;
}
.btm-stat-sub { color: var(--color-sub); font-size: 11px; line-height: 1.4; }
.btm-mint-bar {
  width: 100%; height: 3px;
  background: var(--color-line);
  border-radius: 2px;
  overflow: hidden;
  margin-top: 4px;
}
.btm-mint-bar-fill { height: 100%; background: var(--color-green); transition: width 400ms; }

/* ===== Tabs ===== */
.btm-tabs {
  display: flex;
  gap: 18px;
  padding: 0 12px;
  background: var(--color-card);
  border-top: 6px solid var(--color-bg);
  border-bottom: 1px solid var(--color-line);
}
.btm-tab {
  background: transparent;
  border: none;
  padding: 10px 0;
  font-size: 13px;
  color: var(--color-sub);
  cursor: pointer;
  position: relative;
  font-weight: 500;
}
.btm-tab.active {
  color: var(--color-text);
  font-weight: 700;
}
.btm-tab.active::after {
  content: '';
  position: absolute;
  left: 0; right: 0; bottom: -1px;
  height: 2px;
  background: var(--color-text);
  border-radius: 2px 2px 0 0;
}

/* ===== Toolbar ===== */
.btm-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px;
  background: var(--color-card);
}
.btm-sort-wrap { display: flex; align-items: center; gap: 4px; color: var(--color-text); font-size: 12px; }
.btm-sort-label { color: var(--color-sub); }
.btm-sort-select {
  background: transparent;
  border: none;
  color: var(--color-text);
  font-size: 12px;
  cursor: pointer;
  padding: 2px 0;
}
.btm-sweep-btn {
  background: var(--color-card);
  color: var(--color-text);
  border: 1px solid var(--color-line);
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 120ms;
}
.btm-sweep-btn:hover { background: var(--color-soft); }

/* ===== Listings (: Skeleton 列表骨架) ===== */
.btm-loading-sk {
  display: flex; flex-direction: column; gap: 10px;
  padding: 12px 14px;
  background: var(--color-bg);
}
.btm-sk-row {
  display: flex; align-items: center; gap: 12px;
  background: var(--card, #fff);
  border-radius: 12px;
  padding: 12px 14px;
  border: 1px solid var(--line, #e6e8ee);
}
.btm-sk-col { flex: 1; min-width: 0; }
.btm-sk-right { text-align: right; min-width: 72px; }

.btm-empty, .btm-activity-empty {
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  padding: 48px 24px; text-align: center;
  background: var(--color-bg);
}
.btm-empty-emoji { font-size: 36px; }
.btm-empty-title { font-size: 15px; font-weight: 600; color: var(--color-text); }
.btm-empty-sub { font-size: 12px; color: var(--color-sub); line-height: 1.6; max-width: 320px; }
.btm-empty-actions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin-top: 12px; }
.btm-empty-btn {
  background: var(--color-card);
  border: 1px solid var(--color-line);
  padding: 8px 16px;
  border-radius: 999px;
  font-size: 13px;
  cursor: pointer;
  color: var(--color-text);
  text-decoration: none;
  transition: background 120ms;
}
.btm-empty-btn.primary {
  background: var(--color-text);
  color: var(--color-bg);
  border-color: var(--color-text);
}
.btm-empty-btn:hover { background: var(--color-soft); }
.btm-empty-btn.primary:hover { opacity: 0.85; background: var(--color-text); }

.btm-listings {
  padding: 0 12px 10px;
  display: flex; flex-direction: column;
  gap: 6px;
  background: var(--color-bg);
}
.btm-listing-card {
  background: var(--color-card);
  border: 1px solid var(--color-line);
  border-radius: 10px;
  padding: 10px 12px;
  cursor: pointer;
  transition: box-shadow 150ms, transform 150ms, border-color 150ms;
}
.btm-listing-card:hover {
  box-shadow: 0 2px 8px rgba(0,0,0,0.08);
  border-color: var(--color-text);
}

.btm-listing-top {
  display: flex; align-items: center; gap: 8px;
  margin-bottom: 8px;
}
.btm-listing-icon {
  width: 26px; height: 26px;
  border-radius: 50%;
  background: var(--dex-orange);
  color: #fff;
  flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  overflow: hidden;
  font-size: 10px; font-weight: 700;
  letter-spacing: -0.02em;
  position: relative;
}
.btm-listing-icon-img {
  width: 100%; height: 100%; object-fit: cover;
  position: absolute; inset: 0;
}
.btm-listing-icon-fallback { line-height: 1; }
.btm-listing-top-mid { flex: 1; min-width: 0; }
.btm-listing-amount {
  display: flex; align-items: baseline; gap: 3px;
  font-size: 13px; font-weight: 600;
  color: var(--color-text);
}
.btm-listing-ticker { color: var(--color-text); font-weight: 600; }
.btm-listing-inscr {
  color: var(--color-sub);
  font-size: 10px;
  margin-top: 1px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  line-height: 1.3;
}
.btm-listing-meta-sep { color: var(--color-line); margin: 0 2px; }
.btm-listing-seller { color: var(--color-sub); }
.btm-listing-time   { color: var(--color-sub); }

.btm-listing-premium {
  font-size: 10px;
  margin-top: 2px;
  padding: 1px 6px;
  border-radius: 3px;
  display: inline-block;
  font-weight: 600;
  align-self: flex-start;
}
.btm-listing-premium.premium-above { background: rgba(244, 91, 115, 0.12);  color: #dc2626; }
.btm-listing-premium.premium-below { background: rgba(25, 195, 125, 0.12);  color: #16a34a; }
.btm-listing-premium.premium-floor { background: var(--color-soft); color: var(--color-sub); }
.btm-listing-buy {
  background: var(--color-text);
  color: var(--color-bg);
  border: none;
  padding: 5px 14px;
  border-radius: 999px;
  font-size: 12px; font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
  transition: opacity 120ms;
}
.btm-listing-buy:hover { opacity: 0.85; }

.btm-listing-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.btm-listing-kv { display: flex; flex-direction: column; gap: 1px; }
.btm-listing-kv-label { color: var(--color-sub); font-size: 10px; }
.btm-listing-kv-val { font-size: 13px; font-weight: 600; color: var(--color-text); line-height: 1.3; }
.btm-listing-kv-sub { color: var(--color-sub); font-size: 10px; }

.btm-listing-markets {
  display: flex; gap: 3px; flex-wrap: wrap; margin-top: 6px;
  padding-top: 6px; border-top: 1px dashed var(--color-line);
}
.btm-market-badge {
  font-size: 9px;
  padding: 1px 5px;
  border-radius: 3px;
  background: var(--color-soft);
  color: var(--color-text);
}
.btm-market-badge.dex-wallet,
.btm-market-badge.mp-dex-wallet { background: var(--dex-yellow-soft); color: var(--dex-orange-dark); }
.btm-market-badge.nostr,
.btm-market-badge.mp-nostr { background: rgba(247, 147, 26, 0.1); color: #6d28d9; }
.btm-market-badge.magiceden,
.btm-market-badge.mp-magiceden { background: rgba(217, 70, 239, 0.1); color: #86198f; }
.btm-market-badge.okx,
.btm-market-badge.mp-okx { background: rgba(112, 122, 138, 0.1); color: #1e40af; }
.btm-market-badge.unisat,
.btm-market-badge.mp-unisat { background: rgba(6, 182, 212, 0.1); color: #155e75; }
.btm-market-badge.mp-ordswap { background: rgba(56, 189, 248, 0.1); color: #075985; }
.btm-market-badge.mp-ordinalswallet { background: rgba(251, 146, 60, 0.1); color: #9a3412; }
.btm-market-badge.mp-bestinslot { background: rgba(45, 212, 191, 0.1); color: #115e59; }
.btm-market-badge.more { background: var(--color-line); color: var(--color-sub); }
.btm-market-badge.mp-wallet-internal {
  background: rgba(25, 195, 125, 0.12); color: var(--color-green, #19C37D);
  font-weight: 700;
}

/* ===== 分析 tab ===== */
.btm-analytics {
  padding: 10px 12px 12px;
  display: flex; flex-direction: column;
  gap: 8px;
  background: var(--color-bg);
}
.btm-analytics-card {
  background: var(--color-card);
  border: 1px solid var(--color-line);
  border-radius: 10px;
  padding: 12px;
}
.btm-analytics-h {
  font-weight: 700;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--color-text);
}
.btm-cat-row { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 8px; }
.btm-cat-chip {
  font-size: 10px;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--color-soft);
  color: var(--color-text);
  font-weight: 500;
}
.btm-desc {
  font-size: 12px;
  line-height: 1.6;
  color: var(--color-text);
  opacity: 0.85;
}
.btm-desc :deep(a) { color: var(--dex-orange); text-decoration: none; }
.btm-desc :deep(a:hover) { text-decoration: underline; }
.btm-desc-toggle {
  background: transparent;
  border: none;
  color: var(--dex-orange);
  font-size: 12px;
  cursor: pointer;
  padding: 0 4px;
  font-weight: 500;
}
.btm-ath {
  display: flex; align-items: center; justify-content: space-between;
  gap: 8px;
}
.btm-ath-val {
  display: flex; align-items: center; gap: 5px;
  font-size: 15px; font-weight: 700;
  color: var(--color-text);
}
.btm-ath-meta { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
.btm-ath-date { font-size: 11px; color: var(--color-sub); }
.btm-ath-drop {
  font-size: 11px; font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
}
.btm-ath-drop.up { color: var(--color-green); background: var(--up-bg); }
.btm-ath-drop.down { color: var(--color-red); background: var(--down-bg); }

/* 涨跌 text color inline (in analytics rows) */
.btm-text-up { color: var(--color-green); }
.btm-text-down { color: var(--color-red); }

/* 外部资源链接卡 */
.btm-ext-links { display: flex; flex-direction: column; gap: 4px; }
.btm-ext-link {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--color-line);
  border-radius: 8px;
  color: var(--color-text);
  text-decoration: none;
  font-size: 13px;
  font-weight: 500;
  transition: background 120ms, border-color 120ms;
}
.btm-ext-link:hover {
  background: var(--color-soft);
  border-color: var(--color-text);
}
.btm-ext-icon {
  width: 22px; height: 22px;
  display: inline-flex; align-items: center; justify-content: center;
  font-size: 14px;
  flex-shrink: 0;
}
.btm-ext-name { flex: 1; }
.btm-ext-arrow { color: var(--color-sub); font-size: 16px; }

/* "我的挂单" tab 的 badge */
.btm-mine-badge {
  font-size: 10px; font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--dex-yellow-soft);
  color: var(--dex-orange-dark);
  flex-shrink: 0;
}

.btm-analytics-rows { display: flex; flex-direction: column; gap: 8px; }
.btm-analytics-row {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 13px;
  color: var(--color-text);
}
.btm-analytics-row > span:first-child { color: var(--color-sub); font-weight: 500; }
.btm-analytics-empty { color: var(--color-sub); font-size: 13px; text-align: center; padding: 12px 0; }
.btm-analytics-sources { display: flex; flex-direction: column; gap: 8px; }
.btm-analytics-source {
  display: flex; align-items: center; gap: 8px;
  font-size: 13px;
  color: var(--color-sub);
}
.btm-analytics-source.on { color: var(--color-text); }
.btm-source-dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  background: var(--color-line);
}
.btm-analytics-source.on .btm-source-dot { background: var(--color-green); }
.btm-source-hint { margin-left: auto; font-size: 11px; color: var(--color-sub); }

/* === Activity tab — OKX 实时成交列表 === */
.btm-act-empty {
  padding: 40px 16px; text-align: center;
  color: var(--color-sub); font-size: 13px;
}
.btm-act-list { display: flex; flex-direction: column; }
.btm-act-row {
  display: grid;
  grid-template-columns: minmax(120px, 1.4fr) minmax(140px, 1.6fr) minmax(110px, 1fr);
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid var(--color-line);
  align-items: center;
}
.btm-act-row:first-child { border-top: none; }
.btm-act-row-l { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.btm-act-tag {
  display: inline-flex; align-items: center; gap: 4px;
  font-size: 11px; font-weight: 700; padding: 2px 6px;
  border-radius: 4px; background: var(--color-bg2); color: var(--color-sub);
  width: fit-content;
}
.btm-act-tag.evt-sold { color: var(--color-green); background: rgba(25, 195, 125, 0.10); }
.btm-act-tag.evt-listed { color: var(--color-yellow, #f5b50a); background: rgba(245, 181, 10, 0.10); }
.btm-act-tag.evt-cancelled { color: var(--color-red); background: rgba(244, 91, 115, 0.10); }
.btm-act-amount { font-size: 13px; font-weight: 600; color: var(--color-text); }
.btm-act-row-m { display: flex; flex-direction: column; gap: 2px; font-size: 11px; min-width: 0; }
.btm-act-addr { color: var(--color-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.btm-act-addr-label { color: var(--color-sub2, #8a8a8a); margin-right: 3px; }
.btm-act-row-r { text-align: right; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.btm-act-price { font-size: 12px; font-weight: 600; color: var(--color-text); }
.btm-act-usd { font-size: 11px; color: var(--color-sub); }
.btm-act-time { font-size: 10px; color: var(--color-sub2, #8a8a8a); }

/* === Holders tab — Top 50 活跃地址 ranking === */
.btm-holders-stats { padding: 12px; }
.btm-holders-list { display: flex; flex-direction: column; }
.btm-holder-row {
  display: grid;
  grid-template-columns: 32px 1fr auto;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid var(--color-line);
  align-items: center;
}
.btm-holder-row:first-child { border-top: none; }
.btm-holder-rank { font-size: 12px; color: var(--color-sub); font-weight: 600; }
.btm-holder-addr {
  font-size: 12px; color: var(--color-text);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  cursor: pointer; transition: color .15s;
}
.btm-holder-addr:hover { color: var(--color-primary, #f5821a); }
.btm-holder-stat { display: flex; gap: 6px; font-size: 11px; }
.btm-holder-sold { color: var(--color-red); padding: 2px 6px; border-radius: 4px; background: rgba(244, 91, 115, 0.08); }
.btm-holder-bought { color: var(--color-green); padding: 2px 6px; border-radius: 4px; background: rgba(25, 195, 125, 0.08); }

/* 部署地址点击复制 */
.btm-deployer-addr {
  cursor: pointer;
  transition: color .15s;
}
.btm-deployer-addr:hover { color: var(--color-primary, #f5821a); }
</style>
