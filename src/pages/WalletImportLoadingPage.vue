<template>
  <!-- 钱包导入加载中过渡页.
       - 极简白底 (L2 dark theme 下保留 dark, 视觉密度对齐通用)
       - 中央 mosaic icon 50x50 (DEMO 橙色 vs 绿色) + "钱包正在加载" 一行 14px 灰
       - 大量留白, 无 spinner 无装饰
       - 1.2s 后自动跳转 → /wallet/security-tips (: 导入完成 → 安全提示)
       - 路由: /wallet/import/loading -->
  <div class="wil-page">
    <div class="wil-content">
      <div class="wil-mosaic">
        <!-- 像素艺术 mosaic 图标 (4x4 网格, DEMO 品牌橙色) -->
        <svg viewBox="0 0 32 32" width="48" height="48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="4"  y="4"  width="6" height="6" fill="var(--brand)"/>
          <rect x="14" y="4"  width="6" height="6" fill="var(--brand)" opacity="0.4"/>
          <rect x="22" y="4"  width="6" height="6" fill="var(--brand)" opacity="0.7"/>
          <rect x="4"  y="14" width="6" height="6" fill="var(--brand)" opacity="0.7"/>
          <rect x="14" y="14" width="6" height="6" fill="var(--brand)"/>
          <rect x="22" y="14" width="6" height="6" fill="var(--brand)" opacity="0.4"/>
          <rect x="4"  y="22" width="6" height="6" fill="var(--brand)" opacity="0.4"/>
          <rect x="14" y="22" width="6" height="6" fill="var(--brand)" opacity="0.7"/>
          <rect x="22" y="22" width="6" height="6" fill="var(--brand)"/>
        </svg>
      </div>
      <div class="wil-text">{{ t('walletImport.loading_text') || '钱包正在加载' }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useT } from '@/i18n'

const { t } = useT()
const router = useRouter()

onMounted(() => {
  // : 1.2s 短暂展示后自动跳到安全提示页
  // 真实导入操作已在 ImportKeyPage 完成 (await walletStore.importMnemonic), 这里仅是视觉过渡
  setTimeout(() => {
    router.replace({ path: '/wallet/security-tips', query: { from: 'import' } })
  }, 1200)
})
</script>

<style scoped>
.wil-page {
  min-height: 100vh;
  background: var(--bg);
  color: var(--text);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 24px;
}
.wil-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  text-align: center;
}
.wil-mosaic {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 80px;
  /* 微动 — 缓慢呼吸效果体现"正在加载" */
  animation: wil-breathe 1.4s ease-in-out infinite;
}
@keyframes wil-breathe {
  0%, 100% { transform: scale(1); opacity: 0.9; }
  50%      { transform: scale(1.05); opacity: 1; }
}
.wil-text {
  font-size: 14px;
  color: var(--sub);
  font-weight: 500;
}
</style>
