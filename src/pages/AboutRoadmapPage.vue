<!--
  AboutRoadmapPage.vue — DEMO 产品路线图 (/3/4)

  从 BtcEcosystemHubPage 分离: 路线图不该污染用户产品 UI.
  用户如果关心未来, 从"我的 / 关于 / 路线图"进入.

  路由: /about/roadmap
-->
<template>
  <div class="rm-page">
    <header class="rm-top">
      <button class="rm-back" @click="goBack">‹</button>
      <h1 class="rm-title">{{ t('roadmap.title') }}</h1>
    </header>

    <!-- Hero -->
    <div class="rm-hero">
      <div class="rm-hero-emoji">🗺</div>
      <div class="rm-hero-text">
        <div class="rm-hero-title">{{ t('roadmap.hero.title') }}</div>
        <div class="rm-hero-sub">{{ t('roadmap.hero.sub') }}</div>
      </div>
    </div>

    <!-- 图例 -->
    <div class="rm-legend">
      <span class="rm-legend-item"><span class="rm-dot live"></span> {{ t('roadmap.legend.live') }}</span>
      <span class="rm-legend-item"><span class="rm-dot wip"></span> {{ t('roadmap.legend.wip') }}</span>
      <span class="rm-legend-item"><span class="rm-dot plan"></span> {{ t('roadmap.legend.plan') }}</span>
    </div>

    <!-- : 即将上线 -->
    <section class="rm-section">
      <div class="rm-section-title">
        <span>🚧 {{ t('roadmap.section.sprint2') }}</span>
        <span class="rm-badge wip">2 周内</span>
      </div>
      <div class="rm-grid">
        <div class="rm-card wip">
          <div class="rm-card-icon">🔥</div>
          <div class="rm-card-name">Runes mint</div>
          <div class="rm-card-desc">runestone 编码 + edicts 铸造</div>
        </div>
        <div class="rm-card wip">
          <div class="rm-card-icon">⚡</div>
          <div class="rm-card-name">Lightning v2</div>
          <div class="rm-card-desc">Boltz submarine swap 钱包内直签付款</div>
        </div>
        <div class="rm-card wip">
          <div class="rm-card-icon">🌳</div>
          <div class="rm-card-name">Recursive Ordinals</div>
          <div class="rm-card-desc">parent → children 树状可视化</div>
        </div>
        <div class="rm-card wip">
          <div class="rm-card-icon">🔐</div>
          <div class="rm-card-name">{{ t('wallet.hardware') }}</div>
          <div class="rm-card-desc">Ledger / Trezor 集成</div>
        </div>
      </div>
    </section>

    <!-- : DEMO -->
    <section class="rm-section">
      <div class="rm-section-title">
        <span>🌉 {{ t('roadmap.section.sprint3') }}</span>
        <span class="rm-badge plan">{{ t('common.planned') }}</span>
      </div>
      <div class="rm-grid">
        <div class="rm-card plan">
          <div class="rm-card-icon">🟦</div>
          <div class="rm-card-name">Stacks · sBTC</div>
          <div class="rm-card-desc">.btc 域名 + Clarity 合约</div>
        </div>
        <div class="rm-card plan">
          <div class="rm-card-icon">🟧</div>
          <div class="rm-card-name">Rootstock (RBTC)</div>
          <div class="rm-card-desc">EVM 兼容 BTC L2</div>
        </div>
        <div class="rm-card plan">
          <div class="rm-card-icon">🔗</div>
          <div class="rm-card-name">EVM L2 多链</div>
          <div class="rm-card-desc">Bitlayer / Merlin / B² · 复用 EVM 派生</div>
        </div>
        <div class="rm-card plan">
          <div class="rm-card-icon">⚛️</div>
          <div class="rm-card-name">Atomicals</div>
          <div class="rm-card-desc">Realm / FT / Container</div>
        </div>
      </div>
    </section>

    <!-- : BTC DeFi -->
    <section class="rm-section">
      <div class="rm-section-title">
        <span>💰 {{ t('roadmap.section.sprint4') }}</span>
        <span class="rm-badge plan">{{ t('common.planned') }}</span>
      </div>
      <div class="rm-grid">
        <div class="rm-card plan">
          <div class="rm-card-icon">📈</div>
          <div class="rm-card-name">BTC LST</div>
          <div class="rm-card-desc">Lombard / Solv / Pendle</div>
        </div>
        <div class="rm-card plan">
          <div class="rm-card-icon">🏦</div>
          <div class="rm-card-name">BTC 借贷</div>
          <div class="rm-card-desc">Sovryn / Bitsmiley</div>
        </div>
        <div class="rm-card plan">
          <div class="rm-card-icon">📊</div>
          <div class="rm-card-name">BTC 永续</div>
          <div class="rm-card-desc">Hyperliquid / dYdX</div>
        </div>
      </div>
    </section>

    <!-- 开发者 / 索引器外链 -->
    <section class="rm-section">
      <div class="rm-section-title">
        <span>🛠 {{ t('roadmap.section.dev') }}</span>
      </div>
      <div class="rm-list">
        <a class="rm-list-item" href="https://mempool.space" target="_blank" rel="noopener">
          <span class="rm-list-icon">🔍</span>
          <div class="rm-list-text">
            <div class="rm-list-name">mempool.space</div>
            <div class="rm-list-desc">查 fee / tx / block (外链)</div>
          </div>
          <span class="rm-list-arrow">↗</span>
        </a>
        <a class="rm-list-item" href="https://ordinals.com" target="_blank" rel="noopener">
          <span class="rm-list-icon">📜</span>
          <div class="rm-list-text">
            <div class="rm-list-name">ordinals.com</div>
            <div class="rm-list-desc">查 inscription / sat 详情 (外链)</div>
          </div>
          <span class="rm-list-arrow">↗</span>
        </a>
        <a class="rm-list-item" href="https://unisat.io" target="_blank" rel="noopener">
          <span class="rm-list-icon">🦄</span>
          <div class="rm-list-text">
            <div class="rm-list-name">UniSat</div>
            <div class="rm-list-desc">第三方 BRC-20 indexer (外链)</div>
          </div>
          <span class="rm-list-arrow">↗</span>
        </a>
      </div>
    </section>

    <!-- 贡献 CTA -->
    <div class="rm-cta">
      <div class="rm-cta-title">{{ t('roadmap.cta.title') }}</div>
      <div class="rm-cta-desc">{{ t('roadmap.cta.desc') }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()

function goBack() {
  safeBack(router, 'about-roadmap')
}
</script>

<style scoped>
.rm-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.rm-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 16px;
}
.rm-back {
  background: none; border: none;
  font-size: 28px; color: var(--text); cursor: pointer;
  width: 32px; height: 32px;
}
.rm-title {
  flex: 1;
  font-size: 18px; font-weight: 700;
  margin: 0;
}

/* (2026-05-12 ) hero 渐变橙→紫 → 单色橙浅底 */
.rm-hero {
  display: flex; align-items: center; gap: 14px;
  background: rgba(247, 147, 26, 0.08);
  border: 1px solid rgba(247, 147, 26, 0.3);
  border-radius: 16px;
  padding: 18px;
  margin-bottom: 20px;
}
.rm-hero-emoji { font-size: 40px; }
.rm-hero-title {
  font-size: 17px; font-weight: 700;
  color: var(--text); /* () 浅蓝 #64b5f6 → 黑字 */
}
.rm-hero-sub {
  font-size: 12px; color: var(--sub);
  margin-top: 4px;
}

.rm-legend {
  display: flex; gap: 16px; flex-wrap: wrap;
  font-size: 11px; color: var(--sub);
  margin-bottom: 22px; padding: 0 4px;
}
.rm-legend-item { display: flex; align-items: center; gap: 6px; }
.rm-dot { width: 8px; height: 8px; border-radius: 50%; }
.rm-dot.live { background: #19C37D; }
.rm-dot.wip { background: #F7931A; }
.rm-dot.plan { background: #888; }

.rm-section { margin-bottom: 24px; }
.rm-section-title {
  display: flex; align-items: center; justify-content: space-between;
  font-size: 14px; font-weight: 700;
  margin-bottom: 12px;
  padding: 0 4px;
}
.rm-badge {
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: 700;
}
.rm-badge.wip { background: rgba(255, 167, 38, 0.15); color: #F7931A; }
.rm-badge.plan { background: rgba(112, 122, 138, 0.15); color: var(--sub); }

.rm-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.rm-card {
  background: var(--card, #1c1c21);
  border-radius: 12px;
  padding: 14px 12px;
  transition: all 0.15s;
}
.rm-card.wip {
  border: 1px solid rgba(255, 167, 38, 0.3);
  opacity: 0.9;
}
.rm-card.plan {
  border: 1px dashed var(--line, #333);
  opacity: 0.7;
}
.rm-card-icon { font-size: 22px; margin-bottom: 6px; }
.rm-card-name {
  font-size: 13px; font-weight: 700;
  margin-bottom: 2px;
}
.rm-card-desc {
  font-size: 11px;
  color: var(--sub, #888);
  line-height: 1.3;
}

.rm-list {
  display: flex; flex-direction: column; gap: 8px;
}
.rm-list-item {
  display: flex; align-items: center; gap: 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  padding: 12px 14px;
  text-decoration: none;
  color: var(--text);
}
.rm-list-icon { font-size: 22px; }
.rm-list-text { flex: 1; }
.rm-list-name { font-size: 13px; font-weight: 600; }
.rm-list-desc { font-size: 11px; color: var(--sub); margin-top: 2px; }
.rm-list-arrow { color: var(--sub); font-size: 16px; }

.rm-cta {
  margin-top: 20px;
  background: var(--card, #1c1c21);
  border: 1px dashed var(--line, #333);
  border-radius: 12px;
  padding: 18px;
  text-align: center;
}
.rm-cta-title {
  font-size: 14px; font-weight: 700;
  margin-bottom: 4px;
}
.rm-cta-desc {
  font-size: 12px; color: var(--sub);
}
</style>
