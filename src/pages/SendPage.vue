<template>
  <div class="send-page">
    <!-- 缩放内容: zoom 方式，保留盒模型 -->
    <div class="send-content-area">

    <!-- 顶栏 -->
    <div class="send-topbar" :data-from="fromDex ? 'dex' : ''" :data-ticker="initialTicker || ''">
      <div class="send-back" @click="onBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </div>
      <div class="send-title">{{ fromDex ? t('send.title_dex_prefix') + t('send.title') : t('send.title') }}</div>
      <div style="width:22px"></div>
    </div>

    <!-- 当前链 chip (DEX 模式下锁定 Bitcoin 主网, 隐藏链切换) -->
    <div v-if="!fromDex" class="send-chain-chip" @click="showChainPicker = true">
      <span class="scc-icon" :style="{ background: chainStore.activeChain.bgGradient }">{{ chainStore.activeChain.name.charAt(0) }}</span>
      <span class="scc-name">{{ chainStore.activeChain.name }}</span>
      <svg class="scc-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
    </div>

    <!-- DEX 模式: 仅显示链名 (不带锁图标, 语义靠 chain chip 不可点击表达) -->
    <div v-else class="send-chain-chip dex-locked">
      <span class="scc-icon" :style="{ background: chainStore.activeChain.bgGradient }">{{ chainStore.activeChain.name.charAt(0) }}</span>
      <span class="scc-name">{{ chainStore.activeChain.name }}</span>
    </div>

    <ChainSwitchSheet v-if="!fromDex" :open="showChainPicker" @close="showChainPicker = false" />

    <!-- 一键互转 (两侧语义对称): 交易所侧=发主网 (L2→L1), 主网侧=发 DEMO 网 (L1→L2)
         显示条件: 仅在比特生态链 (kind=utxo) 上显示, 排除 EVM/SOL/TRON -->
    <div v-if="chainStore.activeChain.kind === 'utxo'" class="oneclick-send-row">
      <button class="oneclick-send-btn" @click="oneclickSendToDex">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
        <span>{{ (fromDex || isDexL2) ? t('send.oneclick_to_l1') : t('send.oneclick_to_l2') }}</span>
      </button>
      <div class="oneclick-hint">{{ t('send.oneclick_hint') }}</div>
    </div>

    <!-- 目标地址卡片 -->
    <div class="address-card">
      <div class="card-header">
        <div class="card-title">{{ t('wallet.target_address') }}</div>
        <div class="card-action" @click="pasteAddress">
          <svg class="action-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
          <span class="action-label">{{ t('common.paste') }}</span>
        </div>
      </div>
      <div class="address-input" :class="{ 'addr-fill-pulse': addressFillPulse }" @click="focusAddressInput">
        <textarea v-model="targetAddress" 
                  ref="addressInput"
                  :placeholder="isEvmChain ? t('send.placeholder_evm_address') : t('send.placeholder_address')"
                  @input="onAddressInput"></textarea>
        <div class="address-actions">
          <span class="address-action" @click="clearAddress">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </span>
          <span class="address-action" @click="scanQRCode">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/></svg>
          </span>
          <span class="address-action" @click="showAddressBook">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>
          </span>
        </div>
      </div>
      <div class="address-validation" v-if="addressValidation.status">
        <span class="validation-icon" :class="addressValidation.status" v-html="addressValidation.icon"></span>
        <span class="validation-message">{{ addressValidation.message }}</span>
      </div>
    </div>

    <!-- 发送数量卡片 -->
    <div class="amount-card">
      <div class="card-header">
        <div class="card-title">{{ t('send.amount') }}</div>
        <div class="card-action" @click="setMaxAmount">
          <svg class="action-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          <span class="action-label">{{ t('common.max') }}</span>
        </div>
      </div>
      
      <div class="amount-input-container">
        <div class="amount-input" 
             :class="{ 'amount-pulse': amountClickPulse }"
             @click="focusAmountInput">
          <input v-model="amount" 
                 ref="amountInput"
                 type="text"
                 placeholder="0.00000000"
                 @input="onAmountInput">
          <div class="currency-selector" @click="toggleCurrencyDropdown">
            <span class="selected-currency">{{ selectedCurrency.symbol }} ▾</span>
            <div class="currency-dropdown" v-if="showCurrencyDropdown">
              <!-- 2026-05-16: 仅显示 symbol, 隐藏右侧英文/中文 name (用户反馈) -->
              <div class="currency-option" 
                   v-for="currency in availableCurrencies" 
                   :key="currency.id"
                   :class="{ 'selected': selectedCurrency.id === currency.id }"
                   @click.stop="selectCurrency(currency)">
                <span class="currency-symbol">{{ currency.symbol }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 法币选择（点击弹出） -->
      <div class="fiat-picker" @click="showFiatPicker = true">
        <span class="fiat-picker-label">{{ t('inscription.ticker') }}</span>
        <span class="fiat-picker-code">{{ selectedFiatCurrency }}</span>
        <span class="fiat-picker-arrow">▼</span>
      </div>
      <div class="fiat-estimate-line">≈ {{ fiatEstimate }}</div>

      <!-- 法币选择弹窗 -->
      <div class="fiat-picker-overlay" v-if="showFiatPicker" @click="showFiatPicker = false">
        <div class="fiat-picker-modal" @click.stop>
          <div class="fiat-picker-title">{{ t('send.fiat_picker_title') }}</div>
          <div class="fiat-picker-options">
            <div 
              v-for="fiat in fiatCurrencies" 
              :key="fiat.code"
              class="fiat-picker-option"
              :class="{ 'selected': selectedFiatCurrency === fiat.code }"
              @click="selectFiatCurrency(fiat.code)">
              <span class="fiat-option-name">{{ fiat.name }}</span>
              <span class="fiat-option-code">{{ fiat.code }}</span>
              <span class="fiat-option-check" v-if="selectedFiatCurrency === fiat.code"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>
            </div>
          </div>
        </div>
      </div>

      <!-- 余额和矿工费信息 -->
      <div class="amount-info">
        <div class="info-item">
          <div class="info-label">{{ t('wallet.available_balance') }}</div>
          <div class="info-value">{{ availableBalance }} {{ selectedCurrency.symbol }}</div>
        </div>
        <div class="info-item">
          <div class="info-label">{{ t('send.estimated_fee') }}</div>
          <div class="info-value">{{ estimatedMinerFee }} <span class="fee-fiat" v-if="feeInFiat">≈ {{ feeInFiat }}</span></div>
        </div>
      </div>

      <!-- 数量调节按钮 -->
      <div class="amount-adjustments">
        <div class="adjust-btn" 
             v-for="preset in amountPresets" 
             :key="preset.label"
             @click="applyAmountPreset(preset.value)">
          {{ preset.label }}
        </div>
      </div>
    </div>

    <!-- 警告框 -->
    <div class="warning-box">
      <div class="warning-content">
        <svg class="warning-svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#F7931A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        <span class="warning-text">{{ t('send.warn_double_check') }}</span>
      </div>
    </div>

    <!-- 发送详情预览 -->
    <div class="send-preview" v-if="showSendPreview">
      <div class="preview-title" @click="toggleSendPreview">{{ t('send.preview_title') }}</div>
      <div class="preview-details">
        <div class="preview-item">
          <span class="preview-label">{{ t('wallet.receive_address') }}</span>
          <span class="preview-value address-preview">{{ shortenAddress(targetAddress) }}</span>
        </div>
        <div class="preview-item">
          <span class="preview-label">{{ t('send.amount') }}</span>
          <span class="preview-value">{{ amount }} {{ selectedCurrency.symbol }}</span>
        </div>
        <div class="preview-item">
          <span class="preview-label">{{ t('common.miner_fee') }}</span>
          <span class="preview-value">{{ estimatedMinerFee }}</span>
        </div>
        <div class="preview-item">
          <span class="preview-label">{{ t('common.total') }}</span>
          <span class="preview-value total">{{ totalAmount }} {{ selectedCurrency.symbol }}</span>
        </div>
        <div class="preview-item">
          <span class="preview-label">{{ t('send.preview_eta_label') }}</span>
          <span class="preview-value">{{ t('send.preview_eta_10m') }}</span>
        </div>
      </div>
    </div>

    <!-- 高级选项 -->
    <div class="advanced-options" v-if="showAdvancedOptions">
      <div class="options-title" @click="toggleAdvancedOptions">{{ t('send.advanced_options') }}</div>
      <div class="options-content">
        <div class="option-item">
          <div class="option-label fee-row" @click="toggleFeePriority">
            <span>{{ t('send.fee_priority') }}</span>
            <span class="fee-source-tag" v-if="feeSourceText">
              {{ feeRatesLoading ? t('send.fee_updating') : feeSourceText }}
              <button class="fee-refresh-btn" @click.stop="refreshFeeRates" :disabled="feeRatesLoading" :aria-label="t('send.fee_refresh_aria')">↻</button>
            </span>
          </div>
          <div class="option-control">
            <div class="fee-options">
              <div class="fee-option" 
                   v-for="priority in feePriorities" 
                   :key="priority.id"
                   :class="{ 'active': selectedFeePriority === priority.id }"
                   @click="selectFeePriority(priority.id)">
                <span class="fee-label">{{ priority.label }}</span>
                <span class="fee-rate">{{ priority.feeRate }} sat/vB</span>
                <span class="fee-estimate">{{ priority.estimate }}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="option-item">
          <div class="option-label" @click="toggleCustomFee">{{ t('send.custom_fee') }}</div>
          <div class="option-control">
            <input v-model="customFeeRate" 
                   type="text"
                   :placeholder="t('send.custom_fee_placeholder')"
                   class="custom-fee-input">
            <span class="fee-unit">sat/vB</span>
          </div>
        </div>
        <div class="option-item">
          <div class="option-label" @click="toggleReplaceByFee">{{ t('send.enable_rbf') }}</div>
          <div class="option-control">
            <label class="switch">
              <input type="checkbox" v-model="enableRBF">
              <span class="slider"></span>
            </label>
          </div>
        </div>
        <!--  D4: Coin Control 入口 (仅 BTC 链) -->
        <div class="option-item" v-if="!isEvmChain && !isSolChain && !isTronChain">
          <div class="option-label">{{ t('send.coin_control') }}</div>
          <div class="option-control">
            <button class="cc-trigger" @click="coinControlOpen = true">
              {{ selectedOutpoints.length > 0
                ? t('send.coin_control_selected', { n: selectedOutpoints.length })
                : t('send.coin_control_auto') }}
              <span class="cc-arrow">›</span>
            </button>
          </div>
        </div>
      </div>
    </div>
      <!-- 底部确认按钮 -->
      <div class="bottom-confirm-row">
        <button class="confirm-action-btn" 
                :disabled="!targetAddress.trim()"
                :class="{ 'disabled': !targetAddress.trim() }"
                @click="confirmSend">
          {{ t('common.confirm') }}
        </button>
      </div>
    </div><!-- /send-content-area -->

    <!-- 模态框(不受缩放影响) -->

    <!-- 发送确认 (OKX 三步确认弹窗) -->
    <ConfirmSheet
      v-model:visible="showSendConfirmModal"
      :title="confirmSheetTitle"
      :confirm-text="isOneclickToL2 ? '确认转入' : t('send.confirm_text')"
      :loading-text="t('send.loading_text')"
      :success-title="isOneclickToL2 ? '转入成功' : t('send.success_title')"
      :success-sub="txId ? (isOneclickToL2 ? '资产已进入自托管交易区, 即可在 DEMO 链下单交易' : t('send.success_sub_broadcast', { chain: chainStore.activeChain.name })) : ''"
      :tip="confirmSheetTip"
      :summary-items="sendSummaryItems"
      :on-execute="executeConfirmSheetSend"
      @done="onSendDone"
    >
      <template #success-extra>
        <button v-if="txId" class="cs-link-btn" @click="viewTransaction">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          {{ t('send.view_in_explorer') }}
        </button>
      </template>
    </ConfirmSheet>

    <!-- 发送进度指示器 -->
    <div class="send-progress" v-if="showSendProgress">
      <div class="progress-header">
        <div class="progress-title">{{ t('send.progress_title') }}</div>
        <div class="progress-close" @click="cancelSendProgress">×</div>
      </div>
      <div class="progress-steps">
        <div class="progress-step" 
             v-for="step in sendSteps" 
             :key="step.id"
             :class="{ 'active': currentStep >= step.id, 'completed': currentStep > step.id }">
          <div class="step-icon" v-html="step.icon"></div>
          <div class="step-label">{{ step.label }}</div>
          <div class="step-status">{{ step.status }}</div>
        </div>
      </div>
      <div class="progress-bar">
        <div class="progress-fill" :style="{ width: progressPercentage + '%' }"></div>
      </div>
    </div>

    <!-- 发送成功提示 (用 TransferSuccess 通用组件 + 全屏遮罩保留) -->
    <div class="send-success" v-if="showSendSuccess">
      <div class="success-content success-content-tsv2">
        <TransferSuccess
          :title="t('send.success_broadcast', { chain: chainStore.activeChain.name })"
          :amount="`${amount} ${selectedCurrency.symbol}`"
          :to="targetAddress"
          :txid="txId"
          :explorer-url="`${chainStore.activeChain.explorer}/tx/${txId}`"
          @view-detail="viewTransaction"
          @done="closeSendSuccess"
        />
      </div>
    </div>

    <!-- 二维码扫描器 (共用组件) -->
    <QrScanSheet
      :open="showQRScanner"
      :title="t('send.qr_title')"
      :description="t('send.qr_desc')"
      :pastePlaceholder="t('send.qr_paste_placeholder')"
      @scan="onQrScanned"
      @close="closeQRScanner"
    />

    <!-- 地址簿 BottomSheet -->
    <BottomSheet v-model:visible="showAddressBookModal" :title="t('send.address_book')">
      <div class="bs-address-list">
        <div class="bs-contact" 
             v-for="contact in addressBook" 
             :key="contact.id"
             @click="selectContact(contact)">
          <div class="bs-contact-icon" v-html="contact.icon || defaultContactIcon"></div>
          <div class="bs-contact-info">
            <div class="bs-contact-name">{{ contact.name }}</div>
            <div class="bs-contact-addr">{{ shortenAddress(contact.address, 12) }}</div>
          </div>
        </div>
      </div>
    </BottomSheet>

    <!--  D4: Coin Control sheet -->
    <CoinControlSheet
      v-model:open="coinControlOpen"
      v-model:selected="selectedOutpoints"
      :targetSats="coinControlTargetSats"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useWalletStore } from '../stores/useWalletStore'
import { usePriceStore } from '../stores/usePriceStore'
import { useFiat } from '../utils/useFiat'
import { isValidAddress as isValidAddressFor, addressErrorMsg, validateAmount, type ChainKind } from '../utils/addressValidator'
import { useDisplayCurrencyStore } from '../stores/useDisplayCurrencyStore'
import { useInscriptionFloorStore } from '../stores/useInscriptionFloorStore'

import { useChainStore } from '../stores/useChainStore'
import { useEvmStore } from '../stores/useEvmStore'
import { useSolStore } from '../stores/useSolStore'
import { useTronStore } from '../stores/useTronStore'
import { useTonStore } from '../stores/useTonStore'
import * as evmService from '../wallet/evm/evmService'
import QrScanSheet from '@/components/QrScanSheet.vue'
import BottomSheet from '../components/BottomSheet.vue'
import ConfirmSheet from '../components/ConfirmSheet.vue'
import TransferSuccess from '@/components/TransferSuccess.vue'
import ChainSwitchSheet from '../components/ChainSwitchSheet.vue'
import CoinControlSheet from '../components/CoinControlSheet.vue'
import { toast } from '../stores/useToastStore'
import { protectedOutpointSet } from '../services/satProtection'
//  (F1): 替代 nodeApi.getFeeRates 的旧 2 层 fallback, 改用统一 5 层 fallback composable
import { useFeeRates } from '@/composables/useFeeRates'
import { sourceLabel as feeSourceLabel } from '@/services/feeRatesService'
import { gotoWallet, backToDex, safeBack } from '../utils/navigation'
// B3.1.10: BRC20 索引 + 通道直发 (UI 不动, 静默集成).
//   currency selector 自动拉用户 BRC20 余额, 选中 BRC20 时:
//     - 有通道余额 → /channels/payment 走通道, 0 inscribe 0 fee
//     - 没通道 → 跳 Brc20SendPage 兜底 L1 inscribe + send
import { api as backendApi, isIndexerEnabled, isBackendEnabled } from '../api/backend'
import { dexL2API } from '../api/dexL2'
// 一键充值(演示) (跟 充值页 同源, 避免跳转)
import { authApi, isAuthed } from '../api/auth'
import { signMessage as walletSignMessage } from '../wallet/local/walletService'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()
const route = useRoute()

// 读上游传入的 from / ticker, 支持从 DEX 跳过来时保留上下文
const fromDex = computed(() => route.query.from === 'dex')
const initialTicker = computed(() => String(route.query.ticker || '').toUpperCase())

// v3: 主网钱包 / DEX 两侧都在 BTC 主网上显示一键快途, 随链切换动态隐显
// store 实例必须在 computed 之前声明, 否则 TDZ
const walletStore = useWalletStore()
const fiat = useFiat()
const priceStore = usePriceStore()
const chainStore = useChainStore()
const isBitcoinChain = computed(() => chainStore.activeChain.id === 'bitcoin')
const isDexL2 = computed(() => chainStore.activeChain.id === 'dex-l2')
// DEMO L2 可用余额: 读 L2 链账本 (用户要发/提的是 L2 资产, 不读 L1)。
// [SAFETY-SCRUBBED] 原注释含真实索引器路径/端口, 已移除。demo 无后端时 getAddressSummary 返回空。
const dexL2AvailSats = ref(0)
async function loadDexL2Avail() {
  if (!isDexL2.value) { dexL2AvailSats.value = 0; return }
  const addr = walletStore.account?.address
  if (!addr) return
  try {
    const { getAddressSummary } = await import('../services/dexChainIndexerApi')
    const resp: any = await getAddressSummary(addr, 'l2')
    if (resp?.code === 0 && Array.isArray(resp.data)) {
      const star = resp.data.find((a: any) => a?.Name?.Type === '*')
      dexL2AvailSats.value = star ? (Number(star.Amount) || 0) : 0
    }
  } catch { /* 静默, 失败保持上次值 */ }
}
watch([isDexL2, () => walletStore.account?.address], () => { loadDexL2Avail() }, { immediate: true })

// 返回按钮 (v2 方案 A 修正):
// - from=dex 时优先 router.back() 保留 history 堆栈, 只在 deeplink 场景 (history.state.back 为空)
//   才 push('/assets') 兜底. 避免 v1 router.replace 截断 history 的问题.
// - 非 DEX 场景 (钱包模式) 保持 router.back 原生行为.
function onBack() {
  if (fromDex.value) {
    backToDex(router)
  } else {
    safeBack(router, route.name as string)
  }
}
const evmStore = useEvmStore()
const solStore = useSolStore()
const tronStore = useTronStore()
const tonStore = useTonStore()

// 当前链类型
const isEvmChain = computed(() => chainStore.activeChain.kind === 'evm')
const isSolChain = computed(() => chainStore.activeChain.kind === 'sol')
const isTronChain = computed(() => chainStore.activeChain.kind === 'tron')
const activeSymbol = computed(() => chainStore.activeChain.symbol)

// 响应式状态
const targetAddress = ref('')
const amountClickPulse = ref(false)
// 一键 L1→L2 入金 (用户需求 2026-05-12 "一键发送目标地址自己显示一下"):
// 标记当前 ConfirmSheet 是 L2 入金路径 (跳 充值页 直接弹弹窗).
const isOneclickToL2 = ref(false)
// 地址自动填充时的高亮 pulse 动画 (1.2s)
const addressFillPulse = ref(false)
// 2026-05-16: 默认空, 之前 '0.01000000' 让用户误以为是默认转账值, 易误发
const amount = ref('')
const showCurrencyDropdown = ref(false)
const showSendPreview = ref(false)
const showAdvancedOptions = ref(false)
const showSendConfirmModal = ref(false)
const showSendProgress = ref(false)
const showSendSuccess = ref(false)
const showQRScanner = ref(false)
const showAddressBookModal = ref(false)
const showChainPicker = ref(false)

const selectedCurrency = computed(() => {
  if (isEvmChain.value) {
    const c = chainStore.activeChain
    return { id: c.id, name: c.name, symbol: c.symbol }
  }
  return selectedCurrencyLocal.value
})
const selectedCurrencyLocal = ref({ id: 'btc', name: 'Bitcoin', symbol: 'BTC' })
const showFiatPicker = ref(false)
//: 联动全局 displayCurrencyStore, Send 页选择法币 = 全局选择 (通用风格, 一处设置, 到处生效)
const displayCurrencyStore = useDisplayCurrencyStore()
const selectedFiatCurrency = computed(() => displayCurrencyStore.selectedCurrency || 'CNY')
const addressValidation = ref({ status: '', icon: '', message: '' })
const availableBalance = computed(() => {
  if (isEvmChain.value) {
    return evmStore.balances[chainStore.activeChain.id] ?? '0'
  }
  if (isSolChain.value) {
    return solStore.balance
  }
  if (isTronChain.value) {
    return tronStore.balance
  }
  // B3.1.10: 选了 BRC20 ticker 时, 余额展示 = 链上 available + 通道余额 (用户视角"我能发的总量").
  // 真发送时 executeConfirmSheetSend 会按"通道优先" 分流; 这里给用户看到他能动用的总额.
  if (isBrc20Selected.value) {
    const onchain = parseFloat(selectedBrc20Available.value || '0') || 0
    const inchannel = selectedBrc20ChannelBalance.value || 0
    return (onchain + inchannel).toString()
  }
  // [P89 2026-06-06] DEMO L2 钱包: 可用余额读 L2 链(你要发/提的是 L2 的 12345), 不读 L1 的 11197
  if (isDexL2.value) {
    return (dexL2AvailSats.value / 1e8).toFixed(8)
  }
  const sats = walletStore.balance?.total ?? 0
  return (sats / 1e8).toFixed(8)
})
const estimatedMinerFee = ref(t('send.fee_realtime'))
const feeInFiat = computed(() => {
  // 从 estimatedMinerFee 提取 BTC/ETH 数额
  const m = estimatedMinerFee.value.match(/([0-9.]+)\s*(BTC|ETH|SOL|TRX|TON)/i)
  if (!m) return ''
  const amt = parseFloat(m[1])
  const sym = m[2].toUpperCase()
  const p = priceStore.bySymbol(sym)
  if (!p || isNaN(amt)) return ''
  const cny = amt * p.cny
  if (cny < 0.01) return ''
  return fiat.fromCny(cny, { fractionDigits: cny >= 100 ? 0 : 2 })
})
const customFeeRate = ref('')
const enableRBF = ref(false)
const selectedFeePriority = ref('medium')
//  D4 (Coin Control): 用户手动选择的 UTXO 子集
const coinControlOpen = ref(false)
const selectedOutpoints = ref<string[]>([])
// 给 CoinControlSheet 用: 当前 BTC 金额转 sats (用于"够不够"判断)
const coinControlTargetSats = computed(() => {
  const n = parseFloat(amount.value || '0')
  if (!n || n <= 0) return undefined
  return Math.floor(n * 1e8)
})
const currentStep = ref(0)
const progressPercentage = ref(0)
const txId = ref('')

// Refs
const addressInput = ref<HTMLTextAreaElement | null>(null)
const amountInput = ref<HTMLInputElement | null>(null)

// 数据
// P32: name 走 i18n (DEMO 中文名称)
// B3.1.10: BRC20 token 列表 (从 indexer 拉用户余额, 自动加进 currency dropdown).
//   用户钱包里有 ORDI/SATS-brc20/PEPE 等 → currency 选择器自动列出, UI 完全不变.
//   选中 BRC20 ticker 时 availableBalance 切到该 ticker 余额, executeConfirmSheetSend 自动:
//     - 通道里有该 ticker 余额 → /channels/payment 走通道 (0 inscribe, 0 fee, 即时)
//     - 没通道余额 → 跳 Brc20SendPage 走 L1 inscribe + send 兜底
interface Brc20TokenInfo { ticker: string; available: string; transferable: string }
const userBrc20Tokens = ref<Brc20TokenInfo[]>([])

// B3.1.10: 用户通道里各 ticker 的余额缓存, key=ticker(uppercase), value=amount (token amount).
const channelAssetBalances = ref<Map<string, number>>(new Map())

// availableCurrencies — 2026-05-16: 仅显示有余额的币种 (用户反馈"没点可以不显示")
//   · BTC: walletStore.balance.total > 0
//   · DEMO/SATS/ORID: indexer BRC20 余额 + 通道余额 任一 > 0
//   · 其它 BRC20 token: indexer 已自动过滤 (loadBrc20Tokens 只放 > 0)
//   · 兜底: 都是 0 时至少返回 BTC 一项, 避免 dropdown 空白
const availableCurrencies = computed(() => {
  const chainKind = chainStore.activeChain.kind
  // 非 UTXO 链 (EVM/SOL/TRON 等) 走链原生币, 这里维持以前行为返回 BTC (上层会用 selectedCurrency computed 自动切到 EVM token)
  if (chainKind !== 'utxo') {
    return [{ id: 'btc', name: 'Bitcoin', symbol: 'BTC' }]
  }

  const result: Array<{ id: string; name: string; symbol: string }> = []

  // BTC 原生 (链上 sats > 0)
  const btcSats = walletStore.balance?.total ?? 0
  if (btcSats > 0) {
    result.push({ id: 'btc', name: 'Bitcoin', symbol: 'BTC' })
  }

  // BRC20 token 余额检查 (indexer 链上 + 通道)
  const tickerBalance = (ticker: string): number => {
    const upper = ticker.toUpperCase()
    const tk = userBrc20Tokens.value.find(x => x.ticker.toUpperCase() === upper)
    const onchain = parseFloat(tk?.available || '0') || 0
    const inchannel = channelAssetBalances.value.get(upper) || 0
    return onchain + inchannel
  }

  // 内置 3 个 BRC20 (DEMO / SATS / ORID): 只有余额时才加入
  if (tickerBalance('DEMO') > 0) {
    result.push({ id: 'dex', name: t('send.currency_dex_name'), symbol: 'DEMO' })
  }
  if (tickerBalance('SATS') > 0) {
    result.push({ id: 'sats', name: 'Satoshi', symbol: 'SATS' })
  }
  if (tickerBalance('ORID') > 0) {
    result.push({ id: 'orid', name: 'ORID Protocol', symbol: 'ORID' })
  }

  // 其它 BRC20 token (indexer 已 filter > 0, 排除上面 3 个内置避免重复)
  const BUILTIN = new Set(['DEMO', 'SATS', 'ORID'])
  for (const tk of userBrc20Tokens.value) {
    const upper = tk.ticker.toUpperCase()
    if (BUILTIN.has(upper)) continue
    result.push({
      id: `brc20:${upper}`,
      name: `BRC-20 · ${tk.ticker}`,
      symbol: upper,
    })
  }

  // 兜底: 全 0 时至少留 BTC, 保持页面可用 (用户可继续输入接收地址, 实际提交时会被余额校验拦下)
  if (result.length === 0) {
    result.push({ id: 'btc', name: 'Bitcoin', symbol: 'BTC' })
  }

  return result
})

// B3.1.10: 当前是否选了 BRC20 token.
// 内置的 DEMO/SATS/ORID 本质都是 BRC20 token, 也需走 BRC20 发送链路
// (通道优先 → L1 inscribe+send 兜底), 不能误走 BTC 原生发送路径.
const BUILTIN_BRC20_MAP: Record<string, string> = { dex: 'DEMO', sats: 'SATS', orid: 'ORID' }
const isBrc20Selected = computed(() =>
  selectedCurrency.value.id.startsWith('brc20:') || selectedCurrency.value.id in BUILTIN_BRC20_MAP
)
const selectedBrc20Ticker = computed(() => {
  const id = selectedCurrency.value.id
  if (id in BUILTIN_BRC20_MAP) return BUILTIN_BRC20_MAP[id]
  if (id.startsWith('brc20:')) return id.slice('brc20:'.length).toUpperCase()
  return ''
})

// 当前选中 BRC20 ticker 的链上 available 余额 (来自 indexer, 单位 = token amount, 不带 decimals).
const selectedBrc20Available = computed(() => {
  if (!isBrc20Selected.value) return '0'
  const tk = userBrc20Tokens.value.find(x => x.ticker.toUpperCase() === selectedBrc20Ticker.value)
  return tk?.available ?? '0'
})
// 当前选中 BRC20 ticker 的通道余额 (来自 /channels/assets, 单位 = token amount).
const selectedBrc20ChannelBalance = computed(() => {
  if (!isBrc20Selected.value) return 0
  return channelAssetBalances.value.get(selectedBrc20Ticker.value) ?? 0
})

//: 法币列表全量走 displayCurrencyStore (36 种法币 + BTC/SATS)
const fiatCurrencies = computed(() => {
  const list = (displayCurrencyStore as any).currencyOptions?.value ?? (displayCurrencyStore as any).currencyOptions ?? []
  return list.map((c: any) => ({ code: c.id, name: c.name }))
})

const amountPresets = ref([
  { label: '25%', value: 0.25 },
  { label: '50%', value: 0.5 },
  { label: '75%', value: 0.75 },
  { label: '100%', value: 1 }
])

//  (F1): 4 档费率改用 useFeeRates 统一来源 (5 层 fallback)
// network 用 livenet — 此 SendPage 仅 Bitcoin 主网走 fee 拉取 (其他链用各自的 gas)
const { rates: feeRatesData, loading: feeRatesLoading, refresh: refreshFeeRates } = useFeeRates({ network: 'livenet' })
const feePriorities = computed(() => {
  // 等待首次拉取; 用兜底默认 (livenet floor) 作为初始
  const r = feeRatesData.value
  return [
    { id: 'low',    label: t('send.fee.low_label'),    estimate: t('send.fee.low_eta'),    feeRate: r?.slow   ?? 8  },
    { id: 'medium', label: t('send.fee.medium_label'), estimate: t('send.fee.medium_eta'), feeRate: r?.medium ?? 15 },
    { id: 'high',   label: t('send.fee.high_label'),   estimate: t('send.fee.high_eta'),   feeRate: r?.fast   ?? 25 },
    { id: 'urgent', label: t('send.fee.urgent_label'), estimate: t('send.fee.urgent_eta'), feeRate: r?.urgent ?? 40 },
  ]
})
/** 当前 fee 数据源中文标签 (用于 UI 显示, 让用户判断信任度) */
const feeSourceText = computed(() => feeRatesData.value ? feeSourceLabel(feeRatesData.value.source) : '')

const si = (d: string, w = 18) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`
const defaultContactIcon = si('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>')
// P32: 进度步骤 走 i18n (语言切换时跟随)
const sendSteps = computed(() => [
  { id: 1, icon: si('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),                                       label: t('send.step.sign_label'),      status: t('send.step.sign_status') },
  { id: 2, icon: si('<path d="M22 2L11 13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>'),                                                          label: t('send.step.broadcast_label'), status: t('send.step.broadcast_status') },
  { id: 3, icon: si('<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>'),                                                        label: t('send.step.confirm_label'),   status: t('send.step.confirm_status') },
  { id: 4, icon: si('<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'),                                       label: t('send.step.done_label'),      status: t('send.step.done_status') },
])

// 地址簿: localStorage 持久化
interface AddressBookEntry {
  id: number; icon: string; name: string; address: string; tags: string[]
}
function loadAddressBook(): AddressBookEntry[] {
  try {
    const raw = localStorage.getItem('dex_address_book')
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}
function saveAddressBook(book: AddressBookEntry[]) {
  localStorage.setItem('dex_address_book', JSON.stringify(book))
}
const addressBook = ref<AddressBookEntry[]>(loadAddressBook())
watch(addressBook, (v) => saveAddressBook(v), { deep: true })

// 计算属性 —  走 useFiat.fromBtc 高精度 (36 法币 + BTC/SATS 全支持)
// 2026-05-16 fix: BRC-20 token 选中时, 用 token 自身价格 (priceStore 或 floor sats × BTC 价),
// 不再误用 BTC 价 (1 DEMO ≠ ¥569,698).
const fiatEstimate = computed(() => {
  const amountNum = parseFloat(amount.value) || 0
  if (amountNum <= 0) return '0.00'
  // BRC-20 token: 走 token 自身价格
  if (isBrc20Selected.value) {
    const ticker = selectedBrc20Ticker.value
    // 1) priceStore 直接有该 token 报价 (如 CoinGecko 收录的 ORDI/SATS)
    const direct = priceStore.bySymbol(ticker)
    if (direct && direct.cny > 0) {
      const cny = amountNum * direct.cny
      return fiat.fromCny(cny, { fractionDigits: cny >= 100 ? 0 : 2 })
    }
    // 2) floor price (sats) × BTC 价 → CNY
    const floorStore = useInscriptionFloorStore()
    const floorSats = floorStore.getFloor(ticker)
    if (floorSats > 0) {
      const pBtc = priceStore.bySymbol('BTC')
      if (pBtc && pBtc.cny > 0) {
        const cny = amountNum * floorSats * pBtc.cny / 1e8
        return fiat.fromCny(cny, { fractionDigits: cny >= 100 ? 0 : 2 })
      }
    }
    return '—'
  }
  // 原生币 (BTC/ETH/SOL/...): fromBtc 返 '¥1,234.56' 已包含 symbol
  return fiat.fromBtc(amountNum, { fractionDigits: 2 })
})

const totalAmount = computed(() => {
  const amountNum = parseFloat(amount.value) || 0
  const feeNum = selectedFeePriority.value === 'custom' ? parseFloat(customFeeRate.value) || 0 : 0
  return (amountNum + feeNum).toFixed(8)
})

// : address + amount 统一校验, amountErr 可用于 UI 提示
const amountErr = computed(() => {
  // EVM 18 位小数, SOL 9, TRON 6, BTC 8. 取 max 保守值 18.
  const maxDec = isEvmChain.value ? 18
    : isSolChain.value ? 9
    : isTronChain.value ? 6
    : 8
  const bal = parseFloat(availableBalance.value)
  return validateAmount(amount.value, {
    max: isFinite(bal) ? bal : undefined,
    maxDecimals: maxDec,
  })
})

const canSend = computed(() => {
  const addr = targetAddress.value.trim()
  if (!addr) return false
  const kind: ChainKind = isEvmChain.value ? 'evm'
    : isSolChain.value ? 'sol'
    : isTronChain.value ? 'tron'
    : 'btc'
  if (!isValidAddressFor(addr, kind)) return false
  if (amountErr.value) return false
  return true
})

// 监听器
watch(targetAddress, (newAddress) => {
  validateAddress(newAddress)
})

watch(amount, () => {
  updateFeeEstimate()
})
watch(selectedCurrency, () => {
  updateFeeEstimate()
})

// 方法
const pasteAddress = async () => {
  try {
    const text = await navigator.clipboard.readText()
    targetAddress.value = text
  } catch { /* clipboard not available */ }
}

const clearAddress = () => { targetAddress.value = '' }
const scanQRCode = () => { showQRScanner.value = true }
const showAddressBook = () => { showAddressBookModal.value = true }
const focusAddressInput = () => { addressInput.value?.focus() }
const onAddressInput = () => { /* reactive via watch */ }

const validateAddress = (address: string) => {
  if (!address.trim()) {
    addressValidation.value = { status: '', icon: '', message: '' }
    return
  }
  // : 统一用 addressValidator (更严格的长度 + 字符集 + 前缀检查, 含 testnet)
  const kind: ChainKind = isEvmChain.value ? 'evm'
    : isSolChain.value ? 'sol'
    : isTronChain.value ? 'tron'
    : 'btc'
  const isValid = isValidAddressFor(address, kind)
  const label = isValid
    ? t('send.addr_valid', { chain: chainStore.activeChain.name })
    : addressErrorMsg(address, kind)
  addressValidation.value = isValid
    ? { status: 'valid', icon: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#19C37D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>', message: label }
    : { status: 'invalid', icon: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#f45b73" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>', message: label }
}

const setMaxAmount = () => { amount.value = String(availableBalance.value) }
const focusAmountInput = () => { amountInput.value?.focus() }
const onAmountInput = () => { /* reactive via watch */ }

const toggleCurrencyDropdown = () => { showCurrencyDropdown.value = !showCurrencyDropdown.value }
const selectCurrency = (currency: any) => { selectedCurrencyLocal.value = currency; showCurrencyDropdown.value = false }
//: 入口改写全局 displayCurrencyStore, 关闭 picker
const selectFiatCurrency = (currencyCode: string) => {
  displayCurrencyStore.setCurrency(currencyCode)
  showFiatPicker.value = false
}

const applyAmountPreset = (percentage: number) => {
  const balance = parseFloat(availableBalance.value)
  amount.value = (balance * percentage).toFixed(8)
}

const toggleSendPreview = () => { showSendPreview.value = !showSendPreview.value }
const toggleAdvancedOptions = () => { showAdvancedOptions.value = !showAdvancedOptions.value }
const toggleFeePriority = () => { /* noop label click */ }
const selectFeePriority = (priorityId: string) => { selectedFeePriority.value = priorityId }
const toggleCustomFee = () => { /* noop label click */ }
const toggleReplaceByFee = () => { /* noop label click */ }

const updateFeeEstimate = () => {
  const amountNum = parseFloat(amount.value) || 0
  if (amountNum > 0) {
    const priority = feePriorities.value.find(p => p.id === selectedFeePriority.value)
    const feeRate = priority?.feeRate ?? 15
    let feeSats: number
    if (isBrc20Selected.value) {
      // BRC-20 原子发送: commit tx (~154 vB) + send tx (~154 vB) 矿工费由用户 UTXO 直付.
      // reveal tx 矿工费 (~140 vB) 内含在 commit output 里, 不额外占用户 UTXO.
      // 这里只显示用户可感知的矿工费 (与主流一致).
      const commitVb = 154, sendVb = 154
      feeSats = Math.ceil((commitVb + sendVb) * feeRate)
    } else {
      // 普通 BTC 发送: ~140 vB (P2TR 1-in-2-out)
      feeSats = Math.ceil(140 * feeRate)
    }
    estimatedMinerFee.value = `${(feeSats / 1e8).toFixed(8)} BTC (~${feeSats} sats)`
  }
}

const confirmSend = () => { if (!canSend.value) return; showSendConfirmModal.value = true }

// v4 一键互转 (2026-05-12 集成 — 用户需求: 跳过中间页, 自动填地址, 直接确认):
//
// - 主网钱包侧 (fromDex=false): 一键 发 DEMO 网 (L1 → L2)
//   1. 自动填 targetAddress = 用户自己地址 (同地址独立账本)
//   2. 地址输入框高亮 pulse 1.2s
//   3. 1.2s 后弹 ConfirmSheet (跳过 充值页 中间页)
//   4. 用户确认后, executeConfirmSheetSend 走 L2 入金分支 (充值(演示))
//
// - 交易所侧 (fromDex=true): 一键 发主网 (L2 → L1) — 保留旧逻辑跳 /transfer/out
//   (出金路径里需要用户输入收款地址, 不能预填)
const oneclickSendToDex = () => {
  const amtNum = parseFloat(amount.value) || 0
  const balNum = parseFloat(availableBalance.value) || 0
  if (amtNum <= 0) {
    amountClickPulse.value = true
    setTimeout(() => { amountClickPulse.value = false }, 1800)
    toast.info(t('send.toast.amount_required'))
    try { amountInput.value?.focus() } catch { /* noop */ }
    return
  }
  if (amtNum > balNum) {
    toast.error(t('send.toast.balance_insufficient', { bal: balNum.toFixed(8) }))
    amountClickPulse.value = true
    setTimeout(() => { amountClickPulse.value = false }, 1800)
    return
  }
  // 出金: 仍走 提现页 单独页 (要填外部接收地址).
  // 2026-05-15: DEMO 链发送页与交易所发送页同原理 — 一键发送到 BTC 主网
  if (fromDex.value || isDexL2.value) {
    gotoWallet(router, '/transfer/out', {
      from: 'dex',
      keepNavMode: true,
      extraQuery: { amount: amount.value },
    })
    return
  }
  // 入金: 自动填用户自己地址 + pulse 高亮 + 1.2s 后弹 ConfirmSheet.
  const selfAddr = walletStore.account?.address || ''
  if (!selfAddr) {
    toast.error(t('send.err.wallet_required'))
    return
  }
  targetAddress.value = selfAddr
  addressFillPulse.value = true
  isOneclickToL2.value = true
  setTimeout(() => {
    addressFillPulse.value = false
    showSendConfirmModal.value = true
  }, 1200)
}

// 当前受保护 utxo 数 (BTC 主网才显示)
const protectedCount = computed(() => {
  if (isEvmChain.value || isSolChain.value || isTronChain.value) return 0
  return protectedOutpointSet().size
})

// ConfirmSheet summary items
const sendSummaryItems = computed(() => {
  const items: Array<{ label: string; value: string; class?: string }> = []
  if (isOneclickToL2.value) {
    items.push({ label: t('send.detail.recipient'), value: '→ 自托管交易区' })
  } else {
    items.push({ label: t('send.detail.recipient'), value: shortenAddress(targetAddress.value, 12) })
  }
  items.push(
    { label: t('send.detail.amount'),    value: `${amount.value} ${selectedCurrency.value.symbol}` },
    { label: t('send.detail.fee'),       value: estimatedMinerFee.value },
    { label: t('send.detail.total'),     value: `${totalAmount.value} ${selectedCurrency.value.symbol}`, class: 'bold' },
  )
  if (protectedCount.value > 0) {
    items.push({
      label: t('send.detail.rare_protect'),
      value: t('send.detail.rare_protect_value', { n: protectedCount.value }),
    })
  }
  return items
})

// ConfirmSheet 动态 title / tip (L2 入金时改成"确认转入交易" + 路径说明)
const confirmSheetTitle = computed(() =>
  isOneclickToL2.value ? '确认转入交易' : t('send.confirm')
)
const confirmSheetTip = computed(() =>
  isOneclickToL2.value
    ? '资产将从主网钱包转入自托管交易区, 完成后可直接用于下单与交易。'
    : t('send.tip_irrevocable')
)

// ConfirmSheet execute handler (OKX 3-step)
async function executeConfirmSheetSend() {
  if (!walletStore.isConnected) throw new Error(t('send.err.wallet_required'))
  const to = targetAddress.value.trim()
  if (!to) throw new Error(t('send.err.address_required'))
  const amtNum = parseFloat(amount.value)
  if (!amtNum || amtNum <= 0) throw new Error(t('send.err.amount_invalid'))

  // 一键 L1→L2 入金 (2026-05-12): 不跳 充值页, 这里直接走 充值(演示).
  // 跟 充值页.executeTransfer 同源, 抽进来避免双跳页.
  if (isOneclickToL2.value) {
    if (!isBackendEnabled()) {
      throw new Error('后端未配置 (VITE_API_BASE 缺失), 无法走 DEMO 网入金')
    }
    // 2026-05-16: BRC-20 入金路径 — 跟 BTC 走同样的 placeTransfer + splicing-in,
    // 但 funding_address 收的是 BRC-20 transfer inscription (而非 BTC sats).
    // 后端: asset='brc20:TICKER' → SplicingIn 走 BRC-20 protocol/ticker 分支.
    const isBrc20OneClick = isBrc20Selected.value
    const tokenAmt = isBrc20OneClick ? Math.trunc(parseFloat(amount.value || '0') || 0) : 0
    if (isBrc20OneClick) {
      if (tokenAmt <= 0) throw new Error(t('send.err.amount_invalid'))
    } else {
      // 2026-05-16: 取消 1000 sats 下限 (用户明确要求, 后端同步), 仅校验 > 0.
      const preSats = Math.floor(parseFloat(amount.value || '0') * 1e8)
      if (preSats <= 0) {
        throw new Error(`金额必须 > 0, 当前 ${preSats} sats`)
      }
    }
    const addr = walletStore.account?.address
    if (!addr) throw new Error(t('send.err.wallet_required'))
    // 1) SIWB JWT 登录 (challenge → BIP-322 签名 → verify → token)
    if (!isAuthed(addr)) {
      await authApi.login(addr, (msg) => walletSignMessage(msg, 'bip322-simple'))
    }
    // 2) 调 /demo-api/transfers direction=in, 充值流程(演示)
    const pubkey = walletStore.account?.compressedPublicKey || walletStore.account?.publicKey
    // BRC-20: asset='brc20:TICKER', amount=raw token int (后端按整数解析).
    // BTC:    asset='BTC',          amount=BTC 小数 (后端 1e8 缩放).
    const assetKey = isBrc20OneClick ? `brc20:${selectedBrc20Ticker.value}` : 'BTC'
    const sendAmount = isBrc20OneClick ? String(tokenAmt) : amount.value
    const req: { address: string; direction: 'in'; asset: string; amount: string; pubkey?: string } = {
      address: addr,
      direction: 'in',
      asset: assetKey,
      amount: sendAmount,
    }
    if (pubkey && /^[0-9a-fA-F]{66}$/.test(pubkey)) {
      req.pubkey = pubkey
    }
    // 修 (2026-05-13) "session_expired: HTTP 401": 前端 memExp 未到但后端判 session
    // 已过期 (时钟漂移 / 后端重启 / blacklist). backend.request 401 已清本地 token,
    // 这里 catch 后走一次 SIWB login 再 retry placeTransfer.
    let result: Awaited<ReturnType<typeof backendApi.placeTransfer>>
    try {
      result = await backendApi.placeTransfer(req)
    } catch (e: any) {
      const msg = String(e?.message || e)
      if (/session_expired|invalid_token|401/i.test(msg)) {
        await authApi.login(addr, (m) => walletSignMessage(m, 'bip322-simple'))
        result = await backendApi.placeTransfer(req)
      } else {
        throw e
      }
    }

    // L2 STP Phase 3a: 存 模板(演示)到 localStorage (key=transferId).
    // 后续 unilateral exit (force-close) 时用 (演示: 真完整 PSBT 的重建与
    // 签名(演示)
    if (result.commit_psbt_template) {
      try {
        const key = `dex.stp.commit0.${result.id}`
        localStorage.setItem(key, JSON.stringify({
          transferId: result.id,
          fundingAddress: result.funding_address,
          toLocalScript: result.to_local_script,
          csvDelay: result.csv_delay,
          commitPsbtTemplate: result.commit_psbt_template,
          createdAt: Date.now(),
        }))
      } catch (e) {
        console.warn('[demo] template store skipped:', e)
      }
    }

    // 2026-05-13 关键修: result.funding_address 必须存在, 否则后端 dispatchToChannel
    // 失败 / splicing-in 200 但缺字段, 前端走 demo path 不调 sendBitcoin 但显示"转入成功"
    // → 用户的钱根本没发, 但 UI 误判成功. 强校验后报明确错让用户重试.
    //
    // 2026-05-13 二次修: 后端 dispatchToChannel 失败时已经把 SplicingIn 真错误信息
    // 透到 result.last_error (例: "amount too small (min 1000 sats)" / "user pubkey
    // len 34, want 33"). 优先显示 last_error 让用户知道具体原因, 而不是"自托管通道初始
    // 化失败"模糊文本误导用户重试. 仅 last_error 缺失时回退老文本.
    if (!result.funding_address) {
      const beErr = (result as any).last_error as string | undefined
      if (beErr) {
        throw new Error(`后端拒绝: ${beErr}`)
      }
      throw new Error(
        `后端未返回锁仓地址 (status=${result.status || '?'}, id=${(result.id || '').slice(0, 8)}) — 自托管通道初始化失败, 请重试`
      )
    }
    {
      let txidStr = ''
      let satoshis = 0
      if (isBrc20OneClick) {
        // 2026-05-16: BRC-20 入金 — inscribe transfer + send 到 funding_address.
        // (演示: 锁仓 inscription 进入 P2WSH 后, L2 BRC-20 余额更新, 不连真实后端.)
        const feeRateB = feePriorities.value.find(p => p.id === selectedFeePriority.value)?.feeRate ?? 3
        const { brc20AtomicSend } = await import('../wallet/local/walletService')
        const excludeOpsB = Array.from(protectedOutpointSet())
        const atomicResult = await brc20AtomicSend({
          ticker: selectedBrc20Ticker.value,
          amount: String(tokenAmt),
          toAddress: result.funding_address,
          feeRate: feeRateB,
          excludeOutpoints: excludeOpsB.length > 0 ? excludeOpsB : undefined,
        })
        txidStr = atomicResult.sendTxid
        if (!/^[a-fA-F0-9]{64}$/.test(txidStr)) {
          throw new Error(`L1 BRC-20 锁仓 broadcast 失败: 非 64-hex txid (${String(txidStr).slice(0, 60)})`)
        }
        txId.value = txidStr
      } else {
        // amount.value 是 BTC 小数 (例: "0.000005"), sendBitcoin 要 satoshis.
        satoshis = Math.floor(parseFloat(amount.value || '0') * 1e8)
        if (satoshis <= 0) {
          throw new Error('amount → satoshis 转换失败: ' + amount.value)
        }
        // 演示: 发送占位, 不连真实后端.
        const l1Txid = await walletStore.sendBitcoin(result.funding_address, satoshis)
        // 修 (2026-05-13): l1Txid 必须是 64-hex 真 BTC txid. 否则 broadcast 没真发,
        // 但成功 sheet 误判 truthy 显示"转入成功"误导用户. 抛错让用户看到 toast.error.
        txidStr = typeof l1Txid === 'string' ? l1Txid : (l1Txid as any)?.txid || ''
        if (!/^[a-fA-F0-9]{64}$/.test(txidStr)) {
          throw new Error(`L1 锁仓 broadcast 失败: 钱包返回非 64-hex txid (${String(l1Txid).slice(0, 60)}). 你的 BTC 没发出, 请重试`)
        }
        txId.value = txidStr
      }
      // BRC-20 入金到此结束, 直接 return.
      if (isBrc20OneClick) return
    }
    return
  }

  let resultTxId = ''
  // B3.1.10 BRC20 通道直发优先 (UI 不变, 静默走通道; 没通道余额时跳 Brc20SendPage 兜底 L1).
  // 跟 L2 钱包行为对齐: 通道里有该 ticker 余额 → 0 inscribe 0 fee 即时完成.
  if (isBrc20Selected.value) {
    const ticker = selectedBrc20Ticker.value
    const channelBal = selectedBrc20ChannelBalance.value
    const tokenAmt = Math.trunc(amtNum)
    if (tokenAmt <= 0) throw new Error(t('send.err.amount_invalid'))
    if (channelBal >= tokenAmt && walletStore.account?.address) {
      // 走通道: payer 通道余额 ≥ 转账金额 → 0 L1 cost
      const resp = await dexL2API.channels.payment({
        asset: { protocol: 'brc20', ticker, amount: String(tokenAmt) },
        payerAddress: walletStore.account.address,
        payeeAddress: to,
      })
      resultTxId = resp?.txid ?? resp?.paymentId ?? ''
      // 写 pendingTxs + txHistory (跟 BTC 路径一致)
      if (resultTxId) {
        try {
          const { usePendingTxs } = await import('../composables/usePendingTxs')
          usePendingTxs().addPendingTx({
            txid: resultTxId,
            chainId: 'dex-l2',
            type: 'transfer',
            ticker,
            rbfEnabled: false,
            toAddress: to,
          })
          const { add: addTxHist } = await import('../services/txHistory')
          addTxHist({
            txid: resultTxId,
            kind: 'brc20-channel-send',
            to,
            ticker,
            network: walletStore.network,
          })
        } catch { /* 静默 */ }
      }
      txId.value = resultTxId
      return
    }
    // 没通道余额 → 原子发送: inscribe transfer + send 一步完成 (类似 L2 WASM sendAssets)
    const feeRate = feePriorities.value.find(p => p.id === selectedFeePriority.value)?.feeRate ?? 3
    const { brc20AtomicSend } = await import('../wallet/local/walletService')
    const excludeOps = Array.from(protectedOutpointSet())
    try {
      const atomicResult = await brc20AtomicSend({
        ticker,
        amount: String(tokenAmt),
        toAddress: to,
        feeRate,
        excludeOutpoints: excludeOps.length > 0 ? excludeOps : undefined,
      })
    resultTxId = atomicResult.sendTxid
    // 写 pendingTxs + txHistory
    if (resultTxId) {
      try {
        const { usePendingTxs } = await import('../composables/usePendingTxs')
        usePendingTxs().addPendingTx({
          txid: resultTxId,
          chainId: 'bitcoin',
          type: 'transfer',
          ticker,
          rbfEnabled: true,
          toAddress: to,
        })
        const { add: addTxHist } = await import('../services/txHistory')
        addTxHist({
          txid: resultTxId,
          kind: 'brc20-send',
          to,
          ticker,
          network: walletStore.network,
        })
      } catch { /* 静默 */ }
    }
    txId.value = resultTxId
    return
    } catch (e: any) {
      // SDK 错误翻译: "Insufficient btc utxo" → 中文可读
      const msg = e?.message || String(e)
      if (/insufficient.*btc.*utxo/i.test(msg)) {
        throw new Error(
          `BTC UTXO 不足: 钱包可用的纯 BTC UTXO 不够支付铭刻+发送矿工费 (feeRate=${feeRate}).` +
          ` 请确认钱包有足够 BTC 余额 (建议 ≥3000 sats)。`
        )
      }
      throw e
    }
  }

  if (isEvmChain.value) {
    const result = await evmService.sendNativeToken({ chainId: chainStore.activeChain.id, to, valueEth: amount.value })
    resultTxId = result.txHash
  } else if (isSolChain.value) {
    resultTxId = await solStore.sendSOL(to, amtNum)
  } else if (isTronChain.value) {
    resultTxId = await tronStore.sendTRX(to, amtNum)
  } else {
    const satoshis = Math.floor(amtNum * 1e8)
    // 应用稀有 sat 保护: 排除受保护的 utxo, 避免误花
    // : localStorage 个人保护标记
    // O4 (2026-05-11): indexer v3/utxos/locked/{addr} 软锁 (用户曾在 indexer 主动 lock 的)
    const localProtected = Array.from(protectedOutpointSet())
    let indexerLocked: string[] = []
    try {
      const { getLockedUtxos } = await import('../services/dexChainIndexerApi')
      const r = await getLockedUtxos(walletStore.account?.address || '')
      if (r?.code === 0 && Array.isArray(r.data)) {
        indexerLocked = r.data.map(u => u.Outpoint).filter(Boolean)
      }
    } catch { /* indexer 暂不可用 → 仅用本地保护, 不挂掉发送流程 */ }
    const excludeOutpoints = Array.from(new Set([...localProtected, ...indexerLocked]))
    const priority = feePriorities.value.find(p => p.id === selectedFeePriority.value)
    const feeRate = priority?.feeRate ?? 15
    //  D4 (Coin Control): 用户手动选定的 UTXO 子集 (优先于 excludeOutpoints)
    const selOuts = selectedOutpoints.value.length > 0 ? selectedOutpoints.value : undefined
    const tx = await walletStore.sendBitcoin(to, satoshis, feeRate, excludeOutpoints, selOuts)
    resultTxId = typeof tx === 'string' ? tx : (tx as any)?.txid ?? String(tx)
    // 写入 pending tx (供 PendingTxBanner 显示 + RBF 加速)
    if (resultTxId) {
      const { usePendingTxs } = await import('../composables/usePendingTxs')
      usePendingTxs().addPendingTx({
        txid: resultTxId,
        chainId: 'bitcoin',
        type: 'send',
        totalSats: satoshis,
        feeRate,
        rbfEnabled: true,
        toAddress: to,
        // : watcher 用这字段选 mempool 子路径, 避免 testnet tx 被误判 failed
        network: walletStore.network,
      })
      // 同步写入 txHistory (长期持久化, 用于 WalletHistoryPage)
      try {
        const { add: addTxHist } = await import('../services/txHistory')
        addTxHist({
          txid: resultTxId,
          kind: 'btc-send',
          to,
          amountSats: satoshis,
          feeSats: feeRate * 140, // 粗略估算
          // : 带网络, 避免 pending 轮询按错误的 mempool subpath 查 404 → 误判 failed
          network: walletStore.network,
        })
      } catch { /* 静默 */ }
    }
  }
  txId.value = resultTxId
}

function onSendDone() {
  // L2 入金完成: 复位标志位, 不入地址簿 (用户视角下目标"自托管交易区"不是普通地址).
  if (isOneclickToL2.value) {
    isOneclickToL2.value = false
    return
  }
  // 把目标地址加入地址簿
  const addr = targetAddress.value
  if (addr && !addressBook.value.some(e => e.address === addr)) {
    addressBook.value.push({
      id: Date.now(),
      icon: si('<path d="M22 2L11 13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>'),
      name: t('send.book.default_name'),
      address: addr,
      tags: [t('send.book.default_tag')],
    })
  }
}

const executeSend = async () => {
  showSendConfirmModal.value = false
  showSendProgress.value = true
  currentStep.value = 0
  progressPercentage.value = 0

  // 进度动画 (步进 UI), 实际发送在 try 内
  const steps = sendSteps.value.length
  const tick = setInterval(() => {
    if (currentStep.value < steps - 1) {
      currentStep.value++
      progressPercentage.value = (currentStep.value / steps) * 100
    }
  }, 800)

  try {
    if (!walletStore.isConnected) {
      throw new Error(t('send.err.wallet_required'))
    }
    const to = targetAddress.value.trim()
    if (!to) throw new Error(t('send.err.address_required'))
    const amtStr = amount.value
    const amtNum = parseFloat(amtStr)
    if (!amtNum || amtNum <= 0) throw new Error(t('send.err.amount_invalid'))

    let resultTxId = ''

    if (isEvmChain.value) {
      // ══ EVM 链发送 ══
      const result = await evmService.sendNativeToken({
        chainId: chainStore.activeChain.id,
        to,
        valueEth: amtStr,
      })
      resultTxId = result.txHash
    } else if (isSolChain.value) {
      // ══ SOL 发送 ══
      resultTxId = await solStore.sendSOL(to, amtNum)
    } else if (isTronChain.value) {
      // ══ TRON 发送 ══
      resultTxId = await tronStore.sendTRX(to, amtNum)
    } else {
      // ══ BTC 发送 ══
      const satoshis = Math.floor(amtNum * 1e8)
      // 应用稀有 sat 保护
      // O4 (2026-05-11): localStorage 保护 + indexer v3/utxos/locked/{addr} 软锁合并
      const localProtected = Array.from(protectedOutpointSet())
      let indexerLocked: string[] = []
      try {
        const { getLockedUtxos } = await import('../services/dexChainIndexerApi')
        const r = await getLockedUtxos(walletStore.account?.address || '')
        if (r?.code === 0 && Array.isArray(r.data)) {
          indexerLocked = r.data.map(u => u.Outpoint).filter(Boolean)
        }
      } catch { /* indexer 暂不可用 → 仅本地保护 */ }
      const excludeOutpoints = Array.from(new Set([...localProtected, ...indexerLocked]))
      const tx = await walletStore.sendBitcoin(to, satoshis, undefined, excludeOutpoints)
      resultTxId = typeof tx === 'string' ? tx : (tx as any)?.txid ?? String(tx)
    }

    clearInterval(tick)
    currentStep.value = steps
    progressPercentage.value = 100
    setTimeout(() => {
      showSendProgress.value = false
      showSendSuccess.value = true
      txId.value = resultTxId
    }, 500)
  } catch (e: any) {
    clearInterval(tick)
    showSendProgress.value = false
    toast.error(t('send.err.send_failed', { msg: e?.message ?? e }))
  }
}

const cancelSendProgress = () => { showSendProgress.value = false }

const viewTransaction = () => {
  if (!txId.value) return
  const explorer = chainStore.activeChain.explorer
  window.open(`${explorer}/tx/${txId.value}`, '_blank')
}

const closeSendSuccess = () => {
  // 发送成功后, 把目标地址加入地址簿 (如果不存在)
  const addr = targetAddress.value
  if (addr && !addressBook.value.some(e => e.address === addr)) {
    addressBook.value.push({
      id: Date.now(),
      icon: si('<path d="M22 2L11 13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>'),
      name: t('send.book.default_name'),
      address: addr,
      tags: [t('send.book.default_tag')],
    })
  }
  showSendSuccess.value = false
  // : replace, back 不该回转账成功页. 按来源选目标 — fromDex 回 DEX /assets, 否则回 wallet /wallet/btc
  router.replace(fromDex.value ? '/assets' : '/wallet/btc')
}

const closeQRScanner = () => { showQRScanner.value = false }

const onQrScanned = (value: string) => {
  // 兼容 BIP21: bitcoin:bc1q...?amount=0.5
  let addr = value.trim()
  const match = addr.match(/^[a-z]+:([^?]+)/i)
  if (match) addr = match[1]
  targetAddress.value = addr
  showQRScanner.value = false
  // 可选: 从查询参数获取 amount
  const amt = value.match(/[?&]amount=([\d.]+)/)
  if (amt) amount.value = amt[1]
}

const selectContact = (contact: any) => { targetAddress.value = contact.address; showAddressBookModal.value = false }

// 辅助方法
const shortenAddress = (address: string, length = 8) => {
  if (!address || address.length <= length * 2) return address
  return `${address.substring(0, length)}...${address.substring(address.length - length)}`
}

//  (F1): fetchRealFeeRates 旧 2 层 fallback 已被 useFeeRates 5 层 fallback composable 替代,
// feePriorities 现在是 computed 自动跟随 feeRatesData; 无需主动调用拉取函数.

// B3.1.10: 加载用户 BRC20 余额 (链上 indexer + 通道) — UI 不动, 内部静默集成.
//   onMounted 时 + 切链/切钱包时调用; 加载完后 currency selector 自动多出用户的 BRC20 ticker.
//   [SAFETY-SCRUBBED] 原注释含真实 indexer 路径/端口, 已移除。demo 无后端时返回空。
//   getAddressSummary 在展示态下返回空, 余额走 mock。
async function loadBrc20Tokens() {
  const addr = walletStore.account?.address
  if (!addr) {
    userBrc20Tokens.value = []
    return
  }
  // 仅 utxo 链 (Bitcoin / DEMO) 拉 BRC20
  if (chainStore.activeChain.kind !== 'utxo') return
  try {
    // 主路径: 数据源 /address/summary (无 rate limit, 返回全协议资产)
    const { getAddressSummary } = await import('../services/dexChainIndexerApi')
    const resp = await getAddressSummary(addr, 'l1')
    if (resp?.code === 0 && Array.isArray(resp.data) && resp.data.length > 0) {
      const tokens: Brc20TokenInfo[] = []
      for (const item of resp.data) {
        const proto = item?.Name?.Protocol
        const ticker = (item?.Name?.Ticker || '').toUpperCase()
        if (proto !== 'brc20' || !ticker) continue
        // Amount 是字符串浮点 (如 "6802.061211669394228305"), 直接 parseFloat
        const amount = parseFloat(item.Amount || '0') || 0
        if (amount <= 0) continue
        tokens.push({ ticker, available: amount.toString(), transferable: '0' })
      }
      if (tokens.length > 0) {
        userBrc20Tokens.value = tokens
        return
      }
    }
  } catch {
    // 数据源失败, 降级到 OPI
  }
  // 备选路径: OPI BRC20 indexer (可能 rate limit)
  if (!isIndexerEnabled()) { userBrc20Tokens.value = []; return }
  try {
    const r = await backendApi.brc20TransferableByAddress(addr)
    const map = new Map<string, { available: number; transferable: number }>()
    const RAW_DEC = 18
    const rawToFloat = (raw: string | undefined): number => {
      if (!raw) return 0
      try {
        const big = BigInt(raw)
        return Number(big) / Math.pow(10, RAW_DEC)
      } catch { return parseFloat(raw) || 0 }
    }
    for (const item of (r.items ?? [])) {
      if (!item.ticker) continue
      const cur = map.get(item.ticker) || { available: 0, transferable: 0 }
      cur.transferable += rawToFloat(item.amount)
      map.set(item.ticker, cur)
    }
    for (const ticker of map.keys()) {
      try {
        const b = await backendApi.brc20Balance(addr, ticker)
        const entry = map.get(ticker)!
        entry.available = rawToFloat(b.available)
      } catch { /* 静默 */ }
    }
    userBrc20Tokens.value = Array.from(map.entries())
      .filter(([_, v]) => v.available > 0 || v.transferable > 0)
      .map(([ticker, v]) => ({
        ticker,
        available: v.available.toString(),
        transferable: v.transferable.toString(),
      }))
  } catch { userBrc20Tokens.value = [] }
}

// B3.1.10: 加载用户通道里所有 multi-asset 余额 — 用于 BRC20 选中后判断是否走通道路径.
async function loadChannelAssets() {
  const addr = walletStore.account?.address
  if (!addr) {
    channelAssetBalances.value = new Map()
    return
  }
  try {
    const r = await dexL2API.channels.assets(addr)
    const m = new Map<string, number>()
    for (const a of (r?.assets ?? [])) {
      // 只关心 BRC20 类型 (跟 L2 模型对齐, key=ticker uppercase)
      if ((a as any).type === 'brc20' && (a as any).symbol) {
        m.set(String((a as any).symbol).toUpperCase(), Number((a as any).amountSat ?? 0))
      }
    }
    channelAssetBalances.value = m
  } catch {
    // 通道层不可用时静默 fallback (执行时也会自动走 L1 兜底)
    channelAssetBalances.value = new Map()
  }
}

onMounted(async () => {
  // v3: 修复 hydrate race 问题 -- walletStore.initialize() 是 async
  // 必须 await 完成后再判断 isConnected, 否则刚进页会被误以为未导入
  try { await walletStore.initialize() } catch { /* noop */ }
  if (!walletStore.isConnected) {
    // (2026-05-09) 用户需求 "不要锁", 不再跳 /wallet/unlock.
    // 没保存钱包 → /wallet/import; 已保存 → 等 App.vue 静默 auto-unlock 完成.
    let hasSaved = false
    try { hasSaved = await walletStore.hasWallet() } catch { /* noop */ }
    if (!hasSaved) {
      router.replace('/wallet/import')
      return
    }
    // 已保存: 不阻塞页面渲染, 等 isConnected 变 true (App.vue 会 unlock)
  }
  // v2 Phase B: fromDex 模式下强制锁定到 Bitcoin 主网 (比特生态 only)
  if (fromDex.value && chainStore.activeChainId !== 'bitcoin') {
    chainStore.switchChain('bitcoin')
  }
  priceStore.start()
  walletStore.getBalance()
  //  (F1): useFeeRates composable 在 onMounted 内部自己拉取, 这里不需要再调
  updateFeeEstimate()
  // B3.1.10: 加载用户 BRC20 余额 + 通道资产 (并发, UI 不阻塞)
  loadBrc20Tokens()
  loadChannelAssets()
})

// B3.1.10: 切链时刷新 BRC20 + 通道资产 (从 EVM 切回 Bitcoin 时也要重新加载)
watch(() => chainStore.activeChainId, () => {
  loadBrc20Tokens()
  loadChannelAssets()
})

// Fix: auto-unlock 晚于 onMounted 时, getBalance 提前 return (isConnected=false).
// watch isConnected 变 true 后补拉余额 + BRC20 token + 通道资产.
watch(() => walletStore.isConnected, (now, prev) => {
  if (now && !prev) {
    walletStore.getBalance()
    loadBrc20Tokens()
    loadChannelAssets()
  }
})
// 兜底: account.address 可能在 isConnected 之后才填充,
// 导致上面的 watcher 触发时 address 还是 undefined.
watch(() => walletStore.account?.address, (addr) => {
  if (addr && walletStore.isConnected) {
    // 仅在余额为空时补拉 (避免重复请求)
    if (!walletStore.balance?.total) walletStore.getBalance()
    if (userBrc20Tokens.value.length === 0) loadBrc20Tokens()
  }
})
</script>

<style scoped>
.send-page {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --blue: #F7931A;
  --green: #19c37d;
  --red: #f45b73;
}
:root.theme-dark .send-page {
  --bg: #111114;
  --card: #1c1c21;
  --soft: #2a2a30;
  --line: #333339;
  --text: #e8e8ec;
  --sub: #707A8A;
  --blue: #4d8eff;
}
.send-page {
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
  .send-page {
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
  padding: 0 12px 4px;
  font-size: var(--font-size-lg);
  font-weight: 700;
}

/* 顶部标题栏 */
.top-bar {
  padding: 6px 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(8px);
}

.back-button {
  font-size: var(--font-size-2xl);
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
  font-size: var(--font-size-2xl);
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
  gap: 2px;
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
  margin-top: 3px;
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 24px;
  padding: 4px;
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
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.intro-title {
  margin-top: 3px;
  font-size: var(--font-size-2xl);
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -0.5px;
  color: var(--text);
}

.intro-subtitle {
  margin-top: 3px;
  font-size: var(--font-size-sm);
  line-height: 1.6;
  color: var(--sub);
}

/* 快速入口 */
.quick-entry {
  margin-top: 4px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 20px;
  padding: 4px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2px;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.quick-entry:hover {
  background: #FAFAFA;
  border-color: var(--blue);
  transform: translateY(-2px);
}

.quick-entry:active {
  transform: translateY(0);
}

.entry-left {
  display: flex;
  align-items: center;
  gap: 2px;
}

.entry-icon {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: #edf3ff;
  color: #255fe8;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-lg);
  font-weight: 900;
  flex: none;
}

.entry-content {
  flex: 1;
}

.entry-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  line-height: 1.15;
}

.entry-subtitle {
  margin-top: 5px;
  font-size: var(--font-size-sm);
  color: var(--sub);
  line-height: 1.55;
}

.entry-arrow {
  color: #b0b8c3;
  font-size: var(--font-size-lg);
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: background-color 0.2s;
}

.entry-arrow:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

/* 卡片通用样式 */
.address-card, .amount-card {
  margin-top: 3px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 10px 12px;
  width: 100%;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 3px;
}

.card-title {
  font-size: var(--font-size-md);
  font-weight: 900;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background-color 0.2s;
  user-select: none;
}

.card-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.card-action {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: var(--font-size-sm);
  color: var(--blue);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.card-action:hover {
  background-color: rgba(247, 147, 26, 0.1);
}

.action-svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.action-label {
  font-weight: 700;
}

.warning-svg {
  flex-shrink: 0;
  vertical-align: middle;
}

/* 地址输入区域 */
.address-input {
  min-height: 92px;
  border-radius: 18px;
  background: var(--soft);
  padding: 4px;
  cursor: text;
  transition: background-color 0.2s;
}

.address-input:hover {
  background: #e8ecf1;
}

.address-input:focus-within {
  background: #e0e5ec;
  border: 2px solid var(--blue);
}

/* 一键发送 DEMO 网时, 自动填地址后 1.2s 高亮 pulse (用户需求 2026-05-12: 目标地址自己显示一下) */
.address-input.addr-fill-pulse {
  animation: addrFillPulse 1.2s ease-out;
}
@keyframes addrFillPulse {
  0%   { box-shadow: 0 0 0 0 rgba(247,147,26,0.55); background: rgba(247,147,26,0.18); }
  60%  { box-shadow: 0 0 0 14px rgba(247,147,26,0);   background: rgba(247,147,26,0.10); }
  100% { box-shadow: 0 0 0 0 rgba(247,147,26,0);      background: #e8ecf1; }
}

.address-input textarea {
  width: 100%;
  min-height: 60px;
  border: none;
  background: transparent;
  font-size: var(--font-size-md);
  line-height: 1.7;
  color: #8d95a0;
  resize: none;
  outline: none;
  font-family: inherit;
}

.address-input textarea:focus {
  color: var(--text);
}

.address-actions {
  display: flex;
  justify-content: flex-end;
  gap: 2px;
  margin-top: 4px;
}

.address-action {
  font-size: var(--font-size-lg);
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  transition: background-color 0.2s;
  user-select: none;
}

.address-action:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.address-validation {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-top: 12px;
  font-size: var(--font-size-sm);
  padding: 4px;
  border-radius: 8px;
  background: #f8f9fa;
}

.validation-icon {
  font-size: var(--font-size-md);
}

.validation-icon.valid {
  color: var(--green);
}

.validation-icon.invalid {
  color: var(--red);
}

/* 金额输入区域 */
.amount-input-container {
  margin-bottom: 16px;
}

.amount-input {
  min-height: 54px;
  border-radius: 16px;
  background: var(--soft);
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: text;
  transition: background-color 0.2s;
}

.amount-input:hover {
  background: #e8ecf1;
}

.amount-input:focus-within {
  background: #e0e5ec;
  border: 2px solid var(--blue);
}

.amount-input input {
  flex: 1;
  border: none;
  background: transparent;
  font-size: var(--font-size-md);
  font-weight: 800;
  color: #7b8592;
  outline: none;
  font-family: inherit;
}

.amount-input input:focus {
  color: var(--text);
}

.currency-selector {
  position: relative;
  cursor: pointer;
  padding: 6px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.currency-selector:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.selected-currency {
  font-weight: 800;
  color: var(--text);
}

.currency-dropdown {
  position: absolute;
  top: 100%;
  right: 0;
  background: white;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 4px;
  min-width: 120px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  z-index: 100;
}

.currency-option {
  padding: 6px 8px;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 2px;
  transition: background-color 0.2s;
}

.currency-option:hover {
  background-color: #f8f9fa;
}

.currency-option.selected {
  background-color: #edf3ff;
  color: var(--blue);
}

.currency-symbol {
  font-weight: 800;
}

.currency-name {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

/* 法币显示单位 */
.fiat-display-unit {
  margin-bottom: 16px;
}

.unit-label {
  font-size: var(--font-size-sm);
  font-weight: 800;
  color: #333;
  margin-bottom: 3px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background-color 0.2s;
  user-select: none;
}

.unit-label:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.currency-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.currency-chip {
  min-height: 38px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-sm);
  font-weight: 800;
  color: #596270;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.currency-chip:hover {
  background: #e8ecf1;
  transform: translateY(-1px);
}

.currency-chip.active {
  background: #111;
  color: #fff;
}

/* 法币估算 */
.fiat-estimate {
  margin-top: 12px;
  padding: 12px 14px;
  border-radius: 16px;
  background: #FAFAFA;
  border: 1px solid #edf1f5;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.fiat-estimate:hover {
  background: #F5F5F5;
  border-color: var(--blue);
}

.estimate-main {
  font-size: var(--font-size-md);
  font-weight: 900;
}

.estimate-sub {
  margin-top: 3px;
  font-size: var(--font-size-sm);
  color: var(--sub);
  line-height: 1.55;
}

/* 金额信息 */
.amount-info {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 16px;
  margin-top: 4px;
}

.info-item {
  cursor: pointer;
  padding: 4px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.info-item:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.info-label {
  font-size: var(--font-size-sm);
  color: var(--sub);
  margin-bottom: 3px;
}

.info-value {
  font-size: var(--font-size-md);
  font-weight: 800;
  line-height: 1.45;
  word-break: break-word;
}
.fee-fiat {
  font-size: 11px;
  font-weight: 600;
  color: var(--sub, #707A8A);
  margin-left: 4px;
}

/* 金额调节按钮 */
.amount-adjustments {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}

.adjust-btn {
  height: 34px;
  padding: 0 16px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-sm);
  font-weight: 800;
  color: #55606f;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.adjust-btn:hover {
  background: #e8ecf1;
  transform: translateY(-1px);
}

.adjust-btn:active {
  transform: translateY(0);
}

/* 警告框 */
.warning-box {
  margin-top: 16px;
  background: #fff7f8;
  border: 1px solid #f7d6dd;
  border-radius: 18px;
  padding: 14px 16px;
  color: #5f6876;
  font-size: var(--font-size-sm);
  line-height: 1.65;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.warning-box:hover {
  background: #fff1f3;
  border-color: #f45b73;
}

.warning-content {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.warning-icon {
  font-size: var(--font-size-md);
  flex: none;
}

.warning-text {
  flex: 1;
}

/* 发送详情预览 */
.send-preview {
  margin-top: 3px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 4px;
  width: 100%;
}

.preview-title {
  font-size: var(--font-size-md);
  font-weight: 900;
  cursor: pointer;
  padding: 4px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.preview-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.preview-details {
  margin-top: 12px;
  border-top: 1px solid #F5F5F5;
  padding-top: 12px;
}

.preview-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
}

.preview-label {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.preview-value {
  font-size: var(--font-size-sm);
  font-weight: 800;
}

.preview-value.address-preview {
  font-family: monospace;
  font-size: var(--font-size-sm);
}

.preview-value.total {
  color: var(--blue);
  font-size: var(--font-size-md);
}

/* 高级选项 */
.advanced-options {
  margin-top: 3px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 4px;
  width: 100%;
}

.options-title {
  font-size: var(--font-size-md);
  font-weight: 900;
  cursor: pointer;
  padding: 4px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.options-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.options-content {
  margin-top: 12px;
  border-top: 1px solid #F5F5F5;
  padding-top: 12px;
}

.option-item {
  margin-bottom: 16px;
}

.option-label {
  font-size: var(--font-size-sm);
  font-weight: 800;
  margin-bottom: 4px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background-color 0.2s;
  user-select: none;
}

.option-label:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.fee-options {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 2px;
}

.fee-option {
  padding: 4px;
  border: 1px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.fee-option:hover {
  border-color: var(--blue);
  background: #FAFAFA;
}

.fee-option.active {
  background: #edf3ff;
  border-color: var(--blue);
  color: var(--blue);
}

.fee-label {
  display: block;
  font-size: var(--font-size-sm);
  font-weight: 800;
}

.fee-rate {
  display: block;
  font-size: 11px;
  color: var(--text);
  margin-top: 2px;
  font-weight: 600;
  font-feature-settings: 'tnum' 1;
}
.fee-option.active .fee-rate { color: var(--blue); }

.fee-estimate {
  display: block;
  font-size: var(--font-size-sm);
  color: var(--sub);
  margin-top: 4px;
}

/*  (F1): fee 数据源 + 刷新按钮 */
.fee-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.fee-source-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--sub);
  font-weight: 400;
  background: var(--soft);
  padding: 2px 8px;
  border-radius: 6px;
}
.fee-refresh-btn {
  border: 0;
  background: transparent;
  cursor: pointer;
  padding: 0 2px;
  font-size: 13px;
  color: var(--blue);
  transition: transform 0.4s ease;
}
.fee-refresh-btn:hover:not(:disabled) { transform: rotate(180deg); }
.fee-refresh-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.option-control {
  display: flex;
  align-items: center;
  gap: 2px;
}

.custom-fee-input {
  flex: 1;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  font-size: var(--font-size-sm);
  font-weight: 800;
}

.fee-unit {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.switch {
  position: relative;
  display: inline-block;
  width: 50px;
  height: 24px;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: #ccc;
  transition: .4s;
  border-radius: 34px;
}

.slider:before {
  position: absolute;
  content: "";
  height: 16px;
  width: 16px;
  left: 4px;
  bottom: 4px;
  background-color: white;
  transition: .4s;
  border-radius: 50%;
}

input:checked + .slider {
  background-color: var(--blue);
}

input:checked + .slider:before {
  transform: translateX(26px);
}

/* 底部操作栏 */
.send-content-area {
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
  gap: 2px;
  align-items: center;
  margin-top: 3px;
}

.bottom-confirm-row {
  margin-top: 3px;
  padding: 0;
}

.confirm-action-btn {
  width: 100%;
  height: 46px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  font-size: var(--font-size-md);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.confirm-action-btn:active {
  transform: scale(0.97);
}

.confirm-action-btn.disabled,
.confirm-action-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  transform: none;
}

.cancel-btn, .send-btn {
  height: 52px;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.cancel-btn:hover, .send-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.cancel-btn:active, .send-btn:active {
  transform: translateY(0);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

.cancel-btn {
  background: var(--soft);
  color: #333;
}

.send-btn {
  background: var(--blue);
  color: #fff;
}

.send-btn.disabled {
  background: #ccc;
  cursor: not-allowed;
  opacity: 0.6;
}

.send-btn.disabled:hover {
  transform: none;
  box-shadow: none;
}

/* 模态框样式 */
.send-confirm-modal, .qr-scanner, .address-book-modal {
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
  max-height: 80vh;
  overflow-y: auto;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.modal-title {
  font-size: var(--font-size-xl);
  font-weight: 900;
}

.modal-close {
  font-size: var(--font-size-2xl);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.modal-close:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

/* 发送进度指示器 */
.send-progress {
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
  z-index: 2000;
  backdrop-filter: blur(8px);
}

.progress-header {
  width: 320px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
}

.progress-title {
  color: white;
  font-size: var(--font-size-xl);
  font-weight: 900;
}

.progress-close {
  color: white;
  font-size: var(--font-size-2xl);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
}

.progress-close:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.progress-steps {
  width: 320px;
  display: flex;
  justify-content: space-between;
  margin-bottom: 30px;
}

.progress-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  color: rgba(255, 255, 255, 0.5);
  transition: color 0.3s;
}

.progress-step.active {
  color: white;
}

.progress-step.completed {
  color: var(--green);
}

.step-icon {
  font-size: var(--font-size-xl);
  margin-bottom: 4px;
}

.step-label {
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.step-status {
  font-size: var(--font-size-xs);
  opacity: 0.8;
}

.progress-bar {
  width: 320px;
  height: 4px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--blue);
  transition: width 0.3s;
}

/* 发送成功提示 */
.send-success {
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
  z-index: 2000;
  backdrop-filter: blur(8px);
}

.success-content {
  background: white;
  border-radius: 24px;
  padding: 30px;
  width: 320px;
  text-align: center;
}

.success-icon {
  font-size: var(--font-size-2xl);
  margin-bottom: 16px;
}

.success-title {
  font-size: var(--font-size-xl);
  font-weight: 900;
  margin-bottom: 4px;
}

.success-message {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 24px;
}

.success-details {
  background: #f8f9fa;
  border-radius: 12px;
  padding: 4px;
  margin-bottom: 24px;
  text-align: left;
}

.success-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.success-item:last-child {
  margin-bottom: 0;
}

.item-label {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.item-value {
  font-size: var(--font-size-sm);
  font-weight: 800;
}

.item-value.txid {
  font-family: monospace;
  font-size: var(--font-size-sm);
}

.item-value.confirmations {
  color: var(--green);
}

.success-actions {
  display: flex;
  gap: 2px;
}

.success-btn {
  flex: 1;
  height: 48px;
  border: none;
  border-radius: 12px;
  font-size: var(--font-size-md);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.success-btn:first-child {
  background: var(--soft);
  color: var(--text);
}

.success-btn:last-child {
  background: var(--blue);
  color: white;
}

.success-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

/* 二维码扫描器 */
.qr-scanner {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.9);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}

.scanner-header {
  width: 100%;
  padding: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.scanner-title {
  color: white;
  font-size: var(--font-size-lg);
  font-weight: 900;
}

.scanner-close {
  color: white;
  font-size: var(--font-size-2xl);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
}

.scanner-close:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.scanner-preview {
  width: 280px;
  height: 280px;
  background: rgba(255, 255, 255, 0.1);
  border: 2px dashed rgba(255, 255, 255, 0.3);
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.5);
  font-size: var(--font-size-lg);
  margin-bottom: 20px;
}

.scanner-instructions {
  color: rgba(255, 255, 255, 0.8);
  font-size: var(--font-size-sm);
  text-align: center;
  margin-bottom: 30px;
  padding: 0 20px;
}

.scanner-actions {
  display: flex;
  gap: 2px;
  padding: 0 20px;
}

.scanner-btn {
  flex: 1;
  height: 48px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.1);
  color: white;
  border-radius: 12px;
  font-size: var(--font-size-md);
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
}

.scanner-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}

/* 地址簿模态框 */
.address-book-modal .modal-content {
  max-height: 70vh;
}

.address-list {
  max-height: 300px;
  overflow-y: auto;
  margin-bottom: 20px;
}

.address-item {
  padding: 4px;
  border: 1px solid var(--line);
  border-radius: 16px;
  margin-bottom: 12px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 2px;
}

.address-item:hover {
  border-color: var(--blue);
  background: #FAFAFA;
}

.contact-icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-lg);
  flex: none;
}

.contact-info {
  flex: 1;
}

.contact-name {
  font-size: var(--font-size-md);
  font-weight: 800;
}

.contact-address {
  font-size: var(--font-size-sm);
  color: var(--sub);
  margin-top: 4px;
  font-family: monospace;
}

.contact-tags {
  display: flex;
  gap: 2px;
  flex-wrap: wrap;
}

.contact-tag {
  font-size: var(--font-size-xs);
  padding: 2px 6px;
  background: #edf3ff;
  color: var(--blue);
  border-radius: 999px;
  font-weight: 700;
}

.modal-actions {
  display: flex;
  gap: 2px;
}

.modal-btn {
  flex: 1;
  height: 48px;
  border: none;
  border-radius: 12px;
  font-size: var(--font-size-md);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.modal-btn.cancel {
  background: var(--soft);
  color: var(--text);
}

.modal-btn.confirm {
  background: var(--blue);
  color: white;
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
  
  .currency-chips {
    gap: 2px;
  }
  
  .currency-chip {
    min-height: 32px;
    padding: 0 10px;
    font-size: var(--font-size-sm);
  }
  
  .fee-options {
    grid-template-columns: 1fr;
  }
  
  .modal-content {
    width: 90%;
    margin: 0 auto;
  }
  
  .scanner-preview {
    width: 90%;
    max-width: 280px;
  }
}
/* 法币选择器（点击弹出） */
.fiat-picker {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 8px 10px;
  background: var(--soft);
  border-radius: 10px;
  border: 1px solid var(--line);
  cursor: pointer;
  margin-bottom: 3px;
  transition: all 0.2s;
}

.fiat-picker:active {
  background: var(--line);
}

.fiat-picker-label {
  font-size: var(--font-size-sm);
  color: var(--sub);
  font-weight: 600;
}

.fiat-picker-code {
  font-size: var(--font-size-sm);
  color: var(--text);
  font-weight: 700;
  min-width: 36px;
}

.fiat-picker-estimate {
  flex: 1;
  font-size: var(--font-size-sm);
  color: var(--sub);
  text-align: right;
}

.fiat-estimate-line {
  padding: 4px 10px 0;
  font-size: var(--font-size-sm);
  color: var(--sub);
  text-align: left;
}

.fiat-picker-arrow {
  font-size: 10px;
  color: var(--sub);
}

/* 法币选择弹窗 */
.fiat-picker-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.fiat-picker-modal {
  background: var(--card);
  border-radius: 16px;
  width: 280px;
  max-height: 60vh;
  overflow-y: auto;
  border: 1px solid var(--line);
}

.fiat-picker-title {
  padding: 16px 20px 12px;
  font-size: var(--font-size-md);
  font-weight: 700;
  color: var(--text);
  border-bottom: 1px solid var(--line);
}

.fiat-picker-options {
  padding: 4px;
}

.fiat-picker-option {
  display: flex;
  align-items: center;
  padding: 14px 12px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s;
}

.fiat-picker-option:active {
  background: var(--soft);
}

.fiat-picker-option.selected {
  background: var(--active-bg, rgba(247, 147, 26, 0.1));
}

.fiat-option-name {
  flex: 1;
  font-size: var(--font-size-sm);
  color: var(--text);
  font-weight: 600;
}

.fiat-option-code {
  margin-right: 8px;
  font-size: var(--font-size-sm);
  color: var(--sub);
  font-weight: 500;
}

.fiat-option-check {
  color: #667eea;
  font-weight: 900;
}

/* 一键发送主网按钮 */
.oneclick-send-row {
  margin-bottom: 3px;
}

.amount-input.amount-pulse {
  animation: inputPulse 1s ease-in-out infinite;
  border-color: #ff4757 !important;
  background: rgba(255, 71, 87, 0.08);
}

@keyframes inputPulse {
  0% { box-shadow: 0 0 0 0 rgba(255, 71, 87, 0.6); }
  50% { box-shadow: 0 0 0 10px rgba(255, 71, 87, 0.2); }
  100% { box-shadow: 0 0 0 0 rgba(255, 71, 87, 0.6); }
}

.oneclick-send-btn {
  width: 100%;
  height: 44px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  font-size: var(--font-size-md);
  font-weight: 900;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  transition: all 0.2s;
}

.oneclick-send-btn:active {
  transform: scale(0.97);
}

.oneclick-send-btn.pulse {
  animation: btnPulse 1.5s ease-in-out infinite;
  border: 2px solid  #667eea;
}

.oneclick-send-btn .btn-icon {
  font-size: 16px;
}

/* BottomSheet 确认发送 */
.bs-confirm { display: flex; flex-direction: column; gap: 0; }
.bs-confirm-row { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid rgba(0,0,0,0.04); font-size: 14px; }
.bs-confirm-row span:first-child { color: #8e8e93; }
.bs-confirm-row span:last-child { font-weight: 600; color: #111; }
.bs-addr { font-family: 'SF Mono', monospace; font-size: 12px; }
.bs-warning { margin-top: 12px; padding: 10px; background: #F5F5F5; border-radius: 8px; font-size: 12px; color: #b8860b; text-align: center; }
.bs-send-btn { width: 100%; margin-top: 16px; padding: 14px; border: none; border-radius: 10px; font-size: 16px; font-weight: 700; color: #fff; background: #F7931A; cursor: pointer; }
.bs-send-btn:active { opacity: 0.9; transform: scale(0.98); }

/* BottomSheet 地址簿 */
.bs-address-list { display: flex; flex-direction: column; gap: 2px; }
.bs-contact { display: flex; align-items: center; gap: 12px; padding: 12px 4px; border-radius: 10px; cursor: pointer; }
.bs-contact:active { background: rgba(0,0,0,0.04); }
.bs-contact-icon { width: 36px; height: 36px; border-radius: 50%; background: #F5F5F5; display: flex; align-items: center; justify-content: center; font-size: 16px; }
.bs-contact-info { flex: 1; }
.bs-contact-name { font-size: 14px; font-weight: 600; }
.bs-contact-addr { font-size: 12px; color: #8e8e93; font-family: 'SF Mono', monospace; margin-top: 2px; }

/* ConfirmSheet extra link */
.cs-link-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  padding: 8px 16px;
  border: 1px solid var(--line, #e5e5e5);
  border-radius: 8px;
  background: transparent;
  font-size: 13px;
  font-weight: 600;
  color: var(--blue, #F7931A);
  cursor: pointer;
}
.cs-link-btn:active { opacity: 0.7; }

/* 顶栏 */
.send-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0 8px;
}
.send-back {
  width: 36px; height: 36px; border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; color: var(--text, #111);
  transition: background .15s;
}
.send-back:active { background: var(--soft, #F5F5F5); }
.send-title {
  font-size: 18px; font-weight: 800; letter-spacing: -0.3px;
}

/* 链选择 chip */
.send-chain-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px 5px 5px;
  background: var(--card, #fff);
  border: 1px solid var(--line, #e5e5e5);
  border-radius: 999px;
  cursor: pointer;
  margin-bottom: 12px;
  -webkit-tap-highlight-color: transparent;
  transition: border-color 0.15s;
}
.send-chain-chip:active { border-color: var(--orange, #F7931A); }
.scc-icon {
  width: 24px; height: 24px; border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  color: #fff; font-size: 12px; font-weight: 800;
}
.scc-name { font-size: 14px; font-weight: 700; color: var(--text, #111); }
.scc-arrow { color: var(--sub, #8e8e93); flex-shrink: 0; }

/* DEX 模式锁定标识 (fromDex) */
.send-chain-chip.dex-locked {
  cursor: default;
  border-color: rgba(247, 147, 26, 0.35);
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.06), rgba(118, 75, 162, 0.04));
}
.send-chain-chip.dex-locked:active { border-color: rgba(247, 147, 26, 0.35); }
.scc-lock-hint {
  font-size: 11px;
  color: var(--sub, #8e8e93);
  margin-left: 4px;
  padding-left: 8px;
  border-left: 1px solid var(--line, #e5e5e5);
}
/* v3.1 锁图标 (替代 scc-lock-hint 文案) */
.scc-lock-svg { color: var(--sub, #8e8e93); flex-shrink: 0; opacity: 0.6; margin-left: 2px; }

/* 主网/交易所共享地址说明 — 关键提示, 加重强化 */
/* 2026-05-16: 需求文字不变, 仅缩字 → 11px + letter-spacing -0.2 单行铺满 360px */
.oneclick-hint {
  font-size: 11px;
  color: var(--text, #1d1d1f);
  font-weight: 700;
  text-align: center;
  margin-top: 8px;
  letter-spacing: -0.2px;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

</style>