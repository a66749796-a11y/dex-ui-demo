<!--
  WalletTokenManagePage.vue — 币种管理 (, 2026-05-08)

  全面 截图:
  - 默认跨链统一视图 (USDT 等多链 token 合并 1 行带 "多链" 标)
  - 右上 🌐 按钮弹 NetworkSelectSheet 切单链
  - 搜索框 + 二级入口行 (🕓 近期移除 / ⊙+ 自定义币种)
  - 已添加币种 / 热门币种 两个 section
  - 行尾圆形 ⊖/⊕ 替代 toggle
  - 行布局: [logo 36] [sym + tag / name 副] [flex] [balance / ¥fiat] [⊖/⊕]

  Routes:
    /wallet/token-manage              — Page A (此页)
    /wallet/token-manage?chain=ethereum — 单链 mode
    /wallet/token-manage/recently-removed — Page A.1 (Sprint B)
    /wallet/token-manage/custom       — Page A.2 (Sprint B)
    /wallet/token-manage/add          — Page B (添加合约)
-->
<template>
  <div class="wtm-page">
    <header class="wtm-header">
      <button class="wtm-back" type="button" :aria-label="t('nav.back') || '返回'" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 18l-6-6 6-6"/>
        </svg>
      </button>
      <h1 class="wtm-title">{{ t('tokenManage.title') || '币种管理' }}</h1>
      <button
        class="wtm-network-btn"
        type="button"
        :title="t('tokenManage.network_select') || '选择网络'"
        @click="networkSheetOpen = true"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="2" y1="12" x2="22" y2="12"/>
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
        </svg>
      </button>
    </header>

    <!-- 搜索框 -->
    <div class="wtm-search">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="11" cy="11" r="8"/>
        <path d="M21 21l-4.35-4.35"/>
      </svg>
      <input
        v-model="search"
        type="text"
        :placeholder="t('tokenManage.search_placeholder') || '搜索币种名称或合约地址'"
        autocomplete="off"
      />
      <button v-if="search" class="wtm-search-clear" type="button" @click="search = ''">✕</button>
    </div>

    <!-- 当前链筛选提示 (单链 mode 时显示) -->
    <div v-if="filterChainId" class="wtm-chain-filter">
      <ChainLogo :chain="filterChain" size="xs" rounded="circle" />
      <span>{{ filterChain.name }}</span>
      <button type="button" class="wtm-chain-filter-clear" @click="clearChainFilter">✕</button>
    </div>

    <!-- 二级入口: 近期移除 / 自定义币种 -->
    <div v-if="!search" class="wtm-quick-list">
      <button type="button" class="wtm-quick-row" @click="goRecentlyRemoved">
        <span class="wtm-quick-icon">🕓</span>
        <span class="wtm-quick-label">{{ t('tokenManage.recently_removed') || '近期移除' }}</span>
        <span v-if="recentlyRemovedCount > 0" class="wtm-quick-count">{{ recentlyRemovedCount }}</span>
        <svg class="wtm-quick-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="9 18 15 12 9 6"/>
        </svg>
      </button>
      <button type="button" class="wtm-quick-row" @click="goCustomTokens">
        <span class="wtm-quick-icon">⊙</span>
        <span class="wtm-quick-label">{{ t('tokenManage.custom_tokens') || '自定义币种' }}</span>
        <span v-if="customCount > 0" class="wtm-quick-count">{{ customCount }}</span>
        <svg class="wtm-quick-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="9 18 15 12 9 6"/>
        </svg>
      </button>
    </div>

    <!-- 已添加币种 -->
    <section v-if="addedTokens.length > 0" class="wtm-section">
      <div class="wtm-section-head">{{ t('tokenManage.added_tokens') || '已添加币种' }}</div>
      <ul class="wtm-list">
        <li
          v-for="tk in addedTokens"
          :key="tk.symbol + ':' + tk.tag"
          class="wtm-row"
        >
          <div v-if="tk.kind === 'native'" class="wtm-icon-wrap">
            <ChainLogo :chain="tk.chain!" size="md" rounded="circle" />
          </div>
          <TokenIcon v-else :symbol="tk.symbol" :kind="tk.kind" :color="tk.color" :size="40" />
          <div class="wtm-mid">
            <div class="wtm-name-row">
              <span class="wtm-sym">{{ tk.symbol }}</span>
              <span v-if="tk.tag" class="wtm-tag" :class="'tag-' + tk.tagKind">{{ tk.tag }}</span>
            </div>
            <div class="wtm-name-sub">{{ tk.name }}</div>
          </div>
          <div class="wtm-right">
            <div class="wtm-bal-amt">{{ tk.balanceText }}</div>
            <div class="wtm-bal-fiat">{{ tk.fiatText }}</div>
          </div>
          <!-- (2026-05-09) − 删除按钮:
               - 非 native: toggleHidden, 入近期移除队列
               - native (非 BTC 主链): disableChain, 整条链从已添加消失
               - BTC 主链: 不显示 (主网永远启用) -->
          <button
            v-if="tk.kind !== 'native' || (tk.chain && tk.chain.id !== 'bitcoin')"
            type="button"
            class="wtm-action-btn wtm-remove"
            :title="t('tokenManage.remove') || '移除'"
            @click="onRemove(tk)"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">
              <line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
          </button>
          <span v-else class="wtm-action-spacer" />
        </li>
      </ul>
    </section>

    <!-- 热门币种 (未添加, 用户没持有 + 未自加) -->
    <section v-if="trendingTokens.length > 0" class="wtm-section">
      <div class="wtm-section-head">
        {{ t('tokenManage.trending') || '热门币种' }}
        <span v-if="trendingLoading" class="wtm-loading">{{ t('common.loading') || '加载中…' }}</span>
      </div>
      <ul class="wtm-list">
        <li
          v-for="tt in trendingTokens"
          :key="tt.symbol + ':trending:' + tt.tag"
          class="wtm-row"
        >
          <TokenIcon :symbol="tt.symbol" :kind="tt.kind" :color="tt.color" :size="40" />
          <div class="wtm-mid">
            <div class="wtm-name-row">
              <span class="wtm-sym">{{ tt.symbol }}</span>
              <span v-if="tt.tag" class="wtm-tag" :class="'tag-' + tt.tagKind">{{ tt.tag }}</span>
            </div>
            <div class="wtm-name-sub">{{ tt.name }}</div>
          </div>
          <div class="wtm-right" />
          <button
            type="button"
            class="wtm-action-btn wtm-add"
            :title="t('tokenManage.add') || '添加'"
            @click="onAddTrending(tt)"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 5v14M5 12h14"/>
            </svg>
          </button>
        </li>
      </ul>
    </section>

    <!-- 列表为空 (搜索 0 命中) -->
    <div v-if="addedTokens.length === 0 && trendingTokens.length === 0" class="wtm-empty">
      <div class="wtm-empty-icon">🔍</div>
      <div class="wtm-empty-text">
        {{ search ? (t('tokenManage.empty_search') || '没有匹配的代币') : (t('tokenManage.empty_my') || '暂无代币') }}
      </div>
      <button v-if="search" type="button" class="wtm-empty-cta" @click="goAddCustom">
        {{ t('tokenManage.add_via_contract') || '通过合约地址添加' }} →
      </button>
    </div>

    <!-- 网络选择 sheet -->
    <Teleport to="body">
      <div v-if="networkSheetOpen" class="wtm-mask" @click.self="networkSheetOpen = false">
        <div class="wtm-sheet">
          <div class="wtm-sheet-handle"></div>
          <h3 class="wtm-sheet-title">{{ t('tokenManage.network_select') || '选择网络' }}</h3>
          <ul class="wtm-net-list">
            <li
              class="wtm-net-row"
              :class="{ active: !filterChainId }"
              @click="onSelectNetwork(null)"
            >
              <span class="wtm-net-emoji">🌐</span>
              <span>{{ t('tokenManage.network_all') || '全部网络' }}</span>
              <svg v-if="!filterChainId" class="wtm-net-check" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </li>
            <li
              v-for="c in enabledChains"
              :key="c.id"
              class="wtm-net-row"
              :class="{ active: filterChainId === c.id }"
              @click="onSelectNetwork(c.id)"
            >
              <ChainLogo :chain="c" size="sm" rounded="circle" />
              <span>{{ c.name }}</span>
              <svg v-if="filterChainId === c.id" class="wtm-net-check" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </li>
          </ul>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useChainStore } from '@/stores/useChainStore'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import { useFiat } from '@/utils/useFiat'
import { getIndexerTokens } from '@/services/selfIndexerApi'
import ChainLogo from '@/components/ChainLogo.vue'
import TokenIcon from '@/components/TokenIcon.vue'
import { useT } from '@/i18n'
import { CHAIN_MAP } from '@/config/chains'
import { PRESET_TOKENS } from '@/config/presetTokens'
import type { ChainConfig } from '@/config/chains'
import { listCustomTokens, customTokensTick } from '@/services/customTokens'
import {
  isHidden as tmIsHidden,
  isPinned as tmIsPinned,
  toggleHidden as tmToggleHidden,
  unhideAndPin as tmUnhideAndPin,
  listPinned as tmListPinned,
  tokenMgmtTick,
} from '@/services/tokenMgmt'
import { displayTicker } from '@/utils/displayTicker'

const router = useRouter()
const route = useRoute()
const { t } = useT()
const chainStore = useChainStore()
const walletProfileStore = useWalletProfileStore()
const fiat = useFiat()

const search = ref('')
const networkSheetOpen = ref(false)
const trendingLoading = ref(false)
const trendingRaw = ref<TrendingItem[]>([])

// 单链 filter (URL ?chain=id 时存在; 否则跨链 mode)
const filterChainId = ref<string | null>(null)

interface TokenRow {
  symbol: string
  kind: 'native' | 'brc20' | 'erc20' | 'spl' | 'trc20'
  name: string
  color: string
  balance: number
  fiatCny: number
  balanceText: string
  fiatText: string
  tag?: string                 // "BRC20" / "多链" / 'ERC-20' / undefined
  tagKind?: 'brc20' | 'multi' | 'erc20' | 'spl' | 'trc20' | 'native'
  chain?: ChainConfig          // native row 用 (logo)
}

interface TrendingItem {
  symbol: string
  name: string
  kind: 'erc20' | 'spl' | 'trc20' | 'brc20'
  color: string
  contract?: string
  chainId: string              // 落到哪条链 (添加时用)
  tag?: string
  tagKind?: 'brc20' | 'multi' | 'erc20' | 'spl' | 'trc20' | 'native'
}

// === Token full name 映射 (副行显示, 与主流一致) ===
// 优先级: 用户自定义 token.name > 此映射 > 链名兜底
const TOKEN_NAME_MAP: Record<string, string> = {
  // stablecoin
  USDT: 'Tether USD',
  USDC: 'USD Coin',
  DAI:  'Dai Stablecoin',
  BUSD: 'Binance USD',
  TUSD: 'TrueUSD',
  USDG: 'Global Dollar',
  // wrapped
  WBTC: 'Wrapped Bitcoin',
  WETH: 'Wrapped Ether',
  // l1
  BTC:  'Bitcoin',
  ETH:  'Ethereum',
  SOL:  'Solana',
  TRX:  'TRON',
  BNB:  'BNB',
  MATIC: 'Polygon',
  // defi
  UNI:  'Uniswap',
  LINK: 'Chainlink',
  AAVE: 'Aave',
  MKR:  'Maker',
  CAKE: 'PancakeSwap',
  // okx
  OKB:  'X Layer',
  // sol
  JUP:  'Jupiter',
  BONK: 'Bonk',
  // tron
  JST:  'JUST',
  // l2
  ARB:  'Arbitrum',
  OP:   'Optimism',
}

// === 静态预置主流 token (按链分组) ===
// (2026-05-09) 抽到 @/config/presetTokens.ts 跟 BtcWalletPage 共享,
// 保证 "币种管理里添加的 token" 和 "主网资产页显示的 token" 数据源一致.
const PRESET = PRESET_TOKENS as Record<string, Array<{symbol: string; name: string; kind: TrendingItem['kind']; color: string; contract?: string}>>

const enabledChains = computed(() => chainStore.enabledChains)

const filterChain = computed(() => filterChainId.value ? CHAIN_MAP[filterChainId.value] : null) as any

// === init ===
onMounted(() => {
  const q = route.query.chain
  if (typeof q === 'string' && CHAIN_MAP[q]) {
    filterChainId.value = q
  }
  loadTrendingBrc20()
  refreshRecentlyRemovedCount()
  // 页面重新可见时 refresh (从 /recently-removed 子页 back 后 count 应该更新)
  document.addEventListener('visibilitychange', refreshRecentlyRemovedCount)
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', refreshRecentlyRemovedCount)
})

watch(() => route.query.chain, (newVal) => {
  filterChainId.value = (typeof newVal === 'string' && CHAIN_MAP[newVal]) ? newVal : null
})

function goBack() {
  // 直链打开 / PWA 冷启动 时 history.length 可能 ≤ 1, router.back() 静默失败.
  // fallback 跳钱包页 (父页), 不跳 / (DEX HomePage 不是本子页的逆路线).
  if (window.history.length > 1) router.back()
  else router.push('/wallet/btc')
}
function goAddCustom() { router.push({ path: '/wallet/token-manage/add', query: filterChainId.value ? { chain: filterChainId.value } : {} }) }
function goRecentlyRemoved() { router.push('/wallet/token-manage/recently-removed') }
// 通用行为: 二级入口"自定义币种"直接进表单, 不再先看一个空的"已加列表"页.
// (旧的 /custom 列表页保留作 power-user 入口, 不再从主菜单暴露)
function goCustomTokens() { router.push('/wallet/token-manage/add') }

function onSelectNetwork(chainId: string | null) {
  filterChainId.value = chainId
  router.replace({ path: '/wallet/token-manage', query: chainId ? { chain: chainId } : {} })
  networkSheetOpen.value = false
}
function clearChainFilter() {
  filterChainId.value = null
  router.replace({ path: '/wallet/token-manage' })
}

// === 自定义代币读取 (统一 service) ===
// 旧实现内联读 localStorage; 已迁出到 src/services/customTokens.ts 统一. 
// addedTokens / customCount / trendingTokens 都引用 customTokensTick.value 订阅,
// 用户在 /add 页保存 → bumpCustomTokensTick() → 这些 computed 立即重算.
const customCount = computed(() => {
  customTokensTick.value  // subscribe
  return listCustomTokens().length
})

// === 近期移除 (从 localStorage) ===
const recentlyRemovedCount = ref(0)
function refreshRecentlyRemovedCount() {
  try {
    const raw = localStorage.getItem('dex_recently_removed_v1')
    recentlyRemovedCount.value = raw ? (JSON.parse(raw) as unknown[]).length : 0
  } catch {
    recentlyRemovedCount.value = 0
  }
}

// === 已添加币种 = native + 持仓 + 自定义 + pinned, 按 symbol 跨链合并 ===
const addedTokens = computed<TokenRow[]>(() => {
  customTokensTick.value  // (2026-05-09) subscribe → /add 写入后立即重算
  tokenMgmtTick.value     // (2026-05-09) subscribe tokenMgmt hidden/pinned
  const map = new Map<string, TokenRow>()  // key = symbol
  // (2026-05-09 修复 v2): 改走全局 tokenMgmt service (不依赖 profile),
  // 修复用户没解锁钱包时按钮 click 没反应 (旧实现 if (!pid) return 早退).
  const isHidden = (sym: string) => tmIsHidden(sym)

  // 1. 决定要遍历哪些链
  const chains = filterChainId.value
    ? enabledChains.value.filter(c => c.id === filterChainId.value)
    : enabledChains.value

  // 2. 拉跨链持仓 (filter 隐藏除外)
  const all = walletProfileStore.getTopHoldings('account', 200)

  for (const chain of chains) {
    // 2a. native row
    const nativeHolding = all.find(h => h.chainId === chain.id && h.symbol === chain.symbol)
    const nativeBalance = nativeHolding?.balance ?? 0
    const nativeFiat = nativeHolding?.fiatCny ?? 0
    const native = map.get(chain.symbol)
    if (!native) {
      // (2026-05-09) native 也支持 toggleHidden:
      //   用户点 ATOM/DOGE 等行的 − 后, 该链 native 不再显示 (不影响 chain enable 状态)
      if (isHidden(chain.symbol)) continue
      map.set(chain.symbol, {
        symbol: chain.symbol,
        kind: 'native',
        name: chain.name,
        color: chain.color || '#9aa1ad',
        balance: nativeBalance,
        fiatCny: nativeFiat,
        balanceText: formatBal(nativeBalance),
        fiatText: fiat.fromCny(nativeFiat, { fractionDigits: 2 }),
        chain,
      })
    } else {
      native.balance += nativeBalance
      native.fiatCny += nativeFiat
      native.balanceText = formatBal(native.balance)
      native.fiatText = fiat.fromCny(native.fiatCny, { fractionDigits: 2 })
      // 同一 symbol (e.g. USDT) 跨链
      if (!native.tag) {
        native.tag = t('tokenManage.tag_multi') || '多链'
        native.tagKind = 'multi'
      }
    }

    // 2b. 持仓 token (BRC-20 / ERC-20 / SPL / TRC-20)
    const heldOnChain = all.filter(h => h.chainId === chain.id && h.balance > 0 && h.symbol !== chain.symbol)
    for (const h of heldOnChain) {
      const sym = h.symbol
      if (isHidden(sym)) continue  // 用户已点过 − 删除, 即使有余额也不显示
      const existing = map.get(sym)
      const kind = inferKind(chain, sym)
      // BRC-20 ticker 显示规范 (DEMO → DEMO); 其它链保持原样
      const displaySym = chain.id === 'bitcoin' ? displayTicker(sym) : sym
      if (!existing) {
        map.set(sym, {
          symbol: displaySym,
          kind,
          name: fullNameOf(sym, kind, chain),
          color: kind === 'brc20' ? '#FFB833' : '#5B7FFF',
          balance: h.balance,
          fiatCny: h.fiatCny,
          balanceText: formatBal(h.balance),
          fiatText: fiat.fromCny(h.fiatCny, { fractionDigits: 2 }),
          tag: kindTag(kind),
          tagKind: kind,
        })
      } else {
        existing.balance += h.balance
        existing.fiatCny += h.fiatCny
        existing.balanceText = formatBal(existing.balance)
        existing.fiatText = fiat.fromCny(existing.fiatCny, { fractionDigits: 2 })
        // 多链
        if (existing.tagKind !== 'brc20') {
          existing.tag = t('tokenManage.tag_multi') || '多链'
          existing.tagKind = 'multi'
        }
      }
    }

    // 2c. PRESET 主流 token (默认显示, 与主流一致, 即使 0 余额)
    const presetList = PRESET[chain.id] || []
    for (const p of presetList) {
      if (isHidden(p.symbol)) continue  // 用户点 − 删除后不再默认显示
      const existing = map.get(p.symbol)
      const kind = inferKind(chain, p.symbol)
      if (!existing) {
        map.set(p.symbol, {
          symbol: p.symbol,
          kind,
          name: fullNameOf(p.symbol, kind, chain),
          color: p.color,
          balance: 0,
          fiatCny: 0,
          balanceText: '0',
          fiatText: fiat.fromCny(0, { fractionDigits: 2 }),
          tag: kindTag(kind),
          tagKind: kind,
        })
      } else if (existing.tagKind !== 'brc20' && existing.tagKind !== 'multi' && existing.tagKind !== 'native') {
        // 已通过持仓 / 自定义 / 其他链 PRESET 加入 → 升级为多链 tag
        existing.tag = t('tokenManage.tag_multi') || '多链'
        existing.tagKind = 'multi'
      }
    }
  }

  // 3. 自定义代币 (用户加但还没余额)
  for (const ct of listCustomTokens()) {
    if (filterChainId.value && ct.chainId !== filterChainId.value) continue
    if (map.has(ct.symbol)) continue
    if (isHidden(ct.symbol)) continue  // 用户点 − 删除代币后不显示
    const chain = CHAIN_MAP[ct.chainId]
    if (!chain) continue
    const kind = inferKind(chain, ct.symbol)
    // BRC-20 ticker 显示规范 (BTC 链上的自定义 token)
    const displaySym = chain.id === 'bitcoin' ? displayTicker(ct.symbol) : ct.symbol
    map.set(ct.symbol, {
      symbol: displaySym,
      kind,
      name: ct.name || fullNameOf(ct.symbol, kind, chain),
      color: '#5B7FFF',
      balance: 0,
      fiatCny: 0,
      balanceText: '0',
      fiatText: fiat.fromCny(0, { fractionDigits: 2 }),
      tag: kindTag(kind),
      tagKind: kind,
    })
  }

  // 3.5. (2026-05-09) Pinned token (用户点热门 + 加进来的, 但还没余额)
  //      没有这一步, 用户点 + 后该 token 仍留在"热门"区, 感知不到效果 (OKX 的
  //      "+ 立即移到已添加" 体验缺失).
  // (2026-05-09 v2): 改走全局 tokenMgmt, 不依赖 profile.
  // BRC-20 默认连到 bitcoin 链 (热门区主要是 BRC-20).
  for (const sym of tmListPinned()) {
    if (map.has(sym)) continue
    if (tmIsHidden(sym)) continue   // 隐藏 + pin 矛盾时, 尊重隐藏
    const btcChain = CHAIN_MAP['bitcoin']
    if (!btcChain) continue
    if (filterChainId.value && filterChainId.value !== 'bitcoin') continue
    const displaySym = displayTicker(sym)
    map.set(sym, {
      symbol: displaySym,
      kind: 'brc20',
      name: fullNameOf(displaySym, 'brc20', btcChain),
      color: '#FFB833',
      balance: 0,
      fiatCny: 0,
      balanceText: '0',
      fiatText: fiat.fromCny(0, { fractionDigits: 2 }),
      tag: kindTag('brc20'),
      tagKind: 'brc20',
    })
  }

  // 4. 排序: pinned > 有余额 > native > alpha
  const arr = Array.from(map.values())
  arr.sort((a, b) => {
    const ap = isPinned(a.symbol) ? 1 : 0
    const bp = isPinned(b.symbol) ? 1 : 0
    if (ap !== bp) return bp - ap
    if (a.balance > 0 && b.balance === 0) return -1
    if (b.balance > 0 && a.balance === 0) return 1
    if (a.kind === 'native' && b.kind !== 'native') return -1
    if (b.kind === 'native' && a.kind !== 'native') return 1
    return a.symbol.localeCompare(b.symbol)
  })

  // 5. 搜索过滤
  const q = search.value.trim().toLowerCase()
  if (!q) return arr
  return arr.filter(r =>
    r.symbol.toLowerCase().includes(q) || r.name.toLowerCase().includes(q),
  )
})

// === 热门币种 (用户未持有未自加, 排除已加列表里的 symbol) ===
const trendingTokens = computed<TrendingItem[]>(() => {
  const addedSet = new Set(addedTokens.value.map(t => t.symbol.toUpperCase()))
  const out: TrendingItem[] = []

  // BRC-20 from indexer
  for (const tt of trendingRaw.value) {
    if (!addedSet.has(tt.symbol.toUpperCase())) out.push(tt)
  }

  // 静态预置 (按当前 chain filter; 跨链 mode 也只挑 ethereum 主流, 别太杂)
  const targetChainIds = filterChainId.value
    ? [filterChainId.value]
    : ['ethereum', 'solana', 'tron']  // 跨链默认推荐这 3 条

  for (const cid of targetChainIds) {
    const list = PRESET[cid] || []
    const chain = CHAIN_MAP[cid]
    if (!chain) continue
    for (const p of list) {
      if (addedSet.has(p.symbol.toUpperCase())) continue
      // 跨链 mode 同 symbol 只加一次 (我们后面合并)
      if (out.find(o => o.symbol === p.symbol)) continue
      out.push({
        symbol: p.symbol,
        name: p.name,
        kind: p.kind,
        color: p.color,
        contract: p.contract,
        chainId: cid,
        tag: kindTag(p.kind),
        tagKind: p.kind,
      })
    }
  }

  // 跨链 mode: 同 symbol 跨多条预置链 (e.g. USDT) → 标"多链"
  if (!filterChainId.value) {
    const counts: Record<string, number> = {}
    for (const cid of ['ethereum', 'bsc', 'polygon', 'arbitrum', 'optimism']) {
      for (const p of (PRESET[cid] || [])) {
        counts[p.symbol] = (counts[p.symbol] || 0) + 1
      }
    }
    for (const o of out) {
      if (counts[o.symbol] > 1) {
        o.tag = t('tokenManage.tag_multi') || '多链'
        o.tagKind = 'multi'
      }
    }
  }

  // 搜索过滤
  const q = search.value.trim().toLowerCase()
  if (!q) return out
  return out.filter(r =>
    r.symbol.toLowerCase().includes(q) || r.name.toLowerCase().includes(q),
  )
})

async function loadTrendingBrc20() {
  // 跨链或 BTC 链 mode 都拉
  if (filterChainId.value && filterChainId.value !== 'bitcoin') return
  trendingLoading.value = true
  try {
    const tokens = await getIndexerTokens({
      marketplace: 'okx',
      kind: 'brc20',
      sortBy: 'btc_volume_total',
      order: 'desc',
      limit: 8,
    })
    trendingRaw.value = tokens
      .filter(t => t.ticker)
      .map(t => ({
        symbol: displayTicker(t.ticker),
        name: displayTicker(t.ticker),  // BRC-20 token 底不是 "BRC-20" 而是 ticker 名 (与主流一致)
        kind: 'brc20' as const,
        color: '#FFB833',
        chainId: 'bitcoin',
        tag: 'BRC20',
        tagKind: 'brc20' as const,
      }))
  } catch (e) {
    console.warn('[token-manage] load trending BRC-20 failed:', e)
  } finally {
    trendingLoading.value = false
  }
}

watch(() => filterChainId.value, () => loadTrendingBrc20())

// === actions ===
// (2026-05-09 v2) 全部走全局 tokenMgmt service, 不再依赖 profile.
// 用户痛点: 没解锁/没创建钱包时按钮 click 没反应. 现在 100% reactive.
function onRemove(tk: TokenRow) {
  // 已隐藏 → 取消隐藏 (按 "−" 第二次 = 恢复); 否则隐藏
  tmToggleHidden(tk.symbol)
  pushRecentlyRemoved(tk.symbol, filterChainId.value || 'all')
}

function onAddTrending(tt: TrendingItem) {
  // ── (2026-05-09 v2) 简化: 直接 unhideAndPin, 跨 profile 立即生效 ──
  //   1) 如果之前隐藏过 → 取消隐藏
  //   2) 钉住 → BtcWalletPage applyBtcTokenMgmt 会兜底显示一行占位
  // BRC-20 不需要合约地址即可显示余额. EVM/SOL/TRON 仍引导走 /add 表单 (有合约才能查余额).
  if (tt.kind === 'brc20') {
    tmUnhideAndPin(tt.symbol)
    return
  }
  // EVM/SOL/TRON: 先 pin (用户感觉立即添加成功), 然后跳合约表单页
  tmUnhideAndPin(tt.symbol)
  router.push({
    path: '/wallet/token-manage/add',
    query: { chain: tt.chainId, symbol: tt.symbol },
  })
}

function pushRecentlyRemoved(symbol: string, scope: string) {
  try {
    const raw = localStorage.getItem('dex_recently_removed_v1')
    const list = raw ? JSON.parse(raw) as Array<{ symbol: string; scope: string; ts: number }> : []
    // dedupe (同 symbol+scope 只保留最新)
    const filtered = list.filter(x => !(x.symbol === symbol && x.scope === scope))
    filtered.unshift({ symbol, scope, ts: Date.now() })
    // LRU 30
    const trimmed = filtered.slice(0, 30)
    localStorage.setItem('dex_recently_removed_v1', JSON.stringify(trimmed))
    refreshRecentlyRemovedCount()
  } catch {}
}

function isPinned(symbol: string): boolean {
  return tmIsPinned(symbol)
}

// Token 副行 name 解析: 优先 user-provided > 映射 > kind/chain 兑底
function fullNameOf(symbol: string, kind: TokenRow['kind'], chain: ChainConfig): string {
  const fromMap = TOKEN_NAME_MAP[symbol.toUpperCase()]
  if (fromMap) return fromMap
  // BRC-20 兑底: 同 name (e.g. fifa页上 OKX 也是 "fifa")
  if (kind === 'brc20') return symbol
  // 剩余用链名 (Ethereum/Polygon/...)
  return chain.name
}

function inferKind(chain: ChainConfig, symbol: string): TokenRow['kind'] {
  if (symbol === chain.symbol) return 'native'
  if (chain.id === 'bitcoin') return 'brc20'
  if (chain.id === 'solana') return 'spl'
  if (chain.id === 'tron') return 'trc20'
  if (chain.kind === 'evm') return 'erc20'
  return 'erc20'
}

function kindTag(kind: TokenRow['kind'] | TrendingItem['kind']): string {
  switch (kind) {
    case 'brc20': return 'BRC20'
    case 'erc20': return 'ERC-20'
    case 'spl': return 'SPL'
    case 'trc20': return 'TRC-20'
    case 'native': return ''
    default: return ''
  }
}

function formatBal(n: number): string {
  if (n === 0) return '0'
  if (n < 0.0001) return n.toExponential(2)
  if (n < 1) return n.toFixed(6)
  if (n < 100) return n.toFixed(4)
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 })
}
</script>

<style scoped>
.wtm-page {
  min-height: 100vh;
  background: var(--bg, #fff);
  color: var(--text);
  padding-bottom: 64px;
}

.wtm-header {
  position: sticky; top: 0; z-index: 5;
  display: grid; grid-template-columns: 40px 1fr 40px;
  align-items: center;
  padding: 12px;
  background: var(--bg);
  border-bottom: 1px solid var(--line);
}
.wtm-back, .wtm-network-btn {
  background: transparent; border: none; color: var(--text);
  width: 40px; height: 40px;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 12px;
  cursor: pointer;
}
.wtm-back:hover, .wtm-network-btn:hover { background: var(--soft, rgba(0,0,0,0.04)); }
.wtm-title { font-size: 17px; font-weight: 800; text-align: center; margin: 0; }

/* 搜索框 (: r=24 pill, h=44px, 浅灰底) */
.wtm-search {
  display: flex; align-items: center; gap: 10px;
  margin: 12px 16px 0;
  padding: 0 14px;
  height: 44px;
  background: var(--soft, var(--fill, #f5f5f5));
  border-radius: 24px;
  color: var(--sub);
}
.wtm-search input {
  flex: 1;
  border: none; outline: none; background: transparent;
  font-size: 14px; color: var(--text);
  height: 100%;
}
.wtm-search input::placeholder { color: var(--sub); }
.wtm-search-clear {
  background: transparent; border: none;
  color: var(--sub); cursor: pointer;
  font-size: 14px; padding: 0;
  width: 20px; height: 20px;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 50%;
}

/* 链筛选提示 */
.wtm-chain-filter {
  margin: 10px 16px 0;
  padding: 6px 10px;
  display: inline-flex; align-items: center; gap: 6px;
  background: var(--accent-soft, #fef3c7);
  border-radius: 999px;
  font-size: 12px; font-weight: 600;
  color: var(--text);
}
.wtm-chain-filter-clear {
  background: transparent; border: none; cursor: pointer;
  color: var(--sub); padding: 0;
}

/* 二级入口行 */
.wtm-quick-list {
  margin: 12px 16px 0;
  border-bottom: 1px solid var(--line);
}
.wtm-quick-row {
  display: flex; align-items: center; gap: 12px;
  width: 100%;
  padding: 16px 4px;
  background: transparent;
  border: none;
  color: var(--text);
  font-size: 14px;
  cursor: pointer;
  text-align: left;
  border-bottom: 1px solid var(--line);
}
.wtm-quick-row:last-child { border-bottom: none; }
.wtm-quick-row:hover { background: var(--soft, rgba(0,0,0,0.02)); }
.wtm-quick-icon { font-size: 18px; }
.wtm-quick-label { flex: 1; }
.wtm-quick-count {
  background: var(--soft, #eee);
  color: var(--sub);
  font-size: 11px; font-weight: 600;
  padding: 1px 6px; border-radius: 8px;
}
.wtm-quick-arrow { color: var(--sub); }

/* Section */
.wtm-section { margin: 16px 0 4px; }
.wtm-section-head {
  padding: 0 16px;
  margin-bottom: 6px;
  font-size: 13px; font-weight: 600;
  color: var(--sub);
  display: flex; align-items: center; gap: 8px;
}
.wtm-loading { font-size: 11px; color: var(--sub); margin-left: auto; }

/* List */
.wtm-list { list-style: none; padding: 0; margin: 0; }
.wtm-row {
  display: flex; align-items: center; gap: 12px;
  padding: 14px 16px;
  background: transparent;
}
.wtm-row + .wtm-row {
  border-top: none;
}

/* logo (native 以 ChainLogo 包装; token 以 TokenIcon 组件) */
.wtm-icon-wrap {
  flex-shrink: 0;
  width: 40px; height: 40px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 50%;
}

/* mid 中列 — 扭取 1 fr, 允许 ellipsis 防長名溢出 */
.wtm-mid { flex: 1; min-width: 0; }
.wtm-name-row {
  display: flex; align-items: center; gap: 6px;
  min-width: 0;
}
.wtm-sym {
  font-size: 15px; font-weight: 700; color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 60%;
}
.wtm-tag {
  font-size: 10px; padding: 1px 6px;
  border-radius: 4px;
  font-weight: 600;
  flex-shrink: 0;
}
.wtm-tag.tag-brc20 { background: rgba(255, 184, 51, 0.15); color: #B86500; }
.wtm-tag.tag-multi { background: var(--soft, #eee); color: var(--sub); }
.wtm-tag.tag-erc20, .wtm-tag.tag-spl, .wtm-tag.tag-trc20 { background: var(--soft, #eee); color: var(--sub); }
.wtm-name-sub {
  font-size: 12px; color: var(--sub);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* right balance/fiat 两行右对齐 — 宽度稳定, 避免 "0" 代币 row 右列太空 */
.wtm-right {
  display: flex; flex-direction: column;
  align-items: flex-end; justify-content: center;
  flex-shrink: 0;
  margin-right: 10px;
  min-width: 90px;
  max-width: 140px;
}
.wtm-bal-amt {
  font-size: 15px; font-weight: 700;
  color: var(--text);
  font-family: 'SF Mono', Menlo, monospace;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.wtm-bal-fiat {
  font-size: 12px; color: var(--sub);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

/* 圆形 ⊖ / ⊕ 按钮 — 灰底填充 (通用 style) */
.wtm-action-btn {
  flex-shrink: 0;
  width: 24px; height: 24px;
  border-radius: 50%;
  border: none;
  background: var(--soft, #f0f0f0);
  color: var(--text);
  display: inline-flex; align-items: center; justify-content: center;
  cursor: pointer;
  transition: all 0.15s;
}
.wtm-remove:hover { background: rgba(244, 91, 115, 0.12); color: var(--red, #F45B73); }
.wtm-add:hover { background: rgba(247, 147, 26, 0.12); color: var(--accent, #F7931A); }
.wtm-action-spacer { width: 24px; height: 24px; flex-shrink: 0; }

/* Empty */
.wtm-empty {
  margin: 60px 16px;
  display: flex; flex-direction: column; align-items: center;
  gap: 10px;
}
.wtm-empty-icon { font-size: 36px; opacity: 0.5; }
.wtm-empty-text { color: var(--sub); font-size: 13px; }
.wtm-empty-cta {
  background: transparent; border: none;
  color: var(--accent, #F7931A);
  font-size: 13px; font-weight: 700;
  cursor: pointer;
  padding: 8px 14px;
}

/* Network sheet */
.wtm-mask {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 1500;
  display: flex; align-items: flex-end; justify-content: center;
}
.wtm-sheet {
  width: 100%; max-width: 480px;
  max-height: 70vh;
  background: var(--bg);
  border-radius: 18px 18px 0 0;
  padding: 12px 14px 22px;
  display: flex; flex-direction: column;
}
.wtm-sheet-handle {
  width: 36px; height: 4px;
  background: var(--line);
  border-radius: 2px;
  margin: 0 auto 12px;
}
.wtm-sheet-title { font-size: 16px; font-weight: 800; margin: 0 0 12px; text-align: center; }
.wtm-net-list { list-style: none; padding: 0; margin: 0; overflow-y: auto; }
.wtm-net-row {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 4px;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  font-size: 14px;
}
.wtm-net-row.active { color: var(--accent, #F7931A); font-weight: 700; }
.wtm-net-row:hover { background: var(--soft, rgba(0,0,0,0.02)); }
.wtm-net-emoji { font-size: 24px; width: 24px; text-align: center; }
.wtm-net-row > span { flex: 1; }
.wtm-net-check { color: var(--accent, #F7931A); }
</style>
