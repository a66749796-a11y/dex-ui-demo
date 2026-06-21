<template>
  <!-- 钱包导入完成后的安全提示页.
       - 顶栏 ← (可选, 用户可以返回, 但典型流程是只往前)
       - 中央大图标 (像素艺术 ! 风格的盾牌, DEMO 橙色品牌色 vs 绿色)
       - 大标题 "安全提示" 28px / 800
       - 两段说明: "谨防钓鱼诈骗" + "注意保管助记词和私钥" 各自带 16px 加粗子标题 + 13px 灰描述
       - 底部 fixed "我知道了" 大 pill (DEMO 橙色)
       - 路由: /wallet/security-tips
       - 来源参数: ?from=import (从导入流程来) | ?from=create (从创建流程来) | ?from=manual (手动看)
       - "我知道了" 跳转: from=import → /wallet/btc (主页); from=create → /wallet/backup (备份页) -->
  <div class="wst-page">
    <!-- 顶栏: 仅 ← 返回, 无标题 (: 顶栏极简) -->
    <header class="wst-top">
      <button class="wst-back" type="button" :aria-label="t('nav.back')" @click="onBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
    </header>

    <main class="wst-main">
      <!-- 中央大图标 (像素艺术盾牌, DEMO 橙色) -->
      <div class="wst-icon">
        <svg viewBox="0 0 64 64" width="76" height="76" fill="none" xmlns="http://www.w3.org/2000/svg">
          <!-- 像素艺术风盾牌 (基于网格 8x8 大) -->
          <rect x="20" y="8"  width="24" height="6" fill="var(--brand)" opacity="0.7"/>
          <rect x="14" y="14" width="36" height="6" fill="var(--brand)"/>
          <rect x="14" y="20" width="6"  height="20" fill="var(--brand)"/>
          <rect x="44" y="20" width="6"  height="20" fill="var(--brand)"/>
          <rect x="20" y="40" width="6"  height="6"  fill="var(--brand)" opacity="0.8"/>
          <rect x="38" y="40" width="6"  height="6"  fill="var(--brand)" opacity="0.8"/>
          <rect x="26" y="46" width="12" height="6"  fill="var(--brand)"/>
          <!-- 中央 ! 像素 -->
          <rect x="30" y="22" width="4" height="10" fill="#fff"/>
          <rect x="30" y="34" width="4" height="4" fill="#fff"/>
        </svg>
      </div>

      <!-- 大标题 -->
      <h1 class="wst-title">{{ t('walletSecurity.title') || '安全提示' }}</h1>

      <!-- 安全提示分段 -->
      <div class="wst-tips">
        <section class="wst-tip">
          <h3 class="wst-tip-title">{{ t('walletSecurity.tip_phishing_title') || '谨防钓鱼诈骗' }}</h3>
          <p class="wst-tip-desc">{{ t('walletSecurity.tip_phishing_desc') || 'DEMO Wallet 不会索要和提供任何助记词或私钥, 请勿使用陌生信息导入钱包. 若有人向你提供此类信息, 请警惕诈骗风险.' }}</p>
        </section>
        <section class="wst-tip">
          <h3 class="wst-tip-title">{{ t('walletSecurity.tip_backup_title') || '注意保管助记词和私钥' }}</h3>
          <p class="wst-tip-desc">{{ t('walletSecurity.tip_backup_desc') || 'DEMO Wallet 是去中心化产品, 不会存储助记词或私钥, 若你丢失了助记词, 你将失去钱包中的所有资产, 请务必将其妥善保管.' }}</p>
        </section>
      </div>
    </main>

    <!-- 底部 fixed "我知道了" CTA pill (DEMO 橙色, 与其他钱包页 CTA 统一) -->
    <button class="wst-fab-confirm" type="button" @click="onConfirm">
      {{ t('walletSecurity.btn_understood') || '我知道了' }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { haptic } from '@/utils/haptic'
import { useT } from '@/i18n'

const { t } = useT()
const router = useRouter()
const route = useRoute()

// 来源: 'import' | 'create' | 'manual'. 决定 confirm 后的去处
const source = computed(() => (route.query.from as string) || 'manual')

function onBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}

function onConfirm() {
  haptic.tap()
  // : 流程完成后回到主入口
  // - 导入流程: 直接进单 wallet home
  // - 创建流程: 进备份页 (用户必须先备份助记词)
  // - 手动查看: 返回上一页
  if (source.value === 'create') {
    router.replace('/wallet/backup')
  } else if (source.value === 'import') {
    router.replace('/wallet/btc')
  } else {
    safeBack(router, route.name as string)
  }
}
</script>

<style scoped>
.wst-page {
  min-height: 100vh;
  background: var(--bg);
  color: var(--text);
  display: flex;
  flex-direction: column;
  padding-bottom: 100px;
}

/* 顶栏 (极简, 仅 ← 返回) */
.wst-top {
  display: flex;
  align-items: center;
  height: 56px;
  padding: 0 8px;
}
.wst-back {
  width: 40px; height: 40px;
  border: 0;
  background: transparent;
  color: var(--text);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition: background 0.15s;
}
.wst-back:hover { background: var(--fill); }
.wst-back:active { transform: scale(0.94); }

/* 主区 */
.wst-main {
  flex: 1;
  padding: 24px 24px 32px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

/* 中央图标 (像素艺术盾牌) */
.wst-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin: 16px 0 28px;
  /* 微微动效让图标更生动 */
  animation: wst-pop 0.6s cubic-bezier(0.4, 0, 0.2, 1) 0.05s both;
}
@keyframes wst-pop {
  0%   { transform: scale(0.5); opacity: 0; }
  60%  { transform: scale(1.05); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

/* 大标题 "安全提示" */
.wst-title {
  font-size: 28px;
  font-weight: 800;
  line-height: 1.2;
  color: var(--text);
  margin: 0 0 32px;
}

/* 提示分段 */
.wst-tips {
  width: 100%;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.wst-tip-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--text);
  margin: 0 0 8px;
  line-height: 1.3;
}
.wst-tip-desc {
  font-size: 13px;
  line-height: 1.65;
  color: var(--sub);
  margin: 0;
}

/* 底部 fixed CTA pill (DEMO 橙色, 与其他钱包模块 CTA 统一) */
.wst-fab-confirm {
  position: fixed;
  left: 50%;
  bottom: calc(20px + env(safe-area-inset-bottom, 0));
  transform: translateX(-50%);
  width: calc(100% - 32px);
  max-width: 460px;
  height: 52px;
  border: 0;
  border-radius: 999px;
  background: var(--brand);
  color: #000;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 6px 20px rgba(247, 147, 26, 0.18);
  transition: transform 0.15s, box-shadow 0.15s, background 0.15s;
  z-index: 100;
}
.wst-fab-confirm:hover {
  background: var(--brand-2);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.22);
}
.wst-fab-confirm:active { transform: translateX(-50%) scale(0.97); }
</style>
