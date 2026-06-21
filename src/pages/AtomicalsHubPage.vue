<!--
  AtomicalsHubPage.vue — Atomicals / ARC-20 协议中心 ()

  Atomicals 是另一条 UTXO 原生铭刻协议 (与 Ordinals/Runes 并列), 由 Atomicals Labs 提出.
  子协议包括: ARC-20 (同质化 token), Realms (.btc 域名), Containers (集合), Dmint (分布式 mint).

  当前 DEMO 还未接入 Atomicals 后端 (协议预览), 本页以教育 + 外链为主, 视觉对齐 RunesHubPage.

  路由: /atomicals
-->
<template>
  <div class="at-page">
    <header class="at-top">
      <button class="at-back" @click="goBack">‹</button>
      <h1 class="at-title">Atomicals / ARC-20</h1>
      <span class="at-pill">{{ t('inscription.protocol_preview') }}</span>
    </header>

    <!-- Hero -->
    <div class="at-hero">
      <div class="at-hero-left">
        <div class="at-hero-title">{{ t('atomicals.hero_title') }}</div>
        <div class="at-hero-sub">{{ t('atomicals.hero_sub') }}</div>
      </div>
      <div class="at-hero-badge">
        <div class="at-hero-badge-v">2023/09</div>
        <div class="at-hero-badge-k">{{ t('atomicals.badge_k') }}</div>
      </div>
    </div>

    <!-- 修 (2026-05-08): 删 Stats banner 4 格硬编码假数字 (5.2M+ inscriptions / 800+ ARC-20 / 120K+ Realms / $45M cap).
         无 atomicals 公开 indexer API 提供 aggregate, 留协议介绍即可, 不展示无法验证的统计. -->

    <!-- 热门 ARC-20 ( demo) -->
    <section class="at-section">
      <div class="at-section-head">
        <span class="at-section-title">{{ t('atomicals.section_arc20') }}</span>
        <a class="at-section-more" href="https://atomicalmarket.com/arc20" target="_blank" rel="noopener">
          {{ t('inscription.full_ranking') }}
        </a>
      </div>
      <!-- 空态: 无 atomicals 公开 indexer API 可接 -->
      <div v-if="demoArc20.length === 0" class="at-empty">
        <div class="at-empty-icon">📡</div>
        <div class="at-empty-title">ARC-20 未接入索引</div>
        <div class="at-empty-sub">Atomicals 协议暂无公开索引器 API. 点右上角 "{{ t('inscription.full_ranking') }}" 跳转 atomicalmarket 查看实时数据.</div>
      </div>
      <div v-else class="at-arc-grid">
        <a
          v-for="r in demoArc20"
          :key="r.tick"
          class="at-arc-card"
          :href="`https://atomicalmarket.com/arc20/${r.tick.toLowerCase()}`"
          target="_blank"
          rel="noopener"
        >
          <div class="at-arc-cover" :style="{ background: r.cover }">
            <span class="at-arc-symbol">{{ r.tick.charAt(0) }}</span>
          </div>
          <div class="at-arc-body">
            <div class="at-arc-tick">{{ r.tick }}</div>
            <div class="at-arc-row">
              <span class="at-arc-label">{{ t('inscription.floor') }}</span>
              <span class="at-arc-floor">{{ r.floor }}</span>
            </div>
            <div class="at-arc-row" v-if="r.mintProgress !== undefined">
              <span class="at-arc-label">mint</span>
              <div class="at-arc-progress-wrap">
                <div class="at-arc-progress" :style="{ width: r.mintProgress + '%' }"></div>
              </div>
              <span class="at-arc-progress-v">{{ r.mintProgress }}%</span>
            </div>
            <div class="at-arc-stats">
              <div class="at-arc-stat">
                <div class="at-arc-stat-v">{{ r.holders }}</div>
                <div class="at-arc-stat-k">{{ t('inscription.hold_count') }}</div>
              </div>
              <div class="at-arc-stat">
                <div class="at-arc-stat-v">{{ r.change }}</div>
                <div class="at-arc-stat-k">24h</div>
              </div>
            </div>
          </div>
        </a>
      </div>
      <div v-if="demoArc20.length > 0" class="at-demo-note">
        {{ t('atomicals.demo_note_arc20') }}
      </div>
    </section>

    <!-- Realms 占位区 (.btc 域名 — Atomicals 标志性) -->
    <section class="at-section">
      <div class="at-section-head">
        <span class="at-section-title">{{ t('atomicals.section_realms') }}</span>
        <a class="at-section-more" href="https://realm.market" target="_blank" rel="noopener">
          {{ t('atomicals.realms_more') }}
        </a>
      </div>
      <!-- 空态: 无 realms 公开 indexer API 可接 -->
      <div v-if="demoRealms.length === 0" class="at-empty">
        <div class="at-empty-icon">🏷️</div>
        <div class="at-empty-title">Realms 未接入索引</div>
        <div class="at-empty-sub">.btc 域名数据需 realm.market 公开 API. 点右上角 "{{ t('atomicals.realms_more') }}" 跳转查看.</div>
      </div>
      <div v-else class="at-realm-grid">
        <a
          v-for="r in demoRealms"
          :key="r.name"
          class="at-realm-card"
          :href="`https://realm.market/realm/${r.name.replace('+', '')}`"
          target="_blank"
          rel="noopener"
        >
          <div class="at-realm-name">{{ r.name }}</div>
          <div class="at-realm-meta">
            <span class="at-realm-stat">{{ t('atomicals.realm_chars', { n: r.length }) }}</span>
            <span class="at-realm-floor">{{ r.floor }}</span>
          </div>
        </a>
      </div>
      <div v-if="demoRealms.length > 0" class="at-demo-note">
        {{ t('atomicals.demo_note_realms') }}
      </div>
    </section>

    <!-- 子协议 -->
    <section class="at-section">
      <div class="at-section-head">
        <span class="at-section-title">{{ t('atomicals.section_sub') }}</span>
      </div>
      <div class="at-grid">
        <div v-for="s in subprotocols" :key="s.id" class="at-sub-card">
          <div class="at-sub-icon" :style="{ background: s.bg }">{{ s.icon }}</div>
          <div class="at-sub-name">{{ s.name }}</div>
          <div class="at-sub-desc">{{ s.desc }}</div>
          <div class="at-sub-tag" :class="s.statusClass">{{ s.statusLabel }}</div>
        </div>
      </div>
    </section>

    <!-- 钱包能力路线 -->
    <section class="at-section">
      <div class="at-section-head">
        <span class="at-section-title">{{ t('atomicals.section_caps') }}</span>
      </div>
      <div class="at-caps">
        <div class="at-cap" v-for="c in capabilities" :key="c.id">
          <div class="at-cap-icon">{{ c.icon }}</div>
          <div class="at-cap-body">
            <div class="at-cap-name">{{ c.name }}</div>
            <div class="at-cap-desc">{{ c.desc }}</div>
          </div>
          <span class="at-cap-status" :class="c.status">{{ c.statusLabel }}</span>
        </div>
      </div>
    </section>

    <!-- 第三方平台 -->
    <section class="at-section">
      <div class="at-section-head">
        <span class="at-section-title">{{ t('atomicals.section_partners') }}</span>
      </div>
      <div class="at-partners">
        <a
          v-for="p in partners"
          :key="p.id"
          class="at-partner"
          :href="p.url"
          target="_blank"
          rel="noopener"
        >
          <div class="at-partner-logo" :style="{ background: p.bg }">
            <span class="at-partner-logo-text">{{ p.logo }}</span>
          </div>
          <div class="at-partner-body">
            <div class="at-partner-name">{{ p.name }}</div>
            <div class="at-partner-desc">{{ p.desc }}</div>
          </div>
          <span class="at-partner-arrow">↗</span>
        </a>
      </div>
    </section>

    <!-- 协议简介 (折叠) -->
    <section class="at-section">
      <div class="at-section-head clickable" @click="showIntro = !showIntro">
        <span class="at-section-title">{{ t('atomicals.section_intro') }}</span>
        <span class="at-toggle">{{ showIntro ? t('atomicals.toggle_collapse') : t('atomicals.toggle_expand') }}</span>
      </div>
      <div v-if="showIntro" class="at-intro">
        <p>
          <b>Atomicals</b> — <a href="https://atomicals.xyz" target="_blank" rel="noopener">Atomicals Labs</a>
          {{ t('atomicals.intro_para') }}
        </p>
        <ul class="at-intro-bullets">
          <li><b>{{ t('atomicals.intro_utxo_title') }}</b> — {{ t('atomicals.intro_utxo_desc') }}</li>
          <li><b>{{ t('atomicals.intro_arc20_title') }}</b> — {{ t('atomicals.intro_arc20_desc') }}</li>
          <li><b>{{ t('atomicals.intro_realms_title') }}</b> — {{ t('atomicals.intro_realms_desc') }}</li>
          <li><b>{{ t('atomicals.intro_dmint_title') }}</b> — {{ t('atomicals.intro_dmint_desc') }}</li>
          <li><b>{{ t('atomicals.intro_containers_title') }}</b> — {{ t('atomicals.intro_containers_desc') }}</li>
        </ul>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const showIntro = ref(false)

// === Demo ARC-20 (, 接 atomicalmarket API) ===
interface DemoArc {
  tick: string
  cover: string
  floor: string
  holders: string
  change: string
  mintProgress?: number
}
// Atomicals 协议 (ARC-20 / Realms) 没有可对接的后端 API:
//   - selfIndexer (演示数据源) kind 仅支持 brc20/collection/runes/stamp, 不支持 arc20
//   - ME / coingecko 也不索引 atomicals
// 修 (2026-05-08): demoArc20 / demoRealms 改空数组, 不再硬编码 8 条假 ARC-20 (ATOM 4.2K sats /
// QUARK 0.008 BTC / GLUON +38.4% 等) 和 6 条假 Realms (+satoshi 0.85 BTC / +bitcoin 1.2 BTC
// 等). 后续如接入 atomicalmarket / atomic.market 公开 API 在 onMounted 真接覆盖.
const demoArc20: DemoArc[] = []

// === Demo Realms (.btc 域名) ===
interface DemoRealm {
  name: string
  length: number
  floor: string
}
const demoRealms: DemoRealm[] = []

interface Sub {
  id: string
  icon: string
  name: string
  desc: string
  bg: string
  statusClass: string
  statusLabel: string
}
const subprotocols = computed<Sub[]>(() => [
  { id: 'arc20', icon: '🪙', name: 'ARC-20', desc: t('atomicals.sub_arc20_desc'), bg: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)', statusClass: 'live', statusLabel: t('atomicals.sub_arc20_status') },
  { id: 'realms', icon: '🏷', name: 'Realms', desc: t('atomicals.sub_realms_desc'), bg: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)', statusClass: 'live', statusLabel: 'LIVE' },
  { id: 'dmint', icon: '⛏', name: 'Dmint', desc: t('atomicals.sub_dmint_desc'), bg: 'linear-gradient(135deg, #f59e0b, #F45B73)', statusClass: 'live', statusLabel: t('atomicals.sub_dmint_status') },
  { id: 'container', icon: '📦', name: 'Containers', desc: t('atomicals.sub_container_desc'), bg: 'linear-gradient(135deg, #19C37D, #19C37D)', statusClass: 'soon', statusLabel: t('atomicals.sub_container_status') },
])

interface Capability {
  id: string
  icon: string
  name: string
  desc: string
  status: 'soon' | 'dev' | 'live'
  statusLabel: string
}
const capabilities = computed<Capability[]>(() => [
  { id: 'browse', icon: '🔍', name: t('atomicals.cap_browse_name'), desc: t('atomicals.cap_browse_desc'), status: 'dev', statusLabel: '' },
  { id: 'balance', icon: '💰', name: t('atomicals.cap_balance_name'), desc: t('atomicals.cap_balance_desc'), status: 'soon', statusLabel: 'demo' },
  { id: 'mint', icon: '⛏', name: t('atomicals.cap_mint_name'), desc: t('atomicals.cap_mint_desc'), status: 'soon', statusLabel: 'demo' },
  { id: 'realm', icon: '🏷', name: t('atomicals.cap_realm_name'), desc: t('atomicals.cap_realm_desc'), status: 'soon', statusLabel: 'demo' },
])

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
    id: 'atomicalmarket',
    name: 'AtomicalMarket',
    desc: t('atomicals.partner_atomicalmarket_desc'),
    logo: 'AM',
    bg: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
    url: 'https://atomicalmarket.com',
  },
  {
    id: 'wizz',
    name: 'Wizz Wallet',
    desc: t('atomicals.partner_wizz_desc'),
    logo: 'Wz',
    bg: 'linear-gradient(135deg, #19C37D, #19C37D)',
    url: 'https://wizz.cash',
  },
  {
    id: 'atomicalsxyz',
    name: 'Atomicals.xyz',
    desc: t('atomicals.partner_atomicalsxyz_desc'),
    logo: 'AT',
    bg: 'linear-gradient(135deg, #f59e0b, #F45B73)',
    url: 'https://atomicals.xyz',
  },
  {
    id: 'openatomicals',
    name: 'OpenAtomicals',
    desc: t('atomicals.partner_openatomicals_desc'),
    logo: 'OA',
    bg: 'linear-gradient(135deg, #4b5563, #1E2329)',
    url: 'https://openatomicals.io',
  },
])

function goBack() {
  safeBack(router, 'atomicals-hub')
}
</script>

<style scoped>
.at-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding-bottom: 80px;
}
.at-top {
  display: flex; align-items: center; gap: 8px;
  padding: 12px 16px 8px;
  position: sticky; top: 0; z-index: 10;
  background: var(--bg, #0d0d0f);
}
.at-back {
  background: none; border: none;
  font-size: 26px; color: var(--text); cursor: pointer;
  width: 30px; height: 30px;
}
.at-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.at-pill {
  font-size: 10px; font-weight: 700;
  padding: 3px 9px;
  border-radius: 10px;
  background: rgba(247, 147, 26, 0.18);
  color: #a78bfa;
}

.at-hero {
  display: flex; align-items: center; justify-content: space-between;
  margin: 0 16px 14px;
  padding: 16px 18px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.18), rgba(236, 72, 153, 0.08));
  border: 1px solid rgba(247, 147, 26, 0.3);
  border-radius: 14px;
}
.at-hero-title {
  font-size: 17px; font-weight: 800;
  color: #a78bfa;
}
.at-hero-sub {
  font-size: 11px; color: var(--sub); margin-top: 3px;
  line-height: 1.4;
}
.at-hero-badge {
  text-align: right;
  padding-left: 14px;
  border-left: 1px solid rgba(247, 147, 26, 0.25);
}
.at-hero-badge-v {
  font-size: 13px; font-weight: 800;
  color: var(--text); font-family: monospace;
}
.at-hero-badge-k {
  font-size: 10px; color: var(--sub); margin-top: 2px;
}

.at-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin: 0 16px 6px;
}
.at-stat {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 10px 6px;
  text-align: center;
}
.at-stat-v {
  font-size: 13px; font-weight: 800;
  color: var(--text);
}
.at-stat-k {
  font-size: 10px; color: var(--sub);
  margin-top: 3px;
}
.at-stats-note {
  margin: 6px 16px 18px;
  font-size: 10px; color: var(--sub);
  text-align: center;
  line-height: 1.4;
}

.at-section { margin: 0 16px 22px; }
.at-section-head {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 10px;
}
.at-section-head.clickable { cursor: pointer; user-select: none; }
.at-section-head.clickable:hover { opacity: 0.85; }
.at-section-title { font-size: 14px; font-weight: 700; }
.at-section-more {
  font-size: 11px; color: #a78bfa;
  text-decoration: none; font-weight: 600;
}
.at-toggle { font-size: 11px; color: var(--sub); }
.at-empty {
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 28px 16px;
  background: var(--card, #1c1c21);
  border: 1px dashed var(--line, #333);
  border-radius: 12px;
  text-align: center;
}
.at-empty-icon { font-size: 28px; }
.at-empty-title { font-size: 13px; font-weight: 600; color: var(--text); }
.at-empty-sub { font-size: 11px; color: var(--sub); line-height: 1.5; max-width: 280px; }

.at-demo-note {
  margin-top: 10px;
  font-size: 10px; color: var(--sub);
  text-align: center;
}

/* ARC-20 grid () */
.at-arc-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
@media (min-width: 640px) { .at-arc-grid { grid-template-columns: repeat(3, 1fr); } }
@media (min-width: 960px) { .at-arc-grid { grid-template-columns: repeat(4, 1fr); } }
.at-arc-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  overflow: hidden;
  text-decoration: none;
  color: var(--text);
  display: block;
  transition: all 0.18s;
}
.at-arc-card:hover {
  transform: translateY(-2px);
  border-color: #a78bfa;
  box-shadow: 0 6px 16px rgba(247, 147, 26, 0.14);
}
.at-arc-cover {
  aspect-ratio: 16/7;
  display: flex; align-items: center; justify-content: center;
}
.at-arc-symbol {
  font-size: 30px;
  color: rgba(255,255,255,0.95);
  font-weight: 800;
  text-shadow: 0 2px 6px rgba(0,0,0,0.35);
  font-family: monospace;
}
.at-arc-body {
  padding: 10px 12px 12px;
}
.at-arc-tick {
  font-size: 12px; font-weight: 800;
  color: var(--text);
  font-family: monospace;
  margin-bottom: 8px;
}
.at-arc-row {
  display: flex; align-items: center; gap: 6px;
  margin-bottom: 5px;
  font-size: 10px;
}
.at-arc-label {
  color: var(--sub); font-size: 9px;
  width: 32px; flex-shrink: 0;
}
.at-arc-floor {
  font-weight: 700; color: var(--text);
  font-size: 11px;
}
.at-arc-progress-wrap {
  flex: 1;
  height: 4px;
  border-radius: 2px;
  background: var(--line, #333);
  overflow: hidden;
}
.at-arc-progress {
  height: 100%;
  background: linear-gradient(90deg, #a78bfa, #ec4899);
  transition: width 0.3s;
}
.at-arc-progress-v {
  font-size: 9px; color: var(--sub);
  font-weight: 700;
  flex-shrink: 0;
}
.at-arc-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding-top: 6px;
  margin-top: 6px;
  border-top: 1px solid var(--line, #2a2a30);
}
.at-arc-stat { text-align: center; }
.at-arc-stat-v { font-size: 10px; font-weight: 700; color: var(--text); }
.at-arc-stat-k { font-size: 9px; color: var(--sub); margin-top: 1px; }

/* Realms grid */
.at-realm-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
@media (min-width: 640px) { .at-realm-grid { grid-template-columns: repeat(3, 1fr); } }
.at-realm-card {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(236, 72, 153, 0.06));
  border: 1px solid rgba(247, 147, 26, 0.28);
  border-radius: 10px;
  padding: 12px 14px;
  text-decoration: none;
  color: var(--text);
  transition: all 0.15s;
}
.at-realm-card:hover {
  transform: translateY(-1px);
  border-color: #a78bfa;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.16);
}
.at-realm-name {
  font-size: 14px; font-weight: 800;
  color: #a78bfa;
  font-family: monospace;
  margin-bottom: 6px;
  letter-spacing: -0.3px;
}
.at-realm-meta {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 10px;
}
.at-realm-stat {
  color: var(--sub);
}
.at-realm-floor {
  color: var(--text);
  font-weight: 700;
}

/* 子协议 grid (2x2) */
.at-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.at-sub-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 12px;
  position: relative;
}
.at-sub-icon {
  width: 38px; height: 38px;
  border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
  font-size: 18px;
  color: #fff;
  margin-bottom: 8px;
}
.at-sub-name {
  font-size: 13px; font-weight: 800;
  color: var(--text);
}
.at-sub-desc {
  font-size: 11px; color: var(--sub);
  margin-top: 3px; line-height: 1.4;
}
.at-sub-tag {
  display: inline-block;
  margin-top: 6px;
  font-size: 9px; font-weight: 800;
  padding: 2px 7px;
  border-radius: 6px;
}
.at-sub-tag.live { background: rgba(25, 195, 125, 0.18); color: #19C37D; }
.at-sub-tag.soon { background: rgba(112, 122, 138, 0.18); color: var(--sub); }

/* 能力 chips */
.at-caps {
  display: flex; flex-direction: column; gap: 6px;
}
.at-cap {
  display: flex; align-items: center; gap: 10px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 10px 12px;
}
.at-cap-icon { font-size: 18px; }
.at-cap-body { flex: 1; min-width: 0; }
.at-cap-name { font-size: 12px; font-weight: 700; color: var(--text); }
.at-cap-desc { font-size: 10px; color: var(--sub); margin-top: 2px; }
.at-cap-status {
  font-size: 9px; font-weight: 800;
  padding: 3px 8px;
  border-radius: 8px;
  flex-shrink: 0;
}
.at-cap-status.soon { background: rgba(112, 122, 138, 0.18); color: var(--sub); }
.at-cap-status.dev  { background: rgba(247, 147, 26, 0.18); color: #a78bfa; }
.at-cap-status.live { background: rgba(25, 195, 125, 0.18); color: #19C37D; }

/* Partners */
.at-partners {
  display: flex; flex-direction: column; gap: 8px;
}
.at-partner {
  display: flex; align-items: center; gap: 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 12px 14px;
  text-decoration: none;
  color: var(--text);
  transition: all 0.15s;
}
.at-partner:hover {
  transform: translateX(2px);
  border-color: #a78bfa;
}
.at-partner-logo {
  width: 42px; height: 42px;
  border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.at-partner-logo-text {
  font-size: 14px; font-weight: 800;
  color: #fff;
  letter-spacing: -0.3px;
}
.at-partner-body { flex: 1; min-width: 0; }
.at-partner-name { font-size: 13px; font-weight: 700; color: var(--text); }
.at-partner-desc { font-size: 11px; color: var(--sub); margin-top: 2px; }
.at-partner-arrow { color: var(--sub); font-size: 16px; flex-shrink: 0; }

.at-intro {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 14px 16px;
  font-size: 12px;
  line-height: 1.6;
}
.at-intro p { margin: 0 0 10px 0; }
.at-intro a { color: #a78bfa; text-decoration: none; }
.at-intro a:hover { text-decoration: underline; }
.at-intro-bullets {
  list-style: none; padding: 0; margin: 0;
}
.at-intro-bullets li {
  display: flex; gap: 8px;
  padding: 4px 0;
  font-size: 11px;
  line-height: 1.5;
}
.at-intro-bullets li::before {
  content: "→";
  color: #a78bfa;
  font-weight: 800;
  flex-shrink: 0;
}
</style>
