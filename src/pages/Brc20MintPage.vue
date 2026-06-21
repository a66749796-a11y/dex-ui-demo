<!--
  Brc20MintPage.vue — BRC-20 铸造 (mint inscription)

   DEMO 内铸造展示, 不需要切回 UniSat / OKX.

  流程 (commit + reveal 双段广播, 采用标准流程):
    1. 用户输入 ticker + amount + fee rate
    2. 钱包调 indexer /brc20/build-mint, 拿到 commit_address (P2TR taproot, 含 envelope script)
    3. 钱包广播 commit tx (转 dust + reveal_fee 到 commit_address)
    4. 钱包通知 indexer /brc20/finalize-mint, indexer 用 ephemeral key 签 reveal tx 并广播
    5. UI 显示双 txid + inscription_id

  路由: /mint/brc20?ticker=xxx&amount=1000
-->
<template>
  <div class="bm-page">
    <header class="bm-top">
      <button class="bm-back" @click="goBack">‹</button>
      <h1 class="bm-title">{{ t('brc20.mint_title') }}</h1>
      <a class="bm-help" href="https://docs.ordinals.com/inscriptions.html" target="_blank" title="Ordinals 文档">?</a>
    </header>

    <!-- Indexer 配置提示 (没有 indexer 直接 disabled) -->
    <div v-if="!indexerEnabled" class="bm-warn">
      ⚠️ 未配置数据源 (VITE_INDEXER_BASE), 铸造功能不可用
    </div>

    <!-- ticker 输入 -->
    <div class="bm-card">
      <div class="bm-card-label">代币 Ticker (4 字符)</div>
      <input
        v-model="ticker"
        type="text"
        class="bm-input"
        placeholder="例: ORDI / SATS / PUPS"
        maxlength="4"
        @input="ticker = ticker.toUpperCase()"
      />
      <div class="bm-hint" v-if="ticker.length > 0 && ticker.length < 4">
        ⚠️ BRC-20 v1 标准 ticker 必须 4 字符
      </div>
    </div>

    <!-- amount 输入 -->
    <div class="bm-card">
      <div class="bm-card-label">铸造数量</div>
      <input
        v-model="amount"
        type="text"
        class="bm-input"
        placeholder="按 ticker 单次 mint 上限填写"
        inputmode="numeric"
      />
      <div class="bm-hint">
        每个 ticker 部署时已设定单次 mint 上限 (limit per mint)
      </div>
    </div>

    <!-- fee rate 选择 -->
    <div class="bm-card">
      <div class="bm-card-label">网络费率 (sat/vB)</div>
      <div class="bm-fee-row">
        <button
          v-for="opt in feeOptions"
          :key="opt.label"
          class="bm-fee-pill"
          :class="{ active: feeRate === opt.rate }"
          @click="feeRate = opt.rate">
          <div class="bm-fee-label">{{ opt.label }}</div>
          <div class="bm-fee-rate">{{ opt.rate }} s/vB</div>
        </button>
      </div>
      <input
        v-model.number="feeRate"
        type="text" inputmode="decimal"
        min="1"
        max="500"
        class="bm-input bm-fee-input"
        placeholder="自定义 (sat/vB)"
      />
    </div>

    <!-- 成本估算 -->
    <div class="bm-cost">
      <div class="bm-cost-row">
        <span class="bm-cost-label">铭文 inscription 大小估算</span>
        <strong>~ 200 bytes</strong>
      </div>
      <div class="bm-cost-row">
        <span class="bm-cost-label">commit tx fee</span>
        <strong>~ {{ estCommitFee }} sat</strong>
      </div>
      <div class="bm-cost-row">
        <span class="bm-cost-label">reveal tx fee</span>
        <strong>~ {{ estRevealFee }} sat</strong>
      </div>
      <div class="bm-cost-row total">
        <span class="bm-cost-label">总成本估算</span>
        <strong>~ {{ estTotal }} sat ({{ (estTotal / 1e8).toFixed(8) }} BTC)</strong>
      </div>
    </div>

    <!-- inscription envelope 预览 -->
    <div class="bm-envelope">
      <div class="bm-envelope-label">将写入 inscription envelope</div>
      <pre class="bm-envelope-content">{
  "p": "brc-20",
  "op": "mint",
  "tick": "{{ ticker || 'XXXX' }}",
  "amt": "{{ amount || '0' }}"
}</pre>
    </div>

    <!-- 错误 (统一 ErrorBanner) -->
    <ErrorBanner
      v-if="errorMsg"
      severity="error"
      :title="t('order.mint_failed')"
      :message="errorMsg"
      retry-label="重试"
      @retry="onMint"
    />

    <!-- 提交(标准路径: (演示流程) 双段广播, 真主网上链)-->
    <button
      class="bm-submit"
      :disabled="!canMint || minting"
      @click="onMint">
      {{ minting ? mintingStatus : '🪙 主网铸造(走 commit+reveal)' }}
    </button>

    <!-- 演示通道 mint(不走数据源不签字, 直接更新演示状态机)-->
    <button
      class="bm-submit"
      style="margin-top: 8px; background: linear-gradient(135deg, #06b6d4, #3b82f6);"
      :disabled="!canMint || minting"
      @click="onMintViaBackend">
      {{ minting ? mintingStatus : '⚡ 演示通道镜像铸造' }}
    </button>

    <!-- 成功 -->
    <div v-if="result" class="bm-success">
      <div class="bm-success-icon">✓</div>
      <div class="bm-success-title">BRC-20 铸造已发起</div>
      <div class="bm-success-detail">
        <div class="bm-success-row">
          <span>Commit tx</span>
          <a :href="txExplorerUrl(result.commitTxid, walletStore.network)" target="_blank" class="bm-tx-link">
            {{ shortHash(result.commitTxid) }} ↗
          </a>
        </div>
        <div class="bm-success-row">
          <span>Reveal tx</span>
          <a :href="txExplorerUrl(result.revealTxid, walletStore.network)" target="_blank" class="bm-tx-link">
            {{ shortHash(result.revealTxid) }} ↗
          </a>
        </div>
        <div class="bm-success-row">
          <span>Inscription ID</span>
          <a :href="`https://ordinals.com/inscription/${result.inscriptionId}`" target="_blank" class="bm-tx-link">
            {{ shortHash(result.inscriptionId) }} ↗
          </a>
        </div>
      </div>
      <div v-if="result.warning" class="bm-warn-msg">⚠️ {{ result.warning }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '../stores/useToastStore'

import { isIndexerEnabled } from '../api/backend'
import { sdkBrc20 } from '../api/sdkBrc20' // 演示数据接口
import { useSubmitGuard } from '@/composables/useSubmitGuard'
import ErrorBanner from '@/components/ErrorBanner.vue'
import { useT } from '@/i18n'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '@/utils/explorerUrl'
import { protectedOutpointSet } from '@/services/satProtection'

const { t } = useT()




const router = useRouter()
const route = useRoute()

const indexerEnabled = isIndexerEnabled()
const walletStore = useWalletStore()

const ticker = ref('')
const amount = ref('')
const feeRate = ref(20)

const feeOptions = [
  { label: '慢速', rate: 5 },
  { label: '常规', rate: 20 },
  { label: '快速', rate: 50 },
  { label: '迫切', rate: 100 },
]

const minting = ref(false)
const mintingStatus = ref('')
const errorMsg = ref('')
const result = ref<{ commitTxid: string; revealTxid: string; inscriptionId: string; warning?: string } | null>(null)

// 路由 query 预填
onMounted(() => {
  const t = (route.query.ticker as string) || ''
  const a = (route.query.amount as string) || ''
  if (t) ticker.value = t.toUpperCase()
  if (a) amount.value = a
})

// 估算 (粗略, 实际由 indexer build-mint 返回精确值)
const estCommitFee = computed(() => {
  // commit tx ~150 vB
  return 150 * feeRate.value
})
const estRevealFee = computed(() => {
  // reveal tx ~250 vB (含 envelope witness)
  return 250 * feeRate.value
})
const estTotal = computed(() => {
  // 含 dust 546 sat (output to user's address) + 双 fee
  return 546 + estCommitFee.value + estRevealFee.value
})

const canMint = computed(() => {
  if (!indexerEnabled) return false
  if (ticker.value.length !== 4) return false
  if (!amount.value || isNaN(parseInt(amount.value)) || parseInt(amount.value) <= 0) return false
  if (feeRate.value < 1) return false
  return true
})

// : 防双击 mutex (commit + reveal 两笔 tx, 重复扣费很疼)
const mintGuard = useSubmitGuard()

async function onMint() {
  if (!canMint.value) return
  if (!mintGuard.acquire()) return
  errorMsg.value = ''
  result.value = null
  minting.value = true
  try {
    // 自托管路径 — 不再依赖后端 indexer
    const walletSvc = await import('../wallet/local/walletService')

    mintingStatus.value = '⌛ 准备 commit...'
    const excludeOutpoints = Array.from(protectedOutpointSet())
    const r = await walletSvc.inscribeBrc20Mint({
      ticker: ticker.value,
      amount: amount.value,
      feeRate: feeRate.value,
      excludeOutpoints,
    })
    result.value = r
    toast.success(`✓ BRC-20 ${ticker.value} ${amount.value} 已铸造`)

    // 写入 pendingTxs
    try {
      const { usePendingTxs } = await import('../composables/usePendingTxs')
      const { addPendingTx } = usePendingTxs()
      // commit tx
      addPendingTx({
        txid: r.commitTxid,
        chainId: 'bitcoin',
        type: 'mint',
        ticker: `${ticker.value} commit`,
        amount: parseInt(amount.value),
        feeRate: feeRate.value,
        rbfEnabled: true,
        network: walletStore.network, // 
      })
      // reveal tx (一般也 unconfirmed)
      addPendingTx({
        txid: r.revealTxid,
        chainId: 'bitcoin',
        type: 'mint',
        ticker: `${ticker.value} reveal`,
        amount: parseInt(amount.value),
        feeRate: feeRate.value,
        network: walletStore.network, // 
      })
    } catch { /* ignore */ }
  } catch (err: any) {
    errorMsg.value = err.message ?? String(err)
    toast.error(`铸造失败: ${errorMsg.value.slice(0, 100)}`)
  } finally {
    minting.value = false
    mintingStatus.value = ''
    mintGuard.release()
  }
}

function shortHash(h: string): string {
  if (!h) return ''
  if (h.length <= 16) return h
  return h.slice(0, 8) + '…' + h.slice(-6)
}

// 演示通道 BRC-20 路径(演示独立路径).
//
// 区别于原 onMint(走数据源 commit+reveal 双段广播 + 链上 inscription):
// 本路径直接调演示 BRC-20 状态机, 不需要钱包签字 + 不上链, 适合演示通道路径.
// 拨钮选哪条路:本地数据源(主网, 上链)vs 演示通道(镜像, 状态机).
async function onMintViaBackend() {
  if (!canMint.value) return
  if (!mintGuard.acquire()) return
  errorMsg.value = ''
  minting.value = true
  try {
    mintingStatus.value = '⌛ 演示通道铸造处理中...'
    const resp = await sdkBrc20.mint({
      tick: ticker.value.toLowerCase(), // 约定小写
      amt: amount.value,
      recipient: walletStore.account?.address || 'demo-default',
      height: 0, // 0 = 后端用当前块高
    })
    toast.success(`✓ 演示通道 mint 成功: ${resp.tick} ${resp.minted}, 余额 ${resp.balance}`)
    // result 写入 ref(类型不完全对齐数据源结构, 但够展示)
    result.value = {
      commitTxid: '',
      revealTxid: '',
      inscriptionId: `${resp.tick}-${resp.recipient}-${Date.now()}`,
      backend: true,
      brc20Balance: resp.balance,
    } as any
  } catch (e: any) {
    errorMsg.value = e?.message ?? String(e)
    toast.error(`演示 L2 mint 失败: ${errorMsg.value.slice(0, 100)}`)
  } finally {
    minting.value = false
    mintingStatus.value = ''
    mintGuard.release()
  }
}

function goBack() {
  safeBack(router, 'brc20-mint')
}
</script>

<style scoped>
.bm-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 60px;
}
.bm-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 16px;
}
.bm-back {
  background: none; border: none;
  font-size: 28px; color: var(--text); cursor: pointer;
  width: 32px; height: 32px;
}
.bm-title {
  flex: 1;
  font-size: 18px; font-weight: 700;
  margin: 0;
}
.bm-help {
  width: 28px; height: 28px;
  border-radius: 50%;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  color: var(--sub);
  text-align: center; line-height: 28px;
  font-size: 14px;
  text-decoration: none;
}

.bm-warn {
  background: rgba(244, 91, 115, 0.08);
  border: 1px solid rgba(244, 91, 115, 0.4);
  color: #F45B73;
  padding: 10px 12px;
  border-radius: 8px;
  margin-bottom: 14px;
  font-size: 12px;
}

.bm-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 12px;
}
.bm-card-label {
  font-size: 12px;
  color: var(--sub, #888);
  margin-bottom: 8px;
  font-weight: 500;
}
.bm-input {
  width: 100%;
  padding: 11px 14px;
  border: 1px solid var(--line, #333);
  border-radius: 8px;
  background: var(--bg, #0d0d0f);
  color: var(--text);
  font-size: 16px;
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-weight: 600;
  box-sizing: border-box;
  outline: none;
}
.bm-input:focus { border-color: var(--orange, #f7931a); }
.bm-hint {
  font-size: 11px;
  color: var(--sub, #888);
  margin-top: 6px;
}

.bm-fee-row {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;
  margin-bottom: 8px;
}
.bm-fee-pill {
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px 4px;
  cursor: pointer;
  text-align: center;
  color: var(--text);
}
.bm-fee-pill.active {
  background: rgba(247, 147, 26, 0.15);
  border-color: var(--orange, #f7931a);
}
.bm-fee-label { font-size: 12px; font-weight: 600; }
.bm-fee-rate { font-size: 10px; color: var(--sub); margin-top: 2px; }
.bm-fee-input { font-size: 13px; }

.bm-cost {
  background: rgba(247, 147, 26, 0.04);
  border: 1px dashed rgba(247, 147, 26, 0.3);
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 12px;
}
.bm-cost-row {
  display: flex; justify-content: space-between;
  font-size: 12px;
  padding: 4px 0;
}
.bm-cost-row.total {
  border-top: 1px solid var(--line);
  padding-top: 8px; margin-top: 4px;
  font-size: 13px;
}
.bm-cost-label { color: var(--sub); }

.bm-envelope {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 10px 14px;
  margin-bottom: 14px;
}
.bm-envelope-label {
  font-size: 11px;
  color: var(--sub);
  margin-bottom: 6px;
}
.bm-envelope-content {
  font-size: 11px;
  font-family: 'SF Mono', monospace;
  color: var(--orange, #f7931a);
  background: var(--bg);
  padding: 8px 10px;
  border-radius: 6px;
  margin: 0;
  white-space: pre-wrap;
  word-break: break-all;
}

.bm-error {
  font-size: 12px;
  color: #F45B73;
  background: rgba(244, 91, 115, 0.08);
  padding: 10px 12px;
  border-radius: 8px;
  margin-bottom: 12px;
}

.bm-submit {
  width: 100%;
  padding: 16px;
  background: var(--orange, #F7931A); /* () 橙→粉双色渐变 → 单色橙 (主行动归口品牌) */
  color: #fff;
  border: none;
  border-radius: 12px;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
}
.bm-submit:disabled { opacity: 0.4; cursor: not-allowed; }

.bm-success {
  margin-top: 16px;
  padding: 16px;
  background: rgba(25, 195, 125, 0.08);
  border: 1px solid rgba(25, 195, 125, 0.3);
  border-radius: 12px;
}
.bm-success-icon {
  font-size: 32px; color: #19C37D;
  text-align: center;
}
.bm-success-title {
  font-weight: 700; margin: 6px 0;
  text-align: center;
}
.bm-success-detail {
  margin-top: 12px;
  display: flex; flex-direction: column; gap: 6px;
}
.bm-success-row {
  display: flex; justify-content: space-between;
  font-size: 12px;
  padding: 4px 0;
}
.bm-tx-link {
  color: var(--orange);
  font-family: monospace;
  text-decoration: none;
}
.bm-warn-msg {
  margin-top: 8px;
  font-size: 11px;
  color: #F7931A;
}
</style>
