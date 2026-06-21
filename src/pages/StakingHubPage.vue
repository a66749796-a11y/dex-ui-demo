<!--
  StakingHubPage.vue — 质押 / BTC DeFi Hub (BTC 生态 IA 重构 )

  3 tabs:
    Babylon (live) - 现有 BabylonStakingPage
    LST      ( 规划)
    借贷      ( 规划)

  路由: /staking  (可接 ?tab=babylon/lst/lending)
-->
<template>
  <div class="sk-page">
    <header class="sk-top">
      <button class="sk-back" @click="goBack">‹</button>
      <h1 class="sk-title">{{ t('staking.title') }}</h1>
    </header>

    <!-- Hero -->
    <div class="sk-hero">
      <div class="sk-hero-emoji">🟢</div>
      <div class="sk-hero-text">
        <div class="sk-hero-title">{{ t('staking.hero.title') }}</div>
        <div class="sk-hero-sub">{{ t('staking.hero.sub') }}</div>
      </div>
    </div>

    <!-- Tabs -->
    <div class="sk-tabs">
      <div
        v-for="tab in tabs"
        :key="tab.id"
        class="sk-tab"
        :class="{ active: activeTab === tab.id }"
        @click="setTab(tab.id)"
      >
        {{ tab.emoji }} {{ t(`staking.tab.${tab.id}`) }}
        <span v-if="tab.status === 'wip'" class="sk-tab-badge wip">{{ t('staking.tab.badge.plan') }}</span>
      </div>
    </div>

    <!-- Babylon tab -->
    <section v-if="activeTab === 'babylon'" class="sk-panel">
      <div class="sk-panel-hero">
        <div class="sk-panel-emoji">🟢</div>
        <div class="sk-panel-text">
          <div class="sk-panel-title">{{ t('staking.babylon.title') }}</div>
          <div class="sk-panel-sub">
            {{ t('staking.babylon.sub') }}
          </div>
        </div>
      </div>

      <ul class="sk-features">
        <li>
          <span class="sk-feature-dot live">✓</span>
          <span><b>实时 TVL</b> — 活跃质押总量 (BTC)</span>
        </li>
        <li>
          <span class="sk-feature-dot live">✓</span>
          <span><b>Finality Provider 榜</b> — Top 10 验证人 + delegation</span>
        </li>
        <li>
          <span class="sk-feature-dot live">✓</span>
          <span><b>{{ t('order.my_staking') }}</b> — 按地址查自己的 delegation</span>
        </li>
        <li>
          <span class="sk-feature-dot wip">⏳</span>
          <span><b>钱包内直签 v2</b> — 无需官方 staker, 钱包直接生成时间锁 (即将上线)</span>
        </li>
      </ul>

      <button class="sk-cta babylon" @click="goto('/staking/babylon')">
        {{ t('staking.cta.babylon') }}
      </button>

      <a class="sk-external" href="https://babylonlabs.io" target="_blank" rel="noopener">
        了解 Babylon 协议 ↗
      </a>
    </section>

    <!-- LST tab -->
    <section v-if="activeTab === 'lst'" class="sk-panel">
      <div class="sk-panel-hero">
        <div class="sk-panel-emoji">📈</div>
        <div class="sk-panel-text">
          <div class="sk-panel-title">BTC LST · Liquid Staking Token</div>
          <div class="sk-panel-sub">
            把质押的 BTC 封装成流动性代币, 可在 DeFi 重复使用
          </div>
        </div>
      </div>

      <div class="sk-roadmap">
        <div class="sk-roadmap-label"> · 规划中</div>
        <ul class="sk-features">
          <li>
            <span class="sk-feature-dot plan">·</span>
            <span><b>Lombard</b> — 最大 LST, BTC → LBTC</span>
          </li>
          <li>
            <span class="sk-feature-dot plan">·</span>
            <span><b>Solv Protocol</b> — 多链 LST, 4.4B TVL</span>
          </li>
          <li>
            <span class="sk-feature-dot plan">·</span>
            <span><b>Pendle</b> — 收益率交易 (PT/YT 拆分)</span>
          </li>
        </ul>
      </div>

      <button class="sk-cta plan" disabled>{{ t('staking.cta.coming') }}</button>
    </section>

    <!-- Lending tab -->
    <section v-if="activeTab === 'lending'" class="sk-panel">
      <div class="sk-panel-hero">
        <div class="sk-panel-emoji">🏦</div>
        <div class="sk-panel-text">
          <div class="sk-panel-title">BTC 借贷</div>
          <div class="sk-panel-sub">
            BTC 做抵押物借出稳定币, 或借出 BTC 赚利息
          </div>
        </div>
      </div>

      <div class="sk-roadmap">
        <div class="sk-roadmap-label"> · 规划中</div>
        <ul class="sk-features">
          <li>
            <span class="sk-feature-dot plan">·</span>
            <span><b>Sovryn</b> — BTC L2 (Rootstock) 借贷协议</span>
          </li>
          <li>
            <span class="sk-feature-dot plan">·</span>
            <span><b>Bitsmiley</b> — BTC CDP 稳定币 (bitUSD)</span>
          </li>
        </ul>
      </div>

      <button class="sk-cta plan" disabled>{{ t('staking.cta.coming') }}</button>
    </section>

    <!-- 路线图提示 -->
    <div class="sk-footer-hint">
      <span>📋 完整规划见</span>
      <a @click="goto('/about/roadmap')">产品路线图 →</a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useT } from '@/i18n'

const { t } = useT()





type TabId = 'babylon' | 'lst' | 'lending'

const tabs = computed<Array<{
  id: TabId
  emoji: string
  label: string
  status: 'live' | 'wip'
}>>(() => [
  { id: 'babylon', emoji: '🟢', label: t('staking.tab.babylon'), status: 'live' },
  { id: 'lst',     emoji: '📈', label: t('staking.tab.lst'),     status: 'wip' },
  { id: 'lending', emoji: '🏦', label: t('staking.tab.lending'), status: 'wip' },
])

const router = useRouter()
const route = useRoute()

const activeTab = ref<TabId>('babylon')

onMounted(() => {
  const q = route.query.tab as string | undefined
  if (q && tabs.value.some((tab) => tab.id === q)) {
    activeTab.value = q as TabId
  }
})

watch(activeTab, val => {
  router.replace({ query: { ...route.query, tab: val } })
})

function setTab(id: TabId) {
  activeTab.value = id
}

function goto(to: string) {
  router.push(to)
}

function goBack() {
  safeBack(router, 'staking-hub')
}
</script>

<style scoped>
.sk-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.sk-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 16px;
}
.sk-back {
  background: none; border: none;
  font-size: 28px; color: var(--text); cursor: pointer;
  width: 32px; height: 32px;
}
.sk-title {
  flex: 1;
  font-size: 18px; font-weight: 700;
  margin: 0;
}

.sk-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.18), rgba(247, 147, 26, 0.05));
  border: 1px solid rgba(25, 195, 125, 0.3);
  border-radius: 16px;
  padding: 18px;
  margin-bottom: 20px;
}
.sk-hero-emoji { font-size: 40px; }
.sk-hero-title {
  font-size: 17px; font-weight: 700;
  color: #19C37D;
}
.sk-hero-sub {
  font-size: 12px; color: var(--sub);
  margin-top: 4px;
  line-height: 1.4;
}

.sk-tabs {
  display: flex; gap: 6px;
  margin-bottom: 18px;
}
.sk-tab {
  flex: 1;
  display: flex; align-items: center; justify-content: center; gap: 6px;
  font-size: 12px; font-weight: 600;
  padding: 10px 8px;
  border-radius: 10px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  color: var(--sub);
  cursor: pointer;
  transition: all 0.15s;
}
.sk-tab.active {
  background: var(--orange, #f7931a);
  color: #000;
  border-color: var(--orange, #f7931a);
}
.sk-tab-badge {
  font-size: 9px; font-weight: 700;
  padding: 1px 6px;
  border-radius: 6px;
}
.sk-tab-badge.wip {
  background: rgba(255, 167, 38, 0.2);
  color: #F7931A;
}
.sk-tab.active .sk-tab-badge.wip {
  background: rgba(0, 0, 0, 0.2);
  color: #000;
}

.sk-panel {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 14px;
  padding: 18px;
  margin-bottom: 18px;
}
.sk-panel-hero {
  display: flex; align-items: center; gap: 12px;
  margin-bottom: 14px;
}
.sk-panel-emoji { font-size: 36px; }
.sk-panel-title { font-size: 16px; font-weight: 700; }
.sk-panel-sub {
  font-size: 12px; color: var(--sub);
  margin-top: 4px;
  line-height: 1.4;
}

.sk-features {
  list-style: none;
  padding: 0;
  margin: 0 0 16px;
}
.sk-features li {
  display: flex; align-items: flex-start; gap: 10px;
  font-size: 13px; line-height: 1.5;
  padding: 8px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}
.sk-features li:last-child { border-bottom: none; }
.sk-feature-dot {
  flex-shrink: 0;
  font-weight: 800;
  font-size: 14px;
}
.sk-feature-dot.live { color: #19C37D; }
.sk-feature-dot.wip { color: #F7931A; }
.sk-feature-dot.plan { color: var(--sub); }

.sk-roadmap {
  padding: 12px;
  background: rgba(255, 167, 38, 0.06);
  border: 1px dashed rgba(255, 167, 38, 0.3);
  border-radius: 10px;
  margin-bottom: 16px;
}
.sk-roadmap-label {
  font-size: 11px; font-weight: 700;
  color: #F7931A;
  margin-bottom: 8px;
}

.sk-cta {
  width: 100%;
  padding: 13px;
  border: none;
  border-radius: 12px;
  font-size: 14px; font-weight: 700;
  cursor: pointer;
  transition: opacity 0.15s;
  margin-bottom: 8px;
}
.sk-cta.babylon {
  background: #19C37D;
  color: #000;
}
.sk-cta.babylon:hover { opacity: 0.9; }
.sk-cta.plan {
  background: var(--card);
  color: var(--sub);
  border: 1px dashed var(--line);
  cursor: not-allowed;
}

.sk-external {
  display: block;
  text-align: center;
  font-size: 12px;
  color: var(--sub);
  text-decoration: none;
  padding: 8px;
}
.sk-external:hover { color: var(--orange); }

.sk-footer-hint {
  display: flex; justify-content: center; align-items: center; gap: 6px;
  font-size: 12px; color: var(--sub);
  margin-top: 14px;
}
.sk-footer-hint a {
  color: var(--orange, #f7931a);
  cursor: pointer;
  font-weight: 600;
}
</style>
