<!--
  OrderBookMatchPage — 订单簿撮合页 (demo 占位实现).

  路由: /orderbook-match/:pair
        :pair 是 URL-encoded 的 "asset_a:asset_b" (按字母序), 例如
        "token-x:base" or "base:quote".

  数据流 (demo / mock-contract):
    1. mount: 拉取首屏快照 (demo 下为空数据)
    2. WS 订阅 orderbook 主题 → 事件触发后重拉一次 (demo 不连真实后端)
    3. 30s fallback 轮询 — WS 断线时仍能保新鲜度
    4. Maker 路径: 提交 form → demo 占位, 不部署任何合约
    5. Taker 路径: 点 row 的 Fill 按钮 → demo 占位

  通用订单簿 UI 占位; 不绑定任何特定链 / 合约 / 钱包实现.
-->

<template>
  <div class="ob-page" :class="{ 'is-embedded': embedded }">
    <!-- Topbar 仅独立路由页 (route mode) 显示; inline 嵌入 TradePage 时父级已有顶栏, 隐藏避免重复. -->
    <div v-if="!embedded" class="topbar">
      <button class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
      <h1>{{ t('obMatch.title', { pair: displayPair }) }}</h1>
      <span class="phase-badge">{{ t('obMatch.phase_badge') }}</span>
    </div>

    <!-- 撮合页: 资产信息卡 (Topbar 下方) -->
    <AssetInfoCardMatch
      :ticker="assetA"
      :contract-url="firstContractUrl"
    />

    <!-- Maker 挂单表单 -->
    <div class="card maker-form">
      <div class="form-title">{{ t('obMatch.form_title') }}</div>
      <div class="form-row">
        <label class="field">
          <span>{{ t('common.direction') }}</span>
          <select v-model="form.side" class="select">
            <option value="sell">{{ t('obMatch.side_sell', { asset: assetA }) }}</option>
            <option value="buy">{{ t('obMatch.side_buy', { asset: assetA }) }}</option>
          </select>
        </label>
        <label class="field">
          <span>{{ t('obMatch.price_label', { unit: priceUnit }) }}</span>
          <!-- 撮合页: 快速选价按钮 (price input 上方) -->
          <QuickPriceButtons
            :price="form.price"
            :sell-depth="sellDepth"
            :buy-depth="buyDepth"
            :price-of="priceOf"
            @update:price="(v) => (form.price = v)"
          />
          <input
            v-model.number="form.price"
            type="text" inputmode="decimal"
            min="0"
            step="any"
            placeholder="0.0"
            class="input"
          />
        </label>
        <label class="field">
          <span>{{ t('obMatch.amount_label', { asset: assetA }) }}</span>
          <input
            v-model.number="form.amount"
            type="text" inputmode="decimal"
            min="0"
            step="1"
            placeholder="0"
            class="input"
          />
        </label>
      </div>
      <div class="form-row">
        <label class="field expiry">
          <span>{{ t('obMatch.expiry_label') }}</span>
          <input
            v-model.number="form.endBlock"
            type="text" inputmode="decimal"
            min="0"
            placeholder="0"
            class="input"
          />
        </label>
        <button class="btn-primary place-btn" :disabled="!canPlace" @click="onPlace">
          {{ placeBtnText }}
        </button>
      </div>
      <div v-if="form.amount > 0 && form.price > 0" class="preview">
        {{ t('obMatch.preview_lock') }} <strong>{{ formatAmt(deployPreview.sellAmount) }} {{ deployPreview.sellAsset }}</strong>
        {{ t('obMatch.preview_recv') }} <strong>{{ formatAmt(deployPreview.buyAmount) }} {{ deployPreview.buyAsset }}</strong>
      </div>
      <div v-if="placeErr" class="error-banner">{{ placeErr }}</div>
    </div>

    <!-- 撮合页: 内嵌迷你 K 线 (book-card 之前) -->
    <div class="card kline-card">
      <div class="kline-title">{{ assetA }} / {{ assetB }} · K线</div>
      <KlineMiniChart :symbol="`${assetA}:${assetB}`" />
    </div>

    <!-- 订单簿 -->
    <div class="card book-card">
      <div class="book-header">
        <span class="book-title">{{ t('obMatch.book_title', { n: orders.length }) }}</span>
        <!-- 数据源标识 — 演示数据源 -->
        <span class="source-badge" :data-source="dataSource">
          {{ dataSource === 'chain' ? '链上合约直读' : '缓存' }}
        </span>
        <button class="btn-secondary refresh-btn" @click="loadBook" :disabled="loading">
          {{ loading ? t('obMatch.btn_refreshing') : t('obMatch.btn_refresh') }}
        </button>
      </div>

      <div v-if="loadError" class="error-banner">{{ loadError }}</div>

      <div v-if="orders.length === 0 && !loading && !loadError" class="empty">
        {{ t('obMatch.empty') }}
      </div>

      <div v-else class="book-list">
        <div class="book-row book-head">
          <span>{{ t('common.direction') }}</span>
          <span>{{ t('common.price') }}</span>
          <span>{{ t('obMatch.col_remaining') }}</span>
          <span>{{ t('common.filled') }}</span>
          <span>{{ t('common.action') }}</span>
        </div>

        <!-- 撮合页: 卖盘上段 (ask, 升序) -->
        <div
          v-for="o in sellDepth"
          :key="o.contractUrl"
          class="book-row clickable depth-sell"
          :class="{ 'is-mine': isMine(o), 'is-selected': selectedOrder?.contractUrl === o.contractUrl }"
          @click="selectOrder(o)"
        >
          <span class="side-badge" :data-side="orderSide(o)">{{ t('obMatch.side_short_sell') }}</span>
          <span class="mono">{{ formatPrice(o) }}</span>
          <span class="mono">{{ formatAmt(o.sellRemaining) }} / {{ formatAmt(o.sellAmount) }}</span>
          <span class="mono small">{{ percentFilled(o) }}%</span>
          <span>
            <button
              class="btn-fill"
              :disabled="!canFill(o) || filling === o.contractUrl"
              @click.stop="onFill(o)"
            >
              {{ filling === o.contractUrl ? '…' : isMine(o) ? t('obMatch.btn_self_order') : 'Fill' }}
            </button>
          </span>
        </div>

        <!-- 撮合页: spread 行 (bestAsk - bestBid) -->
        <div v-if="bestAsk > 0 && bestBid > 0" class="book-row spread-row">
          <span class="spread-label">{{ t('obMatch.spread') }}</span>
          <span class="mono">{{ spread.toFixed(6) }}</span>
          <span class="mono small">({{ spreadPercent }}%)</span>
          <span></span>
          <span></span>
        </div>

        <!-- 撮合页: 买盘下段 (bid, 降序) -->
        <div
          v-for="o in buyDepth"
          :key="o.contractUrl"
          class="book-row clickable depth-buy"
          :class="{ 'is-mine': isMine(o), 'is-selected': selectedOrder?.contractUrl === o.contractUrl }"
          @click="selectOrder(o)"
        >
          <span class="side-badge" :data-side="orderSide(o)">{{ t('obMatch.side_short_buy') }}</span>
          <span class="mono">{{ formatPrice(o) }}</span>
          <span class="mono">{{ formatAmt(o.sellRemaining) }} / {{ formatAmt(o.sellAmount) }}</span>
          <span class="mono small">{{ percentFilled(o) }}%</span>
          <span>
            <button
              class="btn-fill"
              :disabled="!canFill(o) || filling === o.contractUrl"
              @click.stop="onFill(o)"
            >
              {{ filling === o.contractUrl ? '…' : isMine(o) ? t('obMatch.btn_self_order') : 'Fill' }}
            </button>
          </span>
        </div>
      </div>
    </div>

    <!-- 最近成交 / 最近挂单结果 -->
    <div v-if="lastDeploy" class="card result-card">
      <div class="form-title">{{ t('order.listed_success') }}</div>
      <div class="result-row">
        <span>{{ t('obMatch.contract_label') }}</span>
        <span class="mono small" :title="lastDeploy.contractUrl">{{ shortContract(lastDeploy.contractUrl) }}</span>
      </div>
      <div class="result-row">
        <span>{{ t('common.direction') }}</span>
        <strong>{{ lastDeploy.side === 'sell' ? t('obMatch.side_short_sell') : t('obMatch.side_short_buy') }} {{ assetA }}</strong>
      </div>
      <div class="result-row mono small">
        <span>Proposal Hash</span>
        <span :title="lastDeploy.proposalHash">{{ shortHash(lastDeploy.proposalHash) }}</span>
      </div>
    </div>

    <!-- 5 阶段状态视图 (订单生命周期可视化) -->
    <div v-if="selectedOrder" class="card stages-card">
      <div class="stages-head">
        <h2>5 阶段 · <span class="mono small">{{ shortContract(selectedOrder.contractUrl) }}</span></h2>
        <button class="btn-secondary sm" :disabled="loadingState" @click="refreshSelectedState">
          {{ loadingState ? '读取中…' : '刷新状态' }}
        </button>
      </div>
      <ol class="stages">
        <li
          v-for="(s, i) in stages"
          :key="s.key"
          class="stage"
          :data-phase="s.phase"
        >
          <div class="stage-idx">{{ i + 1 }}</div>
          <div class="stage-body">
            <div class="stage-title">
              <span>{{ s.title }}</span>
              <span class="stage-phase" :data-phase="s.phase">{{ phaseLabel(s.phase) }}</span>
            </div>
            <div class="stage-desc">{{ s.desc }}</div>
            <div v-if="s.meta" class="stage-meta mono">{{ s.meta }}</div>
          </div>
        </li>
      </ol>
      <div v-if="lastProposalHash" class="anchor-hint">
        最近一次 Proposal 哈希 (Phase 3 锚定依据):
        <span class="mono small">{{ shortHash(lastProposalHash) }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, onActivated, onDeactivated, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  api,
  isLimitOrderMatchPending,
  type ContractStateResp,
  type LimitOrderMatchApiResp,
  type LimitOrderMatchResp,
  type OrderConfirmedWsData,
  type OrderFailedWsData,
  type SwapOrderSummary,
  type SwapState,
} from '../api/backend'
import { wsClient, type WsMessage } from '../api/ws'
import { useWalletStore } from '../stores/useWalletStore'
import { toast } from '../stores/useToastStore'
import { safeBack } from '../utils/navigation'
import { useT } from '@/i18n'
// 撮合页: 官方对齐组件 (K 线 / 快价 / 资产卡), 双段单簿就地拆.
import KlineMiniChart from '@/components/KlineMiniChart.vue'
import QuickPriceButtons from '@/components/QuickPriceButtons.vue'
import AssetInfoCardMatch from '@/components/AssetInfoCardMatch.vue'

const { t } = useT()





// 既能作为路由页 (/orderbook-match/:pair), 也能作为 TradePage 内嵌组件
//   传 prop 形如 "token-x:base". `embedded` 控制是否隐藏自带 topbar.
const props = defineProps<{
  pair?: string
  embedded?: boolean
}>()

const route = useRoute()
const router = useRouter()
const goBack = () => safeBack(router, route.name as string)
const wallet = useWalletStore()

// /orderbook-match/:pair  e.g. "rune-x:sat"
// pair 用冒号分隔的两个 asset 名,字母序在后端归一. 前端把第一个当 "assetA".
// 优先 props (inline 嵌入), 否则 route.params (独立路由).
const pairParam = computed(() => {
  if (props.pair) return props.pair
  return String(route.params.pair ?? '')
})
//  reactivity fix: 原实现是 `const [assetA, assetB] = computed(...).value`,
// 在 module init 时就拆出了常量, prop 变 (例如 TradePage 切 pair) 后不会重计.
// 改为 computed ref, 脚本侧用 `.value`, 模板侧 Vue 自动 unwrap.
const pairParts = computed(() => {
  const parts = pairParam.value.split(':')
  return parts.length === 2 ? parts : ['', '']
})
const assetA = computed(() => pairParts.value[0])
const assetB = computed(() => pairParts.value[1])

const displayPair = computed(() => `${assetA.value} / ${assetB.value}`)
const priceUnit = computed(() => assetB.value || '?')

// 后端 WS topic 用字母序的 pair-key, 我们前端的 :pair 路由参数也是按这个约定
// 已经是 alphabetical, 直接拼即可.
const wsTopic = computed(() => `orderbook.match.${assetA.value}:${assetB.value}`)

// -----------------------------------------------------------------------------
// Order book read
// -----------------------------------------------------------------------------
const loading = ref(false)
const loadError = ref<string | null>(null)
const orders = ref<SwapOrderSummary[]>([])
let pollHandle: ReturnType<typeof setInterval> | null = null

// 撮合页订单簿数据源开关 (demo 占位).
// demo 永不直读任何真实链/节点, 强制走 mock/兜底路径 (后端在 demo 未配置).
const USE_CHAIN_DIRECT = false
// 数据源标识: chain = 链上直读(占位), pg = 缓存数据源. UI 头条会显示.
const dataSource = ref<'chain' | 'pg'>('pg')

// 链上深度信息的通用形状 (demo 占位类型):
//   { Price, Amt, Value } — 价格 / 数量 / 计价值
interface ChainDepthInfo {
  Price?: string; Amt?: string; Value?: number
  // 兼容小写写法
  price?: string; amt?: string; value?: number
}
// 链上 status 解析类型原供 loadBookFromChain 用, demo 该链路已断开, 类型随之移除。

// 把链上 DepthInfo 拼成 SwapOrderSummary-like 对象, 喂给后续 sellDepth/buyDepth computed.
// 链上深度只有 (价格, 数量, 聪值), 没有 maker / contractUrl / sellAmount / buyAmount, 用占位拼出来:
//   - sellAmount = sellRemaining = Amt    (链上没有"原始挂单量", 当前剩余就当原始, 显示 100% 待成交)
//   - buyAmount  = Amt * Price            (让 formatPrice = buyAmount/sellAmount 回出 Price)
//   - contractUrl 用合成串当 Vue :key, 不参与撮合
//   - maker = 'chain' 占位 (isMine 永远 false → "本人订单" 在链上模式无法识别)
function depthToSummary(
  d: ChainDepthInfo,
  side: 'sell' | 'buy',
  ticker: string,
  idx: number,
): SwapOrderSummary {
  const priceStr = d.Price ?? d.price ?? '0'
  const amtStr = d.Amt ?? d.amt ?? '0'
  const price = Number(priceStr) || 0
  const amt = Number(amtStr) || 0
  // sell 单 = 卖 assetA 换 assetB; buy 单 = 用 assetB 换 assetA
  const sellAsset = side === 'sell' ? assetA.value : assetB.value
  const buyAsset = side === 'sell' ? assetB.value : assetA.value
  const sellAmount = side === 'sell' ? amt : amt * price
  const buyAmount = side === 'sell' ? amt * price : amt
  return {
    contractUrl: `mock-contract:${ticker}#${side}#${idx}`,
    maker: 'chain',
    sellAsset,
    buyAsset,
    sellAmount,
    buyAmount,
    sellRemaining: sellAmount,
    status: 'open',
  } as unknown as SwapOrderSummary
}

// 链上直读 (demo 占位): demo 不连任何真实链/节点/钱包, 直接返回 false → loadBook 走 mock/兜底路径。
async function loadBookFromChain(): Promise<boolean> {
  void depthToSummary
  return false
}

async function loadBook() {
  loading.value = true
  loadError.value = null
  try {
    // 优先走链上直读 (demo 占位, 永远 false)
    if (USE_CHAIN_DIRECT) {
      try {
        const ok = await loadBookFromChain()
        if (ok) return
      } catch (chainErr: any) {
        console.warn('链上直读失败, 回退缓存:', chainErr?.message || chainErr)
      }
    }
    // 兜底路径: 缓存数据源 (链上不可用时)
    // listOrderBookMatch 接受 sell/buy 任意一对; 不带过滤会返回所有,
    // 我们这里筛选两个方向的挂单 — 即 sellAsset∈{a,b} 且 buyAsset∈{a,b}.
    // 简化: 先按 (sell=a, buy=b) 拉一次,再按 (sell=b, buy=a) 合并.
    const [resA, resB] = await Promise.all([
      api.listOrderBookMatch({ sell: assetA.value, buy: assetB.value, status: 'open' }),
      api.listOrderBookMatch({ sell: assetB.value, buy: assetA.value, status: 'open' }),
    ])
    orders.value = [...resA.orders, ...resB.orders]
    dataSource.value = 'pg'
  } catch (e: any) {
    loadError.value = e?.message || String(e)
  } finally {
    loading.value = false
  }
}

// 从订单的资产关系算出 user-facing "side":
// sellAsset == assetA → maker 卖出 assetA → "sell"
// sellAsset == assetB → maker 想换回 assetA → "buy"
function orderSide(o: SwapOrderSummary): 'sell' | 'buy' {
  return o.sellAsset === assetA.value ? 'sell' : 'buy'
}

// 价格 = buyAmount / sellAmount, 但 "卖" 和 "买" 单位不同:
//   sell side  (卖 A 换 B): price = B per A = buyAmount / sellAmount
//   buy  side  (用 B 换 A): price = B per A = sellAmount / buyAmount
function formatPrice(o: SwapOrderSummary): string {
  if (o.sellAmount <= 0 || o.buyAmount <= 0) return '—'
  const num = orderSide(o) === 'sell' ? o.buyAmount : o.sellAmount
  const den = orderSide(o) === 'sell' ? o.sellAmount : o.buyAmount
  return (num / den).toFixed(6)
}

function percentFilled(o: SwapOrderSummary): string {
  if (o.sellAmount <= 0) return '0'
  const filled = o.sellAmount - o.sellRemaining
  return ((filled / o.sellAmount) * 100).toFixed(1)
}

// 撮合页: priceOf 提取为纯函数 — 供 QuickPriceButtons / sellDepth / buyDepth 复用.
// 返回数值 (formatPrice 返回字符串, 这里要数值用于排序 / 比大小).
function priceOf(o: SwapOrderSummary): number {
  if (o.sellAmount <= 0 || o.buyAmount <= 0) return 0
  const num = orderSide(o) === 'sell' ? o.buyAmount : o.sellAmount
  const den = orderSide(o) === 'sell' ? o.sellAmount : o.buyAmount
  return num / den
}

// 撮合页: 双段单簿 — 卖单按价格升序, 买单按价格降序.
// 官方 DepthPanel 风格: 卖盘在上 (ask), 买盘在下 (bid), 中间一行 spread.
const sellDepth = computed(() => {
  return [...orders.value]
    .filter((o) => o.sellRemaining > 0 && orderSide(o) === 'sell' && priceOf(o) > 0)
    .sort((a, b) => priceOf(a) - priceOf(b))
})

const buyDepth = computed(() => {
  return [...orders.value]
    .filter((o) => o.sellRemaining > 0 && orderSide(o) === 'buy' && priceOf(o) > 0)
    .sort((a, b) => priceOf(b) - priceOf(a))
})

// 兼容老代码 (其他地方 grep displayOrders 还能 work).
const displayOrders = computed(() => [...sellDepth.value, ...buyDepth.value])

// spread 行用的最佳报价
const bestAsk = computed(() => (sellDepth.value.length ? priceOf(sellDepth.value[0]) : 0))
const bestBid = computed(() => (buyDepth.value.length ? priceOf(buyDepth.value[0]) : 0))
const spread = computed(() => (bestAsk.value && bestBid.value ? bestAsk.value - bestBid.value : 0))
const spreadPercent = computed(() =>
  bestAsk.value && bestBid.value ? ((spread.value / bestAsk.value) * 100).toFixed(2) : '0.00'
)

// 资产卡用的合约 URL (首条订单作为代表, 等 U-BE-2 资产元数据接口出来后切元数据)
const firstContractUrl = computed(() => {
  if (sellDepth.value.length) return sellDepth.value[0].contractUrl
  if (buyDepth.value.length) return buyDepth.value[0].contractUrl
  return ''
})

function isMine(o: SwapOrderSummary): boolean {
  return !!wallet.account?.address && o.maker === wallet.account.address
}

// -----------------------------------------------------------------------------
// Maker: place limit order
// -----------------------------------------------------------------------------
const form = ref<{
  side: 'sell' | 'buy'
  price: number
  amount: number
  endBlock: number | null
}>({
  side: 'sell',
  price: 0,
  amount: 0,
  endBlock: null,
})
const placing = ref(false)
const signing = ref(false)
const placeErr = ref<string | null>(null)
const lastDeploy = ref<LimitOrderMatchResp | null>(null)

// .4 async-ack pattern 跟踪
const pendingId = ref<string | null>(null)
const pendingTopic = ref<string | null>(null)
let pendingWsUnsub: (() => void) | null = null
let pendingTimer: ReturnType<typeof setTimeout> | null = null
const PENDING_TIMEOUT_MS = 30_000

function cleanupPending() {
  if (pendingWsUnsub) { pendingWsUnsub(); pendingWsUnsub = null }
  if (pendingTimer) { clearTimeout(pendingTimer); pendingTimer = null }
  pendingId.value = null
  pendingTopic.value = null
  placing.value = false
}

// 把用户输入的 (price, amount, side) 拆成 (sellAsset, buyAsset, sellAmount, buyAmount).
// price 永远以 assetB-per-assetA 表达.
const deployPreview = computed(() => {
  const p = form.value.price
  const a = form.value.amount
  if (p <= 0 || a <= 0) {
    return { sellAsset: assetA.value, buyAsset: assetB.value, sellAmount: 0, buyAmount: 0 }
  }
  if (form.value.side === 'sell') {
    // 卖 A 换 B: 锁 A * 1, 收 A * price 个 B.
    return {
      sellAsset: assetA.value,
      buyAsset: assetB.value,
      sellAmount: Math.floor(a),
      buyAmount: Math.floor(a * p),
    }
  }
  // 买 A: 锁 (A * price) 个 B, 收 A 个 A.
  return {
    sellAsset: assetB.value,
    buyAsset: assetA.value,
    sellAmount: Math.floor(a * p),
    buyAmount: Math.floor(a),
  }
})

const canPlace = computed(
  () =>
    !placing.value &&
    wallet.isConnected &&
    !!wallet.account?.compressedPublicKey &&
    form.value.price > 0 &&
    form.value.amount > 0,
)

const placeBtnText = computed(() => {
  if (signing.value) return t('obMatch.btn_signing')
  if (pendingId.value) return '等待共签确认…'
  if (placing.value) return t('obMatch.btn_deploying')
  if (!wallet.isConnected) return t('obMatch.btn_need_wallet')
  if (!wallet.account?.compressedPublicKey) return t('obMatch.btn_need_pubkey')
  return form.value.side === 'sell'
    ? t('obMatch.btn_place_sell', { amount: form.value.amount, asset: assetA.value })
    : t('obMatch.btn_place_buy', { amount: form.value.amount, asset: assetA.value })
})

// 直签合约下单开关 (demo 占位).
// demo 永不走钱包直签真实合约下单, 强制 false → 走兜底占位 (demo 未配置后端).
const USE_WASM_DIRECT = false

async function onPlace() {
  if (!canPlace.value) return
  placing.value = true
  placeErr.value = null
  if (pendingId.value) cleanupPending()
  let acceptedAsPending = false
  try {
    const dp = deployPreview.value
    if (dp.sellAmount <= 0 || dp.buyAmount <= 0) {
      throw new Error(t('obMatch.err_amount_too_small'))
    }

    if (USE_WASM_DIRECT) {
      // ---- 直签合约下单路径 (demo 已禁用) ----
      // demo 不连接任何真实钱包 / 合约, 也不发起任何链上下单调用.
      throw new Error('[DEMO] disabled')
    }

    // ---- 兜底下单路径 (USE_WASM_DIRECT=false, demo 占位) ----
    const pubkey = wallet.account!.compressedPublicKey!.replace(/^0x/i, '')
    // Phase C: sign the deploy action digest (wallet returns DER hex or undefined in lenient mode).
    const deployParams: Record<string, unknown> = {
      sellAsset: dp.sellAsset,
      buyAsset: dp.buyAsset,
      sellAmount: dp.sellAmount,
      buyAmount: dp.buyAmount,
    }
    if (form.value.endBlock && form.value.endBlock > 0) {
      deployParams.endBlock = form.value.endBlock
    }
    let sigHex: string | undefined
    try {
      signing.value = true
      sigHex = await wallet.signActionDigest('', 'deploy:swap', deployParams)
    } catch (sigErr: any) {
      throw new Error(t('obMatch.err_sign_failed', { msg: sigErr?.message || sigErr }))
    } finally {
      signing.value = false
    }
    const resp: LimitOrderMatchApiResp = await api.placeLimitOrderMatch({
      side: form.value.side,
      sell_asset: dp.sellAsset,
      buy_asset: dp.buyAsset,
      sell_amount: dp.sellAmount,
      buy_amount: dp.buyAmount,
      end_block: form.value.endBlock || 0,
      pubkey_hex: pubkey,
      sig_hex: sigHex,
    })

    if (isLimitOrderMatchPending(resp)) {
      // .4 async-ack: 后端 5-50ms ack + WS push order_confirmed
      acceptedAsPending = true
      pendingId.value = resp.pending_id
      pendingTopic.value = resp.subscribe_topic
      toast.info('下单已接收 (< 50ms ack),共签中…')
      pendingWsUnsub = wsClient.subscribe(resp.subscribe_topic, (msg) => {
        const data = (msg.data || {}) as OrderConfirmedWsData & OrderFailedWsData
        if (data.pending_id && data.pending_id !== pendingId.value) return
        if (msg.type === 'order_confirmed') {
          const confirmed: LimitOrderMatchResp = {
            contractUrl: data.contractUrl || '',
            side: (data.side as 'sell' | 'buy') || form.value.side,
            sellAsset: data.sellAsset || dp.sellAsset,
            buyAsset: data.buyAsset || dp.buyAsset,
            sellAmount: data.sellAmount ?? dp.sellAmount,
            buyAmount: data.buyAmount ?? dp.buyAmount,
            endBlock: data.endBlock,
            proposalHash: data.proposalHash || '',
            deployedAt: data.deployedAt || new Date().toISOString(),
          }
          lastDeploy.value = confirmed
          lastProposalHash.value = confirmed.proposalHash
          toast.success(t('obMatch.toast_placed', { url: confirmed.contractUrl }))
          form.value = { side: form.value.side, price: 0, amount: 0, endBlock: null }
          void loadBook().then(() => {
            const fresh = orders.value.find((x) => x.contractUrl === confirmed.contractUrl)
            if (fresh) selectOrder(fresh)
          })
          cleanupPending()
        } else if (msg.type === 'order_failed') {
          const errMsg = data.error || data.message || t('obMatch.err_place_failed')
          placeErr.value = errMsg
          toast.error(errMsg)
          cleanupPending()
          void loadBook()
        }
      })
      pendingTimer = setTimeout(() => {
        if (pendingId.value === resp.pending_id) {
          placeErr.value = '下单超时 (30s 未收到共签确认)'
          toast.error(placeErr.value)
          cleanupPending()
          void loadBook()
        }
      }, PENDING_TIMEOUT_MS)
      return
    }

    // sync 老路径
    lastDeploy.value = resp
    lastProposalHash.value = resp.proposalHash || ''
    toast.success(t('obMatch.toast_placed', { url: resp.contractUrl }))
    await loadBook()
    const fresh = orders.value.find((x) => x.contractUrl === resp.contractUrl)
    if (fresh) selectOrder(fresh)
    form.value = { side: form.value.side, price: 0, amount: 0, endBlock: null }
  } catch (e: any) {
    placeErr.value = e?.message || String(e)
    toast.error(placeErr.value || t('obMatch.err_place_failed'))
  } finally {
    if (!acceptedAsPending) placing.value = false
  }
}

// -----------------------------------------------------------------------------
// Taker: fill an existing order
// -----------------------------------------------------------------------------
const filling = ref<string>('')

function canFill(o: SwapOrderSummary): boolean {
  return (
    wallet.isConnected &&
    !!wallet.account?.compressedPublicKey &&
    !isMine(o) &&
    o.sellRemaining > 0
  )
}

async function onFill(o: SwapOrderSummary) {
  if (!canFill(o)) return
  // 简化: 直接把 buyAmount 全押,后端会按 sellRemaining 自动 cap + refund.
  // 真实 UI 应该让用户选择填充数量; 这里 v0 实现.
  const buyIn = o.buyAmount
  filling.value = o.contractUrl
  try {
    const pubkey = wallet.account!.compressedPublicKey!.replace(/^0x/i, '')
    // Phase C: sign the fill action digest.
    let sigHex: string | undefined
    try {
      sigHex = await wallet.signActionDigest(o.contractUrl, 'fill', { buyIn })
    } catch (sigErr: any) {
      toast.error(t('obMatch.err_fill_sign', { msg: sigErr?.message || sigErr }))
      return
    }
    const resp = await api.placeSwapFill({
      contract_url: o.contractUrl,
      buy_in: buyIn,
      pubkey_hex: pubkey,
      sig_hex: sigHex,
    })
    lastProposalHash.value = resp.proposalHash || ''
    toast.success(t('obMatch.toast_filled', { out: resp.sellOut, asset: o.sellAsset }))
    // Fill 后把该订单 select 起来, 让用户看到 5 阶段从 Match→Settle 的前移
    selectOrder(o)
    if (resp.newState) {
      // 后端 best-effort 返回的新 state 直接注入, 省一次 GET
      selectedState.value = resp.newState
    } else {
      void refreshSelectedState()
    }
    void loadBook()
  } catch (e: any) {
    toast.error(e?.message || t('obMatch.err_fill_failed'))
  } finally {
    filling.value = ''
  }
}

// -----------------------------------------------------------------------------
// Helpers + lifecycle
// -----------------------------------------------------------------------------
function formatAmt(n: number | undefined | null): string {
  if (n == null) return '—'
  return Number(n).toLocaleString('en-US')
}
function shortContract(s: string): string {
  return s.length <= 24 ? s : s.slice(0, 12) + '…' + s.slice(-8)
}
function shortHash(h: string | undefined): string {
  if (!h) return ''
  return h.slice(0, 8) + '…' + h.slice(-8)
}

// WS 订阅: 任何挂单/吃单事件都触发一次轻量 reload. 后端事件 payload
// 已经包含完整 deploy/fill 信息, 但合并到现有列表的逻辑复杂 (考虑过期/cap),
// 直接 reload 100 行级别的 GET 简单可靠. 真要优化下一轮再做 delta 合并.
let wsUnsub: (() => void) | null = null

function startPoll() {
  if (pollHandle) return
  pollHandle = setInterval(() => { void loadBook() }, 30_000)
}
function stopPoll() {
  if (pollHandle) { clearInterval(pollHandle); pollHandle = null }
}

onMounted(() => {
  void loadBook()
  // 实时事件: WS 推送 0-50ms 内触达. 断线 / 未启用时 30s fallback 兜底.
  wsUnsub = wsClient.subscribe(wsTopic.value, (_msg: WsMessage) => {
    void loadBook()
  })
  startPoll()
})

onBeforeUnmount(() => {
  stopPoll()
  if (wsUnsub) { wsUnsub(); wsUnsub = null }
  cleanupPending()
})

// : keep-alive 缓存生命周期 (防缓存页继续轮询订单簿)
onDeactivated(stopPoll)
onActivated(() => { void loadBook(); startPoll() })

// -----------------------------------------------------------------------------
// 5 阶段状态视图: 选一条订单, 把订单生命周期显式拆成
//   Lock → Open Order → Match → Settle → Unlock, 让用户看得到
//   多签协调过程的每一步 (demo 占位). 状态源:
//     · order 本身 (订单簿行) — 已经包含 sellRemaining/buyAccumulated/status
//     · 合约状态接口 — 实时合约状态 (demo 占位)
//
// 交互: 点击订单行 ⇒ selectOrder(o), 自动拉一次 state; 挂单成功也会 auto-select.
// -----------------------------------------------------------------------------
type StagePhase = 'done' | 'active' | 'pending' | 'skipped'
interface Stage {
  key: string
  title: string
  desc: string
  phase: StagePhase
  meta?: string
}
const selectedOrder = ref<SwapOrderSummary | null>(null)
const selectedState = ref<SwapState | null>(null)
const selectedStatus = ref<string>('')
const loadingState = ref(false)
const lastProposalHash = ref<string>('')

function selectOrder(o: SwapOrderSummary) {
  selectedOrder.value = o
  selectedState.value = null
  selectedStatus.value = o.status || 'open'
  void refreshSelectedState()
}
async function refreshSelectedState() {
  const o = selectedOrder.value
  if (!o) return
  loadingState.value = true
  try {
    const r: ContractStateResp = await api.getContractState(o.contractUrl)
    selectedStatus.value = r.status
    selectedState.value = (r.state as SwapState) || null
  } catch (e: any) {
    toast.error('刷新状态失败: ' + (e?.message || e))
  } finally {
    loadingState.value = false
  }
}
function phaseLabel(p: StagePhase): string {
  switch (p) {
    case 'done': return '完成'
    case 'active': return '进行中'
    case 'skipped': return '跳过'
    default: return '待处理'
  }
}
const stages = computed<Stage[]>(() => {
  const o = selectedOrder.value
  if (!o) return []
  const st = selectedState.value
  const status = selectedStatus.value || o.status || 'open'
  const sellAmount = o.sellAmount
  const sellRem = st ? st.sellRemaining : o.sellRemaining
  const buyAcc = st ? st.buyAccumulated : o.buyAccumulated
  const consumed = sellAmount - sellRem
  const consumedPct = sellAmount > 0 ? (consumed / sellAmount) * 100 : 0
  const result: Stage[] = []
  // Stage 1: Lock — order 存在即视为 lock 完成
  result.push({
    key: 'lock',
    title: 'Lock · 锁仓',
    desc: `Maker 把 ${formatAmt(sellAmount)} ${o.sellAsset} 锁入链上合约托管`,
    phase: 'done',
    meta: o.maker ? `maker = ${shortMaker(o.maker)}` : undefined,
  })
  // Stage 2: Open Order — status 不为 pending/rejected 即视为部署成功
  const opened = status === 'open' || status === 'closed' || status === 'expired' || status === 'running'
  result.push({
    key: 'open',
    title: 'Open Order · 部署合约',
    desc: '链上部署合约成功, contract URL 即订单 ID',
    phase: opened ? 'done' : 'active',
    meta: shortContract(o.contractUrl),
  })
  // Stage 3: Match — 有 fill 即完成
  let matchPhase: StagePhase
  if (buyAcc > 0 || consumed > 0) matchPhase = 'done'
  else if (status === 'open') matchPhase = 'active'
  else matchPhase = 'skipped'
  result.push({
    key: 'match',
    title: 'Match · 撮合',
    desc: 'Taker 通过 /orders/swap-fill 发起 fill; 链上合约确认状态迁移',
    phase: matchPhase,
    meta: `已消耗 ${consumedPct.toFixed(2)}% · buyAccumulated = ${formatAmt(buyAcc)} ${o.buyAsset}`,
  })
  // Stage 4: Settle — ledger 已记账视为 done
  const settlePhase: StagePhase = (buyAcc > 0 || consumed > 0) ? 'done' : 'pending'
  result.push({
    key: 'settle',
    title: 'Settle · 结算',
    desc: 'Ledger 记账: sellRemaining ↓, buyAccumulated ↑; ProposalHash 锚定到链上',
    phase: settlePhase,
    meta: st ? `sellRemaining = ${formatAmt(sellRem)}` : undefined,
  })
  // Stage 5: Unlock — endBlock 到 / 售罄
  const unlockPhase: StagePhase = (status === 'closed' || status === 'expired' || sellRem === 0) ? 'done' : 'pending'
  result.push({
    key: 'unlock',
    title: 'Unlock · 解锁',
    desc: 'endBlock 到达 / 剩余售罄后, 把 sellRemaining 退回 maker, buyAccumulated 交付 maker',
    phase: unlockPhase,
    meta: status !== 'open' ? `status = ${status}` : undefined,
  })
  return result
})
function shortMaker(m: string): string {
  if (!m) return ''
  if (m.length < 16) return m
  return m.slice(0, 8) + '…' + m.slice(-6)
}

// : 父组件切 pair (props.pair 变) 或路由参数变时, 重置选中并重订阅 WS topic.
// 放在 selectedOrder 等 ref 之后避免 TDZ.
watch(pairParam, (newPair, oldPair) => {
  if (!newPair || newPair === oldPair) return
  selectedOrder.value = null
  selectedState.value = null
  selectedStatus.value = ''
  if (wsUnsub) { wsUnsub(); wsUnsub = null }
  wsUnsub = wsClient.subscribe(wsTopic.value, (_msg: WsMessage) => { void loadBook() })
  void loadBook()
})
</script>

<style scoped>
.ob-page {
  max-width: 880px;
  margin: 0 auto;
  padding: 16px;
  font-family: var(--font-family, system-ui, -apple-system, sans-serif);
}
/* : 内嵌进 TradePage 时, 父级已经包了 .app 容器和顶栏, 收缩 padding/宽度限制. */
.ob-page.is-embedded {
  max-width: none;
  margin: 0;
  padding: 8px 12px 16px;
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
  color: var(--text-color, #222);
}
.phase-badge {
  background: linear-gradient(90deg, #00b894, #0984e3);
  color: white;
  font-size: 0.7rem;
  padding: 4px 10px;
  border-radius: 12px;
  letter-spacing: 0.4px;
}

.card {
  background: var(--card-bg, #fff);
  border: 1px solid var(--border-color, #EAECEF);
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.maker-form .form-title {
  font-weight: 600;
  margin-bottom: 12px;
}
.form-row {
  display: flex;
  gap: 12px;
  margin-bottom: 8px;
  align-items: end;
}
.field {
  display: flex;
  flex-direction: column;
  flex: 1;
  font-size: 0.85rem;
  color: var(--text-secondary, #666);
}
.field span {
  margin-bottom: 4px;
}
.field.expiry {
  flex: 2;
}
.input,
.select {
  border: 1px solid var(--border-color, #EAECEF);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 0.95rem;
  background: var(--input-bg, #f9fafb);
  color: var(--text-color, #222);
}
.input:focus,
.select:focus {
  outline: 2px solid #0984e3;
  background: white;
}
.preview {
  margin-top: 8px;
  font-size: 0.85rem;
  color: var(--text-secondary, #555);
  padding: 6px 10px;
  background: var(--input-bg, #F5F5F5);
  border-radius: 6px;
}

.btn-primary,
.btn-secondary,
.btn-fill {
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 500;
  padding: 10px 16px;
}
.btn-primary {
  background: linear-gradient(90deg, #00b894, #0984e3);
  color: white;
}
.btn-primary:disabled {
  background: #cbd5e0;
  cursor: not-allowed;
}
.btn-secondary {
  background: var(--input-bg, #F5F5F5);
  color: var(--text-color, #222);
  border: 1px solid var(--border-color, #EAECEF);
}
.btn-fill {
  background: #0984e3;
  color: white;
  padding: 4px 12px;
  font-size: 0.8rem;
}
.btn-fill:disabled {
  background: #cbd5e0;
  cursor: not-allowed;
}

.place-btn {
  align-self: stretch;
  flex: 0 0 auto;
}

.book-card {
  padding: 0;
}
.book-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-color, #EAECEF);
}
.book-title {
  font-weight: 600;
}
/* P78 X-OUR: 数据源标识徽章 — 链上 = 绿, PG = 灰 */
.source-badge {
  font-size: 0.72rem;
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: 500;
  white-space: nowrap;
  margin-left: 8px;
  margin-right: auto;
}
.source-badge[data-source="chain"] {
  background: #e8f5e9;
  color: #2e7d32;
  border: 1px solid #a5d6a7;
}
.source-badge[data-source="pg"] {
  background: #f5f5f5;
  color: #757575;
  border: 1px solid #e0e0e0;
}
.refresh-btn {
  font-size: 0.85rem;
  padding: 6px 12px;
}
.empty {
  padding: 24px;
  text-align: center;
  color: var(--text-secondary, #888);
}
.error-banner {
  padding: 8px 12px;
  margin: 8px 16px;
  background: #fee2e2;
  color: #b91c1c;
  border-radius: 6px;
  font-size: 0.85rem;
}

.book-list {
  display: flex;
  flex-direction: column;
}
.book-row {
  display: grid;
  grid-template-columns: 60px 110px 160px 80px 80px;
  gap: 8px;
  align-items: center;
  padding: 8px 16px;
  font-size: 0.9rem;
  border-bottom: 1px solid var(--border-color, #F5F5F5);
}
.book-row:last-child {
  border-bottom: 0;
}
.book-row.is-mine {
  background: rgba(9, 132, 227, 0.06);
}
.book-head {
  font-size: 0.8rem;
  color: var(--text-secondary, #888);
  background: var(--input-bg, #f9fafb);
  font-weight: 500;
}
.side-badge {
  font-size: 0.75rem;
  padding: 2px 8px;
  border-radius: 4px;
  text-align: center;
}
.side-badge[data-side='sell'] {
  background: #fee2e2;
  color: #b91c1c;
}
.side-badge[data-side='buy'] {
  background: #dcfce7;
  color: #166534;
}
.mono {
  font-family: ui-monospace, 'SF Mono', monospace;
}
.small {
  font-size: 0.8rem;
}

.result-card .result-row {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
  font-size: 0.9rem;
}

/* ---- Clickable + selected rows (drives the 5-stage card) ---- */
.book-row.clickable {
  cursor: pointer;
  transition: background 0.12s;
}
.book-row.clickable:hover {
  background: rgba(247, 147, 26, 0.06);
}
.book-row.is-selected {
  background: rgba(247, 147, 26, 0.14) !important;
  outline: 1px solid rgba(247, 147, 26, 0.5);
  outline-offset: -1px;
}

/* ---- 5 阶段状态卡片 ---- */
.stages-card .stages-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.stages-card .stages-head h2 {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
}
.btn-secondary.sm {
  padding: 4px 10px;
  font-size: 0.78rem;
  min-width: 0;
}
.stages {
  list-style: none;
  padding: 0;
  margin: 0;
}
.stage {
  display: grid;
  grid-template-columns: 40px 1fr;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px dashed var(--border-color, #EAECEF);
}
.stage:last-child {
  border-bottom: 0;
}
.stage-idx {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--border-color, #e5e7eb);
  color: #6b7280;
  font-weight: 700;
  font-size: 0.88rem;
}
.stage[data-phase="done"] .stage-idx { background: #16a34a; color: #fff; }
.stage[data-phase="active"] .stage-idx {
  background: #d97706;
  color: #fff;
  animation: stage-pulse 1.2s ease-in-out infinite;
}
.stage[data-phase="skipped"] .stage-idx { background: #9ca3af; color: #fff; }
@keyframes stage-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(217, 119, 6, 0.4); }
  50% { box-shadow: 0 0 0 6px rgba(217, 119, 6, 0); }
}
.stage-title {
  font-weight: 700;
  font-size: 0.94rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.stage-phase {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 10px;
  background: var(--input-bg, #f3f4f6);
  color: #6b7280;
}
.stage-phase[data-phase="done"] { background: rgba(22, 163, 74, 0.12); color: #16a34a; }
.stage-phase[data-phase="active"] { background: rgba(217, 119, 6, 0.14); color: #d97706; }
.stage-phase[data-phase="skipped"] { background: rgba(156, 163, 175, 0.18); color: #6b7280; }
.stage-desc {
  font-size: 0.82rem;
  color: var(--text-secondary, #555);
  margin-top: 2px;
}
.stage-meta {
  font-size: 0.76rem;
  color: var(--text-secondary, #888);
  margin-top: 2px;
  word-break: break-all;
}
.anchor-hint {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--border-color, #f0f0f0);
  font-size: 0.78rem;
  color: var(--text-secondary, #777);
}

/* 撮合页: 新增样式 (K 线卡 / spread 行 / 双段着色) */
.kline-card {
  padding: 10px 12px 6px;
}
.kline-title {
  font-size: 13px;
  color: var(--color-text-secondary, var(--text-secondary, #9ba0b3));
  margin-bottom: 4px;
}
.spread-row {
  background: var(--color-surface-2, rgba(108, 99, 255, 0.08));
  border-top: 1px dashed var(--color-border, rgba(255, 255, 255, 0.12));
  border-bottom: 1px dashed var(--color-border, rgba(255, 255, 255, 0.12));
  padding: 6px 8px;
}
.spread-label {
  color: var(--color-accent, #6c63ff);
  font-weight: 600;
  font-size: 12px;
}
.depth-sell .side-badge[data-side="sell"] {
  color: #e34c4c;
}
.depth-buy .side-badge[data-side="buy"] {
  color: #18b884;
}
</style>
