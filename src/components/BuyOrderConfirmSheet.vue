<!--
  BuyOrderConfirmSheet — 订单确认 + 外站跳转 + 钱包持仓监听

  使用: modal.open(BuyOrderConfirmSheet, { listing, ticker })
  返回: boolean (是否已跳转去支付, true 后父组件应开启持仓刷新)

  设计:
    - 显示订单完整详情 (ticker / amount / unit / total / 卖家)
    - 显示目标市场 (OKX / Magic Eden / UniSat / Ordinals Wallet / BIS / DEMO 钱包内 / Nostr P2P)
    - DEMO 钱包内 / Nostr P2P: 直接跳 /order/:id (原子 PSBT 成交)
    - 外部市场: window.open 新窗口 + 钱包页提示"支付完成后持仓自动同步"
-->
<template>
  <div class="boc-sheet">
    <div class="boc-header">
      <h3 class="boc-title">{{ t('buyorder.title', '确认购买') }}</h3>
      <button class="boc-close" @click="onCancel">✕</button>
    </div>

    <!-- ticker icon + 名 -->
    <div class="boc-hero">
      <div class="boc-hero-icon" :style="{ background: iconBg }">
        <!-- 修复 (Bug 270): iconUrl 必须经协议白名单校验, 防 javascript:/data: 协议 + 防外站像素跟踪 -->
        <img v-if="safeIconUrl" :src="safeIconUrl" :alt="safeTicker" referrerpolicy="no-referrer" />
        <span v-else>{{ safeTicker.charAt(0).toUpperCase() || '?' }}</span>
      </div>
      <div class="boc-hero-info">
        <div class="boc-hero-amount mono">
          {{ amountDisplay }} <span class="boc-hero-ticker">{{ ticker }}</span>
        </div>
        <div v-if="inscriptionNumShort" class="boc-hero-sub mono">#{{ inscriptionNumShort }}</div>
      </div>
    </div>

    <!-- 订单明细 -->
    <div class="boc-rows">
      <div class="boc-row">
        <span class="boc-k">{{ t('buyorder.unit_price', '单价') }}</span>
        <span class="boc-v mono">{{ unitPriceText }}</span>
      </div>
      <div class="boc-row">
        <span class="boc-k">{{ t('buyorder.total_price', '总价') }}</span>
        <span class="boc-v boc-v-strong mono">{{ totalPriceText }}</span>
      </div>
      <div class="boc-row">
        <span class="boc-k">≈</span>
        <span class="boc-v-sub mono">{{ totalFiatText }}</span>
      </div>
      <div v-if="marketName" class="boc-row">
        <span class="boc-k">{{ t('buyorder.market', '成交市场') }}</span>
        <span class="boc-v">
          <span class="boc-market-chip" :class="`mp-${marketplace}`">
            {{ marketEmoji }} {{ marketName }}
          </span>
        </span>
      </div>
      <div v-if="sellerShort" class="boc-row">
        <span class="boc-k">{{ t('buyorder.seller', '卖方地址') }}</span>
        <span class="boc-v mono boc-v-click" :title="sellerAddr ?? ''" @click="copySeller">
          {{ sellerShort }}
        </span>
      </div>
    </div>

    <!-- 提示 / 安全说明 -->
    <div class="boc-notice">
      <div v-if="isWalletInternal" class="boc-notice-row boc-success">
        ✓ <span>{{ t('buyorder.notice.wallet', '钱包内原子成交 · 单笔 PSBT · 成功扣款后才到账, 无中间人风险') }}</span>
      </div>
      <div v-else class="boc-notice-row">
        🔗 <span>{{ t('buyorder.notice.external', '跳转至 {m} 完成支付. 完成后返回 DEMO, 持仓会自动同步.').replace('{m}', marketName) }}</span>
      </div>
    </div>

    <!-- 按钮 -->
    <div class="boc-actions">
      <button class="boc-btn boc-btn-ghost" @click="onCancel">
        {{ t('common.cancel', '取消') }}
      </button>
      <button class="boc-btn boc-btn-primary" @click="onConfirm">
        {{ isWalletInternal ? t('buyorder.btn.wallet', '前往钱包成交') : t('buyorder.btn.external', '前往 {m} 支付').replace('{m}', marketName) }}
        <span class="boc-btn-arrow">→</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useT } from '@/i18n'
import { copy as copyUtil } from '@/utils/clipboard'
import { toast } from '@/stores/useToastStore'
import { useFiat } from '@/utils/useFiat'

const { t } = useT()
const fiat = useFiat()

interface MarketQuote {
  marketplace: string
  marketplaceName?: string
  price: number          // sats (总价)
  unitPrice?: number     // sats/单位
  detailUrl: string
  ownerAddr?: string
}

interface Props {
  ticker: string
  amount?: string
  /** 首选市场 (最便宜的那个, 已排序) */
  market: MarketQuote
  /** 备用多市场 (可选, 这里不展开, 外部点击时才展示) */
  markets?: MarketQuote[]
  inscriptionId?: string
  inscriptionNum?: string
  iconUrl?: string
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (e: 'close', v: boolean): void
}>()

// 修复 (Bug 270, 273): ticker / iconUrl 安全清洗.
const TICKER_MAX = 24
const safeTicker = computed(() => {
  const s = typeof props.ticker === 'string' ? props.ticker : ''
  return s.slice(0, TICKER_MAX)
})

const ticker = safeTicker  // 兼容旧引用名
const amountDisplay = computed(() => props.amount ?? '1')

// iconUrl 必须是 https:// 或 data:image/ 开头才接受 (防 javascript: / data:text/html)
const safeIconUrl = computed(() => {
  const u = props.iconUrl
  if (typeof u !== 'string' || u.length === 0 || u.length > 2048) return ''
  if (/^https:\/\/[^\s<>"'`]+$/i.test(u)) return u
  if (/^data:image\/(png|jpeg|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(u)) return u
  return ''
})
const marketplace = computed(() => props.market?.marketplace ?? '')
const marketName = computed(() => props.market?.marketplaceName ?? (MARKETPLACE_LABEL[marketplace.value] ?? marketplace.value))
const marketEmoji = computed(() => MARKETPLACE_EMOJI[marketplace.value] ?? '🪙')
const isWalletInternal = computed(() => marketplace.value === 'dex-wallet' || marketplace.value === 'nostr')

const sellerAddr = computed(() => props.market?.ownerAddr ?? '')
const sellerShort = computed(() => {
  const s = sellerAddr.value
  if (!s) return ''
  if (s.length <= 14) return s
  return `${s.slice(0, 8)}…${s.slice(-6)}`
})

const inscriptionNumShort = computed(() => props.inscriptionNum ?? '')

const iconBg = computed(() => {
  // 按 ticker hash 生成颜色
  const sym = ticker.value
  let h = 0
  for (let i = 0; i < sym.length; i++) h = (h * 31 + sym.charCodeAt(i)) | 0
  const hue = Math.abs(h) % 360
  return `linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${(hue + 40) % 360} 65% 50%))`
})

// 修复 (Bug 271): NaN/Infinity 防御. 原 `u <= 0` 对 NaN 是 false 让 NaN 单价进入 UI.
function isPositiveNumber(n: any): n is number {
  return typeof n === 'number' && isFinite(n) && n > 0
}

/** 单价 sats / 总价 sats 格式化 */
const unitPriceText = computed(() => {
  const u = props.market?.unitPrice
  if (!isPositiveNumber(u)) return '—'
  return `${formatSubSat(u)} sats / ${ticker.value}`
})
const totalPriceText = computed(() => {
  const p = props.market?.price
  if (!isPositiveNumber(p)) return '—'
  if (p >= 1e6) return `${(p / 1e8).toFixed(6)} BTC`
  return `${p.toLocaleString()} sats`
})
const totalFiatText = computed(() => {
  const p = props.market?.price
  if (!isPositiveNumber(p)) return ''
  return fiat.fromBtc(p / 1e8)
})

function formatSubSat(v: number): string {
  if (v >= 1) return Math.round(v).toLocaleString()
  if (v >= 0.0001) return v.toFixed(6)
  return v.toExponential(3)
}

function onCancel() {
  emit('close', false)
}

async function onConfirm() {
  emit('close', true)
  // 成交执行由父组件 (Brc20TokenMarketPage) 承担:
  //   - wallet/nostr: router.push(detailUrl)
  //   - external: window.open(detailUrl, _blank)
}

async function copySeller() {
  if (!sellerAddr.value) return
  await copyUtil(sellerAddr.value)
  toast.success('卖方地址已复制')
}

const MARKETPLACE_LABEL: Record<string, string> = {
  'dex-wallet': 'DEMO 钱包',
  nostr: 'Nostr P2P',
  okx: 'OKX',
  magiceden: 'Magic Eden',
  unisat: 'UniSat',
  ordswap: 'OrdSwap',
  ordinalswallet: 'OrdinalsWallet',
}
const MARKETPLACE_EMOJI: Record<string, string> = {
  'dex-wallet': '🟢',
  nostr: '🌐',
  okx: '⚫',
  magiceden: '🟣',
  unisat: '🟡',
  ordswap: '🔵',
  ordinalswallet: '🟠',
}
</script>

<style scoped>
.boc-sheet {
  background: var(--color-bg);
  border-radius: 16px 16px 0 0;
  padding: 16px 16px 24px;
  min-width: min(100vw, 460px);
  max-height: 90vh;
  overflow-y: auto;
}
.boc-header {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 16px;
}
.boc-title { font-size: 16px; font-weight: 700; color: var(--color-text); margin: 0; }
.boc-close {
  border: none; background: transparent; color: var(--color-sub);
  font-size: 20px; cursor: pointer; padding: 4px 8px;
}

.boc-hero {
  display: flex; gap: 12px; align-items: center;
  padding: 14px;
  background: var(--color-bg2);
  border-radius: 12px;
  margin-bottom: 12px;
}
.boc-hero-icon {
  width: 56px; height: 56px;
  border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  color: #fff; font-size: 20px; font-weight: 700;
  overflow: hidden; flex-shrink: 0;
}
.boc-hero-icon img { width: 100%; height: 100%; object-fit: cover; }
.boc-hero-info { flex: 1; min-width: 0; }
.boc-hero-amount { font-size: 18px; font-weight: 800; color: var(--color-text); }
.boc-hero-ticker { font-size: 14px; color: var(--color-sub); margin-left: 4px; }
.boc-hero-sub { font-size: 11px; color: var(--color-sub); margin-top: 2px; }

.boc-rows {
  border: 1px solid var(--color-line);
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 12px;
}
.boc-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 14px;
  border-top: 1px solid var(--color-line);
  font-size: 13px;
}
.boc-row:first-child { border-top: none; }
.boc-k { color: var(--color-sub); }
.boc-v { color: var(--color-text); font-weight: 600; }
.boc-v-sub { color: var(--color-sub); font-size: 12px; }
.boc-v-strong { font-size: 15px; font-weight: 800; }
.boc-v-click { cursor: pointer; transition: color .15s; }
.boc-v-click:hover { color: var(--color-primary, #f5821a); }

.boc-market-chip {
  display: inline-flex; align-items: center; gap: 4px;
  font-size: 12px; font-weight: 600;
  padding: 3px 8px;
  border-radius: 6px;
  background: var(--color-bg2);
}

.boc-notice {
  margin-bottom: 16px;
}
.boc-notice-row {
  display: flex; gap: 8px; align-items: flex-start;
  padding: 10px 12px;
  background: var(--color-bg2);
  border-radius: 8px;
  font-size: 12px; color: var(--color-sub);
  line-height: 1.5;
}
.boc-success { color: var(--color-green); background: rgba(25, 195, 125, 0.08); }

.boc-actions {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 10px;
}
.boc-btn {
  padding: 13px 16px;
  border-radius: 10px;
  font-size: 14px; font-weight: 600;
  border: none;
  cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center;
  gap: 6px;
  transition: filter .15s, transform .06s;
}
.boc-btn:active { transform: scale(0.98); }
.boc-btn-ghost {
  background: var(--color-bg2);
  color: var(--color-sub);
}
.boc-btn-primary {
  background: var(--color-primary, #f5821a);
  color: #fff;
}
.boc-btn-primary:hover { filter: brightness(1.05); }
.boc-btn-arrow { font-size: 16px; }
</style>
