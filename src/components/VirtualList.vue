<!--
  VirtualList.vue — 轻量虚拟滚动 (.2)
  通用 长行情列表丝滑滚动 (1000 行也 60fps)
  零依赖, 仅 ~120 行实现, 适合固定行高场景

  Props:
  - items: T[]                   — 数据源
  - itemHeight: number           — 每行高度 px (固定)
  - height?: number | string     — 容器高度 (默认 100%)
  - buffer?: number              — 上下额外渲染行数 (默认 5)
  - keyField?: keyof T           — 作 :key 的字段, 否则用 index

  Slot:
  - default: (item, index) → 行渲染

  使用:
    <VirtualList :items="markets" :item-height="48" :height="600">
      <template #default="{ item }">
        <div class="row">{{ item.symbol }}</div>
      </template>
    </VirtualList>
-->
<template>
  <div
    ref="rootRef"
    class="vl-root"
    :style="{ height: typeof height === 'number' ? `${height}px` : height }"
    @scroll.passive="onScroll"
  >
    <div class="vl-spacer" :style="{ height: `${totalHeight}px` }"></div>
    <div class="vl-window" :style="{ transform: `translateY(${offsetY}px)` }">
      <div
        v-for="(item, idx) in visibleItems"
        :key="getKey(item, startIndex + idx)"
        class="vl-row"
        :style="{ height: `${itemHeight}px` }"
      >
        <slot :item="item" :index="startIndex + idx"></slot>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts" generic="T">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

const props = withDefaults(defineProps<{
  items: T[]
  itemHeight: number
  height?: number | string
  buffer?: number
  keyField?: keyof T | string
}>(), {
  height: '100%',
  buffer: 5,
})

const rootRef = ref<HTMLElement | null>(null)
const scrollTop = ref(0)
const containerHeight = ref(0)

let resizeObserver: ResizeObserver | null = null

function onScroll() {
  if (!rootRef.value) return
  scrollTop.value = rootRef.value.scrollTop
}

const totalHeight = computed(() => props.items.length * props.itemHeight)

const startIndex = computed(() => {
  const raw = Math.floor(scrollTop.value / props.itemHeight) - props.buffer
  return Math.max(0, raw)
})

const endIndex = computed(() => {
  const visible = Math.ceil(containerHeight.value / props.itemHeight)
  const raw = startIndex.value + visible + props.buffer * 2
  return Math.min(props.items.length, raw)
})

const visibleItems = computed(() => {
  return props.items.slice(startIndex.value, endIndex.value)
})

const offsetY = computed(() => startIndex.value * props.itemHeight)

function getKey(item: T, idx: number): string | number {
  if (props.keyField && item && typeof item === 'object') {
    const v = (item as Record<string, unknown>)[props.keyField as string]
    if (typeof v === 'string' || typeof v === 'number') return v
  }
  return idx
}

function measureContainer() {
  if (!rootRef.value) return
  containerHeight.value = rootRef.value.clientHeight
}

onMounted(() => {
  measureContainer()
  if (typeof ResizeObserver !== 'undefined' && rootRef.value) {
    resizeObserver = new ResizeObserver(() => measureContainer())
    resizeObserver.observe(rootRef.value)
  }
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})

// items 变化时回到顶部 (避免越界)
watch(() => props.items.length, (n, old) => {
  if (rootRef.value && n < old && scrollTop.value > n * props.itemHeight) {
    rootRef.value.scrollTop = 0
  }
})

defineExpose({
  /** 滚到指定 index 的行 */
  scrollToIndex(idx: number, behavior: ScrollBehavior = 'smooth') {
    if (!rootRef.value) return
    const top = idx * props.itemHeight
    rootRef.value.scrollTo({ top, behavior })
  },
  /** 滚到顶部 */
  scrollToTop(behavior: ScrollBehavior = 'smooth') {
    rootRef.value?.scrollTo({ top: 0, behavior })
  },
})
</script>

<style scoped>
.vl-root {
  position: relative;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  width: 100%;
}

.vl-root::-webkit-scrollbar {
  width: 4px;
}

.vl-root::-webkit-scrollbar-thumb {
  background: var(--dex-yellow-light, #F7931A);
  border-radius: 999px;
}

.vl-spacer {
  width: 1px;
  pointer-events: none;
}

.vl-window {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  will-change: transform;
}

.vl-row {
  width: 100%;
  overflow: hidden;
}
</style>
