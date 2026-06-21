<template>
  <div class="app">
    <!-- Top fixed header -->
    <div class="top-fixed">
      <div class="top-left">
        <!-- Back buttons will be dynamic based on route -->
        <button v-if="showBack" class="back" type="button" aria-label="返回上一页" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>
        <div v-else class="back blank"> </div>
      </div>
    </div>

    <!-- 首次安装引导 -->
    <InstallGuide />

    <!-- Anti-phishing 短语 (用户设置后顶部常显, 钓鱼网站克隆 UI 时此处空白让用户警觉) -->
    <div v-if="antiPhishingStore.enabled" class="anti-phishing-bar">
      <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
      <span>{{ antiPhishingStore.phrase }}</span>
    </div>

    <!-- 全局 toast 通知 (Teleport 到 body, 不影响布局) -->
    <AppToast />

    <!-- 全局网络状态条 (离线红条 / 恢复绿条, online/offline 浏览器事件监听) -->
    <NetworkBanner />

    <!-- 全局锁屏 (生物识别) -->
    <LockScreen
      :locked="lockStore.locked"
      @unlock="lockStore.unlock()"
      @fallback-password="onUsePassword"
    />

    <!-- 全局 DApp 请求处理 (授权 / PSBT 签名 / 等) -->
    <DappRequestHandler />

    <!-- 去中心化通道动钱授权弹窗 (Phase 1 收尾: 护栏的真实人脸, 默认不弹) -->
    <WalletAuthDialog />

    <!-- 全局 Modal/Sheet 容器 () -->
    <ModalHost />

    <!-- Main content area - router view (fixed tab bar is outside) -->
    <!-- (2026-05-09) 删除全局横滑切 tab 手势, 用户经常误触跳页.
         仅保留底部 BottomNavBar 点击切换. -->
    <div class="app-content" :class="{ 'no-bottom-nav': !showBottomNav }">
      <div class="page-wrap">
        <router-view v-slot="{ Component, route }">
          <transition :name="routeTransition">
            <keep-alive :max="8">
              <Suspense>
                <component :is="Component" :key="route.path" />
                <template #fallback>
                  <div class="page-loading">
                    <div class="page-loading-spinner"></div>
                  </div>
                </template>
              </Suspense>
            </keep-alive>
          </transition>
        </router-view>
      </div>
    </div>

    <!-- 底部 Tab Bar - fixed 定位，独立于内容区 -->
    <nav class="bottom-nav" v-show="showBottomNav" role="navigation" aria-label="主导航">
      <div class="bottom-nav-inner" :style="{ gridTemplateColumns: `repeat(${navigation.length}, 1fr)` }">
        <router-link 
          v-for="nav in navigation" 
          :key="nav.id"
          :to="nav.route"
          class="bnav"
          :class="{ active: isNavActive(nav), center: nav.center }"
          :aria-label="nav.label"
          :aria-current="isNavActive(nav) ? 'page' : undefined"
          @click.native="haptic.tap()"
        >
          <div class="bi">
            <svg v-if="nav.icon === 'home'" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
            <svg v-else-if="nav.icon === 'chart'" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg>
            <svg v-else-if="nav.icon === 'swap'" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
            <svg v-else-if="nav.icon === 'wallet'" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 10h20"/><circle cx="17" cy="15" r="1.5"/></svg>
            <svg v-else-if="nav.icon === 'user'" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            <svg v-else-if="nav.icon === 'compass'" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>
            <svg v-else-if="nav.icon === 'trending'" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
            <svg v-else-if="nav.icon === 'zap'" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
            <!-- 2026-05-16: payment 图标 = BTC logo (用户钱包底部 Tab 中间凸起 → 跳 /dex-l2) -->
            <img v-else-if="nav.icon === 'payment'" src="/icon.svg" alt="BTC" class="nav-dex-logo" />
            <svg v-else-if="nav.icon === 'settings'" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            <span v-if="nav.id === 'trade' && orderBadgeCount > 0" class="badge">{{ orderBadgeCount > 99 ? '99+' : orderBadgeCount }}</span>
            <span v-if="nav.id === 'btc-wallet' && walletBadgeCount > 0" class="badge-dot"></span>
          </div>
          <div class="bt">{{ nav.label }}</div>
        </router-link>
      </div>
    </nav>
</div>
</template>

<script setup lang="ts">
import { computed, ref, provide, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { safeBack, detectNavMode, consumeSkipModeDetect, validateParentRouteMap, safeReadNavMode, safeWriteNavMode, DEX_NAVIGATION, WALLET_NAVIGATION, MAIN_TAB_ROUTE_NAMES, type NavMode } from './utils/navigation'
import InstallGuide from './components/InstallGuide.vue'
import AppToast from './components/AppToast.vue'
import NetworkBanner from './components/NetworkBanner.vue'
import LockScreen from './components/LockScreen.vue'
import DappRequestHandler from './components/DappRequestHandler.vue'
import ModalHost from './components/ModalHost.vue'
import WalletAuthDialog from './components/WalletAuthDialog.vue'
import { haptic } from './utils/haptic'
import { useFocusScroll } from './composables/useFocusScroll'
import { useUpdateNotice } from './composables/useUpdateNotice'
import { usePriceStore } from './stores/usePriceStore'
import { useInscriptionFloorStore } from './stores/useInscriptionFloorStore'
import { useLockStore } from './stores/useLockStore'
import { useModalStore } from './stores/useModalStore'
import { useAntiPhishingStore } from './stores/useAntiPhishingStore'
import { useWalletProfileStore } from './stores/useWalletProfileStore'
import { useWalletStore } from './stores/useWalletStore'
import { useWalletAuthDialogStore } from './stores/useWalletAuthDialogStore'
import { setMoneyMoveAuthorizer } from './utils/walletAuthGuard'
import { hasDevicePassword, getDevicePassword } from './wallet/local/devicePassword'
import { hasSavedWallet } from './wallet/local/walletService'
import { isUnlocked as workerIsUnlocked } from './wallet/local/walletProxy'
import { toast } from './stores/useToastStore'

const antiPhishingStore = useAntiPhishingStore()

// 启动全局价格订阅 (30s 轮询 CoinGecko 公共 API)
const priceStore = usePriceStore()
// 2026-05-10: BRC-20 OKX 地板价 store, 启动 30s 全表自动 reload
// (: "BRC-20 余额显示都从 OKX 地板价来 + 跟随地板价变动调整").
// 数据走本地数据源(演示),
// 一次拉 10000+ ticker 全表 ~5MB JSON, gzip ~500KB, 30s 一次零成本.
const floorStore = useInscriptionFloorStore()
// P3: 启动全局多 profile 多链余额 30s 后台 refresh, 让 hero / WalletSwitchPage 跨钱包
// 法币聚合不依赖具体页面挂载 (老版只在 WalletSwitchPage onMounted 起 timer).
const walletProfileStore = useWalletProfileStore()
const walletStore = useWalletStore()
// 去中心化通道动钱授权弹窗的状态桥 (App 启动即注册真实授权器)。
const walletAuthDialogStore = useWalletAuthDialogStore()
onMounted(() => {
  // === 去中心化通道 Phase 1 收尾: 注册「真实弹窗」授权器 (替换默认全拒) ===
  // walletAuthGuard 默认是 denyAllAuthorizer (全拒, fail-closed)。这里把它换成一个
  // 真正弹 WalletAuthDialog 等用户点击的授权器:
  //   - requestAuthorization(req) 摆出请求并挂起 Promise;
  //   - 用户点「确认授权」→ store.approve() → resolve(true);
  //   - 取消 / 关闭 / 异常 → resolve(false)。
  // 这绝不是「自动返回 true」: 唯一 true 的来路是用户那一下点击 (见 store 注释)。
  // Phase 1 不调任何动钱方法, 所以本阶段它就位但不会被触发。
  setMoneyMoveAuthorizer((req) => walletAuthDialogStore.requestAuthorization(req))

  priceStore.start()
  floorStore.startAutoRefresh()
  walletProfileStore.startBackgroundBalanceRefresh()
  // Plan B 全局静默解锁: 刷新页面后 worker 是新鲜的, walletStore.isConnected=false,
  // 用户会看到 "导入钱包开始使用" 横幅 + 0 余额 + BRC20 资产丢失. 这里 fire-and-forget
  // 用 device password 立刻 unlock, 让所有页面 (BtcWalletPage / HomePage / AssetsPage)
  // 能直接读到链上数据.
  //
  // 修 (2026-05-13): 老条件 `!walletStore.isConnected` 会被 walletStore.initialize 情况 2
  // (sessionStorage meta hydrate → isConnected=true, 但 worker 内 _unlocked=null) 误判
  // skip. iOS Safari / PWA refresh 后这种 case 非常常见, 用户点一键发送 SIWB signMessage
  // → proxy.signMessage → worker 抛 "钱包未解锁, 请先导入助记词".
  //
  // 改为真问 worker.isUnlocked() (async via proxy, 跨 worker message), 若 worker 内部
  // 私钥丢了就静默 re-unlock. 异步 IIFE 不 block mount 其他 store 启动.
  ;(async () => {
    if (!hasSavedWallet() || !hasDevicePassword()) return
    let workerOk = false
    try { workerOk = await workerIsUnlocked() } catch { workerOk = false }
    if (workerOk) return
    walletStore.unlock(getDevicePassword()).catch((e) => {
      // 老钱包 (用用户密码加密) 解不开, 让 UnlockWalletPage 走 fallback 流程
      console.warn('[boot] silent auto-unlock failed (legacy wallet?):', e?.message || e)
    })
  })()
})

// 全局键盘自动滚 (P1 ): input/textarea focus 时自动滚到屏幕中央, 防被键盘挡
useFocusScroll()

// : PWA Service Worker 真新版本提示 + 真旧 cache 真清 (prod 限定, dev 自短路)
useUpdateNotice()
onUnmounted(() => {
  priceStore.stop()
  floorStore.stopAutoRefresh()
})

// 全局锁屏 (生物识别)
const lockStore = useLockStore()
onMounted(() => {
  if (lockStore.bioEnabled) lockStore.startWatching()
  // dev: 校验 parentRouteMap 与 router 同步
  if (import.meta.env.DEV) validateParentRouteMap(router)
})

function onUsePassword() {
  toast.info('密码解锁开发中, 暂用生物识别')
}

// 全局委托数 badge (mock 5, TradePage 会更新真值)
const orderBadgeCount = ref(0)
provide('orderBadgeCount', orderBadgeCount)

// 钱包待处理数 badge (pending tx count)
const walletBadgeCount = ref(0)
provide('walletBadgeCount', walletBadgeCount)

const route = useRoute()
const router = useRouter()

// 路由切换动画方向感知 ( #3)
// - forward (router.push 进入新页面): 新页从右滑入, 旧页向左滑出 (iOS Push)
// - back (router.back / 浏览器返回): 新页从左滑入, 旧页向右滑出 (iOS Pop)
// - replace / 同位: fade
const routeTransition = ref<'route-forward' | 'route-back' | 'route-fade'>('route-fade')
let lastPosition = (history.state?.position as number | undefined) ?? 0

router.afterEach((to, from) => {
  // 路由切换时关闭所有 Modal/Sheet, 防止跨路由孤立遮挡 ()
  // - 用户开 modal → 浏览器 back: modal 不会自动关, 新页面被遮住
  // - modal 内 emit('confirm', ...) 触发路由跳转: modal 已在 onResult close, stack 空, 此处 no-op
  // - closeAll 内部 resolve(null), 正在 await 的调用方收到 null (视为用户取消)
  if (from.name) useModalStore().closeAll()

  // : 基础 title 更新 — 路由 meta.title 定义了就用, 否则默认 app name
  // (分享链接预览 / 多 tab 切换辨识 / PWA 标题)
  const title = (to.meta as { title?: string }).title
  document.title = title ? `${title} · DEMO` : 'DEMO · 原生比特币钱包 × 交易所'

  const newPos = (history.state?.position as number | undefined) ?? 0
  if (!from.name) {
    // 首次进入, 不动画
    routeTransition.value = 'route-fade'
  } else {
    // 跨模式切换 (DEX ↔ Wallet) 用 fade — 视觉上表达"视角切换"而非"深入子页面"
    // (相同模式 / 任一为通用页时 fall through 到 forward/back)
    const fromMode = detectNavMode(from)
    const toMode = detectNavMode(to)
    if (fromMode && toMode && fromMode !== toMode) {
      routeTransition.value = 'route-fade'
    } else if (newPos > lastPosition) {
      routeTransition.value = 'route-forward'
    } else if (newPos < lastPosition) {
      routeTransition.value = 'route-back'
    } else {
      routeTransition.value = 'route-fade'
    }
  }
  lastPosition = newPos
})

// Tab 导航数据 (DEX 5 Tab + Wallet 5 Tab) 抽到 utils/navigation.ts 作为单一真相源.
// 演变历史见那里.

// nav 模式记忆 (sessionStorage), 让钱包子系统连续.
// 路径 → 模式 推断已抽到 utils/navigation.ts:detectNavMode (P21).
const navMode = ref<NavMode>(safeReadNavMode() || 'dex')

// 进入特定路由时自动切换并记忆 (走集中式 detectNavMode, 优先读 route.meta.navMode)
watch(() => route.fullPath, () => {
  // : gotoWallet/gotoDex 设置 keepNavMode=true 时, 跳过本次 auto-detect
  // (否则 watcher 会用 path 前缀推断覆盖用户的 keepNavMode 意图)
  if (consumeSkipModeDetect()) {
    safeWriteNavMode(navMode.value)
    return
  }
  // 传 route 对象 (含 meta) 让 detectNavMode 可走声明式规则
  const detected = detectNavMode(route)
  if (detected !== null) {
    navMode.value = detected
  } else {
    // : detected === null 时 (e.g. /search, /scan 通用页) 优先读 sessionStorage,
    // 尊重 gotoDex/gotoWallet 刚写入的意图. 若 storage 无值则保留当前 navMode.
    const stored = safeReadNavMode()
    if (stored) navMode.value = stored
  }
  safeWriteNavMode(navMode.value)
}, { immediate: true })

const navigation = computed(() =>
  navMode.value === 'wallet' ? WALLET_NAVIGATION : DEX_NAVIGATION
)

// 底部导航只在主要页面显示, 详情/子页面隐藏.
// MAIN_TAB_ROUTE_NAMES 由 DEX_NAVIGATION + WALLET_NAVIGATION 自动派生 (navigation.ts)
const showBottomNav = computed(() => MAIN_TAB_ROUTE_NAMES.has(route.name as string))

// 底部导航高亮: 支持 id 和 route 路径双重匹配
function isNavActive(nav: { id: string; route: string }): boolean {
  if (route.name === nav.id) return true
  // 兜底: 若 Tab 子页面 route.name 与 Tab id 不一致 (e.g. /assets/detail name='asset-detail'),
  // 走路径前缀匹配. 排除 '/' 避免误匹配所有页面.
  if (nav.route === '/') return false
  // 严格边界: 精确相等 或 路径分段边界, 避免 /swap 误 match /swap-foo
  return route.path === nav.route || route.path.startsWith(nav.route + '/')
}

// (2026-05-09) 全局横滑切底部 tab 手势已删除: 用户反馈经常误触跳页.
// 仅保留 BottomNavBar 点击切换.

const showBack = computed(() => {
  // 只在需要 App.vue 返回按钮的页面显示（页面自身没有返回按钮的）
  const needsAppBack = ['search', 'filter-overlay', 'mainnet-home', 'trade-detail-orderbook', 'trade-more']
  return needsAppBack.includes(route.name as string)
})

const goBack = () => {
  safeBack(router, route.name as string)
}

// 删除未使用的 isStandalone (PWA 检测在其它地方处理)
</script>

<style scoped>
/* Copy original CSS for app structure */
/* ==============================
   App Shell 核心布局
   改造重点：fixed tab bar + 安全区
   ============================== */

.app {
  width: 100%;
  height: 100%;
  height: 100dvh;
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

/* 主内容区 - flex 撑满 tab bar 上方 */
.app-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  /* 默认 (Safari) 只留 tabbar 高度; standalone 模式下面再单独加 sab */
  padding-bottom: var(--tabbar-height);
  overflow: hidden;
  min-height: 0;
}

/* 修 (PWA 底部空白): showBottomNav=false 的页面 (详情/导入/设置等), .bottom-nav
 * 不显示但 .app-content 默认 padding-bottom 98px 仍在, 用户看到下面一大块空白.
 * 没 nav 的页面只保留 home indicator 安全区 (sab) 即可, 不再留 tabbar 高度. */
.app-content.no-bottom-nav {
  padding-bottom: var(--sab, 0px);
}

/* standalone 模式：状态栏高度安全区 + 底部加 sab (因 tabbar 含 sab) */
.is-standalone .app-content {
  padding-top: var(--sat, 0px);
  padding-bottom: calc(var(--tabbar-height) + var(--sab, 0px));
}
.is-standalone .app-content.no-bottom-nav {
  padding-bottom: var(--sab, 0px);
}

/* 浏览器下 sab=0, calc 公式自动塌缩, 不再单独覆写 .is-browser .app-content */

/* 浏览器模式 + 没 nav 的页面: 完全无 padding */
.is-browser .app-content.no-bottom-nav {
  padding-bottom: 0;
}

/* 页面包裹层 - 独立滚动 */
.page-wrap {
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
}

/* 顶部返回按钮 - 绝对定位浮动层 */
.top-fixed {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  z-index: 70;
  padding: calc(10px + var(--sat, 0px)) 14px 10px;
  display: flex;
  align-items: center;
  pointer-events: none;
}

.top-left {
  display: flex;
  align-items: center;
  pointer-events: none; /* 默认透传, 让子页面自己的返回按钮接收点击 */
}

.back {
  min-width: 34px;
  height: 34px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(17, 17, 17, 0.74);
  color: #fff;
  font-size: 18px;
  font-weight: 900;
  backdrop-filter: blur(10px);
  border: none;
  cursor: pointer;
  pointer-events: auto; /* 仅真实按钮接收点击 */
}

.back.blank {
  opacity: 0;
  pointer-events: none;
}

/* Anti-phishing 短语带 - 顶部常显, 钓鱼站克隆 UI 时空白警告 */
.anti-phishing-bar {
  position: fixed;
  top: calc(var(--sat, 0px) + 6px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 60;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  background: rgba(25, 195, 125, 0.15);
  color: #16a34a;
  border: 1px solid rgba(25, 195, 125, 0.3);
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  pointer-events: none;
  max-width: 60vw;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  backdrop-filter: blur(8px);
}
:root.theme-dark .anti-phishing-bar {
  background: rgba(25, 195, 125, 0.18);
  color: #4ade80;
}

/* ==============================
   底部 Tab Bar - fixed 定位
   独立于 app-content 流
   ============================== */
.bottom-nav {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  /* v24: 默认 (Safari 浏览器) = 纯 64px, 无 sab 留白. */
  height: var(--tabbar-height);
  padding-bottom: 0;
  z-index: 100;
  box-sizing: border-box;
  background: #FAFAFA;
  border-top: 1px solid var(--line);
}

/* Tab 按钮内层容器 - 默认充满 tabbar, 内容垂直居中 */
.bottom-nav-inner {
  height: var(--tabbar-height);
  display: grid;
  align-items: center;
  padding-bottom: 0;
}

/* PWA standalone (iPhone 主屏图标启动) v25: 真正贴物理底.
 * iOS PWA window.innerHeight 不含 home indicator (sab=34) 区, 所以 bottom:0
 * 锚到的是 viewport 底 ≠ 物理底. 用 bottom: -sab 把 tabbar 向下推 34px,
 * 物理底完全被 tabbar 米黄覆盖, home indicator 白条压在 tabbar 米黄上 (native 体验).
 * height 同时加 sab, labels 仍在上 64px (padding-bottom: sab 把它们往上顶).  */
.is-standalone .bottom-nav {
  height: calc(var(--tabbar-height) + var(--sab, 0px));
  bottom: calc(-1 * var(--sab, 0px));
  padding-bottom: var(--sab, 0px);
  box-shadow: 0 -1px 12px rgba(0, 0, 0, 0.04);
  border-top: 1px solid rgba(0, 0, 0, 0.06);
}
.is-standalone .bottom-nav-inner {
  /* PWA 模式: labels/icons 锚定到 tabbar 上半部, 给 home indicator 留呼吸空间.
     pb:68 经过反复人眼校准的最佳值, 不要随意改 (用户每台 iPhone 都看这个位置). */
  height: var(--tabbar-height);
  align-items: end;
  padding-bottom: 68px;
}

/* dark 主题反转 */
:root.theme-dark .bottom-nav {
  background: #0b0d12;
}
:root.theme-dark .is-standalone .bottom-nav {
  box-shadow: 0 -1px 12px rgba(0, 0, 0, 0.3);
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.bnav {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  color: #949ba8;
  text-decoration: none;
}

/* 底部 nav active 色 由棕 #C76E0A 改为比特币官方橙 #F7931A (跟品牌色一致) */
.bnav.active {
  color: #F7931A;
}
:root.theme-dark .bnav.active {
  color: #F7931A; /* dark 主题下亮一档可读 */
}

/* 中间交易按钮突出样式 */
.bnav.center {
  position: relative;
  z-index: 1;
}

/* 中间 CTA 从黄渐变改为比特币官方橙 (避免跟黄色会报警 banner 混淆, 同时减饱和度) */
.bnav.center .bi {
  font-size: 26px;
  width: 46px;
  height: 46px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 0;
  margin-top: -16px;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.32);
  transition: all 0.2s ease;
}

.bnav.center.active .bi {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); /* active: 深一点的橙 */
  box-shadow: 0 4px 14px rgba(247, 147, 26, 0.42);
}

/* 2026-05-16: 中间凸起按钮如果用 DEMO logo 图片 (payment 入口),
   去掉内层橙色渐变 + 用 logo 自身的圆作为按钮主体, 保留外发光阴影. */
.bnav.center .bi:has(.nav-dex-logo) {
  background: transparent;
  padding: 0;
}
.nav-dex-logo {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}

.bnav.center .bt {
  margin-top: 5px;
  font-size: 11px;
  font-weight: 900;
  color: var(--text);
}
:root.theme-dark .bnav.center .bt { color: #EAECEF; }

.bnav.center.active .bt {
  color: #F7931A;
}
:root.theme-dark .bnav.center.active .bt { color: #F7931A; }

.bi {
  font-size: 18px;
  line-height: 1;
  margin-bottom: 3px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}
.bi svg {
  display: block;
}

.badge {
  position: absolute;
  top: -6px;
  right: -10px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: #f45b73;
  color: #fff;
  font-size: 9px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.badge-dot {
  position: absolute;
  top: -2px;
  right: -4px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f45b73;
  border: 1.5px solid var(--card);
}

.bt {
  font-size: 11px;
  font-weight: 800;
}

/* ======= 路由切换动画 ( iOS 转场风格 + 方向感知) =======
 * 三种动画分别对应:
 * - route-forward (push): 新页从右滑入, 旧页向左滑出 (iOS Push)
 * - route-back (back/pop): 新页从左滑入, 旧页向右滑出 (iOS Pop)
 * - route-fade (replace/同位): 仅淡入淡出 (无方向)
 *
 * 关键参数:
 * - cubic-bezier(0.32, 0.72, 0, 1) 是 iOS spring 标准曲线
 * - 320ms enter / 280ms leave 模拟 iOS Native 节奏感
 * - translate3d 强制 GPU 合成层, 60fps 流畅
 */

/* === forward: 进新页 === */
.route-forward-enter-active,
.route-back-enter-active {
  transition: transform 0.32s cubic-bezier(0.32, 0.72, 0, 1),
              opacity 0.22s ease;
  will-change: transform, opacity;
}
.route-forward-leave-active,
.route-back-leave-active {
  transition: transform 0.28s cubic-bezier(0.32, 0.72, 0, 1),
              opacity 0.18s ease;
  will-change: transform, opacity;
}

.route-forward-enter-from {
  transform: translate3d(40px, 0, 0);
  opacity: 0;
}
.route-forward-leave-to {
  transform: translate3d(-16px, 0, 0);
  opacity: 0;
}

/* === back: 返回 (反向, iOS Pop 视感) === */
.route-back-enter-from {
  transform: translate3d(-40px, 0, 0);
  opacity: 0;
}
.route-back-leave-to {
  transform: translate3d(16px, 0, 0);
  opacity: 0;
}

/* === fade: replace / 同位 === */
.route-fade-enter-active,
.route-fade-leave-active {
  transition: opacity 0.18s ease;
}
.route-fade-enter-from,
.route-fade-leave-to {
  opacity: 0;
}

/* : 尊重用户"减少动画"系统偏好 (a11y) */
@media (prefers-reduced-motion: reduce) {
  .route-forward-enter-active,
  .route-forward-leave-active,
  .route-back-enter-active,
  .route-back-leave-active,
  .route-fade-enter-active,
  .route-fade-leave-active {
    transition: none !important;
  }
  .route-forward-enter-from,
  .route-forward-leave-to,
  .route-back-enter-from,
  .route-back-leave-to,
  .route-fade-enter-from,
  .route-fade-leave-to {
    transform: none !important;
    opacity: 1 !important;
  }
  .skeleton-box { animation: none !important; }
}

/* ======= 页面加载骨架屏 ======= */
.skeleton-loading {
  padding: 16px;
}

.skeleton-box {
  background: linear-gradient(90deg, #f0f0f0 25%, #e8e8e8 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s ease-in-out infinite;
  border-radius: 10px;
  margin-bottom: 12px;
}

.skeleton-box.h80 { height: 80px; }
.skeleton-box.h120 { height: 120px; }
.skeleton-box.h40 { height: 40px; }

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* ======= 底部导航弹跳动画 ======= */
@keyframes bnav-bounce {
  0% { transform: scale(1); }
  50% { transform: scale(1.15); }
  100% { transform: scale(1); }
}

.bnav.active .bi {
  animation: bnav-bounce 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

/* dark 主题: bottom-nav 文字色 (使用我们的主题切换, 不依赖 prefers-color-scheme) */
/* dark active 色跟 line 478 .bnav.active 保持一致 (#F7931A 比特币亮橙, 而非黄 #F7931A) */
:root.theme-dark .bnav { color: #636366; }
:root.theme-dark .bnav.active { color: #F7931A; }
</style>

<style>
/* 全局 (unscoped): 中和 .phone 外壳, 保留内部 CSS 选择器链 */
[class^="scope-"] {
  background: transparent !important;
  display: block !important;
  padding: 0 !important;
  margin: 0 !important;
}
[class^="scope-"] > .phone {
  width: 100% !important;
  max-width: 100% !important;
  min-height: 0 !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  margin: 0 auto !important;
  background: var(--bg, #f6f7f9) !important;
}

/* 懒加载页面 loading spinner */
.page-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
}
.page-loading-spinner {
  width: 28px;
  height: 28px;
  border: 3px solid rgba(0,0,0,0.08);
  border-top-color: #F7931A;
  border-radius: 50%;
  animation: page-spin 0.6s linear infinite;
}
@keyframes page-spin {
  to { transform: rotate(360deg); }
}
</style>
