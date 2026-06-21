<template>
  <div class="scope-history">
    <PullToRefresh :on-refresh="onPullRefresh">
    <div class="phone">

      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">{{ t('history.title') }}</div>
          </div>
          <div class="top-icons">
            <span @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
            <span @click="toggleFilter">≣</span>
          </div>
        </div>

        <!-- 筛选标签 -->
        <div class="filter-bar">
          <div 
            v-for="filter in filters" 
            :key="filter.id"
            class="chip" 
            :class="{ active: activeFilter === filter.id }"
            @click="setActiveFilter(filter.id)">
            {{ filter.label }}
          </div>
        </div>

        <!-- 历史记录列表 -->
        <div class="list">
          <!-- 骨架屏 -->
          <template v-if="loading && filteredRecords.length === 0">
            <div class="item skeleton-item" v-for="i in 5" :key="'sk'+i">
              <div class="item-head">
                <div>
                  <div class="skeleton-line" style="width:120px;height:16px;"></div>
                  <div class="skeleton-line" style="width:180px;height:12px;margin-top:8px;"></div>
                </div>
                <div class="skeleton-line" style="width:50px;height:24px;border-radius:999px;"></div>
              </div>
            </div>
          </template>
          <!-- 空状态 (用统一 EmptyState 组件) -->
          <EmptyState
            v-else-if="!loading && filteredRecords.length === 0"
            preset="list"
            :title="t('history.empty')"
            :desc="activeFilter === 'all' ? t('history.empty_sub') : t('history.empty_filter')"
          />
          <!-- 数据列表 -->
          <div
            v-else
            v-for="record in filteredRecords"
            :key="record.id"
            class="item"
            @click="goToRecordDetail(record)">
            <div class="item-head">
              <div>
                <div class="item-title">{{ record.title }}</div>
                <div class="item-sub">{{ record.date }} · {{ record.amount }} {{ record.currency }}</div>
              </div>
              <div :class="record.statusClass">{{ record.statusText }}</div>
            </div>
          </div>
        </div>

        <!-- 底部安全区域 -->
        <div class="bottom-safe"></div>
      </div>
    </div>
    </PullToRefresh>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'

import { api } from '../api/backend'
import PullToRefresh from '@/components/PullToRefresh.vue'
import EmptyState from '@/components/EmptyState.vue'
import { haptic } from '@/utils/haptic'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

// 筛选标签
const filters = ref([
  { id: 'all', label: '全部' },
  { id: 'transfer_in', label: '转入交易' },
  { id: 'transfer_out', label: '提回主网' },
  { id: 'trade', label: '交易' },
  { id: 'recent_30', label: '近30天' }
])

const activeFilter = ref('all')

// 历史记录 — 后端数据
type HistoryItem = {
  id: string | number
  type: 'transfer_in' | 'transfer_out' | 'trade'
  title: string
  date: string
  amount: string
  currency: string
  status: string
  statusText: string
  statusClass: string
  ts: number
}
const historyRecords = ref<HistoryItem[]>([])
const loading = ref(false)

const fmt = (iso: string) => {
  try {
    const d = new Date(iso)
    return d.toISOString().slice(0, 16).replace('T', ' ')
  } catch { return iso }
}

const loadHistory = async () => {
  const addr = walletStore.account?.address
  if (!addr) { historyRecords.value = []; return }
  loading.value = true
  try {
    const [orders, transfers] = await Promise.all([
      api.listOrdersByAddress(addr, 'all', 100).catch(() => ({ orders: [] })),
      api.listTransfers(addr).catch(() => ({ transfers: [] })),
    ])
    const orderItems: HistoryItem[] = (orders.orders ?? []).map((o: any) => ({
      id: o.uuid ?? o.id,
      type: 'trade',
      title: `${o.side === 'buy' ? '买入' : '卖出'} ${o.pair ?? ''}`,
      date: fmt(o.created_at ?? o.createdAt ?? ''),
      amount: String(o.filled ?? o.amount ?? 0),
      currency: (o.pair ?? '').split(/[/-]/)[0] ?? '',
      status: o.status ?? 'pending',
      statusText: o.status === 'filled' ? '已成交' : o.status === 'cancelled' ? '已撤销' : '挂单中',
      statusClass: 'item-right',
      ts: Date.parse(o.created_at ?? o.createdAt ?? '') || Date.now(),
    }))
    const transferItems: HistoryItem[] = (transfers.transfers ?? []).map((t: any) => ({
      id: t.id ?? t.uuid,
      type: t.direction === 'in' ? 'transfer_in' : 'transfer_out',
      title: t.direction === 'in' ? '转入交易成功' : '提回主网处理中',
      date: fmt(t.created_at ?? t.createdAt ?? ''),
      amount: String(t.amount ?? 0),
      currency: t.asset ?? 'BTC',
      status: t.status ?? 'pending',
      statusText: t.status === 'completed' ? '完成' : t.status === 'pending' ? '确认中' : '准备中',
      statusClass: t.direction === 'in' ? 'tag' : 'item-right',
      ts: Date.parse(t.created_at ?? t.createdAt ?? '') || Date.now(),
    }))
    historyRecords.value = [...orderItems, ...transferItems].sort((a, b) => b.ts - a.ts)
  } finally {
    loading.value = false
  }
}

/**
 * 跨链交易历史 (BTC + EVM + SOL + TRON), 通过 txHistoryService 聚合.
 *
 * 各链来源:
 *   - BTC: mempool.space
 *   - EVM (7 链): Etherscan-style API
 *   - Solana: getSignaturesForAddress
 *   - TRON: tronscan
 */
const loadCrossChainHistory = async () => {
  try {
    const btcAddr = walletStore.account?.address
    let evmAddr: string | undefined
    let solAddr: string | undefined
    let tronAddr: string | undefined
    try {
      const evmSvc = await import('../wallet/evm/evmService')
      evmAddr = evmSvc.getAddress() || undefined
    } catch { /* evm not loaded */ }
    try {
      const { call: solCall } = await import('../wallet/sol/solProxy')
      solAddr = await solCall<string>('getAddress')
    } catch { /* sol not loaded */ }
    try {
      const tronStore = (await import('../stores/useTronStore')).useTronStore()
      tronAddr = tronStore.address
    } catch { /* tron not loaded */ }

    const { getAllHistory } = await import('../services/txHistoryService')
    // : 透传当前 BTC 网络, testnet/signet 用户也能看到链上历史
    const btcNet = (walletStore.network ?? 'livenet') as 'livenet' | 'testnet' | 'signet'
    const records = await getAllHistory({
      btc: btcAddr, evm: evmAddr, sol: solAddr, tron: tronAddr,
    }, 25, btcNet)

    const merged: HistoryItem[] = records.map(r => {
      // 适配现有 HistoryItem schema
      const dirText = r.direction === 'in' ? '收款' : r.direction === 'out' ? '转账' : '交易'
      const chainLabel = ({
        bitcoin: 'BTC', ethereum: 'ETH', bsc: 'BSC', polygon: 'MATIC',
        arbitrum: 'ARB', optimism: 'OP', base: 'BASE', avalanche: 'AVAX',
        solana: 'SOL', tron: 'TRON',
      } as Record<string, string>)[r.chainId] ?? r.chainId.toUpperCase()
      return {
        id: r.id,
        type: r.direction === 'in' ? 'transfer_in' : 'transfer_out',
        title: `${dirText} (${chainLabel})`,
        date: fmt(new Date(r.timestamp).toISOString()),
        amount: r.amount,
        currency: r.symbol,
        status: r.status,
        statusText: r.status === 'confirmed' ? '已确认' : r.status === 'pending' ? '确认中' : '失败',
        statusClass: r.direction === 'in' ? 'tag' : 'item-right',
        ts: r.timestamp,
      }
    })
    historyRecords.value = [...historyRecords.value, ...merged].sort((a, b) => b.ts - a.ts)
  } catch (err) {
    console.warn('[history] cross-chain load failed:', err)
  }
}

onMounted(loadHistory)
onMounted(loadCrossChainHistory)

async function onPullRefresh() {
  await loadHistory()
}

// 筛选后的记录
const filteredRecords = computed(() => {
  if (activeFilter.value === 'all') {
    return historyRecords.value
  }
  
  if (activeFilter.value === 'recent_30') {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000
    return historyRecords.value.filter(r => r.ts >= cutoff)
  }
  
  return historyRecords.value.filter(record => record.type === activeFilter.value)
})

// 导航方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const openSearch = () => {
  router.push('/search')
}

const toggleFilter = () => {
  // 可以展开更多筛选选项
}

const setActiveFilter = (filterId: string) => {
  haptic.tap()
  activeFilter.value = filterId
}

const goToRecordDetail = (record: any) => {
  haptic.tap()
  if (record.type === 'trade') {
    // 交易记录导航到订单详情
    router.push(`/order/detail/${record.id}`)
  } else {
    // 转移记录导航到交易哈希详情
    router.push(`/tx/${record.id}`)
  }
}
</script>

<style scoped>
.scope-history .phone {
  background: var(--color-bg);
  min-height: 100%;
}

.scope-history .status {
  height: var(--button-height-sm);
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 var(--space-xs) var(--space-xxs);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.scope-history .content {
  padding: var(--space-sm) var(--space-sm) calc(var(--space-2xl) * 3);
}

/* 顶部标题栏 */
.scope-history .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  padding: var(--space-xs) 0 var(--space-sm);
}

.scope-history .topbar .left {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.scope-history .back {
  font-size: var(--font-size-4xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  user-select: none;
  padding: var(--space-xxs);
  border-radius: var(--radius-sm);
}

.scope-history .back:active {
  background: var(--color-soft);
}

.scope-history .title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
  letter-spacing: -0.5px;
}

.scope-history .top-icons {
  display: flex;
  gap: var(--space-md);
  font-size: var(--font-size-2xl);
  color: var(--color-text);
}

.scope-history .top-icons span {
  cursor: pointer;
  user-select: none;
  padding: var(--space-xxs);
  border-radius: var(--radius-sm);
}

.scope-history .top-icons span:active {
  background: var(--color-soft);
}

/* 筛选标签栏 */
.scope-history .filter-bar {
  margin-top: var(--space-sm);
  display: flex;
  gap: var(--space-sm);
  overflow-x: auto;
  padding-bottom: var(--space-xs);
  scrollbar-width: none; /* Firefox */
  -ms-overflow-style: none; /* IE and Edge */
}

.scope-history .filter-bar::-webkit-scrollbar {
  display: none; /* Chrome, Safari, Opera */
}

.scope-history .chip {
  height: var(--button-height-md);
  padding: 0 var(--space-md);
  border-radius: 999px;
  background: var(--color-soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-sm);
  font-weight: 800;
  color: var(--color-sub);
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
  flex-shrink: 0;
}

.scope-history .chip:active {
  opacity: 0.8;
}

.scope-history .chip.active {
  background: var(--color-text);
  color: var(--color-card);
}

/* 历史记录列表 */
.scope-history .list {
  margin-top: var(--space-md);
}

.scope-history .item {
  background: var(--color-card);
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-line);
  padding: var(--space-md) var(--space-lg);
  margin-bottom: var(--space-sm);
  cursor: pointer;
  user-select: none;
}

.scope-history .item:active {
  background-color: #f0f2f5;
  transform: scale(0.985);
  transition: all .06s ease;
}

.scope-history .item-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-sm);
}

.scope-history .item-title {
  font-size: var(--font-size-xl);
  font-weight: 900;
  line-height: 1.15;
}

.scope-history .item-sub {
  font-size: var(--font-size-xs);
  color: var(--color-sub);
  margin-top: var(--space-xs);
}

.scope-history .tag {
  background: #edf9ef;
  color: var(--green);
  font-size: var(--font-size-sm);
  font-weight: 800;
  padding: var(--space-xxs) var(--space-sm);
  border-radius: 999px;
  white-space: nowrap;
}

.scope-history .item-right {
  font-size: var(--font-size-sm);
  color: var(--color-sub);
  font-weight: 700;
  white-space: nowrap;
}

/* 骨架屏 */
.scope-history .skeleton-item {
  pointer-events: none;
}
.scope-history .skeleton-line {
  border-radius: 4px;
  background: linear-gradient(90deg, #eee 25%, #f5f5f5 50%, #eee 75%);
  background-size: 200% 100%;
  animation: shimmer-hist 1.2s infinite;
}
@keyframes shimmer-hist {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* === 空状态 === */
.scope-history .empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 24px 32px;
  text-align: center;
  color: var(--sub, #707A8A);
}
.scope-history .empty-icon {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: rgba(247, 147, 26, 0.06);
  color: var(--orange, #f7931a);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}
.scope-history .empty-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--text, #fff);
  margin-bottom: 6px;
}
.scope-history .empty-sub {
  font-size: 12px;
  color: var(--sub, #707A8A);
  line-height: 1.5;
  max-width: 240px;
}

/* 底部安全区域 */
.scope-history .bottom-safe {
  height: var(--space-2xl);
}
</style>