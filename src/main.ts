//  Buffer.concat 兜底真共享 patch — 真主线程 + 真 Worker realm 都要 import.
// 真根因: 浏览器 buffer polyfill Buffer.concat 真严格要求 Array of Buffers, 上游 钱包 SDK
// 真 P2TR tapTweakHash 路径会传 hex string / Uint8Array. main.ts 真 patch 真进不到 Worker realm,
// 抽出 patch 真共享让 main.ts + wallet.worker.ts 真双 realm 都打.
import "./wallet/local/bufferConcatPatch"

import { createApp } from 'vue'
import { loadDEMOWasm } from './utils/wasm/loader'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
// [DEMO] dapp provider 注入已移除: 纯展示版不向页面注入 window.ethereum / window.dex,
// 不做 EIP-6963 announce, 不伪装 isMetaMask. import 一并删除以满足 noUnusedLocals.
import './style.css'
import './styles/design-system.css'  /* 导入设计系统 */
import './styles/mobile-touch.css'  /* 导入移动端触控优化 */

// 启动错误显屏: 任何阶段挂掉都能看到原因 (而不是白屏)
// 在 #boot-fallback 还在时复用; mount 成功后 boot-fallback 被移除,
// 此时再抛错则**重新创建一个全屏 overlay** 显示 (避免白屏看不到原因).
function showBootError(stage: string, err: unknown) {
  const e = err as Error
  const msg = (e?.stack || e?.message || String(err)) + '\n\n[stage] ' + stage
  console.error('[BOOT FAIL]', stage, err)

  // 存到 window, 方便外部 (osascript / devtools console) 抽取
  ;(window as any).__dexErrors = (window as any).__dexErrors || []
  ;(window as any).__dexErrors.push({ stage, msg, url: location.href, ts: Date.now() })

  // [DEMO] 远程错误回传 (原 fetch('/__dex_err', ...)) 已移除:
  // 纯展示版不向任何端点发送客户端错误, 错误仅 console.error + 存到 window.__dexErrors.

  // 优先用启动骨架
  const fb = document.getElementById('boot-fallback')
  if (fb) {
    const box = fb.querySelector('#boot-error') as HTMLElement | null
    const status = fb.querySelector('#boot-status') as HTMLElement | null
    if (status) {
      status.textContent = '❌ 启动失败: ' + stage
      status.style.color = '#ff5b5b'
    }
    if (box) {
      box.style.display = 'block'
      box.textContent = msg
    }
    return
  }

  // 已经 mount 后再出错: 创建顶层 overlay
  let overlay = document.getElementById('dex-error-overlay') as HTMLElement | null
  if (!overlay) {
    overlay = document.createElement('div')
    overlay.id = 'dex-error-overlay'
    overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#0b0d12;color:#ff5b5b;font:12px/1.5 ui-monospace,Menlo,monospace;padding:16px;overflow:auto;white-space:pre-wrap;word-break:break-all;'
    overlay.innerHTML = '<div style="position:sticky;top:0;background:#0b0d12;padding-bottom:8px;border-bottom:1px solid #333;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;"><strong style="color:#f7a23c;font-size:14px;">⚠ 运行时错误</strong><div><button id="dex-error-copy" style="background:#222;color:#f7a23c;border:1px solid #f7a23c;padding:4px 10px;border-radius:4px;font-size:12px;margin-right:8px;cursor:pointer;">复制</button><button id="dex-error-close" style="background:transparent;color:#888;border:1px solid #444;padding:4px 10px;border-radius:4px;font-size:12px;cursor:pointer;">关闭</button></div></div><div id="dex-error-body"></div>'
    document.body.appendChild(overlay)
    overlay.querySelector('#dex-error-close')?.addEventListener('click', () => overlay?.remove())
    overlay.querySelector('#dex-error-copy')?.addEventListener('click', () => {
      const body = overlay?.querySelector('#dex-error-body')?.textContent || ''
      navigator.clipboard?.writeText(body)
      const btn = overlay?.querySelector('#dex-error-copy') as HTMLElement
      if (btn) { btn.textContent = '✓ 已复制'; setTimeout(() => btn.textContent = '复制', 1500) }
    })
  }
  const body = overlay.querySelector('#dex-error-body') as HTMLElement
  body.textContent = (body.textContent ? body.textContent + '\n\n────────────\n\n' : '') + msg
}

// ──────────────────────────────────────────────────────────────────
// 强力恢复: chunk 加载失败时卸载 SW + 清 caches + reload
// ──────────────────────────────────────────────────────────────────
// 触发场景: 用户浏览器有旧 PWA Service Worker 缓存了旧 index.html (引用旧 chunk hash),
//   服务器已部署新 build, 旧缓存清理(演示)�拿到 404 (或
//   text/html if 反向代理 配错). 浏览器报 "is not a valid JavaScript MIME type" 或
//   "Failed to fetch dynamically imported module". 仅 location.reload() 没用 — 旧 SW
//   仍 active, 仍会 serve 旧 index.html. 必须 unregister + clear caches.
// 防死循环: sessionStorage flag, 一次会话仅恢复 1 次. 30 秒后自动放开.
async function recoverFromStaleAssets(reason: string): Promise<void> {
  console.warn('[dex] stale-assets recovery →', reason)
  const flag = 'dex.stale-recovery'
  // 2026-05-13: 之前 sessionStorage 只允许一次 recovery, 第一次失败永远卡死.
  // 改为时间戳 + 60s 间隔: 60s 内不重试 (防 reload 死循环), 超过 60s 允许再次尝试.
  // 这样如果第一次 SW unregister 没干净, 用户等 1 分钟点重试还能再走一遍.
  const last = sessionStorage.getItem(flag)
  const lastTs = last ? Number(last) : 0
  const RECOVERY_COOLDOWN_MS = 60_000
  if (lastTs && Date.now() - lastTs < RECOVERY_COOLDOWN_MS) {
    console.warn('[dex] recovery cooldown active, skip to avoid loop (last @', new Date(lastTs).toISOString(), ')')
    return
  }
  try { sessionStorage.setItem(flag, String(Date.now())) } catch { /* noop */ }
  // 1) 卸载所有 service worker
  if ('serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations()
      await Promise.all(regs.map(r => r.unregister().catch(() => false)))
    } catch { /* noop */ }
  }
  // 2) 清所有 cache storage (workbox precache)
  if ('caches' in window) {
    try {
      const keys = await caches.keys()
      await Promise.all(keys.map(k => caches.delete(k).catch(() => false)))
    } catch { /* noop */ }
  }
  // 3) 用 query 串绕开 disk cache, 强拉新 index.html
  const url = new URL(location.href)
  url.searchParams.set('_swrecover', String(Date.now()))
  location.replace(url.toString())
}

// 2026-05-13: 之前 30s 自动清 flag 会让 cooldown 失效 (cooldown 现在改 60s,
// 由 recoverFromStaleAssets 内部时间戳判定). 删除以避免 30s 后又触发 reload 死循环.

// 检测错误是否属于 "chunk 加载失败" 类
function isStaleChunkError(err: unknown): boolean {
  const msg = String((err as any)?.message ?? err ?? '')
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('not a valid JavaScript MIME type') ||
    msg.includes("'text/html' is not") ||
    msg.includes('text/html')
  )
}

// Vite 派发的 preload 错误 (静态分析能识别的 chunk preload 失败)
window.addEventListener('vite:preloadError', (e) => {
  console.error('[vite:preloadError]', e)
  recoverFromStaleAssets('vite:preloadError')
})

try {
  const app = createApp(App)

  app.config.errorHandler = (err, _instance, info) => {
    showBootError('Vue.errorHandler/' + info, err)
  }
  app.config.warnHandler = (msg, _instance, trace) => {
    console.warn('[Vue warn]', msg, trace)
  }

  app.use(createPinia())
  // [DEMO] dapp provider 注入已移除: 纯展示版不注入 window.dex / window.ethereum,
  // 不暴露 EIP-1193 / EIP-6963 接口, 不与外部 dapp 对接.
  app.use(router)

  // 路由本身的错误 (chunk 加载失败 / navigation guard 报错)
  router.onError((err) => {
    if (isStaleChunkError(err)) {
      recoverFromStaleAssets('router.onError: ' + String((err as any)?.message ?? ''))
      return
    }
    showBootError('router.onError', err)
  })

  // 等 router ready 再 mount, 避免初始路由 component 抛错时白屏
  router.isReady().then(() => {
    try {
      app.mount('#app')
      // wallet wasm
      setTimeout(() => { loadDEMOWasm().catch((e) => console.warn('wasm 加载失败:', e)) }, 200)
      // 成功 mount: 通知 splash 进度环冲到 100% 然后 250ms 内平滑淡出移除.
      // __dexBootDone 在 index.html inline 脚本里定义, 兜底情况直接 remove.
      const finish = (window as any).__dexBootDone as (() => void) | undefined
      if (typeof finish === 'function') {
        finish()
      } else {
        const fb = document.getElementById('boot-fallback')
        if (fb) fb.remove()
      }
      // 启动 pending tx 后台轮询 (每 30s 查 mempool, 自动 broadcasting → confirmed)
      // 失败不影响 app 主流程, 仅 console.warn.
      import('./composables/usePendingTxWatcher').then(({ startPendingTxWatcher }) => {
        startPendingTxWatcher()
      }).catch(e => console.warn('[main] pendingTxWatcher 启动失败:', e))
    } catch (err) {
      // 启动期 mount 错误一律先尝试 stale recovery (cooldown 60s 防 reload 循环).
      //   常见症状: 跨 chunk hash 不匹配 → TDZ / ReferenceError, 用户看到红屏不知所措.
      //   recovery 会清 SW + caches 再 reload. cooldown 内不再重试, 直接展示错误屏
      //   让用户看到原因 + 主动点 "清缓存重载" 按钮 (该按钮逻辑等同 recovery).
      showBootError('app.mount', err)
      recoverFromStaleAssets('app.mount: ' + String((err as any)?.message ?? err))
    }
  }).catch(err => {
    // router.isReady 失败通常是 lazy 加载的初始路由 component chunk 不匹配 / 拉不下来.
    // 同上, showBootError 总是显示, recovery 内部 cooldown 决定是否 reload.
    showBootError('router.isReady', err)
    recoverFromStaleAssets('router.isReady: ' + String((err as any)?.message ?? err))
  })
} catch (err) {
  showBootError('createApp/use', err)
}

// 兜底: 任何 unhandled error/rejection 都显屏 (不仅仅是 Vue 内的)
window.addEventListener('error', (e) => {
  const msg = e.message || ''
  const file = e.filename || ''
  // 忽略非致命错误: ResizeObserver / 跨域 Script error / 第三方库内部渲染错误
  if (msg.includes('ResizeObserver') || msg.includes('Script error')) return
  // klinecharts 内部 forEach/rendering 错误是非致命的 (图表降级但不影响 app)
  if (file.includes('klinecharts')) { console.warn('[KLine render]', msg); return }
  // chunk 加载失败 → 强力恢复
  if (isStaleChunkError(e.error || msg)) {
    recoverFromStaleAssets('window.error: ' + (e.error?.message || msg))
    return
  }
  showBootError('window.error/' + file + ':' + e.lineno, e.error || msg)
})
window.addEventListener('unhandledrejection', (e) => {
  // chunk 加载失败 → 强力恢复 (动态 import reject 走这里)
  if (isStaleChunkError(e.reason)) {
    recoverFromStaleAssets('unhandledrejection: ' + String((e.reason as any)?.message ?? ''))
    return
  }
  // 2026-05-18: Service Worker 注册失败 silent (缓存失效处理nregister 旧 SW,
  // 这是预期运维行为不该弹错窗). 等 反向代理 恢复 serve sw.js 后此分支自动失效不影响.
  const swMsg = String((e.reason as any)?.message ?? e.reason ?? '')
  if (swMsg.includes('sw.js') || swMsg.includes('Service Worker') || swMsg.includes('workbox')) {
    console.warn('[sw] register failed (expected, 反向代理 410 to force unregister):', swMsg)
    e.preventDefault?.()
    return
  }
  showBootError('unhandledrejection', e.reason)
})

// ==========================================
// iPhone PWA standalone 检测
// 在 html 上添加 class：is-standalone / is-browser
// ==========================================
function detectStandalone() {
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true;

  if (isStandalone) {
    document.documentElement.classList.add('is-standalone');
    document.documentElement.classList.remove('is-browser');
  } else {
    document.documentElement.classList.add('is-browser');
    document.documentElement.classList.remove('is-standalone');
  }
}

// 立即执行（在 app mount 之前就添加）
detectStandalone();

// 监听 display-mode 变化（允许从浏览器模式添加到主屏幕时切换）
window.matchMedia('(display-mode: standalone)').addEventListener('change', detectStandalone);

// ==========================================
// iOS "底部白边反复出现" 终极修复 (无差别强保底)
// ──────────────────────────────────────────
// 之前 v3 修法依赖 standalone 检测, 实测仍会白边 (检测 timing/window.navigator.standalone
// 可能 false negative). 改无差别策略:
//   - iOS/iPadOS 真机
//   - 屏幕高度 >= 800px (iPhone X 系列以上, 一定有 home indicator)
//   → 直接强制 --sab = 34px, 不管 standalone / browser / 后台恢复
//   → 浏览器模式下 .is-browser .btm-bar { padding-bottom: 0 } 覆盖到 TabBar, 不会留白
//   → body::after height: var(--sab) 永远填 34px 米黄
// 用 setProperty('--sab', '34px', 'important') 覆盖 :root 默认 env() 值
// ==========================================
function syncSafeAreaBottom() {
  const ua = navigator.userAgent
  // 严格检测: iPhone / iPod (确定有 home indicator), 或 iPad (排除 mac trackpad 误伤).
  // mac PWA + 触控板 maxTouchPoints > 1 也满足 'MacIntel' 条件, 之前误判成 iOS,
  // 让 TabBar 凭空多 34px 米黄 padding, 这就是 macOS PWA 看到的"白边". 严格只接受真 iOS.
  const isRealIOS = /iphone|ipod/i.test(ua)
    || /ipad/i.test(ua)
    // iPadOS 13+ desktop mode 伪装成 Mac, 但有 iPadOS 特征:
    //   - userAgent 含 "Mobile" 或 "OS X" + 真触屏 (ontouchstart) + 多点触控
    //   - 且不是真 macOS (Mac 没 ontouchstart)
    || (navigator.platform === 'MacIntel'
        && 'ontouchstart' in window
        && navigator.maxTouchPoints > 1)

  if (!isRealIOS) {
    // 非 iOS (含 macOS PWA): 清掉之前可能错写的 --sab, 让它走 CSS env() 默认 (即 0).
    document.documentElement.style.removeProperty('--sab')
    return
  }

  // 探针读 env() 真实值
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;bottom:0;left:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none;'
  document.body.appendChild(probe)
  const inset = probe.getBoundingClientRect().height
  probe.remove()

  // 屏高 >= 800: iPhone X+ 系列必有 home indicator >= 34px
  const screenHeight = window.screen.height
  const needFallback = screenHeight >= 800
  const final = needFallback ? Math.max(inset, 34) : inset

  document.documentElement.style.setProperty('--sab', `${final}px`, 'important')
}

// ==========================================
// 锁住物理 viewport 高度 (iOS PWA 稳定贴底关键)
// ──────────────────────────────────────────
// iOS PWA standalone 下 position:fixed; bottom:0 行为不稳: 有时锚物理底
// 有时锚 safe-area 边沿, 导致 tabbar 下方有时多一块 ~34px 米黄.
// 用 JS 测量 window.innerHeight, 写到 --vh-px 让 CSS 用确定数值定位.
// CSS: top: calc(var(--vh-px) - var(--tabbar-height)) → 永远 物理底锚定.
// ==========================================
function lockViewportHeight() {
  const vh = window.innerHeight
  document.documentElement.style.setProperty('--vh-px', `${vh}px`)
}

// 启动 + 后台恢复 + 旋转 + resize 都重测一次 (env() 偶发返 0 时强保底覆盖)
// DOM 还没 ready 时 syncSafeAreaBottom 内部 createElement 会安全 (body 由 main.ts 入口同步执行时已存在)
if (document.body) {
  syncSafeAreaBottom()
  lockViewportHeight()
} else {
  document.addEventListener('DOMContentLoaded', () => {
    syncSafeAreaBottom()
    lockViewportHeight()
  }, { once: true })
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    syncSafeAreaBottom()
    lockViewportHeight()
  }
})
window.addEventListener('orientationchange', () => setTimeout(() => {
  syncSafeAreaBottom()
  lockViewportHeight()
}, 200))
window.addEventListener('resize', () => setTimeout(() => {
  syncSafeAreaBottom()
  lockViewportHeight()
}, 100))
window.addEventListener('pageshow', () => {
  syncSafeAreaBottom()
  lockViewportHeight()
})  // bfcache 恢复

// ==========================================
// [SAFETY-NEUTERED] Capacitor 原生(iOS/Android)适配已移除。
// 纯 UI 展示版不打包成原生 App,故去掉 @capacitor/* 的动态 import(依赖已从 package.json 移除)。
// 仅作为浏览器/PWA 网页运行。

// ==========================================
// 真手机 vs 桌面/iframe 检测 (用于嵌入式手机框模拟)
// 真手机 = touch + 窄屏 (<= 480px)
// 桌面/iPad/iframe = 不满足上述
// ==========================================
function detectDevice() {
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const isNarrow = window.matchMedia('(max-width: 480px)').matches;
  const isMobile = isTouch && isNarrow;

  document.documentElement.classList.toggle('is-mobile', isMobile);
  document.documentElement.classList.toggle('is-desktop', !isMobile);
}
detectDevice();
window.addEventListener('resize', detectDevice);

// Service Worker 注册 (v4 真实缓存策略, 仅生产环境)
//
// 历史: v1-v3 含 TypeScript 语法 + cacheFirst 拦截 SPA 路由 → 白屏.
//   v4 改为: SHELL Stale-While-Revalidate + ASSETS Cache First + HTML Network First (fallback /index.html).
//   旧 cache 名 (含 v3 等) 会在 v4 SW 的 activate 阶段自动清理.
//
// 开发模式: 不注册 SW (避免 vite HMR 被拦)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      // 检测到新版本 → 立即 skipWaiting + 接管 → 自动 reload 让用户看到新代码
      // (OKX/Linear PWA 标准模式: 不打扰用户, 后台秒切版本)
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing
        if (!nw) return
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            // 通知 SW 立即跳过等待 (workbox skipWaiting:true 已自动调, 这里再发兜底)
            nw.postMessage({ type: 'SKIP_WAITING' })
          }
        })
      })
      // 新 SW 接管 (controllerchange) 后, 自动 reload 一次, 让 chunk hash 全部对齐.
      // sessionStorage 防死循环 (一次会话最多 reload 一次).
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (sessionStorage.getItem('dex.sw-reloaded')) return
        try { sessionStorage.setItem('dex.sw-reloaded', '1') } catch { /* noop */ }
        console.info('[SW] new version activated, reloading for fresh chunks...')
        location.reload()
      })

      // (2026-05-09) 周期性 update check: 长开 tab 的用户也能自动拿新版.
      // SW 默认只在 navigation 时检测, 用户不刷新就一直停留在旧版.
      // 这里每 60s 主动 reg.update() 一次, 命中 controllerchange 后会自动 reload.
      setInterval(() => {
        reg.update().catch(() => { /* noop, 网络抖动忽略 */ })
      }, 60_000)
      // 页面回到前台时立刻 check 一次 (Tab 切回 / 锁屏唤醒)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          reg.update().catch(() => { /* noop */ })
        }
      })
    }).catch((err) => {
      console.warn('[SW] register failed:', err)
    })
  })
} else if ('serviceWorker' in navigator && !import.meta.env.PROD) {
  // 开发模式: 清理可能残留的生产 SW (避免 dev 时被旧 SW 拦请求)
  // 关键: 当前页面已经被旧 SW serve, 仅 unregister 不够, 还需自动 reload 让浏览器直接从 vite dev 拿新代码
  navigator.serviceWorker.getRegistrations().then(async (regs) => {
    if (regs.length === 0) return
    await Promise.all(regs.map((r) => r.unregister().catch(() => false)))
    // 同步清理所有 cache (sw.js v3/v4 留下的)
    if ('caches' in window) {
      try {
        const keys = await caches.keys()
        await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)))
      } catch { /* ignore */ }
    }
    // 用 sessionStorage 哨兵防 reload 死循环 (一次刷新足够)
    if (!sessionStorage.getItem('__dev_sw_cleared__')) {
      sessionStorage.setItem('__dev_sw_cleared__', '1')
      console.info('[SW] dev mode: cleared stale SW + caches, reloading...')
      location.reload()
    }
  }).catch(() => {})
}
