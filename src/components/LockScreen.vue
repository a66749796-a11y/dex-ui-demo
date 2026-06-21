<template>
  <transition name="lock-fade">
    <div
      v-if="locked"
      class="lock-mask"
      role="dialog"
      aria-modal="true"
      aria-label="钱包已锁定"
    >
      <div class="lock-card">
        <!-- 品牌头 -->
        <div class="lock-brand">
          <div class="lock-logo">₿</div>
          <div class="lock-title">DEMO</div>
          <div class="lock-sub">钱包已锁定</div>
        </div>

        <!-- 生物识别图标 -->
        <div
          class="lock-bio"
          :class="{ pulse: !verifying, success: justSuccess, fail: justFail }"
          @click="onTryUnlock"
        >
          <span class="lock-bio-emoji">{{ bioEmoji }}</span>
        </div>

        <div class="lock-action-text" aria-live="polite" role="status">
          <template v-if="verifying">正在验证...</template>
          <template v-else-if="justFail">验证失败, 点击重试</template>
          <template v-else>点击 {{ bioLabel }} 解锁</template>
        </div>

        <!-- 主按钮 -->
        <button
          class="lock-btn"
          :disabled="verifying"
          @click="onTryUnlock"
        >
          {{ verifying ? '验证中...' : `使用 ${bioLabel} 解锁` }}
        </button>

        <!-- 备用密码解锁 -->
        <button class="lock-fallback" @click="onUsePassword">
          使用密码解锁
        </button>

        <p class="lock-tip">
          🛡️ 私钥本地加密, 解锁后才能访问
        </p>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import {
  isBiometricSupported,
  isBiometricEnrolled,
  verifyBiometric,
  getBiometricMeta,
  BIOMETRIC_LABELS,
} from '@/utils/biometric'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'

interface Props {
  /** 锁屏显隐 */
  locked: boolean
  /** 是否在挂载后自动调一次 verify (避免每次解锁都点一下按钮) */
  autoVerify?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  autoVerify: true,
})

const emit = defineEmits<{
  (e: 'unlock'): void
  (e: 'fallback-password'): void
}>()

const verifying = ref(false)
const justSuccess = ref(false)
const justFail = ref(false)

const meta = computed(() => getBiometricMeta())
const bioLabel = computed(() => BIOMETRIC_LABELS[meta.value?.type || 'biometric'] || '生物识别')
const bioEmoji = computed(() => {
  const t = meta.value?.type
  if (t === 'faceid')      return '🙂'
  if (t === 'touchid')     return '👆'
  if (t === 'fingerprint') return '👆'
  if (t === 'hello')       return '👋'
  return '🔒'
})

async function onTryUnlock() {
  if (verifying.value) return
  haptic.tap()

  if (!isBiometricEnrolled() || !await isBiometricSupported()) {
    emit('fallback-password')
    return
  }

  verifying.value = true
  justFail.value = false
  try {
    const ok = await verifyBiometric()
    if (ok) {
      justSuccess.value = true
      setTimeout(() => {
        justSuccess.value = false
        emit('unlock')
      }, 400)
    } else {
      justFail.value = true
    }
  } catch (e: any) {
    justFail.value = true
    toast.error(e?.message || '验证失败')
  } finally {
    verifying.value = false
  }
}

function onUsePassword() {
  haptic.tap()
  emit('fallback-password')
}

// 显示锁屏后, 立即尝试验证 (用户体验更好)
watch(() => props.locked, (v) => {
  if (v && props.autoVerify) {
    setTimeout(onTryUnlock, 300)
  }
})

onMounted(() => {
  if (props.locked && props.autoVerify) {
    setTimeout(onTryUnlock, 300)
  }
})
</script>

<style scoped>
.lock-mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: linear-gradient(160deg, rgba(247, 147, 26, 0.10), rgba(247, 147, 26, 0.04) 40%, rgba(0,0,0,0.55) 100%);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  display: grid;
  place-items: center;
  padding: 24px;
}
.lock-card {
  width: 100%;
  max-width: 320px;
  background: var(--card);
  color: var(--text);
  border-radius: 24px;
  padding: 28px 24px 24px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
  text-align: center;
}

/* 入场 */
.lock-fade-enter-active, .lock-fade-leave-active { transition: opacity 0.25s ease; }
.lock-fade-enter-from, .lock-fade-leave-to { opacity: 0; }
.lock-fade-enter-active .lock-card,
.lock-fade-leave-active .lock-card { transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1); }
.lock-fade-enter-from .lock-card { transform: scale(0.85); }
.lock-fade-leave-to .lock-card { transform: scale(1.05); }

/* 品牌 */
.lock-brand { margin-bottom: 24px; }
.lock-logo {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  display: grid;
  place-items: center;
  font-size: 32px;
  font-weight: 900;
  margin: 0 auto 12px;
  box-shadow: 0 4px 14px rgba(247, 147, 26, 0.15);
}
.lock-title { font-size: 20px; font-weight: 900; margin-bottom: 4px; }
.lock-sub { font-size: 12px; color: var(--sub); }

/* 生物识别图标 */
.lock-bio {
  width: 96px;
  height: 96px;
  margin: 0 auto 14px;
  border-radius: 50%;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(247, 147, 26, 0.04));
  border: 2.5px solid #F7931A;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: all 0.2s;
}
.lock-bio.pulse {
  animation: lock-pulse 2.2s ease-in-out infinite;
}
@keyframes lock-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(247, 147, 26, 0.20); }
  50%      { box-shadow: 0 0 0 16px rgba(247, 147, 26, 0); }
}
.lock-bio:active { transform: scale(0.94); }
.lock-bio.success {
  background: linear-gradient(135deg, #19c37d, #19C37D);
  border-color: #19c37d;
  box-shadow: 0 0 0 14px rgba(25,195,125,0); transition: all 0.4s;
}
.lock-bio.success .lock-bio-emoji { color: #fff; transform: scale(1.1); }
.lock-bio.fail {
  border-color: #f45b73;
  animation: lock-shake 0.4s;
}
@keyframes lock-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-6px); }
  75% { transform: translateX(6px); }
}
.lock-bio-emoji {
  font-size: 44px;
  transition: all 0.2s;
}

.lock-action-text {
  font-size: 13px;
  color: var(--sub);
  margin-bottom: 18px;
  font-weight: 600;
  min-height: 16px;
}

.lock-btn {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 14px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(247, 147, 26, 0.15);
  margin-bottom: 10px;
  transition: transform 0.15s;
}
.lock-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}
.lock-btn:not(:disabled):active { transform: scale(0.98); }

.lock-fallback {
  width: 100%;
  padding: 12px;
  border: none;
  background: transparent;
  color: var(--sub);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.lock-fallback:active { color: var(--text); }

.lock-tip {
  margin: 14px 0 0;
  font-size: 11px;
  color: var(--sub);
  line-height: 1.55;
}
</style>
