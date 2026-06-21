<!--
  ActivityFeedPanel.vue — DEX K 线页「数据」Tab 专用: 实时活动流面板.

  数据源: api.brc20Activity(ticker, 50) (经 isBackendEnabled 开关; demo 版后端默认关闭 → 显空态).
  - 15 秒轮询.
  - 后端不可用: 显空态 + 错误提示.
  - 类型筛选 Tab: 全部 / Mint / Transfer / Sale (list/cancel 归入 Transfer 类).
  - 大额标红闪动: 单笔金额 > 0.1% maxSupply (props 传入).
  - 相对时间戳: "2 分钟前" / "1 小时前".
  - 点击事件行 → 区块浏览器 (demo 版指向占位域名).

  铭文详情页的活动流板块 (最近交易 / 转账 / 铸造).
-->
<template>
  <div class="af-panel">
    <div class="af-header">
      <span class="af-title">⚡ 最近活动</span>
      <span v-if="lastUpdate" class="af-update">⟳ {{ lastUpdateText }}</span>
    </div>

    <!-- 类型筛选 -->
    <div class="af-filter">
      <span
        v-for="f in filters"
        :key="f.id"
        :class="['af-tab', { active: activeFilter === f.id }]"
        @click="activeFilter = f.id"
      >
        {{ f.label }}
        <span v-if="f.count > 0" class="af-tab-count">{{ f.count }}</span>
      </span>
    </div>

    <!-- 状态 -->
    <div v-if="loading && !events.length" class="af-loading">
      <div class="af-spinner"></div>
      <span>加载链上活动…</span>
    </div>
    <div v-else-if="err" class="af-err">
      <span>⚠ {{ err }}</span>
      <button class="af-retry" @click="load">重试</button>
    </div>
    <div v-else-if="!filteredEvents.length" class="af-empty">暂无活动数据</div>

    <!-- 列表 -->
    <div v-else class="af-list">
      <div
        v-for="(e, i) in filteredEvents"
        :key="e.txid + '_' + i"
        :class="['af-row', e.type, { mega: isLargeAmount(e) }]"
        @click="openTx(e.txid)"
      >
        <div class="af-row-left">
          <span :class="['af-type-icon', e.type]">{{ typeIcon(e.type) }}</span>
          <div class="af-row-main">
            <div class="af-row-title">
              <span class="af-type-label">{{ typeLabel(e.type) }}</span>
              <span v-if="isLargeAmount(e)" class="af-mega-tag">⚠ 大额</span>
            </div>
            <div class="af-row-sub">
              <span v-if="e.from" class="af-addr">{{ shortAddr(e.from) }}</span>
              <span v-if="e.from && e.to" class="af-arrow">→</span>
              <span v-if="e.to" class="af-addr">{{ shortAddr(e.to) }}</span>
              <span v-if="!e.from && !e.to" class="af-no-addr">—</span>
            </div>
          </div>
        </div>
        <div class="af-row-right">
          <span class="af-amount">{{ formatAmount(e.amount) }}</span>
          <span v-if="e.total_sats" class="af-price">
            {{ formatSatsBtc(e.total_sats) }} BTC
          </span>
          <span class="af-time">{{ relTime(e.timestamp) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { api, isBackendEnabled, type BRC20ActivityEntry } from '../api/backend'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '../utils/explorerUrl'

const walletStore = useWalletStore()

const props = defineProps<{
  /** BRC-20 票据代号 */
  ticker: string
  /** 最大供应量 (string), 用于判大额. 缺省则不判 */
  maxSupply?: string
  /** 刷新间隔(毫秒), 默认 15s */
  refreshMs?: number
}>()

const events = ref<BRC20ActivityEntry[]>([])
const loading = ref(false)
const err = ref('')
const lastUpdate = ref(0)
const activeFilter = ref<'all' | 'mint' | 'transfer' | 'sale'>('all')
let pollTimer: ReturnType<typeof setInterval> | null = null

// === 筛选 ===
const filteredEvents = computed(() => {
  if (activeFilter.value === 'all') return events.value
  if (activeFilter.value === 'transfer') {
    // transfer/list/cancel 合并为 transfer 类
    return events.value.filter(e => e.type === 'transfer' || e.type === 'list' || e.type === 'cancel')
  }
  return events.value.filter(e => e.type === activeFilter.value)
})

const filters = computed(() => [
  { id: 'all' as const, label: '全部', count: events.value.length },
  { id: 'mint' as const, label: 'Mint', count: events.value.filter(e => e.type === 'mint').length },
  { id: 'transfer' as const, label: '转账', count: events.value.filter(e => e.type === 'transfer' || e.type === 'list' || e.type === 'cancel').length },
  { id: 'sale' as const, label: '成交', count: events.value.filter(e => e.type === 'sale').length },
])

// === 工具 ===
function typeIcon(t: string): string {
  switch (t) {
    case 'mint': return '🟡'
    case 'transfer': return '🔵'
    case 'sale': return '🟢'
    case 'list': return '📋'
    case 'cancel': return '❌'
    default: return '⚪'
  }
}
function typeLabel(t: string): string {
  switch (t) {
    case 'mint': return 'Mint'
    case 'transfer': return 'Transfer'
    case 'sale': return 'Sale'
    case 'list': return 'List'
    case 'cancel': return 'Cancel'
    default: return t
  }
}
// 修复 (Bug 314): 显示侧 sanitize, 防 backend 被妥协返回恶意字段污染 UI.
const HIDDEN_UNICODE_RE = /[\u202A-\u202E\u2066-\u2069\u200B-\u200F\u061C\u00AD\u0000-\u001F\u007F]/g
function safeAddr(s: any): string {
  if (typeof s !== 'string') return ''
  // 地址只可能是 alphanumeric + bech32 char + 0x.
  return s.replace(HIDDEN_UNICODE_RE, '').slice(0, 100)
}
function shortAddr(a: string): string {
  const clean = safeAddr(a)
  if (!clean) return '—'
  return clean.length > 12 ? `${clean.slice(0, 5)}...${clean.slice(-4)}` : clean
}
function formatAmount(a: string): string {
  if (typeof a !== 'string') return '?'
  const n = parseFloat(a)
  // 修复 (Bug 314): 校验 amount 范围, 防 backend 注入超大数让 UI 显示 1e300 类天文数字.
  if (!isFinite(n) || n < 0 || n > 1e21) return '?'
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(2) + 'K'
  return n.toLocaleString()
}
function formatSatsBtc(sats: number): string {
  if (typeof sats !== 'number' || !isFinite(sats) || sats < 0) return '?'
  return (sats / 1e8).toFixed(6)
}
function relTime(ts: number): string {
  const now = Math.floor(Date.now() / 1000)
  const diff = now - ts
  if (diff < 60) return `${diff}s 前`
  if (diff < 3600) return `${Math.floor(diff / 60)}分前`
  if (diff < 86400) return `${Math.floor(diff / 3600)}时前`
  return `${Math.floor(diff / 86400)}天前`
}
function isLargeAmount(e: BRC20ActivityEntry): boolean {
  if (!props.maxSupply) return false
  const amount = parseFloat(e.amount)
  const max = parseFloat(props.maxSupply)
  if (!isFinite(amount) || !isFinite(max) || max <= 0) return false
  return amount / max > 0.001 // 超过总量 0.1% 即大额
}
function openTx(txid: string): void {
  // 修复 (Bug 314-315): txid 严校验 + window.open 加 noopener,noreferrer
  //   防 backend 注入恶意 txid + 防新 tab access window.opener 攻击当前 page.
  if (typeof txid !== 'string' || !/^(0x)?[a-fA-F0-9]{64}$/.test(txid)) return
  // [SAFETY-SCRUBBED] 按 network 取区块浏览器 URL (demo 版 txExplorerUrl 指向占位域名).
  const url = txExplorerUrl(txid, walletStore.network)
  // 协议白名单确认.
  if (!/^https:\/\//i.test(url)) return
  window.open(url, '_blank', 'noopener,noreferrer')
}

const lastUpdateText = computed(() => {
  if (!lastUpdate.value) return ''
  const sec = Math.floor((Date.now() - lastUpdate.value) / 1000)
  if (sec < 5) return '刚刚'
  if (sec < 60) return `${sec}s 前`
  const m = Math.floor(sec / 60)
  return `${m}m 前`
})

// === 加载 ===
async function load(): Promise<void> {
  if (!isBackendEnabled()) {
    // 后端不可用 → 显空 + 错误提示, 不生成假活动数据 (假 txid/地址会让用户误以为真链上动作)
    events.value = []
    lastUpdate.value = Date.now()
    err.value = '后端未启用'
    return
  }
  if (!props.ticker) {
    err.value = '缺少 ticker'
    return
  }
  loading.value = true
  try {
    const r = await api.brc20Activity(props.ticker, 50)
    events.value = r.items || []
    lastUpdate.value = Date.now()
    err.value = ''
  } catch (e: any) {
    const msg = e?.message || String(e)
    err.value = `加载失败: ${msg}`
    console.warn('[ActivityFeedPanel] load fail:', e)
  } finally {
    loading.value = false
  }
}

// === 生命周期 ===
onMounted(() => {
  load()
  const interval = props.refreshMs ?? 15_000
  pollTimer = setInterval(load, interval)
})

onUnmounted(() => {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
})

watch(() => props.ticker, () => load())
</script>

<style scoped>
.af-panel {
  background: rgba(255, 255, 255, 0.02);
  border: 0.5px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  padding: 10px 12px;
  color: rgba(255, 255, 255, 0.85);
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", Arial, sans-serif;
}

.af-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.af-title {
  font-size: 13px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.95);
}

.af-update {
  font-size: 9px;
  color: rgba(255, 255, 255, 0.35);
  font-family: 'SF Mono', 'Menlo', monospace;
}

.af-filter {
  display: flex;
  gap: 4px;
  margin-bottom: 8px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.af-filter::-webkit-scrollbar {
  display: none;
}

.af-tab {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.4);
  padding: 4px 10px;
  border-radius: 4px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s;
  -webkit-tap-highlight-color: transparent;
}

.af-tab.active {
  color: #F7931A;
  background: rgba(247, 147, 26, 0.1);
  font-weight: 700;
}

.af-tab-count {
  font-size: 9px;
  padding: 0 4px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  color: rgba(255, 255, 255, 0.6);
}

.af-tab.active .af-tab-count {
  background: rgba(247, 147, 26, 0.2);
  color: rgba(247, 147, 26, 0.95);
}

.af-loading,
.af-err,
.af-empty {
  padding: 30px 0;
  text-align: center;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.4);
}

.af-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.af-spinner {
  width: 22px;
  height: 22px;
  border: 2px solid rgba(255, 255, 255, 0.12);
  border-top-color: rgba(247, 147, 26, 0.9);
  border-radius: 50%;
  animation: afspin 800ms linear infinite;
}

@keyframes afspin {
  to { transform: rotate(360deg); }
}

.af-err {
  color: rgba(244, 91, 115, 0.85);
}

.af-retry {
  margin-top: 6px;
  padding: 4px 10px;
  border: 0.5px solid rgba(247, 147, 26, 0.5);
  background: rgba(247, 147, 26, 0.08);
  color: rgba(247, 147, 26, 0.95);
  border-radius: 4px;
  font-size: 11px;
  cursor: pointer;
}

.af-list {
  max-height: 380px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.af-list::-webkit-scrollbar {
  width: 3px;
}

.af-list::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.15);
  border-radius: 1.5px;
}

.af-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 4px;
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.04);
  cursor: pointer;
  transition: background 0.15s;
}

.af-row:hover {
  background: rgba(255, 255, 255, 0.03);
}

.af-row.mega {
  background: rgba(244, 91, 115, 0.05);
  animation: afMegaPulse 3s ease-in-out infinite;
}

@keyframes afMegaPulse {
  0%, 100% { background: rgba(244, 91, 115, 0.05); }
  50% { background: rgba(244, 91, 115, 0.12); }
}

.af-row-left {
  display: flex;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.af-type-icon {
  font-size: 12px;
  line-height: 1;
  padding-top: 2px;
  flex-shrink: 0;
}

.af-row-main {
  flex: 1;
  min-width: 0;
}

.af-row-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 2px;
}

.af-type-label {
  font-size: 11px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.9);
}

.af-row.mint .af-type-label { color: #F7931A; }
.af-row.transfer .af-type-label { color: #6ea8ff; }
.af-row.sale .af-type-label { color: #19C37D; }
.af-row.list .af-type-label { color: rgba(255, 255, 255, 0.7); }
.af-row.cancel .af-type-label { color: rgba(255, 255, 255, 0.5); }

.af-mega-tag {
  font-size: 9px;
  padding: 1px 4px;
  background: rgba(244, 91, 115, 0.15);
  color: rgba(244, 91, 115, 0.95);
  border-radius: 2px;
  font-weight: 700;
  line-height: 1.2;
}

.af-row-sub {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-family: 'SF Mono', 'Menlo', monospace;
  color: rgba(255, 255, 255, 0.45);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.af-addr {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.af-arrow {
  color: rgba(255, 255, 255, 0.35);
}

.af-no-addr {
  color: rgba(255, 255, 255, 0.3);
}

.af-row-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  flex-shrink: 0;
  font-family: 'SF Mono', 'Menlo', monospace;
}

.af-amount {
  font-size: 11px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.9);
}

.af-price {
  font-size: 9px;
  color: rgba(25, 195, 125, 0.85);
}

.af-time {
  font-size: 9px;
  color: rgba(255, 255, 255, 0.35);
}
</style>
