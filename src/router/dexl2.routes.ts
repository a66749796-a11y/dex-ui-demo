/**
 * dexl2.routes.ts — DEMO 支付 Hub 独立路由模块
 *
 * 设计意图:
 *   把 DEMO 相关的新页面路由放在独立模块, 不直接修改 router/index.ts,
 *   降低与主路由表的合并冲突. dexl2Routes 数组由主 router 直接 spread 引入。
 *
 * 用法 (合并时):
 *   1. 在 router/index.ts 顶部加 import:
 *        import { dexl2Routes } from './dexl2.routes'
 *
 *   2. 在 routes 数组里 spread 一行 (建议放在 "兼容路径重定向" 之前):
 *        const routes = [
 *          ...
 *          ...dexl2Routes,            // ← 这里加一行
 *          // 兼容路径重定向
 *          { path: "/trade/detail/orderbook", ... },
 *          ...
 *        ]
 *
 *   3. 不需要在 router/index.ts 顶部加 const 导入页面 (本文件已 lazy import).
 *
 * 路由清单:
 *   /dex-l2                    → DexL2HubPage      (Hub 主页)
 */
import type { RouteRecordRaw } from 'vue-router'

// 全部 lazy import, 跟主 router 风格一致 (按需拆 chunk, 减小首屏 vendor)
const DexL2HubPage = () => import('../pages/DexL2HubPage.vue')
// [SAFETY-NEUTERED] 商户收银台(MerchantSetupPage)已移除 —— 纯 UI 展示版不含商户收款功能。

export const dexl2Routes: RouteRecordRaw[] = [
  // DEMO Hub 主页(演示)
  {
    path: '/dex-l2',
    name: 'dex-l2-hub',
    component: DexL2HubPage,
    // 用户钱包 nav-mode (跟 BtcWalletPage 同 mode)
    meta: { navMode: 'wallet' as const },
  },

  // [SAFETY-NEUTERED] 商户收银台路由已移除(纯 UI 展示版不含商户收款)。


  // === 兼容旧路径 (避免后续命名变动破坏链接) ===
  {
    path: '/dex/l2',
    redirect: '/dex-l2',
  },
  {
    path: '/l2/payment',
    redirect: '/dex-l2',
  },
]
