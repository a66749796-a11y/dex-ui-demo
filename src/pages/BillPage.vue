<template>
  <div class="scope-bill">
    <div class="phone">

      <div class="content">
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">{{ t('me.bill') }}</div>
          </div>
          <div class="top-icons">
            <span @click="exportBill">⤓</span>
          </div>
        </div>

        <PullToRefresh :on-refresh="onPullRefresh">
        <!-- 时间筛选 -->
        <div class="time-filter">
          <div 
            v-for="period in timePeriods" 
            :key="period.id"
            class="period" 
            :class="{ active: activePeriod === period.id }"
            @click="selectPeriod(period.id)">
            {{ period.label }}
          </div>
        </div>

        <!-- 账单统计 -->
        <div class="stats">
          <div class="stat-card" @click="onIncomeClick">
            <div class="stat-label">收入</div>
            <div class="stat-value income">{{ incomeDisplay }}</div>
            <div class="stat-sub">充值、交易收入等</div>
          </div>
          <div class="stat-card" @click="onExpenseClick">
            <div class="stat-label">支出</div>
            <div class="stat-value expense">{{ expenseDisplay }}</div>
            <div class="stat-sub">提现、手续费等</div>
          </div>
        </div>

        <!-- 交易类型筛选 -->
        <div class="type-filter">
          <div 
            v-for="type in transactionTypes" 
            :key="type.id"
            class="type" 
            :class="{ active: activeType === type.id }"
            @click="selectType(type.id)">
            {{ type.label }}
          </div>
        </div>

        <!-- 账单列表 -->
        <div class="bill-list">
          <div class="date-header">{{ t('common.today') }}</div>
          
          <div 
            v-for="item in todayTransactions" 
            :key="item.id"
            class="bill-item"
            @click="viewTransactionDetail(item)">
            <div class="item-left">
              <div class="item-icon" :class="item.type">
                {{ getTypeIcon(item.type) }}
              </div>
              <div>
                <div class="item-title">{{ item.title }}</div>
                <div class="item-sub">{{ item.time }} · {{ item.status }}</div>
              </div>
            </div>
            <div class="item-right" :class="item.amount > 0 ? 'income' : 'expense'">
              <div class="item-amount">{{ item.amount > 0 ? '+' : '' }}{{ fiat.symbol.value }}{{ Math.abs(item.amount).toFixed(2) }}</div>
              <div class="item-asset">{{ item.asset }}</div>
            </div>
          </div>

          <div class="date-header">昨天</div>
          
          <div 
            v-for="item in yesterdayTransactions" 
            :key="item.id"
            class="bill-item"
            @click="viewTransactionDetail(item)">
            <div class="item-left">
              <div class="item-icon" :class="item.type">
                {{ getTypeIcon(item.type) }}
              </div>
              <div>
                <div class="item-title">{{ item.title }}</div>
                <div class="item-sub">{{ item.time }} · {{ item.status }}</div>
              </div>
            </div>
            <div class="item-right" :class="item.amount > 0 ? 'income' : 'expense'">
              <div class="item-amount">{{ item.amount > 0 ? '+' : '' }}{{ fiat.symbol.value }}{{ Math.abs(item.amount).toFixed(2) }}</div>
              <div class="item-asset">{{ item.asset }}</div>
            </div>
          </div>
        </div>
        </PullToRefresh>
      </div>

    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { useFiat } from '../utils/useFiat'
import { api } from '../api/backend'
import PullToRefresh from '@/components/PullToRefresh.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()
// v3.3 全局货币响应
const fiat = useFiat()

const goBack = () => {
  safeBack(router, route.name as string)
}

// 时间周期
const timePeriods = [
  { id: 'today', label: '今天' },
  { id: 'week', label: '本周' },
  { id: 'month', label: '本月' },
  { id: 'custom', label: '自定义' }
]

const activePeriod = ref('today')

// 交易类型
const transactionTypes = [
  { id: 'all', label: '全部' },
  { id: 'deposit', label: '充值' },
  { id: 'withdraw', label: '提现' },
  { id: 'trade', label: '交易' },
  { id: 'transfer', label: '转账' },
  { id: 'fee', label: '手续费' }
]

const activeType = ref('all')

// 后端数据 — 钱包未导入时为空
type BillItem = {
  id: string | number
  type: 'deposit' | 'withdraw' | 'trade' | 'transfer' | 'fee'
  title: string
  time: string
  status: string
  amount: number
  asset: string
  ts: number
}
const allTxs = ref<BillItem[]>([])
const loading = ref(false)
const errMsg = ref<string | null>(null)

const fmtTime = (iso: string) => {
  try {
    const d = new Date(iso)
    return d.toTimeString().slice(0, 5)
  } catch { return '' }
}
const isToday = (ts: number) => {
  const d = new Date(ts)
  const now = new Date()
  return d.toDateString() === now.toDateString()
}
const isYesterday = (ts: number) => {
  const d = new Date(ts)
  const y = new Date(); y.setDate(y.getDate() - 1)
  return d.toDateString() === y.toDateString()
}

const filterByType = (items: BillItem[]) =>
  activeType.value === 'all' ? items : items.filter(x => x.type === activeType.value)

const todayTransactions = computed(() => filterByType(allTxs.value.filter(x => isToday(x.ts))))
const yesterdayTransactions = computed(() => filterByType(allTxs.value.filter(x => isYesterday(x.ts))))

const incomeDisplay = computed(() => {
  const total = allTxs.value.filter(x => x.amount > 0).reduce((s, x) => s + x.amount, 0)
  return total > 0 ? `+${total.toFixed(4)}` : '--'
})
const expenseDisplay = computed(() => {
  const total = allTxs.value.filter(x => x.amount < 0).reduce((s, x) => s + x.amount, 0)
  return total < 0 ? total.toFixed(4) : '--'
})

const loadBills = async () => {
  const addr = walletStore.account?.address
  if (!addr) {
    allTxs.value = []
    return
  }
  loading.value = true
  errMsg.value = null
  try {
    const [ordersResp, transfersResp] = await Promise.all([
      api.listOrdersByAddress(addr, 'all', 50).catch(() => ({ orders: [] })),
      api.listTransfers(addr).catch(() => ({ transfers: [] })),
    ])
    const orderItems: BillItem[] = (ordersResp.orders ?? []).map((o: any) => ({
      id: o.uuid ?? o.id,
      type: 'trade',
      title: `${o.pair ?? ''} ${o.side === 'buy' ? '买入' : '卖出'}`,
      time: fmtTime(o.created_at ?? o.createdAt ?? new Date().toISOString()),
      status: o.status === 'filled' ? '已完成' : o.status === 'cancelled' ? '已撤销' : '挂单中',
      amount: Number(o.filled ?? o.amount ?? 0) * (o.side === 'buy' ? -1 : 1),
      asset: (o.pair ?? '').split(/[/-]/)[0] ?? '',
      ts: Date.parse(o.created_at ?? o.createdAt ?? '') || Date.now(),
    }))
    const transferItems: BillItem[] = (transfersResp.transfers ?? []).map((t: any) => ({
      id: t.id ?? t.uuid,
      type: t.direction === 'in' ? 'deposit' : 'withdraw',
      title: t.direction === 'in' ? `${t.asset ?? 'BTC'}充值` : `${t.asset ?? 'BTC'}提现`,
      time: fmtTime(t.created_at ?? t.createdAt ?? new Date().toISOString()),
      status: t.status === 'completed' ? '已完成' : t.status === 'pending' ? '处理中' : '准备中',
      amount: (t.direction === 'in' ? 1 : -1) * Number(t.amount ?? 0),
      asset: t.asset ?? 'BTC',
      ts: Date.parse(t.created_at ?? t.createdAt ?? '') || Date.now(),
    }))
    allTxs.value = [...orderItems, ...transferItems].sort((a, b) => b.ts - a.ts)
  } catch (e: any) {
    errMsg.value = e?.message ?? '加载账单失败'
  } finally {
    loading.value = false
  }
}

const onPullRefresh = async () => {
  await loadBills()
}

onMounted(loadBills)

// 方法
const selectPeriod = (periodId: string) => {
  activePeriod.value = periodId
}

const selectType = (typeId: string) => {
  activeType.value = typeId
}

const getTypeIcon = (type: string) => {
  switch (type) {
    case 'deposit': return '⇣'
    case 'withdraw': return '⇡'
    case 'trade': return '⇄'
    case 'transfer': return '➔'
    case 'fee': return '💰'
    default: return '📄'
  }
}

const exportBill = () => {
}

const onIncomeClick = () => {
}

const onExpenseClick = () => {
}

const viewTransactionDetail = (item: any) => {
  router.push(`/tx/${item.id}`)
}
</script>

<style scoped>
.scope-bill {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --green: #19c37d;
  --red: #f45b73;
  --blue: #F7931A;
}

.scope-bill * {
  box-sizing: border-box;
}

.scope-bill {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: transparent;
  display: flex;
  width: 100%;
  height: 100%;
  justify-content: center;
  padding: 0;
  color: var(--text);
  font-size: var(--font-size-md);
}

.scope-bill .phone {
  width: 100%;
  height: 100%;
  background: var(--bg);
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  position: relative;
}

.scope-bill .status {
  height: 32px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 14px 4px;
  font-size: var(--font-size-md);
  font-weight: 700;
}

.scope-bill .content {
  padding: 6px 12px 68px;
}

.scope-bill .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 0 8px;
}

.scope-bill .topbar .left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.scope-bill .back {
  font-size: var(--font-size-2xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
}

.scope-bill .title {
  font-size: var(--font-size-2xl);
  font-weight: 900;
  letter-spacing: -0.5px;
}

.scope-bill .top-icons {
  display: flex;
  gap: 10px;
  font-size: var(--font-size-xl);
  color: #333;
}

.scope-bill .top-icons span {
  cursor: pointer;
  transition: opacity 0.15s;
}

.scope-bill .top-icons span:hover {
  opacity: 0.8;
}

.scope-bill .time-filter {
  margin-top: 12px;
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 6px;
}

.scope-bill .period {
  height: 32px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #55606f;
  font-size: var(--font-size-md);
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.15s;
}

.scope-bill .period:hover {
  background: var(--line);
}

.scope-bill .period.active {
  background: var(--blue);
  color: white;
}

.scope-bill .stats {
  margin-top: 14px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.scope-bill .stat-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px;
  cursor: pointer;
  transition: all 0.15s;
}

.scope-bill .stat-card:hover {
  border-color: var(--blue);
  transform: translateY(-2px);
}

.scope-bill .stat-label {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 8px;
}

.scope-bill .stat-value {
  font-size: var(--font-size-xl);
  font-weight: 900;
  margin-bottom: 6px;
}

.scope-bill .stat-value.income {
  color: var(--green);
}

.scope-bill .stat-value.expense {
  color: var(--red);
}

.scope-bill .stat-sub {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.scope-bill .type-filter {
  margin-top: 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.scope-bill .type {
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #55606f;
  font-size: var(--font-size-md);
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.15s;
}

.scope-bill .type:hover {
  background: var(--line);
}

.scope-bill .type.active {
  background: var(--blue);
  color: white;
}

.scope-bill .bill-list {
  margin-top: 14px;
}

.scope-bill .date-header {
  font-size: var(--font-size-md);
  font-weight: 900;
  margin: 16px 0 10px;
  color: var(--text);
}

.scope-bill .bill-item {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 12px;
  margin-bottom: 8px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  transition: all 0.15s;
}

.scope-bill .bill-item:hover {
  border-color: var(--blue);
  transform: translateY(-2px);
}

.scope-bill .item-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.scope-bill .item-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md);
}

.scope-bill .item-icon.deposit {
  background: rgba(25, 195, 125, 0.1);
  color: var(--green);
}

.scope-bill .item-icon.withdraw {
  background: rgba(244, 91, 115, 0.1);
  color: var(--red);
}

.scope-bill .item-icon.trade {
  background: rgba(247, 147, 26, 0.1);
  color: var(--blue);
}

.scope-bill .item-title {
  font-size: var(--font-size-md);
  font-weight: 800;
  margin-bottom: 4px;
}

.scope-bill .item-sub {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.scope-bill .item-right {
  text-align: right;
}

.scope-bill .item-amount {
  font-size: var(--font-size-md);
  font-weight: 900;
  margin-bottom: 4px;
}

.scope-bill .item-right.income .item-amount {
  color: var(--green);
}

.scope-bill .item-right.expense .item-amount {
  color: var(--red);
}

.scope-bill .item-asset {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.scope-bill .bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 70px;
  background: #fff;
  border-top: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 14px;
}

.scope-bill .btn {
  width: 100%;
  height: 44px;
  background: var(--blue);
  color: white;
  border: none;
  border-radius: 14px;
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.15s;
}

.scope-bill .btn:hover {
  opacity: 0.9;
  transform: translateY(-2px);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .scope-bill .phone {
    border-radius: 0;
  }
  
  .scope-bill .content {
    padding: 6px 10px 68px;
  }
  
  .scope-bill .title {
    font-size: var(--font-size-xl);
  }
  
  .scope-bill .period {
    padding: 0 12px;
    font-size: var(--font-size-md);
  }
  
  .scope-bill .stat-value {
    font-size: var(--font-size-lg);
  }
  
  .scope-bill .type {
    padding: 0 8px;
    font-size: var(--font-size-sm);
  }
  
  .scope-bill .bill-item {
    padding: 10px;
  }
  
  .scope-bill .btn {
    height: 40px;
    font-size: var(--font-size-md);
  }
}
</style>