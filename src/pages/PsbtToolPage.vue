<template>
  <div class="page psbt-tool">
    <header class="header">
      <button class="back" @click="goBack" :aria-label="t('nav.back')">←</button>
      <h1>{{ t('psbtTool.page_title') }}</h1>
      <div class="header-spacer"></div>
    </header>

    <div class="hint-card">
      <div class="hint-title">{{ t('psbtTool.hint_title') }}</div>
      <div class="hint-body">
        <div>{{ t('psbtTool.hint_step1') }}</div>
        <div>{{ t('psbtTool.hint_step2') }}</div>
        <div>{{ t('psbtTool.hint_step3') }}</div>
      </div>
    </div>

    <!-- 输入区 -->
    <section class="card">
      <div class="card-title">{{ t('psbtTool.input_card_title') }}</div>
      <textarea
        v-model="psbtInput"
        class="psbt-textarea"
        rows="6"
        placeholder="cHNidP8BAH0CAAAAA..."
        spellcheck="false"
      ></textarea>
      <div class="row gap">
        <input
          ref="fileInput"
          type="file"
          accept=".psbt,.txt,application/octet-stream"
          style="display: none"
          @change="onFile"
        />
        <button class="btn btn-secondary" @click="fileInput?.click()">{{ t('psbtTool.btn_upload') }}</button>
        <button class="btn btn-secondary" @click="onPasteFromClipboard">{{ t('psbtTool.btn_paste') }}</button>
        <button class="btn btn-secondary" @click="onClear" v-if="psbtInput">{{ t('common.clear') }}</button>
        <button class="btn btn-primary" :disabled="!psbtInput || parsing" @click="onParse">
          {{ parsing ? t('psbtTool.btn_parsing') : t('psbtTool.btn_parse') }}
        </button>
      </div>
      <div v-if="parseError" class="err">{{ parseError }}</div>
    </section>

    <!-- 解析结果 -->
    <section class="card" v-if="summary">
      <div class="card-title">{{ t('psbtTool.summary_title') }}</div>
      <div class="meta-grid">
        <div><span class="meta-label">{{ t('psbtTool.summary_in_count') }}</span><span>{{ summary.inputCount }}</span></div>
        <div><span class="meta-label">{{ t('psbtTool.summary_out_count') }}</span><span>{{ summary.outputCount }}</span></div>
        <div><span class="meta-label">{{ t('psbtTool.summary_total_in') }}</span><span>{{ formatSats(summary.totalIn) }}</span></div>
        <div><span class="meta-label">{{ t('psbtTool.summary_total_out') }}</span><span>{{ formatSats(summary.totalOut) }}</span></div>
        <div>
          <span class="meta-label">{{ t('common.fee') }}</span>
          <span :class="{ warn: !summary.fee || summary.fee < 0 }">
            {{ summary.fee != null ? formatSats(summary.fee) : t('psbtTool.summary_fee_unknown') }}
          </span>
        </div>
        <div>
          <span class="meta-label">{{ t('psbtTool.summary_sig_status') }}</span>
          <span :class="summary.allSigned ? 'success' : 'warn'">
            {{ summary.allSigned ? t('psbtTool.summary_all_signed') : t('psbtTool.summary_part_signed', { n: signedCount, total: summary.inputCount }) }}
          </span>
        </div>
      </div>

      <div class="sub-title">{{ t('psbtTool.sub_inputs') }}</div>
      <div class="io-list">
        <div v-for="(inp, i) in summary.inputs" :key="`in-${i}`" class="io-row">
          <div class="io-icon" :class="{ signed: inp.signed }">{{ inp.signed ? '✓' : '○' }}</div>
          <div class="io-content">
            <div class="io-addr">{{ inp.address ?? t('psbtTool.io_addr_nonstd_in') }}</div>
            <div class="io-meta">
              <code>{{ inp.txid.slice(0, 16) }}...:{{ inp.vout }}</code>
              <span v-if="inp.value != null" class="value-tag">{{ formatSats(inp.value) }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="sub-title">{{ t('psbtTool.sub_outputs') }}</div>
      <div class="io-list">
        <div v-for="(out, i) in summary.outputs" :key="`out-${i}`" class="io-row">
          <div class="io-icon">→</div>
          <div class="io-content">
            <div class="io-addr">{{ out.address ?? t('psbtTool.io_addr_nonstd_out') }}</div>
            <div class="io-meta">
              <span class="value-tag">{{ formatSats(out.value) }}</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 动作区 -->
    <section class="card" v-if="summary">
      <div class="card-title">{{ t('common.action') }}</div>
      <div class="row gap col">
        <button
          v-if="!summary.allSigned"
          class="btn btn-primary"
          :disabled="busy || !walletReady"
          @click="onSign"
        >
          {{ busy ? t('psbtTool.btn_signing') : (walletReady ? t('psbtTool.btn_sign_with_wallet') : t('psbtTool.btn_wallet_locked')) }}
        </button>
        <button
          v-if="summary.allSigned"
          class="btn btn-primary"
          :disabled="busy"
          @click="onFinalizeAndBroadcast"
        >
          {{ busy ? t('psbtTool.btn_processing') : t('psbtTool.btn_finalize_broadcast') }}
        </button>
      </div>
      <div v-if="actionError" class="err">{{ actionError }}</div>
    </section>

    <!-- 输出区: 已签 PSBT -->
    <section class="card" v-if="signedPsbt">
      <div class="card-title">{{ t('psbtTool.signed_card_title') }}</div>
      <textarea class="psbt-textarea" rows="4" readonly :value="signedPsbt"></textarea>
      <div class="row gap">
        <button class="btn btn-secondary" @click="copyToClipboard(signedPsbt)">{{ t('common.copy') }}</button>
        <button class="btn btn-secondary" @click="downloadFile(signedPsbt, 'signed.psbt')">{{ t('psbtTool.btn_download') }}</button>
      </div>
      <div class="hint-body">{{ t('psbtTool.signed_hint') }}</div>
    </section>

    <!-- 输出区: 广播结果 -->
    <section class="card" v-if="broadcastTxid">
      <div class="card-title">{{ t('psbtTool.broadcast_card_title') }}</div>
      <div class="txid-row">
        <code>{{ broadcastTxid }}</code>
        <button class="btn btn-link" @click="copyToClipboard(broadcastTxid)">{{ t('common.copy') }}</button>
      </div>
      <a class="explorer-link" :href="explorerUrl" target="_blank" rel="noopener">{{ t('psbtTool.explorer_link') }}</a>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '../stores/useToastStore'
import { haptic } from '../utils/haptic'
import * as wallet from '../wallet/local/walletService'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '../utils/explorerUrl'
import { useSubmitGuard } from '@/composables/useSubmitGuard'
import { useT } from '@/i18n'

const { t } = useT()

const router = useRouter()
const walletStore = useWalletStore()

const psbtInput = ref('')
const fileInput = ref<HTMLInputElement | null>(null)

const parsing = ref(false)
const parseError = ref('')
const summary = ref<wallet.PsbtSummary | null>(null)

const busy = ref(false)
const actionError = ref('')
const signedPsbt = ref('')
const broadcastTxid = ref('')

const guard = useSubmitGuard()

const signedCount = computed(() =>
  summary.value?.inputs.filter(i => i.signed).length ?? 0,
)

const walletReady = computed(() => walletStore.isConnected)

// : 按 walletStore.network 走对应 mempool 子站, testnet PSBT tx 查看不再 404.
const explorerUrl = computed(() =>
  broadcastTxid.value ? txExplorerUrl(broadcastTxid.value, walletStore.network) : '#',
)

function goBack() {
  safeBack(router, 'me')
}

function onClear() {
  psbtInput.value = ''
  summary.value = null
  parseError.value = ''
  signedPsbt.value = ''
  broadcastTxid.value = ''
  actionError.value = ''
}

function formatSats(sats: number): string {
  // 大额用 BTC 显示, 小额用 sat
  if (Math.abs(sats) >= 100_000) {
    return `${(sats / 1e8).toFixed(8).replace(/0+$/, '').replace(/\.$/, '')} BTC`
  }
  return `${sats.toLocaleString()} sat`
}

async function onPasteFromClipboard() {
  try {
    const text = await navigator.clipboard.readText()
    if (text) {
      psbtInput.value = text.trim()
      haptic.tap()
    }
  } catch (e: any) {
    toast.warn(t('psbtTool.toast_clipboard_fail', { e: e?.message ?? e }))
  }
}

async function onFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    // .psbt 二进制文件 = magic bytes "psbt" + 0xff + 内容; 用户可能传 base64 文本或二进制
    const buf = await file.arrayBuffer()
    const bytes = new Uint8Array(buf)
    // 检测是否 binary PSBT (前 5 字节 = 70 73 62 74 ff)
    const isBinary = bytes.length >= 5 && bytes[0] === 0x70 && bytes[1] === 0x73 && bytes[2] === 0x62 && bytes[3] === 0x74 && bytes[4] === 0xff
    if (isBinary) {
      // 转 base64
      let binStr = ''
      for (const b of bytes) binStr += String.fromCharCode(b)
      psbtInput.value = btoa(binStr)
    } else {
      // 当文本读
      psbtInput.value = new TextDecoder().decode(bytes).trim()
    }
    toast.success(t('psbtTool.toast_file_loaded', { name: file.name }))
  } catch (e: any) {
    toast.error(t('psbtTool.toast_file_fail', { e: e?.message ?? e }))
  } finally {
    input.value = ''
  }
}

async function onParse() {
  const b64 = psbtInput.value.trim()
  if (!b64) return
  parsing.value = true
  parseError.value = ''
  summary.value = null
  signedPsbt.value = ''
  broadcastTxid.value = ''
  try {
    summary.value = await wallet.parsePsbt(b64)
    haptic.tap()
  } catch (e: any) {
    parseError.value = t('psbtTool.err_parse_fail', { e: e?.message ?? e })
  } finally {
    parsing.value = false
  }
}

async function onSign() {
  if (!guard.acquire()) return
  busy.value = true
  actionError.value = ''
  try {
    if (!walletStore.isConnected) {
      toast.warn(t('psbtTool.toast_locked'))
      return
    }
    // autoFinalized=false: 离线机器签完后, 在线机器再 finalize
    const signed = await walletStore.signPsbt(psbtInput.value.trim(), { autoFinalized: false })
    signedPsbt.value = signed
    psbtInput.value = signed
    summary.value = await wallet.parsePsbt(signed)
    toast.success(t('psbtTool.toast_sign_ok'))
    haptic.success()
  } catch (e: any) {
    actionError.value = t('psbtTool.err_sign_fail', { e: e?.message ?? e })
    haptic.error()
  } finally {
    busy.value = false
    guard.release()
  }
}

async function onFinalizeAndBroadcast() {
  if (!guard.acquire()) return
  busy.value = true
  actionError.value = ''
  try {
    const { rawHex, txid } = await wallet.finalizeAndExtract(psbtInput.value.trim())
    toast.info(t('psbtTool.toast_broadcasting'))
    const broadcasted = await wallet.broadcastRawHex(rawHex)
    broadcastTxid.value = broadcasted || txid
    toast.success(t('psbtTool.toast_broadcast_ok', { txid: broadcastTxid.value.slice(0, 12) }))
    haptic.success()
  } catch (e: any) {
    actionError.value = t('psbtTool.err_finalize_fail', { e: e?.message ?? e })
    haptic.error()
  } finally {
    busy.value = false
    guard.release()
  }
}

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(t('psbtTool.toast_copied'))
    haptic.tap()
  } catch (e: any) {
    toast.error(t('psbtTool.toast_copy_fail', { e: e?.message ?? e }))
  }
}

function downloadFile(content: string, filename: string) {
  const blob = new Blob([content], { type: 'application/octet-stream' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>

<style scoped>
.page {
  background: var(--page-bg, #ffffff);
  min-height: 100vh;
  padding-bottom: 40px;
}

.header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line, #ececf0);
  position: sticky;
  top: 0;
  background: inherit;
  z-index: 10;
}
.back {
  border: 0;
  background: transparent;
  font-size: 22px;
  cursor: pointer;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.header h1 {
  flex: 1;
  text-align: center;
  font-size: 16px;
  font-weight: 600;
  margin: 0;
}
.header-spacer { width: 36px; }

.hint-card, .card {
  margin: 12px 16px;
  padding: 14px 16px;
  background: var(--surface, #ffffff);
  border-radius: 12px;
  border: 1px solid var(--line, #ececf0);
}
.hint-card {
  background: var(--info-bg, #eff6ff);
  border-color: var(--info-border, #bfdbfe);
}
.hint-title {
  font-weight: 600;
  font-size: 14px;
  color: var(--info-text, #1e40af);
  margin-bottom: 6px;
}
.hint-body {
  font-size: 12.5px;
  color: var(--muted, #64748b);
  line-height: 1.7;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 10px;
  color: var(--ink, #0b0b0e);
}
.sub-title {
  font-size: 12px;
  font-weight: 600;
  margin: 14px 0 8px;
  color: var(--muted, #64748b);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.psbt-textarea {
  width: 100%;
  padding: 10px;
  font-family: ui-monospace, Menlo, monospace;
  font-size: 11px;
  border: 1px solid var(--line, #ececf0);
  border-radius: 8px;
  resize: vertical;
  min-height: 80px;
  background: var(--input-bg, #fafafa);
  color: var(--ink, #0b0b0e);
  word-break: break-all;
  margin-bottom: 10px;
}

.row { display: flex; align-items: center; }
.row.gap { gap: 8px; flex-wrap: wrap; }
.row.col { flex-direction: column; align-items: stretch; }

.btn {
  padding: 9px 16px;
  font-size: 13px;
  font-weight: 500;
  border-radius: 8px;
  border: 0;
  cursor: pointer;
  transition: opacity 0.15s ease;
}
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-primary {
  background: var(--primary, #1a1a2e);
  color: #ffffff;
}
.btn-secondary {
  background: var(--surface-soft, #F5F5F5);
  color: var(--ink, #0b0b0e);
  border: 1px solid var(--line, #ececf0);
}
.btn-link {
  background: transparent;
  color: var(--primary, #1a1a2e);
  padding: 4px 8px;
  font-size: 12px;
}

.err {
  color: var(--danger, #F45B73);
  font-size: 12.5px;
  margin-top: 8px;
  padding: 8px 10px;
  background: var(--danger-bg, #fef2f2);
  border-radius: 6px;
  word-break: break-word;
}

.meta-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 16px;
  font-size: 13px;
}
.meta-grid > div {
  display: flex;
  flex-direction: column;
}
.meta-label {
  font-size: 11px;
  color: var(--muted, #64748b);
  margin-bottom: 2px;
}
.success { color: var(--success, #19C37D); }
.warn { color: var(--warning, #f59e0b); }

.io-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.io-row {
  display: flex;
  gap: 10px;
  padding: 8px 10px;
  background: var(--surface-soft, #FAFAFA);
  border-radius: 6px;
  align-items: flex-start;
}
.io-icon {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--surface, #ffffff);
  border: 1px solid var(--line, #ececf0);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  flex-shrink: 0;
}
.io-icon.signed {
  background: var(--success, #19C37D);
  color: #ffffff;
  border-color: var(--success, #19C37D);
}
.io-content {
  flex: 1;
  min-width: 0;
}
.io-addr {
  font-size: 12px;
  font-family: ui-monospace, Menlo, monospace;
  word-break: break-all;
  color: var(--ink, #0b0b0e);
}
.io-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 11px;
  color: var(--muted, #64748b);
}
.io-meta code {
  font-size: 10.5px;
}
.value-tag {
  background: var(--info-bg, #eff6ff);
  color: var(--info-text, #1e40af);
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
}

.txid-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 0;
}
.txid-row code {
  flex: 1;
  font-size: 11px;
  word-break: break-all;
  background: var(--surface-soft, #FAFAFA);
  padding: 6px 8px;
  border-radius: 4px;
}
.explorer-link {
  display: inline-block;
  margin-top: 8px;
  font-size: 13px;
  color: var(--primary, #1a1a2e);
  text-decoration: none;
}
.explorer-link:hover { text-decoration: underline; }

@media (prefers-color-scheme: dark) {
  .hint-card { background: rgba(112, 122, 138, 0.1); border-color: rgba(112, 122, 138, 0.3); }
  .err { background: rgba(244, 91, 115, 0.1); }
  .value-tag { background: rgba(112, 122, 138, 0.2); }
}
</style>
