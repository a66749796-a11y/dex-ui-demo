<!--
  InscriptionContent.vue — 通用 Ordinals 铭文内容预览.

  根据 contentType 自动选择渲染方式:
    - image/*    → <img>
    - video/*    → <video>
    - audio/*    → <audio>
    - text/html  → <iframe sandbox> (XSS 防护)
    - text/plain, application/json → 文本预览
    - image/svg+xml → SVG inline 渲染
    - 其他      → fallback 显示 contentType + 编号

  数据源:
    1. 优先用调用方传入的 contentUrl (本地/mock URL)
    2. [SAFETY-SCRUBBED] demo 版不连任何公共 ordinals 内容网关 (gateway 默认置空)
-->
<template>
  <div class="ic-wrap" :class="size">
    <!-- image / svg -->
    <img
      v-if="kind === 'image' && url"
      :src="url"
      :alt="`#${num}`"
      class="ic-media ic-image"
      loading="lazy"
      @error="onError"
    />

    <!-- video -->
    <video
      v-else-if="kind === 'video' && url"
      :src="url"
      class="ic-media ic-video"
      muted
      loop
      autoplay
      playsinline
      @error="onError"
    />

    <!-- audio -->
    <div v-else-if="kind === 'audio' && url" class="ic-audio-card">
      <div class="ic-audio-icon">♪</div>
      <audio :src="url" controls class="ic-audio-ctrl" />
    </div>

    <!-- text / json -->
    <div v-else-if="kind === 'text' && textContent !== null" class="ic-text">
      <pre>{{ textContent.slice(0, 800) }}{{ textContent.length > 800 ? '\n...' : '' }}</pre>
    </div>

    <!-- HTML (iframe sandbox) -->
    <iframe
      v-else-if="kind === 'html' && url"
      :src="url"
      class="ic-media ic-iframe"
      sandbox="allow-scripts"
      :title="`Inscription #${num}`"
    />

    <!-- fallback / loading -->
    <div v-else class="ic-fallback">
      <div v-if="loading" class="ic-loading">⌛</div>
      <div v-else-if="errored" class="ic-error">
        <div class="ic-icon">⚠</div>
        <div class="ic-meta">{{ contentType || 'unknown' }}</div>
      </div>
      <div v-else class="ic-typeicon">
        <div class="ic-icon">📄</div>
        <div class="ic-meta">{{ contentType || `#${num}` }}</div>
      </div>
    </div>

    <!-- 编号 overlay -->
    <span v-if="showNum && num" class="ic-numtag">#{{ num }}</span>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'

interface Props {
  /** Ordinals inscription id (txid:vout) */
  inscriptionId?: string
  /** 编号 (#1234567), 仅用于显示 */
  num?: number | string
  /** 内容 URL (优先用) */
  contentUrl?: string
  /** Content-Type, e.g. 'image/png', 'text/html' */
  contentType?: string
  /** 尺寸: small / medium / large (默认 medium) */
  size?: 'small' | 'medium' | 'large'
  /** 是否在右上角显示编号 (默认 true) */
  showNum?: boolean
  /** 自定义 ord 网关 ([SAFETY-SCRUBBED] demo 版默认空串, 不连真实 ord 网关) */
  gateway?: string
}

const props = withDefaults(defineProps<Props>(), {
  size: 'medium',
  showNum: true,
  // [SAFETY-SCRUBBED] 原默认网关指向真实 ordinals.com 内容网关.
  //   demo 版本不连任何真实 ord 网关, 改为空占位; 内容只走调用方传入的本地/mock contentUrl.
  gateway: '',
})

const url = ref('')
const textContent = ref<string | null>(null)
const loading = ref(false)
const errored = ref(false)

// 修复 (Bug 299-302): 铭文内容渲染安全常量.
//   - URL 协议白名单: 防 javascript: / data: / blob: 协议在 iframe/img src 中执行
//   - text fetch 大小 + 超时 cap: 防 attacker 部署 100MB 文本撑爆浏览器
const TEXT_CONTENT_MAX_BYTES = 256 * 1024  // 256KB - 文本铭文典型 <10KB, 远超此值多半恶意
const FETCH_TIMEOUT_MS = 8_000

// 仅允许 https / 自家 gateway(http+https). javascript:/data:/blob:/file: 全部 reject.
function isSafeUrl(u: string): boolean {
  if (typeof u !== 'string' || u.length === 0 || u.length > 2048) return false
  // 严格 https/http; data:/javascript:/blob:/file:/about: 一律拒绝.
  return /^https?:\/\/[^\s<>"'`]+$/i.test(u)
}

// 根据 contentType 决定渲染方式
const kind = computed<'image' | 'video' | 'audio' | 'text' | 'html' | 'unknown'>(() => {
  const ct = (props.contentType || '').toLowerCase()
  if (ct.startsWith('image/')) return 'image'
  if (ct.startsWith('video/')) return 'video'
  if (ct.startsWith('audio/')) return 'audio'
  if (ct === 'text/html' || ct === 'application/xhtml+xml') return 'html'
  if (ct.startsWith('text/') || ct === 'application/json') return 'text'
  return 'unknown'
})

function buildUrl(): string {
  // 修复 (Bug 300): 协议白名单, 防 contentUrl 是 javascript:/data: 在 iframe 执行.
  if (props.contentUrl) {
    return isSafeUrl(props.contentUrl) ? props.contentUrl : ''
  }
  if (!props.inscriptionId) return ''
  // 校验 inscriptionId 格式防 attacker 注入 path traversal (../../).
  if (!/^[a-fA-F0-9]{64}i\d+$/.test(props.inscriptionId)) return ''
  const gw = props.gateway.replace(/\/$/, '')
  if (!isSafeUrl(gw + '/x')) return ''  // 校验 gateway 是 http(s)
  return `${gw}/content/${props.inscriptionId}`
}

async function load() {
  errored.value = false
  textContent.value = null
  url.value = buildUrl()
  if (!url.value) {
    // 修复 (Bug 300): URL 不安全直接显示 errored, 不调 fetch.
    errored.value = !!(props.contentUrl || props.inscriptionId)
    return
  }

  // 文本类内容预览.
  if (kind.value === 'text') {
    // [SAFETY-SCRUBBED] 原本会对 url 发真实 fetch 拉取文本铭文内容 (可能命中 ordinals.com).
    //   demo 版本不发任何网络请求: 若调用方直接给了 data: 文本则解码, 否则留空占位.
    void FETCH_TIMEOUT_MS
    void TEXT_CONTENT_MAX_BYTES
    const u = url.value
    const m = /^data:[^,]*,(.*)$/i.exec(u)
    if (m) {
      try {
        textContent.value = u.includes(';base64,')
          ? atob(m[1]).slice(0, 800)
          : decodeURIComponent(m[1]).slice(0, 800)
      } catch {
        textContent.value = ''
      }
    } else {
      textContent.value = ''
    }
  }
}

function onError() {
  errored.value = true
}

watch(() => [props.inscriptionId, props.contentUrl, props.contentType], load, { immediate: false })
onMounted(load)
</script>

<style scoped>
.ic-wrap {
  position: relative;
  background: var(--card, #f5f5f5);
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ic-wrap.small  { width: 64px;  height: 64px;  }
.ic-wrap.medium { width: 100%;  aspect-ratio: 1; }
.ic-wrap.large  { width: 100%;  aspect-ratio: 1; }

.ic-media {
  width: 100%; height: 100%;
  object-fit: contain;
  display: block;
}

.ic-image { background: #fff; }
.ic-video { background: #000; }

.ic-iframe {
  border: none;
  background: #fff;
}

.ic-audio-card {
  width: 100%; height: 100%;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 8px; padding: 12px; box-sizing: border-box;
}
.ic-audio-icon { font-size: 36px; color: var(--orange, #f7931a); }
.ic-audio-ctrl { width: 100%; max-width: 280px; }

.ic-text {
  width: 100%; height: 100%;
  padding: 8px; box-sizing: border-box;
  overflow: hidden;
  background: var(--card, #fff);
}
.ic-text pre {
  margin: 0;
  font-size: 11px;
  line-height: 1.4;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: monospace;
  color: var(--text, #333);
  overflow: hidden;
}

.ic-fallback {
  width: 100%; height: 100%;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 6px;
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
}
.ic-icon { font-size: 24px; }
.ic-meta { font-size: 10px; color: var(--sub, #999); text-align: center; padding: 0 6px; }
.ic-loading { font-size: 18px; opacity: 0.6; }

.ic-numtag {
  position: absolute;
  top: 4px; right: 4px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 10px;
  padding: 2px 5px;
  border-radius: 4px;
  font-variant-numeric: tabular-nums;
}
</style>
