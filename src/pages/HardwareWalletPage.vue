<template>
  <div class="hw-page">
    <div class="phone">
      <div class="hw-content">
        <header class="hw-top">
          <button class="hw-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
          <h1 class="hw-title">{{ t('wallet.hardware') }}</h1>
          <span class="hw-spacer"></span>
        </header>

        <!-- 步骤指示器 -->
        <div class="hw-stepper">
          <div
            v-for="(s, i) in steps"
            :key="i"
            class="hw-step"
            :class="{ done: stage > i, active: stage === i }">
            <div class="hw-step-num">{{ stage > i ? '✓' : i + 1 }}</div>
            <div class="hw-step-label">{{ s }}</div>
          </div>
        </div>

        <!-- 步骤 0: 选择品牌 -->
        <div v-if="stage === 0" class="hw-stage">
          <div class="hw-stage-title">{{ t('hwWallet.stage_brand_title') }}</div>
          <div class="hw-stage-sub">{{ t('hwWallet.stage_brand_sub') }}</div>

          <div class="hw-brand-grid">
            <div
              v-for="b in brands"
              :key="b.id"
              class="hw-brand-card"
              :class="{ active: selectedBrand === b.id, disabled: !b.supported }"
              @click="onSelectBrand(b)">
              <div class="hw-brand-logo" :style="{ background: b.color }">{{ b.symbol }}</div>
              <div class="hw-brand-name">{{ b.name }}</div>
              <div class="hw-brand-models">{{ b.models }}</div>
              <div v-if="!b.supported" class="hw-brand-badge soon">{{ t('hwWallet.brand_soon') }}</div>
              <div v-else class="hw-brand-badge ok">{{ t('hwWallet.brand_supported') }}</div>
            </div>
          </div>
        </div>

        <!-- 步骤 1: 连接方式 -->
        <div v-else-if="stage === 1" class="hw-stage">
          <div class="hw-stage-title">{{ t('hwWallet.stage_method_title') }}</div>
          <div class="hw-stage-sub">{{ selectedBrandObj?.name }}</div>

          <div class="hw-method-list">
            <div
              v-for="m in connectionMethods"
              :key="m.id"
              class="hw-method-row"
              :class="{ active: selectedMethod === m.id, recommended: m.recommended }"
              @click="onSelectMethod(m)">
              <div class="hw-method-ico">{{ m.emoji }}</div>
              <div class="hw-method-info">
                <div class="hw-method-name">
                  <span>{{ m.name }}</span>
                  <span v-if="m.recommended" class="hw-method-tag">{{ t('common.recommended') }}</span>
                </div>
                <div class="hw-method-desc">{{ m.desc }}</div>
                <div v-if="!m.browserSupport" class="hw-method-warn">
                  {{ t('hwWallet.method_unsupported') }}
                </div>
              </div>
              <span class="hw-method-arrow">›</span>
            </div>
          </div>
        </div>

        <!-- 步骤 2: Keystone QR 模式 -->
        <div v-else-if="stage === 2 && selectedMethod === 'qr'" class="hw-stage">
          <div class="hw-qr-mode">
            <div class="hw-qr-illust">
              <div class="hw-qr-frame">
                <span class="hw-qr-emoji">⊞</span>
              </div>
              <div class="hw-qr-arrow">←</div>
              <div class="hw-keystone-illust">
                <span class="hw-keystone-emoji">📱</span>
              </div>
            </div>
            <div class="hw-qr-title">{{ t('hwWallet.qr_title') }}</div>
            <ol class="hw-qr-steps">
              <li>{{ t('hwWallet.qr_step_1_pre') }}<b>{{ t('hwWallet.qr_step_1_strong') }}</b>{{ t('hwWallet.qr_step_1_post') }}</li>
              <li>{{ t('me.action.choose') }} <b>Bitcoin</b>{{ t('hwWallet.qr_step_2_post') }}</li>
              <li>{{ t('hwWallet.qr_step_3') }}</li>
            </ol>
            <button class="hw-qr-scan-btn" @click="onStartQrScan">
              {{ t('hwWallet.qr_btn_start') }}
            </button>
            <div v-if="qrParseError" class="hw-qr-error">
              ⚠️ {{ qrParseError }}
            </div>
          </div>
        </div>

        <!-- 步骤 2: USB/HID/BT 设备扫描 -->
        <div v-else-if="stage === 2" class="hw-stage">
          <div class="hw-scan-area">
            <div class="hw-device-icon" :class="{ pulse: scanning }">
              <span class="hw-device-emoji">{{ selectedBrandObj?.symbol }}</span>
            </div>

            <div v-if="scanning" class="hw-scan-status">
              <div class="hw-scan-title">{{ t('hwWallet.scan_searching_title') }}</div>
              <div class="hw-scan-sub">{{ t('hwWallet.scan_searching_sub', { app: selectedBrandObj?.appName ?? '' }) }}</div>
              <div class="hw-progress">
                <div class="hw-progress-bar"></div>
              </div>
            </div>

            <div v-else-if="foundDevices.length === 0" class="hw-scan-status">
              <div class="hw-scan-title hw-error">{{ t('hwWallet.scan_not_found_title') }}</div>
              <div class="hw-scan-sub">{{ t('hwWallet.scan_not_found_sub') }}</div>
              <button class="hw-rescan-btn" @click="onScan">{{ t('common.rescan') }}</button>
            </div>

            <div v-else class="hw-found-list">
              <div class="hw-found-title">{{ t('hwWallet.scan_found_title', { n: foundDevices.length }) }}</div>
              <div
                v-for="d in foundDevices"
                :key="d.id"
                class="hw-device-row"
                @click="onConnectDevice(d)">
                <div class="hw-dev-ico" :style="{ background: selectedBrandObj?.color }">
                  {{ selectedBrandObj?.symbol }}
                </div>
                <div class="hw-dev-info">
                  <div class="hw-dev-name">{{ d.name }}</div>
                  <div class="hw-dev-id">{{ d.id }}</div>
                </div>
                <span class="hw-dev-arrow">›</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 步骤 3: 选择派生路径 -->
        <div v-else-if="stage === 3" class="hw-stage">
          <div class="hw-stage-title">{{ t('hwWallet.account_title') }}</div>
          <div class="hw-stage-sub">{{ t('hwWallet.account_sub') }}</div>

          <div class="hw-derived-list">
            <div
              v-for="(a, idx) in derivedAccounts"
              :key="idx"
              class="hw-derived-row"
              :class="{ active: selectedAccounts.has(idx) }"
              @click="toggleAccount(idx)">
              <div class="hw-derived-checkbox" :class="{ checked: selectedAccounts.has(idx) }">
                <span v-if="selectedAccounts.has(idx)">✓</span>
              </div>
              <div class="hw-derived-info">
                <div class="hw-derived-path">m/84'/0'/0'/0/{{ idx }}</div>
                <div class="hw-derived-addr">{{ a.address }}</div>
                <div class="hw-derived-meta">
                  {{ t('hwWallet.account_meta', { bal: a.balance, n: a.txCount }) }}
                </div>
              </div>
            </div>
          </div>

          <div class="hw-select-actions">
            <button class="hw-btn-text" @click="selectAllAccounts">{{ t('common.select_all') }}</button>
            <span class="hw-select-count">{{ t('hwWallet.account_selected', { sel: selectedAccounts.size, total: derivedAccounts.length }) }}</span>
            <button class="hw-btn-text" @click="loadMoreAccounts">{{ t('hwWallet.account_load_more') }}</button>
          </div>
        </div>

        <!-- 步骤 4: 完成 -->
        <div v-else-if="stage === 4" class="hw-stage">
          <div class="hw-success">
            <div class="hw-success-icon">✓</div>
            <div class="hw-success-title">{{ t('hwWallet.success_title') }}</div>
            <div class="hw-success-sub">{{ t('hwWallet.success_sub', { n: selectedAccounts.size, brand: selectedBrandObj?.name ?? '' }) }}</div>

            <div class="hw-success-stats">
              <div class="hw-stat">
                <div class="hw-stat-num">{{ selectedAccounts.size }}</div>
                <div class="hw-stat-label">{{ t('wallet.account') }}</div>
              </div>
              <div class="hw-stat">
                <div class="hw-stat-num">{{ totalBalance }}</div>
                <div class="hw-stat-label">{{ t('hwWallet.success_balance_label') }}</div>
              </div>
            </div>

            <button class="hw-success-btn" @click="goToWallet">{{ t('hwWallet.success_btn') }}</button>
          </div>
        </div>

        <!-- 底部按钮 -->
        <div v-if="stage > 0 && stage < 4" class="hw-actions">
          <button class="hw-btn-back" @click="prevStage">{{ t('hwWallet.btn_back') }}</button>
          <button
            v-if="canNext"
            class="hw-btn-next"
            @click="nextStage">
            {{ nextLabel }}
          </button>
        </div>

        <!-- 安全提示 -->
        <p v-if="stage < 4" class="hw-tip">
          {{ t('hwWallet.footer_note') }}
        </p>
      </div>
    </div>

    <!-- QrScanSheet 已迁移到全局 ModalManager (P22) -->
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import { useModal } from '@/composables/useModal'
import { useT } from '@/i18n'
import { connectLedger, checkLedgerSupport } from '../services/ledgerService'

const { t } = useT()





const router = useRouter()
const route = useRoute()

// step labels (computed for locale reactivity)
const steps = computed(() => [
  t('hwWallet.step_brand'),
  t('hwWallet.step_method'),
  t('hwWallet.step_search'),
  t('hwWallet.step_account'),
  t('hwWallet.step_done'),
])
const stage = ref(0)

// === 品牌 ===
type Brand = {
  id: string
  name: string
  symbol: string
  color: string
  models: string
  appName: string
  supported: boolean
}

const brands: Brand[] = [
  { id: 'ledger',    name: 'Ledger',    symbol: 'L', color: 'linear-gradient(135deg,#000,#404040)',     models: 'Nano S / S+ / X', appName: 'Bitcoin', supported: true },
  { id: 'trezor',    name: 'Trezor',    symbol: 'T', color: 'linear-gradient(135deg,#01b757,#19C37D)', models: 'Model One / T',   appName: 'Suite',   supported: true },
  { id: 'keystone',  name: 'Keystone',  symbol: 'K', color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)', models: 'Pro / Essential', appName: 'Companion', supported: true },
  { id: 'coolwallet', name: 'CoolWallet', symbol: 'C', color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)', models: 'Pro / S',       appName: 'CW App',   supported: false },
]

const selectedBrand = ref<string>('')
const selectedBrandObj = computed(() => brands.find(b => b.id === selectedBrand.value))

function onSelectBrand(b: Brand) {
  if (!b.supported) {
    toast.info(t('hwWallet.toast_brand_soon', { name: b.name }))
    return
  }
  haptic.tap()
  selectedBrand.value = b.id
  setTimeout(() => stage.value = 1, 250)
}

// === 连接方式 ===
type Method = {
  id: 'usb' | 'webusb' | 'bluetooth' | 'qr' | 'webhid'
  name: string
  emoji: string
  desc: string
  recommended: boolean
  browserSupport: boolean
}

const connectionMethods = computed<Method[]>(() => {
  const hasWebUsb = !!(navigator as any).usb
  const hasWebHid = !!(navigator as any).hid
  const hasBluetooth = !!(navigator as any).bluetooth
  if (selectedBrand.value === 'ledger') {
    return [
      { id: 'webusb',    name: 'WebUSB',    emoji: '🔌', desc: t('hwWallet.method_webusb_desc'),       recommended: hasWebUsb,    browserSupport: hasWebUsb },
      { id: 'webhid',    name: 'WebHID',    emoji: '🖱️', desc: t('hwWallet.method_webhid_desc'),       recommended: hasWebHid,    browserSupport: hasWebHid },
      { id: 'bluetooth', name: 'Bluetooth', emoji: '📶', desc: t('hwWallet.method_bluetooth_desc'),    recommended: false,        browserSupport: hasBluetooth },
    ]
  }
  if (selectedBrand.value === 'trezor') {
    return [
      { id: 'webusb',    name: 'WebUSB',    emoji: '🔌', desc: t('hwWallet.method_webusb_desc'),       recommended: hasWebUsb,    browserSupport: hasWebUsb },
      { id: 'webhid',    name: 'WebHID',    emoji: '🖱️', desc: t('hwWallet.method_webhid_desc_short'), recommended: false,        browserSupport: hasWebHid },
    ]
  }
  if (selectedBrand.value === 'keystone') {
    return [
      { id: 'qr',  name: t('hwWallet.method_qr_name'), emoji: '⊞', desc: t('hwWallet.method_qr_desc'),  recommended: true,  browserSupport: true },
      { id: 'usb', name: 'USB-C',                       emoji: '🔌', desc: t('hwWallet.method_usb_desc'), recommended: false, browserSupport: hasWebUsb },
    ]
  }
  return []
})

const selectedMethod = ref<string>('')
const canNext = computed(() => {
  if (stage.value === 1) return !!selectedMethod.value
  if (stage.value === 3) return selectedAccounts.value.size > 0
  return false
})
const nextLabel = computed(() => {
  if (stage.value === 1) return t('hwWallet.cta_search')
  if (stage.value === 3) return t('hwWallet.cta_import_n', { n: selectedAccounts.value.size })
  return t('hwWallet.cta_next')
})

function onSelectMethod(m: Method) {
  if (!m.browserSupport) {
    toast.warn(t('hwWallet.toast_method_unsupported'))
    return
  }
  haptic.tap()
  selectedMethod.value = m.id
}

// === 设备扫描 ===
const scanning = ref(false)
const foundDevices = ref<{ id: string, name: string }[]>([])

async function onScan() {
  haptic.tap()
  scanning.value = true
  foundDevices.value = []

  // Ledger 走 WebHID 接入 (其他品牌待接入, 暂返空让 UI 显示"未找到")
  if (selectedBrand.value === 'ledger') {
    const cap = checkLedgerSupport()
    if (!cap.available) {
      toast.error?.(`Ledger 不可用: ${cap.reason}`) ?? toast.info(`Ledger 不可用: ${cap.reason}`)
      scanning.value = false
      return
    }
    try {
      const dev = await connectLedger()
      foundDevices.value = [{ id: `ledger-${dev.productId}`, name: dev.deviceName }]
    } catch (e: any) {
      // 用户取消选择 / 设备未连接 / SDK 未装等
      const msg = String(e?.message ?? e)
      if (msg.includes('请先安装')) {
        toast.info(msg)  // 用户友好提示, 引导装包
      } else if (msg.toLowerCase().includes('cancelled') || msg.toLowerCase().includes('no device selected')) {
        // 用户取消, 不报错
      } else {
        toast.info(`扫描失败: ${msg}`)
      }
    }
    scanning.value = false
    return
  }

  // 其他品牌 (Trezor / Keystone / CoolWallet): SDK 未集成, 直接告知, 不假装"扫描中".
  toast.info(`${selectedBrandObj.value?.name ?? ''} 接入开发中, 当前仅 Ledger 接 WebHID`)
  scanning.value = false
}

async function onConnectDevice(_d: { id: string }) {
  haptic.tap()
  toast.success(t('hwWallet.toast_device_connected'))

  // [SAFETY-SCRUBBED] 原本会对接 Ledger 硬件派生 5 个 P2TR 地址, 再 fetch mempool.space
  //   逐地址拉真实余额 / tx 数. 本 demo 为纯展示 + mock-only, 不连真实硬件/索引器:
  //   不发任何网络请求, 用确定性假派生地址 + 假余额填充 UI 列表.
  if (selectedBrand.value === 'ledger') {
    derivedAccounts.value = Array.from({ length: 5 }, (_, i) => ({
      address: `bc1pDEMOledger${String(i).padStart(2, '0')}xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`,
      balance: '0',
      txCount: 0,
    }))
  }

  setTimeout(() => stage.value = 3, 400)
}

// === Keystone QR 模式 ===
const modal = useModal()
const qrParseError = ref<string | null>(null)

async function onStartQrScan() {
  haptic.tap()
  qrParseError.value = null
  const value = await modal.scanQr({
    title: t('hwWallet.qr_scan_title'),
    description: t('hwWallet.qr_scan_desc'),
    pastePlaceholder: t('hwWallet.qr_paste_placeholder'),
  })
  if (value) onQrScanned(value)
}

function onQrScanned(value: string) {
  // mock UR 格式 检查: ur:crypto-account/...
  const isUr  = /^ur:[a-z-]+\//i.test(value.trim())
  const isXpub = /^[xyz]pub[a-zA-Z0-9]{50,}$/i.test(value.trim())
  if (!isUr && !isXpub) {
    qrParseError.value = t('hwWallet.qr_parse_error')
    return
  }
  toast.success(t('hwWallet.toast_qr_ok'))
  // mock: 处理后跳 stage 3
  setTimeout(() => stage.value = 3, 400)
}

// 派生账户列表 — 由 onConnectDevice() 接 listLedgerAddresses + mempool.space 填充.
// 删原 5 条假地址 mock (bc1q7y6k2x9... balance 0.85432 等), 未连接设备时空态.
const derivedAccounts = ref<Array<{ address: string; balance: string; txCount: number }>>([])
const selectedAccounts = ref<Set<number>>(new Set([0]))

function toggleAccount(idx: number) {
  haptic.tap()
  const next = new Set(selectedAccounts.value)
  if (next.has(idx)) next.delete(idx)
  else next.add(idx)
  selectedAccounts.value = next
}

function selectAllAccounts() {
  haptic.tap()
  selectedAccounts.value = new Set(derivedAccounts.value.map((_, i) => i))
}

function loadMoreAccounts() {
  haptic.tap()
  toast.info(t('hwWallet.toast_load_more_mock'))
}

const totalBalance = computed(() => {
  return Array.from(selectedAccounts.value).reduce((sum, idx) => {
    return sum + parseFloat(derivedAccounts.value[idx]?.balance || '0')
  }, 0).toFixed(8)
})

// === 步骤导航 ===
function nextStage() {
  haptic.tap()
  if (stage.value === 1) {
    stage.value = 2
    // QR 模式不需要 USB 扫描, 等待用户主动点扫码
    if (selectedMethod.value !== 'qr') onScan()
  } else if (stage.value === 3) {
    stage.value = 4
    toast.success(t('hwWallet.toast_imported', { n: selectedAccounts.value.size }))
  } else {
    stage.value++
  }
}

function prevStage() {
  haptic.tap()
  if (stage.value > 0) stage.value--
}

function goToWallet() {
  haptic.tap()
  // : replace, back 不回硬件配置流程
  router.replace('/wallet/btc')
}

function goBack() {
  haptic.tap()
  if (stage.value > 0) {
    stage.value--
    return
  }
  safeBack(router, route.name as string)
}
</script>

<style scoped>
.hw-page { background: var(--bg); color: var(--text); min-height: 100%; }
.hw-page .phone { background: var(--bg); }
.hw-content { padding: 0 14px 32px; }

.hw-top {
  display: grid;
  grid-template-columns: 32px 1fr 32px;
  align-items: center;
  padding: 12px 0;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 5;
}
.hw-back {
  width: 32px; height: 32px;
  border: none;
  background: transparent;
  font-size: 22px;
  color: var(--text);
  cursor: pointer;
  border-radius: 999px;
}
.hw-back:active { background: var(--soft); }
.hw-title { font-size: 16px; font-weight: 800; margin: 0; text-align: center; }
.hw-spacer { width: 32px; }

/* 步骤 */
.hw-stepper {
  display: flex;
  justify-content: space-between;
  padding: 12px 8px 18px;
  position: relative;
}
.hw-stepper::before {
  content: '';
  position: absolute;
  left: 30px;
  right: 30px;
  top: 28px;
  height: 2px;
  background: var(--line);
  z-index: 0;
}
.hw-step {
  position: relative;
  z-index: 1;
  text-align: center;
  flex: 1;
}
.hw-step-num {
  width: 32px; height: 32px;
  margin: 0 auto 4px;
  border-radius: 50%;
  background: var(--soft);
  color: var(--sub);
  display: grid;
  place-items: center;
  font-size: 13px;
  font-weight: 800;
  border: 2px solid var(--line);
  transition: all 0.25s;
}
.hw-step.active .hw-step-num {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  border-color: #F7931A;
  box-shadow: 0 0 0 4px rgba(247, 147, 26, 0.18);
}
.hw-step.done .hw-step-num {
  background: #19c37d;
  color: #fff;
  border-color: #19c37d;
}
.hw-step-label {
  font-size: 10px;
  color: var(--sub);
  font-weight: 700;
}
.hw-step.active .hw-step-label { color: var(--text); font-weight: 800; }

/* 公共 stage */
.hw-stage {
  margin-bottom: 18px;
}
.hw-stage-title {
  font-size: 16px;
  font-weight: 800;
  margin-bottom: 4px;
}
.hw-stage-sub {
  font-size: 12px;
  color: var(--sub);
  margin-bottom: 16px;
  line-height: 1.55;
}

/* 品牌网格 */
.hw-brand-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.hw-brand-card {
  position: relative;
  padding: 16px 12px;
  text-align: center;
  background: var(--card);
  border: 1.5px solid var(--line);
  border-radius: 14px;
  cursor: pointer;
  transition: all 0.18s;
}
.hw-brand-card:active { transform: scale(0.97); }
.hw-brand-card.active {
  border-color: #F7931A;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(247, 147, 26, 0.04));
  box-shadow: 0 0 0 3px rgba(247, 147, 26, 0.18);
}
.hw-brand-card.disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.hw-brand-card.disabled:active { transform: none; }
.hw-brand-logo {
  width: 56px; height: 56px;
  border-radius: 14px;
  margin: 0 auto 10px;
  display: grid;
  place-items: center;
  color: #fff;
  font-weight: 900;
  font-size: 24px;
}
.hw-brand-name { font-size: 14px; font-weight: 800; }
.hw-brand-models { font-size: 10px; color: var(--sub); margin-top: 2px; }
.hw-brand-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  font-size: 9px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
}
.hw-brand-badge.ok {
  background: rgba(25,195,125,0.15);
  color: #19c37d;
}
.hw-brand-badge.soon {
  background: var(--soft);
  color: var(--sub);
}

/* 连接方式 */
.hw-method-list {
  display: grid;
  gap: 8px;
}
.hw-method-row {
  display: grid;
  grid-template-columns: 40px 1fr 16px;
  gap: 12px;
  align-items: center;
  padding: 14px;
  background: var(--card);
  border: 1.5px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.18s;
}
.hw-method-row:active { transform: scale(0.98); }
.hw-method-row.active {
  border-color: #F7931A;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.06), rgba(247, 147, 26, 0.02));
  box-shadow: 0 0 0 2px rgba(247, 147, 26, 0.15);
}
.hw-method-ico { font-size: 22px; }
.hw-method-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 800;
}
.hw-method-tag {
  font-size: 10px;
  font-weight: 800;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  padding: 1px 6px;
  border-radius: 999px;
}
.hw-method-desc { font-size: 11px; color: var(--sub); margin-top: 2px; }
.hw-method-warn {
  font-size: 10px;
  color: #f45b73;
  margin-top: 4px;
  font-weight: 700;
}
.hw-method-arrow { font-size: 18px; color: var(--sub); }

/* QR 模式 (Keystone air-gapped) */
.hw-qr-mode {
  text-align: center;
  padding: 8px 0;
}
.hw-qr-illust {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin: 8px 0 18px;
}
.hw-qr-frame {
  width: 76px; height: 76px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.15), rgba(247, 147, 26, 0.05));
  border: 2px solid #F7931A;
  display: grid;
  place-items: center;
  font-size: 36px;
  color: #C76E0A;
  font-weight: 900;
}
.hw-qr-arrow {
  font-size: 26px;
  font-weight: 800;
  color: var(--sub);
  animation: hw-qr-flow 1.6s ease-in-out infinite;
}
@keyframes hw-qr-flow {
  0%, 100% { transform: translateX(0);   opacity: 0.6; }
  50%      { transform: translateX(-4px); opacity: 1; }
}
.hw-keystone-illust {
  width: 76px; height: 76px;
  border-radius: 14px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  display: grid;
  place-items: center;
  font-size: 38px;
}
.hw-qr-title {
  font-size: 16px;
  font-weight: 800;
  margin-bottom: 14px;
}
.hw-qr-steps {
  text-align: left;
  list-style: decimal inside;
  padding: 14px 16px;
  background: var(--soft);
  border-radius: 12px;
  margin: 0 0 16px;
  font-size: 12px;
  color: var(--text);
  line-height: 1.85;
}
.hw-qr-steps b { color: #C76E0A; font-weight: 800; }
.hw-qr-scan-btn {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.15);
  transition: transform 0.15s;
}
.hw-qr-scan-btn:active { transform: scale(0.98); }
.hw-qr-error {
  margin-top: 10px;
  padding: 8px 12px;
  background: rgba(244,91,115,0.08);
  border-radius: 8px;
  font-size: 11px;
  color: #f45b73;
  font-weight: 700;
}

/* 扫描 */
.hw-scan-area {
  text-align: center;
  padding: 18px 0;
}
.hw-device-icon {
  width: 100px; height: 100px;
  border-radius: 24px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.15), rgba(247, 147, 26, 0.05));
  border: 2px solid #F7931A;
  display: grid;
  place-items: center;
  margin: 0 auto 18px;
}
.hw-device-icon.pulse {
  animation: hw-pulse 1.4s ease-in-out infinite;
}
@keyframes hw-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(247, 147, 26, 0.20); }
  50%      { box-shadow: 0 0 0 18px rgba(247, 147, 26, 0); }
}
.hw-device-emoji {
  font-size: 44px;
  font-weight: 900;
  color: #C76E0A;
}

.hw-scan-status {
  margin-bottom: 12px;
}
.hw-scan-title {
  font-size: 15px;
  font-weight: 800;
  margin-bottom: 6px;
}
.hw-scan-title.hw-error { color: #f45b73; }
.hw-scan-sub {
  font-size: 11px;
  color: var(--sub);
  line-height: 1.55;
}
.hw-progress {
  width: 70%;
  height: 4px;
  margin: 16px auto 0;
  background: var(--soft);
  border-radius: 2px;
  overflow: hidden;
}
.hw-progress-bar {
  height: 100%;
  width: 30%;
  background: linear-gradient(90deg, #F7931A, #F7931A);
  border-radius: 2px;
  animation: hw-progress 1.5s ease-in-out infinite;
}
@keyframes hw-progress {
  0%   { transform: translateX(-100%); }
  100% { transform: translateX(360%); }
}
.hw-rescan-btn {
  margin-top: 14px;
  padding: 8px 18px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
  color: var(--text);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.hw-found-list { text-align: left; }
.hw-found-title {
  font-size: 12px;
  color: var(--sub);
  margin-bottom: 8px;
  text-align: center;
}
.hw-device-row {
  display: grid;
  grid-template-columns: 40px 1fr 16px;
  gap: 12px;
  align-items: center;
  padding: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
  margin-bottom: 8px;
}
.hw-device-row:active { background: var(--soft); }
.hw-dev-ico {
  width: 40px; height: 40px;
  border-radius: 10px;
  display: grid; place-items: center;
  color: #fff;
  font-weight: 900;
  font-size: 16px;
}
.hw-dev-name { font-size: 13px; font-weight: 700; }
.hw-dev-id { font-size: 10px; color: var(--sub); margin-top: 2px; font-family: 'SF Mono', Menlo, monospace; }
.hw-dev-arrow { font-size: 18px; color: var(--sub); }

/* 派生账户 */
.hw-derived-list {
  display: grid;
  gap: 6px;
}
.hw-derived-row {
  display: grid;
  grid-template-columns: 24px 1fr;
  gap: 10px;
  align-items: center;
  padding: 12px 14px;
  background: var(--card);
  border: 1.5px solid var(--line);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.18s;
}
.hw-derived-row:active { transform: scale(0.98); }
.hw-derived-row.active {
  border-color: #F7931A;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.04), rgba(247, 147, 26, 0.02));
}
.hw-derived-checkbox {
  width: 20px; height: 20px;
  border: 2px solid var(--line);
  border-radius: 5px;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 900;
  background: var(--bg);
  color: transparent;
  transition: all 0.15s;
}
.hw-derived-checkbox.checked {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  border-color: #F7931A;
  color: #1E2329;
}
.hw-derived-path {
  font-size: 11px;
  font-family: 'SF Mono', Menlo, monospace;
  color: var(--sub);
}
.hw-derived-addr {
  font-size: 12px;
  font-family: 'SF Mono', Menlo, monospace;
  color: var(--text);
  margin-top: 2px;
  word-break: break-all;
}
.hw-derived-meta {
  font-size: 11px;
  color: var(--sub);
  margin-top: 4px;
}

.hw-select-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 4px 4px;
}
.hw-btn-text {
  background: none;
  border: none;
  color: #C76E0A;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.hw-select-count {
  font-size: 11px;
  color: var(--sub);
}

/* 完成 */
.hw-success {
  text-align: center;
  padding: 16px 0;
}
.hw-success-icon {
  width: 80px; height: 80px;
  margin: 0 auto 16px;
  border-radius: 50%;
  background: linear-gradient(135deg, #19c37d, #19C37D);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 40px;
  font-weight: 900;
  box-shadow: 0 6px 18px rgba(25,195,125,0.30);
}
.hw-success-title {
  font-size: 18px;
  font-weight: 800;
  margin-bottom: 6px;
}
.hw-success-sub {
  font-size: 12px;
  color: var(--sub);
  margin-bottom: 22px;
}
.hw-success-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 24px;
  padding: 14px;
  background: var(--soft);
  border-radius: 12px;
}
.hw-stat-num {
  font-size: 20px;
  font-weight: 900;
  color: #C76E0A;
  font-family: 'SF Mono', Menlo, monospace;
}
.hw-stat-label {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
}
.hw-success-btn {
  padding: 12px 32px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.15);
}
.hw-success-btn:active { transform: scale(0.97); }

/* 底部 */
.hw-actions {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 8px;
  margin-top: 16px;
}
.hw-btn-back, .hw-btn-next {
  padding: 12px;
  border: none;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.15s;
}
.hw-btn-back {
  background: var(--soft);
  color: var(--text);
}
.hw-btn-next {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.15);
}
.hw-btn-next:disabled { opacity: 0.4; cursor: not-allowed; box-shadow: none; }
.hw-btn-back:active, .hw-btn-next:not(:disabled):active { transform: scale(0.98); }

.hw-tip {
  margin: 18px 0 0;
  text-align: center;
  font-size: 11px;
  color: var(--sub);
}
</style>
