<template>
  <div class="scope-order_detail_static_v1">
    <div class="phone">

      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">{{ t('orderDetail.page_title') }}</div>
          </div>
          <div class="top-icons">
            <span class="search-icon" @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          </div>
        </div>

        <!-- 介绍区域 -->
        <div class="intro">
          <div class="label">{{ t('orderDetail.intro_label') }}</div>
          <div class="big">{{ t('orderDetail.intro_big') }}</div>
          <div class="sub">{{ t('orderDetail.intro_sub') }}</div>
        </div>

        <!-- 订单概览卡片 -->
        <div class="card">
          <div class="row">
            <div>
              <div class="main">{{ orderPair }}</div>
              <div class="sub">{{ orderTypeLabel }}</div>
            </div>
            <div class="pill" :class="orderStatusClass">{{ orderStatusLabel }}</div>
          </div>
        </div>

        <!-- 订单信息卡片 -->
        <div class="card">
          <div class="card-title">{{ t('orderDetail.info_title') }}</div>
          <div class="grid2">
            <div class="metric" v-for="item in orderMetrics" :key="item.key">
              <div class="label">{{ item.label }}</div>
              <div class="value">
                {{ item.value }}
                <span v-if="item.key === 'id'" class="copy-btn" @click.stop="copyText(item.value)">{{ t('common.copy') }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 通用风格时间线 -->
        <div class="card">
          <div class="card-title">{{ t('orderDetail.progress_title') }}</div>
          <div class="timeline">
            <div v-for="(step, si) in timelineSteps" :key="si" :class="['tl-step', { done: step.done, active: step.active }]">
              <div class="tl-dot"></div>
              <div class="tl-line" v-if="si < timelineSteps.length - 1"></div>
              <div class="tl-content">
                <div class="tl-title">{{ step.title }}</div>
                <div class="tl-time" v-if="step.time">{{ step.time }}</div>
              </div>
            </div>
          </div>
          <div class="progress-bar" style="margin-top:12px">
            <div class="progress-track" :style="{ width: progressPercentage + '%' }"></div>
          </div>
          <div class="subhead" style="margin-top:8px;">{{ t('orderDetail.progress_current', { p: progressPercentage }) }}</div>
        </div>

        <!-- 成交记录列表 -->
        <div class="section" v-if="showTradeRecords">
          <div class="section-title">
            <span>{{ t('orderDetail.trades_title') }}</span>
            <span class="right" @click="toggleTradeRecords">{{ showTradeRecords ? t('orderDetail.trades_collapse') : t('orderDetail.trades_expand') }}</span>
          </div>
          <div class="list" v-if="showTradeRecords">
            <div class="trade-item" v-for="(record, ri) in tradeRecords" :key="record.id">
              <div class="trade-row">
                <div class="trade-left">
                  <div class="trade-idx">{{ ri + 1 }}</div>
                  <div>
                    <div class="main">{{ record.amount }} {{ record.asset }}</div>
                    <div class="sub">{{ record.time }}</div>
                  </div>
                </div>
                <div class="trade-price">{{ record.price }}</div>
              </div>
              <div class="trade-bar-bg">
                <div class="trade-bar-fill" :style="{ width: tradeBarWidth(ri) + '%' }"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- 订单操作卡片 -->
        <div class="card" v-if="showOrderActions">
          <div class="card-title">{{ t('orderDetail.actions_title') }}</div>
          <div class="chips">
            <div class="chip" 
                 v-for="action in orderActions" 
                 :key="action.id"
                 :class="{ active: selectedAction === action.id }"
                 @click="selectOrderAction(action)">
              {{ action.label }}
            </div>
          </div>
        </div>

        <!-- 提示信息 -->
        <div class="tips">
          <div class="tips-title">{{ t('common.info') }}</div>
          <div class="tips-content">
            {{ t('orderDetail.tips_line1') }}<br>
            {{ t('orderDetail.tips_line2') }}<br>
            {{ t('orderDetail.tips_line3') }}
          </div>
        </div>

        <!-- 警告信息 -->
        <div class="warnbox" v-if="showWarning">
          <div class="warning-icon">⚠️</div>
          <div class="warning-text">
            {{ t('orderDetail.warn_partial') }}
          </div>
        </div>

        <!-- 底部操作栏 -->
        <div class="bottom">
          <button class="btn light" @click="backToOrders">{{ t('orderDetail.btn_back_orders') }}</button>
          <button class="btn red" @click="cancelOrder">{{ t('order.cancel_order') }}</button>
        </div>

        <!-- 撤销确认模态框 -->
        <transition name="modal-fade">
        <div class="cancel-modal" v-if="showCancelModal" @click="closeCancelModal">
          <div class="modal-content" @click.stop>
            <div class="modal-header">
              <div class="modal-title">{{ t('orderDetail.modal_title') }}</div>
              <div class="modal-close" @click="closeCancelModal">×</div>
            </div>
            <div class="modal-body">
              <div class="modal-icon">⚠️</div>
              <div class="modal-message">
                {{ t('orderDetail.modal_q') }}<br>
                {{ t('orderDetail.modal_id_label', { id: orderId }) }}<br>
                {{ t('orderDetail.modal_pending_label', { amt: pendingAmount, asset: orderAsset }) }}
              </div>
            </div>
            <div class="modal-actions">
              <button class="modal-btn cancel" @click="closeCancelModal">{{ t('common.cancel') }}</button>
              <button class="modal-btn confirm" @click="confirmCancelOrder">{{ t('orderDetail.btn_confirm_cancel') }}</button>
            </div>
          </div>
        </div>
        </transition>

        <!-- 撤销成功提示 -->
        <transition name="modal-fade">
        <div class="cancel-success" v-if="showCancelSuccess">
          <div class="success-content">
            <div class="success-icon">✅</div>
            <div class="success-title">{{ t('orderDetail.success_title') }}</div>
            <div class="success-message">{{ t('orderDetail.success_message') }}</div>
            <div class="success-actions">
              <button class="success-btn" @click="viewOrderList">{{ t('orderDetail.btn_view_orders') }}</button>
              <button class="success-btn" @click="closeCancelSuccess">{{ t('common.done') }}</button>
            </div>
          </div>
        </div>
        </transition>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { api, isBackendEnabled, type BackendOrder, type BackendTrade } from '@/api/backend'
import { useWalletStore } from '@/stores/useWalletStore'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import { copy } from '@/utils/clipboard'
import { useT, getIntlLocale } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()

// 路由参数 id 可能是后端订单 uuid (32 位 hex 带 “-”), 也可能是 mock 名.
// 只有看起来像 uuid 才发请求, 其他情况保留 demo 数据.
function looksLikeUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
}

const loadingOrder = ref(false)
const loadOrderError = ref('')
const remoteOrder = ref<BackendOrder | null>(null)

async function loadOrder() {
  loadOrderError.value = ''
  remoteOrder.value = null
  const id = String(route.params.id ?? '')
  if (!id || !looksLikeUuid(id)) return // demo / 未连后端 场景, 保留下面的 ref 初值.
  if (!isBackendEnabled()) {
    loadOrderError.value = 'backend_disabled'
    return
  }
  loadingOrder.value = true
  try {
    const [o, ts] = await Promise.all([
      api.getOrder(id),
      api.listOrderTrades(id).catch(() => [] as BackendTrade[]),
    ])
    remoteOrder.value = o
    // 同步到页面状态供模板复用.
    if (o.pair) orderPair.value = o.pair
    orderType.value = `${o.type}_${o.side}` // 例: limit_buy / market_sell
    const statusMap: Record<string, string> = {
      open: 'pending', partial: 'partial_filled', filled: 'filled',
      cancelled: 'canceled', expired: 'expired', failed: 'canceled',
    }
    orderStatus.value = statusMap[o.status] || 'pending'
    const amt = Number(o.amount) || 0
    const fil = Number(o.filled) || 0
    progressPercentage.value = amt > 0 ? +(fil / amt * 100).toFixed(2) : 0
    const base = (o.pair ?? '').split('/')[0] || ''
    const quote = (o.pair ?? '').split('/')[1] || ''
    orderMetrics.value = [
      { key: 'price',  label: t('orderDetail.metric_price'),  value: `${o.price} ${quote}` },
      { key: 'amount', label: t('orderDetail.metric_amount'), value: `${o.amount} ${base}` },
      { key: 'filled', label: t('orderDetail.metric_filled'), value: `${o.filled} ${base}` },
      { key: 'volume', label: t('orderDetail.metric_volume'), value: `${(fil * (Number(o.price) || 0)).toFixed(8)} ${quote}` },
      { key: 'time',   label: t('orderDetail.metric_time'),   value: new Date(o.created_at).toLocaleString(getIntlLocale(), { hour12: false }) },
      { key: 'id',     label: t('orderDetail.metric_id'),     value: o.id },
    ]
    // 成交流水: 后端 BackendTrade → 模板期望字段 (id/amount/asset/time/price)
    tradeRecords.value = ts.map((t, idx) => ({
      id: idx + 1, // 模板需要 :key=record.id, BackendTrade.id 是 uuid 字符串, 改用递增 index
      amount: `${Number(t.amount).toLocaleString('en-US', { maximumFractionDigits: 8 })}`,
      asset: base,
      time: new Date(t.created_at).toLocaleString(getIntlLocale(), { hour12: false }),
      price: `${t.price} ${quote}`,
    }))
    // 有成交记录时默认展开, 让用户能看到
    if (tradeRecords.value.length > 0) showTradeRecords.value = true
  } catch (e) {
    loadOrderError.value = (e as Error).message || 'load_failed'
  } finally {
    loadingOrder.value = false
  }
}

onMounted(loadOrder)
watch(() => route.params.id, loadOrder)

// 响应式状态
const orderPair = ref('DEMO/BTC')
// 默认空态值, 由 loadOrder() 后端覆盖 (限价买/部分成交/45.8% 是老 demo, 现接).
const orderType = ref('')
const orderStatus = ref('')
const progressPercentage = ref(0)
const showTradeRecords = ref(false)
const showOrderActions = ref(true)
const showWarning = ref(true)
const selectedAction = ref('')
const showCancelModal = ref(false)
const showCancelSuccess = ref(false)

// 订单 metrics — 由 loadOrder() 调 api.getOrder 后端填充 (key/label 固定, value 实际值).
// 删 demo 假数据 (0.29 CNY / 2,448,979 DEMO / OD-2026-0413-001), 未连后端时空态.
const orderMetrics = ref<Array<{ key: string; label: string; value: string }>>([
  { key: 'price',  label: t('orderDetail.metric_price'),  value: '-' },
  { key: 'amount', label: t('orderDetail.metric_amount'), value: '-' },
  { key: 'filled', label: t('orderDetail.metric_filled'), value: '-' },
  { key: 'volume', label: t('orderDetail.metric_volume'), value: '-' },
  { key: 'time',   label: t('orderDetail.metric_time'),   value: '-' },
  { key: 'id',     label: t('orderDetail.metric_id'),     value: '-' },
])

// 成交记录 — 由 loadOrder() 调 api.listOrderTrades 真填; 未连后端 / 0 成交时空数组.
const tradeRecords = ref<Array<{ id: number; amount: string; asset: string; time: string; price: string }>>([])

// 订单操作选项 (label/description 走 i18n - computed 随切语言反应)
const orderActions = computed(() => [
  { id: 'view_trades', label: t('orderDetail.action_view_trades'), description: t('orderDetail.action_view_trades_desc') },
  { id: 'share',       label: t('orderDetail.action_share'),       description: t('orderDetail.action_share_desc') },
  { id: 'export',      label: t('orderDetail.action_export'),      description: t('orderDetail.action_export_desc') },
  { id: 'support',     label: t('orderDetail.action_support'),     description: t('orderDetail.action_support_desc') },
])

// 计算属性
const orderTypeLabel = computed(() => {
  const types: Record<string, string> = {
    limit_buy:   t('orderDetail.type_limit_buy'),
    limit_sell:  t('orderDetail.type_limit_sell'),
    market_buy:  t('orderDetail.type_market_buy'),
    market_sell: t('orderDetail.type_market_sell'),
  }
  return types[orderType.value] || t('orderDetail.type_limit_buy')
})

const orderStatusLabel = computed(() => {
  const statuses: Record<string, string> = {
    pending:        t('orderDetail.status_pending'),
    partial_filled: t('orderDetail.status_partial'),
    filled:         t('orderDetail.status_filled'),
    canceled:       t('orderDetail.status_canceled'),
    expired:        t('orderDetail.status_expired'),
  }
  return statuses[orderStatus.value] || t('orderDetail.status_partial')
})

const orderStatusClass = computed(() => {
  const classes: Record<string, string> = {
    pending: 'warn',
    partial_filled: 'warn',
    filled: 'ok',
    canceled: 'bad',
    expired: 'bad'
  }
  return classes[orderStatus.value] || 'warn'
})

const orderId = computed(() => {
  const metric = orderMetrics.value.find(m => m.key === 'id')
  return metric ? metric.value : 'OD-2026-0413-001'
})

const orderAsset = computed(() => {
  const amountMetric = orderMetrics.value.find(m => m.key === 'amount')
  if (amountMetric && amountMetric.value.includes('DEMO')) {
    return 'DEMO'
  }
  return 'BTC'
})

const pendingAmount = computed(() => {
  const amountMetric = orderMetrics.value.find(m => m.key === 'amount')
  const filledMetric = orderMetrics.value.find(m => m.key === 'filled')
  
  if (amountMetric && filledMetric) {
    const amountStr = amountMetric.value.replace(/[^0-9]/g, '')
    const filledStr = filledMetric.value.replace(/[^0-9]/g, '')
    const amount = parseInt(amountStr) || 0
    const filled = parseInt(filledStr) || 0
    const pending = amount - filled
    return pending.toLocaleString()
  }
  return '1,326,679'
})

// 通用风格时间线步骤 (注: 原本 `const t = timeMetric?.value` 遮蔽了外层 useT().t, 重命为 `tStr`)
const timelineSteps = computed(() => {
  const s = orderStatus.value
  const pct = progressPercentage.value
  const timeMetric = orderMetrics.value.find(m => m.key === 'time')
  const tStr = timeMetric?.value || ''
  const steps = [
    { title: t('orderDetail.tl_submitted'),                  done: true,                                  active: false,                  time: tStr },
    { title: t('orderDetail.tl_matching'),                   done: pct > 0,                               active: s === 'pending',        time: pct > 0 ? t('orderDetail.tl_partial_time') : '' },
    { title: t('orderDetail.tl_filled_pct', { p: pct }),     done: s === 'filled',                        active: s === 'partial_filled', time: '' },
    { title: s === 'canceled' ? t('orderDetail.tl_canceled') : t('orderDetail.tl_completed'), done: s === 'filled' || s === 'canceled', active: false, time: '' },
  ]
  return steps
})

// 成交柱状可视化: 按每笔成交量占总成交的比例
function tradeBarWidth(index: number): number {
  const records = tradeRecords.value
  const amounts = records.map(r => {
    const n = parseFloat(r.amount.replace(/[^0-9.]/g, ''))
    return isNaN(n) ? 0 : n
  })
  const max = Math.max(...amounts, 1)
  return Math.round((amounts[index] || 0) / max * 100)
}

// 复制文本到剪贴板 (统一 toast + haptic + legacy 兜底)
const copyText = (text: string) => copy(text)

// 方法
const goBack = () => {
  haptic.tap()
  safeBack(router, route.name as string)
}

const openSearch = () => {
  haptic.tap()
  router.push('/search')
}

const backToOrders = () => {
  haptic.tap()
  router.push('/orders')
}

const cancelOrder = () => {
  haptic.select()
  showCancelModal.value = true
}

const walletStore = useWalletStore()
const cancelling = ref(false)
const confirmCancelOrder = async () => {
  if (cancelling.value) return
  haptic.notify()
  showCancelModal.value = false

  const id = String(route.params.id ?? '')
  // 真撤单: api.cancelOrder(uuid, address) (演示)
  // 删原 demo fallback (setTimeout + 假 progressPercentage=45.8) — 后端不可用直接报错.
  if (!isBackendEnabled() || !looksLikeUuid(id)) {
    toast.error('后端未启用或订单 ID 无效, 无法撤单')
    return
  }
  const addr = walletStore.account?.address
  if (!addr) { toast.error('请先连接钱包'); return }
  cancelling.value = true
  try {
    const r = await api.cancelOrder(id, addr)
    if (r?.ok === false) throw new Error('后端拒绝撤单')
    orderStatus.value = 'canceled'
    // 撤单成功保持当前 progressPercentage (真值由 loadOrder 持有), 不再硬编码 45.8.
    showWarning.value = false
    showCancelSuccess.value = true
    setTimeout(() => closeCancelSuccess(), 3000)
  } catch (e: any) {
    toast.error('撤单失败: ' + String(e?.message || e))
  } finally {
    cancelling.value = false
  }
}

const closeCancelModal = () => {
  showCancelModal.value = false
}

const viewOrderList = () => {
  haptic.tap()
  showCancelSuccess.value = false
  router.push('/orders')
}

const closeCancelSuccess = () => {
  showCancelSuccess.value = false
}

const toggleTradeRecords = () => {
  haptic.tap()
  showTradeRecords.value = !showTradeRecords.value
}

const selectOrderAction = (action: any) => {
  haptic.tap()
  selectedAction.value = action.id
  switch (action.id) {
    case 'view_trades':
      toggleTradeRecords()
      break
    case 'share':
      break
    case 'export':
      break
    case 'support':
      // 工单系统已删除 — 改为反馈页 (/feedback/submit), 用户可提交问题描述给团队.
      router.push('/feedback/submit')
      break
  }
}

</script>

<style scoped>
.scope-order_detail_static_v1 {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --blue: #F7931A;
  --green: #19c37d;
  --red: #f45b73;
  --amber: #F7931A;
}

.scope-order_detail_static_v1 * {
  box-sizing: border-box;
}

.scope-order_detail_static_v1 {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: var(--space-md); /* 16px - 标准中等间距 */
  color: var(--text);
  font-size: var(--font-size-md); /* 12px - 标准正文字体 */
}

.scope-order_detail_static_v1 .phone {
  width: 100%;
  min-height: 100%;
  background: var(--bg);
  overflow: hidden;
  position: relative;
}

.scope-order_detail_static_v1 .status {
  height: var(--button-height-lg); /* 44px - 标准大按钮高度 */
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 var(--space-md) var(--space-xs); /* 0 16px 8px */
  font-size: var(--font-size-lg); /* 16px - 标准重要文字 */
  font-weight: 700;
}

.scope-order_detail_static_v1 .content {
  padding: var(--space-xs) var(--space-md) calc(82px + env(safe-area-inset-bottom, 0px) + var(--space-md));
}

.scope-order_detail_static_v1 .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-order_detail_static_v1 .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-order_detail_static_v1 .back {
  font-size: var(--font-size-3xl); /* 24px - 标准超大标题 */
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  padding: var(--space-xxs) var(--space-xs); /* 4px 8px */
  border-radius: var(--radius-sm); /* 8px - 标准小圆角 */
  transition: background-color 0.15s; /* 快速过渡 */
  user-select: none;
}

.scope-order_detail_static_v1 .back:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.scope-order_detail_static_v1 .back:active {
  background-color: rgba(0, 0, 0, 0.1);
}

.scope-order_detail_static_v1 .title {
  font-size: var(--font-size-3xl); /* 24px - 标准超大标题 */
  font-weight: 900;
  letter-spacing: -0.5px;
  cursor: pointer;
  padding: var(--space-xxs) var(--space-xs); /* 4px 8px */
  border-radius: var(--radius-sm); /* 8px - 标准小圆角 */
  transition: background-color 0.15s; /* 快速过渡 */
  user-select: none;
}

.scope-order_detail_static_v1 .title:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.scope-order_detail_static_v1 .top-icons {
  display: flex;
  gap: var(--space-md); /* 16px */
  font-size: var(--font-size-2xl); /* 20px - 标准大标题 */
  color: #333;
}

.scope-order_detail_static_v1 .search-icon {
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  transition: all 0.2s;
  user-select: none;
}

.scope-order_detail_static_v1 .search-icon:hover {
  background-color: rgba(0, 0, 0, 0.05);
  transform: scale(1.1);
}

.scope-order_detail_static_v1 .search-icon:active {
  background-color: rgba(0, 0, 0, 0.1);
  transform: scale(0.95);
}

.scope-order_detail_static_v1 .intro {
  margin-top: var(--space-sm); /* 12px */
  /* (2026-05-12 ) 透明浅灰底 黑字+灰字, 与 Send/Receive intro-card / DEX overview 一致 */
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: var(--radius-xl); /* 20px */
  padding: var(--space-lg) var(--space-lg) var(--space-md); /* 20px 20px 16px */
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  cursor: pointer;
  transition: transform var(--transition-normal), box-shadow var(--transition-normal);
  user-select: none;
}

.scope-order_detail_static_v1 .intro:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.scope-order_detail_static_v1 .intro .label {
  font-size: var(--font-size-md); /* 12px */
  color: var(--sub);
}

.scope-order_detail_static_v1 .intro .big {
  margin-top: var(--space-sm); /* 12px */
  font-size: var(--font-size-4xl); /* 28px */
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -0.5px;
  color: var(--text);
}

.scope-order_detail_static_v1 .intro .sub {
  margin-top: var(--space-sm); /* 12px */
  font-size: var(--font-size-md); /* 12px */
  line-height: 1.6;
  color: var(--sub);
}

.scope-order_detail_static_v1 .card {
  margin-top: var(--space-lg); /* 20px */
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-xl); /* 20px */
  padding: var(--space-md) var(--space-lg) var(--space-md); /* 16px 20px 16px */
  cursor: pointer;
  transition: background-color var(--transition-normal);
  user-select: none;
}

.scope-order_detail_static_v1 .card:hover {
  background-color: #fefefe;
}

.scope-order_detail_static_v1 .card-title {
  font-size: var(--font-size-lg); /* 16px */
  font-weight: 900;
  margin-bottom: var(--space-sm); /* 12px */
  cursor: pointer;
  padding: var(--space-xxs) var(--space-xs); /* 4px 8px */
  border-radius: var(--radius-sm); /* 8px */
  transition: background-color var(--transition-normal);
  user-select: none;
}

.scope-order_detail_static_v1 .card-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.scope-order_detail_static_v1 .subhead {
  font-size: var(--font-size-md); /* 12px */
  color: var(--sub);
  margin-bottom: var(--space-sm); /* 12px */
  cursor: pointer;
  user-select: none;
}

.scope-order_detail_static_v1 .row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm); /* 12px */
}

.scope-order_detail_static_v1 .grid2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 16px;
}

.scope-order_detail_static_v1 .metric {
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-order_detail_static_v1 .metric:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.scope-order_detail_static_v1 .metric .label {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 6px;
}

.scope-order_detail_static_v1 .metric .value {
  font-size: var(--font-size-lg);
  font-weight: 800;
  line-height: 1.45;
  word-break: break-word;
}

.scope-order_detail_static_v1 .main {
  font-size: var(--font-size-xl);
  font-weight: 800;
  line-height: 1.15;
  cursor: pointer;
  user-select: none;
}

.scope-order_detail_static_v1 .sub {
  margin-top: 5px;
  font-size: var(--font-size-md);
  color: var(--sub);
  line-height: 1.55;
  cursor: pointer;
  user-select: none;
}

.scope-order_detail_static_v1 .pill {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-sm);
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  transition: transform 0.2s;
}

.scope-order_detail_static_v1 .pill:hover {
  transform: scale(1.05);
}

.scope-order_detail_static_v1 .pill.ok {
  background: #edf9ef;
  color: #28b86d;
}

.scope-order_detail_static_v1 .pill.warn {
  background: #fff8ea;
  color: #cc8b11;
}

.scope-order_detail_static_v1 .pill.bad {
  background: #fff1f3;
  color: #d95b70;
}

.scope-order_detail_static_v1 .progress-bar {
  height: 10px;
  background: #edf0f4;
  border-radius: 999px;
  overflow: hidden;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.2s;
}

.scope-order_detail_static_v1 .progress-bar:hover {
  background: #e4e8ed;
}

.scope-order_detail_static_v1 .progress-track {
  height: 100%;
  background: #F45B73; /* () 跟红双色渐变 → 单色跌红 */
  transition: width 0.3s ease;
}

.scope-order_detail_static_v1 .chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.scope-order_detail_static_v1 .chip {
  min-height: 38px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md);
  font-weight: 800;
  color: #596270;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.scope-order_detail_static_v1 .chip:hover {
  background: #e8ecf1;
  transform: translateY(-1px);
}

.scope-order_detail_static_v1 .chip.active {
  background: #111;
  color: #fff;
}

.scope-order_detail_static_v1 .section {
  margin-top: 22px;
}

.scope-order_detail_static_v1 .section-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: var(--font-size-lg);
  font-weight: 900;
}

.scope-order_detail_static_v1 .section-title span {
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-order_detail_static_v1 .section-title span:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.scope-order_detail_static_v1 .section-title .right {
  color: var(--sub);
  font-size: var(--font-size-md);
  font-weight: 700;
  cursor: pointer;
}

.scope-order_detail_static_v1 .list {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  overflow: hidden;
  margin-top: 12px;
}

.scope-order_detail_static_v1 .item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border-top: 1px solid #F5F5F5;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-order_detail_static_v1 .item:first-child {
  border-top: none;
}

.scope-order_detail_static_v1 .item:hover {
  background-color: #fafbfd;
}

.scope-order_detail_static_v1 .item-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.scope-order_detail_static_v1 .icon {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-xl);
  font-weight: 900;
  color: #333;
  flex: none;
  cursor: pointer;
  user-select: none;
}

.scope-order_detail_static_v1 .arrow {
  color: #b0b8c3;
  font-size: var(--font-size-xl);
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-order_detail_static_v1 .arrow:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.scope-order_detail_static_v1 .tips {
  margin-top: 18px;
  background: #fff;
  border: 1px dashed #dbe2ec;
  border-radius: 18px;
  padding: 14px 16px;
  color: #5e6774;
  font-size: var(--font-size-md);
  line-height: 1.65;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-order_detail_static_v1 .tips:hover {
  background: #fcfdfe;
}

.scope-order_detail_static_v1 .tips-title {
  font-size: var(--font-size-md);
  font-weight: 800;
  margin-bottom: 8px;
  color: #4a5260;
}

.scope-order_detail_static_v1 .tips-content {
  line-height: 1.6;
}

.scope-order_detail_static_v1 .warnbox {
  margin-top: 16px;
  background: #fff7f8;
  border: 1px solid #f7d6dd;
  border-radius: 18px;
  padding: 14px 16px;
  color: #5f6876;
  font-size: var(--font-size-md);
  line-height: 1.65;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-order_detail_static_v1 .warnbox:hover {
  background: #fff1f3;
}

.scope-order_detail_static_v1 .warning-icon {
  font-size: var(--font-size-lg);
  flex: none;
  margin-top: 2px;
}

.scope-order_detail_static_v1 .warning-text {
  line-height: 1.5;
  flex: 1;
}

.scope-order_detail_static_v1 .bottom {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  height: calc(82px + env(safe-area-inset-bottom, 0px));
  padding-bottom: env(safe-area-inset-bottom, 0px);
  background: #fff;
  border-top: 1px solid var(--line);
  display: grid;
  grid-template-columns: 120px 1fr;
  align-items: center;
  gap: 12px;
  padding-left: 16px;
  padding-right: 16px;
  z-index: 50;
}

.scope-order_detail_static_v1 .btn {
  height: 52px;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-xl);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.scope-order_detail_static_v1 .btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.scope-order_detail_static_v1 .btn:active {
  transform: translateY(0);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

.scope-order_detail_static_v1 .btn.light {
  background: var(--soft);
  color: #333;
}

.scope-order_detail_static_v1 .btn.red {
  background: #F45B73;
  color: #fff;
  box-shadow: 0 4px 12px rgba(244, 91, 115, 0.3);
}

/* 撤销确认模态框 */
.scope-order_detail_static_v1 .cancel-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10030; /* 极高z-index防止重叠 */
  backdrop-filter: blur(4px);
}

.scope-order_detail_static_v1 .modal-content {
  background: white;
  border-radius: 24px;
  padding: 24px;
  width: 320px;
  max-height: 80vh;
  overflow-y: auto;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.scope-order_detail_static_v1 .modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.scope-order_detail_static_v1 .modal-title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
}

.scope-order_detail_static_v1 .modal-close {
  font-size: var(--font-size-4xl);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.scope-order_detail_static_v1 .modal-close:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.scope-order_detail_static_v1 .modal-body {
  text-align: center;
  margin-bottom: 24px;
}

.scope-order_detail_static_v1 .modal-icon {
  font-size: var(--font-size-4xl);
  margin-bottom: 16px;
}

.scope-order_detail_static_v1 .modal-message {
  font-size: var(--font-size-lg);
  line-height: 1.6;
  color: var(--sub);
}

.scope-order_detail_static_v1 .modal-actions {
  display: flex;
  gap: 12px;
}

.scope-order_detail_static_v1 .modal-btn {
  flex: 1;
  height: 48px;
  border: none;
  border-radius: 12px;
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-order_detail_static_v1 .modal-btn.cancel {
  background: var(--soft);
  color: var(--text);
}

.scope-order_detail_static_v1 .modal-btn.confirm {
  background: var(--red);
  color: white;
}

/* 撤销成功提示 */
.scope-order_detail_static_v1 .cancel-success {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  z-index: 10040; /* 比取消模态框更高 */
  backdrop-filter: blur(8px);
}

.scope-order_detail_static_v1 .success-content {
  background: white;
  border-radius: 24px;
  padding: 30px;
  width: 320px;
  text-align: center;
}

.scope-order_detail_static_v1 .success-icon {
  font-size: var(--font-size-4xl);
  margin-bottom: 16px;
}

.scope-order_detail_static_v1 .success-title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
  margin-bottom: 8px;
}

.scope-order_detail_static_v1 .success-message {
  font-size: var(--font-size-lg);
  color: var(--sub);
  margin-bottom: 24px;
  line-height: 1.6;
}

.scope-order_detail_static_v1 .success-actions {
  display: flex;
  gap: 12px;
}

.scope-order_detail_static_v1 .success-btn {
  flex: 1;
  height: 48px;
  border: none;
  border-radius: 12px;
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-order_detail_static_v1 .success-btn:first-child {
  background: var(--soft);
  color: var(--text);
}

.scope-order_detail_static_v1 .success-btn:last-child {
  background: var(--blue);
  color: white;
}

.scope-order_detail_static_v1 .success-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

/* 触摸按压反馈 */
.scope-order_detail_static_v1 .card:active {
  transform: scale(0.985);
  transition: transform .08s ease;
}
.scope-order_detail_static_v1 .item:active {
  background-color: #f0f2f5 !important;
}
.scope-order_detail_static_v1 .chip:active {
  transform: scale(0.95);
}
.scope-order_detail_static_v1 .btn:active {
  transform: scale(0.97);
}
.scope-order_detail_static_v1 .modal-btn:active {
  transform: scale(0.96);
}

/* 模态框进出动画 */
.modal-fade-enter-active, .modal-fade-leave-active {
  transition: opacity .22s ease;
}
.modal-fade-enter-active .modal-content,
.modal-fade-enter-active .success-content,
.modal-fade-leave-active .modal-content,
.modal-fade-leave-active .success-content {
  transition: transform .22s ease;
}
.modal-fade-enter-from, .modal-fade-leave-to {
  opacity: 0;
}
.modal-fade-enter-from .modal-content,
.modal-fade-enter-from .success-content {
  transform: scale(0.92);
}
.modal-fade-leave-to .modal-content,
.modal-fade-leave-to .success-content {
  transform: scale(0.92);
}

/* 小屏适配 */
@media (max-width: 399px) {
  .scope-order_detail_static_v1 .grid2 {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .scope-order_detail_static_v1 .chips {
    gap: 8px;
  }
  .scope-order_detail_static_v1 .chip {
    min-height: 32px;
    padding: 0 10px;
    font-size: var(--font-size-sm);
  }
}

/* 订单时间线 */
.scope-order_detail_static_v1 .timeline { position: relative; padding-left: 20px; }
.scope-order_detail_static_v1 .tl-step { position: relative; padding-bottom: 18px; padding-left: 14px; }
.scope-order_detail_static_v1 .tl-step:last-child { padding-bottom: 0; }
.scope-order_detail_static_v1 .tl-dot {
  position: absolute; left: -6px; top: 2px;
  width: 12px; height: 12px; border-radius: 50%;
  background: var(--line); border: 2px solid var(--soft);
  z-index: 1;
}
.scope-order_detail_static_v1 .tl-step.done .tl-dot { background: var(--green, #19c37d); border-color: rgba(25,195,125,0.2); }
.scope-order_detail_static_v1 .tl-step.active .tl-dot { background: var(--blue, #F7931A); border-color: rgba(247, 147, 26, 0.2); box-shadow: 0 0 0 4px rgba(247, 147, 26, 0.15); }
.scope-order_detail_static_v1 .tl-line {
  position: absolute; left: -1px; top: 16px; bottom: 0;
  width: 2px; background: var(--line);
}
.scope-order_detail_static_v1 .tl-step.done .tl-line { background: var(--green, #19c37d); }
.scope-order_detail_static_v1 .tl-title { font-size: 13px; font-weight: 600; color: var(--text); }
.scope-order_detail_static_v1 .tl-step:not(.done):not(.active) .tl-title { color: var(--sub); }
.scope-order_detail_static_v1 .tl-time { font-size: 11px; color: var(--sub); margin-top: 2px; }

/* 复制按钮 */
.scope-order_detail_static_v1 .copy-btn {
  display: inline-block; margin-left: 6px; padding: 1px 6px;
  font-size: 10px; font-weight: 600; color: var(--blue, #F7931A);
  background: rgba(247, 147, 26, 0.08); border-radius: 4px;
  cursor: pointer; vertical-align: middle;
}
.scope-order_detail_static_v1 .copy-btn:active { background: rgba(247, 147, 26, 0.16); }

/* 暗色适配 */
:global(html.theme-dark) .scope-order_detail_static_v1 { --bg: var(--color-bg); --card: var(--color-card); --soft: var(--color-soft); --line: var(--color-line); --text: var(--color-text); --sub: var(--color-sub); }
:global(html.theme-dark) .scope-order_detail_static_v1 .item:active { background-color: var(--color-soft) !important; }

/* 成交记录柱状可视化 */
.scope-order_detail_static_v1 .trade-item { padding: 10px 0; border-bottom: 1px solid var(--line); }
.scope-order_detail_static_v1 .trade-row { display: flex; justify-content: space-between; align-items: flex-start; }
.scope-order_detail_static_v1 .trade-left { display: flex; align-items: center; gap: 8px; }
.scope-order_detail_static_v1 .trade-idx { width: 20px; height: 20px; border-radius: 50%; background: var(--soft); display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 800; color: var(--sub); flex-shrink: 0; }
.scope-order_detail_static_v1 .trade-price { font-size: 12px; font-weight: 700; color: var(--text); font-family: 'SF Mono', monospace; }
.scope-order_detail_static_v1 .trade-bar-bg { margin-top: 6px; height: 4px; border-radius: 2px; background: var(--soft); overflow: hidden; }
.scope-order_detail_static_v1 .trade-bar-fill { height: 100%; border-radius: 2px; background: var(--blue); transition: width 0.5s ease; }
</style>
