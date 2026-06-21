<!--
  StampsMarketPage.vue — Stamps / SRC-20 协议中心 ()

  Stamps 市场展示,
  参考 Runes Hub / Ordinals NFT 的视觉骨架, 展示真实 stampchain.io 数据.

  结构:
    1. Hero (协议名 + slogan + 首个 Stamps 块高 779652)
    2. Stats banner (4 格 — 来自 StampChain API 占位)
    3. 🔥 最近 Stamps grid (真实数据, 来自 fetchRecentStamps)
    4. 🪙 热门 SRC-20 (真实数据, 来自 fetchRecentSrc20 聚合去重)
    5. 📋 钱包能力路线 chips
    6. 🌐 外部平台 (Stampchain / OpenStamp / Stampverse / OKX)
    7. 📖 协议简介 (折叠)

  路由: /stamps
-->
<template>
  <div class="st-page">
    <header class="st-top">
      <button class="st-back" @click="goBack">‹</button>
      <h1 class="st-title">Stamps / SRC-20</h1>
      <button class="st-refresh" :disabled="loading" @click="reload">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
      </button>
    </header>

    <!-- Hero -->
    <div class="st-hero">
      <div class="st-hero-left">
        <div class="st-hero-title">Bitcoin Stamps</div>
        <div class="st-hero-sub">{{ t('stampsMk.hero_sub') }}</div>
      </div>
      <div class="st-hero-badge">
        <div class="st-hero-badge-v">#779,652</div>
        <div class="st-hero-badge-k">{{ t('stampsMk.hero_badge_k') }}</div>
      </div>
    </div>

    <!-- Stats banner -->
    <div class="st-stats">
      <div class="st-stat">
        <div class="st-stat-v">{{ stats.totalStamps }}</div>
        <div class="st-stat-k">{{ t('stampsMk.stat_total') }}</div>
      </div>
      <div class="st-stat">
        <div class="st-stat-v">{{ stats.src20Count }}</div>
        <div class="st-stat-k">SRC-20 ticker</div>
      </div>
      <div class="st-stat">
        <div class="st-stat-v">{{ stats.last24h }}</div>
        <div class="st-stat-k">{{ t('stampsMk.stat_24h') }}</div>
      </div>
      <div class="st-stat">
        <div class="st-stat-v">{{ stats.hotTicker }}</div>
        <div class="st-stat-k">{{ t('stampsMk.stat_recent_ticker') }}</div>
      </div>
    </div>

    <!-- 加载 / 错误 -->
    <div v-if="loading" class="st-loading">
      <div class="st-spinner"></div>
      {{ t('stampsMk.loading_text') }}
    </div>
    <div v-else-if="errMsg" class="st-error">⚠ {{ errMsg }}</div>

    <template v-else>
      <!-- 最近 Stamps grid -->
      <section class="st-section">
        <div class="st-section-head">
          <span class="st-section-title">{{ t('stampsMk.section_recent') }}</span>
          <a class="st-section-more" href="https://stampchain.io" target="_blank" rel="noopener">
            {{ t('inscription.full_ranking') }}
          </a>
        </div>
        <div v-if="recentStamps.length === 0" class="st-empty">
          {{ t('common.empty') }}
        </div>
        <div v-else class="st-grid">
          <div
            v-for="s in recentStamps"
            :key="s.stamp"
            class="st-stamp-card"
            @click="openStamp(s)"
          >
            <div class="st-stamp-cover" :style="{ background: coverBg(s.stamp) }">
              <img
                v-if="s.isImage && s.contentUrl"
                :src="s.contentUrl"
                :alt="'stamp ' + s.stamp"
                loading="lazy"
                @error="onImgErr"
              />
              <span v-else class="st-stamp-num">#{{ s.stamp }}</span>
            </div>
            <div class="st-stamp-body">
              <div class="st-stamp-id">#{{ s.stamp }}</div>
              <div class="st-stamp-meta">
                <span class="st-stamp-ident" :style="{ color: identColor(s.ident) }">
                  {{ identIcon(s.ident) }} {{ s.ident }}
                </span>
                <span class="st-stamp-supply" v-if="s.supply">{{ formatSupply(s.supply) }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 热门 SRC-20 (去重后的 ticker) -->
      <section class="st-section">
        <div class="st-section-head">
          <span class="st-section-title">{{ t('stampsMk.section_top_src20') }}</span>
          <a class="st-section-more" href="https://stampchain.io/src20" target="_blank" rel="noopener">
            {{ t('inscription.full_ranking') }}
          </a>
        </div>
        <div v-if="topTickers.length === 0" class="st-empty">
          {{ t('common.empty') }}
        </div>
        <div v-else class="st-ticker-list">
          <div
            v-for="tk in topTickers"
            :key="tk.tick"
            class="st-ticker-row"
            @click="openTicker(tk.tick)"
          >
            <div class="st-ticker-icon" :style="{ background: coverBg(tk.tick.length) }">
              {{ tk.tick.charAt(0).toUpperCase() }}
            </div>
            <div class="st-ticker-body">
              <div class="st-ticker-name">{{ tk.tick.toUpperCase() }}</div>
              <div class="st-ticker-meta">
                <span class="st-op-badge" :class="'op-' + tk.lastOp.toLowerCase()">{{ tk.lastOp }}</span>
                <span class="st-ticker-count">{{ t('stampsMk.ticker_count', { n: tk.count }) }}</span>
              </div>
            </div>
            <span class="st-ticker-arrow">›</span>
          </div>
        </div>
      </section>
    </template>

    <!-- 钱包能力路线 -->
    <section class="st-section">
      <div class="st-section-head">
        <span class="st-section-title">{{ t('stampsMk.section_caps') }}</span>
      </div>
      <div class="st-caps">
        <div class="st-cap">
          <div class="st-cap-icon">🎟</div>
          <div class="st-cap-body">
            <div class="st-cap-name">{{ t('stampsMk.cap_browse_name') }}</div>
            <div class="st-cap-desc">{{ t('stampsMk.cap_browse_desc') }}</div>
          </div>
          <span class="st-cap-status live">LIVE</span>
        </div>
        <div class="st-cap">
          <div class="st-cap-icon">🪙</div>
          <div class="st-cap-body">
            <div class="st-cap-name">{{ t('stampsMk.cap_src20_name') }}</div>
            <div class="st-cap-desc">{{ t('stampsMk.cap_src20_desc') }}</div>
          </div>
          <span class="st-cap-status live">LIVE</span>
        </div>
        <div class="st-cap">
          <div class="st-cap-icon">💱</div>
          <div class="st-cap-body">
            <div class="st-cap-name">{{ t('stampsMk.cap_trade_name') }}</div>
            <div class="st-cap-desc">{{ t('stampsMk.cap_trade_desc') }}</div>
          </div>
          <span class="st-cap-status dev"></span>
        </div>
        <div class="st-cap">
          <div class="st-cap-icon">⛏</div>
          <div class="st-cap-body">
            <div class="st-cap-name">{{ t('stampsMk.cap_mint_name') }}</div>
            <div class="st-cap-desc">{{ t('stampsMk.cap_mint_desc') }}</div>
          </div>
          <span class="st-cap-status soon"></span>
        </div>
      </div>
    </section>

    <!-- 外部平台 -->
    <section class="st-section">
      <div class="st-section-head">
        <span class="st-section-title">{{ t('stampsMk.section_partners') }}</span>
      </div>
      <div class="st-partners">
        <a
          v-for="p in partners"
          :key="p.id"
          class="st-partner"
          :href="p.url"
          target="_blank"
          rel="noopener"
        >
          <div class="st-partner-logo" :style="{ background: p.bg }">
            <span class="st-partner-logo-text">{{ p.logo }}</span>
          </div>
          <div class="st-partner-body">
            <div class="st-partner-name">{{ p.name }}</div>
            <div class="st-partner-desc">{{ p.desc }}</div>
          </div>
          <span class="st-partner-arrow">↗</span>
        </a>
      </div>
    </section>

    <!-- 协议简介 (折叠) -->
    <section class="st-section">
      <div class="st-section-head clickable" @click="showIntro = !showIntro">
        <span class="st-section-title">{{ t('stampsMk.section_intro') }}</span>
        <span class="st-toggle">{{ showIntro ? t('stampsMk.toggle_collapse') : t('stampsMk.toggle_expand') }}</span>
      </div>
      <div v-if="showIntro" class="st-intro">
        <p>
          <b>Bitcoin Stamps</b> — <a href="https://mikeinspace.xyz/" target="_blank" rel="noopener">Mike In Space</a>
          {{ t('stampsMk.intro_para') }}
        </p>
        <ul class="st-intro-bullets">
          <li><b>{{ t('stampsMk.intro_persistent_title') }}</b> — {{ t('stampsMk.intro_persistent_desc') }}</li>
          <li><b>{{ t('stampsMk.intro_counter_title') }}</b> — {{ t('stampsMk.intro_counter_desc') }}</li>
          <li><b>{{ t('stampsMk.intro_src20_title') }}</b> — {{ t('stampsMk.intro_src20_desc') }}</li>
          <li><b>{{ t('stampsMk.intro_ident_title') }}</b>: {{ t('stampsMk.intro_ident_desc') }}</li>
        </ul>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import {

  fetchRecentStamps,
  fetchRecentSrc20,
  type StampItem,
  type Src20Operation,
} from '../services/stampchainApi'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()

const loading = ref(false)
const errMsg = ref('')
const showIntro = ref(false)

const recentStamps = ref<StampItem[]>([])
const recentSrc20 = ref<Src20Operation[]>([])

// === Stats ===
const stats = computed(() => {
  const total = recentStamps.value.length > 0 && recentStamps.value[0].stamp
    ? recentStamps.value[0].stamp.toLocaleString()
    : '—'
  const tickers = new Set(recentSrc20.value.map(o => o.tick))
  const last24 = recentStamps.value.filter(s => {
    if (!s.block_time) return false
    const age = Date.now() - new Date(s.block_time).getTime()
    return age < 24 * 3600_000
  }).length
  return {
    totalStamps: total,
    src20Count: tickers.size > 0 ? tickers.size.toString() + '+' : '—',
    last24h: last24 > 0 ? last24.toString() : '—',
    hotTicker: recentSrc20.value[0]?.tick?.toUpperCase() ?? '—',
  }
})

// === SRC-20 去重聚合 (按 ticker 合并, 计数) ===
interface TickerAgg {
  tick: string
  count: number
  lastOp: string
}
const topTickers = computed<TickerAgg[]>(() => {
  const map = new Map<string, TickerAgg>()
  for (const op of recentSrc20.value) {
    if (!op.tick) continue
    const cur = map.get(op.tick)
    if (cur) {
      cur.count++
    } else {
      map.set(op.tick, { tick: op.tick, count: 1, lastOp: op.op })
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count).slice(0, 12)
})

// === 加载 ===
async function reload() {
  if (loading.value) return
  loading.value = true
  errMsg.value = ''
  try {
    const [stamps, src20] = await Promise.all([
      fetchRecentStamps({ limit: 24 }),
      fetchRecentSrc20({ limit: 60 }),
    ])
    recentStamps.value = stamps
    recentSrc20.value = src20
  } catch (e: any) {
    errMsg.value = e?.message ?? t('stampsMk.err_default')
    console.error('[StampsMarket] load failed:', e)
  } finally {
    loading.value = false
  }
}

// === 交互 ===
function openStamp(s: StampItem) {
  router.push(`/stamp/${s.stamp}`)
}
function openTicker(tick: string) {
  router.push(`/src20/${encodeURIComponent(tick)}`)
}
function goBack() {
  safeBack(router, 'stamps-market')
}

// === Partners ===
interface Partner {
  id: string
  name: string
  desc: string
  logo: string
  bg: string
  url: string
}
const partners = computed<Partner[]>(() => [
  {
    id: 'stampchain',
    name: 'Stampchain.io',
    desc: t('stampsMk.partner_stampchain_desc'),
    logo: 'SC',
    bg: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
    url: 'https://stampchain.io',
  },
  {
    id: 'openstamp',
    name: 'OpenStamp.io',
    desc: t('stampsMk.partner_openstamp_desc'),
    logo: 'OS',
    bg: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
    url: 'https://openstamp.io',
  },
  {
    id: 'stampverse',
    name: 'Stampverse.io',
    desc: t('stampsMk.partner_stampverse_desc'),
    logo: 'SV',
    bg: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
    url: 'https://stampverse.io',
  },
  {
    id: 'okx',
    name: 'OKX NFT Stamps',
    desc: t('stampsMk.partner_okx_desc'),
    logo: 'OKX',
    bg: 'linear-gradient(135deg, #000000, #4b5563)',
    url: 'https://www.okx.com/web3/marketplace/nft',
  },
])

// === 工具 ===
function coverBg(seed: number | string): string {
  const s = typeof seed === 'string' ? [...seed].reduce((a, c) => a + c.charCodeAt(0), 0) : seed
  const h = (s * 97) % 360
  return `hsl(${h}, 55%, 45%)`
}
function formatSupply(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`
  return n.toLocaleString()
}
function identIcon(ident: string): string {
  if (ident === 'STAMP') return '🎟'
  if (ident === 'SRC-20') return '🪙'
  if (ident === 'SRC-721') return '🎨'
  return '📦'
}
function identColor(ident: string): string {
  if (ident === 'STAMP') return '#F7931A'
  if (ident === 'SRC-20') return '#F7931A'
  if (ident === 'SRC-721') return '#9c27b0'
  return '#888'
}
function onImgErr(ev: Event) {
  ;(ev.target as HTMLImageElement).style.display = 'none'
}

onMounted(() => {
  reload()
})
</script>

<style scoped>
.st-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding-bottom: 80px;
}
.st-top {
  display: flex; align-items: center; gap: 8px;
  padding: 12px 16px 8px;
  position: sticky; top: 0; z-index: 10;
  background: var(--bg, #0d0d0f);
}
.st-back {
  background: none; border: none;
  font-size: 26px; color: var(--text); cursor: pointer;
  width: 30px; height: 30px;
}
.st-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.st-refresh {
  background: none; border: 1px solid var(--line, #333);
  color: var(--sub); cursor: pointer;
  width: 32px; height: 32px; border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
}
.st-refresh:disabled { opacity: 0.4; cursor: not-allowed; }

.st-hero {
  display: flex; align-items: center; justify-content: space-between;
  margin: 0 16px 14px;
  padding: 16px 18px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.18), rgba(255, 152, 0, 0.08));
  border: 1px solid rgba(247, 147, 26, 0.28);
  border-radius: 14px;
}
.st-hero-title {
  font-size: 17px; font-weight: 800;
  color: #F7931A;
}
.st-hero-sub {
  font-size: 11px; color: var(--sub); margin-top: 3px;
  line-height: 1.4;
}
.st-hero-badge {
  text-align: right;
  padding-left: 14px;
  border-left: 1px solid rgba(247, 147, 26, 0.25);
}
.st-hero-badge-v {
  font-size: 13px; font-weight: 800;
  color: var(--text); font-family: monospace;
}
.st-hero-badge-k {
  font-size: 10px; color: var(--sub); margin-top: 2px;
}

.st-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin: 0 16px 18px;
}
.st-stat {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 10px 6px;
  text-align: center;
}
.st-stat-v {
  font-size: 13px; font-weight: 800;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.st-stat-k {
  font-size: 10px; color: var(--sub);
  margin-top: 3px;
}

.st-loading, .st-empty {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 40px 20px;
  color: var(--sub);
  font-size: 13px;
}
.st-empty { padding: 24px; font-size: 12px; }
.st-spinner {
  width: 18px; height: 18px;
  border: 2px solid var(--line, #333);
  border-top-color: #F7931A;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.st-error {
  text-align: center; color: #f45b73;
  padding: 30px 20px; font-size: 13px;
}

.st-section { margin: 0 16px 22px; }
.st-section-head {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 10px;
}
.st-section-head.clickable { cursor: pointer; user-select: none; }
.st-section-head.clickable:hover { opacity: 0.85; }
.st-section-title { font-size: 14px; font-weight: 700; }
.st-section-more {
  font-size: 11px; color: #F7931A;
  text-decoration: none; font-weight: 600;
  cursor: pointer;
}
.st-toggle { font-size: 11px; color: var(--sub); font-weight: 500; }

/* Stamps grid */
.st-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
@media (min-width: 640px) { .st-grid { grid-template-columns: repeat(3, 1fr); } }
@media (min-width: 960px) { .st-grid { grid-template-columns: repeat(4, 1fr); } }

.st-stamp-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition: all 0.18s;
}
.st-stamp-card:hover {
  transform: translateY(-2px);
  border-color: #F7931A;
  box-shadow: 0 6px 16px rgba(247, 147, 26, 0.14);
}
.st-stamp-cover {
  position: relative;
  aspect-ratio: 1 / 1;
  display: flex; align-items: center; justify-content: center;
  overflow: hidden;
}
.st-stamp-cover img {
  width: 100%; height: 100%;
  object-fit: cover;
  image-rendering: pixelated;  /* Stamps 常是 pixel art */
}
.st-stamp-num {
  font-size: 18px; font-weight: 800;
  color: rgba(255, 255, 255, 0.9);
  font-family: monospace;
}
.st-stamp-body {
  padding: 8px 10px 10px;
}
.st-stamp-id {
  font-size: 11px; font-weight: 700;
  color: var(--text);
  font-family: monospace;
  margin-bottom: 4px;
}
.st-stamp-meta {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 10px;
}
.st-stamp-ident {
  font-weight: 700;
}
.st-stamp-supply {
  color: var(--sub);
}

/* SRC-20 ticker list */
.st-ticker-list {
  display: flex; flex-direction: column; gap: 6px;
}
.st-ticker-row {
  display: flex; align-items: center; gap: 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 10px 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.st-ticker-row:hover {
  transform: translateX(2px);
  border-color: #F7931A;
}
.st-ticker-icon {
  width: 36px; height: 36px;
  border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
  color: #fff;
  font-weight: 800;
  font-size: 15px;
  flex-shrink: 0;
}
.st-ticker-body { flex: 1; min-width: 0; }
.st-ticker-name {
  font-size: 13px; font-weight: 700;
  color: var(--text);
  font-family: monospace;
}
.st-ticker-meta {
  display: flex; gap: 8px; align-items: center;
  margin-top: 3px;
}
.st-op-badge {
  font-size: 9px; font-weight: 800;
  padding: 2px 6px;
  border-radius: 4px;
}
.st-op-badge.op-deploy { background: rgba(156, 39, 176, 0.18); color: #ba68c8; }
.st-op-badge.op-mint { background: rgba(25, 195, 125, 0.18); color: #19C37D; }
.st-op-badge.op-transfer { background: rgba(247, 147, 26, 0.18); color: #64b5f6; }
.st-ticker-count {
  font-size: 10px; color: var(--sub);
}
.st-ticker-arrow { color: var(--sub); font-size: 16px; }

/* 能力 chips */
.st-caps {
  display: flex; flex-direction: column; gap: 6px;
}
.st-cap {
  display: flex; align-items: center; gap: 10px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 10px 12px;
}
.st-cap-icon { font-size: 18px; }
.st-cap-body { flex: 1; min-width: 0; }
.st-cap-name { font-size: 12px; font-weight: 700; color: var(--text); }
.st-cap-desc { font-size: 10px; color: var(--sub); margin-top: 2px; }
.st-cap-status {
  font-size: 9px; font-weight: 800;
  padding: 3px 8px;
  border-radius: 8px;
  flex-shrink: 0;
}
.st-cap-status.soon { background: rgba(112, 122, 138, 0.18); color: var(--sub); }
.st-cap-status.dev  { background: rgba(255,167,38,0.18); color: #F7931A; }
.st-cap-status.live { background: rgba(25, 195, 125, 0.18); color: #19C37D; }

/* Partners */
.st-partners {
  display: flex; flex-direction: column; gap: 8px;
}
.st-partner {
  display: flex; align-items: center; gap: 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 12px 14px;
  text-decoration: none;
  color: var(--text);
  transition: all 0.15s;
}
.st-partner:hover {
  transform: translateX(2px);
  border-color: #F7931A;
}
.st-partner-logo {
  width: 42px; height: 42px;
  border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.st-partner-logo-text {
  font-size: 14px; font-weight: 800;
  color: #fff;
  letter-spacing: -0.3px;
}
.st-partner-body { flex: 1; min-width: 0; }
.st-partner-name { font-size: 13px; font-weight: 700; color: var(--text); }
.st-partner-desc { font-size: 11px; color: var(--sub); margin-top: 2px; }
.st-partner-arrow { color: var(--sub); font-size: 16px; flex-shrink: 0; }

.st-intro {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 14px 16px;
  font-size: 12px;
  line-height: 1.6;
}
.st-intro p { margin: 0 0 10px 0; }
.st-intro a { color: #F7931A; text-decoration: none; }
.st-intro a:hover { text-decoration: underline; }
.st-intro-bullets {
  list-style: none; padding: 0; margin: 0;
}
.st-intro-bullets li {
  display: flex; gap: 8px;
  padding: 4px 0;
  font-size: 11px;
  line-height: 1.5;
}
.st-intro-bullets li::before {
  content: "→";
  color: #F7931A;
  font-weight: 800;
  flex-shrink: 0;
}
</style>
