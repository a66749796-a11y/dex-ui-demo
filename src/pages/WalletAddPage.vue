<template>
  <!-- 添加钱包独立页 — 4 选项 (创建/导入/硬件/观察).
       入口: WalletSwitchPage 底部"添加钱包"绿 pill → router.push('/wallet/add-wallet')
       视觉: 白底 + 顶栏‹ + 大字标题"添加钱包" + 4 选项行 (icon + 主标题 + 副标题 + ›)
       路由: /wallet/add-wallet
       每个选项跳到对应已有路由 (/wallet/create | /wallet/import | /wallet/hardware | /wallet/watch/add) -->
  <div class="scope-wa">
    <!-- 顶栏 (极简: 仅 ‹ 返回, 无标题, 无右 icon) -->
    <header class="wa-top">
      <button class="wa-back" type="button" :aria-label="t('nav.back', '返回')" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
      </button>
    </header>

    <!-- 大字标题 -->
    <h1 class="wa-title">{{ t('walletAdd.title', '添加钱包') }}</h1>

    <!-- 4 选项 -->
    <ul class="wa-list">
      <li
        v-for="opt in options"
        :key="opt.id"
        class="wa-item"
        @click="onPick(opt)"
      >
        <span class="wa-icon" v-html="opt.icon"></span>
        <div class="wa-info">
          <div class="wa-item-title">{{ opt.title }}</div>
          <div class="wa-item-desc">{{ opt.desc }}</div>
        </div>
        <span class="wa-arrow">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { haptic } from '@/utils/haptic'
import { useT } from '@/i18n'

const { t } = useT()
const router = useRouter()
const route = useRoute()

interface Option {
  id: string
  title: string
  desc: string
  icon: string  // SVG 字符串 (line-style icon)
  to: string
}

// 4 选项顺序: 创建 / 导入 / 硬件 / 观察
const options: Option[] = [
  {
    id: 'create',
    title: t('walletAdd.create_title', '创建钱包'),
    desc: t('walletAdd.create_desc', '创建新的助记词钱包'),
    icon: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><circle cx="12" cy="14" r="1.5"/><path d="M12 12.5v3"/></svg>`,
    to: '/wallet/create',
  },
  {
    id: 'import',
    title: t('walletAdd.import_title', '导入钱包'),
    desc: t('walletAdd.import_desc', '使用助记词或私钥导入'),
    icon: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><polyline points="9 13 12 16 15 13"/><line x1="12" y1="13" x2="12" y2="17"/></svg>`,
    to: '/wallet/import',
  },
  {
    id: 'hardware',
    title: t('walletAdd.hardware_title', '连接硬件钱包'),
    desc: t('walletAdd.hardware_desc', '通过蓝牙或二维码连接'),
    icon: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3" width="12" height="18" rx="2"/><line x1="9" y1="7" x2="15" y2="7"/><circle cx="12" cy="17" r="1"/></svg>`,
    to: '/wallet/hardware',
  },
  {
    id: 'watch',
    title: t('walletAdd.watch_title', '使用观察钱包'),
    desc: t('walletAdd.watch_desc', '追踪其他钱包的资产动态'),
    icon: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2"/><circle cx="12" cy="12.5" r="3"/><circle cx="12" cy="12.5" r="1" fill="currentColor"/></svg>`,
    to: '/wallet/watch/add',
  },
]

function onPick(opt: Option) {
  haptic.tap()
  router.push(opt.to)
}

function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}
</script>

<style scoped>
.scope-wa {
  --bg: #FFFFFF;
  --ink: #000000;
  --muted: #999999;
  --line: rgba(0, 0, 0, 0.06);
  --fill: #F5F5F5;
  background: var(--bg);
  color: var(--ink);
  min-height: 100vh;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  padding: 0 0 env(safe-area-inset-bottom, 0);
}

/* 顶栏: 极简, 仅 ‹ */
.wa-top {
  display: flex;
  align-items: center;
  height: 52px;
  padding: 0 8px;
}
.wa-back {
  width: 40px; height: 40px;
  border: 0;
  background: transparent;
  color: var(--ink);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition: background 0.15s;
}
.wa-back:hover { background: var(--fill); }
.wa-back:active { transform: scale(0.94); }

/* 大字标题 */
.wa-title {
  margin: 8px 24px 24px;
  font-size: 28px;
  font-weight: 800;
  color: var(--ink);
  line-height: 1.2;
}

/* 4 选项列表 */
.wa-list {
  list-style: none;
  margin: 0;
  padding: 0 0;
}
.wa-item {
  display: grid;
  grid-template-columns: 56px 1fr 24px;
  align-items: center;
  gap: 4px;
  padding: 16px 24px;
  cursor: pointer;
  transition: background 0.15s;
}
.wa-item:hover { background: rgba(0, 0, 0, 0.03); }
.wa-item:active { transform: scale(0.99); }
.wa-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  color: var(--ink);
}
.wa-icon :deep(svg) { display: block; }
.wa-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.wa-item-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--ink);
  margin-bottom: 4px;
  line-height: 1.3;
}
.wa-item-desc {
  font-size: 13px;
  color: var(--muted);
  line-height: 1.35;
}
.wa-arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  width: 24px;
  height: 24px;
  opacity: 0.6;
}
</style>
