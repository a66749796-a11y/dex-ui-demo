<!--
  InscribeTransferPage.vue — BRC-20 铭刻 Transfer 铭文 (核心 P0)

  通用 钱包 BRC-20 转账标准流程:
    1. 显示 ticker 三态余额 (total / available / transferable)
    2. 输入要铭刻的 amount (≤ available)
    3. 选择矿工费
    4. 提交 → 走 commit + reveal 双交易
    5. 完成后, available - amount, transferable + amount, 多一个 transfer 铭文

  路由: /brc20/inscribe-transfer?ticker=ORDI

  之后用户可在铭文列表中看到这个 transfer 铭文,
  转给别人 (sendInscription) 即可完成 BRC-20 实际转账.
-->
<template>
  <div class="it-page">
    <header class="it-top">
      <button class="it-back" @click="goBack">‹</button>
      <h1 class="it-title">{{ t('inscribeTransfer.page_title') }}</h1>
    </header>

    <!-- Hero -->
    <div class="it-hero">
      <div class="it-hero-emoji">🪙</div>
      <div class="it-hero-text">
        <div class="it-hero-title">{{ t('inscribeTransfer.hero_title') }}</div>
        <div class="it-hero-sub">
          {{ t('inscribeTransfer.hero_sub') }}
        </div>
      </div>
    </div>

    <!-- 钱包未连接 (统一 EmptyState) -->
    <EmptyState
      v-if="!walletStore.isConnected"
      preset="connect"
      :title="t('home.connect_wallet')"
      :action-label="t('inscribeTransfer.import_wallet_action')"
      action-to="/wallet/import"
    />

    <template v-else>
      <!-- Ticker 选择 -->
      <section class="it-section">
        <label class="it-label">Ticker</label>
        <input
          v-model="ticker"
          type="text"
          class="it-input"
          :placeholder="t('inscribeTransfer.ticker_placeholder')"
          maxlength="10"
          @input="onTickerChange"
          @blur="loadBalance"
        />
      </section>

      <!-- 三态余额显示 -->
      <section v-if="ticker.trim()" class="it-section">
        <div class="it-balance-card" :class="{ loading: balanceLoading }">
          <div class="it-balance-row">
            <span class="it-balance-label">{{ t('inscribeTransfer.balance_total') }}</span>
            <span class="it-balance-value mono total">
              {{ balance ? balance.overall : (balanceLoading ? '...' : '-') }}
              <span v-if="balance" class="it-balance-ticker">{{ ticker.toUpperCase() }}</span>
            </span>
          </div>
          <div class="it-balance-row">
            <span class="it-balance-label">
              <span class="it-dot avail"></span>{{ t('inscribeTransfer.balance_available') }}
              <span class="it-balance-tip">{{ t('inscribeTransfer.balance_avail_tip') }}</span>
            </span>
            <span class="it-balance-value mono available">
              {{ balance ? balance.available : '-' }}
            </span>
          </div>
          <div class="it-balance-row">
            <span class="it-balance-label">
              <span class="it-dot trans"></span>{{ t('inscribeTransfer.balance_transferable') }}
              <span class="it-balance-tip">{{ t('inscribeTransfer.balance_trans_tip') }}</span>
            </span>
            <span class="it-balance-value mono transferable">
              {{ balance ? balance.transferable : '-' }}
            </span>
          </div>
          <div v-if="balanceErr" class="it-balance-err">⚠ {{ balanceErr }}</div>
        </div>
      </section>

      <!-- 铭刻数量 -->
      <section v-if="balance && availableNum > 0" class="it-section">
        <label class="it-label">
          {{ t('inscribeTransfer.amount_label') }}
          <span class="it-label-hint">≤ {{ balance.available }}</span>
        </label>
        <div class="it-amount-input">
          <input
            v-model="amount"
            type="text"
            class="it-input"
            placeholder="0.00"
            inputmode="decimal"
            @input="onAmountInput"
          />
          <button class="it-max-btn" @click="setMax">MAX</button>
        </div>
        <div v-if="amountErr" class="it-amount-err">⚠ {{ amountErr }}</div>
      </section>

      <!-- 余额不足提示 -->
      <section v-else-if="balance && availableNum === 0" class="it-section">
        <div class="it-no-avail">
          <div class="it-no-avail-icon">💡</div>
          <div class="it-no-avail-title">{{ t('inscribeTransfer.no_avail_title') }}</div>
          <div class="it-no-avail-sub">
            <template v-if="transferableNum > 0">
              {{ t('inscribeTransfer.no_avail_all_transferable', { ticker: ticker.toUpperCase() }) }}
              <br>{{ t('inscribeTransfer.no_avail_hint_inscribed') }}
            </template>
            <template v-else>
              {{ t('inscribeTransfer.no_avail_no_balance', { ticker: ticker.toUpperCase() }) }}
            </template>
          </div>
          <button v-if="transferableNum === 0" class="it-no-avail-btn" @click="$router.push('/mint/brc20')">
            {{ t('inscribeTransfer.go_mint', { ticker: ticker.toUpperCase() }) }}
          </button>
        </div>
      </section>

      <!-- 矿工费 -->
      <section v-if="canSubmit || amount" class="it-section">
        <label class="it-label">{{ t('inscribeTransfer.fee_label') }}</label>
        <div class="it-fees">
          <button
            v-for="opt in feeOptions"
            :key="opt.id"
            class="it-fee"
            :class="{ active: feeMode === opt.id }"
            @click="feeMode = opt.id"
          >
            <span class="it-fee-name">{{ opt.name }}</span>
            <span class="it-fee-rate">{{ opt.rate }} sat/vB</span>
          </button>
        </div>
      </section>

      <!-- 估算成本 -->
      <section v-if="canSubmit" class="it-section">
        <div class="it-cost">
          <div class="it-cost-row">
            <span>Commit Fee</span>
            <span class="mono">~{{ estCommitFee }} sats</span>
          </div>
          <div class="it-cost-row">
            <span>Reveal Fee</span>
            <span class="mono">~{{ estRevealFee }} sats</span>
          </div>
          <div class="it-cost-row total">
            <span>{{ t('inscribeTransfer.cost_total') }}</span>
            <span class="mono">{{ estTotalFee }} sats (~{{ estTotalBtc }} BTC)</span>
          </div>
        </div>
      </section>

      <!-- 提交 -->
      <section v-if="canSubmit" class="it-section">
        <button
          class="it-submit"
          :disabled="submitting || !canSubmit"
          @click="onSubmit"
        >
          {{ submitting ? `${submitStatus}` : t('inscribeTransfer.submit_label') }}
        </button>
      </section>

      <!-- 进度 -->
      <section v-if="submitting" class="it-section">
        <div class="it-progress">
          <div class="it-progress-step" :class="{ active: submitStep >= 1, done: submitStep > 1 }">
            <div class="it-progress-num">1</div>
            <div class="it-progress-name">{{ t('inscribeTransfer.progress_envelope') }}</div>
          </div>
          <div class="it-progress-line" :class="{ done: submitStep > 1 }"></div>
          <div class="it-progress-step" :class="{ active: submitStep >= 2, done: submitStep > 2 }">
            <div class="it-progress-num">2</div>
            <div class="it-progress-name">{{ t('inscribeTransfer.progress_commit') }}</div>
          </div>
          <div class="it-progress-line" :class="{ done: submitStep > 2 }"></div>
          <div class="it-progress-step" :class="{ active: submitStep >= 3, done: submitStep > 3 }">
            <div class="it-progress-num">3</div>
            <div class="it-progress-name">{{ t('inscribeTransfer.progress_reveal') }}</div>
          </div>
        </div>
      </section>

      <!-- 成功 -->
      <section v-if="successResult" class="it-section">
        <div class="it-success">
          <div class="it-success-icon">✅</div>
          <div class="it-success-title">{{ t('inscribeTransfer.success_title') }}</div>
          <div class="it-success-row">
            <span>Inscription ID</span>
            <a
              v-if="successResult.inscriptionId"
              :href="`https://ordinals.com/inscription/${successResult.inscriptionId}`"
              target="_blank"
              class="mono"
            >{{ shortId(successResult.inscriptionId) }} ↗</a>
            <span v-else class="dim">{{ t('inscribeTransfer.success_pending_index') }}</span>
          </div>
          <div class="it-success-row">
            <span>Commit Tx</span>
            <a
              :href="txExplorerUrl(successResult.commitTxid, walletStore.network)"
              target="_blank"
              class="mono"
            >{{ shortId(successResult.commitTxid) }} ↗</a>
          </div>
          <div v-if="successResult.revealTxid" class="it-success-row">
            <span>Reveal Tx</span>
            <a
              :href="txExplorerUrl(successResult.revealTxid, walletStore.network)"
              target="_blank"
              class="mono"
            >{{ shortId(successResult.revealTxid) }} ↗</a>
          </div>
          <div v-else-if="successResult.warning" class="it-success-warn">
            ⚠ {{ successResult.warning }}{{ t('inscribeTransfer.success_warn_suffix') }}
          </div>
          <div class="it-success-actions">
            <button class="it-success-btn" @click="resetForm">{{ t('inscribeTransfer.btn_continue') }}</button>
            <button class="it-success-btn primary" @click="goToInscriptions">
              {{ t('inscribeTransfer.btn_inscriptions') }}
            </button>
          </div>
        </div>
      </section>

      <!-- 错误 -->
      <section v-if="submitErr" class="it-section">
        <div class="it-err">
          <div class="it-err-icon">❌</div>
          <div class="it-err-msg">{{ submitErr }}</div>
        </div>
      </section>

      <!-- 说明 -->
      <section class="it-section">
        <div class="it-info">
          <div class="it-info-title">{{ t('inscribeTransfer.info_title') }}</div>
          <ol class="it-info-steps">
            <li v-html="t('inscribeTransfer.info_step1_html')"></li>
            <li>{{ t('inscribeTransfer.info_step2') }}</li>
            <li>{{ t('inscribeTransfer.info_step3') }}</li>
            <li v-html="t('inscribeTransfer.info_step4_html')"></li>
          </ol>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '../utils/explorerUrl'
import * as walletService from '../wallet/local/walletService'
import { protectedOutpointSet } from '../services/satProtection'
import { getBrc20Balance } from '../services/nodeApi'
import EmptyState from '@/components/EmptyState.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

// ===== 状态 =====
const ticker = ref(((route.query.ticker as string) ?? '').toUpperCase())
const amount = ref('')
const balance = ref<{ overall: string; available: string; transferable: string } | null>(null)
const balanceLoading = ref(false)
const balanceErr = ref('')
const amountErr = ref('')
const submitting = ref(false)
const submitStep = ref(0)
const submitStatus = ref('')
const submitErr = ref('')
const successResult = ref<{
  commitTxid: string
  revealTxid: string
  inscriptionId: string
  warning?: string
} | null>(null)

// ===== 矿工费 =====
type FeeMode = 'low' | 'medium' | 'high'
const feeMode = ref<FeeMode>('medium')
const feeOptions = computed<{ id: FeeMode; name: string; rate: number }[]>(() => [
  { id: 'low',    name: t('inscribeTransfer.fee_low'),    rate: 8 },
  { id: 'medium', name: t('inscribeTransfer.fee_medium'), rate: 15 },
  { id: 'high',   name: t('inscribeTransfer.fee_high'),   rate: 30 },
])
const currentFeeRate = computed(() => {
  const opt = feeOptions.value.find(o => o.id === feeMode.value)
  return opt?.rate ?? 15
})

// ===== Computed =====
const availableNum = computed(() => parseFloat(balance.value?.available ?? '0') || 0)
const transferableNum = computed(() => parseFloat(balance.value?.transferable ?? '0') || 0)
const amountNum = computed(() => parseFloat(amount.value) || 0)

const canSubmit = computed(() =>
  !!ticker.value.trim()
  && balance.value !== null
  && amountNum.value > 0
  && amountNum.value <= availableNum.value
  && !amountErr.value
  && !submitting.value
)

// 估算 (粗略, 实际由 indexer build-transfer 返回精确值)
const estCommitFee = computed(() => Math.round(140 * currentFeeRate.value))   // commit ~140 vB
const estRevealFee = computed(() => Math.round(180 * currentFeeRate.value))   // reveal P2TR ~180 vB
const estTotalFee = computed(() => estCommitFee.value + estRevealFee.value + 546) // + dust output
const estTotalBtc = computed(() => (estTotalFee.value / 1e8).toFixed(8))

// ===== Actions =====
function onTickerChange() {
  // 大写 + 限长
  ticker.value = ticker.value.toUpperCase().slice(0, 10).trim()
  // 改 ticker 时清空余额, 避免误用旧数据
  balance.value = null
  amount.value = ''
}

async function loadBalance() {
  // 注: 局部变量重命为 tk 以避免遮蔽 useT().t
  const tk = ticker.value.trim().toUpperCase()
  if (!tk || !walletStore.account?.address) return
  balanceLoading.value = true
  balanceErr.value = ''
  try {
    const r = await getBrc20Balance(walletStore.account.address, tk)
    if (r) {
      balance.value = {
        overall: r.overall_balance,
        available: r.available_balance,
        transferable: r.transferable_balance,
      }
    } else {
      balance.value = { overall: '0', available: '0', transferable: '0' }
    }
  } catch (e: any) {
    balanceErr.value = e.message ?? t('inscribeTransfer.err_load_balance')
  } finally {
    balanceLoading.value = false
  }
}

function onAmountInput() {
  amountErr.value = ''
  if (amountNum.value < 0) {
    amountErr.value = t('inscribeTransfer.err_amount_positive')
    return
  }
  if (amountNum.value > availableNum.value) {
    amountErr.value = t('inscribeTransfer.err_amount_exceed', { avail: balance.value?.available ?? '' })
  }
}

function setMax() {
  amount.value = balance.value?.available ?? '0'
  amountErr.value = ''
}

async function onSubmit() {
  if (!canSubmit.value) return
  submitting.value = true
  submitStep.value = 1
  submitStatus.value = t('inscribeTransfer.status_envelope')
  submitErr.value = ''
  successResult.value = null

  try {
    // 自托管路径 — 不再依赖后端 indexer (Worker 生成 ephemeral key + 本地构 commit/reveal)

    submitStep.value = 2
    submitStatus.value = t('inscribeTransfer.status_commit')

    // 传入用户级稀有 sat 保护 outpoints, BRC20 transfer commit tx 不起受保护 BTC UTXO
    const excludeOutpoints = Array.from(protectedOutpointSet())
    const r = await walletService.inscribeBrc20Transfer({
      ticker: ticker.value.trim().toUpperCase(),
      amount: amount.value.trim(),
      feeRate: currentFeeRate.value,
      excludeOutpoints,
    })

    // walletService.inscribeBrc20Transfer 已完成 commit + reveal 两步并返回两条 txid,
    // 此处直接进 step 4 (成功). 原 setTimeout(600) 是 UI 步进假动画 — 不真等任何东西.
    submitStep.value = 3
    submitStatus.value = t('inscribeTransfer.status_reveal')
    submitStep.value = 4
    successResult.value = r

    // 写入 pending tx (commit + reveal 都加进去, banner 显示)
    try {
      const { usePendingTxs } = await import('../composables/usePendingTxs')
      const pendingApi = usePendingTxs()
      if (r.commitTxid) {
        pendingApi.addPendingTx({
          txid: r.commitTxid,
          chainId: 'bitcoin',
          type: 'mint',
          ticker: ticker.value,
          feeRate: currentFeeRate.value,
          rbfEnabled: true,
        })
      }
      if (r.revealTxid) {
        pendingApi.addPendingTx({
          txid: r.revealTxid,
          chainId: 'bitcoin',
          type: 'mint',
          ticker: ticker.value,
          feeRate: currentFeeRate.value,
        })
      }
      // 写入 txHistory (长期历史) — 取 reveal txid (含 inscription)
      const finalTxid = r.revealTxid || r.commitTxid
      if (finalTxid) {
        const { add: addTxHist } = await import('../services/txHistory')
        addTxHist({
          txid: finalTxid,
          kind: 'inscribe-transfer',
          ticker: ticker.value,
          brc20Amount: amount.value,
          inscriptionId: r.inscriptionId,
          network: walletStore.network, // 
        })
      }
    } catch { /* 静默 */ }

    // 重新拉余额 (available 应该减少, transferable 应该增加)
    setTimeout(loadBalance, 2000)
  } catch (e: any) {
    submitErr.value = e.message ?? t('inscribeTransfer.err_inscribe_failed')
  } finally {
    submitting.value = false
  }
}

function resetForm() {
  amount.value = ''
  successResult.value = null
  submitErr.value = ''
  submitStep.value = 0
  loadBalance()
}

function goToInscriptions() {
  router.push('/wallet/btc?tab=inscription')
}

function shortId(s: string): string {
  if (!s) return ''
  return s.length <= 16 ? s : s.slice(0, 8) + '…' + s.slice(-6)
}

function goBack() {
  safeBack(router, 'brc20-inscribe-transfer')
}

onMounted(() => {
  if (ticker.value) loadBalance()
})
</script>

<style scoped>
.it-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.it-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.it-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.it-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }

.it-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(28, 28, 33, 0.5));
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.it-hero-emoji { font-size: 36px; }
.it-hero-title { font-size: 14px; font-weight: 700; }
.it-hero-sub { font-size: 11px; color: var(--sub); margin-top: 4px; line-height: 1.5; }

.it-empty {
  text-align: center;
  padding: 60px 20px;
  color: var(--sub);
}
.it-empty-icon { font-size: 48px; margin-bottom: 12px; }
.it-empty-title { font-size: 14px; font-weight: 700; margin-bottom: 14px; }
.it-empty-btn {
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 8px 18px;
  font-size: 12px; font-weight: 700;
  cursor: pointer;
}

.it-section {
  margin-bottom: 16px;
}
.it-label {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 11px;
  color: var(--sub);
  margin-bottom: 8px;
}
.it-label-hint {
  font-family: 'SF Mono', monospace;
  color: var(--orange);
}
.it-input {
  width: 100%;
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 12px 14px;
  font-size: 14px;
  font-family: 'SF Mono', monospace;
  outline: none;
  box-sizing: border-box;
}
.it-input:focus { border-color: var(--orange); }

.it-balance-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 14px 16px;
  transition: opacity 0.3s;
}
.it-balance-card.loading { opacity: 0.6; }
.it-balance-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 6px 0;
  font-size: 12px;
}
.it-balance-row + .it-balance-row {
  border-top: 1px dashed var(--line);
}
.it-balance-label {
  display: flex; align-items: center; gap: 6px;
  color: var(--sub);
  font-size: 11px;
}
.it-balance-tip {
  font-size: 9px;
  background: rgba(112, 122, 138, 0.1);
  color: var(--sub);
  padding: 1px 5px;
  border-radius: 3px;
  margin-left: 4px;
}
.it-dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.it-dot.avail { background: #19C37D; }
.it-dot.trans { background: var(--orange, #f7931a); }
.it-balance-value {
  font-size: 13px;
  font-weight: 700;
  text-align: right;
}
.it-balance-value.total { font-size: 15px; }
.it-balance-value.available { color: #19C37D; }
.it-balance-value.transferable { color: var(--orange); }
.it-balance-ticker {
  font-size: 10px;
  color: var(--sub);
  font-weight: 500;
  margin-left: 4px;
}
.it-balance-err {
  font-size: 11px;
  color: #F45B73;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(244, 91, 115, 0.2);
}

.it-amount-input {
  position: relative;
}
.it-max-btn {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  background: rgba(247, 147, 26, 0.12);
  color: var(--orange);
  border: 1px solid rgba(247, 147, 26, 0.30);
  border-radius: 4px;
  padding: 4px 8px;
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
}
.it-amount-err {
  font-size: 11px;
  color: #F45B73;
  margin-top: 6px;
}

.it-no-avail {
  background: rgba(247, 147, 26, 0.05);
  border: 1px solid rgba(247, 147, 26, 0.18);
  border-radius: 12px;
  padding: 18px 16px;
  text-align: center;
}
.it-no-avail-icon { font-size: 28px; margin-bottom: 8px; }
.it-no-avail-title { font-size: 13px; font-weight: 700; }
.it-no-avail-sub {
  font-size: 11px;
  color: var(--sub);
  margin-top: 6px;
  line-height: 1.5;
}
.it-no-avail-btn {
  margin-top: 12px;
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 8px 20px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.it-fees {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.it-fee {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 12px;
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center;
  gap: 4px;
}
.it-fee.active {
  border-color: var(--orange);
  background: rgba(247, 147, 26, 0.05);
}
.it-fee-name { font-size: 12px; font-weight: 700; }
.it-fee-rate { font-size: 10px; color: var(--sub); font-family: 'SF Mono', monospace; }

.it-cost {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 12px 14px;
}
.it-cost-row {
  display: flex; justify-content: space-between;
  font-size: 12px;
  padding: 4px 0;
  color: var(--sub);
}
.it-cost-row.total {
  font-weight: 700;
  color: var(--text);
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px dashed var(--line);
}

.it-submit {
  width: 100%;
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 12px;
  padding: 14px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}
.it-submit:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.it-progress {
  display: flex; align-items: center;
  gap: 4px;
}
.it-progress-step {
  flex: 1;
  display: flex; flex-direction: column;
  align-items: center;
  gap: 6px;
  opacity: 0.4;
}
.it-progress-step.active { opacity: 1; }
.it-progress-step.done { opacity: 1; color: #19C37D; }
.it-progress-num {
  width: 24px; height: 24px;
  border-radius: 50%;
  background: var(--line);
  color: var(--sub);
  font-size: 11px;
  font-weight: 700;
  display: flex; align-items: center; justify-content: center;
}
.it-progress-step.active .it-progress-num {
  background: var(--orange);
  color: #fff;
}
.it-progress-step.done .it-progress-num {
  background: #19C37D;
  color: #fff;
}
.it-progress-name { font-size: 10px; }
.it-progress-line {
  flex: 1; height: 2px;
  background: var(--line);
  margin-top: -16px;
}
.it-progress-line.done { background: #19C37D; }

.it-success {
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.10), var(--card));
  border: 1px solid rgba(25, 195, 125, 0.30);
  border-radius: 12px;
  padding: 16px;
}
.it-success-icon { font-size: 36px; text-align: center; }
.it-success-title { text-align: center; font-size: 14px; font-weight: 700; margin: 8px 0 14px; color: #19C37D; }
.it-success-row {
  display: flex; justify-content: space-between;
  font-size: 12px;
  padding: 5px 0;
  border-bottom: 1px dashed var(--line);
}
.it-success-row:last-of-type { border-bottom: none; }
.it-success-row > span:first-child { color: var(--sub); font-size: 11px; }
.it-success-row .dim { color: var(--sub); font-style: italic; }
.it-success-row a {
  color: var(--orange);
  text-decoration: none;
  font-size: 11px;
}
.it-success-warn {
  margin-top: 8px;
  padding: 8px;
  background: rgba(255, 152, 0, 0.08);
  color: #F7931A;
  border-radius: 6px;
  font-size: 10px;
  text-align: center;
}
.it-success-actions {
  display: flex; gap: 8px;
  margin-top: 14px;
}
.it-success-btn {
  flex: 1;
  background: transparent;
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.it-success-btn.primary {
  background: var(--orange);
  border-color: var(--orange);
  color: #fff;
}

.it-err {
  background: rgba(244, 91, 115, 0.05);
  border: 1px solid rgba(244, 91, 115, 0.20);
  border-radius: 10px;
  padding: 12px;
  display: flex; align-items: center; gap: 10px;
}
.it-err-icon { font-size: 20px; }
.it-err-msg { color: #F45B73; font-size: 12px; flex: 1; }

.it-info {
  background: rgba(247, 147, 26, 0.05);
  border: 1px solid rgba(247, 147, 26, 0.18);
  border-radius: 8px;
  padding: 12px 14px;
}
.it-info-title {
  font-size: 11px;
  font-weight: 700;
  color: #707A8A;
  margin-bottom: 8px;
}
.it-info-steps {
  font-size: 11px;
  color: var(--sub);
  line-height: 1.7;
  padding-left: 18px;
  margin: 0;
}
.it-info-steps code {
  background: rgba(112, 122, 138, 0.15);
  padding: 1px 5px;
  border-radius: 3px;
  font-size: 10px;
}

.mono { font-family: 'SF Mono', monospace; }
</style>
