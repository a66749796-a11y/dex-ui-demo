// PWA Service Worker — v4 (通用缓存策略)
//
// 设计:
//   - App Shell (/, /index.html, manifest) → Stale-While-Revalidate
//     (即时返回旧 shell, 后台静默更新; 解决 SPA 部署后 hash 变化导致的白屏)
//   - 静态构建产物 (/assets/*-[hash].js/css/woff2) → Cache First (内容哈希永不冲突)
//   - 路由 HTML 请求 (任何 navigate) → Network First, fallback `/index.html` (SPA 离线可开)
//
// 升级老版本: caches.keys() 里旧版本自动删除 (activate 阶段)
//
// 必须遵守的禁忌:
//   1. 永远 NEVER 缓存路由级 HTML 的 cacheFirst (SPA 部署后 hash 变化 → 白屏)
//   2. 永远 NEVER 用 TypeScript 语法 (浏览器报 SyntaxError 直接挂)
//   3. 永远 NEVER 拦截 POST 请求 (只处理 GET)

const SHELL_CACHE = 'app-shell-v4'
const ASSET_CACHE = 'app-assets-v4'
const VALID_CACHES = [SHELL_CACHE, ASSET_CACHE]

const SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
]

// ---------- install: 预缓 App Shell ----------
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      // 用 addAll 但忽略部分失败 (部分资源可能尚未上线)
      Promise.allSettled(SHELL_URLS.map((u) => cache.add(u)))
    )
  )
  self.skipWaiting()
})

// ---------- activate: 删旧版本 cache ----------
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(
      keys.filter((k) => !VALID_CACHES.includes(k)).map((k) => caches.delete(k))
    )
    await self.clients.claim()
  })())
})

// ---------- fetch: 分流策略 ----------
self.addEventListener('fetch', (event) => {
  const req = event.request

  // 只处理 GET, 其他放行
  if (req.method !== 'GET') return

  const url = new URL(req.url)

  // 跨域请求: 不拦截 (隐私 + CORS)
  if (url.origin !== self.location.origin) return

  // 路由级 HTML 请求 (SPA navigate): Network First, fallback /index.html
  if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
    event.respondWith(networkFirstHTML(req))
    return
  }

  // 内容哈希的静态产物 (/assets/*.js/css/woff2): Cache First
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(req, ASSET_CACHE))
    return
  }

  // 图标/manifest: Stale-While-Revalidate
  if (
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.json'
  ) {
    event.respondWith(staleWhileRevalidate(req, SHELL_CACHE))
    return
  }

  // 其他: 默认走网络 (不缓存, 不阻断)
})

// ---------- 策略实现 ----------
async function networkFirstHTML(req) {
  try {
    const fresh = await fetch(req)
    // 同时刷 shell 缓存 (后续离线可用)
    const cache = await caches.open(SHELL_CACHE)
    cache.put('/index.html', fresh.clone()).catch(() => {})
    return fresh
  } catch {
    const cached = await caches.match('/index.html')
    if (cached) return cached
    // 真正离线 + 没缓: 退化的离线页
    return new Response(
      '<!doctype html><meta charset=utf-8><title>离线</title>' +
      '<div style="font-family:system-ui;padding:40px;text-align:center;">' +
      '<h2>离线</h2><p>当前离线, 请检查网络</p></div>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    )
  }
}

async function cacheFirst(req, cacheName) {
  const cached = await caches.match(req)
  if (cached) return cached
  try {
    const fresh = await fetch(req)
    if (fresh.ok) {
      const cache = await caches.open(cacheName)
      cache.put(req, fresh.clone()).catch(() => {})
    }
    return fresh
  } catch {
    return cached || Response.error()
  }
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(req)
  const networkPromise = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone()).catch(() => {})
      return res
    })
    .catch(() => null)
  return cached || (await networkPromise) || Response.error()
}

// ---------- 消息: 主线程触发跳过 waiting ----------
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})
