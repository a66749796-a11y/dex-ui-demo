<template>
  <div class="db-page">
    <div class="phone">
      <div class="db-content">
        <header class="db-top">
          <button class="db-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
          <h1 class="db-title">DApp 浏览器</h1>
          <button class="db-fav" @click="onShowFavorites" title="收藏">⭐</button>
        </header>

        <!-- 当前链 chip -->
        <div class="db-chain-bar">
          <div class="db-chip" :style="{ background: chainStore.activeChain.bgGradient }">
            {{ chainStore.activeChain.emoji }}
          </div>
          <span class="db-chain-name">{{ chainStore.activeChain.name }}</span>
          <button class="db-chain-switch" @click="onSwitchChain">{{ t('me.action.toggle') }}</button>
        </div>

        <!-- 地址栏 -->
        <div class="db-url-bar">
          <span class="db-url-secure">🔒</span>
          <input
            v-model="urlInput"
            class="db-url-input"
            type="url"
            placeholder="输入网址或搜索"
            @keyup.enter="onNavigate"
          />
          <button class="db-go-btn" @click="onNavigate">→</button>
        </div>

        <!-- 当前 / 最近访问 / 推荐 -->
        <div v-if="!currentSite" class="db-home">
          <!-- 推荐 DApp 网格 -->
          <div class="db-section-head">
            <span>热门 DApp</span>
            <span class="db-section-link" @click="$router.push('/dapp')">更多 ›</span>
          </div>
          <div class="db-grid">
            <div
              v-for="d in recommendedDapps"
              :key="d.id"
              class="db-grid-item"
              @click="onOpenDapp(d)">
              <div class="db-grid-icon">
                <img
                  class="db-grid-img"
                  :src="dappLogo(d.url)"
                  :alt="d.name"
                  loading="lazy"
                  decoding="async"
                  referrerpolicy="no-referrer"
                  @error="onLogoError"
                />
                <span class="db-grid-fb" :style="{ background: d.color }">{{ d.symbol }}</span>
              </div>
              <div class="db-grid-name">{{ d.name }}</div>
              <div class="db-grid-tag">{{ d.category }}</div>
            </div>
          </div>

          <!-- 最近访问 -->
          <div class="db-section-head" v-if="recentSites.length > 0">
            <span>最近访问</span>
            <span class="db-section-link" @click="recentSites = []">{{ t('common.clear') }}</span>
          </div>
          <div v-if="recentSites.length > 0" class="db-recent-list">
            <div
              v-for="(r, idx) in recentSites"
              :key="idx"
              class="db-recent-row"
              @click="onOpenUrl(r.url, r.title)">
              <div class="db-recent-icon">
                <img
                  class="db-recent-img"
                  :src="dappLogo(r.url)"
                  :alt="r.title"
                  loading="lazy"
                  decoding="async"
                  referrerpolicy="no-referrer"
                  @error="onLogoError"
                />
                <span class="db-recent-fb">🌐</span>
              </div>
              <div class="db-recent-info">
                <div class="db-recent-title">{{ r.title }}</div>
                <div class="db-recent-url">{{ r.url }}</div>
              </div>
              <button class="db-recent-del" @click.stop="onRemoveRecent(idx)">✕</button>
            </div>
          </div>
        </div>

        <!-- 内嵌浏览器: 真 iframe 加载 dapp; X-Frame-Options 拒似时 提示外开 -->
        <div v-else class="db-frame-area">
          <div class="db-frame-toolbar">
            <button class="db-tool-btn" @click="onBack" :disabled="!canGoBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
            <button class="db-tool-btn" @click="onForward" :disabled="!canGoForward">›</button>
            <button class="db-tool-btn" @click="onReload">⟳</button>
            <button class="db-tool-btn" @click="onAddFavorite" :class="{ active: isFavorited }">★</button>
            <button class="db-tool-btn" @click="onOpenExternal" :title="'外部浏览器打开'">↗</button>
            <button class="db-tool-btn" @click="onCloseSite">✕</button>
          </div>
          <div class="db-frame-area-inner">
            <iframe
              v-if="currentSite.url"
              ref="frameRef"
              class="db-frame-iframe"
              :src="currentSite.url"
              referrerpolicy="no-referrer"
              sandbox="allow-scripts allow-popups allow-forms allow-same-origin"
              @load="onFrameLoad"
              @error="onFrameError"
            ></iframe>
            <div v-if="frameLoadError" class="db-frame-info">
              <div class="db-frame-icon">⚠️</div>
              <div class="db-frame-title">{{ currentSite.title }}</div>
              <div class="db-frame-url">{{ currentSite.url }}</div>
              <div class="db-frame-tip">该 dapp 拒绝嵌套 (X-Frame-Options). 请点上方 ↗ 按钮外开, 或使用 WalletConnect 连接.</div>
              <button class="db-frame-action" @click="onOpenExternal">在外部浏览器打开</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 收藏 sheet -->
    <div v-if="showFavSheet" class="db-mask" @click="showFavSheet = false">
      <div class="db-sheet" @click.stop>
        <div class="db-handle"></div>
        <div class="db-sheet-title">{{ t('ordnft.tab.my') }}</div>
        <div v-if="favorites.length === 0" class="db-empty">还没有收藏</div>
        <div
          v-for="(f, idx) in favorites"
          :key="idx"
          class="db-fav-row"
          @click="onOpenUrl(f.url, f.title); showFavSheet = false">
          <span class="db-fav-icon">🔖</span>
          <div class="db-fav-info">
            <div>{{ f.title }}</div>
            <div class="db-fav-url">{{ f.url }}</div>
          </div>
          <button class="db-fav-del" @click.stop="onRemoveFav(idx)">✕</button>
        </div>
      </div>
    </div>

    <!-- 真签名请求由全局 DappRequestHandler 接手 (App.vue 全局挂载), 这里不重复挂载避免误导 -->
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useChainStore } from '@/stores/useChainStore'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const chainStore = useChainStore()

const urlInput = ref('')
const showFavSheet = ref(false)

type Dapp = {
  id: string
  name: string
  symbol: string
  category: string
  color: string
  url: string
}
const recommendedDapps = ref<Dapp[]>([
  { id: 'unisat',    name: 'Unisat',    symbol: 'U', category: '钱包',     color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)', url: 'https://unisat.io' },
  { id: 'magiceden', name: 'Magic Eden', symbol: 'M', category: '铭文市场', color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)', url: 'https://magiceden.io/ordinals' },
  { id: 'okx-mp',    name: 'OKX 市场',  symbol: 'O', category: 'NFT',     color: 'linear-gradient(135deg,#000,#404040)', url: 'https://www.okx.com/web3/marketplace/ordinals' },
  { id: 'mempool',   name: 'Mempool',   symbol: 'M', category: '浏览器',  color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)', url: 'https://mempool.space' },
  { id: 'uniswap',   name: 'Uniswap',   symbol: 'U', category: 'DEX',     color: 'linear-gradient(135deg,#FF007A,#FF6BAA)', url: 'https://app.uniswap.org' },
  { id: 'opensea',   name: 'OpenSea',   symbol: 'O', category: 'NFT',     color: 'linear-gradient(135deg,#2081E2,#5AB8F5)', url: 'https://opensea.io' },
  { id: '1inch',     name: '1inch',     symbol: '1', category: 'DEX 聚合', color: 'linear-gradient(135deg,#1B314F,#2D5982)', url: 'https://app.1inch.io' },
  { id: 'pancake',   name: 'PancakeSwap', symbol: 'P', category: 'DEX',   color: 'linear-gradient(135deg,#D1884F,#E8B27E)', url: 'https://pancakeswap.finance' },
])

const recentSites = ref<{ url: string, title: string }[]>([
  { url: 'https://magiceden.io/ordinals', title: 'Magic Eden Ordinals' },
  { url: 'https://mempool.space',         title: 'Mempool · Bitcoin Explorer' },
])

const favorites = ref<{ url: string, title: string }[]>([
  { url: 'https://unisat.io',     title: 'Unisat Wallet' },
])

const currentSite = ref<{ url: string, title: string } | null>(null)
const canGoBack = ref(false)
const canGoForward = ref(false)
const isFavorited = computed(() =>
  currentSite.value && favorites.value.some(f => f.url === currentSite.value!.url)
)

// 真 iframe 状态
const frameRef = ref<HTMLIFrameElement | null>(null)
const frameLoadError = ref(false)
function onFrameLoad() { frameLoadError.value = false }
function onFrameError() { frameLoadError.value = true }
function onOpenExternal() {
  if (!currentSite.value) return
  window.open(currentSite.value.url, '_blank', 'noopener,noreferrer')
}

function onNavigate() {
  if (!urlInput.value.trim()) return
  haptic.tap()
  let url = urlInput.value.trim()
  if (!/^https?:\/\//.test(url)) {
    // 简单判断是搜索还是 URL
    if (url.includes('.') && !url.includes(' ')) {
      url = 'https://' + url
    } else {
      url = `https://www.google.com/search?q=${encodeURIComponent(url)}`
    }
  }
  onOpenUrl(url, getTitle(url))
}
function getTitle(url: string): string {
  try {
    const u = new URL(url)
    return u.hostname
  } catch {
    return url
  }
}
function onOpenUrl(url: string, title: string) {
  currentSite.value = { url, title }
  // 添加到最近
  recentSites.value = [
    { url, title },
    ...recentSites.value.filter(r => r.url !== url),
  ].slice(0, 8)
  urlInput.value = url
}
// 用 Google s2 favicon service 拿每个 DApp 自己的官方 logo
function dappLogo(url: string) {
  try {
    const u = new URL(url)
    return `data:,${u.hostname}&sz=128`
  } catch {
    return ''
  }
}

// img 加载失败 → 切到首字母 / 兜底 emoji fallback
function onLogoError(e: Event) {
  const img = e.target as HTMLImageElement
  const parent = img.parentElement
  if (parent) parent.dataset.noLogo = 'true'
}

function onOpenDapp(d: Dapp) {
  haptic.tap()
  // 加入最近访问, 然后外开新标签 (不进内嵌 mock frame)
  recentSites.value = [
    { url: d.url, title: d.name },
    ...recentSites.value.filter(r => r.url !== d.url),
  ].slice(0, 8)
  window.open(d.url, '_blank', 'noopener,noreferrer')
}
function onCloseSite() {
  haptic.tap()
  currentSite.value = null
  urlInput.value = ''
}
function onBack() {
  // 跨域 iframe.contentWindow.history.back 会被浏览器拒 (security policy),
  // 同源才走得通. 全局 fallback: 关闭嵌套视图返走 dapp 列表.
  if (!canGoBack.value) { onCloseSite(); return }
  try { frameRef.value?.contentWindow?.history.back() } catch { onCloseSite() }
}
function onForward() {
  if (!canGoForward.value) return
  try { frameRef.value?.contentWindow?.history.forward() } catch { /* cross-origin reject */ }
}
function onReload() {
  // 同样 same-origin 才能调 reload, 跨域重置 src 达到刷新效果.
  if (frameRef.value) {
    const url = currentSite.value?.url || ''
    frameRef.value.src = url + (url.includes('?') ? '&' : '?') + '_t=' + Date.now()
    frameLoadError.value = false
  }
}
function onAddFavorite() {
  if (!currentSite.value) return
  haptic.tap()
  if (isFavorited.value) {
    favorites.value = favorites.value.filter(f => f.url !== currentSite.value!.url)
    toast.info('已取消收藏')
  } else {
    favorites.value.push({ ...currentSite.value })
    toast.success('已加入收藏')
  }
}
function onRemoveRecent(idx: number) {
  recentSites.value.splice(idx, 1)
}
function onRemoveFav(idx: number) {
  favorites.value.splice(idx, 1)
  toast.info('已移除收藏')
}
function onShowFavorites() {
  haptic.tap()
  showFavSheet.value = true
}
function onSwitchChain() {
  router.push('/wallet/networks')
}
function goBack() {
  haptic.tap()
  if (currentSite.value) {
    currentSite.value = null
    urlInput.value = ''
    return
  }
  safeBack(router, route.name as string)
}
</script>

<style scoped>
.db-page { background: var(--bg); color: var(--text); min-height: 100%; }
.db-page .phone { background: var(--bg); }
.db-content { padding: 0 14px 32px; }

.db-top {
  display: grid;
  grid-template-columns: 32px 1fr 32px;
  align-items: center;
  padding: 12px 0;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 5;
}
.db-back, .db-fav {
  width: 32px; height: 32px;
  border: none;
  background: transparent;
  font-size: 22px;
  color: var(--text);
  cursor: pointer;
  border-radius: 999px;
}
.db-back:active, .db-fav:active { background: var(--soft); }
.db-title { font-size: 16px; font-weight: 800; margin: 0; text-align: center; }

.db-chain-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--soft);
  border-radius: 12px;
  margin-bottom: 10px;
}
.db-chip {
  width: 24px; height: 24px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  color: #fff;
  font-weight: 900;
  font-size: 13px;
}
.db-chain-name {
  flex: 1;
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
}
.db-chain-switch {
  padding: 4px 12px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
  color: var(--text);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

/* URL 栏 */
.db-url-bar {
  display: grid;
  grid-template-columns: 24px 1fr 36px;
  gap: 6px;
  align-items: center;
  padding: 8px 12px;
  background: var(--card);
  border: 1.5px solid var(--line);
  border-radius: 12px;
  margin-bottom: 14px;
}
.db-url-secure { font-size: 14px; color: #19c37d; }
.db-url-input {
  background: transparent;
  border: none;
  outline: none;
  font-size: 13px;
  color: var(--text);
  font-family: inherit;
}
.db-url-input::placeholder { color: var(--sub); }
.db-go-btn {
  width: 32px; height: 32px;
  border: none;
  border-radius: 8px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 18px;
  font-weight: 800;
  cursor: pointer;
}
.db-go-btn:active { transform: scale(0.92); }

/* 首页 */
.db-section-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 12px;
  font-weight: 700;
  color: var(--sub);
  padding: 14px 4px 10px;
}
.db-section-link {
  font-size: 12px;
  color: #C76E0A;
  cursor: pointer;
}

.db-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.db-grid-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 4px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.db-grid-item:active { transform: scale(0.96); background: var(--soft); }
.db-grid-icon {
  position: relative;
  width: 44px; height: 44px;
  border-radius: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  display: inline-flex; align-items: center; justify-content: center;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(15, 15, 17, 0.05);
}
.db-grid-img {
  width: 70%; height: 70%;
  object-fit: contain;
  display: block;
}
.db-grid-fb {
  display: none;
  position: absolute; inset: 0;
  align-items: center; justify-content: center;
  color: #fff;
  font-weight: 900;
  font-size: 18px;
  text-transform: uppercase;
}
.db-grid-icon[data-no-logo="true"] .db-grid-img { display: none; }
.db-grid-icon[data-no-logo="true"] .db-grid-fb { display: flex; }
.db-grid-name {
  font-size: 11px;
  font-weight: 700;
  color: var(--text);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.db-grid-tag {
  font-size: 9px;
  color: var(--sub);
}

.db-recent-list { display: grid; gap: 6px; }
.db-recent-row {
  display: grid;
  grid-template-columns: 32px 1fr 28px;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
}
.db-recent-row:active { background: var(--soft); }
.db-recent-icon {
  position: relative;
  width: 32px; height: 32px;
  border-radius: 9px;
  background: var(--card);
  border: 1px solid var(--line);
  display: inline-flex; align-items: center; justify-content: center;
  overflow: hidden;
}
.db-recent-img {
  width: 70%; height: 70%;
  object-fit: contain;
  display: block;
}
.db-recent-fb {
  display: none;
  position: absolute; inset: 0;
  align-items: center; justify-content: center;
  font-size: 16px;
}
.db-recent-icon[data-no-logo="true"] .db-recent-img { display: none; }
.db-recent-icon[data-no-logo="true"] .db-recent-fb { display: flex; }
.db-recent-info { min-width: 0; overflow: hidden; }
.db-recent-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.db-recent-url {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.db-recent-del {
  width: 28px; height: 28px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--sub);
  font-size: 14px;
  cursor: pointer;
}
.db-recent-del:active { background: var(--soft); }

/* 模拟浏览器视图 */
.db-frame-area {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  overflow: hidden;
}
.db-frame-toolbar {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
  padding: 6px;
  background: var(--soft);
  border-bottom: 1px solid var(--line);
}
.db-tool-btn {
  height: 32px;
  border: none;
  border-radius: 8px;
  background: var(--card);
  color: var(--text);
  font-size: 16px;
  cursor: pointer;
}
.db-tool-btn:disabled { opacity: 0.3; cursor: not-allowed; }
.db-tool-btn:active:not(:disabled) { background: var(--soft); }
.db-tool-btn.active { color: #F7931A; }

.db-frame-area-inner { position: relative; padding: 0; min-height: 480px; display: flex; }
.db-frame-iframe {
  width: 100%;
  min-height: 480px;
  border: 0;
  background: var(--bg, #0d0d0f);
}
.db-frame-info {
  text-align: center;
}
.db-frame-icon { font-size: 44px; margin-bottom: 10px; }
.db-frame-title {
  font-size: 16px;
  font-weight: 800;
  margin-bottom: 4px;
}
.db-frame-url {
  font-size: 11px;
  color: var(--sub);
  margin-bottom: 18px;
  word-break: break-all;
}
.db-frame-tip {
  font-size: 12px;
  color: var(--sub);
  margin-bottom: 18px;
}
.db-frame-permissions {
  text-align: left;
  background: var(--soft);
  border-radius: 10px;
  padding: 12px;
  margin-bottom: 18px;
}
.db-perm-title { font-size: 11px; font-weight: 700; color: var(--sub); margin-bottom: 6px; }
.db-perm-item { font-size: 12px; padding: 2px 0; color: var(--text); }
.db-frame-action {
  width: 100%;
  padding: 12px;
  border: none;
  border-radius: 10px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}
.db-frame-action:active { transform: scale(0.98); }

/* 收藏 sheet */
.db-mask {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 200;
  display: flex;
  align-items: flex-end;
}
:root.is-desktop .db-mask { position: absolute; }
.db-sheet {
  width: 100%;
  background: var(--card);
  border-radius: 18px 18px 0 0;
  padding: 8px 16px 24px;
  max-height: 70vh;
  overflow-y: auto;
}
.db-handle {
  width: 40px; height: 4px;
  background: var(--line);
  border-radius: 2px;
  margin: 0 auto 14px;
}
.db-sheet-title { font-size: 14px; font-weight: 800; text-align: center; margin-bottom: 14px; }
.db-empty { text-align: center; padding: 24px 0; color: var(--sub); font-size: 13px; }
.db-fav-row {
  display: grid;
  grid-template-columns: 24px 1fr 24px;
  gap: 10px;
  align-items: center;
  padding: 10px 4px;
  cursor: pointer;
  border-bottom: 1px solid var(--line);
}
.db-fav-row:last-child { border-bottom: none; }
.db-fav-icon { font-size: 16px; }
.db-fav-info { min-width: 0; overflow: hidden; font-size: 13px; font-weight: 700; }
.db-fav-url { font-size: 10px; color: var(--sub); margin-top: 2px; }
.db-fav-del {
  width: 24px; height: 24px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--sub);
  font-size: 14px;
  cursor: pointer;
}
</style>
