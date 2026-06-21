<template>
  <Transition name="stt-fade">
    <button v-if="visible" class="scroll-to-top" @click="scrollUp" title="回到顶部">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="18 15 12 9 6 15"/>
      </svg>
    </button>
  </Transition>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'

const props = defineProps<{ target?: string }>()

const visible = ref(false)
let el: HTMLElement | Window = window

const onScroll = () => {
  const scrollY = el === window
    ? window.scrollY
    : (el as HTMLElement).scrollTop
  visible.value = scrollY > 400
}

const scrollUp = () => {
  if (el === window) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } else {
    (el as HTMLElement).scrollTo({ top: 0, behavior: 'smooth' })
  }
}

onMounted(() => {
  if (props.target) {
    const found = document.querySelector(props.target)
    if (found) el = found as HTMLElement
  }
  (el === window ? window : el as HTMLElement).addEventListener('scroll', onScroll, { passive: true })
})

onUnmounted(() => {
  (el === window ? window : el as HTMLElement).removeEventListener('scroll', onScroll)
})
</script>

<style scoped>
.scroll-to-top {
  position: fixed;
  right: 16px;
  bottom: 80px;
  z-index: 90;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--color-card);
  border: 1px solid var(--line);
  box-shadow: 0 2px 8px rgba(0,0,0,0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text);
  cursor: pointer;
  transition: transform 0.15s, box-shadow 0.15s;
}
.scroll-to-top:active {
  transform: scale(0.9);
}
.stt-fade-enter-active, .stt-fade-leave-active { transition: opacity 0.2s, transform 0.2s; }
.stt-fade-enter-from, .stt-fade-leave-to { opacity: 0; transform: translateY(10px) scale(0.8); }
</style>
