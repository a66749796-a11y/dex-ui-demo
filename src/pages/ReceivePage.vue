<template>
  <div class="receive-page">
    <div class="receive-content-area">

    <!-- 顶栏 -->
    <div class="recv-topbar" :data-from="fromDex ? 'dex' : ''" :data-ticker="initialTicker || ''">
      <div class="recv-back" @click="onBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </div>
      <div class="recv-title">{{ fromDex ? 'DEX · ' + t('receive.title') : t('receive.title') }}</div>
      <div style="width:22px"></div>
    </div>

    <!-- v3.1 简化的链 chip (去掉副文案, 仅显示链名称) -->
    <div v-if="!fromDex" class="chain-chip" @click="showChainPicker = true">
      <span class="cc-icon" :style="{ background: selectedChain.bgGradient }">{{ selectedChain.name.charAt(0) }}</span>
      <span class="cc-name">{{ selectedChain.name }}</span>
      <svg class="cc-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
    </div>

    <!-- DEX 模式: 仅显示链名 (不带锁图标, 语义靠 chain chip 不可点击表达) -->
    <div v-else class="chain-chip dex-locked">
      <span class="cc-icon" :style="{ background: selectedChain.bgGradient }">{{ selectedChain.name.charAt(0) }}</span>
      <span class="cc-name">{{ selectedChain.name }}</span>
    </div>

    <!-- 链选择 BottomSheet (非 DEX 模式) -->
    <BottomSheet v-if="!fromDex" v-model:visible="showChainPicker" title="选择网络">
      <div class="bs-chain-list">
        <div v-for="c in enabledChains" :key="c.id"
             class="bs-chain-row"
             :class="{ active: c.id === selectedChain.id }"
             @click="selectChain(c)">
          <span class="bs-chain-icon" :style="{ background: c.bgGradient }">{{ c.name.charAt(0) }}</span>
          <div class="bs-chain-info">
            <div class="bs-chain-name">{{ c.name }}</div>
            <div class="bs-chain-sub">{{ c.symbol }} · {{ c.addressFormat || c.kind }}</div>
          </div>
          <svg v-if="c.id === selectedChain.id" class="bs-chain-check" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#19C37D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
      </div>
    </BottomSheet>

    <!-- v3.1 BTC 地址类型 tabs (提前到 QR 之上, 接收页) -->
    <div
      v-if="selectedChain.kind === 'utxo' && selectedChain.id === 'bitcoin' && Object.keys(pathAddresses).length > 0"
      class="v31-path-tabs"
    >
      <button
        v-for="(label, type) in pathLabels"
        :key="type"
        class="v31-path-tab"
        :class="{ active: selectedAddressType === type }"
        :disabled="!pathAddresses[type]"
        @click="selectPathType(type as BtcPathType)"
      >
        <div class="v31-path-name">{{ label.name }}</div>
        <div class="v31-path-sub">{{ label.sub.split(' · ')[0] }}</div>
      </button>
    </div>

    <!-- v3.1 QR 卡片 (主视觉: 大 QR + 中心 logo + 链角标) -->
    <div class="v31-qr-card">
      <div class="v31-qr-display">
        <canvas ref="qrCanvas" class="qrcode-canvas"></canvas>
        <div class="v31-qr-placeholder" v-if="!currentAddress">
          <svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="var(--sub,#707A8A)" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
        </div>
        <!-- 中心 chain logo overlay (通用做法) -->
        <div v-if="currentAddress" class="v31-qr-logo">
          <span :style="{ background: selectedChain.bgGradient }">{{ selectedChain.symbol.charAt(0) }}</span>
        </div>
      </div>
    </div>

    <!-- v3.1 地址卡 (大字 monospace + 浅灰底) -->
    <div class="v31-addr-card">
      <div class="v31-addr-text" @click="copyAddress">
        {{ currentAddress || '请先导入钱包 / 解锁' }}
      </div>
      <!-- BTC 主网 多地址切换入口 (BIP-32 receive index, 通用 "+ 新地址") -->
      <div v-if="selectedChain.kind === 'utxo' && selectedChain.id === 'bitcoin'" class="v31-addr-index">
        <button type="button" class="v31-addr-index-btn" @click="openMultiAddrSheet">
          <span>地址 #{{ multiAddr.activeIndex.value }}</span>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
      </div>
    </div>

    <!-- 多地址候选抽屉 (BIP-32 receive index 列表) -->
    <BottomSheet v-model:visible="showMultiAddrSheet" title="切换收款地址">
      <div class="multi-addr-list">
        <div v-if="multiAddr.loading.value && multiAddr.addresses.value.length === 0" class="multi-addr-loading">
          加载中...
        </div>
        <div
          v-for="a in multiAddr.addresses.value"
          :key="a.index"
          class="multi-addr-item"
          :class="{ active: a.active }"
          @click="pickAddress(a.index)"
        >
          <div class="multi-addr-item-head">
            <span class="multi-addr-index">#{{ a.index }}</span>
            <span v-if="a.active" class="multi-addr-active-tag">当前</span>
          </div>
          <div class="multi-addr-text">{{ a.address }}</div>
        </div>
        <button
          class="multi-addr-add"
          :disabled="multiAddr.loading.value || multiAddr.isPrivateKeyOnly.value"
          @click="multiAddr.addNewAddress()"
        >
          + 新地址 (隐私增强)
        </button>
        <div v-if="multiAddr.isPrivateKeyOnly.value" class="multi-addr-hint">
          私钥导入用户仅支持单一地址, 需用助记词导入才可多地址
        </div>
      </div>
    </BottomSheet>

    <!-- v3.1 主 CTA: 复制地址 (实色满宽) -->
    <button class="v31-primary-cta" :disabled="!currentAddress" @click="copyAddress">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
      <span>{{ t('receive.copy_address') }}</span>
    </button>

    <!-- v3.1 次 actions: 分享 / 保存 / 海报 (描边小按钮横排) -->
    <div class="v31-secondary-actions">
      <button class="v31-secondary-btn" :disabled="!currentAddress" @click="shareQRCode">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
        <span>{{ t('common.share') }}</span>
      </button>
      <button class="v31-secondary-btn" :disabled="!currentAddress" @click="saveQRCodeImage">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        <span>保存图片</span>
      </button>
      <!-- P3: 品牌海报 (带渐变/标题/水印) -->
      <button class="v31-secondary-btn" :disabled="!currentAddress || sharingPoster" @click="makeAndSharePoster">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
        <span>{{ sharingPoster ? '生成中…' : '海报' }}</span>
      </button>
    </div>

    <!-- P3: 海报预览模态 (点击"海报"生成后弹出) -->
    <div v-if="showPosterSheet" class="poster-sheet-overlay" @click="showPosterSheet = false">
      <div class="poster-sheet" @click.stop>
        <div class="poster-sheet-bar"></div>
        <div class="poster-sheet-title">收款海报</div>
        <div v-if="posterDataUrl" class="poster-sheet-img">
          <img :src="posterDataUrl" alt="收款海报" />
        </div>
        <div class="poster-sheet-actions">
          <button class="v31-secondary-btn" @click="downloadPoster">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            <span>保存到相册</span>
          </button>
          <button class="v31-secondary-btn" @click="sharePosterNow">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
            <span>分享给朋友</span>
          </button>
        </div>
      </div>
    </div>

    <!-- v3.1 警示 banner (合并了原温馨提示 + chain chip 副文) -->
    <div class="v31-warn-banner">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
      <div class="v31-warn-text">
        <strong>仅支持 {{ selectedChain.name }} 网络</strong>资产转入<span v-if="fromDex">· 仅支持比特生态代币</span>
      </div>
    </div>


  </div>
</div><!-- /receive-page -->

<!-- 复制成功提示 -->
<div class="copy-success" v-if="showCopySuccess">
  <div class="success-message">
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#19C37D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:4px"><path d="M20 6L9 17l-5-5"/></svg>
    地址已复制到剪贴板
  </div>
</div>

<!-- 二维码分享模态框 -->
<div class="qrcode-modal" v-if="showQRCodeModal" @click="closeQRCodeModal">
  <div class="modal-content" @click.stop>
    <div class="modal-header">
          <div class="modal-title">分享二维码</div>
          <div class="modal-close" @click="closeQRCodeModal">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </div>
        </div>
        <div class="modal-qrcode"><svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="var(--sub,#707A8A)" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg></div>
        <div class="modal-address">{{ currentAddress }}</div>
        <div class="modal-actions">
          <button class="modal-btn" @click="shareToWhatsApp">WhatsApp</button>
          <button class="modal-btn" @click="saveQRCodeImage">保存图片</button>
        </div>
      </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { backToDex, safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { useChainStore } from '../stores/useChainStore'

import { usePriceStore } from '../stores/usePriceStore'
import { useEvmStore } from '../stores/useEvmStore'
import { useSolStore } from '../stores/useSolStore'
import { useTronStore } from '../stores/useTronStore'
import { useTonStore } from '../stores/useTonStore'
import { useCosmosStore } from '../stores/useCosmosStore'
import { useUtxoStore } from '../stores/useUtxoStore'
import { toast } from '../stores/useToastStore'
import BottomSheet from '../components/BottomSheet.vue'
import { useMultiAddress } from '../composables/useMultiAddress'
import type { ChainConfig } from '../config/chains'
import QRCode from 'qrcode'
import { useSharePoster } from '@/composables/useSharePoster'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()
const route = useRoute()

// 读上游传入的 from / ticker, 支持从 DEX 跳过来时保留上下文
const fromDex = computed(() => route.query.from === 'dex')
const initialTicker = computed(() => String(route.query.ticker || '').toUpperCase())

// 返回按钮 (v2 方案 A 修正):
// - from=dex 时优先 router.back() 保留 history 堆栈, 只在 deeplink (history.state.back 为空)
//   才 push('/assets') 兜底. 避免 v1 router.replace 截断 history 的问题.
// - 非 DEX 场景保持 router.back 原生行为.
function onBack() {
  if (fromDex.value) {
    backToDex(router)
  } else {
    safeBack(router, route.name as string)
  }
}

// v3: 一键提回逻辑移除 (用户反馈 接收页不需一键按钮)
// 仅保留 fromDex 上下文供顶部标题 + 链锁定示例. 一键提回需求请去 /transfer/out 独立完成.

const walletStore = useWalletStore()
const chainStore = useChainStore()
const priceStore = usePriceStore()
const evmStore = useEvmStore()
const solStore = useSolStore()
const tronStore = useTronStore()
const tonStore = useTonStore()
const cosmosStore = useCosmosStore()
const utxoStore = useUtxoStore()

// 链选择
const showChainPicker = ref(false)
const selectedChain = computed(() => chainStore.activeChain)
const enabledChains = computed(() => chainStore.enabledChains)
function selectChain(c: ChainConfig) {
  chainStore.switchChain(c.id)
  showChainPicker.value = false
  // 切到 BTC 链时加载 4 path 地址
  if (c.kind === 'utxo' && c.id === 'bitcoin') loadPathAddresses()
  renderQR()
}

// === BTC 多 path 地址切换 (P2TR / P2WPKH / P2SH-P2WPKH / P2PKH) ===
type BtcPathType = 'p2tr' | 'p2wpkh' | 'p2sh-p2wpkh' | 'p2pkh'
const pathAddresses = ref<Record<string, { address: string; pubkey: string; path?: string }>>({})
const selectedAddressType = ref<BtcPathType>('p2tr')  // 默认 P2TR (主流 Ordinals)
const pathLabels: Record<BtcPathType, { name: string; sub: string }> = {
  'p2tr': { name: 'Taproot', sub: 'bc1p... · m/86\'' },
  'p2wpkh': { name: 'SegWit', sub: 'bc1q... · m/84\'' },
  'p2sh-p2wpkh': { name: 'Nested', sub: '3... · m/49\'' },
  'p2pkh': { name: 'Legacy', sub: '1... · m/44\'' },
}

async function loadPathAddresses() {
  if (!walletStore.isConnected) return
  try {
    const walletSvc = await import('../wallet/local/walletService')
    const res = await walletSvc.getAllPathAddresses()
    pathAddresses.value = res
  } catch (e) {
    console.warn('[receive] loadPathAddresses failed:', e)
  }
}

function selectPathType(t: BtcPathType) {
  selectedAddressType.value = t
  renderQR()
}

// 请求金额 (可选, BIP-21 编码)
const requestAmount = ref('')
function onRequestAmountInput() {
  requestAmount.value = requestAmount.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
  renderQR()
}

// 二维码内容: 根据链类型生成对应 URI
const qrContent = computed(() => {
  const addr = currentAddress.value
  if (!addr) return ''
  const amt = parseFloat(requestAmount.value)
  const chain = selectedChain.value
  if (chain.kind === 'utxo' && amt > 0) {
    return `bitcoin:${addr}?amount=${amt}`
  }
  if (chain.kind === 'evm' && amt > 0) {
    // EIP-681: ethereum:addr?value=wei (simplified: just addr@chainId)
    return `ethereum:${addr}@${chain.chainId ?? 1}?value=${amt}`
  }
  return addr
})

// 收款地址: 根据当前链类型显示对应地址
const currentAddress = computed(() => {
  const chain = selectedChain.value
  if (chain.kind === 'evm' && evmStore.isConnected) {
    return evmStore.address
  }
  if (chain.kind === 'sol' && solStore.isConnected) {
    return solStore.address
  }
  if (chain.kind === 'tron' && tronStore.isConnected) {
    return tronStore.address
  }
  if (chain.kind === 'ton' && tonStore.isConnected) {
    return tonStore.address
  }
  if (chain.kind === 'cosmos' && cosmosStore.isConnected) {
    return cosmosStore.address
  }
  // DOGE / LTC
  if ((chain.id === 'dogecoin' || chain.id === 'litecoin') && utxoStore.getChain(chain.id).isConnected) {
    return utxoStore.getChain(chain.id).address
  }
  // BTC 主网 · 多 path: 返回选中类型的地址, fallback 到 walletStore (P2TR)
  if (chain.kind === 'utxo' && chain.id === 'bitcoin') {
    const p = pathAddresses.value[selectedAddressType.value]
    if (p?.address) return p.address
  }
  return walletStore.account?.address ?? ''
})
const addressStatus = ref<'available' | 'pending'>('available')

// === 多地址 (BIP-32 receive index) — 通用 "+ 新地址" ===
// 仅 BTC 主网 + 助记词导入用户启用; 私钥导入限单一地址.
const multiAddr = useMultiAddress()
const showMultiAddrSheet = ref(false)
async function openMultiAddrSheet() {
  showMultiAddrSheet.value = true
  if (multiAddr.addresses.value.length === 0) await multiAddr.loadAddresses(10)
}
async function pickAddress(idx: number) {
  await multiAddr.selectAddress(idx)
  showMultiAddrSheet.value = false
}
const showCopySuccess = ref(false)
const qrCanvas = ref<HTMLCanvasElement | null>(null)
const showQRCodeModal = ref(false)
const copyAddress = async () => {
  try {
    await navigator.clipboard.writeText(currentAddress.value)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = currentAddress.value
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
  }
  showCopySuccess.value = true
  toast.success('地址已复制')
  setTimeout(() => { showCopySuccess.value = false }, 3000)
}

const saveQRCodeImage = () => {
  if (!qrCanvas.value) return
  const link = document.createElement('a')
  link.download = 'receive-address.png'
  link.href = qrCanvas.value.toDataURL('image/png')
  link.click()
  toast.success('二维码已保存')
}

const shareQRCode = async () => {
  if (navigator.share && qrCanvas.value) {
    try {
      qrCanvas.value.toBlob(async (blob) => {
        if (!blob) return
        const file = new File([blob], 'address.png', { type: 'image/png' })
        await navigator.share({ title: '收款地址', text: currentAddress.value, files: [file] })
      })
    } catch { showQRCodeModal.value = true }
  } else {
    showQRCodeModal.value = true
  }
}
const closeQRCodeModal = () => { showQRCodeModal.value = false }
const shareToWhatsApp = () => {
  window.open(`https://wa.me/?text=${encodeURIComponent(currentAddress.value)}`, '_blank')
}

// ===== P3: 品牌海报分享 (useSharePoster) =====
const { generatePoster, sharing: sharingPoster, lastDataUrl: posterDataUrl } = useSharePoster()
const showPosterSheet = ref(false)

function shortenAddr(addr: string, head = 10, tail = 10): string {
  if (!addr) return ''
  if (addr.length <= head + tail + 3) return addr
  return `${addr.slice(0, head)}...${addr.slice(-tail)}`
}

async function makeAndSharePoster() {
  if (!currentAddress.value) return
  const dataUrl = await generatePoster({
    title: '收款地址',
    subtitle: `${selectedChain.value.name} 网络`,
    qrText: qrContent.value || currentAddress.value,
    bottomText: shortenAddr(currentAddress.value),
    watermark: '比特币原生 DEX',
  })
  if (dataUrl) {
    showPosterSheet.value = true
  } else {
    toast.error('生成海报失败')
  }
}

function downloadPoster() {
  if (!posterDataUrl.value) return
  const a = document.createElement('a')
  a.download = `receive-${Date.now()}.png`
  a.href = posterDataUrl.value
  a.click()
  toast.success('海报已保存')
}

async function sharePosterNow() {
  if (!posterDataUrl.value) return
  try {
    const blob = await (await fetch(posterDataUrl.value)).blob()
    const file = new File([blob], 'receive-poster.png', { type: 'image/png' })
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void>; canShare?: (d: ShareData) => boolean }
    if (nav.share && nav.canShare?.({ files: [file] })) {
      await nav.share({ title: '收款地址', text: currentAddress.value, files: [file] })
      showPosterSheet.value = false
      return
    }
  } catch (e: any) {
    if (e?.name === 'AbortError') { showPosterSheet.value = false; return }
  }
  // fallback: 直接下载
  downloadPoster()
}

// 生成 QR code (支持 BIP-21 URI) - v3 加大尺寸便于扫码
const renderQR = async () => {
  if (!qrCanvas.value || !qrContent.value) return
  await QRCode.toCanvas(qrCanvas.value, qrContent.value, {
    width: 240,
    margin: 2,
    errorCorrectionLevel: 'H', // 高纠错以容纳中心 logo overlay
    color: { dark: '#1E2329', light: '#ffffff' },
  })
}

onMounted(async () => {
  // v3: 修复 hydrate race 问题 -- walletStore.initialize() 是 async
  try { await walletStore.initialize() } catch { /* noop */ }
  if (!walletStore.isConnected) {
    // (2026-05-09) 用户需求 "不要锁", 不再跳 /wallet/unlock.
    // 没保存钱包 → /wallet/import; 已保存 → 等 App.vue 静默 auto-unlock 完成
    // (下方 watch isConnected 会自动补拉数据).
    let hasSaved = false
    try { hasSaved = await walletStore.hasWallet() } catch { /* noop */ }
    if (!hasSaved) {
      router.replace('/wallet/import')
      return
    }
    // 已保存: 不阻塞页面渲染, 等 isConnected 变 true
  }
  // v2 Phase B: fromDex 模式强制锁定到 Bitcoin 主网 (比特生态 only)
  if (fromDex.value && chainStore.activeChainId !== 'bitcoin') {
    chainStore.switchChain('bitcoin')
  }
  priceStore.start()
  walletStore.getBalance()
  // BTC 主网默认加载 4 path 地址
  if (selectedChain.value.kind === 'utxo' && selectedChain.value.id === 'bitcoin') {
    loadPathAddresses()
  }
  renderQR()
})
watch(qrContent, renderQR)
</script>

<style scoped>
.receive-page {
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
:root.theme-dark .receive-page {
  --bg: #111114;
  --card: #1c1c21;
  --soft: #2a2a30;
  --line: #333339;
  --text: #e8e8ec;
  --sub: #707A8A;
  --blue: #4d8eff;
  --amber: #F7931A;
}
.receive-page {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: var(--bg);
  display: flex;
  flex-direction: column;
  align-items: stretch;
  padding: 0;
  color: var(--text);
  min-height: 100dvh;
  min-height: 100svh;
  box-sizing: border-box;
  overflow: hidden;
}

@media (max-width: 430px) {
  .receive-page {
    overflow-x: hidden;
  }
}

.phone-container {
  width: 393px;
  min-height: 852px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
  position: relative;
}

/* 状态栏 */
.status-bar {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-md);
  font-weight: 700;
}

/* 顶部标题栏 */
.top-bar {
  padding: 10px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(8px);
}

.back-button {
  font-size: var(--font-size-md);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.back-button:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.back-button:active {
  background-color: rgba(0, 0, 0, 0.1);
}

.title {
  font-size: var(--font-size-md);
  font-weight: 900;
  letter-spacing: -0.5px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.title:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.icon-buttons {
  display: flex;
  gap: 14px;
  font-size: var(--font-size-lg);
}

.icon-btn {
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  transition: all 0.2s;
  user-select: none;
}

.icon-btn:hover {
  background-color: rgba(0, 0, 0, 0.05);
  transform: scale(1.1);
}

.icon-btn:active {
  background-color: rgba(0, 0, 0, 0.1);
  transform: scale(0.95);
}

/* (2026-05-12 ) 介绍卡片 — 透明浅灰底 黑字+灰字 */
.intro-card {
  margin-top: 6px;
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 24px;
  padding: 18px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  user-select: none;
}

.intro-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.intro-label {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.intro-title {
  margin-top: 6px;
  font-size: var(--font-size-md);
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -0.5px;
  color: var(--text);
}

.intro-subtitle {
  margin-top: 6px;
  font-size: var(--font-size-md);
  line-height: 1.6;
  color: var(--sub);
}

/* 地址卡片 */
.address-card {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px 18px;
}

.card-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  margin-bottom: 10px;
  cursor: pointer;
  padding: 4px 0;
  border-radius: 6px;
  transition: background-color 0.2s;
  user-select: none;
}

.card-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.address-display {
  min-height: 96px;
  border-radius: 18px;
  background: var(--soft);
  padding: 10px;
  font-size: var(--font-size-lg);
  line-height: 1.7;
  color: #8d95a0;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  transition: all 0.2s;
  user-select: none;
}

.address-display:hover {
  background: #e8ecf1;
}

.address-display:active {
  background: #e0e5ec;
}

.address-text {
  font-family: monospace;
  font-weight: 800;
  word-break: break-all;
}

.address-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(247, 147, 26, 0.9);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-lg);
  font-weight: 800;
  border-radius: 18px;
  opacity: 0;
  transition: opacity 0.2s;
}

.address-display:hover .address-overlay {
  opacity: 1;
}

.address-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 6px;
}

.address-label {
  font-size: var(--font-size-md);
  color: var(--sub);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background-color 0.2s;
  user-select: none;
}

.address-label:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.status-pill {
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
  transition: all 0.2s;
  user-select: none;
}

.status-pill.available {
  background: #edf9ef;
  color: #28b86d;
}

.status-pill.pending {
  background: #fff8ea;
  color: #cc8b11;
}

.status-pill:hover {
  transform: scale(1.05);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
}

.status-pill:active {
  transform: scale(0.95);
}

/* 二维码卡片（纵向：二维码大图 + 底部图标） */
.qrcode-card {
  margin-top: 10px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px;
}

.qrcode-display {
  width: 100%;
  height: 180px;
  border-radius: 12px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md);
  cursor: pointer;
  position: relative;
  overflow: hidden;
  transition: all 0.2s;
  user-select: none;
}

.qrcode-display:hover {
  background: #e8ecf1;
  transform: scale(1.01);
}

.qrcode-placeholder {
  color: #b3bac5;
}

.qrcode-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(247, 147, 26, 0.9);
  color: white;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-sm);
  font-weight: 800;
  border-radius: 12px;
  opacity: 0;
  transition: opacity 0.2s;
}

.qrcode-overlay:hover {
  opacity: 1;
}

.overlay-text {
  margin-bottom: 4px;
}

.overlay-icon {
  font-size: var(--font-size-lg);
}

.qrcode-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin-top: 10px;
}

.qrcode-action {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.qrcode-action:hover {
  background-color: rgba(0, 0, 0, 0.05);
  transform: scale(1.1);
}

.qrcode-action:active {
  transform: scale(0.9);
}

.action-icon {
  font-size: 16px;
}

/* 提示卡片 */
.tips-card {
  margin-top: 18px;
  background: #fff;
  border: 1px dashed #dbe2ec;
  border-radius: 18px;
  padding: 14px 16px;
  color: #5e6774;
  font-size: var(--font-size-md);
  line-height: 1.65;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.tips-card:hover {
  background: #FAFAFA;
  border-color: #F7931A;
  color: #4a5568;
}

/* 资产选择器 */
.asset-selector {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 10px;
  width: 100%;
}

.selector-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  margin-bottom: 6px;
  cursor: pointer;
  padding: 6px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.selector-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.asset-options {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.asset-option {
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 16px;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.asset-option:hover {
  background: #FAFAFA;
  border-color: var(--blue);
  transform: translateY(-2px);
}

.asset-option.selected {
  background: #edf3ff;
  border-color: var(--blue);
  color: var(--blue);
}

.asset-icon {
  font-size: var(--font-size-lg);
  margin-right: 8px;
}

.asset-name {
  font-size: var(--font-size-md);
  font-weight: 800;
}

.asset-symbol {
  font-size: var(--font-size-sm);
  color: var(--sub);
  margin-left: 8px;
}

/* 地址历史记录 */
.address-history {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 10px;
  width: 100%;
}

.history-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  padding: 6px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.history-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.toggle-icon {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.history-list {
  margin-top: 6px;
  border-top: 1px solid #F5F5F5;
  padding-top: 12px;
}

.history-item {
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.history-item:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.history-address {
  font-family: monospace;
  font-size: var(--font-size-md);
  font-weight: 700;
}

.history-time {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.history-usage {
  font-size: var(--font-size-sm);
  color: var(--blue);
  font-weight: 700;
}

/* 底部操作栏 */
.receive-content-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: stretch;
  width: 100%;
  padding: 8px 18px;
  box-sizing: border-box;
  overflow-y: auto;
}

.bottom-actions-inner {
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: 12px;
  align-items: center;
  margin-top: 6px;
}

.back-btn, .copy-btn {
  height: 52px;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-md);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.back-btn:hover, .copy-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.back-btn:active, .copy-btn:active {
  transform: translateY(0);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

.back-btn {
  background: var(--soft);
  color: #333;
}

.copy-btn {
  background: var(--blue);
  color: #fff;
}

/* 复制成功提示 */
.copy-success {
  position: fixed;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(17, 17, 17, 0.9);
  color: white;
  padding: 12px 24px;
  border-radius: 12px;
  font-size: var(--font-size-md);
  font-weight: 800;
  z-index: 1000;
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  animation: slideIn 0.3s ease-out;
}

.success-message {
  display: flex;
  align-items: center;
  gap: 8px;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateX(-50%) translateY(-20px);
  }
  to {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
}

/* 二维码分享模态框 */
.qrcode-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(4px);
}

.modal-content {
  background: white;
  border-radius: 24px;
  padding: 24px;
  width: 320px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.modal-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
}

.modal-close {
  font-size: var(--font-size-md);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.modal-close:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.modal-qrcode {
  height: 200px;
  background: #f8f9fa;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md);
  margin-bottom: 16px;
}

.modal-address {
  font-family: monospace;
  font-size: var(--font-size-md);
  text-align: center;
  margin-bottom: 20px;
  padding: 12px;
  background: #f8f9fa;
  border-radius: 12px;
  word-break: break-all;
}

.modal-actions {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.modal-btn {
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: white;
  color: var(--text);
  font-size: var(--font-size-md);
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.modal-btn:hover {
  background: #f8f9fa;
  border-color: var(--blue);
  color: var(--blue);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .phone-container {
    width: 100%;
    min-height: auto;
    border-radius: 0;
  }
  
  .bottom-actions-inner {
    width: 100%;
    border-radius: 0;
  }
  
  .asset-options {
    grid-template-columns: 1fr;
  }
  
  .modal-content {
    width: 90%;
    margin: 0 auto;
  }
  
  .modal-actions {
    grid-template-columns: 1fr;
  }
}
/* 充值金额卡片 */
.amount-card {
  background: var(--card);
  border-radius: 12px;
  border: 1px solid var(--line);
  padding: 10px 12px;
  margin-top: 6px;
}

.amount-card .card-title {
  font-size: var(--font-size-sm);
  color: var(--sub);
  margin-bottom: 6px;
  font-weight: 700;
}

.amount-input-wrapper {
  display: flex;
  align-items: center;
  background: var(--soft);
  border-radius: 10px;
  border: 1px solid var(--line);
  overflow: hidden;
}

.amount-input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  padding: 8px 10px;
  font-size: var(--font-size-lg);
  font-weight: 700;
  color: var(--text);
  min-width: 0;
}

.amount-input::placeholder {
  color: var(--sub);
  font-weight: 400;
}

.amount-unit {
  padding: 0 10px;
  font-size: var(--font-size-sm);
  color: var(--sub);
  font-weight: 700;
}

.balance-hint {
  margin-top: 6px;
  font-size: var(--font-size-sm);
  color: var(--sub);
  text-align: right;
}

/* 一键充值按钮 */
.deposit-btn-wrapper {
  margin-top: 6px;
  text-align: center;
}

.deposit-btn {
  width: 100%;
  height: 42px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: all 0.2s;
}

.deposit-btn:active {
  transform: scale(0.97);
}

.deposit-btn.pulse {
  animation: btnPulse 1.5s ease-in-out infinite;
}

.btn-icon {
  font-size: 16px;
}

/* 法币估算栏 */
.fiat-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  background: var(--soft);
  border-radius: 10px;
  border: 1px solid var(--line);
  cursor: pointer;
  margin-top: 6px;
  transition: all 0.2s;
}

.fiat-bar:active {
  background: var(--line);
}

.fiat-bar-label {
  font-size: var(--font-size-sm);
  color: var(--sub);
  font-weight: 600;
}

.fiat-bar-code {
  font-size: var(--font-size-md);
  color: var(--text);
  font-weight: 700;
  min-width: 36px;
}

.fiat-bar-value {
  flex: 1;
  font-size: var(--font-size-sm);
  color: var(--sub);
  text-align: right;
}

.fiat-bar-arrow {
  font-size: 10px;
  color: var(--sub);
}

/* 法币选择弹窗 */
.fiat-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.fiat-modal {
  background: var(--card);
  border-radius: 16px;
  width: 280px;
  max-height: 60vh;
  overflow-y: auto;
  border: 1px solid var(--line);
}

.fiat-modal-title {
  padding: 16px 20px 12px;
  font-size: var(--font-size-lg);
  font-weight: 700;
  color: var(--text);
  border-bottom: 1px solid var(--line);
}

.fiat-options {
  padding: 8px;
}

.fiat-option {
  display: flex;
  align-items: center;
  padding: 14px 12px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s;
}

.fiat-option:active {
  background: var(--soft);
}

.fiat-option.selected {
  background: var(--active-bg, rgba(247, 147, 26, 0.1));
}

.fiat-opt-name {
  flex: 1;
  font-size: var(--font-size-md);
  color: var(--text);
  font-weight: 600;
}

.fiat-opt-code {
  margin-right: 8px;
  font-size: var(--font-size-sm);
  color: var(--sub);
  font-weight: 500;
}

.fiat-opt-check {
  color: #667eea;
  font-weight: 900;
}

.fiat-estimate-line {
  padding: 4px 10px 0;
  font-size: var(--font-size-sm);
  color: var(--sub);
  text-align: left;
}

.amount-input-wrapper.amount-pulse {
  animation: inputPulse 1s ease-in-out infinite;
  border-color: #ff4757 !important;
  background: rgba(255, 71, 87, 0.08);
}

@keyframes inputPulse {
  0% { box-shadow: 0 0 0 0 rgba(255, 71, 87, 0.6); }
  50% { box-shadow: 0 0 0 10px rgba(255, 71, 87, 0.2); }
  100% { box-shadow: 0 0 0 0 rgba(255, 71, 87, 0.6); }
}

@keyframes btnPulse {
  0% { box-shadow: 0 0 0 0 rgba(247, 147, 26, 0.20); }
  70% { box-shadow: 0 0 0 12px rgba(247, 147, 26, 0); }
  100% { box-shadow: 0 0 0 0 rgba(247, 147, 26, 0); }
}

/* 温馨提示 */
.receive-tips {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 16px 18px;
}
.tips-title {
  font-weight: 800;
  font-size: 14px;
  margin-bottom: 10px;
}
.tips-item {
  position: relative;
  padding-left: 14px;
  font-size: 13px;
  color: var(--sub);
  line-height: 1.8;
}
.tips-item::before {
  content: '•';
  position: absolute;
  left: 0;
  color: var(--amber, #F7931A);
  font-weight: 900;
}

/* 链选择器 */
.chain-selector {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
  margin-bottom: 8px;
  transition: all 0.15s;
}
.chain-selector:active { opacity: 0.8; }
.chain-sel-icon {
  width: 28px; height: 28px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  color: #fff; font-size: 14px; font-weight: 800;
}
.chain-sel-name { font-weight: 800; font-size: 15px; flex: 1; }
.chain-sel-arrow { color: var(--sub); font-size: 12px; }

.chain-picker-dropdown {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  margin-bottom: 8px;
  overflow: hidden;
}
.chain-picker-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  cursor: pointer;
  transition: background 0.15s;
}
.chain-picker-item:active { background: var(--soft, rgba(0,0,0,0.03)); }
.chain-picker-item.active { background: rgba(247, 147, 26, 0.08); }
.cpi-icon {
  width: 24px; height: 24px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  color: #fff; font-size: 12px; font-weight: 800;
}
.cpi-name { flex: 1; font-weight: 600; font-size: 14px; }
.cpi-check { color: var(--amber, #F7931A); font-weight: 800; }

/* 请求金额卡片 */
.request-amount-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 8px;
}
.optional-tag {
  font-size: 11px;
  color: var(--sub);
  font-weight: 500;
  margin-left: 4px;
}
.request-input-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
}
.request-input {
  flex: 1;
  height: 40px;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 0 12px;
  font-size: 18px;
  font-weight: 700;
  font-family: 'SF Mono', Menlo, monospace;
  background: var(--soft, #F5F5F5);
  color: var(--text);
  outline: none;
}
.request-input:focus { border-color: var(--amber, #F7931A); }
.request-input::placeholder { color: var(--sub); font-weight: 400; }
.request-unit {
  font-size: 14px;
  font-weight: 700;
  color: var(--sub);
}
.request-hint {
  margin-top: 6px;
  font-size: 11px;
  color: var(--sub);
}

/* 顶栏 */
.recv-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0 8px;
}
.recv-back {
  width: 36px; height: 36px; border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; color: var(--text, #111);
  transition: background .15s;
}
.recv-back:active { background: var(--soft, #F5F5F5); }
.recv-title {
  font-size: 18px; font-weight: 800; letter-spacing: -0.3px;
}

/* 链选择 chip */
.chain-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px 5px 5px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 999px;
  cursor: pointer;
  margin-bottom: 12px;
  -webkit-tap-highlight-color: transparent;
  transition: border-color 0.15s;
}
.chain-chip:active { border-color: var(--orange, #F7931A); }
.cc-icon {
  width: 24px; height: 24px; border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  color: #fff; font-size: 12px; font-weight: 800;
}
.cc-name { font-size: 14px; font-weight: 700; color: var(--text); }
.cc-arrow { color: var(--sub); flex-shrink: 0; }

/* DEX 模式锁定标识 (fromDex) */
.chain-chip.dex-locked {
  cursor: default;
  border-color: rgba(247, 147, 26, 0.35);
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.06), rgba(118, 75, 162, 0.04));
}
.chain-chip.dex-locked:active { border-color: rgba(247, 147, 26, 0.35); }
.cc-lock-hint {
  font-size: 11px;
  color: var(--sub);
  margin-left: 4px;
  padding-left: 8px;
  border-left: 1px solid var(--line);
}

/* 一键从 DEX 提回按钮 */
.oneclick-recv-row {
  margin: 14px 0 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.oneclick-recv-btn {
  width: 100%;
  height: 44px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  font-size: 14px;
  font-weight: 900;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: all 0.2s;
  animation: btnPulse 2.4s ease-in-out infinite;
}
.oneclick-recv-btn:active { transform: scale(0.97); animation: none; }
.oneclick-hint {
  font-size: 11px;
  color: var(--sub);
  text-align: center;
  letter-spacing: 0.2px;
}

/* BottomSheet 链列表 */
.bs-chain-list { display: flex; flex-direction: column; gap: 2px; }
.bs-chain-row {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 8px; border-radius: 12px; cursor: pointer;
  transition: background 0.12s;
}
.bs-chain-row:active { background: rgba(0,0,0,0.04); }
.bs-chain-row.active { background: rgba(25, 195, 125, 0.08); }
.bs-chain-icon {
  width: 36px; height: 36px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  color: #fff; font-size: 15px; font-weight: 800; flex-shrink: 0;
}
.bs-chain-info { flex: 1; min-width: 0; }
.bs-chain-name { font-size: 15px; font-weight: 700; color: var(--text); }
.bs-chain-sub { font-size: 12px; color: var(--sub); margin-top: 2px; }
.bs-chain-check { flex-shrink: 0; }

/* ============================================== */
/* v3 重设计 (接收页设计)      */
/* ============================================== */

/* 二维码卡 - v3 加大主视觉 */
.qrcode-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 20px;
  padding: 24px 18px 18px;
  margin-bottom: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
}
.qrcode-display {
  position: relative;
  width: 256px;
  height: 256px;
  background: #fff;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  padding: 8px;
  border: 1px solid #EAECEF;
}
.qrcode-canvas {
  width: 240px !important;
  height: 240px !important;
  display: block;
}
.qrcode-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
/* 中心 logo overlay (通用做法) */
.qrcode-logo {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 44px;
  height: 44px;
  background: #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  pointer-events: none;
}
.qrcode-logo span {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 16px;
  font-weight: 900;
  letter-spacing: -0.5px;
}

/* 底部 3 圆形 action button */
.qrcode-actions {
  display: flex;
  gap: 28px;
  justify-content: center;
  align-items: center;
}
.qrcode-action {
  background: var(--soft, #F5F5F5);
  border: none;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  cursor: pointer;
  color: var(--text);
  transition: all 0.15s;
  position: relative;
  overflow: visible;
}
.qrcode-action:hover { background: var(--line, #EAECEF); transform: translateY(-1px); }
.qrcode-action:active { transform: scale(0.94); }
.qrcode-action span {
  position: absolute;
  bottom: -22px;
  font-size: 11px;
  font-weight: 700;
  color: var(--sub);
  white-space: nowrap;
}

/* v3 地址卡 */
.v3-address-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 16px 16px 14px;
  margin: 30px 0 14px;
  cursor: pointer;
  transition: all 0.15s;
  -webkit-tap-highlight-color: transparent;
}
.v3-address-card:hover { border-color: rgba(247, 147, 26, 0.4); }
.v3-address-card:active { transform: scale(0.99); background: var(--soft, #F5F5F5); }

.v3-address-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.v3-address-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.v3-chain-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.v3-chain-label { font-weight: 800; color: var(--text); }
.v3-chain-sub { color: var(--sub); }

.v3-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 700;
  background: rgba(112, 122, 138, 0.12);
  color: var(--sub);
}
.v3-status-pill.available { background: rgba(25, 195, 125, 0.12); color: #19a96a; }
.v3-status-pill.pending { background: rgba(255, 176, 32, 0.12); color: #cc8800; }
.v3-status-dot {
  width: 5px; height: 5px;
  border-radius: 50%;
  background: currentColor;
}

.v3-address-text {
  font-family: 'SF Mono', Menlo, Monaco, 'Courier New', monospace;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  line-height: 1.55;
  word-break: break-all;
  letter-spacing: -0.2px;
  padding: 4px 0 8px;
  border-bottom: 1px dashed var(--line);
}
.v3-address-foot {
  margin-top: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font-size: 12px;
  color: var(--sub);
  font-weight: 600;
}

/* v3 提示卡 */
.v3-receive-tips {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  background: rgba(247, 147, 26, 0.06);
  border: 1px solid rgba(247, 147, 26, 0.18);
  border-radius: 12px;
  color: #b45a00;
  margin-top: 8px;
}
:root.theme-dark .v3-receive-tips {
  background: rgba(247, 147, 26, 0.12);
  border-color: rgba(247, 147, 26, 0.35);
  color: #ffcc88;
}
.v3-receive-tips > svg { flex-shrink: 0; margin-top: 1px; }
.v3-tips-text { flex: 1; }
.v3-tips-line { font-size: 12.5px; line-height: 1.5; }
.v3-tips-line strong { font-weight: 800; }
.v3-tips-sub { color: var(--sub); margin-top: 2px; font-weight: 500; }

/* ============================================== */
/* v3.1 视觉重构 (通用 /  接收页)       */
/* ============================================== */

/* path tabs (chip 横排) */
.v31-path-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  padding: 2px 0;
}
.v31-path-tabs::-webkit-scrollbar { display: none; }
.v31-path-tab {
  flex: 1 0 auto;
  min-width: 76px;
  border: 1px solid var(--line);
  background: var(--card);
  border-radius: 12px;
  padding: 10px 12px;
  cursor: pointer;
  text-align: center;
  transition: all 0.15s;
  -webkit-tap-highlight-color: transparent;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.v31-path-tab:hover:not(:disabled) { border-color: rgba(247, 147, 26, 0.4); }
.v31-path-tab:disabled { opacity: 0.4; cursor: not-allowed; }
.v31-path-tab.active {
  border-color: var(--orange, #F7931A);
  background: rgba(247, 147, 26, 0.08);
  box-shadow: 0 0 0 1px var(--orange, #F7931A);
}
.v31-path-name { font-size: 13px; font-weight: 800; color: var(--text); }
.v31-path-sub { font-size: 10.5px; color: var(--sub); font-family: 'SF Mono', Menlo, monospace; }
.v31-path-tab.active .v31-path-sub { color: var(--orange, #F7931A); }

/* QR card v3.1 (大尺寸 + 浅灰外框) */
.v31-qr-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 20px;
  padding: 22px;
  margin-bottom: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
}
.v31-qr-display {
  position: relative;
  width: 256px;
  height: 256px;
  background: #fff;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  border: 1px solid #EAECEF;
}
.v31-qr-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.v31-qr-logo {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 48px;
  height: 48px;
  background: #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.12);
  pointer-events: none;
}
.v31-qr-logo span {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 17px;
  font-weight: 900;
  letter-spacing: -0.5px;
}

/* 地址卡 v3.1 (大字 monospace + 浅灰底) */
.v31-addr-card {
  background: var(--soft, #F5F5F5);
  border: 1px solid transparent;
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 14px;
  transition: all 0.15s;
}
.v31-addr-card:hover { border-color: rgba(247, 147, 26, 0.25); }
.v31-addr-text {
  font-family: 'SF Mono', Menlo, Monaco, 'Courier New', monospace;
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.55;
  word-break: break-all;
  letter-spacing: -0.2px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.v31-addr-text:active { opacity: 0.6; }

/* 主 CTA: 复制地址 */
.v31-primary-cta {
  width: 100%;
  height: 50px;
  border: none;
  border-radius: 14px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  font-size: 15px;
  font-weight: 900;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 10px;
  box-shadow: 0 2px 8px rgba(247, 147, 26, 0.13);
  transition: all 0.15s;
}
.v31-primary-cta:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(247, 147, 26, 0.18); }
.v31-primary-cta:active:not(:disabled) { transform: scale(0.98); }
.v31-primary-cta:disabled { opacity: 0.4; cursor: not-allowed; box-shadow: none; }

/* 次 actions: 分享 / 保存 */
.v31-secondary-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 14px;
}
.v31-secondary-btn {
  height: 44px;
  border: 1px solid var(--line);
  background: var(--card);
  border-radius: 12px;
  color: var(--text);
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: all 0.15s;
}
.v31-secondary-btn:hover:not(:disabled) {
  border-color: rgba(247, 147, 26, 0.4);
  color: var(--orange, #F7931A);
}
.v31-secondary-btn:active:not(:disabled) { transform: scale(0.97); }
.v31-secondary-btn:disabled { opacity: 0.4; cursor: not-allowed; }

/* 警示 banner v3.1 */
.v31-warn-banner {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  background: rgba(247, 147, 26, 0.08);
  border: 1px solid rgba(247, 147, 26, 0.22);
  border-radius: 10px;
  color: #b45a00;
}
:root.theme-dark .v31-warn-banner {
  background: rgba(247, 147, 26, 0.15);
  border-color: rgba(247, 147, 26, 0.4);
  color: #ffcc88;
}
.v31-warn-banner > svg { flex-shrink: 0; margin-top: 1px; }
.v31-warn-text { font-size: 12.5px; line-height: 1.5; flex: 1; }
.v31-warn-text strong { font-weight: 800; }

/* DEX 锁定 chip 锁图标 */
.cc-lock-svg { color: var(--sub); flex-shrink: 0; opacity: 0.6; margin-left: 2px; }

/* ===== P3: 海报分享 sheet ===== */
.poster-sheet-overlay {
  position: fixed; inset: 0; z-index: 500;
  background: rgba(0, 0, 0, 0.55);
  display: flex; align-items: flex-end; justify-content: center;
  animation: poster-fade-in 0.2s ease;
}
@keyframes poster-fade-in {
  from { background: rgba(0, 0, 0, 0); }
  to { background: rgba(0, 0, 0, 0.55); }
}
.poster-sheet {
  width: 100%;
  max-width: 420px;
  background: var(--card, #fff);
  border-radius: 16px 16px 0 0;
  padding: 12px 16px 24px;
  box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.08);
  animation: poster-slide-up 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
}
@keyframes poster-slide-up {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
.poster-sheet-bar {
  width: 40px; height: 4px; border-radius: 2px;
  background: var(--color-line, rgba(0, 0, 0, 0.15));
  margin: 4px auto 12px;
}
.poster-sheet-title {
  font-size: 15px; font-weight: 700;
  color: var(--text); text-align: center;
  margin-bottom: 12px;
}
.poster-sheet-img {
  display: flex; justify-content: center;
  padding: 0 24px;
  margin-bottom: 16px;
}
.poster-sheet-img img {
  max-width: 100%;
  width: 240px;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
  display: block;
}
.poster-sheet-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding: 0 8px;
}

/* 多地址索引按钮 (v31-addr-card 内) */
.v31-addr-index {
  margin-top: 10px;
  display: flex;
  justify-content: flex-end;
}
.v31-addr-index-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border: 1px solid rgba(255,255,255,0.12);
  background: rgba(255,255,255,0.04);
  color: var(--c-text-secondary, #aaa);
  font-size: 12px;
  border-radius: 14px;
  cursor: pointer;
  transition: all 0.18s ease;
}
.v31-addr-index-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--c-text-primary, #fff);
}

/* 多地址候选列表 (BottomSheet 内) */
.multi-addr-list {
  padding: 8px 12px 16px;
  max-height: 60vh;
  overflow-y: auto;
}
.multi-addr-loading {
  text-align: center;
  color: var(--c-text-secondary, #aaa);
  padding: 30px 0;
  font-size: 13px;
}
.multi-addr-item {
  padding: 12px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: all 0.18s ease;
}
.multi-addr-item:hover {
  background: rgba(255,255,255,0.04);
}
.multi-addr-item.active {
  border-color: var(--c-accent, #f7931a);
  background: rgba(247, 147, 26, 0.05);
}
.multi-addr-item-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.multi-addr-index {
  font-weight: 600;
  font-size: 14px;
  color: var(--c-text-primary, #fff);
}
.multi-addr-active-tag {
  font-size: 11px;
  padding: 2px 8px;
  background: var(--c-accent, #f7931a);
  color: #fff;
  border-radius: 8px;
}
.multi-addr-text {
  font-family: 'SF Mono', Menlo, monospace;
  font-size: 12px;
  color: var(--c-text-secondary, #aaa);
  word-break: break-all;
  line-height: 1.4;
}
.multi-addr-add {
  width: 100%;
  margin-top: 8px;
  padding: 12px;
  border: 1px dashed rgba(247, 147, 26, 0.5);
  background: transparent;
  color: var(--c-accent, #f7931a);
  font-size: 13px;
  font-weight: 500;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.18s ease;
}
.multi-addr-add:hover:not(:disabled) {
  background: rgba(247, 147, 26, 0.08);
}
.multi-addr-add:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.multi-addr-hint {
  margin-top: 8px;
  font-size: 12px;
  color: var(--c-text-secondary, #888);
  text-align: center;
  font-style: italic;
}

</style>