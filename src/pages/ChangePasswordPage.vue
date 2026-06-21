<template>
  <div class="cp-page">
    <div class="phone">
      <div class="cp-content">
        <header class="cp-top">
          <button class="cp-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
          <h1 class="cp-title">{{ t('wallet.change_password') }}</h1>
          <span class="cp-spacer"></span>
        </header>

        <!-- 介绍 -->
        <div class="cp-intro">
          <div class="cp-intro-icon">🔐</div>
          <div class="cp-intro-text">钱包密码用于解锁、签名交易, 请妥善保管</div>
        </div>

        <!-- 当前密码 -->
        <div class="cp-section">
          <label for="cp-old-pwd" class="cp-label">当前密码</label>
          <div class="cp-pwd-input">
            <input
              id="cp-old-pwd"
              v-model="oldPwd"
              :type="showOld ? 'text' : 'password'"
              class="cp-input"
              placeholder="输入当前密码"
              name="current-password"
              autocomplete="current-password"
              aria-label="当前钱包密码"
            />
            <button class="cp-eye" type="button" :aria-label="showOld ? '隐藏密码' : '显示密码'" @click="showOld = !showOld">
              {{ showOld ? '🙈' : '👁' }}
            </button>
          </div>
        </div>

        <!-- 新密码 -->
        <div class="cp-section">
          <label for="cp-new-pwd" class="cp-label">{{ t('wallet.new_password') }}</label>
          <div class="cp-pwd-input">
            <input
              id="cp-new-pwd"
              v-model="newPwd"
              :type="showNew ? 'text' : 'password'"
              class="cp-input"
              placeholder="6-32 位, 包含字母和数字"
              maxlength="32"
              name="new-password"
              autocomplete="new-password"
              :aria-label="t('wallet.new_password')"
            />
            <button class="cp-eye" type="button" :aria-label="showNew ? '隐藏密码' : '显示密码'" @click="showNew = !showNew">
              {{ showNew ? '🙈' : '👁' }}
            </button>
          </div>

          <!-- 强度指示 -->
          <div class="cp-strength">
            <div class="cp-strength-bar">
              <div
                v-for="i in 4"
                :key="i"
                class="cp-strength-block"
                :class="{ filled: i <= strengthLevel }"
                :style="{ background: i <= strengthLevel ? strengthColor : 'var(--line)' }"></div>
            </div>
            <span class="cp-strength-label" :style="{ color: strengthColor }">
              {{ strengthLabel }}
            </span>
          </div>

          <ul class="cp-rules">
            <li :class="{ ok: ruleLen }">{{ ruleLen ? '✓' : '○' }} 6-32 位长度</li>
            <li :class="{ ok: ruleAlpha }">{{ ruleAlpha ? '✓' : '○' }} 包含字母</li>
            <li :class="{ ok: ruleDigit }">{{ ruleDigit ? '✓' : '○' }} 包含数字</li>
            <li :class="{ ok: ruleSpecial }">{{ ruleSpecial ? '✓' : '○' }} 包含特殊字符 (推荐)</li>
          </ul>
        </div>

        <!-- 确认新密码 -->
        <div class="cp-section">
          <label for="cp-confirm-pwd" class="cp-label">确认新密码</label>
          <div class="cp-pwd-input">
            <input
              id="cp-confirm-pwd"
              v-model="confirmPwd"
              :type="showConfirm ? 'text' : 'password'"
              class="cp-input"
              placeholder="再次输入新密码"
              maxlength="32"
              name="confirm-password"
              autocomplete="new-password"
              aria-label="确认新密码"
            />
            <button class="cp-eye" type="button" :aria-label="showConfirm ? '隐藏密码' : '显示密码'" @click="showConfirm = !showConfirm">
              {{ showConfirm ? '🙈' : '👁' }}
            </button>
          </div>
          <div class="cp-validation" :class="{ ok: pwdMatch, err: confirmPwd && !pwdMatch }">
            {{ matchMsg }}
          </div>
        </div>

        <!-- 提交 -->
        <button
          class="cp-submit-btn"
          :disabled="!canSubmit"
          @click="onSubmit">
          {{ submitting ? '修改中...' : '确认修改' }}
        </button>

        <!-- 安全提示 -->
        <div class="cp-tip">
          🛡️ 密码丢失无法找回, 但可使用助记词恢复
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import { useT } from '@/i18n'
import { useWalletStore } from '@/stores/useWalletStore'

const { t } = useT()

const router = useRouter()
const route = useRoute()

const oldPwd = ref('')
const newPwd = ref('')
const confirmPwd = ref('')
const showOld = ref(false)
const showNew = ref(false)
const showConfirm = ref(false)
const submitting = ref(false)

// 强度规则
const ruleLen     = computed(() => newPwd.value.length >= 6 && newPwd.value.length <= 32)
const ruleAlpha   = computed(() => /[a-zA-Z]/.test(newPwd.value))
const ruleDigit   = computed(() => /\d/.test(newPwd.value))
const ruleSpecial = computed(() => /[^a-zA-Z0-9]/.test(newPwd.value))

const strengthLevel = computed(() => {
  let lv = 0
  if (ruleLen.value) lv++
  if (ruleAlpha.value) lv++
  if (ruleDigit.value) lv++
  if (ruleSpecial.value) lv++
  return lv
})
const strengthLabel = computed(() => {
  switch (strengthLevel.value) {
    case 0: return ''
    case 1: return '弱'
    case 2: return '一般'
    case 3: return '良好'
    case 4: return '强'
    default: return ''
  }
})
const strengthColor = computed(() => {
  switch (strengthLevel.value) {
    case 1: return '#f45b73'
    case 2: return '#F7931A'
    case 3: return '#F7931A'
    case 4: return '#19c37d'
    default: return 'var(--line)'
  }
})

const pwdMatch = computed(() =>
  newPwd.value && confirmPwd.value && newPwd.value === confirmPwd.value
)
const matchMsg = computed(() => {
  if (!confirmPwd.value) return ''
  return pwdMatch.value ? '✓ 两次输入一致' : '✗ 两次输入不一致'
})

const canSubmit = computed(() =>
  oldPwd.value.length > 0 &&
  ruleLen.value && ruleAlpha.value && ruleDigit.value &&
  pwdMatch.value &&
  newPwd.value !== oldPwd.value &&
  !submitting.value
)

const walletStore = useWalletStore()

async function onSubmit() {
  if (!canSubmit.value) return
  haptic.tap()
  submitting.value = true

  try {
    await walletStore.changePassword(oldPwd.value, newPwd.value)
    toast.success('密码已修改成功')
    setTimeout(() => safeBack(router, route.name as string), 600)
  } catch (e: any) {
    // worker 用旧密码解密失败 → 抛 'OperationError' 或类似
    const msg = String(e?.message || e)
    if (/OperationError|decrypt|wrong|invalid/i.test(msg)) {
      toast.error('当前密码错误')
    } else {
      toast.error('修改密码失败: ' + msg)
    }
  } finally {
    submitting.value = false
  }
}

function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}
</script>

<style scoped>
.cp-page { background: var(--bg); color: var(--text); min-height: 100%; }
.cp-page .phone { background: var(--bg); }
.cp-content { padding: 0 14px 32px; }

.cp-top {
  display: grid;
  grid-template-columns: 32px 1fr 32px;
  align-items: center;
  padding: 12px 0;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 5;
}
.cp-back {
  width: 32px; height: 32px;
  border: none;
  background: transparent;
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
  cursor: pointer;
  border-radius: 999px;
}
.cp-back:active { background: var(--soft); }
.cp-title {
  font-size: 16px;
  font-weight: 800;
  margin: 0;
  text-align: center;
}
.cp-spacer { width: 32px; }

.cp-intro {
  display: grid;
  grid-template-columns: 44px 1fr;
  gap: 10px;
  padding: 12px 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.08), rgba(247, 147, 26, 0.04));
  border: 1px solid rgba(247, 147, 26, 0.2);
  border-radius: 12px;
  margin-bottom: 18px;
}
.cp-intro-icon {
  width: 44px; height: 44px;
  border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  display: grid;
  place-items: center;
  font-size: 22px;
}
.cp-intro-text {
  font-size: 12px;
  color: var(--sub);
  line-height: 1.55;
  display: flex;
  align-items: center;
}

.cp-section { margin-bottom: 18px; }
.cp-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--sub);
  margin-bottom: 8px;
  padding-left: 4px;
}

/* 密码输入 */
.cp-pwd-input {
  position: relative;
  background: var(--card);
  border: 1.5px solid var(--line);
  border-radius: 12px;
  transition: border-color 0.15s;
}
.cp-pwd-input:focus-within { border-color: #F7931A; }
.cp-input {
  width: 100%;
  padding: 12px 44px 12px 14px;
  background: transparent;
  border: none;
  outline: none;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  font-family: inherit;
  box-sizing: border-box;
}
.cp-eye {
  position: absolute;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  width: 32px; height: 32px;
  border: none;
  border-radius: 6px;
  background: transparent;
  font-size: 16px;
  cursor: pointer;
}
.cp-eye:active { background: var(--soft); }

/* 强度指示 */
.cp-strength {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  padding: 0 4px;
}
.cp-strength-bar {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
}
.cp-strength-block {
  height: 4px;
  border-radius: 2px;
  background: var(--line);
  transition: background 0.2s;
}
.cp-strength-label {
  font-size: 11px;
  font-weight: 800;
  min-width: 32px;
  text-align: right;
}

.cp-rules {
  list-style: none;
  margin: 12px 0 0;
  padding: 0 4px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 10px;
}
.cp-rules li {
  font-size: 11px;
  color: var(--sub);
  transition: color 0.15s;
}
.cp-rules li.ok { color: #19c37d; font-weight: 600; }

.cp-validation {
  font-size: 11px;
  margin-top: 6px;
  padding: 0 4px;
  color: var(--sub);
}
.cp-validation.ok { color: #19c37d; }
.cp-validation.err { color: #f45b73; }

/* 提交 */
.cp-submit-btn {
  width: 100%;
  margin-top: 8px;
  padding: 14px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.15);
  transition: all 0.15s;
}
.cp-submit-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  background: var(--soft);
  color: var(--sub);
  box-shadow: none;
}
.cp-submit-btn:not(:disabled):active { transform: scale(0.98); }

.cp-tip {
  margin-top: 18px;
  text-align: center;
  font-size: 11px;
  color: var(--sub);
}
</style>
