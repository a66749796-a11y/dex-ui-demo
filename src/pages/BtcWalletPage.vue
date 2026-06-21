<template>
  <div class="scope-btc-wallet">
    <PullToRefresh :on-refresh="onPullRefresh">
    <div class="phone">
      <div class="content">
        <!-- 顶部栏 (与首页一致的交易所/主网切换器) -->
        <div class="topbar">
          <div class="avatar" @click="onAvatarClick" title="DEMO">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          </div>
          <div class="mode">
            <span :class="{ active: activeMode === 'dex' }" @click="goToDex">{{ t('btc_wallet.mode.dex') }}</span>
            <span :class="{ active: activeMode === 'mainnet' }" @click="goToMainnet">{{ t('btc_wallet.mode.mainnet') }}</span>
          </div>
          <div class="top-actions">
            <!-- : 铃铛/齿轮 图标删除 (用户反馈); 保留扫码 -->
            <span class="ic" @click="onScanClick" :title="t('btc_wallet.scan')">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2h-3"/><path d="M23 5a2 2 0 0 0-2-2h-3"/><path d="M1 19a2 2 0 0 0 2 2h3"/><path d="M1 5a2 2 0 0 1 2-2h3"/><line x1="1" y1="12" x2="23" y2="12"/></svg>
            </span>
          </div>
        </div>

        <!-- 网络 + 地址 + 账户 (通用风格: 紧凑单行) -->
        <div class="net-row">
          <div class="net-chain-chip" @click="showChainSheet = true">
            <ChainLogo :chain="activeChain" size="sm" rounded="circle" />
            <span class="ncc-name">{{ activeChain.name }}</span>
            <svg class="ncc-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          </div>
          <div class="net-addr" @click="walletStore.isConnected ? copyAddress() : $router.push('/wallet/import')">
            <span class="net-addr-text">{{ shortAddr }}</span>
            <svg v-if="walletStore.isConnected" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          </div>
          <div class="net-account" @click="onAccountSwitch">
            <span class="acc-name">{{ t('btc_wallet.default_account') }}</span>
            <span class="acc-arrow">›</span>
          </div>
        </div>

        <!-- 公链选择弹窗 -->
        <ChainSwitchSheet :open="showChainSheet" @close="showChainSheet = false" />

        <!-- 复制成功 Toast -->
        <transition name="toast-fade">
          <div v-if="copyToastShown" class="copy-toast">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#19c37d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            {{ t('common.copied') }}
          </div>
        </transition>

        <!-- 安全提示: 未备份助记词 (通用风格) -->
        <div v-if="walletStore.isConnected && !backupDismissed" class="security-banner" @click="router.push('/wallet/backup')">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          <span class="sb-text">{{ t('btc_wallet.backup_tip') }}</span>
          <span class="sb-action">{{ t('btc_wallet.backup_cta') }}</span>
          <span class="sb-close" @click.stop="backupDismissed = true">✕</span>
        </div>

        <!-- DEMO 引导卡: 主网钱包仅做余额, 高级功能 (mint/swap/marketplace/订单簿) 在交易所端 -->
        <div v-if="activeChain.id === 'dex-l2'" class="l2-guide" @click="goToDex">
          <div class="l2-guide-icon">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
          </div>
          <div class="l2-guide-text">
            <div class="l2-guide-title">{{ t('btc_wallet.l2_notice') }}</div>
            <div class="l2-guide-sub">{{ t('btc_wallet.l2_advanced') }}</div>
          </div>
          <span class="l2-guide-arrow">›</span>
        </div>

        <!-- 待确认交易横幅 (有 pending tx 时显示, 含加速按钮) -->
        <PendingTxBanner :chain-id="activeChain?.id" />

        <!-- 自定义代币添加 sheet (EVM/SOL/TRON 链) -->
        <AddCustomTokenSheet
          :open="customTokenSheetOpen"
          :chain-id="activeChain?.id || ''"
          @close="customTokenSheetOpen = false"
          @added="onCustomTokenAdded"
        />


        <!-- 总资产卡片 -->
        <div class="hero">
          <div class="hero-bg"></div>
          <div class="hero-inner">
            <div class="hero-label">
              <span class="hero-label-text">{{ t('btc_wallet.total_value') }}</span>
              <span class="eye" @click="toggleHide">
                <svg v-if="hideBalance" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              </span>
              <button
                class="hero-wallet-btn"
                type="button"
                :aria-label="t('wallet.management')"
                @click="router.push('/wallet/switch')"
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 7h-3a2 2 0 0 0-2 2v0a2 2 0 0 0 2 2h3"/><path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M17 12h.01"/></svg>
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
              </button>
            </div>
            <div class="hero-value-row">
              <div class="hero-value">{{ hideBalance ? '****' : formattedFiatTotal }}</div>
              <div class="hero-cur">{{ fiat.code.value }} ▾</div>
            </div>
            <div class="hero-sub">
              <span class="hero-btc">{{ hideBalance ? '****' : activeChainBalanceDisplay }}</span>
              <span class="hero-pnl" :class="pnl24h.pct >= 0 ? 'up' : 'down'">
                {{ hideBalance ? '****' : ((pnl24h.pct >= 0 ? '+ ' : '- ') + fiat.fromCny(Math.abs(pnl24h.value), { fractionDigits: 2 }) + ' (' + (pnl24h.pct >= 0 ? '+' : '') + pnl24h.pct.toFixed(2) + '%)') }}
              </span>
            </div>
            <!-- 7日迷你折线图 (通用风格) -->
            <svg v-if="!hideBalance" class="hero-sparkline" :viewBox="`0 0 ${sparkW} ${sparkH}`" preserveAspectRatio="none">
              <defs>
                <linearGradient :id="'spk-g'" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" :stop-color="pnl24h.pct >= 0 ? 'var(--green)' : 'var(--red)'" stop-opacity="0.25"/>
                  <stop offset="100%" :stop-color="pnl24h.pct >= 0 ? 'var(--green)' : 'var(--red)'" stop-opacity="0"/>
                </linearGradient>
              </defs>
              <path :d="sparkArea" :fill="`url(#spk-g)`"/>
              <polyline :points="sparkLine" fill="none" :stroke="pnl24h.pct >= 0 ? 'var(--green)' : 'var(--red)'" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>
            </svg>
          </div>
        </div>

        <!-- 未备份警告 (已连接 + 未在 localStorage 留下备份记录时显示) -->
        <div
          v-if="walletStore.isConnected && !isBackedUp"
          class="backup-warn"
          @click="$router.push('/wallet/backup')"
        >
          <div class="bw-ico">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>
          </div>
          <div class="bw-text">
            <strong>{{ t('btc_wallet.not_backed_up') }}</strong>
            <span>{{ t('btc_wallet.backup_warn') }}</span>
          </div>
          <span class="bw-cta">{{ t('btc_wallet.backup_now') }}</span>
        </div>

        <!-- 未导入钱包引导 -->
        <div v-if="!walletStore.isConnected" class="guide-card" @click="$router.push('/wallet/import')">
          <div class="guide-icon">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>
          </div>
          <div class="guide-body">
            <div class="guide-title">{{ t('btc_wallet.empty_title') }}</div>
            <div class="guide-sub">{{ t('btc_wallet.empty_desc') }}</div>
          </div>
          <span class="guide-arrow">›</span>
        </div>

        <!-- (2026-05-11 P6) 主行动按钮 - 大胶囊深绿, 与 DEX HomePage 风格对齐 -->
        <div class="quick-pill">
          <div class="qp" @click="haptic.tap(); goSend()">
            <span class="qp-title">{{ t('common.send') }}</span>
          </div>
          <div class="qp" @click="haptic.tap(); goReceive()">
            <span class="qp-title">{{ t('common.receive') }}</span>
          </div>
        </div>

        <!-- 钱包专属次级入口 (DEMO 支付 / NFT / BTC 生态) - 圆形小按钮 -->
        <div class="quick-row">
          <!-- w104/w106 · DEMO 链 + BTC 主网: 都显示"支付"入口 (统一 DEMO logo + 跳 /dex-l2)
               · 主网理由: L1 on-chain 转账慢/贵, 日常支付场景需要走 DEMO 通道 -->
          <!-- 2026-05-16: 需求把"支付"按钮挪到底部导航 (中间凸起 Tab), 顶部圆形入口隐藏 -->
          <div
            v-if="false && (activeChain.id === 'dex-l2' || activeChain.id === 'bitcoin')"
            class="qk qk-l2-nft"
            @click="haptic.tap(); goDexL2Pay()"
          >
            <div class="qk-circle l2-nft">
              <img src="/icon.svg" class="qk-dex-logo" alt="logo" />
            </div>
            <span class="qk-txt">{{ t('btc_wallet.dex_pay') }}</span>
          </div>
          <!-- 其它非 BTC 链 (EVM/SOL/TRON 等): 通用 NFT 持仓 -->
          <!-- 2026-05-16: 需求 DEMO 链不显示 NFT 按钮 -->
          <div v-else-if="activeChain.id !== 'bitcoin' && activeChain.id !== 'dex-l2'" class="qk" @click="haptic.tap(); goNFT()">
            <div class="qk-circle sell"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg></div>
            <span class="qk-txt">NFT</span>
          </div>
          <!-- BTC 链: 比特生态入口 (主网钱包标志性入口 → BtcEcoHub) -->
          <!-- 2026-05-16: 需求隐藏 比特生态 快捷按钮 (v-if="false" 不删代码留路由) -->
          <div v-if="false && activeChain.id === 'bitcoin'" class="qk" @click="haptic.tap(); router.push('/btc-eco')">
            <div class="qk-circle btc-eco">
              <!-- Bitcoin 官方经典 logo (Wikipedia/bitcoin.org 标准 SVG, 含橙圆 + 倾斜白 ₿) -->
              <svg class="btc-logo-symbol" viewBox="0 0 4091.27 4091.73" aria-hidden="true">
                <path fill="#F7931A" d="M4030.06 2540.77c-273.24,1096.01 -1383.32,1763.02 -2479.46,1489.71C455.55,3757.21 -211.4,2647.08 61.93,1551.14 335.04,455.11 1445.13,-211.94 2541,61.31c1096.06,273.24 1763.03,1383.34 1489.96,2479.45l0.07,0.02 -0.01,-0.01z"/>
                <path fill="#fff" d="M2947.77,1754.38c40.72,-272.26 -166.56,-418.61 -450,-516.24l91.95,-368.8 -224.5,-55.94 -89.51,359.09c-59.02,-14.72 -119.63,-28.59 -179.87,-42.34l90.16,-361.46 -224.36,-55.94 -92,368.68c-48.84,-11.12 -96.81,-22.11 -143.35,-33.69l0.26,-1.16 -309.59,-77.31 -59.72,239.78c0,0 166.56,38.18 163.05,40.53 90.91,22.69 107.35,82.87 104.62,130.57l-104.74,420.15c6.26,1.59 14.38,3.89 23.34,7.49 -7.49,-1.86 -15.46,-3.89 -23.73,-5.87l-146.81,588.57c-11.11,27.62 -39.31,69.07 -102.87,53.33 2.25,3.26 -163.17,-40.72 -163.17,-40.72l-111.46,256.98 292.15,72.83c54.35,13.63 107.61,27.89 160.06,41.3l-92.9,373.03 224.24,55.94 92,-369.07c61.26,16.63 120.71,31.97 178.91,46.43l-91.69,367.33 224.51,55.94 92.89,-372.33c382.82,72.45 670.67,43.24 791.83,-303.02 97.63,-278.78 -4.86,-439.58 -206.26,-544.44 146.69,-33.83 257.18,-130.31 286.64,-329.61l-0.07,-0.05zm-512.93,719.26c-69.38,278.78 -538.76,128.08 -690.94,90.29l123.28,-494.2c152.17,37.99 640.17,113.17 567.67,403.91zm69.43,-723.3c-63.29,253.58 -453.96,124.75 -580.69,93.16l111.77,-448.21c126.74,31.59 534.85,90.55 468.94,355.05l-0.02,0z"/>
              </svg>
            </div>
            <span class="qk-txt">{{ t('btc_wallet.btc_eco') }}</span>
          </div>
        </div>

        <!-- Tab 切换 (通用风格滑块) -->
        <div class="wtabs">
          <span 
            v-for="(tab, idx) in walletTabs" 
            :key="tab.id"
            :ref="el => { if (el) tabRefs[idx] = el as HTMLElement }"
            :class="{ active: activeWalletTab === tab.id }" 
            @click="activeWalletTab = tab.id as any">
            {{ tab.label }}
            <i v-if="tab.count" class="badge">{{ tab.count }}</i>
          </span>
          <div class="wtab-slider" :style="tabSliderStyle"></div>
        </div>

        <!-- (2026-05-09) Tab 内容区:
             删除了左右滑动切 tab 手势 (与 swipe-to-delete 冲突 + 用户反馈误触).
             切换 tab 仅保留上方 wtabs 的点击. -->
        <div class="tab-swipe-area">

        <!-- 代币列表 -->
        <div v-if="activeWalletTab === 'token'" class="token-list">
          <div class="token-filter-bar">
            <input v-model="tokenSearch" type="text" class="token-search" :placeholder="t('btc_wallet.search_token')" />
            <div class="token-filter-right">
              <select v-model="tokenSort" class="token-sort">
                <option value="value">{{ t('btc_wallet.sort.amount') }}</option>
                <option value="change">{{ t('btc_wallet.sort.change') }}</option>
                <option value="name">{{ t('btc_wallet.sort.name') }}</option>
              </select>
              <label class="hide-small">
                <input type="checkbox" v-model="hideSmallBalance" />
                <span>{{ t('btc_wallet.hide_small') }}</span>
              </label>
            </div>
          </div>
          <!-- Skeleton loading (通用风格) -->
          <div v-if="walletLoading" class="token-skeleton">
            <div v-for="n in 3" :key="'sk-'+n" class="sk-row">
              <div class="sk-circle"></div>
              <div class="sk-lines"><div class="sk-line w60"></div><div class="sk-line w40"></div></div>
              <div class="sk-right"><div class="sk-line w50"></div><div class="sk-line w30"></div></div>
            </div>
          </div>
          <TransitionGroup v-else name="tk-list" tag="div" class="token-items-wrap">
            <div
              v-for="tk in filteredTokens"
              :key="tk.symbol + '-' + tk.network"
              class="tk-swipe-wrap"
              @touchstart.passive="onTokenTouchStart($event, tk)"
              @touchmove.passive="onTokenTouchMove($event, tk)"
              @touchend="onTokenTouchEnd($event, tk)"
              @touchcancel="onTokenTouchEnd($event, tk)"
            >
              <!-- 左滑显露的删除按钮 (绝对定位, 内容滑开后可见) -->
              <button
                v-if="canSwipeHide(tk)"
                type="button"
                class="tk-swipe-delete"
                :title="t('tokenManage.remove') || '移除'"
                @click.stop="onSwipeHideToken(tk)"
              >
                {{ t('tokenManage.remove') || '移除' }}
              </button>
              <div
                class="token-item"
                :class="{ 'is-swiping': swipingKey === (tk.symbol + '-' + tk.network) }"
                :style="{ transform: `translate3d(${tokenSwipeOffset(tk)}px, 0, 0)` }"
                @click="onTokenItemClick(tk)"
                @contextmenu.prevent="onTokenLongPress(tk)"
              >
              <ChainLogo
                v-if="tk.kind === 'native'"
                :chain="activeChain"
                size="md"
                rounded="circle"
                class="tk-icon-logo"
              />
              <!-- (2026-05-09) 用 TokenIcon component (TrustWallet logo 库 + 字符 fallback)
                   替换原 div 字符占位; 给 BRC-20 / Runes / ERC-20 一致 logo 体验 -->
              <TokenIcon
                v-else
                :symbol="tk.symbol"
                :kind="tk.kind"
                :color="tk.color"
                :size="40"
                class="tk-icon-logo"
              />
              <div class="tk-mid">
                <div class="tk-name-row">
                  <span class="tk-name">{{ tk.symbol }}</span>
                  <span class="tk-badge">{{ kindLabel(tk.kind) }}</span>
                </div>
                <div class="tk-sub">{{ tk.price !== '—' ? tk.price + ' · ' : '' }}{{ tk.network }}</div>
                <!-- DEMO 链 BTC 行: 「可用 / 锁定」明细 (余额明细悬停三段).
                     文案固定中文 (总额 / 可用 / 锁定), 数值单位 BTC. -->
                <div
                  v-if="!hideBalance && tk.l2Available !== undefined"
                  class="tk-locked-sub"
                  :title="`总额 ${tk.balance} BTC · 可用 ${fmtBtcAmt(tk.l2Available)} BTC · 锁定 ${fmtBtcAmt(tk.l2Locked)} BTC`"
                >
                  <span class="tlk-avail">可用 {{ fmtBtcAmt(tk.l2Available) }}</span>
                  <span class="tlk-dot">·</span>
                  <span class="tlk-locked">锁定 {{ fmtBtcAmt(tk.l2Locked) }}</span>
                </div>
              </div>
              <div class="tk-right">
                <div class="tk-amt">{{ hideBalance ? '****' : tk.balance }}</div>
                <div class="tk-fiat-row">
                  <!-- 2026-05-13 修: 之前 parseFloat(tk.fiatValue) 把 "21,018.37" 解析成 21
                       (JS parseFloat 遇千分号 ',' 停止), 用户看到 DEMO ¥21,018 被截成 ¥21.00.
                       现直接用 number 类型 fiatNum. -->
                  <span class="tk-fiat">{{ hideBalance ? '****' : fiat.fromCny(tk.fiatNum || 0, { fractionDigits: 2 }) }}</span>
                  <span v-if="tk.change24h !== 0" class="tk-change" :class="tk.change24h >= 0 ? 'up' : 'down'">
                    {{ tk.change24h >= 0 ? '+' : '' }}{{ tk.change24h.toFixed(2) }}%
                  </span>
                </div>
                <!-- (2026-05-09) "卖出"按钮已下线: 用户反馈不希望资产行内有交易入口. 进 token 详情页仍可交易. -->
              </div>
              <!-- (2026-05-09 v4) 删除按钮已改为左滑显露, 不再常驻右侧 -->
              </div><!-- /.token-item -->
            </div><!-- /.tk-swipe-wrap -->
          </TransitionGroup>
          <!-- 搜索无结果 (统一 EmptyState) -->
          <EmptyState
            v-if="filteredTokens.length === 0 && tokens.length > 0 && tokenSearch"
            preset="search"
            :title="t('btc_wallet.no_match_token')"
            :desc="t('btc_wallet.no_match_desc')"
          />
          <div class="add-token" @click="onAddToken">
            <span class="plus">+</span>
            <span>{{ t('btc_wallet.add_token') }}</span>
          </div>

          <!-- 代币长按操作菜单 (通用风格) -->
          <transition name="fade">
            <div v-if="showTokenMenu && tokenMenuTarget" class="tk-menu-overlay" @click="showTokenMenu = false">
              <div class="tk-menu" @click.stop>
                <div class="tk-menu-header">
                  <div class="tk-menu-icon" :style="{ background: tokenMenuTarget.color }">
                    <!-- 修 (一致性): 同 line 277 行为, 透传 tk.kind 让 BRC-20 走 UniSat CDN 兜底. -->
                    <TokenIcon :symbol="tokenMenuTarget.symbol" :kind="tokenMenuTarget.kind" :size="40" />
                  </div>
                  <div class="tk-menu-name">{{ tokenMenuTarget.symbol }}</div>
                </div>
                <div class="tk-menu-actions">
                  <div class="tk-menu-act" @click="showTokenMenu = false; router.push('/send')">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>
                    <span>{{ t('common.send') }}</span>
                  </div>
                  <div class="tk-menu-act" @click="showTokenMenu = false; router.push('/receive')">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14"/><path d="M19 12l-7 7-7-7"/></svg>
                    <span>{{ t('common.receive') }}</span>
                  </div>
                  <div class="tk-menu-act" @click="showTokenMenu = false; onTokenClick(tokenMenuTarget!)">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                    <span>{{ t('btc_wallet.detail') }}</span>
                  </div>
                </div>
              </div>
            </div>
          </transition>
        </div>

        <!-- NFT·铭文 (OKX 集合分组视图) -->
        <div v-else-if="activeWalletTab === 'inscription'" class="inscriptions">
          <!-- 快捷入口: 3 卡 (去交易所 + BRC-20 铭文 + 转账铭文), 中文文案 + 好看图标 -->
          <div class="ins-quick">
            <!-- 去交易所: 显式切模式 + toast -->
            <div class="iq-card" @click="haptic.tap(); gotoDex(router, '/')">
              <div class="iq-ico iq-list">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z"/></svg>
              </div>
              <div class="iq-meta">
                <div class="iq-text">{{ t('quickEntry_to_dex') }}</div>
                <div class="iq-sub">{{ t('quickEntry_to_dex_desc') }}</div>
              </div>
            </div>
            <!-- BRC-20 铭文中心: 趋势图 + 上扬箭头 (热门 / 排行 / 铭刻) -->
            <div class="iq-card" @click="haptic.tap(); router.push('/inscription/ranking')">
              <div class="iq-ico iq-trend">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 17 9 11 13 15 21 7"/>
                  <polyline points="15 7 21 7 21 13"/>
                </svg>
              </div>
              <div class="iq-meta">
                <div class="iq-text">{{ t('quickEntry_to_brc20_center') }}</div>
                <div class="iq-sub">{{ t('quickEntry_to_brc20_center_desc') }}</div>
              </div>
            </div>
            <!-- 比特生态总入口 Hub (Ordinals/Atomicals/Runes/Sat 工具等) → /btc-eco -->
            <div class="iq-card" @click="haptic.tap(); router.push('/btc-eco')">
              <div class="iq-ico iq-market">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/></svg>
              </div>
              <div class="iq-meta">
                <div class="iq-text">{{ t('quickEntry_to_btc_eco') }}</div>
                <div class="iq-sub">{{ t('quickEntry_to_btc_eco_desc') }}</div>
              </div>
            </div>
          </div>

          <div class="ins-toolbar">
            <input v-model="insSearch" type="text" class="ins-search-input" :placeholder="t('btc_wallet.search_inscription')" />
            <label class="ins-hide-suspicious" :title="t('btc_wallet.hide_ticker_tip')">
              <input type="checkbox" v-model="hideSuspiciousInscriptions" />
              <span>{{ t('btc_wallet.hide_suspect') }}</span>
            </label>
            <label
              v-if="spamSet.size > 0"
              class="ins-hide-suspicious"
              :title="t('btc_wallet.hidden_count_tip', { n: spamSet.size })"
            >
              <input
                type="checkbox"
                :checked="showSpamTickers"
                @change="onToggleShowSpam"
              />
              <span>{{ t('btc_wallet.show_hidden', { n: spamSet.size }) }}</span>
            </label>
            <div class="ins-view-toggle">
              <span :class="{ active: insViewMode === 'grid' }" @click="insViewMode = 'grid'">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
              </span>
              <span :class="{ active: insViewMode === 'list' }" @click="insViewMode = 'list'">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
              </span>
            </div>
          </div>

          <!-- 集合分组 (通用风格: Ticker → 展开单项) -->
          <div v-if="insViewMode === 'list'" class="ins-collections">
            <div v-for="group in insGroups" :key="group.ticker" class="ins-collection">
              <div class="ins-coll-header" @click="toggleInsGroup(group.ticker)">
                <div class="ins-coll-icon" :style="{ background: group.color }">
                  <TokenIcon :symbol="group.ticker" kind="brc20" :size="36" />
                </div>
                <div class="ins-coll-info">
                  <div class="ins-coll-name-row">
                    <span class="ins-coll-name" @click.stop="haptic.tap(); router.push(`/inscription/detail/${group.ticker}`)">{{ group.ticker }} ›</span>
                    <span v-if="getInsFloor(group.ticker)" class="ins-coll-floor">{{ t('btc_wallet.floor_price', { price: getInsFloor(group.ticker) || 0 }) }}</span>
                    <span
                      v-if="getInsChange24h(group.ticker)"
                      class="ins-coll-change"
                      :class="getInsChange24h(group.ticker)?.cls"
                    >{{ getInsChange24h(group.ticker)?.text }}</span>
                  </div>
                  <div class="ins-coll-sub">{{ t('btc_wallet.inscription_count', { n: group.items.length }) }} · {{ group.totalAmount }} <span v-if="getInsValue(group)" class="ins-coll-val">≈ {{ fiat.fromCny(parseFloat(getInsValue(group)) || 0, { fractionDigits: 2 }) }}</span></div>
                </div>
                <div class="ins-coll-actions">
                  <button
                    class="ins-act-btn hide"
                    :title="spamSet.has(group.ticker.toUpperCase()) ? t('btc_wallet.unhide_ticker') : t('btc_wallet.hide_this_ticker')"
                    @click.stop="haptic.tap(); onToggleSpamTicker(group.ticker)"
                  >{{ spamSet.has(group.ticker.toUpperCase()) ? '👁️' : '🙈' }}</button>
                  <button class="ins-act-btn trade" @click.stop="haptic.tap(); gotoDex(router, `/inscription/list?ticker=${group.ticker}`)">{{ t('btc_wallet.sell') }}</button>
                  <button class="ins-act-btn send" @click.stop="haptic.tap(); router.push(`/send/brc20?ticker=${group.ticker}`)">{{ t('btc_wallet.transfer') }}</button>
                  <svg class="ins-coll-chevron" :class="{ expanded: expandedGroups.includes(group.ticker) }" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
                </div>
              </div>
              <transition name="collapse">
                <div v-if="expandedGroups.includes(group.ticker)" class="ins-coll-items">
                  <div v-for="ins in group.items" :key="ins.id" class="ins-coll-item" @click="onInscriptionClick(ins)">
                    <div class="ins-coll-item-thumb" :style="{ background: ins.color }">
                      <LazyImage v-if="ins.contentUrl" :src="ins.contentUrl" :alt="`#${ins.num}`" aspect="1/1" rounded="0" />
                    </div>
                    <div class="ins-coll-item-info">
                      <span class="ins-coll-item-id">#{{ ins.num }}</span>
                      <span class="ins-coll-item-amt">{{ ins.amount }}</span>
                    </div>
                    <svg class="ins-coll-item-arrow" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--sub)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
                  </div>
                </div>
              </transition>
            </div>
          </div>

          <!-- 网格视图 -->
          <div v-else class="ins-grid">
            <div v-for="ins in filteredInscriptions" :key="ins.id" class="ins-card" @click="onInscriptionClick(ins)">
              <InscriptionContent
                :inscription-id="(ins as any).inscriptionId || ins.id"
                :num="ins.num"
                :content-url="ins.contentUrl"
                :content-type="(ins as any).contentType"
                size="medium"
                :show-num="true"
              />
              <div class="ins-meta">
                <div class="ins-name">{{ ins.name }}</div>
                <div v-if="ins.amount" class="ins-amount">{{ ins.amount }}</div>
                <span v-if="getInsRisk(ins.id)?.risk === 'fake'" class="ins-risk-tag fake">{{ t('btc_wallet.tag_fake') }}</span>
                <span v-else-if="getInsRisk(ins.id)?.risk === 'spam'" class="ins-risk-tag spam">{{ t('btc_wallet.tag_suspect') }}</span>
              </div>
            </div>
          </div>

          <!-- (统一 EmptyState) -->
          <EmptyState
            v-if="filteredInscriptions.length === 0 && inscriptionList.length > 0"
            preset="search"
            :title="t('btc_wallet.no_match_inscription')"
            :desc="t('btc_wallet.no_match_ins_desc')"
          />
          <EmptyState
            v-if="!inscriptionList.length"
            preset="list"
            :title="t('btc_wallet.empty_inscription')"
            :desc="t('btc_wallet.empty_ins_desc')"
            :action-label="t('btc_wallet.empty_ins_action')"
            action-to="/inscription/market"
          />
        </div>

        <!-- DeFi (通用风格协议列表) -->
        <div v-else-if="activeWalletTab === 'defi'" class="defi">
          <!-- 总收益概览 -->
          <div class="defi-overview">
            <div class="defi-ov-label">{{ t('btc_wallet.defi_total') }}</div>
            <div class="defi-ov-val">{{ hideBalance ? '****' : fiat.fromCny(0, { fractionDigits: 2 }) }}</div>
          </div>

          <!-- 协议卡片 -->
          <div class="defi-protocol" v-for="proto in defiProtocols" :key="proto.id" @click="router.push(proto.route)">
            <div class="dp-left">
              <div class="dp-icon" :style="{ background: proto.color }">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" v-html="proto.svgPath"></svg>
              </div>
              <div class="dp-info">
                <div class="dp-name-row">
                  <span class="dp-name">{{ proto.name }}</span>
                  <span v-if="proto.hot" class="dp-hot">HOT</span>
                </div>
                <div class="dp-desc">{{ proto.desc }}</div>
              </div>
            </div>
            <svg class="dp-arrow" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--sub)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
          </div>

          <!-- 空态提示 -->
          <div class="defi-empty-hint">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
            <span>{{ t('btc_wallet.no_defi') }}</span>
          </div>
        </div>

        <!-- 交易历史 (通用风格: 类型筛选 + 日期分组) -->
        <div v-else-if="activeWalletTab === 'history'" class="history">
          <!-- 筛选标签 + 导出 -->
          <div class="tx-filter-row">
            <div class="tx-filter-chips">
              <span :class="{ active: txFilter === 'all' }" @click="txFilter = 'all'">{{ t('btc_wallet.tab.all') }}</span>
              <span :class="{ active: txFilter === 'send' }" @click="txFilter = 'send'">{{ t('btc_wallet.tab.withdraw') }}</span>
              <span :class="{ active: txFilter === 'receive' }" @click="txFilter = 'receive'">{{ t('btc_wallet.tab.deposit') }}</span>
              <span :class="{ active: txFilter === 'swap' }" @click="txFilter = 'swap'">{{ t('nav.swap') }}</span>
            </div>
            <button class="tx-export-btn" @click="exportTxHistory" :title="t('btc_wallet.export')">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            </button>
          </div>

          <template v-for="group in txGrouped" :key="group.date">
            <div class="tx-date-header">{{ group.date }}</div>
            <div 
              v-for="tx in group.items" 
              :key="tx.id"
              class="tx-item" 
              @click="onTxClick(tx)">
              <div class="tx-icon" :class="[tx.type, (tx.assetSymbol === 'BTC' || tx.assetSymbol?.endsWith(':DEMO')) ? 'asset-btc' : '']">
                <!-- 2026-05-13: BTC 资产用官方橙色 logo, 角标 ↑/↓ 区分 send/receive.
                     之前是统一通用箭头 svg, 看不出资产 (用户反馈: '上箭头要 BTC 的 logo'). -->
                <template v-if="tx.assetSymbol === 'BTC' || tx.assetSymbol?.endsWith(':DEMO')">
                  <img src="/icon.svg" alt="BTC" class="tx-asset-logo" />
                  <span class="tx-dir-badge" :class="tx.type">
                    <svg v-if="tx.type === 'send'" viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>
                    <svg v-else-if="tx.type === 'receive'" viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M19 12l-7 7-7-7"/></svg>
                  </span>
                </template>
                <svg v-else-if="tx.type === 'send'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>
                <svg v-else-if="tx.type === 'receive'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M19 12l-7 7-7-7"/></svg>
                <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
              </div>
              <div class="tx-mid">
                <div class="tx-title">{{ tx.title }}</div>
                <div class="tx-time">{{ tx.time }}</div>
              </div>
              <div class="tx-right">
                <div class="tx-amt" :class="tx.type === 'receive' ? 'up' : 'down'">
                  {{ tx.type === 'receive' ? '+' : '-' }}{{ tx.amount }} {{ (tx.assetSymbol && tx.assetSymbol.includes(':') ? tx.assetSymbol.split(':').pop() : tx.assetSymbol) || activeChain.symbol }}
                </div>
                <div class="tx-status" :class="tx.status">{{ tx.statusText }}</div>
              </div>
            </div>
          </template>

          <!-- (统一 EmptyState) -->
          <EmptyState
            v-if="filteredTxHistory.length === 0"
            preset="list"
            :title="t('btc_wallet.empty_tx_title')"
            :desc="txFilter === 'all' ? t('btc_wallet.empty_tx_desc') : t('btc_wallet.empty_tx_filtered')"
          />
        </div>

        </div><!-- /tab-swipe-area -->

      </div>
    </div>
    </PullToRefresh>

    <!-- 链切换底部 sheet -->
    <ChainSwitchSheet :open="showChainSheet" @close="showChainSheet = false" />

    <!-- 二维码弹层 (真实 QR) -->
    <div v-if="showQR" class="qr-modal" @click="showQR = false">
      <div class="qr-card" @click.stop>
        <div class="qr-title">{{ t('btc_wallet.qr_title', { symbol: activeChain.symbol }) }}</div>
        <div class="qr-box">
          <canvas ref="qrCanvas" class="qr-canvas"></canvas>
        </div>
        <div class="qr-addr">{{ fullAddr }}</div>
        <button class="qr-copy" @click="copyAddress">{{ t('btc_wallet.qr_copy') }}</button>
        <button class="qr-close" @click="showQR = false">{{ t('btc_wallet.qr_close') }}</button>
      </div>
    </div>

    <!-- 铭文操作 Sheet -->
    <div v-if="showInsSheet" class="sheet-overlay" @click="showInsSheet = false">
      <div class="ins-sheet" @click.stop>
        <div class="ins-sheet-bar"></div>
        <div class="ins-sheet-header">
          <div class="ins-sheet-thumb" :style="{ background: selectedInsItem?.color }">
            <LazyImage v-if="selectedInsItem?.contentUrl" :src="selectedInsItem.contentUrl" class="ins-img" :alt="selectedInsItem?.name ?? ''" aspect="1/1" rounded="0" />
          </div>
          <div class="ins-sheet-info">
            <div class="ins-sheet-name">{{ selectedInsItem?.name }}</div>
            <div class="ins-sheet-amt">{{ selectedInsItem?.amount }} {{ selectedInsItem?.name }}</div>
          </div>
        </div>
        <div class="ins-sheet-actions">
          <button class="ins-sheet-btn" @click="haptic.tap(); showInsSheet = false; router.push({ path: '/send/brc20', query: { ticker: selectedInsItem?.name } })">
            <svg class="ins-sheet-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>
            <span>{{ t('btc_wallet.token_send') }}</span>
          </button>
          <button class="ins-sheet-btn ins-sheet-btn-primary" @click="haptic.tap(); showInsSheet = false; router.push({ path: '/inscription/list', query: { ticker: selectedInsItem?.name } })">
            <svg class="ins-sheet-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
            <span>{{ t('btc_wallet.token_list_sell') }}</span>
          </button>
          <button class="ins-sheet-btn" @click="haptic.tap(); showInsSheet = false; selectedInsItem?.id && router.push(`/inscription/single/${selectedInsItem.id}`)">
            <svg class="ins-sheet-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
            <span>{{ t('btc_wallet.token_detail') }}</span>
          </button>
        </div>
      </div>
    <!-- 钱包快速切换 Sheet (通用风格) -->
    <transition name="fade">
      <div v-if="showWalletSwitcher" class="ws-overlay" @click="showWalletSwitcher = false">
        <div class="ws-sheet" @click.stop>
          <div class="ws-bar"></div>
          <div class="ws-title">{{ t('btc_wallet.ws_title') }}</div>
          <div class="ws-list">
            <div class="ws-item active">
              <div class="ws-avatar" :style="{ background: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)' }">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              </div>
              <div class="ws-info">
                <div class="ws-name">{{ walletStore.walletName || t('btc_wallet.ws_default_name') }}</div>
                <div class="ws-addr">{{ shortAddr }}</div>
              </div>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="var(--green)" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
          </div>
          <div class="ws-actions">
            <button class="ws-btn" @click="showWalletSwitcher = false; router.push('/wallet/import')">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
              {{ t('btc_wallet.ws_import') }}
            </button>
            <button class="ws-btn" @click="showWalletSwitcher = false; router.push('/wallet/create')">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>
              {{ t('btc_wallet.ws_create') }}
            </button>
            <button class="ws-btn" @click="showWalletSwitcher = false; router.push('/wallet/management')">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
              {{ t('btc_wallet.ws_manage') }}
            </button>
          </div>
        </div>
      </div>
    </transition>

    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onActivated, onUnmounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import PullToRefresh from '@/components/PullToRefresh.vue'
import LazyImage from '@/components/LazyImage.vue'
import ChainSwitchSheet from '@/components/ChainSwitchSheet.vue'
import { useWalletStore } from '@/stores/useWalletStore'
import { useChainStore } from '@/stores/useChainStore'
import type { ChainConfig } from '@/config/chains'
import { usePriceStore } from '@/stores/usePriceStore'
import { useFiat } from '@/utils/useFiat'
import { displayTicker } from '@/utils/displayTicker'
import { api, isBackendEnabled, isIndexerEnabled } from '@/api/backend'
import type { BackendBalance, BackendTransfer } from '@/api/backend'
import { haptic } from '@/utils/haptic'
import { gotoDex, gotoWallet } from '@/utils/navigation'
import { toast } from '@/stores/useToastStore'
import QRCode from 'qrcode'
import * as nodeApi from '@/services/nodeApi'
import { fetchFeeRates } from '@/services/feeRatesService'
import { useEvmStore } from '@/stores/useEvmStore'
import { useSolStore } from '@/stores/useSolStore'
import { useTronStore } from '@/stores/useTronStore'
import { useTonStore } from '@/stores/useTonStore'
import { useCosmosStore } from '@/stores/useCosmosStore'
import { useUtxoStore } from '@/stores/useUtxoStore'
import { useChannelStore } from '@/stores/useChannelStore'
// L2 模型: DEMO 链是和 BTC 主网"同地址、独立 UTXO"的独立链 (=l2).
// 钱包查询 DEMO 链资产必须走 DEMO 链自己的 indexer (`/api/dex-l2`), **不能**
// 复用 channelStore (那是 DEX 撮合层 / off-chain 通道, 与链账本无关).
// chainAssetsStore + useDexChainAssets() hook 已在 DexWalletPage.vue 上线验证,
// 这里在统一钱包页 (chain.id='dex-l2') 也启用, 与 L2 钱包 L2 API 一致.
import { useDexChainAssetsStore } from '@/stores/useDexChainAssetsStore'
import { useDexChainAssets } from '@/composables/useDexChainAssets'
import { useDexL2AvailableLocked } from '@/composables/useDexL2AvailableLocked'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import { useInscriptionFloorStore } from '@/stores/useInscriptionFloorStore'
import { usePendingTxs } from '@/composables/usePendingTxs'
import ChainLogo from '@/components/ChainLogo.vue'
import TokenIcon from '@/components/TokenIcon.vue'
import { listCustomTokensByChain, customTokensTick } from '@/services/customTokens'
import {
  isHidden as tmIsHidden,
  toggleHidden as tmToggleHidden,
  listPinned as tmListPinned,
  tokenMgmtTick,
} from '@/services/tokenMgmt'
import PendingTxBanner from '@/components/PendingTxBanner.vue'
import InscriptionContent from '@/components/InscriptionContent.vue'
import AddCustomTokenSheet from '@/components/AddCustomTokenSheet.vue'
import EmptyState from '@/components/EmptyState.vue'
import { evaluateBrc20Asset } from '@/utils/assetSafety'
import {
  listBlacklist as listSpamBlacklist,
  toggleBlacklist as toggleSpamBlacklist,
  shouldShowSpam,
  setShowSpam,
} from '@/services/spamFilter'
import { useT } from '@/i18n'
import { getGasPriceGwei } from '@/wallet/evm/evmService'

const { t } = useT()




const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()
const chainStore = useChainStore()
const priceStore = usePriceStore()
const evmStore = useEvmStore()
const solStore = useSolStore()
const tronStore = useTronStore()
const tonStore = useTonStore()
const cosmosStore = useCosmosStore()
const utxoStore = useUtxoStore()
const channelStore = useChannelStore()
// === DEMO 链 (独立链) 资产 store + hook ===
// hook 内部 watch walletStore.account.address, 地址变 → 自动 reset + 拉
//   `/api/dex-l2` indexer (getAddressSummary). 与 DexWalletPage 共享同一个 store.
// 注: channelStore 仍保留供 交易所页 / 撮合页使用, 这里钱包视图不读它.
// 2026-06-05 修: 必须传 layer:'l2' — 默认 'l1' 会让 chainAssetsStore 装 L1 数据,
//   导致 DEMO(L2)余额读成 0。L2 资产查 /api/dex-l2。L1 Bitcoin 走 btcBalance/backendBalances,不碰本 store。
useDexChainAssets({ layer: 'l2' })
const chainAssetsStore = useDexChainAssetsStore()
// === DEMO 链主余额「可用 / 锁定」明细 (余额明细) ===
// 总额取 chainAssetsStore.totalSats (= summary Type '*'); 这里补可用/不可用拆分:
// 优先 wasm getAssetAmount_Demo, 失败兜底 indexer 锁定端点.
const dexL2Locked = useDexL2AvailableLocked(
  computed(() => walletStore.account?.address || ''),
  computed(() => Number(chainAssetsStore.totalSats) || 0),
)
const walletProfileStore = useWalletProfileStore()
const floorStore = useInscriptionFloorStore()
const { pendingCount } = usePendingTxs()

// BRC-20 / Runes / ORDX 法币估值: priceStore 优先 (CoinGecko 主流币),
// fallback 走 useInscriptionFloorStore (交易所 floor sats × BTC 价).
// 解决: 用户钱包里 DEMO/SATS/ORDI/RATS/MUBI/MAIBI/PAYW... 等 BRC-20 之前
// 永远 0 估值, 主网总额漏算 (~¥6.6w 缺口).
function tokenCny(symbol: string, amount: number): number {
  if (!symbol || !Number.isFinite(amount) || amount <= 0) return 0
  const direct = priceStore.bySymbol(symbol)
  if (direct && direct.cny > 0) return amount * direct.cny
  const floorSats = floorStore.getFloor(symbol)
  if (floorSats > 0) {
    const pBtc = priceStore.bySymbol('BTC')
    if (pBtc && pBtc.cny > 0) return amount * floorSats * pBtc.cny / 1e8
  }
  return 0
}

// 单价 (CNY): priceStore 优先, 否则 floor sats × BTC 价 / 1e8.
// 用于 tokenItem.price 显示. floor 价时返回估算单价 (与 tokenCny 同源).
function tokenPriceCny(symbol: string): number {
  if (!symbol) return 0
  const direct = priceStore.bySymbol(symbol)
  if (direct && direct.cny > 0) return direct.cny
  const floorSats = floorStore.getFloor(symbol)
  if (floorSats > 0) {
    const pBtc = priceStore.bySymbol('BTC')
    if (pBtc && pBtc.cny > 0) return floorSats * pBtc.cny / 1e8
  }
  return 0
}

// 当前链 (从 store 获取, 跟随用户选择)
const activeChain = computed(() => chainStore.activeChain)

// 监听链切换 (无论从 ChainSwitchSheet 还是 chain-card)
// 2026-05-13 用户反馈: '原生币种 在导入钱包一瞬间就要显示出来'.
// 之前切链强制 walletLoading=true 400ms 显 skeleton, 把 BTC native 行盖住,
// 用户感觉 'BTC 一会才显示'. tokens 是同步 computed, native 行第一帧就在,
// 不需要 skeleton 占位. 删 walletLoading 让 BTC/ETH/... 立即显示 (即使 0 余额).
watch(() => chainStore.activeChainId, (newId, oldId) => {
  if (newId !== oldId) {
    activeWalletTab.value = 'token'
    // DEMO: 同源 channelStore, 切到时主动加载一次通道/资产
    //   (与 交易所页 共享 store, 这里确保主网钱包端也能看到最新数据)
    if (newId === 'dex-l2') {
      channelStore.loadAll().catch(() => { /* 静默 */ })
    }
  }
})
// mount 时若 activeChainId 已经是 dex-l2, 也触发一次同源加载 (不走 watch 以免破坏 URL tab)
if (chainStore.activeChainId === 'dex-l2') {
  channelStore.loadAll().catch(() => { /* 静默 */ })
}

// 链切换 sheet 状态
const showChainSheet = ref(false)

// === 钱包数据 (真实: walletStore + priceStore) ===
// 根据当前链类型返回对应地址
const fullAddr = computed(() => {
  const chain = activeChain.value
  if (chain.kind === 'evm') return evmStore.address || ''
  if (chain.kind === 'sol') return solStore.address || ''
  if (chain.kind === 'tron') return tronStore.address || ''
  if (chain.kind === 'ton') return tonStore.address || ''
  if (chain.kind === 'cosmos') return cosmosStore.address || ''
  return walletStore.account?.address ?? ''
})
const shortAddr = computed(() => {
  const a = fullAddr.value
  if (!a || a.length < 12) return a || t('btc_wallet.no_address')
  return a.slice(0, 8) + '...' + a.slice(-6)
})

// P30: token kind badge 显示 — native 走 i18n, 其它原样输出 (BRC-20/ERC-20/SPL/...)
function kindLabel(kind: string): string {
  return kind === 'native' ? t('btc_wallet.kind_native') : kind
}

// 2026-05-13: 锁定 sats / plain sats — 来自 DEMO indexer /allutxos (镜像 BTC L1).
//   plain  = 可花 sats (普通 UTXO)
//   locked = 含铭文/稀有聪/BRC-20 的 UTXO sats (花了会丢资产, OKX/UniSat 都标 locked)
//   AssetDetailPage 已用同模型, 这里复用让主资产页 BTC 行也能见 (用户反馈: '钱包有比特币
//   金额, 为什么不显示, 锁定 sats 也没看到').
const plainSats = ref<number | null>(null)
const lockedSats = ref(0)

// BTC 余额 (satoshi → BTC)
// 优先用 plain + locked (DEMO indexer 真实 UTXO 累加), fallback walletStore.balance.
// 这样 plain 为 0 但锁定有 sats 的钱包 (例如 BRC-20 持有者) 也能见到真总额.
const btcBalance = computed(() => {
  if (plainSats.value !== null) {
    return (plainSats.value + lockedSats.value) / 1e8
  }
  const sats = walletStore.balance?.total ?? 0
  return sats / 1e8
})

// DEMO 链 BTC 余额 = 该地址在 DEMO 链上的"全部聪总计" (聪 → BTC).
// 数据源 = chainAssetsStore.totalSats, 由 useDexChainAssets hook 调
//   `/api/dex-l2/v3/address/summary/{addr}` 后取 Type==='*' 那条 (写入总额).
//
// 2026-06-05 修: 旧实现累加 channelStore.channels[].userBalanceSat (通道余额), 是
//   "L2 indexer 卡 height=0 看不到 mint 出来的 UTXO" 时代的兜底. 现在 L2 链已端到端
//   打通 (summary 返地址级余额), 通道余额已过时, 改回按地址 summary 计算。
const dexL2BtcBalance = computed(() => {
  return (Number(chainAssetsStore.totalSats) || 0) / 1e8
})

// 单条链法币估值 (CNY). 给 fiatTotal 跨链求和复用 + activeChain 单链显示用.
// 2026-05-13: 这里**只算 native + 该链协议持仓**, 不掺别的链的余额, 防双计.
// 顶部"总余额" = Σ chainFiatValue(c) for c in enabledChains (用户当前钱包所有启用链合计).
function chainFiatValue(chain: ChainConfig): number {
  let total = 0

  if (chain.id === 'bitcoin') {
    // L1 BTC + L1 BRC-20 (DEMO/SATS/...) 余额, 严格不进 channelStore L2.
    const pBTC = priceStore.bySymbol('BTC')
    if (pBTC) total += btcBalance.value * pBTC.cny
    for (const b of backendBalances.value) {
      // 2026-05-24 修: 过滤同义 BTC 虚假行
      const tlow1 = (b.asset || "").toLowerCase().trim()
      if (!b.asset || tlow1 === "btc" || tlow1 === "dex" || tlow1 === "sats") continue
      const amt = Number(b.amount) || 0
      // 2026-05-09 修: BRC-20 / Runes / ORDX 用 tokenCny — priceStore 没有时
      // 走 useInscriptionFloorStore (交易所 floor sats × BTC 价). 解决用户
      // 主网钱包 ~¥6.6w 缺口 (BRC-20 估值之前永远 0).
      total += tokenCny(b.asset, amt)
    }
    return total
  }

  if (chain.id === 'dex-l2') {
    // DEMO 链 BTC 法币估值: 用按地址 summary 的总聪数 (totalSats),
    // 不再用 channelStore 通道余额 (已过时, 见 dexL2BtcBalance 注释).
    const pBtc = priceStore.bySymbol('BTC')
    const plainSats = Number(chainAssetsStore.totalSats) || 0
    if (pBtc) total += (plainSats / 1e8) * pBtc.cny
    for (const a of chainAssetsStore.assetList) {
      if (!a.protocol || !a.ticker) continue
      const prec = Number(a.precision) || 0
      const amtRaw = Number(a.amount) || 0
      const amt = prec > 0 ? amtRaw / 10 ** prec : amtRaw
      if (amt <= 0) continue
      total += tokenCny(a.ticker, amt)
    }
    return total
  }

  if (chain.kind === 'evm') {
    const bal = parseFloat(evmStore.balances[chain.id] ?? '0') || 0
    const p = priceStore.bySymbol(chain.symbol)
    if (p) total += bal * p.cny
    return total
  }

  if (chain.kind === 'sol') {
    const solBal = parseFloat(solStore.balance) || 0
    const p = priceStore.bySymbol('SOL')
    if (p) total += solBal * p.cny
    return total
  }

  if (chain.kind === 'tron') {
    const trxBal = parseFloat(tronStore.balance) || 0
    const p = priceStore.bySymbol('TRX')
    if (p) total += trxBal * p.cny
    return total
  }

  if (chain.kind === 'ton') {
    const tonBal = parseFloat(tonStore.balance) || 0
    const p = priceStore.bySymbol('TON')
    if (p) total += tonBal * p.cny
    return total
  }

  if (chain.kind === 'cosmos') {
    const atomBal = parseFloat(cosmosStore.balance) || 0
    const p = priceStore.bySymbol('ATOM')
    if (p) total += atomBal * p.cny
    return total
  }

  return 0
}

// 顶部"总资产估值" — **仅当前选中链**的法币估值 (用户 2026-05-13 v3 反馈).
// 场景: 用户切到 DEMO 链看到 0.00001 BTC (~¥5.6), 顶部却顶着 ¥224.79 (全钱包跨链总和),
//       以为 L2 真存了 ¥224.79, 实际绝大部分在 Bitcoin 主网 L1. 显示语义错乱.
// 修复: 主页 顶部 = activeChain 单链; 跨钱包/跨链总和 = WalletSwitchPage (钱包管理页),
//       totalFiat = Σ wallets × Σ accounts.fiat — 那里才是真正的"全钱包总资产".
// 参考: 主流钱包 — 主页顶部只显当前网络.
const fiatTotal = computed(() => {
  try { return chainFiatValue(activeChain.value) } catch { return 0 }
})

const hideBalance = ref(false)
const feeRate = ref(0)
const walletLoading = ref(false)

// v3.2 跟随用户偏好货币 (从 EditProfilePage 偏好设置实时反射)
const fiat = useFiat()
const formattedFiatTotal = computed(() => fiat.fromCny(fiatTotal.value, { fractionDigits: 2 }))

// 当前链的原生余额显示
const activeChainBalanceDisplay = computed(() => {
  const chain = activeChain.value
  if (chain.id === 'bitcoin') return btcBalance.value.toFixed(8) + ' BTC'
  // DEMO: 同源 channelStore (与交易所 交易所页 共用 store)
  if (chain.id === 'dex-l2') return dexL2BtcBalance.value.toFixed(8) + ' BTC'
  if (chain.kind === 'evm') {
    const bal = parseFloat(evmStore.balances[chain.id] ?? '0') || 0
    return bal.toFixed(6) + ' ' + chain.symbol
  }
  if (chain.kind === 'sol') return (parseFloat(solStore.balance) || 0).toFixed(4) + ' SOL'
  if (chain.kind === 'tron') return (parseFloat(tronStore.balance) || 0).toFixed(2) + ' TRX'
  if (chain.kind === 'ton') return (parseFloat(tonStore.balance) || 0).toFixed(4) + ' TON'
  if (chain.kind === 'cosmos') return (parseFloat(cosmosStore.balance) || 0).toFixed(4) + ' ' + chain.symbol
  return '0 ' + chain.symbol
})

// 24h 盈亏
const pnl24h = computed(() => {
  const p = priceStore.bySymbol('BTC')
  if (!p || !p.change24h) return { value: 0, pct: 0 }
  const prevPrice = p.cny / (1 + p.change24h / 100)
  const diff = (p.cny - prevPrice) * btcBalance.value
  return { value: diff, pct: p.change24h }
})

// 迷你折线图 (7日 sparkline) — 接 priceStore.fetchPriceHistory7d (CoinGecko market_chart, 168 个 1H 点).
// 切链时按 activeChain.symbol 拉一次, 5min TTL 缓在 store. 失败 / 链不在 TRACKED_COINS → 空数组,
// 模板 polyline 路径为空字符串自动隐藏.
const sparkW = 200
const sparkH = 40
const sparkPoints = ref<number[]>([])
async function refreshSparkline() {
  const sym = activeChain.value.symbol || activeChain.value.id
  if (!sym) { sparkPoints.value = []; return }
  try {
    sparkPoints.value = await priceStore.fetchPriceHistory7d(sym)
  } catch {
    sparkPoints.value = []
  }
}
watch(
  () => activeChain.value.symbol,
  () => { refreshSparkline() },
  { immediate: true },
)
const sparkData = computed<number[]>(() => sparkPoints.value)
const sparkLine = computed(() => {
  const pts = sparkData.value
  if (pts.length < 2) return ''
  const min = Math.min(...pts)
  const max = Math.max(...pts)
  const range = max - min || 1
  return pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * sparkW
    const y = sparkH - ((v - min) / range) * (sparkH - 4) - 2
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
})
const sparkArea = computed(() => {
  const pts = sparkData.value
  if (pts.length < 2) return ''
  const min = Math.min(...pts)
  const max = Math.max(...pts)
  const range = max - min || 1
  const coords = pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * sparkW
    const y = sparkH - ((v - min) / range) * (sparkH - 4) - 2
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  return `M0,${sparkH} L${coords.join(' L')} L${sparkW},${sparkH} Z`
})

// (2026-05-09) Tab 内容区左右滑动切换已删除:
// 1) 与代币行 swipe-to-delete 冲突 (touchend 冒泡互相触发)
// 2) 用户反馈经常误触跳页
// 切 tab 仅保留上方 .wtabs 点击.

// 手续费显示 (链感知)
// - UTXO/BTC: 用 mempool.space feeRate (sat/vB)
// - EVM:  调 evmService.getGasPriceGwei() 拉真 eth_gasPrice (Gwei), 自动按 chainId 切换 RPC.
//   切链 / 30s 轮询自动刷新; 失败/无 RPC → 空字符串占位.
const evmGasGwei = ref('')
async function refreshEvmGasPrice() {
  const chain = activeChain.value
  if (chain.kind !== 'evm') {
    evmGasGwei.value = ''
    return
  }
  try {
    evmGasGwei.value = await getGasPriceGwei(chain.id)
  } catch {
    evmGasGwei.value = ''
  }
}
let _evmGasTimer: number | null = null
watch(
  () => activeChain.value.id,
  () => {
    refreshEvmGasPrice()
    if (_evmGasTimer) { clearInterval(_evmGasTimer); _evmGasTimer = null }
    if (activeChain.value.kind === 'evm') {
      // 30s 轮询: 当前页面可见时跟新 gas; 卸载在 onUnmounted 清.
      _evmGasTimer = window.setInterval(refreshEvmGasPrice, 30_000)
    }
  },
  { immediate: true },
)
onUnmounted(() => { if (_evmGasTimer) clearInterval(_evmGasTimer) })

const feeDisplay = computed(() => {
  const chain = activeChain.value
  if ((chain.kind === 'utxo' || chain.id === 'bitcoin') && feeRate.value > 0) {
    return t('btc_wallet.fee_recommend', { rate: feeRate.value })
  }
  if (chain.kind === 'evm' && evmGasGwei.value) {
    return `${evmGasGwei.value} Gwei`
  }
  return ''
})

// === Tabs ===
const walletTabs = computed(() => [
  { id: 'token',       label: t('btc_wallet.tab.token'), count: tokens.value.length },
  { id: 'inscription', label: t('btc_wallet.tab.inscription'), count: inscriptionList.value.length },
  { id: 'defi',        label: 'DeFi', count: 0 },
  { id: 'history',     label: t('btc_wallet.tab.history'), count: txHistory.value.length },
])
type WalletTabId = 'token' | 'inscription' | 'defi' | 'history'
const VALID_WALLET_TABS: WalletTabId[] = ['token', 'inscription', 'defi', 'history']

// 从 URL ?tab= 初始化 (刷新/分享链接保留状态)
const initialTab = (() => {
  const q = route.query.tab as string | undefined
  return q && VALID_WALLET_TABS.includes(q as WalletTabId) ? (q as WalletTabId) : 'token'
})()
const activeWalletTab = ref<WalletTabId>(initialTab)

// activeWalletTab 改变 → 同步 URL (用 replace 不污染 history)
watch(activeWalletTab, (newTab) => {
  const currentTab = route.query.tab
  if (currentTab !== newTab) {
    router.replace({ query: { ...route.query, tab: newTab === 'token' ? undefined : newTab } })
  }
})

// 浏览器前进/后退 → 同步回 activeWalletTab
watch(() => route.query.tab, (newTab) => {
  const tab = (newTab as string) || 'token'
  if (VALID_WALLET_TABS.includes(tab as WalletTabId) && tab !== activeWalletTab.value) {
    activeWalletTab.value = tab as WalletTabId
  }
})

// Tab 滑块
const tabRefs = ref<HTMLElement[]>([])
const tabSliderStyle = computed(() => {
  const idx = walletTabs.value.findIndex(t => t.id === activeWalletTab.value)
  const el = tabRefs.value[idx]
  if (!el) return { opacity: '0' }
  return {
    width: el.offsetWidth + 'px',
    transform: `translateX(${el.offsetLeft}px)`,
    opacity: '1',
  }
})

// === 代币搜索/筛选/排序 ===
const tokenSearch = ref('')
const hideSmallBalance = ref(false)
const tokenSort = ref<'value' | 'change' | 'name'>('value')
const insSearch = ref('')
const insViewMode = ref<'grid' | 'list'>('grid')

// 通知 & 安全
const unreadCount = ref(0)
const backupDismissed = ref(false)

// 代币长按菜单
const showTokenMenu = ref(false)
const tokenMenuTarget = ref<TokenItem | null>(null)
const tokenMenuPos = ref({ x: 0, y: 0 })
function onTokenLongPress(tk: TokenItem) {
  haptic.tap()
  tokenMenuTarget.value = tk
  showTokenMenu.value = true
}

// ──────────────────────────────────────────────────────────────────
// (2026-05-09 v4) swipe-to-delete: iOS 风格左滑显露删除按钮
// 用户需求: 不要右边常驻 - 按钮, 改单行左滑显示删除.
//   - swipedKey: 当前打开的行 key, 同一时间只一行
//   - swipingKey + swipingDx: 正在滑动中的行 + 实时位移
//   - 单链模式下当前链 native 不允许 swipe (避免列表变空)
// ──────────────────────────────────────────────────────────────────
const SWIPE_OPEN_DX = -80          // 打开后位移量 (= 删除按钮宽度)
const SWIPE_TRIGGER_DX = -40       // 触发"打开"的最小左滑距离
const SWIPE_DIR_THRESHOLD = 8      // 判定主导方向所需最小位移

const swipedKey = ref<string | null>(null)   // 锁定打开的行 key
const swipingKey = ref<string | null>(null)  // 正在滑动中的行 key
const swipingDx = ref(0)                     // 实时位移
const swipeStartX = ref(0)
const swipeStartY = ref(0)
const swipeDirLocked = ref<'h' | 'v' | null>(null)  // 一旦判定为竖滑就放弃, 避免页面滚动卡
// (2026-05-11 P3 fix) 水平手势后 300ms 内吞掉 click 事件, 避免 "滑了但未达阈值" 误触跳详情
const suppressClickUntil = ref(0)

function tkKey(tk: TokenItem): string {
  return tk.symbol + '-' + tk.network
}

function canSwipeHide(tk: TokenItem): boolean {
  // 与 v-if 删除按钮同款规则: 单链模式下当前链 native 不可删
  if (tk.kind !== 'native') return true
  return viewMode.value === 'all'
}

function onTokenTouchStart(e: TouchEvent, tk: TokenItem) {
  if (!canSwipeHide(tk)) return
  const t = e.touches[0]
  swipeStartX.value = t.clientX
  swipeStartY.value = t.clientY
  swipingKey.value = tkKey(tk)
  swipingDx.value = 0
  swipeDirLocked.value = null
}

function onTokenTouchMove(e: TouchEvent, tk: TokenItem) {
  if (swipingKey.value !== tkKey(tk)) return
  const t = e.touches[0]
  const dx = t.clientX - swipeStartX.value
  const dy = t.clientY - swipeStartY.value
  if (swipeDirLocked.value === null) {
    if (Math.abs(dx) > SWIPE_DIR_THRESHOLD || Math.abs(dy) > SWIPE_DIR_THRESHOLD) {
      swipeDirLocked.value = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'
    }
  }
  if (swipeDirLocked.value !== 'h') {
    swipingKey.value = null  // 竖滑: 放弃 swipe
    return
  }
  // 限制位移区间: 已打开行可继续向左滑直到极限, 也允许向右关闭
  const baseDx = swipedKey.value === tkKey(tk) ? SWIPE_OPEN_DX : 0
  swipingDx.value = Math.min(0, Math.max(SWIPE_OPEN_DX * 1.2, baseDx + dx))
}

function onTokenTouchEnd(_e: TouchEvent, tk: TokenItem) {
  // (2026-05-11 P3 fix) 所有出口都要 reset, 同时只要发生过 水平手势 就吐 click 300ms
  const wasHorizontalSwipe = swipeDirLocked.value === 'h' && Math.abs(swipingDx.value) >= SWIPE_DIR_THRESHOLD
  if (wasHorizontalSwipe) {
    suppressClickUntil.value = Date.now() + 300
  }
  if (swipingKey.value !== tkKey(tk)) {
    swipingKey.value = null
    swipingDx.value = 0
    swipeDirLocked.value = null
    return
  }
  const dx = swipingDx.value
  if (dx <= SWIPE_TRIGGER_DX) {
    // 锁定打开 (其它行自动关闭, 因为 swipedKey 单值)
    swipedKey.value = tkKey(tk)
  } else {
    // 没达到阈值: 关闭当前行 (如果是从打开状态滑回也算)
    if (swipedKey.value === tkKey(tk)) swipedKey.value = null
  }
  swipingKey.value = null
  swipingDx.value = 0
  swipeDirLocked.value = null
}

function tokenSwipeOffset(tk: TokenItem): number {
  const k = tkKey(tk)
  if (swipingKey.value === k) return swipingDx.value
  if (swipedKey.value === k) return SWIPE_OPEN_DX
  return 0
}

// 拦截 click: 当前行 swiped 打开时, click 改为关闭 (而不是 onTokenClick 进详情)
function onTokenItemClick(tk: TokenItem) {
  // (2026-05-11 P3 fix) 刚发生过水平手势 → 本次 click 是 touchend 后的误触, 吞掉
  if (Date.now() < suppressClickUntil.value) {
    suppressClickUntil.value = 0
    return
  }
  if (swipedKey.value === tkKey(tk)) {
    swipedKey.value = null
    return
  }
  if (swipedKey.value && swipedKey.value !== tkKey(tk)) {
    // 别的行打开着, 点了别处先关闭
    swipedKey.value = null
    return
  }
  onTokenClick(tk)
}

// swipe 显露的删除按钮被点 → 隐藏 token + 关闭 swipe
function onSwipeHideToken(tk: TokenItem) {
  swipedKey.value = null
  onHideToken(tk)
}

// (2026-05-09 v3) 主网资产页代币行 − 删除按钮:
// 走全局 tokenMgmt service, 不依赖 profile, 没解锁钱包也能点.
// 整个函数包 try/catch, 确保 click handler 永远不抛 (避免 Vue 触发"运行时错误"overlay).
function onHideToken(tk: TokenItem) {
  try {
    haptic.tap()
  } catch (e) { console.warn('[onHideToken] haptic.tap failed:', e) }

  if (!tk || typeof tk.symbol !== 'string' || !tk.symbol) {
    console.warn('[onHideToken] invalid tk:', tk)
    return
  }

  try {
    tmToggleHidden(tk.symbol)
  } catch (e) {
    console.error('[onHideToken] tmToggleHidden failed for', tk.symbol, e)
    return
  }

  // 入近期移除队列, 方便后续恢复
  try {
    const raw = localStorage.getItem('dex_recently_removed_v1')
    const list = raw ? JSON.parse(raw) as Array<{ symbol: string; scope: string; ts: number }> : []
    const scope = activeChain.value?.id || 'all'
    const filtered = list.filter(x => !(x.symbol === tk.symbol && x.scope === scope))
    filtered.unshift({ symbol: tk.symbol, scope, ts: Date.now() })
    localStorage.setItem('dex_recently_removed_v1', JSON.stringify(filtered.slice(0, 30)))
  } catch (e) { console.warn('[onHideToken] recentlyRemoved persist failed:', e) }

  try {
    toast(t('tokenManage.removed') || `已移除 ${tk.symbol}`)
  } catch (e) { console.warn('[onHideToken] toast failed:', e) }
}

const filteredTokens = computed(() => {
  let list = tokens.value
  const q = tokenSearch.value.trim().toUpperCase()
  if (q) {
    list = list.filter(t => t.symbol.toUpperCase().includes(q))
  }
  if (hideSmallBalance.value) {
    list = list.filter(t => t.fiatNum > 1)
  }
  // 排序
  const sorted = [...list]
  if (tokenSort.value === 'value') {
    sorted.sort((a, b) => b.fiatNum - a.fiatNum)
  } else if (tokenSort.value === 'change') {
    sorted.sort((a, b) => b.change24h - a.change24h)
  } else {
    sorted.sort((a, b) => a.symbol.localeCompare(b.symbol))
  }
  return sorted
})

// 用户开关: 是否隐藏可疑铭文 (默认开). 仅 dust attack 直接隐藏, fake/spam 显示但加角标
const hideSuspiciousInscriptions = ref(true)

// === Spam ticker 黑名单 (用户主动隐藏) ===
// 注: import 已移到顶部
/** 当前黑名单 ticker (大写) — 响应式 (操作后调 refreshSpam 刷新) */
const spamSet = ref<Set<string>>(new Set(listSpamBlacklist()))
/** 是否显示黑名单 ticker (用户切换 toggle) */
const showSpamTickers = ref(shouldShowSpam())

/** 切换某 ticker 黑名单 (UI 调用) */
function onToggleSpamTicker(ticker: string) {
  toggleSpamBlacklist(ticker)
  spamSet.value = new Set(listSpamBlacklist())
}

/** 切换"显示已隐藏 ticker" (UI 调用) */
function onToggleShowSpam() {
  showSpamTickers.value = !showSpamTickers.value
  setShowSpam(showSpamTickers.value)
}

// 暴露每条铭文的风险评估给模板用
const inscriptionRiskMap = ref<Record<string, ReturnType<typeof evaluateBrc20Asset>>>({})

function evalInscription(ins: InscriptionItem) {
  // 2026-05-15: 普通铭文 (非 BRC-20) 的 name 是 inscriptionId 前 6 位 (如 "31F551"),
  // 必然不在 BRC-20 白名单 → detectFakeTicker 返 'unknown' → 被误标 spam.
  // 只对 BRC-20 transferable 才跑 ticker 安全检测.
  if (!ins.isBrc20) {
    // 仅做 dust 检测, 跳过 ticker 白名单
    if (ins.value !== undefined && ins.value < 546) {
      return { show: false, risk: 'dust' as const, reason: '' }
    }
    return { show: true, risk: 'safe' as const }
  }
  return evaluateBrc20Asset({
    ticker: ins.name,
    amount: ins.amount,
    inscriptionValue: ins.value,
    hideSmall: false,
  })
}

const filteredInscriptions = computed(() => {
  const q = insSearch.value.trim().toLowerCase()
  let list = inscriptionList.value
  if (q) list = list.filter(i => i.name.toLowerCase().includes(q))

  // spam 黑名单过滤 (用户手动隐藏的 ticker, 除非 showSpam 开启)
  if (!showSpamTickers.value) {
    list = list.filter(i => !spamSet.value.has((i.name ?? '').toUpperCase()))
  }

  // 计算每条 risk + 应用 hide 决策
  const next: Record<string, ReturnType<typeof evaluateBrc20Asset>> = {}
  const result: typeof list = []
  for (const ins of list) {
    const decision = evalInscription(ins)
    next[ins.id] = decision
    // dust 一律隐藏 (不可信资产)
    if (!decision.show) continue
    // 用户开"隐藏可疑": fake/spam 也隐藏
    if (hideSuspiciousInscriptions.value && (decision.risk === 'fake' || decision.risk === 'spam')) {
      continue
    }
    result.push(ins)
  }
  inscriptionRiskMap.value = next
  return result
})

function getInsRisk(id: string): ReturnType<typeof evaluateBrc20Asset> | undefined {
  return inscriptionRiskMap.value[id]
}

// 通用风格: 按 Ticker 分组
interface InsGroup {
  ticker: string
  color: string
  totalAmount: string
  items: InscriptionItem[]
}
const expandedGroups = ref<string[]>([])
function toggleInsGroup(ticker: string) {
  const idx = expandedGroups.value.indexOf(ticker)
  if (idx >= 0) expandedGroups.value.splice(idx, 1)
  else expandedGroups.value.push(ticker)
}
const insGroups = computed<InsGroup[]>(() => {
  const map = new Map<string, InscriptionItem[]>()
  for (const ins of filteredInscriptions.value) {
    const key = ins.name.toUpperCase()
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(ins)
  }
  return Array.from(map.entries()).map(([ticker, items]) => {
    const total = items.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0)
    return {
      // ticker (key) 是 toUpperCase 后归一化的, 显示层用 displayTicker 还原 DEMO 大小写
      ticker: displayTicker(ticker),
      color: items[0]?.color ?? 'linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%)',
      totalAmount: total > 0 ? total.toLocaleString() : '-',
      items,
    }
  })
})

// === 铭文地板价 + 持仓估值 ===
// reactive: 索引器异步返回时 UI 自动重渲染.
//
// 修 (假数据): 老版本硬编码 ORDI=28000 / SATS=380 / RATS=220 / PIZZA=880 / DEMO=1500 sats
// 作 mock fallback. 这导致索引器没拉到时, 铭文估值用假地板价 × 真持仓累加,
// 总资产被虚高 (用户测试看到的 "36.7 万 假余额" 主要是这条).
//
// 现改: 初始空 {}, 仅依赖 loadInsFloors() 接 brc20MarketStat 拉地板价.
// 索引器没接通时, 铭文估值 = 0, 用户看到真实空状态 (UI 已支持空态展示).
const insFloors = ref<Record<string, number>>({})
// 24h 涨跌率 (-1 ~ 1, 来源 brc20MarketStat.change_24h)
const insChanges24h = ref<Record<string, number>>({})

async function loadInsFloors() {
  if (!isIndexerEnabled()) return
  // 拿当前用户持有的 ticker 列表, 逐一查市场地板价
  const tickers = new Set(filteredInscriptions.value.map(i => i.name.toUpperCase()))
  if (tickers.size === 0) return
  // 并发查询所有 ticker 的 market stat
  const results = await Promise.allSettled(
    Array.from(tickers).map(t => api.brc20MarketStat(t))
  )
  const nextFloor = { ...insFloors.value }
  const nextChange = { ...insChanges24h.value }
  for (const r of results) {
    if (r.status === 'fulfilled' && r.value?.floor_price_sats > 0) {
      const t = r.value.ticker.toUpperCase()
      nextFloor[t] = r.value.floor_price_sats
      if (typeof r.value.change_24h === 'number') {
        nextChange[t] = r.value.change_24h
      }
    }
  }
  insFloors.value = nextFloor
  insChanges24h.value = nextChange
}

/** 获取 24h 涨跌率 (返回如 "+12.3%" / "-3.45%" / "" 三种格式) */
function getInsChange24h(ticker: string): { text: string; cls: 'up' | 'down' | 'flat' } | null {
  const c = insChanges24h.value[ticker.toUpperCase()]
  if (c === undefined || c === null || isNaN(c)) return null
  const pct = c * 100
  if (Math.abs(pct) < 0.01) return { text: '0%', cls: 'flat' }
  return {
    text: (pct > 0 ? '+' : '') + pct.toFixed(2) + '%',
    cls: pct > 0 ? 'up' : 'down',
  }
}

// 当用户切到铭文 Tab 时, 触发真实地板价加载 (索引器可用时).
// 注: 不能用 { immediate: true } — 若 URL 进来就是 ?tab=inscription,
// 会在 setup 阶段同步调 loadInsFloors → filteredInscriptions → inscriptionList,
// 而 inscriptionList 声明在本文件更下方, 触发 TDZ (ReferenceError).
// 首次加载交给 onMounted 钩子, 此时所有 ref 已完成初始化.
watch(() => activeWalletTab.value, (tab) => {
  if (tab === 'inscription') loadInsFloors()
})

function getInsFloor(ticker: string): string {
  const sats = insFloors.value[ticker.toUpperCase()]
  return sats ? sats.toLocaleString() : ''
}
function getInsValue(group: { ticker: string; items: InscriptionItem[] }): string {
  const sats = insFloors.value[group.ticker.toUpperCase()]
  if (!sats) return ''
  const totalAmount = group.items.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0)
  if (totalAmount === 0) return ''
  // amount * floor = total sats; 转 BTC * priceStore
  const btc = (totalAmount * sats) / 1e8
  const p = priceStore.bySymbol('BTC')
  if (!p) return ''
  const cny = btc * p.cny
  if (cny < 0.01) return ''
  return cny.toLocaleString('en-US', { maximumFractionDigits: cny >= 100 ? 0 : 2 })
}

// === 代币颜色映射 ===
const TOKEN_COLORS: Record<string, string> = {
  BTC:   'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
  DEMO:  'linear-gradient(135deg,#22c1c3,#fdbb2d)',
  SATS:  'linear-gradient(135deg,#a18cd1,#fbc2eb)',
  ORDI:  'linear-gradient(135deg,#ff6e7f,#bfe9ff)',
  RATS:  'linear-gradient(135deg,#ee9ca7,#ffdde1)',
  PIZZA: 'linear-gradient(135deg,#fa709a,#fee140)',
}
function tokenColor(symbol: string): string {
  return TOKEN_COLORS[symbol] ?? 'linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%)'
}

// === 代币列表 (真实: BTC 原生 + 后端 BRC-20/Runes) ===
interface TokenItem {
  symbol: string
  network: string
  kind: string
  balance: string
  fiatValue: string
  fiatNum: number
  color: string
  change24h: number
  price: string
  /** DEMO 链 BTC 行专用: 「可用 / 锁定」明细 (单位 BTC). 仅该行带, 其它行 undefined. */
  l2Available?: number
  l2Locked?: number
}
const backendBalances = ref<BackendBalance[]>([])
// 2026-05-15: 防止切换钱包时旧请求的异步回调污染新钱包数据.
// 每次 fetchBackendData 调用递增, 异步回调 push 前校验 generation 是否一致.
let _fetchGen = 0

// Bug fix (2026-05-08): backendBalances 是页面本地 state, WalletTokenManagePage / 跨链
// 持仓聚合走的是 walletProfileStore.balanceCacheBrc20ByAccount. 之前没人 sync,
// 导致用户导入钱包后 BRC-20 资产 (DEMO/SATS/...) 在新版币种管理页看不到.
// 现监听 backendBalances 任何变化, 同步到 walletProfileStore (按 active profile + account).
watch(backendBalances, (next) => {
  const profileId = walletProfileStore.activeProfileId
  // 2026-05-15: 只在当前地址有效且非空时写入, 防止竞态/空 reset 覆盖正确缓存
  const addr = fullAddr.value
  if (profileId && addr) {
    const profile = walletProfileStore.profiles.find(p => p.id === profileId)
    const accountIndex = profile?.activeAccountIndex ?? 0
    walletProfileStore.setBrc20BalancesForAccount(profileId, accountIndex, next || [])
  }
  // 2026-05-09: backendBalances 一更新就预拉 BRC-20/Runes/ORDX 的交易所 floor 价,
  // 让 fiatTotal / 每行 fiatValue 能拿到合理估值 (priceStore 缺这些 ticker).
  try {
    const tickers = (next || [])
      .map(b => (b?.asset || '').trim())
      .filter(t => t && t !== 'BTC' && !priceStore.bySymbol(t))
    if (tickers.length > 0) {
      floorStore.prefetch(tickers)
    }
  } catch (_e) { /* 静默, 不影响 UI */ }
}, { deep: true })

// === ERC-20 / SPL 余额 (按链 / mint 缓存, 仅 > 0 才在 token list 显示) ===
interface TokenBalanceInfo { symbol: string; balance: string; decimals: number }
const erc20Balances = ref<Record<string, Record<string, TokenBalanceInfo>>>({})  // chainId → contract → info
const splBalances = ref<Record<string, TokenBalanceInfo>>({})                     // mint → info

// 主流 ERC-20 (按链), 钱包默认查这些 (用户持仓 > 0 才显示)
const COMMON_ERC20: Record<string, Array<{ contract: string; symbol: string; decimals: number }>> = {
  ethereum: [
    { contract: '0xdAC17F958D2ee523a2206206994597C13D831ec7', symbol: 'USDT', decimals: 6 },
    { contract: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', symbol: 'USDC', decimals: 6 },
    { contract: '0x6B175474E89094C44Da98b954EedeAC495271d0F', symbol: 'DAI', decimals: 18 },
    { contract: '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599', symbol: 'WBTC', decimals: 8 },
  ],
  bsc: [
    { contract: '0x55d398326f99059fF775485246999027B3197955', symbol: 'USDT', decimals: 18 },
    { contract: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', symbol: 'USDC', decimals: 18 },
    { contract: '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56', symbol: 'BUSD', decimals: 18 },
  ],
  polygon: [
    { contract: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', symbol: 'USDT', decimals: 6 },
    { contract: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', symbol: 'USDC', decimals: 6 },
  ],
  arbitrum: [
    { contract: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9', symbol: 'USDT', decimals: 6 },
    { contract: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', symbol: 'USDC', decimals: 6 },
  ],
  optimism: [
    { contract: '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58', symbol: 'USDT', decimals: 6 },
    { contract: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', symbol: 'USDC', decimals: 6 },
  ],
  base: [
    { contract: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', symbol: 'USDC', decimals: 6 },
  ],
  avalanche: [
    { contract: '0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7', symbol: 'USDT', decimals: 6 },
    { contract: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E', symbol: 'USDC', decimals: 6 },
  ],
}

// Solana 主流 SPL token
const COMMON_SPL: Array<{ mint: string; symbol: string; decimals: number }> = [
  { mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', symbol: 'USDC', decimals: 6 },
  { mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', symbol: 'USDT', decimals: 6 },
  { mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', symbol: 'JUP', decimals: 6 },
  { mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', symbol: 'BONK', decimals: 5 },
]

// TRON 主流 TRC-20 token
const COMMON_TRC20: Array<{ contract: string; symbol: string; decimals: number }> = [
  { contract: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', symbol: 'USDT', decimals: 6 },  // USDT-TRC20
  { contract: 'TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8', symbol: 'USDC', decimals: 6 },
]
const trc20Balances = ref<Record<string, TokenBalanceInfo>>({})

/** 合并 COMMON_ERC20 + 用户自定义代币 (localStorage) */
function getMergedErc20List(chainId: string): Array<{ contract: string; symbol: string; decimals: number }> {
  const base = COMMON_ERC20[chainId] ?? []
  let custom: any[] = []
  try {
    const stored = JSON.parse(localStorage.getItem('dex_custom_tokens_v1') ?? '{}')
    custom = (stored[chainId] ?? []).filter(Boolean)
  } catch { /* ignore */ }
  // 去重 (按合约地址 lowercase)
  const seen = new Set(base.map(t => t.contract.toLowerCase()))
  const merged = [...base]
  for (const c of custom) {
    if (c.contract && !seen.has(c.contract.toLowerCase())) {
      merged.push({ contract: c.contract, symbol: c.symbol, decimals: c.decimals })
      seen.add(c.contract.toLowerCase())
    }
  }
  return merged
}

async function loadErc20BalancesForChain(chainId: string) {
  const tokens = getMergedErc20List(chainId)
  if (tokens.length === 0) return
  const evmAddr = (await import('@/wallet/evm/evmService')).getAddress()
  if (!evmAddr) return
  const evmSvc = await import('@/wallet/evm/evmService')
  const next: Record<string, TokenBalanceInfo> = {}
  await Promise.allSettled(tokens.map(async t => {
    try {
      const raw = await evmSvc.getErc20Balance(chainId, t.contract, evmAddr)
      const human = (Number(BigInt(raw)) / (10 ** t.decimals)).toString()
      next[t.contract] = { symbol: t.symbol, balance: human, decimals: t.decimals }
    } catch {
      next[t.contract] = { symbol: t.symbol, balance: '0', decimals: t.decimals }
    }
  }))
  erc20Balances.value = { ...erc20Balances.value, [chainId]: next }
}

async function loadSplBalances() {
  const { call: solCall } = await import('@/wallet/sol/solProxy')
  const owner: string = await solCall('getAddress')
  if (!owner) return
  const { getSplTokenAccount } = await import('@/wallet/sol/solService')
  const next: Record<string, TokenBalanceInfo> = {}
  await Promise.allSettled(COMMON_SPL.map(async t => {
    try {
      const acc = await getSplTokenAccount(owner, t.mint)
      const balance = acc ? (Number(acc.amount) / (10 ** acc.decimals)).toString() : '0'
      next[t.mint] = { symbol: t.symbol, balance, decimals: t.decimals }
    } catch {
      next[t.mint] = { symbol: t.symbol, balance: '0', decimals: t.decimals }
    }
  }))
  splBalances.value = next
}

async function loadTrc20Balances() {
  const tronAddr = tronStore.address
  if (!tronAddr) return
  const { getTrc20Balance } = await import('@/wallet/tron/tronService')
  const next: Record<string, TokenBalanceInfo> = {}
  await Promise.allSettled(COMMON_TRC20.map(async t => {
    try {
      const raw = await getTrc20Balance(t.contract, tronAddr)
      const human = (Number(raw) / (10 ** t.decimals)).toString()
      next[t.contract] = { symbol: t.symbol, balance: human, decimals: t.decimals }
    } catch {
      next[t.contract] = { symbol: t.symbol, balance: '0', decimals: t.decimals }
    }
  }))
  trc20Balances.value = next
}

// === TON Jetton (用户实际持仓, 直接来自 tonapi.io) ===
interface JettonDisplay {
  jettonAddress: string
  symbol: string
  decimals: number
  balance: bigint
  usdValue?: number
}
const jettonList = ref<JettonDisplay[]>([])

async function loadJettons() {
  const tonAddr = tonStore.address
  if (!tonAddr) return
  const { getJettons } = await import('@/wallet/ton/tonService')
  try {
    const list = await getJettons(tonAddr)
    jettonList.value = list.map(j => ({
      jettonAddress: j.jettonAddress,
      symbol: j.symbol,
      decimals: j.decimals,
      balance: j.balance,
      usdValue: j.usdValue,
    }))
  } catch {
    jettonList.value = []
  }
}

// 切链时自动拉对应链的 token 余额 (后台并发, 不阻塞 UI)
watch(() => activeChain.value?.id, (chainId) => {
  if (!chainId) return
  if (chainId === 'solana') {
    loadSplBalances().catch(() => {})
  } else if (chainId === 'tron') {
    loadTrc20Balances().catch(() => {})
  } else if (chainId === 'ton') {
    loadJettons().catch(() => {})
  } else if (activeChain.value?.kind === 'evm') {
    loadErc20BalancesForChain(chainId).catch(() => {})
  }
}, { immediate: true })

function fmtPrice(cny: number | undefined): string {
  if (!cny) return '—'
  // v3.3 跟随全局货币; 保留分级精度 (大数 0 位, 中数 2 位, 小数 4 位有效数字)
  const sym = fiat.symbol.value
  const v = fiat.toFiatNumber(cny)
  if (v >= 10000) return sym + v.toLocaleString('en-US', { maximumFractionDigits: 0 })
  if (v >= 1) return sym + v.toFixed(2)
  return sym + v.toPrecision(4)
}

// DEMO 链「可用 / 锁定」小字用的 BTC 金额格式化: 最多 8 位小数, 去掉末尾多余 0.
// 例: 0.000105 → "0.000105", 0 → "0", 1.5 → "1.5". 单位 (BTC) 在模板里拼.
function fmtBtcAmt(btc: number | undefined): string {
  const n = Number(btc)
  if (!Number.isFinite(n) || n === 0) return '0'
  let s = n.toFixed(8)
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '')
  return s
}

// ─────────────────────────────────────────────────────────────────────
// applyTokenMgmt (2026-05-09 泛化):
//   把用户在币种管理页 (/wallet/token-manage) 操作的 隐藏 / 钉住 / 自定义合约
//   统一生效到**所有链**的 token 列表 (Bitcoin / EVM / SOL / TRON / TON / Cosmos / DEMO).
//
//   1) hiddenTokens — 用户点 "删除" 按钮 → 该 token 从列表过滤掉 (即使持仓 > 0)
//      · native (chain.symbol) 永不过滤 (BTC/ETH/SOL/TRX 等)
//   2) pinnedTokens — 用户点 "添加" 按钮 (主要 Bitcoin BRC-20 热门) → 0 余额也显示
//      · 目前 Bitcoin 限定 (其它链 +号 都走 /add 表单)
//   3) customTokens — 用户通过合约地址加 → 0 余额也显示 (按 chain 过滤)
//
// store API: useWalletProfileStore.isTokenHidden / pinnedTokens
// service:    listCustomTokensByChain(chain.id) + customTokensTick (reactive)
// ─────────────────────────────────────────────────────────────────────
function inferCustomKind(chain: ChainConfig, contract: string): string {
  if (chain.id === 'bitcoin') {
    if (contract.startsWith('rune:')) return 'Runes'
    if (contract.startsWith('ordx:')) return 'ORDX'
    return 'BRC-20'
  }
  if (chain.kind === 'evm') return 'ERC-20'
  if (chain.kind === 'sol') return 'SPL'
  if (chain.kind === 'tron') return 'TRC-20'
  if (chain.kind === 'ton') return 'Jetton'
  if (chain.kind === 'cosmos') return 'CW20'
  return 'Token'
}

function applyTokenMgmt(list: TokenItem[], chain: ChainConfig): TokenItem[] {
  // (2026-05-09 v2) subscribe customTokensTick + tokenMgmtTick → 任何写入后立即重算
  customTokensTick.value
  tokenMgmtTick.value

  const nativeSymU = (chain.symbol || '').toUpperCase()

  // 1) 过滤用户隐藏的 token
  //    (2026-05-09 v3) native 仅在单链模式下不可隐藏 (保证列表不变空);
  //    跨链聚合模式下 native 也尊重隐藏状态 (用户需求: 可删 ETH/SOL/TRX 等).
  const filtered = list.filter(t => {
    const symU = t.symbol.toUpperCase()
    if (symU === nativeSymU && t.kind === 'native') {
      if (viewMode.value !== 'all') return true
      return !tmIsHidden(t.symbol)
    }
    return !tmIsHidden(t.symbol)
  })

  const symInList = new Set(filtered.map(t => t.symbol.toUpperCase()))

  // 2) 兜底 pinnedTokens (目前主要 Bitcoin BRC-20 热门 + 按钮用; 其它链保留兼容)
  for (const sym of tmListPinned()) {
    const symU = sym.toUpperCase()
    if (symU === nativeSymU) continue
    if (symInList.has(symU)) continue
    if (tmIsHidden(sym)) continue
    // pinned 主要来自 Bitcoin 热门. 其它链在当前链展示 pinned 可能产生跨链歧义,
    // 故仅 Bitcoin 链展示 pinned 占位; 其它链等 customTokens 为主 + 后端实际余额.
    if (chain.id !== 'bitcoin') continue
    const pB = priceStore.bySymbol(sym)
    // BRC-20 ticker 显示规范 (例: localStorage 旧版 pinned 存为 'Dex', 显示仍要是 'DEMO')
    const displaySym = chain.id === 'bitcoin' ? displayTicker(sym) : sym
    filtered.push({
      symbol: displaySym,
      network: chain.name,
      kind: 'BRC-20',
      balance: '0',
      fiatValue: '—',
      fiatNum: 0,
      color: tokenColor(sym),
      change24h: pB?.change24h ?? 0,
      price: fmtPrice(pB?.cny),
    })
    symInList.add(symU)
  }

  // 3) 兜底 customTokens (用户在 /wallet/token-manage/add 输入合约加的, 0 余额也显示)
  const customs = listCustomTokensByChain(chain.id)
  for (const ct of customs) {
    const symU = ct.symbol.toUpperCase()
    if (symU === nativeSymU) continue
    if (symInList.has(symU)) continue
    if (tmIsHidden(ct.symbol)) continue
    const pB = priceStore.bySymbol(ct.symbol)
    // BRC-20 ticker 显示规范 (BTC 链上的自定义 token)
    const displaySym = chain.id === 'bitcoin' ? displayTicker(ct.symbol) : ct.symbol
    filtered.push({
      symbol: displaySym,
      network: chain.name,
      kind: inferCustomKind(chain, ct.contract),
      balance: '0',
      fiatValue: '—',
      fiatNum: 0,
      color: tokenColor(ct.symbol),
      change24h: pB?.change24h ?? 0,
      price: fmtPrice(pB?.cny),
    })
    symInList.add(symU)
  }

  // 2026-05-13 用户反馈: '生态里的币也不要显示. 只有原生币, 需要在自己添加,
  // 或者有此资产自己显示'. → 删除 PRESET 占位逻辑 (之前 bitcoin 链永远硬塞
  // DEMO/SATS/ORDI/RATS 0 余额行, 视为"核心资产"; 其他链单链模式塞 USDT/USDC...).
  // 现在 token list = native + 真实持仓 (backendBalances/erc20/spl/...) +
  //                   pinnedTokens (用户在币种管理主动添加) + customTokens (自定义合约).
  // 用户想看预设热门? 去 /wallet/token-manage 自己 + 添加 → 自动 pin → 0 余额也显示.
  return filtered
}

// (2026-05-09) tokens 拆为函数 tokensForChain(chain), 给跨链聚合视图复用.
// 跨链聚合 = 默认进入主网钱包页时, 不再单链显示, 而是合并所有 enabled chain
// 已添加 token (跟币种管理"已添加"列表完全一致).
function tokensForChain(chain: ChainConfig): TokenItem[] {
  const list: TokenItem[] = []

  // === Bitcoin 链 ===
  if (chain.id === 'bitcoin') {
    const pBtc = priceStore.bySymbol('BTC')
    const btcFiat = pBtc ? btcBalance.value * pBtc.cny : 0
    list.push({
      symbol: 'BTC',
      network: 'Bitcoin',
      kind: 'native',
      balance: btcBalance.value.toFixed(8),
      fiatValue: btcFiat.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      fiatNum: btcFiat,
      color: tokenColor('BTC'),
      change24h: pBtc?.change24h ?? 0,
      price: fmtPrice(pBtc?.cny),
    })
    for (const b of backendBalances.value) {
      // Guard (2026-05-08): 跳过 asset='' / 'BTC' / 0 余额条目
      //   - asset='' 之前来自 dex 自家 indexer placeholder (已删除 task 2)
      //   - 'BTC' 已在前面 native 行渲染过
      //   - 0 余额行不显示 (避免 BRC-20 = 0 行污染列表)
      // 2026-05-24 修: 严格过滤同义 BTC 虚假行
      const tlow = (b.asset || "").toLowerCase().trim()
      if (!b.asset || tlow === "btc" || tlow === "dex" || tlow === "sats") continue
      const amt = Number(b.amount) || 0
      if (amt <= 0) continue
      // 2026-05-09 修: BRC-20/Runes/ORDX 走 tokenCny / tokenPriceCny —
      // priceStore 优先, 没有则 fallback 到交易所 floor (sats) × BTC 价.
      const fiatNum = tokenCny(b.asset, amt)
      const unitPrice = tokenPriceCny(b.asset)
      const pB = priceStore.bySymbol(b.asset)
      list.push({
        symbol: displayTicker(b.asset),  // DEMO 大小写规范 (DEMO → DEMO)
        network: 'Bitcoin',
        kind: b.protocol || 'BRC-20',
        balance: amt.toLocaleString('en-US'),
        fiatValue: fiatNum > 0
          ? fiatNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          : '—',
        fiatNum,
        color: tokenColor(b.asset),
        change24h: pB?.change24h ?? floorStore.getChange24h(b.asset) ?? 0,
        price: fmtPrice(unitPrice > 0 ? unitPrice : undefined),
      })
    }
    // ★ Token 管理 (2026-05-09): 用户在币种管理页操作的隐藏/钉住生效到列表
    //   1) 过滤 hiddenTokens: 用户在币种管理页"删除"过的 BRC-20, 这里不再显示
    //   2) 兜底 pinnedTokens: 用户在币种管理页"添加"过的 BRC-20, 即使后端没拉到余额也显示一行 (0 余额占位)
    //      —— 这正是用户说的 "添加了主网首页是会显示币种, 删除了就不显示".
    return applyTokenMgmt(list, chain)
  }

  // === DEMO 链 (L2 模型: 独立 UTXO 链, 同地址) ===
  //
  // 三层架构:
  //   - 资产层 (BTC 主网, chain.id='bitcoin') ← 数据源
  //   - 账本层 (DEMO 链, chain.id='dex-l2') ← 数据源 (这里)
  //   - 应用层 (DEMO 撮合层) ← channelStore (DexWalletPage 撮合 tab, **非这里**)
  //
  // L2 钱包对照: 这里相当于 SatnetApi (演示网) 而不是 OrdxApi (BTC 主网).
  // 数据源 = chainAssetsStore (`/api/dex-l2` getAddressSummary), 用户在 DEMO 链上
  // 持有的 plain BTC + 协议资产 (BRC-20/Runes/Ord/L2).
  if (chain.id === 'dex-l2') {
    // ① BTC 行 = 该地址在 DEMO 链上的"全部聪总计" (聪 → BTC), 永远 push 一行.
    //    数据源 = chainAssetsStore.totalSats (按地址 summary 取 Type==='*' 那条).
    //    2026-06-05 修: 旧实现用 channelStore.channels[].userBalanceSat (通道余额, 只 500),
    //      是 L2 indexer 卡 height=0 看不到 UTXO 时代的兜底. L2 链已打通 (summary 返 示例余额),
    //      改回按地址 summary, 顺便去掉截图里那条重复脏行 "BTC[BTC] 500".
    const pBtc = priceStore.bySymbol('BTC')
    const plainSats = Number(chainAssetsStore.totalSats) || 0
    {
      const btc = plainSats / 1e8
      const fiatNum = pBtc ? btc * pBtc.cny : 0
      list.push({
        symbol: 'BTC',
        network: 'DEMO',
        kind: 'native',
        balance: btc.toFixed(8),
        fiatValue: fiatNum > 0
          ? fiatNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          : '—',
        fiatNum,
        color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
        change24h: pBtc?.change24h ?? 0,
        price: fmtPrice(pBtc?.cny),
        // 「可用 / 锁定」明细 (余额明细悬停三段), 单位 BTC.
        // 仅 DEMO 链 BTC 行带此字段, 模板据此显示一行小字 "可用 X · 锁定 Y".
        l2Available: (Number(dexL2Locked.available.value) || 0) / 1e8,
        l2Locked: (Number(dexL2Locked.locked.value) || 0) / 1e8,
      })
    }
    // ② 协议资产: BRC-20 / Runes / ORDX / Ordinals (各自一行, 走 displayTicker + tokenColor)
    // 2026-06-05 修: 数据源从 channelStore.assets 换成链上 chainAssetsStore 协议桶
    //   (brc20List / runesList / sdkList / ordList), 参照通用 L2 资产更新逻辑:
    //     setBrc20List(protocol==='brc20') / setRunesList(runes) / setL2List(ordx) / setOrdList(ord).
    //   旧实现读 channelStore.assets (DEX 撮合层通道内部资产), 跟纯聪 BTC 行同源的 layer bug:
    //   钱包视图应读 DEMO 链 indexer (/api/dex-l2) 链上真实资产, 不是 channel 内部余额.
    //   桶 item 字段 (见 useDexChainAssetsStore DexChainAssetItem): { ticker, protocol, amount, precision, ... }.
    //   金额按 precision 还原 (amtRaw / 10**precision), 与上方 chainFiatValue dex-l2 分支同一套.
    const protoKindLabel = (p: string): string => {
      // 协议标签规范化, 走与 Bitcoin 链一致的风格 (BRC-20 / Runes / ORDX / Ordinals).
      // 注: kind 既当行内 badge, 又透传给 <TokenIcon :kind>, 'BRC-20' 命中 UniSat CDN 兜底.
      switch ((p || '').toLowerCase().trim()) {
        case 'brc-20':
        case 'brc20': return 'BRC-20'
        case 'runes':
        case 'rune': return 'Runes'
        case 'ordx':
        case 'sdk': return 'ORDX'
        case 'ord':
        case 'ordinals': return 'Ordinals'
        default: return (p || '').toUpperCase()
      }
    }
    const protoBuckets = [
      ...chainAssetsStore.brc20List,
      ...chainAssetsStore.runesList,
      ...chainAssetsStore.sdkList,
      ...chainAssetsStore.ordList,
    ]
    for (const a of protoBuckets) {
      if (!a.ticker || !a.protocol) continue
      const ticker = String(a.ticker)
      // 已用 totalSats 单独显示 BTC 行, 跳过纯聪/BTC 防重复 "BTC[BTC]" 脏行.
      if (ticker.toUpperCase() === 'BTC') continue
      const prec = Number(a.precision) || 0
      const amtRaw = Number(a.amount) || 0
      const amt = prec > 0 ? amtRaw / 10 ** prec : amtRaw
      if (amt <= 0) continue
      const fiatNum = tokenCny(ticker, amt)
      const unitPrice = tokenPriceCny(ticker)
      const pT = priceStore.bySymbol(ticker)
      list.push({
        symbol: displayTicker(ticker),
        network: 'DEMO',
        kind: protoKindLabel(String(a.protocol)),
        balance: amt.toLocaleString('en-US'),
        fiatValue: fiatNum > 0
          ? fiatNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          : '—',
        fiatNum,
        color: tokenColor(ticker),
        change24h: pT?.change24h ?? floorStore.getChange24h(ticker) ?? 0,
        price: fmtPrice(unitPrice > 0 ? unitPrice : undefined),
      })
    }
    // ③ 稀有聪 (rare sats): 解析 summary Type==='e' 的 `${Ticker}（raresats）` 行.
    //   数据源 = chainAssetsStore.exoticList (getRareUtxos 副拉), item: { utxo, ticker, amount, rarity }.
    //   amount 是该 UTXO 的聪数 (rare sat 本身就 1 聪居多, 这里按原值显示, 不走 precision).
    for (const a of chainAssetsStore.exoticList) {
      const ticker = String(a.ticker || a.rarity || 'rare')
      const amt = Number(a.amount) || 0
      if (amt <= 0) continue
      list.push({
        symbol: displayTicker(ticker),
        network: 'DEMO',
        kind: '稀有聪',
        balance: amt.toLocaleString('en-US'),
        fiatValue: '—',
        fiatNum: 0,
        color: tokenColor(ticker),
        change24h: 0,
        price: '—',
      })
    }
    return applyTokenMgmt(list, chain)
  }

  // === EVM 链 (含 ERC-20 token 余额) ===
  if (chain.kind === 'evm') {
    const bal = evmStore.balances[chain.id] ?? '0'
    const balNum = parseFloat(bal) || 0
    const p = priceStore.bySymbol(chain.symbol)
    const fiat = p ? balNum * p.cny : 0
    list.push({
      symbol: chain.symbol,
      network: chain.name,
      kind: 'native',
      balance: balNum.toFixed(6),
      fiatValue: fiat.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      fiatNum: fiat,
      color: `linear-gradient(135deg, ${chain.color}, ${chain.color}88)`,
      change24h: p?.change24h ?? 0,
      price: fmtPrice(p?.cny),
    })
    // ERC-20: 用户持有 > 0 的 token 才显示
    const erc20s = erc20Balances.value[chain.id] || {}
    for (const [_contract, info] of Object.entries(erc20s)) {
      void _contract  // erc20Balances key 只是合约地址索引, 实际 push 用 info
      if (parseFloat(info.balance) <= 0) continue
      const pE = priceStore.bySymbol(info.symbol)
      const fiatE = pE ? parseFloat(info.balance) * pE.cny : 0
      list.push({
        symbol: info.symbol,
        network: chain.name,
        kind: 'ERC-20',
        balance: info.balance,
        fiatValue: fiatE.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        fiatNum: fiatE,
        color: tokenColor(info.symbol),
        change24h: pE?.change24h ?? 0,
        price: fmtPrice(pE?.cny),
      })
    }
    return applyTokenMgmt(list, chain)
  }

  // === Solana (含 SPL token 余额) ===
  if (chain.id === 'solana') {
    const balNum = parseFloat(solStore.balance) || 0
    const p = priceStore.bySymbol('SOL')
    const fiat = p ? balNum * p.cny : 0
    list.push({
      symbol: 'SOL',
      network: 'Solana',
      kind: 'native',
      balance: balNum.toFixed(4),
      fiatValue: fiat.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      fiatNum: fiat,
      color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
      change24h: p?.change24h ?? 0,
      price: fmtPrice(p?.cny),
    })
    // SPL: 用户持有 > 0 的才显示
    for (const [mint, info] of Object.entries(splBalances.value)) {
      if (parseFloat(info.balance) <= 0) continue
      const pS = priceStore.bySymbol(info.symbol)
      const fiatS = pS ? parseFloat(info.balance) * pS.cny : 0
      list.push({
        symbol: info.symbol,
        network: 'Solana',
        kind: 'SPL',
        balance: info.balance,
        fiatValue: fiatS.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        fiatNum: fiatS,
        color: tokenColor(info.symbol),
        change24h: pS?.change24h ?? 0,
        price: fmtPrice(pS?.cny),
      })
    }
    return applyTokenMgmt(list, chain)
  }

  // === TRON (含 TRC-20 token 余额) ===
  if (chain.id === 'tron') {
    const balNum = parseFloat(tronStore.balance) || 0
    const p = priceStore.bySymbol('TRX')
    const fiat = p ? balNum * p.cny : 0
    list.push({
      symbol: 'TRX',
      network: 'TRON',
      kind: 'native',
      balance: balNum.toFixed(2),
      fiatValue: fiat.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      fiatNum: fiat,
      color: 'linear-gradient(135deg, #F45B73 0%, #F45B73 100%)',
      change24h: p?.change24h ?? 0,
      price: fmtPrice(p?.cny),
    })
    // TRC-20: 用户持有 > 0 的 token 才显示 (USDT-TRC20 是大头)
    for (const [_contract, info] of Object.entries(trc20Balances.value)) {
      void _contract
      if (parseFloat(info.balance) <= 0) continue
      const pT = priceStore.bySymbol(info.symbol)
      const fiatT = pT ? parseFloat(info.balance) * pT.cny : 0
      list.push({
        symbol: info.symbol,
        network: 'TRON',
        kind: 'TRC-20',
        balance: info.balance,
        fiatValue: fiatT.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        fiatNum: fiatT,
        color: tokenColor(info.symbol),
        change24h: pT?.change24h ?? 0,
        price: fmtPrice(pT?.cny),
      })
    }
    return applyTokenMgmt(list, chain)
  }

  // === TON (含 Jetton 列表) ===
  if (chain.id === 'ton') {
    const balNum = parseFloat(tonStore.balance) || 0
    const p = priceStore.bySymbol('TON')
    const fiat = p ? balNum * p.cny : 0
    list.push({
      symbol: 'TON',
      network: 'TON',
      kind: 'native',
      balance: balNum.toFixed(4),
      fiatValue: fiat.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      fiatNum: fiat,
      color: 'linear-gradient(135deg, #707A8A, #707A8A)',
      change24h: p?.change24h ?? 0,
      price: fmtPrice(p?.cny),
    })
    // Jetton: 用户实际持有的全部 Jetton (来自 tonapi.io)
    for (const j of jettonList.value) {
      const human = (Number(j.balance) / (10 ** j.decimals)).toString()
      const pJ = priceStore.bySymbol(j.symbol)
      const fiatJ = pJ ? parseFloat(human) * pJ.cny : (j.usdValue ? j.usdValue * 7.2 : 0)
      list.push({
        symbol: j.symbol,
        network: 'TON',
        kind: 'Jetton',
        balance: human,
        fiatValue: fiatJ.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        fiatNum: fiatJ,
        color: tokenColor(j.symbol),
        change24h: pJ?.change24h ?? 0,
        price: fmtPrice(pJ?.cny),
      })
    }
    return applyTokenMgmt(list, chain)
  }

  // === Cosmos ===
  if (chain.kind === 'cosmos') {
    const balNum = parseFloat(cosmosStore.balance) || 0
    const p = priceStore.bySymbol(chain.symbol)
    const fiat = p ? balNum * p.cny : 0
    list.push({
      symbol: chain.symbol,
      network: chain.name,
      kind: 'native',
      balance: balNum.toFixed(4),
      fiatValue: fiat.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      fiatNum: fiat,
      color: `linear-gradient(135deg, ${chain.color}, ${chain.color}88)`,
      change24h: p?.change24h ?? 0,
      price: fmtPrice(p?.cny),
    })
    return applyTokenMgmt(list, chain)
  }

  // === DOGE / LTC (UTXO) ===
  if (chain.id === 'dogecoin' || chain.id === 'litecoin') {
    const cs = utxoStore.getChain(chain.id)
    const balNum = parseFloat(cs.balance) || 0
    const p = priceStore.bySymbol(chain.symbol)
    const fiat = p ? balNum * p.cny : 0
    list.push({
      symbol: chain.symbol,
      network: chain.name,
      kind: 'native',
      balance: balNum.toFixed(4),
      fiatValue: fiat.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      fiatNum: fiat,
      color: `linear-gradient(135deg, ${chain.color}, ${chain.color}88)`,
      change24h: p?.change24h ?? 0,
      price: fmtPrice(p?.cny),
    })
    return applyTokenMgmt(list, chain)
  }

  // 未知链 — 返回占位
  list.push({
    symbol: chain.symbol,
    network: chain.name,
    kind: 'native',
    balance: '0',
    fiatValue: '0.00',
    fiatNum: 0,
    color: 'linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%)',
    change24h: 0,
    price: '—',
  })
  return applyTokenMgmt(list, chain)
}

// (2026-05-09) 视图模式: 'all' = 跨链聚合 (默认, 通用风格"全部资产"), 'chain' = 单链
// 用户期望: 主网资产页显示币种管理已添加的所有币种, 不分链
// 2026-05-13 用户反馈: '单钱包地址只会显示单链资产. 上面的总余额才是聚合. 就是单钱包地址
//   在切不同链才显示资产'. → token list 默认 'chain' (单链), fiatTotal 改跨链合计.
const viewMode = ref<'all' | 'chain'>('chain')

const tokens = computed<TokenItem[]>(() => {
  // 2026-05-11 (用户反馈): DEMO 链是独立链账本 (L2 钱包模型), 切到 DEMO
  // 时绝不应混入主网 BTC 余额. 即使全局 viewMode='all' 跨链聚合, 只要当前选
  // 中链是 'dex-l2', 就强制走单链模式 — 只读 chainAssetsStore (/api/dex-l2
  // indexer 数据), 主网 BTC 不再串到 DEMO 钱包页. 与 L2 satnet 视图一致.
  if (activeChain.value?.id === 'dex-l2') {
    try {
      return tokensForChain(activeChain.value)
    } catch (err) {
      console.warn('[BtcWalletPage] tokensForChain (dex-l2 forced single) failed', err)
      return []
    }
  }
  if (viewMode.value === 'all') {
    // 跨链聚合: 遍历所有 enabled chain, 合并 token list, 去重 (symbol+network).
    // (2026-05-09 防御): 单条链 store 未初始化 / 报错时 try/catch, 不阻塞其它链 + 不让整页白屏.
    //   用户痛点: '老是刷新了点击主网打不开'.
    const allList: TokenItem[] = []
    const seen = new Set<string>()
    for (const c of chainStore.enabledChains) {
      let chainTokens: TokenItem[] = []
      try {
        chainTokens = tokensForChain(c)
      } catch (err) {
        console.warn('[BtcWalletPage] tokensForChain failed for', c.id, err)
        continue
      }
      for (const tk of chainTokens) {
        const k = (tk.symbol + '|' + tk.network).toUpperCase()
        if (seen.has(k)) continue
        seen.add(k)
        allList.push(tk)
      }
    }
    return allList
  }
  // 单链模式 (用户主动切到具体链)
  try {
    return tokensForChain(activeChain.value)
  } catch (err) {
    console.warn('[BtcWalletPage] tokensForChain (single) failed', err)
    return []
  }
})

// === 铭文 ===
interface InscriptionItem {
  id: string
  num: number
  name: string
  color: string
  contentUrl: string
  amount: string
  /** inscription 锁定的 sats (dust 检测用) */
  value?: number
  /** 是否来自 OPI BRC-20 transferable (区别于普通 ordinals) */
  isBrc20?: boolean
}
const inscriptionList = ref<InscriptionItem[]>([])

// === DApp 推荐 (静态, 不需要后端) ===
// P30: dapp 列表用 computed + i18n key, 切换语言时 tag 自动跟随
const dapps = computed(() => [
  { id: 'unisat',          name: 'Unisat',     symbol: 'U', tag: t('btc_wallet.dapp_tag.wallet'),    color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)', url: 'https://unisat.io' },
  { id: 'magiceden',       name: 'Magic Eden', symbol: 'M', tag: t('btc_wallet.dapp_tag.market'),    color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)', url: 'https://magiceden.io/ordinals' },
  { id: 'okx-marketplace', name: t('btc_wallet.dapp_okx_inscription'), symbol: 'O', tag: t('btc_wallet.dapp_tag.market'), color: 'linear-gradient(135deg,#000,#404040)', url: 'https://www.okx.com/web3/marketplace/ordinals' },
  { id: 'mempool',         name: 'Mempool',    symbol: 'M', tag: t('btc_wallet.dapp_tag.explorer'),  color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)', url: 'https://mempool.space' },
  { id: 'ordswap',         name: 'OrdSwap',    symbol: 'O', tag: 'BRC-20',                            color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)', url: 'https://ordswap.io' },
  { id: 'runelink',        name: 'RuneLink',   symbol: 'R', tag: 'Runes',                             color: 'linear-gradient(135deg,#fa709a,#fee140)', url: 'https://runelink.io' },
])

// === 交易历史 (真实: 后端 transfers) ===
interface TxItem {
  id: string
  type: 'send' | 'receive' | 'swap'
  title: string
  time: string
  amount: string
  status: 'confirmed' | 'pending' | 'failed'
  statusText: string
  /** 2026-05-13: backend transfer 对应的 L1 broadcast txid (若有). 给 onTxClick 跳 mempool 详情页用. */
  broadcastTxid?: string
  /** 2026-05-13: 资产代号大写 (BTC / ORDI / PIZZA / etc), 给图标渲染区分 BTC logo 用. */
  assetSymbol?: string
}
const txHistory = ref<TxItem[]>([])

function transferToTxItem(tx: BackendTransfer): TxItem {
  // 2026-05-13 文案 v2 (用户反馈: '入金/出金'太长): 简洁化为 '发送/接收 BTC'.
  // direction='in' = 用户从 L1 钱包 sendBitcoin 到通道 P2TR → 钱出去了 → '发送'
  // direction='out' = 后端 broadcast L1 tx 给用户 L1 地址 → 钱进来了 → '接收'
  const isDeposit = tx.direction === 'in'
  const direction: 'send' | 'receive' = isDeposit ? 'send' : 'receive'
  // 2026-05-13 后端有时返 lowercase 'btc', 显示需大写 (用户反馈: 'BTC 要大写').
  // 2026-05-18: 品牌名 normalize - DEMO (BRC-20 token) 最后字母 s 小写 (:
  //   "DEMO 最后一个字是小写"). 后端返 brc20:dex → 大写后是 BRC20:DEMO,这里
  //   把 ticker 部分还原成 DEMO 给 UI 展示用.
  const rawSymbol = (tx.asset || 'BTC').toUpperCase()
  const tickerPart = rawSymbol.includes(':') ? rawSymbol.split(':')[1] : rawSymbol
  const protocolPart = rawSymbol.includes(':') ? rawSymbol.split(':')[0] : ''
  const prettyTicker = tickerPart === 'DEMO' ? 'DEMO' : tickerPart
  const assetSymbol = protocolPart ? protocolPart + ':' + prettyTicker : prettyTicker
  const title = isDeposit
    ? t('btc_wallet.dir.send') + ' ' + assetSymbol
    : t('btc_wallet.dir.receive') + ' ' + assetSymbol

  // 2026-05-13 status 映射宽容: 入金时 L1 sendBitcoin 成功后 funding_address 已填.
  // (演示:充值到账后余额更新,不连真实后端) 在等待期, status 可能是
  // 'preparing' / 'pending' / 甚至偶发 'failed' (L1 tx 已 broadcast).
  // 只要有 funding_address 或 broadcast_txid, UI 都显示 "L1 锁仓确认中" 而不是 "失败",
  // 避免用户误以为交易被拒 (实际 L1 tx 仍在 mempool 等确认).
  //
  // 2026-05-13 v3 (用户反馈: '历史那里显示英文看不懂, 显示中文'):
  //   原 fallback `?? { status: 'pending', text: tx.status }` 会把后端的
  //   'awaiting_funding' / 'funding_signed' / 'opening' / 'active' 等 channel 状态
  //   原样英文返给 UI. 这里把 STP channel 全套状态都映射成中文 + 复用现有 i18n key.
  const hasL1 = Boolean(tx.funding_address || tx.broadcast_txid)
  const statusMap: Record<string, { status: TxItem['status']; text: string }> = {
    completed: { status: 'confirmed', text: t('btc_wallet.status.confirmed') },
    pending:   { status: 'pending',   text: hasL1 && isDeposit ? t('btc_wallet.status.l1_locking') : t('btc_wallet.status.processing') },
    preparing: { status: 'pending',   text: hasL1 && isDeposit ? t('btc_wallet.status.l1_locking') : t('btc_wallet.status.preparing') },
    failed:    { status: hasL1 ? 'pending' : 'failed', text: hasL1 && isDeposit ? t('btc_wallet.status.l1_locking') : t('btc_wallet.status.failed') },
    // STP channel 状态 (channels handler 返): awaiting → funding_signed → opening → active.
    awaiting_funding: { status: 'pending', text: t('btc_wallet.status.awaiting_funding') },
    funding_signed:   { status: 'pending', text: t('btc_wallet.status.funding_signed') },
    opening:          { status: 'pending', text: t('btc_wallet.status.opening') },
    active:           { status: 'confirmed', text: t('btc_wallet.status.active') },
    broadcasting:     { status: 'pending', text: t('btc_wallet.status.broadcasting') },
    signing:          { status: 'pending', text: t('btc_wallet.status.signing') },
  }
  // fallback: 走 t() 拿 'btc_wallet.status.<raw>' 兜底, i18n 拿不到再降到 processing.
  const fallbackKey = 'btc_wallet.status.' + tx.status
  const fallbackText = t(fallbackKey)
  const s = statusMap[tx.status] ?? {
    status: 'pending' as TxItem['status'],
    text: fallbackText && fallbackText !== fallbackKey ? fallbackText : t('btc_wallet.status.processing'),
  }
  return {
    // 2026-05-13: 优先用 broadcast_txid (L1 真 txid, 可跳 mempool 查) 代替 backend UUID.
    // 没 broadcast_txid (后端 demo path / L1 还没广播) 时 fallback uuid, 点击跳 /history.
    id: tx.broadcast_txid && /^[a-fA-F0-9]{64}$/.test(tx.broadcast_txid) ? tx.broadcast_txid : tx.id,
    type: direction,
    title,
    time: tx.created_at?.replace('T', ' ').slice(0, 16) || '',
    amount: tx.amount,
    status: s.status,
    statusText: s.text,
    broadcastTxid: tx.broadcast_txid,
    assetSymbol,
  }
}

// === 实时手续费 (canonical 5 层 fallback, 自动按 walletStore.network 走 mainnet/testnet) ===
// : 原 fetchFeeRate 硬编码 mempool.space mainnet /demo-api/fees/recommended,
//              testnet 用户会拿到 mainnet 费率 (要么超付, 要么配合 testnet 低内存池被节点
//              以 min-relay-fee 拒收). 改用 canonical feeRatesService, 内部已覆盖:
//              self-node (estimatesmartfee) → mempool.space/{net}/api → blockstream →
//              chain-median → floor. 4 档都可取, 此处仍只用 medium 保持现状.
async function fetchFeeRate() {
  try {
    const rates = await fetchFeeRates(walletStore.network)
    feeRate.value = rates.medium
  } catch { /* 静默 - canonical 自带 floor fallback, 几不会 throw */ }
}

// === 拉取后端数据 ===
async function fetchBackendData() {
  const addr = fullAddr.value
  console.warn('[fetchBackendData] addr =', addr, '| chain =', activeChain.value?.kind)
  if (!addr) return

  // 2026-05-15 CRITICAL bug fix: 切换钱包时旧异步请求的回调仍会 push 到 backendBalances,
  // 导致新钱包显示旧钱包的资产 (混乱) 或去重误判 (新钱包 BRC-20 不显示).
  // 方案: generation counter — 每次调用递增, 异步回调 push 前校验 gen 是否一致.
  const gen = ++_fetchGen

  // 2026-05-16: AbortController for canceling channel API fetch on stale data
  const abortCtl = new AbortController()

  // ─────────────────────────────────────────────────────────────────
  // backendBalances 必须在所有 task 跑前 reset 一次.
  // ─────────────────────────────────────────────────────────────────
  backendBalances.value = []
  inscriptionList.value = []
  txHistory.value = []

  // 并行拉取: 余额 + 转账历史 + 铭文
  const tasks: Promise<void>[] = []

  // 1) walletStore 余额 (链上 / 插件钱包)
  tasks.push(walletStore.getBalance().catch(() => {}))

  // 1b) DEMO indexer /allutxos — 累加 plain (可花) + locked (含铭文/稀有聪/BRC-20) sats.
  //     2026-05-13 用户反馈: '钱包有比特币金额, 为什么不显示, 锁定 sats 也没看到'.
  //     plain 为 0 的钱包 (例 BRC-20 持有者, sats 全锁在 inscription UTXO) 总额会
  //     正确显示, 同时 BTC 行副行加 '锁定 X BTC' 提示.
  tasks.push(
    nodeApi.getDexAllUtxos(addr).then(data => {
      if (gen !== _fetchGen) return
      if (!data) {
        // indexer 没返 → 保持 null, btcBalance 走 walletStore.balance fallback
        plainSats.value = null
        lockedSats.value = 0
        return
      }
      plainSats.value = data.plainutxos.reduce((s, u) => s + (Number(u.value) || 0), 0)
      lockedSats.value = data.otherutxos.reduce((s, u) => s + (Number(u.value) || 0), 0)
    }).catch(() => { /* 静默, fallback walletStore.balance */ })
  )

  // 2) 后端 dex 自家 indexer balance — 已废弃 (仅返 asset='' placeholder, 干扰真数据)
  //    BRC-20 / Runes / ORDX 由 5a (DEMO indexer summary) + 5b/5c (OPI) 直供.

  // 补 L1 BTC mainnet tx 历史 (Esplora API).
  // 反馈: "发送成功了没有显示详细的历史记录" — 之前只拉后端, L1 native send 看不到.
  // (演示:此处不连真实后端) 返回均为 esplora
  // 原样 tx 数组(顶层数组结构), 解析逻辑共用.
  tasks.push(
    (async () => {
      try {
        // [DEMO] 演示版不连任何真实后端接口/第三方索引器:
        //   去掉全部 fetch, txs 保持 null, 直接返回 (L1 历史保持空,
        //   不影响其它渲染).
        let txs: any[] | null = null
        if (txs === null) return
        if (!Array.isArray(txs)) return
        if (gen !== _fetchGen) return
        const l1Items: TxItem[] = txs.slice(0, 30).map((tx: any): TxItem => {
          // 真判 direction: 看自己 addr 真出现在 vin (=花) 真还是 vout (=收)
          const isSpending = (tx.vin || []).some((vin: any) => vin?.prevout?.scriptpubkey_address === addr)
          const sumOutTo = (tx.vout || [])
            .filter((v: any) => v.scriptpubkey_address === addr)
            .reduce((s: number, v: any) => s + (v.value || 0), 0)
          const sumOutOther = (tx.vout || [])
            .filter((v: any) => v.scriptpubkey_address && v.scriptpubkey_address !== addr)
            .reduce((s: number, v: any) => s + (v.value || 0), 0)
          const netSats = isSpending ? -sumOutOther : sumOutTo
          const btc = (Math.abs(netSats) / 1e8).toFixed(8)
          const ts = (tx.status?.block_time ? tx.status.block_time * 1000 : Date.now())
          return {
            id: tx.txid,
            type: isSpending ? 'send' : 'receive',
            title: isSpending ? (t('btc_wallet.dir.send') || '发送') + ' BTC' : (t('btc_wallet.dir.receive') || '接收') + ' BTC',
            time: new Date(ts).toISOString().replace('T', ' ').slice(0, 16),
            amount: (isSpending ? '-' : '+') + btc,
            currency: 'BTC',
            status: tx.status?.confirmed ? 'confirmed' : 'pending',
            statusText: tx.status?.confirmed ? (t('btc_wallet.status.confirmed') || '已确认') : (t('btc_wallet.status.pending') || '未确认'),
            statusClass: 'item-right',
            ts,
            txid: tx.txid,
          } as TxItem
        })
        // 真合并到全局 txItems (前置, 跟 backend transfers/orders 一起)
        txHistory.value = [...l1Items, ...txHistory.value].sort((a: any, b: any) => (b.ts || 0) - (a.ts || 0))
      } catch (e) {
        console.warn('[btc-wallet] L1 txs fetch failed (demo: no backend):', e)
      }
    })()
  )

  // 3) 转账历史 + 交易订单 (合并显示)
  if (isBackendEnabled()) {
    tasks.push(
      Promise.all([
        api.listTransfers(addr).catch(() => ({ transfers: [] })),
        api.listOrdersByAddress(addr, 'all', 50).catch(() => ({ orders: [] })),
      ]).then(([trResp, ordResp]) => {
        if (gen !== _fetchGen) return
        // 2026-05-18 修跨链污染: BtcWalletPage 是 BTC 主网钱包页, 历史 tab 应只显示
        // asset='BTC' 的 transfer; 不能把 BRC-20 / DEMO token transfer 混进来.
        // 原 bug: listTransfers(addr) 后端无差别返该地址所有 transfer (含 asset='BRC20:DEMO')
        // 直接 map 会让 BTC 主网历史里出现 "发送 BRC20:DEMO -1 BTC" 这种串味记录.
        // 对照通用组件n × asset 严格隔离, 每个子钱包页各自 filter.
        // 2026-05-18 v2: filter 放行 BTC 主网 + DEMO (BRC-20 协议 BTC 系生态 token)
        // :"DEMO 是 BTC 系生态"ã严格 通用风格 (chain × asset 隔离) 会让
        // 用户看不到他刚发出去的那笔 BRC20:DEMO,实际 DEMO 属于 BTC 主网钱包页归属.
        const trItems = ((trResp as any).transfers ?? [])
          .filter((t: any) => {
            if (!t.asset) return true
            const a = String(t.asset).toUpperCase()
            return a === 'BTC' || a.endsWith(':DEMO')
          })
          .map(transferToTxItem)
        const ordItems = ((ordResp as any).orders ?? []).map((o: any): TxItem => ({
          id: o.uuid ?? o.id,
          type: o.side === 'buy' ? 'receive' : 'send',
          title: `${o.side === 'buy' ? t('btc_wallet.dir.buy') : t('btc_wallet.dir.sell')} ${(o.pair ?? '').split(/[/-]/)[0] ?? ''}`,
          time: (o.created_at ?? '').replace('T', ' ').slice(0, 16),
          amount: String(o.filled ?? o.amount ?? 0),
          status: o.status === 'filled' ? 'confirmed' : o.status === 'cancelled' ? 'failed' : 'pending',
          statusText: o.status === 'filled' ? t('btc_wallet.status.filled') : o.status === 'cancelled' ? t('btc_wallet.status.cancelled') : t('btc_wallet.status.open'),
        }))
        txHistory.value = [...trItems, ...ordItems].sort((a, b) => {
          return (b.time || '').localeCompare(a.time || '')
        })
      }).catch(() => {})
    )
  }

  // 4) 铭文 (主源: DEMO indexer /nft/address 全量, 补充: OPI BRC-20 transferable)
  // ──────────────────────────────────────────────────────────────────
  // v3 (2026-05-08): 用户报告 "所有稀有聪/铭文都要显示, 不只热门几个, 像 OKX".
  // 之前只拉 OPI BRC-20 transferable, 原始铭文 / ordx / runes 铭文 / 稀有聪绑定
  // 铭文都看不到. 现改用数据源 /nft/address 拉**全部**铭文 (7000+ 条也 OK),
  // OPI transferable 作补充提供 BRC-20 ticker + amount 元数据 (inscriptionId 匹配).
  //
  // 合并策略: indexer 返回的每个 nft 条目都入列, 相同 inscriptionId 若同时出现在
  // OPI transferable 里就用 OPI 的 ticker/amount 覆盖 (它是 BRC-20 transferable,
  // 有准确 ticker+amount 数据).
  tasks.push(
    Promise.all([
      nodeApi.getDexAddressNfts(addr, 0, 500),
      isIndexerEnabled() ? api.brc20TransferableByAddress(addr).catch(() => ({ items: [] })) : Promise.resolve({ items: [] }),
    ]).then(([indexerData, opiData]) => {
      if (gen !== _fetchGen) return
      const merged = new Map<string, InscriptionItem>()

      // 4a) indexer /nft/address 全量 (主源)
      if (indexerData?.nfts) {
        for (const nft of indexerData.nfts) {
          const id = nft.inscriptionId
          if (!id) continue
          // 铭文短名: 用 inscriptionId 前 6 位 (避免空字符串)
          const shortName = id.slice(0, 6).toUpperCase()
          merged.set(id, {
            id,
            num: nft.height,
            name: shortName,
            amount: '1',
            color: tokenColor(shortName),
            contentUrl: `https://ordinals.com/content/${id}`,
            value: nft.value,
            isBrc20: false,
          })
        }
      }

      // 4b) OPI BRC-20 transferable 补充 (用准确 ticker+amount 覆盖)
      const opiItems = (opiData as any)?.items ?? []
      for (const item of opiItems) {
        const id = item.inscription_id
        if (!id) continue
        merged.set(id, {
          id,
          num: item.created_height,
          name: item.ticker,
          amount: item.amount,
          color: tokenColor(item.ticker),
          contentUrl: `https://ordinals.com/content/${id}`,
          value: undefined,
          isBrc20: true,
        })
      }

      inscriptionList.value = Array.from(merged.values())
    }).catch(() => { /* 两源都挂时 inscriptionList 保持空数组 */ })
  )

  // 5a) 协议资产全量 (主路径: DEMO indexer /address/summary/{addr})
  // ──────────────────────────────────────────────────────────────────
  // v3 (2026-05-08): 用户报告 "导入持有 BRC-20 资产的钱包, 比特币网没显示".
  // 之前 5a/5b 都硬编码 PROBE_TICKERS = [DEMO/SATS/ORDI/RATS/MUBI], 用户钱包里
  // 其它任何 BRC-20 / ORDX / Runes 都看不到, 这是个根本性问题.
  //
  // 现改用 indexer summary 一次拉到该地址持有的**全部** fungible 协议资产
  // (与 L2 钱包同款), 包含:
  //   - BRC-20 (Protocol='brc20', Type='f')
  //   - ORDX   (Protocol='ordx',  Type='f')
  //   - Runes  (Protocol='runes', Type='f')
  //   - 稀有聪 (Type='e' EXOTIC)
  // 跳过 NFT (Type='o')/NS (Type='n')/白聪 (空 Name)/ALL_SAT (Type='*').
  // 5b/5c 保留作 fallback, indexer 全挂时仍能用 OPI 兜底常见 ticker.
  // 2026-05-15 CRITICAL: 改用 await 直接等结果, 不放进 tasks 并行.
  // 之前用 .then() 回调, fetchBackendData 被多个 watcher 快速连续调用时,
  // 后一次 backendBalances.value = [] 重置会清掉前一次 5a 已 push 的数据,
  // 且 gen 校验导致前一次 STALE 跳过 — 最终没有任何数据写入.
  // await 保证数据在函数内同步写入, 后续 reset 不会出现在写入之前.
  {
    let data: any[] | null = null
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        data = await nodeApi.getDexAddressSummary(addr)
        if (data && Array.isArray(data) && data.length > 0) break
      } catch { /* retry */ }
    }
    if (gen !== _fetchGen) return // stale: 另一次 fetchBackendData 已启动
    if (data && Array.isArray(data)) {
      // 2026-05-16: L1 splicing-in 修正 — 用户 splice-in 进 channel 的 BRC-20 资产,
      // L1 链上的铭文已经发到 multisig, 理论上 indexer 应该扣掉用户 available_balance.
      // 但 数据源(演示) 的 BRC-20 transfer 处理 (pre-fix) 
      // silent-drop, 导致 L1 余额没扣. 已 patch + redeploy, 但历史 splice-in 已 record,
      // 重扫成本极高. 退而求其次: 前端展示时把 channel 里聚合的 brc20 amount 从 L1 减掉,
      // 这样总账 = L1 + channel 守恒.
      try {
        // [DEMO] 原本在此 fetch 后端 /demo-api/channels/assets?address={addr}
        //   (带钱包地址) 拉 channel 里 splice-in 的 BRC-20 资产, 用于把 L1 重复计
        //   的额度减掉. 纯展示版不连任何演示接口: splicedIn 保持空对象,
        //   下方扣减循环不会命中任何 ticker, 直接展示 raw indexer 数据.
        const splicedIn: Record<string, number> = {}
        {
          for (const a of data) {
            const protoLow = String(a?.Name?.Protocol || '').toLowerCase()
            if (protoLow !== 'brc20' && protoLow !== 'brc-20') continue
            const tickerLow = String(a?.Name?.Ticker || '').toLowerCase()
            const sub = splicedIn[tickerLow] || 0
            if (sub <= 0) continue
            const cur = Number(a?.Amount || 0)
            if (!Number.isFinite(cur)) continue
            const adj = Math.max(0, cur - sub)
            ;(a as any).Amount = String(adj)
          }
        }
      } catch {
        // channel API 失败不影响主资产展示 — 显示 raw indexer 数据.
      }

      for (const a of data) {
        const proto = (a.Name?.Protocol ?? '').toLowerCase()
        const type = a.Name?.Type ?? ''
        const ticker = a.Name?.Ticker ?? ''
        if (!proto && !ticker) continue
        if (type === '*' || type === 'o' || type === 'n') continue
        if (!ticker) continue
        const balance = parseFloat(a.Amount) || 0
        if (balance <= 0) continue
        const exists = backendBalances.value.some(
          b => b.asset.toUpperCase() === ticker.toUpperCase()
        )
        if (exists) continue
        let kind = 'BRC-20'
        if (proto === 'brc20') kind = 'BRC-20'
        else if (proto === 'runes') kind = 'Runes'
        else if (proto === 'ordx') kind = 'ORDX'
        else if (proto === 'ord') kind = 'Ordinals'
        else if (type === 'e') kind = 'Rare Sat'
        backendBalances.value.push({
          asset: ticker,
          amount: String(balance),
          protocol: kind,
        } as BackendBalance)
      }
    }
  }

  // 5b) (2026-05-15: 已并入 5a. 5a getDexAddressSummary 一次拉全部协议资产,
  //      含 BRC-20/ORDX/Runes/稀有聪, 不再需要单独 OPI 探测. 保留 5d UniSat 兜底.)

  // 5d) UniSat 公开 wallet API (NODE 失联 fallback)
  // ──────────────────────────────────────────────────────────────────
  // 场景: 自建 indexer 全部走 NODE, 若网络断则 5b 失败.
  // UniSat (Cloudflare 全球边缘) 完全脱离 NODE, 用户钱包 BRC-20
  // 余额仍能拿到. UniSat 返回**全部** ticker, 也覆盖小众 BRC-20.
  // 仅补充 5b 未拿到的 ticker.
  tasks.push(
    nodeApi.getUniSatBrc20List(addr)
      .then(list => {
        if (gen !== _fetchGen) return
        if (!list.length) return
        for (const item of list) {
          const ticker = item.ticker
          if (!ticker) continue
          const balance = nodeApi.unisatRawToBalance(item)
          if (balance <= 0) continue
          const exists = backendBalances.value.some(
            b => b.asset.toUpperCase() === ticker.toUpperCase()
          )
          if (exists) continue
          backendBalances.value.push({
            asset: ticker,
            amount: String(balance),
            protocol: 'BRC-20',
          } as BackendBalance)
        }
      })
      .catch(() => { /* 静默, UniSat 限流 / 网络抖动不影响主流程 */ })
  )

  // 6) EVM 链余额 (并行刷新)
  if (evmStore.isConnected) {
    tasks.push(evmStore.refreshBalances().catch(() => {}))
  }

  // 7) Solana 余额
  if (solStore.isConnected) {
    tasks.push(solStore.refreshBalance().catch(() => {}))
  }

  // 8) TRON 余额
  if (tronStore.isConnected) {
    tasks.push(tronStore.refreshBalance().catch(() => {}))
  }

  // 9) TON 余额
  if (tonStore.isConnected) {
    tasks.push(tonStore.refreshBalance().catch(() => {}))
  }

  // 10) Cosmos 余额
  if (cosmosStore.isConnected) {
    tasks.push(cosmosStore.refreshBalance().catch(() => {}))
  }

  // 11) DOGE/LTC 余额
  tasks.push(utxoStore.refreshBalance().catch(() => {}))

  await Promise.all(tasks)
  console.warn('[fetchBackendData] DONE backendBalances =', JSON.stringify(backendBalances.value.map(b => ({ a: b.asset, amt: b.amount, p: b.protocol }))))
}

// === 多链资产卡片 ===
interface ChainAssetItem {
  id: string
  name: string
  shortName: string
  emoji: string
  gradient: string
  tokens: number
  balanceDisplay: string
  fiatDisplay: string
}
const chainAssets = computed<ChainAssetItem[]>(() => {
  return chainStore.enabledChains.map(c => {
    if (c.id === 'bitcoin') {
      const tokenCount = tokens.value.length
      return {
        id: c.id,
        name: c.name,
        shortName: c.shortName,
        emoji: c.emoji,
        gradient: c.bgGradient,
        tokens: tokenCount,
        balanceDisplay: btcBalance.value.toFixed(8) + ' BTC',
        fiatDisplay: formattedFiatTotal.value,
      }
    }
    // EVM 链: 从 evmStore 获取真实余额 (所有 kind === 'evm' 的链自动识别)
    if (c.kind === 'evm' && evmStore.isConnected) {
      const evmKey = c.id
      const bal = evmStore.balances[evmKey] ?? '0'
      const balNum = parseFloat(bal) || 0
      const evmPrice = priceStore.bySymbol(c.symbol)
      const cny = evmPrice ? balNum * evmPrice.cny : 0
      return {
        id: c.id,
        name: c.name,
        shortName: c.shortName,
        emoji: c.emoji,
        gradient: c.bgGradient,
        tokens: balNum > 0 ? 1 : 0,
        balanceDisplay: balNum.toFixed(6) + ' ' + c.symbol,
        fiatDisplay: fiat.fromCny(cny, { fractionDigits: 2 }),
      }
    }
    // Solana 链
    if (c.id === 'solana' && solStore.isConnected) {
      const balNum = parseFloat(solStore.balance) || 0
      const solPrice = priceStore.bySymbol('SOL')
      const cny = solPrice ? balNum * solPrice.cny : 0
      return {
        id: c.id,
        name: c.name,
        shortName: c.shortName,
        emoji: c.emoji,
        gradient: c.bgGradient,
        tokens: balNum > 0 ? 1 : 0,
        balanceDisplay: balNum.toFixed(4) + ' SOL',
        fiatDisplay: fiat.fromCny(cny, { fractionDigits: 2 }),
      }
    }
    // TRON 链
    if (c.id === 'tron' && tronStore.isConnected) {
      const balNum = parseFloat(tronStore.balance) || 0
      const trxPrice = priceStore.bySymbol('TRX')
      const cny = trxPrice ? balNum * trxPrice.cny : 0
      return {
        id: c.id,
        name: c.name,
        shortName: c.shortName,
        emoji: c.emoji,
        gradient: c.bgGradient,
        tokens: balNum > 0 ? 1 : 0,
        balanceDisplay: balNum.toFixed(2) + ' TRX',
        fiatDisplay: fiat.fromCny(cny, { fractionDigits: 2 }),
      }
    }
    // TON 链
    if (c.id === 'ton' && tonStore.isConnected) {
      const balNum = parseFloat(tonStore.balance) || 0
      const tonPrice = priceStore.bySymbol('TON')
      const cny = tonPrice ? balNum * tonPrice.cny : 0
      return {
        id: c.id,
        name: c.name,
        shortName: c.shortName,
        emoji: c.emoji,
        gradient: c.bgGradient,
        tokens: balNum > 0 ? 1 : 0,
        balanceDisplay: balNum.toFixed(4) + ' TON',
        fiatDisplay: fiat.fromCny(cny, { fractionDigits: 2 }),
      }
    }
    // DOGE / LTC (UTXO, 非 BTC)
    if ((c.id === 'dogecoin' || c.id === 'litecoin') && utxoStore.getChain(c.id).isConnected) {
      const cs = utxoStore.getChain(c.id)
      const balNum = parseFloat(cs.balance) || 0
      const price = priceStore.bySymbol(c.symbol)
      const cny = price ? balNum * price.cny : 0
      return {
        id: c.id,
        name: c.name,
        shortName: c.shortName,
        emoji: c.emoji,
        gradient: c.bgGradient,
        tokens: balNum > 0 ? 1 : 0,
        balanceDisplay: balNum.toFixed(4) + ' ' + c.symbol,
        fiatDisplay: fiat.fromCny(cny, { fractionDigits: 2 }),
      }
    }
    // Cosmos 链
    if (c.kind === 'cosmos' && cosmosStore.isConnected) {
      const balNum = parseFloat(cosmosStore.balance) || 0
      const atomPrice = priceStore.bySymbol(c.symbol)
      const cny = atomPrice ? balNum * atomPrice.cny : 0
      return {
        id: c.id,
        name: c.name,
        shortName: c.shortName,
        emoji: c.emoji,
        gradient: c.bgGradient,
        tokens: balNum > 0 ? 1 : 0,
        balanceDisplay: balNum.toFixed(4) + ' ' + c.symbol,
        fiatDisplay: fiat.fromCny(cny, { fractionDigits: 2 }),
      }
    }
    // 其他链暂无余额数据, 显示占位
    return {
      id: c.id,
      name: c.name,
      shortName: c.shortName,
      emoji: c.emoji,
      gradient: c.bgGradient,
      tokens: 0,
      balanceDisplay: '0 ' + c.symbol,
      fiatDisplay: fiat.fromCny(0, { fractionDigits: 2 }),
    }
  })
})

function onChainCardClick(chain: ChainAssetItem) {
  haptic.tap()
  chainStore.switchChain(chain.id)
  // watch 会自动切 tab + skeleton; 如果同一链则直接切 tab
  activeWalletTab.value = 'token'
}

// === 交易所 / 主网 切换 (activeMode 跟随路由自动更新) ===
const activeMode = computed<'dex' | 'mainnet'>(() =>
  route.path === '/wallet/btc' ? 'mainnet' : 'dex'
)
const goToDex = () => {
  if (activeMode.value === 'dex') return
  // : 顶部 tab 切模式应显式 gotoDex, 不只 push
  gotoDex(router, '/')
}
const goToMainnet = () => {
  if (activeMode.value === 'mainnet') return
  gotoWallet(router, '/wallet/btc')
}

// === 交互 ===
const showWalletSwitcher = ref(false)
// v3 用户反馈: 主网钱包左上头像 → 跳 EditProfilePage (与 MePage 头像点击同一页)
function onAvatarClick() {
  haptic.tap()
  // v3.2 调试: 用户反馈点击无反应, 加 console.log 跟踪 + 确认 router 可用
  console.log('[BtcWalletPage] avatar click -> /profile/edit')
  router.push('/profile/edit')
}
// onNetworkClick removed — chain selection is now via chain-card list (通用 style)
function onAccountSwitch() {
  router.push('/wallet/switch')
}
function onScanClick() {
  haptic.tap()
  router.push('/scan')
}
function onMoreClick() { router.push('/wallet/management') }
function goToSettings() { router.push('/wallet/management') }
function copyAddress() {
  navigator.clipboard?.writeText(fullAddr.value).then(() => {
    showCopyToast()
  }).catch(() => {})
}
const copyToastShown = ref(false)
function showCopyToast() {
  copyToastShown.value = true
  setTimeout(() => { copyToastShown.value = false }, 1200)
}
const showQR = ref(false)
const qrCanvas = ref<HTMLCanvasElement | null>(null)
function onShowQR() {
  showQR.value = true
  renderQR()
}
async function renderQR() {
  await new Promise(r => setTimeout(r, 50))
  if (qrCanvas.value && fullAddr.value) {
    QRCode.toCanvas(qrCanvas.value, fullAddr.value, {
      width: 200,
      margin: 2,
      color: { dark: '#000', light: '#fff' },
    })
  }
}
function toggleHide() { hideBalance.value = !hideBalance.value }

// P30: DeFi 协议列表 → computed + i18n, 切换语言时跟随
// 修 (2026-05-08): 删 apy/tvl 硬编码假数据 (3.2%/5.8%/12.5%/8.1% + $2.1B/$890M/$450M/$320M).
// 这些是导航预览卡, TVL 在 /defi DefiPage 用 DefiLlama 接展示. 卡片只保留协议分类 + 描述.
const defiProtocols = computed(() => [
  { id: 'staking', name: t('btc_wallet.defi.staking_name'), desc: t('btc_wallet.defi.staking_desc'), hot: false, color: '#F7931A', route: '/defi', svgPath: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>' },
  { id: 'lending', name: t('btc_wallet.defi.lending_name'), desc: t('btc_wallet.defi.lending_desc'), hot: true,  color: '#F7931A', route: '/defi', svgPath: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a4 4 0 0 0-8 0v2"/>' },
  { id: 'lp',      name: t('btc_wallet.defi.lp_name'),      desc: t('btc_wallet.defi.lp_desc'),      hot: true,  color: '#A855F7', route: '/defi', svgPath: '<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/>' },
  { id: 'vault',   name: t('btc_wallet.defi.vault_name'),   desc: t('btc_wallet.defi.vault_desc'),   hot: false, color: '#19C37D', route: '/defi', svgPath: '<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>' },
])

function goSend() { router.push('/send') }
function goReceive() { router.push('/receive') }
function goNFT() { router.push('/wallet/nfts') }
// DEMO 专属 NFT 入口: 跳到通道层 Hub, 多资产支付 grid 直接可见.
function goDexL2Pay() { router.push('/receive') }
function goSwap() { router.push('/swap') }
function goTransferIn() { router.push('/transfer/in') }
function goTransferOut() { router.push('/transfer/out') }
function goWalletConnect() { router.push('/dapp/walletconnect') }
function goMempool() {
  window.open('https://mempool.space', '_blank')
}
function onTokenClick(tk: any) {
  router.push({
    path: `/asset/${tk.symbol.toLowerCase()}`,
    query: { chain: activeChain.value.id, network: tk.network }
  })
}
function onAddToken() {
  // EVM / Solana / TRON: 弹自定义代币 sheet (用户输入合约地址)
  const supportsCustom = activeChain.value?.kind === 'evm'
    || activeChain.value?.id === 'solana'
    || activeChain.value?.id === 'tron'
  if (supportsCustom) {
    customTokenSheetOpen.value = true
  } else {
    // BTC / 其他链: 跳到币种管理页 (用户管理 BRC-20 / 内置 token 显隐 / 添加自定义)
    // 修复 (2026-05-08): 之前误跳 /wallet/management (钱包总管理), 用户找不到
    //   "币种管理" 页. /wallet/token-manage 是 通用做法 token list editor.
    router.push('/wallet/token-manage')
  }
}

const customTokenSheetOpen = ref(false)
async function onCustomTokenAdded(token: { contract: string; symbol: string; decimals: number }) {
  // 加到对应链的余额表 (再触发一次余额查询)
  if (activeChain.value?.kind === 'evm') {
    await loadErc20BalancesForChain(activeChain.value.id)
  } else if (activeChain.value?.id === 'solana') {
    await loadSplBalances()
  } else if (activeChain.value?.id === 'tron') {
    await loadTrc20Balances()
  }
  toast.success(t('btc_wallet.token_added', { symbol: token.symbol }))
}
const showInsSheet = ref(false)
const selectedInsItem = ref<InscriptionItem | null>(null)
function onInscriptionClick(ins: InscriptionItem) {
  haptic.tap()
  selectedInsItem.value = ins
  showInsSheet.value = true
}
function onTxClick(tx: any) { router.push(`/tx/${tx.id}`) }
function exportTxHistory() {
  const rows = [['ID', 'Type', 'Amount', 'Status', 'Time']]
  for (const tx of filteredTxHistory.value) {
    rows.push([tx.id, tx.type, tx.amount, tx.status, tx.time])
  }
  const csv = rows.map(r => r.join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `tx-history-${Date.now()}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// 交易历史筛选 + 日期分组
const txFilter = ref<'all' | 'send' | 'receive' | 'swap'>('all')
const filteredTxHistory = computed(() => {
  if (txFilter.value === 'all') return txHistory.value
  return txHistory.value.filter(tx => tx.type === txFilter.value)
})
const txGrouped = computed(() => {
  const groups: { date: string; items: typeof txHistory.value }[] = []
  const map = new Map<string, typeof txHistory.value>()
  for (const tx of filteredTxHistory.value) {
    const d = tx.time?.split(' ')[0] || t('btc_wallet.unknown_date')
    if (!map.has(d)) { map.set(d, []); groups.push({ date: d, items: map.get(d)! }) }
    map.get(d)!.push(tx)
  }
  return groups
})

// === Earn / DApp ===
function goEarn(_kind: 'stake' | 'lend') { router.push('/defi') }
function goDappList() { router.push('/dapp/browser') }
function openDapp(d: { url: string }) {
  window.open(d.url, '_blank', 'noopener,noreferrer')
}

async function onPullRefresh() {
  await Promise.all([fetchBackendData(), fetchFeeRate(), priceStore.fetchOnce()])
}

// 钱包连接/切换时自动刷新数据
watch(() => walletStore.account?.address, (addr) => {
  if (addr) {
    fetchBackendData()
    fetchFeeRate()
  }
})

// 备份状态 (与 WalletBackupPage 共用 localStorage key)
const isBackedUp = ref(false)
function refreshBackupStatus() {
  try {
    isBackedUp.value = !!localStorage.getItem('dex_backup_status_v1')
  } catch {
    isBackedUp.value = false
  }
}

onMounted(async () => {
  priceStore.start()
  fetchFeeRate()
  // (2026-05-09) 删除强跳 /wallet/unlock 的逻辑, 用户需求 "不要锁".
  // App.vue boot 已 fire-and-forget 用 device password 静默 auto-unlock,
  // 这里只需 watch isConnected (下面 watch 块) 等它变 true 后补拉数据即可.
  // 没保存的钱包用户会看到 "导入钱包开始使用" 横幅, 走正常 import 流程.
  if (walletStore.isConnected) {
    fetchBackendData()
  }
  refreshBackupStatus()
  // 若 URL 深链直接进入铭文 Tab, 这里补首次地板价加载 (取代原 watch immediate).
  if (activeWalletTab.value === 'inscription') loadInsFloors()
})
// Plan B: App.vue 启动时静默 auto-unlock 是异步的, 可能本页 onMounted 时
// walletStore.isConnected 还是 false → fetchBackendData 跳过 → 页面 0 余额.
// 监听 isConnected, 一旦变 true (auto-unlock 完成) 立刻补拉数据.
watch(() => walletStore.isConnected, (now, prev) => {
  if (now && !prev) {
    fetchBackendData()
    refreshBackupStatus()
  }
})
onActivated(refreshBackupStatus)
</script>

<style scoped>
.scope-btc-wallet {
  /* 仅保留品牌/语义色; 背景/文字交给全局主题 (var(--bg/card/line/text/sub))
   * 将本页局部 --orange 从黄 #F7931A 改为比特币官方橙 #F7931A (跟全局一致) */
  --green: #19C37D;
  --red: #f45b73;
  --orange: #F7931A;
  --blue: #F7931A;
}

/* 未备份警告条 (跳 /wallet/backup)
 * 从 深黄底棕字 改为 中性警告样式 (中性底 + 橙 left-stripe + 橙 icon) */
.backup-warn {
  margin: 12px 14px 0;
  display: grid;
  grid-template-columns: 30px 1fr auto;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-left: 3px solid var(--dex-orange);
  color: var(--text);
  cursor: pointer;
  transition: transform 0.15s ease, background 0.15s ease;
}
.backup-warn:hover { background: var(--soft); }
.backup-warn:active { transform: scale(0.99); }
.backup-warn .bw-ico {
  width: 30px; height: 30px;
  border-radius: 10px;
  background: rgba(247, 147, 26, 0.12);
  color: var(--dex-orange);
  display: inline-flex; align-items: center; justify-content: center;
}
.backup-warn .bw-text {
  display: flex; flex-direction: column; gap: 1px;
  min-width: 0;
}
.backup-warn .bw-text strong {
  font-size: 13px; font-weight: 800;
}
.backup-warn .bw-text span {
  font-size: 11px;
  opacity: 0.78;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.backup-warn .bw-cta {
  font-size: 12px; font-weight: 800;
  white-space: nowrap;
}

.scope-btc-wallet * { box-sizing: border-box; }
.scope-btc-wallet .phone {
  width: 100%;
  min-height: 100dvh;
  background: var(--bg);
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  color: var(--text);
  padding-bottom: 92px;
}
.scope-btc-wallet .content {
  padding: 0 12px;
}

/* 顶栏 (与首页一致的交易所/主网切换器) — : grid 3 列让 mode 居中 */
.topbar {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  height: 48px;
  padding: 0 4px;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 5;
}
.topbar .avatar { justify-self: start; }
.topbar .mode { justify-self: center; }
.topbar .top-actions { justify-self: end; }
/* avatar 以中性灰底 + 品牌橙 icon 代替橘黄渐变 */
.avatar {
  width: 32px; height: 32px;
  border-radius: 50%;
  background: var(--soft);
  color: var(--dex-orange);
  font-weight: 900;
  display: flex; align-items: center; justify-content: center;
  font-size: 16px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  border: 1px solid var(--line);
  transition: transform 0.15s, background 0.15s;
  position: relative;
  z-index: 1;
}
.avatar:hover { background: var(--line); }
.avatar:active { opacity: 0.85; transform: scale(0.92); }
.avatar > svg { pointer-events: none; }
.mode {
  display: flex;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 4px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.mode span {
  padding: 5px 14px;
  font-size: 13px;
  font-weight: 700;
  color: var(--sub);
  border-radius: 999px;
  transition: all 0.15s;
}
.mode .active {
  /* segmented control 样式 (深填充 + 白字, 与 HomePage 一致) */
  background: var(--text);
  color: var(--card);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}
.top-actions { display: flex; gap: 4px; }
.top-actions .ic {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  cursor: pointer;
  color: var(--text);
}

/* 网络/账户行 */
.net-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 0 10px;
}
.net-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
.net-icon {
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--orange);
  color: #fff;
  border-radius: 50%;
  font-weight: 700;
  font-size: 13px;
}
.net-name { font-weight: 800; font-size: 16px; }
.net-arrow { font-size: 11px; color: var(--sub); }
/* 链选择 chip (通用风格) */
.net-chain-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px 4px 4px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 999px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: border-color 0.15s;
}
.net-chain-chip:active { border-color: var(--orange); }
.ncc-icon {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 12px;
  font-weight: 800;
}
.ncc-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
}
.ncc-arrow {
  color: var(--sub);
  flex-shrink: 0;
}

.net-addr {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  background: var(--soft, #F5F5F5);
  border-radius: 8px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  flex: 1;
  min-width: 0;
  margin: 0 8px;
}
.net-addr:active { opacity: 0.7; }
.net-addr-text {
  font-size: 12px;
  font-family: 'SF Mono', Menlo, monospace;
  color: var(--sub);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.net-addr svg { color: var(--sub); flex-shrink: 0; }

.net-account {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--sub);
  cursor: pointer;
}
.acc-name { font-weight: 600; }
.acc-arrow { font-size: 14px; }

/* Earn 卡 */
.earn-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 12px;
}
.earn-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.earn-card:active { opacity: 0.7; }
.earn-ico {
  width: 40px; height: 40px;
  border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  font-size: 22px;
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
}
.earn-info { flex: 1; min-width: 0; }
.earn-title { font-weight: 700; font-size: 13px; }
.earn-apy { font-size: 11px; color: var(--orange); margin-top: 2px; font-weight: 700; }

/* DApp 横滑 */
.dapp-block {
  margin-bottom: 12px;
}
.dapp-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 0 4px 8px;
}
.dapp-title { font-weight: 800; font-size: 15px; }
.dapp-actions { display: flex; align-items: center; gap: 10px; }
.dapp-action.wc-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.18), rgba(247, 147, 26, 0.10));
  border: 1px solid rgba(247, 147, 26, 0.3);
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  color: #C76E0A;
  cursor: pointer;
  transition: all 0.15s;
}
.dapp-action.wc-link:active { transform: scale(0.95); }
.dapp-more { font-size: 12px; color: var(--sub); cursor: pointer; }
.dapp-row {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding: 2px 0 4px;
  scroll-snap-type: x proximity;
}
.dapp-card {
  flex: 0 0 88px;
  scroll-snap-align: start;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 10px 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.dapp-card:active { opacity: 0.7; }
.dapp-icon {
  width: 44px; height: 44px;
  border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  color: #fff;
  font-weight: 800;
  font-size: 18px;
  margin-bottom: 4px;
}
.dapp-name {
  font-size: 12px;
  font-weight: 700;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.dapp-tag {
  font-size: 10px;
  color: var(--sub);
}

/* 地址条 */
.addr-row {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 10px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 4px 0 10px;
  cursor: pointer;
}
.addr-left { flex: 1; min-width: 0; }
.addr-label { font-size: 11px; color: var(--sub); margin-bottom: 2px; }
.addr-text { font-family: 'SF Mono', Menlo, monospace; font-size: 14px; font-weight: 600; }
.addr-right { display: flex; gap: 10px; }
.ic-mini { font-size: 16px; cursor: pointer; }

/* (2026-05-11 ) 总资产 hero 卡 — 透明白底 黑字+灰字 (与 DEX HomePage .overview 一致) */
.hero {
  position: relative;
  border-radius: 16px;
  overflow: hidden;
  padding: 8px 16px 14px;
  margin: 18px 0 0;
  /* 取消原橙色 banner 背景 与白字, 跟随父背景 (白) + 默认黑字 */
}
/* 原 .hero-bg / .hero-bg::after 橙渐变 + 装饰光圈已移除 (保留空规则, dom 结构不动免得别处报错) */
.hero-bg {
  position: absolute;
  inset: 0;
  background: transparent;
  z-index: 0;
}
.hero-inner { position: relative; z-index: 1; }
.hero-label {
  color: var(--sub);
  font-size: var(--font-size-md, 13px);
  margin-bottom: 6px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.hero-label-text { color: var(--sub); }
.eye { font-size: 14px; cursor: pointer; color: var(--sub); }
.hero-wallet-btn {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 10px 0 9px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
  color: var(--sub);
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}
.hero-wallet-btn:hover { background: var(--line); }
.hero-wallet-btn:active { transform: scale(0.96); }
.hero-value-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  margin-top: 4px;
  min-width: 0;
}
.hero-value {
  font-size: var(--font-size-4xl, 28px);
  font-weight: 900;
  letter-spacing: -1.0px;
  line-height: 1;
  color: var(--text);
  /* w102 · 数字等宽, 切换金额不跳位 (跟 HubPage Hero 一致) */
  font-feature-settings: 'tnum';
  font-variant-numeric: tabular-nums;
}
.hero-cur {
  font-size: var(--font-size-md, 13px);
  font-weight: 800;
  padding-bottom: 2px;
  color: var(--text);
  flex-shrink: 0;
  cursor: pointer;
}
.hero-cur:hover { opacity: 0.8; }
.hero-sub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  font-size: var(--font-size-md, 13px);
}
.hero-btc { color: var(--sub); font-weight: 600; }
.hero-pnl { font-weight: 700; }
.hero-pnl.up   { color: #19C37D; }
.hero-pnl.down { color: #F45B73; }
.hero-sparkline {
  position: absolute;
  bottom: 6px; right: 6px;
  width: 50%; height: 56px;
  opacity: 1;
  pointer-events: none;
}

/* 未导入引导 */
.guide-card {
  display: flex;
  align-items: center;
  gap: 12px;
  background: linear-gradient(135deg, rgba(247,147,26,.08), rgba(255,180,70,.04));
  border: 1px solid rgba(247,147,26,.2);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 12px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.guide-card:active { opacity: 0.8; }
.guide-icon { font-size: 32px; flex-shrink: 0; }
.guide-body { flex: 1; min-width: 0; }
.guide-title { font-weight: 800; font-size: 15px; margin-bottom: 2px; }
.guide-sub { font-size: 12px; color: var(--sub); line-height: 1.4; }
.guide-arrow { font-size: 20px; color: var(--sub); font-weight: 300; }

/* 链 Tab 横条 (通用风格) */
.chain-tabs-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.chain-tabs-scroll {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  flex: 1;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  padding: 2px 0;
}
.chain-tabs-scroll::-webkit-scrollbar { display: none; }
.chain-tab {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px 5px 5px;
  border-radius: 999px;
  background: var(--card);
  border: 1px solid var(--line);
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: all 0.15s;
  -webkit-tap-highlight-color: transparent;
}
.chain-tab:active { transform: scale(0.96); }
.chain-tab.active {
  border-color: var(--orange);
  background: rgba(247,147,26,0.08);
}
.ct-icon {
  width: 22px; height: 22px;
  border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  color: #fff; font-size: 11px; font-weight: 800; flex-shrink: 0;
}
.ct-name {
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
}
.chain-tab.active .ct-name { color: var(--orange); }
.chain-manage-btn {
  width: 32px; height: 32px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 50%;
  background: var(--card);
  border: 1px solid var(--line);
  cursor: pointer;
  flex-shrink: 0;
  color: var(--sub);
}
.chain-manage-btn:active { opacity: 0.7; }

/* === (2026-05-11 P6) 主行动胶囊按钮 — 与 DEX HomePage .quick/.q/.qtitle 风格对齐 === */
.quick-pill {
  margin: 12px 14px 0;
  display: flex;
  gap: 10px;
}
.qp {
  flex: 1;
  height: 44px;
  border-radius: 9999px;
  background: #2F7D16;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.15s ease;
  -webkit-tap-highlight-color: transparent;
}
.qp:active { background: #246712; }
.qp-title {
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  white-space: nowrap;
  text-align: center;
  letter-spacing: 0.2px;
}

/* 快捷按钮 (通用风格: 钱包专属次级入口圆形按钮单行, 大胶囊主行动按钮见上方 .quick-pill) */
.quick-row {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  gap: 28px;
  padding: 14px 4px 12px;
  margin-bottom: 12px;
}
.qk {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
.qk:active { transform: scale(0.92); }

/* === : 重设计 qk-circle — 渐变 + 阴影 + 动画 === */
.qk-circle {
  position: relative;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
/* 内层光泽 (顶部高光圈, 像 iOS app icon) */
.qk-circle::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 55%);
  pointer-events: none;
}
.qk-circle svg,
.qk-circle .btc-logo-symbol {
  width: 22px;
  height: 22px;
  position: relative;
  z-index: 1;
  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}
/* Bitcoin ₿ logo (inline SVG, lucide brand-bitcoin path) */
.btc-logo-symbol {
  color: #fff;
  filter: drop-shadow(0 1px 2px rgba(0,0,0,0.18));
}

/* === 4 主色: 渐变 + 阴影 === */
.qk-circle.send {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  box-shadow: 0 6px 16px rgba(112, 122, 138, 0.32);
}
.qk-circle.receive {
  background: linear-gradient(135deg, #19C37D 0%, #19C37D 100%);
  color: #fff;
  box-shadow: 0 6px 16px rgba(25, 195, 125, 0.32);
}
.qk-circle.swap {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  box-shadow: 0 6px 16px rgba(139, 92, 246, 0.32);
}
.qk-circle.inscription {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  box-shadow: 0 6px 16px rgba(247, 147, 26, 0.36);
}
/* 兼容其他色 (非本页改动范围) */
.qk-circle.sell    { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); color: #fff; box-shadow: 0 6px 16px rgba(247, 147, 26, 0.16); }
.qk-circle.buy     { background: linear-gradient(135deg, #19C37D, #19C37D); color: #fff; box-shadow: 0 6px 16px rgba(25, 195, 125, 0.32); }
.qk-circle.market  { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); color: #fff; box-shadow: 0 6px 16px rgba(255, 107, 53, 0.32); }
.qk-circle.browse  { background: linear-gradient(135deg, #707A8A, #707A8A); color: #fff; box-shadow: 0 6px 16px rgba(14, 165, 233, 0.32); }

/* === DEMO 专属 ⚡ L2 NFT 按钮 () === */
.qk-l2-nft {
  position: relative;
}
/* w104 · DEMO 支付按钮: logo 自带橙底, 圆圈本身透明只留阴影, 单层颜色 */
.qk-circle.l2-nft {
  background: transparent;
  color: #fff;
  box-shadow: 0 6px 16px rgba(247, 147, 26, 0.36);
  overflow: hidden;
  padding: 0;
}
/* 比特生态 (BTC主网) · Bitcoin 经典 logo SVG 自带橙圆, 透明背景 */
.qk-circle.btc-eco {
  background: transparent;
  color: #fff;
  box-shadow: 0 6px 16px rgba(247, 147, 26, 0.36);
  overflow: hidden;
  padding: 0;
}
.qk-circle.btc-eco::before { display: none; }
.qk-circle.btc-eco svg.btc-logo-symbol {
  width: 100%;
  height: 100%;
  border-radius: 50%;
}
.qk-dex-logo {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  position: relative;
  z-index: 1;
  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}
/* 隐藏 ::before 顶部高光 (让 logo 直接显示, 不要双层视觉) */
.qk-circle.l2-nft::before { display: none; }
.qk-l2-nft:hover .qk-circle.l2-nft {
  transform: translateY(-3px);
  box-shadow: 0 12px 24px rgba(247, 147, 26, 0.55);
}
.qk-l2-nft:hover .qk-dex-logo { transform: scale(1.08) rotate(-6deg); }
.qk-l2-nft:active .qk-dex-logo { transform: scale(0.92); }
.qk-badge-new {
  position: absolute;
  top: -2px;
  right: 6px;
  font-size: 9px;
  font-weight: 800;
  line-height: 1;
  padding: 3px 5px;
  border-radius: 6px;
  background: linear-gradient(135deg, #F45B73 0%, #F45B73 100%);
  color: #fff;
  letter-spacing: 0.5px;
  box-shadow: 0 2px 6px rgba(255, 75, 75, 0.5);
  pointer-events: none;
}
@keyframes l2-nft-pulse {
  0%, 100% { box-shadow: 0 6px 18px rgba(247, 147, 26, 0.22); }
  50%      { box-shadow: 0 10px 26px rgba(112, 122, 138, 0.55); }
}

/* === hover: 整体上浮 + 阴影增强 === */
.qk:hover .qk-circle {
  transform: translateY(-3px);
}
.qk:hover .qk-circle.send       { box-shadow: 0 12px 24px rgba(112, 122, 138, 0.5); }
.qk:hover .qk-circle.receive    { box-shadow: 0 12px 24px rgba(25, 195, 125, 0.5); }
.qk:hover .qk-circle.swap       { box-shadow: 0 12px 24px rgba(139, 92, 246, 0.5); }
.qk:hover .qk-circle.inscription{ box-shadow: 0 12px 24px rgba(247, 147, 26, 0.55); }
.qk:hover .qk-circle.btc-eco    { box-shadow: 0 12px 24px rgba(247, 147, 26, 0.55); }

/* === hover: icon 自身动画 === */
.qk:hover .qk-circle.send svg    { animation: qk-send-bounce 0.6s cubic-bezier(0.34, 1.56, 0.64, 1); }
.qk:hover .qk-circle.receive svg { animation: qk-receive-bounce 0.6s cubic-bezier(0.34, 1.56, 0.64, 1); }
.qk:hover .qk-circle.swap svg    { animation: qk-swap-rotate 0.55s cubic-bezier(0.5, 0, 0.3, 1); }
.qk:hover .qk-circle.inscription .btc-logo-symbol { animation: qk-btc-spin 1.4s linear; transform-origin: center; }
.qk:hover .qk-circle.btc-eco .btc-logo-symbol     { animation: qk-btc-spin 1.4s linear; transform-origin: center; }

/* === tap (手机无 hover, active 时播一次) === */
.qk:active .qk-circle.send svg    { animation: qk-send-bounce 0.45s cubic-bezier(0.34, 1.56, 0.64, 1); }
.qk:active .qk-circle.receive svg { animation: qk-receive-bounce 0.45s cubic-bezier(0.34, 1.56, 0.64, 1); }
.qk:active .qk-circle.swap svg    { animation: qk-swap-rotate 0.45s cubic-bezier(0.5, 0, 0.3, 1); }
.qk:active .qk-circle.inscription .btc-logo-symbol { animation: qk-btc-spin 0.8s linear; }
.qk:active .qk-circle.btc-eco .btc-logo-symbol     { animation: qk-btc-spin 0.8s linear; }

/* === 比特生态 常驻柔和呼吸 (吸引注意, BTC 标志) === */
.qk-circle.inscription,
.qk-circle.btc-eco {
  animation: qk-inscription-breathe 3.2s ease-in-out infinite;
}

/* === Keyframes === */
@keyframes qk-send-bounce {
  0%   { transform: translateY(0); }
  40%  { transform: translateY(-6px); }
  70%  { transform: translateY(2px); }
  100% { transform: translateY(0); }
}
@keyframes qk-receive-bounce {
  0%   { transform: translateY(0); }
  40%  { transform: translateY(6px); }
  70%  { transform: translateY(-2px); }
  100% { transform: translateY(0); }
}
@keyframes qk-swap-rotate {
  0%   { transform: rotate(0deg); }
  100% { transform: rotate(180deg); }
}
@keyframes qk-btc-spin {
  0%   { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
@keyframes qk-inscription-breathe {
  0%, 100% { box-shadow: 0 6px 16px rgba(247, 147, 26, 0.36); }
  50%      { box-shadow: 0 6px 22px rgba(247, 147, 26, 0.60); }
}
@media (prefers-reduced-motion: reduce) {
  .qk-circle, .qk-circle svg { animation: none !important; transition: none !important; }
}

.qk-txt {
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
}

/* mempool 卡片 */
.mempool {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  cursor: pointer;
}
.mp-left { display: flex; align-items: center; gap: 8px; font-size: 13px; }
.mp-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #F7931A;
  box-shadow: 0 0 0 3px rgba(255,167,38,0.18);
}
.mp-text { font-weight: 600; }
.mp-fee { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--sub); }
.mp-fee-val { color: var(--text); font-weight: 700; }
.mp-arrow { color: var(--sub); }

/* tabs */
.wtabs {
  display: flex;
  gap: 22px;
  align-items: center;
  padding: 4px 4px 10px;
  border-bottom: 1px solid var(--line);
  margin-bottom: 8px;
  overflow-x: auto;
  white-space: nowrap;
  position: relative;
}
.wtabs span {
  font-size: 15px;
  font-weight: 600;
  color: var(--sub);
  position: relative;
  padding: 6px 0;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.2s;
}
.wtabs .active {
  color: var(--text);
  font-weight: 800;
}
.wtab-slider {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 3px;
  background: var(--orange);
  border-radius: 2px;
  transition: transform 0.25s cubic-bezier(.4,0,.2,1), width 0.25s cubic-bezier(.4,0,.2,1);
  pointer-events: none;
}
.wtabs .badge {
  font-style: normal;
  font-size: 11px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 8px;
  background: var(--line);
  color: var(--sub);
  margin-left: 4px;
}
.wtabs .active .badge { background: rgba(247,147,26,0.15); color: var(--orange); }

/* token 搜索筛选栏 */
.token-filter-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0 8px;
}
.token-search {
  flex: 1;
  height: 36px;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 0 12px;
  font-size: 13px;
  background: var(--card);
  color: var(--text);
  outline: none;
}
.token-search:focus { border-color: var(--orange); }
.hide-small {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--sub);
  white-space: nowrap;
  cursor: pointer;
}
.hide-small input[type="checkbox"] {
  width: 14px; height: 14px;
  accent-color: var(--orange);
}

/* 当前链指示器 (通用风格) */
.chain-indicator {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 0 4px;
  font-size: 12px;
  color: var(--sub);
}
.ci-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.ci-name {
  font-weight: 700;
  color: var(--text);
}
.ci-count {
  margin-left: auto;
  font-size: 11px;
}

/* skeleton loading */
.token-skeleton { display: flex; flex-direction: column; gap: 8px; padding: 4px 0; }
.sk-row { display: flex; align-items: center; gap: 12px; padding: 10px 4px; }
.sk-circle { width: 40px; height: 40px; border-radius: 50%; background: var(--line); animation: sk-pulse 1.2s ease-in-out infinite; flex-shrink: 0; }
.sk-lines { flex: 1; display: flex; flex-direction: column; gap: 6px; }
.sk-right { display: flex; flex-direction: column; gap: 6px; align-items: flex-end; }
.sk-line { height: 12px; border-radius: 6px; background: var(--line); animation: sk-pulse 1.2s ease-in-out infinite; }
.sk-line.w60 { width: 60%; }
.sk-line.w40 { width: 40%; }
.sk-line.w50 { width: 56px; }
.sk-line.w30 { width: 36px; }
@keyframes sk-pulse {
  0%, 100% { opacity: 0.4; }
  50% { opacity: 1; }
}

/* token list transition */
.token-items-wrap { position: relative; }
.tk-list-enter-active { transition: all 0.25s ease; }
.tk-list-leave-active { transition: all 0.15s ease; position: absolute; width: 100%; }
.tk-list-enter-from { opacity: 0; transform: translateY(8px); }
.tk-list-leave-to { opacity: 0; transform: translateY(-4px); }
.tk-list-move { transition: transform 0.25s ease; }

/* 铭文工具栏 */
.ins-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 0 8px;
}
.ins-search-input {
  flex: 1;
  height: 34px;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 0 12px;
  font-size: 13px;
  background: var(--card);
  color: var(--text);
  outline: none;
}
.ins-search-input:focus { border-color: var(--orange); }
.ins-hide-suspicious {
  display: flex; align-items: center; gap: 4px;
  font-size: 11px; color: var(--sub);
  cursor: pointer; user-select: none;
  white-space: nowrap;
}
.ins-hide-suspicious input {
  width: 14px; height: 14px;
  accent-color: var(--orange);
  cursor: pointer;
}
.ins-risk-tag {
  display: inline-block;
  margin-top: 4px;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: 600;
}
.ins-risk-tag.fake {
  background: rgba(244, 91, 115, 0.12);
  color: #F45B73;
  border: 1px solid rgba(244, 91, 115, 0.3);
}
.ins-risk-tag.spam {
  background: rgba(255, 152, 0, 0.12);
  color: #F7931A;
  border: 1px solid rgba(255, 152, 0, 0.3);
}
.ins-view-toggle {
  display: flex;
  gap: 2px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 2px;
}
.ins-view-toggle span {
  width: 30px; height: 30px;
  display: flex; align-items: center; justify-content: center;
  font-size: 14px;
  border-radius: 6px;
  cursor: pointer;
  color: var(--sub);
  transition: all 0.15s;
}
.ins-view-toggle span.active {
  background: var(--orange);
  color: #fff;
}

/* 铭文列表视图 */
.ins-list-view { display: flex; flex-direction: column; gap: 6px; }
.ins-list-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  cursor: pointer;
}
.ins-list-item:active { opacity: 0.75; }
.ins-list-item .ins-thumb {
  width: 44px; height: 44px;
  border-radius: 8px;
  flex-shrink: 0;
  aspect-ratio: auto;
}
.ins-list-item .ins-meta {
  flex: 1; min-width: 0;
}
.ins-meta .ins-name {
  padding: 0; text-align: left;
  font-size: 14px; font-weight: 700;
}
.ins-meta .ins-amount {
  padding: 0; text-align: left;
  margin-top: 2px;
}

/* 链零余额引导 */
.chain-onboard {
  display: flex; flex-direction: column; align-items: center;
  padding: 20px 16px; margin: 8px 0;
  background: linear-gradient(135deg, rgba(247,147,26,0.04), rgba(247,147,26,0.10));
  border: 1px dashed rgba(247,147,26,0.3);
  border-radius: 14px;
}
.co-icon { margin-bottom: 8px; }
.co-text { font-size: 13px; font-weight: 600; color: var(--sub); text-align: center; margin-bottom: 12px; }
.co-btns { display: flex; gap: 8px; }
.co-btn {
  display: flex; align-items: center; gap: 5px;
  padding: 8px 16px; border-radius: 10px;
  background: var(--soft, #F5F5F5); border: 1px solid var(--line);
  font-size: 13px; font-weight: 700; color: var(--text);
  cursor: pointer; -webkit-tap-highlight-color: transparent;
}
.co-btn:active { opacity: 0.7; }
.co-btn.primary {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; border-color: transparent;
}

/* token 列表 */
.token-list { padding: 4px 0 12px; }

/* (2026-05-09 v4) swipe-to-delete: 单行左滑显露删除按钮 */
.tk-swipe-wrap {
  position: relative;
  overflow: hidden;
  border-bottom: 1px solid var(--line);
}
.tk-swipe-delete {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ff4d4f;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  border: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  /* z-index 0: 必须在 .token-item (z-index:1) 下层.
   * 否则未滑动时 delete 按钮会盖在 token-item 右边 80px 内容上,
   * 用户看到一条永久红条覆盖币价 (regression 2026-05-11 P3, 已回滚).
   * 误触跳详情的 bug 已经在 onTokenItemClick 用 suppressClickUntil 解决. */
  z-index: 0;
}
.tk-swipe-delete:active { background: #d93434; }

.token-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 4px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  background: var(--bg, #fff);
  transition: transform 0.25s cubic-bezier(.2,.8,.2,1);
  z-index: 1;
  will-change: transform;
}
.token-item.is-swiping {
  transition: none;  /* 跟手时不要 transition, 避免视觉延迟 */
}
.token-item:active { background: var(--soft, #F5F5F5); }
:root.theme-dark .token-item { background: var(--bg, #0F0F0F); }
.tk-icon {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-weight: 800;
  font-size: 14px;
  flex-shrink: 0;
}
.tk-mid { flex: 1; min-width: 0; }
.tk-name-row { display: flex; align-items: center; gap: 6px; }
.tk-name { font-weight: 700; font-size: 15px; }
.tk-badge {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(0,0,0,0.05);
  color: var(--sub);
  white-space: nowrap;
}
:root.theme-dark .tk-badge { background: rgba(255, 255, 255, 0.08); }
.tk-sub { font-size: 11px; color: var(--sub); margin-top: 2px; }
/* DEMO 链 BTC 行「可用 / 锁定」小字 (余额明细悬停三段) */
.tk-locked-sub {
  font-size: 10px;
  color: var(--sub);
  margin-top: 2px;
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  font-family: 'SF Mono', Menlo, monospace;
}
.tk-locked-sub .tlk-avail { color: var(--green, #19c37d); }
.tk-locked-sub .tlk-locked { color: var(--sub); }
.tk-locked-sub .tlk-dot { opacity: 0.5; }
.tk-right { text-align: right; }
.tk-amt { font-weight: 700; font-size: 14px; font-family: 'SF Mono', Menlo, monospace; }
.tk-fiat { font-size: 11px; color: var(--sub); margin-top: 2px; }
.tk-trade-btn {
  margin-top: 4px;
  padding: 2px 10px;
  font-size: 11px;
  font-weight: 700;
  color: var(--orange);
  background: rgba(247,147,26,0.1);
  border: 1px solid rgba(247,147,26,0.25);
  border-radius: 6px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: all 0.15s;
}
.tk-trade-btn:active { transform: scale(0.95); opacity: 0.8; }

/* (2026-05-09) 代币行右端 − 删除按钮: 与 WalletTokenManagePage 的 .wtm-remove 同款 */
.tk-hide-btn {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  margin-left: 6px;
  border-radius: 50%;
  background: rgba(244, 91, 115, 0.08);
  color: #dc2626;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: all 0.15s;
}
.tk-hide-btn:active { transform: scale(0.9); background: rgba(244, 91, 115, 0.18); }
:root.theme-dark .tk-hide-btn { background: rgba(244, 91, 115, 0.14); }

/* 24h 涨跌 */
.tk-fiat-row { display: flex; align-items: center; gap: 6px; margin-top: 2px; }
.tk-fiat-row .tk-fiat { font-size: 11px; color: var(--sub); margin-top: 0; }
.tk-change {
  font-size: 10px; font-weight: 700; padding: 1px 4px; border-radius: 4px;
  font-family: 'SF Mono', Menlo, monospace;
}
.tk-change.up { color: var(--green); background: rgba(25, 195, 125, 0.1); }
.tk-change.down { color: var(--red); background: rgba(244,91,115,0.1); }

/* 排序 select */
.token-filter-right { display: flex; align-items: center; gap: 8px; }
.token-sort {
  font-size: 12px; font-weight: 600; color: var(--sub);
  background: var(--soft, #F5F5F5); border: 1px solid var(--line);
  border-radius: 6px; padding: 3px 6px; cursor: pointer;
  -webkit-appearance: none; appearance: none;
}

/* 通知角标 */
.ic.notif { position: relative; }
.notif-dot {
  position: absolute; top: 4px; right: 4px;
  width: 7px; height: 7px; border-radius: 50%;
  background: var(--red); border: 1.5px solid var(--bg);
}

/* 安全横幅 */
.security-banner {
  display: flex; align-items: center; gap: 8px;
  padding: 10px 12px; margin-bottom: 8px;
  background: linear-gradient(135deg, rgba(247,147,26,0.08), rgba(247,147,26,0.15));
  border: 1px solid rgba(247,147,26,0.2);
  border-radius: 12px; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.security-banner svg { color: var(--orange); flex-shrink: 0; }

/* DEMO 引导卡 (主网钱包不做 L2 高级功能, 引导到交易所) */
.l2-guide {
  display: flex; align-items: center; gap: 10px;
  margin: 8px 16px;
  padding: 10px 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(255, 91, 155, 0.04));
  border: 1px solid rgba(247, 147, 26, 0.30);
  border-radius: 10px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background 0.15s;
}
.l2-guide:active { background: rgba(247, 147, 26, 0.18); }
.l2-guide-icon {
  width: 28px; height: 28px;
  border-radius: 50%;
  background: var(--orange, #F7931A);
  color: #fff;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.l2-guide-text { flex: 1; min-width: 0; }
.l2-guide-title {
  font-size: 12px; font-weight: 700;
  color: var(--text);
}
.l2-guide-sub {
  font-size: 10px;
  color: var(--sub, #707A8A);
  margin-top: 2px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.l2-guide-arrow {
  font-size: 18px;
  color: var(--orange, #f7931a);
  flex-shrink: 0;
}
.sb-text { font-size: 12px; font-weight: 600; color: var(--text); flex: 1; }
.sb-action { font-size: 12px; font-weight: 700; color: var(--orange); white-space: nowrap; }
.sb-close {
  font-size: 14px; color: var(--sub); cursor: pointer; padding: 2px 4px;
  line-height: 1; font-style: normal;
}

/* 代币长按菜单 */
.tk-menu-overlay {
  position: fixed; inset: 0; z-index: 100;
  background: rgba(0,0,0,0.4); display: flex;
  align-items: flex-end; justify-content: center;
}
.tk-menu {
  width: 100%; max-width: 420px;
  background: var(--card); border-radius: 20px 20px 0 0;
  padding: 20px 16px calc(20px + env(safe-area-inset-bottom, 0px));
}
.tk-menu-header {
  display: flex; align-items: center; gap: 10px;
  margin-bottom: 16px; padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}
.tk-menu-icon {
  width: 36px; height: 36px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  color: #fff; font-weight: 800; font-size: 16px;
}
.tk-menu-name { font-size: 18px; font-weight: 800; }
.tk-menu-actions { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.tk-menu-act {
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  padding: 12px 0; border-radius: 12px; cursor: pointer;
  transition: background 0.15s;
}
.tk-menu-act:active { background: var(--soft, #F5F5F5); }
.tk-menu-act svg { color: var(--text); }
.tk-menu-act span { font-size: 12px; font-weight: 600; color: var(--sub); }

/* fade transition */
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.add-token {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  padding: 14px 0;
  color: var(--sub);
  font-size: 13px;
  cursor: pointer;
}
.add-token .plus {
  width: 22px; height: 22px; border-radius: 50%;
  background: var(--card); border: 1px dashed var(--sub);
  display: flex; align-items: center; justify-content: center;
}

/* 铭文 */
.inscriptions { padding: 8px 0; }

/* 3 列布局 (去交易所 + BRC-20 铭文 + 转账铭文) */
.ins-quick {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  padding: 0 0 14px;
}
.iq-card {
  display: flex; flex-direction: column;
  align-items: center; gap: 8px;
  padding: 14px 8px 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.15s, border-color 0.15s;
}
.iq-card:hover {
  border-color: rgba(247, 147, 26, 0.35);
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.06);
}
.iq-card:active {
  transform: scale(0.96);
  border-color: #f7931a;
}
.iq-ico {
  width: 40px; height: 40px;
  border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
  position: relative;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.08);
}
/* 顶部高光 (iOS 风) */
.iq-ico::before {
  content: '';
  position: absolute; inset: 0;
  border-radius: inherit;
  background: linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 55%);
  pointer-events: none;
}
.iq-mint    { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); box-shadow: 0 4px 12px rgba(247,147,26,0.28); }
.iq-market  { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); box-shadow: 0 4px 12px rgba(247,147,26,0.28); } /* () 紫阴影 → 橙阴影 */
.iq-list    { background: linear-gradient(135deg, #19C37D, #19C37D); box-shadow: 0 4px 12px rgba(25, 195, 125, 0.28); }
.iq-history { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); box-shadow: 0 4px 12px rgba(247,147,26,0.28); } /* () 粉阴影 → 橙阴影 */
/* BRC-20 铭文中心 - 橙→玫红 (BRC-20 招牌橙 + 热门感) */
.iq-trend   { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); box-shadow: 0 4px 12px rgba(247,147,26,0.28); }
.iq-meta {
  display: flex; flex-direction: column;
  align-items: center; gap: 2px;
  width: 100%;
  text-align: center;
}
.iq-text {
  font-size: 13px; font-weight: 700;
  color: var(--text);
  line-height: 1.2;
  text-align: center;
}
.iq-sub {
  font-size: 10px; font-weight: 500;
  color: var(--sub);
  line-height: 1.2;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.iq-badge {
  position: absolute;
  top: -4px; right: -4px;
  min-width: 16px; height: 16px;
  padding: 0 4px;
  background: #f45b73;
  color: #fff;
  border-radius: 99px;
  font-size: 9px; font-weight: 800;
  display: flex; align-items: center; justify-content: center;
  border: 2px solid var(--card);
  font-family: 'SF Mono', Menlo, monospace;
}
.iq-ico { position: relative; }
.ins-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.ins-card {
  border-radius: 10px;
  background: var(--card);
  border: 1px solid var(--line);
  overflow: hidden;
  cursor: pointer;
}
.ins-thumb {
  aspect-ratio: 1/1;
  display: flex;
  align-items: flex-end;
  padding: 8px;
  position: relative;
  overflow: hidden;
}
.ins-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ins-num { color: #fff; font-size: 11px; font-weight: 700; text-shadow: 0 1px 2px rgba(0,0,0,0.3); position: relative; z-index: 1; }
.ins-name {
  padding: 6px 8px 2px;
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ins-amount {
  padding: 0 8px 6px;
  font-size: 11px;
  color: var(--sub);
  text-align: center;
}

/* 铭文集合分组 (通用风格) */
.ins-collections { display: flex; flex-direction: column; gap: 2px; }
.ins-collection {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  overflow: hidden;
  margin-bottom: 6px;
}
.ins-coll-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.ins-coll-header:active { opacity: 0.7; }
.ins-coll-icon {
  width: 40px; height: 40px;
  border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  color: #fff; font-weight: 800; font-size: 16px;
  flex-shrink: 0;
}
.ins-coll-info { flex: 1; min-width: 0; }
.ins-coll-name-row { display: flex; align-items: center; gap: 8px; }
.ins-coll-name { font-weight: 700; font-size: 15px; }
.ins-coll-floor {
  font-size: 10px; font-weight: 700;
  color: #f7931a;
  background: rgba(247,147,26,0.1);
  padding: 1px 6px; border-radius: 4px;
  font-family: 'SF Mono', Menlo, monospace;
}
.ins-coll-change {
  font-size: 10px; font-weight: 700;
  padding: 1px 6px; border-radius: 4px;
  font-family: 'SF Mono', Menlo, monospace;
}
.ins-coll-change.up {
  color: #19c37d;
  background: rgba(25, 195, 125, 0.10);
}
.ins-coll-change.down {
  color: #F45B73;
  background: rgba(244, 91, 115, 0.10);
}
.ins-coll-change.flat {
  color: var(--sub);
  background: rgba(112, 122, 138, 0.10);
}
.ins-coll-sub { font-size: 12px; color: var(--sub); margin-top: 2px; }
.ins-coll-val { color: var(--text); font-weight: 700; margin-left: 4px; }
.ins-coll-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.ins-act-btn {
  padding: 3px 10px;
  font-size: 11px;
  font-weight: 700;
  border-radius: 6px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--text);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: all 0.15s;
}
.ins-act-btn:active { transform: scale(0.95); }
.ins-act-btn.trade { color: var(--orange); border-color: rgba(247,147,26,0.3); background: rgba(247,147,26,0.06); }
.ins-act-btn.send { color: #F7931A; border-color: rgba(247, 147, 26, 0.3); background: rgba(247, 147, 26, 0.06); }
.ins-act-btn.hide {
  font-size: 13px;
  padding: 3px 7px;
  background: rgba(112, 122, 138, 0.08);
  border-color: rgba(112, 122, 138, 0.2);
}
.ins-act-btn.hide:hover { background: rgba(112, 122, 138, 0.15); }
.ins-coll-chevron {
  transition: transform 0.2s ease;
  color: var(--sub);
}
.ins-coll-chevron.expanded { transform: rotate(180deg); }
.ins-coll-items {
  border-top: 1px solid var(--line);
}
.ins-coll-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px 10px 28px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.ins-coll-item:not(:last-child) { border-bottom: 1px solid var(--line); }
.ins-coll-item:active { background: rgba(0,0,0,0.02); }
.ins-coll-item-thumb {
  width: 36px; height: 36px;
  border-radius: 8px;
  overflow: hidden;
  position: relative;
  flex-shrink: 0;
}
.ins-coll-item-thumb img {
  width: 100%; height: 100%; object-fit: cover;
  position: absolute; inset: 0;
}
.ins-coll-item-info { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; }
.ins-coll-item-id { font-size: 13px; font-weight: 600; font-family: 'SF Mono', Menlo, monospace; }
.ins-coll-item-amt { font-size: 12px; color: var(--sub); }
.ins-coll-item-arrow { flex-shrink: 0; }

/* collapse transition */
.collapse-enter-active { transition: all 0.2s ease-out; overflow: hidden; }
.collapse-leave-active { transition: all 0.15s ease-in; overflow: hidden; }
.collapse-enter-from, .collapse-leave-to { max-height: 0; opacity: 0; }
.collapse-enter-to, .collapse-leave-from { max-height: 500px; opacity: 1; }

/* empty state SVG */
.empty-svg { margin-bottom: 12px; opacity: 0.5; }

/* defi */
.defi { display: flex; flex-direction: column; gap: 10px; padding: 8px 0; }
.defi-overview {
  background: var(--card); border: 1px solid var(--line); border-radius: 14px;
  padding: 16px; margin-bottom: 4px;
}
.defi-ov-label { font-size: 12px; color: var(--sub); margin-bottom: 4px; }
.defi-ov-val { font-size: 24px; font-weight: 800; }

.defi-protocol {
  display: flex; align-items: center; gap: 12px;
  background: var(--card); border: 1px solid var(--line); border-radius: 14px;
  padding: 14px 12px; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: border-color 0.15s;
}
.defi-protocol:active { border-color: var(--orange); }
.dp-left { display: flex; align-items: center; gap: 10px; flex: 1; min-width: 0; }
.dp-icon {
  width: 40px; height: 40px; border-radius: 12px;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
}
.dp-info { flex: 1; min-width: 0; }
.dp-name-row { display: flex; align-items: center; gap: 6px; }
.dp-name { font-size: 14px; font-weight: 700; }
.dp-hot {
  font-size: 9px; font-weight: 800; color: #fff;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  padding: 1px 5px; border-radius: 4px; letter-spacing: 0.5px;
}
.dp-desc { font-size: 11px; color: var(--sub); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dp-tvl { font-size: 10px; color: var(--sub); margin-top: 2px; font-weight: 600; font-family: 'SF Mono', Menlo, monospace; }
.dp-right { text-align: right; flex-shrink: 0; margin-right: 4px; }
.dp-apy { font-size: 16px; font-weight: 800; color: #19C37D; }
.dp-label { font-size: 10px; color: var(--sub); }
.dp-arrow { flex-shrink: 0; }

.defi-empty-hint {
  display: flex; align-items: center; gap: 6px;
  font-size: 12px; color: var(--sub); padding: 8px 4px;
}

/* tx 历史 */
.history { padding: 4px 0 12px; }
.tx-filter-row {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
}
.tx-export-btn {
  width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--line);
  background: var(--card); display: flex; align-items: center; justify-content: center;
  cursor: pointer; color: var(--sub); flex-shrink: 0;
  -webkit-tap-highlight-color: transparent;
}
.tx-export-btn:active { background: var(--soft, #F5F5F5); }
.tx-filter-chips {
  display: flex; gap: 8px; padding: 4px 0 10px; overflow-x: auto; white-space: nowrap;
}
.tx-filter-chips span {
  font-size: 12px; font-weight: 600; padding: 5px 14px;
  border-radius: 999px; background: var(--card); border: 1px solid var(--line);
  color: var(--sub); cursor: pointer; -webkit-tap-highlight-color: transparent;
  transition: all 0.15s;
}
.tx-filter-chips span.active {
  background: var(--text); color: var(--bg); border-color: var(--text);
}
.tx-date-header {
  font-size: 12px; font-weight: 700; color: var(--sub);
  padding: 10px 4px 4px; border-bottom: 1px solid var(--line); margin-bottom: 2px;
}
.tx-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 4px;
  cursor: pointer;
  border-bottom: 1px solid rgba(0,0,0,0.04);
}
.tx-icon {
  width: 36px; height: 36px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 16px; font-weight: 700;
  flex-shrink: 0;
  position: relative;
}
.tx-icon.send { background: rgba(244,91,115,0.12); color: var(--red); }
.tx-icon.receive { background: rgba(25, 195, 125, 0.12); color: var(--green); }
.tx-icon.swap { background: rgba(247, 147, 26, 0.12); color: var(--blue); }
/* 2026-05-13: BTC 资产专用 — 透明背景, 由 logo 自带橙色填满圆形. */
.tx-icon.asset-btc { background: transparent; }
.tx-asset-logo {
  width: 100%; height: 100%; border-radius: 50%; object-fit: cover;
  display: block;
}
/* 右下角小角标 (8x8): send=红 ↑ / receive=绿 ↓, 标方向. */
.tx-dir-badge {
  position: absolute;
  right: -2px; bottom: -2px;
  width: 16px; height: 16px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  border: 2px solid var(--card-bg, #fff);
  pointer-events: none;
}
.tx-dir-badge.send { background: var(--red, #f45b73); color: #fff; }
.tx-dir-badge.receive { background: var(--green, #19c37d); color: #fff; }
.tx-mid { flex: 1; min-width: 0; }
.tx-title { font-weight: 700; font-size: 14px; }
.tx-time { font-size: 11px; color: var(--sub); margin-top: 2px; }
.tx-right { text-align: right; }
.tx-amt { font-weight: 700; font-size: 14px; font-family: 'SF Mono', Menlo, monospace; }
.tx-amt.up { color: var(--green); }
.tx-amt.down { color: var(--red); }
.tx-status { font-size: 11px; margin-top: 2px; }
.tx-status.confirmed { color: var(--green); }
.tx-status.pending { color: #F7931A; }

/* 空态 (通用风格) */
.empty-state {
  text-align: center;
  padding: 48px 20px 32px;
}
.empty-ico {
  font-size: 44px;
  margin-bottom: 12px;
  opacity: 0.7;
}
.empty-title {
  font-size: 15px;
  font-weight: 800;
  color: var(--text);
  margin-bottom: 6px;
}
.empty-sub {
  font-size: 13px;
  color: var(--sub);
  line-height: 1.5;
}
.empty-action {
  margin-top: 12px;
  padding: 8px 20px;
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  background: var(--orange);
  border: none;
  border-radius: 8px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: all 0.15s;
}
.empty-action:active { transform: scale(0.96); opacity: 0.85; }

/* 复制 Toast */
.copy-toast {
  position: fixed;
  top: 72px;
  left: 50%;
  transform: translateX(-50%);
  background: var(--card);
  border: 1px solid var(--line);
  padding: 10px 20px;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 700;
  box-shadow: 0 8px 24px rgba(0,0,0,0.12);
  z-index: 200;
}
.toast-fade-enter-active { transition: all 0.25s ease-out; }
.toast-fade-leave-active { transition: all 0.2s ease-in; }
.toast-fade-enter-from { opacity: 0; transform: translateX(-50%) translateY(-8px); }
.toast-fade-leave-to { opacity: 0; transform: translateX(-50%) translateY(-8px); }

/* QR 弹层 */
.qr-modal {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.qr-card {
  background: var(--card);
  border-radius: 16px;
  padding: 24px;
  width: 100%;
  max-width: 320px;
  text-align: center;
  color: var(--text);
}
.qr-title { font-weight: 800; font-size: 16px; margin-bottom: 16px; }
.qr-box {
  width: 200px;
  height: 200px;
  background: var(--soft);
  border-radius: 12px;
  margin: 0 auto 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.qr-art { font-size: 80px; color: var(--text); }
.qr-addr {
  font-family: 'SF Mono', Menlo, monospace;
  font-size: 12px;
  color: var(--sub);
  word-break: break-all;
  padding: 0 8px;
  margin-bottom: 12px;
}
.qr-copy, .qr-close {
  display: block;
  width: 100%;
  padding: 12px;
  border-radius: 10px;
  border: none;
  font-weight: 700;
  font-size: 14px;
  cursor: pointer;
  margin-bottom: 8px;
}
.qr-copy { background: var(--orange); color: #fff; }
.qr-close { background: var(--bg); color: var(--text); }
.qr-canvas { display: block; margin: 0 auto; border-radius: 8px; }

/* Sheet overlay (底部弹出) */
.sheet-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 100;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

/* 铭文操作 Sheet */
.ins-sheet {
  width: 100%;
  background: var(--card);
  border-radius: 20px 20px 0 0;
  padding: 0 16px calc(16px + env(safe-area-inset-bottom, 0px));
}
.ins-sheet-bar {
  width: 36px; height: 4px; border-radius: 2px;
  background: var(--line); margin: 10px auto 16px;
}
.ins-sheet-header {
  display: flex; align-items: center; gap: 12px;
  padding-bottom: 16px; border-bottom: 1px solid var(--line);
}
.ins-sheet-thumb {
  width: 52px; height: 52px; border-radius: 12px; overflow: hidden;
  position: relative; flex-shrink: 0;
}
.ins-sheet-thumb .ins-img {
  position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
}
.ins-sheet-info { flex: 1; }
.ins-sheet-name { font-weight: 800; font-size: 16px; }
.ins-sheet-amt { font-size: 13px; color: var(--sub); margin-top: 2px; }
.ins-sheet-actions {
  display: grid; grid-template-columns: 1fr 1fr 1fr;
  gap: 8px; padding: 16px 0;
}
.ins-sheet-btn {
  display: flex; align-items: center; justify-content: center;
  gap: 6px; padding: 14px 0;
  background: var(--soft, #F5F5F5);
  border: 1px solid var(--line);
  border-radius: 12px; font-size: 14px; font-weight: 700;
  color: var(--text); cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.ins-sheet-btn:active { opacity: 0.7; }
.ins-sheet-btn-primary {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; border-color: transparent;
}
.ins-sheet-svg {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

/* 钱包切换 Sheet */
.ws-overlay {
  position: fixed; inset: 0; z-index: 100;
  background: rgba(0,0,0,0.45);
  display: flex; align-items: flex-end; justify-content: center;
}
.ws-sheet {
  width: 100%; max-width: 420px;
  background: var(--card); border-radius: 20px 20px 0 0;
  padding: 12px 16px calc(16px + env(safe-area-inset-bottom, 0px));
}
.ws-bar {
  width: 36px; height: 4px; border-radius: 2px;
  background: var(--line); margin: 0 auto 12px;
}
.ws-title { font-size: 16px; font-weight: 800; margin-bottom: 12px; text-align: center; }
.ws-list { margin-bottom: 12px; }
.ws-item {
  display: flex; align-items: center; gap: 10px;
  padding: 12px; border-radius: 12px;
  background: var(--soft, #F5F5F5);
  border: 1.5px solid transparent;
}
.ws-item.active { border-color: var(--green); }
.ws-avatar {
  width: 40px; height: 40px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
}
.ws-info { flex: 1; min-width: 0; }
.ws-name { font-size: 14px; font-weight: 700; }
.ws-addr { font-size: 11px; color: var(--sub); font-family: 'SF Mono', Menlo, monospace; }
.ws-actions {
  display: flex; gap: 8px;
  border-top: 1px solid var(--line);
  padding-top: 12px;
}
.ws-btn {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px;
  padding: 10px 0; border-radius: 10px;
  background: var(--soft, #F5F5F5); border: none;
  font-size: 13px; font-weight: 600; color: var(--text);
  cursor: pointer; -webkit-tap-highlight-color: transparent;
}
.ws-btn:active { opacity: 0.7; }
</style>
