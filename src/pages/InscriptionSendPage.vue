<!--
  InscriptionSendPage.vue — Inscription 转账 (单 / 批量)

  补 P0 缺口: 此前 sendInscription 仅在 wallet 内部存在, 无 UI 入口.

  能力:
    - 单个铭文转账 (?id=xxx)
    - 批量铭文转账 (?ids=xxx,yyy,zzz) 同地址
    - 自动从 ord API 拉每个 inscription 的 sat 信息 (output value)
    - utxo coinselect 防止误烧 (复用 worker 的 fetchUtxosClassified)
    - 显示进度 + 成功/失败列表

  路由: /inscription/send?ids=...
-->
<template>
  <div class="is-page">
    <header class="is-top">
      <button class="is-back" @click="goBack">‹</button>
      <h1 class="is-title">{{ insIds.length === 1 ? t('inscSend.title_single') : t('inscSend.title_batch', { n: insIds.length }) }}</h1>
      <span class="is-tag">{{ t('inscSend.tag_in_wallet') }}</span>
    </header>

    <!-- Hero: 选中的 inscriptions 缩略图 -->
    <div class="is-grid">
      <div
        v-for="id in insIds.slice(0, 8)"
        :key="id"
        class="is-tile"
        :title="id"
      >
        <img
          :src="`https://ordinals.com/preview/${id}`"
          loading="lazy"
          @error="($event.target as HTMLImageElement).style.display='none'"
        />
        <div class="is-tile-tag">{{ shortId(id) }}</div>
      </div>
      <div v-if="insIds.length > 8" class="is-tile more">
        <span>+{{ insIds.length - 8 }}</span>
      </div>
    </div>

    <!-- 收款地址 -->
    <div class="is-card">
      <div class="is-card-header">{{ t('send.to_address') }}</div>
      <input
        v-model="toAddress"
        type="text"
        class="is-input"
        placeholder="bc1p... / bc1q... / 1... / 3..."
        spellcheck="false"
        :disabled="sending"
      />
      <div v-if="toAddress && !isValidAddress" class="is-warn">
        {{ t('inscSend.warn_invalid_addr') }}
      </div>
      <div v-else-if="isMyAddress" class="is-warn yellow">
        {{ t('inscSend.warn_self') }}
      </div>
    </div>

    <!-- Fee Rate -->
    <div class="is-card">
      <div class="is-card-header is-fee-header">
        <span>{{ t('inscSend.fee_label') }}</span>
        <span class="is-fee-source" v-if="feeSourceText">
          {{ feeRatesLoading ? t('inscSend.fee_refreshing') : feeSourceText }}
          <button class="is-fee-refresh" @click="refreshFeeRates" :disabled="feeRatesLoading" :aria-label="t('inscSend.fee_refresh_aria')">↻</button>
        </span>
      </div>
      <div class="is-fee-grid">
        <div
          v-for="opt in feeOpts"
          :key="opt.label"
          class="is-fee-tile"
          :class="{ active: feeRate === opt.value }"
          @click="!sending && (feeRate = opt.value)"
        >
          <div class="is-fee-label">{{ opt.label }}</div>
          <div class="is-fee-val">{{ opt.value }}</div>
          <div class="is-fee-eta">{{ opt.eta }}</div>
        </div>
      </div>
      <div class="is-fee-custom">
        <span>{{ t('inscSend.fee_custom') }}</span>
        <input
          v-model.number="customFee"
          type="text" inputmode="decimal"
          min="1"
          :disabled="sending"
          @input="feeRate = customFee || 0"
        />
        <span>sat/vB</span>
      </div>
    </div>

    <!-- 估算 -->
    <div class="is-summary">
      <div class="is-sum-row">
        <span>{{ t('btc_wallet.tab.withdraw') }}</span>
        <span class="mono">{{ t('inscSend.inscription_count', { n: insIds.length }) }}</span>
      </div>
      <div class="is-sum-row">
        <span>{{ t('inscSend.estimated_fee') }}</span>
        <span class="mono">~{{ estimatedFee.toLocaleString() }} sats</span>
      </div>
      <div v-if="!walletStore.isConnected" class="is-warn">
        {{ t('inscSend.warn_wallet_off') }}
      </div>
    </div>

    <!-- 进度 (sending) -->
    <div v-if="sending || results.length" class="is-progress">
      <div class="is-progress-bar">
        <div class="is-progress-fill" :style="{ width: `${(results.length / insIds.length) * 100}%` }"></div>
      </div>
      <div class="is-progress-text">
        {{ t('inscSend.progress_done', { done: results.length, total: insIds.length }) }}
      </div>
      <div class="is-results">
        <div
          v-for="(r, i) in results"
          :key="i"
          class="is-result"
          :class="{ ok: !r.error, err: !!r.error }"
        >
          <span class="is-result-id">{{ shortId(r.id) }}</span>
          <span v-if="r.txid" class="is-result-link">
            <a :href="txExplorerUrl(r.txid, walletStore.network)" target="_blank">{{ r.txid.slice(0, 10) }}… ↗</a>
          </span>
          <span v-else-if="r.error" class="is-result-err">{{ r.error }}</span>
          <span v-else class="is-result-pending">{{ t('inscSend.broadcasting') }}</span>
        </div>
      </div>
    </div>

    <!-- Action -->
    <div class="is-actions">
      <button
        class="is-confirm-btn"
        :disabled="!canSubmit || sending"
        @click="onConfirm"
      >
        {{ sending ? t('inscSend.btn_sending', { done: results.length, total: insIds.length }) : (insIds.length === 1 ? t('inscSend.btn_confirm_single') : t('inscSend.btn_confirm_batch', { n: insIds.length })) }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '../stores/useToastStore'
import { useModal } from '@/composables/useModal'
import { useWalletStore } from '../stores/useWalletStore'
import { isValidBtcAddress } from '../services/watchOnlyApi'
import { getOutput } from '../services/ordApi'
import { txExplorerUrl } from '../utils/explorerUrl'
import * as localWallet from '../wallet/local/walletService'
import { protectedOutpointSet } from '../services/satProtection'
import { useSubmitGuard } from '@/composables/useSubmitGuard'
import { useT } from '@/i18n'
//  (F1): 实时费率 (5 层 fallback)
import { useFeeRates } from '@/composables/useFeeRates'
import { sourceLabel as feeSourceLabel } from '@/services/feeRatesService'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

interface SendResult {
  id: string
  txid?: string
  error?: string
}

const insIds = ref<string[]>([])
const toAddress = ref('')
const feeRate = ref(20)
const customFee = ref(20)
const sending = ref(false)
const results = ref<SendResult[]>([])

//  (F1): 实时 fee 档, 默认 fast (铭文转账一般不希望卡太久)
const { rates: feeRatesData, loading: feeRatesLoading, refresh: refreshFeeRates } = useFeeRates({ network: 'livenet' })
const feeOpts = computed(() => {
  const r = feeRatesData.value
  return [
    { label: t('inscSend.fee_fast_label'), value: r?.fast   ?? 25, eta: t('inscSend.fee_fast_eta') },
    { label: t('inscSend.fee_medium_label'),  value: r?.medium ?? 15, eta: t('inscSend.fee_medium_eta') },
    { label: t('inscSend.fee_slow_label'), value: r?.slow   ?? 8,  eta: t('inscSend.fee_slow_eta') },
  ]
})
const feeSourceText = computed(() => feeRatesData.value ? feeSourceLabel(feeRatesData.value.source) : '')
// 首次拉到 + 原默认 20 同步到 fast 档 (原先是写死)
watch(feeRatesData, (r) => {
  if (r && (feeRate.value === 20 || feeRate.value === 30)) {
    feeRate.value = r.fast
    customFee.value = r.fast
  }
}, { immediate: false })

const isValidAddress = computed(() => !toAddress.value || isValidBtcAddress(toAddress.value.trim()))
const isMyAddress = computed(() =>
  toAddress.value.trim() && walletStore.account?.address === toAddress.value.trim()
)

const estimatedFee = computed(() => {
  // 估算: 单个 inscription transfer ~ 130 vB * feeRate * count
  return Math.ceil(130 * feeRate.value * insIds.value.length)
})

const canSubmit = computed(() =>
  walletStore.isConnected
  && insIds.value.length > 0
  && isValidAddress.value
  && toAddress.value.trim()
  && feeRate.value > 0
)

function shortId(id: string): string {
  if (!id) return ''
  return id.length <= 12 ? id : id.slice(0, 6) + '…' + id.slice(-4)
}

const modal = useModal()
// : 防双击 mutex (批量发送可能数十秒, 用户连点会重复广播)
const submitGuard = useSubmitGuard()
async function onConfirm() {
  if (!canSubmit.value) return
  if (!submitGuard.acquire()) return
  try {
  if (insIds.value.length > 1) {
    const ok = await modal.confirmSimple({
      title: t('inscSend.confirm_batch_title', { n: insIds.value.length }),
      message: t('inscSend.confirm_batch_msg', {
        addr: toAddress.value,
        fee: estimatedFee.value.toLocaleString(),
        btc: (estimatedFee.value / 1e8).toFixed(8),
        n: insIds.value.length,
      }),
      confirmText: t('inscSend.confirm_batch_btn'),
    })
    if (!ok) return
  }

  sending.value = true
  results.value = []

  for (const id of insIds.value) {
    // 1. 占位
    results.value.push({ id })
    try {
      // 2. 拉 inscription 的 utxo 信息 (txid:vout from inscription_id)
      const colonIdx = id.lastIndexOf('i')
      if (colonIdx < 64) throw new Error(t('inscSend.err_invalid_id'))
      const txid = id.slice(0, 64)
      const vout = parseInt(id.slice(colonIdx + 1), 10)
      if (!txid || Number.isNaN(vout)) throw new Error(t('inscSend.err_parse_tx'))

      // 3. 走 ord API 拿 output value (satoshis) + scriptPubkey
      // : 传 walletStore.network, testnet 时走 mempool.space/testnet/api,
      //              而非 mainnet (之前 fallback 会 404 → satoshis 退 546 dust 错估).
      const out = await getOutput(txid, vout, undefined, walletStore.network).catch(() => null)
      const satoshis = out?.value ?? 546  // fallback to dust (BRC-20 transfer 默认)

      // 4. 调 walletService 广播
      // 修复: scriptPk 应是 UTXO 的 scriptPubKey 脚本 hex, 不是 pubkey.
      //       优先用 ord API 返回的真实脚本; 为空时 worker 会 fallback 到 wallet 自身 scriptPk.
      // 传入用户级稀有 sat 受保护 outpoints,
      // 避免铭文转账时矿工费用稀有 sat UTXO 一起被花.
      const excludeOutpoints = Array.from(protectedOutpointSet())
      const broadcastTxid = await localWallet.sendInscription(
        {
          txid,
          vout,
          satoshis,
          scriptPk: out?.script_pubkey ?? '',
          inscriptionId: id,
        },
        toAddress.value.trim(),
        feeRate.value,
        546,
        excludeOutpoints,
      )

      // 5. 更新 result
      const idx = results.value.length - 1
      results.value[idx] = { id, txid: broadcastTxid }

      // 6. 写入 pending tx (供 PendingTxBanner + RBF 加速)
      try {
        const { usePendingTxs } = await import('../composables/usePendingTxs')
        usePendingTxs().addPendingTx({
          txid: broadcastTxid,
          chainId: 'bitcoin',
          type: 'transfer',
          feeRate: feeRate.value,
          rbfEnabled: true,
          toAddress: toAddress.value.trim(),
          // : watcher 用 network 选 mempool 子路径
          network: walletStore.network,
        })
        // 写入 txHistory (长期历史)
        const { add: addTxHist } = await import('../services/txHistory')
        addTxHist({
          txid: broadcastTxid,
          kind: 'inscription-send',
          to: toAddress.value.trim(),
          inscriptionId: id,
          feeSats: feeRate.value * 200,
          network: walletStore.network, // 
        })
      } catch { /* 静默 */ }

      // 间隔 500ms 避免 worker 抢资源
      if (insIds.value.indexOf(id) < insIds.value.length - 1) {
        await new Promise(r => setTimeout(r, 500))
      }
    } catch (e: any) {
      const idx = results.value.length - 1
      results.value[idx] = { id, error: e?.message ?? t('inscSend.err_unknown') }
    }
  }

  sending.value = false
  const okCount = results.value.filter(r => r.txid).length
  const errCount = results.value.filter(r => r.error).length
  if (errCount === 0) {
    toast.success(t('inscSend.toast_all_ok', { n: okCount }))
    setTimeout(() => router.push('/inscription/list'), 2000)
  } else if (okCount > 0) {
    toast.info(t('inscSend.toast_partial', { ok: okCount, err: errCount }))
  } else {
    toast.error(t('inscSend.toast_all_fail', { n: errCount }))
  }
  } finally {
    submitGuard.release()
  }
}

function goBack() {
  safeBack(router, 'inscription-send')
}

onMounted(() => {
  // 解析 query params
  const idParam = (route.query.id as string) || ''
  const idsParam = (route.query.ids as string) || ''
  if (idParam) {
    insIds.value = [idParam]
  } else if (idsParam) {
    insIds.value = idsParam.split(',').filter(Boolean)
  }

  if (insIds.value.length === 0) {
    toast.error(t('inscSend.toast_no_target'))
    setTimeout(() => router.push('/inscription/list'), 1500)
  }
})
</script>

<style scoped>
.is-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.is-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.is-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.is-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.is-tag {
  font-size: 10px; font-weight: 700;
  background: rgba(112, 122, 138, 0.15);
  color: var(--sub);
  padding: 4px 10px;
  border-radius: 999px;
}

.is-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin-bottom: 14px;
}
.is-tile {
  position: relative;
  aspect-ratio: 1 / 1;
  background: var(--card);
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--line);
}
.is-tile img {
  width: 100%; height: 100%;
  object-fit: cover;
}
.is-tile.more {
  display: flex; align-items: center; justify-content: center;
  background: rgba(247, 147, 26, 0.08);
  font-size: 14px; font-weight: 700;
  color: var(--orange);
}
.is-tile-tag {
  position: absolute;
  bottom: 0; left: 0; right: 0;
  background: rgba(0,0,0,0.6);
  color: #fff;
  font-size: 8px;
  text-align: center;
  padding: 2px;
  font-family: monospace;
}

.is-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 12px;
}
.is-card-header {
  font-size: 12px; font-weight: 600;
  color: var(--sub);
  margin-bottom: 8px;
}
.is-fee-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.is-fee-source {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 400;
  color: var(--sub);
  background: rgba(127, 127, 127, 0.1);
  padding: 2px 8px;
  border-radius: 6px;
}
.is-fee-refresh {
  border: 0;
  background: transparent;
  cursor: pointer;
  padding: 0 2px;
  font-size: 12px;
  color: var(--orange, #f7931a);
  transition: transform 0.4s ease;
}
.is-fee-refresh:hover:not(:disabled) { transform: rotate(180deg); }
.is-fee-refresh:disabled { opacity: 0.5; cursor: not-allowed; }
.is-input {
  width: 100%;
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12px;
  font-family: 'SF Mono', monospace;
  outline: none;
  box-sizing: border-box;
}
.is-input:focus { border-color: var(--orange, #f7931a); }
.is-warn {
  font-size: 11px;
  color: #F45B73;
  margin-top: 6px;
}
.is-warn.yellow { color: #F7931A; }

.is-fee-grid {
  display: grid; grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  margin-bottom: 8px;
}
.is-fee-tile {
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px 6px;
  text-align: center;
  cursor: pointer;
}
.is-fee-tile.active {
  background: rgba(247, 147, 26, 0.1);
  border-color: var(--orange);
}
.is-fee-label { font-size: 11px; color: var(--sub); }
.is-fee-val {
  font-size: 14px; font-weight: 700;
  margin: 2px 0;
  font-family: 'SF Mono', monospace;
  color: var(--orange);
}
.is-fee-eta { font-size: 9px; color: var(--muted, #5b6068); }
.is-fee-custom {
  display: flex; align-items: center; gap: 6px;
  font-size: 11px;
  color: var(--sub);
  padding-top: 6px;
  border-top: 1px dashed var(--line);
}
.is-fee-custom input {
  width: 60px;
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 3px 6px;
  font-size: 11px;
  font-family: monospace;
  outline: none;
}

.is-summary {
  background: var(--card);
  border: 1px dashed var(--line);
  border-radius: 12px;
  padding: 12px 16px;
  margin-bottom: 14px;
}
.is-sum-row {
  display: flex; justify-content: space-between;
  padding: 4px 0;
  font-size: 12px;
}
.is-sum-row > span:first-child { color: var(--sub); }
.mono { font-family: 'SF Mono', monospace; font-weight: 600; }

.is-progress {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px 16px;
  margin-bottom: 14px;
}
.is-progress-bar {
  width: 100%; height: 6px;
  background: var(--bg);
  border-radius: 3px;
  overflow: hidden;
}
.is-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--orange), #F7931A);
  transition: width 0.3s;
}
.is-progress-text {
  font-size: 11px;
  color: var(--sub);
  margin-top: 6px;
  text-align: center;
}
.is-results {
  margin-top: 10px;
  max-height: 200px;
  overflow-y: auto;
}
.is-result {
  display: flex; align-items: center; gap: 8px;
  padding: 5px 0;
  border-bottom: 1px solid var(--line);
  font-size: 11px;
}
.is-result:last-child { border-bottom: none; }
.is-result.ok .is-result-id { color: #19c37d; }
.is-result.err .is-result-id { color: #F45B73; }
.is-result-id {
  font-family: 'SF Mono', monospace;
  flex-shrink: 0;
  width: 80px;
}
.is-result-link a {
  color: var(--orange);
  text-decoration: none;
  font-family: monospace;
}
.is-result-link a:hover { text-decoration: underline; }
.is-result-err { color: #F45B73; flex: 1; min-width: 0; word-break: break-all; }
.is-result-pending { color: var(--sub); flex: 1; }

.is-actions {
  position: fixed;
  bottom: 0; left: 0; right: 0;
  padding: 12px 16px;
  background: var(--bg, #0d0d0f);
  border-top: 1px solid var(--line);
}
.is-confirm-btn {
  width: 100%;
  padding: 12px;
  background: var(--orange, #f7931a);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 14px; font-weight: 700;
  cursor: pointer;
}
.is-confirm-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
