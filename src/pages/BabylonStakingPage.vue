<!--
  BabylonStakingPage.vue — Babylon BTC 原生质押入口

  通用 钱包内 "Earn / Babylon" 入口. 调 Babylon 公开 API, 不依赖交易所.

  v1 能力 (本会话):
    - 显示 Babylon 全局 stats (TVL / stakers / delegations)
    - 显示 Top 10 Finality Provider (按 TVL 排)
    - 显示用户当前 delegations (按用户 BTC pubkey 查)
    - 引导用户去官方 dapp 实际质押 (PSBT 构造复杂, v2 再做)

  路由: /staking/babylon

  P0 (BTC 收益热点) 完成 v1.
-->
<template>
  <div class="bb-page">
    <header class="bb-top">
      <button class="bb-back" @click="goBack">‹</button>
      <h1 class="bb-title">Babylon BTC 质押</h1>
      <a class="bb-external" href="https://babylonlabs.io" target="_blank" :title="t('inscription.official_site')">↗</a>
    </header>

    <!-- Hero -->
    <div class="bb-hero">
      <div class="bb-hero-emoji">🟢</div>
      <div class="bb-hero-text">
        <div class="bb-hero-title">{{ t('staking.babylon.title') }}</div>
        <div class="bb-hero-sub">用 BTC 给 PoS 链提供安全, 拿质押收益. 不离开主链.</div>
      </div>
    </div>

    <!-- 全局 Stats -->
    <div class="bb-card stats-card">
      <div class="bb-card-header">
        <span>全网统计</span>
        <button class="bb-refresh" @click="loadAll" :disabled="loading">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
        </button>
      </div>
      <div v-if="loading && !stats" class="bb-loading">
        <div class="bb-spinner"></div>
        加载 Babylon 数据...
      </div>
      <ErrorBanner
        v-else-if="errMsg"
        severity="error"
        :title="t('common.load_failed')"
        :message="errMsg"
        retry-label="重试"
        @retry="loadAll"
      />
      <div v-else-if="stats" class="bb-stats-grid">
        <div class="bb-stat">
          <div class="bb-stat-label">活跃 TVL</div>
          <div class="bb-stat-value primary">{{ formatBtc(stats.active_tvl) }}</div>
        </div>
        <div class="bb-stat">
          <div class="bb-stat-label">总 TVL</div>
          <div class="bb-stat-value">{{ formatBtc(stats.total_tvl) }}</div>
        </div>
        <div class="bb-stat">
          <div class="bb-stat-label">活跃 stakers</div>
          <div class="bb-stat-value">{{ stats.active_stakers?.toLocaleString() ?? '—' }}</div>
        </div>
        <div class="bb-stat">
          <div class="bb-stat-label">活跃 delegations</div>
          <div class="bb-stat-value">{{ stats.active_delegations?.toLocaleString() ?? '—' }}</div>
        </div>
      </div>
    </div>

    <!-- 用户 delegations (如果钱包已连接) -->
    <div v-if="walletStore.isConnected && walletStore.account?.publicKey" class="bb-card">
      <div class="bb-card-header">
        <span>{{ t('order.my_staking') }}</span>
        <span v-if="myDelegations.length > 0" class="bb-count">{{ myDelegations.length }}</span>
      </div>
      <div v-if="loadingMy" class="bb-loading-mini">加载...</div>
      <div v-else-if="myDelegations.length === 0" class="bb-empty">
        当前钱包暂无 Babylon delegations
      </div>
      <div v-else class="bb-delegations">
        <div
          v-for="d in myDelegations"
          :key="d.staking_tx_hash_hex"
          class="bb-deleg"
        >
          <div class="bb-deleg-row">
            <span class="bb-deleg-amt">{{ formatBtc(d.staking_value) }}</span>
            <span class="bb-deleg-state" :class="d.state">{{ stateLabel(d.state) }}</span>
          </div>
          <div class="bb-deleg-meta">
            <span>FP: {{ shortHash(d.finality_provider_pk_hex) }}</span>
            <a :href="txExplorerUrl(d.staking_tx_hash_hex, walletStore.network)" target="_blank" class="bb-deleg-link">tx ↗</a>
          </div>
        </div>
      </div>
    </div>

    <!-- Finality Providers Top 10 -->
    <div class="bb-card">
      <div class="bb-card-header">
        <span>Top 10 Finality Provider</span>
        <span class="bb-count">{{ finalityProviders.length }}</span>
      </div>
      <div v-if="loading && finalityProviders.length === 0" class="bb-loading-mini">加载...</div>
      <div v-else-if="finalityProviders.length === 0" class="bb-empty">{{ t('common.empty') }}</div>
      <div v-else class="bb-fp-list">
        <div
          v-for="(fp, i) in finalityProviders"
          :key="fp.btc_pk"
          class="bb-fp"
          :class="{ slashed: fp.slashed }"
        >
          <div class="bb-fp-rank">#{{ i + 1 }}</div>
          <div class="bb-fp-info">
            <div class="bb-fp-name">
              {{ fp.description?.moniker ?? shortHash(fp.btc_pk) }}
              <span v-if="fp.slashed" class="bb-fp-slashed">SLASHED</span>
            </div>
            <div class="bb-fp-meta">
              {{ fp.active_delegations?.toLocaleString() ?? 0 }} delegations
              · 佣金 {{ ((fp.commission ?? 0) * 100).toFixed(1) }}%
            </div>
          </div>
          <div class="bb-fp-tvl">{{ formatBtc(fp.active_tvl ?? 0) }}</div>
        </div>
      </div>
    </div>

    <!-- Stake CTA -->
    <a class="bb-stake-cta" href="https://dextaking.babylonlabs.io" target="_blank">
      🟢 去 Babylon 官方质押 ↗
      <span class="bb-stake-cta-sub">(钱包内直签 v2 即将上线)</span>
    </a>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '../utils/explorerUrl'
import ErrorBanner from '@/components/ErrorBanner.vue'
import {

  getStats,
  getFinalityProviders,
  getUserDelegations,
  formatBtc,
  type BabylonStats,
  type FinalityProvider,
  type BabylonDelegation,
} from '../services/babylonApi'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()
const walletStore = useWalletStore()

const stats = ref<BabylonStats | null>(null)
const finalityProviders = ref<FinalityProvider[]>([])
const myDelegations = ref<BabylonDelegation[]>([])
const loading = ref(false)
const loadingMy = ref(false)
const errMsg = ref('')

let abortCtrl: AbortController | null = null

async function loadAll() {
  abortCtrl?.abort()
  abortCtrl = new AbortController()
  const signal = abortCtrl.signal

  loading.value = true
  errMsg.value = ''
  try {
    const [s, fps] = await Promise.all([
      getStats({ signal }),
      getFinalityProviders({ limit: 10, signal }),
    ])
    stats.value = s
    // 按 active_tvl 降序
    finalityProviders.value = fps
      .slice()
      .sort((a, b) => (b.active_tvl ?? 0) - (a.active_tvl ?? 0))
      .slice(0, 10)
  } catch (e: any) {
    if (e.name !== 'AbortError') {
      errMsg.value = e.message ?? String(e)
    }
  } finally {
    loading.value = false
  }

  // 用户 delegations 单独加载 (失败不影响主面板)
  if (walletStore.account?.publicKey) {
    loadMyDelegations(walletStore.account.publicKey, signal)
  }
}

async function loadMyDelegations(pubkey: string, signal: AbortSignal) {
  loadingMy.value = true
  try {
    // Babylon 用 x-only pubkey (32 bytes, 64 hex). compressed pubkey 去掉 prefix byte.
    const xOnly = pubkey.length === 66 ? pubkey.slice(2) : pubkey
    myDelegations.value = await getUserDelegations(xOnly, { signal })
  } catch (e) {
    // 静默失败 (用户无 delegation 或 API 暂不可用)
    console.warn('[babylon] loadMyDelegations:', e)
  } finally {
    loadingMy.value = false
  }
}

function stateLabel(state: BabylonDelegation['state']): string {
  switch (state) {
    case 'pending': return '待激活'
    case 'active': return '活跃'
    case 'unbonding': return '解锁中'
    case 'unbonded': return '已解锁'
    case 'withdrawn': return '已提现'
    case 'slashed': return '已罚没'
    default: return state
  }
}

function shortHash(h: string): string {
  if (!h) return ''
  return h.length <= 12 ? h : h.slice(0, 6) + '…' + h.slice(-6)
}

function goBack() {
  safeBack(router, 'babylon-staking')
}

onMounted(loadAll)
onBeforeUnmount(() => abortCtrl?.abort())
</script>

<style scoped>
.bb-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.bb-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.bb-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.bb-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.bb-external {
  width: 32px; height: 32px;
  display: flex; align-items: center; justify-content: center;
  border: 1px solid var(--line);
  border-radius: 8px;
  color: var(--orange, #f7931a);
  text-decoration: none;
}

.bb-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.15), rgba(247, 147, 26, 0.05));
  border: 1px solid rgba(25, 195, 125, 0.3);
  border-radius: 14px;
  padding: 16px;
  margin-bottom: 16px;
}
.bb-hero-emoji { font-size: 36px; }
.bb-hero-title { font-size: 15px; font-weight: 700; color: #19C37D; }
.bb-hero-sub { font-size: 12px; color: var(--sub); margin-top: 2px; }

.bb-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 12px;
}
.bb-card-header {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 12px;
  color: var(--sub);
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--line);
}
.bb-card-header span:first-child { font-weight: 600; }
.bb-count {
  background: var(--orange);
  color: #fff;
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 999px;
  font-weight: 700;
}
.bb-refresh {
  background: none; border: none;
  color: var(--sub); cursor: pointer;
  padding: 4px;
  display: flex; align-items: center;
}
.bb-refresh:hover { color: var(--orange); }
.bb-refresh:disabled { opacity: 0.5; }

.bb-loading {
  display: flex; flex-direction: column; align-items: center;
  padding: 40px 0;
  color: var(--sub);
  font-size: 12px;
}
.bb-spinner {
  width: 24px; height: 24px;
  border: 3px solid var(--line);
  border-top-color: #19C37D;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 10px;
}
@keyframes spin { to { transform: rotate(360deg); } }
.bb-loading-mini {
  text-align: center;
  padding: 16px 0;
  color: var(--sub);
  font-size: 12px;
}
.bb-error {
  font-size: 12px;
  color: #F45B73;
  background: rgba(244, 91, 115, 0.08);
  padding: 10px;
  border-radius: 8px;
  text-align: center;
}
.bb-empty {
  text-align: center;
  padding: 20px 0;
  color: var(--sub);
  font-size: 12px;
}

.stats-card { background: linear-gradient(180deg, rgba(25, 195, 125, 0.04), var(--card)); }

.bb-stats-grid {
  display: grid; grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.bb-stat {
  text-align: center;
  background: var(--bg);
  border-radius: 8px;
  padding: 10px;
}
.bb-stat-label { font-size: 11px; color: var(--sub); }
.bb-stat-value {
  font-size: 14px; font-weight: 700;
  margin-top: 4px;
  color: var(--text);
}
.bb-stat-value.primary { color: #19C37D; font-size: 16px; }

/* Delegations */
.bb-delegations { display: flex; flex-direction: column; gap: 8px; }
.bb-deleg {
  background: var(--bg);
  border-radius: 8px;
  padding: 10px 12px;
}
.bb-deleg-row {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 4px;
}
.bb-deleg-amt {
  font-weight: 700;
  font-size: 13px;
}
.bb-deleg-state {
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 999px;
  font-weight: 700;
  letter-spacing: 0.5px;
}
.bb-deleg-state.pending { background: rgba(255, 167, 38, 0.15); color: #F7931A; }
.bb-deleg-state.active { background: rgba(25, 195, 125, 0.15); color: #19C37D; }
.bb-deleg-state.unbonding { background: rgba(112, 122, 138, 0.15); color: #707A8A; } /* () 粉 #ff5b9b → 中性灰 (过渡状态, 不抢三色) */
.bb-deleg-state.unbonded, .bb-deleg-state.withdrawn { background: rgba(112, 122, 138, 0.15); color: var(--sub); }
.bb-deleg-state.slashed { background: rgba(244, 91, 115, 0.15); color: #F45B73; }
.bb-deleg-meta {
  display: flex; justify-content: space-between;
  font-size: 11px; color: var(--sub);
  font-family: monospace;
}
.bb-deleg-link {
  color: var(--orange);
  text-decoration: none;
}

/* Finality Providers */
.bb-fp-list { display: flex; flex-direction: column; gap: 6px; }
.bb-fp {
  display: flex; align-items: center; gap: 12px;
  background: var(--bg);
  border-radius: 8px;
  padding: 10px 12px;
}
.bb-fp.slashed { opacity: 0.5; }
.bb-fp-rank {
  width: 24px; flex-shrink: 0;
  font-size: 11px; font-weight: 700;
  color: var(--sub);
  font-family: monospace;
}
.bb-fp-info { flex: 1; min-width: 0; }
.bb-fp-name {
  font-size: 12px; font-weight: 600;
  display: flex; align-items: center; gap: 6px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.bb-fp-slashed {
  font-size: 9px;
  color: #F45B73;
  background: rgba(244, 91, 115, 0.15);
  padding: 1px 5px;
  border-radius: 3px;
  letter-spacing: 0.5px;
  flex-shrink: 0;
}
.bb-fp-meta {
  font-size: 10px;
  color: var(--sub);
  margin-top: 2px;
}
.bb-fp-tvl {
  font-size: 12px; font-weight: 700;
  color: #19C37D;
  flex-shrink: 0;
}

/* Stake CTA */
.bb-stake-cta {
  display: flex; flex-direction: column; align-items: center;
  margin-top: 16px;
  padding: 14px 20px;
  background: linear-gradient(135deg, #19C37D, #19C37D);
  color: #fff;
  border: none;
  border-radius: 12px;
  font-size: 14px; font-weight: 700;
  text-decoration: none;
}
.bb-stake-cta-sub {
  font-size: 10px;
  font-weight: 400;
  margin-top: 4px;
  opacity: 0.85;
}
</style>
