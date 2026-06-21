<!--
  CollectionActivityFeed.vue — 集合实时活动流

  在集合详情页显示最近的 mint/list/sale/transfer 事件.
  通用 钱包集合 activity tab.

  数据源: services/magicEdenApi (经中性化, demo 版不连真实第三方 API, 返回空/假数据).
-->
<template>
  <div class="ca-feed">
    <div class="ca-header">
      <span class="ca-title">📡 实时活动</span>
      <div class="ca-filters">
        <span
          v-for="f in filters"
          :key="f.kind ?? 'all'"
          :class="{ active: activeKind === f.kind }"
          @click="setFilter(f.kind)"
        >
          {{ f.label }}
        </span>
      </div>
    </div>

    <!-- 加载中 -->
    <div v-if="loading && activities.length === 0" class="ca-loading">
      <div class="ca-spinner"></div>
      <div>加载中...</div>
    </div>

    <!-- 错误 -->
    <div v-else-if="errMsg && activities.length === 0" class="ca-error">
      ⚠ {{ errMsg }}
    </div>

    <!-- 空 -->
    <div v-else-if="activities.length === 0" class="ca-empty">
      暂无活动
    </div>

    <!-- 活动列表 -->
    <div v-else class="ca-list">
      <div
        v-for="(a, i) in activities"
        :key="a.id ?? i"
        class="ca-item"
        :class="`kind-${a.kind}`"
        @click="onClick(a)"
      >
        <div class="ca-icon">{{ kindIcon(a.kind) }}</div>
        <div class="ca-body">
          <div class="ca-line1">
            <span class="ca-kind">{{ kindLabel(a.kind) }}</span>
            <span v-if="a.tokenInscriptionNumber" class="ca-token">#{{ a.tokenInscriptionNumber }}</span>
          </div>
          <div class="ca-line2">
            <span v-if="a.salePrice || a.listedPrice" class="ca-price">
              {{ formatSats(a.salePrice ?? a.listedPrice ?? 0) }}
            </span>
            <span v-if="a.seller" class="ca-addr" :title="a.seller">
              卖 {{ shortAddr(a.seller) }}
            </span>
            <span v-if="a.buyer" class="ca-addr" :title="a.buyer">
              买 {{ shortAddr(a.buyer) }}
            </span>
          </div>
        </div>
        <div class="ca-time">{{ formatTimeAgo(a.createdAt) }}</div>
      </div>
    </div>

    <!-- 刷新提示 -->
    <div v-if="activities.length > 0" class="ca-footer">
      自动每 30 秒刷新 · 共 {{ activities.length }} 条
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { getCollectionActivities, type MeActivity, type ActivityKind } from '../services/magicEdenApi'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '../utils/explorerUrl'

const walletStore = useWalletStore()

const props = defineProps<{
  symbol: string
  /** 自动刷新间隔 (ms), 默认 30 秒, 0 = 不刷 */
  refreshInterval?: number
}>()

interface FilterOption {
  kind: ActivityKind | undefined
  label: string
}

const filters: FilterOption[] = [
  { kind: undefined,             label: '全部' },
  { kind: 'buying_broadcasted',  label: '🔥 成交' },
  { kind: 'list',                label: '🏷 上架' },
  { kind: 'mint',                label: '⚒️ 铸造' },
]

const activities = ref<MeActivity[]>([])
const loading = ref(false)
const errMsg = ref('')
const activeKind = ref<ActivityKind | undefined>(undefined)

let abortCtrl: AbortController | null = null
let timer: any = null

async function load() {
  if (!props.symbol) return
  abortCtrl?.abort()
  abortCtrl = new AbortController()
  loading.value = true
  errMsg.value = ''
  try {
    const list = await getCollectionActivities(props.symbol, {
      kind: activeKind.value,
      limit: 50,
      signal: abortCtrl.signal,
    })
    activities.value = list ?? []
  } catch (e: any) {
    if (e.name !== 'AbortError') {
      errMsg.value = e.message ?? '加载失败'
    }
  } finally {
    loading.value = false
  }
}

function setFilter(k: ActivityKind | undefined) {
  if (activeKind.value === k) return
  activeKind.value = k
  load()
}

function kindIcon(k: ActivityKind): string {
  return ({
    'buying_broadcasted': '🔥',
    'list':               '🏷',
    'delist':             '🚫',
    'mint':               '⚒️',
    'transfer':           '➡️',
    'offer_placed':       '💰',
    'offer_cancelled':    '✕',
  } as Record<string, string>)[k] ?? '📌'
}

function kindLabel(k: ActivityKind): string {
  return ({
    'buying_broadcasted': '成交',
    'list':               '上架',
    'delist':             '下架',
    'mint':               '铸造',
    'transfer':           '转账',
    'offer_placed':       '出价',
    'offer_cancelled':    '撤销出价',
  } as Record<string, string>)[k] ?? k
}

function formatSats(s: number): string {
  if (s >= 1e8) return (s / 1e8).toFixed(3) + ' BTC'
  if (s >= 1e6) return (s / 1e6).toFixed(2) + 'M'
  if (s >= 1e3) return (s / 1e3).toFixed(1) + 'k'
  return s.toLocaleString()
}

function shortAddr(a: string): string {
  if (!a) return ''
  return a.length <= 12 ? a : a.slice(0, 6) + '…' + a.slice(-4)
}

function formatTimeAgo(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso).getTime()
  const diff = (Date.now() - d) / 1000
  if (diff < 60) return `${Math.floor(diff)}s`
  if (diff < 3600) return `${Math.floor(diff / 60)}m`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`
  return `${Math.floor(diff / 86400)}d`
}

function onClick(a: MeActivity) {
  // 修复 (Bug 317): tokenId / txValue 严校验防 attacker 通过 ME backend 注入.
  if (a.tokenId) {
    // tokenId 应为 inscriptionId 格式: 64hex + 'i' + digits, 或 collection slug.
    if (typeof a.tokenId === 'string' && a.tokenId.length <= 200
        && /^[a-zA-Z0-9_-]+$|^[a-fA-F0-9]{64}i\d+$/.test(a.tokenId)) {
      window.location.href = `/inscription/single/${encodeURIComponent(a.tokenId)}`
    }
  } else if (a.txValue) {
    if (typeof a.txValue !== 'string' || !/^(0x)?[a-fA-F0-9]{64}$/.test(a.txValue)) return
    const url = txExplorerUrl(a.txValue, walletStore.network)
    if (!/^https:\/\//i.test(url)) return
    window.open(url, '_blank', 'noopener,noreferrer')
  }
}

watch(() => props.symbol, () => {
  activities.value = []
  load()
}, { immediate: false })

onMounted(() => {
  load()
  const interval = props.refreshInterval ?? 30_000
  if (interval > 0) {
    timer = setInterval(load, interval)
  }
})
onBeforeUnmount(() => {
  abortCtrl?.abort()
  if (timer) clearInterval(timer)
})
</script>

<style scoped>
.ca-feed {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px 14px;
}
.ca-header {
  display: flex; flex-direction: column; gap: 8px;
  margin-bottom: 10px;
  padding-bottom: 10px;
  border-bottom: 1px dashed var(--line);
}
.ca-title {
  font-size: 12px; font-weight: 700;
}
.ca-filters {
  display: flex; gap: 6px;
  overflow-x: auto;
}
.ca-filters span {
  flex-shrink: 0;
  font-size: 10px; font-weight: 600;
  padding: 4px 9px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 999px;
  color: var(--sub);
  cursor: pointer;
}
.ca-filters span.active {
  background: var(--orange, #f7931a);
  color: #fff;
  border-color: var(--orange);
}
.ca-loading,
.ca-error,
.ca-empty {
  text-align: center;
  padding: 30px 0;
  color: var(--sub);
  font-size: 11px;
}
.ca-spinner {
  width: 22px; height: 22px;
  border: 2px solid var(--line);
  border-top-color: var(--orange);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin: 0 auto 8px;
}
@keyframes spin { to { transform: rotate(360deg); } }
.ca-error { color: #F45B73; }

.ca-list {
  max-height: 320px;
  overflow-y: auto;
}
.ca-item {
  display: flex; align-items: center; gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  transition: background-color 0.1s;
}
.ca-item:last-child { border-bottom: none; }
.ca-item:hover { background: rgba(255, 255, 255, 0.02); }
.ca-icon {
  font-size: 16px;
  width: 26px; text-align: center;
  flex-shrink: 0;
}
.ca-body { flex: 1; min-width: 0; }
.ca-line1 {
  display: flex; align-items: center; gap: 6px;
  font-size: 11px;
}
.ca-kind {
  font-weight: 700;
}
.ca-item.kind-buying_broadcasted .ca-kind { color: #19c37d; }
.ca-item.kind-list .ca-kind { color: var(--orange, #f7931a); }
.ca-item.kind-mint .ca-kind { color: #F7931A; }
.ca-item.kind-delist .ca-kind { color: #F45B73; }
.ca-item.kind-offer_placed .ca-kind { color: #707A8A; }
.ca-token {
  font-family: 'SF Mono', monospace;
  font-size: 10px;
  color: var(--sub);
}
.ca-line2 {
  display: flex; align-items: center; gap: 8px;
  margin-top: 2px;
  font-size: 10px;
  color: var(--sub);
}
.ca-price {
  font-family: 'SF Mono', monospace;
  font-weight: 700;
  color: var(--text);
}
.ca-addr {
  font-family: monospace;
}
.ca-time {
  font-size: 10px;
  color: var(--muted, #5b6068);
  font-family: monospace;
  flex-shrink: 0;
}

.ca-footer {
  font-size: 10px;
  color: var(--muted, #5b6068);
  text-align: center;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--line);
}
</style>
