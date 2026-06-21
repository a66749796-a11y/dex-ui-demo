<!--
  TutorialOverlay.vue — 一次性新手引导浮层 (.6)
  通用 首次进 K 线弹"双指缩放/长按看价"教学

  Props:
  - visible: v-model
  - steps: { icon?: svg-string, title, desc }[]
  - title?: 整体标题 (默认 '新手引导')
  - finishLabel?: 完成按钮文字 (默认 '我知道了')

  事件:
  - @finish 点击完成

  使用 (配合 useTutorial):
    const { seen, markSeen } = useTutorial('kline-gestures')
    const showTutorial = ref(!seen.value)
    onClose: markSeen()

    <TutorialOverlay v-model:visible="showTutorial" :steps="..." @finish="markSeen" />
-->
<template>
  <Teleport to="body">
    <Transition name="tut">
      <div v-if="visible" class="tut-overlay" @click.self="onSkip">
        <div class="tut-card">
          <div class="tut-title">{{ title }}</div>
          <div class="tut-steps">
            <div v-for="(step, i) in steps" :key="i" class="tut-step">
              <div class="tut-step-icon">
                <span v-if="step.icon" v-html="sanitizeSvgFragment(step.icon)"></span>
                <span v-else class="tut-step-num">{{ i + 1 }}</span>
              </div>
              <div class="tut-step-text">
                <div class="tut-step-title">{{ step.title }}</div>
                <div v-if="step.desc" class="tut-step-desc">{{ step.desc }}</div>
              </div>
            </div>
          </div>
          <button class="tut-finish" @click="onFinish">{{ finishLabel }}</button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { haptic } from '@/utils/haptic'
import { sanitizeSvgFragment } from '@/utils/sanitizeSvg'

export interface TutorialStep {
  icon?: string
  title: string
  desc?: string
}

withDefaults(defineProps<{
  visible: boolean
  steps: TutorialStep[]
  title?: string
  finishLabel?: string
  closeOnOverlay?: boolean
}>(), {
  title: '新手引导',
  finishLabel: '我知道了',
  closeOnOverlay: false,
})

const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void
  (e: 'finish'): void
  (e: 'close'): void
}>()

function onFinish() {
  haptic.tap()
  emit('finish')
  emit('update:visible', false)
}

function onSkip() {
  emit('update:visible', false)
  emit('close')
}
</script>

<style scoped>
.tut-overlay {
  position: fixed;
  inset: 0;
  z-index: 10090;
  background: rgba(0, 0, 0, 0.65);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.tut-card {
  background: var(--color-card, #fff);
  border-radius: 18px;
  padding: 24px;
  max-width: 360px;
  width: 100%;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
  display: flex;
  flex-direction: column;
}

.tut-title {
  font-size: 18px;
  font-weight: 800;
  color: var(--dex-orange-dark, #C76E0A);
  text-align: center;
  margin-bottom: 16px;
  letter-spacing: 0.2px;
}

.tut-steps {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 20px;
}

.tut-step {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}

.tut-step-icon {
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--dex-yellow-soft, #F5F5F5);
  color: var(--dex-orange-dark, #C76E0A);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
}

.tut-step-num {
  font-size: 14px;
}

.tut-step-text {
  flex: 1;
  min-width: 0;
}

.tut-step-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-text, #1A1410);
  margin-bottom: 2px;
  line-height: 1.3;
}

.tut-step-desc {
  font-size: 12px;
  color: var(--color-sub, #9C8270);
  line-height: 1.5;
}

.tut-finish {
  height: 44px;
  border: none;
  border-radius: 10px;
  background: var(--dex-yellow, #F7931A);
  color: var(--color-text, #1A1410);
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  letter-spacing: 0.3px;
  transition: background-color 0.15s, transform 0.12s;
  -webkit-tap-highlight-color: transparent;
}
.tut-finish:hover {
  background: var(--dex-yellow-light, #F7931A);
}
.tut-finish:active {
  transform: scale(0.97);
}

/* 进出场 */
.tut-enter-active {
  transition: opacity 0.25s ease;
}
.tut-enter-active .tut-card {
  transition: transform 0.32s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.tut-leave-active { transition: opacity 0.18s ease; }
.tut-enter-from { opacity: 0; }
.tut-enter-from .tut-card { transform: scale(0.85); }
.tut-leave-to   { opacity: 0; }
</style>
