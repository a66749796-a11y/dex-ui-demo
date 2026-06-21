<template>
  <!-- 把列表内容包进来, 在最顶端下拉触发 onRefresh.
       仅在 scrollTop=0 处才捕获手势, 避免和正常列表滚动打架. -->
  <div
    class="ptr-root"
    @touchstart.passive="onTouchStart"
    @touchmove.passive="onTouchMove"
    @touchend="onTouchEnd"
    @touchcancel="onTouchEnd"
  >
    <div class="ptr-banner" :style="bannerStyle">
      <!-- 完成态: ✓ 对勾, 持 300ms 后回收 (P0 ) -->
      <svg v-if="showCheck" class="ptr-check" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
      <div v-else class="ptr-spinner" :class="{ spinning: refreshing }"></div>
      <span class="ptr-text">{{ stateText }}</span>
    </div>
    <div class="ptr-content" :style="contentStyle">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
// 轻量级下拉刷新封装. 不操作 DOM, 全用 reactive style + transform.
//
// 使用:
//   <PullToRefresh :on-refresh="loadData">
//     ...page content...
//   </PullToRefresh>

import { computed, ref, watch } from 'vue'
import { haptic } from '@/utils/haptic'

const props = defineProps<{
  onRefresh: () => Promise<void> | void
  /** 触发刷新的下拉阈值, 默认 70px */
  threshold?: number
  /** 最多拉多远 (有阻尼), 默认 120px */
  maxPull?: number
  /** 禁用 */
  disabled?: boolean
}>()

const threshold = computed(() => props.threshold ?? 70)
const maxPull = computed(() => props.maxPull ?? 120)

const pull = ref(0)            // 当前下拉距离 (px)
const refreshing = ref(false)
const armed = ref(false)       // 是否处于"释放就刷新"区
const tracking = ref(false)    // 当前是否在跟手
const showCheck = ref(false)   // 完成 ✓ 短暂展示 (P0 )

// armed 切换 (false → true) 时轻震反馈, 用户感知到"已经够了, 可以松手"
watch(armed, (now, prev) => {
  if (now && !prev && !refreshing.value) haptic.tap()
})

let startY = 0
let scrollHost: HTMLElement | null = null

// 找到最近的、可滚动的祖先 (overflow: auto/scroll, 内容高于自身).
// 没找到就退到 documentElement (整页滚动).
function findScrollHost(el: HTMLElement | null): HTMLElement {
  let n: HTMLElement | null = el
  while (n && n !== document.body) {
    const s = getComputedStyle(n)
    if (/auto|scroll/.test(s.overflowY) && n.scrollHeight > n.clientHeight) return n
    n = n.parentElement
  }
  return document.documentElement
}

function onTouchStart(ev: TouchEvent) {
  if (props.disabled || refreshing.value) return
  scrollHost = findScrollHost(ev.currentTarget as HTMLElement)
  // 只在已经滚到顶端时启动手势, 否则放任正常滚动.
  if (scrollHost.scrollTop > 0) return
  startY = ev.touches[0].clientY
  tracking.value = true
}

function onTouchMove(ev: TouchEvent) {
  if (!tracking.value) return
  const dy = ev.touches[0].clientY - startY
  if (dy <= 0) {
    pull.value = 0
    armed.value = false
    return
  }
  // 阻尼: 越拉越慢, 永不超 maxPull
  const damped = Math.min(maxPull.value, dy * 0.55)
  pull.value = damped
  armed.value = damped >= threshold.value
}

async function onTouchEnd() {
  if (!tracking.value) return
  tracking.value = false
  if (armed.value && !refreshing.value) {
    refreshing.value = true
    pull.value = threshold.value // 卡住停在阈值处
    try { await props.onRefresh() }
    catch (e) { console.warn('[PullToRefresh] onRefresh threw', e) }
    finally {
      // 完成 ✓ 替代 spinner 持 300ms, 让用户视觉确认刷新成功
      refreshing.value = false
      showCheck.value = true
      haptic.notify()
      setTimeout(() => {
        showCheck.value = false
        pull.value = 0
        armed.value = false
      }, 300)
    }
  } else {
    pull.value = 0
    armed.value = false
  }
}

const bannerStyle = computed(() => ({
  height: '60px',
  // banner 在内容上方, 用 transform 跟手出现
  transform: `translateY(${pull.value - 60}px)`,
  transition: tracking.value ? 'none' : 'transform .25s ease',
}))

const contentStyle = computed(() => ({
  transform: `translateY(${pull.value}px)`,
  transition: tracking.value ? 'none' : 'transform .25s ease',
}))

const stateText = computed(() =>
  showCheck.value ? '已刷新' : refreshing.value ? '刷新中...' : armed.value ? '释放刷新' : pull.value > 0 ? '下拉刷新' : ''
)
</script>

<style scoped>
.ptr-root {
  position: relative;
  /* 默认不裁剪, 让内部页面自身的滚动行为不变.
     banner 用 absolute, 不参与父盒高度. */
}
.ptr-banner {
  position: absolute;
  top: 0; left: 0; right: 0;
  display: flex; align-items: center; justify-content: center;
  gap: 10px;
  font-size: 13px;
  color: #f7931a;
  font-weight: 600;
  background: rgba(247, 147, 26, 0.06);
  pointer-events: none;
  will-change: transform;
  z-index: 1;
}
.ptr-content {
  will-change: transform;
}
.ptr-spinner {
  width: 18px; height: 18px;
  border: 2px solid rgba(247, 147, 26, 0.3);
  border-top-color: #f7931a;
  border-radius: 50%;
}
.ptr-spinner.spinning { animation: ptr-spin 1s linear infinite; }
@keyframes ptr-spin { to { transform: rotate(360deg); } }
.ptr-text { line-height: 1; }
.ptr-check {
  color: var(--green, #19c37d);
  animation: ptr-check-pop 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes ptr-check-pop {
  0%   { transform: scale(0.4); opacity: 0; }
  100% { transform: scale(1);   opacity: 1; }
}
</style>
