<template>
  <div class="scope-import_wallet_v3">
    <header class="topbar">
      <button class="icon-btn" type="button" :aria-label="t('nav.back')" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
      <div class="title">{{ t('wallet.import') }}</div>
      <button class="icon-btn ghost" type="button" :aria-label="t('support.security_note')" @click="openSecurityTip">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.8 9a2.4 2.4 0 0 1 4.6 1.1c0 1.7-1.7 2.1-2.2 3.2"/><path d="M12 17h.01"/></svg>
      </button>
    </header>

    <main class="page">
      <section class="lede">
        <h1>{{ t('importKey.choose_method') }}</h1>
        <p>{{ t('importKey.intro') }}</p>
      </section>

      <!-- P2 简化: 单一智能输入框, 自动识别 助记词 / 私钥 / 观察地址 / wc:// URI.
           不再显示 step-bar / tabs / mnemonic grid / chain selector / keyFile picker.
           老 activeTab / mnemonic grid / pkChain 状态仍然保留, confirmImport 会在
           提交时基于输入内容自动切换到对应分支, 复用已有校验+导入逻辑. -->
      <section class="input-area">
        <div class="input-bar">
          <span class="hint">{{ t('importKey.smart_hint') }}</span>
          <div class="ops">
            <button type="button" @click="pasteFromClipboard">{{ t('common.paste') }}</button>
            <button type="button" @click="scanPrivateKey">{{ t('common.scan') }}</button>
          </div>
        </div>
        <textarea
          v-model="privateKey"
          class="secret-input"
          :placeholder="t('importKey.smart_placeholder')"
          spellcheck="false"
          autocomplete="off"
        ></textarea>
        <div v-if="pkInlineError" class="inline-error">{{ pkInlineError }}</div>
        <div class="field-meta">
          <span>{{ smartInputStats }}</span>
          <button v-if="privateKey" type="button" class="clear" @click="clearSecret">{{ t('common.clear') }}</button>
        </div>
      </section>

      <p class="security-line">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>
        {{ t('importKey.local_encrypt_note') }}
      </p>
    </main>

    <div class="sticky-cta">
      <button class="primary" type="button" :disabled="!canSubmit || isImporting" @click="confirmImport">
        <span v-if="isImporting" class="spin" aria-hidden="true"></span>
        {{ isImporting ? (t('importKey.btn_importing', '导入中...')) : (canSubmit ? t('importKey.btn_continue') : t('importKey.btn_input_first')) }}
      </button>
    </div>

    <!-- P2: 首次打开安全提醒 (localStorage flag 记忆, 不重复弹) -->
    <div v-if="showSecurityModal" class="sec-overlay" @click.self="ackSecurity">
      <div class="sec-sheet" role="alertdialog" aria-modal="true">
        <div class="sec-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M9 12l2 2 4-4"/></svg>
        </div>
        <div class="sec-title">{{ t('importKey.security_modal_title') }}</div>
        <div class="sec-body">{{ t('importKey.security_modal_body') }}</div>
        <button class="sec-btn" type="button" @click="ackSecurity">{{ t('importKey.security_modal_ack') }}</button>
      </div>
    </div>

    <div v-if="showPwModal" class="pw-overlay" @click="showPwModal = false">
      <div class="pw-sheet" @click.stop>
        <div class="drag"></div>
        <div class="pw-title">{{ t('importKey.pw_title') }}</div>
        <div class="pw-sub">{{ t('importKey.pw_sub') }}</div>

        <!-- P1.10: PIN / 密码 toggle ( 6 位 PIN 体验) -->
        <div class="pw-mode-toggle" role="tablist">
          <button type="button" :class="{ on: pwMode === 'pin' }" @click="setPwMode('pin')">{{ t('importKey.pw_mode_pin') }}</button>
          <button type="button" :class="{ on: pwMode === 'password' }" @click="setPwMode('password')">{{ t('importKey.pw_mode_password') }}</button>
        </div>

        <!-- PIN 模式: 6+6 格子, 设置 + 确认 -->
        <template v-if="pwMode === 'pin'">
          <div class="pin-row-label">{{ t('importKey.pw_pin_set') }}</div>
          <div class="pin-grid">
            <input
              v-for="i in 6"
              :key="`pin1-${i}`"
              :value="pwInput[i - 1] ?? ''"
              type="password"
              inputmode="numeric"
              maxlength="1"
              class="pin-cell"
              autocomplete="new-password"
              @input="onPinDigit('input', i - 1, $event)"
              @keydown="onPinKeydown('input', i - 1, $event)"
            />
          </div>
          <div class="pin-row-label">{{ t('importKey.pw_pin_confirm') }}</div>
          <div class="pin-grid">
            <input
              v-for="i in 6"
              :key="`pin2-${i}`"
              :value="pwConfirm[i - 1] ?? ''"
              type="password"
              inputmode="numeric"
              maxlength="1"
              class="pin-cell"
              autocomplete="new-password"
              @input="onPinDigit('confirm', i - 1, $event)"
              @keydown="onPinKeydown('confirm', i - 1, $event)"
            />
          </div>
        </template>

        <!-- 密码模式: 原 textarea -->
        <template v-else>
          <input
            v-model="pwInput"
            type="password"
            class="pw-field"
            :placeholder="t('importKey.pw_placeholder1')"
            autocomplete="new-password"
          />
          <input
            v-model="pwConfirm"
            type="password"
            class="pw-field"
            :placeholder="t('importKey.pw_placeholder2')"
            autocomplete="new-password"
            @keyup.enter="onPwConfirm"
          />
        </template>

        <div v-if="pwError" class="pw-error">{{ pwError }}</div>
        <div class="pw-note">{{ t('importKey.pw_note') }}</div>
        <div class="pw-actions">
          <button class="pw-btn cancel" type="button" @click="showPwModal = false">{{ t('common.cancel') }}</button>
          <button class="pw-btn confirm" type="button" @click="onPwConfirm" :disabled="!canConfirmPw">{{ t('importKey.btn_confirm_import') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, nextTick, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '@/utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { validateMnemonic } from '../wallet/local/walletService'
import { toast } from '../stores/useToastStore'
import { useModal } from '@/composables/useModal'
import { useT } from '@/i18n'
import { useBip39Suggest } from '@/composables/useBip39Suggest'
import { addWatched } from '../services/watchOnlyApi'
import { initWalletConnect, pairWithUri } from '../dapp/walletConnect'
import { getDevicePassword } from '@/wallet/local/devicePassword'

const { t } = useT()





// P1.6 加 'watch' (观察钱包, 仅地址, 无私钥)
// P1.7 加 'walletConnect' (WalletConnect URI 连外部钱包)
type ImportTab = 'privateKey' | 'mnemonic' | 'keyFile' | 'watch' | 'walletConnect'

const router = useRouter()
const walletStore = useWalletStore()
const modal = useModal()

const activeTab = ref<ImportTab>('privateKey')
const privateKey = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
// 2026-05-12 修复用户报"点继续没反应": 加 loading 标志, 按钮显示"导入中..." 让用户看到反馈.
// 同时 disable 按钮防双击 (导入是 PBKDF2 + BIP32 派生, 重入会报"钱包已存在").
const isImporting = ref(false)

// privateKey tab 内 chain 选择器 (BTC/EVM/SOL/TRON).
//   每条链私钥格式不同, 走的 worker 不同, 派生地址也不同.
//   不同于 mnemonic (一份助记词派生全链), 私钥只能绑一条链.
type PkChain = 'btc' | 'evm' | 'sol' | 'tron'
const pkChain = ref<PkChain>('btc')
const showPwModal = ref(false)
const pwInput = ref('')
const pwConfirm = ref('')
const pwError = ref('')
// 新 (P0.4): 私钥/keyFile inline 错误 (替代 toast.error 在输入下方贴近显示)
const pkInlineError = ref('')

// P1.10: PIN / 密码模式 ( 6 位 PIN). 默认 PIN 体验快,
// 高级用户可切"密码"走 textarea 入口 (限制 ≥8 字符).
const pwMode = ref<'pin' | 'password'>('pin')
function setPwMode(m: 'pin' | 'password') {
  pwMode.value = m
  pwInput.value = ''
  pwConfirm.value = ''
  pwError.value = ''
}
// can confirm 看当前模式.
const canConfirmPw = computed<boolean>(() => {
  if (pwMode.value === 'pin') {
    return /^\d{6}$/.test(pwInput.value) && /^\d{6}$/.test(pwConfirm.value)
  }
  return pwInput.value.length >= 6 && pwConfirm.value.length >= 6
})
function onPinDigit(field: 'input' | 'confirm', idx: number, e: Event) {
  const el = e.target as HTMLInputElement
  const v = el.value
  if (!/^\d?$/.test(v)) {
    el.value = ''
    return
  }
  // 用 padEnd 保证 idx 索引可写, 然后 split-set-join.
  const cur = (field === 'input' ? pwInput.value : pwConfirm.value).padEnd(6, ' ').split('')
  cur[idx] = v || ' '
  const next = cur.join('').replace(/ +$/, '')
  if (field === 'input') pwInput.value = next
  else pwConfirm.value = next
  // 跳下一格 (同行未完 → 同行下一格, set 末位 → confirm 首位)
  if (v && idx < 5) {
    nextTick(() => focusPinCell(field, idx + 1))
  } else if (v && idx === 5 && field === 'input') {
    nextTick(() => focusPinCell('confirm', 0))
  }
}
function onPinKeydown(field: 'input' | 'confirm', idx: number, e: KeyboardEvent) {
  // Backspace + 当前格空 → 跳上一格 (跨行也跳)
  if (e.key === 'Backspace') {
    const cur = field === 'input' ? pwInput.value : pwConfirm.value
    if (!cur[idx]) {
      e.preventDefault()
      if (idx > 0) nextTick(() => focusPinCell(field, idx - 1))
      else if (field === 'confirm') nextTick(() => focusPinCell('input', 5))
    }
  }
}
function focusPinCell(field: 'input' | 'confirm', idx: number) {
  const sheet = document.querySelector('.pw-sheet')
  if (!sheet) return
  const grids = sheet.querySelectorAll<HTMLDivElement>('.pin-grid')
  const grid = field === 'input' ? grids[0] : grids[1]
  const inputs = grid?.querySelectorAll<HTMLInputElement>('.pin-cell')
  inputs?.[idx]?.focus()
}

// 新 (P0.1×P0.2): 助记词 grid 状态 + BIP-39 联想.
// mnWords 退隈 24 个位, 但只看前 mnSize 个 (避免 12→24 切换丢字).
const bip39 = useBip39Suggest()
const mnSize = ref<12 | 24>(12)
const mnWords = ref<string[]>(Array(24).fill(''))
const mnFocusIdx = ref<number>(-1)

const mnErrors = computed<boolean[]>(() => {
  return mnWords.value.map((w, i) => {
    if (i >= mnSize.value) return false
    if (!w.trim()) return false
    return !bip39.isValid(w)
  })
})
const mnHasInput = computed(() => mnWords.value.slice(0, mnSize.value).some(w => w.trim()))
const mnFilledCount = computed(() => mnWords.value.slice(0, mnSize.value).filter(w => w.trim()).length)
const mnFilledStats = computed(() => t('importKey.word_count_n_of_m', { n: mnFilledCount.value, m: mnSize.value }))
const mnSummary = computed<{ ok: boolean; error: string }>(() => {
  const filled = mnFilledCount.value
  if (filled === 0) return { ok: false, error: '' }
  if (filled < mnSize.value) {
    return { ok: false, error: t('importKey.err_mn_fill_remaining', { n: mnSize.value - filled }) }
  }
  const invalidCount = mnErrors.value.slice(0, mnSize.value).filter(Boolean).length
  if (invalidCount > 0) {
    return { ok: false, error: t('importKey.err_mn_invalid_words', { n: invalidCount }) }
  }
  return { ok: true, error: '' }
})
const mnSuggestions = computed<string[]>(() => {
  if (mnFocusIdx.value < 0) return []
  const cur = (mnWords.value[mnFocusIdx.value] ?? '').trim()
  if (!cur) return []
  // 已在词典里 且唯一 → 不需要下拉 (跳过干扰)
  const out = bip39.suggest(cur, 6)
  if (out.length === 1 && out[0] === cur.toLowerCase()) return []
  return out
})

// 新 (P0.3): 顶部步骤进度 (3 步: 选方式 → 输入 → 设密码).
const stepIdx = computed<number>(() => {
  if (showPwModal.value) return 2
  // 输入有效 → step 1 亮
  if (activeTab.value === 'mnemonic') return mnSummary.value.ok ? 1 : 0
  return trimmedSecret.value.length > 0 ? 1 : 0
})

// tabs 走 computed 以跟 locale 反应 (label/title/hint/placeholder 走 i18n)
const tabs = computed<Array<{
  key: ImportTab
  label: string
  icon: string
  desc: string
  title: string
  hint: string
  placeholder: string
}>>(() => [
  {
    key: 'privateKey',
    label: t('importKey.method_pk_label'),
    icon: 'PK',
    desc: 'WIF / Hex',
    title: t('importKey.method_pk_title'),
    hint: t('importKey.method_pk_hint'),
    placeholder: t('importKey.method_pk_placeholder'),
  },
  {
    key: 'mnemonic',
    label: t('importKey.method_mn_label'),
    icon: '12',
    desc: '12 / 24 words',
    title: t('importKey.method_mn_title'),
    hint: t('importKey.method_mn_hint'),
    placeholder: t('importKey.method_mn_placeholder'),
  },
  // P1.6: 观察钱包 (仅输地址, 无私钥, 不需密码)
  {
    key: 'watch',
    label: t('importKey.method_watch_label'),
    icon: '··',
    desc: 'Address only',
    title: t('importKey.method_watch_title'),
    hint: t('importKey.method_watch_hint'),
    placeholder: t('importKey.method_watch_placeholder'),
  },
  // P1.7: WalletConnect (粘 wc:// URI)
  {
    key: 'walletConnect',
    label: t('importKey.method_wc_label'),
    icon: 'WC',
    desc: 'wc:// URI',
    title: t('importKey.method_wc_title'),
    hint: t('importKey.method_wc_hint'),
    placeholder: t('importKey.method_wc_placeholder'),
  },
  {
    key: 'keyFile',
    label: t('importKey.method_file_label'),
    icon: '{}',
    desc: 'JSON / Text',
    title: t('importKey.method_file_title'),
    hint: t('importKey.method_file_hint'),
    placeholder: t('importKey.method_file_placeholder'),
  },
])

// 注: loop var 重命为 `x` 以避免遮蔽外层 useT().t
const currentTab = computed(() => tabs.value.find(x => x.key === activeTab.value) ?? tabs.value[0])
const trimmedSecret = computed(() => privateKey.value.trim())

// P2 简化: 智能检测输入类型. 返回 null 表示无法识别 (提交时报 inline error).
type DetectKind = 'mnemonic' | 'privateKey' | 'watch' | 'walletConnect' | 'keyFile'
const detectedKind = computed<DetectKind | null>(() => {
  const v = trimmedSecret.value
  if (!v) return null
  if (/^wc:/i.test(v)) return 'walletConnect'
  // JSON keyFile
  if ((v.startsWith('{') && v.endsWith('}')) || (v.startsWith('[') && v.endsWith(']'))) return 'keyFile'
  // BTC 地址 (watch only)
  if (isValidBTCAddressFormat(v)) return 'watch'
  // 助记词: 12/15/18/21/24 词
  const parts = v.split(/\s+/).filter(Boolean)
  if ([12, 15, 18, 21, 24].includes(parts.length) && parts.every(w => /^[a-z]+$/i.test(w))) return 'mnemonic'
  // 私钥: hex 64 / WIF / base58
  if (isValidPkForChain(v, 'btc') || isValidPkForChain(v, 'evm') || isValidPkForChain(v, 'sol')) return 'privateKey'
  return null
})

const canSubmit = computed<boolean>(() => detectedKind.value !== null)

const smartInputStats = computed<string>(() => {
  const v = trimmedSecret.value
  // 2026-05-16: 输入为空时返回空串, 不再重复 textarea 自带 placeholder (用户反馈页面里上下两行同样文案)
  if (!v) return ''
  const k = detectedKind.value
  if (k === 'mnemonic') return t('importKey.word_count', { n: v.split(/\s+/).filter(Boolean).length })
  if (k === 'privateKey') return t('importKey.char_count', { n: v.length }) + ' · PK'
  if (k === 'watch') return 'BTC address'
  if (k === 'walletConnect') return 'wc:// URI'
  if (k === 'keyFile') return 'KeyFile JSON'
  return t('importKey.char_count', { n: v.length })
})

// P1.6: BTC 地址格式校验 (全主网格式). 不复用 isValidPrivateKeyFormat 避免遮蔽.
function isValidBTCAddressFormat(s: string): boolean {
  const v = s.trim()
  if (!v) return false
  if (/^bc1[qp][\dac-hj-np-z]{38,90}$/.test(v)) return true   // bech32 / taproot mainnet
  if (/^[13][1-9A-HJ-NP-Za-km-z]{25,34}$/.test(v)) return true // P2PKH / P2SH mainnet
  return false
}

const inputStats = computed(() => {
  if (!trimmedSecret.value) return t('importKey.placeholder_default')
  if (activeTab.value === 'mnemonic') {
    const count = trimmedSecret.value.split(/\s+/).filter(Boolean).length
    return t('importKey.word_count', { n: count })
  }
  return t('importKey.char_count', { n: trimmedSecret.value.length })
})

const goBack = () => {
  safeBack(router, 'wallet-import')
}

// P2: 首次打开导入页弹安全提醒, localStorage flag 记忆, 用户点"我已知晓"后不再弹.
const SEC_ACK_KEY = 'dex.import.securityAcked'
const showSecurityModal = ref(false)
function ackSecurity() {
  showSecurityModal.value = false
  try { localStorage.setItem(SEC_ACK_KEY, '1') } catch { /* private mode */ }
}
onMounted(() => {
  try {
    if (!localStorage.getItem(SEC_ACK_KEY)) showSecurityModal.value = true
  } catch {
    showSecurityModal.value = true
  }
})

const openSecurityTip = () => {
  toast.info(t('importKey.toast_help'))
}

const selectTab = (tab: ImportTab) => {
  activeTab.value = tab
}

const scanPrivateKey = async () => {
  const value = await modal.scanQr({
    title: t('importKey.scan_title'),
    description: t('importKey.scan_desc'),
    pastePlaceholder: t('importKey.scan_paste_placeholder'),
  })
  if (value) onQrScanned(value)
}

const onQrScanned = (value: string) => {
  const v = value.trim()
  if (!v) return
  const parts = v.split(/\s+/).filter(Boolean)
  const wordCount = parts.length
  if ([12, 15, 18, 21, 24].includes(wordCount)) {
    // 新 (P0.2): 助记词 grid 模式 — 扫码后填送到 12/24 格, 不走 textarea
    activeTab.value = 'mnemonic'
    mnSize.value = wordCount === 24 ? 24 : 12
    fillMnemonicWords(parts)
  } else {
    activeTab.value = 'privateKey'
    privateKey.value = v
  }
  toast.success(t('importKey.toast_filled_check'))
}

// 新 (P0.2): 助记词 grid 交互 helper.
// 填多词: 从 idx=0 起逐个填到 mnWords[i], 超过 mnSize 部分丢弃.
function fillMnemonicWords(words: string[]) {
  const next = Array(24).fill('')
  for (let i = 0; i < Math.min(words.length, 24); i++) {
    next[i] = words[i].toLowerCase()
  }
  mnWords.value = next
}

function setMnSize(n: 12 | 24) {
  mnSize.value = n
  // 不清 mnWords 里超出部分 (允许用户 12 →24 切换保留已入词)
}

// 接受联想词: 填入当前格, 跳下一格.
function acceptSuggest(word: string) {
  if (mnFocusIdx.value < 0) return
  mnWords.value[mnFocusIdx.value] = word
  // 跳到下一个未填格 (不是原本下一格, 避免跳过已填格)
  const next = findNextEmptyMnIdx(mnFocusIdx.value)
  if (next >= 0) nextTick(() => focusMnInput(next))
}

function findNextEmptyMnIdx(from: number): number {
  for (let i = from + 1; i < mnSize.value; i++) {
    if (!mnWords.value[i]?.trim()) return i
  }
  return -1
}

function focusMnInput(idx: number) {
  const root = document.querySelector('.mn-grid')
  if (!root) return
  const inputs = root.querySelectorAll<HTMLInputElement>('.mn-input')
  inputs[idx]?.focus()
}

function onMnBlur() {
  // 延迟清 focus, 让 mousedown 联想项能被点到
  setTimeout(() => { mnFocusIdx.value = -1 }, 150)
}

function onMnKeydown(idx: number, e: KeyboardEvent) {
  // 空格 或 Tab: 跳下一格
  if (e.key === ' ' || e.key === 'Tab') {
    if (e.key === ' ') e.preventDefault()  // 防输入额外空格
    const cur = (mnWords.value[idx] ?? '').trim()
    if (cur && idx + 1 < mnSize.value) {
      // 当前格有词, 下一格股 focus.
      e.preventDefault()
      nextTick(() => focusMnInput(idx + 1))
    }
  }
  // Backspace 与空输入: 跳上一格
  if (e.key === 'Backspace' && !mnWords.value[idx] && idx > 0) {
    e.preventDefault()
    nextTick(() => focusMnInput(idx - 1))
  }
}

function onMnPaste(idx: number, e: ClipboardEvent) {
  const text = e.clipboardData?.getData('text')?.trim() ?? ''
  if (!text) return
  const parts = text.split(/\s+/).filter(Boolean)
  if (parts.length >= 12 && [12, 15, 18, 21, 24].includes(parts.length)) {
    // 粘一整句助记词 → 填满, 选 12 或 24 size
    e.preventDefault()
    mnSize.value = parts.length === 24 ? 24 : 12
    fillMnemonicWords(parts)
    nextTick(() => focusMnInput(Math.min(parts.length - 1, mnSize.value - 1)))
  } else if (parts.length > 1) {
    // 粘多个词 (不是完整助记词) → 从当前格起依次填入
    e.preventDefault()
    for (let i = 0; i < parts.length && idx + i < mnSize.value; i++) {
      mnWords.value[idx + i] = parts[i].toLowerCase()
    }
    nextTick(() => focusMnInput(Math.min(idx + parts.length, mnSize.value - 1)))
  }
  // 粘单词 → 默认 input 行为
}

function clearMnemonic() {
  mnWords.value = Array(24).fill('')
  mnFocusIdx.value = -1
}

const pasteFromClipboard = async () => {
  try {
    const text = await navigator.clipboard.readText()
    if (!text.trim()) { toast.warn(t('importKey.toast_clipboard_empty')); return }
    privateKey.value = text.trim()
    toast.success(t('importKey.toast_pasted'))
  } catch {
    toast.warn(t('importKey.toast_clipboard_unreadable'))
  }
}

const pickFile = () => { fileInput.value?.click() }

const onFilePicked = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    privateKey.value = await file.text()
    toast.success(t('importKey.toast_file_read', { name: file.name }))
  } catch (e: any) {
    toast.error(t('importKey.toast_file_failed', { err: e?.message ?? e }))
  } finally {
    input.value = ''
  }
}

const clearSecret = () => { privateKey.value = '' }

// : 私钥格式校验 — WIF (Base58, 51/52 char) 或 raw hex (64 char, 可带 0x 前缀)
function isValidPrivateKeyFormat(s: string): boolean {
  const trimmed = s.trim()
  if (!trimmed) return false
  // Hex: 64 chars (可带 0x 前缀)
  const hex = trimmed.startsWith('0x') ? trimmed.slice(2) : trimmed
  if (/^[0-9a-fA-F]{64}$/.test(hex)) return true
  // WIF mainnet uncompressed: 5K.. / 5J.. (51 char)
  if (/^[5][1-9A-HJ-NP-Za-km-z]{50}$/.test(trimmed)) return true
  // WIF mainnet compressed: K.. / L.. (52 char)
  if (/^[KL][1-9A-HJ-NP-Za-km-z]{51}$/.test(trimmed)) return true
  // WIF testnet: 9.. (uncompressed) / c.. (compressed)
  if (/^9[1-9A-HJ-NP-Za-km-z]{50}$/.test(trimmed)) return true
  if (/^c[1-9A-HJ-NP-Za-km-z]{51}$/.test(trimmed)) return true
  return false
}

// per-chain 私钥校验.
//   - btc: 走原 isValidPrivateKeyFormat (WIF or hex)
//   - evm/tron: 64 字符 hex (可带 0x 前缀)
//   - sol: 64-byte base58 secretKey / 32-byte base58 seed / 64-char hex seed
function isValidPkForChain(s: string, chain: PkChain): boolean {
  const v = s.trim()
  if (!v) return false
  if (chain === 'btc') return isValidPrivateKeyFormat(v)
  if (chain === 'evm' || chain === 'tron') {
    const hex = v.startsWith('0x') || v.startsWith('0X') ? v.slice(2) : v
    return /^[0-9a-fA-F]{64}$/.test(hex)
  }
  if (chain === 'sol') {
    // hex 64 char
    const noHex = v.replace(/^0x/i, '')
    if (/^[0-9a-fA-F]{64}$/.test(noHex)) return true
    // base58: 32-byte (~44 char) or 64-byte (~88 char)
    // 简化: 用 base58 字符集 + 长度区间过滤
    if (/^[1-9A-HJ-NP-Za-km-z]{43,90}$/.test(v)) return true
    return false
  }
  return false
}

const confirmImport = async () => {
  pkInlineError.value = ''

  // P2 简化: 单输入框 → 先自动检测类型, 再走原分支.
  const kind = detectedKind.value
  if (!kind) {
    pkInlineError.value = t('importKey.smart_detect_failed')
    return
  }
  if (kind === 'mnemonic') {
    // 拆 mnemonic 字符串填 grid, 走已有 mnSummary 校验
    const parts = trimmedSecret.value.split(/\s+/).filter(Boolean).map(w => w.toLowerCase())
    mnSize.value = parts.length === 24 ? 24 : 12
    fillMnemonicWords(parts)
    activeTab.value = 'mnemonic'
  } else if (kind === 'privateKey') {
    // 自动选 chain: hex 64 → evm 优先 (BTC hex 私钥罕用, evm/tron/sol hex 都 ok;
    // 用户可在导入后在钱包管理切其他 chain). WIF/base58 → BTC/SOL.
    const v = trimmedSecret.value
    if (isValidPkForChain(v, 'btc')) pkChain.value = 'btc'
    else if (isValidPkForChain(v, 'evm')) pkChain.value = 'evm'
    else if (isValidPkForChain(v, 'sol')) pkChain.value = 'sol'
    activeTab.value = 'privateKey'
  } else if (kind === 'watch') {
    activeTab.value = 'watch'
  } else if (kind === 'walletConnect') {
    activeTab.value = 'walletConnect'
  } else if (kind === 'keyFile') {
    activeTab.value = 'keyFile'
  }

  // P1.6: 观察钱包 — 仅地址, 无私钥, 不走密码 modal.
  if (activeTab.value === 'watch') {
    const addr = trimmedSecret.value
    if (!isValidBTCAddressFormat(addr)) {
      pkInlineError.value = t('importKey.err_watch_addr_invalid')
      return
    }
    try {
      addWatched(addr, undefined, 'livenet')
      toast.success(t('importKey.toast_watch_added'))
      router.replace('/wallet/btc')
    } catch (e: any) {
      pkInlineError.value = e?.message ?? String(e)
    }
    return
  }

  // P1.7: WalletConnect — 粘 wc:// URI 后 pair, 不走密码 modal.
  if (activeTab.value === 'walletConnect') {
    const uri = trimmedSecret.value
    if (!/^wc:/i.test(uri)) {
      pkInlineError.value = t('importKey.err_wc_uri_invalid')
      return
    }
    try {
      await initWalletConnect()
      await pairWithUri(uri)
      toast.success(t('importKey.toast_wc_paired'))
      // 跳 dapp 页看连接请求 (现有 dapp/walletconnect 路由)
      router.replace('/dapp')
    } catch (e: any) {
      pkInlineError.value = t('importKey.err_wc_pair_failed', { err: e?.message ?? e })
    }
    return
  }

  let secret = ''
  if (activeTab.value === 'mnemonic') {
    // 新 (P0.2): 助记词从 grid mnWords 拼出, 不走 trimmedSecret
    if (!mnSummary.value.ok) return  // inline error 已在 grid 下显示
    secret = mnWords.value.slice(0, mnSize.value).map(w => w.trim().toLowerCase()).join(' ')
    // 以防万一 BIP-39 词典能过 但 checksum 不对 (例如顺序错): 召 walletService 验证
    if (!(await validateMnemonic(secret))) {
      // checksum 不对 — 用 toast 提醒 (这是词顺序错, 不是某个词不认识)
      toast.error(t('importKey.err_mn_invalid'))
      return
    }
  } else if (activeTab.value === 'privateKey') {
    secret = trimmedSecret.value
    if (!secret) {
      pkInlineError.value = t('importKey.toast_input_required')
      return
    }
    // 按选定 chain 校验私钥格式
    if (!isValidPkForChain(secret, pkChain.value)) {
      pkInlineError.value = t('importKey.err_pk_invalid')
      return
    }
  } else {
    // keyFile tab
    secret = trimmedSecret.value
    if (!secret) {
      pkInlineError.value = t('importKey.toast_input_required')
      return
    }
  }

  // Plan B: 跳过密码 sheet, 静默使用设备密码加密导入 (无密码体验)
  // 2026-05-12 用户反馈"点继续没反应+跳英文页+确认完想跳回钱包管理页":
  //   - 加 isImporting 让按钮显示"导入中..."
  //   - 跳过 /wallet/import/loading + /wallet/security-tips 中间页 (security-tips 缺 i18n key)
  //   - 完成后跳 /wallet/switch (钱包管理页), 用户从这里看到新钱包出现在列表
  //     里 (kind='imported' 落入"私钥钱包" 分组), 点进去再用. 采用通用模式.
  const devicePw = getDevicePassword()
  isImporting.value = true
  try {
    if (activeTab.value === 'privateKey' && pkChain.value !== 'btc') {
      await importPrivateKeyAsNewProfile(secret, devicePw, pkChain.value)
      router.replace('/wallet/switch')
      return
    }
    await walletStore.importWallet(secret, devicePw, 'livenet')
    if (!localStorage.getItem('dex.wallet.name')) {
      walletStore.setWalletName('DEMO Wallet')
    }
    router.replace('/wallet/switch')
  } catch (e: any) {
    pkInlineError.value = t('importKey.toast_import_failed', { err: e?.message ?? e })
    toast.error(t('importKey.toast_import_failed', { err: e?.message ?? e }))
  } finally {
    isImporting.value = false
  }
}

// 保留 onPwConfirm stub 以防模板里还有引用 (已在上面逻辑中 bypass).
const onPwConfirm = async () => {
  showPwModal.value = false
}

/**
 * +B: 把单链私钥导入为独立 imported profile.
 *
 *   - 调对应 chain store 的 createFromPrivateKey → worker 加密落 single-slot blob
 *   - 调 walletProfileStore.addProfile 注册 imported profile (kind='imported',
 *     addresses 只填该链 — 不污染其他链 placeholder)
 *   - 调对应 store.bindCurrentToWalletId 把加密 blob 写到该 chain 的 v2 list
 *
 * 之后切到该 profile 时, walletStore.switchToProfile 会跳过 BTC unlock
 * (BTC v2 list 没该 walletId, hasWalletIdInV2 返 false), 只解锁该 chain worker.
 */
async function importPrivateKeyAsNewProfile(pk: string, password: string, chain: 'evm' | 'sol' | 'tron'): Promise<void> {
  const profileStore = (await import('@/stores/useWalletProfileStore')).useWalletProfileStore()
  let address = ''
  let chainName = ''
  if (chain === 'evm') {
    const { useEvmStore } = await import('@/stores/useEvmStore')
    const evm = useEvmStore() as any
    const meta = await evm.createFromPrivateKey(pk, password)
    address = meta.address
    chainName = 'EVM'
  } else if (chain === 'sol') {
    const { useSolStore } = await import('@/stores/useSolStore')
    const sol = useSolStore() as any
    const meta = await sol.createFromPrivateKey(pk, password)
    address = meta.address
    chainName = 'Solana'
  } else if (chain === 'tron') {
    const { useTronStore } = await import('@/stores/useTronStore')
    const tron = useTronStore() as any
    const meta = await tron.createFromPrivateKey(pk, password)
    address = meta.address
    chainName = 'TRON'
  }
  if (!address) throw new Error('private key import: no address derived')

  // 注册 imported profile (single-chain — addresses 只填该链)
  const addresses: any = {}
  if (chain === 'evm') addresses.eth = address
  else if (chain === 'sol') addresses.sol = address
  else if (chain === 'tron') addresses.tron = address
  const shortAddr = address.length > 10 ? `${address.slice(0, 4)}...${address.slice(-4)}` : address
  const defaultName = `${chainName} ${shortAddr}`
  const profile = profileStore.addProfile({
    name: defaultName,
    kind: 'imported',
    network: 'livenet',
    addresses,
  })
  // bind 该 chain 的加密 blob 到 v2 list (key=profile.id)
  if (chain === 'evm') {
    const { useEvmStore } = await import('@/stores/useEvmStore')
    try { (useEvmStore() as any).bindCurrentToWalletId(profile.id) } catch (e) { console.warn('[import] EVM bind skipped:', e) }
  } else if (chain === 'sol') {
    const { useSolStore } = await import('@/stores/useSolStore')
    try { (useSolStore() as any).bindCurrentToWalletId(profile.id) } catch (e) { console.warn('[import] SOL bind skipped:', e) }
  } else if (chain === 'tron') {
    const { useTronStore } = await import('@/stores/useTronStore')
    try { (useTronStore() as any).bindCurrentToWalletId(profile.id) } catch (e) { console.warn('[import] TRON bind skipped:', e) }
  }
  // setActive (addProfile 内已 setActive, 这里冗余调一次确保 lastUsedAt 更新)
  profileStore.setActiveProfileId(profile.id)
  toast.success(t('importKey.toast_import_ok', { addr: shortAddr }))
}
</script>

<style scoped>
.scope-import_wallet_v3 {
  /* 通用风格: 黑底 + 黄 brand */
  --page-bg: #0F0F0F;
  --surface: #1C1C1E;
  --surface-2: #26262A;
  --ink: #FFFFFF;
  --ink-soft: rgba(255,255,255,0.85);
  --muted: rgba(255,255,255,0.6);
  --muted-2: rgba(255,255,255,0.4);
  --line: rgba(255, 255, 255, 0.08);
  --line-soft: rgba(255,255,255,0.04);
  --fill: #1C1C1E;
  --brand: #FFC700;
  --brand-2: #FFD43A;
  --brand-ink: #000000;
  --red: #FF4D4F;
  min-height: 100vh;
  /* 2026-05-13 修用户报"全白 文字不可见": design-system.css 的 [class^="scope-"]
   * 全局兜底把 scope 元素 bg/color 强行设成 theme bg+text. 默认 dex 主题 --bg=#FAFAFA,
   * 我们这页是 通用风深色独立设计, 必须 !important 覆盖全局兜底. */
  background:
    radial-gradient(120% 40% at 50% -12%, rgba(255, 199, 0, 0.08), transparent 60%),
    var(--page-bg) !important;
  color: var(--ink) !important;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
}
.scope-import_wallet_v3 * { box-sizing: border-box; }
.scope-import_wallet_v3 button,
.scope-import_wallet_v3 input,
.scope-import_wallet_v3 textarea { font: inherit; }

.scope-import_wallet_v3 .topbar {
  position: sticky; top: 0; z-index: 5;
  display: grid; grid-template-columns: 36px 1fr 36px;
  align-items: center; gap: 8px;
  padding: 10px 12px;
  background: rgba(15, 15, 15, 0.85);
  backdrop-filter: saturate(180%) blur(14px);
  -webkit-backdrop-filter: saturate(180%) blur(14px);
  border-bottom: 1px solid var(--line);
}
.scope-import_wallet_v3 .icon-btn {
  width: 36px; height: 36px;
  border: 0; border-radius: 12px;
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--ink);
  background: transparent;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}
.scope-import_wallet_v3 .icon-btn.ghost {
  color: var(--muted);
  background: var(--surface);
}
.scope-import_wallet_v3 .icon-btn:hover { background: var(--surface-2); }
.scope-import_wallet_v3 .icon-btn:active { transform: scale(0.94); }
.scope-import_wallet_v3 .title {
  text-align: center;
  font-size: 16px; font-weight: 700;
  letter-spacing: -0.2px;
  color: var(--ink);
}

.scope-import_wallet_v3 .page {
  width: min(420px, 100%);
  margin: 0 auto;
  padding: 20px 16px 120px;
}

.scope-import_wallet_v3 .lede h1 {
  margin: 0;
  font-size: 24px; line-height: 1.22;
  font-weight: 800; letter-spacing: -0.5px;
  color: var(--ink);
}
.scope-import_wallet_v3 .lede p {
  margin: 8px 0 0;
  color: var(--muted);
  font-size: 13px; line-height: 1.6;
}

.scope-import_wallet_v3 .tabs {
  display: grid; grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  margin-top: 20px;
  padding: 4px;
  border-radius: 14px;
  background: var(--fill);
}
.scope-import_wallet_v3 .tab {
  height: 38px;
  border: 0; border-radius: 10px;
  background: transparent;
  color: var(--muted);
  font-size: 13px; font-weight: 700;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease, transform 0.18s ease;
}
.scope-import_wallet_v3 .tab:hover { color: var(--ink-soft); }
.scope-import_wallet_v3 .tab.on {
  background: var(--brand);
  color: #000;
  box-shadow: 0 6px 14px rgba(255, 199, 0, 0.28);
}

.scope-import_wallet_v3 .input-area { margin-top: 14px; }
/* privateKey tab 内 chain selector (segmented control) */
.scope-import_wallet_v3 .pk-chain-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
  padding: 4px;
  margin: 12px 0 12px;
  border-radius: 12px;
  background: var(--surface);
  border: 1px solid var(--line);
}
.scope-import_wallet_v3 .pk-chain-btn {
  height: 36px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
}
.scope-import_wallet_v3 .pk-chain-btn:hover { color: var(--ink-soft); }
.scope-import_wallet_v3 .pk-chain-btn.on {
  background: var(--brand);
  color: #000;
  box-shadow: 0 4px 12px rgba(255, 199, 0, 0.28);
}
.scope-import_wallet_v3 .input-bar {
  display: flex; align-items: center; justify-content: space-between;
  gap: 10px; margin-bottom: 8px;
  min-height: 28px;
}
.scope-import_wallet_v3 .input-bar .hint {
  color: var(--muted); font-size: 12px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.scope-import_wallet_v3 .input-bar .ops {
  display: flex; gap: 6px; flex: none;
}
.scope-import_wallet_v3 .input-bar .ops button {
  height: 26px; padding: 0 11px;
  border: 0; border-radius: 999px;
  background: var(--fill);
  color: var(--ink);
  font-size: 12px; font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease;
}
.scope-import_wallet_v3 .input-bar .ops button:hover { background: var(--surface-2); }
.scope-import_wallet_v3 .input-bar .ops button:active { opacity: 0.6; }

.scope-import_wallet_v3 .secret-input {
  /* : 无边框, 透明背景, 大量留白让用户聚焦输入. focus 时也无 box-shadow 干扰 */
  width: 100%; min-height: 144px;
  padding: 14px 0;
  border: 0 !important;
  outline: none; resize: vertical;
  background: transparent !important;
  color: var(--ink);
  font-family: "SF Mono", Menlo, Monaco, Consolas, monospace;
  font-size: 14px; line-height: 1.65;
  transition: none;
}
.scope-import_wallet_v3 .secret-input:hover,
.scope-import_wallet_v3 .secret-input:focus {
  border: 0 !important;
  box-shadow: none !important;
  outline: none !important;
}
.scope-import_wallet_v3 .secret-input::placeholder,
.scope-import_wallet_v3 .pw-field::placeholder { color: var(--muted-2); }
.scope-import_wallet_v3 .file-input { display: none; }

.scope-import_wallet_v3 .field-meta {
  display: flex; justify-content: space-between; align-items: center;
  margin-top: 10px;
  color: var(--muted); font-size: 12px;
}
.scope-import_wallet_v3 .clear {
  height: 24px; padding: 0 9px;
  border: 0; border-radius: 999px;
  background: var(--fill);
  color: var(--ink);
  font-size: 11px; font-weight: 600;
  cursor: pointer;
}

.scope-import_wallet_v3 .security-line {
  display: flex; align-items: flex-start; gap: 8px;
  margin: 16px 0 0;
  padding: 12px 13px;
  border-radius: 12px;
  background: rgba(255, 199, 0, 0.08);
  color: var(--brand);
  font-size: 12px; line-height: 1.55;
  box-shadow: inset 0 0 0 1px rgba(255, 199, 0, 0.25);
}
.scope-import_wallet_v3 .security-line svg { flex: none; margin-top: 2px; color: var(--brand); }

.scope-import_wallet_v3 .sticky-cta {
  position: fixed;
  left: 50%; transform: translateX(-50%);
  bottom: 0;
  width: min(420px, 100%);
  padding: 12px 16px max(16px, env(safe-area-inset-bottom));
  background: linear-gradient(180deg, rgba(15, 15, 15, 0), rgba(15, 15, 15, 0.95) 30%, var(--page-bg) 100%);
  z-index: 4;
}
.scope-import_wallet_v3 .primary {
  /* : 圆 pill (r=full) + box-shadow + 16px 字号 */
  width: 100%; height: 52px;
  border: 0; border-radius: 999px;
  color: #000;
  background: var(--brand);
  font-size: 16px; font-weight: 700;
  cursor: pointer;
  box-shadow: 0 6px 20px rgba(247, 147, 26, 0.18);
  transition: transform 0.15s ease, background 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
}
.scope-import_wallet_v3 .primary:hover:not(:disabled) {
  background: var(--brand-2);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.22);
}
.scope-import_wallet_v3 .primary:active:not(:disabled) { transform: scale(0.97); }
.scope-import_wallet_v3 .primary:disabled {
  cursor: not-allowed;
  background: var(--surface);
  color: var(--muted-2);
  box-shadow: none;
  opacity: 0.6;
}
/* 2026-05-12: 导入中 spin 动画, 让用户在 PBKDF2/BIP32 派生 (3-6s) 期间看到反馈 */
.scope-import_wallet_v3 .primary .spin {
  display: inline-block;
  width: 14px; height: 14px;
  margin-right: 8px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  vertical-align: -2px;
  animation: importKeySpin 0.8s linear infinite;
}
@keyframes importKeySpin { to { transform: rotate(360deg); } }

.scope-import_wallet_v3 .pw-overlay {
  position: fixed; inset: 0; z-index: 300;
  display: flex; align-items: flex-end; justify-content: center;
  padding: 0;
  background: rgba(0, 0, 0, 0.6);
}
.scope-import_wallet_v3 .pw-sheet {
  width: min(420px, 100%);
  padding: 8px 18px 18px;
  border-radius: 22px 22px 0 0;
  background: var(--surface);
  box-shadow: 0 -18px 50px rgba(0, 0, 0, 0.5);
}
.scope-import_wallet_v3 .drag {
  width: 36px; height: 4px; margin: 0 auto 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
}
.scope-import_wallet_v3 .pw-title {
  font-size: 17px; font-weight: 800; letter-spacing: -0.2px;
}
.scope-import_wallet_v3 .pw-sub {
  margin-top: 6px;
  color: var(--muted); font-size: 12px; line-height: 1.5;
}
.scope-import_wallet_v3 .pw-field {
  width: 100%; height: 46px;
  margin-top: 10px; padding: 0 14px;
  border: 1px solid var(--line); border-radius: 12px;
  outline: none;
  background: var(--surface-2);
  color: var(--ink);
  font-size: 14px;
}
.scope-import_wallet_v3 .pw-field:focus {
  border-color: var(--brand);
  box-shadow: 0 0 0 3px rgba(255, 199, 0, 0.16);
}
.scope-import_wallet_v3 .pw-error {
  margin-top: 8px;
  color: var(--red); font-size: 12px; font-weight: 700;
}
.scope-import_wallet_v3 .pw-note {
  margin-top: 10px; padding: 9px 11px;
  border-radius: 10px;
  background: rgba(255, 199, 0, 0.08);
  color: var(--brand);
  font-size: 12px; line-height: 1.45;
  box-shadow: inset 0 0 0 1px rgba(255, 199, 0, 0.22);
}
.scope-import_wallet_v3 .pw-actions {
  display: grid; grid-template-columns: 1fr 1.4fr;
  gap: 8px; margin-top: 12px;
}
.scope-import_wallet_v3 .pw-btn {
  height: 44px;
  border: 0; border-radius: 12px;
  font-size: 14px; font-weight: 800;
  cursor: pointer;
}
.scope-import_wallet_v3 .pw-btn.cancel {
  background: var(--surface-2); color: var(--ink);
}
.scope-import_wallet_v3 .pw-btn.confirm {
  color: #000;
  background: var(--brand);
}
.scope-import_wallet_v3 .pw-btn.confirm:hover:not(:disabled) { background: var(--brand-2); }
.scope-import_wallet_v3 .pw-btn:disabled { opacity: 0.45; cursor: not-allowed; }

/* ===== 新 (P0.3): 顶部步骤进度指示器 ===== */
.scope-import_wallet_v3 .step-bar {
  display: flex; align-items: center; justify-content: center;
  gap: 8px; margin-top: 18px;
}
.scope-import_wallet_v3 .step-dot {
  width: 22px; height: 22px;
  border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  font-size: 11px; font-weight: 800;
  background: var(--fill); color: var(--muted-2);
  transition: background 0.18s ease, color 0.18s ease, transform 0.18s ease;
}
.scope-import_wallet_v3 .step-dot.on {
  background: var(--brand); color: #000;
  transform: scale(1.05);
  box-shadow: 0 4px 14px rgba(255, 199, 0, 0.35);
}
.scope-import_wallet_v3 .step-line {
  flex: 0 0 28px; height: 2px;
  background: var(--line); border-radius: 1px;
  transition: background 0.18s ease;
}
.scope-import_wallet_v3 .step-line.on { background: var(--brand); }

/* ===== 新 (P0.2): 助记词 grid 12/24-cell ===== */
.scope-import_wallet_v3 .mn-grid-area { margin-top: 14px; position: relative; }
.scope-import_wallet_v3 .mn-count-toggle {
  display: inline-flex; gap: 4px;
  padding: 3px;
  border-radius: 10px;
  background: var(--fill);
  margin: 8px 0 12px;
}
.scope-import_wallet_v3 .mn-count-toggle button {
  height: 28px; padding: 0 12px;
  border: 0; border-radius: 8px;
  background: transparent;
  color: var(--muted);
  font-size: 12px; font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.scope-import_wallet_v3 .mn-count-toggle button.on {
  background: var(--brand); color: #000;
  box-shadow: 0 4px 12px rgba(255, 199, 0, 0.28);
}
.scope-import_wallet_v3 .mn-grid {
  display: grid; gap: 6px;
}
.scope-import_wallet_v3 .mn-grid-12 { grid-template-columns: repeat(3, 1fr); }
.scope-import_wallet_v3 .mn-grid-24 { grid-template-columns: repeat(4, 1fr); }
.scope-import_wallet_v3 .mn-cell {
  position: relative;
  height: 40px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface);
  display: flex; align-items: center;
  padding: 0 8px 0 22px;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.scope-import_wallet_v3 .mn-cell:hover { border-color: rgba(255,255,255,0.18); }
.scope-import_wallet_v3 .mn-cell.focus {
  border-color: var(--brand);
  background: var(--surface-2);
  box-shadow: 0 0 0 3px rgba(255, 199, 0, 0.12);
}
.scope-import_wallet_v3 .mn-cell.err {
  border-color: var(--red);
  background: rgba(255, 77, 79, 0.08);
}
.scope-import_wallet_v3 .mn-num {
  position: absolute;
  left: 6px; top: 50%; transform: translateY(-50%);
  font-size: 10px; font-weight: 700;
  color: var(--muted-2);
  min-width: 12px; text-align: right;
}
.scope-import_wallet_v3 .mn-input {
  flex: 1; min-width: 0;
  border: 0; outline: 0; background: transparent;
  font-size: 13px; font-weight: 600;
  color: var(--ink);
  font-family: -apple-system, monospace, "SF Mono", monospace;
  letter-spacing: -0.1px;
}
.scope-import_wallet_v3 .mn-input::placeholder { color: var(--muted-2); }

/* ===== 新 (P0.1): BIP-39 词典联想下拉 ===== */
.scope-import_wallet_v3 .mn-sugg {
  display: flex; flex-wrap: wrap; gap: 6px;
  margin-top: 10px;
  padding: 8px;
  border-radius: 10px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: 0 6px 20px rgba(0,0,0,0.4);
}
.scope-import_wallet_v3 .mn-sugg-item {
  height: 28px; padding: 0 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--surface-2);
  color: var(--ink);
  font-size: 12px; font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}
.scope-import_wallet_v3 .mn-sugg-item:hover {
  background: var(--brand);
  border-color: var(--brand);
  color: #000;
}
.scope-import_wallet_v3 .mn-sugg-item:active { transform: scale(0.96); }

/* ===== 新 (P1.10): PIN/密码 toggle + 6 格 PIN ===== */
.scope-import_wallet_v3 .pw-mode-toggle {
  display: flex; gap: 4px;
  padding: 3px;
  border-radius: 10px;
  background: var(--fill);
  margin: 4px 0 14px;
}
.scope-import_wallet_v3 .pw-mode-toggle button {
  flex: 1;
  height: 32px;
  border: 0; border-radius: 8px;
  background: transparent;
  color: var(--muted);
  font-size: 13px; font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.scope-import_wallet_v3 .pw-mode-toggle button.on {
  background: var(--brand); color: #000;
  box-shadow: 0 4px 12px rgba(255, 199, 0, 0.28);
}
.scope-import_wallet_v3 .pin-row-label {
  color: var(--muted);
  font-size: 12px;
  margin: 6px 0 6px;
  font-weight: 600;
}
.scope-import_wallet_v3 .pin-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
  margin-bottom: 6px;
}
.scope-import_wallet_v3 .pin-cell {
  height: 46px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface);
  text-align: center;
  font-size: 18px; font-weight: 800;
  color: var(--ink);
  outline: 0;
  transition: border-color 0.15s ease, background 0.15s ease, transform 0.1s ease;
}
.scope-import_wallet_v3 .pin-cell:focus {
  border-color: var(--brand);
  background: var(--surface-2);
  box-shadow: 0 0 0 3px rgba(255, 199, 0, 0.16);
  transform: scale(1.04);
}

/* ===== 新 (P0.4): inline error 反馈 ===== */
.scope-import_wallet_v3 .inline-error {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 77, 79, 0.1);
  border-left: 3px solid var(--red);
  color: var(--red);
  font-size: 12px; font-weight: 600;
  line-height: 1.4;
  animation: shake 0.36s ease;
}
@keyframes shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-3px); }
  75% { transform: translateX(3px); }
}

/* P2 简化: 首次打开的安全提醒 modal — DEMO 黄 brand + 深底 */
.scope-import_wallet_v3 .sec-overlay {
  position: fixed; inset: 0;
  z-index: 9999;
  display: flex; align-items: center; justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.72);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  animation: sec-fade 0.22s ease;
}
.scope-import_wallet_v3 .sec-sheet {
  width: min(360px, 100%);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 20px;
  padding: 24px 22px 20px;
  text-align: center;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10), 0 0 0 1px rgba(255,199,0,0.10);
  animation: sec-pop 0.26s cubic-bezier(0.2, 0.9, 0.3, 1.2);
}
.scope-import_wallet_v3 .sec-icon {
  width: 56px; height: 56px;
  margin: 0 auto 12px;
  border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--brand);
  background: rgba(255, 199, 0, 0.12);
  border: 1px solid rgba(255, 199, 0, 0.25);
}
.scope-import_wallet_v3 .sec-title {
  font-size: 17px; font-weight: 700;
  color: var(--ink);
  margin-bottom: 8px;
  letter-spacing: -0.2px;
}
.scope-import_wallet_v3 .sec-body {
  font-size: 13px; line-height: 1.55;
  color: var(--muted);
  margin-bottom: 18px;
  text-align: left;
  padding: 12px 14px;
  background: rgba(255, 199, 0, 0.06);
  border: 1px solid rgba(255, 199, 0, 0.18);
  border-radius: 12px;
}
.scope-import_wallet_v3 .sec-btn {
  width: 100%;
  height: 48px;
  border: 0;
  border-radius: 14px;
  background: var(--brand);
  color: var(--brand-ink);
  font-size: 15px; font-weight: 700;
  cursor: pointer;
  transition: transform 0.12s ease, filter 0.12s ease;
}
.scope-import_wallet_v3 .sec-btn:hover { filter: brightness(1.04); }
.scope-import_wallet_v3 .sec-btn:active { transform: scale(0.98); }
@keyframes sec-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes sec-pop {
  from { opacity: 0; transform: translateY(10px) scale(0.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
</style>