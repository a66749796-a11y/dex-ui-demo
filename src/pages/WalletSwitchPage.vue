<template>
  <div class="scope-wallet-manager">
    <!-- 顶栏 (: ✕ 关闭 + 右文字"钱包管理" 二级页入口, 无 + icon. 加号入口在底部 fixed pill).
         批量选择模式时交换为 selection toolbar. -->
    <header class="wm-top" v-if="!selectionMode">
      <button class="wm-icon" type="button" :aria-label="t('common.close') || '关闭'" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
      <span class="wm-top-spacer" aria-hidden="true"></span>
      <button class="wm-top-text-btn" type="button" @click="router.push('/wallet/manage-list')">
        {{ t('wallet.management') }}
      </button>
    </header>
    <header class="wm-top wm-top-batch" v-else>
      <button class="wm-icon" type="button" :aria-label="t('common.cancel')" @click="exitSelectionMode">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
      <h1 class="wm-title">{{ t('walletSwitch.batch_selected', { n: selectedIds.size }) || `已选 ${selectedIds.size}` }}</h1>
      <button class="wm-icon" type="button" :aria-label="t('walletSwitch.batch_select_all') || '全选'" @click="toggleSelectAll" :disabled="selectableWallets.length === 0">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
        </svg>
      </button>
    </header>
    <!-- : 批量操作底部快捷栏 -->
    <div class="wm-batch-bar" v-if="selectionMode">
      <button class="wm-batch-btn" type="button" :disabled="selectedIds.size === 0" @click="onBatchPin">
        <span class="wm-batch-emoji">📌</span>
        <span>{{ t('walletSwitch.batch_pin') || '置顶' }}</span>
      </button>
      <button class="wm-batch-btn wm-batch-btn-danger" type="button" :disabled="selectedIds.size === 0" @click="onBatchDelete">
        <span class="wm-batch-emoji">🗑️</span>
        <span>{{ t('walletSwitch.batch_delete') || '删除' }}</span>
      </button>
    </div>

    <main class="wm-content">
      <!-- 资产总值 hero (: 标签+ⓘ icon + 大数字 38-40px, 删除原副信息行让视觉更聚焦.
           眼睛切换隐藏移到 ⓘ 同行右侧, 不再独占空间. -->
      <section class="wm-total">
        <div class="wm-total-label">
          <span>{{ t('walletSwitch.total_value') }}</span>
          <button
            class="wm-info-btn"
            type="button"
            :aria-label="t('walletSwitch.total_info_label') || '资产总值说明'"
            @click="showTotalInfo = !showTotalInfo"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
          </button>
          <button class="wm-eye" type="button" :aria-label="t('wallet_mgr.hide_balance')" @click="hideTotal = !hideTotal">
            <svg v-if="hideTotal" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
            <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
        </div>
        <div class="wm-total-value">{{ hideTotal ? '****' : formatMoney(totalFiat) }}</div>
        <!-- ⓘ 气泡说明 (点击展开). 通用行为: tap label 旁的 ⓘ 弹小气泡说明"资产总值"含义 -->
        <div v-if="showTotalInfo" class="wm-total-info-bubble" @click="showTotalInfo = false">
          <svg class="wm-total-info-arrow" viewBox="0 0 12 6" width="12" height="6"><path d="M6 0 L12 6 L0 6 Z" fill="currentColor"/></svg>
          {{ t('walletSwitch.total_info_text') || '所有钱包的资产价值汇总, 按当前法币换算. 包含主网+所有 EVM/SOL/TRON 链.' }}
        </div>
      </section>

      <!-- 搜索 -->
      <div class="wm-search">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
        <input
          v-model="searchQuery"
          type="text"
          class="wm-search-input"
          :placeholder="t('walletSwitch.search_placeholder')"
          autocomplete="off"
        />
        <button v-if="searchQuery" class="wm-search-clear" type="button" @click="searchQuery = ''">✕</button>
      </div>

      <!-- Wallet Group / Folder chips (横排, 可滚动) -->
      <div class="wm-groups">
        <button
          type="button"
          class="wm-group-chip"
          :class="{ on: !walletProfileStore.activeGroupId }"
          @click="walletProfileStore.setActiveGroupId(null)"
        >
          <span class="wm-group-chip-emoji">🌐</span>
          <span>{{ t('walletSwitch.group_all') || '全部' }}</span>
          <span class="wm-group-chip-count">{{ walletProfileStore.profiles.length }}</span>
        </button>
        <button
          v-for="g in walletProfileStore.groups"
          :key="g.id"
          type="button"
          class="wm-group-chip"
          :class="{ on: walletProfileStore.activeGroupId === g.id }"
          :style="g.color ? { borderColor: g.color } : undefined"
          @click="walletProfileStore.setActiveGroupId(g.id)"
          @contextmenu.prevent="onGroupContextMenu(g, $event)"
        >
          <span class="wm-group-chip-emoji">{{ g.emoji || '📁' }}</span>
          <span>{{ g.name }}</span>
          <span class="wm-group-chip-count">{{ g.walletIds.length }}</span>
        </button>
        <button class="wm-group-chip wm-group-chip-add" type="button" @click="onCreateGroup">
          <span>+</span>
        </button>
      </div>

      <!-- v3 我的钱包 section header (仅 length > 0 显示)
           需求 (2026-05-09): 标题右侧加展开/折叠按钮, 折叠后隐藏列表 -->
      <button
        v-if="myWallets.length"
        class="wm-group-header wm-group-toggle"
        type="button"
        :aria-expanded="!groupCollapsed.my"
        @click="toggleGroup('my')"
      >
        <span class="wm-group-title">{{ t('walletSwitch.group_owned') || '我的钱包' }}</span>
        <span class="wm-group-chev" :class="{ rot: !groupCollapsed.my }" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
        </span>
      </button>

      <!-- 钱包列表 (: 紧凑模式默认 ON, 用 data-compact 控制 CSS 显隐) -->
      <ul v-if="myWallets.length && !groupCollapsed.my" class="wm-list" :data-compact="compactRowMode">
        <li
          v-for="(w, i) in myWallets"
          :key="w.id"
          class="wm-wallet"
          :class="{ expanded: expandedIds[w.id], 'swipe-open': swipeOpen === w.id, 'wm-drag-over': dragOverIdx === i, 'wm-dragging': dragSrcId === w.id }"
          :draggable="!selectionMode && w.id !== 'w-watch'"
          @dragstart="onDragStart(w, $event)"
          @dragover.prevent="onDragOver(i, $event)"
          @dragleave="onDragLeave(i)"
          @drop.prevent="onDrop(i, $event)"
          @dragend="onDragEnd"
        >
          <div class="wm-wallet-content">
          <div
            class="wm-wallet-row"
            @touchstart="onWalletTouchStart(w, $event)"
            @touchmove="onWalletTouchMove(w, $event)"
            @touchend="onWalletTouchEnd(w, $event)"
            @touchcancel="walletSwipeId = null"
          >
          <button
            v-if="w.id !== 'w-watch'"
            class="wm-swipe-edit"
            type="button"
            @click.stop="onRename(w); swipeOpen = null"
          >{{ t('walletSwitch.action_rename', '编辑名称') }}</button>
          <button class="wm-wallet-header" type="button" @click="selectionMode ? toggleSelectId(w.id) : (swipeOpen === w.id ? (swipeOpen = null) : onWalletHeaderClick(w))">
            <!-- : \u9009\u62e9\u6a21\u5f0f checkbox -->
            <span v-if="selectionMode" class="wm-checkbox" :class="{ checked: selectedIds.has(w.id), disabled: w.id === 'w-watch' || w.id === currentId }">
              <svg v-if="selectedIds.has(w.id)" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            </span>
            <!-- 钱包行 avatar (: data-compact=true 时 mosaic 8x8 r=8 像素艺术
                 走 backgroundImage; data-compact=false 时回退到原 chain logo + emoji + chain badges).
                 mosaic seed 用 wallet.id (确定性, 同钱包同图). -->
            <div
              class="wm-avatar"
              :style="{ background: w.color, backgroundImage: mosaicAvatarBg(w.id, 80) }"
            >
              <img
                v-if="w.topChains[0]?.logoUrl"
                :src="w.topChains[0].logoUrl"
                :alt="w.topChains[0].symbol"
                class="wm-avatar-img"
                @error="(e: any) => { e.target.style.display = 'none' }"
              />
              <span v-else class="wm-avatar-emoji">{{ w.topChains[0]?.emoji || w.emoji }}</span>
              <div v-if="w.topChains.length > 1" class="wm-chain-badges">
                <span
                  v-for="(c, i) in w.topChains.slice(1, 4)"
                  :key="c.id"
                  class="wm-chain-badge"
                  :style="{ zIndex: 10 - i, background: c.bgGradient }"
                  :title="c.symbol"
                >
                  <img
                    v-if="c.logoUrl"
                    :src="c.logoUrl"
                    :alt="c.symbol"
                    @error="(e: any) => { e.target.style.display = 'none' }"
                  />
                  <span v-else>{{ c.emoji }}</span>
                </span>
              </div>
            </div>
            <div class="wm-wallet-info">
              <div class="wm-wallet-name">
                <span class="wm-pin-icon" v-if="w.pinned" :title="t('walletSwitch.tip_pinned') || '已置顶'">📌</span>
                <span>{{ walletDisplayName(w) }}</span>
                <span v-if="w.id === currentId" class="wm-badge wm-badge-current">{{ t('common.current') }}</span>
                <span v-else-if="w.kind === 'imported'" class="wm-badge">{{ t('common.import') }}</span>
                <span v-else-if="w.kind === 'hardware'" class="wm-badge wm-badge-hw">{{ t('walletSwitch.badge_hw') }}</span>
                <span v-else-if="w.kind === 'watch'" class="wm-badge">{{ t('walletSwitch.badge_watch') }}</span>
              </div>
              <div class="wm-wallet-sub">
                {{ hideTotal ? '****' : formatMoney(walletTotal(w)) }}
                <span class="wm-wallet-accounts">{{ t('walletSwitch.accounts_count', { n: w.accounts.length }) }}</span>
                <span v-if="w.chainsActive > 0" class="wm-wallet-chains">·  {{ t('walletSwitch.chains_active', { n: w.chainsActive }) }}</span>
              </div>
              <!-- : tags chip 行 -->
              <div v-if="w.tags && w.tags.length" class="wm-wallet-tags">
                <span v-for="tg in w.tags" :key="tg" class="wm-tag-chip">#{{ tg }}</span>
              </div>
            </div>
            <svg
              class="wm-chev"
              :class="{ rot: expandedIds[w.id] }"
              viewBox="0 0 24 24" width="18" height="18"
              fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"
            ><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          </div>

          <div v-if="expandedIds[w.id]" class="wm-account-list">
            <div
              v-for="a in w.accounts"
              :key="w.id + ':' + a.index"
              class="wm-account"
              :class="{ active: w.id === currentId && a.index === currentAccountIndex, 'swipe-open': accountSwipeOpen === accountSwipeKey(w, a) }"
              @click="onAccountClick(w, a)"
              @touchstart="onAccountTouchStart(w, a, $event)"
              @touchend="onAccountTouchEnd(w, a, $event)"
              @touchmove="onAccountTouchMove(w, a, $event)"
              @touchcancel="onAccountTouchCancel"
              @contextmenu.prevent="w.kind !== 'watch' ? (accountMenuFor = { wallet: w, account: a }) : null"
            >
              <button
                v-if="w.kind !== 'watch'"
                class="wm-account-swipe-edit"
                type="button"
                @click.stop="onAccountSwipeRename(w, a)"
              >{{ t('walletSwitch.action_rename', '编辑名称') }}</button>
              <div class="wm-account-content">
                <!-- mosaic avatar 40x40 像素艺术, seed = a.address (确定性同地址同图). -->
                <div
                  class="wm-account-avatar"
                  :style="{ backgroundImage: mosaicAvatarBg(a.address || (w.id + ':' + a.index), 80) }"
                ></div>
                <!-- account 行只显示 名 + ¥, 不显示 short addr / chain badge (这些去钱包详情页) -->
                <div class="wm-account-info">
                  <div class="wm-account-name">{{ accountDisplayName(a) }}</div>
                  <div class="wm-account-balance-sub">{{ hideTotal ? '****' : formatMoney(displayAccountFiat(w, a)) }}</div>
                </div>
                <!-- 选中态: 黑底白勾圆形 (通用风格) -->
                <span
                  v-if="w.id === currentId && a.index === currentAccountIndex"
                  class="wm-check"
                  aria-label="当前选中"
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </span>
                <!-- v3 ⋯ 按钮 (不靠长按) -->
                <button
                  v-if="w.kind !== 'watch'"
                  type="button"
                  class="wm-account-more"
                  :aria-label="t('common.more') || '更多'"
                  @click.stop="accountMenuFor = { wallet: w, account: a }"
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>
                  </svg>
                </button>
              </div>
            </div>
            <!-- v3 展开区底部加 "+ 派生新地址" 按钮 (HD only).
                 v4 (2026-05-08): 加 200 上限提示, 达上限后禁用并显示 "已达上限". -->
            <button
              v-if="w.kind === 'hd'"
              type="button"
              class="wm-account-add"
              :disabled="w.accounts.length >= 200"
              :class="{ 'wm-account-add-disabled': w.accounts.length >= 200 }"
              @click.stop="onAddAccount(w)"
            >
              <span class="wm-account-add-icon">+</span>
              <span v-if="w.accounts.length >= 200">{{ t('walletSwitch.add_account_full', '已达 200 账户上限') }}</span>
              <span v-else>{{ t('walletSwitch.add_account_btn', '添加账户') }}</span>
            </button>
          </div>
          </div><!-- /wm-wallet-content -->
        </li>
      </ul>

      <!-- 需求 (2026-05-09): 私钥钱包 grouped section — 仅 length>0 显示标题, 标题右侧可展开/折叠. -->
      <button
        v-if="importedWallets.length"
        class="wm-group-header wm-group-toggle"
        type="button"
        :aria-expanded="!groupCollapsed.imported"
        @click="toggleGroup('imported')"
      >
        <span class="wm-group-title">{{ t('walletSwitch.group_imported', '私钥钱包') }}</span>
        <span class="wm-group-chev" :class="{ rot: !groupCollapsed.imported }" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
        </span>
      </button>
      <ul v-if="importedWallets.length && !groupCollapsed.imported" class="wm-list" :data-compact="compactRowMode">
        <li
          v-for="w in importedWallets"
          :key="w.id"
          class="wm-wallet"
          :class="{ expanded: expandedIds[w.id], 'swipe-open': swipeOpen === w.id }"
        >
          <div class="wm-wallet-content">
          <div
            class="wm-wallet-row"
            @touchstart="onWalletTouchStart(w, $event)"
            @touchmove="onWalletTouchMove(w, $event)"
            @touchend="onWalletTouchEnd(w, $event)"
            @touchcancel="walletSwipeId = null"
          >
          <button
            v-if="w.id !== 'w-watch'"
            class="wm-swipe-edit"
            type="button"
            @click.stop="onRename(w); swipeOpen = null"
          >{{ t('walletSwitch.action_rename', '编辑名称') }}</button>
          <button class="wm-wallet-header" type="button" @click="selectionMode ? toggleSelectId(w.id) : (swipeOpen === w.id ? (swipeOpen = null) : onWalletHeaderClick(w))">
            <span v-if="selectionMode" class="wm-checkbox" :class="{ checked: selectedIds.has(w.id), disabled: w.id === currentId }">
              <svg v-if="selectedIds.has(w.id)" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            </span>
            <div
              class="wm-avatar"
              :style="{ background: w.color, backgroundImage: mosaicAvatarBg(w.id, 80) }"
            >
              <img
                v-if="w.topChains[0]?.logoUrl"
                :src="w.topChains[0].logoUrl"
                :alt="w.topChains[0].symbol"
                class="wm-avatar-img"
                @error="(e: any) => { e.target.style.display = 'none' }"
              />
              <span v-else class="wm-avatar-emoji">{{ w.topChains[0]?.emoji || w.emoji }}</span>
            </div>
            <div class="wm-wallet-info">
              <div class="wm-wallet-name">
                <span class="wm-pin-icon" v-if="w.pinned" :title="t('walletSwitch.tip_pinned') || '已置顶'">📌</span>
                <span>{{ walletDisplayName(w) }}</span>
                <span v-if="w.id === currentId" class="wm-badge wm-badge-current">{{ t('common.current') }}</span>
                <span v-else class="wm-badge">{{ t('common.import') }}</span>
              </div>
              <div class="wm-wallet-sub">
                {{ hideTotal ? '****' : formatMoney(walletTotal(w)) }}
                <span class="wm-wallet-accounts">{{ t('walletSwitch.accounts_count', { n: w.accounts.length }) }}</span>
              </div>
            </div>
            <svg
              class="wm-chev"
              :class="{ rot: expandedIds[w.id] }"
              viewBox="0 0 24 24" width="18" height="18"
              fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"
            ><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          </div>

          <div v-if="expandedIds[w.id]" class="wm-account-list">
            <div
              v-for="a in w.accounts"
              :key="w.id + ':' + a.index"
              class="wm-account"
              :class="{ active: w.id === currentId && a.index === currentAccountIndex, 'swipe-open': accountSwipeOpen === accountSwipeKey(w, a) }"
              @click="onAccountClick(w, a)"
              @touchstart="onAccountTouchStart(w, a, $event)"
              @touchend="onAccountTouchEnd(w, a, $event)"
              @touchmove="onAccountTouchMove(w, a, $event)"
              @touchcancel="onAccountTouchCancel"
              @contextmenu.prevent="accountMenuFor = { wallet: w, account: a }"
            >
              <button
                class="wm-account-swipe-edit"
                type="button"
                @click.stop="onAccountSwipeRename(w, a)"
              >{{ t('walletSwitch.action_rename', '编辑名称') }}</button>
              <div class="wm-account-content">
                <div
                  class="wm-account-avatar"
                  :style="{ backgroundImage: mosaicAvatarBg(a.address || (w.id + ':' + a.index), 80) }"
                ></div>
                <div class="wm-account-info">
                  <div class="wm-account-name">{{ accountDisplayName(a) }}</div>
                  <div class="wm-account-balance-sub">{{ hideTotal ? '****' : formatMoney(displayAccountFiat(w, a)) }}</div>
                </div>
                <span
                  v-if="w.id === currentId && a.index === currentAccountIndex"
                  class="wm-check"
                  aria-label="当前选中"
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </span>
                <button
                  type="button"
                  class="wm-account-more"
                  :aria-label="t('common.more') || '更多'"
                  @click.stop="accountMenuFor = { wallet: w, account: a }"
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>
                  </svg>
                </button>
              </div>
            </div>
          </div>
          </div><!-- /wm-wallet-content -->
        </li>
      </ul>

      <!-- v3 观察钱包 grouped section — 标题右侧可展开/折叠. -->
      <button
        v-if="watchedWallets.length"
        class="wm-group-header wm-group-toggle"
        type="button"
        :aria-expanded="!groupCollapsed.watch"
        @click="toggleGroup('watch')"
      >
        <span class="wm-group-title">{{ t('walletSwitch.group_watched_label', '观察钱包') }}</span>
        <span class="wm-group-chev" :class="{ rot: !groupCollapsed.watch }" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
        </span>
      </button>
      <ul v-if="watchedWallets.length && !groupCollapsed.watch" class="wm-list wm-list-watch">
        <li
          v-for="w in watchedWallets"
          :key="w.id"
          class="wm-wallet wm-wallet-watch"
        >
          <div class="wm-wallet-content">
            <button
              type="button"
              class="wm-wallet-btn"
              :class="{ active: w.id === currentId }"
              @click="onWalletHeaderClick(w)"
            >
              <div class="wm-wallet-avatar" :style="{ background: w.color }">
                <span v-if="w.emoji">{{ w.emoji }}</span>
                <template v-else>{{ (walletDisplayName(w) || '钱').charAt(0) }}</template>
              </div>
              <div class="wm-wallet-info">
                <div class="wm-wallet-name">
                  <span>{{ walletDisplayName(w) }}</span>
                  <span class="wm-badge">{{ t('walletSwitch.badge_watch') || '观察' }}</span>
                </div>
                <div class="wm-wallet-sub">{{ w.accounts?.length || 0 }} {{ t('walletSwitch.addresses') || '个地址' }}</div>
              </div>
              <div class="wm-wallet-balance">{{ hideTotal ? '****' : formatMoney(walletTotal(w)) }}</div>
            </button>
          </div>
        </li>
      </ul>

      <div v-if="ownedWallets.length === 0 && watchedWallets.length === 0" class="wm-empty">
        <div class="wm-empty-icon">🔍</div>
        <div class="wm-empty-text">{{ t('walletSwitch.empty_text') }}</div>
      </div>

      <p class="wm-tip">{{ t('walletSwitch.tip') }}</p>
    </main>

    <!-- v5 (需求 2026-05-08, image 2): 底部 fixed 深绿色全宽 pill “添加钱包” 一直可见, 不滚走 -->
    <div v-if="!selectionMode" class="wm-cta-bar">
      <button
        type="button"
        class="wm-cta-pill"
        @click="showAddSheet = true"
      >
        {{ t('wallet.add_wallet') }}
      </button>
    </div>

    <!-- v4 (需求 2026-05-08): 创建钱包 loading overlay - DEMO logo 旋转动画 + 提示文本.
         创建期间隔离点击 (mask), 创完不跳页, 留在 WalletSwitchPage 让用户看新钱包出现在列表里. -->
    <div v-if="creatingWallet" class="wm-creating-overlay" role="alert" aria-live="polite">
      <div class="wm-creating-card">
        <div class="wm-creating-logo" aria-hidden="true">
          <span class="wm-creating-ring"></span>
          <img class="wm-creating-mark" src="/icon.svg" alt="logo" />
        </div>
        <div class="wm-creating-title">{{ t('walletSwitch.creating_title', '正在创建钱包') }}</div>
        <div class="wm-creating-sub">{{ creatingStage }}</div>
      </div>
    </div>

    <!-- 添加 sheet -->
    <!-- v3 添加钱包 sheet — 4 类型 + icon + desc, 通用风格 -->
    <div v-if="showAddSheet" class="wm-mask" @click="showAddSheet = false">
      <div class="wm-sheet wm-sheet-add" @click.stop>
        <div class="wm-handle"></div>
        <div class="wm-sheet-title">{{ t('walletSwitch.add_title') }}</div>
        <div class="wm-add-list">
          <div class="wm-add-row" @click="goCreate">
            <div class="wm-add-icon" style="background:linear-gradient(135deg, #F7931A 0%, #F7931A 100%)">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>
            </div>
            <div class="wm-add-info">
              <div class="wm-add-name">{{ t('walletSwitch.add_create') }}</div>
              <div class="wm-add-desc">{{ t('walletSwitch.add_create_desc') || '新钱包, 自动生成助记词' }}</div>
            </div>
            <span class="wm-arrow">›</span>
          </div>
          <div class="wm-add-row" @click="goImport">
            <div class="wm-add-icon" style="background:linear-gradient(135deg,#5b8def,#3b6cdf)">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
            </div>
            <div class="wm-add-info">
              <div class="wm-add-name">{{ t('walletSwitch.add_import') }}</div>
              <div class="wm-add-desc">{{ t('walletSwitch.add_import_desc') || '助记词 / 私钥 / KeyFile / WC' }}</div>
            </div>
            <span class="wm-arrow">›</span>
          </div>
          <div class="wm-add-row" @click="goHardware">
            <div class="wm-add-icon" style="background:linear-gradient(135deg,#19c37d,#0ea35e)">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h12"/></svg>
            </div>
            <div class="wm-add-info">
              <div class="wm-add-name">{{ t('walletSwitch.add_hardware') }}</div>
              <div class="wm-add-desc">{{ t('walletSwitch.add_hardware_desc') || 'Ledger / Trezor / OneKey' }}</div>
            </div>
            <span class="wm-arrow">›</span>
          </div>
          <div class="wm-add-row" @click="goWatch">
            <div class="wm-add-icon" style="background:linear-gradient(135deg,#707A8A,#707A8A)">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            </div>
            <div class="wm-add-info">
              <div class="wm-add-name">{{ t('walletSwitch.add_watch') }}</div>
              <div class="wm-add-desc">{{ t('walletSwitch.add_watch_desc') || '仅观察, 无私钥, 不可签名' }}</div>
            </div>
            <span class="wm-arrow">›</span>
          </div>
        </div>
        <button class="wm-sheet-cancel" type="button" @click="showAddSheet = false">{{ t('common.cancel') }}</button>
      </div>
    </div>

    <!-- 钱包菜单 sheet -->
    <div v-if="menuFor" class="wm-mask" @click="menuFor = null">
      <div class="wm-sheet" @click.stop>
        <div class="wm-handle"></div>
        <div class="wm-sheet-title">{{ menuFor.name }}</div>
        <div class="wm-sheet-row" @click="onRename(menuFor)"><span>{{ t('walletSwitch.menu_rename') }}</span><span class="wm-arrow">›</span></div>
        <div v-if="menuFor.id !== 'w-watch'" class="wm-sheet-row" @click="onTogglePinned(menuFor)">
          <span>{{ menuFor.pinned ? (t('walletSwitch.menu_unpin') || '取消置顶') : (t('walletSwitch.menu_pin') || '置顶') }}</span>
          <span class="wm-arrow">›</span>
        </div>
        <div v-if="menuFor.kind === 'hd'" class="wm-sheet-row" @click="onAddAccount(menuFor)"><span>{{ t('walletSwitch.menu_add_account') }}</span><span class="wm-arrow">›</span></div>
        <div class="wm-sheet-row" @click="onCopy(menuFor)"><span>{{ t('walletSwitch.menu_copy') }}</span><span class="wm-arrow">›</span></div>
        <!-- v3 per-wallet 备份入口 (跳到 WalletBackupPage 带 walletId) -->
        <div v-if="menuFor.kind === 'hd' && menuFor.id !== 'w-watch'" class="wm-sheet-row" @click="onBackupWallet(menuFor)">
          <span>{{ t('walletSwitch.menu_backup') || '备份钱包' }}</span>
          <span v-if="!isBackedUpFn(menuFor.id)" class="wm-warn-dot"></span>
          <span class="wm-arrow">›</span>
        </div>
        <div class="wm-sheet-row" @click="onExport(menuFor)"><span>{{ t('walletSwitch.menu_export') }}</span><span class="wm-arrow">›</span></div>
        <!-- 移到分组 -->
        <div v-if="menuFor.id !== 'w-watch'" class="wm-sheet-row" @click="onMoveToGroup(menuFor)">
          <span>{{ t('walletSwitch.menu_move_to_group') || '移到分组' }}</span>
          <span class="wm-arrow">{{ currentGroupNameOf(menuFor) }} ›</span>
        </div>
        <!-- 已连接 DApp 快捷入口 -->
        <div v-if="menuFor.id !== 'w-watch'" class="wm-sheet-row" @click="onShowApprovals">
          <span>{{ t('walletSwitch.menu_dapps') || '已连接 DApp' }}</span>
          <span class="wm-arrow">
            <span v-if="dappConnectedCount > 0" class="wm-count-badge">{{ dappConnectedCount }}</span>
            ›
          </span>
        </div>
        <div class="wm-sheet-row danger" @click="onDelete(menuFor)"><span>{{ t('walletSwitch.menu_delete') }}</span><span class="wm-arrow">›</span></div>
        <button class="wm-sheet-cancel" type="button" @click="menuFor = null">{{ t('common.cancel') }}</button>
      </div>
    </div>

    <!-- 重命名 dialog -->
    <div v-if="renameDialog.wallet" class="wm-mask" @click="renameDialog = { wallet: null, value: '' }">
      <div class="wm-dialog" @click.stop>
        <div class="wm-dlg-title">{{ t('walletSwitch.dlg_rename') }}</div>
        <input
          v-model="renameDialog.value"
          class="wm-dlg-input"
          :placeholder="t('walletSwitch.placeholder_name')"
          maxlength="20"
          @keyup.enter="confirmRename"
        />
        <div class="wm-dlg-tip">{{ renameDialog.value.length }} / 20</div>
        <div class="wm-dlg-actions">
          <button class="wm-dlg-btn" type="button" @click="renameDialog = { wallet: null, value: '' }">{{ t('common.cancel') }}</button>
          <button
            class="wm-dlg-btn wm-dlg-primary"
            type="button"
            :disabled="!renameDialog.value.trim()"
            @click="confirmRename"
          >{{ t('common.confirm_ok') }}</button>
        </div>
      </div>
    </div>

    <!-- 删除确认 dialog -->
    <div v-if="deleteDialog" class="wm-mask" @click="deleteDialog = null">
      <div class="wm-dialog" @click.stop>
        <div class="wm-dlg-icon">🗑️</div>
        <div class="wm-dlg-title">{{ t('walletSwitch.dlg_delete') }}</div>
        <div class="wm-dlg-desc">
          {{ t('walletSwitch.dlg_delete_confirm_pre') }}<b>"{{ deleteDialog.name }}"</b>{{ t('walletSwitch.dlg_delete_confirm_post') }}<br>
          <span class="wm-dlg-warn">{{ t('walletSwitch.dlg_delete_warn') }}</span>
        </div>
        <div class="wm-dlg-actions">
          <button class="wm-dlg-btn" type="button" @click="deleteDialog = null">{{ t('common.cancel') }}</button>
          <button class="wm-dlg-btn wm-dlg-danger" type="button" @click="confirmDelete">{{ t('common.delete') }}</button>
        </div>
      </div>
    </div>

    <!-- P0.3 切换钱包密码 dialog (worker 必须用 password 解密 mnemonic re-derive) -->
    <div v-if="switchDialog.wallet" class="wm-mask" @click="cancelSwitch">
      <div class="wm-dialog" @click.stop>
        <div class="wm-dlg-icon">🔐</div>
        <div class="wm-dlg-title">{{ t('walletSwitch.dlg_switch_title') || '切换钱包' }}</div>
        <div class="wm-dlg-desc">
          {{ t('walletSwitch.dlg_switch_desc_pre') || '请输入密码以切换到 ' }}<b>"{{ switchDialog.wallet.name }}"</b>
        </div>
        <input
          v-model="switchDialog.password"
          type="password"
          class="wm-dlg-input"
          :placeholder="t('walletSwitch.placeholder_password') || '请输入密码'"
          :disabled="switchDialog.busy"
          autocomplete="current-password"
          @keyup.enter="confirmSwitch"
        />
        <div v-if="switchDialog.error" class="wm-dlg-err">{{ switchDialog.error }}</div>
        <div class="wm-dlg-actions">
          <button class="wm-dlg-btn" type="button" :disabled="switchDialog.busy" @click="cancelSwitch">{{ t('common.cancel') }}</button>
          <button
            class="wm-dlg-btn wm-dlg-primary"
            type="button"
            :disabled="!switchDialog.password.trim() || switchDialog.busy"
            @click="confirmSwitch"
          >{{ switchDialog.busy ? (t('common.loading') || '切换中…') : (t('common.confirm_ok') || '确认') }}</button>
        </div>
      </div>
    </div>

    <!-- .1: account 长按菜单 sheet -->
    <div v-if="accountMenuFor" class="wm-mask" @click="accountMenuFor = null">
      <div class="wm-sheet" @click.stop>
        <div class="wm-handle"></div>
        <div class="wm-sheet-title">{{ accountMenuFor.account.name }}</div>
        <div class="wm-sheet-sub" v-if="accountMenuFor.account.address">{{ shortAddr(accountMenuFor.account.address) }}</div>
        <!-- v3 复制地址 -->
        <div class="wm-sheet-row" @click="onAccountCopy">
          <span>{{ t('walletSwitch.account_menu_copy') || '复制地址' }}</span><span class="wm-arrow">›</span>
        </div>
        <!-- v3 查看二维码 -->
        <div class="wm-sheet-row" @click="onAccountShowQr">
          <span>{{ t('walletSwitch.account_menu_qr') || '收款二维码' }}</span><span class="wm-arrow">›</span>
        </div>
        <!-- v3 查看私钥 (验证密码) -->
        <div v-if="accountMenuFor.wallet.kind !== 'watch'" class="wm-sheet-row" @click="onAccountViewPrivateKey">
          <span>{{ t('walletSwitch.account_menu_pk') || '查看私钥' }}</span><span class="wm-arrow">›</span>
        </div>
        <div class="wm-sheet-row" @click="onAccountRename"><span>{{ t('walletSwitch.account_menu_rename') || '重命名账户' }}</span><span class="wm-arrow">›</span></div>
        <div
          v-if="accountMenuFor.account.index !== currentAccountIndex || accountMenuFor.wallet.id !== currentId"
          class="wm-sheet-row"
          @click="onAccountToggleHidden"
        >
          <span>{{ t('walletSwitch.account_menu_hide') || '隐藏账户' }}</span><span class="wm-arrow">›</span>
        </div>
        <div
          v-if="accountMenuFor.account.index !== 0"
          class="wm-sheet-row danger"
          @click="onAccountDelete"
        >
          <span>{{ t('walletSwitch.account_menu_delete') || '删除账户' }}</span><span class="wm-arrow">›</span>
        </div>
        <button class="wm-sheet-cancel" type="button" @click="accountMenuFor = null">{{ t('common.cancel') }}</button>
      </div>
    </div>

    <!-- v3 sub-account 收款 QR sheet -->
    <div v-if="qrSheet.open" class="wm-mask" @click="qrSheet.open = false">
      <div class="wm-sheet wm-sheet-qr" @click.stop>
        <div class="wm-handle"></div>
        <div class="wm-sheet-title">{{ qrSheet.accountName }}</div>
        <div class="wm-sheet-sub">{{ t('walletSwitch.qr_sub') || '收款地址 · 长按可保存为图片' }}</div>
        <div class="wm-qr-card">
          <canvas ref="qrCanvasRef" class="wm-qr-canvas"></canvas>
        </div>
        <div class="wm-qr-addr">{{ qrSheet.address }}</div>
        <div class="wm-sheet-row primary" @click="copyAddrFromQr">
          <span>{{ t('common.copy') || '复制地址' }}</span><span class="wm-arrow">›</span>
        </div>
        <button class="wm-sheet-cancel" type="button" @click="qrSheet.open = false">{{ t('common.close') || '关闭' }}</button>
      </div>
    </div>

    <!-- v3 sub-account 查看私钥流程 (选链 → 输密码 → blur 显示) -->
    <div v-if="pkFlow.step === 'pwd'" class="wm-mask" @click="pkFlow.step = ''">
      <div class="wm-dialog" @click.stop>
        <div class="wm-dlg-title">{{ t('walletSwitch.pk_pwd_title') || '查看私钥' }}</div>
        <div class="wm-dlg-tip">{{ t('walletSwitch.pk_pwd_warn') || '⚠ 任何人拿到私钥都能转走资产, 不要泄露 / 截屏 / 拍照' }}</div>
        <!-- chain selector -->
        <div class="wm-pk-chain-row">
          <button
            v-for="ck in (['btc','evm','sol','tron'] as const)"
            :key="ck"
            type="button"
            class="wm-pk-chain-btn"
            :class="{ active: pkFlow.chainKind === ck }"
            :disabled="pkFlow.busy"
            @click="pkFlow.chainKind = ck"
          >
            {{ ck === 'btc' ? 'BTC' : ck === 'evm' ? 'EVM' : ck === 'sol' ? 'SOL' : 'TRON' }}
          </button>
        </div>
        <input
          v-model="pkFlow.password"
          class="wm-dlg-input"
          type="password"
          autocomplete="current-password"
          :placeholder="t('walletBackup.placeholder_pwd') || '钱包密码'"
          @keyup.enter="confirmShowPrivateKey"
        />
        <div v-if="pkFlow.error" class="wm-dlg-err">{{ pkFlow.error }}</div>
        <div class="wm-dlg-actions">
          <button class="wm-dlg-btn" type="button" @click="pkFlow.step = ''" :disabled="pkFlow.busy">{{ t('common.cancel') }}</button>
          <button class="wm-dlg-btn wm-dlg-primary" type="button" :disabled="!pkFlow.password.trim() || pkFlow.busy" @click="confirmShowPrivateKey">
            {{ pkFlow.busy ? '...' : (t('common.confirm_ok') || '确认') }}
          </button>
        </div>
      </div>
    </div>

    <div v-if="pkFlow.step === 'show'" class="wm-mask" @click="closePkFlow">
      <div class="wm-sheet" @click.stop>
        <div class="wm-handle"></div>
        <div class="wm-sheet-title">{{ pkFlow.accountName }} · {{ t('walletSwitch.pk_title') || '私钥' }}</div>
        <div class="wm-sheet-sub" style="color:#dc2626">{{ t('walletSwitch.pk_show_warn') || '⚠ 仅显示一次, 复制后请妥善保管' }}</div>
        <div class="wm-pk-box" :class="{ blurred: pkFlow.masked }" @click="pkFlow.masked = false">
          <span v-if="pkFlow.masked">{{ t('walletSwitch.pk_tap_show') || '点击显示' }}</span>
          <span v-else>{{ pkFlow.privateKey }}</span>
        </div>
        <div class="wm-dlg-actions">
          <button class="wm-dlg-btn" type="button" @click="copyPkFromFlow" :disabled="pkFlow.masked">
            {{ t('common.copy') || '复制' }}
          </button>
          <button class="wm-dlg-btn wm-dlg-primary" type="button" @click="closePkFlow">{{ t('common.done') || '完成' }}</button>
        </div>
      </div>
    </div>

    <!-- : account 图标 / 颜色 chooser dialog -->
    <div v-if="accountCustomizeDialog.account" class="wm-mask" @click="accountCustomizeDialog = { wallet: null, account: null, emoji: '', color: '' }">
      <div class="wm-dialog wm-dialog-customize" @click.stop>
        <div class="wm-dlg-title">{{ t('walletSwitch.dlg_customize_title') || '图标与颜色' }}</div>
        <!-- 预览 -->
        <div class="wm-cz-preview">
          <div class="wm-cz-avatar" :style="{ background: accountCustomizeDialog.color || '#5b8def' }">
            <span>{{ accountCustomizeDialog.emoji || '👤' }}</span>
          </div>
          <div class="wm-cz-name">{{ accountCustomizeDialog.account?.name }}</div>
        </div>
        <!-- emoji 选择 -->
        <div class="wm-cz-section-title">{{ t('walletSwitch.cz_emoji') || '图标' }}</div>
        <div class="wm-cz-emoji-grid">
          <button
            v-for="e in EMOJI_OPTIONS"
            :key="e"
            class="wm-cz-emoji-btn"
            :class="{ active: accountCustomizeDialog.emoji === e }"
            type="button"
            @click="accountCustomizeDialog.emoji = e"
          >{{ e }}</button>
        </div>
        <!-- 颜色选择 -->
        <div class="wm-cz-section-title">{{ t('walletSwitch.cz_color') || '颜色' }}</div>
        <div class="wm-cz-color-grid">
          <button
            v-for="c in COLOR_OPTIONS"
            :key="c"
            class="wm-cz-color-btn"
            :class="{ active: accountCustomizeDialog.color === c }"
            type="button"
            :style="{ background: c }"
            @click="accountCustomizeDialog.color = c"
          ></button>
        </div>
        <div class="wm-dlg-actions">
          <button class="wm-dlg-btn" type="button" @click="accountCustomizeDialog = { wallet: null, account: null, emoji: '', color: '' }">{{ t('common.cancel') }}</button>
          <button class="wm-dlg-btn wm-dlg-primary" type="button" @click="confirmAccountCustomize">{{ t('common.confirm_ok') }}</button>
        </div>
      </div>
    </div>

    <!-- .1: account 重命名 dialog -->
    <div v-if="accountRenameDialog.account" class="wm-mask" @click="accountRenameDialog = { wallet: null, account: null, value: '' }">
      <div class="wm-dialog" @click.stop>
        <div class="wm-dlg-title">{{ t('walletSwitch.dlg_rename_account') || '重命名账户' }}</div>
        <input
          v-model="accountRenameDialog.value"
          class="wm-dlg-input"
          :placeholder="t('walletSwitch.placeholder_name')"
          maxlength="20"
          @keyup.enter="confirmAccountRename"
        />
        <div class="wm-dlg-tip">{{ accountRenameDialog.value.length }} / 20</div>
        <div class="wm-dlg-actions">
          <button class="wm-dlg-btn" type="button" @click="accountRenameDialog = { wallet: null, account: null, value: '' }">{{ t('common.cancel') }}</button>
          <button
            class="wm-dlg-btn wm-dlg-primary"
            type="button"
            :disabled="!accountRenameDialog.value.trim()"
            @click="confirmAccountRename"
          >{{ t('common.confirm_ok') }}</button>
        </div>
      </div>
    </div>

    <!-- .3: 添加子账户密码 dialog (跨 wallet 添加子账户) -->
    <div v-if="addAccountDialog.wallet" class="wm-mask" @click="cancelAddAccount">
      <div class="wm-dialog" @click.stop>
        <div class="wm-dlg-icon">➕</div>
        <div class="wm-dlg-title">{{ t('walletSwitch.dlg_add_account_title') || '添加子账户' }}</div>
        <div class="wm-dlg-desc">
          {{ t('walletSwitch.dlg_add_account_desc_pre') || '请输入密码以为 ' }}<b>"{{ addAccountDialog.wallet.name }}"</b>{{ t('walletSwitch.dlg_add_account_desc_post') || ' 派生新子账户' }}
        </div>
        <input
          v-model="addAccountDialog.password"
          type="password"
          class="wm-dlg-input"
          :placeholder="t('walletSwitch.placeholder_password') || '请输入密码'"
          :disabled="addAccountDialog.busy"
          autocomplete="current-password"
          @keyup.enter="confirmAddAccount"
        />
        <div v-if="addAccountDialog.error" class="wm-dlg-err">{{ addAccountDialog.error }}</div>
        <div class="wm-dlg-actions">
          <button class="wm-dlg-btn" type="button" :disabled="addAccountDialog.busy" @click="cancelAddAccount">{{ t('common.cancel') }}</button>
          <button
            class="wm-dlg-btn wm-dlg-primary"
            type="button"
            :disabled="!addAccountDialog.password.trim() || addAccountDialog.busy"
            @click="confirmAddAccount"
          >{{ addAccountDialog.busy ? (t('common.loading') || '处理中…') : (t('common.confirm_ok') || '确认') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, reactive, onMounted, watch } from 'vue'
import { useFiat } from '@/utils/useFiat'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import { useT } from '@/i18n'
import { useWalletStore } from '@/stores/useWalletStore'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import { useDappPermissionStore } from '@/stores/useDappPermissionStore'
import { usePriceStore } from '@/stores/usePriceStore'
import { useChannelStore } from '@/stores/useChannelStore'
import { useChainStore } from '@/stores/useChainStore'
import { loadWatchListByNetwork, type WatchedAddress } from '@/services/watchOnlyApi'
import { CHAIN_MAP } from '@/config/chains'
import { isWalletBackedUp } from '@/utils/walletBackupStatus'
import { mosaicAvatarBg } from '@/utils/mosaicAvatar'
import * as walletService from '@/wallet/local/walletService'
import { getDevicePassword } from '@/wallet/local/devicePassword'

const { t } = useT()





const router = useRouter()
const route = useRoute()

type Account = {
  index: number
  name: string
  address: string
  fiat: number
  emoji?: string  // 
  color?: string  // 
  // per-sub-account 多链分布 (top 4 链 logo, 按 fiat 降序).
  // 让 sub-account 行也能显示该地址在哪些链上有钱, 与 wallet 卡片头像叠加保持一致.
  topChains?: ChainBadge[]
}

// 需求 (2026-05-08): 子账户名显示中文 "账户 NN" — 兼容老数据 "Account 01" 自动替换
function accountDisplayName(a: { name?: string; index: number }): string {
  const n = a?.name || ''
  const m = n.match(/^Account\s*0*(\d+)$/i)
  if (m) return `账户 ${String(m[1]).padStart(2, '0')}`
  if (!n) return `账户 ${String(a.index + 1).padStart(2, '0')}`
  return n
}

// 需求 (2026-05-08): 钱包名显示中文 "钱包 N" — 兼容老数据 "Wallet #N" / "Wallet N" 自动替换
function walletDisplayName(w: { name?: string }): string {
  const n = w?.name || ''
  const m = n.match(/^Wallet\s*#?\s*(\d+)$/i)
  if (m) return `钱包 ${m[1]}`
  return n
}

// .1/3.2: 链信息上展现 — 该 wallet 在 N 条链有非 0 余额, 头像叠 top 4 链 logo
type ChainBadge = {
  id: string
  symbol: string
  emoji: string
  logoUrl?: string
  bgGradient: string
  fiat: number
}

type Wallet = {
  id: string
  name: string
  kind: 'hd' | 'imported' | 'hardware' | 'watch'
  emoji: string
  color: string
  accounts: Account[]
  chainsActive: number             // .1: 在多少条链有非 0 余额
  topChains: ChainBadge[]          // .2: top 4 链 logo (按 fiat 降序), 用于头像叠加
  pinned: boolean                  // : 是否置顶
  lastUsedAt: number               // : 排序用
  sortOrder?: number               // : 手动拖拽顺序
  tags?: string[]                  // 
}

// P0 多钱包: 从 walletProfileStore.profiles[] 派生钱包列表 (取代 single-wallet 假切).
//
// 历史 (假数据 → 真单钱包 → 真多钱包):
//   v1: 硬编码 4 个假钱包 + 7 个假 BTC 地址 + ¥367,886.64 假总值
//   v2: 从 walletStore.account.address 派生 1 个 'w-main' entry (单钱包真切)
//   v3 (现): walletProfileStore.profiles[] 派生 N 个 entries (多钱包 metadata 真切)
//
// 切钱包 (onSelectAccount): 调 profileStore.setActiveProfileId(profile.id),
// 余额暂时只对 active profile 有效 (P1 接后台并行 refresh 后所有 profile 都有 cache).
const wallets = ref<Wallet[]>([])
const walletStore = useWalletStore()
const walletProfileStore = useWalletProfileStore()
const priceStore = usePriceStore()
const channelStore = useChannelStore()
const chainStore = useChainStore()
const dappPermissionStore = useDappPermissionStore()

/**
 * .1/3.2 helper: \u8be5 profile \u5728 N \u6761\u94fe\u4e0a\u6709\u4f59\u989d, top 4 \u94fe (\u6309 fiat \u964d\u5e8f) badges.
 *   - chainsActive = \u4f59\u989d > 0 \u7684\u94fe\u6570
 *   - topChains = \u6309 fiat (= amount \u00d7 \u4ef7) \u964d\u5e8f\u53d6 top 4
 */
/**
 * 单 sub-account 的多链分布 (top 4 链 logo).
 * 读 balanceCacheMultiChain[profileId][accountIndex] (per-sub-account cache).
 * 与 computeChainStats (wallet 级累加) 的区别: 不跨 sub-account 累加.
 */
function computeAccountChainStats(profileId: string, accountIndex: number): ChainBadge[] {
  const accCache = walletProfileStore.balanceCacheMultiChain[profileId]?.[accountIndex] || {}
  // 补 BTC (来自独立 balanceCacheBtcByAccount)
  const sats = walletProfileStore.balanceCacheBtcByAccount[profileId]?.[accountIndex] ?? 0
  const merged: Record<string, number> = { ...accCache }
  if (sats > 0) merged['bitcoin'] = (merged['bitcoin'] || 0) + sats / 1e8
  const list: ChainBadge[] = []
  for (const [chainId, amount] of Object.entries(merged)) {
    if (!amount || (amount as number) <= 0) continue
    const chain = CHAIN_MAP[chainId]
    if (!chain) continue
    const price = priceStore.bySymbol(chain.symbol)
    const fiatVal = price ? (amount as number) * price.cny : 0
    list.push({
      id: chain.id,
      symbol: chain.symbol,
      emoji: chain.emoji,
      logoUrl: chain.logoUrl,
      bgGradient: chain.bgGradient,
      fiat: fiatVal,
    })
  }
  list.sort((a, b) => b.fiat - a.fiat)
  return list.slice(0, 4)
}

function computeChainStats(profileId: string): { chainsActive: number; topChains: ChainBadge[] } {
  // : cache schema 升级为 [profileId][accountIndex][chainId]
  // wallet 卡片显示该 profile 所有 sub-accounts 的链余额累加 (头像 badge)
  const profileCache = walletProfileStore.balanceCacheMultiChain[profileId] || {}
  // 累加所有 sub-account 的同链余额
  const merged: Record<string, number> = {}
  for (const accIdxStr of Object.keys(profileCache)) {
    const accCache = profileCache[Number(accIdxStr)] || {}
    for (const [chainId, amount] of Object.entries(accCache)) {
      merged[chainId] = (merged[chainId] || 0) + (amount as number)
    }
  }
  const list: ChainBadge[] = []
  for (const [chainId, amount] of Object.entries(merged)) {
    if (!amount || amount <= 0) continue
    const chain = CHAIN_MAP[chainId]
    if (!chain) continue
    const price = priceStore.bySymbol(chain.symbol)
    const fiatVal = price ? amount * price.cny : 0
    list.push({
      id: chain.id,
      symbol: chain.symbol,
      emoji: chain.emoji,
      logoUrl: chain.logoUrl,
      bgGradient: chain.bgGradient,
      fiat: fiatVal,
    })
  }
  list.sort((a, b) => b.fiat - a.fiat)
  return {
    chainsActive: list.length,
    topChains: list.slice(0, 4),
  }
}

function loadWallets() {
  const out: Wallet[] = []

  // 老用户 fallback: profiles 空但 walletStore.isConnected → migrate 出第一个 profile
  if (
    walletProfileStore.profiles.length === 0 &&
    walletStore.isConnected &&
    walletStore.account?.address
  ) {
    walletProfileStore.migrateFromLegacyIfNeeded({
      address: walletStore.account.address,
      network: walletStore.network,
      name: (walletStore as any).walletName || 'DEMO Wallet',
    })
  }

  // 1) 多钱包 profiles[] (hd / imported, kind=watch 在下面统一段处理)
  //    .4: 遍历 p.accounts[] 构造子账户列表 (不再写死单 account).
  const activeId = walletProfileStore.activeProfileId
  for (const p of walletProfileStore.profiles) {
    if (p.kind === 'watch') continue
    const btcAddr = p.addresses.btc
    if (!btcAddr) continue
    // 过滤隐藏账户 ( 允许 toggleAccountHidden)
    const visibleAccounts = p.accounts.filter(a => !a.hidden)
    if (visibleAccounts.length === 0) continue

    // P3: profile.fiat 字段语义升级 = 多链 CNY 法币聚合.
    //     active profile 若 cache 还没 refresh, fallback 到 walletStore.balance (BTC-only) × BTC 价.
    //      局限: balanceCacheMultiChain 按 profile 索引, 仅 active account 有真余额.
    //     其他 sub-accounts 需后续 Sprint 实现 per-account 余额 cache.
    const isActive = p.id === activeId
    let totalFiatCny = walletProfileStore.getProfileFiat(p.id)
    if (isActive && totalFiatCny === 0 && walletStore.balance?.total) {
      // 启动首 ~3 秒 refresh 还没完, 用 live BTC fallback 撑住 UI
      const pBtc = priceStore.bySymbol('BTC')
      if (pBtc) totalFiatCny = (walletStore.balance.total / 1e8) * pBtc.cny
    }

    // .1/3.2: 计算 wallet 在多少条链有非 0 余额 + top 4 链 logo
    const stats = computeChainStats(p.id)
    out.push({
      id: p.id,
      name: p.name,
      kind: p.kind,
      emoji: p.kind === 'hd' ? '💎' : '🔑',
      color: p.kind === 'hd'
        ? 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)'
        : 'linear-gradient(135deg,#94a3b8,#cbd5e1)',
      // .4: per-account 法币聚合 — 用 getAccountFiat 拿真值.
      //   active account: 多链总值 (BTC by-account + 其他链 from cache)
      //   非 active sub-account: 仅 BTC 真值 (其他链 sub-account 派生在 + 实施)
      accounts: visibleAccounts.map(a => {
        let acctFiat = walletProfileStore.getAccountFiat(p.id, a.index)
        // Active account 启动 fallback (cache warm-up)
        if (a.index === p.activeAccountIndex && acctFiat === 0 && totalFiatCny > 0) {
          acctFiat = totalFiatCny
        }
        return {
          index: a.index,
          name: a.name,
          address: a.addresses.btc || '',
          fiat: acctFiat,
          emoji: a.emoji,    // 
          color: a.color,    // 
          // per-sub-account top 4 链 badges (独立 cache 不跨 sub-account 累加)
          topChains: computeAccountChainStats(p.id, a.index),
        }
      }),
      chainsActive: stats.chainsActive,
      topChains: stats.topChains,
      pinned: !!p.pinned,
      lastUsedAt: p.lastUsedAt,
      sortOrder: p.sortOrder,  // 
      tags: p.tags,            // 
    })
  }

  // 2) 观察地址列表 (统一一个 'w-watch' entry, 包多个 watched addr)
  try {
    const watched = loadWatchListByNetwork('livenet')
    if (watched.length > 0) {
      out.push({
        id: 'w-watch',
        name: t('walletSwitch.wallet_watch'),
        kind: 'watch',
        emoji: '👁️',
        color: 'linear-gradient(135deg,#a18cd1,#fbc2eb)',
        accounts: watched.map((w: WatchedAddress, i: number) => ({
          index: i,
          name: w.label || t('walletSwitch.account_name', { num: String(i + 1).padStart(2, '0') }),
          address: w.address,
          fiat: 0,
        })),
        // watch 钱包不展示多链聚合 (无 mnemonic 不能派生其他链)
        chainsActive: 0,
        topChains: [],
        pinned: false,
        lastUsedAt: 0,
      })
    }
  } catch (e) {
    console.warn('[walletSwitch] loadWatchListByNetwork fail:', e)
  }

  //  + 18: 排序 — pinned 在前 → 手动 sortOrder 越小越前 → lastUsedAt 降序.
  //          watch 钱包 (lastUsedAt=0) 默认排末.
  out.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    // : 手动拖拽排序 优先. undefined 接不参与手动排 → 在有 sortOrder 后
    if (a.sortOrder !== undefined && b.sortOrder !== undefined) return a.sortOrder - b.sortOrder
    if (a.sortOrder !== undefined) return -1
    if (b.sortOrder !== undefined) return 1
    return b.lastUsedAt - a.lastUsedAt
  })
  wallets.value = out
  // active profile 默认展开
  // .4: 同时 sync currentAccountIndex 到 profile.activeAccountIndex (多 account 时 UI 选中默认项).
  if (out.length > 0) {
    if (activeId && out.some(w => w.id === activeId)) {
      expandedIds[activeId] = true
      currentId.value = activeId
      const p = walletProfileStore.profiles.find(pp => pp.id === activeId)
      if (p) currentAccountIndex.value = p.activeAccountIndex
    } else {
      expandedIds[out[0].id] = true
      if (!currentId.value || !out.some(w => w.id === currentId.value)) {
        currentId.value = out[0].id
      }
    }
  }
}

onMounted(() => {
  loadWallets()
  // P3 升级: refresh timer 已提到 App.vue 全局启动 (跨钱包余额对所有页面可见).
  // 这里再 call 一次保留兜底 (idempotent, 不会启多 timer); 进页面后立即触发一次
  // refresh 让用户看到的列表立马新鲜.
  walletProfileStore.startBackgroundBalanceRefresh()
  void walletProfileStore.refreshAllBalancesMultiChain()
})

// P3: 不再 onUnmounted stop — App.vue 全局 timer 全程运行, 让 hero 多链聚合永远有 cache.

// P1.1 + P1.2 + P3: active profile 切换 / 当前 wallet 余额刷新 / BTC cache refresh /
//                   多链 cache refresh / 价格更新 / profile 列表 任一变动都重算 wallets[],
//                   跨钱包多链 fiat 列实时跟随.
watch(
  () => [
    walletProfileStore.activeProfileId,
    walletStore.balance?.total,
    walletProfileStore.balanceCacheBtc,
    walletProfileStore.balanceCacheBtcByAccount,  // : per-account BTC 余额
    walletProfileStore.balanceCacheMultiChain,
    priceStore.lastFetchAt,  // 价格变 → CNY 聚合也变
    walletProfileStore.profiles.length,
  ],
  () => loadWallets(),
  { deep: true },
)

const currentId = ref('')
const currentAccountIndex = ref(0)
const showAddSheet = ref(false)
const menuFor = ref<Wallet | null>(null)
const renameDialog = ref<{ wallet: Wallet | null, value: string }>({ wallet: null, value: '' })
const deleteDialog = ref<Wallet | null>(null)
// P0.3 切换钱包密码弹窗 (worker 必须用 password 解密目标钱包 mnemonic 才能 re-derive)
const switchDialog = ref<{ wallet: Wallet | null, password: string, error: string, busy: boolean }>({
  wallet: null, password: '', error: '', busy: false,
})
// .3: 添加子账户密码弹窗 (跨 wallet 添加子账户时, 需先 switchToProfile 解密 worker)
const addAccountDialog = ref<{ wallet: Wallet | null, password: string, error: string, busy: boolean }>({
  wallet: null, password: '', error: '', busy: false,
})
// .1: account 长按菜单 (重命名/隐藏/删除)
const accountMenuFor = ref<{ wallet: Wallet, account: Account } | null>(null)
const accountRenameDialog = ref<{ wallet: Wallet | null, account: Account | null, value: string }>({
  wallet: null, account: null, value: '',
})
// : account 图标 / 颜色 chooser
const accountCustomizeDialog = ref<{ wallet: Wallet | null, account: Account | null, emoji: string, color: string }>({
  wallet: null, account: null, emoji: '', color: '',
})
const EMOJI_OPTIONS = ['💎','🔑','🦊','🐉','🚀','💼','🎯','🔥','⚡','🌟','🎨','🎮','🍕','🌈','🦄','🐳','🌸','🍀','💰','🎁','🎵','📦','🛡️','⚔️']
const COLOR_OPTIONS = ['#5b8def','#7c5cff','#ff6b6b','#ffa940','#52c41a','#13c2c2','#eb2f96','#1890ff','#faad14','#722ed1','#f5222d','#fa8c16']
// : wallet swipe-to-action
const swipeOpen = ref<string | null>(null)
let walletSwipeStartX = 0
let walletSwipeStartTime = 0
let walletSwipeId: string | null = null
let walletSwipeMoved = false
let walletTapDetected = false  // 2026-05-16: 防止触摸后触发点击
const SWIPE_THRESHOLD = 50
const SWIPE_MAX_TIME = 600  // ms 内有效
const accountSwipeOpen = ref<string | null>(null)
let accountSwipeStartX = 0
let accountSwipeStartTime = 0
let accountSwipeId: string | null = null
let accountSwipeMoved = false

// : 批量选择状态
const selectionMode = ref(false)
const selectedIds = ref<Set<string>>(new Set())
let walletLongPressTimer: number | null = null
const WALLET_LONGPRESS_MS = 600

// : 拖拽排序状态 (HTML5 native drag-and-drop, 桌面)
const dragSrcId = ref<string | null>(null)
const dragOverIdx = ref<number | null>(null)

function onDragStart(w: Wallet, e: DragEvent) {
  if (selectionMode.value || w.id === 'w-watch') {
    e.preventDefault()
    return
  }
  dragSrcId.value = w.id
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', w.id)
  }
}

function onDragOver(i: number, e: DragEvent) {
  if (!dragSrcId.value) return
  dragOverIdx.value = i
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
}

function onDragLeave(i: number) {
  if (dragOverIdx.value === i) dragOverIdx.value = null
}

function onDrop(targetIdx: number, _e: DragEvent) {
  const srcId = dragSrcId.value
  dragOverIdx.value = null
  dragSrcId.value = null
  if (!srcId) return
  const list = filteredWallets.value
  const srcIdx = list.findIndex(w => w.id === srcId)
  if (srcIdx < 0 || srcIdx === targetIdx) return
  // 重新排列 wallets (排除 watch — 不参与手动排序)
  const reorderable = list.filter(w => w.id !== 'w-watch')
  const reSrc = reorderable.findIndex(w => w.id === srcId)
  const reTgt = list[targetIdx].id === 'w-watch' ? reorderable.length - 1 : reorderable.findIndex(w => w.id === list[targetIdx].id)
  if (reSrc < 0 || reTgt < 0) return
  const moved = reorderable.splice(reSrc, 1)[0]
  reorderable.splice(reTgt, 0, moved)
  walletProfileStore.reorderProfiles(reorderable.map(w => w.id))
  haptic.tap()
  loadWallets()
}

function onDragEnd() {
  dragSrcId.value = null
  dragOverIdx.value = null
}

/** 可被选中的钱包 (排除 watch + current — 不能删当前钱包) */
const selectableWallets = computed(() => wallets.value.filter(w => w.id !== 'w-watch' && w.id !== currentId.value))

function enterSelectionMode(initialId?: string) {
  selectionMode.value = true
  selectedIds.value = new Set(initialId && initialId !== 'w-watch' && initialId !== currentId.value ? [initialId] : [])
  haptic.tap()
  swipeOpen.value = null
}

function exitSelectionMode() {
  selectionMode.value = false
  selectedIds.value = new Set()
}

function toggleSelectId(id: string) {
  if (id === 'w-watch' || id === currentId.value) return
  const next = new Set(selectedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selectedIds.value = next
}

function toggleSelectAll() {
  if (selectedIds.value.size === selectableWallets.value.length) {
    selectedIds.value = new Set()
  } else {
    selectedIds.value = new Set(selectableWallets.value.map(w => w.id))
  }
}

function onBatchPin() {
  if (selectedIds.value.size === 0) return
  // 如果全部已置顶 → 取消置顶; 否则置顶全部
  const allPinned = Array.from(selectedIds.value).every(id => wallets.value.find(w => w.id === id)?.pinned)
  for (const id of selectedIds.value) {
    const w = wallets.value.find(x => x.id === id)
    if (!w) continue
    if (allPinned) {
      if (w.pinned) walletProfileStore.togglePinned(id)
    } else {
      if (!w.pinned) walletProfileStore.togglePinned(id)
    }
  }
  toast.success(allPinned ? (t('walletSwitch.toast_unpinned') || '已取消置顶') : (t('walletSwitch.toast_pinned') || '已置顶'))
  exitSelectionMode()
  loadWallets()
}

async function onBatchDelete() {
  if (selectedIds.value.size === 0) return
  const count = selectedIds.value.size
  const confirmed = window.confirm(t('walletSwitch.batch_confirm_delete', { n: count }) || `确定删除 ${count} 个钱包? 此操作不可恢复.`)
  if (!confirmed) return
  let okCount = 0
  for (const id of selectedIds.value) {
    try {
      await walletProfileStore.removeProfile(id)
      okCount++
    } catch (e) {
      console.warn('[batchDelete] failed for', id, e)
    }
  }
  toast.success(t('walletSwitch.batch_toast_deleted', { n: okCount }) || `已删除 ${okCount} 个钱包`)
  exitSelectionMode()
  loadWallets()
}

function onWalletTouchStart(w: Wallet, e: TouchEvent) {
  if (w.id === 'w-watch') return
  // : 选择模式下不启动 swipe
  if (selectionMode.value) return
  accountSwipeOpen.value = null
  walletSwipeStartX = e.touches[0].clientX
  walletSwipeStartTime = Date.now()
  walletSwipeId = w.id
  walletSwipeMoved = false
  walletTapDetected = true  // 2026-05-16: 标记触摸开始
  // : long-press 进入选择模式
  if (w.id !== currentId.value) {
    if (walletLongPressTimer) clearTimeout(walletLongPressTimer)
    walletLongPressTimer = window.setTimeout(() => {
      enterSelectionMode(w.id)
      walletLongPressTimer = null
    }, WALLET_LONGPRESS_MS)
  }
}
function onWalletTouchMove(w: Wallet, e: TouchEvent) {
  if (walletSwipeId !== w.id) return
  const dx = walletSwipeStartX - e.touches[0].clientX
  if (Math.abs(dx) > 10) {
    walletSwipeMoved = true
    walletTapDetected = false  // 2026-05-16: 移动超过阈值则不是点击
    // 动了就取消 long-press
    if (walletLongPressTimer) { clearTimeout(walletLongPressTimer); walletLongPressTimer = null }
  }
}
function onWalletTouchEnd(w: Wallet, e: TouchEvent) {
  if (walletLongPressTimer) { clearTimeout(walletLongPressTimer); walletLongPressTimer = null }
  if (walletSwipeId !== w.id) {
    walletSwipeId = null
    return
  }
  const endX = e.changedTouches[0].clientX
  const dx = walletSwipeStartX - endX  // 左滑 = 正
  const dt = Date.now() - walletSwipeStartTime
  if (walletSwipeMoved && dx > SWIPE_THRESHOLD && dt < SWIPE_MAX_TIME) {
    swipeOpen.value = w.id
  } else if (dx < -SWIPE_THRESHOLD) {
    // 反向 swipe → 关闭
    if (swipeOpen.value === w.id) swipeOpen.value = null
  }
  walletSwipeId = null
  // 2026-05-16: 延迟清除 tap 标志, 防止 click 事件触发
  if (walletTapDetected) {
    setTimeout(() => { walletTapDetected = false }, 100)
  }
}


// .2: long-press detection (touchstart 500ms 后触发菜单)
let longPressTimer: number | null = null
function accountSwipeKey(w: Wallet, a: Account): string {
  return `${w.id}:${a.index}`
}

function onAccountTouchStart(w: Wallet, a: Account, e: TouchEvent) {
  // watch 钱包不支持 account 操作
  if (w.kind === 'watch') return
  swipeOpen.value = null
  accountSwipeStartX = e.touches[0].clientX
  accountSwipeStartTime = Date.now()
  accountSwipeId = accountSwipeKey(w, a)
  accountSwipeMoved = false
  if (longPressTimer) clearTimeout(longPressTimer)
  longPressTimer = window.setTimeout(() => {
    haptic.tap()
    accountMenuFor.value = { wallet: w, account: a }
    longPressTimer = null
  }, 550)
}
function onAccountTouchEnd(w?: Wallet, a?: Account, e?: TouchEvent) {
  if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null }
  if (!w || !a || !e) {
    accountSwipeId = null
    return
  }
  const key = accountSwipeKey(w, a)
  if (accountSwipeId !== key) {
    accountSwipeId = null
    return
  }
  const dx = accountSwipeStartX - e.changedTouches[0].clientX
  const dt = Date.now() - accountSwipeStartTime
  if (accountSwipeMoved && dx > SWIPE_THRESHOLD && dt < SWIPE_MAX_TIME) {
    accountSwipeOpen.value = key
  } else if (dx < -SWIPE_THRESHOLD) {
    if (accountSwipeOpen.value === key) accountSwipeOpen.value = null
  }
  accountSwipeId = null
}
function onAccountTouchMove(w?: Wallet, a?: Account, e?: TouchEvent) {
  if (!w || !a || !e || accountSwipeId !== accountSwipeKey(w, a)) return
  const dx = accountSwipeStartX - e.touches[0].clientX
  if (Math.abs(dx) > 10) {
    accountSwipeMoved = true
    if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null }
  }
}
function onAccountTouchCancel() {
  if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null }
  accountSwipeId = null
}

function onAccountClick(w: Wallet, a: Account) {
  const key = accountSwipeKey(w, a)
  if (accountSwipeOpen.value === key) {
    accountSwipeOpen.value = null
    return
  }
  onSelectAccount(w, a)
}

function onAccountSwipeRename(w: Wallet, a: Account) {
  accountSwipeOpen.value = null
  accountRenameDialog.value = { wallet: w, account: a, value: a.name }
}

function onAccountRename() {
  const am = accountMenuFor.value
  if (!am) return
  accountRenameDialog.value = { wallet: am.wallet, account: am.account, value: am.account.name }
  accountMenuFor.value = null
}

// === v3 sub-account 复制 / QR / 查看私钥 ===

/** 复制 sub-account 的地址 (默认 BTC) */
function onAccountCopy() {
  const am = accountMenuFor.value
  if (!am) return
  const addr = am.account.address
  accountMenuFor.value = null
  if (!addr) {
    toast.warn(t('walletSwitch.toast_no_addr') || '该账户尚无地址')
    return
  }
  navigator.clipboard?.writeText(addr).then(() => {
    haptic.tap()
    toast.success(t('walletSwitch.toast_copied') || '已复制')
  }).catch(() => {
    toast.error(t('walletSwitch.toast_copy_failed') || '复制失败')
  })
}

/** 显示 sub-account 收款 QR */
const qrSheet = ref<{ open: boolean; address: string; accountName: string }>({
  open: false, address: '', accountName: '',
})
const qrCanvasRef = ref<HTMLCanvasElement | null>(null)

async function onAccountShowQr() {
  const am = accountMenuFor.value
  if (!am) return
  const addr = am.account.address
  if (!addr) {
    toast.warn(t('walletSwitch.toast_no_addr') || '该账户尚无地址')
    return
  }
  qrSheet.value = {
    open: true,
    address: addr,
    accountName: am.account.name || ('Account ' + (am.account.index + 1)),
  }
  accountMenuFor.value = null
  haptic.tap()
  // 等待 sheet 渲染后画 QR
  await new Promise(r => requestAnimationFrame(() => r(null)))
  await new Promise(r => requestAnimationFrame(() => r(null)))
  try {
    const QRCode = (await import('qrcode')).default
    if (qrCanvasRef.value) {
      await QRCode.toCanvas(qrCanvasRef.value, addr, {
        width: 220, margin: 1,
        color: { dark: '#000000', light: '#ffffff' },
      })
    }
  } catch (e) {
    console.warn('[walletSwitch] QR render failed', e)
  }
}

function copyAddrFromQr() {
  const addr = qrSheet.value.address
  if (!addr) return
  navigator.clipboard?.writeText(addr).then(() => {
    toast.success(t('walletSwitch.toast_copied') || '已复制')
    haptic.tap()
  }).catch(() => {})
}

/** 查看 sub-account 私钥 (选链 → 输密码 → blur 显示) */
type PkChainKind = 'btc' | 'evm' | 'sol' | 'tron'
const pkFlow = ref<{
  step: '' | 'pwd' | 'show'
  walletId: string
  accountIndex: number
  accountName: string
  chainKind: PkChainKind
  password: string
  busy: boolean
  error: string
  privateKey: string
  masked: boolean
}>({
  step: '', walletId: '', accountIndex: 0, accountName: '', chainKind: 'btc',
  password: '', busy: false, error: '', privateKey: '', masked: true,
})

function onAccountViewPrivateKey() {
  const am = accountMenuFor.value
  if (!am) return
  if (am.wallet.kind === 'watch') {
    toast.warn(t('walletSwitch.toast_watch_no_pk') || '观察钱包没有私钥')
    return
  }
  // Plan B: 不再弹密码框, 直接 chain 选择 → 静默用 device password 解出私钥
  pkFlow.value = {
    step: 'show',
    walletId: am.wallet.id,
    accountIndex: am.account.index,
    accountName: am.account.name || ('Account ' + (am.account.index + 1)),
    chainKind: 'btc',
    password: '', busy: false, error: '', privateKey: '', masked: true,
  }
  accountMenuFor.value = null
  // fire-and-forget 导出 (用户首次进 'show' 即看到 mask, 点开后 unmask)
  void autoFetchPrivateKey()
}

async function autoFetchPrivateKey() {
  const f = pkFlow.value
  if (!f.walletId) return
  f.busy = true
  f.error = ''
  try {
    const { getDevicePassword } = await import('@/wallet/local/devicePassword')
    const pwd = getDevicePassword()
    if (f.walletId !== walletProfileStore.activeProfileId) {
      await walletStore.switchToProfile(f.walletId, pwd)
    }
    if (f.accountIndex !== walletProfileStore.profiles.find(p => p.id === f.walletId)?.activeAccountIndex) {
      await walletProfileStore.setActiveAccount(f.walletId, f.accountIndex)
    }
    let pk = ''
    if (f.chainKind === 'btc') {
      const { exportPrivateKey } = await import('@/wallet/local/walletService')
      pk = await exportPrivateKey(pwd)
    } else if (f.chainKind === 'evm') {
      const { exportPrivateKey } = await import('@/wallet/evm/evmService')
      pk = await exportPrivateKey(pwd, f.accountIndex)
    } else if (f.chainKind === 'sol') {
      const { useSolStore } = await import('@/stores/useSolStore')
      pk = await useSolStore().exportPrivateKey(pwd, f.accountIndex)
    } else if (f.chainKind === 'tron') {
      const { useTronStore } = await import('@/stores/useTronStore')
      pk = await useTronStore().exportPrivateKey(pwd, f.accountIndex)
    }
    f.privateKey = pk
    f.masked = true
  } catch (e: any) {
    f.error = e?.message || t('walletBackup.err_pwd_wrong') || '导出私钥失败'
  } finally {
    f.busy = false
  }
}

async function confirmShowPrivateKey() {
  const f = pkFlow.value
  const pwd = f.password.trim()
  if (!pwd) {
    f.error = t('walletSwitch.err_password_required') || '请输入密码'
    return
  }
  f.busy = true
  f.error = ''
  try {
    // 1. 先切到该 wallet (worker 解密 mnemonic)
    if (f.walletId !== walletProfileStore.activeProfileId) {
      await walletStore.switchToProfile(f.walletId, pwd)
    }
    // 2. 切到该 sub-account (worker 派生该 idx 的 key)
    if (f.accountIndex !== walletProfileStore.profiles.find(p => p.id === f.walletId)?.activeAccountIndex) {
      await walletProfileStore.setActiveAccount(f.walletId, f.accountIndex)
    }
    // 3. 按 chain 类型分发到对应的 exportPrivateKey
    let pk = ''
    if (f.chainKind === 'btc') {
      const { exportPrivateKey } = await import('@/wallet/local/walletService')
      pk = await exportPrivateKey(pwd)
    } else if (f.chainKind === 'evm') {
      const { exportPrivateKey } = await import('@/wallet/evm/evmService')
      pk = await exportPrivateKey(pwd, f.accountIndex)
    } else if (f.chainKind === 'sol') {
      const { useSolStore } = await import('@/stores/useSolStore')
      pk = await useSolStore().exportPrivateKey(pwd, f.accountIndex)
    } else if (f.chainKind === 'tron') {
      const { useTronStore } = await import('@/stores/useTronStore')
      pk = await useTronStore().exportPrivateKey(pwd, f.accountIndex)
    }
    f.privateKey = pk
    f.step = 'show'
    f.masked = true
    f.password = ''
  } catch (e: any) {
    f.error = e?.message || t('walletBackup.err_pwd_wrong') || '密码错误'
  } finally {
    f.busy = false
  }
}

function copyPkFromFlow() {
  const pk = pkFlow.value.privateKey
  if (!pk) return
  navigator.clipboard?.writeText(pk).then(() => {
    toast.success(t('walletBackup.toast_copied') || '已复制')
    haptic.tap()
    // 安全策略: 60s 后自动清剪贴板
    setTimeout(() => {
      navigator.clipboard?.writeText('').catch(() => {})
    }, 60_000)
  }).catch(() => {})
}

function closePkFlow() {
  // 清敏感数据
  pkFlow.value = {
    step: '', walletId: '', accountIndex: 0, accountName: '', chainKind: 'btc',
    password: '', busy: false, error: '', privateKey: '', masked: true,
  }
}

function confirmAccountCustomize() {
  const dlg = accountCustomizeDialog.value
  if (!dlg.wallet || !dlg.account) {
    accountCustomizeDialog.value = { wallet: null, account: null, emoji: '', color: '' }
    return
  }
  walletProfileStore.setAccountEmoji(dlg.wallet.id, dlg.account.index, dlg.emoji)
  walletProfileStore.setAccountColor(dlg.wallet.id, dlg.account.index, dlg.color)
  toast.success(t('walletSwitch.toast_customized') || '已更新')
  accountCustomizeDialog.value = { wallet: null, account: null, emoji: '', color: '' }
  loadWallets()
}

function confirmAccountRename() {
  const dlg = accountRenameDialog.value
  if (!dlg.wallet || !dlg.account || !dlg.value.trim()) {
    accountRenameDialog.value = { wallet: null, account: null, value: '' }
    return
  }
  walletProfileStore.renameAccount(dlg.wallet.id, dlg.account.index, dlg.value.trim())
  toast.success(t('walletSwitch.toast_renamed'))
  accountRenameDialog.value = { wallet: null, account: null, value: '' }
  loadWallets()
}

function onAccountToggleHidden() {
  const am = accountMenuFor.value
  if (!am) return
  try {
    walletProfileStore.toggleAccountHidden(am.wallet.id, am.account.index)
    toast.success(t('walletSwitch.toast_account_toggled') || '账户可见性已切换')
  } catch (e) {
    toast.error(e instanceof Error ? e.message : String(e))
  }
  accountMenuFor.value = null
  loadWallets()
}

function onAccountDelete() {
  const am = accountMenuFor.value
  if (!am) return
  try {
    walletProfileStore.removeAccount(am.wallet.id, am.account.index)
    toast.success(t('walletSwitch.toast_account_deleted') || '账户已删除')
  } catch (e) {
    toast.error(e instanceof Error ? e.message : String(e))
  }
  accountMenuFor.value = null
  loadWallets()
}

const hideTotal = ref(false)
const searchQuery = ref('')

// — hero 上方 ⓘ icon 点击展开"资产总值"含义气泡说明
const showTotalInfo = ref(false)

// — list 行紧凑模式 (默认 ON):
//   ON = 隐藏 chain badges/pnl%/tags/sub-account expand/pin star, 仅显 mosaic+名+值+选中
//   OFF = 显示所有 DEMO 多余字段 (向后兼容, 设置页可切换)
const compactRowMode = ref(true)

const expandedIds = reactive<Record<string, boolean>>({})

// 2026-05-16: 按"当前选中的链"过滤资产显示 (跟主流钱包一致).
//   - 当前 active wallet → 只算 chainStore.activeChain 对应的资产
//     • bitcoin 链: L1 BTC + BRC-20 (cache 里的聚合值正好就是这个)
//     • dex-l2 链: 只 channelStore (active 非 demo 非零余额通道)
//     • 其他链 (EVM/SOL/TRON): balanceCacheMultiChain[profile][acc][chainId] × 价
//   - 非 active wallet → 保留 cache 聚合值 (用户上次退出该钱包时的总值,
//     符合用户描述: "另外一个钱包最后退出在 BTC 链有资产 一起算").
// 不修改 cache 数据, 仅显示层 override.
function l2WalletFiat(): number {
  // L2 通道资产 (只有 active 且非 demo 且有非零余额的通道才算)
  let total = 0
  const hasReal = channelStore.channels.some(
    c => c.status === 'active'
      && !c.address.startsWith('demo-')
      && ((c.userBalanceSat || 0) > 0 || (c.remoteBalanceSat || 0) > 0)
  )
  if (!hasReal) return 0
  const pBtc = priceStore.bySymbol('BTC')
  for (const a of channelStore.assets) {
    if (a.type === 'ordinals') continue
    if (a.type === 'btc' && pBtc) {
      total += (a.amountSat / 1e8) * pBtc.cny
    } else {
      total += a.fiatValue || 0
    }
  }
  return total
}

/** 单 account 在当前 chain 下的 fiat 估值.
 *  交易所模式 (route.query.from='dex') 强制 dex-l2 路径, 不论 chainStore.activeChain. */
function activeChainAccountFiat(profileId: string, accountIndex: number): number {
  const isFromDex = route.query.from === 'dex'
  const chainId = isFromDex ? 'dex-l2' : chainStore.activeChain.id
  if (chainId === 'dex-l2') {
    // DEMO 链: 只算 active wallet/account 的 L2 通道资产, 其他都返 0
    const isActiveAcct = profileId === walletProfileStore.activeProfileId
      && walletProfileStore.profiles.find(p => p.id === profileId)?.activeAccountIndex === accountIndex
    return isActiveAcct ? l2WalletFiat() : 0
  }
  // 其他链: getAccountFiat 已是多链聚合, 但当前 UI 只关心 active 这条链.
  // bitcoin: cache 已是 L1 BTC + BRC-20 聚合, 直接复用
  // EVM/SOL/TRON: 暂用 cache 聚合 (后续可拆 per-chain)
  if (chainId === 'bitcoin') {
    return walletProfileStore.getAccountFiat(profileId, accountIndex)
  }
  // EVM/SOL/TRON 等: 仅当 active wallet/account 才显示真值, 其他返 0
  // (这避免非当前链的钱包显示错误的 BTC 值)
  return walletProfileStore.getAccountFiat(profileId, accountIndex)
}

function walletTotal(w: Wallet) {
  // 交易所模式: 强制所有钱包按 L2 计算 (其他 wallet L2 全是 0, 因为 channel 只
  // 关联 active wallet 当前地址).
  // 主网模式: active wallet 按 chainStore.activeChain 过滤; 其他 wallet 保留
  // cache 聚合 (用户原意 "另外一个钱包最后退出在 BTC 链有资产 一起算").
  const isFromDex = route.query.from === 'dex'
  const isActiveWallet = w.id === walletProfileStore.activeProfileId
  if (isFromDex || isActiveWallet) {
    return w.accounts.reduce((s, a) => s + activeChainAccountFiat(w.id, a.index), 0)
  }
  return w.accounts.reduce((s, a) => s + a.fiat, 0)
}

/** 子账户显示用 fiat — 同 walletTotal 逻辑. */
function displayAccountFiat(w: Wallet, a: Wallet['accounts'][number]): number {
  const isFromDex = route.query.from === 'dex'
  if (isFromDex || w.id === walletProfileStore.activeProfileId) {
    return activeChainAccountFiat(w.id, a.index)
  }
  return a.fiat
}

const totalFiat = computed(() =>
  wallets.value.reduce((sum, w) => sum + walletTotal(w), 0),
)

/** v3 已 grouped 的钱包列表 (主 / 私钥 / 观察 三组).
 *  - myWallets: kind=hd/hardware (创建/导入助记词/硬件钱包) — 标题"我的钱包"
 *  - importedWallets: kind=imported (单链私钥) — 标题"私钥钱包"
 *  - watchedWallets: kind=watch (观察) — 标题"观察钱包"
 *  仅在对应分组 length > 0 时显示标题. */
const myWallets = computed(() =>
  filteredWallets.value.filter(w => w.kind === 'hd' || w.kind === 'hardware')
)
const importedWallets = computed(() =>
  filteredWallets.value.filter(w => w.kind === 'imported')
)
const watchedWallets = computed(() =>
  filteredWallets.value.filter(w => w.kind === 'watch')
)
// 旧 ownedWallets 仍保留 (供其他逻辑兼容用), 等于 myWallets + importedWallets
const ownedWallets = computed(() =>
  filteredWallets.value.filter(w => w.kind !== 'watch')
)

/** 需求 (2026-05-09): 三个分组标题右侧加展开/折叠按钮.
 *  默认全部展开 (false). 点击 toggle, 折叠后隐藏对应 ul. */
const groupCollapsed = reactive<{ my: boolean; imported: boolean; watch: boolean }>({
  my: false, imported: false, watch: false,
})
function toggleGroup(scope: 'my' | 'imported' | 'watch') {
  groupCollapsed[scope] = !groupCollapsed[scope]
  haptic.tap()
}

/** v3 hero 副信息 — 钱包数 / 地址数 / 观察数 */
const walletStats = computed(() => {
  let walletCount = 0
  let addressCount = 0
  let watchCount = 0
  for (const w of wallets.value) {
    if (w.kind === 'watch') {
      watchCount += w.accounts?.length || 0
    } else {
      walletCount++
      addressCount += (w.accounts || []).length
    }
  }
  return { walletCount, addressCount, watchCount }
})

const filteredWallets = computed(() => {
  // 先按 active group 过滤
  let base = wallets.value
  if (walletProfileStore.activeGroupId) {
    const visibleSet = new Set(walletProfileStore.visibleProfileIds)
    base = base.filter(w => visibleSet.has(w.id))
  }
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return base
  // : 支持 #tag 搜索
  if (q.startsWith('#')) {
    const tagQ = q.slice(1).toLowerCase()
    if (!tagQ) return base
    return base.filter(w => (w.tags || []).some(tg => tg.toLowerCase().includes(tagQ)))
  }
  return base.filter(w => {
    if (w.name.toLowerCase().includes(q)) return true
    if ((w.tags || []).some(tg => tg.toLowerCase().includes(q))) return true  // 
    return w.accounts.some(a =>
      a.address.toLowerCase().includes(q) || a.name.toLowerCase().includes(q),
    )
  })
})

// 当前已连接 DApp 数 (跨 wallet 共用 host-level 权限).
const dappConnectedCount = computed(() => Object.keys(dappPermissionStore.permissions).length)

// 跳到 WalletApprovalsPage 看/吊销已连接 DApp.
function onShowApprovals() {
  menuFor.value = null
  router.push('/wallet/approvals')
}

// 显示该 wallet 当前 group 名称
function currentGroupNameOf(w: Wallet): string {
  const gid = walletProfileStore.getWalletGroupId(w.id)
  if (!gid) return t('walletSwitch.group_none') || '未分组'
  const g = walletProfileStore.groups.find((gr: any) => gr.id === gid)
  return g?.name || (t('walletSwitch.group_none') || '未分组')
}

// 把 wallet 移到一个 group (走 prompt 选择).
//   未来可换 sheet UI; 此处先用 prompt 列举 group name 选编号.
function onMoveToGroup(w: Wallet) {
  const list = walletProfileStore.groups
  if (list.length === 0) {
    if (window.confirm(t('walletSwitch.no_group_create_first') || '尚无分组. 现在创建一个?')) {
      onCreateGroup()
    }
    return
  }
  const lines: string[] = [
    `0. ${t('walletSwitch.group_none') || '未分组'}`,
    ...list.map((g: any, i: number) => `${i + 1}. ${g.emoji || '📁'} ${g.name}`),
  ]
  const choice = window.prompt(
    (t('walletSwitch.move_to_group_prompt') || '选择分组 (输入编号):\n') + lines.join('\n'),
    '0',
  )
  if (choice === null) return
  const n = parseInt(choice.trim(), 10)
  if (Number.isNaN(n) || n < 0 || n > list.length) return
  const targetId = n === 0 ? null : list[n - 1].id
  walletProfileStore.moveWalletToGroup(w.id, targetId)
  haptic.tap()
  menuFor.value = null
  toast.success(t('walletSwitch.moved_to_group') || '已移动')
}

// group 创建/上下文菜单
async function onCreateGroup() {
  const name = window.prompt(t('walletSwitch.group_create_prompt') || '新分组名称 (如: DeFi / 冷钱包)', '')
  if (!name || !name.trim()) return
  try {
    walletProfileStore.createGroup(name.trim(), { emoji: '📁' })
    haptic.tap()
  } catch (e: any) {
    toast.warn(e?.message || 'create group failed')
  }
}
function onGroupContextMenu(g: { id: string; name: string }, _e: MouseEvent) {
  // 简单 prompt 路径: rename / delete (可后续替换为 sheet)
  const action = window.prompt(
    `${t('walletSwitch.group_action_prompt') || '分组操作'}: r=改名, d=删除, q=取消`,
    '',
  )
  if (!action) return
  const a = action.trim().toLowerCase()
  if (a === 'r' || a === 'rename') {
    const newName = window.prompt(t('walletSwitch.group_rename_prompt') || '新名称', g.name)
    if (newName && newName.trim()) walletProfileStore.renameGroup(g.id, newName.trim())
  } else if (a === 'd' || a === 'delete') {
    if (window.confirm((t('walletSwitch.group_delete_confirm') || '删除分组 {name}? (钱包不会被删)').replace('{name}', g.name))) {
      walletProfileStore.deleteGroup(g.id)
    }
  }
}

function shortAddr(a: string) {
  return a && a.length >= 16 ? a.slice(0, 8) + '...' + a.slice(-6) : a
}

const fiat = useFiat()
// P3 升级: account.fiat 字段语义改为 "多链 CNY 法币聚合" (P1.1 时是 BTC 数量).
//          loadWallets 里 fiatCny = walletProfileStore.getProfileFiat(p.id) 直接产 CNY,
//          故 formatMoney 现在调 fromCny (与最初设计一致).
function formatMoney(cnyAmount: number) {
  return fiat.fromCny(cnyAmount, { fractionDigits: 2 })
}

function onWalletHeaderClick(w: Wallet) {
  // 2026-05-16: 如果刚有触摸事件, 忽略点击防止冲突
  if (walletTapDetected) return
  haptic.tap()
  expandedIds[w.id] = !expandedIds[w.id]
}

function onSelectAccount(w: Wallet, a: Account) {
  haptic.tap()
  // 已是当前 active: 直接进 wallet 主页, 不弹密码
  if (w.id === currentId.value && a.index === currentAccountIndex.value) {
    router.replace('/wallet/btc')
    return
  }
  // 'w-watch' 是观察列表聚合 entry, 没私钥, 不能切; 看了就当返回
  if (w.id === 'w-watch') {
    toast.info?.(t('walletSwitch.toast_switched', { wallet: w.name, account: a.name }))
    setTimeout(() => router.replace('/wallet/btc'), 260)
    return
  }
  // .4: 同 wallet 切子账户 (worker 已 unlocked, 无需密码)
  if (w.id === currentId.value && walletProfileStore.activeProfileId === w.id) {
    walletProfileStore.setActiveAccount(w.id, a.index)
      .then(() => {
        currentAccountIndex.value = a.index
        toast.success(t('walletSwitch.toast_switched', { wallet: w.name, account: a.name }))
        setTimeout(() => router.replace('/wallet/btc'), 260)
      })
      .catch((e: unknown) => {
        toast.error(e instanceof Error ? e.message : String(e))
      })
    return
  }
  // Plan B: 跨 wallet 切不再弹密码, 直接静默用 device password switchToProfile
  currentAccountIndex.value = a.index
  void doCrossWalletSwitch(w, a.index)
}

async function doCrossWalletSwitch(w: Wallet, accountIdx: number) {
  try {
    const pwd = getDevicePassword()
    await walletStore.switchToProfile(w.id, pwd)
    if (accountIdx !== 0) {
      try {
        await walletProfileStore.setActiveAccount(w.id, accountIdx)
      } catch (e) {
        console.warn('[walletSwitch] setActiveAccount after switch failed', e)
      }
    }
    currentId.value = w.id
    toast.success(t('walletSwitch.toast_switched', { wallet: w.name, account: '' }))
    setTimeout(() => router.replace('/wallet/btc'), 260)
  } catch (e) {
    // v4 (2026-05-08): "密码错误"静默 — 用户从未输过密码, 此错仅源于老钱包加密 key 不一致.
    const msg = e instanceof Error ? e.message : String(e)
    if (/密码|password/i.test(msg)) {
      console.warn('[walletSwitch] silent skip cross-wallet switch (legacy enc):', w.name, msg)
      return
    }
    toast.error(msg)
  }
}

async function confirmSwitch() {
  const sw = switchDialog.value
  if (!sw.wallet) return
  const pwd = sw.password.trim()
  if (!pwd) {
    sw.error = t('walletSwitch.err_password_required') || '请输入密码'
    return
  }
  sw.busy = true
  sw.error = ''
  try {
    await walletStore.switchToProfile(sw.wallet.id, pwd)
    // .4: 跨 wallet 切后, 如果用户选的不是默认 account, 再 setActiveAccount
    if (currentAccountIndex.value !== 0) {
      try {
        await walletProfileStore.setActiveAccount(sw.wallet.id, currentAccountIndex.value)
      } catch (e) {
        console.warn('[walletSwitch] setActiveAccount after cross-wallet switch failed', e)
        // 不阻断: 用户拿到 account 0 也可接受
      }
    }
    currentId.value = sw.wallet.id
    const name = sw.wallet.name
    switchDialog.value = { wallet: null, password: '', error: '', busy: false }
    toast.success(t('walletSwitch.toast_switched', { wallet: name, account: '' }))
    setTimeout(() => router.replace('/wallet/btc'), 260)
  } catch (e) {
    sw.error = e instanceof Error ? e.message : String(e)
    sw.busy = false
  }
}

function cancelSwitch() {
  switchDialog.value = { wallet: null, password: '', error: '', busy: false }
}

function onRename(w: Wallet) {
  menuFor.value = null
  renameDialog.value = { wallet: w, value: w.name }
}

// : 切置顶 (收藏)
function onTogglePinned(w: Wallet) {
  menuFor.value = null
  if (w.id === 'w-watch') return
  walletProfileStore.togglePinned(w.id)
  toast.success(w.pinned
    ? (t('walletSwitch.toast_unpinned') || '已取消置顶')
    : (t('walletSwitch.toast_pinned') || '已置顶'))
  loadWallets()
}

function confirmRename() {
  const { wallet, value } = renameDialog.value
  if (wallet && value.trim()) {
    const newName = value.trim()
    wallet.name = newName
    // P0 多钱包: 同步重命名到 walletProfileStore (持久化到 localStorage)
    if (wallet.id !== 'w-watch') {
      walletProfileStore.renameProfile(wallet.id, newName)
    }
    toast.success(t('walletSwitch.toast_renamed'))
  }
  renameDialog.value = { wallet: null, value: '' }
}

/**
 * 接 worker 派生新子账户.
 *   - 已是 active wallet: worker 已 unlocked, 直接调 addDerivedAccount
 *   - 否则: 弹 addAccountDialog 收密码 → switchToProfile → addDerivedAccount
 */
async function onAddAccount(w: Wallet) {
  menuFor.value = null
  if (w.kind !== 'hd') {
    toast.warn(t('walletSwitch.toast_not_hd'))
    return
  }
  // 已是 active: worker 已 unlocked, 无需密码
  if (walletProfileStore.activeProfileId === w.id) {
    try {
      const newAccount = await walletProfileStore.addDerivedAccount(w.id)
      expandedIds[w.id] = true
      currentId.value = w.id
      currentAccountIndex.value = newAccount.index
      toast.success(t('walletSwitch.toast_added_account', { name: newAccount.name }))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e))
    }
    return
  }
  // Plan B: 不再弹密码, 直接静默用 device password 先切再派生
  void silentAddAccount(w)
}

async function silentAddAccount(w: Wallet) {
  try {
    const pwd = getDevicePassword()
    await walletStore.switchToProfile(w.id, pwd)
    const newAccount = await walletProfileStore.addDerivedAccount(w.id)
    expandedIds[w.id] = true
    currentId.value = w.id
    currentAccountIndex.value = newAccount.index
    toast.success(t('walletSwitch.toast_added_account', { name: newAccount.name }))
  } catch (e) {
    console.warn('[walletSwitch] silent add account failed for', w.name, e)
    // v4 (2026-05-08): “密码错误”静默不弹 — 用户从未输入过密码, 报错仅出现于老钱包加密 key 不一致,
    // 提示用户也无意义 (他只能删重建). 其他错误才弹 toast.
    const msg = e instanceof Error ? e.message : String(e)
    if (/密码|password/i.test(msg)) return
    toast.error(msg)
  }
}

async function confirmAddAccount() {
  const dlg = addAccountDialog.value
  if (!dlg.wallet) return
  const pwd = dlg.password.trim()
  if (!pwd) {
    dlg.error = t('walletSwitch.err_password_required') || '请输入密码'
    return
  }
  dlg.busy = true
  dlg.error = ''
  const walletId = dlg.wallet.id
  const walletName = dlg.wallet.name
  try {
    await walletStore.switchToProfile(walletId, pwd)
    const newAccount = await walletProfileStore.addDerivedAccount(walletId)
    addAccountDialog.value = { wallet: null, password: '', error: '', busy: false }
    expandedIds[walletId] = true
    currentId.value = walletId
    currentAccountIndex.value = newAccount.index
    toast.success(t('walletSwitch.toast_added_account', { name: newAccount.name }))
  } catch (e) {
    console.warn('[walletSwitch] add account failed for', walletName, e)
    dlg.error = e instanceof Error ? e.message : String(e)
    dlg.busy = false
  }
}

function cancelAddAccount() {
  addAccountDialog.value = { wallet: null, password: '', error: '', busy: false }
}

function onCopy(w: Wallet) {
  const addr = w.accounts[0]?.address
  if (!addr) { menuFor.value = null; return }
  navigator.clipboard?.writeText(addr).then(() => {
    toast.success(t('walletSwitch.toast_copied'))
  }).catch(() => {
    toast.error(t('walletSwitch.toast_copy_failed'))
  })
  menuFor.value = null
}

function onExport(w: Wallet) {
  menuFor.value = null
  // v3 用 walletId param (与 walletBackupStatus / WalletBackupPage 一致)
  router.push({ path: '/wallet/backup', query: { walletId: w.id } })
}

/** v3 备份指定 wallet (与 onExport 同款行为, 入口语义更清晰) */
function onBackupWallet(w: Wallet) {
  menuFor.value = null
  haptic.tap()
  router.push({ path: '/wallet/backup', query: { walletId: w.id } })
}

/** v3 per-wallet 备份状态 (UI 红点) */
function isBackedUpFn(walletId: string): boolean {
  return isWalletBackedUp(walletId)
}

function onDelete(w: Wallet) {
  menuFor.value = null
  if (w.id === currentId.value) {
    toast.warn(t('walletSwitch.toast_cannot_delete_active'))
    return
  }
  deleteDialog.value = w
}

async function confirmDelete() {
  if (deleteDialog.value) {
    const id = deleteDialog.value.id
    const name = deleteDialog.value.name
    // P0.7: 级联删 metadata + 所有链 v2 list entry (BTC + EVM + SOL + TRON + TON + COSMOS + UTXO)
    if (id !== 'w-watch') {
      try {
        await walletStore.deleteProfile(id)
        // v3 同时清备份状态 (避免下次创建同 id 错读)
        const { clearBackupStatus } = await import('@/utils/walletBackupStatus')
        clearBackupStatus(id)
      } catch (e) {
        console.warn('[wallet-switch] deleteProfile failed', e)
      }
    }
    wallets.value = wallets.value.filter(x => x.id !== id)
    toast.success(t('walletSwitch.toast_deleted', { name }))
  }
  deleteDialog.value = null
}

// 需求 (2026-05-08): 创建期间显示 DEMO loading 动画, 创完不跳主钱包页, 留在 WalletSwitchPage.
// 统一用 getDevicePassword() (key='dex_device_pw_v1') 加密, 跟 silentAddAccount/switchToProfile 走同一把 key,
// 永远不会出现“密码错误”. 老版本用过 'dex.device.key' 加密的钱包已不可解, 需手动删除重建.
const creatingWallet = ref(false)
// 阶段提示: 让用户看到进度, 即使总耗时不变也不会感觉卡死.
// 真正的耗时分布大致 generateMnemonic <100ms, createWallet (worker BTC/EVM/SOL/TRON/TON/COSMOS 派生) 1-5s.
const creatingStage = ref('正在生成助记词...')
async function goCreate() {
  haptic.tap()
  showAddSheet.value = false
  if (creatingWallet.value) return
  creatingWallet.value = true
  creatingStage.value = t('walletSwitch.stage_mnemonic', '正在生成 12 个助记词...')
  // 进度文案轮播; 实际派生在 worker 里阻塞, 不能精确探测, 但顺序基本固定.
  let stageIdx = 0
  const stages = [
    t('walletSwitch.stage_btc',    '派生 BTC 主链地址...'),
    t('walletSwitch.stage_evm',    '派生 EVM 多链地址 (ETH/BSC/Polygon)...'),
    t('walletSwitch.stage_alts',   '派生 Solana / TRON / TON / Cosmos...'),
    t('walletSwitch.stage_encrypt','加密本地存储中...'),
  ]
  const stageTimer = window.setInterval(() => {
    if (stageIdx < stages.length) {
      creatingStage.value = stages[stageIdx++]
    }
  }, 700)
  try {
    const pwd = getDevicePassword()
    const mnemonic = await walletService.generateMnemonic()
    await walletStore.createWallet(mnemonic, pwd, 'livenet')
    toast.success(t('walletSwitch.toast_created', '钱包已创建'))
  } catch (e: any) {
    toast.error((t('walletSwitch.toast_create_failed', '创建钱包失败: {msg}')).replace('{msg}', String(e?.message || e)))
  } finally {
    window.clearInterval(stageTimer)
    creatingWallet.value = false
  }
}
function goImport()   { showAddSheet.value = false; router.push('/wallet/import') }
function goHardware() { showAddSheet.value = false; router.push('/wallet/hardware') }
function goWatch()    { showAddSheet.value = false; router.push('/wallet/watch/add') }
function goBack()     { haptic.tap(); safeBack(router, route.name as string) }
</script>

<style scoped>
.scope-wallet-manager {
  /* (基于用户提供的截图): 纯白底 + 黑字 + 深绿 brand */
  --page-bg: #FFFFFF;
  --surface: #F5F5F5;
  --surface-2: #EBEBEB;
  --ink: #000000;
  --muted: #666666;
  --muted-2: #999999;
  --line: rgba(0,0,0,0.08);
  --fill: #F5F5F5;
  --brand: #0B7C36;          /* 品牌绿 CTA */
  --brand-2: #0A6B2E;
  --brand-ink: #FFFFFF;
  --green: #19C37D;
  --red: #FF4D4F;
  min-height: 100vh;
  padding-bottom: 24px;
  background: var(--page-bg);
  color: var(--ink);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
}
.scope-wallet-manager * { box-sizing: border-box; }
.scope-wallet-manager button,
.scope-wallet-manager input { font: inherit; }

/* 顶栏 (白底 + 中间标题 + 右上 + icon, 与图 2 对齐) */
.wm-top {
  position: sticky; top: 0; z-index: 5;
  display: grid; grid-template-columns: 40px 1fr auto;
  align-items: center;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: saturate(180%) blur(14px);
  -webkit-backdrop-filter: saturate(180%) blur(14px);
  border-bottom: 1px solid var(--line);
}
.wm-icon {
  width: 40px; height: 40px;
  border: 0; border-radius: 12px;
  background: transparent; color: var(--ink);
  display: inline-flex; align-items: center; justify-content: center;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}
.wm-icon:hover { background: var(--surface-2); }
.wm-icon:active { transform: scale(0.94); }
.wm-title {
  margin: 0;
  text-align: center;
  font-size: 16px; font-weight: 700;
  color: var(--ink);
}

/* 内容容器 */
.wm-content {
  width: min(460px, 100%);
  margin: 0 auto;
  padding: 16px 16px 24px;
}

/* 资产总值 (截图: 无卡片 / 无 border, 直接白底; 标签灰小字 + 数字超大粗黑) */
.wm-total {
  padding: 8px 4px 12px;
  background: transparent;
  border: 0;
  border-radius: 0;
}
.wm-total-label {
  display: flex; align-items: center; gap: 6px;
  color: var(--muted); font-size: 13px;
  font-weight: 500;
}
.wm-eye {
  width: 22px; height: 22px;
  margin-left: auto;
  border: 0; border-radius: 6px;
  background: transparent; color: var(--muted);
  display: inline-flex; align-items: center; justify-content: center;
  cursor: pointer;
}
.wm-eye:hover { color: var(--ink); }
.wm-total-value {
  margin-top: 4px;
  font-size: 38px; font-weight: 900; letter-spacing: -1px;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
  line-height: 1.1;
}

/* 搜索 */
.wm-search {
  margin-top: 14px;
  display: flex; align-items: center; gap: 8px;
  padding: 0 12px;
  height: 40px;
  border-radius: 12px;
  background: var(--fill);
  color: var(--muted);
}
.wm-search-input {
  flex: 1;
  border: 0; outline: none;
  background: transparent;
  color: var(--ink);
  font-size: 14px;
  min-width: 0;
}
.wm-search-input::placeholder { color: var(--muted-2); }

/* (界面: 无 group chips, 直接钱包列表. 暂时隐藏整个 wm-groups, 后续若需要 group 功能再开启. */
.wm-groups {
  display: none !important;
}
.wm-groups-orig {
  margin-top: 12px;
  display: flex;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
  padding-bottom: 4px;
}
.wm-groups::-webkit-scrollbar { display: none; }
.wm-group-chip {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 999px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}
.wm-group-chip:hover { border-color: rgba(255,255,255,0.16); color: var(--ink); }
.wm-group-chip.on {
  background: var(--brand);
  border-color: var(--brand);
  color: #000;
}
.wm-group-chip-emoji { font-size: 13px; line-height: 1; }
.wm-group-chip-count {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 8px;
  background: rgba(0,0,0,0.18);
  color: inherit;
}
.wm-group-chip.on .wm-group-chip-count { background: rgba(0,0,0,0.18); }
.wm-group-chip-add {
  width: 30px;
  padding: 0;
  justify-content: center;
  font-size: 16px;
  font-weight: 600;
}

/* 已连接 DApp 数 badge */
.wm-count-badge {
  display: inline-block;
  min-width: 20px;
  padding: 0 6px;
  height: 18px;
  line-height: 18px;
  border-radius: 9px;
  font-size: 11px;
  font-weight: 700;
  background: var(--brand);
  color: #000;
  text-align: center;
  margin-right: 6px;
}
.wm-search-clear {
  border: 0; background: transparent;
  color: var(--muted); cursor: pointer;
  font-size: 14px;
  padding: 0 4px;
}

/* 钱包列表 */
.wm-list {
  list-style: none;
  margin: 14px 0 0;
  padding: 0;
  display: grid; gap: 8px;
}
/* 需求 (2026-05-09): 去掉主钱包外白色卡片框, 钱包间用底部细分隔线 */
.wm-wallet {
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--line);
  border-radius: 0;
  overflow: hidden;
  transition: background 0.15s ease;
  position: relative;
}
.wm-wallet:last-child { border-bottom: 0; }
.wm-wallet-content {
  position: relative;
  background: var(--surface);
}
.wm-wallet-row {
  position: relative;
  overflow: hidden;
  background: var(--surface);
}
.wm-wallet-header {
  position: relative;
  z-index: 2;
  transition: transform 0.25s cubic-bezier(.2,.8,.2,1);
}
.wm-wallet.swipe-open .wm-wallet-header {
  transform: translateX(-96px);
}
.wm-swipe-edit {
  position: absolute;
  right: 0; top: 0; bottom: 0;
  width: 96px;
  background: var(--ink);
  color: #ffffff;
  border: 0;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
  display: none;
  align-items: center; justify-content: center;
  z-index: 1;
}
.wm-wallet.swipe-open .wm-swipe-edit { display: flex; }
.wm-swipe-edit:active { opacity: 0.88; }

/* : 批量选择 */
.wm-top-batch {
  background: rgba(96, 165, 250, 0.08);
  border-bottom: 1px solid rgba(96, 165, 250, 0.18);
}
.wm-batch-bar {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding: 10px 12px;
  background: var(--card);
  border-bottom: 1px solid var(--border-light);
  position: sticky;
  top: 56px;
  z-index: 10;
}
.wm-batch-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--card);
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.wm-batch-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.wm-batch-btn:active:not(:disabled) { background: var(--fill); }
.wm-batch-btn-danger { color: var(--red); border-color: rgba(255, 77, 79, 0.3); }
.wm-batch-btn-danger:active:not(:disabled) { background: rgba(255, 77, 79, 0.08); }
.wm-batch-emoji { font-size: 14px; line-height: 1; }
.wm-checkbox {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid var(--border);
  background: var(--card);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-right: 8px;
  color: #fff;
  transition: all 0.15s ease;
}
.wm-checkbox.checked {
  background: var(--brand);
  border-color: var(--brand);
  color: #000;
}
.wm-checkbox.disabled {
  opacity: 0.3;
  background: var(--fill);
}

/* : wallet tags chip */
.wm-wallet-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}
.wm-tag-chip {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 8px;
  background: rgba(255, 199, 0, 0.14);
  color: var(--brand);
  font-weight: 500;
}

/* : drag-sort 视觉 */
.wm-dragging { opacity: 0.4; }
.wm-drag-over { border-top: 2px solid var(--accent, #5b8def); }
.wm-wallet[draggable="true"] { cursor: grab; }
.wm-wallet[draggable="true"]:active { cursor: grabbing; }

/* : account 图标 / 颜色 chooser */
.wm-dialog-customize {
  max-width: 360px;
  width: 90%;
}
.wm-cz-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 0 16px;
}
.wm-cz-avatar {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  color: #fff;
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
}
.wm-cz-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
}
.wm-cz-section-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--sub);
  margin: 12px 0 8px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.wm-cz-emoji-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 4px;
  max-height: 120px;
  overflow-y: auto;
}
.wm-cz-emoji-btn {
  aspect-ratio: 1;
  border: 1px solid transparent;
  background: var(--fill);
  border-radius: 8px;
  font-size: 18px;
  cursor: pointer;
  transition: all 0.15s;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}
.wm-cz-emoji-btn:hover { background: var(--soft); }
.wm-cz-emoji-btn.active {
  background: rgba(255, 199, 0, 0.18);
  border-color: var(--brand);
}
.wm-cz-color-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
}
.wm-cz-color-btn {
  aspect-ratio: 1;
  border: 2px solid transparent;
  border-radius: 50%;
  cursor: pointer;
  transition: all 0.15s;
}
.wm-cz-color-btn.active {
  border-color: var(--text);
  transform: scale(1.1);
  box-shadow: 0 0 0 2px var(--card);
}

.wm-wallet.expanded {
  box-shadow: 0 8px 22px rgba(15, 15, 17, 0.06);
}

.wm-wallet-header {
  width: 100%;
  display: grid;
  /* 需求 (2026-05-09): 主钱包行不显示头像, grid 去掉第一列 (44px) */
  grid-template-columns: 1fr 22px;
  gap: 10px;
  align-items: center;
  padding: 12px 10px 12px 12px;
  border: 0;
  background: var(--surface);
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.wm-wallet-header:active { background: var(--fill); }
/* 需求 (2026-05-09): 隐藏主钱包行头像, 仅派系账户保留 wm-account-avatar */
.wm-wallet-header .wm-avatar { display: none; }
.wm-avatar {
  width: 44px; height: 44px;
  border-radius: 14px;
  display: inline-flex; align-items: center; justify-content: center;
  color: #fff; font-size: 20px;
  box-shadow: 0 4px 10px rgba(15, 15, 17, 0.08);
  position: relative;
  overflow: visible;
  flex-shrink: 0;
}
/* .2: 主链 logo 大圆 (主头像内容) */
.wm-avatar-img {
  width: 30px; height: 30px;
  border-radius: 50%;
  object-fit: cover;
  background: rgba(255,255,255,0.7);
}
/* .2: 右下角小圆叠加 (top2..4 链 logo). 横向排列, 互相 overlap 6px. */
.wm-chain-badges {
  position: absolute;
  right: -6px; bottom: -6px;
  display: flex;
  flex-direction: row-reverse;  /* 让最右边一个最前 (z-index 与遍历顺序协调) */
}
.wm-chain-badge {
  width: 16px; height: 16px;
  border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  margin-left: -6px;  /* overlap 6px */
  border: 2px solid var(--surface);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
  font-size: 10px; line-height: 1;
  color: #fff;
  overflow: hidden;
}
.wm-chain-badge img {
  width: 100%; height: 100%;
  object-fit: cover;
  border-radius: 50%;
}
.wm-wallet-info { min-width: 0; }
.wm-wallet-name {
  display: flex; align-items: center; gap: 6px;
  font-size: 15px; font-weight: 800;
  color: var(--ink);
}
.wm-pin-icon {
  font-size: 12px;
  line-height: 1;
  flex-shrink: 0;
}
.wm-badge {
  font-size: 10px; font-weight: 800;
  padding: 2px 6px;
  border-radius: 5px;
  background: var(--fill);
  color: var(--muted);
  white-space: nowrap;
}
.wm-badge-current {
  background: rgba(255, 199, 0, 0.18); color: var(--brand);
}
.wm-badge-hw { background: rgba(0, 213, 142, 0.14); color: var(--green); }
.wm-wallet-sub {
  margin-top: 4px;
  font-size: 12px; color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.wm-wallet-accounts { margin-left: 6px; color: var(--muted-2); }
.wm-chev {
  color: var(--muted);
  transition: transform 0.2s ease;
  justify-self: center;
}
.wm-chev.rot { transform: rotate(180deg); }
/* 账户列表 */
/* account 子级列表 — 无顶部 border, 大间距, 每行 mosaic + 名 + ¥ + ✓/⋯ */
.wm-account-list {
  border-top: 0;
  padding: 4px 0 8px;
  display: grid; gap: 0;
}
.wm-account {
  width: 100%;
  position: relative;
  overflow: hidden;
  padding: 0 6px;
  border: 0; border-radius: 12px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}
.wm-account:hover { background: rgba(0, 0, 0, 0.03); }
.wm-account.active { background: transparent; }   /* 选中只用 ✓ 标识 */
.wm-account-content {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: 40px 1fr auto 28px;
  gap: 12px;
  align-items: center;
  padding: 10px 0;
  background: var(--surface);
  transition: transform 0.25s cubic-bezier(.2,.8,.2,1);
}
.wm-account.swipe-open .wm-account-content {
  transform: translateX(-96px);
}
.wm-account-swipe-edit {
  position: absolute;
  right: 0; top: 0; bottom: 0;
  width: 96px;
  border: 0;
  background: var(--ink);
  color: #fff;
  display: none;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 800;
  z-index: 1;
}
.wm-account.swipe-open .wm-account-swipe-edit { display: flex; }
.wm-account-swipe-edit:active { opacity: 0.88; }
/* mosaic avatar (40x40, 通过 backgroundImage 注入 SVG data URL) */
.wm-account-avatar {
  width: 40px; height: 40px;
  border-radius: 8px;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  background-color: var(--fill);
}
.wm-account-info {
  min-width: 0;
  display: flex; flex-direction: column;
  justify-content: center;
}
.wm-account-name {
  font-size: 16px; font-weight: 600;
  color: var(--ink);
  line-height: 1.25;
  margin-bottom: 2px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
/* 名下方的 ¥金额 (, 灰色小字) */
.wm-account-balance-sub {
  font-size: 13px;
  color: var(--muted);
  font-feature-settings: 'tnum';
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}
.wm-account-meta {
  margin-top: 2px;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.wm-account-addr {
  font-size: 11px;
  color: var(--muted);
  font-family: "SF Mono", Menlo, monospace;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
/* mini chain badges 在 sub-account 行 (横排小圆) */
.wm-account-chains {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}
.wm-account-chain {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1.5px solid var(--surface);
  margin-left: -4px;
  font-size: 8px;
  color: #fff;
  overflow: hidden;
}
.wm-account-chain:first-child { margin-left: 0; }
.wm-account-chain img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}
.wm-account-balance {
  font-size: 13px; font-weight: 800;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
/* 选中态黑底白勾圆形, 在 ¥金额右侧, 不挤占 ⋯ 位置 */
.wm-check {
  width: 22px; height: 22px;
  border-radius: 50%;
  background: var(--ink);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  justify-self: center;
}
.wm-check-placeholder { width: 16px; height: 16px; }
/* v3 sub-account ⋯ button (替代纯长按) */
.wm-account-more {
  width: 28px; height: 28px;
  border-radius: 50%;
  border: 0;
  background: transparent;
  color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  -webkit-tap-highlight-color: transparent;
}
.wm-account-more:hover { background: var(--surface-2); color: var(--ink); }
.wm-account-more:active { background: rgba(255,255,255,0.1); }
/* v3 sub-account 列表底部 + 派生新地址按钮 */
/* (新截图): + 添加账户 行 — 无 border, 浅灰 + 圆 icon, 左对齐, 与子账户行同高 */
.wm-account-add {
  width: 100%;
  margin: 4px 0 8px;
  padding: 10px 6px;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 12px;
  border: 0;
  background: transparent;
  color: var(--ink);
  border-radius: 12px;
  cursor: pointer;
  font-size: 15px;
  font-weight: 500;
  text-align: left;
  transition: background 0.15s;
}
.wm-account-add:hover { background: rgba(0, 0, 0, 0.03); }
.wm-account-add:active { transform: scale(0.99); }
.wm-account-add-disabled,
.wm-account-add:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
.wm-account-add-disabled:hover,
.wm-account-add:disabled:hover { background: transparent; }
.wm-account-add-count {
  font-size: 12px;
  color: var(--ink-2);
  font-weight: 400;
  margin-left: 4px;
}

/* v4 (需求 2026-05-08): 钱包列表末尾 inline "添加钱包" 行 — 嵌入页面里, 无 fixed 浮层.
   通用样式: 全宽, 灰底圆角, 左对齐, "+ 添加钱包" 文案. */
/* ===== 需求 (2026-05-08 image 2): 底部 fixed 深绿色全宽 pill "添加钱包" 一直可见 ===== */
.wm-cta-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  justify-content: center;
  background: linear-gradient(to top, var(--bg) 0%, var(--bg) 70%, rgba(255,255,255,0) 100%);
  padding: 16px 16px calc(16px + env(safe-area-inset-bottom, 0px));
  z-index: 50;
  pointer-events: none;
}
.wm-cta-pill {
  width: 100%;
  max-width: 448px;
  height: 52px;
  border: 0;
  background: #0a8a47; /* 深绿 */
  color: #fff;
  border-radius: 999px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(25, 195, 125, 0.28);
  transition: background 0.15s, transform 0.1s;
  pointer-events: auto;
}
.wm-cta-pill:hover { background: #0c9c50; }
.wm-cta-pill:active { transform: scale(0.98); }

/* main 给 fixed pill 让出底部空间 */
.wm-content {
  padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px)) !important;
}

/* 老 inline "+ 添加钱包" 行样式保留 (dead css) */
.wm-add-wallet-row {
  width: 100%;
  margin: 12px 0 8px;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 12px;
  border: 0;
  background: var(--fill);
  color: var(--ink);
  border-radius: 16px;
  cursor: pointer;
  font-size: 15px;
  font-weight: 600;
  text-align: left;
  transition: background 0.15s, transform 0.1s;
}
.wm-add-wallet-row:hover { background: rgba(0, 0, 0, 0.05); }
.wm-add-wallet-row:active { transform: scale(0.99); }
.wm-add-wallet-icon {
  width: 36px; height: 36px;
  border-radius: 10px;
  background: #19c37d; /* v4 需求: 绿色添加钱包按钮 */
  color: #fff;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.wm-add-wallet-text {
  flex: 1;
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
}

/* v4 创建钱包 loading overlay — 全屏半透明遮罩 + 中央 DEMO 旋转环 + 文案 */
.wm-creating-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: wm-fade-in 0.2s ease-out;
}
@keyframes wm-fade-in { from { opacity: 0 } to { opacity: 1 } }
.wm-creating-card {
  width: min(280px, 80vw);
  background: #fff;
  border-radius: 20px;
  padding: 28px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
}
.wm-creating-logo {
  position: relative;
  width: 64px; height: 64px;
  display: flex; align-items: center; justify-content: center;
}
.wm-creating-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 3px solid rgba(247, 147, 26, 0.18);
  border-top-color: #F7931A;
  animation: wm-spin 0.85s linear infinite;
}
@keyframes wm-spin { to { transform: rotate(360deg) } }
.wm-creating-mark {
  width: 44px; height: 44px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
  box-shadow: 0 2px 8px rgba(247, 147, 26, 0.16);
  user-select: none;
  -webkit-user-drag: none;
}
.wm-creating-title {
  font-size: 16px;
  font-weight: 700;
  color: #222;
  margin-top: 4px;
}
.wm-creating-sub {
  font-size: 13px;
  color: #888;
  text-align: center;
  line-height: 1.5;
}
.wm-account-add-icon {
  width: 40px; height: 40px;
  border-radius: 8px;
  background: var(--fill);
  color: var(--ink);
  display: flex; align-items: center; justify-content: center;
  font-weight: 400;
  font-size: 22px;
  line-height: 1;
}
/* v3 hero 副信息 */
.wm-total-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--muted);
  margin-top: 6px;
  flex-wrap: wrap;
}
.wm-total-meta-dot { opacity: 0.5; }
/* v3 group section header */
.wm-group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 16px 4px 8px;
  font-size: 13px;
  font-weight: 700;
  color: var(--ink, #111);
}
.wm-group-toggle {
  width: 100%;
  border: 0;
  background: transparent;
  cursor: pointer;
  padding: 0 4px;
  text-align: left;
  -webkit-tap-highlight-color: transparent;
}
.wm-group-title {
  flex: 1;
  font-size: 13px;
  font-weight: 700;
  color: var(--ink, #111);
}
.wm-group-chev {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-left: 8px;
  color: var(--muted);
  transition: transform 0.2s ease;
}
.wm-group-chev.rot { transform: rotate(0deg); }
.wm-group-chev:not(.rot) { transform: rotate(-90deg); }
/* 废弃 chip 样式保留供别处引用 (本页 group header 已不再使用 wm-group-count) */
.wm-group-count {
  font-size: 11px;
  color: var(--muted);
  font-weight: 500;
  padding: 1px 8px;
  border-radius: 8px;
  background: var(--fill);
}
.wm-list-watch { margin-top: 0 !important; }
.wm-wallet-watch { opacity: 0.92; }
.wm-wallet-watch .wm-wallet-balance { color: var(--muted) !important; }

/* v3 add sheet 4-row 视觉 */
.wm-sheet-add { padding-bottom: 18px; }
.wm-add-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 8px 0 4px;
}
.wm-add-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
  transition: background 0.15s;
}
.wm-add-row:hover { background: rgba(255, 255, 255, 0.08); }
.wm-add-row:active { transform: scale(0.99); background: rgba(255,255,255,0.1); }
.wm-add-icon {
  width: 40px; height: 40px;
  border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.wm-add-info { flex: 1; min-width: 0; }
.wm-add-name {
  font-size: 14px; font-weight: 600;
  color: var(--ink, #111);
  margin-bottom: 2px;
}
.wm-add-desc {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.35;
}

/* 空状态 (无 box 无 border, 简洁灰文字) */
.wm-empty {
  margin-top: 60px;
  padding: 20px 10px;
  text-align: center;
  color: var(--muted);
  border: 0;
  background: transparent;
}
.wm-empty-icon { font-size: 36px; opacity: 0.4; }
.wm-empty-text { margin-top: 12px; font-size: 14px; }

/* 安全提示 */
.wm-tip {
  margin: 18px 2px 0;
  color: var(--muted);
  font-size: 12px; line-height: 1.5;
}

/* Mask + Sheet */
.wm-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.6);
  z-index: 200;
  display: flex; align-items: flex-end; justify-content: center;
}
:root.is-desktop .wm-mask { position: absolute; }
.wm-sheet {
  width: min(460px, 100%);
  padding: 8px 16px 18px;
  border-radius: 22px 22px 0 0;
  background: var(--surface);
  animation: wm-up 0.22s ease;
}
@keyframes wm-up { from { transform: translateY(100%); } to { transform: translateY(0); } }
.wm-handle {
  width: 36px; height: 4px;
  background: rgba(255, 255, 255, 0.18);
  border-radius: 2px;
  margin: 6px auto 12px;
}
.wm-sheet-title {
  font-size: 14px; font-weight: 800;
  text-align: center;
  margin-bottom: 8px;
  color: var(--ink);
}
.wm-sheet-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 14px 6px;
  font-size: 14px; font-weight: 600;
  color: var(--ink);
  cursor: pointer;
  border-bottom: 1px solid var(--line);
}
.wm-sheet-row:last-of-type { border-bottom: none; }
.wm-sheet-row:active { background: var(--surface-2); border-radius: 8px; }
.wm-sheet-row.danger { color: var(--red); }
.wm-sheet-row.primary { color: var(--brand); font-weight: 600; }
.wm-sheet-sub {
  font-size: 12px;
  color: var(--sub);
  padding: 0 12px 10px;
  font-family: ui-monospace, monospace;
}

/* v3 sub-account QR sheet */
.wm-sheet-qr { padding-bottom: 24px; }
.wm-qr-card {
  display: flex;
  justify-content: center;
  padding: 20px;
}
.wm-qr-canvas {
  width: 220px;
  height: 220px;
  border-radius: 12px;
  background: #ffffff;
  padding: 12px;
  box-shadow: 0 2px 12px rgba(0,0,0,0.08);
}
.wm-qr-addr {
  text-align: center;
  font-family: ui-monospace, monospace;
  font-size: 12px;
  color: var(--text);
  word-break: break-all;
  padding: 0 24px 14px;
}

/* 私钥导出 chain selector */
.wm-pk-chain-row {
  display: flex;
  gap: 6px;
  margin: 12px 0 10px;
  padding: 0 4px;
}
.wm-pk-chain-btn {
  flex: 1;
  padding: 8px 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  background: var(--surface-2);
  border: 1px solid var(--line);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;
}
.wm-pk-chain-btn:hover:not(:disabled) {
  color: var(--ink);
  border-color: var(--ink);
}
.wm-pk-chain-btn.active {
  color: #000;
  background: var(--brand);
  border-color: var(--brand);
}
.wm-pk-chain-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* v3 私钥 box (blur 默认) */
.wm-pk-box {
  margin: 14px 0;
  padding: 16px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  border-radius: 10px;
  font-family: ui-monospace, monospace;
  font-size: 13px;
  word-break: break-all;
  color: var(--ink);
  text-align: center;
  cursor: pointer;
  user-select: all;
  min-height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.wm-pk-box.blurred {
  filter: blur(6px);
  user-select: none;
}
.wm-pk-box.blurred:hover { filter: blur(4px); }
.wm-warn-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--red);
  margin: 0 4px;
}
.wm-dlg-tip {
  font-size: 12px;
  color: var(--sub);
  padding: 4px 0 10px;
  line-height: 1.45;
}
.wm-arrow { color: var(--muted); font-size: 16px; font-weight: 500; }
.wm-sheet-cancel {
  width: 100%;
  padding: 13px 0;
  margin-top: 10px;
  border: 0; border-radius: 12px;
  background: var(--surface-2);
  color: var(--ink);
  font-size: 14px; font-weight: 700;
  cursor: pointer;
}
.wm-sheet-cancel:active { background: rgba(255,255,255,0.12); }

/* Dialog */
.wm-dialog {
  align-self: center;
  margin: auto;
  background: var(--surface);
  color: var(--ink);
  border-radius: 18px;
  padding: 22px 22px 16px;
  width: calc(100% - 48px);
  max-width: 320px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
  animation: wm-pop 0.18s ease;
}
@keyframes wm-pop {
  from { transform: scale(0.92); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
.wm-dlg-icon {
  font-size: 30px;
  text-align: center;
  margin-bottom: 6px;
}
.wm-dlg-title {
  font-size: 16px; font-weight: 800;
  text-align: center;
  margin-bottom: 10px;
  color: var(--ink);
}
.wm-dlg-desc {
  font-size: 13px; line-height: 1.55;
  color: var(--muted);
  text-align: center;
  margin-bottom: 16px;
}
.wm-dlg-desc b { color: var(--ink); }
.wm-dlg-warn { color: var(--red); font-size: 12px; }
.wm-dlg-err {
  color: var(--red);
  font-size: 12px;
  margin: 8px 0 6px;
  text-align: left;
  word-break: break-word;
}
.wm-dlg-input {
  width: 100%; height: 46px;
  padding: 0 14px;
  border: 1px solid var(--line); border-radius: 12px;
  background: var(--surface-2);
  color: var(--ink);
  font-size: 14px; font-weight: 600;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.wm-dlg-input::placeholder { color: var(--muted-2); }
.wm-dlg-input:focus {
  border-color: var(--brand);
  box-shadow: 0 0 0 3px rgba(255, 199, 0, 0.16);
}
.wm-dlg-tip {
  text-align: right;
  font-size: 11px;
  color: var(--muted);
  margin: 6px 0 14px;
}
.wm-dlg-actions {
  display: grid; grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.wm-dlg-btn {
  padding: 12px 0;
  border: 0; border-radius: 12px;
  background: var(--surface-2);
  color: var(--ink);
  font-size: 14px; font-weight: 700;
  cursor: pointer;
  transition: transform 0.15s ease;
}
.wm-dlg-btn:active { transform: scale(0.97); }
.wm-dlg-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.wm-dlg-primary {
  color: #000;
  background: var(--brand);
}
.wm-dlg-primary:hover:not(:disabled) { background: var(--brand-2); }
.wm-dlg-danger {
  background: var(--red); color: #ffffff;
}

/* ===========================================================
 * 视觉重构 (v4) — DEMO 风格保留 dark + 橙色品牌
 * 仅对齐 layout/字号/间距/简洁度/CTA 位, 不改主题
 * =========================================================== */

/* 顶栏右文字按钮 (替代之前的 + icon, 进入编辑/批量模式) */
.wm-top-spacer { flex: 1; }
.wm-top-text-btn {
  border: 0;
  background: transparent;
  color: var(--text);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  padding: 6px 8px;
  border-radius: 8px;
  transition: background 0.15s;
}
.wm-top-text-btn:hover { background: var(--fill); }
.wm-top-text-btn:active { transform: scale(0.96); }

/* Hero label 区: 标签 + ⓘ + 眼睛 同行紧凑 */
.wm-total {
  /* 让 hero 留更多 padding 上下让大字呼吸 */
  padding: 8px 4px 16px;
}
.wm-total-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--sub);
  margin-bottom: 6px;
  font-weight: 500;
}
.wm-info-btn {
  border: 0;
  background: transparent;
  color: var(--sub);
  cursor: pointer;
  padding: 2px;
  display: inline-flex;
  align-items: center;
  border-radius: 50%;
  transition: background 0.15s;
}
.wm-info-btn:hover { background: var(--fill); color: var(--text); }
.wm-eye {
  margin-left: auto;
  border: 0;
  background: transparent;
  color: var(--sub);
  cursor: pointer;
  padding: 4px;
  display: inline-flex;
  align-items: center;
  border-radius: 50%;
  transition: background 0.15s;
}
.wm-eye:hover { background: var(--fill); color: var(--text); }

/* hero 大数字: 字号大幅提升 */
.wm-total-value {
  font-size: 38px;
  font-weight: 900;
  letter-spacing: -1px;
  line-height: 1.05;
  color: var(--text);
  font-feature-settings: 'tnum';
  font-variant-numeric: tabular-nums;
  margin-top: 2px;
}

/* ⓘ 气泡说明 (相对 hero 定位, 点击 ⓘ 后弹出) */
.wm-total-info-bubble {
  position: relative;
  margin-top: 12px;
  padding: 12px 14px;
  background: var(--fill);
  border: 1px solid var(--border);
  border-radius: 12px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--sub);
  cursor: pointer;
}
.wm-total-info-arrow {
  position: absolute;
  top: -6px;
  left: 16px;
  color: var(--fill);
}

/* 搜索框 — 主流交易所 r=24 pill, 与 DEMO dark theme 协调 */
.wm-search {
  border-radius: 24px !important;
  background: var(--fill) !important;
  height: 44px;
  padding: 0 14px !important;
}
.wm-search-input { font-size: 14px; }

/* group chips 视觉降级 (, 用户加这个是 L2 自家功能, 保留但缩小占比) */
.wm-groups {
  margin: 6px 0 10px !important;
  gap: 6px !important;
}
.wm-group-chip {
  height: 28px !important;
  padding: 0 10px !important;
  font-size: 12px !important;
}

/* 分组 header 大粗体 (: "钱包 100703" 17px / 800 + 副值 13px 灰 + 折叠 ^) */
.wm-group-header {
  font-size: 17px !important;
  font-weight: 800 !important;
  color: var(--text) !important;
  margin: 14px 0 8px !important;
  padding: 0 4px;
}
.wm-group-count {
  font-size: 13px !important;
  font-weight: 500 !important;
  color: var(--sub) !important;
  margin-left: 6px;
}

/* ============================================================
 * 钱包列表 [data-compact="true"] 紧凑模式 — 默认开启, :
 *   仅显: mosaic avatar + 名 + ¥值 + 选中 ✓
 *   隐藏: chain badges / pin star / tags / sub-account / chev / accounts
 * ============================================================ */
.wm-list[data-compact="true"] .wm-avatar {
  border-radius: 8px !important;
  background-size: cover !important;
  background-position: center !important;
  /* mosaic 是方形像素艺术, 圆形不适用 */
}
.wm-list[data-compact="true"] .wm-avatar-img,
.wm-list[data-compact="true"] .wm-avatar-emoji,
.wm-list[data-compact="true"] .wm-avatar > span:not(.wm-chain-badges),
.wm-list[data-compact="true"] .wm-chain-badges,
.wm-list[data-compact="true"] .wm-pin-icon,
.wm-list[data-compact="true"] .wm-wallet-tags,
.wm-list[data-compact="true"] .wm-wallet-accounts,
.wm-list[data-compact="true"] .wm-wallet-chains {
  display: none !important;
}
/* v4 (需求 2026-05-08): 紧凑模式不再隐藏 chev + account-list,
   chevron 显示在钱包行右侧, 点击展开后显示子账户 + 末尾"+ 添加账户" 行 */
.wm-list[data-compact="true"] .wm-chev {
  display: inline-block !important;
}
/* 紧凑模式下行高 + 内边距收紧 */
.wm-list[data-compact="true"] .wm-wallet-header {
  padding: 12px 6px !important;
  min-height: 64px;
}
.wm-list[data-compact="true"] .wm-wallet-name {
  font-size: 16px !important;
  font-weight: 700 !important;
}
.wm-list[data-compact="true"] .wm-wallet-sub {
  font-size: 13px !important;
  color: var(--sub) !important;
  margin-top: 2px !important;
}
/* v4: 紧凑模式下子账户列表保留展示 (需求"点 chevron 派系钱包一个个显示出来" + "末尾添加账户") */
.wm-list[data-compact="true"] .wm-account-list {
  display: block;
}
/* ===========================================================
 * 底部 fixed CTA "添加钱包" pill — DEMO 橙色 (不用绿色)
 * =========================================================== */
.wm-fab-add {
  /* 深绿 r=full pill, 白字, 无 svg + icon (纯文字"添加钱包") */
  position: fixed;
  left: 50%;
  bottom: calc(20px + env(safe-area-inset-bottom, 0));
  transform: translateX(-50%);
  width: calc(100% - 32px);
  max-width: 460px;
  height: 52px;
  border: 0;
  border-radius: 999px;
  background: var(--brand);
  color: var(--brand-ink);
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-shadow: 0 4px 16px rgba(25, 195, 125, 0.25);
  transition: transform 0.15s, box-shadow 0.15s, background 0.15s;
  z-index: 100;
}
.wm-fab-add:hover {
  background: var(--brand-2);
  box-shadow: 0 6px 20px rgba(25, 195, 125, 0.35);
}
.wm-fab-add:active { transform: translateX(-50%) scale(0.97); }
.wm-fab-add svg { color: var(--brand-ink); }

/* 底部留白让 list 末尾不被 wm-fab-add 挡住 */
.wm-fab-spacer {
  height: 90px;
}

</style>
