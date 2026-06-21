<!--
  MarketComparePage.vue — 多市场比价聚合 (P1 高频)

  通用 钱包的"多市场比价"能力. 我们覆盖 Magic Eden + UniSat + 交易所自营.
  用户输入 ticker / collection symbol → 同步显示三家市场的:
    - Floor 价
    - 24h 涨跌
    - 24h 交易量
    - 在售挂单数
    - 持有人数
    - 直接成交链接

  UI 高亮"最便宜的家", 显示套利空间百分比.

  路由: /market-compare?ticker=ORDI
-->
<template>
  <div class="mc-page">
    <header class="mc-top">
      <button class="mc-back" @click="goBack">‹</button>
      <h1 class="mc-title">{{ t('marketCmp.title') }}</h1>
      <button v-if="result && result.quotes.length > 0" class="mc-refresh" @click="loadQuotes" :title="t('common.refresh')">↻</button>
    </header>

    <!-- Hero -->
    <div class="mc-hero">
      <div class="mc-hero-emoji">📊</div>
      <div class="mc-hero-text">
        <div class="mc-hero-title">{{ t('marketCmp.hero_title') }}</div>
        <div class="mc-hero-sub">
          {{ t('marketCmp.hero_sub') }}
        </div>
      </div>
    </div>

    <!-- 输入 ticker -->
    <section class="mc-section">
      <label class="mc-label">Ticker / Collection Symbol</label>
      <div class="mc-input-row">
        <input
          v-model="identifier"
          type="text"
          class="mc-input"
          placeholder="ORDI / SATS / bitcoin-frogs"
          @keyup.enter="loadQuotes"
        />
        <button
          class="mc-btn"
          :disabled="!identifier.trim() || loading"
          @click="loadQuotes"
        >
          {{ loading ? t('marketCmp.btn_loading') : t('marketCmp.btn_compare') }}
        </button>
      </div>
      <div class="mc-quick">
        <span class="mc-quick-label">{{ t('marketCmp.quick_label') }}</span>
        <button
          v-for="tk in quickList"
          :key="tk"
          class="mc-quick-chip"
          @click="identifier = tk; loadQuotes()"
        >{{ tk }}</button>
      </div>
    </section>

    <!-- 结果 -->
    <section v-if="loading" class="mc-section">
      <div class="mc-loading">
        <div class="mc-spinner"></div>
        <div>{{ t('marketCmp.loading_text') }}</div>
      </div>
    </section>

    <!-- 错误 -->
    <section v-else-if="!loading && lastError" class="mc-section">
      <div class="mc-error">
        <div class="mc-error-icon">⚠️</div>
        <div class="mc-error-title">{{ t('marketCmp.err_title') }}</div>
        <div class="mc-error-msg mono">{{ lastError }}</div>
        <button class="mc-retry" @click="loadQuotes">{{ t('market.retry') }}</button>
      </div>
    </section>

    <section v-else-if="result && result.quotes.length === 0" class="mc-section">
      <EmptyState
        preset="search"
        :title="t('marketCmp.empty_title', { id: result.identifier })"
      >
        <template #desc>
          {{ t('marketCmp.empty_reasons') }}<br>
          · {{ t('marketCmp.empty_reason_1') }}<br>
          · {{ t('marketCmp.empty_reason_2') }}<br>
          · {{ t('marketCmp.empty_reason_3') }}
        </template>
        <template #extra-fields>
          <button class="mc-retry" @click="loadQuotes">{{ t('marketCmp.btn_retry') }}</button>
        </template>
      </EmptyState>
    </section>

    <section v-else-if="result && result.quotes.length > 0" class="mc-section">
      <!-- 套利空间提示 -->
      <div v-if="result.spreadPct > 1" class="mc-spread">
        <span class="mc-spread-icon">💰</span>
        <span>
          {{ t('marketCmp.spread_high_low') }} <b>{{ result.spreadSats.toLocaleString() }}</b> {{ t('marketCmp.spread_sats') }}
          (<b class="mc-spread-pct">{{ result.spreadPct.toFixed(1) }}%</b>)
          {{ t('marketCmp.spread_save', { pct: ((result.spreadSats / result.bestPrice!.floorPriceSats) * 100).toFixed(1) }) }}
        </span>
      </div>

      <!-- 跳到详细挂单页 (BIS 数据) -->
      <button
        class="mc-deep-btn"
        @click="$router.push(`/listings?ticker=${identifier}&type=brc20`)"
      >
        {{ t('marketCmp.deep_btn') }}
      </button>

      <!-- 各家报价卡片 -->
      <div class="mc-quotes">
        <div
          v-for="(q, idx) in result.quotes"
          :key="q.source"
          class="mc-quote-card"
          :class="{ best: idx === 0 }"
        >
          <div class="mc-quote-head">
            <div class="mc-quote-name">
              <span class="mc-quote-icon" :class="q.source">{{ sourceIcon(q.source) }}</span>
              {{ q.sourceName }}
              <span v-if="idx === 0" class="mc-best-tag">{{ t('marketCmp.best_tag') }}</span>
            </div>
            <a
              v-if="q.marketUrl"
              :href="q.marketUrl"
              :target="isExternalUrl(q.marketUrl) ? '_blank' : '_self'"
              rel="noopener"
              class="mc-quote-go"
            >{{ t('marketCmp.go_trade') }}</a>
          </div>

          <div class="mc-quote-stats">
            <div class="mc-stat">
              <div class="mc-stat-label">Floor</div>
              <div class="mc-stat-value mono">{{ q.floorPriceSats.toLocaleString() }}<small> sats</small></div>
            </div>
            <div v-if="q.change24h !== undefined" class="mc-stat">
              <div class="mc-stat-label">24h</div>
              <div
                class="mc-stat-value mono"
                :class="{ up: q.change24h > 0, down: q.change24h < 0 }"
              >
                {{ q.change24h > 0 ? '+' : '' }}{{ (q.change24h * 100).toFixed(2) }}%
              </div>
            </div>
            <div v-if="q.volume24hBtc" class="mc-stat">
              <div class="mc-stat-label">{{ t('marketCmp.stat_24h_vol') }}</div>
              <div class="mc-stat-value mono">{{ q.volume24hBtc }} BTC</div>
            </div>
            <div v-if="q.listings" class="mc-stat">
              <div class="mc-stat-label">{{ t('marketCmp.stat_listings') }}</div>
              <div class="mc-stat-value mono">{{ q.listings.toLocaleString() }}</div>
            </div>
            <div v-if="q.holders" class="mc-stat">
              <div class="mc-stat-label">{{ t('marketCmp.stat_holders') }}</div>
              <div class="mc-stat-value mono">{{ q.holders.toLocaleString() }}</div>
            </div>
          </div>

          <!-- 与最优的差价 -->
          <div v-if="idx > 0" class="mc-diff">
            {{ t('marketCmp.diff_more_expensive', { src: result!.bestPrice!.sourceName }) }}
            <b>{{ (q.floorPriceSats - result!.bestPrice!.floorPriceSats).toLocaleString() }}</b> sats
            (+{{ (((q.floorPriceSats - result!.bestPrice!.floorPriceSats) / result!.bestPrice!.floorPriceSats) * 100).toFixed(1) }}%)
          </div>
        </div>
      </div>
    </section>

    <!-- 说明 -->
    <section class="mc-section">
      <div class="mc-info">
        <div class="mc-info-title">{{ t('marketCmp.info_title') }}</div>
        <ul class="mc-info-list">
          <li><b>Magic Eden</b>: {{ t('marketCmp.info_me') }}</li>
          <li><b>UniSat</b>: {{ t('marketCmp.info_unisat') }}</li>
          <li><b>{{ t('marketCmp.info_dex_name') }}</b>: {{ t('marketCmp.info_dex') }}</li>
          <li>{{ t('marketCmp.info_arbitrage') }}</li>
          <li>{{ t('marketCmp.info_fees') }}</li>
        </ul>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { aggregateQuotes, type AggregateResult, type MarketSource } from '../services/marketAggregator'
import EmptyState from '@/components/EmptyState.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()

const identifier = ref(((route.query.ticker as string) ?? '').toUpperCase())
const loading = ref(false)
const result = ref<AggregateResult | null>(null)
const lastError = ref<string | null>(null)

const quickList = ['ORDI', 'SATS', 'RATS', 'PIZZA', 'NODEMONKES', 'BITCOIN-FROGS']

function sourceIcon(s: MarketSource): string {
  const map: Record<MarketSource, string> = {
    'magic-eden': 'M',
    'unisat': 'U',
    'dex-orderbook': 'B',
    'bis-aggregator': '✦',
    'okx': 'X',
    'ordswap': 'O',
    'ordinalswallet': 'W',
  }
  return map[s] ?? '?'
}

function isExternalUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://')
}

async function loadQuotes() {
  const id = identifier.value.trim()
  if (!id) return
  loading.value = true
  result.value = null
  lastError.value = null
  try {
    result.value = await aggregateQuotes(id)
  } catch (e: any) {
    const msg = e?.message ?? String(e ?? t('marketCmp.err_unknown'))
    lastError.value = msg
    const { toast } = await import('../stores/useToastStore')
    toast.error(t('marketCmp.toast_compare_failed', { msg: msg.slice(0, 60) }))
  } finally {
    loading.value = false
  }
}

function goBack() {
  safeBack(router, 'market-compare')
}

onMounted(() => {
  if (identifier.value) loadQuotes()
})
</script>

<style scoped>
.mc-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}

.mc-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.mc-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.mc-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.mc-refresh {
  background: none; border: 1px solid var(--line);
  color: var(--text);
  width: 32px; height: 32px;
  border-radius: 50%;
  cursor: pointer;
  font-size: 16px;
}

.mc-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(28, 28, 33, 0.5));
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.mc-hero-emoji { font-size: 36px; }
.mc-hero-title { font-size: 14px; font-weight: 700; }
.mc-hero-sub { font-size: 11px; color: var(--sub); margin-top: 4px; line-height: 1.5; }

.mc-section { margin-bottom: 16px; }
.mc-label {
  font-size: 11px;
  color: var(--sub);
  margin-bottom: 8px;
  display: block;
}
.mc-input-row { display: flex; gap: 8px; }
.mc-input {
  flex: 1;
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 12px 14px;
  font-size: 14px;
  font-family: 'SF Mono', monospace;
  outline: none;
}
.mc-input:focus { border-color: var(--orange); }
.mc-btn {
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 10px;
  padding: 0 18px;
  font-size: 13px; font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}
.mc-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.mc-quick { margin-top: 10px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.mc-quick-label { font-size: 10px; color: var(--sub); }
.mc-quick-chip {
  background: var(--card);
  border: 1px solid var(--line);
  color: var(--text);
  padding: 4px 10px;
  border-radius: 12px;
  font-size: 11px;
  font-family: 'SF Mono', monospace;
  cursor: pointer;
}
.mc-quick-chip:hover {
  border-color: var(--orange);
  color: var(--orange);
}

.mc-loading {
  text-align: center;
  padding: 40px 0;
  color: var(--sub);
  font-size: 12px;
}
.mc-spinner {
  display: inline-block;
  width: 32px; height: 32px;
  border: 3px solid var(--line);
  border-top-color: var(--orange);
  border-radius: 50%;
  animation: mc-spin 1s linear infinite;
  margin-bottom: 12px;
}
@keyframes mc-spin { to { transform: rotate(360deg); } }

.mc-empty {
  text-align: center;
  padding: 40px 20px;
}
.mc-empty-icon { font-size: 36px; margin-bottom: 10px; }
.mc-empty-title { font-size: 14px; font-weight: 700; margin-bottom: 8px; }
.mc-empty-sub { font-size: 11px; color: var(--sub); line-height: 1.7; margin-bottom: 16px; }

.mc-error { text-align: center; padding: 30px 20px; }
.mc-error-icon { font-size: 36px; margin-bottom: 10px; }
.mc-error-title { font-size: 14px; font-weight: 700; color: #ff5252; margin-bottom: 8px; }
.mc-error-msg {
  font-size: 11px; color: var(--sub);
  background: rgba(244, 91, 115, 0.08);
  border: 1px solid rgba(244, 91, 115, 0.20);
  border-radius: 6px;
  padding: 8px 12px;
  margin: 0 16px 16px;
  word-break: break-all;
  text-align: left;
}
.mc-retry {
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 8px 20px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.mc-retry:hover { filter: brightness(1.1); }

.mc-spread {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(255, 180, 70, 0.06));
  border: 1px solid rgba(247, 147, 26, 0.30);
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 14px;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 10px;
}
.mc-spread-icon { font-size: 22px; }
.mc-spread-pct { color: var(--orange); }

.mc-quotes { display: flex; flex-direction: column; gap: 12px; }
.mc-quote-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 14px;
  transition: border-color 0.2s;
}
.mc-quote-card.best {
  border-color: rgba(25, 195, 125, 0.5);
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.06), var(--card));
}

.mc-quote-head {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 10px;
}
.mc-quote-name {
  display: flex; align-items: center; gap: 8px;
  font-size: 14px; font-weight: 700;
}
.mc-quote-icon {
  width: 26px; height: 26px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  color: #fff;
  font-size: 12px;
  font-weight: 800;
}
.mc-quote-icon.magic-eden { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }
.mc-quote-icon.unisat { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }
.mc-quote-icon.dex-orderbook { background: linear-gradient(135deg, #19c37d, #19C37D); }
.mc-quote-icon.bis-aggregator { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }
.mc-quote-icon.okx { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }
.mc-quote-icon.ordswap { background: linear-gradient(135deg, #19C37D, #19C37D); }
.mc-quote-icon.ordinalswallet { background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); }

.mc-deep-btn {
  display: block;
  width: 100%;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(247, 147, 26, 0.04));
  border: 1px dashed rgba(247, 147, 26, 0.40);
  color: #F7931A;
  border-radius: 10px;
  padding: 12px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  margin-bottom: 14px;
  transition: all 0.2s;
}
.mc-deep-btn:hover {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.16), rgba(247, 147, 26, 0.06));
  border-style: solid;
}

.mc-best-tag {
  background: rgba(25, 195, 125, 0.12);
  color: #19C37D;
  font-size: 9px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 3px;
}

.mc-quote-go {
  color: var(--orange);
  text-decoration: none;
  font-size: 11px;
  font-weight: 700;
  border: 1px solid rgba(247, 147, 26, 0.30);
  background: rgba(247, 147, 26, 0.06);
  padding: 4px 10px;
  border-radius: 6px;
}

.mc-quote-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(76px, 1fr));
  gap: 10px;
  border-top: 1px dashed var(--line);
  padding-top: 10px;
}
.mc-stat-label { font-size: 9px; color: var(--sub); margin-bottom: 2px; text-transform: uppercase; }
.mc-stat-value { font-size: 12px; font-weight: 700; }
.mc-stat-value small { font-size: 9px; color: var(--sub); margin-left: 2px; font-weight: 500; }
.mc-stat-value.up { color: #19c37d; }
.mc-stat-value.down { color: #F45B73; }

.mc-diff {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--line);
  font-size: 10px;
  color: var(--sub);
}
.mc-diff b { color: var(--text); }

.mc-info {
  background: rgba(247, 147, 26, 0.05);
  border: 1px solid rgba(247, 147, 26, 0.18);
  border-radius: 8px;
  padding: 12px 14px;
}
.mc-info-title {
  font-size: 11px;
  font-weight: 700;
  color: #707A8A;
  margin-bottom: 8px;
}
.mc-info-list {
  font-size: 10px;
  color: var(--sub);
  line-height: 1.7;
  padding-left: 16px;
  margin: 0;
}

.mono { font-family: 'SF Mono', monospace; }
</style>
