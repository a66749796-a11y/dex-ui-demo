<template>
  <transition name="qss-fade">
    <div v-if="open" class="qss-mask" @click="onCancel">
      <div class="qss-sheet" @click.stop>
        <div class="qss-handle"></div>

        <header class="qss-head">
          <h3 class="qss-title">{{ title }}</h3>
          <button class="qss-close" @click="onCancel">✕</button>
        </header>

        <p class="qss-desc">{{ description }}</p>

        <!-- 扫码框 (相机或占位) -->
        <div class="qss-frame-wrap">
          <QrScannerFrame :size="240" :animated="!error">
            <!-- 镜头预览 -->
            <video
              v-show="streaming"
              ref="videoEl"
              class="qss-video"
              autoplay
              muted
              playsinline
            ></video>
            <!-- 工具栏 (镜头运行中才显) -->
            <div v-if="streaming" class="qss-tools">
              <button
                v-if="hasFlashSupport"
                class="qss-tool"
                :class="{ active: flashOn }"
                @click.stop="toggleFlash"
                title="闪光灯"
              >⚡</button>
              <button
                v-if="hasMultipleCameras"
                class="qss-tool"
                @click.stop="flipCamera"
                title="翻转摄头"
              >⇄</button>
            </div>
            <!-- 占位 -->
            <span v-if="!streaming && !error" class="qss-loading">⊞</span>
            <!-- 错误状态 -->
            <div v-if="error" class="qss-error">
              <span class="qss-err-ico">📷</span>
              <span class="qss-err-msg">{{ error }}</span>
            </div>
          </QrScannerFrame>
        </div>

        <!-- 状态文字 -->
        <div v-if="streaming" class="qss-status">
          <span class="qss-dot"></span>
          <span>对准 QR 码扫描...</span>
        </div>
        <div v-else-if="!error" class="qss-status">
          <span>正在启动相机...</span>
        </div>

        <!-- fallback: 粘贴 -->
        <div class="qss-fallback">
          <div class="qss-divider"><span>或者</span></div>
          <div class="qss-paste-row">
            <input
              v-model="pasteValue"
              class="qss-paste-input"
              :placeholder="pastePlaceholder"
              spellcheck="false"
              @keyup.enter="onPasteSubmit"
            />
            <button class="qss-paste-btn" @click="onPasteFromClipboard">📋</button>
          </div>
          <div class="qss-actions">
            <button class="qss-act-btn" @click="onPickFile">🖼️ 上传图片</button>
            <button
              class="qss-act-btn primary"
              :disabled="!pasteValue.trim()"
              @click="onPasteSubmit"
            >
              使用此内容
            </button>
          </div>
          <input
            ref="fileInputEl"
            type="file"
            accept="image/*"
            style="display: none"
            @change="onFileChange"
          />
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue'
import QrScannerLib from 'qr-scanner'
import QrScannerFrame from './QrScannerFrame.vue'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'

interface Props {
  open: boolean
  title?: string
  description?: string
  pastePlaceholder?: string
}

const props = withDefaults(defineProps<Props>(), {
  title: '扫描二维码',
  description: '将 QR 码对准取景框, 自动识别',
  pastePlaceholder: '或粘贴内容',
})

const emit = defineEmits<{
  (e: 'scan', value: string): void
  (e: 'close'): void
}>()

// 修复 (Bug 296-298): QR 内容 / 剪贴板 / 图片文件安全防御.
//   - QR 标准化 max 是 2953 字符 (alphanumeric), 4296 (numeric); URI/地址典型 <500.
//     500 字符已经远超合理范围; 超过此值多半是恶意 payload 想阻塞下游处理.
const QR_PAYLOAD_MAX = 2048
const FILE_SIZE_MAX = 8 * 1024 * 1024  // 8MB - 正常 phone 相机 < 4MB
const HIDDEN_UNICODE_RE = /[\u202A-\u202E\u2066-\u2069\u200B-\u200F\u061C\u00AD\u0000-\u001F\u007F]/g

function sanitizeScanResult(raw: string): string | null {
  if (typeof raw !== 'string') return null
  // 移除隐形字符防钓鱼.
  const cleaned = raw.replace(HIDDEN_UNICODE_RE, '').trim()
  if (cleaned.length === 0) return null
  if (cleaned.length > QR_PAYLOAD_MAX) return null
  return cleaned
}

function safeEmitScan(raw: string): boolean {
  const cleaned = sanitizeScanResult(raw)
  if (!cleaned) {
    toast.error('扫描内容无效或过长')
    return false
  }
  emit('scan', cleaned)
  return true
}

const videoEl = ref<HTMLVideoElement | null>(null)
const fileInputEl = ref<HTMLInputElement | null>(null)
const pasteValue = ref('')
const streaming = ref(false)
const error = ref<string | null>(null)
const flashOn = ref(false)
const hasFlashSupport = ref(false)
const hasMultipleCameras = ref(false)
const currentFacing = ref<'environment' | 'user'>('environment')
let stream: MediaStream | null = null
let detector: any = null
let qrScanner: QrScannerLib | null = null
let scanRafId: number | null = null
let emitted = false

// [DEMO] 展示版扫码地址常量: 不连接任何真实相机/解码, onDecode 回填此 demo 值.
const DEMO_SCAN_RESULT = 'bc1qdemo0000000000000000000000000000000demo'

async function start() {
  error.value = null
  streaming.value = false
  pasteValue.value = ''
  emitted = false

  // [DEMO] 纯展示版: 不调用 navigator.mediaDevices.getUserMedia, 不开摄像头, 不做真实解码.
  //        仅显示静态扫码框 + 演示提示; "识别" 行为用 demo 地址常量回填.
  error.value = '演示版: 相机已禁用, 请使用下方粘贴/上传或点击演示识别'
  streaming.value = false
}

// [DEMO] 模拟一次识别成功, 用 demo 地址常量走正常 emit 流程 (供演示触发).
function onDecode() {
  if (emitted) return
  if (!safeEmitScan(DEMO_SCAN_RESULT)) return
  emitted = true
  haptic.tap()
  toast.success('已识别 (演示)')
}

function loopDetect() {
  // [DEMO] 展示版: 无相机预览, 不做真实轮询解码. 空操作.
}

function stop() {
  if (scanRafId) {
    cancelAnimationFrame(scanRafId)
    scanRafId = null
  }
  if (qrScanner) {
    try { qrScanner.stop() } catch { /* noop */ }
    try { qrScanner.destroy() } catch { /* noop */ }
    qrScanner = null
  }
  if (stream) {
    stream.getTracks().forEach(t => t.stop())
    stream = null
  }
  streaming.value = false
  detector = null
  flashOn.value = false
  hasFlashSupport.value = false
  hasMultipleCameras.value = false
}

// [DEMO] 展示版: 不枚举真实设备 / 不读取相机能力. 始终无多摄头 / 无闪光灯.
async function detectCapabilities() {
  hasMultipleCameras.value = false
  hasFlashSupport.value = false
}

// [DEMO] 展示版: 不切换真实摄像头.
async function flipCamera() {
  haptic.tap()
  toast.warn('演示版: 相机已禁用')
}

// [DEMO] 展示版: 不操作真实闪光灯.
async function toggleFlash() {
  haptic.tap()
  flashOn.value = false
  toast.warn('演示版: 相机已禁用')
}

async function onPasteFromClipboard() {
  haptic.tap()
  try {
    const txt = await navigator.clipboard.readText()
    if (txt) {
      // 修复 (Bug 298): 剪贴板内容 sanitize, 防注入隐形字符 / 超长 payload.
      const cleaned = sanitizeScanResult(txt)
      pasteValue.value = cleaned ?? ''
      if (cleaned) {
        toast.success('已粘贴')
      } else {
        toast.error('剪贴板内容无效或过长')
      }
    }
  } catch {
    toast.error('无法读取剪贴板')
  }
}

function onPasteSubmit() {
  const v = pasteValue.value.trim()
  if (!v) return
  haptic.tap()
  // 修复 (Bug 296): emit 前再校验.
  safeEmitScan(v)
}

function onPickFile() {
  haptic.tap()
  fileInputEl.value?.click()
}

async function onFileChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return

  // 修复 (Bug 297): 文件大小 + 类型校验, 防 OOM 和恶意非图片文件.
  if (file.size > FILE_SIZE_MAX) {
    toast.error('图片过大 (> 8MB)')
    return
  }
  if (!file.type.startsWith('image/')) {
    toast.error('请选择图片文件')
    return
  }

  // 优先 BarcodeDetector
  if (!detector && typeof (window as any).BarcodeDetector !== 'undefined') {
    try {
      detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] })
    } catch { /* noop */ }
  }

  try {
    let value: string | null = null
    if (detector) {
      const bmp = await createImageBitmap(file)
      const codes = await detector.detect(bmp)
      if (codes && codes.length > 0) value = codes[0].rawValue
    } else {
      // qr-scanner 跨平台 fallback
      value = await QrScannerLib.scanImage(file, { returnDetailedScanResult: true })
        .then((r: any) => r?.data ?? null)
        .catch(() => null)
    }
    if (value) {
      // 修复 (Bug 296): 图片扫描结果 emit 前 sanitize.
      if (!safeEmitScan(value)) {
        return
      }
      haptic.tap()
      toast.success('图片识别成功')
    } else {
      toast.warn('图片中未发现 QR 码')
    }
  } catch {
    toast.error('图片识别失败')
  } finally {
    if (fileInputEl.value) fileInputEl.value.value = ''
  }
}

function onCancel() {
  haptic.tap()
  emit('close')
}

watch(() => props.open, (v) => {
  if (v) start()
  else stop()
})

onUnmounted(stop)
</script>

<style scoped>
.qss-mask {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.65);
  z-index: 250;
  display: flex;
  align-items: flex-end;
}
:root.is-desktop .qss-mask { position: absolute; }
.qss-sheet {
  width: 100%;
  background: var(--card);
  color: var(--text);
  border-radius: 18px 18px 0 0;
  padding: 8px 18px 22px;
  max-height: 92vh;
  overflow-y: auto;
}

/* 入场 */
.qss-fade-enter-active, .qss-fade-leave-active { transition: opacity 0.2s ease; }
.qss-fade-enter-active .qss-sheet, .qss-fade-leave-active .qss-sheet { transition: transform 0.25s ease; }
.qss-fade-enter-from { opacity: 0; }
.qss-fade-leave-to { opacity: 0; }
.qss-fade-enter-from .qss-sheet { transform: translateY(100%); }
.qss-fade-leave-to .qss-sheet { transform: translateY(100%); }

.qss-handle {
  width: 40px; height: 4px;
  background: var(--line);
  border-radius: 2px;
  margin: 0 auto 14px;
}

.qss-head {
  display: grid;
  grid-template-columns: 32px 1fr 32px;
  align-items: center;
  margin-bottom: 6px;
}
.qss-head::before { content: ''; }
.qss-title {
  font-size: 16px;
  font-weight: 800;
  margin: 0;
  text-align: center;
}
.qss-close {
  width: 32px; height: 32px;
  border: none;
  background: transparent;
  font-size: 18px;
  color: var(--sub);
  cursor: pointer;
  border-radius: 999px;
}
.qss-close:active { background: var(--soft); }

.qss-desc {
  font-size: 12px;
  color: var(--sub);
  text-align: center;
  margin: 0 0 16px;
  line-height: 1.55;
}

/* 扫码框 */
.qss-frame-wrap {
  display: flex;
  justify-content: center;
  margin-bottom: 14px;
}
.qss-video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  border-radius: 12px;
}
/* 工具栏 (闪光灯 / 翻转) */
.qss-tools {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.qss-tool {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  border: none;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 16px;
  font-weight: 800;
  cursor: pointer;
  display: grid;
  place-items: center;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  transition: transform 0.15s, background-color 0.2s;
}
.qss-tool:active { transform: scale(0.92); }
.qss-tool.active {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  box-shadow: 0 0 0 3px rgba(247, 147, 26, 0.15);
}

.qss-loading {
  font-size: 80px;
  color: var(--sub);
  opacity: 0.5;
  font-weight: 300;
}
.qss-error {
  display: grid;
  place-items: center;
  text-align: center;
  padding: 0 12px;
}
.qss-err-ico { font-size: 36px; opacity: 0.6; margin-bottom: 6px; }
.qss-err-msg { font-size: 11px; color: #f45b73; line-height: 1.55; }

/* 状态 */
.qss-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  color: var(--sub);
  margin-bottom: 14px;
}
.qss-dot {
  width: 6px; height: 6px;
  border-radius: 50%;
  background: #F7931A;
  animation: qss-pulse 1s ease-in-out infinite;
}
@keyframes qss-pulse {
  0%, 100% { opacity: 0.3; }
  50%      { opacity: 1; box-shadow: 0 0 6px #F7931A; }
}

/* fallback */
.qss-fallback {
  margin-top: 6px;
}
.qss-divider {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 12px 0 14px;
  color: var(--sub);
  font-size: 11px;
}
.qss-divider::before,
.qss-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--line);
}

.qss-paste-row {
  position: relative;
  margin-bottom: 10px;
}
.qss-paste-input {
  width: 100%;
  padding: 12px 48px 12px 14px;
  border: 1.5px solid var(--line);
  border-radius: 12px;
  background: var(--bg);
  color: var(--text);
  font-size: 13px;
  font-family: 'SF Mono', Menlo, monospace;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.15s;
}
.qss-paste-input:focus { border-color: #F7931A; }
.qss-paste-btn {
  position: absolute;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  width: 32px; height: 32px;
  border: none;
  border-radius: 6px;
  background: var(--soft);
  font-size: 14px;
  cursor: pointer;
}
.qss-paste-btn:active { transform: translateY(-50%) scale(0.92); }

.qss-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.qss-act-btn {
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--card);
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.qss-act-btn:active:not(:disabled) { transform: scale(0.97); background: var(--soft); }
.qss-act-btn.primary {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  border-color: transparent;
  box-shadow: 0 2px 8px rgba(247, 147, 26, 0.13);
}
.qss-act-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
