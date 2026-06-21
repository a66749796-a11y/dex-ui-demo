<template>
  <div class="nv">
    <header class="nv-head">
      <button class="nv-back" @click="goBack">‹</button>
      <h1>{{ t('nostrOrder.title') }}</h1>
      <button class="nv-fav" :class="{ active: isFav }" :title="isFav ? t('nostrOrder.unfav') : t('nostrOrder.fav')" @click="onToggleFav">
        {{ isFav ? '★' : '☆' }}
      </button>
      <button class="nv-share" :title="t('nostrOrder.share')" @click="onShare">↗</button>
    </header>

    <div v-if="loading" class="nv-loading">
      <div class="nv-spinner"></div>
      <div>{{ t('nostrOrder.loading') }}</div>
      <div class="nv-tip">{{ t('nostrOrder.loading_tip') }}</div>
    </div>

    <ErrorBanner
      v-else-if="errMsg"
      severity="error"
      :title="t('walletp2p.empty.title')"
      :message="errMsg"
      :retry-label="t('nostrOrder.retry')"
      @retry="loadEvent"
    />

    <div v-else-if="event" class="nv-body">
      <!-- 状态横幅 -->
      <div class="nv-banner">
        <span class="nv-banner-ico">🌐</span>
        <span class="nv-banner-text">
          <b>{{ t('nostrOrder.banner_title') }}</b><br />
          <small>{{ t('nostrOrder.banner_sub') }}</small>
        </span>
      </div>

      <!-- 挂单详情 -->
      <section class="nv-card">
        <div class="nv-row">
          <span class="nv-label">Inscription ID</span>
          <span class="nv-val mono nv-val-id" @click="copyText(event.inscriptionId)" :title="t('nostrOrder.click_to_copy')">
            {{ shortenHash(event.inscriptionId) }} 📋
          </span>
        </div>
        <div class="nv-row">
          <span class="nv-label">{{ t('nostrOrder.label_price') }}</span>
          <span class="nv-val nv-val-price">
            {{ event.priceSats.toLocaleString() }} <small>sats</small>
            <span class="nv-val-btc">≈ {{ btcPrice }} BTC</span>
          </span>
        </div>
        <div class="nv-row">
          <span class="nv-label">{{ t('nostrOrder.label_seller') }}</span>
          <span class="nv-val mono" :title="event.sellerPubkey">
            {{ shortenHash(event.sellerPubkey) }}
          </span>
        </div>
        <div class="nv-row">
          <span class="nv-label">{{ t('walletp2p.field.created') }}</span>
          <span class="nv-val">{{ formatTime(event.createdAt) }}</span>
        </div>
        <div class="nv-row">
          <span class="nv-label">{{ t('nostrOrder.label_relay') }}</span>
          <span class="nv-val mono" :title="event.relay">{{ shortRelay(event.relay) }}</span>
        </div>
      </section>

      <!-- PSBT 预览 (折叠) -->
      <section class="nv-card">
        <div class="nv-psbt-head" @click="psbtOpen = !psbtOpen">
          <span>{{ t('nostrOrder.psbt_head') }}</span>
          <span class="nv-psbt-len">{{ event.signedPsbt.length }} chars</span>
          <span class="nv-psbt-toggle">{{ psbtOpen ? '▼' : '▶' }}</span>
        </div>
        <div v-if="psbtOpen" class="nv-psbt-body">
          <textarea readonly class="nv-psbt-text mono" :value="event.signedPsbt"></textarea>
          <div class="nv-psbt-actions">
            <button class="nv-btn-ghost" @click="copyText(event.signedPsbt)">{{ t('nostrOrder.copy_psbt') }}</button>
          </div>
        </div>
      </section>

      <!-- 购买按钮 -->
      <section class="nv-card nv-buy-card">
        <button
          class="nv-buy-btn"
          :disabled="busy"
          @click="onBuy"
        >
          <span v-if="busy">{{ t('nostrOrder.busy') }}</span>
          <span v-else>{{ t('nostrOrder.buy_now', { sats: event.priceSats.toLocaleString() }) }}</span>
        </button>
        <div class="nv-buy-note">
          {{ t('nostrOrder.buy_note_title') }}<br/>
          {{ t('nostrOrder.buy_note_step1') }} ·
          {{ t('nostrOrder.buy_note_step2') }} ·
          {{ t('nostrOrder.buy_note_step3') }} ·
          {{ t('nostrOrder.buy_note_step4') }} ·
          {{ t('nostrOrder.buy_note_step5') }}
        </div>
      </section>

      <!-- 撤回挂单引导 (Nostr 协议无法删除事件, 但可让 PSBT 失效) -->
      <section v-if="isFav" class="nv-card nv-cancel-card">
        <div class="nv-cancel-h">{{ t('nostrOrder.cancel_h') }}</div>
        <p class="nv-cancel-p">
          {{ t('nostrOrder.cancel_p') }}
        </p>
        <ol class="nv-cancel-list">
          <li>{{ t('nostrOrder.cancel_step1_a') }} <span class="mono">{{ event.inscriptionId.slice(0, 16) }}…</span> {{ t('nostrOrder.cancel_step1_b') }}</li>
          <li>{{ t('nostrOrder.cancel_step2') }}</li>
          <li>{{ t('nostrOrder.cancel_step3') }}</li>
        </ol>
        <p class="nv-cancel-tip">
          {{ t('nostrOrder.cancel_tip_a') }}<b>{{ t('nostrOrder.cancel_tip_self') }}</b>{{ t('nostrOrder.cancel_tip_and') }}<b>{{ t('nostrOrder.cancel_tip_keys') }}</b>{{ t('nostrOrder.cancel_tip_b') }}
        </p>
      </section>

      <!-- 教育区 -->
      <section class="nv-card nv-edu">
        <h3>{{ t('nostrOrder.edu_title') }}</h3>
        <ul>
          <li>{{ t('nostrOrder.edu_step1') }}</li>
          <li>{{ t('nostrOrder.edu_step2') }}</li>
          <li>{{ t('nostrOrder.edu_step3') }}</li>
          <li>{{ t('nostrOrder.edu_step4') }}</li>
        </ul>
        <p class="nv-edu-link">
          {{ t('nostrOrder.edu_protocol_label') }} <a href="https://github.com/orenyomtov/openordex" target="_blank">OpenOrdex</a>
          ·
          {{ t('nostrOrder.edu_impl_label') }} {{ t('nostrOrder.edu_impl_value') }}
        </p>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '../stores/useToastStore'
import { useWalletStore } from '../stores/useWalletStore'
import { fetchOrdexEventById, type NostrInscriptionListing } from '../services/nostrOrdexApi'
// [SAFETY-NEUTERED] useNostrOrdexBuy(P2P/OTC 吃单成交)已移除 —— 纯 UI 展示版不含 P2P 买入。
const useNostrOrdexBuy = () => ({
  busy: ref(false),
  buyOrdex: async (..._args: unknown[]): Promise<never> => {
    throw new Error('[demo] P2P/OTC buy is disabled in this UI-only showcase')
  },
})
import ErrorBanner from '@/components/ErrorBanner.vue'
import { useModal } from '@/composables/useModal'
import { useT, getIntlLocale } from '@/i18n'

const { t } = useT()


const modal = useModal()




const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()
const { busy: buyBusy, buyOrdex } = useNostrOrdexBuy()

const event = ref<NostrInscriptionListing | null>(null)
const loading = ref(false)
const errMsg = ref('')
const busy = buyBusy
const psbtOpen = ref(false)
const isFav = ref(false)

const eventId = computed(() => String(route.params.id ?? ''))

const btcPrice = computed(() => {
  if (!event.value) return '0'
  return (event.value.priceSats / 1e8).toFixed(8).replace(/0+$/, '').replace(/\.$/, '')
})

async function loadEvent() {
  if (!eventId.value) {
    errMsg.value = t('nostrOrder.err_missing_id')
    return
  }
  loading.value = true
  errMsg.value = ''
  try {
    const ev = await fetchOrdexEventById({ eventId: eventId.value })
    if (!ev) {
      errMsg.value = t('nostrOrder.err_not_found')
    } else {
      event.value = ev
      // 同步收藏状态
      const m = await import('../services/nostrLocalHistory')
      isFav.value = m.isFavorited(ev.eventId)
    }
  } catch (e: any) {
    errMsg.value = e?.message ?? t('nostrOrder.err_load_failed')
  } finally {
    loading.value = false
  }
}

/**
 * 切换收藏状态 (写 localStorage 让用户在 MyListings/Me 看到).
 */
async function onToggleFav() {
  if (!event.value) return
  const m = await import('../services/nostrLocalHistory')
  const newState = m.toggleFavorite({
    eventId: event.value.eventId,
    inscriptionId: event.value.inscriptionId,
    priceSats: event.value.priceSats,
    sellerPubkey: event.value.sellerPubkey,
  })
  isFav.value = newState
  toast.success(newState ? t('nostrOrder.toast_favorited') : t('nostrOrder.toast_unfavorited'))
}

/**
 * [SAFETY-SCRUBBED] Nostr buyer flow 已在纯 UI 展示版禁用。
 * 原实现会解析卖家 PSBT、拉取买家 UTXO、本地签名并向区块链网络广播成交交易;
 * 这些真实网络/签名/广播步骤已全部移除, buyOrdex 现为抛错桩 (见上方 useNostrOrdexBuy)。
 * 此处保留 UI 流程 (确认弹窗等), 但不会发起任何真实交易。
 */
async function onBuy() {
  if (!walletStore.isConnected) {
    toast.warn(t('nostrOrder.toast_no_wallet'))
    router.replace('/wallet/import')
    return
  }
  if (!event.value) return

  // 用户确认价格 + 矿工费
  const priceBtc = (event.value.priceSats / 1e8).toFixed(8)
  const ok = await modal.confirmSimple({
    title: t('nostrOrder.buy_dialog_title'),
    message: t('nostrOrder.buy_dialog_msg', {
      inscr: event.value.inscriptionId.slice(0, 16) + '...',
      sats: event.value.priceSats.toLocaleString(),
      btc: priceBtc,
    }),
    confirmText: t('nostrOrder.buy_dialog_confirm'),
  })
  if (!ok) return

  await buyOrdex({
    sellerSignedPsbt: event.value.signedPsbt,
    inscriptionId: event.value.inscriptionId,
  })
}

function onShare() {
  if (!event.value) return
  const url = `${window.location.origin}/order/nostr/${event.value.eventId}`
  if (navigator.share) {
    navigator.share({
      title: t('nostrOrder.share_title'),
      text: `Inscription ${event.value.inscriptionId.slice(0, 16)}... · ${event.value.priceSats} sats`,
      url,
    }).catch(() => {})
  } else {
    copyText(url)
    toast.success(t('nostrOrder.toast_link_copied'))
  }
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(t('nostrOrder.toast_copied'))
  } catch {
    toast.warn(t('nostrOrder.toast_copy_failed'))
  }
}

function shortenHash(h: string) {
  if (!h) return ''
  return h.length <= 16 ? h : h.slice(0, 8) + '…' + h.slice(-6)
}

function shortRelay(r: string) {
  return r.replace(/^wss:\/\//, '').slice(0, 20)
}

function formatTime(unix: number) {
  return new Date(unix * 1000).toLocaleString(getIntlLocale())
}

function goBack() {
  safeBack(router, 'nostr-order-view')
}

onMounted(loadEvent)
</script>

<style scoped>
.nv {
  min-height: 100vh;
  background: var(--bg, #0d0d10);
  color: var(--text, #f5f5f5);
  padding-bottom: 40px;
}

.nv-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px;
  background: var(--bg, #0d0d10);
  border-bottom: 1px solid var(--line, #2a2a30);
  position: sticky; top: 0; z-index: 10;
}
.nv-head h1 {
  font-size: 16px; font-weight: 700; margin: 0;
}
.nv-back, .nv-share, .nv-fav {
  background: transparent; border: none; color: var(--text);
  font-size: 22px; cursor: pointer; padding: 0 8px;
  font-family: inherit;
}
.nv-fav { font-size: 20px; }
.nv-fav.active { color: #F7931A; }
.nv-fav:hover { color: #F7931A; }

/* 撤回挂单卡 (橙色警告调) */
.nv-cancel-card {
  background: rgba(255, 152, 0, 0.06);
  border: 1px solid rgba(255, 152, 0, 0.30);
}
.nv-cancel-h {
  font-size: 13px;
  font-weight: 700;
  color: #F7931A;
  margin-bottom: 8px;
}
.nv-cancel-p {
  font-size: 12px;
  color: var(--text);
  line-height: 1.5;
  margin: 0 0 8px;
}
.nv-cancel-list {
  margin: 0 0 8px;
  padding-left: 20px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--sub);
}
.nv-cancel-list li { padding-left: 4px; }
.nv-cancel-tip {
  margin: 0;
  font-size: 11px;
  color: #F7931A;
  background: rgba(255, 152, 0, 0.08);
  padding: 6px 8px;
  border-radius: 6px;
}

.nv-loading {
  text-align: center; padding: 60px 20px;
  color: var(--sub, #707A8A);
}
.nv-spinner {
  width: 36px; height: 36px; margin: 0 auto 14px;
  border: 3px solid rgba(25, 195, 125, 0.20);
  border-top-color: #19C37D;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.nv-tip {
  margin-top: 8px; font-size: 11px;
  color: rgba(25, 195, 125, 0.6);
  font-family: 'SF Mono', monospace;
}

.nv-error {
  text-align: center; padding: 80px 20px;
}
.nv-error-ico { font-size: 48px; margin-bottom: 12px; }
.nv-error-h { font-size: 16px; font-weight: 700; margin-bottom: 6px; }
.nv-error-msg { color: var(--sub); font-size: 12px; margin-bottom: 16px; }
.nv-retry {
  background: var(--orange, #f7931a); color: #fff;
  border: none; border-radius: 999px;
  padding: 8px 20px; font-size: 13px;
  cursor: pointer; font-family: inherit;
}

.nv-body { padding: 12px 16px; }

.nv-banner {
  display: flex; gap: 10px; align-items: flex-start;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.10), rgba(25, 195, 125, 0.02));
  border: 1px solid rgba(25, 195, 125, 0.30);
  border-radius: 10px;
  padding: 12px;
  margin-bottom: 12px;
}
.nv-banner-ico { font-size: 22px; }
.nv-banner-text { font-size: 13px; line-height: 1.4; color: var(--text); }
.nv-banner-text small { color: var(--sub); font-size: 11px; }

.nv-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a30);
  border-radius: 10px;
  padding: 14px;
  margin-bottom: 10px;
}

.nv-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid var(--line, #2a2a30);
  font-size: 13px;
}
.nv-row:last-child { border-bottom: none; }
.nv-label { color: var(--sub, #707A8A); }
.nv-val { color: var(--text); font-weight: 600; text-align: right; }
.nv-val-id { cursor: pointer; }
.nv-val-id:hover { color: var(--orange); }
.nv-val-price { color: #19C37D; font-size: 14px; }
.nv-val-btc {
  display: block; font-size: 11px;
  color: var(--sub); font-weight: 400;
  margin-top: 2px;
}

.mono { font-family: 'SF Mono', Menlo, monospace; }

.nv-psbt-head {
  display: flex; align-items: center; gap: 8px;
  cursor: pointer;
  font-size: 13px; font-weight: 600;
}
.nv-psbt-len {
  flex: 1; color: var(--sub);
  font-size: 11px; font-family: monospace;
  text-align: right;
}
.nv-psbt-toggle { color: var(--sub); font-size: 11px; }
.nv-psbt-body { margin-top: 10px; }
.nv-psbt-text {
  width: 100%; min-height: 80px;
  background: var(--bg, #0d0d10);
  border: 1px solid var(--line);
  color: var(--sub);
  border-radius: 6px;
  padding: 8px;
  font-size: 10px;
  resize: vertical;
}
.nv-psbt-actions { margin-top: 8px; }
.nv-btn-ghost {
  background: rgba(25, 195, 125, 0.10);
  border: 1px solid rgba(25, 195, 125, 0.30);
  color: #19C37D;
  border-radius: 6px;
  padding: 6px 12px;
  font-size: 11px; font-weight: 600;
  cursor: pointer; font-family: inherit;
}

.nv-buy-card { padding: 16px 14px; }
.nv-buy-btn {
  width: 100%;
  background: linear-gradient(135deg, #19C37D, #19C37D);
  color: #fff; border: none;
  border-radius: 10px;
  padding: 14px;
  font-size: 14px; font-weight: 700;
  cursor: pointer; font-family: inherit;
}
.nv-buy-btn:disabled {
  opacity: 0.6; cursor: not-allowed;
}
.nv-buy-note {
  margin-top: 10px;
  font-size: 11px;
  color: var(--sub);
  line-height: 1.5;
  padding: 8px;
  background: rgba(255, 152, 0, 0.06);
  border-radius: 6px;
}

.nv-edu h3 {
  font-size: 14px; font-weight: 700;
  margin: 0 0 8px;
}
.nv-edu ul {
  margin: 0; padding-left: 16px;
  font-size: 12px; line-height: 1.7;
  color: var(--text);
}
.nv-edu-link {
  margin-top: 10px;
  font-size: 11px;
  color: var(--sub);
}
.nv-edu-link a {
  color: #19C37D;
  text-decoration: none;
}
.nv-edu-link a:hover { text-decoration: underline; }
</style>
