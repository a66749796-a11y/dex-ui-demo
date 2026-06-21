<template>
  <div class="scope-wallet-backup">
    <!-- 顶栏 -->
    <header class="wb-top">
      <button class="wb-icon" type="button" :aria-label="t('nav.back')" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
      <h1 class="wb-title">
        {{ t('walletBackup.page_title') }}
        <span v-if="targetWalletName" class="wb-title-wallet">· {{ targetWalletName }}</span>
      </h1>
      <button class="wb-icon" type="button" :aria-label="t('support.security_note')" @click="showHelp">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.8 9a2.4 2.4 0 0 1 4.6 1.1c0 1.7-1.7 2.1-2.2 3.2"/><path d="M12 17h.01"/></svg>
      </button>
    </header>

    <main class="wb-content">
      <!-- 备份状态条 -->
      <section class="wb-status" :class="backupStatus ? 'ok' : 'warn'">
        <div class="wb-status-ico">
          <svg v-if="backupStatus" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><polyline points="9 12 11 14 15 10"/></svg>
          <svg v-else viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>
        </div>
        <div class="wb-status-text">
          <strong v-if="backupStatus">{{ t('walletBackup.status_done') }}</strong>
          <strong v-else>{{ t('walletBackup.status_pending') }}</strong>
          <span v-if="backupStatus">{{ formatTime(backupStatus.at) }} · {{ methodLabel(backupStatus.method) }}</span>
          <span v-else>{{ t('walletBackup.status_warn') }}</span>
        </div>
      </section>

      <!-- 备份方式 List -->
      <ul class="wb-list">
        <li class="wb-row" @click="onPickMnemonic">
          <div class="wb-row-ico brand"><span>📝</span></div>
          <div class="wb-row-info">
            <div class="wb-row-name">
              <span>{{ t('walletBackup.opt_mnemonic') }}</span>
            </div>
            <div class="wb-row-sub">{{ t('walletBackup.opt_mnemonic_desc') }}</div>
          </div>
          <svg class="wb-row-arr" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>
        </li>
        <li class="wb-row" @click="onPickPrivateKey">
          <div class="wb-row-ico"><span>🔑</span></div>
          <div class="wb-row-info">
            <div class="wb-row-name"><span>{{ t('walletBackup.opt_privatekey') }}</span></div>
            <div class="wb-row-sub">{{ t('walletBackup.opt_privatekey_desc') }}</div>
          </div>
          <svg class="wb-row-arr" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>
        </li>
        <li class="wb-row" @click="onPickFile">
          <div class="wb-row-ico"><span>📁</span></div>
          <div class="wb-row-info">
            <div class="wb-row-name"><span>{{ t('walletBackup.opt_file') }}</span></div>
            <div class="wb-row-sub">{{ t('walletBackup.opt_file_desc') }}</div>
          </div>
          <svg class="wb-row-arr" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>
        </li>
        <li class="wb-row" @click="onPickRestore">
          <div class="wb-row-ico"><span>📂</span></div>
          <div class="wb-row-info">
            <div class="wb-row-name"><span>从加密文件恢复</span></div>
            <div class="wb-row-sub">导入 .dexbackup 文件, 不影响现有钱包 (id 已存在则跳过)</div>
          </div>
          <svg class="wb-row-arr" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>
        </li>
      </ul>
      <input ref="restoreFileInput" type="file" accept=".dexbackup,.json,application/json" style="display:none" @change="onRestoreFileChosen" />

      <!-- 安全须知 collapsible -->
      <section class="wb-note">
        <button class="wb-note-head" type="button" @click="noteOpen = !noteOpen">
          <span>{{ t('walletBackup.security_title') }}</span>
          <svg class="wb-chev" :class="{ rot: noteOpen }" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <ul v-if="noteOpen" class="wb-note-list">
          <li>{{ t('walletBackup.security_l1') }}</li>
          <li>{{ t('walletBackup.security_l2') }}</li>
          <li>{{ t('walletBackup.security_l3') }}</li>
          <li>{{ t('walletBackup.security_l4') }}</li>
        </ul>
      </section>
    </main>

    <!-- 底部 CTA -->
    <div class="wb-sticky-cta">
      <button class="wb-primary" type="button" @click="onPickMnemonic">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>
        {{ backupStatus ? t('walletBackup.btn_rebackup') : t('walletBackup.btn_backup_now') }}
      </button>
    </div>

    <!-- ① 安全自检 sheet -->
    <div v-if="securitySheet.open" class="wb-mask" @click="securitySheet.open = false">
      <div class="wb-sheet" @click.stop>
        <div class="wb-handle"></div>
        <h3 class="wb-sheet-title">{{ t('walletBackup.sheet_safety_title') }}</h3>
        <p class="wb-sheet-warn">{{ t('walletBackup.sheet_safety_sub') }}</p>
        <ul class="wb-checks">
          <li v-for="(c, i) in securitySheet.items" :key="i">
            <label class="wb-check">
              <input type="checkbox" v-model="c.checked" />
              <span class="wb-check-box"></span>
              <span>{{ c.text }}</span>
            </label>
          </li>
        </ul>
        <div class="wb-sheet-actions">
          <button class="wb-light" type="button" @click="securitySheet.open = false">{{ t('common.cancel') }}</button>
          <button class="wb-primary-sm" type="button" :disabled="!allChecked" @click="onSecurityPass">{{ t('nav.next') }}</button>
        </div>
      </div>
    </div>

    <!-- ② 密码 sheet -->
    <div v-if="passwordPrompt.open" class="wb-mask" @click="cancelPasswordPrompt">
      <div class="wb-sheet" @click.stop>
        <div class="wb-handle"></div>
        <h3 class="wb-sheet-title">{{ t('walletBackup.sheet_pwd_title') }}</h3>
        <p class="wb-sheet-warn">{{ t('walletBackup.sheet_pwd_sub', { label: passwordTypeLabel }) }}</p>
        <input
          v-model="passwordPrompt.password"
          type="password"
          class="wb-pw-input"
          :placeholder="t('walletBackup.placeholder_pwd')"
          autocomplete="current-password"
          @keyup.enter="confirmPasswordPrompt"
        />
        <div v-if="passwordPrompt.error" class="wb-pw-err">{{ passwordPrompt.error }}</div>
        <div class="wb-sheet-actions">
          <button class="wb-light" type="button" @click="cancelPasswordPrompt">{{ t('common.cancel') }}</button>
          <button
            class="wb-primary-sm"
            type="button"
            :disabled="passwordPrompt.loading || !passwordPrompt.password"
            @click="confirmPasswordPrompt"
          >{{ passwordPrompt.loading ? t('walletBackup.btn_verifying') : t('walletBackup.btn_confirm') }}</button>
        </div>
      </div>
    </div>

    <!-- ③ 助记词显示 sheet -->
    <div v-if="showMnemonic" class="wb-mask" @click="showMnemonic = false">
      <div class="wb-sheet wb-sheet-tall" @click.stop>
        <div class="wb-handle"></div>
        <h3 class="wb-sheet-title">{{ t('walletBackup.sheet_mnem_title') }}</h3>
        <p class="wb-sheet-warn">{{ t('walletBackup.sheet_mnem_warn') }}</p>
        <div class="wb-mnem-wrap" :class="{ blurred: mnemMasked }" @click="mnemMasked = false">
          <div class="wb-mnem-grid">
            <div v-for="(w, i) in mnemonicWords" :key="i" class="wb-mnem-cell">
              <span class="wb-mnem-idx">{{ i + 1 }}</span>
              <span class="wb-mnem-word">{{ w }}</span>
            </div>
          </div>
          <div v-if="mnemMasked" class="wb-mnem-overlay">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            <span>{{ t('walletBackup.mnem_show_hint') }}</span>
          </div>
        </div>
        <div class="wb-sheet-actions">
          <button class="wb-light" type="button" @click="copyMnemonic">{{ t('walletBackup.btn_copy') }}</button>
          <button class="wb-primary-sm" type="button" :disabled="mnemMasked" @click="onProceedToChallenge">{{ t('walletBackup.btn_next') }}</button>
        </div>
      </div>
    </div>

    <!-- ④ 助记词回填确认 sheet -->
    <div v-if="challenge.open" class="wb-mask" @click="challenge.open = false">
      <div class="wb-sheet wb-sheet-tall" @click.stop>
        <div class="wb-handle"></div>
        <h3 class="wb-sheet-title">{{ t('walletBackup.sheet_quiz_title') }}</h3>
        <p class="wb-sheet-warn">{{ t('walletBackup.sheet_quiz_sub') }}</p>
        <div class="wb-quiz">
          <div v-for="q in challenge.questions" :key="q.position" class="wb-quiz-row">
            <div class="wb-quiz-prompt">{{ t('walletBackup.quiz_prompt_prefix') }}<strong>{{ q.position }}</strong>{{ t('walletBackup.quiz_prompt_suffix') }}</div>
            <div class="wb-quiz-options">
              <button
                v-for="cand in q.candidates"
                :key="cand"
                type="button"
                class="wb-quiz-opt"
                :class="{
                  picked: q.picked === cand,
                  ok: q.picked === cand && cand === q.correct,
                  bad: q.picked === cand && cand !== q.correct,
                }"
                @click="q.picked = cand"
              >{{ cand }}</button>
            </div>
          </div>
        </div>
        <div class="wb-sheet-actions">
          <button class="wb-light" type="button" @click="challenge.open = false">{{ t('common.cancel') }}</button>
          <button class="wb-primary-sm" type="button" :disabled="!allCorrect" @click="onChallengePass">{{ t('walletBackup.btn_quiz_done') }}</button>
        </div>
      </div>
    </div>

    <!-- ⑤ 私钥显示 sheet -->
    <div v-if="showPrivateKey" class="wb-mask" @click="showPrivateKey = false">
      <div class="wb-sheet" @click.stop>
        <div class="wb-handle"></div>
        <h3 class="wb-sheet-title">{{ t('walletBackup.sheet_pk_title') }}</h3>
        <p class="wb-sheet-warn">{{ t('walletBackup.sheet_pk_warn') }}</p>
        <div class="wb-pk-box" :class="{ blurred: pkMasked }" @click="pkMasked = false">
          <span v-if="pkMasked" class="wb-pk-mask">{{ t('walletBackup.pk_show_hint') }}</span>
          <span v-else>{{ privateKeyHex }}</span>
        </div>
        <div class="wb-sheet-actions">
          <button class="wb-light" type="button" @click="copyPrivateKey">{{ t('walletBackup.btn_copy') }}</button>
          <button class="wb-primary-sm" type="button" @click="onPrivateKeyDone">{{ t('walletBackup.btn_pk_done') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, reactive, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import {
  consumeJustCreatedMnemonic,
  exportMnemonic,
  exportPrivateKey,
  exportAllEncryptedBlobs,
  importEncryptedBlobs,
} from '../wallet/local/walletService'
import { toast } from '../stores/useToastStore'
import { useT } from '@/i18n'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import {
  getBackupStatus,
  setBackupStatus,
  type BackupMethod as BackupStatusMethod,
  type BackupStatus,
} from '@/utils/walletBackupStatus'

const walletProfileStore = useWalletProfileStore()

const { t } = useT()
const router = useRouter()
const route = useRoute()

// === 已备份状态 (per-wallet, v3 升级) ===
type BackupMethod = BackupStatusMethod

/** 当前备份的 walletId. 优先取 route.query.walletId, 其次 active profile, fallback 'default'. */
const targetWalletId = computed<string>(() => {
  const fromRoute = route.query.walletId
  if (typeof fromRoute === 'string' && fromRoute) return fromRoute
  return walletProfileStore.activeProfileId || 'default'
})

/** 该 wallet 的当前名称 (UI title 显示) */
const targetWalletName = computed<string>(() => {
  const p = walletProfileStore.profiles.find(pp => pp.id === targetWalletId.value)
  return p?.name || ''
})

const backupStatus = ref<BackupStatus | null>(getBackupStatus(targetWalletId.value))

function saveStatus(method: BackupMethod) {
  backupStatus.value = setBackupStatus(targetWalletId.value, method)
}
function methodLabel(m: BackupMethod) {
  return m === 'mnemonic' ? t('walletBackup.label_mnemonic') : m === 'privateKey' ? t('walletBackup.label_privatekey') : t('walletBackup.label_file')
}
function formatTime(ts: number) {
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

// === 顶栏 ===
const goBack = () => { safeBack(router, route.name as string) }
const showHelp = () => { toast.info(t('walletBackup.toast_help')) }

// === 安全须知 collapsible ===
const noteOpen = ref(false)

// === 安全自检 sheet ===
const securitySheet = reactive({
  open: false,
  items: [
    { text: t('walletBackup.check_no_others'), checked: false },
    { text: t('walletBackup.check_no_recording'), checked: false },
    { text: t('walletBackup.check_no_screenshot'), checked: false },
    { text: t('walletBackup.check_clear_risk'), checked: false },
  ],
})
const allChecked = computed(() => securitySheet.items.every(i => i.checked))

function resetSecurityChecks() {
  securitySheet.items.forEach(i => (i.checked = false))
}

// === 密码 sheet ===
const passwordPrompt = ref<{
  open: boolean
  type: BackupMethod
  password: string
  loading: boolean
  error: string
}>({ open: false, type: 'mnemonic', password: '', loading: false, error: '' })

const passwordTypeLabel = computed(() => methodLabel(passwordPrompt.value.type))

// === 助记词 ===
const mnemonicWords = ref<string[]>([])
const showMnemonic = ref(false)
const mnemMasked = ref(true)

// === 助记词回填确认 ===
type Q = { position: number; candidates: string[]; correct: string; picked: string }
const challenge = reactive<{ open: boolean; questions: Q[] }>({ open: false, questions: [] })
const allCorrect = computed(() =>
  challenge.questions.length > 0 && challenge.questions.every(q => q.picked === q.correct),
)

// === 私钥 ===
const privateKeyHex = ref('')
const showPrivateKey = ref(false)
const pkMasked = ref(true)

// === 入口 ===
function onPickMnemonic() {
  resetSecurityChecks()
  securitySheet.open = true
}
// Plan B: 私钥/文件备份 不再弹密码 sheet, 直接用 device password 静默导出 (无密码)
async function onPickPrivateKey() {
  await runExport('privateKey')
}
async function onPickFile() {
  await runExport('file')
}

async function runExport(type: BackupMethod) {
  try {
    const { getDevicePassword } = await import('@/wallet/local/devicePassword')
    const pw = getDevicePassword()
    if (type === 'mnemonic') {
      const m = await exportMnemonic(pw)
      mnemonicWords.value = m.split(/\s+/)
      mnemMasked.value = true
      showMnemonic.value = true
    } else if (type === 'privateKey') {
      const pk = await exportPrivateKey(pw)
      privateKeyHex.value = pk
      pkMasked.value = true
      showPrivateKey.value = true
    } else if (type === 'file') {
      // 校验密码 (失败抛错), 然后导出 v2 list 全集
      await exportMnemonic(pw)
      const payload = exportAllEncryptedBlobs()
      if (!payload.wallets.length) throw new Error(t('walletBackup.err_no_wallet'))
      const json = JSON.stringify(payload, null, 2)
      const file = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(file)
      const a = document.createElement('a')
      a.href = url
      a.download = `dex-wallet-backup-${new Date().toISOString().slice(0, 10)}.dexbackup`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(t('walletBackup.toast_file_saved'))
      saveStatus('file')
    }
  } catch (err: any) {
    toast.error(err?.message ?? t('walletBackup.err_pwd_wrong'))
  }
}

const restoreFileInput = ref<HTMLInputElement | null>(null)

function onPickRestore() {
  restoreFileInput.value?.click()
}

async function onRestoreFileChosen(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  // 立即清空 input value, 允许同一文件再次选择
  input.value = ''
  if (!file) return
  try {
    const text = await file.text()
    const payload = JSON.parse(text)
    const r = importEncryptedBlobs(payload, true)
    if (!r.ok) {
      const map: Record<string, string> = {
        invalid_payload: '文件格式无效',
        unsupported_version: '备份文件版本不支持',
        no_wallets: '文件中没有钱包数据',
      }
      throw new Error(map[r.error || ''] || r.error || '导入失败')
    }
    if (r.imported === 0) {
      toast.info?.(`未导入任何钱包 (跳过 ${r.skipped} 个已存在)`)
    } else {
      toast.success(`已恢复 ${r.imported} 个钱包${r.skipped ? `, 跳过 ${r.skipped} 个已存在` : ''}`)
    }
  } catch (err: any) {
    toast.error('恢复失败: ' + String(err?.message || err))
  }
}

async function onSecurityPass() {
  if (!allChecked.value) return
  securitySheet.open = false
  // 优先用一次性 buffer (创建钱包流程刚跳过来)
  const buffered = await consumeJustCreatedMnemonic()
  if (buffered) {
    mnemonicWords.value = buffered.split(/\s+/)
    mnemMasked.value = true
    showMnemonic.value = true
    return
  }
  // Plan B: 不再弹密码 sheet, 直接静默用 device password 导出
  await runExport('mnemonic')
}

async function confirmPasswordPrompt() {
  if (!passwordPrompt.value.password) {
    passwordPrompt.value.error = t('walletBackup.err_pwd_required')
    return
  }
  passwordPrompt.value.loading = true
  passwordPrompt.value.error = ''
  try {
    const pw = passwordPrompt.value.password
    if (passwordPrompt.value.type === 'mnemonic') {
      const m = await exportMnemonic(pw)
      mnemonicWords.value = m.split(/\s+/)
      mnemMasked.value = true
      showMnemonic.value = true
    } else if (passwordPrompt.value.type === 'privateKey') {
      const pk = await exportPrivateKey(pw)
      privateKeyHex.value = pk
      pkMasked.value = true
      showPrivateKey.value = true
    } else if (passwordPrompt.value.type === 'file') {
      // 校验密码 (失败即抛错). 仅用作"用户身份验证", 不用解出的明文.
      await exportMnemonic(pw)
      // 导出 v2 list 全集 (含所有 sub-wallet 的 encrypted blob, 各自原密码加密).
      // 与 importEncryptedBlobs 对称, 可 round-trip.
      const payload = exportAllEncryptedBlobs()
      if (!payload.wallets.length) throw new Error(t('walletBackup.err_no_wallet'))
      const json = JSON.stringify(payload, null, 2)
      const file = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(file)
      const a = document.createElement('a')
      a.href = url
      a.download = `dex-wallet-backup-${new Date().toISOString().slice(0, 10)}.dexbackup`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(t('walletBackup.toast_file_saved'))
      saveStatus('file')
    }
    passwordPrompt.value.open = false
    passwordPrompt.value.password = ''
  } catch (err: any) {
    passwordPrompt.value.error = err?.message ?? t('walletBackup.err_pwd_wrong')
  } finally {
    passwordPrompt.value.loading = false
  }
}

function cancelPasswordPrompt() {
  passwordPrompt.value.open = false
  passwordPrompt.value.password = ''
  passwordPrompt.value.error = ''
}

async function copyMnemonic() {
  try {
    await navigator.clipboard.writeText(mnemonicWords.value.join(' '))
    scheduleClipboardClear()
    toast.success(t('walletBackup.toast_copied'))
  } catch {
    toast.error(t('walletBackup.toast_copy_failed'))
  }
}

function onProceedToChallenge() {
  const words = mnemonicWords.value
  if (words.length < 4) {
    // 词数太少, 兜底直接标记
    saveStatus('mnemonic')
    showMnemonic.value = false
    toast.success(t('walletBackup.toast_marked_done'))
    return
  }
  const positions = pickRandom(
    Array.from({ length: words.length }, (_, i) => i + 1),
    4,
  )
  challenge.questions = positions.map(pos => {
    const correct = words[pos - 1]
    const distractors = pickRandom(words.filter(w => w !== correct), 3)
    const candidates = shuffle([correct, ...distractors])
    return { position: pos, candidates, correct, picked: '' }
  })
  showMnemonic.value = false
  challenge.open = true
}

function onChallengePass() {
  if (!allCorrect.value) return
  saveStatus('mnemonic')
  challenge.open = false
  toast.success(t('walletBackup.toast_quiz_passed'))
}

async function copyPrivateKey() {
  try {
    await navigator.clipboard.writeText(privateKeyHex.value)
    scheduleClipboardClear()
    toast.success(t('walletBackup.toast_copied'))
  } catch {
    toast.error(t('walletBackup.toast_copy_failed'))
  }
}

function onPrivateKeyDone() {
  saveStatus('privateKey')
  showPrivateKey.value = false
  toast.success(t('walletBackup.toast_marked_done'))
}

// === 安全增强: 30s 自动清剪贴板 + 切后台重新遮罩 ===
const CLIPBOARD_CLEAR_MS = 30_000
let clipboardClearTimer: number | null = null
function scheduleClipboardClear() {
  if (clipboardClearTimer !== null) {
    clearTimeout(clipboardClearTimer)
  }
  clipboardClearTimer = window.setTimeout(async () => {
    try {
      await navigator.clipboard.writeText('')
      toast.info(t('walletBackup.toast_clipboard_cleared'))
    } catch {
      // 浏览器无写入权限时静默
    }
    clipboardClearTimer = null
  }, CLIPBOARD_CLEAR_MS)
}

function onVisibilityChange() {
  if (document.visibilityState === 'hidden') {
    // 切到后台/锁屏: 立刻重新遮罩, 防止偷瞄
    mnemMasked.value = true
    pkMasked.value = true
  }
}

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange)
})
onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
  if (clipboardClearTimer !== null) {
    clearTimeout(clipboardClearTimer)
    clipboardClearTimer = null
  }
})

// === Helpers ===
function pickRandom<T>(arr: T[], n: number): T[] {
  const a = [...arr]
  const out: T[] = []
  while (out.length < n && a.length) {
    const i = Math.floor(Math.random() * a.length)
    out.push(a.splice(i, 1)[0])
  }
  return out.sort((x: any, y: any) => (typeof x === 'number' && typeof y === 'number' ? x - y : 0))
}
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
</script>

<style scoped>
.scope-wallet-backup {
  /* 通用风格: 黑底 + 黄 brand */
  --page-bg: #0F0F0F;
  --surface: #1C1C1E;
  --surface-2: #26262A;
  --ink: #FFFFFF;
  --muted: rgba(255,255,255,0.6);
  --faint: rgba(255,255,255,0.4);
  --line: rgba(255, 255, 255, 0.08);
  --fill: #1C1C1E;
  --brand: #FFC700;
  --brand-2: #FFD43A;
  --brand-ink: #000000;
  --green: #00D58E;
  --red: #FF4D4F;
  --warn-bg: rgba(255, 199, 0, 0.1);
  --warn-ink: #FFC700;
  --ok-bg: rgba(0, 213, 142, 0.1);
  --ok-ink: #00D58E;
  min-height: 100vh;
  padding-bottom: 96px;
  background:
    radial-gradient(120% 40% at 50% -10%, rgba(255, 199, 0, 0.08), transparent 60%),
    var(--page-bg);
  color: var(--ink);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
}
.scope-wallet-backup * { box-sizing: border-box; }
.scope-wallet-backup button,
.scope-wallet-backup input { font: inherit; }

/* 顶栏 */
.wb-top {
  position: sticky; top: 0; z-index: 5;
  display: grid; grid-template-columns: 40px 1fr 40px;
  align-items: center;
  padding: 10px 12px;
  background: rgba(15, 15, 15, 0.85);
  backdrop-filter: saturate(180%) blur(14px);
  -webkit-backdrop-filter: saturate(180%) blur(14px);
  border-bottom: 1px solid var(--line);
}
.wb-icon {
  width: 40px; height: 40px;
  border: 0; border-radius: 12px;
  background: transparent; color: var(--ink);
  display: inline-flex; align-items: center; justify-content: center;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}
.wb-icon:hover { background: var(--surface-2); }
.wb-icon:active { transform: scale(0.94); }
.wb-title {
  margin: 0;
  text-align: center;
  font-size: 16px; font-weight: 700;
  color: var(--ink);
}

/* 内容容器 */
.wb-content {
  width: min(460px, 100%);
  margin: 0 auto;
  padding: 16px 16px 24px;
}

/* 备份状态条 */
.wb-status {
  display: grid;
  grid-template-columns: 36px 1fr;
  gap: 12px;
  align-items: center;
  padding: 14px;
  border-radius: 16px;
  border: 1px solid var(--line);
}
.wb-status.warn {
  background: var(--warn-bg);
  border-color: rgba(255, 199, 0, 0.28);
  color: var(--warn-ink);
}
.wb-status.ok {
  background: var(--ok-bg);
  border-color: rgba(0, 213, 142, 0.28);
  color: var(--ok-ink);
}
.wb-status-ico {
  width: 36px; height: 36px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.08);
  display: inline-flex; align-items: center; justify-content: center;
}
.wb-status-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.wb-status-text strong { font-size: 14px; font-weight: 800; }
.wb-status-text span { font-size: 12px; opacity: 0.78; }

/* 备份方式 List */
.wb-list {
  list-style: none;
  margin: 14px 0 0;
  padding: 0;
  display: grid; gap: 8px;
}
.wb-row {
  display: grid;
  grid-template-columns: 44px 1fr 22px;
  gap: 10px;
  align-items: center;
  padding: 12px 14px 12px 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 16px;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
}
.wb-row:hover {
  background: var(--surface-2);
  border-color: rgba(255, 255, 255, 0.16);
}
.wb-row:active { transform: scale(0.997); }
.wb-row-ico {
  width: 44px; height: 44px;
  border-radius: 14px;
  background: var(--fill);
  display: inline-flex; align-items: center; justify-content: center;
  font-size: 18px;
}
.wb-row-ico.brand {
  background: var(--brand);
  color: #000;
  box-shadow: 0 6px 14px rgba(255, 199, 0, 0.28);
}
.wb-row-info { min-width: 0; }
.wb-row-name {
  display: flex; align-items: center; gap: 6px;
  font-size: 15px; font-weight: 800;
  color: var(--ink);
}
.wb-row-sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--muted);
  line-height: 1.5;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.wb-row-arr { color: var(--muted); justify-self: end; }

.wb-badge {
  font-size: 10px; font-weight: 800;
  padding: 2px 6px;
  border-radius: 5px;
  background: var(--fill);
  color: var(--muted);
  white-space: nowrap;
}
.wb-badge-rec {
  background: rgba(255, 199, 0, 0.18); color: var(--brand);
}

/* 安全须知 collapsible */
.wb-note {
  margin-top: 14px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 16px;
  overflow: hidden;
}
.wb-note-head {
  width: 100%;
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 14px;
  border: 0; background: transparent;
  color: var(--ink);
  font-size: 14px; font-weight: 700;
  cursor: pointer;
}
.wb-note-head:active { background: var(--surface-2); }
.wb-chev {
  color: var(--muted);
  transition: transform 0.2s ease;
}
.wb-chev.rot { transform: rotate(180deg); }
.wb-note-list {
  list-style: none;
  margin: 0;
  padding: 0 14px 14px;
  display: grid; gap: 6px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--muted);
}

/* 底部固定 CTA */
.wb-sticky-cta {
  position: fixed;
  left: 50%; transform: translateX(-50%);
  bottom: 0;
  width: min(460px, 100%);
  padding: 12px 16px max(16px, env(safe-area-inset-bottom));
  background: linear-gradient(180deg, rgba(15, 15, 15, 0), rgba(15, 15, 15, 0.95) 30%, var(--page-bg) 100%);
  z-index: 4;
}
.wb-primary {
  width: 100%; height: 52px;
  border: 0; border-radius: 14px;
  color: #000;
  background: var(--brand);
  font-size: 15px; font-weight: 800;
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  cursor: pointer;
  transition: transform 0.15s ease, background 0.15s ease;
}
.wb-primary:hover { background: var(--brand-2); transform: translateY(-1px); }
.wb-primary:active { transform: translateY(0); }

/* Mask + Sheet */
.wb-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.6);
  z-index: 200;
  display: flex; align-items: flex-end; justify-content: center;
}
:root.is-desktop .wb-mask { position: absolute; }
.wb-sheet {
  width: min(460px, 100%);
  padding: 8px 16px 18px;
  border-radius: 22px 22px 0 0;
  background: var(--surface);
  animation: wb-up 0.22s ease;
  max-height: 90vh;
  overflow-y: auto;
}
.wb-sheet-tall { padding-bottom: 22px; }
@keyframes wb-up { from { transform: translateY(100%); } to { transform: translateY(0); } }
.wb-handle {
  width: 36px; height: 4px;
  background: rgba(255, 255, 255, 0.18);
  border-radius: 2px;
  margin: 6px auto 12px;
}
.wb-sheet-title {
  font-size: 16px; font-weight: 800;
  margin: 0 0 6px;
  text-align: center;
  color: var(--ink);
}
.wb-sheet-warn {
  margin: 0 0 14px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--warn-bg);
  color: var(--warn-ink);
  font-size: 12px;
  line-height: 1.55;
  text-align: center;
}
.wb-sheet-warn strong { color: var(--ink); }
.wb-sheet-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 4px;
}
.wb-light {
  height: 46px;
  border: 0; border-radius: 12px;
  background: var(--surface-2);
  color: var(--ink);
  font-size: 14px; font-weight: 700;
  cursor: pointer;
  transition: transform 0.15s ease, background 0.15s ease;
}
.wb-light:hover { background: rgba(255,255,255,0.12); }
.wb-light:active { transform: scale(0.97); }
.wb-primary-sm {
  height: 46px;
  border: 0; border-radius: 12px;
  color: #000;
  background: var(--brand);
  font-size: 14px; font-weight: 800;
  cursor: pointer;
  transition: transform 0.15s ease, background 0.15s ease;
}
.wb-primary-sm:hover:not(:disabled) { background: var(--brand-2); }
.wb-primary-sm:active { transform: translateY(1px) scale(0.995); }
.wb-primary-sm:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* 安全自检 sheet checks */
.wb-checks {
  list-style: none;
  margin: 0 0 14px;
  padding: 0;
  display: grid; gap: 4px;
}
.wb-check {
  display: grid;
  grid-template-columns: 22px 1fr;
  gap: 10px;
  align-items: center;
  padding: 10px 8px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 13px; line-height: 1.5;
  color: var(--ink);
}
.wb-check:hover { background: var(--surface-2); }
.wb-check input { display: none; }
.wb-check-box {
  width: 18px; height: 18px;
  border: 1.5px solid rgba(255,255,255,0.3);
  border-radius: 5px;
  background: transparent;
  position: relative;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.wb-check input:checked + .wb-check-box {
  background: var(--brand);
  border-color: var(--brand);
}
.wb-check input:checked + .wb-check-box::after {
  content: '';
  position: absolute;
  inset: 3px;
  border-bottom: 2px solid #000;
  border-right: 2px solid #000;
  transform: rotate(40deg) translate(-1px, -1px);
}

/* 密码 sheet */
.wb-pw-input {
  width: 100%; height: 46px;
  padding: 0 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface-2);
  color: var(--ink);
  font-size: 14px; font-weight: 600;
  outline: none;
  margin-bottom: 8px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.wb-pw-input::placeholder { color: var(--faint); }
.wb-pw-input:focus {
  border-color: var(--brand);
  box-shadow: 0 0 0 3px rgba(255, 199, 0, 0.16);
}
.wb-pw-err {
  margin: 0 0 12px;
  font-size: 12px;
  color: var(--red);
}

/* 助记词显示 */
.wb-mnem-wrap {
  position: relative;
  margin-bottom: 14px;
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 10px;
  background: var(--surface);
  user-select: none;
  -webkit-user-select: none;
}
.wb-mnem-wrap.blurred { cursor: pointer; }
.wb-mnem-wrap.blurred .wb-mnem-grid { filter: blur(10px); pointer-events: none; }
.wb-mnem-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  transition: filter 0.18s ease;
}
.wb-mnem-cell {
  display: flex; align-items: baseline; gap: 6px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  font-family: "SF Mono", Menlo, monospace;
}
.wb-mnem-idx {
  min-width: 14px;
  font-size: 10px;
  color: var(--muted);
}
.wb-mnem-word {
  font-size: 13px; font-weight: 700;
  color: var(--ink);
}
.wb-mnem-overlay {
  position: absolute; inset: 0;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 6px;
  color: var(--ink);
  font-size: 12px; font-weight: 700;
  background: rgba(0, 0, 0, 0.4);
  border-radius: 14px;
  pointer-events: none;
}

/* 私钥显示 */
.wb-pk-box {
  position: relative;
  margin-bottom: 14px;
  padding: 14px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--surface-2);
  font-family: "SF Mono", Menlo, monospace;
  font-size: 12px;
  word-break: break-all;
  color: var(--ink);
  user-select: none;
  -webkit-user-select: none;
  min-height: 64px;
  display: flex; align-items: center; justify-content: center;
  text-align: center;
  cursor: pointer;
}
.wb-pk-box:not(.blurred) { user-select: all; -webkit-user-select: all; cursor: text; }
.wb-pk-box.blurred .wb-pk-mask {
  font-size: 12px; font-weight: 700;
  color: var(--ink);
}
.wb-pk-box:not(.blurred) span:not(.wb-pk-mask) { word-break: break-all; line-height: 1.55; }

/* 回填确认 quiz */
.wb-quiz {
  display: grid; gap: 12px;
  margin-bottom: 14px;
}
.wb-quiz-row {
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--fill);
}
.wb-quiz-prompt {
  font-size: 12px;
  color: var(--muted);
  margin-bottom: 8px;
}
.wb-quiz-prompt strong {
  color: var(--ink);
  font-weight: 800;
  margin: 0 2px;
}
.wb-quiz-options {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
}
.wb-quiz-opt {
  height: 36px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface-2);
  color: var(--ink);
  font-size: 13px; font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.wb-quiz-opt:hover { background: rgba(255, 255, 255, 0.08); }
.wb-quiz-opt.picked.ok {
  background: var(--ok-bg);
  border-color: rgba(0, 213, 142, 0.5);
  color: var(--ok-ink);
}
.wb-quiz-opt.picked.bad {
  background: rgba(255, 77, 79, 0.12);
  border-color: rgba(255, 77, 79, 0.5);
  color: var(--red);
}
.wb-quiz-opt.picked:not(.ok):not(.bad) {
  border-color: var(--brand);
  background: rgba(255, 199, 0, 0.1);
}
</style>
