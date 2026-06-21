<template>
  <Teleport to="body">
    <Transition name="bs">
      <div v-if="visible" class="bs-overlay" @click.self="onOverlayClick">
        <div
          class="bs-panel"
          :class="{ 'bs-panel--dragging': dragging }"
          :style="panelStyle"
          role="dialog"
          aria-modal="true"
          :aria-label="title || undefined"
          @touchstart.passive="onTouchStart"
          @touchmove.passive="onTouchMove"
          @touchend.passive="onTouchEnd"
        >
          <!-- 拖拽指示条 -->
          <div class="bs-handle" aria-hidden="true"><div class="bs-handle-bar"></div></div>
          <!-- 标题栏 -->
          <div v-if="title || $slots.header" class="bs-header">
            <slot name="header">
              <span class="bs-title">{{ title }}</span>
            </slot>
            <button
              v-if="closable"
              class="bs-close"
              type="button"
              aria-label="关闭"
              @click="close"
            >✕</button>
          </div>
          <!-- 内容 -->
          <div class="bs-body">
            <slot />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { haptic } from '@/utils/haptic'

const props = withDefaults(defineProps<{
  visible: boolean
  title?: string
  closable?: boolean
  closeOnOverlay?: boolean
  maxHeight?: string
}>(), {
  closable: true,
  closeOnOverlay: true,
  maxHeight: '80vh',
})

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'close'): void
}>()

function close() {
  haptic.tap()
  emit('update:visible', false)
  emit('close')
}

function onOverlayClick() {
  if (props.closeOnOverlay) close()
}

// 下滑关闭手势 (P1  drag-to-dismiss)
// 升级: 跟手位移 + 阻尼 + 释放速度判定 (快速下滑 → 关闭; 低位移 → 弹回)
const startY = ref(0)
const startTime = ref(0)
const deltaY = ref(0)
const dragging = ref(false)

// 面板跟手 style: dragging 时 translateY = deltaY 以上 (只跟下不跟上, 且超过 0 才动)
const panelStyle = computed(() => {
  const translate = dragging.value && deltaY.value > 0 ? deltaY.value : 0
  return {
    maxHeight: props.maxHeight,
    transform: translate > 0 ? `translateY(${translate}px)` : '',
    transition: dragging.value ? 'none' : '',
  }
})

function onTouchStart(e: TouchEvent) {
  startY.value = e.touches[0].clientY
  startTime.value = performance.now()
  deltaY.value = 0
  dragging.value = true
}

function onTouchMove(e: TouchEvent) {
  if (!dragging.value) return
  const dy = e.touches[0].clientY - startY.value
  // 上推不动 (只跟下拉), 超过一定距离加阻尼
  if (dy <= 0) {
    deltaY.value = 0
  } else {
    deltaY.value = dy < 200 ? dy : 200 + (dy - 200) * 0.3
  }
}

function onTouchEnd() {
  if (!dragging.value) return
  const dt = performance.now() - startTime.value
  const velocity = deltaY.value / Math.max(dt, 1) // px/ms
  // 释放判定: 快速下滑 (>0.5px/ms) 或 位移 ≥ 面板 1/4 高 则关闭
  const sheetHeight = window.innerHeight * 0.8
  if (velocity > 0.5 || deltaY.value > sheetHeight * 0.25) {
    close()
  }
  dragging.value = false
  deltaY.value = 0
}

// 打开时锁定 body 滚动
watch(() => props.visible, (v) => {
  if (v) {
    document.body.style.overflow = 'hidden'
  } else {
    document.body.style.overflow = ''
  }
})
</script>

<style scoped>
/* 遮罩 */
.bs-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

/* 面板 */
.bs-panel {
  width: 100%;
  max-width: 500px;
  background: #ffffff;
  border-radius: 16px 16px 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding-bottom: env(safe-area-inset-bottom, 0px);
  transition: transform 0.25s cubic-bezier(0.32, 0.72, 0, 1);
  will-change: transform;
}
.bs-panel--dragging {
  transition: none;
}

/* 拖拽条 */
.bs-handle {
  display: flex;
  justify-content: center;
  padding: 10px 0 4px;
}

.bs-handle-bar {
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: #d1d5db;
}

/* 标题栏 */
.bs-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 16px 12px;
  min-height: 32px;
}

.bs-title {
  font-size: 16px;
  font-weight: 600;
  color: #111;
}

.bs-close {
  width: 28px;
  height: 28px;
  border: none;
  background: #f2f3f5;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: #666;
  cursor: pointer;
  flex-shrink: 0;
}

/* 内容区 */
.bs-body {
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 0 16px 16px;
}

/* 进场/退场动画 */
.bs-enter-active {
  transition: opacity 0.25s ease;
}
.bs-enter-active .bs-panel {
  transition: transform 0.3s cubic-bezier(0.32, 0.72, 0, 1);
}
.bs-leave-active {
  transition: opacity 0.2s ease;
}
.bs-leave-active .bs-panel {
  transition: transform 0.2s ease-in;
}

.bs-enter-from {
  opacity: 0;
}
.bs-enter-from .bs-panel {
  transform: translateY(100%);
}
.bs-leave-to {
  opacity: 0;
}
.bs-leave-to .bs-panel {
  transform: translateY(100%);
}

/* 暗黑模式 */
@media (prefers-color-scheme: dark) {
  .bs-overlay {
    background: rgba(0, 0, 0, 0.6);
  }
  .bs-panel {
    background: #1c1c1e;
  }
  .bs-handle-bar {
    background: #48484a;
  }
  .bs-title {
    color: #f5f5f7;
  }
  .bs-close {
    background: #2c2c2e;
    color: #aeaeb2;
  }
}
</style>
