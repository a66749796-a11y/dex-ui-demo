<template>
  <div class="qsf" :style="frameStyle">
    <div class="qsf-corner tl" :style="cornerColor"></div>
    <div class="qsf-corner tr" :style="cornerColor"></div>
    <div class="qsf-corner bl" :style="cornerColor"></div>
    <div class="qsf-corner br" :style="cornerColor"></div>
    <div v-if="animated" class="qsf-line" :style="lineGradient"></div>
    <div class="qsf-center">
      <slot>
        <span v-if="placeholder" class="qsf-placeholder">{{ placeholder }}</span>
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  /** 框大小, 默认 200 (px) */
  size?: number
  /** 主题色, 默认 DEMO 橘黄 */
  accent?: string
  /** 是否显示扫描线动画 */
  animated?: boolean
  /** 中央占位 (如未传 slot) */
  placeholder?: string
  /** 占位/底色 */
  bg?: string
}

const props = withDefaults(defineProps<Props>(), {
  size: 200,
  accent: '#F7931A',
  animated: true,
  placeholder: '⊞',
  bg: '',
})

const frameStyle = computed(() => ({
  width: props.size + 'px',
  height: props.size + 'px',
  background: props.bg || 'var(--soft)',
}))

const cornerColor = computed(() => ({ borderColor: props.accent }))

const lineGradient = computed(() => ({
  background: `linear-gradient(90deg, transparent, ${props.accent}, transparent)`,
}))
</script>

<style scoped>
.qsf {
  position: relative;
  margin: 0 auto;
  border-radius: 16px;
  overflow: hidden;
  display: grid;
  place-items: center;
}
.qsf-center {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
}
.qsf-placeholder {
  font-size: 80px;
  color: var(--sub);
  opacity: 0.5;
  font-weight: 300;
}

/* 4 角 */
.qsf-corner {
  position: absolute;
  width: 28px;
  height: 28px;
  border: 3px solid;
  z-index: 2;
}
.qsf-corner.tl { top: 8px; left: 8px;  border-right: none; border-bottom: none; border-radius: 8px 0 0 0; }
.qsf-corner.tr { top: 8px; right: 8px; border-left: none;  border-bottom: none; border-radius: 0 8px 0 0; }
.qsf-corner.bl { bottom: 8px; left: 8px;  border-right: none; border-top: none; border-radius: 0 0 0 8px; }
.qsf-corner.br { bottom: 8px; right: 8px; border-left: none;  border-top: none; border-radius: 0 0 8px 0; }

/* 扫描线 */
.qsf-line {
  position: absolute;
  left: 8px;
  right: 8px;
  height: 2px;
  border-radius: 2px;
  z-index: 2;
  pointer-events: none;
  animation: qsf-scan 2s linear infinite;
  box-shadow: 0 0 12px currentColor;
}
@keyframes qsf-scan {
  0%   { top: 8px;   opacity: 0.4; }
  10%  { opacity: 1; }
  50%  { top: calc(100% - 10px); opacity: 1; }
  60%  { opacity: 0.4; }
  100% { top: 8px;   opacity: 0; }
}
</style>
