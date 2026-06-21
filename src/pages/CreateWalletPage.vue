<script setup lang="ts">
/**
 * CreateWalletPage — 创建钱包流程
 *
 * v2 重写: 2 步极简引导 (通用创建钱包 UX)
 *   Step 1 安全确认: 大标题 + 协议同意 + 网络选择
 *   Step 2 设置密码: 6+ 位 + 确认 + "创建钱包"
 *   完成后 router.replace('/wallet/backup') → 显示助记词备份页
 *
 * v1 旧版有: 钱包类型 (standard/enhanced/multisig — 实际未实现) /
 *   多卡片网络选择 / 长安全提醒列表 / 8+ 位密码 + 字母+数字强制 etc.
 *   被用户反馈 "视觉差太多" + "密码只要 6 位却创建不了" 后整体精简.
 */

import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useT } from '@/i18n'
import { useWalletStore } from '@/stores/useWalletStore'
import { toast } from '@/stores/useToastStore'
import * as walletService from '@/wallet/local/walletService'
import { getDevicePassword } from '@/wallet/local/devicePassword'

const router = useRouter()
const { t } = useT()
const walletStore = useWalletStore()

// ===== 状态 (一键无密码) =====
const network = ref<'livenet' | 'testnet'>('livenet')
const agreed = ref(false)
const creating = ref(false)

function goBack() {
  if (window.history.length > 1) router.back()
  else router.replace('/wallet')
}

async function doCreate() {
  if (!agreed.value) {
    toast.warn(t('createWallet.toast_need_agree') || '请先确认安全协议')
    return
  }
  if (creating.value) return
  creating.value = true
  try {
    const mnemonic = await walletService.generateMnemonic()
    // 用设备绑定的自动密码 (devicePassword) 静默加密. 用户从未输入密码.
    // 需求 (2026-05-08): 创建钱包直接进主钱包页, 不跳安全提示和抄词流程.
    // 助记词仍 buffer 在 worker 里, 用户可在 钱包详情 → 助记词 主动备份.
    const devicePw = getDevicePassword()
    await walletStore.createWallet(mnemonic, devicePw, network.value)
    toast.success(t('createWallet.toast_created') || '钱包已创建')
    router.replace('/wallet/btc')
  } catch (e: any) {
    toast.error((t('createWallet.toast_create_failed') || '创建钱包失败: {msg}').replace('{msg}', String(e?.message || e)))
  } finally {
    creating.value = false
  }
}
</script>

<template>
  <div class="cw-page">
    <!-- 顶部: 返回 + 步骤指示器 + 网络 chip -->
    <header class="cw-header">
      <button class="cw-back" type="button" @click="goBack" aria-label="back">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <div class="cw-spacer"></div>
      <button class="cw-net-chip" type="button" @click="network = network === 'livenet' ? 'testnet' : 'livenet'">
        <span class="cw-net-dot" :class="network"></span>
        {{ network === 'livenet' ? 'Mainnet' : 'Testnet' }}
      </button>
    </header>

    <!-- ============ 一键创建: 安全确认 + 创建 ============ -->
    <section class="cw-step cw-step-1">
      <div class="cw-hero">
        <div class="cw-hero-icon">
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            <circle cx="12" cy="16" r="1.5" fill="currentColor" />
          </svg>
        </div>
        <h1 class="cw-title">{{ t('createWallet.heading') || '创建你的加密钱包' }}</h1>
        <p class="cw-sub">{{ t('createWallet.heading_sub') || '只需几步，安全自托管你的资产' }}</p>
      </div>

      <ul class="cw-points">
        <li>
          <span class="cw-pt-icon">🔐</span>
          <span class="cw-pt-text">{{ t('createWallet.sec_1') || '请务必备份你的助记词，这是恢复钱包的唯一方式' }}</span>
        </li>
        <li>
          <span class="cw-pt-icon">🤐</span>
          <span class="cw-pt-text">{{ t('createWallet.sec_2') || '不要将助记词分享给任何人' }}</span>
        </li>
        <li>
          <span class="cw-pt-icon">📵</span>
          <span class="cw-pt-text">{{ t('createWallet.sec_4') || '不要截图或拍照保存助记词' }}</span>
        </li>
      </ul>

      <div class="cw-bottom">
        <label class="cw-agree">
          <input type="checkbox" v-model="agreed" />
          <span class="cw-checkbox" :class="{ checked: agreed }">
            <svg v-if="agreed" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </span>
          <span class="cw-agree-text">{{ t('createWallet.agreement_text') || '我已阅读并理解上述安全提醒，并会妥善保管我的助记词和私钥' }}</span>
        </label>
        <button
          class="cw-cta"
          type="button"
          :disabled="!agreed || creating"
          @click="doCreate"
        >
          {{ creating ? (t('createWallet.creating') || '创建中...') : (t('createWallet.do_create') || '创建钱包') }}
        </button>
        <p class="cw-foot-hint">{{ t('createWallet.bottom_hint') || '创建钱包后，你将看到生成的助记词和钱包地址。请务必立即备份。' }}</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.cw-page {
  /* 设计 token */
  --ui-bg: #0F0F0F;
  --ui-card: #1C1C1E;
  --ui-card-hover: #26262A;
  --ui-line: rgba(255, 255, 255, 0.08);
  --ui-text: #FFFFFF;
  --ui-muted: rgba(255,255,255,0.6);
  --ui-faint: rgba(255,255,255,0.4);
  --ui-brand: #FFC700;
  --ui-brand-hover: #FFD43A;
  --ui-error: #FF4D4F;
  --ui-success: #00D58E;

  min-height: 100vh;
  background: var(--ui-bg);
  color: var(--ui-text);
  display: flex;
  flex-direction: column;
  padding: max(env(safe-area-inset-top), 12px) 20px max(env(safe-area-inset-bottom), 24px);
  box-sizing: border-box;
}

/* ===== 顶部 header ===== */
.cw-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 44px;
  margin-bottom: 8px;
}
.cw-back {
  width: 36px;
  height: 36px;
  border: none;
  background: transparent;
  color: var(--ui-text);
  cursor: pointer;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s;
}
.cw-back:hover { background: var(--ui-card); }

.cw-stepper {
  display: flex;
  align-items: center;
  gap: 6px;
}
.cw-step-dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--ui-card);
  color: var(--ui-faint);
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}
.cw-step-dot.active {
  background: var(--ui-brand);
  color: #000;
  box-shadow: 0 4px 14px rgba(255, 199, 0, 0.35);
}
.cw-step-dot.done::after {
  content: '✓';
}
.cw-step-dot.done {
  font-size: 0;
}
.cw-step-dot.done::after {
  font-size: 13px;
}
.cw-step-line {
  width: 28px;
  height: 2px;
  background: var(--ui-line);
  border-radius: 2px;
  transition: background 0.2s;
}
.cw-step-line.active {
  background: var(--ui-brand);
}

.cw-net-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  background: var(--ui-card);
  border: 1px solid var(--ui-line);
  border-radius: 14px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ui-text);
  cursor: pointer;
  transition: background 0.15s;
}
.cw-net-chip:hover { background: var(--ui-card-hover); }
.cw-net-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
.cw-net-dot.livenet { background: #19C37D; box-shadow: 0 0 6px #19C37D; }
.cw-net-dot.testnet { background: #f59e0b; box-shadow: 0 0 6px #f59e0b; }

/* ===== step container ===== */
.cw-step {
  flex: 1;
  display: flex;
  flex-direction: column;
}

/* ===== hero ===== */
.cw-hero {
  text-align: center;
  margin-top: 32px;
  margin-bottom: 28px;
}
.cw-hero-icon {
  width: 84px;
  height: 84px;
  margin: 0 auto 20px;
  border-radius: 24px;
  background: rgba(255, 199, 0, 0.1);
  border: 1px solid rgba(255, 199, 0, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-brand);
}
.cw-title {
  font-size: 26px;
  font-weight: 800;
  margin: 0 0 8px;
  letter-spacing: -0.02em;
  line-height: 1.2;
}
.cw-sub {
  font-size: 14px;
  color: var(--ui-muted);
  margin: 0;
  line-height: 1.5;
}

/* ===== 安全要点列表 (Step 1) ===== */
.cw-points {
  list-style: none;
  padding: 0;
  margin: 0 0 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.cw-points li {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 14px;
  background: var(--ui-card);
  border: 1px solid var(--ui-line);
  border-radius: 12px;
}
.cw-pt-icon {
  font-size: 20px;
  line-height: 1;
  flex-shrink: 0;
  margin-top: 2px;
}
.cw-pt-text {
  font-size: 13px;
  line-height: 1.5;
  color: var(--ui-text);
}

/* ===== 协议同意 ===== */
.cw-agree {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  cursor: pointer;
  padding: 4px 0;
  margin-bottom: 16px;
  user-select: none;
}
.cw-agree input[type=checkbox] {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.cw-checkbox {
  width: 20px;
  height: 20px;
  border-radius: 6px;
  border: 1.5px solid rgba(255,255,255,0.3);
  flex-shrink: 0;
  margin-top: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #000;
  transition: all 0.15s;
}
.cw-checkbox.checked {
  background: var(--ui-brand);
  border-color: var(--ui-brand);
}
.cw-agree-text {
  font-size: 13px;
  line-height: 1.5;
  color: var(--ui-muted);
}

/* ===== form (Step 2) ===== */
.cw-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 24px;
}
.cw-input-wrap {
  position: relative;
}
.cw-input {
  width: 100%;
  height: 54px;
  padding: 0 48px 0 16px;
  background: var(--ui-card);
  border: 1.5px solid var(--ui-line);
  border-radius: 12px;
  font-size: 16px;
  color: var(--ui-text);
  font-family: inherit;
  outline: none;
  transition: all 0.15s;
  box-sizing: border-box;
}
.cw-input::placeholder { color: var(--ui-faint); }
.cw-input:focus {
  border-color: var(--ui-brand);
  background: var(--ui-card-hover);
  box-shadow: 0 0 0 3px rgba(255,199,0,0.18);
}
.cw-eye {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: var(--ui-faint);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  transition: color 0.15s;
}
.cw-eye:hover { color: var(--ui-text); }

.cw-strength {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: -4px;
  height: 14px;
}
.cw-bar {
  flex: 1;
  height: 4px;
  background: var(--ui-line);
  border-radius: 2px;
  position: relative;
  overflow: hidden;
}
.cw-bar::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  border-radius: 2px;
  transition: all 0.25s;
}
.cw-bar.s-weak::before   { width: 33%;  background: #F45B73; }
.cw-bar.s-medium::before { width: 66%;  background: #f59e0b; }
.cw-bar.s-strong::before { width: 100%; background: #19C37D; }
.cw-strength-label {
  font-size: 11px;
  font-weight: 600;
  width: 20px;
}
.cw-strength-label.s-weak   { color: #F45B73; }
.cw-strength-label.s-medium { color: #f59e0b; }
.cw-strength-label.s-strong { color: #19C37D; }

.cw-err {
  font-size: 13px;
  color: var(--ui-error);
  padding: 8px 12px;
  background: rgba(255,77,79,0.08);
  border: 1px solid rgba(255,77,79,0.25);
  border-radius: 8px;
}

/* ===== 底部 CTA ===== */
.cw-bottom {
  margin-top: auto;
  padding-top: 24px;
}
.cw-cta {
  /* DEMO 模块统一风格: r=full pill, 52px 高, 16px 字, box-shadow 橙色辉光 */
  width: 100%;
  height: 52px;
  border: none;
  border-radius: 999px;
  background: var(--ui-brand);
  color: #000;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  letter-spacing: 0.02em;
  box-shadow: 0 6px 20px rgba(247, 147, 26, 0.18);
  transition: transform 0.15s, background 0.15s, box-shadow 0.15s, opacity 0.15s;
}
.cw-cta:hover:not(:disabled) {
  background: var(--ui-brand-hover);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.22);
}
.cw-cta:active:not(:disabled) {
  transform: scale(0.97);
}
.cw-cta:disabled {
  background: var(--ui-card);
  color: var(--ui-faint);
  cursor: not-allowed;
  box-shadow: none;
  opacity: 0.6;
}

.cw-foot-hint {
  margin: 14px 0 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--ui-faint);
  text-align: center;
}

/* 黑底为主，不跟随系统 */
</style>
