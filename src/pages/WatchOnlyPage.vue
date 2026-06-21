<!--
  WatchOnlyPage.vue — Watch-Only 模式 (输入 BTC 地址即可观察资产)

  通用 钱包内 "添加观察地址" 功能. 不持私钥, 不能签名.

  能力:
    - 输入 BTC 地址 + label, 加入观察列表 (localStorage 持久化)
    - 选中地址 → 拉余额 + UTXO 数 + tx 数 + 持有的 inscription IDs
    - 点 inscription → 跳到 InscriptionSinglePage 详情
    - 移除观察地址

  路由: /watch-only
-->
<template>
  <div class="wo-page">
    <header class="wo-top">
      <button class="wo-back" @click="goBack">‹</button>
      <h1 class="wo-title">{{ t('sattools.tab.watch') }}</h1>
      <span class="wo-tag">{{ t('watchOnly.tag_readonly') }}</span>
    </header>

    <!-- Hero -->
    <div class="wo-hero">
      <div class="wo-hero-emoji">👁</div>
      <div class="wo-hero-text">
        <div class="wo-hero-title">{{ t('watchOnly.hero_title') }}</div>
        <div class="wo-hero-sub">{{ t('watchOnly.hero_sub') }}</div>
      </div>
    </div>

    <!-- 添加地址 -->
    <div class="wo-card">
      <div class="wo-card-header">{{ t('watchOnly.add_header') }}</div>
      <input
        v-model="newAddress"
        type="text"
        class="wo-input"
        :placeholder="addrPlaceholder"
        spellcheck="false"
      />
      <input
        v-model="newLabel"
        type="text"
        class="wo-input"
        :placeholder="t('watchOnly.label_placeholder')"
        maxlength="40"
      />
      <button
        class="wo-add-btn"
        :disabled="!isValidAddrForCurrentNetwork(newAddress) || addAlready"
        @click="onAdd"
      >
        {{ addAlready ? t('watchOnly.btn_already') : t('watchOnly.btn_add') }}
      </button>
      <div v-if="newAddress && !isValidAddrForCurrentNetwork(newAddress)" class="wo-add-err">
        {{ addrErrText }}
      </div>
    </div>

    <!-- 观察列表 -->
    <EmptyState
      v-if="watchList.length === 0"
      preset="connect"
      :title="t('watchOnly.empty_title')"
      :desc="t('watchOnly.empty_desc')"
    />
    <div v-else class="wo-list">
      <div class="wo-list-header">
        <span>{{ t('watchOnly.list_header', { n: watchList.length }) }}</span>
      </div>
      <div
        v-for="w in watchList"
        :key="w.address"
        class="wo-item"
        :class="{ active: selectedAddress === w.address }"
        @click="selectAddress(w.address)"
      >
        <div class="wo-item-row">
          <span class="wo-item-label">{{ w.label || t('watchOnly.unnamed') }}</span>
          <button class="wo-remove" @click.stop="onRemove(w.address)" :title="t('watchOnly.remove_title')">✕</button>
        </div>
        <div class="wo-item-addr">{{ shortAddr(w.address) }}</div>
      </div>
    </div>

    <!-- 选中地址详情 -->
    <div v-if="selectedAddress" class="wo-detail">
      <div class="wo-detail-header">
        <span>{{ selectedLabel }}</span>
        <button class="wo-refresh" @click="loadDetail" :disabled="loading">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
        </button>
      </div>
      <div class="wo-addr-full">{{ selectedAddress }}</div>

      <div v-if="loading" class="wo-loading">
        <div class="wo-spinner"></div>
        {{ t('watchOnly.loading_text') }}
      </div>
      <ErrorBanner
        v-else-if="errMsg"
        severity="error"
        :title="t('common.load_failed')"
        :message="errMsg"
        :retry-label="t('watchOnly.retry_label')"
        @retry="loadDetail"
      />
      <template v-else>
        <!-- 余额 / 统计 -->
        <div v-if="stats" class="wo-stats-grid">
          <div class="wo-stat">
            <div class="wo-stat-label">{{ t('common.balance') }}</div>
            <div class="wo-stat-value primary">{{ formatSatsBtc(balance) }}</div>
          </div>
          <div class="wo-stat">
            <div class="wo-stat-label">UTXO</div>
            <div class="wo-stat-value">{{ utxos.length }}</div>
          </div>
          <div class="wo-stat">
            <div class="wo-stat-label">{{ t('watchOnly.stat_total_in') }}</div>
            <div class="wo-stat-value">{{ formatSatsBtc(stats.chain_stats?.funded_txo_sum ?? 0) }}</div>
          </div>
          <div class="wo-stat">
            <div class="wo-stat-label">{{ t('watchOnly.stat_total_tx') }}</div>
            <!-- : 字段缺失时 undefined + undefined = NaN, 加 ?? 0 防御 -->
            <div class="wo-stat-value">{{ (stats.chain_stats?.tx_count ?? 0) + (stats.mempool_stats?.tx_count ?? 0) }}</div>
          </div>
        </div>

        <!-- 持有的 Inscriptions -->
        <div v-if="inscriptionIds.length > 0" class="wo-section">
          <div class="wo-section-title">{{ t('watchOnly.section_inscriptions', { n: inscriptionIds.length }) }}</div>
          <div class="wo-insc-grid">
            <div
              v-for="id in inscriptionIds.slice(0, 12)"
              :key="id"
              class="wo-insc-item"
              @click="$router.push(`/inscription/single/${id}`)"
            >
              <InscriptionThumb :id="id" :alt="id" />
              <div class="wo-insc-tag">{{ shortId(id) }}</div>
            </div>
          </div>
          <div v-if="inscriptionIds.length > 12" class="wo-insc-more">
            {{ t('watchOnly.more_hidden', { n: inscriptionIds.length - 12 }) }}
          </div>
        </div>
        <div v-else-if="!loading && inscriptionSource === 'unavailable'" class="wo-section-empty">
          {{ t('watchOnly.indexer_offline') }}
          <span v-if="currentNetwork !== 'livenet'">{{ t('watchOnly.indexer_no_network', { network: currentNetwork }) }}</span>
        </div>
        <div v-else-if="!loading" class="wo-section-empty">
          {{ t('watchOnly.no_inscriptions') }}
        </div>

        <!-- 链上浏览器入口 -->
        <a
          :href="addressExplorerUrl(selectedAddress, currentNetwork)"
          target="_blank"
          class="wo-mempool-link"
        >
          {{ t('watchOnly.mempool_link') }}
        </a>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onBeforeUnmount, watch } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '../stores/useToastStore'
import EmptyState from '../components/EmptyState.vue'
import ErrorBanner from '../components/ErrorBanner.vue'
import {
  loadWatchList,
  addWatched,
  removeWatched,
  getAddressStats,
  getAddressUtxos,
  getAddressInscriptions,
  calcBalance,
  formatSatsBtc,
  type WatchedAddress,
  type AddressStats,
  type AddressUtxo,
  type WatchNetwork,
} from '../services/watchOnlyApi'
import { isValidBtcAddressForNetwork } from '../utils/addressValidator'
import InscriptionThumb from '../components/InscriptionThumb.vue'
import { useWalletStore } from '../stores/useWalletStore'
import { addressExplorerUrl } from '../utils/explorerUrl'
import { useT } from '@/i18n'

const { t } = useT()
const walletStore = useWalletStore()

/** 当前网络 — 走 walletStore, 默认 livenet */
const currentNetwork = computed<WatchNetwork>(() => {
  return (walletStore.network ?? 'livenet') as WatchNetwork
})

// : 外部链接 送到 utils/explorerUrl.addressExplorerUrl, 收口统一

/**  D3 fix: 网络感知地址校验 (避免 testnet 模式误受 mainnet 地址) */
function isValidAddrForCurrentNetwork(s: string): boolean {
  return isValidBtcAddressForNetwork(s, currentNetwork.value)
}

/** 输入框 placeholder 随网络切 */
const addrPlaceholder = computed(() => {
  if (currentNetwork.value !== 'livenet') return 'tb1q... / tb1p... / m... / n... / 2...'
  return 'bc1q... / bc1p... / 1... / 3...'
})

/** 错误提示随网络切 */
const addrErrText = computed(() => {
  if (currentNetwork.value === 'livenet') return t('watchOnly.addr_err_mainnet')
  return t('watchOnly.addr_err_other', { network: currentNetwork.value })
})





const router = useRouter()

/**
 *  D3 fix v6 (2026-05): 观察列表按 currentNetwork 过滤
 *
 * watchListAll = localStorage 全量 (包含所有 network)
 * watchList    = 过滤后仅当前网络的子集
 */
const watchListAll = ref<WatchedAddress[]>(loadWatchList())
const watchList = computed<WatchedAddress[]>(() =>
  watchListAll.value.filter(w => (w.network ?? 'livenet') === currentNetwork.value),
)
const selectedAddress = ref<string>('')

const newAddress = ref('')
const newLabel = ref('')

const stats = ref<AddressStats | null>(null)
const utxos = ref<AddressUtxo[]>([])
const inscriptionIds = ref<string[]>([])
/** 区分 indexer 离线 vs 无铭文 */
const inscriptionSource = ref<'dex-indexer' | 'unavailable'>('unavailable')
const loading = ref(false)
const errMsg = ref('')

/**
 *  D3 fix v5 (2026-05): 并发 fetch 保护
 *
 * 问题 1 (race + loading flicker):
 *   老实现用模块级 abortCtrl, 旧请求 abort 后进入 finally
 *   无条件设 loading=false, 会把新请求的 spinner 也关掉
 *   → 用户看到 "loading 闪一下又按下".
 *
 * 问题 2 (无 timeout):
 *   mempool / dex 表现不佳时 fetch 可以永久 hang. 用户不手动切走
 *   新地址就一直 spinner 不动.
 *
 * 修法: token + timeout
 *   - 递增的 token 让 finally / catch 能判断 "我还是当前请求吗"
 *   - 每个请求另并 setTimeout 超 15s 主动 abort
 */
const FETCH_TIMEOUT_MS = 15_000
let loadToken = 0
let activeAbort: AbortController | null = null

const balance = computed(() => stats.value ? calcBalance(stats.value) : 0)
const selectedLabel = computed(() => {
  const w = watchList.value.find(w => w.address === selectedAddress.value)
  return w?.label || t('watchOnly.unnamed_addr')
})
const addAlready = computed(() => {
  const a = newAddress.value.trim()
  // 同地址同网络才算重复 (testnet 与 mainnet 可同名)
  return !!a && watchList.value.some(w => w.address === a)
})

function onAdd() {
  const a = newAddress.value.trim()
  if (!isValidAddrForCurrentNetwork(a)) return
  try {
    //  : 传 currentNetwork, 避免跨网错位
    watchListAll.value = addWatched(a, newLabel.value.trim() || undefined, currentNetwork.value)
  } catch (e: any) {
    //  D3 fix v4: 把 silent-fail 变成可读 toast
    const reason = e?.reason
    if (reason === 'list-full') {
      toast.error(t('watchOnly.toast_list_full', { max: 200 }))
    } else if (reason === 'quota') {
      toast.error(t('watchOnly.toast_quota'))
    } else if (reason === 'unavailable') {
      toast.error(t('watchOnly.toast_unavailable'))
    } else {
      toast.error(t('watchOnly.toast_save_failed', { msg: e?.message ?? t('watchOnly.toast_save_unknown') }))
    }
    return
  }
  newAddress.value = ''
  newLabel.value = ''
  toast.success(t('watchOnly.toast_added'))
  selectAddress(a)
}

function onRemove(addr: string) {
  // 修 25: 仅删当前网络下的那条 (可能另一网络还有)
  watchListAll.value = removeWatched(addr, currentNetwork.value)
  if (selectedAddress.value === addr) {
    selectedAddress.value = ''
    stats.value = null
    utxos.value = []
    inscriptionIds.value = []
  }
}

async function selectAddress(addr: string) {
  //  : 重复点同地址 (且无错误 且不在加载) → noop, 避免浪费请求
  if (selectedAddress.value === addr && !errMsg.value && !loading.value && stats.value) return
  selectedAddress.value = addr
  await loadDetail()
}

async function loadDetail() {
  if (!selectedAddress.value) return

  //  : token-based race protection
  const myToken = ++loadToken

  // abort 上一个未完成的
  activeAbort?.abort()
  const ctrl = new AbortController()
  activeAbort = ctrl

  //  : 15s 自动超时 (防止服务 hang 造成永久 spinner)
  const timeoutId = setTimeout(() => {
    if (!ctrl.signal.aborted) {
      ctrl.abort(new DOMException('timeout', 'TimeoutError'))
    }
  }, FETCH_TIMEOUT_MS)

  loading.value = true
  errMsg.value = ''
  stats.value = null
  utxos.value = []
  inscriptionIds.value = []
  const network = currentNetwork.value
  const signal = ctrl.signal
  try {
    const [s, u, ins] = await Promise.all([
      getAddressStats(selectedAddress.value, { signal, network }),
      getAddressUtxos(selectedAddress.value, { signal, network }).catch(() => []),
      getAddressInscriptions(selectedAddress.value, { signal, network }).catch(
        () => ({ ids: [], more: false, page_index: 0, source: 'unavailable' as const }),
      ),
    ])
    // 修 15: 只在我仍是最新请求时应用结果
    if (myToken !== loadToken) return
    stats.value = s
    utxos.value = u
    inscriptionIds.value = ins.ids
    inscriptionSource.value = ins.source
  } catch (e: any) {
    // 修 15: 已被后续请求覆盖, 不污染 errMsg
    if (myToken !== loadToken) return
    const isTimeout = e?.name === 'TimeoutError'
    const isUserAbort = !isTimeout && (e?.name === 'AbortError' || signal.aborted)
    if (isUserAbort) {
      // 用户主动切走 → 静默
    } else if (isTimeout) {
      errMsg.value = t('watchOnly.err_timeout')
    } else {
      errMsg.value = e?.message ?? String(e)
    }
  } finally {
    clearTimeout(timeoutId)
    // 修 15: 只在我是当前请求才控制 loading state
    if (myToken === loadToken) loading.value = false
  }
}

function shortAddr(a: string): string {
  if (!a) return ''
  return a.length <= 14 ? a : a.slice(0, 8) + '…' + a.slice(-6)
}

function shortId(id: string): string {
  if (!id) return ''
  return id.length <= 12 ? id : id.slice(0, 6) + '…' + id.slice(-4)
}

function goBack() {
  safeBack(router, 'watch-only')
}

//  D3 fix: 网络变化时重加载已选中地址 (livenet ↔ testnet/signet 数据源不同)
// v6 修 25: 切网后若已选地址不属于新网络, 清空选择避免拉错网
watch(currentNetwork, () => {
  if (!selectedAddress.value) return
  const stillValid = watchList.value.some(w => w.address === selectedAddress.value)
  if (!stillValid) {
    selectedAddress.value = ''
    stats.value = null
    utxos.value = []
    inscriptionIds.value = []
    return
  }
  loadDetail()
})

onBeforeUnmount(() => activeAbort?.abort())
</script>

<style scoped>
.wo-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.wo-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.wo-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.wo-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.wo-tag {
  font-size: 10px; font-weight: 700;
  background: rgba(112, 122, 138, 0.15);
  color: var(--sub);
  padding: 4px 10px;
  border-radius: 999px;
  letter-spacing: 0.5px;
}

.wo-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(112, 122, 138, 0.10), rgba(28, 28, 33, 0.5));
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.wo-hero-emoji { font-size: 36px; }
.wo-hero-title { font-size: 14px; font-weight: 700; }
.wo-hero-sub { font-size: 11px; color: var(--sub); margin-top: 4px; }

.wo-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.wo-card-header {
  font-size: 12px; font-weight: 600;
  color: var(--sub);
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--line);
}
.wo-input {
  width: 100%;
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12px;
  outline: none;
  margin-bottom: 8px;
  font-family: 'SF Mono', monospace;
  box-sizing: border-box;
}
.wo-input:focus { border-color: var(--orange, #f7931a); }
.wo-add-btn {
  width: 100%;
  padding: 10px;
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 13px; font-weight: 700;
  cursor: pointer;
  margin-top: 4px;
}
.wo-add-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.wo-add-err {
  font-size: 11px;
  color: #F45B73;
  margin-top: 6px;
}

.wo-empty {
  text-align: center;
  padding: 60px 20px;
  color: var(--sub);
}
.wo-empty-icon { font-size: 36px; margin-bottom: 8px; }
.wo-empty-sub { font-size: 11px; margin-top: 6px; }

.wo-list {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  margin-bottom: 14px;
  overflow: hidden;
}
.wo-list-header {
  font-size: 11px; font-weight: 600;
  color: var(--sub);
  padding: 10px 14px;
  border-bottom: 1px solid var(--line);
  background: var(--bg);
}
.wo-item {
  padding: 10px 14px;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  transition: background-color 0.1s;
}
.wo-item:last-child { border-bottom: none; }
.wo-item:hover { background: var(--bg); }
.wo-item.active { background: rgba(247, 147, 26, 0.08); border-left: 3px solid var(--orange); padding-left: 11px; }
.wo-item-row {
  display: flex; justify-content: space-between; align-items: center;
}
.wo-item-label {
  font-size: 13px; font-weight: 700;
}
.wo-remove {
  background: none; border: none;
  color: var(--muted, #5b6068);
  cursor: pointer;
  padding: 2px 6px;
  font-size: 12px;
}
.wo-remove:hover { color: #F45B73; }
.wo-item-addr {
  font-size: 11px; color: var(--sub);
  font-family: monospace;
  margin-top: 2px;
}

/* 详情 */
.wo-detail {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 14px 16px;
}
.wo-detail-header {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 13px; font-weight: 700;
  margin-bottom: 6px;
}
.wo-refresh {
  background: none; border: none;
  color: var(--sub);
  cursor: pointer;
  padding: 4px;
  display: flex; align-items: center;
}
.wo-refresh:hover { color: var(--orange); }
.wo-addr-full {
  font-size: 11px; color: var(--sub);
  font-family: monospace;
  word-break: break-all;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px dashed var(--line);
}
.wo-loading {
  display: flex; flex-direction: column; align-items: center;
  padding: 40px 0;
  color: var(--sub); font-size: 12px;
}
.wo-spinner {
  width: 24px; height: 24px;
  border: 3px solid var(--line);
  border-top-color: var(--orange);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 8px;
}
@keyframes spin { to { transform: rotate(360deg); } }
.wo-error {
  font-size: 12px; color: #F45B73;
  background: rgba(244, 91, 115, 0.08);
  padding: 10px;
  border-radius: 8px;
  text-align: center;
}
.wo-stats-grid {
  display: grid; grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin-bottom: 14px;
}
.wo-stat {
  text-align: center;
  background: var(--bg);
  border-radius: 8px;
  padding: 8px;
}
.wo-stat-label { font-size: 10px; color: var(--sub); }
.wo-stat-value {
  font-size: 12px; font-weight: 700;
  margin-top: 4px;
}
.wo-stat-value.primary { color: var(--orange); font-size: 13px; }

.wo-section { margin-bottom: 14px; }
.wo-section-title {
  font-size: 11px; font-weight: 600;
  color: var(--sub);
  margin-bottom: 8px;
}
.wo-section-empty {
  font-size: 11px;
  color: var(--muted, #5b6068);
  background: var(--bg);
  border-radius: 8px;
  padding: 14px;
  text-align: center;
}
.wo-insc-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.wo-insc-item {
  position: relative;
  aspect-ratio: 1 / 1;
  background: var(--bg);
  border-radius: 6px;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.1s;
}
.wo-insc-item:hover { transform: scale(1.04); }
.wo-insc-item img {
  width: 100%; height: 100%;
  object-fit: cover;
}
.wo-insc-tag {
  position: absolute;
  bottom: 0; left: 0; right: 0;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-size: 8px;
  text-align: center;
  padding: 2px;
  font-family: monospace;
}
.wo-insc-more {
  font-size: 10px;
  color: var(--sub);
  text-align: center;
  margin-top: 8px;
}

.wo-mempool-link {
  display: block;
  text-align: center;
  margin-top: 10px;
  padding: 8px;
  font-size: 11px;
  color: var(--orange);
  text-decoration: none;
  border: 1px dashed var(--line);
  border-radius: 8px;
}
.wo-mempool-link:hover { background: rgba(247, 147, 26, 0.05); }
</style>
