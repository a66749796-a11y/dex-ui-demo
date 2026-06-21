<!--
  InscriptionThumb.vue — Inscription 缩略图智能渲染
  
   D3 fix v4 (2026-05):
    背景: 之前所有 inscription 网格都用 <img :src="contentUrl">, 但 inscription
    内容类型多样 (image/* / video/* / audio/* / text/html / text/plain / json / ...),
    非图片类型加载失败后 onerror=display:none 让 tile 直接消失 → 用户看到大片
    空白方块, 完全不知道发生什么.
  
    修复: 加载失败时切换为类型 emoji + 标签的 fallback 视图, 让用户至少知道
    "这里有一个非图片 inscription" 而不是以为页面坏了.
  
  Props:
    - id        : inscription ID (必填, 用于生成 contentUrl)
    - alt       : 备用文字
    - shortLabel: 显示的短标签 (默认显示 ID 截短)
  
  设计取舍:
    不主动去拉 inscription detail (会增加 12 个请求 / 12 inscription tile),
    而是 lazy 等 <img> 自己 onerror 才切 fallback. 这与现有 onerror=display:none
    成本一致, 但用户体验改善.
-->
<template>
  <div class="ins-thumb">
    <img
      v-if="!error"
      :src="src"
      :alt="alt || id"
      loading="lazy"
      class="ins-thumb-img"
      @error="onErr"
      @load="onLoad"
    />
    <div v-else class="ins-thumb-fallback" :title="alt || id">
      <div class="ins-thumb-emoji">📜</div>
      <div class="ins-thumb-tag">铭文</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { inscriptionContentUrl } from '../services/ordApi'

const props = defineProps<{
  id: string
  alt?: string
}>()

const error = ref(false)

const src = computed(() => (props.id ? inscriptionContentUrl(props.id) : ''))

/**
 *  D3 fix v8 (2026-05): props.id 切换时 reset error 状态
 *
 * 场景: 父组件复用 InscriptionThumb instance 但传新 id (例如同一个 v-for 容器
 *   里 array 内容更新但 key 没变, 或 prop drill 直接改). 旧 id 的 error 状态
 *   会被新 id 沿用 → 新图片明明能加载也显示 fallback.
 */
watch(() => props.id, () => {
  error.value = false
})

function onErr() {
  // <img> 无法渲染 (非图片 MIME / 网络 / CSP) → 切 fallback
  error.value = true
}

function onLoad() {
  error.value = false
}
</script>

<style scoped>
.ins-thumb {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.04);
  border-radius: inherit;
}

.ins-thumb-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.ins-thumb-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: rgba(255, 255, 255, 0.5);
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.04), rgba(255, 255, 255, 0.02));
}

.ins-thumb-emoji {
  font-size: 28px;
  opacity: 0.7;
}

.ins-thumb-tag {
  font-size: 10px;
  letter-spacing: 0.06em;
}
</style>
