<!--
  NetworkBanner.vue — 顶部网络状态条
  通用 离线时顶部红条 + 恢复时绿条闪烁
  - 离线: sticky 红条 "无网络连接", 不消失
  - 恢复: 绿条 "✓ 已恢复" 持 2.5s 自动隐藏
-->
<template>
  <transition name="net-banner">
    <div
      v-if="!online || justRecovered"
      class="net-banner"
      :class="[online ? 'recovered' : 'offline']"
      role="status"
      aria-live="polite"
    >
      <span v-if="!online" class="net-banner-icon">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M1 1l22 22"/>
          <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/>
          <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/>
          <path d="M10.71 5.05A16 16 0 0 1 22.58 9"/>
          <path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/>
          <path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
          <line x1="12" y1="20" x2="12.01" y2="20"/>
        </svg>
        <span>网络连接已断开, 请检查网络</span>
      </span>
      <span v-else class="net-banner-icon">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
        <span>网络已恢复</span>
      </span>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { useNetworkStatus } from '@/composables/useNetworkStatus'

const { online, justRecovered } = useNetworkStatus()
</script>

<style scoped>
.net-banner {
  position: fixed;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10100;
  padding: 6px 14px;
  border-radius: 0 0 10px 10px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.3px;
  display: flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  pointer-events: none;
}

.net-banner-icon {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.net-banner.offline {
  background: var(--red, #f45b73);
  color: #fff;
}

.net-banner.recovered {
  background: var(--green, #19c37d);
  color: #fff;
}

.net-banner-enter-active,
.net-banner-leave-active {
  transition: transform 0.25s ease, opacity 0.25s ease;
}

.net-banner-enter-from,
.net-banner-leave-to {
  transform: translate(-50%, -100%);
  opacity: 0;
}
</style>
