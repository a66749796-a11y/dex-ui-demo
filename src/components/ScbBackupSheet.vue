<!--
  ScbBackupSheet.vue — SCB 通道状态加密备份 UI

  P0 安全红线 ( ): 用户切机/丢机后能恢复 Match 通道状态.

  3 个模式:
    · backup    生成新备份 (用户输密码 → AES-GCM 加密 → 存 localStorage / iCloud / 复制)
    · restore   从备份恢复 (用户粘贴备份 + 输密码 → 解密 → 写入 useChannelStore)
    · view      查看当前备份状态 (有/无 / 多久前 / 在哪存)

  父组件:
    <ScbBackupSheet v-model:open="showScb" :mode="scbMode" @done="onScbDone" />

  注意:
    · 钱包私钥永远不走 SCB (那是钱包模块的事)
    · SCB 只装通道协议状态: channel_id / commitment / revocation / watchtower 注册
    · 备份密码跟钱包主密码独立, 用户必须自己记住
-->
<template>
  <transition name="bl-sheet">
    <div v-if="open" class="bl-sheet-mask" @click.self="onCancel">
      <div class="bl-sheet">
        <!-- header -->
        <div class="bl-sheet-header">
          <div class="bl-sheet-title">
            <span class="bl-sheet-icon">🛡</span>
            <span>{{ headerTitle }}</span>
          </div>
          <button class="bl-sheet-close" @click="onCancel">✕</button>
        </div>

        <!-- ===== 模式: backup (生成新备份) ===== -->
        <div v-if="mode === 'backup' && step === 'input'" class="bl-sheet-body">
          <div class="bl-info-card">
            <div class="bl-info-title">{{ t('scbBackup.why_title') }}</div>
            <p>{{ t('scbBackup.why_p1') }}</p>
            <p>{{ t('scbBackup.why_p2') }}</p>
            <p>{{ t('scbBackup.why_p3') }}</p>
          </div>

          <!-- 密码 -->
          <label class="bl-sheet-label">{{ t('scbBackup.label_passphrase') }}</label>
          <div class="bl-sheet-input-row">
            <input
              v-model="passphrase"
              :type="showPwd ? 'text' : 'password'"
              :placeholder="t('scbBackup.placeholder_passphrase')"
              class="bl-sheet-input"
              autofocus
              autocomplete="new-password"
            />
            <button class="bl-eye" @click="showPwd = !showPwd" type="button">
              {{ showPwd ? '🙈' : '👁' }}
            </button>
          </div>

          <label class="bl-sheet-label">{{ t('scbBackup.label_confirm') }}</label>
          <div class="bl-sheet-input-row">
            <input
              v-model="passphraseConfirm"
              :type="showPwd ? 'text' : 'password'"
              :placeholder="t('scbBackup.placeholder_confirm')"
              class="bl-sheet-input"
              autocomplete="new-password"
            />
          </div>

          <!-- 强度 -->
          <div class="bl-strength" v-if="passphrase.length > 0">
            <div class="bl-strength-bar">
              <div class="bl-strength-fill" :class="strengthClass" :style="{ width: strengthPct + '%' }"></div>
            </div>
            <span class="bl-strength-label" :class="strengthClass">{{ strengthLabel }}</span>
          </div>

          <!-- 错误 -->
          <div v-if="errorMsg" class="bl-sheet-error">{{ errorMsg }}</div>

          <!-- 红线提示 -->
          <div class="bl-warn-card">
            <strong>{{ t('scbBackup.warn_strong') }}</strong>
            <p>{{ t('scbBackup.warn_p1_pre') }}<b>{{ t('scbBackup.warn_p1_strong') }}</b>{{ t('scbBackup.warn_p1_post') }}</p>
            <p>{{ t('scbBackup.warn_p2') }}</p>
            <p>{{ t('scbBackup.warn_p3') }}</p>
          </div>

          <!-- 备份位置选择 -->
          <label class="bl-sheet-label">{{ t('scbBackup.label_storage') }}</label>
          <div class="bl-storage-list">
            <label class="bl-storage" :class="{ checked: selectedStorages.includes('local') }">
              <input type="checkbox" value="local" v-model="selectedStorages" />
              <span class="bl-storage-icon">💾</span>
              <span class="bl-storage-info">
                <strong>{{ t('scbBackup.storage_local_title') }}</strong>
                <small>{{ t('scbBackup.storage_local_desc') }}</small>
              </span>
            </label>
            <label class="bl-storage" :class="{ checked: selectedStorages.includes('clipboard') }">
              <input type="checkbox" value="clipboard" v-model="selectedStorages" />
              <span class="bl-storage-icon">📋</span>
              <span class="bl-storage-info">
                <strong>{{ t('scbBackup.storage_clipboard_title') }}</strong>
                <small>{{ t('scbBackup.storage_clipboard_desc') }}</small>
              </span>
            </label>
            <label class="bl-storage disabled">
              <input type="checkbox" disabled />
              <span class="bl-storage-icon">☁️</span>
              <span class="bl-storage-info">
                <strong>{{ t('scbBackup.storage_icloud_title') }}</strong>
                <small>{{ t('scbBackup.storage_planned') }}</small>
              </span>
            </label>
            <label class="bl-storage disabled">
              <input type="checkbox" disabled />
              <span class="bl-storage-icon">📁</span>
              <span class="bl-storage-info">
                <strong>{{ t('scbBackup.storage_gdrive_title') }}</strong>
                <small>{{ t('scbBackup.storage_planned') }}</small>
              </span>
            </label>
          </div>
        </div>

        <!-- ===== 模式: restore (从备份恢复) ===== -->
        <div v-if="mode === 'restore' && step === 'input'" class="bl-sheet-body">
          <div class="bl-info-card">
            <div class="bl-info-title">{{ t('scbBackup.restore_title') }}</div>
            <p>{{ t('scbBackup.restore_p1') }}</p>
            <p>{{ t('scbBackup.restore_p2') }}</p>
            <p>{{ t('scbBackup.restore_p3') }}</p>
          </div>

          <label class="bl-sheet-label">{{ t('scbBackup.label_blob') }}</label>
          <textarea
            v-model="restoreBlob"
            class="bl-sheet-textarea"
            rows="4"
            :placeholder="t('scbBackup.placeholder_blob')"
            autocomplete="off"
          ></textarea>
          <button class="bl-link" @click="pasteFromClipboard">{{ t('scbBackup.btn_paste') }}</button>

          <label class="bl-sheet-label">{{ t('scbBackup.label_passphrase_short') }}</label>
          <div class="bl-sheet-input-row">
            <input
              v-model="passphrase"
              :type="showPwd ? 'text' : 'password'"
              :placeholder="t('scbBackup.placeholder_passphrase_restore')"
              class="bl-sheet-input"
              autocomplete="current-password"
            />
            <button class="bl-eye" @click="showPwd = !showPwd" type="button">
              {{ showPwd ? '🙈' : '👁' }}
            </button>
          </div>

          <!-- 错误 -->
          <div v-if="errorMsg" class="bl-sheet-error">{{ errorMsg }}</div>

          <!-- 提示 -->
          <details class="bl-sheet-details">
            <summary>{{ t('scbBackup.tips_summary') }}</summary>
            <ul class="bl-tips">
              <li>{{ t('scbBackup.tips_p1') }}</li>
              <li>{{ t('scbBackup.tips_p2') }}</li>
              <li>{{ t('scbBackup.tips_p3_pre') }}<b>{{ t('scbBackup.tips_p3_strong') }}</b></li>
            </ul>
          </details>
        </div>

        <!-- ===== 处理中 ===== -->
        <div v-if="step === 'processing'" class="bl-sheet-body bl-sheet-center">
          <div class="bl-spinner"></div>
          <div class="bl-pending-title">{{ mode === 'backup' ? t('scbBackup.encrypting') : t('scbBackup.decrypting') }}</div>
          <div class="bl-pending-sub">{{ t('scbBackup.processing_sub') }}</div>
        </div>

        <!-- ===== 成功 ===== -->
        <div v-if="step === 'success'" class="bl-sheet-body bl-sheet-center">
          <div class="bl-success-icon">✓</div>
          <div class="bl-success-title">{{ mode === 'backup' ? t('scbBackup.success_backup') : t('scbBackup.success_restore') }}</div>
          <div class="bl-success-sub" v-if="mode === 'backup'">
            {{ t('scbBackup.saved_at', { locs: savedTo.join(' / ') || t('scbBackup.local_label') }) }}
          </div>
          <div class="bl-success-sub" v-if="mode === 'restore' && restoredState">
            {{ t('scbBackup.restored_count', { ch: restoredState.channels.length, as: restoredState.assets.length }) }}
          </div>

          <!-- 备份成功显示 blob 复制按钮 -->
          <div v-if="mode === 'backup' && lastBlob" class="bl-blob-card">
            <div class="bl-blob-label">{{ t('scbBackup.blob_label') }}</div>
            <code class="bl-blob-text">{{ shortBlob }}</code>
            <button class="bl-link" @click="copyBlob">{{ t('scbBackup.btn_copy_full') }}</button>
          </div>
        </div>

        <!-- ===== 错误 ===== -->
        <div v-if="step === 'error'" class="bl-sheet-body bl-sheet-center">
          <div class="bl-error-icon">✕</div>
          <div class="bl-error-title">{{ errorTitle }}</div>
          <div class="bl-error-sub">{{ errorMsg }}</div>
        </div>

        <!-- footer -->
        <div class="bl-sheet-footer">
          <template v-if="step === 'input'">
            <button class="bl-btn-cancel" @click="onCancel">{{ t('scbBackup.btn_cancel') }}</button>
            <button class="bl-btn-primary" :disabled="!canProceed" @click="onSubmit">
              {{ mode === 'backup' ? t('scbBackup.btn_encrypt') : t('scbBackup.btn_decrypt') }}
            </button>
          </template>
          <template v-else-if="step === 'success'">
            <button class="bl-btn-primary full" @click="onDone">{{ t('scbBackup.btn_done') }}</button>
          </template>
          <template v-else-if="step === 'error'">
            <button class="bl-btn-cancel" @click="step = 'input'">{{ t('scbBackup.btn_retry') }}</button>
            <button class="bl-btn-primary" @click="onCancel">{{ t('scbBackup.btn_close') }}</button>
          </template>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useChannelStore } from '../stores/useChannelStore'
import {
  scbEncrypt,
  scbDecrypt,
  ScbError,
  LocalScbStorage,
  ClipboardScbStorage,
  type ScbState,
} from '../utils/scbBackup'
import { useT } from '@/i18n'

const { t } = useT()

const props = defineProps<{
  open: boolean
  mode: 'backup' | 'restore'
}>()
const emit = defineEmits<{
  (e: 'update:open', v: boolean): void
  (e: 'done', payload: { mode: 'backup' | 'restore'; ok: boolean }): void
}>()

const store = useChannelStore()

type Step = 'input' | 'processing' | 'success' | 'error'
const step = ref<Step>('input')
const passphrase = ref('')
const passphraseConfirm = ref('')
const restoreBlob = ref('')
const showPwd = ref(false)
const errorMsg = ref('')
const errorTitle = ref(t('scbBackup.error_default_title'))
const selectedStorages = ref<string[]>(['local', 'clipboard'])
const savedTo = ref<string[]>([])
const lastBlob = ref('')
const restoredState = ref<ScbState | null>(null)

const headerTitle = computed(() => {
  return props.mode === 'backup' ? t('scbBackup.title_backup') : t('scbBackup.title_restore')
})

// ====== 密码强度 ======
const strengthScore = computed(() => {
  const p = passphrase.value
  let s = 0
  if (p.length >= 8) s += 1
  if (p.length >= 12) s += 1
  if (p.length >= 16) s += 1
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s += 1
  if (/\d/.test(p)) s += 1
  if (/[^a-zA-Z0-9]/.test(p)) s += 1
  return s // 0~6
})
const strengthPct = computed(() => Math.min(100, (strengthScore.value / 6) * 100))
const strengthClass = computed(() => {
  if (strengthScore.value <= 1) return 'weak'
  if (strengthScore.value <= 3) return 'mid'
  if (strengthScore.value <= 4) return 'good'
  return 'strong'
})
const strengthLabel = computed(() => {
  const m = {
    weak:   t('scbBackup.strength_weak'),
    mid:    t('scbBackup.strength_mid'),
    good:   t('scbBackup.strength_good'),
    strong: t('scbBackup.strength_strong'),
  }
  return m[strengthClass.value]
})

// 修复 (Bug 312-313): SCB 备份/恢复输入硬上限.
//   - blob: 1MB 已经远超合理范围 (实际加密后 < 4KB).
//   - passphrase: 256 字符防 KDF 卡死.
const SCB_BLOB_MAX = 1 * 1024 * 1024  // 1MB
const PASSPHRASE_MAX = 256

// ====== 校验 ======
const canProceed = computed(() => {
  if (props.mode === 'backup') {
    if (passphrase.value.length < 8 || passphrase.value.length > PASSPHRASE_MAX) return false
    if (passphrase.value !== passphraseConfirm.value) return false
    if (selectedStorages.value.length === 0) return false
    return true
  } else {
    const blob = restoreBlob.value.trim()
    if (!blob) return false
    if (blob.length > SCB_BLOB_MAX) return false  // 修复 (Bug 312)
    if (passphrase.value.length < 1 || passphrase.value.length > PASSPHRASE_MAX) return false
    return true
  }
})

watch(passphrase, () => {
  errorMsg.value = ''
})
watch(passphraseConfirm, () => {
  if (passphraseConfirm.value && passphraseConfirm.value !== passphrase.value) {
    errorMsg.value = t('scbBackup.error_pwd_mismatch')
  } else {
    errorMsg.value = ''
  }
})
watch(restoreBlob, () => {
  errorMsg.value = ''
})

// ====== 重置 ======
watch(() => props.open, (o) => {
  if (o) {
    step.value = 'input'
    passphrase.value = ''
    passphraseConfirm.value = ''
    restoreBlob.value = ''
    showPwd.value = false
    errorMsg.value = ''
    selectedStorages.value = ['local', 'clipboard']
    savedTo.value = []
    lastBlob.value = ''
    restoredState.value = null
  }
})

// ====== 操作 ======
async function onSubmit() {
  if (props.mode === 'backup') {
    await doBackup()
  } else {
    await doRestore()
  }
}

async function doBackup() {
  step.value = 'processing'
  errorMsg.value = ''
  errorTitle.value = t('scbBackup.error_encrypt_title')
  try {
    // 构造 ScbState 快照 (mock 阶段; 真接读 store 完整状态)
    const snapshot: ScbState = {
      schema: 1,
      createdAt: Date.now(),
      channels: store.channels.map((c) => ({
        address: c.address,
        capacitySat: c.capacitySat,
        userBalanceSat: c.userBalanceSat,
        remoteBalanceSat: c.remoteBalanceSat,
      })),
      assets: store.assets.map((a) => ({
        symbol: a.symbol,
        type: a.type,
        amountSat: a.amountSat,
      })),
      userAddress: store.channels[0]?.address ?? 'unknown',
    }

    // 加密
    const blob = await scbEncrypt(snapshot, passphrase.value)
    lastBlob.value = blob

    // 存到选中的位置
    const saved: string[] = []
    if (selectedStorages.value.includes('local')) {
      const s = new LocalScbStorage()
      await s.save(blob)
      saved.push(t('scbBackup.saved_storage_local'))
    }
    if (selectedStorages.value.includes('clipboard')) {
      try {
        const s = new ClipboardScbStorage()
        await s.save(blob)
        saved.push(t('scbBackup.saved_storage_clipboard'))
      } catch (e: any) {
        // 剪贴板失败不致命, 提醒用户手动复制
        errorMsg.value = t('scbBackup.error_clipboard_save')
      }
    }
    savedTo.value = saved

    // 同步 store 状态
    store.security.scbBackedUp = true
    store.security.scbBackupLocation = selectedStorages.value.includes('local') ? 'local' : null

    step.value = 'success'
  } catch (e: any) {
    if (e instanceof ScbError) {
      errorMsg.value = e.message
    } else {
      errorMsg.value = String(e?.message ?? e)
    }
    step.value = 'error'
  }
}

async function doRestore() {
  step.value = 'processing'
  errorMsg.value = ''
  errorTitle.value = t('scbBackup.error_restore_title')
  try {
    const state = await scbDecrypt(restoreBlob.value.trim(), passphrase.value)
    restoredState.value = state

    // 写回 store (mock 阶段; 真接走 useChannelStore.restoreFrom(state))
    // 这里只更新可见字段, 真实通道协议状态恢复在 W6+ Phase D
    if (state.channels.length > 0) {
      store.channels.splice(0, store.channels.length, ...state.channels.map((c) => ({
        address: c.address,
        capacitySat: c.capacitySat,
        userBalanceSat: c.userBalanceSat,
        remoteBalanceSat: c.remoteBalanceSat,
        status: 'active' as const,
        openedAt: state.createdAt,
      })))
    }
    store.security.scbBackedUp = true

    step.value = 'success'
  } catch (e: any) {
    if (e instanceof ScbError) {
      const titleMap: Record<string, string> = {
        'wrong-password': t('scbBackup.error_wrong_pwd'),
        'corrupt':        t('scbBackup.error_corrupt'),
        'bad-input':      t('scbBackup.error_bad_input'),
        'no-crypto':      t('scbBackup.error_no_crypto'),
        'unknown':        t('scbBackup.error_unknown'),
      }
      errorTitle.value = titleMap[e.code] ?? t('scbBackup.error_unknown')
      errorMsg.value = e.message
    } else {
      errorMsg.value = String(e?.message ?? e)
    }
    step.value = 'error'
  }
}

async function copyBlob() {
  if (!lastBlob.value) return
  try {
    await navigator.clipboard.writeText(lastBlob.value)
    errorMsg.value = t('scbBackup.toast_full_copied')
    setTimeout(() => { errorMsg.value = '' }, 2000)
  } catch {
    // ignore
  }
}

async function pasteFromClipboard() {
  // 局部变量重命为 `txt` 以避免遮蔽外层 useT().t 翻译函数
  try {
    const txt = await navigator.clipboard.readText()
    if (!txt) return
    // 修复 (Bug 312): 剪贴板 blob 大小校验, 防 attacker 让用户粘贴 100MB 字符串卡 UI.
    if (txt.length > SCB_BLOB_MAX) {
      errorMsg.value = t('scbBackup.error_clipboard_paste')
      return
    }
    restoreBlob.value = txt
  } catch {
    errorMsg.value = t('scbBackup.error_clipboard_paste')
  }
}

function onCancel() {
  emit('update:open', false)
}

function onDone() {
  emit('done', {
    mode: props.mode,
    ok: step.value === 'success',
  })
  emit('update:open', false)
}

const shortBlob = computed(() => {
  const b = lastBlob.value
  if (!b) return ''
  if (b.length <= 60) return b
  return b.slice(0, 30) + ' ... ' + b.slice(-20)
})
</script>

<style scoped>
.bl-sheet-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex; align-items: flex-end; justify-content: center;
  z-index: 9000;
}
.bl-sheet {
  width: 100%; max-width: 520px;
  background: var(--card, #1c1c21);
  border-top-left-radius: 18px;
  border-top-right-radius: 18px;
  border-top: 1px solid rgba(25, 195, 125, 0.4);
  display: flex; flex-direction: column;
  max-height: 90vh;
}
.bl-sheet-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 14px 18px;
  border-bottom: 1px solid var(--line);
}
.bl-sheet-title {
  display: flex; align-items: center; gap: 8px;
  font-size: 15px; font-weight: 700;
}
.bl-sheet-icon {
  width: 28px; height: 28px;
  display: inline-flex; align-items: center; justify-content: center;
  background: rgba(25, 195, 125, 0.15);
  color: #19C37D;
  border-radius: 50%;
  font-size: 16px;
}
.bl-sheet-close {
  background: none; border: none;
  font-size: 18px; color: var(--sub);
  cursor: pointer; width: 32px; height: 32px;
}
.bl-sheet-body { padding: 18px; overflow-y: auto; flex: 1; }
.bl-sheet-center {
  display: flex; flex-direction: column; align-items: center;
  text-align: center;
  padding-top: 36px;
}

.bl-info-card {
  background: rgba(112, 122, 138, 0.06);
  border: 1px solid rgba(112, 122, 138, 0.25);
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 16px;
}
.bl-info-title {
  font-size: 13px; font-weight: 700;
  color: #29b6f6;
  margin-bottom: 6px;
}
.bl-info-card p {
  font-size: 11px; color: var(--sub);
  line-height: 1.6;
  margin: 0 0 4px;
}

.bl-sheet-label {
  display: block;
  font-size: 11px; color: var(--sub);
  text-transform: uppercase; letter-spacing: 0.5px;
  margin: 14px 0 6px;
}
.bl-sheet-input-row {
  display: flex; align-items: center;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow: hidden;
}
.bl-sheet-input {
  flex: 1; background: transparent; border: none;
  color: var(--text);
  padding: 12px 14px;
  font-size: 14px;
  outline: none;
}
.bl-sheet-textarea {
  width: 100%;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 10px;
  color: var(--text);
  padding: 10px 12px;
  font-size: 11px;
  font-family: 'SF Mono', monospace;
  resize: vertical;
  outline: none;
  word-break: break-all;
  box-sizing: border-box;
}
.bl-sheet-textarea:focus { border-color: #19C37D; }
.bl-eye {
  background: none; border: none;
  font-size: 14px; color: var(--sub);
  cursor: pointer;
  width: 36px; height: 36px;
}

.bl-link {
  display: inline-block;
  margin-top: 6px;
  background: none; border: none;
  color: #29b6f6; font-size: 11px; font-weight: 600;
  cursor: pointer;
}

.bl-strength {
  display: flex; align-items: center; gap: 10px;
  margin-top: 6px;
}
.bl-strength-bar {
  flex: 1; height: 4px;
  background: var(--line);
  border-radius: 2px;
  overflow: hidden;
}
.bl-strength-fill { height: 100%; transition: width 0.2s; }
.bl-strength-fill.weak { background: #F45B73; }
.bl-strength-fill.mid { background: #F7931A; }
.bl-strength-fill.good { background: #19C37D; }
.bl-strength-fill.strong { background: #29b6f6; }
.bl-strength-label {
  font-size: 10px; font-weight: 700;
  min-width: 40px;
  text-align: right;
}
.bl-strength-label.weak { color: #F45B73; }
.bl-strength-label.mid { color: #F7931A; }
.bl-strength-label.good { color: #19C37D; }
.bl-strength-label.strong { color: #29b6f6; }

.bl-sheet-error {
  font-size: 12px; color: #F45B73;
  margin-top: 8px;
  background: rgba(244, 91, 115, 0.06);
  padding: 6px 10px;
  border-left: 3px solid #F45B73;
  border-radius: 4px;
}

.bl-warn-card {
  background: rgba(255, 167, 38, 0.06);
  border: 1px solid rgba(255, 167, 38, 0.3);
  border-radius: 8px;
  padding: 10px 12px;
  margin-top: 12px;
}
.bl-warn-card strong {
  display: block;
  font-size: 12px; color: #F7931A;
  margin-bottom: 4px;
}
.bl-warn-card p {
  font-size: 11px; color: var(--sub);
  line-height: 1.6;
  margin: 0 0 2px;
}

.bl-storage-list {
  display: flex; flex-direction: column;
  gap: 6px;
}
.bl-storage {
  display: flex; align-items: center; gap: 10px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px 12px;
  cursor: pointer;
  transition: all 0.1s;
}
.bl-storage.checked {
  background: rgba(25, 195, 125, 0.06);
  border-color: #19C37D;
}
.bl-storage.disabled {
  opacity: 0.4; cursor: not-allowed;
}
.bl-storage input { margin: 0; }
.bl-storage-icon { font-size: 18px; }
.bl-storage-info {
  flex: 1;
  display: flex; flex-direction: column;
  font-size: 12px;
}
.bl-storage-info strong { color: var(--text); font-weight: 700; }
.bl-storage-info small { color: var(--sub); font-size: 10px; }

.bl-sheet-details {
  margin-top: 14px;
  background: rgba(25, 195, 125, 0.04);
  border: 1px solid rgba(25, 195, 125, 0.15);
  border-radius: 8px;
  padding: 8px 12px;
}
.bl-sheet-details summary {
  font-size: 12px; font-weight: 600;
  color: #19C37D;
  cursor: pointer;
  list-style: none;
}
.bl-sheet-details summary::-webkit-details-marker { display: none; }
.bl-tips {
  list-style: none; padding: 8px 0 4px; margin: 0;
  font-size: 11px; color: var(--sub);
  line-height: 1.7;
}

.bl-spinner {
  width: 36px; height: 36px;
  border: 3px solid var(--line);
  border-top-color: #19C37D;
  border-radius: 50%;
  animation: bl-spin 0.8s linear infinite;
  margin-bottom: 14px;
}
@keyframes bl-spin { to { transform: rotate(360deg); } }
.bl-pending-title {
  font-size: 14px; font-weight: 700;
  margin-bottom: 4px;
}
.bl-pending-sub {
  font-size: 11px; color: var(--sub);
}

.bl-success-icon {
  font-size: 28px;
  width: 56px; height: 56px;
  background: #19C37D;
  color: #000;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  margin-bottom: 14px;
  font-weight: 800;
}
.bl-success-title {
  font-size: 16px; font-weight: 700;
  color: #19C37D;
  margin-bottom: 4px;
}
.bl-success-sub {
  font-size: 12px; color: var(--sub);
  margin-bottom: 14px;
}

.bl-blob-card {
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px 12px;
  width: 100%;
  margin-top: 8px;
}
.bl-blob-label {
  font-size: 11px; color: var(--sub);
  margin-bottom: 6px;
}
.bl-blob-text {
  display: block;
  font-family: 'SF Mono', monospace;
  font-size: 10px;
  color: var(--text);
  word-break: break-all;
  margin-bottom: 6px;
  line-height: 1.4;
}

.bl-error-icon {
  font-size: 24px; font-weight: 800;
  width: 56px; height: 56px;
  background: rgba(244, 91, 115, 0.15);
  color: #F45B73;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  margin-bottom: 14px;
}
.bl-error-title {
  font-size: 16px; font-weight: 700;
  color: #F45B73;
  margin-bottom: 4px;
}
.bl-error-sub {
  font-size: 12px; color: var(--sub);
  max-width: 80%;
  line-height: 1.5;
}

.bl-sheet-footer {
  display: grid; grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 14px 18px;
  border-top: 1px solid var(--line);
}
.bl-btn-cancel,
.bl-btn-primary {
  padding: 12px;
  border-radius: 10px;
  font-size: 13px; font-weight: 700;
  cursor: pointer;
  border: none;
}
.bl-btn-cancel {
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
}
.bl-btn-primary {
  background: #19C37D;
  color: #000;
}
.bl-btn-primary.full { grid-column: 1 / -1; }
.bl-btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }

.bl-sheet-enter-active, .bl-sheet-leave-active { transition: opacity 0.22s; }
.bl-sheet-enter-active .bl-sheet,
.bl-sheet-leave-active .bl-sheet { transition: transform 0.22s; }
.bl-sheet-enter-from, .bl-sheet-leave-to { opacity: 0; }
.bl-sheet-enter-from .bl-sheet,
.bl-sheet-leave-to .bl-sheet { transform: translateY(60px); }
</style>
