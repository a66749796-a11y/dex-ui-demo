// DEMO 安装引导组件
// 用户首次访问时弹出引导，教用户添加到主屏幕
// 已安装 PWA 的用户不显示

<template>
  <transition name="guide-fade">
    <div v-if="show" class="install-guide-overlay" @click.self="dismiss">
      <div class="install-guide-card">
        <!-- 图标 (用 DEMO logo) -->
        <img src="/icon.svg" alt="logo" class="guide-icon-img" />

        <!-- 标题 -->
        <div class="guide-title">添加到主屏幕</div>
        <div class="guide-subtitle">像 App 一样使用 DEMO</div>

        <!-- iOS Safari: 显示分步引导 -->
        <div v-if="platform === 'ios'" class="guide-steps">
          <div class="guide-step">
            <span class="step-num">1</span>
            <span class="step-text">点击底部分享按钮 <span class="icon-inline">□↑</span></span>
          </div>
          <div class="guide-step">
            <span class="step-num">2</span>
            <span class="step-text">滑动找到「添加到主屏幕」</span>
          </div>
          <div class="guide-step">
            <span class="step-num">3</span>
            <span class="step-text">点击右上角「添加」</span>
          </div>
        </div>

        <!-- Android / 桌面 Chrome: 显示一键安装提示 -->
        <div v-else-if="platform === 'chrome'" class="guide-steps single-line">
          <div class="guide-step">
            <span class="step-num">✓</span>
            <span class="step-text">点下方按钮一键安装到桌面</span>
          </div>
        </div>

        <!-- 其他浏览器 (FireFox/Edge 等): 通用引导 -->
        <div v-else class="guide-steps">
          <div class="guide-step">
            <span class="step-num">1</span>
            <span class="step-text">浏览器菜单 → 添加到主屏幕 / 安装应用</span>
          </div>
        </div>

        <!-- 提示 -->
        <div class="guide-tip">
          添加后从桌面图标打开, 全屏 · 离线可开 · 像原生 App
        </div>

        <!-- 按钮 -->
        <div class="guide-actions">
          <button class="guide-btn-secondary" @click="dismiss">稍后</button>
          <button
            v-if="platform === 'chrome' && deferredPrompt"
            class="guide-btn"
            @click="installNow"
          >立即安装</button>
          <button v-else class="guide-btn" @click="dismiss">知道了</button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'

type Platform = 'ios' | 'chrome' | 'other'

const show = ref(false)
const dismissed = ref(false)
const platform = ref<Platform>('other')
// Chrome/Android beforeinstallprompt 事件 (用户可一键安装)
const deferredPrompt = ref<BeforeInstallPromptEvent | null>(null)

// 浏览器原生类型声明 (TS 默认无 BeforeInstallPromptEvent)
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function detectPlatform(): Platform {
  const ua = navigator.userAgent
  // iOS Safari (含 iPad iPadOS) — 排除 Chrome on iOS (走 webkit 但功能受限相同, 引导一致)
  if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'ios'
  }
  // Android Chrome / 桌面 Chrome / Edge: 一旦 beforeinstallprompt 触发, 切到 chrome 模式
  if (/chrome|crios|edg/i.test(ua) && !/firefox/i.test(ua)) {
    return 'chrome'
  }
  return 'other'
}

// 检测是否已安装为 PWA
function isInstalled(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches
    || (window.navigator as { standalone?: boolean }).standalone === true
}

// 检查是否已关闭过
function wasDismissed(): boolean {
  try {
    return localStorage.getItem('dex_install_guide_dismissed') === 'true'
  } catch {
    return false
  }
}

function dismiss() {
  dismissed.value = true
  show.value = false
  try {
    localStorage.setItem('dex_install_guide_dismissed', 'true')
  } catch { /* noop */ }
}

async function installNow() {
  if (!deferredPrompt.value) {
    dismiss()
    return
  }
  try {
    await deferredPrompt.value.prompt()
    const choice = await deferredPrompt.value.userChoice
    if (choice.outcome === 'accepted') {
      // 用户已同意安装, 关闭引导 (不再 dismiss localStorage, 因为 appinstalled 会触发)
      show.value = false
    }
  } catch { /* noop */ }
  deferredPrompt.value = null
}

function onBeforeInstallPrompt(e: Event) {
  // 阻止 Chrome 自动弹默认 banner, 改由我们自己 UI 控制时机
  e.preventDefault()
  deferredPrompt.value = e as BeforeInstallPromptEvent
  if (platform.value === 'other') platform.value = 'chrome'
}

function onAppInstalled() {
  // 安装完成, 永久标记
  try {
    localStorage.setItem('dex_install_guide_dismissed', 'true')
  } catch { /* noop */ }
  show.value = false
  deferredPrompt.value = null
}

onMounted(() => {
  // 已安装或已关闭 → 不弹
  if (isInstalled() || wasDismissed()) return

  platform.value = detectPlatform()
  window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
  window.addEventListener('appinstalled', onAppInstalled)

  // 修 (PWA 沉浸式): iOS Safari 用户必须"添加到主屏"才能去 Safari 工具栏拿 native 体验,
  //   60s 太晚, 用户已被 Safari toolbar 白边干扰. 缩到 8s, 让引导更早出现.
  //   已 install 或主动 dismiss 过的用户不会被打扰 (上面 isInstalled / wasDismissed 已守).
  setTimeout(() => {
    if (!dismissed.value && !isInstalled()) {
      show.value = true
    }
  }, 8000)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
  window.removeEventListener('appinstalled', onAppInstalled)
})
</script>

<style scoped>
.install-guide-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.install-guide-card {
  background: #1c1c1e;
  border-radius: 20px;
  padding: 32px 24px 24px;
  width: 300px;
  text-align: center;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.guide-icon-img {
  width: 72px;
  height: 72px;
  border-radius: 18px;
  margin: 0 auto 12px;
  display: block;
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.15);
}

.guide-title {
  font-size: 20px;
  font-weight: 900;
  color: #fff;
  margin-bottom: 4px;
}

.guide-subtitle {
  font-size: 14px;
  color: #8e8e93;
  margin-bottom: 20px;
}

.guide-steps {
  text-align: left;
  margin-bottom: 16px;
}

.guide-step {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  color: #e5e5ea;
  font-size: 14px;
}

.step-num {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #F7931A;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 900;
  flex-shrink: 0;
}

.icon-inline {
  font-size: 16px;
}

.guide-tip {
  font-size: 12px;
  color: #636366;
  line-height: 1.4;
  margin-bottom: 20px;
  padding: 10px;
  background: #2c2c2e;
  border-radius: 10px;
}

.guide-actions {
  display: flex;
  gap: 10px;
}

.guide-btn,
.guide-btn-secondary {
  flex: 1;
  height: 44px;
  border: none;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  transition: opacity 0.2s, transform 0.1s;
}

.guide-btn {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.20);
}

.guide-btn-secondary {
  background: #2c2c2e;
  color: #e5e5ea;
}

.guide-btn:active,
.guide-btn-secondary:active {
  opacity: 0.85;
  transform: scale(0.98);
}

.guide-steps.single-line {
  margin-bottom: 8px;
}

/* 过渡动画 */
.guide-fade-enter-active,
.guide-fade-leave-active {
  transition: opacity 0.3s ease;
}

.guide-fade-enter-from,
.guide-fade-leave-to {
  opacity: 0;
}
</style>
