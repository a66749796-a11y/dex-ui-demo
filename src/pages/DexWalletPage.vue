<template>
  <!-- 交易所专属钱包页
       三 tab 并行:
         BTC 主网       layer='l1' 数据源
         DEMO 撮合层    channelStore (演示通道)
         DEMO 链        useDexChainAssetsStore (演示数据)
       命名约定: 代码内 layer='l1'|'l2' 是技术 key.
  -->
  <div class="scope-dex-wallet">
    <!-- 顶栏 -->
    <header class="bw-top">
      <button class="bw-icon" type="button" :aria-label="t('common.close') || '关闭'" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
      <h1 class="bw-title">{{ t('dex_wallet.title') || 'DEMO 钱包' }}</h1>
      <span class="bw-spacer"></span>
    </header>

    <main class="bw-content">
      <!-- 账户区 + L2 式子钱包选择器（点击展开 / 折叠） -->
      <section class="bw-account-card" :class="{ expanded }">
        <button class="bw-account-row" type="button" @click="toggleAccounts">
          <span class="bw-acct-avatar" :style="{ backgroundImage: avatarBg(fullAddress) }" aria-hidden="true"></span>
          <span class="bw-acct-info">
            <span class="bw-acct-name">{{ accountName }}</span>
            <span class="bw-acct-addr-line" @click.stop="copyAddr">
              <span>{{ shortAddr }}</span>
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            </span>
          </span>
          <span class="bw-acct-chev" :class="{ rotated: expanded }" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </button>

        <!-- 子账户列表 (展开后) -->
        <div v-show="expanded" class="bw-account-list">
          <div
            v-for="acct in subAccounts"
            :key="acct.index"
            class="bw-acct-item"
            :class="{ active: acct.index === activeAccountIndex }"
            @click="onPickAccount(acct.index)"
          >
            <span class="bw-acct-avatar bw-acct-avatar-sm" :style="{ backgroundImage: avatarBg(acct.addresses?.btc || '') }" aria-hidden="true"></span>
            <div class="bw-acct-item-info">
              <div class="bw-acct-item-name">{{ acct.name }}</div>
              <div class="bw-acct-item-addr">{{ shortAddrOf(acct.addresses?.btc) }}</div>
            </div>
            <div class="bw-acct-item-bal">{{ hideBalance ? '****' : dexFiatForAccount(acct.index) }}</div>
            <span v-if="acct.index === activeAccountIndex" class="bw-acct-check" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            </span>
          </div>

          <button v-if="canAddAccount" class="bw-acct-add" type="button" @click="onAddAccount">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span>{{ t('dex_wallet.add_sub_account') || '添加派系账户' }}</span>
          </button>

          <!-- 其他主钱包（无密码静默切，包含 hd / hardware / imported） -->
          <div v-if="otherProfiles.length" class="bw-other-section">
            <div class="bw-other-label">{{ t('dex_wallet.other_wallets') || '切换到其他主钱包' }}</div>
            <div
              v-for="p in otherProfiles"
              :key="p.id"
              class="bw-acct-item"
              @click="onSwitchProfile(p.id)"
            >
              <span class="bw-acct-avatar bw-acct-avatar-sm" :style="{ backgroundImage: avatarBg(p.addresses?.btc || p.id) }" aria-hidden="true"></span>
              <div class="bw-acct-item-info">
                <div class="bw-acct-item-name">{{ p.name }} <span class="bw-kind-tag" v-if="p.kind !== 'hd'">{{ kindLabel(p.kind) }}</span></div>
                <div class="bw-acct-item-addr">{{ shortAddrOf(p.addresses?.btc) }}</div>
              </div>
              <div class="bw-acct-item-bal bw-acct-item-bal-muted">—</div>
              <span class="bw-acct-check" aria-hidden="true"></span>
            </div>
          </div>

          <button class="bw-acct-manage" type="button" @click="goSwitchWallet">
            <span>{{ t('dex_wallet.manage_wallets_inline') || '添加主钱包 / 导入 / 观察' }}</span>
            <span class="bw-acct-arrow">›</span>
          </button>
        </div>
      </section>

      <!-- DEMO 资产总值 hero (随 active tab 切换文案 + 数值源) -->
      <section class="bw-balance">
        <div class="bw-balance-label">
          <span>{{ heroLabel }}</span>
          <button class="bw-eye" type="button" :aria-label="t('common.toggle_visibility') || '切换显示'" @click="hideBalance = !hideBalance">
            <svg v-if="hideBalance" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
            <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
        </div>
        <div class="bw-balance-value">{{ heroDisplayValue }}</div>
      </section>

      <!-- 操作按钮 -->
      <section class="bw-actions">
        <button class="bw-action" type="button" @click="goReceive">
          <span class="bw-action-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><polyline points="19 12 12 19 5 12"/></svg>
          </span>
          <span class="bw-action-text">{{ t('dex_wallet.action_receive') || '接收' }}</span>
        </button>
        <button class="bw-action bw-action-primary" type="button" @click="goSpliceIn">
          <span class="bw-action-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
          </span>
          <span class="bw-action-text">{{ t('dex_wallet.action_splice_in') || '一键 DEMO 网' }}</span>
        </button>
        <button class="bw-action" type="button" @click="goSend">
          <span class="bw-action-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><polyline points="5 12 12 5 19 12"/></svg>
          </span>
          <span class="bw-action-text">{{ t('dex_wallet.action_send') || '发送' }}</span>
        </button>
      </section>

      <!-- ============================================================
           去中心化通道状态卡 (Phase 1 收尾 · 只读)
           读 demoWasm 自己持有的「用户专属去中心化通道」, 给用户看清「钱在不在自己手里」。
           当前用户没开过通道 → 显示「未开通」, 这正是命门直观证据:
           钱现在在共享托管池, 不在你自己的独立通道里。
           纯读: 只调 loadCurrentChannel (getAllChannels + getCurrentChannel), 零动钱。
           ============================================================ -->
      <section class="bw-stpchan" :class="{ 'has-chan': stpChannel.hasChannel }">
        <div class="bw-stpchan-head">
          <span class="bw-stpchan-title">
            <span class="bw-stpchan-ico" aria-hidden="true">{{ stpChannel.hasChannel ? '🔗' : '🔓' }}</span>
            我的去中心化通道
          </span>
          <span
            class="bw-stpchan-badge"
            :class="stpChannel.hasChannel ? 'on' : 'off'"
          >{{ stpChannel.hasChannel ? '已开通' : '未开通' }}</span>
        </div>

        <!-- 加载中 -->
        <div v-if="stpChannel.loading" class="bw-stpchan-body">
          <span class="bw-stpchan-muted">正在读取通道状态…</span>
        </div>

        <!-- 已开通: 显示通道地址 + 通道内余额 -->
        <template v-else-if="stpChannel.hasChannel">
          <div class="bw-stpchan-body">
            <div class="bw-stpchan-row">
              <span class="bw-stpchan-k">通道地址</span>
              <span class="bw-stpchan-v bw-stpchan-mono" @click="copyChanAddr">{{ shortChanAddr }}</span>
            </div>
            <div class="bw-stpchan-row">
              <span class="bw-stpchan-k">通道内余额</span>
              <span class="bw-stpchan-v">{{ stpChanBtc }}</span>
            </div>
            <div v-if="stpChannel.allAssetList.length" class="bw-stpchan-row">
              <span class="bw-stpchan-k">通道内资产</span>
              <span class="bw-stpchan-v">{{ stpChannel.allAssetList.length }} 种</span>
            </div>
          </div>
          <p class="bw-stpchan-hint ok">
            这笔钱在你<strong>自己的去中心化通道</strong>里，由你掌控。
          </p>
        </template>

        <!-- 未开通 (当前预期状态): 把命门讲清楚 -->
        <template v-else>
          <p class="bw-stpchan-hint">
            你<strong>还没有</strong>开通自己的去中心化通道。现在你的资产托管在
            <strong>共享托管池</strong>里——也就是说，钱暂时不在你独占的通道里。
            开通自己的通道后，资金才完全由你自己掌控（该功能后续上线）。
          </p>
        </template>

        <p v-if="stpChannel.error" class="bw-stpchan-err">读取失败：{{ stpChannel.error }}</p>
      </section>

      <!-- Tabs (Bitcoin L1 / Channel / DEMO L2) -->
      <div class="bw-tabs" role="tablist">
        <button
          v-for="tab in tabs"
          :key="tab.value"
          type="button"
          role="tab"
          class="bw-tab"
          :class="{ active: activeTab === tab.value }"
          :aria-selected="activeTab === tab.value"
          @click="activeTab = tab.value"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- 资产列表 (三 tab 各自数据源) -->
      <section class="bw-asset-list">
        <!-- ============== DEMO 链账本 (默认 tab) ============== -->
        <template v-if="activeTab === 'l2'">
          <!-- L1 锁仓 pending banner: 一键发 DEMO 网 后, 6 conf 进度条 + ETA -->
          <DexL2DepositPendingBanner />

          <ul v-if="chainAssetsStore.assetList.length" class="bw-list">
            <li v-for="(a, i) in chainAssetsStore.assetList" :key="`chain-${i}-${a.ticker || ''}`" class="bw-asset">
              <span class="bw-asset-icon bw-asset-icon-placeholder">{{ (a.ticker || '?').toString().slice(0, 1).toUpperCase() }}</span>
              <div class="bw-asset-info">
                <div class="bw-asset-symbol">{{ a.ticker || '—' }}</div>
                <div class="bw-asset-amount">{{ a.amount }}</div>
              </div>
              <div class="bw-asset-fiat bw-asset-protocol">{{ a.protocol || 'btc' }}</div>
            </li>
          </ul>
          <div v-else-if="chainAssetsStore.isLoading" class="bw-empty">
            <div class="bw-empty-icon">⏳</div>
            <div class="bw-empty-title">{{ t('dex_wallet.loading') || '加载中...' }}</div>
          </div>
          <div v-else class="bw-empty">
            <div class="bw-empty-icon">📬</div>
            <div class="bw-empty-title">{{ t('dex_wallet.empty_chain_title') || '暂无 DEMO 链资产' }}</div>
            <div class="bw-empty-sub">{{ t('dex_wallet.empty_chain_sub') || '点击一键 DEMO 网将主网 BTC 锚定到 DEMO 链' }}</div>
          </div>
        </template>

        <!-- ============== DEMO 撮合层 (channelStore) ============== -->
        <template v-else-if="activeTab === 'channel'">
          <ul v-if="channelStore.assets.length" class="bw-list">
            <li v-for="a in channelStore.assets" :key="a.symbol" class="bw-asset">
              <img v-if="a.iconUrl" :src="a.iconUrl" class="bw-asset-icon" :alt="a.symbol" />
              <span v-else class="bw-asset-icon bw-asset-icon-placeholder">{{ a.symbol.slice(0, 1) }}</span>
              <div class="bw-asset-info">
                <div class="bw-asset-symbol">{{ a.symbol }}</div>
                <div class="bw-asset-amount">{{ a.amountFormatted }}</div>
                <!-- hang-order frozen small line. only render when lockedAmountSat>0 (0 = no row). backend field auto-appears later. -->
                <div v-if="(a.lockedAmountSat || 0) > 0" class="bw-asset-locked">
                  {{ t('dex_wallet.locked_prefix') || '已挂单' }} {{ a.lockedAmountFormatted || formatBtcFromSats(a.lockedAmountSat || 0) }}
                </div>
              </div>
              <div class="bw-asset-fiat">{{ hideBalance ? '****' : formatMoney(a.fiatValue || 0) }}</div>
            </li>
          </ul>
          <div v-else class="bw-empty">
            <div class="bw-empty-icon">�</div>
            <div class="bw-empty-title">{{ t('dex_wallet.empty_channel_title') || '暂无撮合层资产' }}</div>
            <div class="bw-empty-sub">{{ t('dex_wallet.empty_channel_sub') || '锚定入 DEMO 后资产出现在通道里, 可挂买卖单' }}</div>
          </div>
        </template>

        <!-- ============== BTC 主网 (mainnetAssets) ============== -->
        <template v-else>
          <ul v-if="mainnetAssets.length" class="bw-list">
            <li v-for="(a, i) in mainnetAssets" :key="`mn-${i}-${a.Name?.Ticker || ''}`" class="bw-asset">
              <span class="bw-asset-icon bw-asset-icon-placeholder">{{ (a.Name?.Ticker || '?').slice(0, 1).toUpperCase() }}</span>
              <div class="bw-asset-info">
                <div class="bw-asset-symbol">{{ a.Name?.Ticker || '—' }}</div>
                <div class="bw-asset-amount">{{ a.Amount }}</div>
              </div>
              <div class="bw-asset-fiat bw-asset-protocol">{{ a.Name?.Protocol || 'btc' }}</div>
            </li>
          </ul>
          <div v-else-if="mainnetLoading" class="bw-empty">
            <div class="bw-empty-icon">⏳</div>
            <div class="bw-empty-title">{{ t('dex_wallet.loading') || '加载中...' }}</div>
          </div>
          <div v-else class="bw-empty">
            <div class="bw-empty-icon">📬</div>
            <div class="bw-empty-title">{{ t('dex_wallet.empty_mainnet_title') || '暂无主网资产' }}</div>
            <div class="bw-empty-sub">{{ t('dex_wallet.empty_mainnet_sub') || '主网钱包暂未持有可锚定资产' }}</div>
          </div>
        </template>
      </section>

      <!-- 底部钱包管理入口 -->
      <button class="bw-manage-btn" type="button" @click="goSwitchWallet">
        <span>{{ t('dex_wallet.manage_wallets') || '管理钱包 / 添加派系账户' }}</span>
        <span class="bw-manage-arrow">›</span>
      </button>

      <div class="bw-bottom-spacer"></div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useT } from '@/i18n'
import { useWalletStore } from '@/stores/useWalletStore'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import { useChannelStore } from '@/stores/useChannelStore'
// 去中心化通道 Phase 1 收尾: 只读 demoWasm 自己持有的当前通道 (证明钱在不在自己手里)。
import { useChannelReadStore } from '@/stores/useChannelReadStore'
import { gotoWallet } from '@/utils/navigation'
import { useFiat } from '@/utils/useFiat'
import { toast } from '@/stores/useToastStore'
import { mosaicAvatarBg } from '@/utils/mosaicAvatar'
import { useDexChainAssets, bucketAssetsByProtocol } from '@/composables/useDexChainAssets'
import {
  getDexAddressSummary,
  getDexWalletSummaryViaBackend, // 经后端聚合双数据源
  type DexDisplayAsset,
} from '@/services/nodeApi'
import DexL2DepositPendingBanner from '@/components/DexL2DepositPendingBanner.vue'

const router = useRouter()
const { t } = useT()
const walletStore = useWalletStore()
const profileStore = useWalletProfileStore()
const channelStore = useChannelStore()
const stpChannel = useChannelReadStore()
const fiat = useFiat()

// === 去中心化通道状态卡 (Phase 1 收尾 · 只读) ===
// 通道地址截断展示 (太长头尾省略); 点一下复制完整地址。
const shortChanAddr = computed(() => {
  const a = stpChannel.channel?.address ?? ''
  if (!a) return '—'
  if (a.length <= 22) return a
  return `${a.slice(0, 12)}…${a.slice(-8)}`
})
// 通道内纯比特币余额 (totalSats 由 parseChannel 从 localbalanceL1 解析, 聪 → BTC)。
const stpChanBtc = computed(() => formatBtcFromSats(stpChannel.totalSats || 0))
async function copyChanAddr() {
  const a = stpChannel.channel?.address
  if (!a) return
  try {
    await navigator.clipboard.writeText(a)
    toast.success(t('common.copied') || '已复制')
  } catch {
    toast.error(t('common.copy_failed') || '复制失败')
  }
}

// 钱包解锁 (demoWasm 已被 syncUnlockToStp 成对灌入并 start) 后读一次当前通道。
// 用 isConnected 作为「钱包已就绪」信号; stp 注入是 fire-and-forget, 延后一拍再读,
// 给 demoWasm importWallet/unlockWallet + start 留出完成时间 (失败仅展示空通道, 不报错)。
let stpChannelLoaded = false
function loadStpChannelOnce() {
  if (stpChannelLoaded) return
  if (!walletStore.isConnected) return
  if (typeof window === 'undefined' || !(window as any).demoWasm) return
  stpChannelLoaded = true
  setTimeout(() => {
    stpChannel.loadCurrentChannel().catch((e) => {
      console.warn('[dex-wallet] 读取去中心化通道失败 (不阻断):', e)
    })
  }, 800)
}
watch(
  () => walletStore.isConnected,
  (ok) => { if (ok) loadStpChannelOnce() },
  { immediate: true },
)

// 顶部 hide/show eye
const hideBalance = ref(false)

// === Tabs (内部 value 保留 l1/channel/l2 技术 key) ===
type TabValue = 'l1' | 'channel' | 'l2'
const activeTab = ref<TabValue>('l2')
const tabs = computed(() => [
  { value: 'l1' as const, label: t('dex_wallet.tab_mainnet') || 'BTC 主网' },
  { value: 'channel' as const, label: t('dex_wallet.tab_channel') || 'DEMO 撮合层' },
  { value: 'l2' as const, label: t('dex_wallet.tab_chain') || 'DEMO 链' },
])

// === DEMO 链账本资产 (P1.4 hook 自动跟 active address) ===
const chainAssetsHook = useDexChainAssets({ layer: 'l2' })
const chainAssetsStore = chainAssetsHook.store

// === BTC 主网资产 (layer='l1' indexer summary) ===
const mainnetAssets = ref<DexDisplayAsset[]>([])
const mainnetTotalSats = ref<number>(0)
const mainnetLoading = ref<boolean>(false)
async function refreshMainnetAssets() {
  const addr = walletStore.account?.address
  if (!addr) {
    mainnetAssets.value = []
    mainnetTotalSats.value = 0
    return
  }
  mainnetLoading.value = true
  try {
    // 先调后端 endpoint.
    // 为空或失败兜底回旧 v3 数据源路径.
    let data = await getDexWalletSummaryViaBackend(addr, 'l1')
    if (!data || data.length === 0) {
      data = await getDexAddressSummary(addr)
    }
    mainnetAssets.value = data || []
    let total = 0
    for (const a of (data || [])) {
      const amt = Number(a?.Amount || 0)
      const prec = Number(a?.Precision || 0)
      const bind = Number(a?.BindingSat || 1)
      const scaled = prec > 0 ? amt / 10 ** prec : amt
      if (Number.isFinite(scaled)) total += scaled * bind
    }
    mainnetTotalSats.value = Math.floor(total)
  } catch (e) {
    // 主网数据源故障不阻塞 UI
    console.warn('[dex-wallet] mainnet summary failed:', e)
  } finally {
    mainnetLoading.value = false
  }
}

// === L2 兜底 ===
// useDexChainAssets hook 走旧数据源路径,
// 这里新增后端 l2 endpoint fetch,
// 当 hook 返空或未启动时填进同一 store, UI 无需改 (直接读 store).
async function refreshChainAssetsViaBackend() {
  const addr = walletStore.account?.address
  if (!addr) return
  try {
    const data = await getDexWalletSummaryViaBackend(addr, 'l2')
    if (!data || data.length === 0) return
    // 真 hook 真已有 data 真就不覆盖 (避免 race)
    if ((chainAssetsStore.assetList?.length ?? 0) > 0) return
    // 真按 protocol 真分桶, 真写进 store
    const buckets = bucketAssetsByProtocol(data)
    chainAssetsStore.setAssetList([
      ...buckets.plain, ...buckets.sdk, ...buckets.brc20,
      ...buckets.runes, ...buckets.ord, ...buckets.other,
    ])
    chainAssetsStore.setPlainList(buckets.plain)
    chainAssetsStore.setL2List(buckets.sdk)
    chainAssetsStore.setBrc20List(buckets.brc20)
    chainAssetsStore.setRunesList(buckets.runes)
    chainAssetsStore.setOrdList(buckets.ord)
    chainAssetsStore.setCurrentAddress(addr)
    chainAssetsStore.markFetched()
  } catch (e) {
    console.warn('[dex-wallet] L2 backend summary failed:', e)
  }
}

// === 子钱包选择器状态 + 派生（L2 风格单 active） ===
const expanded = ref(false)
function toggleAccounts() { expanded.value = !expanded.value }

const activeProfile = computed(() => profileStore.activeProfile)
const activeAccountIndex = computed(() => activeProfile.value?.activeAccountIndex ?? 0)
// 可见子账户列表（过滤 hidden）
const subAccounts = computed(() => {
  if (!activeProfile.value) return []
  return activeProfile.value.accounts.filter(a => !a.hidden)
})
const canAddAccount = computed(() => activeProfile.value?.kind === 'hd')

// 当前 active sub-account (以 profile 为准, 后置 fallback walletStore.account)
const currentAccount = computed(() => {
  return activeProfile.value?.accounts.find(a => a.index === activeAccountIndex.value)
})
const accountName = computed(() => {
  return currentAccount.value?.name
    || activeProfile.value?.name
    || t('dex_wallet.default_account')
    || '默认账户'
})
const fullAddress = computed(() => {
  return currentAccount.value?.addresses?.btc
    || walletStore.account?.address
    || ''
})
const shortAddr = computed(() => {
  const a = fullAddress.value
  if (!a) return t('dex_wallet.no_wallet') || '未连接'
  if (a.length <= 14) return a
  return `${a.slice(0, 6)}...${a.slice(-6)}`
})
function shortAddrOf(addr?: string): string {
  if (!addr) return '—'
  if (addr.length <= 14) return addr
  return `${addr.slice(0, 6)}...${addr.slice(-6)}`
}

function avatarBg(seed: string): string {
  if (!seed) return ''
  return mosaicAvatarBg(seed, 40)
}

// === DEMO L2 余额显示（L2 演示网钱包风格）===
// channelStore.totalFiatValue 当前是 active sub-account 的 DEMO L2 总值。
// per-account / per-profile 多账户的 DEMO L2 拉取待 backend 提供，
// 现阶段仅 active 账户显真值，其余账户用 “—” 占位。
function dexFiatForAccount(accountIndex: number): string {
  if (accountIndex === activeAccountIndex.value) {
    return fiat.fromCny(channelStore.totalFiatValue || 0)
  }
  return '—'
}

// 切换子账户（worker 已 unlocked，无需密码）
async function onPickAccount(idx: number) {
  if (!activeProfile.value) return
  if (idx === activeAccountIndex.value) {
    expanded.value = false
    return
  }
  try {
    await profileStore.setActiveAccount(activeProfile.value.id, idx)
    toast.success(t('dex_wallet.toast_switched_account') || '已切换账户')
    expanded.value = false
  } catch (e) {
    toast.error(e instanceof Error ? e.message : String(e))
  }
}

// 派生新子账户（仅 hd profile, worker 已 unlocked）
async function onAddAccount() {
  if (!activeProfile.value || activeProfile.value.kind !== 'hd') {
    toast.warn(t('dex_wallet.toast_not_hd') || '该钱包不支持派系账户')
    return
  }
  try {
    const newAcct = await profileStore.addDerivedAccount(activeProfile.value.id)
    toast.success((t('dex_wallet.toast_added_account') || '已创建') + ' ' + newAcct.name)
  } catch (e) {
    toast.error(e instanceof Error ? e.message : String(e))
  }
}

// === 跨主钱包切换（device password 静默，不弹密码框）===
const otherProfiles = computed(() => {
  const cur = activeProfile.value?.id
  return profileStore.profiles
    .filter(p => p.id !== cur)
    .filter(p => p.kind === 'hd' || p.kind === 'imported')
})

function kindLabel(kind: string): string {
  if (kind === 'imported') return t('dex_wallet.kind_imported') || '私钥'
  if (kind === 'watch') return t('dex_wallet.kind_watch') || '观察'
  return ''
}

// 跨主钱包切换（device password 静默，不弹密码）
async function onSwitchProfile(profileId: string) {
  try {
    const { getDevicePassword } = await import('@/wallet/local/devicePassword')
    await walletStore.switchToProfile(profileId, getDevicePassword())
    toast.success(t('dex_wallet.toast_switched_wallet') || '已切换钱包')
    expanded.value = false
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (/密码|password/i.test(msg)) {
      toast.warn(t('dex_wallet.toast_legacy_wallet') || '该钱包需到主钱包页手动切换')
      return
    }
    toast.error(msg)
  }
}

// === Hero 派生 (跟 active tab 切换文案 + 数值源) ===
const heroLabel = computed<string>(() => {
  if (activeTab.value === 'channel') return t('dex_wallet.total_channel') || 'DEMO 撮合层资产'
  if (activeTab.value === 'l2') return t('dex_wallet.total_chain') || 'DEMO 链资产'
  return t('dex_wallet.total_mainnet') || 'BTC 主网资产'
})

function formatBtcFromSats(sats: number): string {
  if (!sats || !Number.isFinite(sats)) return '0 BTC'
  const btc = sats / 1e8
  // trim trailing zeros
  return `${btc.toFixed(8).replace(/0+$/, '').replace(/\.$/, '')} BTC`
}

const heroDisplayValue = computed<string>(() => {
  if (hideBalance.value) return '****'
  if (activeTab.value === 'channel') return formatMoney(channelStore.totalFiatValue || 0)
  if (activeTab.value === 'l2') return formatBtcFromSats(chainAssetsStore.totalSats || 0)
  return formatBtcFromSats(mainnetTotalSats.value)
})

// 法币格式化 (与 AssetsPage 同规则): fiat.fromCny 已返回带符号格式化字符串
function formatMoney(cnyAmount: number): string {
  return fiat.fromCny(cnyAmount)
}

// 复制地址
async function copyAddr() {
  if (!fullAddress.value) return
  try {
    await navigator.clipboard.writeText(fullAddress.value)
    toast.success(t('common.copied') || '已复制')
  } catch (e) {
    toast.error(t('common.copy_failed') || '复制失败')
  }
}

// 切换钱包 → 跳到钱包切换页 (复用 WalletSwitchPage, 让用户选/创建/管理子钱包)
function goSwitchWallet() {
  router.push('/wallet/switch')
}

// 接收/发送/一键 DEMO 网
function goReceive() {
  gotoWallet(router, '/receive', { from: 'dex', keepNavMode: true })
}
function goSend() {
  gotoWallet(router, '/send', { from: 'dex', keepNavMode: true })
}
function goSpliceIn() {
  // 一键将主网 BTC 资产转入 DEMO 网。 splicing-in 流程。
  gotoWallet(router, '/L2/transfer', { from: 'dex', keepNavMode: true, extraQuery: { dir: 'in' } })
}

function goBack() {
  router.back()
}

onMounted(async () => {
  // 三层数据源同步拉取:
  //   1. channelStore         DEMO 撮合层 (演示通道)
  //   2. mainnetAssets        BTC 主网协议资产 (后端 wallet/{addr}/l1/summary, 兜底旧 v3)
  //   3. chainAssetsHook      DEMO 链账本 (hook 自动按 address 拉)
  //   4. refreshChainAssetsViaBackend  后端 wallet/{addr}/l2/summary 兜底
  try { await channelStore.loadAll() } catch (e) { console.warn('[dex-wallet] channel loadAll failed:', e) }
  refreshMainnetAssets()
  // 延迟 600ms 等 hook 先跑避免覆盖, hook 返空才用 backend 兜底.
  setTimeout(() => { refreshChainAssetsViaBackend() }, 600)
  // 去中心化通道只读卡: 进页时若钱包已就绪 (刷新后静默解锁) 也读一次。
  loadStpChannelOnce()
})
</script>

<style scoped>
.scope-dex-wallet {
  min-height: 100vh;
  background: var(--bg);
  color: var(--ink);
}

/* 顶栏 */
.bw-top {
  display: grid;
  grid-template-columns: 44px 1fr 44px;
  align-items: center;
  padding: 10px 12px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
  position: sticky;
  top: 0;
  z-index: 10;
}
.bw-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--ink);
  cursor: pointer;
  transition: background 0.15s ease;
}
.bw-icon:active { background: var(--fill); }
.bw-title {
  font-size: 16px;
  font-weight: 700;
  margin: 0;
  text-align: center;
}
.bw-spacer { width: 40px; }

/* 主内容 */
.bw-content {
  padding: 12px 16px 80px;
  max-width: 480px;
  margin: 0 auto;
}

/* 账户卡 + 子钱包选择器 */
.bw-account-card {
  background: var(--surface);
  border-radius: 14px;
  margin-bottom: 14px;
  overflow: hidden;
  transition: box-shadow 0.18s ease;
}
.bw-account-card.expanded {
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
}
.bw-account-row {
  display: grid;
  grid-template-columns: 40px 1fr 28px;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 14px;
  border: 0;
  background: transparent;
  color: var(--ink);
  cursor: pointer;
  text-align: left;
  transition: background 0.15s ease;
}
.bw-account-row:active { background: var(--fill); }

.bw-acct-avatar {
  display: inline-block;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background-color: var(--fill);
  background-size: cover;
  background-position: center;
  flex: 0 0 auto;
}
.bw-acct-avatar-sm { width: 32px; height: 32px; }

.bw-acct-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.bw-acct-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  margin-bottom: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bw-acct-addr-line {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--muted);
  cursor: pointer;
  transition: color 0.15s ease;
}
.bw-acct-addr-line:hover { color: var(--ink); }

.bw-acct-chev {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  transition: transform 0.18s ease;
}
.bw-acct-chev.rotated { transform: rotate(180deg); }

/* 展开列表 */
.bw-account-list {
  border-top: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  padding: 4px 0;
}
.bw-acct-item {
  display: grid;
  grid-template-columns: 32px 1fr auto 18px;
  gap: 10px;
  align-items: center;
  padding: 10px 14px;
  cursor: pointer;
  transition: background 0.15s ease;
}
.bw-acct-item-bal-muted { color: var(--muted); font-weight: 500; }
.bw-acct-item:hover { background: var(--fill); }
.bw-acct-item.active { background: var(--fill); }

.bw-acct-item-info { min-width: 0; }
.bw-acct-item-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bw-acct-item-addr {
  font-size: 11px;
  color: var(--muted);
  margin-top: 1px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.bw-acct-item-bal {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink);
  white-space: nowrap;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.bw-acct-check {
  color: var(--orange, #F7931A);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* 其他主钱包区 */
.bw-other-section {
  border-top: 1px solid var(--line);
  padding-top: 6px;
  margin-top: 4px;
}
.bw-other-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 6px 14px 4px;
}
.bw-kind-tag {
  display: inline-block;
  font-size: 10px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--fill);
  color: var(--muted);
  margin-left: 6px;
  vertical-align: 1px;
}

.bw-acct-add,
.bw-acct-manage {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 12px 14px;
  border: 0;
  background: transparent;
  color: var(--ink);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
  border-top: 1px solid var(--line);
  transition: background 0.15s ease;
}
.bw-acct-add:active,
.bw-acct-manage:active { background: var(--fill); }
.bw-acct-add svg { color: var(--orange, #F7931A); }
.bw-acct-manage {
  justify-content: space-between;
  color: var(--muted);
}
.bw-acct-arrow {
  font-size: 18px;
  color: var(--muted);
}

/* 余额 hero */
.bw-balance {
  padding: 18px 16px;
  margin-bottom: 14px;
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
  border-radius: 16px;
  color: #92400e;
}
.bw-balance-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 6px;
  opacity: 0.85;
}
.bw-eye {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.bw-balance-value {
  font-size: 28px;
  font-weight: 800;
  line-height: 1.2;
}

/* 操作按钮 */
.bw-actions {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-bottom: 16px;
}
.bw-action {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 14px 8px;
  border: 0;
  border-radius: 14px;
  background: var(--surface);
  color: var(--ink);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.1s ease;
}
.bw-action:active { transform: scale(0.97); background: var(--fill); }
.bw-action-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.bw-action-primary {
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
  color: #92400e;
}
.bw-action-primary:active { background: #fde68a; }

/* Tabs */
.bw-tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 12px;
  padding: 4px;
  background: var(--fill);
  border-radius: 12px;
}
.bw-tab {
  flex: 1;
  padding: 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.bw-tab.active {
  background: var(--surface);
  color: var(--ink);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

/* 资产列表 */
.bw-asset-list { margin-bottom: 16px; }
.bw-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  background: var(--surface);
  border-radius: 14px;
  overflow: hidden;
}
.bw-asset {
  display: grid;
  grid-template-columns: 36px 1fr auto;
  gap: 12px;
  align-items: center;
  padding: 12px 14px;
  border-bottom: 1px solid var(--line);
}
.bw-asset:last-child { border-bottom: 0; }
.bw-asset-icon {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--fill);
}
.bw-asset-icon-placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
  color: var(--muted);
}
.bw-asset-info { min-width: 0; }
.bw-asset-symbol {
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bw-asset-amount {
  font-size: 12px;
  color: var(--muted);
  margin-top: 2px;
}
/* hang-order frozen small line (orange), only shows when lockedAmountSat>0 */
.bw-asset-locked {
  font-size: 11px;
  color: var(--orange, #F7931A);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.bw-asset-fiat {
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  white-space: nowrap;
}

/* 空态 */
.bw-empty {
  text-align: center;
  padding: 50px 20px;
  background: var(--surface);
  border-radius: 14px;
}
.bw-empty-icon { font-size: 36px; margin-bottom: 10px; }
.bw-empty-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
  margin-bottom: 4px;
}
.bw-empty-sub {
  font-size: 13px;
  color: var(--muted);
}

/* 底部钱包管理 */
.bw-manage-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 14px 16px;
  background: var(--surface);
  border: 0;
  border-radius: 14px;
  color: var(--ink);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease;
}
.bw-manage-btn:active { background: var(--fill); }
.bw-manage-arrow {
  font-size: 20px;
  color: var(--muted);
}

.bw-bottom-spacer { height: 40px; }

/* ============================================================
   去中心化通道状态卡 (Phase 1 收尾 · 只读)
   ============================================================ */
.bw-stpchan {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px;
  margin-bottom: 14px;
}
/* 已开通时给个淡橙强调边, 让「钱在自己手里」的好状态更醒目 */
.bw-stpchan.has-chan {
  border-color: rgba(247, 147, 26, 0.4);
  background: linear-gradient(180deg, rgba(247, 147, 26, 0.06), var(--surface));
}
.bw-stpchan-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.bw-stpchan-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}
.bw-stpchan-ico { font-size: 16px; }
.bw-stpchan-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 8px;
}
.bw-stpchan-badge.on {
  background: rgba(25, 195, 125, 0.16);
  color: #19C37D;
}
.bw-stpchan-badge.off {
  background: rgba(112, 122, 138, 0.16);
  color: var(--muted);
}
.bw-stpchan-body {
  background: var(--fill);
  border-radius: 10px;
  padding: 8px 12px;
  margin-bottom: 8px;
}
.bw-stpchan-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 0;
  font-size: 12px;
}
.bw-stpchan-k { color: var(--muted); flex-shrink: 0; }
.bw-stpchan-v {
  color: var(--ink);
  font-weight: 600;
  text-align: right;
  word-break: break-word;
}
.bw-stpchan-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  cursor: pointer;
}
.bw-stpchan-muted { color: var(--muted); font-size: 12px; }
.bw-stpchan-hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--muted);
}
.bw-stpchan-hint strong { color: var(--ink); }
.bw-stpchan-hint.ok strong { color: #19C37D; }
.bw-stpchan-err {
  margin: 8px 0 0;
  font-size: 11px;
  color: #f45b73;
}
</style>
