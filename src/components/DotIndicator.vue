<!--
  DotIndicator.vue — 横滑列表圆点指示器 (.4)
  通用 Banner 底部小圆点 (active 加宽变金黄)

  Props:
  - count: 总页数
  - active: 当前 active index (0-based)
  - clickable: 是否可点击切换 (default false)

  事件:
  - @select(index) 点击某个 dot 时触发

  使用:
    <DotIndicator :count="banners.length" :active="currentIdx" />
    <DotIndicator :count="5" :active="i" clickable @select="goTo" />
-->
<template>
  <div class="dot-indicator" role="tablist">
    <button
      v-for="i in count"
      :key="i - 1"
      type="button"
      class="dot"
      :class="{ 'dot--active': (i - 1) === active, 'dot--clickable': clickable }"
      :aria-selected="(i - 1) === active"
      :tabindex="clickable ? 0 : -1"
      @click="onClick(i - 1)"
    ></button>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  count: number
  active: number
  clickable?: boolean
}>(), {
  clickable: false,
})

const emit = defineEmits<{
  (e: 'select', index: number): void
}>()

function onClick(idx: number) {
  if (!props.clickable) return
  emit('select', idx)
}
</script>

<style scoped>
.dot-indicator {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px;
}

.dot {
  width: 6px;
  height: 6px;
  border: none;
  padding: 0;
  border-radius: 999px;
  background: var(--color-line, #F5E8C6);
  cursor: default;
  transition: width 0.25s ease, background-color 0.2s ease;
  -webkit-tap-highlight-color: transparent;
}

.dot--clickable {
  cursor: pointer;
}

.dot--active {
  width: 18px;
  background: var(--dex-yellow, #F7931A);
}
</style>
