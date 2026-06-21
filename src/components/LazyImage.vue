<!--
  LazyImage.vue — IntersectionObserver 懒加载 + LQIP blur-up (.4)
  通用 NFT 列表图片渐进加载, 替代直接 <img> 加载完成前的白块

  Props:
  - src: string                  — 真实图 URL
  - placeholder?: string         — LQIP 占位 (低质量小图 URL 或 base64), 缺省用纯色块
  - alt?: string
  - aspect?: string              — 宽高比, 例如 '1/1' (默认) / '4/3' / '16/9'
  - rounded?: string             — 圆角
  - rootMargin?: string          — IO 提前触发距离 (默认 '120px' 屏幕外提前预加载)

  使用:
    <LazyImage :src="ord.image" :placeholder="ord.preview" aspect="1/1" rounded="8px" />
-->
<template>
  <div
    ref="rootRef"
    class="lazy-img"
    :class="{ loaded, errored }"
    :style="{ aspectRatio: aspect, borderRadius: rounded }"
  >
    <!-- LQIP 占位 (纯色或低质图) -->
    <img
      v-if="placeholder"
      class="lazy-img-placeholder"
      :src="placeholder"
      :alt="alt"
      aria-hidden="true"
      loading="lazy"
    />
    <div v-else class="lazy-img-skeleton"></div>

    <!-- 真实图: 进入视口才加载 -->
    <img
      v-if="shouldLoad"
      class="lazy-img-real"
      :src="src"
      :alt="alt"
      decoding="async"
      loading="lazy"
      @load="onLoad"
      @error="onError"
    />

    <!-- 错误占位 -->
    <div v-if="errored" class="lazy-img-error">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="m21 15-5-5L5 21"/></svg>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const props = withDefaults(defineProps<{
  src: string
  placeholder?: string
  alt?: string
  aspect?: string
  rounded?: string
  rootMargin?: string
}>(), {
  alt: '',
  aspect: '1/1',
  rounded: '8px',
  rootMargin: '120px',
})

const rootRef = ref<HTMLElement | null>(null)
const shouldLoad = ref(false)
const loaded = ref(false)
const errored = ref(false)

let io: IntersectionObserver | null = null

function onLoad() {
  loaded.value = true
}

function onError() {
  errored.value = true
}

onMounted(() => {
  if (!('IntersectionObserver' in window)) {
    // 兜底: 浏览器不支持 IO 时直接加载
    shouldLoad.value = true
    return
  }
  io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          shouldLoad.value = true
          io?.disconnect()
          io = null
          break
        }
      }
    },
    { rootMargin: props.rootMargin },
  )
  if (rootRef.value) io.observe(rootRef.value)
})

onUnmounted(() => {
  io?.disconnect()
  io = null
})
</script>

<style scoped>
.lazy-img {
  position: relative;
  width: 100%;
  overflow: hidden;
  background: var(--color-soft, #F5F5F5);
}

.lazy-img-placeholder,
.lazy-img-real {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.lazy-img-placeholder {
  filter: blur(12px);
  transform: scale(1.06); /* 防 blur 边缘透出 */
  transition: opacity 0.3s ease;
}

.lazy-img-real {
  opacity: 0;
  transition: opacity 0.4s ease;
  z-index: 1;
}

.lazy-img.loaded .lazy-img-real {
  opacity: 1;
}

.lazy-img.loaded .lazy-img-placeholder {
  opacity: 0;
}

.lazy-img-skeleton {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    var(--color-soft, #F5F5F5) 0%,
    var(--color-line, #EAECEF) 50%,
    var(--color-soft, #F5F5F5) 100%
  );
  background-size: 200% 100%;
  animation: lazy-img-shimmer 1.4s ease-in-out infinite;
}

@keyframes lazy-img-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.lazy-img-error {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-sub, #9C8270);
  background: var(--color-soft, #F5F5F5);
  z-index: 2;
}

@media (prefers-reduced-motion: reduce) {
  .lazy-img-skeleton { animation: none; }
}
</style>
