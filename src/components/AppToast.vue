<template>
  <!-- 固定在顶部, 不影响主内容布局; 关闭后自动从 DOM 移除. -->
  <Teleport to="body">
    <!-- : a11y — screen reader 朗读. error/warn 用 assertive (打断), success/info 用 polite (等待空闲). -->
    <transition-group name="toast" tag="div" class="toast-stack" role="region" aria-label="通知提示">
      <div
        v-for="t in store.items"
        :key="t.id"
        class="toast"
        :class="[`toast--${t.kind}`, { 'toast--has-action': !!t.action }]"
        :role="t.kind === 'error' || t.kind === 'warn' ? 'alert' : 'status'"
        :aria-live="t.kind === 'error' || t.kind === 'warn' ? 'assertive' : 'polite'"
        @click="!t.action && store.dismiss(t.id)"
      >
        <!-- 类型图标 (P1 ) -->
        <span class="toast__icon" aria-hidden="true">
          <svg v-if="t.kind === 'success'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          <svg v-else-if="t.kind === 'error'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
          <svg v-else-if="t.kind === 'warn'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
        </span>
        <span class="toast__msg">{{ t.message }}</span>
        <!-- Snackbar action 按钮 (撤销/重试/查看, P1 ) -->
        <button
          v-if="t.action"
          class="toast__action"
          @click.stop="store.triggerAction(t.id)"
        >{{ t.action.label }}</button>
      </div>
    </transition-group>
  </Teleport>
</template>

<script setup lang="ts">
// 全局 toast 容器. 在 App.vue 挂一次即可.
// 任何地方 import { toast } from '@/stores/useToastStore' 都能 toast.error('xx').
import { useToastStore } from '@/stores/useToastStore'
const store = useToastStore()
</script>

<style scoped>
.toast-stack {
  position: fixed;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}
.toast {
  pointer-events: auto;
  min-width: 220px;
  max-width: 86vw;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.4;
  color: #fff;
  background: #2a2a2a;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
  cursor: pointer;
  user-select: none;
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.toast--has-action {
  cursor: default;
  padding-right: 6px;
}
.toast__icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  opacity: 0.95;
}
.toast__msg {
  flex: 1;
  word-break: break-word;
}
.toast__action {
  flex: none;
  border: none;
  background: rgba(255, 255, 255, 0.18);
  color: #fff;
  font-family: inherit;
  font-weight: 700;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.15s;
  -webkit-tap-highlight-color: transparent;
}
.toast__action:hover {
  background: rgba(255, 255, 255, 0.28);
}
.toast__action:active {
  background: rgba(255, 255, 255, 0.36);
}

.toast--info    { background: #2a2a2a; }
.toast--success { background: #1f7a3a; }
.toast--warn    { background: #b8841a; }
.toast--error   { background: #a8312f; }

.toast-enter-from  { opacity: 0; transform: translateY(-8px); }
.toast-leave-to    { opacity: 0; transform: translateY(-8px); }
.toast-enter-active,
.toast-leave-active { transition: opacity .18s ease, transform .18s ease; }
</style>
