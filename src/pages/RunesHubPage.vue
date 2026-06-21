<!--
  RunesHubPage.vue — Runes 协议中心 ( 视觉重做)

  改版说明:
    - 原版是纯教育 + dashed border 占位卡, 用户反馈"不好看"
    - 新版: Stats banner · Demo Runes grid · 第三方平台 polished 卡 · 教育折叠

  数据策略 ( MVP):
    - Stats: RUNES_INFO 常量 + 静态数字 (Magic Eden 口径, 标注 接入真实 API)
    - Runes grid: 8 条热门 rune demo 数据, 清楚标注 "示例, 上线后接真实数据"
    - 外链: Magic Eden / Unisat / GeniiData (用户现在就能用)
    - 真实 API: Sprint 接入

  路由: /runes
-->
<template>
  <div class="rn-page">
    <header class="rn-top">
      <button class="rn-back" @click="goBack">‹</button>
      <h1 class="rn-title">Runes</h1>
      <span class="rn-pill">{{ t('runes.pill.sprint2') }}</span>
    </header>

    <!-- Hero banner: 简洁 + 核心数字 -->
    <div class="rn-hero">
      <div class="rn-hero-left">
        <div class="rn-hero-title">{{ t('runes.title') }}</div>
        <div class="rn-hero-sub">Bitcoin UTXO 原生同质化代币 · 2024 减半激活</div>
      </div>
      <div class="rn-hero-badge">
        <div class="rn-hero-badge-v">#{{ RUNES_INFO.activatedAtHeight.toLocaleString() }}</div>
        <div class="rn-hero-badge-k">激活块高</div>
      </div>
    </div>

    <!-- 修 (2026-05-08): 删 Stats banner 4 格硬编码假数字 (105K+ etching / $2.8B mcap / $18M 24h / 142 active mint).
         这些是 示例静态值, 不是实时数据. 真接需 selfIndexer 提供 protocol-level aggregate, 待接入. -->

    <!-- 热门 Runes grid -->
    <section class="rn-section">
      <div class="rn-section-head">
        <span class="rn-section-title">🔥 热门 Runes</span>
        <a class="rn-section-more" href="https://magiceden.io/runes" target="_blank" rel="noopener">
          {{ t('inscription.full_ranking') }}
        </a>
      </div>
      <!-- 空态: selfIndexer 未连接 + 没拉到 -->
      <div v-if="demoRunes.length === 0" class="rn-empty">
        <div class="rn-empty-icon">📡</div>
        <div class="rn-empty-title">Runes 索引未连接</div>
        <div class="rn-empty-sub">需要数据源服务才能展示热门 Runes 实时数据。点击右上角 "{{ t('inscription.full_ranking') }}" 跳转 Magic Eden 查看。</div>
      </div>
      <div v-else class="rn-grid">
        <a
          v-for="r in demoRunes"
          :key="r.name"
          class="rn-rune-card"
          :href="`https://magiceden.io/runes/${encodeURIComponent(r.name)}`"
          target="_blank"
          rel="noopener"
        >
          <div class="rn-rune-cover" :style="{ background: r.cover }">
            <span class="rn-rune-symbol">{{ r.symbol }}</span>
          </div>
          <div class="rn-rune-body">
            <div class="rn-rune-name">{{ r.name }}</div>
            <div class="rn-rune-row">
              <span class="rn-rune-label">{{ t('inscription.floor') }}</span>
              <span class="rn-rune-floor">{{ r.floor }}</span>
            </div>
            <div class="rn-rune-row" v-if="r.mintProgress !== undefined">
              <span class="rn-rune-label">mint</span>
              <div class="rn-rune-progress-wrap">
                <div class="rn-rune-progress" :style="{ width: r.mintProgress + '%' }"></div>
              </div>
              <span class="rn-rune-progress-v">{{ r.mintProgress }}%</span>
            </div>
            <div class="rn-rune-stats">
              <div class="rn-rune-stat">
                <div class="rn-rune-stat-v">{{ r.holders }}</div>
                <div class="rn-rune-stat-k">{{ t('inscription.hold_count') }}</div>
              </div>
              <div class="rn-rune-stat">
                <div class="rn-rune-stat-v">{{ r.change }}</div>
                <div class="rn-rune-stat-k">24h</div>
              </div>
            </div>
          </div>
        </a>
      </div>
      <div v-if="demoRunes.length > 0" class="rn-demo-note">
        实时数据来自数据源 · 点击单条跳转 Magic Eden
      </div>
    </section>

    <!-- 能力状态 ( 能力, 简洁 chips) -->
    <section class="rn-section">
      <div class="rn-section-head">
        <span class="rn-section-title">📋 钱包能力路线</span>
      </div>
      <div class="rn-caps">
        <div class="rn-cap" v-for="c in capabilities" :key="c.id">
          <div class="rn-cap-icon">{{ c.icon }}</div>
          <div class="rn-cap-body">
            <div class="rn-cap-name">{{ c.name }}</div>
            <div class="rn-cap-desc">{{ c.desc }}</div>
          </div>
          <span class="rn-cap-status" :class="c.status">{{ c.statusLabel }}</span>
        </div>
      </div>
    </section>

    <!-- 第三方平台 (polished) -->
    <section class="rn-section">
      <div class="rn-section-head">
        <span class="rn-section-title">🌐 现在能用这些</span>
      </div>
      <div class="rn-partners">
        <a
          v-for="p in partners"
          :key="p.id"
          class="rn-partner"
          :href="p.url"
          target="_blank"
          rel="noopener"
        >
          <div class="rn-partner-logo" :style="{ background: p.bg }">
            <span class="rn-partner-logo-text">{{ p.logo }}</span>
          </div>
          <div class="rn-partner-body">
            <div class="rn-partner-name">{{ p.name }}</div>
            <div class="rn-partner-desc">{{ p.desc }}</div>
          </div>
          <span class="rn-partner-arrow">↗</span>
        </a>
      </div>
    </section>

    <!-- 协议简介 (折叠) -->
    <section class="rn-section">
      <div class="rn-section-head clickable" @click="showIntro = !showIntro">
        <span class="rn-section-title">📖 协议简介</span>
        <span class="rn-toggle">{{ showIntro ? '收起 ▲' : '展开 ▼' }}</span>
      </div>
      <div v-if="showIntro" class="rn-intro">
        <p>
          <b>Runes</b> 是基于比特币 UTXO 的同质化代币协议, 由 Ordinals 作者
          <a href="https://github.com/ordinals/ord/issues/3257" target="_blank" rel="noopener">Casey Rodarmor</a>
          于 2023 年提出, 2024/04 比特币第四次减半时激活 (block {{ RUNES_INFO.activatedAtHeight.toLocaleString() }}).
        </p>
        <ul class="rn-intro-bullets">
          <li><b>UTXO 模型</b> — 比 BRC-20 (基于 Ordinals 索引) 更原生, 不产生垃圾铭文</li>
          <li><b>OP_RETURN 编码</b> — 元数据通过 runestone 写入 OP_RETURN, 无需链下索引</li>
          <li><b>Etching → Mint → Transfer</b> — 三阶段生命周期, 类似 ERC-20 的 deploy/mint/transfer</li>
          <li><b>Premine + Open mint</b> — 同时支持预挖 + 公开 mint 两种发行模式</li>
        </ul>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { RUNES_INFO } from '../services/runesApi'
import { getIndexerTokens, isSelfIndexerEnabled } from '../services/selfIndexerApi'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()

const showIntro = ref(false)

// === Demo 热门 Runes ( 占位, 接真实 ME API) ===
interface DemoRune {
  name: string
  symbol: string
  cover: string  // CSS background
  floor: string
  holders: string
  change: string
  mintProgress?: number
}

// === Demo 兜底数据 (数据源未启用 / 拉取失败时用) ===
// 修 (2026-05-08): 默认 RUNES_DEMO 改为空数组, 不再硬编码 8 条假 Runes (UNCOMMON•GOODS 0.012BTC
// / DOG•GO•TO•THE•MOON 2.8K sats / RUNESTONE•WTF 1.2K sats 等). selfIndexer 不可用时 UI 显示
// "Runes 索引未连接, 请稍后重试". onMounted 会接 selfIndexer 覆盖.
const RUNES_DEMO: DemoRune[] = []
// 历史保留 (永远不渲染), 留给 demo 模式审阅人对照协议长相.
const _RUNES_DEMO_HISTORICAL: DemoRune[] = [
  {
    name: 'UNCOMMON•GOODS',
    symbol: '⧫',
    cover: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
    floor: '0.012 BTC',
    holders: '54.2K',
    change: '+12.4%',
    mintProgress: 100,
  },
  {
    name: 'DOG•GO•TO•THE•MOON',
    symbol: '🐕',
    cover: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
    floor: '2.8K sats',
    holders: '78.9K',
    change: '+5.1%',
    mintProgress: 100,
  },
  {
    name: 'Z•Z•Z•Z•Z•FEHU•Z•Z•Z•Z•Z',
    symbol: 'ᚠ',
    cover: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
    floor: '0.045 BTC',
    holders: '12.1K',
    change: '-2.3%',
    mintProgress: 100,
  },
  {
    name: 'RSIC•METAPROTOCOL',
    symbol: '◈',
    cover: 'linear-gradient(135deg, #19C37D, #19C37D)',
    floor: '0.008 BTC',
    holders: '35.7K',
    change: '+8.9%',
    mintProgress: 84,
  },
  {
    name: 'SATOSHI•NAKAMOTO',
    symbol: '₿',
    cover: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
    floor: '0.031 BTC',
    holders: '22.4K',
    change: '+18.2%',
    mintProgress: 62,
  },
  {
    name: 'RUNESTONE•WTF',
    symbol: '◆',
    cover: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
    floor: '1.2K sats',
    holders: '112K',
    change: '+3.4%',
    mintProgress: 100,
  },
  {
    name: 'PUPS•WORLD•PEACE',
    symbol: '🕊',
    cover: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
    floor: '4.5K sats',
    holders: '28.5K',
    change: '-1.1%',
    mintProgress: 100,
  },
  {
    name: 'MEME•ECONOMICS',
    symbol: 'Ⓜ',
    cover: 'linear-gradient(135deg, #19C37D, #19C37D)',
    floor: '0.003 BTC',
    holders: '8.9K',
    change: '+24.7%',
    mintProgress: 31,
  },
]

// 数据 ref: 默认 demo 兜底, onMounted 调 selfIndexer 覆盖.
const demoRunes = ref<DemoRune[]>([...RUNES_DEMO])

// 渐变色循环 (8 个 brand 色, 用 ticker hash 派生稳定不抖动).
const RUNE_COVERS = [
  'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
  'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
  'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
  'linear-gradient(135deg, #19C37D, #19C37D)',
  'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
  'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
  'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
  'linear-gradient(135deg, #19C37D, #19C37D)',
]
function pickCover(name: string): string {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return RUNE_COVERS[h % RUNE_COVERS.length]
}

async function loadRealRunes() {
  if (!isSelfIndexerEnabled()) return
  try {
    const tokens = await getIndexerTokens({
      marketplace: 'okx',
      kind: 'runes',
      sortBy: 'btc_volume_24h',
      order: 'desc',
      limit: 8,
    })
    if (!tokens.length) return
    demoRunes.value = tokens.map(tk => {
      const floorSats = tk.floor_price_sats ?? 0
      const floorDisplay = floorSats >= 1e6
        ? (floorSats / 1e8).toFixed(3) + ' BTC'
        : (floorSats / 1000).toFixed(1) + 'K sats'
      const holdersDisplay = (tk.holders ?? 0) >= 1000
        ? ((tk.holders ?? 0) / 1000).toFixed(1) + 'K'
        : String(tk.holders ?? 0)
      const change24 = tk.price_change_24h ?? 0
      const progress = tk.minted_progress != null ? Math.round(tk.minted_progress * 100) : 100
      // Runes 用 • 分隔符, 截首字母; emoji 由 indexer raw_json 决定 (没有就用首字符).
      const sym = tk.ticker.split('•')[0]?.[0]?.toUpperCase() || '◆'
      return {
        name: tk.ticker,
        symbol: sym,
        cover: pickCover(tk.ticker),
        floor: floorDisplay,
        holders: holdersDisplay,
        change: (change24 >= 0 ? '+' : '') + change24.toFixed(1) + '%',
        mintProgress: Math.min(100, Math.max(0, progress)),
      }
    })
  } catch (e) {
    console.warn('[RunesHubPage] selfIndexer fail, keep demo:', e)
  }
}

onMounted(loadRealRunes)

// === 能力状态 (路线) ===
interface Capability {
  id: string
  icon: string
  name: string
  desc: string
  status: 'soon' | 'dev' | 'live'
  statusLabel: string
}
const capabilities: Capability[] = [
  { id: 'balance', icon: '💰', name: '我的 Runes', desc: '余额按 rune 分组', status: 'dev', statusLabel: '' },
  { id: 'mint', icon: '🪙', name: 'Mint (铸造)', desc: '参与 open mint', status: 'dev', statusLabel: '' },
  { id: 'transfer', icon: '📤', name: 'Transfer (转账)', desc: 'edicts 编码', status: 'soon', statusLabel: '' },
  { id: 'etching', icon: '⚒️', name: 'Etching (创建)', desc: 'name/symbol/premine', status: 'soon', statusLabel: '' },
]

// === 第三方平台 ===
interface Partner {
  id: string
  name: string
  desc: string
  logo: string
  bg: string
  url: string
}
const partners: Partner[] = [
  {
    id: 'magiceden',
    name: 'Magic Eden Runes',
    desc: '主流市场 · 浏览 / 购买 / 出售',
    logo: 'ME',
    bg: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
    url: 'https://magiceden.io/runes',
  },
  {
    id: 'unisat',
    name: 'Unisat Runes',
    desc: '钱包原生 etching / mint / transfer',
    logo: 'Uni',
    bg: 'linear-gradient(135deg, #f59e0b, #F45B73)',
    url: 'https://unisat.io/market?tick=runes',
  },
  {
    id: 'okx',
    name: 'OKX Runes',
    desc: 'CEX/DEX 双边流动性 · 亚洲首选',
    logo: 'OKX',
    bg: 'linear-gradient(135deg, #000000, #4b5563)',
    url: 'https://www.okx.com/web3/marketplace/runes',
  },
  {
    id: 'geniidata',
    name: 'GeniiData Runes',
    desc: '数据看板 · 持有人 · 活跃度',
    logo: 'GD',
    bg: 'linear-gradient(135deg, #19C37D, #19C37D)',
    url: 'https://geniidata.com/runes',
  },
]

function goBack() {
  safeBack(router, 'runes-hub')
}
</script>

<style scoped>
.rn-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding-bottom: 80px;
}
.rn-top {
  display: flex; align-items: center; gap: 8px;
  padding: 12px 16px 8px;
  position: sticky; top: 0; z-index: 10;
  background: var(--bg, #0d0d0f);
}
.rn-back {
  background: none; border: none;
  font-size: 26px; color: var(--text); cursor: pointer;
  width: 30px; height: 30px;
}
.rn-title { flex: 1; font-size: 18px; font-weight: 700; margin: 0; }
.rn-pill {
  font-size: 10px; font-weight: 700;
  padding: 3px 9px;
  border-radius: 10px;
  background: rgba(236, 72, 153, 0.18);
  color: #ec4899;
}

/* Hero: 简洁横向 */
.rn-hero {
  display: flex; align-items: center; justify-content: space-between;
  margin: 0 16px 14px;
  padding: 16px 18px;
  background: linear-gradient(135deg, rgba(236, 72, 153, 0.18), rgba(139, 92, 246, 0.1));
  border: 1px solid rgba(236, 72, 153, 0.3);
  border-radius: 14px;
}
.rn-hero-title {
  font-size: 17px; font-weight: 800;
  color: #ec4899;
}
.rn-hero-sub {
  font-size: 11px; color: var(--sub); margin-top: 3px;
  line-height: 1.4;
}
.rn-hero-badge {
  text-align: right;
  padding-left: 14px;
  border-left: 1px solid rgba(236, 72, 153, 0.25);
}
.rn-hero-badge-v {
  font-size: 13px; font-weight: 800;
  color: var(--text); font-family: monospace;
}
.rn-hero-badge-k {
  font-size: 10px; color: var(--sub); margin-top: 2px;
}

/* Stats 4 格 */
.rn-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin: 0 16px 6px;
}
.rn-stat {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 10px 8px;
  text-align: center;
}
.rn-stat-v {
  font-size: 14px; font-weight: 800;
  color: var(--text);
}
.rn-stat-k {
  font-size: 10px; color: var(--sub);
  margin-top: 3px;
}
.rn-stats-note {
  margin: 6px 16px 18px;
  font-size: 10px; color: var(--sub);
  text-align: center;
  line-height: 1.4;
}

/* Section */
.rn-section { margin: 0 16px 22px; }
.rn-section-head {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 10px;
}
.rn-section-head.clickable { cursor: pointer; user-select: none; }
.rn-section-head.clickable:hover { opacity: 0.85; }
.rn-section-title {
  font-size: 14px; font-weight: 700;
}
.rn-section-more {
  font-size: 11px; color: #ec4899;
  text-decoration: none; font-weight: 600;
  cursor: pointer;
}
.rn-toggle { font-size: 11px; color: var(--sub); font-weight: 500; }

/* Runes grid (2 列) */
.rn-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
@media (min-width: 640px) { .rn-grid { grid-template-columns: repeat(3, 1fr); } }
@media (min-width: 960px) { .rn-grid { grid-template-columns: repeat(4, 1fr); } }

.rn-rune-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  overflow: hidden;
  text-decoration: none;
  color: var(--text);
  transition: all 0.18s;
  display: block;
}
.rn-rune-card:hover {
  transform: translateY(-2px);
  border-color: #ec4899;
  box-shadow: 0 6px 16px rgba(236, 72, 153, 0.14);
}
.rn-rune-cover {
  aspect-ratio: 16/7;
  display: flex; align-items: center; justify-content: center;
  position: relative;
  overflow: hidden;
}
.rn-rune-symbol {
  font-size: 34px;
  color: rgba(255, 255, 255, 0.95);
  font-weight: 800;
  text-shadow: 0 2px 6px rgba(0,0,0,0.35);
}
.rn-rune-body {
  padding: 10px 12px 12px;
}
.rn-rune-name {
  font-size: 11px; font-weight: 700;
  color: var(--text);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  margin-bottom: 8px;
  font-family: monospace;
}
.rn-rune-row {
  display: flex; align-items: center; gap: 6px;
  margin-bottom: 5px;
  font-size: 10px;
}
.rn-rune-label {
  color: var(--sub);
  font-size: 9px;
  flex-shrink: 0;
  width: 32px;
}
.rn-rune-floor {
  font-weight: 700;
  color: var(--text);
  font-size: 11px;
}
.rn-rune-progress-wrap {
  flex: 1;
  height: 4px;
  border-radius: 2px;
  background: var(--line, #333);
  overflow: hidden;
}
.rn-rune-progress {
  height: 100%;
  background: linear-gradient(90deg, #ec4899, #f59e0b);
  border-radius: 2px;
  transition: width 0.3s;
}
.rn-rune-progress-v {
  font-size: 9px; color: var(--sub);
  flex-shrink: 0;
  font-weight: 700;
}
.rn-rune-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding-top: 6px;
  margin-top: 6px;
  border-top: 1px solid var(--line, #2a2a30);
}
.rn-rune-stat { text-align: center; }
.rn-rune-stat-v {
  font-size: 10px; font-weight: 700;
  color: var(--text);
}
.rn-rune-stat-k {
  font-size: 9px; color: var(--sub);
  margin-top: 1px;
}

.rn-demo-note {
  margin-top: 10px;
  font-size: 10px; color: var(--sub);
  text-align: center;
}

.rn-empty {
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 32px 16px;
  background: var(--card, #1c1c21);
  border: 1px dashed var(--line, #333);
  border-radius: 12px;
  text-align: center;
}
.rn-empty-icon { font-size: 32px; }
.rn-empty-title { font-size: 14px; font-weight: 600; color: var(--text); }
.rn-empty-sub { font-size: 11px; color: var(--sub); line-height: 1.5; max-width: 280px; }

/* 能力卡 */
.rn-caps {
  display: flex; flex-direction: column; gap: 6px;
}
.rn-cap {
  display: flex; align-items: center; gap: 10px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 10px 12px;
}
.rn-cap-icon { font-size: 18px; }
.rn-cap-body { flex: 1; min-width: 0; }
.rn-cap-name { font-size: 12px; font-weight: 700; color: var(--text); }
.rn-cap-desc { font-size: 10px; color: var(--sub); margin-top: 2px; }
.rn-cap-status {
  font-size: 9px; font-weight: 800;
  padding: 3px 8px;
  border-radius: 8px;
  flex-shrink: 0;
}
.rn-cap-status.soon { background: rgba(112, 122, 138, 0.18); color: var(--sub); }
.rn-cap-status.dev  { background: rgba(255,167,38,0.18); color: #F7931A; }
.rn-cap-status.live { background: rgba(25, 195, 125, 0.18); color: #19C37D; }

/* 第三方平台 */
.rn-partners {
  display: flex; flex-direction: column; gap: 8px;
}
.rn-partner {
  display: flex; align-items: center; gap: 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 12px 14px;
  text-decoration: none;
  color: var(--text);
  transition: all 0.15s;
}
.rn-partner:hover {
  transform: translateX(2px);
  border-color: #ec4899;
}
.rn-partner-logo {
  width: 42px; height: 42px;
  border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.rn-partner-logo-text {
  font-size: 14px; font-weight: 800;
  color: #fff;
  font-family: system-ui, sans-serif;
  letter-spacing: -0.3px;
}
.rn-partner-body { flex: 1; min-width: 0; }
.rn-partner-name {
  font-size: 13px; font-weight: 700;
  color: var(--text);
}
.rn-partner-desc {
  font-size: 11px; color: var(--sub);
  margin-top: 2px;
}
.rn-partner-arrow {
  color: var(--sub);
  font-size: 16px;
  flex-shrink: 0;
}

/* 协议简介 (折叠内容) */
.rn-intro {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 14px 16px;
  font-size: 12px;
  line-height: 1.6;
}
.rn-intro p { margin: 0 0 10px 0; }
.rn-intro a { color: #ec4899; text-decoration: none; }
.rn-intro a:hover { text-decoration: underline; }
.rn-intro-bullets {
  list-style: none; padding: 0; margin: 0;
}
.rn-intro-bullets li {
  display: flex; gap: 8px;
  padding: 4px 0;
  font-size: 11px;
  line-height: 1.5;
}
.rn-intro-bullets li::before {
  content: "→";
  color: #ec4899;
  font-weight: 800;
  flex-shrink: 0;
}
</style>
