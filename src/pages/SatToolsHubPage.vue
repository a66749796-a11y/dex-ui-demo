<!--
  SatToolsHubPage.vue — Sat / 安全工具 Hub (BTC 生态 IA 重构 )

  合并 5 个扁平入口为 tabs 导向:
    Sat 扫描 (SatHunterPage)
    保护名单 (SatProtectPage)
    假币检测 (RiskCheckerPage)
    观察地址 (WatchOnlyPage)
    命名服务 (NameServicePage)

  路由: /sat-tools  (可接 ?tab=hunter/protect/risk/watch/name)
-->
<template>
  <div class="st-page">
    <header class="st-top">
      <button class="st-back" @click="goBack">‹</button>
      <h1 class="st-title">{{ t('sattools.title') }}</h1>
    </header>

    <!-- Hero -->
    <div class="st-hero">
      <div class="st-hero-emoji">🛡️</div>
      <div class="st-hero-text">
        <div class="st-hero-title">{{ t('sattools.hero.title') }}</div>
        <div class="st-hero-sub">{{ t('sattools.hero.sub') }}</div>
      </div>
    </div>

    <!-- Tabs 导航 -->
    <div class="st-tabs">
      <span
        v-for="tab in tabs"
        :key="tab.id"
        class="st-tab"
        :class="{ active: activeTab === tab.id }"
        @click="setTab(tab.id)"
      >
        {{ tab.emoji }} {{ tab.label }}
      </span>
    </div>

    <!-- Tab 内容 -->
    <template v-for="tab in tabs" :key="tab.id">
      <section v-if="activeTab === tab.id" class="st-panel">
        <div class="st-panel-hero">
          <div class="st-panel-emoji">{{ tab.emoji }}</div>
          <div class="st-panel-text">
            <div class="st-panel-title">{{ tab.title }}</div>
            <div class="st-panel-sub">{{ tab.sub }}</div>
          </div>
        </div>

        <ul class="st-features">
          <li v-for="f in tab.features" :key="f">
            <span class="st-feature-dot">✓</span>
            <span>{{ f }}</span>
          </li>
        </ul>

        <button class="st-cta" @click="goto(tab.to)">
          {{ tab.cta }}
          <span class="st-cta-arrow">→</span>
        </button>
      </section>
    </template>

    <!-- 快捷动作 (跨 tab 高频) -->
    <div class="st-quick">
      <div class="st-quick-title">🔗 {{ t('sattools.quick.title') }}</div>
      <div class="st-quick-row">
        <span class="st-quick-pill" @click="goto('/sat-hunter')">{{ t('satTools.quick_scan') }}</span>
        <span class="st-quick-pill" @click="goto('/sat-protect')">{{ t('satTools.quick_protect') }}</span>
        <span class="st-quick-pill" @click="goto('/risk-checker')">{{ t('satTools.quick_risk') }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useT } from '@/i18n'

const { t } = useT()





type TabId = 'hunter' | 'protect' | 'risk' | 'watch' | 'name'

// Tabs i18n: label 与 CTA 使用 t(), 标题/描述/特性仍保留中文 (详细文案 再补)
const tabs = computed<Array<{
  id: TabId
  emoji: string
  label: string
  title: string
  sub: string
  features: string[]
  to: string
  cta: string
}>>(() => [
  {
    id: 'hunter',
    emoji: '💎',
    label: t('sattools.tab.hunter'),
    title: t('satTools.hunter_title'),
    sub: t('satTools.hunter_sub'),
    features: [
      t('satTools.hunter_f1'),
      t('satTools.hunter_f2'),
      t('satTools.hunter_f3'),
      t('satTools.hunter_f4'),
    ],
    to: '/sat-hunter',
    cta: t('satTools.hunter_cta'),
  },
  {
    id: 'protect',
    emoji: '🛡️',
    label: t('sattools.tab.protect'),
    title: t('satTools.protect_title'),
    sub: t('satTools.protect_sub'),
    features: [
      t('satTools.protect_f1'),
      t('satTools.protect_f2'),
      t('satTools.protect_f3'),
      t('satTools.protect_f4'),
    ],
    to: '/sat-protect',
    cta: t('satTools.protect_cta'),
  },
  {
    id: 'risk',
    emoji: '⚠️',
    label: t('sattools.tab.risk'),
    title: t('satTools.risk_title'),
    sub: t('satTools.risk_sub'),
    features: [
      t('satTools.risk_f1'),
      t('satTools.risk_f2'),
      t('satTools.risk_f3'),
      t('satTools.risk_f4'),
    ],
    to: '/risk-checker',
    cta: t('satTools.risk_cta'),
  },
  {
    id: 'watch',
    emoji: '👁️',
    label: t('sattools.tab.watch'),
    title: t('satTools.watch_title'),
    sub: t('satTools.watch_sub'),
    features: [
      t('satTools.watch_f1'),
      t('satTools.watch_f2'),
      t('satTools.watch_f3'),
      t('satTools.watch_f4'),
    ],
    to: '/watch-only',
    cta: t('satTools.watch_cta'),
  },
  {
    id: 'name',
    emoji: '🏷️',
    label: t('sattools.tab.name'),
    title: t('satTools.name_title'),
    sub: t('satTools.name_sub'),
    features: [
      t('satTools.name_f1'),
      t('satTools.name_f2'),
      t('satTools.name_f3'),
      t('satTools.name_f4'),
    ],
    to: '/name-service',
    cta: t('satTools.name_cta'),
  },
])

const router = useRouter()
const route = useRoute()

const activeTab = ref<TabId>('hunter')

// URL query 同步 (刷新/分享保留 tab)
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
  safeBack(router, 'sat-tools-hub')
}
</script>

<style scoped>
.st-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.st-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 16px;
}
.st-back {
  background: none; border: none;
  font-size: 28px; color: var(--text); cursor: pointer;
  width: 32px; height: 32px;
}
.st-title {
  flex: 1;
  font-size: 18px; font-weight: 700;
  margin: 0;
}

.st-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.15), rgba(255, 167, 38, 0.05));
  border: 1px solid rgba(25, 195, 125, 0.3);
  border-radius: 16px;
  padding: 18px;
  margin-bottom: 20px;
}
.st-hero-emoji { font-size: 40px; }
.st-hero-title {
  font-size: 17px; font-weight: 700;
  color: #19C37D;
}
.st-hero-sub {
  font-size: 12px; color: var(--sub);
  margin-top: 4px;
  line-height: 1.4;
}

.st-tabs {
  display: flex; gap: 6px; overflow-x: auto;
  margin-bottom: 18px;
  padding-bottom: 4px;
  scrollbar-width: none;
}
.st-tabs::-webkit-scrollbar { display: none; }
.st-tab {
  flex-shrink: 0;
  font-size: 12px; font-weight: 600;
  padding: 8px 14px;
  border-radius: 20px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  color: var(--sub, #888);
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s;
}
.st-tab.active {
  background: var(--orange, #f7931a);
  color: #000;
  border-color: var(--orange, #f7931a);
}

.st-panel {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 14px;
  padding: 18px;
  margin-bottom: 18px;
}
.st-panel-hero {
  display: flex; align-items: center; gap: 12px;
  margin-bottom: 14px;
}
.st-panel-emoji { font-size: 36px; }
.st-panel-title { font-size: 16px; font-weight: 700; }
.st-panel-sub {
  font-size: 12px; color: var(--sub);
  margin-top: 4px;
  line-height: 1.4;
}

.st-features {
  list-style: none;
  padding: 0;
  margin: 0 0 16px;
}
.st-features li {
  display: flex; align-items: flex-start; gap: 10px;
  font-size: 13px; line-height: 1.5;
  padding: 8px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}
.st-features li:last-child { border-bottom: none; }
.st-feature-dot {
  color: #19C37D; font-weight: 800;
  font-size: 14px; flex-shrink: 0;
}

.st-cta {
  width: 100%;
  display: flex; align-items: center; justify-content: center; gap: 6px;
  padding: 13px;
  background: var(--orange, #f7931a);
  color: #000;
  border: none;
  border-radius: 12px;
  font-size: 14px; font-weight: 700;
  cursor: pointer;
  transition: opacity 0.15s;
}
.st-cta:hover { opacity: 0.9; }
.st-cta-arrow { font-size: 16px; }

.st-quick {
  background: var(--card, #1c1c21);
  border: 1px dashed var(--line, #333);
  border-radius: 12px;
  padding: 14px;
}
.st-quick-title {
  font-size: 13px; font-weight: 700;
  margin-bottom: 10px;
}
.st-quick-row {
  display: flex; gap: 8px; flex-wrap: wrap;
}
.st-quick-pill {
  font-size: 12px;
  padding: 7px 12px;
  border-radius: 14px;
  background: rgba(247, 147, 26, 0.12);
  color: var(--orange, #f7931a);
  cursor: pointer;
  transition: background 0.15s;
}
.st-quick-pill:hover { background: rgba(247, 147, 26, 0.2); }
</style>
