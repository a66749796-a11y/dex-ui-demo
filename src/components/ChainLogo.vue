<template>
  <div
    class="chain-logo"
    :class="['size-' + size]"
    :style="{
      background: chain.bgGradient,
      width: pixel,
      height: pixel,
      borderRadius: rounded === 'square' ? '8px' : '50%',
    }"
  >
    <img
      v-if="chain.logoUrl && !errored"
      :src="chain.logoUrl"
      :alt="chain.shortName"
      class="chain-logo-img"
      :style="{ borderRadius: rounded === 'square' ? '8px' : '50%' }"
      @error="errored = true"
      loading="lazy"
    />
    <span v-else class="chain-logo-emoji" :style="{ fontSize: emojiSize }">
      {{ chain.emoji }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import type { ChainConfig } from '@/config/chains'

const props = withDefaults(
  defineProps<{
    chain: ChainConfig
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
    rounded?: 'circle' | 'square'
  }>(),
  {
    size: 'md',
    rounded: 'circle',
  }
)

const errored = ref(false)

const pixel = computed(() => {
  switch (props.size) {
    case 'xs': return '20px'
    case 'sm': return '28px'
    case 'md': return '40px'
    case 'lg': return '56px'
    case 'xl': return '72px'
    default: return '40px'
  }
})

const emojiSize = computed(() => {
  switch (props.size) {
    case 'xs': return '11px'
    case 'sm': return '15px'
    case 'md': return '20px'
    case 'lg': return '28px'
    case 'xl': return '36px'
    default: return '20px'
  }
})
</script>

<style scoped>
.chain-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  position: relative;
  overflow: hidden;
}
.chain-logo-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.chain-logo-emoji {
  color: #fff;
  font-weight: 700;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  user-select: none;
  line-height: 1;
}
</style>
