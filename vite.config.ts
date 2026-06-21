import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'
import { nodePolyfills } from 'vite-plugin-node-polyfills'
import wasm from 'vite-plugin-wasm'
import topLevelAwait from 'vite-plugin-top-level-await'
import { VitePWA } from 'vite-plugin-pwa'

// Dev 模式下移除 CSP meta 标签: Vite HMR 需要 inline script + eval, CSP 会阻断.
function devStripCsp(): import('vite').Plugin {
  return {
    name: 'dev-strip-csp',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (ctx.server) {
          return html.replace(/<meta\s+http-equiv="Content-Security-Policy"[\s\S]*?\/?\s*>/i, '')
        }
        return html
      },
    },
  }
}

// Dev: 拦截 /sw.js 返回 self-destruct stub.
// 场景: 用户曾经在 prod 模式跑过这个域名 → 浏览器注册了 v4 SW + 缓存了 build 产物.
// 切到 dev 后, 旧 SW 拦截每个请求, 用户始终看到旧 build (HMR 推不进去).
// 解法: dev 下 /sw.js 永远返回一个 unregister 自身 + 清 caches 的 SW 脚本.
//       浏览器加载这个新 SW → install / activate → 自杀 → reload 后无 SW 拦截, 直供 dev server.
function devKillStaleSW(): import('vite').Plugin {
  return {
    name: 'dex-dev-kill-stale-sw',
    apply: 'serve', // 只在 dev (vite dev) 生效, build 阶段不拦
    configureServer(server) {
      server.middlewares.use('/sw.js', (req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8')
        res.setHeader('Service-Worker-Allowed', '/')
        // 关键 header: 告诉浏览器永不 cache 这个 SW 自身, 每次都重新拉
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
        res.end(`// dex dev self-destruct SW (vite injected)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', async (e) => {
  e.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch (_) { /* ignore */ }
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach((c) => { try { c.navigate(c.url); } catch (_) {} });
  })());
});
`)
      })
    },
  }
}

// Dev: BMC / market 关键 UI 文件改动时, 强制 full page reload (而非 module HMR partial).
// 场景: 用户嵌入 Cascade browser preview 内嵌 webview, 自带 cache; module HMR 推上去后
//       v-if 条件改动有时不重新评估, 视觉上仍显示老模板. 强制 full reload 完全规避.
function forceFullReloadOnUiKeyFiles(): import('vite').Plugin {
  const KEY_PATTERNS = [
    /Brc20MarketCenter\.vue$/,
    /BtcWalletMarketHubPage\.vue$/,
  ]
  return {
    name: 'dex-force-full-reload-ui-key',
    apply: 'serve',
    handleHotUpdate({ file, server }) {
      if (KEY_PATTERNS.some(p => p.test(file))) {
        console.log(`\x1b[35m[dex-force-reload]\x1b[0m ${file.split('/').pop()} -> ws full-reload`)
        server.ws.send({ type: 'full-reload', path: '*' })
        return []
      }
    },
  }
}

// [SAFETY-SCRUBBED] 纯 UI 展示版:已移除 clientErrorLogger 调试插件。
//   它原本注册一个 POST /__dex_err 端点把客户端错误回传到 vite 终端 (方便手机/外网远程调试)。
//   公开开源版不需要、也不应保留这个调试回传端点,故连同其插件注册一并删除。

// Worker chunks 启动预加载.
// - 大体积 worker chunk 用 prefetch 低优先级空闲时预取, 不抢主 JS/CSS 带宽.
// 默认 vite 只给 entry + route chunks 加 modulepreload, worker chunks 不自动加,
// 低带宽下下载大 chunk 较慢, 这里补 prefetch 提示.
function injectWorkerPreload(): import('vite').Plugin {
  return {
    name: 'dex-inject-worker-preload',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle
        if (!bundle) return html
        const links: string[] = []
        const seen = new Set<string>()
        // 解析 html 已有 modulepreload, 避免重复
        const existing = html.match(/<link[^>]+href="\/[^"]+"[^>]*>/g) || []
        for (const tag of existing) {
          const m = tag.match(/href="(\/[^"]+)"/)
          if (m) seen.add(m[1])
        }
        // 1. vendor-*.js 大 chunk 补 prefetch — vite 默认只给 index 直接 import 的加 preload,
        //    间接依赖会被漏, 导致串行下载.
        const vendorFiles = Object.keys(bundle).filter(name =>
          /^assets\/vendor-[^/]+\.js$/.test(name),
        )
        for (const f of vendorFiles) {
          const href = `/${f}`
          if (seen.has(href)) continue
          seen.add(href)
          links.push(`    <link rel="prefetch" crossorigin href="${href}">`)
        }
        // 2. Worker chunks: 统一用 prefetch, 不抢首屏带宽
        const workerFiles = Object.keys(bundle).filter(name =>
          /\.worker-[A-Za-z0-9_-]+\.js$/.test(name),
        )
        for (const f of workerFiles) {
          const href = `/${f}`
          if (seen.has(href)) continue
          seen.add(href)
          const isPrimary = false  // 统一 prefetch, 不抢首屏带宽
          const rel = isPrimary ? 'preload' : 'prefetch'
          const asAttr = isPrimary ? ' as="worker"' : ''
          links.push(`    <link rel="${rel}"${asAttr} crossorigin href="${href}">`)
        }
        if (!links.length) return html
        return html.replace(/<\/head>/i, `${links.join('\n')}\n  </head>`)
      },
    },
  }
}

export default defineConfig(({ mode }) => {
loadEnv(mode, process.cwd(), '')
// [SAFETY-SCRUBBED] 纯 UI 展示版:此处原本声明一组指向本地后端服务的反代目标。
// 这些常量与下方 proxy 反代规则均已移除,
// 本前端锁定为 mock-only,不连任何真实服务。保留 defineConfig 形态以维持构建。
return ({
  plugins: [
    devStripCsp(),
    devKillStaleSW(),
    forceFullReloadOnUiKeyFiles(),
    injectWorkerPreload(),
    vue(),
    // node builtins polyfill (Buffer/process/global) — 部分 UI 库在浏览器需要
    nodePolyfills({
      globals: { Buffer: true, process: true, global: true },
      protocolImports: true,
    }),
    // wasm 插件保留以兼容构建管线;纯 UI 展示版本身已不加载任何加密 wasm
    wasm(),
    topLevelAwait(),
    // PWA: service worker + offline cache + install prompt
    // 策略:
    //   - registerType:autoUpdate — 后台拉新版, 下次刷新生效 (不拦用户)
    //   - precache: index.html + 所有指纹资源 (assets/*) 主要路径
    //   - runtime cache: API 授权请求 均不缓存 (防带走老价格 / 用户余额)
    //   - 在 dev 环境不注册 SW (devOptions.enabled=false), 防调试时干扰 HMR
    VitePWA({
      // SPA-no-PWA. selfDestroying makes generated sw.js unregister itself on activate.
      selfDestroying: true,
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icon.svg'],
      // 与 public/manifest.json 保持一致(中性 demo 命名 + 单一中性矢量图标)
      manifest: {
        id: '/app',
        name: 'DEX · UI Demo (mock data, not a real exchange)',
        short_name: 'UI Demo',
        description: '纯前端 UI 交互展示 demo —— 全部为本地 mock 假数据, 不连任何真实后端, 无法作为交易所或钱包使用.',
        theme_color: '#FFFCF2',
        background_color: '#FFFCF2',
        display: 'standalone',
        display_override: ['standalone'],
        orientation: 'portrait',
        start_url: '/?source=pwa',
        scope: '/',
        lang: 'zh-CN',
        dir: 'ltr',
        categories: ['utilities'],
        icons: [
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 预缓存: 所有指纹 JS/CSS + index.html + 静态资源
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2}'],
        // 2026-05-16 移动端首次加载优化:
        //   原 precache 14MB, 手机 4G 下要 30s+. 把懒加载 chunk 移出 precache,
        //   按需 runtime cache. 节省 ~3-5MB, 首次加载快 30%-50%.
        globIgnores: [
          '**/__reset.html', // SW/cache 一键重置救援页, 绝对不能被 PWA 缓存 (否则死循环)
          // 非默认语言 (12 种) 各 ~210KB, 共 ~2.5MB. 已 dynamic import,
          // PWA 不需要预缓存. 用户切语言时 runtime cache 接管.
          'assets/de-*.js', 'assets/de-*.css',
          'assets/es-*.js', 'assets/es-*.css',
          'assets/fr-*.js', 'assets/fr-*.css',
          'assets/ja-*.js', 'assets/ja-*.css',
          'assets/ko-*.js', 'assets/ko-*.css',
          'assets/pt-*.js', 'assets/pt-*.css',
          'assets/ru-*.js', 'assets/ru-*.css',
          'assets/ar-*.js', 'assets/ar-*.css',
          'assets/vi-*.js', 'assets/vi-*.css',
          'assets/th-*.js', 'assets/th-*.css',
          'assets/id-*.js', 'assets/id-*.css',
          'assets/tr-*.js', 'assets/tr-*.css',
          // 2026-05-16: 非 BTC 链的 worker (~510KB 共) — 用户切到该链才下载
          'assets/tron.worker-*.js',
          'assets/cosmos.worker-*.js',
          'assets/evm.worker-*.js',
          'assets/sol.worker-*.js',
          'assets/ton.worker-*.js',
          // 2026-05-16: K 线图表 (~200KB) — 用户进 K 线页才下载
          'assets/vendor-klinecharts-*.js',
          // 2026-05-16: QR 扫码器 (~60KB) — 用户点 "扫码" 才下载
          'assets/vendor-qr-scanner-*.js',
        ],
        // 个别构建产物 chunk 偏大, 把上限提到 4MB 才能进 precache (默认 2MB)
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // 跳 navigation preload 调 — SPA 首页干仅依赖 SW
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [
          // API/WS/healthz/metrics 不走 SPA fallback
          /^\/api\//,
          /^\/ws/,
          /^\/healthz/,
          /^\/readyz/,
          /^\/metrics/,
          /^\/brc20/,
          /^\/bestheight/,
          // 2026-05-14: __reset.html 是 SW 卡死救援页, 绝对不能被 fallback 成 index.html
          // 否则用户访问它拿到老 index.html, 还是陷入同样的死循环.
          /^\/__reset/,
        ],
        runtimeCaching: [
          // 2026-05-16: 懒加载的语言文件 (12 种非默认) — runtime CacheFirst,
          // 首次访问时下载 + 缓存 7 天, 再次切语言瞬时.
          {
            urlPattern: /\/assets\/(?:de|es|fr|ja|ko|pt|ru|ar|vi|th|id|tr)-[A-Za-z0-9_-]+\.(?:js|css)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'dex-i18n-lazy',
              expiration: { maxEntries: 24, maxAgeSeconds: 7 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // 2026-05-16: 非 BTC 链 worker + K 线 + QR 扫码 — 用到才下载, 后续 CacheFirst
          {
            urlPattern: /\/assets\/(?:tron|cosmos|evm|sol|ton)\.worker-[A-Za-z0-9_-]+\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'dex-chain-workers',
              expiration: { maxEntries: 10, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /\/assets\/vendor-(?:klinecharts|qr-scanner)-[A-Za-z0-9_-]+\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'dex-vendor-lazy',
              expiration: { maxEntries: 10, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // [SAFETY-SCRUBBED] 原本此处有一条针对真实第三方比特币数据源
          // (mempool / blockstream / ordinals 等) 的 StaleWhileRevalidate 运行时缓存规则。
          // 纯 UI 展示版为 mock-only, 不向任何真实外部数据源发请求, 故该规则已移除。
          // 本地 API 一律不缓存 — 避免老数据误导
          {
            urlPattern: /\/api\/v1\/.*$/,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /\/api\/btcrpc.*$/,
            handler: 'NetworkOnly',
          },
        ],
        // 关键: 新版部署后秒接管, 用户刷一次就拿新代码 (不需要关闭所有 tab).
        //   原 false/false 导致 stale SW 持续 serve 旧 chunk, 出现跨 chunk hash 不匹配
        //   → vendor-qr-scanner / vendor TDZ ReferenceError → 启动卡死.
        // 副作用: 部署瞬间在线用户的页可能 mid-flight 失败 1 次,
        //   main.ts 的 recoverFromStaleAssets 自动恢复.
        clientsClaim: true,
        skipWaiting: true,
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
      // [SAFETY-NEUTERED] 已移除指向钱包引擎 / 加密库的别名:
      // 纯 UI 展示版不再依赖任何真实加密库,代码层已无 import 引用它们。
    }
  },
  optimizeDeps: {
    // [SAFETY-NEUTERED] 原本在此 pre-bundle 一批加密库(bip39 / bitcoinjs-lib / @noble/curves /
    // 钱包引擎 等)。这些依赖已从 package.json 移除、源码也不再 import,
    // 故 include / exclude 清空,dev 启动不再尝试预打包不存在的加密包。
    include: [],
  },
  // Worker bundle 同样带 polyfill + wasm 插件以保持构建一致
  worker: {
    format: 'es',
    plugins: () => [
      nodePolyfills({
        globals: { Buffer: true, process: true, global: true },
        protocolImports: true,
      }),
      wasm(),
      topLevelAwait(),
    ],
  },
  // === 构建加固 ===
  //   1. 关 sourcemap — 不输出压缩前的变量名 / 注释
  //   2. drop_console — terser 在 build 时清理 console.*
  //   3. drop_debugger — 防 debugger 语句被打入构建
  build: {
    sourcemap: false,
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: false, // TEMP: 允许 console.warn 到达生产环境以诊断 BRC-20 余额问题
        drop_debugger: true,
        pure_funcs: ['console.log', 'console.debug', 'console.info'],
      },
      format: { comments: false },
    },
    chunkSizeWarningLimit: 800,
    // 性能: 不让浏览器 preload 所有 chunk (默认 vite 把 lazy 路由也加 modulepreload).
    // 低带宽下提前预下大 vendor chunk 会抢光首屏 main entry 的带宽, 让 mount 变慢.
    // 改成 polyfill 关 + 只 preload main 静态依赖, 用户访问具体路由时才按需下 lazy chunk.
    modulePreload: {
      polyfill: false,
      // 过滤掉 main commonjs vendor (2.3MB) — 它由 manualChunks 输出为
      // `vendor-{hash}.js` (没 vue-core / kline / icons / qrcode / qr-scanner 等命名后缀).
      // 跨境带宽下提前预下大 vendor 会抢光首屏 main entry (213KB) 的带宽, 让 mount 变慢.
      // 用户访问具体路由时浏览器才真的下它 (变成正常按需加载).
      resolveDependencies(_filename, deps) {
        return deps.filter(d => {
          // 保留: vendor-vue-core, vendor-vue-routing, vendor-klinecharts,
          //       vendor-icons, vendor-qrcode, vendor-qr-scanner, 业务 chunk
          if (/vendor-(vue-core|vue-routing|klinecharts|icons|qrcode|qr-scanner)/.test(d)) return true
          // 删除: 主 commonjs vendor (`vendor-{hash}.js`)
          if (/\/vendor-[A-Za-z0-9_-]{6,12}\.js$/.test(d)) return false
          return true
        })
      },
    },
    rollupOptions: {
      output: {
        // 把 main thread bundle 按依赖语义拆, 让 router / 各 UI vendor 各走各 chunk.
        manualChunks(id) {
          if (id.includes('node_modules')) {
            // Vue 框架核心 — 独立拆.
            if (id.includes('/vue/') || id.includes('@vue/')) return 'vendor-vue-core'
            if (id.includes('vue-router') || id.includes('pinia')) return 'vendor-vue-routing'
            // 完全独立的纯 UI 库
            if (id.includes('klinecharts')) return 'vendor-klinecharts'
            if (id.includes('lucide')) return 'vendor-icons'
            if (id.includes('qrcode') && !id.includes('qr-scanner')) return 'vendor-qrcode'
            if (id.includes('qr-scanner')) return 'vendor-qr-scanner'
            // 其余 npm 依赖合并到单 vendor chunk: 通过 commonjs require() 互相依赖的库
            // 必须放同一 chunk, 否则 rollup 拆分产生的跨 chunk live binding 在顶层执行时
            // 处于 TDZ → ReferenceError.
            return 'vendor'
          }
        },
      },
    },
  },
  server: {
    port: 3000,
    // [SAFETY-SCRUBBED] 纯 UI 展示版:host / allowedHosts 收敛为 Vite 默认 (仅 localhost)。
    //   原配置 host:true + allowedHosts:true 会把 dev server 暴露到 LAN IP / localtunnel /
    //   ngrok / cloudflared 等任意外网入口,公开开源版不应默认对外暴露,故移除。
    // [SAFETY-LOCKED] 纯 UI 展示版:已移除所有指向真实后端/索引器/RPC 的反代规则。
    // 本前端锁定为 mock-only(见 src/api/backend.ts isBackendEnabled),不连任何真实服务。
    proxy: {} satisfies Record<string, { target: string; changeOrigin: boolean; ws?: boolean }>,
  },
})
})
