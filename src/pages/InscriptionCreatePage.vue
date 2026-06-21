<!--
  InscriptionCreatePage.vue — 通用 Inscription 铸造 (任意 content)

  通用 钱包 / UniSat 钱包 "Free Inscribe" 功能.
  支持 mint 任意内容 (text / image / json / svg / file), 不限 BRC-20.

  调 worker.inscribeContent() (已支持任意 content + content_type).
  交易所 indexer 需提供 /inscriptions/build-content + /inscriptions/finalize-content endpoint.

  路由: /inscription/create

  P0 #1 GAP 完成 — Inscription mint 通用化.
-->
<template>
  <div class="ic-page">
    <header class="ic-top">
      <button class="ic-back" @click="goBack">‹</button>
      <h1 class="ic-title">{{ t('inscribe.title') }}</h1>
      <a class="ic-help" href="https://docs.ordinals.com/inscriptions.html" target="_blank" :title="t('inscribe.help_title')">?</a>
    </header>

    <!-- Indexer 配置警告 -->
    <div v-if="!indexerEnabled" class="ic-warn">
      {{ t('inscribe.warn_no_indexer') }}
    </div>

    <!-- 内容类型 tabs -->
    <div class="ic-mode-tabs">
      <span :class="{ active: mode === 'text' }" @click="mode = 'text'">{{ t('inscribe.tab_text') }}</span>
      <span :class="{ active: mode === 'image' }" @click="mode = 'image'">{{ t('inscribe.tab_image') }}</span>
      <span :class="{ active: mode === 'json' }" @click="mode = 'json'">{ } JSON</span>
      <span :class="{ active: mode === 'file' }" @click="mode = 'file'">{{ t('inscribe.tab_file') }}</span>
    </div>

    <!-- Text 输入 -->
    <div v-if="mode === 'text'" class="ic-card">
      <div class="ic-card-label">{{ t('inscribe.text_label') }}</div>
      <textarea
        v-model="textContent"
        class="ic-textarea"
        :placeholder="t('inscribe.text_placeholder')"
        rows="6"
        maxlength="100000"
      ></textarea>
      <div class="ic-hint">
        {{ t('inscribe.text_hint', { size: contentSize, formula: feeFormula }) }}
      </div>
    </div>

    <!-- JSON 输入 -->
    <div v-if="mode === 'json'" class="ic-card">
      <div class="ic-card-label">{{ t('inscribe.json_label') }}</div>
      <textarea
        v-model="textContent"
        class="ic-textarea mono"
        :placeholder="t('inscribe.json_placeholder')"
        rows="6"
      ></textarea>
      <div v-if="jsonError" class="ic-hint err">⚠ {{ jsonError }}</div>
      <div v-else class="ic-hint">
        {{ t('inscribe.json_hint', { size: contentSize }) }}
      </div>
    </div>

    <!-- 图片上传 -->
    <div v-if="mode === 'image' || mode === 'file'" class="ic-card">
      <div class="ic-card-label">{{ mode === 'image' ? t('inscribe.upload_image_label') : t('inscribe.upload_file_label') }}</div>
      <label class="ic-upload-zone" :class="{ has: !!fileBlob }">
        <input
          type="file"
          :accept="mode === 'image' ? 'image/*' : '*/*'"
          @change="onFileSelect"
          style="display:none"
        />
        <div v-if="!fileBlob" class="ic-upload-empty">
          <div class="ic-upload-icon">{{ mode === 'image' ? '🖼' : '📎' }}</div>
          <div>{{ mode === 'image' ? t('inscribe.upload_pick_image') : t('inscribe.upload_pick_file') }}</div>
          <div class="ic-upload-hint">{{ t('inscribe.upload_hint') }}</div>
        </div>
        <div v-else class="ic-upload-preview">
          <img v-if="mode === 'image' && previewDataUrl" :src="previewDataUrl" class="ic-preview-img" />
          <div v-else class="ic-file-icon">📄</div>
          <div class="ic-file-info">
            <div class="ic-file-name">{{ fileName }}</div>
            <div class="ic-file-meta">{{ contentType }} · {{ contentSize }} bytes</div>
          </div>
          <button class="ic-file-remove" @click.prevent="clearFile">✕</button>
        </div>
      </label>
    </div>

    <!-- 接收地址 (默认本钱包) -->
    <div class="ic-card">
      <div class="ic-card-label">{{ t('wallet.receive_address') }}</div>
      <input
        v-model="recipientAddress"
        type="text"
        class="ic-input mono"
        :placeholder="walletStore.account?.address ?? t('inscribe.addr_placeholder_no_wallet')"
      />
      <div class="ic-hint">{{ t('inscribe.addr_hint') }}</div>
    </div>

    <!-- Fee rate 选择 -->
    <div class="ic-card">
      <div class="ic-card-label">{{ t('inscribe.feerate_label') }}</div>
      <div class="ic-fee-row">
        <button
          v-for="opt in feeOptions"
          :key="opt.label"
          class="ic-fee-pill"
          :class="{ active: feeRate === opt.rate }"
          @click="feeRate = opt.rate">
          <div class="ic-fee-label">{{ opt.label }}</div>
          <div class="ic-fee-rate">{{ opt.rate }} s/vB</div>
        </button>
      </div>
      <input
        v-model.number="feeRate"
        type="text" inputmode="decimal"
        min="1"
        max="500"
        class="ic-input ic-fee-input"
        :placeholder="t('inscribe.feerate_custom_placeholder')"
      />
    </div>

    <!-- 成本估算 -->
    <div class="ic-cost">
      <div class="ic-cost-row">
        <span>{{ t('inscribe.cost_size') }}</span>
        <strong>{{ contentSize }} bytes</strong>
      </div>
      <div class="ic-cost-row">
        <span>commit tx fee</span>
        <strong>~ {{ estCommitFee.toLocaleString() }} sat</strong>
      </div>
      <div class="ic-cost-row">
        <span>{{ t('inscribe.cost_reveal') }}</span>
        <strong>~ {{ estRevealFee.toLocaleString() }} sat</strong>
      </div>
      <div class="ic-cost-row total">
        <span>{{ t('inscribe.cost_total') }}</span>
        <strong>~ {{ estTotal.toLocaleString() }} sat ({{ (estTotal / 1e8).toFixed(8) }} BTC)</strong>
      </div>
    </div>

    <!-- 错误 (统一 ErrorBanner) -->
    <ErrorBanner
      v-if="errorMsg"
      severity="error"
      :title="t('order.mint_failed')"
      :message="errorMsg"
      :retry-label="t('inscribe.retry_label')"
      @retry="onMint"
    />

    <!-- 提交 -->
    <button
      class="ic-submit"
      :disabled="!canMint || minting"
      @click="onMint">
      {{ minting ? mintingStatus : t('inscribe.btn_mint') }}
    </button>

    <!-- 成功 -->
    <div v-if="result" class="ic-success">
      <div class="ic-success-icon">✓</div>
      <div class="ic-success-title">{{ t('inscribe.success_title') }}</div>
      <div class="ic-success-detail">
        <div class="ic-success-row">
          <span>Commit tx</span>
          <a :href="txExplorerUrl(result.commitTxid, walletStore.network)" target="_blank" class="ic-tx-link">
            {{ shortHash(result.commitTxid) }} ↗
          </a>
        </div>
        <div v-if="result.revealTxid" class="ic-success-row">
          <span>Reveal tx</span>
          <a :href="txExplorerUrl(result.revealTxid, walletStore.network)" target="_blank" class="ic-tx-link">
            {{ shortHash(result.revealTxid) }} ↗
          </a>
        </div>
        <div v-if="result.inscriptionId" class="ic-success-row">
          <span>Inscription</span>
          <a class="ic-tx-link" @click.prevent="$router.push(`/inscription/single/${result.inscriptionId}`)">
            {{ shortHash(result.inscriptionId) }} ›
          </a>
        </div>
      </div>
      <div v-if="result.warning" class="ic-warn-msg">⚠ {{ result.warning }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '../stores/useToastStore'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '../utils/explorerUrl'
import { isIndexerEnabled } from '../api/backend'
import ErrorBanner from '@/components/ErrorBanner.vue'
import { useT } from '@/i18n'
import { protectedOutpointSet } from '@/services/satProtection'

const { t } = useT()

const router = useRouter()
const walletStore = useWalletStore()

const indexerEnabled = isIndexerEnabled()

type Mode = 'text' | 'image' | 'json' | 'file'
const mode = ref<Mode>('text')

// 文本/JSON 内容
const textContent = ref('')

// 文件 / 图片
const fileBlob = ref<Blob | null>(null)
const fileName = ref('')
const previewDataUrl = ref('')

const recipientAddress = ref('')
const feeRate = ref(20)

const feeOptions = computed(() => [
  { label: t('inscribe.fee_slow'), rate: 5 },
  { label: t('inscribe.fee_normal'), rate: 20 },
  { label: t('inscribe.fee_fast'), rate: 50 },
  { label: t('inscribe.fee_urgent'), rate: 100 },
])

const minting = ref(false)
const mintingStatus = ref('')
const errorMsg = ref('')
const result = ref<{ commitTxid: string; revealTxid: string; inscriptionId: string; warning?: string } | null>(null)

const contentType = computed(() => {
  switch (mode.value) {
    case 'text': return 'text/plain;charset=utf-8'
    case 'json': return 'application/json'
    case 'image': return fileBlob.value?.type || 'image/png'
    case 'file': return fileBlob.value?.type || 'application/octet-stream'
  }
})

const contentSize = computed(() => {
  if (mode.value === 'text' || mode.value === 'json') {
    return new TextEncoder().encode(textContent.value).length
  }
  return fileBlob.value?.size ?? 0
})

const jsonError = computed(() => {
  if (mode.value !== 'json' || !textContent.value) return ''
  try {
    JSON.parse(textContent.value)
    return ''
  } catch (e: any) {
    return t('inscribe.json_invalid', { msg: e.message ?? '' })
  }
})

const feeFormula = computed(() => t('inscribe.fee_formula', { rate: feeRate.value, total: estTotal.value.toLocaleString() }))

// 估算: commit ~150 vB, reveal ~250 + content (witness 0.25 weight)
const estCommitFee = computed(() => 150 * feeRate.value)
const estRevealFee = computed(() => Math.ceil((250 + contentSize.value * 0.25) * feeRate.value))
const estTotal = computed(() => 546 + estCommitFee.value + estRevealFee.value)

const canMint = computed(() => {
  if (!indexerEnabled) return false
  if (!walletStore.isConnected) return false
  if (mode.value === 'text' || mode.value === 'json') {
    if (!textContent.value.trim()) return false
    if (mode.value === 'json' && jsonError.value) return false
  } else {
    if (!fileBlob.value) return false
  }
  if (feeRate.value < 1) return false
  return true
})

function onFileSelect(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  fileBlob.value = file
  fileName.value = file.name
  if (mode.value === 'image' && file.type.startsWith('image/')) {
    const reader = new FileReader()
    reader.onload = () => { previewDataUrl.value = reader.result as string }
    reader.readAsDataURL(file)
  } else {
    previewDataUrl.value = ''
  }
}

function clearFile() {
  fileBlob.value = null
  fileName.value = ''
  previewDataUrl.value = ''
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer()
  const bytes = new Uint8Array(buf)
  let bin = ''
  for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]!)
  return btoa(bin)
}

function textToBase64(s: string): string {
  return btoa(unescape(encodeURIComponent(s)))
}

async function onMint() {
  if (!canMint.value) return
  errorMsg.value = ''
  result.value = null
  minting.value = true
  try {
    let contentBase64: string
    if (mode.value === 'text' || mode.value === 'json') {
      contentBase64 = textToBase64(textContent.value)
    } else {
      if (!fileBlob.value) throw new Error(t('inscribe.err_no_file'))
      contentBase64 = await blobToBase64(fileBlob.value)
    }

    // 自托管路径 — 不再依赖后端 indexer
    const walletSvc = await import('../wallet/local/walletService')
    // 传入用户级稀有 sat 保护 outpoints
    const excludeOutpoints = Array.from(protectedOutpointSet())
    const r = await walletSvc.inscribeContent({
      contentBase64,
      contentType: contentType.value,
      feeRate: feeRate.value,
      excludeOutpoints,
    })
    result.value = r
    toast.success(t('inscribe.toast_minted', { id: r.inscriptionId.slice(0, 12) }))

    // 写入 pendingTxs
    try {
      const { usePendingTxs } = await import('../composables/usePendingTxs')
      const { addPendingTx } = usePendingTxs()
      addPendingTx({
        txid: r.commitTxid,
        chainId: 'bitcoin',
        type: 'mint',
        ticker: `inscribe ${mode.value}`,
        amount: contentSize.value,
        feeRate: feeRate.value,
        rbfEnabled: true,
        network: walletStore.network, // 
      })
      if (r.revealTxid) {
        addPendingTx({
          txid: r.revealTxid,
          chainId: 'bitcoin',
          type: 'mint',
          ticker: `reveal ${contentType.value}`,
          amount: contentSize.value,
          feeRate: feeRate.value,
          network: walletStore.network, // 
        })
      }
    } catch { /* ignore */ }
  } catch (err: any) {
    errorMsg.value = err.message ?? String(err)
    toast.error(t('inscribe.toast_failed', { msg: errorMsg.value.slice(0, 100) }))
  } finally {
    minting.value = false
    mintingStatus.value = ''
  }
}

function shortHash(h: string): string {
  if (!h) return ''
  if (h.length <= 16) return h
  return h.slice(0, 8) + '…' + h.slice(-6)
}

function goBack() {
  safeBack(router, 'inscription-create')
}
</script>

<style scoped>
.ic-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.ic-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.ic-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.ic-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.ic-help {
  width: 28px; height: 28px;
  border-radius: 50%;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  color: var(--sub);
  text-align: center; line-height: 28px;
  font-size: 14px;
  text-decoration: none;
}

.ic-warn {
  background: rgba(244, 91, 115, 0.08);
  border: 1px solid rgba(244, 91, 115, 0.4);
  color: #F45B73;
  padding: 10px 12px;
  border-radius: 8px;
  margin-bottom: 14px;
  font-size: 12px;
}

.ic-mode-tabs {
  display: flex; gap: 8px;
  margin-bottom: 14px;
  overflow-x: auto;
}
.ic-mode-tabs span {
  font-size: 12px; font-weight: 600;
  padding: 8px 14px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  color: var(--sub);
}
.ic-mode-tabs span.active {
  background: var(--orange, #F7931A);
  border-color: transparent;
  color: #fff;
}

.ic-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 12px;
}
.ic-card-label {
  font-size: 12px;
  color: var(--sub, #888);
  margin-bottom: 8px;
  font-weight: 500;
}

.ic-input {
  width: 100%;
  padding: 11px 14px;
  border: 1px solid var(--line, #333);
  border-radius: 8px;
  background: var(--bg, #0d0d0f);
  color: var(--text);
  font-size: 14px;
  box-sizing: border-box;
  outline: none;
}
.ic-input:focus { border-color: var(--orange, #f7931a); }
.mono { font-family: 'SF Mono', 'Fira Code', monospace; }

.ic-textarea {
  width: 100%;
  padding: 11px 14px;
  border: 1px solid var(--line, #333);
  border-radius: 8px;
  background: var(--bg, #0d0d0f);
  color: var(--text);
  font-size: 13px;
  resize: vertical;
  font-family: 'SF Mono', monospace;
  outline: none;
  box-sizing: border-box;
}
.ic-textarea:focus { border-color: var(--orange); }
.ic-textarea.mono { font-family: 'SF Mono', monospace; }

.ic-hint {
  font-size: 11px;
  color: var(--sub);
  margin-top: 6px;
}
.ic-hint.err { color: #F45B73; }

.ic-upload-zone {
  display: block;
  border: 2px dashed var(--line);
  border-radius: 10px;
  padding: 24px 16px;
  text-align: center;
  cursor: pointer;
  background: var(--bg);
  transition: border-color 0.2s;
}
.ic-upload-zone:hover { border-color: var(--orange); }
.ic-upload-zone.has {
  border-style: solid;
  text-align: left;
  padding: 12px;
}
.ic-upload-empty {
  color: var(--sub);
  font-size: 13px;
}
.ic-upload-icon { font-size: 40px; margin-bottom: 8px; }
.ic-upload-hint {
  font-size: 11px;
  color: var(--muted);
  margin-top: 6px;
}
.ic-upload-preview {
  display: flex; align-items: center; gap: 12px;
}
.ic-preview-img {
  width: 64px; height: 64px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
}
.ic-file-icon {
  font-size: 28px;
  width: 64px; height: 64px;
  background: var(--card);
  border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.ic-file-info { flex: 1; min-width: 0; }
.ic-file-name {
  font-size: 13px; font-weight: 600;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.ic-file-meta {
  font-size: 11px; color: var(--sub);
  margin-top: 2px;
  font-family: monospace;
}
.ic-file-remove {
  background: none; border: none;
  color: var(--sub);
  font-size: 18px;
  cursor: pointer;
  width: 28px; height: 28px;
}

.ic-fee-row {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;
  margin-bottom: 8px;
}
.ic-fee-pill {
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px 4px;
  cursor: pointer;
  text-align: center;
  color: var(--text);
}
.ic-fee-pill.active {
  background: rgba(247, 147, 26, 0.15);
  border-color: var(--orange);
}
.ic-fee-label { font-size: 12px; font-weight: 600; }
.ic-fee-rate { font-size: 10px; color: var(--sub); margin-top: 2px; }
.ic-fee-input { font-size: 13px; }

.ic-cost {
  background: rgba(247, 147, 26, 0.04);
  border: 1px dashed rgba(247, 147, 26, 0.3);
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 12px;
}
.ic-cost-row {
  display: flex; justify-content: space-between;
  font-size: 12px;
  padding: 4px 0;
}
.ic-cost-row.total {
  border-top: 1px solid var(--line);
  padding-top: 8px; margin-top: 4px;
  font-size: 13px;
}
.ic-cost-row span:first-child { color: var(--sub); }

.ic-error {
  font-size: 12px;
  color: #F45B73;
  background: rgba(244, 91, 115, 0.08);
  padding: 10px 12px;
  border-radius: 8px;
  margin-bottom: 12px;
}

.ic-submit {
  width: 100%;
  padding: 16px;
  background: var(--orange, #F7931A);
  color: #fff;
  border: none;
  border-radius: 12px;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
}
.ic-submit:disabled { opacity: 0.4; cursor: not-allowed; }

.ic-success {
  margin-top: 16px;
  padding: 16px;
  background: rgba(25, 195, 125, 0.08);
  border: 1px solid rgba(25, 195, 125, 0.3);
  border-radius: 12px;
}
.ic-success-icon {
  font-size: 32px; color: #19C37D;
  text-align: center;
}
.ic-success-title {
  font-weight: 700; margin: 6px 0;
  text-align: center;
}
.ic-success-detail {
  margin-top: 12px;
  display: flex; flex-direction: column; gap: 6px;
}
.ic-success-row {
  display: flex; justify-content: space-between;
  font-size: 12px;
  padding: 4px 0;
}
.ic-tx-link {
  color: var(--orange);
  font-family: monospace;
  text-decoration: none;
  cursor: pointer;
}
.ic-warn-msg {
  margin-top: 8px;
  font-size: 11px;
  color: #F7931A;
}
</style>
