<!--
  BtcEcosystemHubPage.vue — 比特生态 (协议中心)

  IA 三次重构 (2026/05/01) — 回应用户反馈:
    - 把"协议"和"BTC 钱包能力"彻底分开:
      * 协议 (铭文/BRC-20/Ordinals/Runes/Stamps) → 放在比特生态 (因为是 BTC 生态协议)
      * DeFi 能力 (质押/Lightning/DApp) → 移到发现页 (属于用户"发现"的 DeFi 服务)
    - 删除"钱包市场"主卡 (其 6 tabs 拆开, BRC-20/Ordinals/Runes/Stamps 各成协议卡)
    - P2P 只作为铭文市场内部的快捷入口 (底层支撑, 不作为独立协议)

  当前结构:
    1. ⚡ 协议 (核心区, 4 卡)
       ├─ 🪙 BRC-20    → /inscription/ranking?view=ticker
       ├─ 🖼 Ordinals  → /ordinals ( NFT grid 风格)
       ├─ 🔥 Runes     → /runes ( Hub + demo)
       └─ 🎟 Stamps    → /stamps ( stampchain 真实数据)
    2. 📡 实时信息流 (折叠)
    3. 🗺 路线图

  已移到 /discover:
    - 质押/DeFi · Lightning · DApp 中心

  保留但不在 Hub 露出:
    - /sat-tools & 5 子页 (转账前自动风险检测 / 设置内手动扫描, 被动底层)

  路由: /btc-eco
-->
<template>
  <div class="bh-page">
    <header class="bh-top">
      <button class="bh-back" @click="goBack">‹</button>
      <h1 class="bh-title">{{ t('btceco.title') }}</h1>
    </header>

    <!--  Hero 重做: 替换 emoji 为 SVG Bitcoin logo + BTC 现价 ticker -->
    <div class="bh-hero">
      <div class="bh-hero-glow"></div>
      <div class="bh-hero-logo" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="46" height="46">
          <circle cx="16" cy="16" r="16" fill="#f7931a"/>
          <path
            fill="#fff"
            d="M22.92 14.15c.32-2.13-1.3-3.27-3.5-4.04l.71-2.86-1.74-.43-.7 2.79c-.46-.12-.93-.22-1.4-.33l.7-2.81-1.74-.43-.71 2.86c-.38-.09-.75-.17-1.12-.26l-2.4-.6-.46 1.86s1.29.3 1.27.31c.71.18.83.64.81 1.01l-.81 3.26c.05.01.11.03.18.06l-.18-.04-1.14 4.57c-.09.21-.3.54-.81.41.01.02-1.27-.32-1.27-.32l-.86 1.99 2.27.57c.42.11.83.22 1.24.32l-.72 2.9 1.74.43.71-2.86c.47.13.93.25 1.39.36l-.71 2.85 1.74.43.72-2.9c2.97.56 5.2.34 6.13-2.34.76-2.16-.04-3.4-1.6-4.21 1.13-.27 1.99-1.01 2.21-2.55zM18.97 19.7c-.54 2.16-4.18.99-5.36.69l.94-3.78c1.18.3 4.97.88 4.42 3.09zm.54-5.59c-.49 1.97-3.52 1-4.51.75l.86-3.43c.99.25 4.17.71 3.65 2.68z"
          />
        </svg>
      </div>
      <div class="bh-hero-text">
        <div class="bh-hero-title">{{ t('btceco.hero.title') }}</div>
        <!--  原生资产快捷 chips (替代纯文字 sub) -->
        <div class="bh-hero-chips">
          <span class="bh-hero-chip" @click.stop="gotoDex(router, '/ordinals')">Ordinals</span>
          <span class="bh-hero-chip" @click.stop="gotoDex(router, '/inscription/ranking?view=ticker')">BRC-20</span>
          <span class="bh-hero-chip" @click.stop="$router.push('/runes')">Runes</span>
          <span class="bh-hero-chip" @click.stop="gotoDex(router, '/stamps')">Stamps</span>
          <span class="bh-hero-chip" @click.stop="$router.push('/atomicals')">Atomicals</span>
        </div>
      </div>
      <div v-if="btcPrice" class="bh-hero-price">
        <div class="bh-hero-price-v">{{ fiat.symbol.value }}{{ formatBtcPrice(btcPrice.cny) }}</div>
        <div class="bh-hero-price-c" :class="btcPrice.change24h >= 0 ? 'up' : 'down'">
          {{ btcPrice.change24h >= 0 ? '+' : '' }}{{ btcPrice.change24h.toFixed(2) }}%
        </div>
      </div>
    </div>

    <!-- BTC 主网实时状态卡 (恐贪/fee/区块/难度) -->
    <BtcMarketStatsCard />

    <!-- ⭐ 协议 (: 删除标题, 卡片直接展示) -->
    <section class="bh-section">
      <!-- : BRC-20 wide (LIVE 主力) → Ordinals/Runes/Stamps/Atomicals (2x2) -->
      <div class="bh-hero-grid">
        <!-- BRC-20 — LIVE 主力, 占整行 ( 紧凑布局 + 扩展内容) -->
        <div class="bh-hero-card brc20 wide" @click="gotoDex(router, '/inscription/ranking?view=ticker')">
          <div class="bh-hero-icon">🪙</div>
          <div class="bh-wide-body">
            <div class="bh-wide-head">
              <span class="bh-wide-name">BRC-20</span>
              <span class="bh-tag live-tag">LIVE</span>
              <!-- 修 (2026-05-08): 删硬编码 "5.3万+ ticker" 假统计, BRC-20 真实 ticker 数走 selfIndexer 拉. -->
            </div>
            <div class="bh-wide-desc">
              同质化代币协议 · 1 sat = 1 token · 最活跃铭文生态
            </div>
            <div class="bh-hero-tags">
              <span class="bh-tag">{{ t('home.tab.rank') }}</span>
              <span class="bh-tag">{{ t('brc20.deploy') }}</span>
              <span class="bh-tag">{{ t('brc20.mint') }}</span>
              <span class="bh-tag">{{ t('brc20.transfer') }}</span>
              <span class="bh-tag">{{ t('common.floor_price') }}</span>
              <span class="bh-tag">历史 mint</span>
            </div>
          </div>
        </div>

        <!-- Ordinals (: 独立 NFT grid 风格页, 非 BRC-20 ranking) -->
        <div class="bh-hero-card ordinals" @click="gotoDex(router, '/ordinals')">
          <div class="bh-hero-icon">🖼</div>
          <div class="bh-hero-name">{{ t('btceco.card.ordinals.name') }}</div>
          <div class="bh-hero-desc">{{ t('btceco.card.ordinals.desc') }}</div>
          <div class="bh-hero-tags">
            <span class="bh-tag">NFT Grid</span>
            <span class="bh-tag">Magic Eden</span>
          </div>
        </div>

        <!-- Runes -->
        <div class="bh-hero-card runes" @click="$router.push('/runes')">
          <div class="bh-hero-badge wip"></div>
          <div class="bh-hero-icon">🔥</div>
          <div class="bh-hero-name">{{ t('btceco.card.runes.name') }}</div>
          <div class="bh-hero-desc">{{ t('btceco.card.runes.desc') }}</div>
          <div class="bh-hero-tags">
            <span class="bh-tag wip">{{ t('inscription.protocol_preview') }}</span>
          </div>
        </div>

        <!-- Stamps (: 独立协议中心, 非 wallet/market tab) -->
        <div class="bh-hero-card stamps" @click="gotoDex(router, '/stamps')">
          <div class="bh-hero-icon">🎟</div>
          <div class="bh-hero-name">{{ t('btceco.card.stamps.name') }}</div>
          <div class="bh-hero-desc">{{ t('btceco.card.stamps.desc') }}</div>
          <div class="bh-hero-tags">
            <span class="bh-tag">stampchain</span>
            <span class="bh-tag">SRC-20</span>
          </div>
        </div>

        <!-- Atomicals / ARC-20 (: 收回 2x2 grid, 不再占整行) -->
        <div class="bh-hero-card atomicals" @click="$router.push('/atomicals')">
          <div class="bh-hero-badge wip">{{ t('inscription.protocol_preview') }}</div>
          <div class="bh-hero-icon">⚛️</div>
          <div class="bh-hero-name">Atomicals</div>
          <div class="bh-hero-desc">ARC-20 · Realms · Dmint</div>
          <div class="bh-hero-tags">
            <span class="bh-tag">ARC-20</span>
            <span class="bh-tag">.btc</span>
          </div>
        </div>
      </div>
    </section>

    <!--
      💱 交易能力 section 已移除:
        - P2P / 市场聚合 不再作为独立用户入口
        - 这两层能力已聚合到上面的 BRC-20 / Ordinals / Runes / Stamps 协议卡里
          (协议卡点进去就能看到挂单 + P2P 真实数据 + DEMO 钱包内挂单)
        - WalletMarketHubPage 仍保留, 但仅作为 DEMO P2P 底层支撑页, 直链可访问
    -->

    <!-- 实时信息流 (默认折叠, 用户主动展开) -->
    <section class="bh-section">
      <div class="bh-section-title clickable" @click="showFeed = !showFeed">
        <span>📡 {{ t('btceco.section.feed') }}</span>
        <span class="bh-toggle">{{ showFeed ? t('btceco.toggle.collapse') : t('btceco.toggle.expand') }}</span>
      </div>
      <div v-if="showFeed">
        <BtcEcosystemFeed />
      </div>
    </section>

    <!-- 路线图入口 (钱包市场已上移为顶部主卡) -->
    <section class="bh-section">
      <div class="bh-list">
        <a class="bh-list-item" @click="$router.push('/about/roadmap')">
          <span class="bh-list-icon">🗺</span>
          <div class="bh-list-text">
            <div class="bh-list-name">{{ t('btceco.roadmap.name') }}</div>
            <div class="bh-list-desc">{{ t('btceco.roadmap.desc') }}</div>
          </div>
          <span class="bh-list-arrow">›</span>
        </a>
      </div>
    </section>

  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack, gotoDex } from '../utils/navigation'
import BtcMarketStatsCard from '../components/BtcMarketStatsCard.vue'
import BtcEcosystemFeed from '../components/BtcEcosystemFeed.vue'
import { usePriceStore } from '../stores/usePriceStore'
import { useFiat } from '../utils/useFiat'
import { useT } from '@/i18n'

const { t } = useT()




const priceStore = usePriceStore()
const fiat = useFiat()
const btcPrice = computed(() => priceStore.bySymbol('BTC'))

function formatBtcPrice(cny: number): string {
  // v3.3 先转目标货币, 再格式化
  const v = fiat.toFiatNumber(cny)
  if (v >= 10000) return v.toLocaleString('en-US', { maximumFractionDigits: 0 })
  return v.toLocaleString('en-US', { maximumFractionDigits: 2 })
}

const router = useRouter()

// 实时信息流默认折叠 (避免污染首屏)
const showFeed = ref(false)

function goBack() {
  safeBack(router, 'btc-eco-hub')
}
</script>

<style scoped>
.bh-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.bh-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 16px;
}
.bh-back {
  background: none; border: none;
  font-size: 28px; color: var(--text); cursor: pointer;
  width: 32px; height: 32px;
}
.bh-title {
  flex: 1;
  font-size: 18px; font-weight: 700;
  margin: 0;
}

.bh-hero {
  position: relative;
  display: flex; align-items: center; gap: 14px;
  background:
    radial-gradient(circle at 12% 30%, rgba(247, 147, 26, 0.22) 0%, transparent 55%),
    linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(255, 91, 155, 0.04));
  border: 1px solid rgba(247, 147, 26, 0.3);
  overflow: hidden;
  border-radius: 16px;
  padding: 18px;
  margin-bottom: 24px;
}
/*  旧 emoji 移除, 改用 SVG logo + price */
.bh-hero-glow {
  position: absolute;
  top: -30%; right: -20%;
  width: 180px; height: 180px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(247, 147, 26, 0.18) 0%, transparent 70%);
  pointer-events: none;
  filter: blur(8px);
}
.bh-hero-logo {
  flex-shrink: 0;
  width: 46px; height: 46px;
  display: flex; align-items: center; justify-content: center;
  filter: drop-shadow(0 4px 12px rgba(247, 147, 26, 0.35));
  z-index: 1;
}
.bh-hero-text { flex: 1; min-width: 0; z-index: 1; }
.bh-hero-price {
  text-align: right;
  flex-shrink: 0;
  padding-left: 12px;
  border-left: 1px solid rgba(247, 147, 26, 0.22);
  z-index: 1;
}
.bh-hero-price-v {
  font-size: 14px; font-weight: 800;
  color: var(--text, #f5f5f5);
  font-family: -apple-system, 'SF Pro Display', system-ui, sans-serif;
  letter-spacing: -0.3px;
}
.bh-hero-price-c {
  font-size: 11px; font-weight: 700;
  margin-top: 3px;
}
.bh-hero-price-c.up { color: #19C37D; }
.bh-hero-price-c.down { color: #f45b73; }

.bh-hero-title {
  font-size: 17px; font-weight: 800;
  color: var(--orange, #f7931a);
  letter-spacing: -0.3px;
}
/* : hero 协议 chips (替代旧 .bh-hero-sub 纯文字) */
.bh-hero-chips {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  margin-top: 7px;
}
.bh-hero-chip {
  font-size: 10px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(247, 147, 26, 0.14);
  border: 1px solid rgba(247, 147, 26, 0.32);
  color: #f7931a;
  cursor: pointer;
  transition: all 0.15s;
  user-select: none;
  white-space: nowrap;
}
.bh-hero-chip:hover {
  background: rgba(247, 147, 26, 0.22);
  border-color: #f7931a;
  transform: translateY(-1px);
}
.bh-hero-chip:active {
  transform: scale(0.96);
}

.bh-section { margin-bottom: 26px; }
.bh-section-title {
  display: flex; align-items: center; justify-content: space-between;
  font-size: 14px; font-weight: 700;
  margin-bottom: 12px;
  padding: 0 4px;
}
.bh-badge {
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: 700;
}
.bh-badge.live { background: rgba(25, 195, 125, 0.15); color: #19C37D; }
.bh-badge.wip { background: rgba(255, 167, 38, 0.15); color: #F7931A; }
.bh-badge.plan { background: rgba(112, 122, 138, 0.15); color: var(--sub); }

.bh-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.bh-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 14px 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.bh-card:hover { transform: translateY(-2px); border-color: var(--orange); }
.bh-card.live { border-color: rgba(25, 195, 125, 0.3); }
.bh-card.wip {
  border-color: rgba(255, 167, 38, 0.3);
  opacity: 0.85;
}
.bh-card.plan {
  border: 1px dashed var(--line);
  opacity: 0.7;
}
.bh-card-icon { font-size: 24px; margin-bottom: 6px; }
.bh-card-name {
  font-size: 13px; font-weight: 700;
  margin-bottom: 2px;
}
.bh-card-desc {
  font-size: 11px;
  color: var(--sub, #888);
  line-height: 1.3;
}

.bh-list {
  display: flex; flex-direction: column; gap: 8px;
}
.bh-list-item {
  display: flex; align-items: center; gap: 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 12px 14px;
  text-decoration: none;
  color: var(--text);
}
.bh-list-icon { font-size: 22px; }
.bh-list-text { flex: 1; }
.bh-list-name {
  font-size: 13px; font-weight: 600;
}
.bh-list-desc {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
}
.bh-list-arrow {
  color: var(--sub);
  font-size: 16px;
}

/* ========================================================================
   IA 重构: 6 大父级卡样式
======================================================================== */

.bh-section-title.clickable {
  cursor: pointer;
  user-select: none;
}
.bh-section-title.clickable:hover { opacity: 0.85; }
.bh-toggle {
  font-size: 11px;
  color: var(--sub, #888);
  font-weight: 500;
}

/* 钱包市场顶部主卡 (横向大卡, 视觉核心) */
.bh-hero-primary {
  display: flex; align-items: center; gap: 16px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.22), rgba(255, 91, 155, 0.08));
  border: 1px solid rgba(247, 147, 26, 0.45);
  border-radius: 16px;
  padding: 18px 16px;
  margin-bottom: 12px;
  cursor: pointer;
  transition: all 0.2s;
}
.bh-hero-primary:hover {
  transform: translateY(-2px);
  border-color: var(--orange, #f7931a);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.22);
}
.bh-hero-primary-left {
  flex-shrink: 0;
  width: 56px; height: 56px;
  border-radius: 14px;
  background: rgba(247, 147, 26, 0.18);
  display: flex; align-items: center; justify-content: center;
}
.bh-hero-primary-icon { font-size: 32px; line-height: 1; }
.bh-hero-primary-body { flex: 1; min-width: 0; }
.bh-hero-primary-name {
  font-size: 17px; font-weight: 800;
  color: var(--orange, #f7931a);
  margin-bottom: 3px;
}
.bh-hero-primary-desc {
  font-size: 11px;
  color: var(--sub, #bbb);
  line-height: 1.4;
  margin-bottom: 8px;
}
.bh-hero-primary-arrow {
  color: var(--orange);
  font-size: 22px;
  flex-shrink: 0;
  font-weight: 700;
}
.bh-hero-primary .bh-hero-tags {
  gap: 4px;
}
.bh-hero-primary .bh-tag {
  font-size: 9px;
  padding: 2px 6px;
}

/* 3 小卡 grid (2 列) */
.bh-hero-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.bh-hero-card {
  position: relative;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 12px 12px;
  cursor: pointer;
  transition: all 0.18s;
  min-height: 118px;
  display: flex;
  flex-direction: column;
}
.bh-hero-card:hover {
  transform: translateY(-3px);
  border-color: var(--orange, #f7931a);
  box-shadow: 0 8px 20px rgba(247, 147, 26, 0.1);
}

/* 各协议卡彩色边框 */
.bh-hero-card.brc20    { border-color: rgba(247, 147, 26, 0.35); }
.bh-hero-card.ordinals { border-color: rgba(25, 195, 125, 0.3); }
.bh-hero-card.runes    { border-color: rgba(255, 91, 155, 0.3); opacity: 0.92; }
.bh-hero-card.stamps   { border-color: rgba(247, 147, 26, 0.35); }
/*  — 交易能力 + 新兴协议 */
.bh-hero-card.market   { border-color: rgba(247, 147, 26, 0.35); }
.bh-hero-card.p2p      { border-color: rgba(247, 147, 26, 0.35); }
.bh-hero-card.atomicals{ border-color: rgba(247, 147, 26, 0.35); }
/* .wide — 占整行, 紧凑横向布局 () */
.bh-hero-card.wide {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: 34px 1fr;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  min-height: 0;
}
.bh-hero-card.wide .bh-hero-icon {
  font-size: 22px;
  margin: 0;
  text-align: center;
  line-height: 1;
}
.bh-wide-body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.bh-wide-head {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.bh-wide-name {
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
  letter-spacing: -0.3px;
}
.bh-wide-stats {
  margin-left: auto;
  display: flex;
  align-items: baseline;
  gap: 3px;
  padding-left: 8px;
}
.bh-wide-stat-v {
  font-size: 12px;
  font-weight: 800;
  color: var(--orange, #f7931a);
  font-family: monospace;
}
.bh-wide-stat-k {
  font-size: 9px;
  color: var(--sub);
}
.bh-wide-desc {
  font-size: 10px;
  color: var(--sub);
  line-height: 1.35;
}
.bh-hero-card.wide .bh-hero-tags {
  margin: 2px 0 0 0;
  flex-wrap: wrap;
  gap: 4px;
}
.bh-hero-card.wide .bh-hero-tags .bh-tag {
  font-size: 9px;
  padding: 2px 6px;
}
/* LIVE 标签高亮 (绿色) */
.bh-tag.live-tag {
  background: rgba(25, 195, 125, 0.25) !important;
  color: #19C37D !important;
  font-weight: 800;
  font-size: 9px !important;
}
/* 兼容旧类 (其他页面引用) */
.bh-hero-card.staking  { border-color: rgba(25, 195, 125, 0.35); }
.bh-hero-card.lightning{ border-color: rgba(255, 213, 79, 0.35); }
.bh-hero-card.dapp     { border-color: rgba(156, 39, 176, 0.35); }

.bh-hero-icon {
  font-size: 24px;
  margin-bottom: 6px;
  line-height: 1;
}
.bh-hero-name {
  font-size: 13px;
  font-weight: 800;
  margin-bottom: 3px;
}
.bh-hero-desc {
  font-size: 10px;
  color: var(--sub, #888);
  line-height: 1.35;
  flex: 1;
  margin-bottom: 6px;
}

.bh-hero-tags {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.bh-tag {
  font-size: 9px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 8px;
  background: rgba(25, 195, 125, 0.15);
  color: #19C37D;
  white-space: nowrap;
}
.bh-tag.wip {
  background: rgba(255, 167, 38, 0.15);
  color: #F7931A;
}

.bh-hero-badge {
  position: absolute;
  top: 8px; right: 8px;
  font-size: 9px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 8px;
}
.bh-hero-badge.wip {
  background: rgba(255, 167, 38, 0.18);
  color: #F7931A;
}

/* clickable list item (路线图入口) */
.bh-list-item[\@click] {
  cursor: pointer;
}
.bh-list a.bh-list-item {
  cursor: pointer;
}
</style>
