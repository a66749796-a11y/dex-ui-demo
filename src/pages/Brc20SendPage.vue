<template>
  <div class="brc20-send">
    <div class="top-safe"></div>

    <!-- 顶部 -->
    <header class="topbar">
      <button class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
      <h1 class="title">{{ t('brc20.send_title') }}</h1>
      <span class="spacer"></span>
    </header>

    <!-- 步骤指示器 -->
    <div class="stepper">
      <div :class="['step-dot', { active: step >= 1, done: step > 1 }]">1</div>
      <div class="step-line" :class="{ active: step > 1 }"></div>
      <div :class="['step-dot', { active: step >= 2, done: step > 2 }]">2</div>
      <div class="step-line" :class="{ active: step > 2 }"></div>
      <div :class="['step-dot', { active: step >= 3 }]">✓</div>
    </div>
    <div class="step-labels">
      <span :class="{ active: step === 1 }">{{ t('brc20Send.step1_label') }}</span>
      <span :class="{ active: step === 2 }">{{ t('brc20Send.step2_label') }}</span>
      <span :class="{ active: step === 3 }">{{ t('common.done') }}</span>
    </div>

    <!-- 步骤 1: 选择代币 + 金额 + 铸造 inscribe -->
    <div v-if="step === 1" class="form-area">
      <div class="card">
        <div class="field-label">{{ t('asset.token') }}</div>
        <div class="token-selector" @click="showTokenPicker = true">
          <span class="token-name">{{ selectedTicker || t('brc20Send.token_picker_open') }}</span>
          <span class="arrow">▾</span>
        </div>
        <div v-if="brc20Available" class="balance-row">
          {{ t('brc20Send.balance_avail', { amt: brc20Available, ticker: selectedTicker }) }}
        </div>
      </div>

      <div class="card">
        <div class="field-label">{{ t('send.amount') }}</div>
        <div class="amount-input-wrap">
          <input
            v-model="sendAmount"
            type="text"
            inputmode="decimal"
            placeholder="0"
            class="amount-input"
          />
          <button class="max-btn" @click="setMax">MAX</button>
        </div>
      </div>

      <div class="card">
        <div class="field-label">{{ t('wallet.target_address') }}</div>
        <div class="addr-input-wrap">
          <textarea
            v-model="toAddress"
            :placeholder="t('brc20Send.addr_placeholder')"
            rows="2"
            class="addr-input"
            spellcheck="false"
          ></textarea>
          <div class="addr-actions">
            <button class="addr-btn" @click="onPaste"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>
            <button class="addr-btn" @click="openScan"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2h-3"/><path d="M23 5a2 2 0 0 0-2-2h-3"/><path d="M1 19a2 2 0 0 0 2 2h3"/><path d="M1 5a2 2 0 0 1 2-2h3"/><line x1="1" y1="12" x2="23" y2="12"/></svg></button>
          </div>
        </div>
        <div class="validation" :class="{ ok: isValidAddr, err: toAddress && !isValidAddr }">
          {{ addrMsg }}
        </div>
      </div>

      <button class="primary-btn" :disabled="!canInscribe || isLoading" @click="doInscribe">
        {{ isLoading ? t('brc20Send.btn_inscribing') : t('brc20Send.btn_step1') }}
      </button>
    </div>

    <!-- 步骤 2: 发送铭文到目标地址 -->
    <div v-if="step === 2" class="form-area">
      <div class="card success-card">
        <div class="success-icon"><svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="#19C37D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div>
        <div class="success-text">
          {{ t('brc20Send.inscribe_ok_msg') }}<br/>
          <span class="mono">{{ inscriptionId }}</span>
        </div>
      </div>

      <div class="card">
        <div class="detail-row"><span>{{ t('asset.token') }}</span><span>{{ selectedTicker }}</span></div>
        <div class="detail-row"><span>{{ t('common.amount') }}</span><span>{{ sendAmount }}</span></div>
        <div class="detail-row"><span>{{ t('brc20Send.detail_target') }}</span><span class="mono small">{{ toAddressShort }}</span></div>
      </div>

      <button class="primary-btn" :disabled="isLoading" @click="doSend">
        {{ isLoading ? t('brc20Send.btn_sending') : t('brc20Send.btn_step2') }}
      </button>
    </div>

    <!-- 步骤 3: 完成 (用 TransferSuccess 通用组件) -->
    <TransferSuccess
      v-if="step === 3"
      :title="t('brc20Send.success_title')"
      :amount="`${sendAmount} ${selectedTicker}`"
      :to="toAddress"
      :txid="txid"
      @view-detail="viewTx"
      @done="goBack"
    />

    <!-- 代币选择器 -->
    <div v-if="showTokenPicker" class="overlay" @click.self="showTokenPicker = false">
      <div class="picker">
        <div class="picker-title">{{ t('brc20Send.token_picker_open') }}</div>
        <div v-if="!availableTokens.length" class="picker-empty">{{ t('brc20Send.picker_empty') }}</div>
        <div
          v-for="tk in availableTokens"
          :key="tk.ticker"
          class="picker-item"
          @click="selectToken(tk)">
          <div class="picker-name">{{ tk.ticker }}</div>
          <div class="picker-bal">{{ t('brc20Send.picker_avail', { amt: tk.available }) }}</div>
        </div>
      </div>
    </div>

    <!-- QrScanSheet 已迁移到全局 ModalManager (P22) -->
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '../utils/explorerUrl'

import { api, isIndexerEnabled } from '../api/backend'
import { dexL2API } from '../api/dexL2'
import * as walletService from '@/wallet/local/walletService'
import { protectedOutpointSet } from '@/services/satProtection'
import { isValidBtcAddress as isValidBtcAddr } from '../utils/addressValidator'
import { toast } from '../stores/useToastStore'
import { useModal } from '@/composables/useModal'
import TransferSuccess from '@/components/TransferSuccess.vue'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

const step = ref(1)
const isLoading = ref(false)

// 代币选择
const selectedTicker = ref(String(route.query.ticker ?? ''))
const brc20Available = ref('')
const showTokenPicker = ref(false)

interface TokenInfo { ticker: string; available: string; transferable: string }
const availableTokens = ref<TokenInfo[]>([])

// B3.1.10 通道转账 (L2 模型: 0 L1 inscribe, 0 L1 broadcast).
// channelBalance: 当前选中 ticker 在用户通道里的余额 (整数 token amount, 不带小数).
// 检测到 channelBalance > 0 且用户输入金额 <= channelBalance, 走通道路径; 否则兑底 L1.
const channelBalance = ref<number>(0)
// channelTransferAvailable: 选中 ticker 有通道余额 + 输入金额合法 + 收款地址合法时为 true,
// 默认走通道路径 (跟 L2 钱包一致, 不需要 L1 inscribe).
const useChannelTransfer = ref(true)

// 金额 + 地址
const sendAmount = ref('')
const toAddress = ref('')
const modal = useModal()
async function openScan() {
  const value = await modal.scanQr({ title: t('brc20Send.scan_title') })
  if (value) onScanResult(value)
}

// 铭文 ID (步骤 1 产出)
const inscriptionId = ref('')
const txid = ref('')
// 删除未使用的 pendingPsbt (待 indexer 接口上线后再启用)

// 地址校验 (: 用统一 addressValidator)
const isValidAddr = computed(() => isValidBtcAddr(toAddress.value))
const addrMsg = computed(() => {
  const a = toAddress.value.trim()
  if (!a) return t('brc20Send.addr_hint_default')
  return isValidAddr.value ? t('brc20Send.addr_hint_ok') : t('brc20Send.addr_hint_err')
})

// canInscribe: amount > 0 + 收款地址合法. 通道路径时 amount 上限是 channelBalance,
// L1 路径时上限是 brc20Available (链上 available 余额).
const canInscribe = computed(() => {
  if (!selectedTicker.value || !isValidAddr.value) return false
  const amt = parseFloat(sendAmount.value)
  if (!(amt > 0)) return false
  // 通道路径: amount ≤ channelBalance 即可发
  if (channelTransferEligible.value && useChannelTransfer.value) {
    return amt <= channelBalance.value
  }
  // L1 路径: amount ≤ on-chain available
  return amt <= parseFloat(brc20Available.value || '0')
})

// B3.1.10 通道转账资格: 通道里有余额. 走通道 (0 inscribe) 还是 L1 (经典 2 步) 由 doInscribe 内部判断,
// UI 完全不变 — 用户感知不到通道路径, 只是 "Step 1 → 直接 Step 3 success" 当走通道时.
const channelTransferEligible = computed(() => channelBalance.value > 0)

const toAddressShort = computed(() => {
  const a = toAddress.value.trim()
  return a.length > 20 ? a.slice(0, 10) + '...' + a.slice(-8) : a
})
// 删除未使用的 txidShort (TransferSuccess 组件内部处理截断)

function goBack() { safeBack(router, route.name as string) }

function setMax() { sendAmount.value = brc20Available.value || '0' }

async function onPaste() {
  try {
    const txt = await navigator.clipboard.readText()
    if (txt) { toAddress.value = txt.trim(); toast.success(t('brc20Send.toast_pasted')) }
  } catch { toast.error(t('brc20Send.toast_paste_err')) }
}

function onScanResult(val: string) {
  let addr = val.trim()
  const m = addr.match(/^[a-z]+:([^?]+)/i)
  if (m) addr = m[1]
  toAddress.value = addr
}

function selectToken(tk: TokenInfo) {
  selectedTicker.value = tk.ticker
  brc20Available.value = tk.available
  showTokenPicker.value = false
  // B3.1.10: 切换 ticker 后立刻刷新该 ticker 的通道余额, 决定是否显示通道转账提示
  loadChannelBalance()
}

// : 同步 mutex 防双击导致重复广播 (ref reactive 延迟无法防同帧多次 click)
let inscribing = false
let sendingBrc20 = false

// B3.1.10 加载用户通道里某 ticker 的余额 (BRC20 通道转账走通道路径前提).
// 调 GET /channels/assets?address=<userAddr>, 找 type==brc20 && symbol==selectedTicker.
async function loadChannelBalance() {
  channelBalance.value = 0
  const addr = walletStore.account?.address
  const tk = selectedTicker.value
  if (!addr || !tk) return
  try {
    const r = await dexL2API.channels.assets(addr)
    const found = (r?.assets ?? []).find(
      (a: any) => a.type === 'brc20' && (a.symbol || '').toUpperCase() === tk.toUpperCase(),
    )
    channelBalance.value = found?.amountSat ?? 0
  } catch {
    // 通道层不可用 (后端没起 / 用户没开通道) 时静默 fallback L1 路径
    channelBalance.value = 0
  }
}

// 步骤 1: 智能路由 — 有通道余额走通道转账 (0 inscribe, 即时), 否则兜底 L1 inscribe.
async function doInscribe() {
  if (inscribing) return
  const addr = walletStore.account?.address
  if (!addr) { toast.error(t('brc20Send.toast_need_wallet')); router.replace('/wallet/import'); return }

  // ===== B3.1.10 通道转账路径 (跟 L2 钱包行为一致): 0 L1 inscribe, 0 L1 broadcast =====
  // 前置条件: 用户通道里有该 ticker 余额 + 转账金额 <= 通道余额 + 收款方有效 + 用户允许走通道.
  const amtNum = parseFloat(sendAmount.value) || 0
  if (useChannelTransfer.value && channelBalance.value > 0 && amtNum > 0 && amtNum <= channelBalance.value) {
    inscribing = true
    isLoading.value = true
    try {
      toast.info(t('brc20Send.toast_signing'))
      const resp = await dexL2API.channels.payment({
        asset: {
          protocol: 'brc20',
          ticker: selectedTicker.value.toUpperCase(),
          amount: String(Math.trunc(amtNum)),
        },
        payerAddress: addr,
        payeeAddress: toAddress.value.trim(),
      })
      // 通道转账即时完成, 直接跳 step 3 success (没 step 2 send-inscription 这一步)
      txid.value = resp?.txid ?? resp?.paymentId ?? ''
      // 写 txHistory + pendingTxs
      if (txid.value) {
        try {
          const { usePendingTxs } = await import('../composables/usePendingTxs')
          usePendingTxs().addPendingTx({
            txid: txid.value,
            chainId: 'dex-l2',
            type: 'transfer',
            ticker: selectedTicker.value,
            rbfEnabled: false,
            toAddress: toAddress.value.trim(),
          })
          const { add: addTxHist } = await import('../services/txHistory')
          addTxHist({
            txid: txid.value,
            kind: 'brc20-channel-send',
            to: toAddress.value.trim(),
            ticker: selectedTicker.value,
            network: walletStore.network,
          })
        } catch { /* 静默 */ }
      }
      step.value = 3
      toast.success(t('brc20Send.toast_sent'))
    } catch (e: any) {
      toast.error(t('brc20Send.toast_send_failed', { msg: e?.message ?? e }))
    } finally {
      isLoading.value = false
      inscribing = false
    }
    return
  }

  // ===== L1 兜底路径 (没通道 / 余额不够 → 经典 inscribe + send 2 步) =====
  if (!isIndexerEnabled()) { toast.error(t('brc20Send.toast_no_indexer')); return }

  inscribing = true
  isLoading.value = true
  try {
    // 接 walletService.inscribeBrc20Transfer (本地 PSBT 构造 + commit/reveal 两段广播):
    // 私钥永不离开 worker, 不依赖 dex-api 写路径 stub.
    toast.info(t('brc20Send.toast_signing'))
    // 传入用户级稀有 sat 保护 outpoints, BRC20 transfer commit tx 不起受保护的 BTC UTXO
    const excludeOutpoints = Array.from(protectedOutpointSet())
    const r = await walletService.inscribeBrc20Transfer({
      ticker: selectedTicker.value,
      amount: sendAmount.value,
      excludeOutpoints,
    })
    inscriptionId.value = r.inscriptionId
    if (r.commitTxid) txid.value = r.commitTxid
    
    step.value = 2
    toast.success(t('brc20Send.toast_inscribed'))
  } catch (e: any) {
    toast.error(t('brc20Send.toast_inscribe_failed', { msg: e?.message ?? e }))
  } finally {
    isLoading.value = false
    inscribing = false
  }
}

// 步骤 2: 发送铭文
async function doSend() {
  if (sendingBrc20) return
  const addr = walletStore.account?.address
  if (!addr) { toast.error(t('brc20Send.toast_need_wallet')); router.replace('/wallet/import'); return }

  sendingBrc20 = true
  isLoading.value = true
  try {
    // 接 walletService.sendInscription (BRC-20 transfer-inscription 是 inscription, 走 send-inscription 链路).
    // 调用方需要 inscription 的 utxo (txid/vout/satoshis/scriptPk) — 通过 indexer 拉.
    if (!isIndexerEnabled()) {
      toast.error(t('brc20Send.toast_no_indexer'))
      return
    }
    toast.info(t('brc20Send.toast_signing'))
    // 通过 transferable list 找到刚 inscribe 的 outpoint
    const tlist = await api.brc20TransferableByAddress(addr)
    const found = (tlist?.items ?? []).find((it: any) =>
      it.inscription_id === inscriptionId.value,
    )
    if (!found?.outpoint) throw new Error('未找到 transfer-inscription outpoint')
    const [tx, vout] = found.outpoint.split(':')
    // sendInscription 需要 inscription utxo 的全部字段; satoshis/scriptPk 走 indexer/钱包统一查.
    // 这里走 walletService 内的 proxy.sendInscription, 由 worker 自己组装 utxo.
    // 同 step1, 转 transfer-inscription 时矿工费 BTC UTXO 也排除受保护稀有 sat
    const excludeOutpointsSend = Array.from(protectedOutpointSet())
    const sentTxid = await walletService.sendInscription(
      {
        txid: tx,
        vout: parseInt(vout, 10),
        satoshis: 546,  // BRC-20 transfer inscription 标准值, worker 内会用 indexer 真值覆盖
        scriptPk: '',
        inscriptionId: inscriptionId.value,
      },
      toAddress.value.trim(),
      undefined,
      undefined,
      excludeOutpointsSend,
    )
    txid.value = sentTxid
    // 写入 pending tx (BRC-20 转账广播后)
    if (txid.value) {
      try {
        const { usePendingTxs } = await import('../composables/usePendingTxs')
        usePendingTxs().addPendingTx({
          txid: txid.value,
          chainId: 'bitcoin',
          type: 'transfer',
          ticker: selectedTicker.value,
          rbfEnabled: true,
          toAddress: toAddress.value.trim(),
        })
        // 写入 txHistory (长期历史)
        const { add: addTxHist } = await import('../services/txHistory')
        addTxHist({
          txid: txid.value,
          kind: 'brc20-send',
          to: toAddress.value.trim(),
          ticker: selectedTicker.value,
          network: walletStore.network, // 
        })
      } catch { /* 静默 */ }
    }
    
    step.value = 3
    toast.success(t('brc20Send.toast_sent'))
  } catch (e: any) {
    toast.error(t('brc20Send.toast_send_failed', { msg: e?.message ?? e }))
  } finally {
    isLoading.value = false
    sendingBrc20 = false
  }
}

function viewTx() {
  // : txExplorerUrl 按 walletStore.network 走对应 mempool 子站.
  if (txid.value) window.open(txExplorerUrl(txid.value, walletStore.network), '_blank')
}

// 加载可用代币列表 (数据源优先, OPI 降级)
async function loadTokens() {
  const addr = walletStore.account?.address
  if (!addr) return
  // 主路径: DEMO 数据源 (无 rate limit)
  try {
    const { getAddressSummary } = await import('../services/dexChainIndexerApi')
    const resp = await getAddressSummary(addr, 'l1')
    if (resp?.code === 0 && Array.isArray(resp.data)) {
      const tokens: TokenInfo[] = []
      for (const item of resp.data) {
        if (item?.Name?.Protocol !== 'brc20') continue
        const ticker = (item.Name.Ticker || '').toUpperCase()
        if (!ticker) continue
        const amount = parseFloat(item.Amount || '0') || 0
        if (amount <= 0) continue
        tokens.push({ ticker, available: amount.toString(), transferable: '0' })
      }
      if (tokens.length > 0) {
        availableTokens.value = tokens
        if (selectedTicker.value) {
          const found = tokens.find(tk => tk.ticker === selectedTicker.value)
          if (found) brc20Available.value = found.available
        }
        return
      }
    }
  } catch { /* 数据源不可用, 降级 OPI */ }
  // 备选: OPI
  if (!isIndexerEnabled()) return
  try {
    const r = await api.brc20TransferableByAddress(addr)
    const map = new Map<string, { available: number; transferable: number }>()
    for (const item of (r.items ?? [])) {
      const cur = map.get(item.ticker) || { available: 0, transferable: 0 }
      cur.transferable += parseFloat(item.amount) || 0
      map.set(item.ticker, cur)
    }
    for (const ticker of map.keys()) {
      try {
        const b = await api.brc20Balance(addr, ticker)
        const entry = map.get(ticker)!
        entry.available = parseFloat(b.available) || 0
      } catch { /* 静默 */ }
    }
    availableTokens.value = Array.from(map.entries()).map(([ticker, v]) => ({
      ticker,
      available: v.available.toString(),
      transferable: v.transferable.toString(),
    }))
    if (selectedTicker.value) {
      const found = availableTokens.value.find(tk => tk.ticker === selectedTicker.value)
      if (found) brc20Available.value = found.available
    }
  } catch { /* 静默 */ }
}

onMounted(() => {
  if (!walletStore.isConnected) {
    router.replace('/wallet/import')
    return
  }
  loadTokens()
  // B3.1.10: URL 带 ticker 时立刻拉通道余额, 否则等 selectToken 触发
  if (selectedTicker.value) loadChannelBalance()
})
</script>

<style scoped>
.brc20-send {
  min-height: 100vh;
  background: var(--color-bg, #F5F5F5);
  color: var(--color-text, #111);
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif;
}

.top-safe { height: env(safe-area-inset-top, 0px); }

.topbar {
  display: grid;
  grid-template-columns: 36px 1fr 36px;
  align-items: center;
  padding: 12px 14px;
  position: sticky;
  top: 0;
  background: var(--color-bg, #F5F5F5);
  z-index: 5;
}
.back {
  width: 36px; height: 36px;
  border: none; background: var(--color-soft, #F5F5F5);
  border-radius: 50%;
  font-size: 22px; font-weight: 900;
  color: var(--color-text, #111);
  cursor: pointer;
  display: flex; align-items: center; justify-content: center;
}
.back:active { background: var(--color-line, #EAECEF); }
.title { font-size: 17px; font-weight: 800; margin: 0; text-align: center; }
.spacer { width: 36px; }

/* 步骤指示器 */
.stepper {
  display: flex; align-items: center; justify-content: center;
  gap: 0; padding: 16px 40px 4px;
}
.step-dot {
  width: 28px; height: 28px; border-radius: 50%;
  background: var(--color-soft, #e8e8e8);
  color: var(--color-sub, #999);
  font-size: 13px; font-weight: 800;
  display: flex; align-items: center; justify-content: center;
  transition: all 0.3s;
}
.step-dot.active { background: #f7931a; color: #fff; }
.step-dot.done { background: #19c37d; color: #fff; }
.step-line {
  flex: 1; height: 2px;
  background: var(--color-line, #e0e0e0);
  transition: background 0.3s;
}
.step-line.active { background: #19c37d; }
.step-labels {
  display: flex; justify-content: space-between;
  padding: 4px 24px 12px;
  font-size: 11px; color: var(--color-sub, #999);
}
.step-labels .active { color: #f7931a; font-weight: 700; }

/* 表单 */
.form-area { padding: 0 14px 32px; }
.card {
  background: var(--color-card, #fff);
  border: 1px solid var(--color-line, #EAECEF);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 12px;
}
.field-label {
  font-size: 12px; font-weight: 700;
  color: var(--color-sub, #707A8A);
  margin-bottom: 8px;
}
.token-selector {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 14px;
  background: var(--color-soft, #f5f5f5);
  border-radius: 10px;
  cursor: pointer;
  font-weight: 700; font-size: 15px;
}
.token-name { flex: 1; }
.arrow { color: var(--color-sub, #999); }
.balance-row {
  margin-top: 8px; font-size: 12px;
  color: var(--color-sub, #707A8A);
}

.amount-input-wrap {
  display: flex; gap: 8px; align-items: center;
}
.amount-input {
  flex: 1; border: none; background: var(--color-soft, #f5f5f5);
  border-radius: 10px; padding: 12px 14px;
  font-size: 18px; font-weight: 700;
  color: var(--color-text, #111);
  outline: none; font-family: 'SF Mono', monospace;
}
.max-btn {
  padding: 8px 14px; border: none;
  background: rgba(247,147,26,0.12); color: #f7931a;
  border-radius: 8px; font-weight: 800; font-size: 12px;
  cursor: pointer;
}

.addr-input-wrap {
  position: relative;
}
.addr-input {
  width: 100%; border: none;
  background: var(--color-soft, #f5f5f5);
  border-radius: 10px; padding: 12px 14px;
  font-size: 13px; color: var(--color-text, #111);
  resize: none; outline: none;
  font-family: 'SF Mono', monospace;
  box-sizing: border-box;
}
.addr-actions {
  position: absolute; right: 8px; top: 6px;
  display: flex; gap: 4px;
}
.addr-btn {
  width: 28px; height: 28px; border: none;
  background: rgba(0,0,0,0.06); border-radius: 6px;
  cursor: pointer; font-size: 14px;
  display: flex; align-items: center; justify-content: center;
}
.validation {
  margin-top: 6px; font-size: 11px;
  color: var(--color-sub, #999);
}
.validation.ok { color: #19c37d; }
.validation.err { color: #f45b73; }

/* B3.1.10 通道转账提示卡 */
.channel-card {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.08), rgba(255, 180, 70, 0.04));
  border: 1px solid #f7931a;
  border-radius: 14px;
}
.channel-row {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
}
.channel-info { flex: 1; }
.channel-title {
  font-size: 14px; font-weight: 800; color: #f7931a; margin-bottom: 4px;
}
.channel-sub {
  font-size: 12px; color: var(--color-sub, #707A8A); line-height: 1.5;
}
.channel-switch {
  position: relative; display: inline-block; width: 44px; height: 24px; flex-shrink: 0;
}
.channel-switch input { opacity: 0; width: 0; height: 0; }
.channel-slider {
  position: absolute; cursor: pointer; inset: 0;
  background: var(--color-line, #ddd); border-radius: 24px; transition: 0.2s;
}
.channel-slider::before {
  position: absolute; content: ''; height: 18px; width: 18px;
  left: 3px; bottom: 3px; background: #fff; border-radius: 50%; transition: 0.2s;
}
.channel-switch input:checked + .channel-slider { background: #f7931a; }
.channel-switch input:checked + .channel-slider::before { transform: translateX(20px); }

/* 按钮 */
.primary-btn {
  width: 100%; padding: 14px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; border: none; border-radius: 12px;
  font-size: 15px; font-weight: 800;
  cursor: pointer; margin-top: 8px;
}
.primary-btn:disabled {
  opacity: 0.4; cursor: not-allowed;
}
.secondary-btn {
  width: 100%; padding: 14px;
  background: var(--color-soft, #F5F5F5);
  color: var(--color-text, #111);
  border: 1px solid var(--color-line, #EAECEF);
  border-radius: 12px;
  font-size: 15px; font-weight: 700;
  cursor: pointer;
}
.btn-group { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }

/* 成功卡片 */
.success-card { text-align: center; padding: 20px; }
.success-icon { font-size: 36px; margin-bottom: 8px; }
.success-text { font-size: 14px; line-height: 1.6; }

/* 详情 */
.detail-row {
  display: flex; justify-content: space-between;
  padding: 8px 0;
  font-size: 13px;
  border-bottom: 1px solid var(--color-line, #f0f0f0);
}
.detail-row:last-child { border-bottom: none; }
.mono { font-family: 'SF Mono', monospace; }
.small { font-size: 11px; }

/* 代币选择器 */
.overlay {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.4);
  z-index: 100;
  display: flex; align-items: flex-end;
}
.picker {
  width: 100%;
  background: var(--color-card, #fff);
  border-radius: 20px 20px 0 0;
  padding: 20px 16px calc(20px + env(safe-area-inset-bottom, 0px));
  max-height: 60vh; overflow-y: auto;
}
.picker-title {
  font-size: 16px; font-weight: 800;
  margin-bottom: 16px; text-align: center;
}
.picker-empty {
  text-align: center; color: var(--color-sub, #999);
  padding: 24px; font-size: 14px;
}
.picker-item {
  display: flex; justify-content: space-between;
  align-items: center; padding: 12px 14px;
  border-radius: 10px; cursor: pointer;
  margin-bottom: 4px;
}
.picker-item:active { background: var(--color-soft, #f5f5f5); }
.picker-name { font-weight: 700; font-size: 15px; }
.picker-bal { font-size: 12px; color: var(--color-sub, #999); }
</style>
