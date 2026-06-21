<template>
  <nav class="btm-bar" aria-label="主导航">
    <div class="btm-inner">
      <router-link
        v-for="tab in tabs"
        :key="tab.id"
        :to="tab.route"
        class="btm-tab"
        :class="{
          'btm-tab--active': isActive(tab.id),
          'btm-tab--center': tab.id === 'trade'
        }"
        :aria-label="tab.label"
        :aria-current="isActive(tab.id) ? 'page' : undefined"
        @click="onTap(tab)"
      >
        <!-- 中间交易按钮: 微突出圆形 -->
        <div v-if="tab.id === 'trade'" class="btm-center-ring">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M7 10l5-6 5 6"/><path d="M17 14l-5 6-5-6"/>
          </svg>
        </div>
        <!-- 普通 Tab 图标: 未选描边 / 选中填充 -->
        <div v-else class="btm-icon">
          <!-- 首页 -->
          <svg v-if="tab.id === 'home'" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path v-if="!isActive(tab.id)" d="M3 10.2L12 3l9 7.2V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10.2z"/>
            <path v-else d="M3 10.2L12 3l9 7.2V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10.2z" fill="currentColor"/>
            <path v-if="!isActive(tab.id)" d="M9 21V14h6v7"/>
            <path v-else d="M9 21V14h6v7" stroke="#fff" stroke-width="1.5"/>
          </svg>
          <!-- 行情 -->
          <svg v-if="tab.id === 'markets'" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <template v-if="!isActive(tab.id)">
              <polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/>
              <polyline points="16 7 22 7 22 13"/>
            </template>
            <template v-else>
              <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" stroke-width="2.4"/>
              <polyline points="16 7 22 7 22 13" stroke-width="2.4"/>
            </template>
          </svg>
          <!-- 资产 -->
          <svg v-if="tab.id === 'assets'" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <template v-if="!isActive(tab.id)">
              <rect x="2" y="4" width="20" height="16" rx="2"/>
              <path d="M2 10h20"/>
              <circle cx="17" cy="15" r="1.5"/>
            </template>
            <template v-else>
              <rect x="2" y="4" width="20" height="16" rx="2" fill="currentColor"/>
              <path d="M2 10h20" stroke="#fff" stroke-width="1.5"/>
              <circle cx="17" cy="15" r="1.5" fill="#fff" stroke="none"/>
            </template>
          </svg>
          <!-- 我的 -->
          <svg v-if="tab.id === 'me'" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <template v-if="!isActive(tab.id)">
              <circle cx="12" cy="8" r="4"/>
              <path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>
            </template>
            <template v-else>
              <circle cx="12" cy="8" r="4" fill="currentColor"/>
              <path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" stroke-width="2.2"/>
            </template>
          </svg>
        </div>
        <span class="btm-label">{{ tab.label }}</span>
        <!-- badge 角标 -->
        <span v-if="tab.id === 'trade' && orderBadge > 0" class="btm-badge">{{ orderBadge > 9 ? '9+' : orderBadge }}</span>
      </router-link>
      <!-- 滑动指示器 -->
      <div class="btm-indicator" :style="{ left: indicatorLeft }"></div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, inject, ref, onMounted, onUnmounted, type Ref } from 'vue'
import { useRoute } from 'vue-router'
import { haptic } from '@/utils/haptic'

// 委托数 badge: 从 App provide 注入, 没有就默认 0
const orderBadgeRef = inject<Ref<number>>('orderBadgeCount', ref(0))
const orderBadge = computed(() => orderBadgeRef.value)

// 网络状态
const netOnline = ref(navigator.onLine)
function updateNet() { netOnline.value = navigator.onLine }
// : 原先在 <script setup> 顶层裸调 addEventListener 没 cleanup,
// 多次组件创建会累积 listener (hot-reload / 测试). 改 onMounted + onUnmounted.
onMounted(() => {
  window.addEventListener('online', updateNet)
  window.addEventListener('offline', updateNet)
})
onUnmounted(() => {
  window.removeEventListener('online', updateNet)
  window.removeEventListener('offline', updateNet)
})
const netStatusClass = computed(() => netOnline.value ? 'online' : 'offline')
const netStatusText = computed(() => netOnline.value ? '' : '网络已断开')

const route = useRoute()

const tabs = [
  { id: 'home',    label: '首页', route: '/' },
  { id: 'markets', label: '行情', route: '/markets' },
  { id: 'trade',   label: '交易', route: '/trade' },
  { id: 'assets',  label: '资产', route: '/assets' },
  { id: 'me',      label: '我的', route: '/me' },
]

const isActive = (id: string) => route.name === id

const onTap = (tab: typeof tabs[number]) => {
  if (route.name !== tab.id) haptic.tap()
}

const indicatorLeft = computed(() => {
  const idx = tabs.findIndex(t => t.id === route.name)
  if (idx < 0) return '10%'
  return `${idx * 20 + 10}%`
})
</script>

<style scoped>
/*
 * BottomNavBar
 *
 * 布局模型 (所有 tab 完全统一，含中间按钮):
 *   ┌────────────────────────────────────────────────┐ ← 0.5px 分割线
 *   │  6px  padding-top                              │
 *   │  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ │
 *   │  │ 24px │ │ 24px │ │ 30px │ │ 24px │ │ 24px │ │ ← 图标区 (中间 30px ring)
 *   │  │ icon │ │ icon │ │ ring │ │ icon │ │ icon │ │
 *   │  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘ │
 *   │  2px  gap                                      │
 *   │  ──10px── ──10px── ──10px── ──10px── ──10px── │ ← label 统一基线
 *   │  6px  padding-bottom                           │
 *   │                                                │
 *   │  var(--sab) safe-area                          │
 *   └────────────────────────────────────────────────┘
 *
 * 总高: 6 + 30 + 2 + 10 + 6 = 54px (不含 safe-area)
 * 触控: 每个 cell 宽 = 屏宽/5 ≈ 75px, 高 = 54px → 满足 44×44 最小触控
 */

/* ===== 容器 ===== */
.btm-bar {
  position: fixed;
  left: 0; right: 0; bottom: 0;
  z-index: 100;
  /* 修 (PWA 沉浸式 v10): padding-bottom 收紧到 16-20px, 避免 iOS 34px home indicator
     全留白看着像"导航没贴底". 对照 Apple Music / Photos / Maps 原生 tabbar, 实际
     视觉间距 16-20px 即可避开 home indicator 手势区, 不必填满 env() 34px.
     min(value, 20px) 限制最大留 20px. 浏览器 .is-browser 完全置 0. */
  padding-bottom: min(max(env(safe-area-inset-bottom, 0px), var(--sab, 0px)), 20px);
  /* 修 (PWA 沉浸式 v2): 改纯实色, 去掉 backdrop-blur.
     iOS 在 standalone 模式下对 半透明+blur 的米黄会视觉亮化成淡白色,
     即使从主屏图标启动也呈现"白边". 直接实色 #FAFAFA 与 body / safe-area 完全 1:1. */
  background: #FAFAFA;
  border-top: 0.5px solid rgba(0, 0, 0, 0.06);
}

/* 浏览器模式无 home indicator 不留 padding. PWA / Capacitor native 用上面 .btm-bar 的 max() 三重保险. */
.is-browser .btm-bar  { padding-bottom: 0; }

/* ===== 内层网格: 5 列等宽，stretch 让每个 tab 撞满整个 cell ===== */
.btm-inner {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  height: 54px;
  position: relative;
}

/* ===== 单个 Tab: 统一 flex 结构 ===== */
.btm-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;      /* 垂直居中所有内容 */
  gap: 2px;                     /* icon ↔ label 间距 */
  padding: 6px 0;               /* 上下 padding 确保留白 */
  text-decoration: none;
  color: #8e8e93;               /* iOS 系统灰 */
  -webkit-tap-highlight-color: transparent;
  transition: color 0.15s ease;
  cursor: pointer;
}

.btm-tab--active {
  color: #1E2329;
}

/* ===== 普通图标槽: 固定 24×24, 图标居中 ===== */
.btm-icon {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 选中弹动 */
.btm-tab--active .btm-icon {
  animation: ico-pop 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes ico-pop {
  0%  { transform: scale(0.82); }
  55% { transform: scale(1.1); }
  100%{ transform: scale(1); }
}

/* ===== Label: 统一规格, 基线自然对齐 ===== */
.btm-label {
  font-size: 10px;
  line-height: 1;
  font-weight: 500;
  letter-spacing: 0.01em;
  white-space: nowrap;
}

.btm-tab--active .btm-label {
  font-weight: 600;
}

/* ===== 中间交易按钮 (内联风格: 不凸出, 色块区分) ===== */
/* 和其他 tab 共享同样的 flex 结构 + padding, 不用 margin-top 偏移 */
.btm-center-ring {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #ffffff;
  box-shadow: 0 1px 4px rgba(247, 147, 26, 0.13);
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

/* 按下缩放 */
.btm-tab--center:active .btm-center-ring {
  transform: scale(0.9);
  box-shadow: 0 0 2px rgba(247, 147, 26, 0.15);
}

/* 选中态: 深色 ring */
.btm-tab--center.btm-tab--active .btm-center-ring {
  background: #1E2329;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
}

/* 选中弹动 (center 单独, 因为它不用 .btm-icon) */
.btm-tab--center.btm-tab--active .btm-center-ring {
  animation: ico-pop 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}

/* 中间 label 颜色 */
.btm-tab--center .btm-label {
  color: var(--orange, #F7931A);
  font-weight: 600;
}
.btm-tab--center.btm-tab--active .btm-label {
  color: #1E2329;
}

/* ===== 暗黑模式: 统一走 .theme-dark class，不用 @media ===== */
:global(html.theme-dark) .btm-bar {
  background: rgba(18, 18, 20, 0.94);
  border-top-color: rgba(255, 255, 255, 0.08);
}
:global(html.theme-dark) .btm-tab          { color: #636366; }
:global(html.theme-dark) .btm-tab--active  { color: #ffffff; }

:global(html.theme-dark) .btm-center-ring {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  box-shadow: 0 1px 6px rgba(41, 121, 255, 0.3);
}
:global(html.theme-dark) .btm-tab--center.btm-tab--active .btm-center-ring {
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
  color: #1E2329;
  box-shadow: 0 1px 4px rgba(255, 255, 255, 0.15);
}

:global(html.theme-dark) .btm-tab--center .btm-label          { color: #5b8dff; }
:global(html.theme-dark) .btm-tab--center.btm-tab--active .btm-label { color: #ffffff; }

:global(html.theme-dark) .btm-indicator { background: #ffffff; }

/* ===== 滑动指示器 ===== */
.btm-indicator {
  position: absolute;
  top: 2px;
  width: 16px;
  height: 3px;
  border-radius: 2px;
  background: #1E2329;
  transform: translateX(-50%);
  transition: left 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  pointer-events: none;
}

/* Badge 角标 */
.btm-badge {
  position: absolute;
  top: 2px;
  right: calc(50% - 18px);
  min-width: 16px;
  height: 16px;
  border-radius: 8px;
  background: #F45B73;
  color: #fff;
  font-size: 9px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
  line-height: 1;
  pointer-events: none;
}

/* 网络状态指示器 */
.net-indicator {
  display: none;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 3px 0;
  font-size: 10px;
  font-weight: 700;
}
.net-indicator.offline {
  display: flex;
  background: #F45B73;
  color: #fff;
}
.net-dot {
  width: 6px; height: 6px; border-radius: 50%;
  background: #fff;
  animation: net-blink 1.2s infinite;
}
@keyframes net-blink { 0%,100%{opacity:1} 50%{opacity:0.3} }
</style>
