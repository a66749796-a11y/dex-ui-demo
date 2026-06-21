/**
 * useWalletAuthDialogStore — 「动钱授权弹窗」的状态桥 (去中心化通道 Phase 1 收尾)
 *
 * 作用:
 *   把 walletAuthGuard 的「纯逻辑授权器」和「真实 UI 弹窗」接起来。
 *   - walletAuthGuard.setMoneyMoveAuthorizer 需要一个 async fn(req) => Promise<boolean>。
 *   - 真实弹窗是个 Vue 组件 (WalletAuthDialog.vue),挂在 App 根上。
 *   - 这个 store 是中间人: 授权器调它的 requestAuthorization(req),它把 req 显示出来,
 *     挂起一个 Promise; 用户在弹窗点「确认」→ approve() → Promise resolve(true),
 *     点「取消」/关闭/路由跳走 → deny() → resolve(false)。
 *
 * fail-closed 设计 (安全红线):
 *   - 这个 store **本身不做任何自动放行**。它只是「把请求摆出来等人点」。
 *   - 唯一让 resolve(true) 的路径是 approve(),而 approve() 只由弹窗里用户那一下点击调用。
 *   - 任何异常 / 组件未挂载 / 重复请求 → 一律走 deny() (resolve false)。
 *   - 因此即使有人误接了 setMoneyMoveAuthorizer(此 store 的 requestAuthorization),
 *     只要用户不点确认,钱就动不了 —— 与 denyAllAuthorizer 的护栏精神一致。
 *
 * Phase 1 收尾说明: 本阶段根本不会触发动钱方法 (UI 不调 open/splicing/...),
 *   所以这个弹窗此刻不会被弹出。它是「把安全门提前装好」,为 Phase 3 真动钱铺路。
 *
 * 隐私: req 里只有操作类型 / 金额 / 地址 / 手续费等公开信息,不含私钥 / 助记词 / 密码。
 */
import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { MoneyMoveAuthRequest } from '@/utils/walletAuthGuard'

export const useWalletAuthDialogStore = defineStore('wallet-auth-dialog', () => {
  /** 当前正在等用户决策的请求 (null = 没有挂起的弹窗)。 */
  const pending = ref<MoneyMoveAuthRequest | null>(null)
  /** 弹窗是否可见 (驱动 WalletAuthDialog 的 v-if)。 */
  const visible = ref(false)

  /** 当前挂起 Promise 的 resolve 句柄。只允许被调用一次。 */
  let resolver: ((granted: boolean) => void) | null = null

  /**
   * 由 walletAuthGuard 的授权器调用: 摆出请求,挂起等用户点。
   * 返回 Promise<boolean> —— true 仅当用户在弹窗显式点「确认」。
   *
   * 防并发: 若已有一个弹窗在等 (resolver 非空),新请求**直接拒绝** (fail-closed),
   * 不排队也不覆盖 —— Phase 1 不会有并发动钱,这里保守处理避免句柄错乱。
   */
  function requestAuthorization(req: MoneyMoveAuthRequest): Promise<boolean> {
    if (resolver) {
      // 已有挂起请求: 新的一律拒 (不覆盖旧的 resolver, 不留悬空 Promise)。
      console.warn('[wallet-auth-dialog] 已有授权弹窗挂起,本次请求按拒绝处理')
      return Promise.resolve(false)
    }
    pending.value = req
    visible.value = true
    return new Promise<boolean>((resolve) => {
      resolver = resolve
    })
  }

  /** 用户在弹窗点「确认」: 唯一放行路径。resolve(true) 后清场。 */
  function approve(): void {
    const r = resolver
    resolver = null
    visible.value = false
    pending.value = null
    // 先清状态再 resolve,避免 resolve 触发的下游再次读到陈旧 pending。
    r?.(true)
  }

  /** 用户取消 / 关闭 / 异常: resolve(false) 后清场。fail-closed 的兜底出口。 */
  function deny(): void {
    const r = resolver
    resolver = null
    visible.value = false
    pending.value = null
    r?.(false)
  }

  return {
    pending,
    visible,
    requestAuthorization,
    approve,
    deny,
  }
})
