<!--
  DexL2HubPage.vue — L2 功能演示页 (纯 UI 展示)

  4 大区:
    ① 资产总览 (多资产 BTC/BRC20/Runes/Ordinals/ORDX + L1/L2 双余额, 均为展示用占位数据)
    ② 4 功能演示 (Splicing-In/Out + 扫码 + 生成收款, 仅 UI 演示)
    ③ 网络透明度 (Validator Pool + 抽签演示)
    ④ 安全说明 (Watchtower + SCB + Unilateral Close + L1 Checkpoint, 仅展示)

  路由: /dex-l2

  风格约定:
    - CSS class 前缀: bl-
    - i18n key 驱动文案; 数据均为展示用占位
-->
<template>
  <div class="bl-page">
    <!-- 顶部 -->
    <header class="bl-top">
      <button class="bl-back" @click="goBack">‹</button>
      <h1 class="bl-title">DEMO ⚡</h1>
      <button class="bl-shield" @click="safetyDetailOpen = true" :title="t('dexL2.shield_title')">🛡</button>
    </header>

    <!-- ============== 区 1: 资产总览 ============== -->
    <section class="bl-section">
      <!-- Hero 总值卡 -->
      <div class="bl-hero">
        <div class="bl-hero-row">
          <span class="bl-hero-label">{{ t('dexL2.hero_label') }}</span>
          <span class="bl-hero-badge">{{ t('dexL2.hero_badge', { ratio: store.activeRatioText }) }}</span>
        </div>
        <div class="bl-hero-fiat">≈ ¥{{ formatFiat(store.totalFiatValue) }}</div>
        <div class="bl-hero-sub">
          <span class="bl-hero-pulse">🟢</span>
          <span>{{ t('dexL2.hero_validators') }}</span>
        </div>
      </div>

      <!-- w99 · 资产入口 (支付宝式 1 行 + › 点开详情 sub-sheet) -->
      <button type="button" class="bl-entry-row" @click="assetListOpen = true">
        <span class="bl-entry-icon">💼</span>
        <span class="bl-entry-main">
          <span class="bl-entry-title">{{ t('dexL2.entry_assets_title') }}</span>
          <span class="bl-entry-sub">{{ t('dexL2.entry_assets_sub', { n: store.assets.length }) }}</span>
        </span>
        <span class="bl-entry-chev">›</span>
      </button>
    </section>

    <!-- ============== 区 2: 4 核心动作 (w99 · 删节标题, 按钮自解释) ============== -->
    <section class="bl-section">
      <div class="bl-action-grid">
        <button class="bl-action splicing-in" @click="onSplicingIn">
          <div class="bl-action-icon">⬆</div>
          <div class="bl-action-label">{{ t('dexL2.action_splicing_in') }}</div>
          <div class="bl-action-sub">{{ t('dexL2.action_splicing_in_sub') }}</div>
        </button>
        <button class="bl-action splicing-out" @click="onSplicingOut">
          <div class="bl-action-icon">⬇</div>
          <div class="bl-action-label">{{ t('dexL2.action_splicing_out') }}</div>
          <div class="bl-action-sub">{{ t('dexL2.action_splicing_out_sub') }}</div>
        </button>
        <button class="bl-action pay" @click="onScanPay">
          <div class="bl-action-icon">📷</div>
          <div class="bl-action-label">{{ t('dexL2.action_pay') }}</div>
          <div class="bl-action-sub">{{ t('dexL2.action_pay_sub') }}</div>
        </button>
        <button class="bl-action receive" @click="onGenerateReceive">
          <div class="bl-action-icon">💰</div>
          <div class="bl-action-label">{{ t('dexL2.action_receive') }}</div>
          <div class="bl-action-sub">{{ t('dexL2.action_receive_sub') }}</div>
        </button>
      </div>

      <!-- w99 · 多资产 4 按钮删除 (跟扫码支付完全重复, 扫码进 PayConfirmSheet 可选任意资产) -->

      <!-- 商户入口 · w99 统一成 bl-entry-row 风格 -->
      <button type="button" class="bl-entry-row" @click="goto('/dex-l2/merchant')">
        <span class="bl-entry-icon">🏪</span>
        <span class="bl-entry-main">
          <span class="bl-entry-title">{{ t('dexL2.merchant_title') }}</span>
          <span class="bl-entry-sub">{{ t('dexL2.merchant_sub') }}</span>
        </span>
        <span class="bl-entry-chev">›</span>
      </button>



    </section>

    <!-- w99 · 网络透明度整个区压成 1 行入口 (原网络大卡 + MEV 卡移到 sub-sheet) -->
    <button type="button" class="bl-entry-row" @click="networkDetailOpen = true">
      <span class="bl-entry-icon">🌐</span>
      <span class="bl-entry-main">
        <span class="bl-entry-title">
          {{ t('dexL2.entry_network_title') }}
          <span class="bl-entry-dot bl-entry-dot-ok">🟢</span>
        </span>
        <span class="bl-entry-sub">
          {{ t('dexL2.entry_network_sub', { active: store.activeValidatorCount, total: store.totalValidatorCount, countdown: store.epochCountdownText }) }}
        </span>
      </span>
      <span class="bl-entry-chev">›</span>
    </button>

    <!-- w99 · 安全兜底 (4 行状态 + 紧急退出) 整个区压成 1 行入口 (点 › 开 sub-sheet) -->
    <button type="button" class="bl-entry-row" @click="safetyDetailOpen = true">
      <span class="bl-entry-icon">🛡</span>
      <span class="bl-entry-main">
        <span class="bl-entry-title">
          {{ t('dexL2.entry_safety_title') }}
          <span class="bl-entry-dot" :class="allSafetyOk ? 'bl-entry-dot-ok' : 'bl-entry-dot-warn'">{{ allSafetyOk ? '🟢' : '⚠️' }}</span>
        </span>
        <span class="bl-entry-sub">
          {{ t(allSafetyOk ? 'dexL2.entry_safety_sub_ok' : 'dexL2.entry_safety_sub_warn') }}
        </span>
      </span>
      <span class="bl-entry-chev">›</span>
    </button>

    <!-- 底部极简化 (品牌 + 1 个 Roadmap, 删 Validator Pool 入口冗余) -->
    <div class="bl-footer-hint">
      <span>{{ t('dexL2.footer_arch') }}</span>
      <span class="bl-divider">·</span>
      <a @click="goto('/about/roadmap')">{{ t('dexL2.footer_roadmap') }}</a>
    </div>

    <!-- w99 · 资产详情 sub-sheet (原多资产网格整体迁移) -->
    <transition name="bl-subsheet">
      <div v-if="assetListOpen" class="bl-subsheet-mask" @click.self="assetListOpen = false">
        <div class="bl-subsheet">
          <header class="bl-subsheet-head">
            <span class="bl-subsheet-title">{{ t('dexL2.subsheet_assets_title') }}</span>
            <button class="bl-subsheet-close" @click="assetListOpen = false" :aria-label="t('dexL2.subsheet_close')">×</button>
          </header>
          <!-- : 通道资产 Tabs (BRC20/ORDX/Runes Tab + L1/L2 链接) -->
          <ChannelAssetsTabs
            v-model="channelAssetTab"
            :assets="store.assets"
            @splicing_out="onChannelAssetSplicingOut"
            @unlock="onChannelAssetUnlock"
          />
          <!-- : 保留 BTC 卡作法币总览 (Tab 只显 BRC20/ORDX/Runes/Ordinals) -->
          <div
            v-if="btcOnlyAssets.length > 0"
            class="bl-asset-grid bl-asset-grid-in-sheet bl-asset-grid-btc-only"
          >
            <div
              v-for="asset in btcOnlyAssets"
              :key="asset.symbol + asset.type"
              class="bl-asset-card"
              :class="`bl-asset-${asset.type}`"
            >
              <div class="bl-asset-icon">{{ assetIcon(asset.type) }}</div>
              <div class="bl-asset-info">
                <div class="bl-asset-symbol">{{ displayTicker(asset.symbol) }}</div>
                <div class="bl-asset-amount">{{ asset.amountFormatted }}</div>
                <div v-if="asset.fiatValue > 0" class="bl-asset-fiat">¥{{ formatFiat(asset.fiatValue) }}</div>
                <div v-else class="bl-asset-fiat-none">—</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <!-- w99 · 网络详情 sub-sheet (原网络大卡 + MEV 卡整体迁移) -->
    <transition name="bl-subsheet">
      <div v-if="networkDetailOpen" class="bl-subsheet-mask" @click.self="networkDetailOpen = false">
        <div class="bl-subsheet">
          <header class="bl-subsheet-head">
            <span class="bl-subsheet-title">{{ t('dexL2.subsheet_network_title') }}</span>
            <button class="bl-subsheet-close" @click="networkDetailOpen = false" :aria-label="t('dexL2.subsheet_close')">×</button>
          </header>
          <div class="bl-network-card">
            <div class="bl-network-row">
              <div class="bl-network-stat">
                <div class="bl-network-stat-num">{{ store.activeValidatorCount }}</div>
                <div class="bl-network-stat-label">{{ t('dexL2.network_active') }}</div>
              </div>
              <div class="bl-network-stat">
                <div class="bl-network-stat-num">{{ store.totalValidatorCount - store.activeValidatorCount }}</div>
                <div class="bl-network-stat-label">{{ t('dexL2.network_verifier') }}</div>
              </div>
              <div class="bl-network-stat">
                <div class="bl-network-stat-num">{{ store.epochCountdownText }}</div>
                <div class="bl-network-stat-label">{{ t('dexL2.network_next_draw') }}</div>
              </div>
            </div>
            <div class="bl-network-progress">
              <div class="bl-network-progress-bar" :style="{ width: progressPct + '%' }"></div>
            </div>
            <div class="bl-network-phase">
              <span class="bl-phase-emoji">📈</span>
              <span class="bl-phase-text">{{ store.poolPhase }}</span>
            </div>
          </div>

          <div class="bl-mev-card">
            <div class="bl-mev-icon">🛡</div>
            <div class="bl-mev-text">
              <div class="bl-mev-title">{{ t('dexL2.mev_title') }}</div>
              <div class="bl-mev-sub">{{ t('dexL2.mev_sub') }}</div>
            </div>
          </div>

          <!-- Autopilot 状态卡 (自动开通道演示) -->
          <div class="bl-mev-card" v-if="autopilot">
            <div class="bl-mev-icon">🤖</div>
            <div class="bl-mev-text">
              <div class="bl-mev-title">
                自动通道编排
                <span :class="['bl-auto-dot', autopilot.active ? 'on' : 'off']">{{ autopilot.active ? '运行中' : '已停' }}</span>
              </div>
              <div class="bl-mev-sub">
                策略: 优先依附 + 介数中心性 ·
                目标 {{ autopilot.target_count }} 节点 ·
                单通道 {{ formatSat(autopilot.min_chan_size_sat) }} ~ {{ formatSat(autopilot.max_chan_size_sat) }} sat ·
                余额占用 {{ Math.round(autopilot.allocation_pct * 100) }}%
              </div>
              <div class="bl-mev-sub" v-if="autopilot.last_action_at">
                上次动作: {{ autoLastActionText }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <!-- w99 · 安全兜底详情 sub-sheet (原 4 行状态 + 紧急退出卡整体迁移) -->
    <transition name="bl-subsheet">
      <div v-if="safetyDetailOpen" class="bl-subsheet-mask" @click.self="safetyDetailOpen = false">
        <div class="bl-subsheet">
          <header class="bl-subsheet-head">
            <span class="bl-subsheet-title">{{ t('dexL2.subsheet_safety_title') }}</span>
            <button class="bl-subsheet-close" @click="safetyDetailOpen = false" :aria-label="t('dexL2.subsheet_close')">×</button>
          </header>
          <ul class="bl-safety-status">
            <li :class="{ ok: store.security.watchtowerCount > 0 }">
              <span class="bl-status-dot">{{ store.security.watchtowerCount > 0 ? '🟢' : '🔴' }}</span>
              <span class="bl-status-label">Watchtower</span>
              <span class="bl-status-value">{{ t('dexL2.status_watchtower_value', { n: store.security.watchtowerCount }) }}</span>
            </li>
            <li :class="{ ok: store.security.scbBackedUp }">
              <span class="bl-status-dot">{{ store.security.scbBackedUp ? '🟢' : '⚠️' }}</span>
              <span class="bl-status-label">{{ t('dexL2.status_scb_label') }}</span>
              <span v-if="store.security.scbBackedUp" class="bl-status-value">
                {{ t('dexL2.status_scb_value', { loc: scbLocationText }) }}
                <a class="bl-status-action small" @click.stop="onScbBackup">{{ t('dexL2.status_scb_rebackup') }}</a>
                <a class="bl-status-action small" @click.stop="onScbRestore">{{ t('dexL2.status_scb_restore') }}</a>
              </span>
              <span v-else class="bl-status-value">
                <a class="bl-status-action" @click.stop="onScbBackup">{{ t('dexL2.status_scb_backup_now') }}</a>
                <a class="bl-status-action small" @click.stop="onScbRestore">{{ t('dexL2.status_scb_restore_from') }}</a>
              </span>
            </li>
            <li :class="{ ok: store.security.unilateralCloseReady }">
              <span class="bl-status-dot">🟢</span>
              <span class="bl-status-label">Unilateral Close</span>
              <span class="bl-status-value">{{ t('dexL2.status_unilateral_value') }}</span>
            </li>
            <li class="ok">
              <span class="bl-status-dot">🟢</span>
              <span class="bl-status-label">{{ t('dexL2.status_l1_label') }}</span>
              <span class="bl-status-value">{{ lastCheckpointText }}</span>
            </li>
          </ul>

          <div class="bl-escape-card">
            <div class="bl-escape-icon">⚠️</div>
            <div class="bl-escape-text">
              <div class="bl-escape-title">{{ t('dexL2.escape_title') }}</div>
              <div class="bl-escape-sub">{{ t('dexL2.escape_sub') }}</div>
            </div>
            <button class="bl-escape-btn" @click="onUnilateralClose">{{ t('dexL2.escape_btn') }}</button>
          </div>
        </div>
      </div>
    </transition>

    <!-- 紧急退出确认 -->
    <transition name="bl-fade">
      <div v-if="showCloseConfirm" class="bl-modal-mask" @click.self="showCloseConfirm = false">
        <div class="bl-modal">
          <div class="bl-modal-title">{{ t('dexL2.modal_title') }}</div>
          <div class="bl-modal-body">
            <p>{{ t('dexL2.modal_p1') }}</p>
            <p>{{ t('dexL2.modal_p2') }}</p>
            <p>{{ t('dexL2.modal_p3') }}</p>
            <p>{{ t('dexL2.modal_p4') }}</p>
            <p v-if="wallet.account?.address" class="bl-modal-l1addr">{{ t('dexL2.modal_l1addr') }}
              <code>{{ shortL1Addr }}</code>
            </p>
            <p class="bl-modal-warn">{{ t('dexL2.modal_warn_prefix') }}<strong>{{ t('dexL2.modal_warn_strong') }}</strong>{{ t('dexL2.modal_warn_suffix') }}</p>
            <div class="bl-modal-confirm-input">
              <label>{{ t('dexL2.modal_input_label', { kw: 'CLOSE' }) }}</label>
              <input
                v-model="closeConfirmText"
                type="text"
                placeholder="CLOSE"
                :disabled="closing"
                autocomplete="off"
                spellcheck="false"
              />
            </div>
          </div>
          <div class="bl-modal-btns">
            <button class="bl-modal-cancel" :disabled="closing" @click="showCloseConfirm = false">{{ t('dexL2.modal_cancel') }}</button>
            <button
              class="bl-modal-confirm"
              :disabled="!closeConfirmValid || closing"
              @click="confirmUnilateralClose"
            >
              {{ closing ? t('dexL2.modal_processing') : t('dexL2.modal_confirm') }}
            </button>
          </div>
        </div>
      </div>
    </transition>

    <!-- Splicing-In / Out / SCB Backup sheets -->
    <SplicingInSheet v-model:open="showSplicingIn" @done="onSplicingDone" />
    <SplicingOutSheet v-model:open="showSplicingOut" @done="onSplicingDone" />
    <ScbBackupSheet v-model:open="showScbSheet" :mode="scbMode" @done="onScbDone" />
    <QRCodeSheet :open="showQr" :qr-payload="qrPayload" :amount-sat="qrAmount" :memo="qrMemo" :expires-at="qrExpires" @close="showQr = false" />
    <PayConfirmSheet
      v-model:open="showPayConfirm"
      :asset="payConfirmAsset"
      :invoice="payConfirmInvoice"
      @paid="onPayConfirmDone"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useChannelStore } from '../stores/useChannelStore'
import { useWalletStore } from '../stores/useWalletStore'
import { safeBack } from '../utils/navigation'
import { isAllSafetyOk } from '../utils/safetyStatus'
import { displayTicker } from '../utils/displayTicker'
import SplicingInSheet from '../components/SplicingInSheet.vue'
import SplicingOutSheet from '../components/SplicingOutSheet.vue'
import ScbBackupSheet from '../components/ScbBackupSheet.vue'
import QRCodeSheet from '../components/QRCodeSheet.vue'
import PayConfirmSheet from '../components/PayConfirmSheet.vue'
// : 通道资产 Tab 组件 (通道资产 Tab 组件, 自家化适配)
import ChannelAssetsTabs from '../components/ChannelAssetsTabs.vue'
import type { ChannelAsset } from '../stores/useChannelStore'
import { toast } from '../stores/useToastStore'
import { useT } from '@/i18n'
import { dexL2API, type DexL2AutopilotStatus } from '../api/dexL2'

const { t } = useT()

const router = useRouter()

const route = useRoute()
const store = useChannelStore()
const wallet = useWalletStore()

const showSafetyInfo = ref(false)
// w99 · 3 sub-sheet 状态 (支付宝级极简: 主屏只放 1 行入口, 详情全部折叠)
const assetListOpen = ref(false)       // 资产列表详情 (原多资产网格)
const networkDetailOpen = ref(false)   // 网络透明度详情 (原 Validator 大卡 + MEV)
/** Autopilot 状态 (GET /demo-api/autopilot/status), 打开 network 详情时拉一次. */
const autopilot = ref<DexL2AutopilotStatus | null>(null)
const autoLastActionText = computed(() => {
  const ts = autopilot.value?.last_action_at
  if (!ts) return ''
  const minsAgo = Math.max(0, Math.round((Date.now() / 1000 - ts) / 60))
  if (minsAgo < 1) return '刚刚'
  if (minsAgo < 60) return minsAgo + ' 分钟前'
  return Math.round(minsAgo / 60) + ' 小时前'
})
function formatSat(n: number): string {
  return n.toLocaleString('zh-CN')
}
async function loadAutopilot() {
  try {
    autopilot.value = await dexL2API.autopilot.status()
  } catch {
    autopilot.value = null
  }
}
const safetyDetailOpen = ref(false)    // 安全兜底详情 (原 4 行状态 + 紧急退出)
const showCloseConfirm = ref(false)
/** Unilateral close 中 (调 API + 待构造 commitment tx), 约接下 2-3s. 防重复点. */
const closing = ref(false)
/** 二次确认输入: 用户必须输 "CLOSE" 才能激活确认按钮. 防误点. */
const closeConfirmText = ref('')
const closeConfirmValid = computed(() => closeConfirmText.value.trim().toUpperCase() === 'CLOSE')
/** 用户 L1 地址截断展示 (bc1p...abcd). 给 modal 里用户看到钱回哪. */
const shortL1Addr = computed(() => {
  const a = wallet.account?.address ?? ''
  if (a.length < 18) return a
  return a.slice(0, 10) + '...' + a.slice(-8)
})
const showSplicingIn = ref(false)
const showSplicingOut = ref(false)
const showScbSheet = ref(false)
const scbMode = ref<'backup' | 'restore'>('backup')

// PayConfirmSheet — 统一支付入口 (主动发起 + 扫码 invoice 两用)
//   asset: 主动发起时默认选中资产
//   invoice: 扫码得到的完整 dex:l2:... URI, 有 → 锁金额/资产/商户
const showPayConfirm = ref(false)
const payConfirmAsset = ref<'sats' | 'brc20' | 'ordinals' | 'runes' | 'nft'>('sats')
const payConfirmInvoice = ref<string | undefined>(undefined)

// QRCodeSheet (生成收款码后展示)
const showQr = ref(false)
const qrPayload = ref('')
const qrAmount = ref(0)
const qrMemo = ref('')
const qrExpires = ref(0)

// epoch 进度条 (10 分钟 epoch 倒推已过百分比)
const progressPct = computed(() => {
  const total = 600
  const passed = total - store.epochCountdownSec
  return Math.max(0, Math.min(100, (passed / total) * 100))
})

const scbLocationText = computed(() => {
  const m: Record<string, string> = {
    local:  t('dexL2.scb_local'),
    icloud: 'iCloud ',
    gdrive: 'Google Drive ',
  }
  return m[store.security.scbBackupLocation ?? ''] ?? ''
})

// w99 · 安全兜底 4 项全绿判定 (driving 1 行入口的 🟢/⚠️ dot), 委托给 utils/safetyStatus
const allSafetyOk = computed(() => isAllSafetyOk({
  watchtowerCount: store.security.watchtowerCount,
  scbBackedUp: store.security.scbBackedUp,
  unilateralCloseReady: store.security.unilateralCloseReady,
}))

const lastCheckpointText = computed(() => {
  const ts = store.security.lastL1CheckpointAt
  if (!ts) return t('dexL2.checkpoint_waiting')
  const hoursAgo = Math.round((Date.now() - ts) / 3600 / 1000)
  return t('dexL2.checkpoint_text', { n: hoursAgo })
})

function assetIcon(type: string): string {
  const m: Record<string, string> = {
    btc: '₿',
    brc20: '🪙',
    runes: 'ᚱ',
    ordinals: '🖼',
    ordx: '✦',
  }
  return m[type] ?? '◆'
}

function formatFiat(n: number): string {
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 0 })
}

function goBack() {
  safeBack(router, 'dex-l2-hub')
}

function goto(to: string) {
  router.push(to)
}

// 4 核心动作
function onSplicingIn() {
  showSplicingIn.value = true
}
// : ChannelAssetsTabs 状态 + 适配器 (Tab 模型)
const channelAssetTab = ref<string>('BRC20')
// btcOnlyAssets: ChannelAssetsTabs 只显 BRC20/ORDX/Runes, BTC 留在原 grid 卡 (法币总览)
const btcOnlyAssets = computed(() => store.assets.filter((a: ChannelAsset) => a.type === 'btc'))
function onChannelAssetSplicingOut(_asset: ChannelAsset) {
  // 单资产 splicing-out 入口: 当前复用统一 SplicingOutSheet (后续 P79 可接细分参数)
  showSplicingOut.value = true
}
function onChannelAssetUnlock(asset: ChannelAsset) {
  // 单资产 unlock: mock 阶段 toast 提示, 接入后跳 P2P unlock 流
  toast.info(t('channelAssetsTabs.unlock') + ': ' + asset.symbol)
}

function onSplicingOut() {
  showSplicingOut.value = true
}
function onSplicingDone(payload: { txId: string; amountSat: number }) {
  // 接: WS topic 'channels.assets.<addr>' 后端未实现, 改用智能轮询 — splicing-in/out
  // 广播后, channel assets 5~30s 内会被后端反映. 本地 5s × 12 次 (60s) 短轮询拉取,
  // 资产 totalBalanceSat 任一变化立即停; 60s 内未变化也停 (避免长期空转).
  toast.success(t('dexL2.toast_splicing_done', { amount: (payload.amountSat / 100_000_000).toFixed(8) }))
  let prev = store.totalBalanceSat
  let attempts = 0
  const timer = window.setInterval(async () => {
    attempts++
    try { await store.loadAll() } catch { /* 网络抖动忽略 */ }
    if (store.totalBalanceSat !== prev || attempts >= 12) {
      clearInterval(timer)
      return
    }
    prev = store.totalBalanceSat
  }, 5_000)
}
function onScanPay() {
  // 复用现有 GlobalScanPage
  router.push('/scan?context=dex-l2-pay')
}
async function onGenerateReceive() {
  try {
    const r = await store.generateReceive()
    qrPayload.value = r.qrPayload
    qrAmount.value = 0 // any-amount 收款码; 后续可加金额输入框版本
    qrMemo.value = ''
    qrExpires.value = r.expiresAt
    showQr.value = true
  } catch (e: any) {
    toast.error(t('dexL2.toast_qr_failed', { msg: e?.message ?? e }))
  }
}

// ===== 多资产支付按钮 (): BRC-20 / Ordinals / Runes / NFT =====
//
// DEMO 通道层底层支持任意 dex 资产. 点击后弹出 PayConfirmSheet,
// 参考支付宝/微信支付 UX (大金额 + 资产选择 chip + 确认按钮) +
// 区块链特色 (DEMO 通道信息 + 网络费 + 9/12 Validator 联合托管).
function openPayConfirm(asset: 'sats' | 'brc20' | 'ordinals' | 'runes' | 'nft') {
  payConfirmAsset.value = asset
  payConfirmInvoice.value = undefined // 主动发起: 没 invoice, 金额等用户输
  showPayConfirm.value = true
}
function onPayBrc20()    { openPayConfirm('brc20') }
function onPayOrdinals() { openPayConfirm('ordinals') }
function onPayRunes()    { openPayConfirm('runes') }
function onPayNft()      { openPayConfirm('nft') }
function onPayConfirmDone(r: { paymentId: string; asset: string; amountSat: number }) {
  // mock 阶段: store.pay 已经拉过一次 channels (闪动余额), 这里不重复.
  // 接入阶段: WS 推送余额 · store.loadAll() 或重出 loadChannels.
  toast.success(t('dexL2.toast_pay_done', { id: r.paymentId.slice(0, 10) }) ?? `付款成功 · ${r.paymentId.slice(0, 10)}…`)
}

// sheet 关闭后清掉 url invoice query, 避免重新进页又触发
// (v-model:open=false 每次关闭都走这里)
watch(showPayConfirm, (v) => {
  if (!v && route.query.invoice) {
    router.replace({ path: route.path, query: {} })
    payConfirmInvoice.value = undefined
  }
})

// 监听 ?invoice=<encoded> query, 自动打开 PayConfirmSheet 以扫码模式:
//   商户/个人 QR 扫到 → GlobalScanPage 跳至 /dex-l2?invoice=<encoded>
//   → 此 watcher 打开 sheet 并透传 invoice
//   → sheet 解析 amt/assets/m 并锁金额/限定资产/显示商户 memo
watch(
  () => route.query.invoice,
  (q) => {
    if (typeof q === 'string' && q.length > 0) {
      payConfirmInvoice.value = decodeURIComponent(q)
      payConfirmAsset.value = 'sats' // 默认, 解析后 invoice.assets 会覆盖
      showPayConfirm.value = true
    }
  },
  { immediate: true },
)

function onScbBackup() {
  // 没备份过 → backup 模式; 已备份过 → 让用户选 backup (覆盖) 或 restore
  scbMode.value = 'backup'
  showScbSheet.value = true
}

function onScbRestore() {
  scbMode.value = 'restore'
  showScbSheet.value = true
}

function onScbDone(payload: { mode: 'backup' | 'restore'; ok: boolean }) {
  if (payload.ok) {
    store.loadAll()
    toast.success(
      payload.mode === 'backup'
        ? t('dexL2.toast_scb_backup_ok')
        : t('dexL2.toast_scb_restore_ok'),
    )
  }
}

function onUnilateralClose() {
  // 前置 guard: 没活跃通道 → 没什么可关. 避免开模态然后弹 400.
  if (store.channels.length === 0) {
    toast.info(t('dexL2.toast_close_no_channel'))
    return
  }
  closeConfirmText.value = '' // reset 前一次输入
  showCloseConfirm.value = true
}

async function confirmUnilateralClose() {
  if (!closeConfirmValid.value || closing.value) return
  const channelId = store.channels[0]?.address
  if (!channelId) {
    toast.error(t('dexL2.toast_close_no_target'))
    showCloseConfirm.value = false
    return
  }
  closing.value = true
  try {
    const r = await store.unilateralClose(channelId)
    showCloseConfirm.value = false
    const csvDate = new Date(r.csvUntil).toLocaleString()
    toast.snack(
      t('dexL2.toast_close_started', { date: csvDate }),
      {
        label: t('dexL2.toast_view_tx'),
        fn: () => {
          navigator.clipboard?.writeText(r.closingTxId)
          toast.info(t('dexL2.toast_close_txid_copied'))
        },
      },
      'warn',
      8000,
    )
  } catch (e: any) {
    toast.error(t('dexL2.toast_close_failed', { msg: e?.message ?? e }))
  } finally {
    closing.value = false
  }
}

// w99-polish · Android 物理返回键/iOS 手势后退先关 sub-sheet 而非退页 (跟支付宝原生一致)
// 实现思路同 PayConfirmSheet w94: sub-sheet 开时 pushState dummy, popstate 时关 sub-sheet, 关 sub-sheet 时 back 撤销 dummy
const anySubSheetOpen = computed(
  () => assetListOpen.value || networkDetailOpen.value || safetyDetailOpen.value,
)
let isFromPopstate = false
watch(anySubSheetOpen, (now, prev) => {
  if (isFromPopstate) {
    isFromPopstate = false
    return
  }
  if (now && !prev) {
    try { history.pushState({ blSubSheet: Date.now() }, '') } catch { /* SSR/iframe 容错 */ }
  } else if (!now && prev) {
    try { history.back() } catch { /* ignore */ }
  }
})
function handleHubPopstate() {
  if (!anySubSheetOpen.value) return
  isFromPopstate = true
  assetListOpen.value = false
  networkDetailOpen.value = false
  safetyDetailOpen.value = false
}

watch(networkDetailOpen, (open) => {
  if (open && !autopilot.value) {
    loadAutopilot()
  }
})

onMounted(() => {
  store.loadAll()
  window.addEventListener('popstate', handleHubPopstate)
})
onBeforeUnmount(() => {
  store.stopCountdown()
  window.removeEventListener('popstate', handleHubPopstate)
})
</script>

<style scoped>
.bl-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}

/* ===== 顶部 ===== */
.bl-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 16px;
}
.bl-back {
  background: none; border: none;
  font-size: 28px; color: var(--text); cursor: pointer;
  width: 32px; height: 32px;
}
.bl-title {
  flex: 1;
  font-size: 18px; font-weight: 700; margin: 0;
  letter-spacing: 0.3px;
}
.bl-shield {
  background: rgba(247, 147, 26, 0.12);
  border: 1px solid rgba(247, 147, 26, 0.3);
  color: #f7931a;
  font-size: 16px;
  width: 32px; height: 32px;
  border-radius: 8px; cursor: pointer;
}

/* ===== 通用 section ===== */
.bl-section { margin-bottom: 20px; }
.bl-section-title {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 13px; font-weight: 700;
  margin-bottom: 10px;
  color: var(--text);
}
.bl-section-sub {
  font-size: 11px; color: var(--sub); font-weight: 500;
}

/* ===== 区 1: Hero ===== */
.bl-hero {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.18), rgba(25, 195, 125, 0.05));
  border: 1px solid rgba(247, 147, 26, 0.25);
  border-radius: 16px;
  padding: 22px 18px 18px;
  margin-bottom: 10px;
  text-align: center; /* w99 · 支付宝式金额主视觉: 居中突出 */
}
.bl-hero-row {
  display: flex; justify-content: center; align-items: center; gap: 10px;
  margin-bottom: 6px;
}
.bl-hero-label {
  font-size: 11px; color: var(--sub);
  letter-spacing: 0.8px;
}
.bl-hero-badge {
  font-size: 10px; font-weight: 600;
  padding: 2px 7px;
  background: rgba(25, 195, 125, 0.2);
  color: #19C37D;
  border-radius: 6px;
}
.bl-hero-fiat {
  font-size: 30px;
  font-weight: 700;
  color: #f7931a;
  letter-spacing: 0.2px;
  line-height: 1.2;
  margin-bottom: 6px;
  font-feature-settings: 'tnum';
  font-variant-numeric: tabular-nums;
}
.bl-hero-sub {
  display: flex; justify-content: center; align-items: center; gap: 6px;
  font-size: 11px; color: var(--sub);
  line-height: 1.4;
}
.bl-hero-pulse { animation: bl-pulse 2s infinite; }
@keyframes bl-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

/* ===== 区 1: 安全说明面板 ===== */
.bl-safety-panel {
  background: rgba(25, 195, 125, 0.08);
  border: 1px solid rgba(25, 195, 125, 0.25);
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 12px;
}
.bl-safety-title {
  font-size: 13px; font-weight: 700;
  color: #19C37D;
  margin-bottom: 8px;
}
.bl-safety-list {
  list-style: none; padding: 0; margin: 0 0 10px;
}
.bl-safety-list li {
  font-size: 12px; line-height: 1.6;
  color: var(--sub);
}
.bl-safety-link {
  display: block; text-align: right;
  font-size: 12px; font-weight: 600;
  color: #f7931a; cursor: pointer;
}

/* ===== 区 1: 多资产网格 ===== */
.bl-asset-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 10px;
}
.bl-asset-card {
  display: flex; align-items: center; gap: 10px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 12px;
  padding: 12px;
}
.bl-asset-icon {
  font-size: 24px;
  width: 36px; height: 36px;
  display: flex; align-items: center; justify-content: center;
  background: rgba(255, 255, 255, 0.04);
  border-radius: 8px;
}
.bl-asset-btc .bl-asset-icon { color: #f7931a; }
.bl-asset-brc20 .bl-asset-icon { color: #19C37D; }
.bl-asset-runes .bl-asset-icon { color: #b39ddb; }
.bl-asset-ordinals .bl-asset-icon { color: #F7931A; }
.bl-asset-ordx .bl-asset-icon { color: #29b6f6; }
.bl-asset-info { flex: 1; min-width: 0; }
.bl-asset-symbol {
  font-size: 12px; font-weight: 700;
  margin-bottom: 2px;
}
.bl-asset-amount {
  font-size: 13px; font-weight: 600;
  color: var(--text);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.bl-asset-fiat {
  font-size: 11px; color: var(--sub);
  margin-top: 2px;
}
.bl-asset-fiat-none {
  font-size: 11px; color: var(--sub); opacity: 0.5;
}

/* ===== 区 2: 4 动作网格 ===== */
.bl-action-grid {
  display: grid; grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.bl-action {
  display: flex; flex-direction: column; align-items: center;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 12px;
  padding: 16px 8px;
  cursor: pointer;
  transition: transform 0.1s, border-color 0.1s;
  color: var(--text);
}
.bl-action:hover { transform: translateY(-2px); border-color: #f7931a; }
.bl-action:active { transform: translateY(0); }
.bl-action-icon {
  /* w99-polish · 品牌色圆圈 bg (跟 w97 PayConfirmSheet 资产 icon 视觉呼应) */
  font-size: 22px;
  width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  margin-bottom: 8px;
  transition: transform 0.15s;
}
.bl-action.splicing-in .bl-action-icon {
  background: rgba(25, 195, 125, 0.15);
  border: 1px solid rgba(25, 195, 125, 0.35);
  color: #19C37D;
}
.bl-action.splicing-out .bl-action-icon {
  background: rgba(255, 167, 38, 0.15);
  border: 1px solid rgba(255, 167, 38, 0.35);
  color: #F7931A;
}
.bl-action.pay .bl-action-icon {
  background: rgba(112, 122, 138, 0.15);
  border: 1px solid rgba(112, 122, 138, 0.35);
  color: #29b6f6;
}
.bl-action.receive .bl-action-icon {
  background: rgba(247, 147, 26, 0.15);
  border: 1px solid rgba(247, 147, 26, 0.35);
  color: #f7931a;
}
.bl-action:hover .bl-action-icon { transform: scale(1.08); }
.bl-action-label {
  font-size: 13px; font-weight: 700;
  margin-bottom: 2px;
}
.bl-action-sub {
  font-size: 10px; color: var(--sub);
}

/* ===== 多资产支付 () ===== */
.bl-multi-title {
  margin-top: 16px;
  margin-bottom: 8px;
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.bl-multi-title > span:first-child {
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
}
.bl-multi-sub {
  font-size: 11px;
  color: var(--sub);
}
.bl-multi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.bl-multi-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 10px;
  padding: 12px 4px;
  cursor: pointer;
  transition: transform 0.1s, border-color 0.1s;
  color: var(--text);
}
.bl-multi-btn:hover { transform: translateY(-1px); }
.bl-multi-btn:active { transform: translateY(0); }
.bl-multi-btn.brc20:hover { border-color: #f7931a; }
.bl-multi-btn.ordinals:hover { border-color: #9c27b0; }
.bl-multi-btn.runes:hover { border-color: #19C37D; }
.bl-multi-btn.nft:hover { border-color: #29b6f6; }
.bl-multi-icon {
  font-size: 22px;
  line-height: 1;
}
.bl-multi-btn.brc20 .bl-multi-icon { color: #f7931a; }
.bl-multi-btn.ordinals .bl-multi-icon { color: #9c27b0; }
.bl-multi-btn.runes .bl-multi-icon { color: #19C37D; }
.bl-multi-btn.nft .bl-multi-icon { color: #29b6f6; }
.bl-multi-label {
  font-size: 11px;
  font-weight: 700;
}

/* ===== 商户入口 ===== */
.bl-merchant-link {
  display: flex; align-items: center; gap: 12px;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.1), rgba(112, 122, 138, 0.05));
  border: 1px solid rgba(25, 195, 125, 0.25);
  border-radius: 12px;
  padding: 14px 16px;
  margin-top: 10px;
  cursor: pointer;
  text-decoration: none;
  color: var(--text);
}
.bl-merchant-link:hover { border-color: #19C37D; }

/* ============================================================
   w99 · 支付宝级 1 行入口 (Hub 主屏折叠详情, 点 › 开 sub-sheet)
   ============================================================ */
.bl-entry-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 14px 16px;
  margin-bottom: 10px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--line, rgba(255, 255, 255, 0.08));
  border-radius: 12px;
  cursor: pointer;
  text-align: left;
  font-family: inherit;
  color: inherit;
  transition: background 0.15s, border-color 0.15s;
}
.bl-entry-row:hover {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.18);
}
.bl-entry-icon {
  font-size: 22px;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(247, 147, 26, 0.1);
  border-radius: 50%;
}
.bl-entry-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.bl-entry-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text, #f5f5f5);
  display: flex;
  align-items: center;
  gap: 6px;
}
.bl-entry-dot {
  font-size: 10px;
  line-height: 1;
}
.bl-entry-dot-ok { filter: saturate(1.2); }
.bl-entry-dot-warn { filter: drop-shadow(0 0 4px rgba(244, 91, 115, 0.6)); }
.bl-entry-sub {
  font-size: 12px;
  color: var(--sub, rgba(255,255,255,0.55));
  line-height: 1.3;
}
.bl-entry-chev {
  flex-shrink: 0;
  font-size: 20px;
  font-weight: 300;
  color: rgba(255, 255, 255, 0.4);
}

/* ============================================================
   w99 · sub-sheet 底部弹起抽屉 (复用 PayConfirmSheet 模式)
   ============================================================ */
.bl-subsheet-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  z-index: 9999;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  backdrop-filter: blur(4px);
}
.bl-subsheet {
  width: 100%;
  max-width: 480px;
  max-height: 80vh;
  overflow-y: auto;
  background: var(--bg, #18191C);
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
  padding-bottom: env(safe-area-inset-bottom, 12px);
  box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.08);
}
.bl-subsheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line, rgba(255, 255, 255, 0.08));
  position: sticky;
  top: 0;
  background: var(--bg, #18191C);
  z-index: 1;
}
.bl-subsheet-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text, #f5f5f5);
}
.bl-subsheet-close {
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: var(--sub, rgba(255,255,255,0.55));
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  border-radius: 50%;
  transition: background 0.15s;
}
.bl-subsheet-close:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text, #f5f5f5);
}
/* sub-sheet 内资产网格调整 (单列显示, 适配抽屉宽度) */
.bl-asset-grid-in-sheet {
  padding: 14px 16px;
}
/* sub-sheet 内 safety / network 卡保留原内边距 */
.bl-subsheet .bl-safety-status,
.bl-subsheet .bl-network-card,
.bl-subsheet .bl-mev-card,
.bl-subsheet .bl-escape-card {
  margin: 14px 16px;
}

/* transition */
.bl-subsheet-enter-active,
.bl-subsheet-leave-active {
  transition: opacity 0.25s;
}
.bl-subsheet-enter-active .bl-subsheet,
.bl-subsheet-leave-active .bl-subsheet {
  transition: transform 0.3s cubic-bezier(0.33, 1, 0.68, 1);
}
.bl-subsheet-enter-from,
.bl-subsheet-leave-to { opacity: 0; }
.bl-subsheet-enter-from .bl-subsheet,
.bl-subsheet-leave-to .bl-subsheet {
  transform: translateY(100%);
}

@media (prefers-color-scheme: light) {
  .bl-entry-row {
    background: #F9FAFB;
    border-color: #EAECEF;
  }
  .bl-entry-row:hover { background: #F3F4F6; }
  .bl-entry-title { color: #1E2329; }
  .bl-entry-sub { color: #707A8A; }
  .bl-entry-chev { color: #707A8A; }
  .bl-subsheet { background: #FFFFFF; }
  .bl-subsheet-head { background: #FFFFFF; border-color: #EAECEF; }
  .bl-subsheet-title { color: #1E2329; }
  .bl-subsheet-close { color: #707A8A; }
  .bl-subsheet-close:hover { background: #F3F4F6; color: #1E2329; }
}
.bl-merchant-icon { font-size: 26px; }
.bl-merchant-text {
  flex: 1;
  display: flex; flex-direction: column;
  font-size: 11px; color: var(--sub);
  line-height: 1.4;
}
.bl-merchant-text strong {
  font-size: 13px; color: var(--text);
  margin-bottom: 2px;
}
.bl-merchant-arrow {
  font-size: 18px; color: var(--sub);
}

/* ===== 区 3: 网络状态卡 ===== */
.bl-network-card {
  background: linear-gradient(180deg, rgba(247, 147, 26, 0.08), var(--card));
  border: 1px solid rgba(247, 147, 26, 0.3);
  border-radius: 14px;
  padding: 16px;
  cursor: pointer;
  transition: border-color 0.1s;
}
.bl-network-card:hover { border-color: #f7931a; }
.bl-network-row {
  display: grid; grid-template-columns: 1fr 1fr 1fr;
  gap: 8px;
  margin-bottom: 12px;
}
.bl-network-stat {
  text-align: center;
  background: rgba(0, 0, 0, 0.15);
  border-radius: 8px;
  padding: 10px 4px;
}
.bl-network-stat-num {
  font-size: 22px; font-weight: 800;
  color: #f7931a;
  line-height: 1;
}
.bl-network-stat-label {
  font-size: 10px; color: var(--sub);
  margin-top: 4px;
}

.bl-network-progress {
  height: 4px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 2px;
  overflow: hidden;
  margin-bottom: 10px;
}
.bl-network-progress-bar {
  height: 100%;
  background: linear-gradient(90deg, #f7931a, #19C37D);
  transition: width 1s linear;
}

.bl-network-phase {
  display: flex; align-items: center; gap: 6px;
  font-size: 11px; color: var(--sub);
}
.bl-phase-text { font-weight: 600; color: var(--text); }
.bl-network-arrow {
  text-align: right;
  font-size: 11px; color: #f7931a;
  font-weight: 600;
  margin-top: 6px;
}

/* ===== 区 3: MEV 卡 ===== */
.bl-mev-card {
  display: flex; align-items: center; gap: 12px;
  background: rgba(112, 122, 138, 0.06);
  border: 1px solid rgba(112, 122, 138, 0.25);
  border-radius: 12px;
  padding: 12px 14px;
  margin-top: 10px;
}
.bl-mev-icon {
  font-size: 24px;
}
.bl-mev-text { flex: 1; }
.bl-mev-title {
  font-size: 12px; font-weight: 700;
  color: #29b6f6;
  margin-bottom: 2px;
}
.bl-mev-sub {
  font-size: 10px; color: var(--sub);
  line-height: 1.4;
}
.bl-mev-link {
  font-size: 11px; font-weight: 600;
  color: #29b6f6; cursor: pointer;
  white-space: nowrap;
}
/* P60: Autopilot 状态 dot — 绿色/灰色对比, 复用 mev-card 容器 */
.bl-auto-dot {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 8px;
  font-size: 10px; font-weight: 600;
  vertical-align: middle;
}
.bl-auto-dot.on { background: rgba(38, 192, 80, 0.18); color: #4caf50; }
.bl-auto-dot.off { background: rgba(180, 180, 180, 0.18); color: #999; }

/* ===== 区 4: 安全状态 ===== */
.bl-safety-status {
  list-style: none; padding: 0; margin: 0 0 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 12px;
  overflow: hidden;
}
.bl-safety-status li {
  display: grid; grid-template-columns: auto 1fr auto;
  align-items: center; gap: 10px;
  padding: 10px 14px;
  font-size: 12px;
  border-bottom: 1px solid var(--line);
}
.bl-safety-status li:last-child { border-bottom: none; }
.bl-status-dot { font-size: 14px; }
.bl-status-label { color: var(--text); font-weight: 600; }
.bl-status-value { color: var(--sub); font-size: 11px; }
.bl-status-action {
  color: #F7931A; font-weight: 600; font-size: 11px;
  cursor: pointer;
  display: inline-block;
  margin-left: 8px;
}
.bl-status-action.small {
  color: #29b6f6;
  font-size: 10px;
  font-weight: 500;
}
.bl-status-action:hover { text-decoration: underline; }

/* ===== 紧急退出卡 ===== */
.bl-escape-card {
  display: flex; align-items: center; gap: 12px;
  background: rgba(244, 91, 115, 0.06);
  border: 1px dashed rgba(244, 91, 115, 0.4);
  border-radius: 12px;
  padding: 14px;
}
.bl-escape-icon { font-size: 24px; }
.bl-escape-text { flex: 1; }
.bl-escape-title {
  font-size: 12px; font-weight: 700;
  color: #F45B73;
  margin-bottom: 2px;
}
.bl-escape-sub {
  font-size: 10px; color: var(--sub);
  line-height: 1.4;
}
.bl-escape-btn {
  background: rgba(244, 91, 115, 0.15);
  border: 1px solid rgba(244, 91, 115, 0.4);
  color: #F45B73;
  font-size: 11px; font-weight: 700;
  padding: 6px 12px;
  border-radius: 8px;
  cursor: pointer;
  white-space: nowrap;
}
.bl-escape-btn:hover { background: rgba(244, 91, 115, 0.25); }

/* ===== 底部说明 ===== */
.bl-footer-hint {
  display: flex; justify-content: center; align-items: center; gap: 6px;
  font-size: 11px; color: var(--sub);
  margin-top: 12px;
  flex-wrap: wrap;
}
.bl-footer-hint a {
  color: #f7931a; font-weight: 600; cursor: pointer;
}
.bl-divider { color: var(--line); }

/* ===== 紧急退出 modal ===== */
.bl-modal-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex; align-items: center; justify-content: center;
  z-index: 9999;
  padding: 20px;
}
.bl-modal {
  width: 100%; max-width: 360px;
  background: var(--card, #1c1c21);
  border: 1px solid rgba(244, 91, 115, 0.4);
  border-radius: 14px;
  padding: 20px;
}
.bl-modal-title {
  font-size: 16px; font-weight: 800;
  color: #F45B73;
  margin-bottom: 12px;
}
.bl-modal-body {
  font-size: 12px; line-height: 1.6;
  color: var(--text);
  margin-bottom: 16px;
}
.bl-modal-body p {
  margin: 0 0 6px;
}
.bl-modal-warn {
  margin-top: 8px !important;
  padding: 8px 10px;
  background: rgba(255, 167, 38, 0.1);
  border-left: 3px solid #F7931A;
  font-size: 11px;
  color: #F7931A;
}
.bl-modal-btns {
  display: grid; grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.bl-modal-cancel,
.bl-modal-confirm {
  padding: 10px;
  border: none;
  border-radius: 8px;
  font-size: 13px; font-weight: 700;
  cursor: pointer;
}
.bl-modal-cancel {
  background: var(--card-2, #2a2a31);
  color: var(--text);
}
.bl-modal-confirm {
  background: #F45B73; color: #fff;
}
.bl-modal-cancel:disabled,
.bl-modal-confirm:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.bl-modal-l1addr {
  margin-top: 10px !important;
  padding: 8px 10px;
  background: rgba(25, 195, 125, 0.08);
  border-radius: 8px;
  font-size: 11px;
  color: var(--text-secondary, #9a9aa0);
}
.bl-modal-l1addr code {
  color: #19C37D;
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-size: 11px;
  font-weight: 600;
  margin-left: 4px;
  word-break: break-all;
}
.bl-modal-confirm-input {
  margin-top: 12px;
  display: flex; flex-direction: column; gap: 6px;
}
.bl-modal-confirm-input label {
  font-size: 11px;
  color: var(--text-secondary, #9a9aa0);
}
.bl-modal-confirm-input label code {
  color: #F7931A;
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-weight: 700;
  background: rgba(255, 167, 38, 0.1);
  padding: 0 4px;
  border-radius: 3px;
}
.bl-modal-confirm-input input {
  padding: 8px 10px;
  border-radius: 6px;
  border: 1px solid rgba(244, 91, 115, 0.3);
  background: var(--bg, #0d0d0f);
  color: var(--text);
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-size: 13px;
  letter-spacing: 1px;
  outline: none;
  transition: border-color 0.15s ease;
}
.bl-modal-confirm-input input:focus {
  border-color: #F45B73;
}
.bl-modal-confirm-input input:disabled {
  opacity: 0.5;
}

/* ===== 过渡动画 ===== */
.bl-fade-enter-active,
.bl-fade-leave-active { transition: opacity 0.2s, transform 0.2s; }
.bl-fade-enter-from,
.bl-fade-leave-to { opacity: 0; transform: translateY(-4px); }
</style>
