<!--
  EmptyState.vue — 统一空状态组件 (品质打磨 v2)

  使用场景:
  - 列表无数据 (无订单/无铭文/无地址)
  - 搜索无结果
  - 网络错误 / 后端不可达
  - 未连接钱包

  设计原则:
  - 统一图标尺寸 (44px) / 文字层级 / 间距, 跨页面视觉一致
  - 内置 4 种变体 (preset), 也可通过 slot 完全自定义
  - 内置 i18n 默认文案 (用户可 override)

  Props:
  - preset: 预设变体 (search / list / error / connect / custom)
  - icon:    SVG path 自定义 (优先于 preset)
  - title:   主标题 (优先于 preset)
  - desc:    副描述
  - actionLabel:  按钮文字
  - actionTo:     按钮路由 (vue-router push)
  - actionFn:     按钮自定义点击 (优先于 actionTo)

  Slots:
  - icon:    替代图标
  - title:   替代标题
  - desc:    替代描述
  - action:  替代按钮 (用于多按钮)

  示例:
    <EmptyState preset="list" title="还没有订单" desc="去市场看看吧" actionLabel="去市场" actionTo="/markets" />
    <EmptyState preset="error" desc="后端连接失败, 请稍后重试" actionLabel="重试" :actionFn="reload" />
    <EmptyState preset="search" title="无匹配结果" />
-->
<template>
  <div class="empty-state" :class="`empty-state--${preset}`">
    <slot name="icon">
      <!-- 插画模式 (.8): 5 个预置彩色 SVG, 比单线 icon 更暖更友好 -->
      <div v-if="illustration && illustrationSvg" class="empty-illustration" v-html="sanitizeSvgFragment(illustrationSvg)"></div>
      <!-- 单线 icon 兜底 (兼容原 4 preset) -->
      <svg
        v-else-if="iconPath || presetIcon"
        class="empty-svg"
        viewBox="0 0 24 24"
        :width="iconSize"
        :height="iconSize"
        fill="none"
        stroke="currentColor"
        stroke-width="1.4"
        stroke-linecap="round"
        stroke-linejoin="round"
        v-html="sanitizeSvgFragment(iconPath || presetIcon)"
      ></svg>
    </slot>

    <div class="empty-title">
      <slot name="title">{{ resolvedTitle }}</slot>
    </div>

    <div v-if="resolvedDesc || $slots.desc" class="empty-sub">
      <slot name="desc">{{ resolvedDesc }}</slot>
    </div>

    <slot name="action">
      <button
        v-if="actionLabel"
        class="empty-action"
        @click="onAction"
      >{{ actionLabel }}</button>
    </slot>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { sanitizeSvgFragment } from '@/utils/sanitizeSvg'

type Preset = 'search' | 'list' | 'error' | 'connect' | 'custom'
// .8 插画名: wallet-empty (空钱包) / no-orders (无订单) / searching (搜寻) / connecting (连接) / error-bot (失败)
type Illustration = 'wallet-empty' | 'no-orders' | 'searching' | 'connecting' | 'error-bot'

const props = withDefaults(defineProps<{
  preset?: Preset
  iconPath?: string
  iconSize?: number
  /** 插画名 (优先级高于 preset 的 single icon, .8) */
  illustration?: Illustration
  title?: string
  desc?: string
  actionLabel?: string
  actionTo?: string
  actionFn?: () => void
}>(), {
  preset: 'list',
  iconSize: 44,
})

const router = useRouter()

// 预设图标 SVG path (与 通用风格一致)
const presetIcon = computed(() => {
  switch (props.preset) {
    case 'search':
      // 放大镜
      return '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>'
    case 'list':
      // 空列表
      return '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="9" x2="15" y2="9"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/>'
    case 'error':
      // 警告三角
      return '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>'
    case 'connect':
      // 钱包连接
      return '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>'
    default:
      return ''
  }
})

// 5 个预置插画 SVG (120x120, DEMO 暖黄主调 + 灰副色, .8)
// 设计: 平面化几何 + 1 个动效装饰小元素 (CSS keyframes 慢漂浮)
const illustrationSvg = computed(() => {
  switch (props.illustration) {
    case 'wallet-empty':
      // 空钱包 + 一根羽毛飘 (0 资产)
      return `
        <svg viewBox="0 0 120 120" width="120" height="120" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="60" cy="105" rx="34" ry="4" fill="rgba(0,0,0,0.05)"/>
          <rect x="22" y="44" width="76" height="50" rx="8" fill="var(--dex-yellow-soft, #F5F5F5)" stroke="var(--dex-yellow, #F7931A)" stroke-width="2"/>
          <path d="M22 56h76" stroke="var(--dex-yellow, #F7931A)" stroke-width="2"/>
          <circle cx="84" cy="68" r="5" fill="var(--dex-yellow, #F7931A)"/>
          <circle cx="84" cy="68" r="2" fill="var(--dex-orange-dark, #C76E0A)"/>
          <text x="60" y="86" font-size="9" fill="var(--color-sub, #9C8270)" text-anchor="middle" font-weight="700">EMPTY</text>
          <g class="es-float">
            <path d="M40 28 Q42 22 50 22 Q56 22 56 30 Q56 34 50 38" fill="none" stroke="var(--dex-orange, #F7931A)" stroke-width="1.6" stroke-linecap="round"/>
            <line x1="48" y1="30" x2="44" y2="34" stroke="var(--dex-orange, #F7931A)" stroke-width="1.4" stroke-linecap="round"/>
            <line x1="50" y1="32" x2="46" y2="36" stroke="var(--dex-orange, #F7931A)" stroke-width="1.4" stroke-linecap="round"/>
          </g>
        </svg>`
    case 'no-orders':
      // 空购物袋 + 几个气泡
      return `
        <svg viewBox="0 0 120 120" width="120" height="120" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="60" cy="105" rx="32" ry="4" fill="rgba(0,0,0,0.05)"/>
          <path d="M30 50 L36 100 H84 L90 50 Z" fill="var(--dex-yellow-soft, #F5F5F5)" stroke="var(--dex-yellow, #F7931A)" stroke-width="2" stroke-linejoin="round"/>
          <path d="M44 50 V42 a16 16 0 0 1 32 0 V50" fill="none" stroke="var(--dex-orange, #F7931A)" stroke-width="2" stroke-linecap="round"/>
          <line x1="30" y1="60" x2="90" y2="60" stroke="var(--dex-yellow, #F7931A)" stroke-width="1.4" stroke-dasharray="3 3"/>
          <g class="es-float">
            <circle cx="22" cy="32" r="4" fill="var(--dex-yellow, #F7931A)" opacity="0.7"/>
            <circle cx="98" cy="38" r="3" fill="var(--dex-orange, #F7931A)" opacity="0.6"/>
            <circle cx="14" cy="58" r="2.5" fill="var(--dex-yellow, #F7931A)" opacity="0.5"/>
          </g>
        </svg>`
    case 'searching':
      // 望远镜 + 星星 (搜寻中)
      return `
        <svg viewBox="0 0 120 120" width="120" height="120" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="60" cy="105" rx="30" ry="4" fill="rgba(0,0,0,0.05)"/>
          <circle cx="52" cy="56" r="22" fill="var(--dex-yellow-soft, #F5F5F5)" stroke="var(--dex-yellow, #F7931A)" stroke-width="2.5"/>
          <circle cx="52" cy="56" r="14" fill="var(--color-card, #fff)" stroke="var(--dex-orange, #F7931A)" stroke-width="1.5"/>
          <circle cx="48" cy="52" r="4" fill="var(--dex-yellow, #F7931A)" opacity="0.5"/>
          <line x1="68" y1="72" x2="92" y2="96" stroke="var(--dex-orange-dark, #C76E0A)" stroke-width="6" stroke-linecap="round"/>
          <line x1="68" y1="72" x2="92" y2="96" stroke="var(--dex-yellow, #F7931A)" stroke-width="2.5" stroke-linecap="round"/>
          <g class="es-float">
            <path d="M88 22 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 l4 -1.5 z" fill="var(--dex-orange, #F7931A)"/>
            <path d="M22 36 l1 2.5 l2.5 1 l-2.5 1 l-1 2.5 l-1 -2.5 l-2.5 -1 l2.5 -1 z" fill="var(--dex-yellow, #F7931A)"/>
          </g>
        </svg>`
    case 'connecting':
      // 插头 + 插座 (未连接)
      return `
        <svg viewBox="0 0 120 120" width="120" height="120" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="60" cy="105" rx="32" ry="4" fill="rgba(0,0,0,0.05)"/>
          <rect x="14" y="44" width="36" height="32" rx="6" fill="var(--dex-yellow-soft, #F5F5F5)" stroke="var(--dex-yellow, #F7931A)" stroke-width="2"/>
          <circle cx="26" cy="56" r="2.5" fill="var(--dex-orange-dark, #C76E0A)"/>
          <circle cx="38" cy="56" r="2.5" fill="var(--dex-orange-dark, #C76E0A)"/>
          <rect x="22" y="64" width="20" height="6" rx="1" fill="var(--dex-orange, #F7931A)"/>
          <line x1="50" y1="60" x2="70" y2="60" stroke="var(--color-sub, #9C8270)" stroke-width="2" stroke-dasharray="3 3"/>
          <rect x="70" y="44" width="36" height="32" rx="6" fill="var(--color-card, #fff)" stroke="var(--dex-orange, #F7931A)" stroke-width="2"/>
          <rect x="78" y="56" width="4" height="8" rx="1" fill="var(--dex-orange-dark, #C76E0A)"/>
          <rect x="88" y="56" width="4" height="8" rx="1" fill="var(--dex-orange-dark, #C76E0A)"/>
          <g class="es-float">
            <path d="M60 30 l3 6 l-2 0 l3 6 l-7 -8 l3 0 z" fill="var(--dex-yellow, #F7931A)"/>
          </g>
        </svg>`
    case 'error-bot':
      // 机器人 + 错误圆圈 (出问题啦)
      return `
        <svg viewBox="0 0 120 120" width="120" height="120" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="60" cy="105" rx="32" ry="4" fill="rgba(0,0,0,0.05)"/>
          <rect x="36" y="36" width="48" height="56" rx="10" fill="var(--dex-yellow-soft, #F5F5F5)" stroke="var(--dex-yellow, #F7931A)" stroke-width="2.5"/>
          <line x1="60" y1="22" x2="60" y2="36" stroke="var(--dex-orange-dark, #C76E0A)" stroke-width="2" stroke-linecap="round"/>
          <circle cx="60" cy="20" r="3" fill="var(--red, #f45b73)"/>
          <line x1="48" y1="56" x2="52" y2="60" stroke="var(--dex-orange-dark, #C76E0A)" stroke-width="2.5" stroke-linecap="round"/>
          <line x1="52" y1="56" x2="48" y2="60" stroke="var(--dex-orange-dark, #C76E0A)" stroke-width="2.5" stroke-linecap="round"/>
          <line x1="68" y1="56" x2="72" y2="60" stroke="var(--dex-orange-dark, #C76E0A)" stroke-width="2.5" stroke-linecap="round"/>
          <line x1="72" y1="56" x2="68" y2="60" stroke="var(--dex-orange-dark, #C76E0A)" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M50 76 Q60 70 70 76" fill="none" stroke="var(--color-sub, #9C8270)" stroke-width="2" stroke-linecap="round"/>
          <g class="es-float">
            <circle cx="92" cy="38" r="10" fill="var(--red, #f45b73)" opacity="0.85"/>
            <line x1="86" y1="38" x2="98" y2="38" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
          </g>
        </svg>`
    default:
      return ''
  }
})

// 预设默认文案 (用户传了 title 就 override)
const resolvedTitle = computed(() => {
  if (props.title) return props.title
  switch (props.preset) {
    case 'search': return '无匹配结果'
    case 'list':   return '暂无数据'
    case 'error':  return '加载失败'
    case 'connect':return '未连接钱包'
    default:       return ''
  }
})

const resolvedDesc = computed(() => {
  if (props.desc) return props.desc
  switch (props.preset) {
    case 'search': return '换个关键词试试'
    case 'error':  return '请检查网络后重试'
    case 'connect':return '导入或创建钱包后查看'
    default:       return ''
  }
})

function onAction() {
  if (props.actionFn) {
    props.actionFn()
  } else if (props.actionTo) {
    router.push(props.actionTo)
  }
}
</script>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 24px;
  text-align: center;
  color: var(--sub, #707A8A);
}

.empty-svg {
  color: var(--sub, #707A8A);
  margin-bottom: 12px;
  opacity: 0.4;
}

/* 插画 (.8): 用 DEMO token 不是灰色 icon, 装饰元素慢漂浮 */
.empty-illustration {
  display: inline-block;
  width: 120px;
  height: 120px;
  margin-bottom: 14px;
  line-height: 0;
}
.empty-illustration :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
}
.empty-illustration :deep(.es-float) {
  transform-origin: center;
  animation: empty-float 2.6s ease-in-out infinite;
  transform-box: fill-box;
}
@keyframes empty-float {
  0%, 100% { transform: translateY(0) rotate(0deg); }
  50%      { transform: translateY(-3px) rotate(2deg); }
}
@media (prefers-reduced-motion: reduce) {
  .empty-illustration :deep(.es-float) { animation: none; }
}

.empty-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text, #f5f5f5);
  margin-bottom: 4px;
}

.empty-sub {
  font-size: 12px;
  color: var(--sub, #707A8A);
  line-height: 1.5;
  max-width: 240px;
  margin: 0 auto;
}

.empty-action {
  margin-top: 16px;
  padding: 8px 20px;
  border: 1px solid var(--orange, #f7931a);
  border-radius: 8px;
  background: transparent;
  color: var(--orange, #f7931a);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.empty-action:hover {
  background: rgba(247, 147, 26, 0.1);
}

/* 错误变体 用红色 */
.empty-state--error .empty-svg {
  color: #F45B73;
  opacity: 0.5;
}
.empty-state--error .empty-action {
  border-color: #F45B73;
  color: #F45B73;
}
.empty-state--error .empty-action:hover {
  background: rgba(244, 91, 115, 0.1);
}

/* 连接变体 用蓝色 */
.empty-state--connect .empty-svg {
  color: #707A8A;
  opacity: 0.5;
}
</style>
