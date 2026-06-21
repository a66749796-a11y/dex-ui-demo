<!--
  OrderViewPage.vue — 挂单分享页

  路由: /order/:id

  场景: 卖家在 InscriptionListPage 挂单成功后, 点 "📤 分享挂单",
       系统调 Web Share API / 复制链接. 朋友点链接 → 进入此页面 →
       看到挂单详情 + "立即购买" 按钮 → 触发 buyer flow.

  目标:
    - 让 DEMO 钱包成为 P2P 挂单的载体 (区别于平台依赖)
    - 链接 = 钱包独立挂单的"分享单元"
    - 用户体验: 像 Twitter / TG 链接预览, 点击即买

  数据源: api.getOrder(uuid) — 从后端 (跑钱包独立挂单的后端)
-->
<template>
  <div class="ov-page">
    <header class="ov-top">
      <button class="ov-back" @click="goBack">‹</button>
      <h1 class="ov-title">{{ t('orderView.page_title') }}</h1>
      <button v-if="order" class="ov-share" @click="onShare" :title="t('orderView.share_title')">↗</button>
    </header>

    <!-- 加载 -->
    <section v-if="loading" class="ov-section">
      <div class="ov-loading">
        <div class="ov-spinner"></div>
        <div>{{ t('orderView.loading') }}</div>
      </div>
    </section>

    <!-- 错误 (统一 ErrorBanner) -->
    <section v-else-if="errMsg" class="ov-section">
      <ErrorBanner
        severity="error"
        :title="t('common.load_failed')"
        :message="errMsg"
        :retry-label="t('orderView.retry_label')"
        @retry="loadOrder"
      />
    </section>

    <!-- 挂单详情 -->
    <section v-else-if="order" class="ov-section">
      <!-- Hero -->
      <div class="ov-hero">
        <div class="ov-hero-emoji">{{ order.side === 'sell' ? '💰' : '🛒' }}</div>
        <div class="ov-hero-text">
          <div class="ov-hero-title">{{ order.pair ?? t('orderView.hero_pair_unknown') }}</div>
          <div class="ov-hero-sub">
            <span class="ov-side" :class="order.side">{{ order.side === 'sell' ? t('orderView.side_sell') : t('orderView.side_buy') }}</span>
            <span class="ov-status" :class="order.status">{{ statusLabel(order.status) }}</span>
          </div>
        </div>
      </div>

      <!-- 详情卡 -->
      <div class="ov-card">
        <div class="ov-row">
          <span class="ov-label">{{ t('common.price') }}</span>
          <span class="ov-value mono big">{{ order.price }}</span>
        </div>
        <div class="ov-row">
          <span class="ov-label">{{ t('common.amount') }}</span>
          <span class="ov-value mono">{{ order.amount }}</span>
        </div>
        <div v-if="+order.filled > 0" class="ov-row">
          <span class="ov-label">{{ t('common.filled') }}</span>
          <span class="ov-value mono">{{ order.filled }}</span>
        </div>
        <div v-if="totalSats > 0" class="ov-row">
          <span class="ov-label">{{ t('market.total_price') }}</span>
          <span class="ov-value mono">≈ {{ formatBtc(totalSats) }} BTC</span>
        </div>
        <div class="ov-row">
          <span class="ov-label">{{ t('walletp2p.field.created') }}</span>
          <span class="ov-value">{{ formatTime(order.created_at) }}</span>
        </div>
        <div v-if="order.utxo_outpoint" class="ov-row">
          <span class="ov-label">UTXO</span>
          <span class="ov-value mono small">{{ order.utxo_outpoint }}</span>
        </div>
      </div>

      <!-- 操作 -->
      <div v-if="canBuy" class="ov-actions">
        <button class="ov-btn primary" @click="onBuy" :disabled="busy">
          {{ busy ? t('orderView.btn_processing') : t('orderView.btn_buy_now') }}
        </button>
        <div class="ov-actions-tip">
          {{ t('orderView.buy_tip') }}
        </div>
      </div>

      <!-- 卖家自看 (是自己的挂单) -->
      <div v-else-if="isOwnOrder" class="ov-actions">
        <button v-if="canCancel" class="ov-btn warn" @click="onCancel" :disabled="busy">
          {{ busy ? t('orderView.btn_cancelling') : t('orderView.btn_cancel') }}
        </button>
        <button class="ov-btn" @click="$router.push('/my-listings')">
          {{ t('orderView.view_my_listings') }}
        </button>
      </div>

      <!-- 已完成 / 已撤销 -->
      <div v-else class="ov-finished">
        {{ finishedReason }}
      </div>

      <!-- 卖家信息 -->
      <div class="ov-foot">
        <div class="ov-foot-label">{{ t('orderView.foot_label') }}</div>
        <div class="ov-foot-detail">
          {{ t('orderView.foot_detail') }}
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '../stores/useToastStore'
import { useWalletStore } from '../stores/useWalletStore'
import { api, type BackendOrder } from '../api/backend'
import ErrorBanner from '@/components/ErrorBanner.vue'
import { useModal } from '@/composables/useModal'
import { useT } from '@/i18n'

const { t } = useT()


const modal = useModal()




const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

const order = ref<BackendOrder | null>(null)
const loading = ref(false)
const errMsg = ref('')
const busy = ref(false)

//  真精准 isOwnOrder: loadOrder 同步真拉 listOrdersByAddress, 把当前地址名下所有 uuid 缓存,
//          点开页面真比对 order.id 是否在其中 → 真隐藏 Buy 按钮防自买自单 (替原硬编码 false).
const myOrderIds = ref<Set<string>>(new Set())

const orderUuid = computed(() => String(route.params.id ?? ''))

const isOwnOrder = computed(() => {
  // 精准 — 用 listOrdersByAddress 返回集合查 order.id, 钱包未连接返回 false 不挡 buyer
  if (!order.value) return false
  if (!walletStore.account?.address) return false
  return myOrderIds.value.has(order.value.id)
})

const canBuy = computed(() =>
  order.value
  && (order.value.status === 'open' || order.value.status === 'partial')
  && !isOwnOrder.value
)

const canCancel = computed(() =>
  order.value && (order.value.status === 'open' || order.value.status === 'partial')
)

const totalSats = computed(() => {
  if (!order.value) return 0
  const p = parseFloat(order.value.price)
  const a = parseFloat(order.value.amount)
  if (!Number.isFinite(p) || !Number.isFinite(a)) return 0
  return Math.round(p * a * 1e8)
})

const finishedReason = computed(() => {
  if (!order.value) return ''
  const map: Record<string, string> = {
    filled: t('orderView.finished_filled'),
    cancelled: t('orderView.finished_cancelled'),
    expired: t('orderView.finished_expired'),
    failed: t('orderView.finished_failed'),
  }
  return map[order.value.status] ?? t('orderView.finished_default')
})

async function loadOrder() {
  if (!orderUuid.value) {
    errMsg.value = t('orderView.err_no_id')
    return
  }
  loading.value = true
  errMsg.value = ''
  try {
    order.value = await api.getOrder(orderUuid.value)
    // 并行拉挂单清单 — 钱包已连且 SIWE 登录, 用返回集合给 isOwnOrder 判
    // 失败静默 (后端宕 / 未登录 / 网络) → 退化成 myOrderIds 空集, Buy 按钮显示 (老行为)
    const addr = walletStore.account?.address
    if (addr) {
      try {
        const resp = await api.listOrdersByAddress(addr, 'all', 200)
        myOrderIds.value = new Set((resp.orders ?? []).map(o => o.id))
      } catch {
        myOrderIds.value = new Set()
      }
    }
  } catch (e: any) {
    errMsg.value = e?.message ?? t('orderView.err_load_fail')
  } finally {
    loading.value = false
  }
}

/**
 * 一键购买 — 三步原子交换 buyer flow.
 *
 * 1. 下单准备(演示) — 演示
 * 2. wallet 签名 PSBT (Worker 沙箱内, 私钥不出 Worker)
 * 3. 下单提交(演示) — 演示
 * 4. 显示 txid + 跳到 PendingTxBanner 流程
 *
 * 这是钱包独立挂单系统的真正闭环 — 朋友点链接 → 直接在 DEMO 钱包成交,
 * 不跳任何外站, 无需跳转外站.
 */
async function onBuy() {
  if (!walletStore.isConnected) {
    toast.warn(t('orderView.toast_no_wallet'))
    router.replace('/wallet/import')
    return
  }
  if (!order.value || !walletStore.account?.address) return
  const okBuy = await modal.confirmSimple({
    title: t('orderView.dlg_buy_title'),
    message: t('orderView.dlg_buy_message', { amount: order.value.amount, pair: order.value.pair ?? '', price: order.value.price }),
    confirmText: t('orderView.dlg_buy_confirm'),
  })
  if (!okBuy) return

  busy.value = true
  try {
    // Step 1: prepare — 后端构造 PSBT
    toast.info(t('orderView.toast_prepare_psbt'))
    const prep = await api.prepareOrder({
      address: walletStore.account.address,
      pair: order.value.pair ?? '',
      side: 'buy',
      price: order.value.price,
      amount: order.value.amount,
    })

    // Step 2: 签名 PSBT
    // 修复: 多方原子交换必须 autoFinalized=false + 指定 sign_indices,
    //       否则买家会尝试 finalize 卖家尚未 finalize 的 input, 导致广播失败 (同 TradePage 走法).
    toast.info(t('orderView.toast_sign_wait'))
    const signedPsbt = await walletStore.signPsbt(prep.psbt_base64, {
      autoFinalized: false,
      toSignInputs: prep.sign_indices && prep.sign_indices.length > 0
        ? prep.sign_indices
        : undefined,
    })

    // Step 3: submit — 后端验证 + 广播
    toast.info(t('orderView.toast_broadcasting'))
    const sub = await api.submitOrder({
      order_id: prep.order_id,
      psbt_base64: signedPsbt,
    })

    if (sub.status === 'failed') {
      throw new Error(t('orderView.err_broadcast_fail'))
    }

    toast.success(t('orderView.toast_buy_ok', { txid: sub.txid.slice(0, 12) }))

    // 写 pending tx + 跳详情
    try {
      const { usePendingTxs } = await import('../composables/usePendingTxs')
      usePendingTxs().addPendingTx({
        txid: sub.txid,
        chainId: 'bitcoin',
        type: 'transfer',
        feeRate: 0,
        rbfEnabled: false,
        toAddress: walletStore.account.address,
      })
      const { add: addTxHist } = await import('../services/txHistory')
      addTxHist({
        txid: sub.txid,
        kind: 'inscription-buy' as any,
        to: walletStore.account.address,
        feeSats: prep.fee_sats,
        network: walletStore.network, // 
      })
    } catch { /* 静默 */ }

    setTimeout(() => router.push(`/tx/${sub.txid}`), 1200)
  } catch (e: any) {
    const msg = e?.message ?? String(e)
    toast.error(t('orderView.toast_buy_fail', { msg: msg.slice(0, 80) }))
  } finally {
    busy.value = false
  }
}

async function onCancel() {
  if (!order.value || !walletStore.account?.address) return
  const okCancel = await modal.confirmSimple({
    title: t('orderView.dlg_cancel_title'),
    message: t('orderView.dlg_cancel_message'),
    confirmText: t('orderView.dlg_cancel_confirm'),
    danger: true,
  })
  if (!okCancel) return
  busy.value = true
  try {
    await api.cancelOrder(order.value.id, walletStore.account.address)
    toast.success(t('orderView.toast_cancelled'))
    await loadOrder()
  } catch (e: any) {
    toast.error(t('orderView.toast_cancel_fail', { e: e?.message ?? e }))
  } finally {
    busy.value = false
  }
}

async function onShare() {
  const shareUrl = window.location.href
  const shareTitle = t('orderView.share_title_tpl', { pair: order.value?.pair ?? '' })
  const shareText = `${order.value?.amount ?? ''} ${order.value?.pair ?? ''} → ${order.value?.price ?? ''}`
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> }
  if (typeof nav.share === 'function') {
    try { await nav.share({ title: shareTitle, text: shareText, url: shareUrl }); return } catch {}
  }
  try {
    await navigator.clipboard.writeText(shareUrl)
    toast.success(t('orderView.toast_link_copied'))
  } catch {}
}

function statusLabel(s: BackendOrder['status']): string {
  const map: Record<string, string> = {
    open: t('orderView.status_open'),
    partial: t('orderView.status_partial'),
    filled: t('orderView.status_filled'),
    cancelled: t('orderView.status_cancelled'),
    expired: t('orderView.status_expired'),
    failed: t('orderView.status_failed'),
  }
  return map[s] ?? s
}

function formatBtc(sats: number): string {
  if (!sats) return '0'
  return (sats / 1e8).toFixed(8).replace(/0+$/, '').replace(/\.$/, '')
}

function formatTime(t: string): string {
  if (!t) return ''
  return new Date(t).toLocaleString()
}

function goBack() {
  safeBack(router, 'order-view')
}

onMounted(loadOrder)
</script>

<style scoped>
.ov-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}

.ov-top { display: flex; align-items: center; gap: 8px; padding: 8px 0 12px; }
.ov-back { background: none; border: none; font-size: 28px; color: var(--text); width: 32px; height: 32px; cursor: pointer; }
.ov-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.ov-share {
  background: none; border: 1px solid var(--line); color: var(--text);
  width: 32px; height: 32px; border-radius: 50%; cursor: pointer; font-size: 16px;
}

.ov-section { margin-bottom: 14px; }

.ov-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(28, 28, 33, 0.5));
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.ov-hero-emoji { font-size: 36px; }
.ov-hero-title { font-size: 14px; font-weight: 700; }
.ov-hero-sub { font-size: 11px; color: var(--sub); margin-top: 4px; display: flex; gap: 8px; }

.ov-side, .ov-status {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 9px;
  font-weight: 700;
}
.ov-side.sell { background: rgba(244, 91, 115, 0.15); color: #ef5350; }
.ov-side.buy  { background: rgba(25, 195, 125, 0.15); color: #19C37D; }
.ov-status.open    { background: rgba(25, 195, 125, 0.15); color: #19C37D; }
.ov-status.partial { background: rgba(247, 147, 26, 0.15); color: #707A8A; }
.ov-status.filled  { background: rgba(247, 147, 26, 0.15); color: var(--orange); }
.ov-status.cancelled { background: rgba(112, 122, 138, 0.15); color: var(--sub); }
.ov-status.expired { background: rgba(255, 152, 0, 0.15); color: #F7931A; }
.ov-status.failed  { background: rgba(244, 91, 115, 0.15); color: #F45B73; }

.ov-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.ov-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 0;
  border-bottom: 1px dashed var(--line);
}
.ov-row:last-child { border-bottom: none; }
.ov-label { font-size: 11px; color: var(--sub); }
.ov-value { font-size: 13px; font-weight: 600; text-align: right; }
.ov-value.big { font-size: 18px; color: var(--orange); }
.ov-value.small { font-size: 10px; opacity: 0.7; word-break: break-all; max-width: 60%; }

.ov-actions { margin-bottom: 14px; }
.ov-btn {
  display: block; width: 100%;
  background: var(--card);
  border: 1px solid var(--line);
  color: var(--text);
  border-radius: 10px;
  padding: 14px;
  font-size: 14px; font-weight: 700;
  cursor: pointer;
  margin-bottom: 8px;
}
.ov-btn:hover { filter: brightness(1.1); }
.ov-btn.primary {
  background: linear-gradient(135deg, var(--orange), #F7931A);
  border: none;
  color: #fff;
}
.ov-btn.warn {
  background: rgba(244, 91, 115, 0.10);
  border-color: rgba(244, 91, 115, 0.30);
  color: #ef5350;
}
.ov-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.ov-actions-tip {
  font-size: 10px;
  color: var(--sub);
  text-align: center;
  margin-top: 8px;
  line-height: 1.5;
}

.ov-finished {
  background: rgba(112, 122, 138, 0.05);
  border: 1px dashed var(--line);
  border-radius: 8px;
  padding: 14px;
  text-align: center;
  font-size: 12px;
  color: var(--sub);
  margin-bottom: 14px;
}

.ov-foot {
  background: rgba(247, 147, 26, 0.05);
  border: 1px solid rgba(247, 147, 26, 0.18);
  border-radius: 8px;
  padding: 10px 12px;
  text-align: center;
}
.ov-foot-label { font-size: 11px; font-weight: 700; color: #707A8A; margin-bottom: 4px; }
.ov-foot-detail { font-size: 10px; color: var(--sub); }

.ov-loading, .ov-error {
  text-align: center;
  padding: 40px 20px;
}
.ov-spinner {
  display: inline-block;
  width: 32px; height: 32px;
  border: 3px solid var(--line);
  border-top-color: var(--orange);
  border-radius: 50%;
  animation: ov-spin 1s linear infinite;
  margin-bottom: 12px;
}
@keyframes ov-spin { to { transform: rotate(360deg); } }
.ov-error-icon { font-size: 36px; margin-bottom: 10px; }
.ov-error-title { font-size: 14px; font-weight: 700; color: #ff5252; margin-bottom: 8px; }
.ov-error-msg {
  font-size: 11px; color: var(--sub);
  background: rgba(244, 91, 115, 0.08);
  border: 1px solid rgba(244, 91, 115, 0.20);
  border-radius: 6px;
  padding: 8px 12px;
  margin: 0 16px 16px;
  word-break: break-all;
  text-align: left;
}
.ov-retry {
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 8px 20px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.mono { font-family: 'SF Mono', monospace; }
</style>
