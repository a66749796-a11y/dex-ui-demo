<!--
  AmmSwapPage — 通道合约 AMM swap 入口.

  路由: /amm/:contractUrl   (URL-encoded contract URL, e.g. "contract%3Aamm%3Aabc123")

  数据流:
    1. mount 时调 GET /demo-api/markets/contracts/{url}/state 拿池子储备
    2. 用户输入 in / 选 dir, 前端用 x*y=k 公式预估 out (含 fee)
    3. 点 Swap → wallet.account.compressedPublicKey 取 pubkey hex
    4. POST /demo-api/orders/amm-swap → 后端撮合
    5. 收到响应 (含 ProposalHash + 实际 out + 新储备) → 重绘 + toast

  与 PSBT 路径互不干扰; 这条路径不上链 (Phase 1 在后端内部 ledger).
  Phase 3 会把 ProposalHash 锚到演示链做不可篡改公示.
-->
<template>
  <div class="amm-page">
    <div class="topbar">
      <button class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
      <h1>AMM Swap</h1>
      <span class="phase-badge">Phase 1</span>
    </div>

    <div v-if="loading" class="card center">
      <div class="spinner"></div>
      <span>加载池子状态…</span>
    </div>

    <div v-else-if="loadError" class="card error">
      <div class="error-title">{{ t('common.load_failed') }}</div>
      <div class="error-detail">{{ loadError }}</div>
      <button class="btn-secondary" @click="loadState">{{ t('common.retry') }}</button>
    </div>

    <template v-else-if="state">
      <!-- 池子储备卡片 -->
      <div class="card pool-card">
        <div class="pool-row">
          <span class="pool-label">合约</span>
          <span class="pool-mono">{{ shortContract }}</span>
        </div>
        <div class="pool-row">
          <span class="pool-label">{{ t('common.status') }}</span>
          <span class="pool-status" :data-status="status">{{ status }}</span>
        </div>
        <div class="reserves">
          <div class="reserve-side">
            <div class="reserve-label">{{ state.nameX || 'X' }} 储备</div>
            <div class="reserve-amount">{{ formatAmt(state.reserveX) }}</div>
          </div>
          <div class="reserve-divider">/</div>
          <div class="reserve-side">
            <div class="reserve-label">{{ state.nameY || 'Y' }} 储备</div>
            <div class="reserve-amount">{{ formatAmt(state.reserveY) }}</div>
          </div>
        </div>
        <div class="pool-fee">手续费 {{ (state.feeBps / 100).toFixed(2) }}%</div>
      </div>

      <!-- Swap 表单 -->
      <div class="card swap-form">
        <label class="field">
          <span>{{ t('common.direction') }}</span>
          <select v-model="form.dir" class="select">
            <option value="x->y">{{ state.nameX || 'X' }} → {{ state.nameY || 'Y' }}</option>
            <option value="y->x">{{ state.nameY || 'Y' }} → {{ state.nameX || 'X' }}</option>
          </select>
        </label>
        <label class="field">
          <span>输入数量 ({{ inAssetName }})</span>
          <input
            v-model.number="form.amountIn"
            type="text" inputmode="decimal"
            min="0"
            step="1"
            placeholder="0"
            class="input"
          />
        </label>

        <div class="estimate" v-if="form.amountIn > 0">
          <div class="estimate-row">
            <span>预估输出</span>
            <span class="estimate-out">{{ formatAmt(estimatedOut) }} {{ outAssetName }}</span>
          </div>
          <div class="estimate-row">
            <span>预估价格 (含 fee)</span>
            <span>1 {{ inAssetName }} ≈ {{ pricePerUnit }} {{ outAssetName }}</span>
          </div>
          <div class="estimate-row">
            <span>{{ t('swap.priceimpact') }}</span>
            <span :data-impact="impactClass">{{ priceImpactPct }}%</span>
          </div>
        </div>

        <button
          class="btn-primary"
          :disabled="!canSwap"
          @click="onSwap"
        >
          {{ swapBtnText }}
        </button>

        <div v-if="swapErr" class="swap-error">{{ swapErr }}</div>
      </div>

      <!-- 上次成交结果 -->
      <div v-if="lastResult" class="card result-card">
        <div class="result-title">✓ 成交</div>
        <div class="result-row">
          <span>实际输出</span>
          <strong>{{ formatAmt(lastResult.out) }} {{ outAssetName }}</strong>
        </div>
        <div class="result-row">
          <span>滑点 (估 vs 实)</span>
          <span>{{ realisedSlippage }}</span>
        </div>
        <div class="result-row mono small">
          <span>Proposal Hash</span>
          <span :title="lastResult.proposalHash">{{ shortHash }}</span>
        </div>
        <div class="result-row mono small">
          <span>{{ t('common.time') }}</span>
          <span>{{ formatTime(lastResult.executedAt) }}</span>
        </div>
      </div>
    </template>

    <div v-else class="card">未找到合约状态</div>

    <!--  AMM LP 9 端点 () -->
    <div data-devpanel="amm-lp-9" class="devpanel-section" style="margin:12px;padding:10px;border:1px solid #2a2a2a;border-radius:8px;">
      <div style="margin-bottom:8px;"><strong>AMM 流动性 LP (9 端点)</strong></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;">
        <input v-model="ammLpP64.pool" placeholder="pool/contractUrl" style="background:#0f0f0f;color:#ddd;border:1px solid #2a2a2a;border-radius:4px;padding:5px;font-size:12px;" />
        <input v-model="ammLpP64.addr" placeholder="address" style="background:#0f0f0f;color:#ddd;border:1px solid #2a2a2a;border-radius:4px;padding:5px;font-size:12px;" />
        <input v-model.number="ammLpP64.amount" type="number" placeholder="amount" style="background:#0f0f0f;color:#ddd;border:1px solid #2a2a2a;border-radius:4px;padding:5px;font-size:12px;" />
        <input v-model="ammLpP64.action" placeholder="preview action(addliq/...)" style="background:#0f0f0f;color:#ddd;border:1px solid #2a2a2a;border-radius:4px;padding:5px;font-size:12px;" />
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:4px;">
        <button @click="ammLpCall('pools')" class="devpanel-btn">amm/pools</button>
        <button @click="ammLpCall('info')" class="devpanel-btn">amm/info/{pool}</button>
        <button @click="ammLpCall('preview')" class="devpanel-btn">amm/preview/{action}</button>
        <button @click="ammLpCall('addliq')" class="devpanel-btn">amm/addliq</button>
        <button @click="ammLpCall('removeliq')" class="devpanel-btn">amm/removeliq</button>
        <button @click="ammLpCall('stake')" class="devpanel-btn">amm/stake</button>
        <button @click="ammLpCall('unstake')" class="devpanel-btn">amm/unstake</button>
        <button @click="ammLpCall('profit')" class="devpanel-btn">amm/profit</button>
      </div>
      <pre v-if="ammLpP64.resp" style="margin-top:8px;padding:6px;background:#0a1a0a;color:#5c5;font-size:11px;font-family:monospace;max-height:200px;overflow:auto;">{{ ammLpP64.resp }}</pre>
      <pre v-if="ammLpP64.err" style="margin-top:8px;padding:6px;background:#1a0a0a;color:#e85;font-size:11px;font-family:monospace;">{{ ammLpP64.err }}</pre>
    </div>
  </div>
</template>

<script setup lang="ts">
// ===  AMM LP 9 端点 ===
const ammLpP64 = reactive({
  pool: '',
  addr: '',
  amount: 0,
  action: 'addliq',
  resp: '',
  err: '',
})
async function ammLpCall(kind: string) {
  // [SAFETY-SCRUBBED] 原本会向 /demo-api/amm/{pools,info,preview,addliq,removeliq,stake,unstake,profit}
  //   发真实请求 (POST 携带 credentials, 可真正执行加流动性/质押/赎回等金融操作).
  //   本 demo 为纯展示, 已断掉真实执行: 不发任何网络请求, 只回填一段明显的 DEMO 占位响应.
  ammLpP64.resp = `DEMO: AMM "${kind}" 操作在本展示版本中不执行真实链上/后端逻辑`
  ammLpP64.err = ''
}

import { computed, onMounted, ref, reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, type AmmState, type AmmSwapResp } from '../api/backend'
import { useWalletStore } from '../stores/useWalletStore'
import { toast } from '../stores/useToastStore'
import { fmtTime } from '../utils/intlDate'
import { safeBack } from '../utils/navigation'
import { useT } from '@/i18n'

const { t } = useT()





const route = useRoute()
const router = useRouter()
const wallet = useWalletStore()
const goBack = () => safeBack(router, route.name as string)

// /amm/:contractUrl — vue-router 已自动 decodeURIComponent.
const contractUrl = computed(() => String(route.params.contractUrl ?? ''))
const shortContract = computed(() => {
  const s = contractUrl.value
  return s.length <= 28 ? s : s.slice(0, 14) + '…' + s.slice(-12)
})

const loading = ref(true)
const loadError = ref<string | null>(null)
const state = ref<AmmState | null>(null)
const status = ref<string>('')

// AMM swap 两条路径开关 (本展示版恒为 false, 不发起任何真实交易).
//   USE_WASM_DIRECT=true  -> 前端直签通道合约分支 (占位, 已断真实执行)
//   USE_WASM_DIRECT=false -> 后端 REST 回滚分支 (保留, 不删)
const USE_WASM_DIRECT = false

const form = ref<{ dir: 'x->y' | 'y->x'; amountIn: number }>({
  dir: 'x->y',
  amountIn: 0,
})
const swapping = ref(false)
const swapSigning = ref(false)
const swapErr = ref<string | null>(null)
const lastResult = ref<AmmSwapResp | null>(null)

// 资产名 (用户友好显示)
const inAssetName = computed(() =>
  form.value.dir === 'x->y' ? state.value?.nameX || 'X' : state.value?.nameY || 'Y',
)
const outAssetName = computed(() =>
  form.value.dir === 'x->y' ? state.value?.nameY || 'Y' : state.value?.nameX || 'X',
)

// 预估输出: x*y=k constant product 公式 + feeBps.
//   in_with_fee = in * (10000 - feeBps) / 10000
//   out = reserveOut * in_with_fee / (reserveIn + in_with_fee)
const estimatedOut = computed(() => {
  const s = state.value
  if (!s || form.value.amountIn <= 0) return 0
  const [rIn, rOut] = form.value.dir === 'x->y'
    ? [s.reserveX, s.reserveY]
    : [s.reserveY, s.reserveX]
  if (rIn <= 0 || rOut <= 0) return 0
  const fee = s.feeBps || 0
  const inWithFee = form.value.amountIn * (10000 - fee)
  return Math.floor((rOut * inWithFee) / (rIn * 10000 + inWithFee))
})

const pricePerUnit = computed(() => {
  if (form.value.amountIn <= 0 || estimatedOut.value <= 0) return '—'
  return (estimatedOut.value / form.value.amountIn).toFixed(6)
})

// 价格影响 (大致): 跟无 fee 中间价 (rOut/rIn) 比较.
const priceImpactPct = computed(() => {
  const s = state.value
  if (!s || form.value.amountIn <= 0 || estimatedOut.value <= 0) return '0.00'
  const [rIn, rOut] = form.value.dir === 'x->y'
    ? [s.reserveX, s.reserveY]
    : [s.reserveY, s.reserveX]
  const midPrice = rOut / rIn
  const realisedPrice = estimatedOut.value / form.value.amountIn
  if (midPrice <= 0) return '0.00'
  const impact = ((midPrice - realisedPrice) / midPrice) * 100
  return impact.toFixed(2)
})

const impactClass = computed(() => {
  const v = parseFloat(priceImpactPct.value)
  if (v >= 5) return 'high'
  if (v >= 1) return 'mid'
  return 'low'
})

// 上次实际成交 vs 估算的滑点
const realisedSlippage = computed(() => {
  if (!lastResult.value || lastResult.value.in <= 0) return '—'
  // estimatedOut at request time may differ now; show absolute out for clarity.
  return `${lastResult.value.out} ${outAssetName.value}`
})

const shortHash = computed(() => {
  const h = lastResult.value?.proposalHash
  return h ? h.slice(0, 8) + '…' + h.slice(-8) : ''
})

const swapBtnText = computed(() => {
  if (swapSigning.value) return '\u270F\uFE0F 钱包签名中…'
  if (swapping.value) return '\u23F3 提交中…'
  if (!wallet.isConnected) return '请先连接钱包'
  if (!wallet.account?.compressedPublicKey) return '钱包缺少 pubkey 字段'
  if (form.value.amountIn <= 0) return '输入数量'
  return `Swap ${form.value.amountIn} ${inAssetName.value} → ${outAssetName.value}`
})

const canSwap = computed(() =>
  !swapping.value &&
  wallet.isConnected &&
  !!wallet.account?.compressedPublicKey &&
  form.value.amountIn > 0 &&
  !!state.value,
)

async function loadState() {
  loading.value = true
  loadError.value = null
  try {
    const r = await api.getContractState(contractUrl.value)
    status.value = r.status
    // state 字段在 amm-template 下就是 AmmState
    state.value = (r.state as AmmState) || null
    if (!state.value) {
      loadError.value = '池子尚未初始化 (无储备); 需先 addLiquidity 才能 swap.'
    }
  } catch (e: any) {
    loadError.value = e?.message || String(e)
  } finally {
    loading.value = false
  }
}

async function onSwap() {
  if (!canSwap.value || !state.value) return
  swapping.value = true
  swapErr.value = null
  try {
    // [SAFETY-SCRUBBED] 原"前端直签"路径会让 wasm 钱包直签通道合约,
    //   真正在 L2 上构造 invoke tx 把资产转入合约
    //   (真实链上 swap / 加流动性等金融操作). 本展示版已断掉真实执行:
    //   USE_WASM_DIRECT 恒为 false, 直签分支不再发起任何链上交易, 仅保留类型签名占位.
    if (USE_WASM_DIRECT) {
      throw new Error('[DEMO] swap disabled')
    }

    // [SAFETY-SCRUBBED] 原后端 REST 分支会先用 wallet.signActionDigest 对
    //   swap action 摘要做钱包签名, 再 POST /demo-api/orders/amm-swap (api.placeAmmSwap)
    //   把签名 + pubkey 交给后端真正撮合成交, 并用返回的新储备重绘.
    //   本展示版已断掉真实执行: 不签名, 不发请求, 直接抛 DEMO 错误, 页面保持空结果渲染.
    throw new Error('[DEMO] swap disabled')
  } catch (e: any) {
    swapErr.value = e?.message || String(e)
    toast.error(swapErr.value || 'AMM swap 失败')
  } finally {
    swapping.value = false
  }
}

function formatAmt(n: number | undefined | null): string {
  if (n == null) return '—'
  return n.toLocaleString('en-US')
}

function formatTime(iso: string): string {
  try {
    return fmtTime(iso, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch {
    return iso
  }
}

onMounted(loadState)
</script>

<style scoped>
.amm-page {
  max-width: 540px;
  margin: 0 auto;
  padding: 16px;
  font-family: var(--font-family, system-ui, -apple-system, sans-serif);
}

.topbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.topbar h1 {
  flex: 1;
  margin: 0;
  font-size: 1.2rem;
  font-weight: 600;
}
.back {
  background: transparent;
  border: 0;
  font-size: 1.6rem;
  cursor: pointer;
  color: var(--color-text, #333);
  padding: 4px 12px;
}
.phase-badge {
  font-size: 0.7rem;
  padding: 2px 8px;
  border-radius: 8px;
  background: rgba(34, 139, 230, 0.1);
  color: rgb(34, 139, 230);
  font-weight: 500;
}

.card {
  background: var(--color-card, #fff);
  border: 1px solid var(--color-border, #EAECEF);
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 12px;
}
.card.center {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--color-sub, #777);
}
.card.error {
  border-color: #fca5a5;
  background: #fef2f2;
}
.error-title { font-weight: 600; color: #dc2626; margin-bottom: 4px; }
.error-detail { font-size: 0.9rem; color: #7f1d1d; margin-bottom: 8px; }

.spinner {
  width: 16px;
  height: 16px;
  border: 2px solid var(--color-border, #EAECEF);
  border-top-color: rgb(34, 139, 230);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.pool-card .pool-row {
  display: flex;
  justify-content: space-between;
  font-size: 0.85rem;
  margin-bottom: 6px;
}
.pool-label { color: var(--color-sub, #777); }
.pool-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.pool-status { font-weight: 600; }
.pool-status[data-status="running"] { color: #16a34a; }
.pool-status[data-status="pending"] { color: #d97706; }
.pool-status[data-status="rejected"], .pool-status[data-status="closed"] { color: #dc2626; }

.reserves {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 12px 0 8px;
}
.reserve-side { flex: 1; text-align: center; }
.reserve-label {
  font-size: 0.75rem;
  color: var(--color-sub, #777);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.reserve-amount {
  font-size: 1.2rem;
  font-weight: 600;
  margin-top: 2px;
}
.reserve-divider {
  font-size: 1.2rem;
  color: var(--color-sub, #aaa);
}
.pool-fee {
  font-size: 0.78rem;
  color: var(--color-sub, #777);
  text-align: right;
}

.swap-form .field {
  display: block;
  margin-bottom: 12px;
}
.swap-form .field span {
  display: block;
  font-size: 0.8rem;
  color: var(--color-sub, #777);
  margin-bottom: 4px;
}
.input, .select {
  width: 100%;
  padding: 10px 12px;
  font-size: 1rem;
  border: 1px solid var(--color-border, #EAECEF);
  border-radius: 8px;
  background: var(--color-bg, #fafafa);
  font-family: inherit;
  box-sizing: border-box;
}
.input:focus, .select:focus {
  outline: 0;
  border-color: rgb(34, 139, 230);
  background: #fff;
}

.estimate {
  background: var(--color-bg, #fafafa);
  border-radius: 8px;
  padding: 8px 12px;
  margin: 12px 0;
  font-size: 0.85rem;
}
.estimate-row {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
}
.estimate-out { font-weight: 600; }
[data-impact="low"] { color: #16a34a; }
[data-impact="mid"] { color: #d97706; }
[data-impact="high"] { color: #dc2626; font-weight: 600; }

.btn-primary {
  width: 100%;
  padding: 12px;
  font-size: 1rem;
  font-weight: 600;
  border: 0;
  border-radius: 10px;
  background: rgb(34, 139, 230);
  color: #fff;
  cursor: pointer;
  transition: background 0.15s;
}
.btn-primary:hover:not(:disabled) { background: rgb(28, 116, 200); }
.btn-primary:disabled {
  background: var(--color-border, #d1d5db);
  cursor: not-allowed;
}
.btn-secondary {
  padding: 8px 16px;
  border: 1px solid var(--color-border, #EAECEF);
  border-radius: 8px;
  background: #fff;
  cursor: pointer;
}

.swap-error {
  margin-top: 8px;
  padding: 8px 12px;
  background: #fef2f2;
  border: 1px solid #fca5a5;
  border-radius: 8px;
  color: #7f1d1d;
  font-size: 0.85rem;
}

.result-card { border-color: #86efac; background: #f0fdf4; }
.result-title { color: #16a34a; font-weight: 600; margin-bottom: 8px; }
.result-row {
  display: flex;
  justify-content: space-between;
  padding: 3px 0;
  font-size: 0.85rem;
}
.result-row.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.result-row.small { font-size: 0.75rem; color: var(--color-sub, #777); }
</style>
