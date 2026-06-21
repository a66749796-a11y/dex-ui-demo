<!--
  QRCodeSheet.vue · 收款码展示弹层

  用途:
    个人/商户收款
    生成 invoice 后, 用本 sheet 展示二维码 + 金额 + 倒计时, 可复制/分享.

  使用:
    <QRCodeSheet
      :open="showQr"
      :qr-payload="payload"
      :amount-sat="500"
      :memo="'咖啡 · A3'"
      :expires-at="Date.now() + 30*60*1000"
      @close="showQr = false"
    />

  依赖:
    - qrcode npm 包 (package.json 已有)
    - @stores/useToastStore (反馈复制成功)
-->
<template>
  <div v-if="open" class="qr-overlay" @click.self="onClose">
    <div class="qr-sheet" @click.stop>
      <header class="qr-head">
        <h2>{{ title }}</h2>
        <button class="qr-close" @click="onClose" aria-label="关闭">×</button>
      </header>

      <div class="qr-body">
        <!-- 金额 (可选) -->
        <div v-if="amountSat > 0" class="qr-amount">
          <div class="qr-amount-label">应收金额</div>
          <div class="qr-amount-value">
            {{ formatSats(amountSat) }}
            <span class="qr-amount-unit">sats</span>
          </div>
          <div v-if="memo" class="qr-memo">📝 {{ memo }}</div>
        </div>
        <div v-else class="qr-amount qr-amount-any">
          <div class="qr-amount-label">任意金额</div>
          <div class="qr-amount-sub">付款方扫码后输入金额</div>
        </div>

        <!-- QR 图 -->
        <div class="qr-image-wrap">
          <div v-if="qrLoading" class="qr-spinner-box">
            <div class="qr-spinner"></div>
          </div>
          <img v-else-if="qrDataUrl" :src="qrDataUrl" alt="收款码" class="qr-image" />
          <div v-else class="qr-error">二维码生成失败</div>
        </div>

        <!-- 倒计时 -->
        <div v-if="expiresAt" class="qr-countdown" :class="{ 'qr-countdown-warn': remainingSec < 60 }">
          <span v-if="remainingSec > 0">⏱ {{ remainingText }} 后过期</span>
          <span v-else>已过期, 请重新生成</span>
        </div>

        <!-- 操作 -->
        <div class="qr-actions">
          <button class="qr-action-btn" @click="onCopy">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            <span>复制</span>
          </button>
          <button class="qr-action-btn" @click="onShare" :disabled="!shareSupported">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
            <span>分享</span>
          </button>
          <button class="qr-action-btn qr-action-download" @click="onDownload">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            <span>保存图片</span>
          </button>
        </div>

        <!-- payload 文本预览 -->
        <details class="qr-payload-details">
          <summary>查看完整 payload</summary>
          <div class="qr-payload-text">{{ qrPayload }}</div>
        </details>

        <!-- 安全说明 -->
        <div class="qr-safe-note">
          ⚡ 100ms 内即时确认 · 链上共识确认
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import QRCode from 'qrcode'
import { toast } from '../stores/useToastStore'

const props = withDefaults(
  defineProps<{
    open: boolean
    qrPayload: string
    amountSat?: number
    memo?: string
    expiresAt?: number
    title?: string
  }>(),
  {
    amountSat: 0,
    memo: '',
    expiresAt: 0,
    title: '收款码',
  },
)

const emit = defineEmits<{ (e: 'close'): void }>()

const qrDataUrl = ref<string>('')
const qrLoading = ref(true)
const remainingSec = ref(0)
let countdownTimer: ReturnType<typeof setInterval> | null = null

const shareSupported = computed(() => typeof navigator !== 'undefined' && 'share' in navigator)

watch(
  () => [props.open, props.qrPayload] as const,
  async ([open, payload]) => {
    if (!open) {
      stopCountdown()
      return
    }
    if (!payload) {
      qrDataUrl.value = ''
      qrLoading.value = false
      return
    }
    qrLoading.value = true
    try {
      qrDataUrl.value = await QRCode.toDataURL(payload, {
        errorCorrectionLevel: 'M',
        width: 280,
        margin: 1,
        color: { dark: '#000000', light: '#ffffff' },
      })
    } catch (e) {
      console.warn('QR generation failed', e)
      qrDataUrl.value = ''
    } finally {
      qrLoading.value = false
    }
    if (props.expiresAt) {
      startCountdown()
    }
  },
  { immediate: true },
)

function startCountdown() {
  stopCountdown()
  updateRemaining()
  countdownTimer = setInterval(updateRemaining, 1000)
}

function updateRemaining() {
  if (!props.expiresAt) {
    remainingSec.value = 0
    return
  }
  const ms = props.expiresAt - Date.now()
  remainingSec.value = Math.max(0, Math.floor(ms / 1000))
  if (remainingSec.value === 0) {
    stopCountdown()
  }
}

function stopCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
}

onUnmounted(stopCountdown)

const remainingText = computed(() => {
  const s = remainingSec.value
  if (s <= 0) return '0 秒'
  const mm = Math.floor(s / 60)
  const ss = s % 60
  if (mm === 0) return `${ss} 秒`
  return `${mm} 分 ${ss.toString().padStart(2, '0')} 秒`
})

function onClose() {
  stopCountdown()
  emit('close')
}

async function onCopy() {
  try {
    await navigator.clipboard.writeText(props.qrPayload)
    toast.success('已复制到剪贴板')
  } catch (e) {
    toast.error('复制失败, 请手动选择')
  }
}

async function onShare() {
  if (!shareSupported.value) {
    onCopy()
    return
  }
  try {
    await (navigator as any).share({
      title: props.title || '收款码',
      text: props.amountSat > 0
        ? `请付款 ${formatSats(props.amountSat)} sats${props.memo ? ' · ' + props.memo : ''}`
        : '收款码',
      url: props.qrPayload,
    })
  } catch {
    // 用户取消
  }
}

function onDownload() {
  // : QR 失败时给用户反馈, 不再静默 (原 `return` 让用户以为按钮没响应)
  if (!qrDataUrl.value) {
    toast.error('二维码尚未生成, 无法保存')
    return
  }
  const a = document.createElement('a')
  a.href = qrDataUrl.value
  a.download = `l2-receive-${Date.now()}.png`
  a.click()
  toast.success('已保存到下载')
}

function formatSats(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0'
  return n.toLocaleString('en-US')
}
</script>

<style scoped>
.qr-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  z-index: 9999;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.qr-sheet {
  width: 100%;
  max-width: 480px;
  background: var(--bg, #18181a);
  color: var(--text, #fff);
  border-radius: 18px 18px 0 0;
  padding: 18px 20px 28px;
  max-height: 90vh;
  overflow-y: auto;
  animation: qr-slide-up 0.22s ease;
}
@keyframes qr-slide-up {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}

.qr-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
}
.qr-head h2 {
  font-size: 16px;
  font-weight: 800;
  margin: 0;
}
.qr-close {
  background: transparent;
  border: none;
  color: var(--sub, #888);
  font-size: 24px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  cursor: pointer;
}
.qr-close:hover { background: var(--soft, rgba(255, 255, 255, 0.08)); }

.qr-body {
  text-align: center;
}

.qr-amount {
  margin-bottom: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(247, 147, 26, 0.02));
  border: 1px solid rgba(247, 147, 26, 0.20);
  border-radius: 12px;
  padding: 12px;
}
.qr-amount-any {
  background: var(--card, #232326);
  border-color: var(--line, rgba(255, 255, 255, 0.08));
}
.qr-amount-label {
  font-size: 11px;
  color: var(--sub, #aaa);
  letter-spacing: 0.5px;
  margin-bottom: 4px;
}
.qr-amount-value {
  font-size: 26px;
  font-weight: 900;
  color: #F7931A;
}
.qr-amount-unit {
  font-size: 13px;
  font-weight: 700;
  color: var(--sub, #888);
  margin-left: 4px;
}
.qr-amount-sub {
  font-size: 12px;
  color: var(--sub, #aaa);
  margin-top: 4px;
}
.qr-memo {
  margin-top: 6px;
  font-size: 12px;
  color: var(--sub, #aaa);
}

.qr-image-wrap {
  margin: 14px auto;
  width: 280px;
  height: 280px;
  background: #fff;
  border-radius: 12px;
  display: grid;
  place-items: center;
  padding: 10px;
}
.qr-image {
  width: 100%;
  height: 100%;
  display: block;
}
.qr-spinner-box {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
}
.qr-spinner {
  width: 36px;
  height: 36px;
  border: 3px solid rgba(0,0,0,0.1);
  border-top-color: #F7931A;
  border-radius: 50%;
  animation: qr-spin 0.8s linear infinite;
}
@keyframes qr-spin { to { transform: rotate(360deg); } }
.qr-error {
  color: #ff4b4b;
  font-size: 13px;
}

.qr-countdown {
  font-size: 12px;
  color: var(--sub, #aaa);
  margin-bottom: 14px;
}
.qr-countdown-warn {
  color: #ff9500;
  font-weight: 700;
}

.qr-actions {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}
.qr-action-btn {
  flex: 1;
  padding: 12px 8px;
  background: var(--soft, rgba(255, 255, 255, 0.08));
  border: 1px solid var(--line, rgba(255, 255, 255, 0.08));
  color: var(--text, #fff);
  border-radius: 10px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.qr-action-btn:active { transform: scale(0.97); }
.qr-action-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.qr-action-download {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(247, 147, 26, 0.04));
  color: #F7931A;
  border-color: rgba(247, 147, 26, 0.25);
}

.qr-payload-details {
  margin-bottom: 14px;
  text-align: left;
  font-size: 12px;
  color: var(--sub, #888);
}
.qr-payload-details summary {
  cursor: pointer;
  user-select: none;
  padding: 6px 0;
}
.qr-payload-text {
  background: var(--soft, rgba(255,255,255,0.04));
  padding: 8px 12px;
  border-radius: 8px;
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-size: 11px;
  color: var(--text, #ccc);
  word-break: break-all;
  max-height: 100px;
  overflow-y: auto;
}

.qr-safe-note {
  font-size: 11px;
  color: #19c37d;
  background: rgba(25,195,125,0.08);
  border: 1px solid rgba(25,195,125,0.18);
  padding: 6px 10px;
  border-radius: 8px;
}
</style>
