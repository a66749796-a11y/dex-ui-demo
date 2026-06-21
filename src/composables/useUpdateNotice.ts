/**
 * useUpdateNotice — PWA Service Worker 新版本提示 + 旧 cache 清理
 *
 * 真目标 ():
 *   1. 监听 SW 后台拉到新版本 → 弹"新版本可用 点击刷新" toast (snackbar 风格,
 *      带"刷新"按钮, 不自动刷, 让用户保留当前页状态选择何时切版本).
 *   2. 离线就绪 (首次 SW 安装) → 静默打 log, 不打扰用户.
 *   3. 真清旧 cache: 新 SW 接管 (controllerchange) 后, 删掉与当前 sw.js
 *      不一致命名的旧 caches.* (workbox v3/v4/v5 残留), 防老 chunk 串味.
 *
 * 真为什么这么写:
 *   - vite-plugin-pwa 已配 registerType:autoUpdate + skipWaiting:true,
 *     SW 在后台秒切版本. 但用户没有可见反馈 → 不知该刷.
 *   - 用项目自家 toast.snack (不引 quasar, 项目无 quasar 依赖) 弹一个
 *     timeoutMs=0 的常驻通知, 带"刷新"按钮 → 用户主动点 → location.reload().
 *   - main.ts 已有 navigator.serviceWorker.register(/sw.js) 兜底 + 60s 周期 update.
 *     本 composable 不重复注册, 只订阅事件.
 *
 * 真使用: 在 App.vue script setup 顶层直接 useUpdateNotice() 即可, 无返回值.
 */
import { onBeforeUnmount, onMounted } from 'vue'
import { toast } from '../stores/useToastStore'

const SESSION_KEY = 'dex.update-notice-shown'

/** 真清旧 cache: 删除明显属于历史命名的 cache (v3/v4 残留), 不动 workbox 当前活动 cache */
async function purgeStaleCaches(): Promise<void> {
  if (!('caches' in window)) return
  try {
    const keys = await caches.keys()
    // 真策略: 仅清晰可辨的老命名删, 新版 workbox 命名 (含 workbox-precache-v2- /
    // dex-i18n-lazy / dex-chain-workers / dex-vendor-lazy / dex-external-readonly)
    // 一律保留, 让 workbox 自己 expiration 管.
    const STALE_PATTERNS = [
      /^dex-sw-v[12]/, // v1/v2 旧手写 sw 残留
      /^precache-v1$/,
      /^runtime$/,
      /^L2-dex-/, // 旧缓存前缀
    ]
    const toDelete = keys.filter((k) => STALE_PATTERNS.some((re) => re.test(k)))
    if (toDelete.length === 0) return
    await Promise.all(toDelete.map((k) => caches.delete(k).catch(() => false)))
    console.info('[SW] purged stale caches:', toDelete)
  } catch (e) {
    console.warn('[SW] purgeStaleCaches failed:', e)
  }
}

/** 真新版本提示 - 弹常驻 snackbar 让用户主动点刷新 */
function showUpdateNotice(triggerReload: () => void): void {
  // 真防重: 一次会话只弹一次, 用户暂不点也不再骚扰直到下次开页.
  if (sessionStorage.getItem(SESSION_KEY)) return
  try { sessionStorage.setItem(SESSION_KEY, '1') } catch { /* noop */ }
  toast.snack(
    '新版本可用 — 点击刷新加载最新代码',
    {
      label: '刷新',
      fn: () => {
        try {
          // 通知所有 waiting SW 立即接管, 然后页面 reload 让所有 chunk hash 对齐
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistrations().then((regs) => {
              regs.forEach((r) => { r.waiting?.postMessage({ type: 'SKIP_WAITING' }) })
            }).catch(() => { /* noop */ })
          }
        } finally {
          triggerReload()
        }
      },
    },
    'info',
    0, // 0 = 不自动消失
  )
}

export function useUpdateNotice(): void {
  if (!('serviceWorker' in navigator)) return
  // dev 模式不挂 (main.ts dev 分支会清 SW), 这里也短路
  if (!import.meta.env.PROD) return

  let cleanup: (() => void) | null = null

  onMounted(() => {
    // 真等 SW ready (main.ts 的 register(/sw.js) 已发起注册, 这里只等结果)
    navigator.serviceWorker.ready.then((reg) => {
      // 真旧 cache 清: SW ready 后立刻跑一次
      void purgeStaleCaches()

      // updatefound: 后台拉到新 sw.js 安装中
      const onUpdateFound = () => {
        const nw = reg.installing
        if (!nw) return
        const onStateChange = () => {
          // statechange → installed + 已有 controller = 真新版本就绪 (区分首次安装)
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateNotice(() => location.reload())
          } else if (nw.state === 'installed' && !navigator.serviceWorker.controller) {
            // 真首次 SW 安装 → 离线就绪 (silent, 仅打 log, 不打扰用户)
            console.info('[SW] offline ready (first install)')
          }
        }
        nw.addEventListener('statechange', onStateChange)
      }
      reg.addEventListener('updatefound', onUpdateFound)

      // 真兜底: 如果在挂载前 SW 已进入 waiting, 补一次提示
      if (reg.waiting && navigator.serviceWorker.controller) {
        showUpdateNotice(() => location.reload())
      }

      cleanup = () => { reg.removeEventListener('updatefound', onUpdateFound) }
    }).catch((e) => {
      console.warn('[SW] ready failed in useUpdateNotice:', e)
    })

    // controllerchange: 新 SW 接管 (用户点刷新 或 skipWaiting 后 navigator 主动切换)
    // main.ts 已有 controllerchange → location.reload() 兜底逻辑, 这里不重复 reload,
    // 只补一次 cache 清理 (新 SW 接管瞬间最干净的时刻).
    const onControllerChange = () => {
      void purgeStaleCaches()
    }
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
    const prevCleanup = cleanup
    cleanup = () => {
      prevCleanup?.()
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
    }
  })

  onBeforeUnmount(() => {
    cleanup?.()
    cleanup = null
  })
}
