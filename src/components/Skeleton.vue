<!--
  Skeleton.vue — 通用骨架屏 + shimmer 横扫光
  通用 加载占位

  Props:
  - variant: 'text' (单行文本灰条) | 'circle' (圆) | 'rect' (矩形, 默认)
  - width / height: 任意 CSS 单位 (默认 width 100%, height 14px)
  - rounded: 圆角覆盖
  - rows: variant=text 时多行 (默认 1)
  - rowGap: 行间距 (默认 8px)
  - lastWidth: variant=text 多行时最后一行宽度比例 (默认 60%, 模拟段尾)

  使用:
    <Skeleton variant="circle" width="40px" height="40px" />
    <Skeleton variant="text" :rows="3" />
    <Skeleton width="100%" height="180px" rounded="12px" />
-->
<template>
  <div v-if="rows && rows > 1 && variant === 'text'" class="sk-wrap" :style="{ gap: rowGap }">
    <div
      v-for="i in rows"
      :key="i"
      class="sk sk--text"
      :style="{
        width: i === rows ? lastWidth : (typeof width === 'number' ? `${width}px` : width),
        height: typeof height === 'number' ? `${height}px` : height,
        borderRadius: rounded,
      }"
    ></div>
  </div>
  <div
    v-else
    class="sk"
    :class="`sk--${variant}`"
    :style="{
      width: typeof width === 'number' ? `${width}px` : width,
      height: typeof height === 'number' ? `${height}px` : height,
      borderRadius: rounded,
    }"
  ></div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  variant?: 'text' | 'circle' | 'rect'
  width?: string | number
  height?: string | number
  rounded?: string
  rows?: number
  rowGap?: string
  lastWidth?: string
}>(), {
  variant: 'rect',
  width: '100%',
  height: '14px',
  rounded: '6px',
  rows: 1,
  rowGap: '8px',
  lastWidth: '60%',
})
</script>

<style scoped>
.sk {
  display: block;
  background: linear-gradient(
    90deg,
    var(--color-soft, #F5F5F5) 0%,
    var(--color-line, #F5E8C6) 50%,
    var(--color-soft, #F5F5F5) 100%
  );
  background-size: 200% 100%;
  animation: sk-shimmer 1.4s ease-in-out infinite;
}

.sk--circle {
  border-radius: 50% !important;
}

.sk--text {
  height: 14px;
}

.sk-wrap {
  display: flex;
  flex-direction: column;
}

@keyframes sk-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* 用户偏好 reduced-motion 时关闭动画, 仅保留静态灰底 */
@media (prefers-reduced-motion: reduce) {
  .sk {
    animation: none;
    background: var(--color-line, #F5E8C6);
  }
}
</style>
