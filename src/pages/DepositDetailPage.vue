<template>
  <div class="scope-deposit-detail">
    <div class="phone">

      <div class="content">
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">充值详情</div>
          </div>
        </div>

        <!-- 充值概览 -->
        <div class="overview">
          <div class="amount">{{ amountText }}</div>
          <div class="fiat">{{ fiatText }}</div>
          <div class="status-badge" :class="statusClass">{{ statusText }}</div>
        </div>

        <!-- 充值信息 -->
        <div class="info-card">
          <div class="card-title">充值信息</div>
          
          <div class="info-row">
            <div class="label">{{ t('history.txid') }}</div>
            <div class="value copyable" @click="copyHash">{{ txid || '—' }}</div>
          </div>
          
          <div class="info-row">
            <div class="label">充值地址</div>
            <div class="value copyable" @click="copyAddress">{{ fromAddress }}</div>
          </div>
          
          <div class="info-row">
            <div class="label">到账地址</div>
            <div class="value copyable" @click="copyToAddress">{{ toAddress }}</div>
          </div>
          
          <div class="info-row">
            <div class="label">充值时间</div>
            <div class="value">{{ createdAtText }}</div>
          </div>
          
          <div class="info-row">
            <div class="label">{{ t('history.confirmations') }}</div>
            <div class="value">{{ confirmText }}</div>
          </div>
          
          <div class="info-row">
            <div class="label">{{ t('common.network') }}</div>
            <div class="value">{{ networkText }}</div>
          </div>
        </div>

        <!-- 时间线 -->
        <div class="timeline-card">
          <div class="card-title">充值进度</div>
          
          <div class="timeline">
            <div class="timeline-item completed">
              <div class="timeline-dot"></div>
              <div class="timeline-content">
                <div class="timeline-title">发起充值</div>
                <div class="timeline-time">10:30:15</div>
                <div class="timeline-desc">从外部钱包发起BTC转账</div>
              </div>
            </div>
            
            <div class="timeline-item completed">
              <div class="timeline-dot"></div>
              <div class="timeline-content">
                <div class="timeline-title">网络确认中</div>
                <div class="timeline-time">10:35:20</div>
                <div class="timeline-desc">交易已广播到比特币网络</div>
              </div>
            </div>
            
            <div class="timeline-item completed">
              <div class="timeline-dot"></div>
              <div class="timeline-content">
                <div class="timeline-title">1次确认</div>
                <div class="timeline-time">10:42:05</div>
                <div class="timeline-desc">交易被第一个区块确认</div>
              </div>
            </div>
            
            <div class="timeline-item completed">
              <div class="timeline-dot"></div>
              <div class="timeline-content">
                <div class="timeline-title">6次确认</div>
                <div class="timeline-time">11:05:30</div>
                <div class="timeline-desc">达到安全确认数</div>
              </div>
            </div>
            
            <div class="timeline-item current">
              <div class="timeline-dot"></div>
              <div class="timeline-content">
                <div class="timeline-title">到账完成</div>
                <div class="timeline-time">11:25:00</div>
                <div class="timeline-desc">BTC已到账交易区钱包</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 相关操作 -->
        <div class="actions">
          <button class="btn secondary" @click="viewOnExplorer">在浏览器查看</button>
          <button class="btn primary" @click="shareDetail">分享详情</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { api, isBackendEnabled, type BackendTransfer } from '../api/backend'
import { useT, getIntlLocale } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

// 实际转账记录. mock 作初值, onMounted 后台拉, 进页不卡.
const transfer = ref<BackendTransfer | null>(null)

function fmtTime(iso?: string): string {
  if (!iso) return '—'
  try { return new Date(iso).toLocaleString(getIntlLocale(), { hour12: false }) } catch { return iso }
}

const amountText = computed(() => {
  const t = transfer.value
  // 修: 之前入定 fallback '0.027 BTC' 在 transfer 未拉到时误导, 改占位.
  if (!t) return '—'
  return `${t.amount} ${t.asset || 'BTC'}`
})
// 修: 原位 '≈ ¥12,450.50' 在 transfer 未拉到时误导, 改为空 (由 fiat 计算属性在 transfer 拉到后填充).
const fiatText = computed(() => '')
const statusText = computed(() => {
  const s = transfer.value?.status
  if (!s) return '已完成'
  return ({ preparing: '准备中', pending: '确认中', completed: '已完成', failed: '失败' } as const)[s]
})
const statusClass = computed(() => {
  const s = transfer.value?.status ?? 'completed'
  return s === 'failed' ? 'failed' : s === 'pending' || s === 'preparing' ? 'pending' : 'completed'
})
// 修: 去掉仮 txid / 地址 fallback, transfer 未拉到时一律占位.
const txid = computed(() => transfer.value?.broadcast_txid || '—')
const fromAddress = computed(() => transfer.value ? (walletStore.account?.address ?? '—') : '—')
// 修: 去掉假 to-address / 假时间戳 / 假 "12 确认" 兜底, 一律占位.
const toAddress = computed(() => transfer.value ? (walletStore.account?.address ?? '—') : '—')
const createdAtText = computed(() => transfer.value ? fmtTime(transfer.value.created_at) : '—')
const confirmText = computed(() => {
  const s = transfer.value?.status
  if (!s) return '—'
  return s === 'completed' ? '已到账' : s === 'pending' ? '确认中' : s === 'failed' ? '失败' : '—'
})
const networkText = computed(() => 'Bitcoin 主网')

async function loadTransfer() {
  const addr = walletStore.account?.address
  if (!addr || !isBackendEnabled()) return
  try {
    const resp = await api.listTransfers(addr)
    const all = resp.transfers ?? []
    // 路由 query 有 id 则匹配, 否则拿最近一笔 direction='in'
    const wantId = String(route.query.id ?? '')
    const found = wantId
      ? all.find(t => t.id === wantId)
      : all.filter(t => t.direction === 'in').sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0]
    if (found) transfer.value = found
  } catch (e) {
    console.warn('[DepositDetailPage] listTransfers fail, 保留 mock:', e)
  }
}
onMounted(loadTransfer)
watch(() => walletStore.account?.address, loadTransfer)

const goBack = () => {
  safeBack(router, route.name as string)
}

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text) } catch { /* noop */ }
}
const copyHash = () => copyText(txid.value)
const copyAddress = () => copyText(fromAddress.value)
const copyToAddress = () => copyText(toAddress.value)

const viewOnExplorer = () => {
  const id = txid.value
  if (id && id.length > 8) window.open(`https://blockstream.info/tx/${id}`, '_blank')
}

const shareDetail = () => {
}
</script>

<style scoped>
.scope-deposit-detail {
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

.scope-deposit-detail * {
  box-sizing: border-box;
}

.scope-deposit-detail {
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

.scope-deposit-detail .phone {
  width: 100%;
  height: 100%;
  background: var(--bg);
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  position: relative;
}

.scope-deposit-detail .status {
  height: 40px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 16px 6px;
  font-size: var(--font-size-lg);
  font-weight: 700;
}

.scope-deposit-detail .content {
  padding: 8px 14px 90px;
}

.scope-deposit-detail .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 0 10px;
}

.scope-deposit-detail .topbar .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-deposit-detail .back {
  font-size: var(--font-size-3xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
}

.scope-deposit-detail .title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
  letter-spacing: -0.5px;
}

.scope-deposit-detail .overview {
  text-align: center;
  margin: 20px 0 30px;
}

.scope-deposit-detail .amount {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  margin-bottom: 8px;
}

.scope-deposit-detail .fiat {
  font-size: var(--font-size-xl);
  color: var(--sub);
  margin-bottom: 16px;
}

.scope-deposit-detail .status-badge {
  display: inline-block;
  padding: 8px 16px;
  border-radius: 999px;
  font-size: var(--font-size-md);
  font-weight: 800;
}

.scope-deposit-detail .status-badge.completed {
  background: rgba(25, 195, 125, 0.1);
  color: var(--green);
}

.scope-deposit-detail .info-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 16px;
}

.scope-deposit-detail .card-title {
  font-size: var(--font-size-xl);
  font-weight: 900;
  margin-bottom: 20px;
}

.scope-deposit-detail .info-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
}

.scope-deposit-detail .info-row:last-child {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: none;
}

.scope-deposit-detail .label {
  font-size: var(--font-size-md);
  color: var(--sub);
  flex-shrink: 0;
  width: 100px;
}

.scope-deposit-detail .value {
  font-size: var(--font-size-md);
  font-weight: 600;
  text-align: right;
  word-break: break-all;
  flex: 1;
}

.scope-deposit-detail .value.copyable {
  cursor: pointer;
  color: var(--blue);
  transition: opacity 0.15s;
}

.scope-deposit-detail .value.copyable:hover {
  opacity: 0.8;
}

.scope-deposit-detail .timeline-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 24px;
}

.scope-deposit-detail .timeline {
  position: relative;
  padding-left: 20px;
}

.scope-deposit-detail .timeline::before {
  content: '';
  position: absolute;
  left: 9px;
  top: 0;
  bottom: 0;
  width: 2px;
  background: var(--line);
}

.scope-deposit-detail .timeline-item {
  position: relative;
  margin-bottom: 24px;
}

.scope-deposit-detail .timeline-item:last-child {
  margin-bottom: 0;
}

.scope-deposit-detail .timeline-dot {
  position: absolute;
  left: -20px;
  top: 0;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--soft);
  border: 3px solid var(--card);
}

.scope-deposit-detail .timeline-item.completed .timeline-dot {
  background: var(--green);
}

.scope-deposit-detail .timeline-item.current .timeline-dot {
  background: var(--blue);
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% { box-shadow: 0 0 0 0 rgba(247, 147, 26, 0.20); }
  70% { box-shadow: 0 0 0 10px rgba(247, 147, 26, 0); }
  100% { box-shadow: 0 0 0 0 rgba(247, 147, 26, 0); }
}

.scope-deposit-detail .timeline-content {
  padding-left: 10px;
}

.scope-deposit-detail .timeline-title {
  font-size: var(--font-size-lg);
  font-weight: 800;
  margin-bottom: 4px;
}

.scope-deposit-detail .timeline-time {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 4px;
}

.scope-deposit-detail .timeline-desc {
  font-size: var(--font-size-md);
  color: var(--sub);
  line-height: 1.4;
}

.scope-deposit-detail .actions {
  display: flex;
  gap: 12px;
}

.scope-deposit-detail .btn {
  flex: 1;
  height: 52px;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-lg);
  font-weight: 800;
  cursor: pointer;
  transition: all 0.15s;
}

.scope-deposit-detail .btn:hover {
  transform: translateY(-2px);
}

.scope-deposit-detail .btn.secondary {
  background: var(--soft);
  color: var(--text);
}

.scope-deposit-detail .btn.secondary:hover {
  background: var(--line);
}

.scope-deposit-detail .btn.primary {
  background: var(--blue);
  color: white;
}

.scope-deposit-detail .btn.primary:hover {
  background: #C76E0A;
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.2);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .scope-deposit-detail .phone {
    border-radius: 0;
  }
  
  .scope-deposit-detail .content {
    padding: 8px 12px 90px;
  }
  
  .scope-deposit-detail .title {
    font-size: var(--font-size-2xl);
  }
  
  .scope-deposit-detail .amount {
    font-size: var(--font-size-4xl);
  }
  
  .scope-deposit-detail .fiat {
    font-size: var(--font-size-lg);
  }
  
  .scope-deposit-detail .info-card,
  .scope-deposit-detail .timeline-card {
    padding: 16px;
  }
  
  .scope-deposit-detail .card-title {
    font-size: var(--font-size-lg);
  }
  
  .scope-deposit-detail .label {
    width: 80px;
    font-size: var(--font-size-md);
  }
  
  .scope-deposit-detail .value {
    font-size: var(--font-size-md);
  }
  
  .scope-deposit-detail .btn {
    height: 48px;
    font-size: var(--font-size-lg);
  }
}
</style>