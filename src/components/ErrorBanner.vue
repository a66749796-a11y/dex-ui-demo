<!--
  ErrorBanner.vue — 统一错误/警告/信息横幅 (品质打磨 v2)

  使用场景:
  - 表单验证错误内联提示 (上方/下方)
  - 网络请求失败提示 (可重试)
  - 安全警告 (硬件钱包未连接 / 助记词风险)
  - 信息提示 (新功能引导 / 系统通知)

  设计原则:
  - 4 种 severity (error / warn / info / success), 对应不同色彩
  - 可关闭 (closable) + 可重试 (retry action)
  - 内联式 (非 toast), 适合需要持续显示的场景
  - 默认含图标, 与主流一致

  Props:
  - severity: 'error' | 'warn' | 'info' | 'success' (默认 error)
  - title:    主标题
  - message:  描述文字
  - closable: 是否可关闭 (默认 false)
  - retryLabel: 重试按钮文字 (传了就显示)
  - icon:     自定义图标 SVG path (覆盖默认)

  Events:
  - close   关闭事件
  - retry   重试事件

  Slots:
  - default 自定义 message 内容
  - action  自定义 action 区 (右侧按钮)

  示例:
    <ErrorBanner severity="error" title="网络错误" message="请检查后端连接" retry-label="重试" @retry="reload" />
    <ErrorBanner severity="warn" message="硬件钱包未连接, 请确认设备已开机" closable @close="dismissed=true" />
    <ErrorBanner severity="info" message="新功能: 路由切换动画已启用" />
-->
<template>
  <div v-if="!hidden" class="error-banner" :class="`error-banner--${severity}`">
    <svg
      class="eb-icon"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      v-html="sanitizeSvgFragment(icon || presetIcon)"
    ></svg>

    <div class="eb-text">
      <div v-if="title" class="eb-title">{{ title }}</div>
      <div v-if="message || $slots.default" class="eb-message">
        <slot>{{ message }}</slot>
      </div>
    </div>

    <slot name="action">
      <button
        v-if="retryLabel"
        class="eb-action eb-retry"
        @click="$emit('retry')"
      >{{ retryLabel }}</button>
    </slot>

    <button
      v-if="closable"
      class="eb-close"
      @click="onClose"
      aria-label="关闭"
    >
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
        <line x1="18" y1="6" x2="6" y2="18"/>
        <line x1="6" y1="6" x2="18" y2="18"/>
      </svg>
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { sanitizeSvgFragment } from '@/utils/sanitizeSvg'

type Severity = 'error' | 'warn' | 'info' | 'success'

const props = withDefaults(defineProps<{
  severity?: Severity
  title?: string
  message?: string
  closable?: boolean
  retryLabel?: string
  icon?: string
}>(), {
  severity: 'error',
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'retry'): void
}>()

const hidden = ref(false)

const presetIcon = computed(() => {
  switch (props.severity) {
    case 'error':
      // 圆 X
      return '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>'
    case 'warn':
      // 三角警告
      return '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>'
    case 'info':
      // 圆 i
      return '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>'
    case 'success':
      // 圆勾
      return '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'
    default:
      return ''
  }
})

function onClose() {
  hidden.value = true
  emit('close')
}
</script>

<style scoped>
.error-banner {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.5;
  border: 1px solid transparent;
  margin: 8px 0;
}

.eb-icon {
  flex-shrink: 0;
  margin-top: 1px;
}
.eb-text {
  flex: 1;
  min-width: 0;
}
.eb-title {
  font-weight: 700;
  margin-bottom: 2px;
}
.eb-message {
  word-break: break-word;
}

.eb-action {
  flex-shrink: 0;
  padding: 4px 12px;
  font-size: 12px;
  font-weight: 600;
  border-radius: 6px;
  border: 1px solid currentColor;
  background: transparent;
  color: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: opacity 0.15s;
}
.eb-action:hover {
  opacity: 0.7;
}

.eb-close {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0.6;
  transition: opacity 0.15s;
}
.eb-close:hover {
  opacity: 1;
}

/* === error 红色 === */
.error-banner--error {
  background: rgba(244, 91, 115, 0.10);
  border-color: rgba(244, 91, 115, 0.30);
  color: #F45B73;
}

/* === warn 橙色 === */
.error-banner--warn {
  background: rgba(255, 152, 0, 0.10);
  border-color: rgba(255, 152, 0, 0.30);
  color: #F7931A;
}

/* === info 蓝色 === */
.error-banner--info {
  background: rgba(247, 147, 26, 0.10);
  border-color: rgba(247, 147, 26, 0.30);
  color: #707A8A;
}

/* === success 绿色 === */
.error-banner--success {
  background: rgba(25, 195, 125, 0.10);
  border-color: rgba(25, 195, 125, 0.30);
  color: #19C37D;
}
</style>
