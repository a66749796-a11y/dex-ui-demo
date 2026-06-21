<template>
  <!-- 创建钱包前的 3 步安全提示
       入口: CreateWalletPage 创建成功后 → router.push('/wallet/security-notice?step=1&id=xxx')
       步骤:
         1/3 红色像素摄像图标 + "确认你的周围无人旁观, 并且没有摄像和录屏" + 我已知晓 → step=2
         2/3 红色像素禁止复制图标 + "请勿通过截屏或复制来保存助记词" + 1秒倒计时 → 我已知晓 → step=3
         3/3 红色像素小偷图标 + "谁拥有助记词, 谁就能控制钱包" + 立即备份 → /wallet/backup-mnemonic
       底部: 主按钮 (深绿) + "暂不备份" (灰文字)
       "暂不备份" 跳 /wallet/btc (用户后续可在钱包详情页"助记词"再回来备份) -->
  <div class="scope-wsn">
    <!-- 顶栏 (极简, 仅 ‹ 返回到上一步, step=1 直接 goBack) -->
    <header class="wsn-top">
      <button class="wsn-back" type="button" :aria-label="t('nav.back', '返回')" @click="onBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
      </button>
    </header>

    <main class="wsn-main">
      <!-- 像素艺术图标 (3 步对应不同 SVG) -->
      <div class="wsn-icon" v-html="currentStep.icon"></div>

      <!-- 步骤指示 + 大标题 + 副文 -->
      <div class="wsn-step-label">{{ t('walletSecurityNotice.step_label', { cur: step, total: 3 }) || `请注意 ${step}/3` }}</div>
      <h1 class="wsn-title">{{ currentStep.title }}</h1>
      <p class="wsn-desc">{{ currentStep.desc }}</p>
    </main>

    <!-- 底部 CTA: 主按钮 + 暂不备份 -->
    <div class="wsn-bottom">
      <button
        class="wsn-cta"
        type="button"
        :disabled="currentStep.disabled"
        @click="onNext"
      >
        {{ currentStep.btn }}
      </button>
      <button class="wsn-skip" type="button" @click="onSkip">
        {{ t('walletSecurityNotice.btn_skip', '暂不备份') }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { haptic } from '@/utils/haptic'
import { useT } from '@/i18n'

const { t } = useT()
const router = useRouter()
const route = useRoute()

const step = computed(() => {
  const s = parseInt((route.query.step as string) || '1', 10)
  return isNaN(s) || s < 1 || s > 3 ? 1 : s
})
const profileId = computed(() => (route.query.id as string) || '')

// step=2 倒计时 1 秒后 disabled→false (OKX 强制让用户读完文案)
const countdown = ref(1)
let countdownTimer: number | null = null

function startCountdown() {
  countdown.value = 1
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
  countdownTimer = window.setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) {
      if (countdownTimer) clearInterval(countdownTimer)
      countdownTimer = null
    }
  }, 1000)
}

onMounted(() => {
  if (step.value === 2) startCountdown()
})

onUnmounted(() => {
  if (countdownTimer) clearInterval(countdownTimer)
})

watch(step, (newStep) => {
  if (newStep === 2) startCountdown()
})

// 像素艺术图标 (红色 — 警告色 OKX #F45B73, pixel 16x16 网格风)
const ICON_CAMERA_OFF = `<svg viewBox="0 0 32 24" width="80" height="60" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- 摄像机被禁 (红色 + 斜线) -->
  <rect x="6" y="6" width="2" height="2" fill="#F45B73" opacity="0.5"/>
  <rect x="8" y="6" width="2" height="2" fill="#F45B73"/>
  <rect x="10" y="6" width="2" height="2" fill="#F45B73"/>
  <rect x="12" y="6" width="2" height="2" fill="#F45B73"/>
  <rect x="14" y="6" width="2" height="2" fill="#F45B73"/>
  <rect x="16" y="6" width="2" height="2" fill="#F45B73"/>
  <rect x="6" y="8" width="2" height="2" fill="#F45B73"/>
  <rect x="18" y="8" width="2" height="2" fill="#F45B73"/>
  <rect x="20" y="8" width="2" height="2" fill="#F45B73"/>
  <rect x="22" y="8" width="2" height="2" fill="#F45B73"/>
  <rect x="24" y="8" width="2" height="2" fill="#F45B73"/>
  <rect x="6" y="10" width="2" height="2" fill="#F45B73"/>
  <rect x="22" y="10" width="2" height="2" fill="#F45B73"/>
  <rect x="6" y="12" width="2" height="2" fill="#F45B73"/>
  <rect x="20" y="12" width="2" height="2" fill="#F45B73"/>
  <rect x="6" y="14" width="2" height="2" fill="#F45B73"/>
  <rect x="8" y="14" width="2" height="2" fill="#F45B73"/>
  <rect x="10" y="14" width="2" height="2" fill="#F45B73"/>
  <rect x="12" y="14" width="2" height="2" fill="#F45B73"/>
  <rect x="14" y="14" width="2" height="2" fill="#F45B73"/>
  <rect x="16" y="14" width="2" height="2" fill="#F45B73"/>
  <rect x="18" y="14" width="2" height="2" fill="#F45B73"/>
  <!-- 斜线 (\\) -->
  <rect x="2" y="2" width="2" height="2" fill="#F45B73"/>
  <rect x="4" y="4" width="2" height="2" fill="#F45B73"/>
  <rect x="8" y="8" width="2" height="2" fill="#FFF"/>
  <rect x="10" y="10" width="2" height="2" fill="#FFF"/>
  <rect x="12" y="12" width="2" height="2" fill="#FFF"/>
  <rect x="14" y="14" width="2" height="2" fill="#FFF"/>
  <rect x="16" y="16" width="2" height="2" fill="#FFF"/>
</svg>`

const ICON_NO_COPY = `<svg viewBox="0 0 24 24" width="80" height="80" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- 文档剪贴板 + 禁止 (红色) -->
  <rect x="6" y="4" width="2" height="2" fill="#F45B73"/>
  <rect x="8" y="4" width="2" height="2" fill="#F45B73"/>
  <rect x="10" y="4" width="2" height="2" fill="#F45B73"/>
  <rect x="12" y="4" width="2" height="2" fill="#F45B73"/>
  <rect x="14" y="4" width="2" height="2" fill="#F45B73"/>
  <rect x="6" y="6" width="2" height="2" fill="#F45B73"/>
  <rect x="14" y="6" width="2" height="2" fill="#F45B73"/>
  <rect x="16" y="6" width="2" height="2" fill="#F45B73"/>
  <rect x="6" y="8" width="2" height="2" fill="#F45B73"/>
  <rect x="16" y="8" width="2" height="2" fill="#F45B73"/>
  <rect x="6" y="10" width="2" height="2" fill="#F45B73"/>
  <rect x="16" y="10" width="2" height="2" fill="#F45B73"/>
  <rect x="6" y="12" width="2" height="2" fill="#F45B73"/>
  <rect x="16" y="12" width="2" height="2" fill="#F45B73"/>
  <rect x="6" y="14" width="2" height="2" fill="#F45B73"/>
  <rect x="16" y="14" width="2" height="2" fill="#F45B73"/>
  <rect x="6" y="16" width="2" height="2" fill="#F45B73"/>
  <rect x="8" y="16" width="2" height="2" fill="#F45B73"/>
  <rect x="10" y="16" width="2" height="2" fill="#F45B73"/>
  <rect x="12" y="16" width="2" height="2" fill="#F45B73"/>
  <rect x="14" y="16" width="2" height="2" fill="#F45B73"/>
  <rect x="16" y="16" width="2" height="2" fill="#F45B73"/>
  <!-- 斜线禁止 -->
  <rect x="8" y="8" width="2" height="2" fill="#FFF"/>
  <rect x="10" y="10" width="2" height="2" fill="#FFF"/>
  <rect x="12" y="12" width="2" height="2" fill="#FFF"/>
  <rect x="14" y="14" width="2" height="2" fill="#FFF"/>
</svg>`

const ICON_THIEF = `<svg viewBox="0 0 24 24" width="80" height="80" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- 小偷剪影 (红色 像素艺术) -->
  <rect x="8" y="2" width="2" height="2" fill="#F45B73"/>
  <rect x="10" y="2" width="2" height="2" fill="#F45B73"/>
  <rect x="12" y="2" width="2" height="2" fill="#F45B73"/>
  <rect x="14" y="2" width="2" height="2" fill="#F45B73"/>
  <rect x="6" y="4" width="2" height="2" fill="#F45B73"/>
  <rect x="8" y="4" width="2" height="2" fill="#F45B73"/>
  <rect x="10" y="4" width="2" height="2" fill="#F45B73"/>
  <rect x="12" y="4" width="2" height="2" fill="#F45B73"/>
  <rect x="14" y="4" width="2" height="2" fill="#F45B73"/>
  <rect x="16" y="4" width="2" height="2" fill="#F45B73"/>
  <!-- 头部 (戴帽子) -->
  <rect x="8" y="6" width="2" height="2" fill="#F45B73"/>
  <rect x="10" y="6" width="2" height="2" fill="#FFF"/>
  <rect x="12" y="6" width="2" height="2" fill="#FFF"/>
  <rect x="14" y="6" width="2" height="2" fill="#F45B73"/>
  <!-- 眼睛 (面罩) -->
  <rect x="8" y="8" width="2" height="2" fill="#F45B73"/>
  <rect x="10" y="8" width="2" height="2" fill="#F45B73"/>
  <rect x="12" y="8" width="2" height="2" fill="#F45B73"/>
  <rect x="14" y="8" width="2" height="2" fill="#F45B73"/>
  <!-- 嘴 -->
  <rect x="10" y="10" width="2" height="2" fill="#F45B73"/>
  <rect x="12" y="10" width="2" height="2" fill="#F45B73"/>
  <!-- 身体 -->
  <rect x="6" y="12" width="2" height="2" fill="#F45B73"/>
  <rect x="8" y="12" width="2" height="2" fill="#F45B73"/>
  <rect x="10" y="12" width="2" height="2" fill="#F45B73"/>
  <rect x="12" y="12" width="2" height="2" fill="#F45B73"/>
  <rect x="14" y="12" width="2" height="2" fill="#F45B73"/>
  <rect x="16" y="12" width="2" height="2" fill="#F45B73"/>
  <rect x="4" y="14" width="2" height="2" fill="#F45B73"/>
  <rect x="6" y="14" width="2" height="2" fill="#F45B73"/>
  <rect x="16" y="14" width="2" height="2" fill="#F45B73"/>
  <rect x="18" y="14" width="2" height="2" fill="#F45B73"/>
  <!-- 手抓东西 -->
  <rect x="14" y="16" width="2" height="2" fill="#F45B73"/>
  <rect x="16" y="16" width="2" height="2" fill="#F45B73"/>
  <rect x="18" y="16" width="2" height="2" fill="#F45B73"/>
  <rect x="6" y="16" width="2" height="2" fill="#F45B73"/>
  <rect x="8" y="18" width="2" height="2" fill="#F45B73"/>
  <rect x="10" y="18" width="2" height="2" fill="#F45B73"/>
</svg>`

interface StepConfig {
  icon: string
  title: string
  desc: string
  btn: string
  disabled?: boolean
}

const currentStep = computed<StepConfig>(() => {
  if (step.value === 1) {
    return {
      icon: ICON_CAMERA_OFF,
      title: t('walletSecurityNotice.s1_title', '确认你的周围无人旁观, 并且没有摄像和录屏'),
      desc: t('walletSecurityNotice.s1_desc', '切勿让他人观看你创建钱包的过程, 若助记词被摄像或录屏, 你将永远失去钱包的控制权.'),
      btn: t('walletSecurityNotice.btn_understood', '我已知晓'),
    }
  }
  if (step.value === 2) {
    return {
      icon: ICON_NO_COPY,
      title: t('walletSecurityNotice.s2_title', '请勿通过截屏或复制来保存助记词'),
      desc: t('walletSecurityNotice.s2_desc', '复制操作会将助记词暂存于剪贴板, 若不慎发送至云盘或通讯工具, 极易被他人窃取.'),
      btn: countdown.value > 0
        ? `${t('walletSecurityNotice.btn_understood', '我已知晓')} (${countdown.value} ${t('common.seconds', '秒')})`
        : (t('walletSecurityNotice.btn_understood', '我已知晓')),
      disabled: countdown.value > 0,
    }
  }
  // step 3
  return {
    icon: ICON_THIEF,
    title: t('walletSecurityNotice.s3_title', '谁拥有助记词, 谁就能控制钱包'),
    desc: t('walletSecurityNotice.s3_desc', '助记词一旦泄露, 可能导致你的资产被盗, 掌握助记词的人可以完全控制你的钱包.'),
    btn: t('walletSecurityNotice.btn_backup_now', '立即备份'),
  }
})

function onNext() {
  haptic.tap()
  if (currentStep.value.disabled) return
  if (step.value === 1) {
    router.replace({ path: '/wallet/security-notice', query: { ...route.query, step: 2 } })
  } else if (step.value === 2) {
    router.replace({ path: '/wallet/security-notice', query: { ...route.query, step: 3 } })
  } else {
    router.replace({ path: '/wallet/backup-mnemonic', query: { id: profileId.value } })
  }
}

function onSkip() {
  haptic.tap()
  // 暂不备份 → 直接进主钱包页 (用户后续可从钱包详情"助记词"行回来备份)
  router.replace('/wallet/btc')
}

function onBack() {
  haptic.tap()
  if (step.value > 1) {
    router.replace({ path: '/wallet/security-notice', query: { ...route.query, step: step.value - 1 } })
  } else {
    router.back()
  }
}
</script>

<style scoped>
.scope-wsn {
  --bg: #FFFFFF;
  --ink: #000000;
  --muted: #999999;
  --line: rgba(0, 0, 0, 0.06);
  --fill: #F5F5F5;
  --green: #0B7C36;
  --green-2: #0A6B2E;
  background: var(--bg);
  color: var(--ink);
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  padding-bottom: env(safe-area-inset-bottom, 0);
}

/* 顶栏: 极简 */
.wsn-top {
  display: flex;
  align-items: center;
  height: 52px;
  padding: 0 8px;
}
.wsn-back {
  width: 40px; height: 40px;
  border: 0; background: transparent;
  color: var(--ink); cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 50%;
  transition: background 0.15s;
}
.wsn-back:hover { background: var(--fill); }

/* 主区 */
.wsn-main {
  flex: 1;
  padding: 32px 28px 32px;
}
.wsn-icon {
  display: flex;
  justify-content: center;
  margin: 24px 0 48px;
}
.wsn-icon :deep(svg) { display: block; }

.wsn-step-label {
  font-size: 14px;
  color: var(--muted);
  margin-bottom: 12px;
  font-weight: 500;
}
.wsn-title {
  font-size: 24px;
  font-weight: 800;
  line-height: 1.35;
  color: var(--ink);
  margin: 0 0 16px;
}
.wsn-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--muted);
}

/* 底部 CTA */
.wsn-bottom {
  padding: 0 16px max(16px, env(safe-area-inset-bottom));
}
.wsn-cta {
  display: block;
  width: 100%;
  height: 52px;
  border: 0;
  border-radius: 999px;
  background: var(--green);
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s, opacity 0.15s, transform 0.15s;
}
.wsn-cta:hover:not(:disabled) { background: var(--green-2); }
.wsn-cta:active:not(:disabled) { transform: scale(0.98); }
.wsn-cta:disabled {
  background: var(--fill);
  color: var(--muted);
  cursor: not-allowed;
}

.wsn-skip {
  display: block;
  width: 100%;
  height: 44px;
  margin-top: 8px;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: 14px;
  cursor: pointer;
  transition: color 0.15s;
}
.wsn-skip:hover { color: var(--ink); }
</style>
