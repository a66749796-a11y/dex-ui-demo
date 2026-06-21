<script setup lang="ts">
/**
 * UnlockWalletPage — 透明 redirect (2026-05-09)
 *
 * 用户需求: "解锁钱包页删掉, 不要锁".
 *
 * 旧版: 显示 "欢迎回来 / 正在解锁钱包…" 转圈页 + 手动密码输入 fallback.
 * 新版: 不渲染任何 UI. onMounted 静默 auto-unlock 后立即 router.replace 到目标页.
 *
 *   - 有 device password → 用它静默解锁 → 跳目标
 *   - 没有 (老钱包用户密码加密) → 静默失败, 直接跳; 各业务页 isConnected watch
 *     会自行 fallback (例如跳 /wallet/import)
 *
 * App.vue boot 已有 fire-and-forget auto-unlock; 本页是为残留路由跳转兜底,
 * 防止用户看到旧锁屏 UI.
 *
 * route.query.redirect 支持: PayConfirmSheet 等带 redirect 跳过来的, 解锁完回原页.
 */

import { onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useWalletStore } from '@/stores/useWalletStore'
import { getDevicePassword, hasDevicePassword } from '@/wallet/local/devicePassword'

const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

onMounted(async () => {
  const target = (typeof route.query.redirect === 'string' && route.query.redirect) || '/wallet/btc'
  if (hasDevicePassword()) {
    try {
      await walletStore.unlock(getDevicePassword())
    } catch {
      // 静默失败 (老钱包用用户密码加密的 blob 解不开); 不提示, 直接跳过.
    }
  }
  // 不论成败都 redirect; 各业务页会在 isConnected watch 里 fallback / 提示导入
  router.replace(target)
})
</script>

<template>
  <!-- 透明 redirect, 不渲染锁屏 UI -->
  <div class="ul-blank" />
</template>

<style scoped>
.ul-blank {
  /* 占位 div, 与 app 背景一致, 用户感知不到这页存在 */
  min-height: 100vh;
  background: var(--bg, #0F0F0F);
}
</style>
