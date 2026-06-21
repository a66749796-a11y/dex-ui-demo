<!--
  BtcButton.vue — 全局统一按钮原子件
  通用交易所按钮规格

  Props:
  - variant: 'primary' (DEMO 黄底) | 'buy' (绿涨) | 'sell' (红跌) | 'ghost' (透明边框) | 'danger' (红底) | 'soft' (浅黄底)
  - size: 'sm' (32) | 'md' (40) | 'lg' (48)
  - loading: 内嵌 spinner, 文字隐藏, 禁止点击
  - disabled: 不响应点击, opacity 0.4
  - block: 撑满父容器宽度
  - icon-left / icon-right (slot)

  内置:
  - :active 时 transform: scale(.97) + 阴影压扁
  - 点击自动触发 haptic.tap()
  - loading 时按钮宽度不抖 (绝对定位 spinner)
-->
<template>
  <button
    class="btc-btn"
    :class="[`btc-btn--${variant}`, `btc-btn--${size}`, { 'btc-btn--block': block, 'btc-btn--loading': loading }]"
    :disabled="disabled || loading"
    @click="onClick"
  >
    <span class="btc-btn-content" :class="{ hidden: loading }">
      <slot name="icon-left" />
      <slot />
      <slot name="icon-right" />
    </span>
    <span v-if="loading" class="btc-btn-spinner" :class="`btc-btn-spinner--${variant}`"></span>
  </button>
</template>

<script setup lang="ts">
import { haptic } from '@/utils/haptic'

const props = withDefaults(defineProps<{
  variant?: 'primary' | 'buy' | 'sell' | 'ghost' | 'danger' | 'soft'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  disabled?: boolean
  block?: boolean
  /** 关闭 haptic (默认 true 触发) */
  noHaptic?: boolean
}>(), {
  variant: 'primary',
  size: 'md',
  loading: false,
  disabled: false,
  block: false,
  noHaptic: false,
})

const emit = defineEmits<{
  (e: 'click', ev: MouseEvent): void
}>()

function onClick(ev: MouseEvent) {
  if (props.disabled || props.loading) return
  if (!props.noHaptic) haptic.tap()
  emit('click', ev)
}
</script>

<style scoped>
.btc-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: none;
  border-radius: 10px;
  font-family: inherit;
  font-weight: 700;
  letter-spacing: 0.3px;
  cursor: pointer;
  user-select: none;
  position: relative;
  transition: transform 0.12s ease, background-color 0.15s, box-shadow 0.15s, opacity 0.15s;
  -webkit-tap-highlight-color: transparent;
  white-space: nowrap;
}

.btc-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.btc-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btc-btn--block {
  width: 100%;
}

/* ===== 尺寸 ===== */
.btc-btn--sm { height: 32px; padding: 0 12px; font-size: 12px; }
.btc-btn--md { height: 40px; padding: 0 16px; font-size: 14px; }
.btc-btn--lg { height: 48px; padding: 0 20px; font-size: 16px; }

/* ===== variant: primary (DEMO 主品牌黄) ===== */
.btc-btn--primary {
  background: var(--dex-yellow);
  color: var(--color-text);
  box-shadow: 0 2px 6px rgba(247, 147, 26, 0.13);
}
.btc-btn--primary:hover:not(:disabled) {
  background: var(--dex-yellow-light);
  box-shadow: 0 4px 10px rgba(247, 147, 26, 0.16);
}
.btc-btn--primary:active:not(:disabled) {
  box-shadow: 0 1px 3px rgba(247, 147, 26, 0.2);
}

/* ===== variant: buy (上涨绿) ===== */
.btc-btn--buy {
  background: var(--green);
  color: #fff;
  box-shadow: 0 2px 6px rgba(25, 195, 125, 0.25);
}
.btc-btn--buy:hover:not(:disabled) {
  background: #15a96b;
  box-shadow: 0 4px 10px rgba(25, 195, 125, 0.32);
}

/* ===== variant: sell (下跌红) ===== */
.btc-btn--sell {
  background: var(--red);
  color: #fff;
  box-shadow: 0 2px 6px rgba(244, 91, 115, 0.25);
}
.btc-btn--sell:hover:not(:disabled) {
  background: #e0445e;
  box-shadow: 0 4px 10px rgba(244, 91, 115, 0.32);
}

/* ===== variant: ghost (透明边框) ===== */
.btc-btn--ghost {
  background: transparent;
  color: var(--color-text);
  border: 1px solid var(--color-line);
}
.btc-btn--ghost:hover:not(:disabled) {
  background: var(--dex-yellow-soft);
  border-color: var(--dex-yellow);
}

/* ===== variant: danger (红底, 危险操作) ===== */
.btc-btn--danger {
  background: var(--red);
  color: #fff;
}
.btc-btn--danger:hover:not(:disabled) {
  background: #e0445e;
}

/* ===== variant: soft (浅黄底, 次级动作) ===== */
.btc-btn--soft {
  background: var(--dex-yellow-soft);
  color: var(--dex-orange-dark);
}
.btc-btn--soft:hover:not(:disabled) {
  background: var(--dex-yellow-light);
}

/* ===== loading 状态 ===== */
.btc-btn-content {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: opacity 0.12s;
}
.btc-btn-content.hidden {
  opacity: 0;
}

.btc-btn-spinner {
  position: absolute;
  width: 16px;
  height: 16px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: btc-btn-spin 0.7s linear infinite;
}
.btc-btn-spinner--primary,
.btc-btn-spinner--soft { color: var(--color-text); }
.btc-btn-spinner--buy,
.btc-btn-spinner--sell,
.btc-btn-spinner--danger { color: #fff; }
.btc-btn-spinner--ghost { color: var(--color-text); }

@keyframes btc-btn-spin {
  to { transform: rotate(360deg); }
}
</style>
