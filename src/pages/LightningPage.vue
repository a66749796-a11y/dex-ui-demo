<!--
  LightningPage.vue — Lightning Network 入口

  通用 钱包 LN 模块. v1 能力:
    - 全网 stats (容量/节点/通道, mempool.space 公开 API)
    - Bolt11 invoice 解析 (粘贴 invoice → 显示金额 + 网络)
    - 引导用户用外部 LN 钱包付款 (Phoenix / Breez / WoS)
    - v2 路线占位: 钱包内直签 (走 Boltz submarine swap, BTC L1 → LN)

  路由: /lightning
-->
<template>
  <div class="ln-page">
    <header class="ln-top">
      <button class="ln-back" @click="goBack">‹</button>
      <h1 class="ln-title">Lightning ⚡</h1>
      <a class="ln-external" href="https://mempool.space/lightning" target="_blank" title="网络浏览器">↗</a>
    </header>

    <!-- Hero -->
    <div class="ln-hero">
      <div class="ln-hero-emoji">⚡</div>
      <div class="ln-hero-text">
        <div class="ln-hero-title">Lightning Network</div>
        <div class="ln-hero-sub">BTC 主网二层 · 即时小额支付 · sub-cent fee</div>
      </div>
    </div>

    <!-- 全网 Stats -->
    <div class="ln-card stats-card">
      <div class="ln-card-header">
        <span>全网状态</span>
        <button class="ln-refresh" @click="loadStats" :disabled="loading">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
        </button>
      </div>
      <div v-if="loading && !stats" class="ln-loading">
        <div class="ln-spinner"></div>
        加载 LN 全网数据...
      </div>
      <ErrorBanner
        v-else-if="errMsg"
        severity="error"
        :title="t('common.load_failed')"
        :message="errMsg"
        retry-label="重试"
        @retry="loadStats"
      />
      <div v-else-if="stats" class="ln-stats-grid">
        <div class="ln-stat">
          <div class="ln-stat-label">网络容量</div>
          <div class="ln-stat-value primary">{{ formatLnCapacity(stats.total_capacity) }}</div>
        </div>
        <div class="ln-stat">
          <div class="ln-stat-label">节点</div>
          <div class="ln-stat-value">{{ formatLnCount(stats.node_count) }}</div>
        </div>
        <div class="ln-stat">
          <div class="ln-stat-label">通道</div>
          <div class="ln-stat-value">{{ formatLnCount(stats.channel_count) }}</div>
        </div>
        <div class="ln-stat">
          <div class="ln-stat-label">平均通道</div>
          <div class="ln-stat-value">{{ formatLnCapacity(stats.avg_capacity) }}</div>
        </div>
      </div>
    </div>

    <!-- Bolt11 解析 -->
    <div class="ln-card">
      <div class="ln-card-header">
        <span>Bolt11 invoice 解析</span>
      </div>
      <textarea
        v-model="invoiceInput"
        class="ln-invoice-input"
        placeholder="粘贴 lnbc1... 开头的 LN invoice"
        rows="3"
      ></textarea>
      <div v-if="parsed" class="ln-parsed">
        <div v-if="parsed.valid" class="ln-parsed-valid">
          <div class="ln-parsed-row">
            <span>{{ t('common.network') }}</span>
            <strong :class="parsed.network === 'mainnet' ? 'mainnet' : 'testnet'">
              {{ parsed.network === 'mainnet' ? 'BTC 主网' : parsed.network }}
            </strong>
          </div>
          <div class="ln-parsed-row">
            <span>{{ t('common.fiat_amount') }}</span>
            <strong v-if="parsed.amountSat !== null">{{ parsed.amountSat.toLocaleString() }} sats ({{ formatBtc(parsed.amountSat) }})</strong>
            <span v-else class="ln-any-amount">未指定 (any-amount)</span>
          </div>
        </div>
        <div v-else class="ln-parsed-invalid">⚠ {{ parsed.error }}</div>
      </div>
    </div>

    <!-- 钱包内直签提示 -->
    <div class="ln-card v2-card">
      <div class="ln-v2-icon">🚧</div>
      <div class="ln-v2-text">
        <div class="ln-v2-title">钱包内直签 LN 付款 — v2</div>
        <div class="ln-v2-sub">
          路线: 钱包广播 BTC L1 → Boltz submarine swap → 自动付 LN invoice<br/>
          (无需开通道, 即时支付)
        </div>
      </div>
    </div>

    <!-- 引导外部钱包 -->
    <div class="ln-external-wallets">
      <div class="ln-section-title">推荐 LN 钱包 (用于实际付款)</div>
      <div class="ln-wallet-grid">
        <a href="https://phoenix.acinq.co" target="_blank" class="ln-wallet">
          <div class="ln-wallet-emoji">🔥</div>
          <div class="ln-wallet-name">Phoenix</div>
          <div class="ln-wallet-sub">Acinq · 自托管</div>
        </a>
        <a href="https://breez.technology" target="_blank" class="ln-wallet">
          <div class="ln-wallet-emoji">🌬</div>
          <div class="ln-wallet-name">Breez</div>
          <div class="ln-wallet-sub">SDK · 嵌入式</div>
        </a>
        <a href="https://walletofsatoshi.com" target="_blank" class="ln-wallet">
          <div class="ln-wallet-emoji">😉</div>
          <div class="ln-wallet-name">Wallet of Satoshi</div>
          <div class="ln-wallet-sub">托管 · 极简</div>
        </a>
        <a href="https://muun.com" target="_blank" class="ln-wallet">
          <div class="ln-wallet-emoji">🌒</div>
          <div class="ln-wallet-name">Muun</div>
          <div class="ln-wallet-sub">混合 L1/L2</div>
        </a>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import ErrorBanner from '@/components/ErrorBanner.vue'
import {

  getLightningStats,
  parseBolt11,
  formatLnCapacity,
  formatLnCount,
  type LightningStats,
} from '../services/lightningApi'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()

const stats = ref<LightningStats | null>(null)
const loading = ref(false)
const errMsg = ref('')

let abortCtrl: AbortController | null = null

async function loadStats() {
  abortCtrl?.abort()
  abortCtrl = new AbortController()
  loading.value = true
  errMsg.value = ''
  try {
    stats.value = await getLightningStats({ signal: abortCtrl.signal })
  } catch (e: any) {
    if (e.name !== 'AbortError') errMsg.value = e.message ?? String(e)
  } finally {
    loading.value = false
  }
}

// === Bolt11 解析 ===
const invoiceInput = ref('')
const parsed = computed(() => {
  if (!invoiceInput.value.trim()) return null
  return parseBolt11(invoiceInput.value)
})

function formatBtc(sats: number): string {
  return `${(sats / 1e8).toFixed(8)} BTC`
}

function goBack() {
  safeBack(router, 'lightning')
}

onMounted(loadStats)
onBeforeUnmount(() => abortCtrl?.abort())
</script>

<style scoped>
.ln-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.ln-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.ln-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.ln-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.ln-external {
  width: 32px; height: 32px;
  display: flex; align-items: center; justify-content: center;
  border: 1px solid var(--line);
  border-radius: 8px;
  color: #F7931A;
  text-decoration: none;
}

.ln-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(252, 213, 53, 0.15), rgba(247, 147, 26, 0.05));
  border: 1px solid rgba(252, 213, 53, 0.3);
  border-radius: 14px;
  padding: 16px;
  margin-bottom: 16px;
}
.ln-hero-emoji { font-size: 36px; }
.ln-hero-title { font-size: 15px; font-weight: 700; color: #F7931A; }
.ln-hero-sub { font-size: 12px; color: var(--sub); margin-top: 2px; }

.ln-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 12px;
}
.ln-card-header {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 12px;
  color: var(--sub);
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--line);
  font-weight: 600;
}
.ln-refresh {
  background: none; border: none;
  color: var(--sub); cursor: pointer;
  padding: 4px;
  display: flex; align-items: center;
}
.ln-refresh:hover { color: #F7931A; }

.ln-loading {
  display: flex; flex-direction: column; align-items: center;
  padding: 30px 0;
  color: var(--sub);
  font-size: 12px;
}
.ln-spinner {
  width: 24px; height: 24px;
  border: 3px solid var(--line);
  border-top-color: #F7931A;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 8px;
}
@keyframes spin { to { transform: rotate(360deg); } }
.ln-error {
  font-size: 12px;
  color: #F45B73;
  background: rgba(244, 91, 115, 0.08);
  padding: 10px;
  border-radius: 8px;
  text-align: center;
}

.stats-card { background: linear-gradient(180deg, rgba(252, 213, 53, 0.04), var(--card)); }

.ln-stats-grid {
  display: grid; grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.ln-stat {
  text-align: center;
  background: var(--bg);
  border-radius: 8px;
  padding: 10px;
}
.ln-stat-label { font-size: 11px; color: var(--sub); }
.ln-stat-value {
  font-size: 14px; font-weight: 700;
  margin-top: 4px;
  color: var(--text);
}
.ln-stat-value.primary { color: #F7931A; font-size: 16px; }

/* Bolt11 解析 */
.ln-invoice-input {
  width: 100%;
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12px;
  font-family: 'SF Mono', monospace;
  resize: vertical;
  outline: none;
  word-break: break-all;
  box-sizing: border-box;
}
.ln-invoice-input:focus { border-color: #F7931A; }
.ln-parsed {
  margin-top: 12px;
  padding: 10px 12px;
  background: var(--bg);
  border-radius: 8px;
}
.ln-parsed-row {
  display: flex; justify-content: space-between;
  font-size: 12px;
  padding: 4px 0;
}
.ln-parsed-row span { color: var(--sub); }
.ln-parsed-row .mainnet { color: #19c37d; }
.ln-parsed-row .testnet { color: #F7931A; }
.ln-any-amount {
  color: var(--sub);
  font-style: italic;
}
.ln-parsed-invalid {
  color: #F45B73;
  font-size: 12px;
}

/* v2 占位 */
.v2-card {
  display: flex; gap: 12px;
  background: linear-gradient(135deg, rgba(255, 167, 38, 0.08), rgba(255, 167, 38, 0.02));
  border: 1px dashed rgba(255, 167, 38, 0.4);
}
.ln-v2-icon { font-size: 28px; flex-shrink: 0; }
.ln-v2-title { font-size: 13px; font-weight: 700; color: #F7931A; }
.ln-v2-sub {
  font-size: 11px;
  color: var(--sub);
  margin-top: 4px;
  line-height: 1.5;
}

/* 外部钱包 */
.ln-external-wallets { margin-top: 16px; }
.ln-section-title {
  font-size: 12px; font-weight: 600;
  color: var(--sub);
  margin-bottom: 8px;
  padding-left: 4px;
}
.ln-wallet-grid {
  display: grid; grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.ln-wallet {
  display: flex; flex-direction: column; align-items: center;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 14px 8px;
  text-decoration: none;
  color: var(--text);
  transition: transform 0.1s;
}
.ln-wallet:hover { transform: translateY(-2px); border-color: #F7931A; }
.ln-wallet-emoji { font-size: 28px; margin-bottom: 6px; }
.ln-wallet-name { font-size: 12px; font-weight: 700; }
.ln-wallet-sub {
  font-size: 10px;
  color: var(--sub);
  margin-top: 2px;
}
</style>
