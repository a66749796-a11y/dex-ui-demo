<!--
  Src20TickerPage.vue — 单个 SRC-20 ticker 详情页 (Counterparty 上的 BRC-20 等价物)

  路由: /src20/:tick

  显示:
    - ticker 概况: 总供应量 / 已铸造 / 进度条 / 总铸造次数 / decimals / 单次上限 / deploy tx
    - 操作流: 最新 100 条 (DEPLOY / MINT / TRANSFER 历史)
    - 跳 stampchain.io 看完整数据 / mint 操作
-->
<template>
  <div class="st-page">
    <header class="st-top">
      <button class="st-back" @click="goBack">‹</button>
      <h1 class="st-title">SRC-20 · {{ tick.toUpperCase() }}</h1>
      <a v-if="stampchainUrl" :href="stampchainUrl" target="_blank" class="st-external" title="在 stampchain.io 打开">↗</a>
    </header>

    <!-- 加载中 (: Skeleton 骨架屏替代 spinner) -->
    <div v-if="loading && !detail" class="st-loading-sk">
      <div class="st-sk-card">
        <Skeleton width="60%" height="22px" />
        <Skeleton width="40%" height="12px" style="margin-top:8px" />
        <Skeleton width="100%" height="10px" rounded="6px" style="margin-top:16px" />
        <div class="st-sk-row" style="margin-top:14px">
          <Skeleton width="30%" height="14px" />
          <Skeleton width="30%" height="14px" />
        </div>
      </div>
      <div class="st-sk-card">
        <Skeleton variant="text" :rows="4" row-gap="12px" />
      </div>
    </div>

    <!-- 错误 (统一 ErrorBanner) -->
    <ErrorBanner
      v-else-if="errorMsg"
      severity="error"
      :title="t('common.load_failed')"
      :message="errorMsg"
      retry-label="重试"
      @retry="reload"
    />

    <template v-else-if="detail">
      <!-- ticker 概况卡 -->
      <div class="st-card st-card-primary">
        <div class="st-tick-head">
          <div class="st-tick-name">{{ tick.toUpperCase() }}</div>
          <div class="st-tick-protocol">SRC-20 · Counterparty</div>
        </div>
        <!-- 进度条 -->
        <div class="st-progress-row">
          <span class="st-progress-label">{{ t('order.mint_progress') }}</span>
          <span class="st-progress-pct">{{ progressPct.toFixed(2) }}%</span>
        </div>
        <div class="st-progress-bar">
          <div class="st-progress-fill" :style="{ width: progressPct + '%' }"></div>
        </div>
        <div class="st-progress-meta">
          <span class="mono">{{ formatBig(detail.mint_status.total_minted, detail.mint_status.decimals) }}</span>
          <span class="st-progress-of">/</span>
          <span class="mono">{{ formatBig(detail.mint_status.max_supply, detail.mint_status.decimals) }}</span>
        </div>
      </div>

      <!-- 部署信息 -->
      <div class="st-card">
        <div class="st-card-header">
          <span class="st-card-title">📦 部署信息</span>
        </div>
        <div class="st-row">
          <span class="st-label">总供应量</span>
          <span class="st-value mono">{{ formatBig(detail.mint_status.max_supply, detail.mint_status.decimals) }}</span>
        </div>
        <div class="st-row">
          <span class="st-label">{{ t('brc20.minted') }}</span>
          <span class="st-value mono">{{ formatBig(detail.mint_status.total_minted, detail.mint_status.decimals) }}</span>
        </div>
        <div class="st-row">
          <span class="st-label">铸造次数</span>
          <span class="st-value mono">{{ detail.mint_status.total_mints.toLocaleString() }}</span>
        </div>
        <div class="st-row">
          <span class="st-label">{{ t('order.mint_limit') }}</span>
          <span class="st-value mono">{{ formatBig(detail.mint_status.limit, detail.mint_status.decimals) }}</span>
        </div>
        <div class="st-row">
          <span class="st-label">小数位</span>
          <span class="st-value">{{ detail.mint_status.decimals }}</span>
        </div>
        <div class="st-row">
          <span class="st-label">deploy tx</span>
          <span class="st-value mono">{{ shortHash(detail.mint_status.tx_hash) }}</span>
          <button class="st-copy" @click="copy(detail.mint_status.tx_hash)">📋</button>
        </div>
      </div>

      <!-- 操作流 -->
      <div class="st-card">
        <div class="st-card-header">
          <span class="st-card-title">📊 最新操作 ({{ detail.data.length }})</span>
          <span class="st-card-sub mono">last block #{{ detail.last_block.toLocaleString() }}</span>
        </div>
        <div class="st-ops-list">
          <div v-for="op in detail.data" :key="op.tx_hash" class="st-op-card" :class="`op-${op.op.toLowerCase()}`">
            <div class="st-op-row1">
              <span class="st-op-tag" :style="{ color: opInfo(op.op).color }">
                {{ opInfo(op.op).icon }} {{ op.op }}
              </span>
              <span v-if="op.amt" class="st-op-amt">
                {{ formatBig(op.amt, op.deci ?? detail.mint_status.decimals) }}
              </span>
              <span class="st-op-time">{{ relTime(op.block_time) }}</span>
            </div>
            <div class="st-op-row2">
              <span class="st-op-from mono" :title="op.creator">{{ shortHash(op.creator) }}</span>
              <span v-if="op.destination" class="st-op-arrow">→</span>
              <span v-if="op.destination" class="st-op-to mono" :title="op.destination">
                {{ shortHash(op.destination) }}
              </span>
              <a
                :href="txExplorerUrl(op.tx_hash, 'livenet')"
                target="_blank"
                class="st-op-tx mono"
                @click.stop
              >{{ shortHash(op.tx_hash) }} ↗</a>
            </div>
          </div>
        </div>
      </div>

      <!-- 跨市场跳转 -->
      <div class="st-card">
        <div class="st-card-header">
          <span class="st-card-title">🔍 在外站市场看 {{ tick }}</span>
        </div>
        <a :href="`https://stampchain.io/src20/tick/${tick}`" target="_blank" class="st-mkt">
          <span>🎟 stampchain.io</span><small>官方</small><span>↗</span>
        </a>
        <a :href="`https://openstamp.io/src20/${tick}`" target="_blank" class="st-mkt">
          <span>🌐 OpenStamp</span><small>{{ t('nav.market') }}</small><span>↗</span>
        </a>
      </div>

      <!-- 操作按钮 -->
      <div class="st-actions">
        <button class="st-action-btn primary" @click="copy(tick)">📋 复制 ticker</button>
        <button class="st-action-btn" @click="reload">↻ 刷新</button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { txExplorerUrl } from '../utils/explorerUrl'
import { toast } from '../stores/useToastStore'
import ErrorBanner from '@/components/ErrorBanner.vue'
import Skeleton from '@/components/Skeleton.vue'
import {

  fetchSrc20Ticker,
  src20OpLabel,
  type Src20TickerDetail,
} from '../services/stampchainApi'
import { useT } from '@/i18n'

const { t } = useT()




const route = useRoute()
const router = useRouter()

const tick = computed(() => String(route.params.tick ?? '').toLowerCase())
const detail = ref<Src20TickerDetail | null>(null)
const loading = ref(false)
const errorMsg = ref('')
let abortCtrl: AbortController | null = null

const stampchainUrl = computed(() => tick.value
  ? `https://stampchain.io/src20/tick/${tick.value}`
  : ''
)
const progressPct = computed(() => {
  const p = parseFloat(detail.value?.mint_status.progress ?? '0')
  return Math.min(100, Math.max(0, isNaN(p) ? 0 : p))
})

function goBack() { safeBack(router) }

async function load() {
  if (!tick.value) {
    errorMsg.value = '缺少 ticker 参数'
    return
  }
  abortCtrl?.abort()
  abortCtrl = new AbortController()
  loading.value = true
  errorMsg.value = ''
  try {
    detail.value = await fetchSrc20Ticker(tick.value, { limit: 100, signal: abortCtrl.signal })
  } catch (e: any) {
    if (e.name !== 'AbortError') errorMsg.value = `加载失败: ${e.message ?? e}`
  } finally {
    loading.value = false
  }
}

function reload() { load() }

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success('已复制')
  } catch { /* ignore */ }
}

function opInfo(op: string) { return src20OpLabel(op) }

function shortHash(h: string): string {
  if (!h) return ''
  if (h.length <= 16) return h
  return h.slice(0, 8) + '…' + h.slice(-6)
}

function relTime(iso: string): string {
  const sec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (sec < 60) return `${sec}s`
  if (sec < 3600) return `${Math.floor(sec / 60)}m`
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`
  return `${Math.floor(sec / 86400)}d`
}

/** 格式化大数字 (字符串数 + 18 decimals) — 保留原可读性 */
function formatBig(s: string, deci = 18): string {
  if (!s) return '-'
  // 如果是整数字符串 (例如 '1000000000') 直接 toLocaleString
  // 如果带小数点 (例如 '100000.000000000000000000') 取整数部分
  const intPart = s.split('.')[0]
  const n = parseFloat(intPart)
  if (isNaN(n)) return s
  // 大于 1e6 用 K/M/B 缩写
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(2) + 'K'
  return n.toLocaleString()
}

onMounted(load)
onBeforeUnmount(() => abortCtrl?.abort())
</script>

<style scoped>
.st-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif;
  padding-top: env(safe-area-inset-top, 0px);
}

.st-top {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: var(--bg);
  border-bottom: 1px solid var(--line);
}
.st-back {
  background: transparent; border: none; color: var(--text);
  font-size: 28px; cursor: pointer; padding: 0 8px; font-family: inherit;
}
.st-title {
  font-size: 16px; font-weight: 700; margin: 0;
  font-family: 'SF Mono', monospace;
}
.st-external { font-size: 18px; text-decoration: none; color: #F7931A; }

.st-error {
  text-align: center; padding: 40px 20px; color: var(--sub);
}
/*  Skeleton loading 容器 */
.st-loading-sk {
  display: flex; flex-direction: column; gap: 12px;
  padding: 12px 14px;
}
.st-sk-card {
  background: var(--card, #fff);
  border-radius: 14px;
  padding: 16px 14px;
  border: 1px solid var(--line, #e6e8ee);
}
.st-sk-row { display: flex; justify-content: space-between; }
.st-error-icon { font-size: 40px; margin-bottom: 8px; }
.st-retry-btn {
  margin-top: 12px; padding: 8px 16px;
  background: rgba(255, 152, 0, 0.15); color: #F7931A;
  border: 1px solid rgba(255, 152, 0, 0.40);
  border-radius: 6px; cursor: pointer; font-family: inherit;
}

/* 卡片 */
.st-card {
  margin: 0 14px 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 14px;
}
.st-card-primary {
  border-color: rgba(255, 152, 0, 0.30);
  background: linear-gradient(135deg, rgba(255, 152, 0, 0.06), rgba(255, 152, 0, 0.01));
  margin-top: 12px;
}
.st-card-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 10px; padding-bottom: 8px;
  border-bottom: 1px solid var(--line);
}
.st-card-title { font-size: 13px; font-weight: 700; }
.st-card-sub { font-size: 9px; color: var(--sub); }

/* ticker 概况 */
.st-tick-head {
  display: flex; justify-content: space-between; align-items: baseline;
  margin-bottom: 10px;
}
.st-tick-name {
  font-size: 28px; font-weight: 800;
  font-family: 'SF Mono', monospace;
  color: #F7931A;
  letter-spacing: 1px;
}
.st-tick-protocol {
  font-size: 10px; color: var(--sub);
  background: rgba(255, 152, 0, 0.10);
  padding: 2px 8px; border-radius: 4px;
  letter-spacing: 0.5px;
}
.st-progress-row {
  display: flex; justify-content: space-between; align-items: center;
  margin: 8px 0 4px; font-size: 11px;
}
.st-progress-label { color: var(--sub); }
.st-progress-pct {
  font-size: 14px; font-weight: 700; color: #F7931A;
  font-family: 'SF Mono', monospace;
}
.st-progress-bar {
  width: 100%; height: 8px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 4px; overflow: hidden;
}
.st-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #F7931A, #F7931A);
  transition: width 0.3s;
}
.st-progress-meta {
  display: flex; align-items: center; gap: 6px;
  margin-top: 6px; font-size: 11px;
  color: var(--sub);
}
.st-progress-of { color: #555; }

/* 通用行 */
.st-row {
  display: flex; align-items: center; padding: 6px 0; font-size: 12px;
}
.st-label { flex-shrink: 0; width: 100px; color: var(--sub); }
.st-value { flex: 1; word-break: break-all; }
.mono { font-family: 'SF Mono', Menlo, monospace; }
.st-copy {
  background: transparent; border: none;
  color: var(--sub); font-size: 14px; cursor: pointer;
  padding: 0 4px; flex-shrink: 0; font-family: inherit;
}
.st-copy:hover { color: #F7931A; }

/* 操作流 */
.st-ops-list {
  display: flex; flex-direction: column; gap: 6px;
}
.st-op-card {
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.02);
  border-left: 3px solid #F7931A;
  border-radius: 6px;
}
.st-op-card.op-deploy { border-left-color: #9c27b0; }
.st-op-card.op-mint { border-left-color: #19C37D; }
.st-op-card.op-transfer { border-left-color: #F7931A; }

.st-op-row1 {
  display: flex; align-items: center; gap: 8px;
  margin-bottom: 4px;
}
.st-op-tag { font-size: 10px; font-weight: 800; letter-spacing: 0.3px; }
.st-op-amt {
  font-size: 12px; font-weight: 700; color: #F7931A;
  font-family: 'SF Mono', monospace;
}
.st-op-time {
  margin-left: auto; font-size: 10px; color: var(--sub);
  font-family: 'SF Mono', monospace;
}
.st-op-row2 {
  display: flex; align-items: center; gap: 6px;
  font-size: 9px; color: var(--sub);
  font-family: 'SF Mono', monospace;
}
.st-op-arrow { color: #555; }
.st-op-tx {
  margin-left: auto; color: var(--sub);
  text-decoration: none;
}
.st-op-tx:hover { color: #F7931A; }

/* 跨市场 */
.st-mkt {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 12px; margin-bottom: 6px;
  background: rgba(255, 152, 0, 0.05);
  border: 1px solid rgba(255, 152, 0, 0.20);
  border-radius: 8px;
  text-decoration: none; color: var(--text);
  font-size: 12px; font-weight: 700;
}
.st-mkt:hover {
  border-color: #F7931A;
  background: rgba(255, 152, 0, 0.10);
}
.st-mkt small {
  flex: 1; font-weight: 400; color: var(--sub); font-size: 10px;
}

/* 操作按钮 */
.st-actions {
  display: flex; gap: 8px;
  padding: 0 14px 24px;
}
.st-action-btn {
  flex: 1; padding: 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--card);
  color: var(--text);
  font-size: 12px; font-weight: 600;
  cursor: pointer; font-family: inherit;
}
.st-action-btn.primary {
  background: #F7931A; color: #000;
  border-color: #F7931A; font-weight: 700;
}
.st-action-btn.primary:hover { background: #F7931A; }
</style>
