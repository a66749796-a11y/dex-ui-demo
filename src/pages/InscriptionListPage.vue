<template>
  <div class="lp">
    <!-- 顶部栏 -->
    <header class="lp-top">
      <button class="lp-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
      <h1 class="lp-title">{{ t('inscriptionList.title') }}</h1>
      <div class="lp-top-actions">
        <button class="lp-batch-toggle" :class="{ active: batchMode }" @click="toggleBatch">
          {{ batchMode ? t('inscriptionList.batch_toggle_cancel') : t('inscriptionList.batch_toggle_on') }}
        </button>
        <button class="lp-mint-btn" @click="$router.push('/mint/brc20')" :title="t('inscriptionList.mint_tooltip')">
          {{ t('inscriptionList.mint_btn') }}
        </button>
        <button class="lp-orders" @click="goMyOrders">{{ t('nav.me') }}</button>
      </div>
    </header>

    <!-- 加载态 -->
    <div v-if="insLoading" class="lp-loading">
      <div class="lp-spinner"></div>
      <div class="lp-loading-text">{{ t('inscriptionList.loading_inscriptions') }}</div>
    </div>

    <!-- 空态 (统一 EmptyState) -->
    <EmptyState
      v-else-if="inscriptions.length === 0 && !insLoading"
      preset="list"
      illustration="no-orders"
      :title="t('inscriptionList.empty_title')"
      :desc="t('inscriptionList.empty_desc')"
      :action-label="t('inscriptionList.empty_back')"
      :action-fn="goBack"
    />

    <!-- 铭文列表 (点击直接弹出定价 Sheet — 通用风格) -->
    <div v-else class="lp-body">
      <div class="lp-section-label">
        {{ t('inscriptionList.section_label') }} <span class="lp-count">{{ inscriptions.length }}</span>
      </div>
      <div class="lp-list" :class="{ 'with-batch-bar': batchMode && selectedIds.length > 0 }">
        <div
          v-for="ins in inscriptions"
          :key="ins.inscription_id"
          class="lp-row"
          :class="{ selected: isSelected(ins.inscription_id) }"
          @click="onRowClick(ins)">
          <div v-if="batchMode" class="lp-row-check">
            <span class="lp-check-box" :class="{ on: isSelected(ins.inscription_id) }">
              <svg v-if="isSelected(ins.inscription_id)" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            </span>
          </div>
          <div class="lp-row-left">
            <div class="lp-row-thumb">
              <LazyImage
                :src="`https://ordinals.com/content/${ins.inscription_id}`"
                aspect="1/1"
                rounded="8px"
                class="lp-row-img"
              />
              <span class="lp-row-badge">{{ ins.ticker }}</span>
            </div>
            <div>
              <div class="lp-row-name">{{ ins.amount }} {{ ins.ticker }}</div>
              <div class="lp-row-sub">#{{ ins.created_height }}</div>
            </div>
          </div>
          <div class="lp-row-right">
            <span v-if="!batchMode" class="lp-sell-tag">{{ t('inscriptionList.sell_tag') }}</span>
            <span v-if="!batchMode" class="lp-chevron">›</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 批量挂单底部固定栏 -->
    <transition name="sheet">
      <div v-if="batchMode && selectedIds.length > 0" class="lp-batch-bar">
        <div class="lp-bb-info">
          <span class="lp-bb-count">{{ t('inscriptionList.batch_selected', { n: selectedIds.length, total: inscriptions.length }) }}</span>
          <span class="lp-bb-action" @click="selectAll">{{ t('common.select_all') }}</span>
        </div>
        <button class="lp-bb-btn ghost" @click="batchSendInscriptions">{{ t('inscriptionList.batch_send') }}</button>
        <button class="lp-bb-btn" @click="openBatchSheet">{{ t('inscriptionList.batch_list') }}</button>
      </div>
    </transition>

    <!-- 批量挂单 Sheet -->
    <transition name="sheet">
      <div v-if="batchSheetOpen" class="lp-overlay" @click.self="batchSheetOpen = false">
        <div class="lp-sheet" @click.stop>
          <div class="lp-sheet-bar"></div>
          <div class="lp-batch-title">{{ t('inscriptionList.batch_title', { n: selectedIds.length }) }}</div>

          <div class="lp-batch-mode">
            <label :class="{ active: batchPriceMode === 'unit' }">
              <input type="radio" v-model="batchPriceMode" value="unit" />
              {{ t('inscriptionList.price_mode_unit') }}
            </label>
            <label :class="{ active: batchPriceMode === 'floor' }">
              <input type="radio" v-model="batchPriceMode" value="floor" />
              {{ t('common.floor_price') }}
            </label>
            <label :class="{ active: batchPriceMode === 'incr' }">
              <input type="radio" v-model="batchPriceMode" value="incr" />
              {{ t('inscriptionList.price_mode_incr') }}
            </label>
          </div>

          <div v-if="batchPriceMode === 'unit'" class="lp-price-section">
            <div class="lp-price-label">{{ t('inscriptionList.unit_label_sats') }}</div>
            <input v-model="batchUnitPrice" type="text" inputmode="decimal" :placeholder="t('inscriptionList.placeholder_price')" class="lp-price-input" />
          </div>
          <div v-else-if="batchPriceMode === 'incr'" class="lp-price-section">
            <div class="lp-price-label">{{ t('inscriptionList.incr_start_label') }}</div>
            <input v-model="batchIncrStart" type="text" inputmode="decimal" :placeholder="t('inscriptionList.placeholder_price')" class="lp-price-input" />
            <div class="lp-price-label" style="margin-top:10px">{{ t('inscriptionList.incr_pct_label') }}</div>
            <div class="lp-quick-prices">
              <button v-for="p in [1, 2, 5, 10]" :key="p" class="lp-qp" :class="{ active: batchIncrPct === p }" @click="batchIncrPct = p">+{{ p }}%</button>
            </div>
          </div>
          <div v-else class="lp-price-section">
            <div class="lp-price-label">{{ t('inscriptionList.use_floor_label') }}</div>
            <div class="lp-batch-floor">{{ batchFloorPrice || t('inscriptionList.loading_dots') }} {{ t('inscriptionList.sats_per_unit_suffix') }}</div>
          </div>

          <div class="lp-summary">
            <div class="lp-sum-row">
              <span>{{ t('inscriptionList.est_total') }}</span>
              <span class="lp-sum-val">{{ batchTotalBtc }} BTC</span>
            </div>
            <div class="lp-sum-row lp-sum-dim">
              <span>{{ t('market.platform_fee') }}</span>
              <span>-{{ batchPlatformFee }} BTC</span>
            </div>
            <div class="lp-sum-row lp-sum-total">
              <span>{{ t('order.expected_gain') }}</span>
              <span class="lp-green">{{ batchYouReceive }} BTC</span>
            </div>
          </div>

          <button class="lp-confirm-btn" :disabled="!canBatchSubmit" @click="executeBatchList">
            {{ t('inscriptionList.confirm_batch', { n: selectedIds.length }) }}
          </button>
        </div>
      </div>
    </transition>

    <!-- ========== 定价 Bottom Sheet (通用风格: 点击铭文直接弹出) ========== -->
    <transition name="sheet">
      <div v-if="sheetOpen" class="lp-overlay" @click.self="closeSheet">
        <div class="lp-sheet" @click.stop>
          <!-- Sheet 顶部拖拽条 -->
          <div class="lp-sheet-bar"></div>

          <!-- 铭文信息 -->
          <div class="lp-sheet-header">
            <div class="lp-sheet-thumb">
              <LazyImage
                v-if="selectedIns"
                :src="`https://ordinals.com/content/${selectedIns.inscription_id}`"
                aspect="1/1"
                rounded="10px"
                class="lp-sheet-img"
              />
            </div>
            <div class="lp-sheet-info">
              <div class="lp-sheet-ticker">{{ selectedIns?.ticker }}</div>
              <div class="lp-sheet-amt">{{ t('inscriptionList.detail_amount', { amount: selectedIns?.amount ?? '' }) }}</div>
            </div>
            <button class="lp-sheet-close" @click="closeSheet">✕</button>
          </div>

          <!-- 定价区域 -->
          <div class="lp-price-section">
            <div class="lp-price-label">{{ t('inscriptionList.unit_btc_label') }}</div>
            <div class="lp-price-row">
              <input
                ref="priceInputRef"
                v-model="listPrice"
                type="text"
                inputmode="decimal"
                :placeholder="t('inscriptionList.input_price_placeholder')"
                class="lp-price-input"
                @input="onPriceInput"
              />
              <span class="lp-price-unit">BTC</span>
            </div>

            <!-- 快捷定价按钮 (通用标配): 地板价 + 整数 sats -->
            <div class="lp-quick-prices">
              <button v-if="floorPrice" class="lp-qp" @click="setQuickPrice('floor')">{{ t('common.floor_price') }}</button>
              <button v-if="floorPrice" class="lp-qp" @click="setQuickPrice('-5')">-5%</button>
              <button v-if="floorPrice" class="lp-qp" @click="setQuickPrice('+5')">+5%</button>
              <button v-if="floorPrice" class="lp-qp" @click="setQuickPrice('+10')">+10%</button>
              <button class="lp-qp lp-qp-sats" @click="setQuickPriceSats(1000)">1K sats</button>
              <button class="lp-qp lp-qp-sats" @click="setQuickPriceSats(10000)">10K sats</button>
              <button class="lp-qp lp-qp-sats" @click="setQuickPriceSats(50000)">50K sats</button>
              <button class="lp-qp lp-qp-sats" @click="setQuickPriceSats(100000)">100K sats</button>
            </div>

            <!-- 实时换算 -->
            <div class="lp-convert" v-if="listPrice">
              ≈ {{ satsPriceDisplay }} sats
              <span v-if="usdPrice"> · ${{ usdPrice }}</span>
            </div>
          </div>

          <!-- 总价 + 费用摘要 -->
          <div class="lp-summary">
            <div class="lp-sum-row">
              <span>{{ t('inscriptionList.list_total') }}</span>
              <span class="lp-sum-val">{{ totalBtcDisplay }} BTC</span>
            </div>
            <div class="lp-sum-row lp-sum-dim">
              <span>{{ t('market.platform_fee') }}</span>
              <span>-{{ platformFee }} BTC</span>
            </div>
            <div class="lp-sum-row lp-sum-dim">
              <span>{{ t('inscriptionList.miner_fee_est') }}</span>
              <span>~{{ minerFee }} sats</span>
            </div>
            <div class="lp-sum-row lp-sum-total">
              <span>{{ t('inscriptionList.you_receive') }}</span>
              <span class="lp-green">{{ youReceive }} BTC</span>
            </div>
          </div>

          <!-- Nostr P2P 发布开关 -->
          <div class="lp-nostr-toggle" @click="publishToNostr = !publishToNostr">
            <div class="lp-nostr-info">
              <div class="lp-nostr-title">
                {{ t('inscriptionList.nostr_toggle_title') }}
                <span v-if="publishToNostr" class="lp-nostr-on">ON</span>
              </div>
              <div class="lp-nostr-desc">
                {{ t('inscriptionList.nostr_toggle_desc') }}
              </div>
            </div>
            <div class="lp-nostr-switch" :class="{ on: publishToNostr }">
              <div class="lp-nostr-knob"></div>
            </div>
          </div>

          <!-- 确认挂单按钮 -->
          <button
            class="lp-confirm-btn"
            :class="{ disabled: !canList, loading: signing }"
            :disabled="!canList || signing"
            @click="prepareAndSign">
            <span v-if="signing" class="lp-btn-spinner"></span>
            {{ signing ? signStatus : t('inscriptionList.confirm_list') }}
          </button>
        </div>
      </div>
    </transition>

    <!-- ========== 签名错误 Sheet ========== -->
    <transition name="sheet">
      <div v-if="signError" class="lp-overlay" @click.self="signError = ''">
        <div class="lp-sheet lp-sheet-mini" @click.stop>
          <div class="lp-sheet-bar"></div>
          <div class="lp-err-ico">⚠️</div>
          <div class="lp-err-title">{{ t('inscriptionList.list_failed_title') }}</div>
          <div class="lp-err-msg">{{ signError }}</div>
          <div class="lp-err-btns">
            <button class="lp-err-retry" @click="signError = ''; prepareAndSign()">{{ t('common.retry') }}</button>
            <button class="lp-err-cancel" @click="signError = ''">{{ t('nav.close') }}</button>
          </div>
        </div>
      </div>
    </transition>

    <!-- ========== 成功 Sheet ========== -->
    <transition name="sheet">
      <div v-if="successVisible" class="lp-overlay" @click.self="dismissSuccess">
        <div class="lp-sheet lp-sheet-mini" @click.stop>
          <div class="lp-sheet-bar"></div>
          <div class="lp-ok-ico">✓</div>
          <div class="lp-ok-title">{{ t('order.listed_success') }}</div>
          <div class="lp-ok-detail">
            <span>{{ selectedIns?.amount }} {{ selectedIns?.ticker }}</span>
            <span class="lp-ok-price">{{ listPrice }} BTC</span>
          </div>
          <div class="lp-ok-id">{{ t('inscriptionList.success_order_id', { id: orderId }) }}</div>

          <!-- Nostr P2P 发布结果 -->
          <div v-if="nostrResult" class="lp-ok-nostr">
            <div class="lp-ok-nostr-head">
              {{ t('inscriptionList.nostr_published_head') }}
              <span class="lp-ok-nostr-count">{{ t('inscriptionList.nostr_published_count', { n: nostrResult.published.length, total: nostrResult.published.length + nostrResult.failed.length }) }}</span>
            </div>
            <div class="lp-ok-nostr-id mono">Event: {{ nostrResult.eventId.slice(0, 16) }}…</div>
            <div class="lp-ok-nostr-relays">
              <span v-for="r in nostrResult.published" :key="r" class="lp-ok-relay-chip">
                {{ r.replace('wss://', '').slice(0, 16) }}
              </span>
            </div>
          </div>

          <div class="lp-ok-btns">
            <button class="lp-ok-primary" @click="onShareOrder">{{ t('inscriptionList.share_order_btn') }}</button>
            <button v-if="nostrResult" class="lp-ok-ghost" @click="onShareNostr">{{ t('inscriptionList.share_nostr_btn') }}</button>
            <button class="lp-ok-ghost" @click="goMyOrders">{{ t('inscriptionList.view_orders_btn') }}</button>
            <button class="lp-ok-ghost" @click="dismissSuccess">{{ t('inscriptionList.continue_list_btn') }}</button>
          </div>
          <div class="lp-ok-tip">{{ t('inscriptionList.share_tip') }}</div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { usePriceStore } from '../stores/usePriceStore'
import {
  api, isIndexerEnabled, isBackendEnabled,
  type BRC20TransferableItem, type PlaceOrderReq,
} from '../api/backend'
import { toast } from '../stores/useToastStore'
import { buildListingPsbt } from '../wallet/local/psbtBuilder'
import * as localWallet from '../wallet/local/walletService'
import LazyImage from '@/components/LazyImage.vue'
import EmptyState from '@/components/EmptyState.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()
const priceStore = usePriceStore()

// ===== 状态 =====
const insLoading = ref(false)
const inscriptions = ref<BRC20TransferableItem[]>([])
const selectedIns = ref<BRC20TransferableItem | null>(null)

// Sheet 状态
const sheetOpen = ref(false)
const signing = ref(false)
const signStatus = ref('')
const signError = ref('')
const successVisible = ref(false)
const orderId = ref('')
const publishToNostr = ref(true) // 默认开启 P2P 发布
const nostrResult = ref<{ eventId: string; published: string[]; failed: string[] } | null>(null)
const priceInputRef = ref<HTMLInputElement | null>(null)

// 定价
const listPrice = ref('')
const floorPrice = ref('')
const floorPriceNum = ref(0)
const selectedPair = ref('')
const availablePairs = ref<string[]>([])
const minerFee = ref('1500')

// === 批量挂单状态 ===
const batchMode = ref(false)
const selectedIds = ref<string[]>([])
const batchSheetOpen = ref(false)
const batchPriceMode = ref<'unit' | 'floor' | 'incr'>('unit')
const batchUnitPrice = ref('') // sats / 枚
const batchIncrStart = ref('')
const batchIncrPct = ref(2)

function toggleBatch() {
  batchMode.value = !batchMode.value
  if (!batchMode.value) selectedIds.value = []
}
function isSelected(id: string) { return selectedIds.value.includes(id) }
function onRowClick(ins: BRC20TransferableItem) {
  if (batchMode.value) {
    const idx = selectedIds.value.indexOf(ins.inscription_id)
    if (idx >= 0) selectedIds.value.splice(idx, 1)
    else selectedIds.value.push(ins.inscription_id)
  } else {
    openPriceSheet(ins)
  }
}
function selectAll() {
  if (selectedIds.value.length === inscriptions.value.length) {
    selectedIds.value = []
  } else {
    selectedIds.value = inscriptions.value.map(i => i.inscription_id)
  }
}

const batchFloorPrice = computed(() => floorPriceNum.value > 0 ? floorPriceNum.value.toLocaleString() : '')

const batchTotalBtc = computed(() => {
  let totalSats = 0
  const selected = inscriptions.value.filter(i => selectedIds.value.includes(i.inscription_id))
  if (batchPriceMode.value === 'unit') {
    const unit = parseFloat(batchUnitPrice.value) || 0
    for (const ins of selected) totalSats += unit * (parseFloat(ins.amount) || 0)
  } else if (batchPriceMode.value === 'floor') {
    for (const ins of selected) totalSats += floorPriceNum.value * (parseFloat(ins.amount) || 0)
  } else {
    const start = parseFloat(batchIncrStart.value) || 0
    const pct = batchIncrPct.value / 100
    selected.forEach((ins, idx) => {
      totalSats += start * Math.pow(1 + pct, idx) * (parseFloat(ins.amount) || 0)
    })
  }
  return (totalSats / 1e8).toFixed(8)
})

const batchPlatformFee = computed(() => (parseFloat(batchTotalBtc.value) * 0.02).toFixed(8))
const batchYouReceive = computed(() => (parseFloat(batchTotalBtc.value) - parseFloat(batchPlatformFee.value)).toFixed(8))

const canBatchSubmit = computed(() => {
  if (selectedIds.value.length === 0) return false
  if (batchPriceMode.value === 'unit') return parseFloat(batchUnitPrice.value) > 0
  if (batchPriceMode.value === 'incr') return parseFloat(batchIncrStart.value) > 0
  if (batchPriceMode.value === 'floor') return floorPriceNum.value > 0
  return false
})

function openBatchSheet() {
  if (selectedIds.value.length === 0) return
  batchSheetOpen.value = true
}

/** 批量转账: 跳到 /inscription/send?ids=xxx,yyy */
function batchSendInscriptions() {
  if (selectedIds.value.length === 0) return
  router.push({
    path: '/inscription/send',
    query: { ids: selectedIds.value.join(',') },
  })
}

/**
 * 真批量挂单: 循环每条 selectedId, 复用 prepareAndSign 的核心 (取 UTXO + 构造 PSBT + 签名 + 提交).
 * - 单条失败不阻塞下一条 (Promise.allSettled 风格)
 * - 价格按 batchPriceMode 计算 (unit / floor / incr)
 * - 全部签完后 toast 报告 ok/fail 计数
 */
async function executeBatchList() {
  if (!canBatchSubmit.value) return
  const addr = walletStore.account?.address
  if (!addr) { toast.error(t('inscriptionList.toast_no_wallet')); router.replace('/wallet/import'); return }

  const selected = inscriptions.value.filter(i => selectedIds.value.includes(i.inscription_id))
  if (selected.length === 0) return

  // 计算每条的单价 (sats per unit)
  function priceSatsForIndex(idx: number): number {
    if (batchPriceMode.value === 'unit') {
      return Math.round((parseFloat(batchUnitPrice.value) || 0))
    } else if (batchPriceMode.value === 'floor') {
      return Math.round(floorPriceNum.value)
    } else {
      const start = parseFloat(batchIncrStart.value) || 0
      const pct = batchIncrPct.value / 100
      return Math.round(start * Math.pow(1 + pct, idx))
    }
  }

  toast.info(t('inscriptionList.toast_batch_processing', { n: selected.length }))
  signing.value = true
  signError.value = ''

  // 一次性拉 utxos, 避免 N 次 indexer 请求
  let utxosResp: any
  try {
    utxosResp = await api.listUtxos(addr)
  } catch (e: any) {
    signing.value = false
    toast.error('获取 UTXO 失败: ' + (e?.message ?? e))
    return
  }

  let okCount = 0
  let failCount = 0
  const wType = walletStore.walletType
  const network = walletStore.network === 'livenet' ? 'livenet' : 'testnet'

  for (let i = 0; i < selected.length; i++) {
    const ins = selected[i]
    signStatus.value = `${i + 1} / ${selected.length} — ${ins.ticker}`
    try {
      const [txid, voutStr] = ins.outpoint.split(':')
      const vout = parseInt(voutStr, 10)
      const matchedUtxo = utxosResp.utxos.find((u: any) => u.txid === txid && u.vout === vout)
      if (!matchedUtxo) throw new Error(`UTXO 未找到: ${ins.outpoint}`)

      const unitPriceSats = priceSatsForIndex(i)
      const totalSats = unitPriceSats * (parseFloat(ins.amount) || 0)
      if (totalSats <= 0) throw new Error('价格无效')

      let signedPsbt: string
      if (wType === 'local') {
        signedPsbt = await localWallet.buildAndSignListingPsbt(
          { txid: matchedUtxo.txid, vout: matchedUtxo.vout, sats: matchedUtxo.sats, scriptHex: matchedUtxo.script_hex },
          totalSats,
        )
      } else {
        const pubkey = walletStore.account?.compressedPublicKey || ''
        const unsignedPsbt = buildListingPsbt({
          inscriptionUtxo: { txid: matchedUtxo.txid, vout: matchedUtxo.vout, sats: matchedUtxo.sats, scriptHex: matchedUtxo.script_hex },
          sellerAddress: addr,
          sellerPubkey: pubkey,
          priceSats: totalSats,
          network,
        })
        signedPsbt = await walletStore.signPsbt(unsignedPsbt)
      }

      const orderReq: PlaceOrderReq = {
        address: addr,
        pair: selectedPair.value,
        side: 'sell',
        price: (totalSats / 1e8).toFixed(8),
        amount: ins.amount,
        psbt_base64: signedPsbt,
        utxo_outpoint: ins.outpoint,
      }
      await api.placeOrder(orderReq)
      okCount++
    } catch (e: any) {
      console.warn(`[batch list] ${ins.inscription_id} failed:`, e)
      failCount++
    }
  }

  signing.value = false
  signStatus.value = ''

  if (okCount > 0 && failCount === 0) {
    toast.success(t('inscriptionList.toast_batch_success', { n: okCount }))
  } else if (okCount > 0) {
    toast.success(`已挂 ${okCount} / ${selected.length}, 失败 ${failCount} 条`)
  } else {
    toast.error(`批量挂单全部失败 (${failCount} / ${selected.length})`)
  }

  batchSheetOpen.value = false
  batchMode.value = false
  selectedIds.value = []
  // 刷新列表 (剩余可挂)
  try { await loadInscriptions() } catch { /* 静默 */ }
}

// ===== 计算属性 =====
const totalBtcDisplay = computed(() => {
  const btc = parseFloat(listPrice.value)
  if (isNaN(btc) || btc <= 0) return '0.00000000'
  return btc.toFixed(8)
})

const satsPriceDisplay = computed(() => {
  const btc = parseFloat(listPrice.value)
  if (isNaN(btc) || btc <= 0) return '0'
  return Math.round(btc * 1e8).toLocaleString()
})

const usdPrice = computed(() => {
  const btc = parseFloat(listPrice.value)
  if (isNaN(btc) || btc <= 0) return ''
  const p = priceStore.bySymbol('BTC')
  if (!p) return ''
  return (btc * p.usd).toFixed(2)
})

const platformFee = computed(() => {
  const btc = parseFloat(listPrice.value)
  if (isNaN(btc) || btc <= 0) return '0'
  return (btc * 0.02).toFixed(8)
})

const youReceive = computed(() => {
  const btc = parseFloat(listPrice.value)
  if (isNaN(btc) || btc <= 0) return '0'
  return (btc - btc * 0.02).toFixed(8)
})

const canList = computed(() => {
  return selectedIns.value && selectedPair.value && parseFloat(listPrice.value) > 0
})

// ===== 方法 =====
function goBack() { safeBack(router, route.name as string) }
function goMyOrders() { router.push('/orders') }

/**
 * 分享挂单链接 — 让朋友点开链接直接在 DEMO 钱包成交.
 * 链接结构: {origin}/order/{orderId} (后续路由可拓展为深度链接)
 *
 * 优先 Web Share API (移动端 → 调起系统分享面板),
 * fallback 到 clipboard (复制链接).
 */
async function onShareOrder() {
  if (!orderId.value) {
    toast.error(t('inscriptionList.toast_order_id_missing'))
    return
  }
  const shareUrl = `${window.location.origin}/order/${encodeURIComponent(orderId.value)}`
  const shareTitle = t('inscriptionList.share_order_title', {
    amount: selectedIns.value?.amount ?? '',
    ticker: selectedIns.value?.ticker ?? '',
  })
  const shareText = t('inscriptionList.share_order_text', {
    amount: selectedIns.value?.amount ?? '',
    ticker: selectedIns.value?.ticker ?? '',
    price: listPrice.value,
  })

  // Web Share API (iOS Safari / Android Chrome / 部分桌面浏览器支持)
  const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> }
  if (typeof nav.share === 'function') {
    try {
      await nav.share({ title: shareTitle, text: shareText, url: shareUrl })
      return
    } catch (e: any) {
      // 用户取消或失败, 走 fallback
      if (e?.name === 'AbortError') return
    }
  }

  // Fallback: 复制到剪贴板
  try {
    await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`)
    toast.success(t('inscriptionList.toast_link_copied'))
  } catch {
    toast.error(t('inscriptionList.toast_copy_failed_manual'))
  }
}

function openPriceSheet(ins: BRC20TransferableItem) {
  selectedIns.value = ins
  listPrice.value = ''
  signError.value = ''
  signing.value = false
  // 自动选交易对
  if (ins.ticker) {
    const pair = `${ins.ticker}/BTC`
    selectedPair.value = pair
    if (!availablePairs.value.includes(pair)) {
      availablePairs.value.push(pair)
    }
  }
  sheetOpen.value = true
  // 自动聚焦价格输入框
  setTimeout(() => priceInputRef.value?.focus(), 300)
  loadFloorPrice()
}

function closeSheet() {
  if (signing.value) return
  sheetOpen.value = false
}

function dismissSuccess() {
  successVisible.value = false
  selectedIns.value = null
  listPrice.value = ''
  nostrResult.value = null
  // 刷新铭文列表
  loadInscriptions()
}

/**
 * 分享 Nostr P2P 挂单链接 — 朋友点开后在 NostrOrderViewPage 直接购买.
 */
async function onShareNostr() {
  if (!nostrResult.value) return
  const url = `${window.location.origin}/order/nostr/${nostrResult.value.eventId}`
  const text = t('inscriptionList.nostr_share_text', {
    amount: selectedIns.value?.amount ?? '',
    ticker: selectedIns.value?.ticker ?? '',
    price: listPrice.value,
  })
  if (navigator.share) {
    try {
      await navigator.share({ title: t('inscriptionList.nostr_share_title'), text, url })
      return
    } catch { /* 用户取消 */ }
  }
  try {
    await navigator.clipboard.writeText(url)
    toast.success(t('inscriptionList.toast_nostr_link_copied'))
  } catch {
    toast.warn(t('inscriptionList.toast_copy_failed'))
  }
}

function onPriceInput() { /* 用于未来输入验证 */ }

function setQuickPrice(type: string) {
  if (!floorPriceNum.value) return
  let price = floorPriceNum.value
  switch (type) {
    case 'floor': price = floorPriceNum.value; break
    case '-5':    price = floorPriceNum.value * 0.95; break
    case '+5':    price = floorPriceNum.value * 1.05; break
    case '+10':   price = floorPriceNum.value * 1.10; break
  }
  listPrice.value = price.toFixed(8)
}

/** 直接整数 sats 设价 (1K/10K/50K/100K) — 适合 Nostr P2P 单条挂单 */
function setQuickPriceSats(sats: number) {
  listPrice.value = (sats / 1e8).toFixed(8)
}

/**
 * 核心: 构造真实 PSBT + 签名 + 提交挂单
 *
 * 完全自主: 不依赖任何第三方服务.
 *
 * 流程:
 * 1. 从数据源获取铭文 UTXO (txid, vout, sats, script_hex)
 * 2. 前端构造 PSBT (Input = 铭文 UTXO, Output = 卖家收款)
 *    签名类型: SIGHASH_SINGLE(0x03) | ANYONECANPAY(0x80) = 0x83
 * 3. 钱包签名 PSBT (local 走 Worker 沙箱 / 扩展走 provider)
 * 4. 提交签名后 PSBT + 挂单信息到后端
 */
async function prepareAndSign() {
  const addr = walletStore.account?.address
  if (!addr) { toast.error(t('inscriptionList.toast_no_wallet')); router.replace('/wallet/import'); return }
  if (!selectedIns.value) return

  signing.value = true
  signStatus.value = t('inscriptionList.sign_step_get_inscr')
  signError.value = ''

  try {
    // Step 1: 从我们自己的 indexer 获取铭文 UTXO
    signStatus.value = t('inscriptionList.sign_step_get_utxo')
    const utxosResp = await api.listUtxos(addr)
    const outpoint = selectedIns.value.outpoint // "txid:vout"
    const [txid, voutStr] = outpoint.split(':')
    const vout = parseInt(voutStr, 10)

    const matchedUtxo = utxosResp.utxos.find(
      u => u.txid === txid && u.vout === vout
    )
    if (!matchedUtxo) {
      throw new Error(t('inscriptionList.sign_err_utxo_not_found', { outpoint }))
    }

    const priceSats = Math.round(parseFloat(listPrice.value) * 1e8)

    // Step 2 + 3: 构造 PSBT + 签名
    signStatus.value = t('inscriptionList.sign_step_wait_sign')
    let signedPsbt: string

    const wType = walletStore.walletType

    if (wType === 'local') {
      // 本地钱包: Worker 沙箱内构造 + 签名, 私钥永不出 Worker
      signedPsbt = await localWallet.buildAndSignListingPsbt(
        {
          txid: matchedUtxo.txid,
          vout: matchedUtxo.vout,
          sats: matchedUtxo.sats,
          scriptHex: matchedUtxo.script_hex,
        },
        priceSats,
      )
    } else {
      // 扩展钱包 (Unisat / OKX): 前端构造未签名 PSBT, 调提供者签名
      // 修复: account 上是 compressedPublicKey (33-byte hex), 非 pubkey; buildListingPsbt 要求 33-byte compressed
      const pubkey = walletStore.account?.compressedPublicKey || ''
      const unsignedPsbt = buildListingPsbt({
        inscriptionUtxo: {
          txid: matchedUtxo.txid,
          vout: matchedUtxo.vout,
          sats: matchedUtxo.sats,
          scriptHex: matchedUtxo.script_hex,
        },
        sellerAddress: addr,
        sellerPubkey: pubkey,
        priceSats,
        // : 以 walletStore.network 为准 (与实际保管私钥的网络一致). signet 暂当 testnet 处理
        network: walletStore.network === 'livenet' ? 'livenet' : 'testnet',
      })
      try {
        signedPsbt = await walletStore.signPsbt(unsignedPsbt)
      } catch (e: any) {
        throw new Error(t('inscriptionList.sign_err_rejected', { err: e?.message ?? e }))
      }
    }

    signStatus.value = t('inscriptionList.sign_step_submit')

    // Step 4: 并行提交到后端 + Nostr (任意成功即认为挂单成功)
    const inscriptionId = selectedIns.value.inscription_id

    // 4a. 后端 (后端跑了才能成功)
    const backendPromise = (async () => {
      const orderReq: PlaceOrderReq = {
        address: addr,
        pair: selectedPair.value,
        side: 'sell',
        price: listPrice.value,
        amount: selectedIns.value!.amount,
        psbt_base64: signedPsbt,
        utxo_outpoint: outpoint,
      }
      const resp = await api.placeOrder(orderReq)
      return resp.uuid || String(resp.id)
    })()

    // 4b. Nostr P2P 发布 (永远免 key, 后端挂了也不影响)
    const nostrPromise = publishToNostr.value
      ? (async () => {
          signStatus.value = t('inscriptionList.sign_step_nostr_publish')
          const { publishOrdexListing } = await import('../services/nostrOrdexApi')
          return await publishOrdexListing({
            signedPsbt,
            inscriptionId,
            priceSats,
          })
        })()
      : Promise.resolve(null)

    const [backendRes, nostrRes] = await Promise.allSettled([backendPromise, nostrPromise])

    // 处理结果
    let backendOk = false
    let nostrOk = false

    if (backendRes.status === 'fulfilled') {
      orderId.value = backendRes.value
      backendOk = true
    } else {
      console.warn('[挂单] 后端提交失败 (后端可能未启动):', backendRes.reason)
    }

    if (nostrRes.status === 'fulfilled' && nostrRes.value) {
      nostrResult.value = {
        eventId: nostrRes.value.eventId,
        published: nostrRes.value.published,
        failed: nostrRes.value.failed,
      }
      if (nostrRes.value.published.length > 0) {
        nostrOk = true
        if (!orderId.value) orderId.value = `nostr:${nostrRes.value.eventId.slice(0, 8)}`

        // 写本地历史 (用户能在 MyListings/Me 页面看到)
        try {
          const { addEntry } = await import('../services/nostrLocalHistory')
          addEntry({
            eventId: nostrRes.value.eventId,
            type: 'published',
            inscriptionId,
            priceSats,
            ticker: selectedIns.value!.ticker,
            amount: selectedIns.value!.amount,
            publishedRelays: nostrRes.value.published,
            sellerPubkey: nostrRes.value.pubkey,
            signedPsbt,
            createdAt: Date.now(),
            status: 'active',
          })
        } catch (e) { console.warn('[Nostr] 写本地历史失败:', e) }
      }
    } else if (nostrRes.status === 'rejected') {
      console.warn('[挂单] Nostr 发布失败:', nostrRes.reason)
    }

    // 任意一个成功即视为挂单成功
    if (!backendOk && !nostrOk) {
      throw new Error(t('inscriptionList.list_err_both_failed', {
        backend: backendRes.status === 'rejected'
          ? backendRes.reason?.message ?? t('inscriptionList.backend_not_started')
          : 'OK',
      }))
    }

    // 成功 → 关闭定价 Sheet, 弹出成功 Sheet
    sheetOpen.value = false
    signing.value = false
    successVisible.value = true

  } catch (e: any) {
    signing.value = false
    sheetOpen.value = false
    signError.value = e?.message ?? String(e)
  }
}

// ===== 加载 =====
async function loadInscriptions() {
  const addr = walletStore.account?.address
  if (!addr || !isIndexerEnabled()) return
  insLoading.value = true
  try {
    const r = await api.brc20TransferableByAddress(addr)
    inscriptions.value = r.items ?? []
    // 如果 URL 带了 ticker, 自动打开第一个匹配的铭文定价 Sheet
    const qTicker = String(route.query.ticker ?? '')
    if (qTicker) {
      const match = inscriptions.value.find(i => i.ticker === qTicker)
      if (match) openPriceSheet(match)
    }
  } catch { /* 静默 */ }
  insLoading.value = false
}

async function loadPairs() {
  if (!isBackendEnabled()) return
  try {
    const pairs = await api.listPairs()
    availablePairs.value = (pairs ?? []).map((p: any) => p.symbol || `${p.base}/${p.quote}`)
  } catch { /* 静默 */ }
}

async function loadFloorPrice() {
  if (!selectedPair.value || !isBackendEnabled()) return
  try {
    const depth = await api.getDepth(selectedPair.value)
    const asks = depth?.asks ?? []
    if (asks.length > 0) {
      const raw = asks[0][0]
      floorPrice.value = raw
      floorPriceNum.value = parseFloat(raw) || 0
    }
  } catch { /* 静默 */ }
}

onMounted(() => {
  if (!walletStore.isConnected) {
    router.replace('/wallet/import')
    return
  }
  loadInscriptions()
  loadPairs()
})
</script>

<style scoped>
/* ===== 基础 ===== */
.lp {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif;
  padding-top: env(safe-area-inset-top, 0px);
}

/* ===== 顶部栏 ===== */
.lp-top {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 16px; position: sticky; top: 0;
  background: var(--bg, #0d0d0f); z-index: 10;
}
.lp-back {
  width: 34px; height: 34px; border: none;
  background: rgba(255,255,255,.08); border-radius: 50%;
  font-size: 20px; font-weight: 900; color: var(--text, #fff);
  cursor: pointer; display: flex; align-items: center; justify-content: center;
}
.lp-back:active { background: rgba(255,255,255,.15); }
.lp-title { font-size: 17px; font-weight: 800; margin: 0; }
.lp-orders {
  padding: 5px 12px; border: 1px solid rgba(255,255,255,.12);
  background: transparent; border-radius: 8px;
  font-size: 12px; font-weight: 600; color: #f7931a; cursor: pointer;
}
.lp-orders:active { background: rgba(247,147,26,.1); }

.lp-top-actions { display: flex; gap: 6px; }
.lp-batch-toggle {
  padding: 5px 12px; border: 1px solid rgba(255,255,255,.12);
  background: transparent; border-radius: 8px;
  font-size: 12px; font-weight: 700;
  color: var(--sub, #707A8A); cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.lp-batch-toggle.active {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; border-color: transparent;
}
.lp-mint-btn {
  padding: 5px 10px; border: 1px solid rgba(247,147,26,.4);
  background: rgba(247,147,26,.08); border-radius: 8px;
  font-size: 12px; font-weight: 700; color: #f7931a; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.lp-mint-btn:active { background: rgba(247,147,26,.15); }

/* 批量行选中态 */
.lp-row.selected { background: rgba(247,147,26,.12) !important; }
.lp-row-check { display: flex; align-items: center; justify-content: center; margin-right: 8px; }
.lp-check-box {
  width: 20px; height: 20px; border-radius: 50%;
  border: 2px solid rgba(255,255,255,.3);
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.lp-check-box.on {
  background: #f7931a; border-color: #f7931a;
}
.lp-list.with-batch-bar { padding-bottom: 80px; }

/* 批量底部固定栏 */
.lp-batch-bar {
  position: fixed; bottom: 0; left: 0; right: 0;
  display: flex; align-items: center; justify-content: space-between;
  gap: 12px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0));
  background: var(--card, #18181b);
  border-top: 1px solid rgba(255,255,255,.1);
  z-index: 50;
  box-shadow: 0 -4px 16px rgba(0,0,0,.3);
}
.lp-bb-info { display: flex; flex-direction: column; gap: 2px; }
.lp-bb-count { font-size: 13px; font-weight: 700; }
.lp-bb-action { font-size: 11px; color: #f7931a; cursor: pointer; }
.lp-bb-btn {
  flex: 1; max-width: 200px;
  padding: 12px; border: none; border-radius: 10px;
  font-size: 14px; font-weight: 800;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.lp-bb-btn:active { opacity: 0.85; }
.lp-bb-btn.ghost {
  background: transparent;
  color: var(--text);
  border: 1px solid var(--line);
  margin-right: 6px;
}
.lp-bb-btn.ghost:hover { border-color: var(--orange, #f7931a); color: var(--orange); }

/* 批量 Sheet */
.lp-batch-title {
  font-size: 15px; font-weight: 800;
  text-align: center; padding: 8px 0 12px;
}
.lp-batch-mode {
  display: grid; grid-template-columns: repeat(3, 1fr);
  gap: 6px; padding: 0 0 14px;
}
.lp-batch-mode label {
  display: flex; align-items: center; justify-content: center; gap: 4px;
  padding: 9px 0;
  background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.1);
  border-radius: 8px; cursor: pointer;
  font-size: 12px; font-weight: 600; color: var(--sub);
}
.lp-batch-mode label.active {
  background: rgba(247,147,26,.12);
  border-color: #f7931a;
  color: #f7931a;
}
.lp-batch-mode input { display: none; }

.lp-batch-floor {
  font-size: 16px; font-weight: 800;
  color: #f7931a;
  font-family: 'SF Mono', Menlo, monospace;
  padding: 14px;
  background: rgba(247,147,26,.08); border-radius: 10px;
  text-align: center;
}

/* ===== 加载 / 空态 ===== */
.lp-loading { text-align: center; padding: 80px 0; }
.lp-spinner {
  width: 32px; height: 32px; margin: 0 auto 10px;
  border: 2.5px solid rgba(255,255,255,.1); border-top-color: #f7931a;
  border-radius: 50%; animation: lp-spin .7s linear infinite;
}
@keyframes lp-spin { to { transform: rotate(360deg); } }
.lp-loading-text { color: rgba(255,255,255,.4); font-size: 13px; }
.lp-link-btn {
  padding: 10px 24px; border: none; background: rgba(255,255,255,.06);
  border-radius: 10px; color: #f7931a; font-size: 14px; font-weight: 700; cursor: pointer;
}

/* ===== 铭文列表 ===== */
.lp-body { padding: 0 16px 32px; }
.lp-section-label {
  font-size: 13px; font-weight: 700; color: rgba(255,255,255,.4);
  margin-bottom: 8px; padding: 0 2px;
}
.lp-count {
  display: inline-block; background: rgba(247,147,26,.15); color: #f7931a;
  font-size: 11px; font-weight: 800; padding: 1px 7px; border-radius: 99px;
  margin-left: 4px; vertical-align: middle;
}

/* Row — 主流交易所列表风格 */
.lp-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 14px; margin-bottom: 6px;
  background: rgba(255,255,255,.04); border-radius: 14px;
  cursor: pointer; transition: background .15s;
}
.lp-row:active { background: rgba(255,255,255,.08); }
.lp-row-left { display: flex; align-items: center; gap: 12px; }
.lp-row-thumb {
  width: 44px; height: 44px; border-radius: 10px; overflow: hidden;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  position: relative; flex-shrink: 0;
}
.lp-row-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.lp-row-badge {
  position: absolute; bottom: 0; left: 0; right: 0;
  background: rgba(0,0,0,.55); color: #fff; text-align: center;
  font-size: 9px; font-weight: 800; padding: 1px 0; letter-spacing: .3px;
}
.lp-row-name { font-size: 14px; font-weight: 700; }
.lp-row-sub { font-size: 11px; color: rgba(255,255,255,.35); margin-top: 2px; }
.lp-row-right { display: flex; align-items: center; gap: 6px; }
.lp-sell-tag {
  padding: 4px 10px; background: rgba(247,147,26,.12); color: #f7931a;
  font-size: 12px; font-weight: 700; border-radius: 6px;
}
.lp-chevron { font-size: 18px; color: rgba(255,255,255,.25); font-weight: 300; }

/* ===== Bottom Sheet 共用 ===== */
.lp-overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,.55);
  z-index: 200; display: flex; align-items: flex-end;
}
.lp-sheet {
  width: 100%; background: #1a1a1e; border-radius: 20px 20px 0 0;
  padding: 0 16px calc(16px + env(safe-area-inset-bottom, 0px));
  max-height: 85vh; overflow-y: auto;
}
.lp-sheet-mini { max-height: 60vh; }
.lp-sheet-bar {
  width: 36px; height: 4px; border-radius: 2px;
  background: rgba(255,255,255,.15); margin: 10px auto 14px;
}

/* Sheet 过渡动画 */
.sheet-enter-active, .sheet-leave-active { transition: opacity .2s; }
.sheet-enter-active .lp-sheet, .sheet-leave-active .lp-sheet {
  transition: transform .25s cubic-bezier(.4,.0,.2,1);
}
.sheet-enter-from, .sheet-leave-to { opacity: 0; }
.sheet-enter-from .lp-sheet, .sheet-leave-to .lp-sheet { transform: translateY(100%); }

/* Sheet Header */
.lp-sheet-header {
  display: flex; align-items: center; gap: 12px; margin-bottom: 16px;
}
.lp-sheet-thumb {
  width: 48px; height: 48px; border-radius: 10px; overflow: hidden;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  position: relative; flex-shrink: 0;
}
.lp-sheet-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.lp-sheet-info { flex: 1; }
.lp-sheet-ticker { font-size: 17px; font-weight: 800; }
.lp-sheet-amt { font-size: 13px; color: rgba(255,255,255,.45); margin-top: 2px; }
.lp-sheet-close {
  width: 28px; height: 28px; border-radius: 50%;
  background: rgba(255,255,255,.08); border: none; color: rgba(255,255,255,.5);
  font-size: 14px; cursor: pointer; display: flex; align-items: center; justify-content: center;
}

/* 定价 */
.lp-price-section { margin-bottom: 14px; }
.lp-price-label { font-size: 12px; font-weight: 600; color: rgba(255,255,255,.4); margin-bottom: 6px; }
.lp-price-row { display: flex; align-items: center; gap: 8px; }
.lp-price-input {
  flex: 1; border: none; background: rgba(255,255,255,.06);
  border-radius: 10px; padding: 13px 14px;
  font-size: 20px; font-weight: 700; font-family: 'SF Mono', monospace;
  color: #fff; outline: none; caret-color: #f7931a;
}
.lp-price-input::placeholder { color: rgba(255,255,255,.2); }
.lp-price-input:focus { box-shadow: 0 0 0 1.5px rgba(247,147,26,.5); }
.lp-price-unit { font-weight: 700; color: rgba(255,255,255,.35); font-size: 14px; }

/* 快捷按钮 */
.lp-quick-prices { display: flex; gap: 6px; margin-top: 10px; flex-wrap: wrap; }
.lp-qp {
  padding: 5px 12px; border: 1px solid rgba(255,255,255,.1);
  background: transparent; border-radius: 8px;
  font-size: 12px; font-weight: 600; color: rgba(255,255,255,.6); cursor: pointer;
  transition: all .15s;
}
.lp-qp:active { background: rgba(247,147,26,.12); border-color: #f7931a; color: #f7931a; }
.lp-qp-sats {
  border-color: rgba(25, 195, 125, .25);
  color: rgba(25, 195, 125, .80);
}
.lp-qp-sats:hover { border-color: rgba(25, 195, 125, .50); color: #19C37D; }
.lp-qp-sats:active { background: rgba(25, 195, 125, .15); border-color: #19C37D; color: #19C37D; }
.lp-convert { margin-top: 8px; font-size: 12px; color: rgba(255,255,255,.3); }

/* 费用摘要 */
.lp-summary {
  background: rgba(255,255,255,.03); border-radius: 12px;
  padding: 12px 14px; margin-bottom: 14px;
}
.lp-sum-row {
  display: flex; justify-content: space-between; padding: 5px 0;
  font-size: 13px;
}
.lp-sum-dim { color: rgba(255,255,255,.35); }
.lp-sum-val { font-weight: 700; }
.lp-sum-total { font-weight: 800; padding-top: 8px; border-top: 1px solid rgba(255,255,255,.06); margin-top: 4px; }
.lp-green { color: #19c37d; }

/* Nostr P2P 发布开关 */
.lp-nostr-toggle {
  display: flex; align-items: center; gap: 12px;
  padding: 12px;
  margin-bottom: 12px;
  background: rgba(25, 195, 125, 0.08);
  border: 1px solid rgba(25, 195, 125, 0.25);
  border-radius: 10px;
  cursor: pointer;
  user-select: none;
}
.lp-nostr-info { flex: 1; min-width: 0; }
.lp-nostr-title {
  display: flex; align-items: center; gap: 6px;
  font-size: 13px; font-weight: 700;
  color: #fff;
  margin-bottom: 4px;
}
.lp-nostr-on {
  font-size: 9px; font-weight: 800;
  color: #19C37D;
  background: rgba(25, 195, 125, 0.20);
  border-radius: 4px;
  padding: 1px 6px;
  letter-spacing: 0.5px;
}
.lp-nostr-desc {
  font-size: 11px;
  color: rgba(255,255,255,.55);
  line-height: 1.4;
}
.lp-nostr-switch {
  flex-shrink: 0;
  width: 40px; height: 22px;
  background: rgba(255,255,255,.10);
  border-radius: 999px;
  position: relative;
  transition: background .2s;
}
.lp-nostr-switch.on {
  background: #19C37D;
}
.lp-nostr-knob {
  position: absolute;
  top: 2px; left: 2px;
  width: 18px; height: 18px;
  background: #fff;
  border-radius: 50%;
  transition: transform .2s;
}
.lp-nostr-switch.on .lp-nostr-knob {
  transform: translateX(18px);
}

/* 成功 Sheet · Nostr 发布结果 */
.lp-ok-nostr {
  width: 100%;
  margin: 12px 0 8px;
  padding: 10px;
  background: rgba(25, 195, 125, 0.08);
  border: 1px solid rgba(25, 195, 125, 0.25);
  border-radius: 8px;
}
.lp-ok-nostr-head {
  display: flex; align-items: center; justify-content: space-between;
  font-size: 12px; font-weight: 700;
  color: #19C37D;
  margin-bottom: 4px;
}
.lp-ok-nostr-count {
  font-size: 10px;
  color: rgba(25, 195, 125, 0.70);
  font-weight: 600;
}
.lp-ok-nostr-id {
  font-size: 10px;
  color: rgba(255,255,255,.40);
  margin-bottom: 6px;
}
.lp-ok-nostr-relays {
  display: flex; flex-wrap: wrap; gap: 4px;
}
.lp-ok-relay-chip {
  font-size: 9px;
  font-family: 'SF Mono', monospace;
  background: rgba(25, 195, 125, 0.15);
  color: rgba(25, 195, 125, 0.90);
  padding: 2px 6px;
  border-radius: 4px;
}
.mono { font-family: 'SF Mono', Menlo, monospace; }

/* 确认按钮 */
.lp-confirm-btn {
  width: 100%; padding: 15px; border: none; border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; font-size: 16px; font-weight: 800; cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: 8px;
  transition: opacity .15s; margin-bottom: 4px;
}
.lp-confirm-btn.disabled { opacity: .35; cursor: not-allowed; }
.lp-confirm-btn.loading { opacity: .7; }
.lp-btn-spinner {
  width: 18px; height: 18px;
  border: 2px solid rgba(255,255,255,.3); border-top-color: #fff;
  border-radius: 50%; animation: lp-spin .6s linear infinite;
}

/* ===== 错误 Sheet ===== */
.lp-err-ico { text-align: center; font-size: 36px; margin-bottom: 6px; }
.lp-err-title { text-align: center; font-size: 16px; font-weight: 800; margin-bottom: 6px; }
.lp-err-msg {
  text-align: center; font-size: 13px; color: rgba(255,255,255,.45);
  margin-bottom: 18px; word-break: break-word; line-height: 1.5;
}
.lp-err-btns { display: flex; gap: 8px; }
.lp-err-retry {
  flex: 1; padding: 13px; border: none; border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; font-size: 15px; font-weight: 800; cursor: pointer;
}
.lp-err-cancel {
  flex: 1; padding: 13px; border: 1px solid rgba(255,255,255,.1);
  background: transparent; border-radius: 12px;
  color: rgba(255,255,255,.6); font-size: 15px; font-weight: 700; cursor: pointer;
}

/* ===== 成功 Sheet ===== */
.lp-ok-ico {
  width: 56px; height: 56px; margin: 0 auto 10px;
  background: rgba(25,195,125,.15); border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 28px; font-weight: 900; color: #19c37d;
}
.lp-ok-title { text-align: center; font-size: 18px; font-weight: 800; margin-bottom: 12px; }
.lp-ok-detail {
  display: flex; justify-content: space-between;
  padding: 12px 14px; background: rgba(255,255,255,.04);
  border-radius: 10px; font-size: 14px; font-weight: 700; margin-bottom: 6px;
}
.lp-ok-price { color: #19c37d; }
.lp-ok-id {
  text-align: center; font-size: 11px; color: rgba(255,255,255,.25);
  margin-bottom: 16px; font-family: 'SF Mono', monospace;
}
.lp-ok-btns { display: flex; flex-direction: column; gap: 6px; }
.lp-ok-primary {
  width: 100%; padding: 14px; border: none; border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff; font-size: 15px; font-weight: 800; cursor: pointer;
}
.lp-ok-ghost {
  width: 100%; padding: 12px; border: none; background: transparent;
  color: rgba(255,255,255,.45); font-size: 14px; font-weight: 600; cursor: pointer;
}
</style>
