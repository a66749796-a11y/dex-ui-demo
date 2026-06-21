<template>
  <div class="mint-page">
    <header class="mint-top">
      <button class="mint-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
      <h1 class="mint-title">{{ t('inscriptionMint.title') }}</h1>
      <button class="mint-help" @click="showHelp = !showHelp" :title="t('common.description')">?</button>
    </header>

    <!-- 协议切换 -->
    <div class="mint-protos">
      <span
        v-for="p in protocols"
        :key="p"
        class="mint-proto"
        :class="{ active: protocol === p }"
        @click="protocol = p">
        {{ p }}
      </span>
    </div>

    <!-- Ticker 搜索 -->
    <div class="mint-search-row">
      <div class="mint-search-wrap">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input
          v-model="tickerInput"
          class="mint-search"
          :placeholder="t('inscriptionMint.search_placeholder')"
          @input="onTickerInput"
          maxlength="20" />
        <span v-if="tickerInput" class="mint-clear" @click="clearTicker">✕</span>
      </div>
    </div>

    <!-- 部署信息 (通用风格 - 进度条 + 关键指标) -->
    <transition name="fade">
      <div v-if="deployInfo" class="mint-deploy">
        <div class="md-row">
          <div class="md-icon" :style="{ background: deployInfo.color }">{{ deployInfo.ticker.charAt(0) }}</div>
          <div class="md-info">
            <div class="md-name">{{ deployInfo.ticker }}</div>
            <div class="md-protocol">{{ t('inscriptionMint.protocol_line', { protocol, limit: deployInfo.limitPerMint }) }}</div>
          </div>
          <div class="md-status" :class="deployInfo.minted >= deployInfo.maxSupply ? 'sold-out' : 'active'">
            {{ deployInfo.minted >= deployInfo.maxSupply ? t('inscriptionMint.minted_done') : t('inscriptionMint.mintable') }}
          </div>
        </div>
        <div class="md-progress-row">
          <div class="md-progress">
            <div class="md-progress-fill" :style="{ width: progressPct + '%' }"></div>
          </div>
          <div class="md-progress-text">{{ progressPct.toFixed(2) }}%</div>
        </div>
        <div class="md-stats">
          <div class="md-stat">
            <div class="md-stat-label">{{ t('brc20.minted') }}</div>
            <div class="md-stat-val">{{ deployInfo.minted.toLocaleString() }}</div>
          </div>
          <div class="md-stat">
            <div class="md-stat-label">{{ t('ordnft.field.items') }}</div>
            <div class="md-stat-val">{{ deployInfo.maxSupply.toLocaleString() }}</div>
          </div>
          <div class="md-stat">
            <div class="md-stat-label">{{ t('inscription.holders') }}</div>
            <div class="md-stat-val">{{ deployInfo.holders.toLocaleString() }}</div>
          </div>
        </div>
      </div>
    </transition>

    <!-- 未找到 -->
    <div v-if="tickerInput && !deployInfo && !searching" class="mint-not-found">
      <div class="mnf-ico">🔍</div>
      <div class="mnf-text">{{ t('inscriptionMint.notfound_text', { ticker: tickerInput }) }}</div>
      <div class="mnf-sub">{{ t('inscriptionMint.notfound_sub') }}</div>
    </div>

    <!-- 推荐热门 (无搜索时) -->
    <div v-if="!tickerInput" class="mint-hot">
      <div class="mh-title">{{ t('inscriptionMint.hot_title') }}</div>
      <div class="mh-grid">
        <div
          v-for="tk in hotTickers"
          :key="tk.ticker"
          class="mh-card"
          @click="selectHot(tk.ticker)">
          <div class="mh-row">
            <div class="mh-name">{{ tk.ticker }}</div>
            <span class="mh-progress">{{ tk.progress }}%</span>
          </div>
          <div class="mh-bar">
            <div class="mh-bar-fill" :style="{ width: tk.progress + '%' }"></div>
          </div>
          <div class="mh-stats">
            <span>{{ tk.minted }} / {{ tk.total }}</span>
            <span class="mh-rate">{{ tk.holders }} {{ t('inscriptionMint.holders_suffix') }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 铸造表单 -->
    <transition name="fade">
      <div v-if="deployInfo && deployInfo.minted < deployInfo.maxSupply" class="mint-form">
        <div class="mf-section">
          <div class="mf-label">{{ t('inscriptionMint.amount_label') }}</div>
          <div class="mf-input-row">
            <input
              v-model.number="mintAmount"
              type="text"
              :min="1"
              :max="deployInfo.limitPerMint"
              class="mf-input"
              inputmode="numeric" />
            <button class="mf-max" @click="mintAmount = deployInfo.limitPerMint">{{ t('common.max') }}</button>
          </div>
          <div class="mf-hint">{{ t('inscriptionMint.max_hint', { n: deployInfo.limitPerMint }) }}</div>
        </div>

        <div class="mf-section">
          <div class="mf-label">{{ t('inscriptionMint.batch_label') }}</div>
          <div class="mf-batch-row">
            <button v-for="n in [1, 5, 10, 25, 50]" :key="n"
              class="mf-batch"
              :class="{ active: batchCount === n }"
              @click="batchCount = n">
              x{{ n }}
            </button>
          </div>
          <div class="mf-hint">{{ t('inscriptionMint.batch_hint') }}</div>
        </div>

        <div class="mf-section">
          <div class="mf-label">{{ t('inscriptionMint.fee_level_label') }}</div>
          <div class="mf-fee-row">
            <button v-for="level in feeLevels" :key="level.id"
              class="mf-fee"
              :class="{ active: feeLevel === level.id }"
              @click="feeLevel = level.id">
              <div class="mf-fee-name">{{ level.label }}</div>
              <div class="mf-fee-rate">{{ level.satsPerVB }} sat/vB</div>
              <div class="mf-fee-eta">{{ level.eta }}</div>
            </button>
          </div>
        </div>

        <!-- 费用摘要 -->
        <div class="mint-summary">
          <div class="ms-row">
            <span>{{ t('inscriptionMint.est_cost') }}</span>
            <span class="ms-val">{{ totalCostBtc }} BTC</span>
          </div>
          <div class="ms-row ms-dim">
            <span>{{ t('inscriptionMint.inscr_fee', { n: batchCount }) }}</span>
            <span>{{ inscriptionCostSats.toLocaleString() }} sats</span>
          </div>
          <div class="ms-row ms-dim">
            <span>{{ t('inscriptionMint.miner_fee', { vb: estimatedVbytes }) }}</span>
            <span>{{ minerFeeSats.toLocaleString() }} sats</span>
          </div>
          <div class="ms-row ms-dim">
            <span>{{ t('order.expected_gain') }}</span>
            <span>{{ (mintAmount * batchCount).toLocaleString() }} {{ deployInfo.ticker }}</span>
          </div>
          <div class="ms-row ms-dim ms-balance" :class="{ insufficient: isInsufficient }">
            <span>{{ t('inscriptionMint.wallet_balance') }}</span>
            <span>{{ balanceBtc }} BTC</span>
          </div>
        </div>

        <!-- 铸造按钮 -->
        <button
          class="mint-btn"
          :class="{ disabled: !canMint, loading: minting }"
          :disabled="!canMint || minting"
          @click="executeMint">
          <span v-if="minting" class="mint-spinner"></span>
          {{ mintBtnText }}
        </button>
      </div>
    </transition>

    <!-- 铸造成功 Sheet -->
    <transition name="fade">
      <div v-if="mintSuccess" class="mint-help-overlay" @click.self="dismissMintSuccess">
        <div class="mh-sheet" @click.stop>
          <div class="ms-success-ico"><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#19C37D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
          <h3 class="ms-success-h">{{ t('inscriptionMint.success_h') }}</h3>
          <p class="ms-success-p">{{ t('inscriptionMint.success_p', { n: batchCount, ticker: deployInfo?.ticker ?? '' }) }}</p>
          <div class="ms-tx-list">
            <div v-for="(tx, i) in mintTxids" :key="tx" class="ms-tx-item">
              <span class="ms-tx-idx">#{{ i + 1 }}</span>
              <span class="ms-tx-hash">{{ shortHash(tx) }}</span>
              <button class="ms-tx-btn" @click="openTxOnMempool(tx)">{{ t('inscriptionMint.tx_onchain') }}</button>
            </div>
          </div>
          <button class="mh-close" @click="dismissMintSuccess">{{ t('common.done') }}</button>
        </div>
      </div>
    </transition>

    <!-- 帮助说明 -->
    <transition name="fade">
      <div v-if="showHelp" class="mint-help-overlay" @click.self="showHelp = false">
        <div class="mh-sheet">
          <h3>{{ t('inscriptionMint.help_h') }}</h3>
          <p>{{ t('inscriptionMint.help_p') }}</p>
          <ul>
            <li><b>{{ t('order.mint_limit') }}</b>：{{ t('inscriptionMint.help_limit_desc') }}</li>
            <li><b>{{ t('inscriptionMint.help_batch') }}</b>：{{ t('inscriptionMint.help_batch_desc') }}</li>
            <li><b>{{ t('common.network_fee') }}</b>：{{ t('inscriptionMint.help_fee_desc') }}</li>
          </ul>
          <p class="mh-warn">{{ t('inscriptionMint.help_warn') }}</p>
          <button class="mh-close" @click="showHelp = false">{{ t('inscriptionMint.help_ok') }}</button>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '@/utils/explorerUrl'
import { toast } from '../stores/useToastStore'
import { haptic } from '../utils/haptic'
import { usePendingTxs } from '../composables/usePendingTxs'
import { api, isIndexerEnabled } from '../api/backend'
import { useSubmitGuard } from '@/composables/useSubmitGuard'
import * as localWallet from '../wallet/local/walletService'
import { protectedOutpointSet } from '../services/satProtection'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

const protocols = ['BRC-20', 'Atomicals', 'Runes']
const protocol = ref<string>('BRC-20')

const tickerInput = ref('')
const searching = ref(false)
const showHelp = ref(false)

interface DeployInfo {
  ticker: string
  color: string
  minted: number
  maxSupply: number
  limitPerMint: number
  holders: number
}

const deployInfo = ref<DeployInfo | null>(null)
const mintAmount = ref(1000)
const batchCount = ref(1)
const minting = ref(false)

const feeLevels = [
  { id: 'eco', label: t('inscriptionMint.fee_eco'), satsPerVB: 5, eta: t('inscriptionMint.fee_eta_eco') },
  { id: 'std', label: t('inscriptionMint.fee_std'), satsPerVB: 12, eta: t('inscriptionMint.fee_eta_std') },
  { id: 'fast', label: t('inscriptionMint.fee_fast'), satsPerVB: 30, eta: t('inscriptionMint.fee_eta_fast') },
] as const
const feeLevel = ref<'eco' | 'std' | 'fast'>('std')

// 热门: 初始空, 由 loadHotDeploys() 接数据源填充
const hotTickers = ref<Array<{ ticker: string; minted: string; total: string; progress: number; holders: string }>>([])

const progressPct = computed(() =>
  deployInfo.value ? Math.min((deployInfo.value.minted / deployInfo.value.maxSupply) * 100, 100) : 0
)

const inscriptionCostSats = computed(() => 546 * batchCount.value)
const estimatedVbytes = computed(() => 200 * batchCount.value)
const minerFeeSats = computed(() => {
  const rate = feeLevels.find(f => f.id === feeLevel.value)?.satsPerVB ?? 12
  return rate * estimatedVbytes.value
})
const totalCostSats = computed(() => inscriptionCostSats.value + minerFeeSats.value)
const totalCostBtc = computed(() => (totalCostSats.value / 1e8).toFixed(8))

const balanceSats = computed(() => walletStore.balance?.total ?? 0)
const balanceBtc = computed(() => (balanceSats.value / 1e8).toFixed(8))
const isInsufficient = computed(() => balanceSats.value < totalCostSats.value)

const canMint = computed(() => {
  if (!deployInfo.value || !walletStore.isConnected) return false
  if (mintAmount.value < 1 || mintAmount.value > deployInfo.value.limitPerMint) return false
  if (isInsufficient.value) return false
  return true
})

const mintBtnText = computed(() => {
  if (!walletStore.isConnected) return t('inscriptionMint.btn_no_wallet')
  if (!deployInfo.value) return t('inscriptionMint.btn_select_ticker')
  if (deployInfo.value.minted >= deployInfo.value.maxSupply) return t('inscriptionMint.btn_minted_out')
  if (isInsufficient.value) return t('inscriptionMint.btn_insufficient')
  if (minting.value) return t('inscriptionMint.btn_minting')
  return t('inscriptionMint.btn_start', { n: batchCount.value })
})

let searchTimer: ReturnType<typeof setTimeout> | null = null
function onTickerInput() {
  if (searchTimer) clearTimeout(searchTimer)
  if (!tickerInput.value.trim()) {
    deployInfo.value = null
    return
  }
  searching.value = true
  searchTimer = setTimeout(() => searchDeploy(tickerInput.value.trim()), 250)
}

function clearTicker() {
  tickerInput.value = ''
  deployInfo.value = null
}

// 颜色映射 (与 BtcWalletPage 一致)
const TICKER_COLORS: Record<string, string> = {
  PIZZA: 'linear-gradient(135deg,#fa709a,#fee140)',
  SATS:  'linear-gradient(135deg,#a18cd1,#fbc2eb)',
  RATS:  'linear-gradient(135deg,#ee9ca7,#ffdde1)',
  DEMO:  'linear-gradient(135deg,#22c1c3,#fdbb2d)',
  ORDI:  'linear-gradient(135deg,#ff6e7f,#bfe9ff)',
}
function tickerColorOf(t: string) {
  return TICKER_COLORS[t.toUpperCase()] ?? 'linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%)'
}

async function searchDeploy(ticker: string) {
  const upper = ticker.toUpperCase()
  // 数据源链路 (按优先级):
  //   1. 主数据源 /brc20/deploy/<ticker>   (本地最权威, 但 cursor 还在追块, 大概率 404)
  //   2. 备用数据源 /tokens/<ticker>       (本地全量镜像 10027+ token)
  //   3. 兜底 mock (上面 2 个都失败时, 保证 UI 不空白)
  if (isIndexerEnabled()) {
    try {
      const info = await api.brc20Deploy(upper)
      deployInfo.value = {
        ticker: info.ticker,
        color: tickerColorOf(info.ticker),
        minted: parseFloat(info.minted) || 0,
        maxSupply: parseFloat(info.max_supply) || 0,
        limitPerMint: parseFloat(info.limit_per_mint) || 1000,
        holders: info.holders || 0,
      }
      if (deployInfo.value) {
        mintAmount.value = Math.min(1000, deployInfo.value.limitPerMint)
      }
      searching.value = false
      return
    } catch {
      // 索引器不可用或 ticker 不存在, 继续走备用数据源
    }
  }
  // 第二层: 备用数据源 — 由 services/selfIndexerApi 提供 (本 demo 默认禁用, 不连索引器)
  try {
    const si = await import('../services/selfIndexerApi')
    if (si.isSelfIndexerEnabled()) {
      const tk = await si.getIndexerToken(upper, 'okx')
      if (tk) {
        const minted = parseFloat(tk.confirmed_minted ?? tk.total_minted ?? '0') || 0
        const maxSupply = parseFloat(tk.max_supply ?? '0') || 0
        const limit = parseFloat(tk.limit_per_mint ?? '1000') || 1000
        deployInfo.value = {
          ticker: tk.ticker,
          color: tickerColorOf(tk.ticker),
          minted,
          maxSupply,
          limitPerMint: limit,
          holders: tk.holders ?? 0,
        }
        mintAmount.value = Math.min(1000, limit)
        searching.value = false
        return
      }
    }
  } catch {
    // 备用数据源也失败, 继续走 mock
  }
  // 两层索引器都拉不到 → ticker 不存在或所有数据源都断开. 不再生成假数据误导,
  // UI 显空 + 提示用户. 用户能看到准确状态而非伪数据.
  deployInfo.value = null
  searching.value = false
}

async function loadHotDeploys() {
  // 优先主数据源; 失败/空时 fallback 备用数据源 (按 holders 倒序取 top 4)
  if (isIndexerEnabled()) {
    try {
      const resp = await api.brc20DeployList({ sort: 'progress', limit: 4 })
      if (resp?.items?.length) {
        hotTickers.value = resp.items.map(d => {
          const minted = parseFloat(d.minted) || 0
          const max = parseFloat(d.max_supply) || 1
          const pct = Math.round((minted / max) * 100)
          return {
            ticker: d.ticker,
            minted: formatBigNum(minted),
            total: formatBigNum(max),
            progress: Math.min(pct, 100),
            holders: d.holders.toLocaleString(),
          }
        })
        return
      }
    } catch { /* 静默, 继续 fallback */ }
  }
  try {
    const si = await import('../services/selfIndexerApi')
    if (si.isSelfIndexerEnabled()) {
      const tokens = await si.getIndexerTokens({
        marketplace: 'okx',
        kind: 'brc20',
        sortBy: 'holders',
        order: 'desc',
        limit: 4,
      })
      if (tokens.length > 0) {
        hotTickers.value = tokens.map(tk => {
          const minted = parseFloat(tk.confirmed_minted ?? tk.total_minted ?? '0') || 0
          const max = parseFloat(tk.max_supply ?? '0') || 1
          const pct = Math.round((minted / max) * 100)
          return {
            ticker: tk.ticker,
            minted: formatBigNum(minted),
            total: formatBigNum(max),
            progress: Math.min(pct, 100),
            holders: (tk.holders ?? 0).toLocaleString(),
          }
        })
      }
    }
  } catch { /* 静默, 默认 hotTickers ref 仍是占位 4 条 */ }
}

function formatBigNum(n: number): string {
  if (n >= 1e12) return (n / 1e12).toFixed(0) + 'T'
  if (n >= 1e9) return (n / 1e9).toFixed(0) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(0) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(0) + 'K'
  return n.toString()
}

function selectHot(ticker: string) {
  haptic.tap()
  tickerInput.value = ticker
  searchDeploy(ticker)
}

const mintSuccess = ref(false)
const mintTxids = ref<string[]>([])
const { addPendingTx } = usePendingTxs()

// 索引器 base (与 backend api 同源, /brc20/* 在根路径暴露所以剔除 BasePath)
const INDEXER_BASE = (import.meta.env.VITE_INDEXER_BASE as string)
  ?? ((import.meta.env.VITE_API_BASE as string) ?? '').replace(/\/$/, '').replace(/\/api\/v\d+$/, '')

// : 防双击 mutex (铸造 batch * 2 tx, 连点重复扣费)
const mintGuard = useSubmitGuard()

async function executeMint() {
  if (!canMint.value || !deployInfo.value) return
  if (!mintGuard.acquire()) return
  haptic.tap()
  minting.value = true
  mintTxids.value = []
  try {
    const ticker = deployInfo.value.ticker
    const amount = mintAmount.value.toString()
    const rate = feeLevels.find(f => f.id === feeLevel.value)?.satsPerVB ?? 12

    // 真实路径: 索引器可用 + 钱包已解锁 → 真实 BTC 主网铸造
    if (isIndexerEnabled() && INDEXER_BASE && walletStore.isConnected) {
      for (let i = 0; i < batchCount.value; i++) {
        try {
          // 传入用户级稀有 sat 保护 outpoints (批量 mint 循环内重读以防中途修改)
          const excludeOutpoints = Array.from(protectedOutpointSet())
          const result = await localWallet.inscribeBrc20Mint({
            ticker, amount, feeRate: rate,
            excludeOutpoints,
          })
          mintTxids.value.push(result.revealTxid || result.commitTxid)
          addPendingTx({
            txid: result.commitTxid,
            type: 'mint',
            ticker,
            amount: mintAmount.value,
          })
          if (result.revealTxid) {
            addPendingTx({
              txid: result.revealTxid,
              type: 'mint',
              ticker,
              amount: mintAmount.value,
            })
          }
        } catch (e: any) {
          console.error('mint #' + (i + 1) + ' 失败:', e)
          toast.error(`第 ${i + 1} 笔铸造失败: ${e?.message ?? e}`)
          break
        }
      }
      if (mintTxids.value.length === 0) return
      mintSuccess.value = true
      return
    }

    // 后端不可用 → 不再生成假 txid 误导用户. 直接报错让用户知道铭刻服务掉线.
    toast.error('铭刻服务不可用 (后端未启动或不可达), 请稍后重试')
    return
  } catch (e: any) {
    toast.error('铸造失败: ' + (e?.message || '未知错误'))
  } finally {
    minting.value = false
    mintGuard.release()
  }
}

function shortHash(h: string) {
  return h.length > 16 ? h.slice(0, 8) + '...' + h.slice(-6) : h
}

function openTxOnMempool(txid: string) {
  //  / v16 修 84: 用 util 按 walletStore.network 拼
  window.open(txExplorerUrl(txid, walletStore.network), '_blank')
}

function dismissMintSuccess() {
  mintSuccess.value = false
  mintTxids.value = []
}

function goBack() { safeBack(router, route.name as string) }

onMounted(() => {
  const q = String(route.query.ticker ?? '')
  if (q) {
    tickerInput.value = q
    searchDeploy(q)
  }
  loadHotDeploys()
})
</script>

<style scoped>
.mint-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding-top: env(safe-area-inset-top, 0px);
  padding-bottom: 92px;
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif;
}

.mint-top {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 16px; position: sticky; top: 0;
  background: var(--bg, #0d0d0f); z-index: 10;
}
.mint-back, .mint-help {
  width: 34px; height: 34px; border: none;
  background: rgba(255,255,255,.08); border-radius: 50%;
  font-size: 16px; font-weight: 900; color: var(--text, #fff);
  cursor: pointer; display: flex; align-items: center; justify-content: center;
}
.mint-title { font-size: 17px; font-weight: 800; margin: 0; }

.mint-protos {
  display: flex; gap: 8px; padding: 4px 16px 12px;
}
.mint-proto {
  padding: 7px 14px; border-radius: 20px;
  font-size: 12px; font-weight: 700;
  background: rgba(255,255,255,.06); color: var(--sub, #707A8A);
  cursor: pointer; flex-shrink: 0;
}
.mint-proto.active {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
}

.mint-search-row { padding: 0 16px 12px; }
.mint-search-wrap {
  display: flex; align-items: center; gap: 8px;
  height: 44px; padding: 0 12px;
  background: rgba(255,255,255,.05);
  border: 1px solid rgba(255,255,255,.1);
  border-radius: 12px;
  color: var(--sub);
}
.mint-search {
  flex: 1; border: none; background: transparent; outline: none;
  font-size: 14px; color: var(--text);
}
.mint-search::placeholder { color: var(--sub); }
.mint-clear { cursor: pointer; padding: 0 4px; font-size: 12px; }

/* 部署信息 */
.mint-deploy {
  margin: 0 16px 16px;
  padding: 14px;
  background: rgba(255,255,255,.04);
  border: 1px solid rgba(255,255,255,.08);
  border-radius: 14px;
}
.md-row { display: flex; align-items: center; gap: 12px; }
.md-icon {
  width: 40px; height: 40px; border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  font-size: 16px; font-weight: 900; color: #fff;
  flex-shrink: 0;
}
.md-info { flex: 1; min-width: 0; }
.md-name { font-size: 16px; font-weight: 800; }
.md-protocol { font-size: 11px; color: var(--sub, #707A8A); margin-top: 2px; }
.md-status {
  padding: 4px 10px; border-radius: 6px;
  font-size: 11px; font-weight: 700;
}
.md-status.active { background: rgba(25, 195, 125, .15); color: #19C37D; }
.md-status.sold-out { background: rgba(244,91,115,.15); color: #f45b73; }

.md-progress-row {
  display: flex; align-items: center; gap: 12px;
  margin-top: 12px;
}
.md-progress {
  flex: 1; height: 6px; border-radius: 3px;
  background: rgba(255,255,255,.08);
  overflow: hidden;
}
.md-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #f7931a, #F7931A);
  transition: width 0.4s ease;
}
.md-progress-text {
  font-size: 11px; font-weight: 700;
  color: #f7931a;
  font-family: 'SF Mono', Menlo, monospace;
  min-width: 50px; text-align: right;
}

.md-stats {
  display: grid; grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 12px;
}
.md-stat {
  padding: 8px;
  background: rgba(255,255,255,.03);
  border-radius: 8px;
  text-align: center;
}
.md-stat-label { font-size: 10px; color: var(--sub, #707A8A); }
.md-stat-val {
  font-size: 12px; font-weight: 700;
  font-family: 'SF Mono', Menlo, monospace;
  margin-top: 2px;
}

/* 未找到 */
.mint-not-found {
  margin: 0 16px;
  padding: 28px 16px;
  text-align: center;
  background: rgba(255,255,255,.03);
  border-radius: 14px;
}
.mnf-ico { font-size: 36px; margin-bottom: 8px; }
.mnf-text { font-size: 14px; font-weight: 700; }
.mnf-sub { font-size: 12px; color: var(--sub); margin-top: 4px; }

/* 热门 */
.mint-hot { padding: 0 16px 16px; }
.mh-title { font-size: 13px; font-weight: 700; padding: 4px 0 8px; }
.mh-grid {
  display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px;
}
.mh-card {
  padding: 12px;
  background: rgba(255,255,255,.04);
  border: 1px solid rgba(255,255,255,.06);
  border-radius: 12px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.mh-card:active { border-color: #f7931a; }
.mh-row { display: flex; align-items: center; justify-content: space-between; }
.mh-name { font-size: 14px; font-weight: 800; }
.mh-progress {
  font-size: 11px; font-weight: 700; color: #f7931a;
  font-family: 'SF Mono', Menlo, monospace;
}
.mh-bar {
  margin: 8px 0 6px;
  height: 4px; border-radius: 2px;
  background: rgba(255,255,255,.08);
  overflow: hidden;
}
.mh-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #f7931a, #F7931A);
}
.mh-stats {
  display: flex; justify-content: space-between;
  font-size: 10px; color: var(--sub, #707A8A);
  font-family: 'SF Mono', Menlo, monospace;
}
.mh-rate { color: var(--sub); }

/* 表单 */
.mint-form { padding: 0 16px; }
.mf-section { margin-bottom: 16px; }
.mf-label { font-size: 12px; font-weight: 700; margin-bottom: 8px; color: var(--text); }
.mf-input-row { display: flex; gap: 8px; }
.mf-input {
  flex: 1; height: 44px; padding: 0 14px;
  font-size: 16px; font-weight: 700;
  font-family: 'SF Mono', Menlo, monospace;
  background: rgba(255,255,255,.05);
  border: 1px solid rgba(255,255,255,.1);
  border-radius: 10px;
  color: var(--text); outline: none;
}
.mf-input:focus { border-color: #f7931a; }
.mf-max {
  padding: 0 14px; height: 44px; border: none;
  background: rgba(247,147,26,.15); color: #f7931a;
  font-size: 12px; font-weight: 800;
  border-radius: 10px; cursor: pointer;
}
.mf-hint { font-size: 11px; color: var(--sub); margin-top: 4px; }

.mf-batch-row { display: flex; gap: 6px; }
.mf-batch {
  flex: 1; padding: 9px 0; border: 1px solid rgba(255,255,255,.1);
  background: transparent; color: var(--sub);
  border-radius: 8px; cursor: pointer;
  font-size: 12px; font-weight: 700;
}
.mf-batch.active {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; border-color: transparent;
}

.mf-fee-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.mf-fee {
  padding: 10px;
  background: transparent;
  border: 1px solid rgba(255,255,255,.1);
  border-radius: 10px;
  cursor: pointer;
  text-align: left;
  color: var(--text);
}
.mf-fee.active { border-color: #f7931a; background: rgba(247,147,26,0.08); }
.mf-fee-name { font-size: 12px; font-weight: 800; margin-bottom: 4px; }
.mf-fee-rate {
  font-size: 11px; font-weight: 700; color: #f7931a;
  font-family: 'SF Mono', Menlo, monospace;
}
.mf-fee-eta { font-size: 10px; color: var(--sub); margin-top: 2px; }

/* 摘要 */
.mint-summary {
  padding: 12px;
  background: rgba(255,255,255,.04);
  border-radius: 12px;
  margin: 16px 0;
}
.ms-row {
  display: flex; justify-content: space-between;
  font-size: 13px;
  padding: 4px 0;
}
.ms-row.ms-dim { color: var(--sub); font-size: 11px; }
.ms-row.ms-balance { padding-top: 8px; border-top: 1px solid rgba(255,255,255,.06); margin-top: 4px; }
.ms-row.ms-balance.insufficient { color: #f45b73; font-weight: 700; }
.ms-val {
  font-weight: 800;
  font-family: 'SF Mono', Menlo, monospace;
  color: #f7931a;
}

.mint-btn {
  width: 100%;
  padding: 14px; border: none;
  border-radius: 12px;
  font-size: 15px; font-weight: 800;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  gap: 8px;
}
.mint-btn.disabled { opacity: 0.4; cursor: not-allowed; }
.mint-btn.loading { opacity: 0.85; }
.mint-spinner {
  width: 14px; height: 14px;
  border: 2px solid rgba(255,255,255,.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* 帮助 */
.mint-help-overlay {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.6);
  z-index: 100;
  display: flex; align-items: flex-end;
}
.mh-sheet {
  width: 100%;
  max-height: 70vh;
  background: var(--card, #18181b);
  border-radius: 18px 18px 0 0;
  padding: 20px 16px calc(20px + env(safe-area-inset-bottom, 0));
  overflow-y: auto;
}
.mh-sheet h3 { margin: 0 0 12px; font-size: 16px; }
.mh-sheet p { font-size: 13px; line-height: 1.6; color: var(--sub); margin: 8px 0; }
.mh-sheet ul { padding-left: 20px; font-size: 13px; line-height: 1.8; color: var(--sub); }
.mh-sheet ul li b { color: var(--text); }
.mh-warn { padding: 8px 10px; background: rgba(244,91,115,.1); border-radius: 6px; color: #f45b73 !important; font-size: 12px !important; }

.ms-success-ico {
  display: flex; justify-content: center;
  margin-bottom: 12px;
}
.ms-success-h {
  margin: 0 0 8px;
  text-align: center;
  font-size: 17px; font-weight: 800;
}
.ms-success-p {
  font-size: 13px; line-height: 1.5;
  color: var(--sub) !important;
  margin: 0 0 14px;
}
.ms-tx-list {
  display: flex; flex-direction: column; gap: 6px;
  margin-bottom: 14px;
  max-height: 240px; overflow-y: auto;
}
.ms-tx-item {
  display: flex; align-items: center; gap: 10px;
  padding: 8px 12px;
  background: rgba(255,255,255,.04);
  border-radius: 8px;
  font-size: 12px;
}
.ms-tx-idx {
  font-weight: 800; color: #f7931a;
  min-width: 30px;
}
.ms-tx-hash {
  flex: 1;
  font-family: 'SF Mono', Menlo, monospace;
  color: var(--sub);
}
.ms-tx-btn {
  padding: 4px 10px;
  background: rgba(247,147,26,.12);
  border: 1px solid rgba(247,147,26,.3);
  border-radius: 6px;
  font-size: 11px; font-weight: 700;
  color: #f7931a; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.ms-tx-btn:active { opacity: 0.7; }
.mh-close {
  width: 100%; padding: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; border: none; border-radius: 10px;
  font-size: 14px; font-weight: 700;
  margin-top: 12px; cursor: pointer;
}

.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
