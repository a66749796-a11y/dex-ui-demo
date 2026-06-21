<!--
  HoldersTop100Panel.vue — DEX K 线页「数据」Tab 专用: Top 100 持有人实时面板.

  数据源: api.brc20Holders(ticker, 100) (经 isBackendEnabled 开关).
  - 30 秒轮询 (onMounted setInterval, onUnmounted clear).
  - 后端不可用 (isBackendEnabled === false): 降级到 100 条 mock 数据, 保视觉一致.
  - 集中度 HHI: Top 10 / 50 / 100 累计占比, 衡量筹码集中程度.
  - 巨鲸标记 🐋: 单地址持仓 > 1% 供应量.
  - 大额预警闪红: > 5% 供应量, 头部显示红色角标.
  - 点击地址 → 跳区块浏览器 (demo 版指向占位域名).

  通用 铭文详情页的持有人板块 (Top 100 实时列表).
  边界: DEX K 线页专用, 与钱包端无交叠 (见  ).
-->
<template>
  <div class="h100-panel">
    <!-- 头部: 标题 + 总数 + 集中度 -->
    <div class="h100-header">
      <div class="h100-title-row">
        <span class="h100-title">👥 持有人 Top 100</span>
        <span v-if="hasWhaleAlert" class="h100-alert">⚠ 巨鲸警戒</span>
      </div>
      <div class="h100-meta-row" v-if="!loading && !err && holders.length">
        <span class="h100-meta-item">总数 <b>{{ totalHolders.toLocaleString() }}</b></span>
        <span class="h100-meta-item">Top10 <b>{{ top10Pct.toFixed(1) }}%</b></span>
        <span class="h100-meta-item">Top50 <b>{{ top50Pct.toFixed(1) }}%</b></span>
        <span class="h100-meta-item">Top100 <b>{{ top100Pct.toFixed(1) }}%</b></span>
      </div>
    </div>

    <!-- 状态: 加载 / 错误 / 空 -->
    <div v-if="loading && !holders.length" class="h100-loading">
      <div class="h100-spinner"></div>
      <span>加载链上持有人数据…</span>
    </div>
    <div v-else-if="err" class="h100-err">
      <span>⚠ {{ err }}</span>
      <button class="h100-retry" @click="load">重试</button>
    </div>
    <div v-else-if="!holders.length" class="h100-empty">暂无持有人数据</div>

    <!-- 列表 -->
    <div v-else class="h100-list">
      <div
        v-for="h in holders"
        :key="h.address"
        :class="['h100-row', { whale: h.pct > 1, mega: h.pct > 5 }]"
        @click="openExplorer(h.address)"
      >
        <span class="h100-rank">#{{ h.rank }}</span>
        <span class="h100-addr">{{ shortAddr(h.address) }}</span>
        <span v-if="h.pct > 5" class="h100-whale mega-whale">🐋</span>
        <span v-else-if="h.pct > 1" class="h100-whale">🐋</span>
        <span class="h100-amount">{{ formatAmount(h.amount) }}</span>
        <span :class="['h100-pct', h.pct > 5 ? 'red' : h.pct > 1 ? 'amber' : '']">{{ h.pct.toFixed(2) }}%</span>
      </div>
    </div>

    <!-- 更新时间戳 -->
    <div class="h100-footer" v-if="lastUpdate">
      <span class="h100-update">⟳ {{ lastUpdateText }}</span>
      <span class="h100-source">数据源: 演示</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { api, isBackendEnabled, type BRC20HolderEntry } from '../api/backend'
import { useWalletStore } from '../stores/useWalletStore'
import { addressExplorerUrl } from '../utils/explorerUrl'

const walletStore = useWalletStore()

const props = defineProps<{
  /** BRC-20 票据代号, 如 'ORDI' / 'SATS' */
  ticker: string
  /** 刷新间隔(毫秒), 默认 30s */
  refreshMs?: number
}>()

const holders = ref<BRC20HolderEntry[]>([])
const totalHolders = ref(0)
const loading = ref(false)
const err = ref('')
const lastUpdate = ref(0)
let pollTimer: ReturnType<typeof setInterval> | null = null

// === 集中度指标 ===
const top10Pct = computed(() =>
  holders.value.slice(0, 10).reduce((s, h) => s + h.pct, 0)
)
const top50Pct = computed(() =>
  holders.value.slice(0, 50).reduce((s, h) => s + h.pct, 0)
)
const top100Pct = computed(() =>
  holders.value.slice(0, 100).reduce((s, h) => s + h.pct, 0)
)
const hasWhaleAlert = computed(() => holders.value.some(h => h.pct > 5))

// 修复 (Bug 316): 显示 + 跳转侧 sanitize, 防 backend 妥协后注入恶意字段.
const HIDDEN_UNICODE_RE = /[\u202A-\u202E\u2066-\u2069\u200B-\u200F\u061C\u00AD\u0000-\u001F\u007F]/g
// === 工具 ===
function shortAddr(a: string): string {
  if (typeof a !== 'string' || !a) return '—'
  const clean = a.replace(HIDDEN_UNICODE_RE, '').slice(0, 100)
  return clean.length > 16 ? `${clean.slice(0, 6)}...${clean.slice(-4)}` : clean
}
function formatAmount(a: string): string {
  if (typeof a !== 'string') return '?'
  const n = parseFloat(a)
  // 修复 (Bug 316): 防 backend 注入超大数让 UI 显示天文数字.
  if (!isFinite(n) || n < 0 || n > 1e21) return '?'
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(2) + 'K'
  return n.toLocaleString()
}
function openExplorer(a: string): void {
  // 修复 (Bug 316): 地址校验 + window.open 加 noopener,noreferrer.
  if (typeof a !== 'string' || a.length === 0 || a.length > 100) return
  // 仅 alphanumeric (BTC bech32 / EVM) 才跳, 防 attacker 注入 path traversal.
  if (!/^[a-zA-Z0-9]+$/.test(a)) return
  const url = addressExplorerUrl(a, walletStore.network)
  if (!/^https:\/\//i.test(url)) return
  window.open(url, '_blank', 'noopener,noreferrer')
}

const lastUpdateText = computed(() => {
  if (!lastUpdate.value) return ''
  const sec = Math.floor((Date.now() - lastUpdate.value) / 1000)
  if (sec < 5) return '刚刚更新'
  if (sec < 60) return `${sec}s 前`
  const m = Math.floor(sec / 60)
  return `${m}m 前`
})

// === 加载 ===
async function load(): Promise<void> {
  // 后端不可用 → 显空 + 错误提示, 不生成假持有人 (假地址/数量会让用户误以为真链上分布)
  if (!isBackendEnabled()) {
    holders.value = []
    totalHolders.value = 0
    lastUpdate.value = Date.now()
    err.value = '后端未启用'
    return
  }
  // 后端启用: 真实拉取
  if (!props.ticker) {
    err.value = '缺少 ticker'
    return
  }
  loading.value = true
  try {
    const r = await api.brc20Holders(props.ticker, 100)
    holders.value = r.items || []
    totalHolders.value = r.total_holders || 0
    lastUpdate.value = Date.now()
    err.value = ''
  } catch (e: any) {
    const msg = e?.message || String(e)
    err.value = `加载失败: ${msg}`
    console.warn('[HoldersTop100Panel] load fail:', e)
  } finally {
    loading.value = false
  }
}

// === 生命周期 ===
onMounted(() => {
  load()
  const interval = props.refreshMs ?? 30_000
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
.h100-panel {
  background: rgba(255, 255, 255, 0.02);
  border: 0.5px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  padding: 10px 12px;
  color: rgba(255, 255, 255, 0.85);
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", Arial, sans-serif;
}

.h100-header {
  margin-bottom: 10px;
}

.h100-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.h100-title {
  font-size: 13px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.95);
}

.h100-alert {
  font-size: 10px;
  padding: 2px 6px;
  background: rgba(244, 91, 115, 0.15);
  color: rgba(244, 91, 115, 0.95);
  border-radius: 3px;
  font-weight: 600;
  animation: pulseAlert 1.8s ease-in-out infinite;
}

@keyframes pulseAlert {
  0%, 100% { opacity: 0.7; }
  50% { opacity: 1; }
}

.h100-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 10px;
  color: rgba(255, 255, 255, 0.45);
}

.h100-meta-item b {
  color: rgba(247, 147, 26, 0.95);
  font-family: 'SF Mono', 'Menlo', monospace;
  font-weight: 700;
  margin-left: 2px;
}

.h100-loading,
.h100-err,
.h100-empty {
  padding: 30px 0;
  text-align: center;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.4);
}

.h100-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.h100-spinner {
  width: 22px;
  height: 22px;
  border: 2px solid rgba(255, 255, 255, 0.12);
  border-top-color: rgba(247, 147, 26, 0.9);
  border-radius: 50%;
  animation: spin 800ms linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.h100-err {
  color: rgba(244, 91, 115, 0.85);
}

.h100-retry {
  margin-top: 6px;
  padding: 4px 10px;
  border: 0.5px solid rgba(247, 147, 26, 0.5);
  background: rgba(247, 147, 26, 0.08);
  color: rgba(247, 147, 26, 0.95);
  border-radius: 4px;
  font-size: 11px;
  cursor: pointer;
}

.h100-list {
  max-height: 420px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.h100-list::-webkit-scrollbar {
  width: 3px;
}

.h100-list::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.15);
  border-radius: 1.5px;
}

.h100-row {
  display: grid;
  grid-template-columns: 34px 1fr auto 70px 56px;
  align-items: center;
  gap: 6px;
  padding: 6px 4px;
  border-bottom: 0.5px solid rgba(255, 255, 255, 0.04);
  font-size: 11px;
  font-family: 'SF Mono', 'Menlo', monospace;
  cursor: pointer;
  transition: background 0.15s;
}

.h100-row:hover {
  background: rgba(255, 255, 255, 0.03);
}

.h100-row:active {
  background: rgba(247, 147, 26, 0.05);
}

.h100-row.whale {
  background: rgba(247, 147, 26, 0.03);
}

.h100-row.mega {
  background: rgba(244, 91, 115, 0.06);
  animation: megaPulse 2.5s ease-in-out infinite;
}

@keyframes megaPulse {
  0%, 100% { background: rgba(244, 91, 115, 0.06); }
  50% { background: rgba(244, 91, 115, 0.14); }
}

.h100-rank {
  color: rgba(255, 255, 255, 0.35);
  font-weight: 600;
  font-size: 10px;
}

.h100-row.whale .h100-rank {
  color: rgba(247, 147, 26, 0.75);
}

.h100-row.mega .h100-rank {
  color: rgba(244, 91, 115, 0.9);
}

.h100-addr {
  color: rgba(255, 255, 255, 0.7);
  font-size: 10px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.h100-whale {
  font-size: 11px;
  line-height: 1;
}

.h100-whale.mega-whale {
  filter: drop-shadow(0 0 3px rgba(244, 91, 115, 0.5));
}

.h100-amount {
  text-align: right;
  color: rgba(255, 255, 255, 0.85);
  font-weight: 600;
  font-size: 11px;
}

.h100-pct {
  text-align: right;
  color: rgba(255, 255, 255, 0.5);
  font-size: 10px;
  font-weight: 600;
}

.h100-pct.amber {
  color: rgba(247, 147, 26, 0.95);
}

.h100-pct.red {
  color: rgba(244, 91, 115, 0.95);
  font-weight: 700;
}

.h100-footer {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
  padding-top: 6px;
  border-top: 0.5px solid rgba(255, 255, 255, 0.04);
  font-size: 9px;
  color: rgba(255, 255, 255, 0.3);
}

.h100-update {
  font-family: 'SF Mono', 'Menlo', monospace;
}
</style>
