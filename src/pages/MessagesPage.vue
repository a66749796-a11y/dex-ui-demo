<template>
  <div class="scope-messages">
    <div class="phone">
      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">消息中心</div>
          </div>
          <div class="top-icons">
            <span class="search-icon" @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          </div>
        </div>

        <!-- 消息分类标签 -->
        <div class="tabs">
          <span 
            v-for="tab in tabs" 
            :key="tab.id"
            :class="{ active: activeTab === tab.id }"
            @click="switchTab(tab.id)">
            {{ tab.label }}
          </span>
        </div>

        <!-- 系统公告 -->
        <div class="group" v-if="activeTab === 'system'">
          <div class="group-title">系统公告</div>
          
          <div 
            v-for="msg in systemMessages" 
            :key="msg.id"
            class="message-row" 
            @click="goToAnnouncement(msg.id)">
            <div class="message-left">
              <div class="message-icon">📢</div>
              <div>
                <div class="message-title">{{ msg.title }}</div>
                <div class="message-time">{{ msg.time }}</div>
              </div>
            </div>
            <div class="message-right" v-if="msg.unread">
              <div class="unread-badge"></div>
            </div>
          </div>
        </div>

        <!-- 交易通知 -->
        <div class="group" v-if="activeTab === 'transaction'">
          <div class="group-title">{{ t('alert.trade_notify') }}</div>
          
          <div 
            v-for="msg in transactionMessages" 
            :key="msg.id"
            class="message-row" 
            @click="goToTransaction(msg.id)">
            <div class="message-left">
              <div class="message-icon">💸</div>
              <div>
                <div class="message-title">{{ msg.title }}</div>
                <div class="message-sub">{{ msg.subtitle }}</div>
                <div class="message-time">{{ msg.time }}</div>
              </div>
            </div>
            <div class="message-right" v-if="msg.unread">
              <div class="unread-badge"></div>
            </div>
          </div>
        </div>

        <!-- 价格提醒 -->
        <div class="group" v-if="activeTab === 'alert'">
          <div class="group-title">{{ t('alert.price_alert') }}</div>
          
          <div 
            v-for="msg in alertMessages" 
            :key="msg.id"
            class="message-row" 
            @click="goToAlert(msg.id)">
            <div class="message-left">
              <div class="message-icon" :class="msg.type === 'up' ? 'up' : 'down'">
                {{ msg.type === 'up' ? '📈' : '📉' }}
              </div>
              <div>
                <div class="message-title">{{ msg.title }}</div>
                <div class="message-sub">{{ msg.subtitle }}</div>
                <div class="message-time">{{ msg.time }}</div>
              </div>
            </div>
            <div class="message-right" v-if="msg.unread">
              <div class="unread-badge"></div>
            </div>
          </div>
        </div>

        <!-- 空状态 (统一 EmptyState 组件) -->
        <EmptyState
          v-if="showEmptyState"
          preset="list"
          title="暂无消息"
          desc="所有消息都已被阅读"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import EmptyState from '@/components/EmptyState.vue'
import { useT } from '@/i18n'
import { list as listAudit, categoryLabel, type AuditEntry } from '@/services/auditLog'
import { listAll as listAllTx, type TxRecord } from '@/services/txHistory'
import { usePriceAlertStore, type PriceAlert } from '@/stores/usePriceAlertStore'

const { t } = useT()

const router = useRouter()
const route = useRoute()

// 标签页
const tabs = [
  { id: 'system', label: '系统' },
  { id: 'transaction', label: '交易' },
  { id: 'alert', label: '提醒' }
]
const activeTab = ref('system')

// 真消息: 系统 = audit log 钱包/签名类条目; 交易 = txHistory 全部; 提醒 = priceAlert 已触发的.
type MsgItem = { id: string; title: string; subtitle?: string; type?: string; time: string; unread: boolean }
const systemMessages = ref<MsgItem[]>([])
const transactionMessages = ref<MsgItem[]>([])
const alertMessages = ref<MsgItem[]>([])

const priceAlertStore = usePriceAlertStore()

function fmtTime(ts: number): string {
  try {
    const d = new Date(ts)
    return d.toLocaleString(undefined, { hour12: false })
  } catch { return String(ts) }
}

const SYSTEM_CATEGORIES = new Set([
  'wallet-create', 'wallet-import', 'wallet-unlock', 'wallet-lock',
  'wallet-destroy', 'wallet-export', 'sign-message', 'evm-sign',
])

function loadMessages() {
  // 1. 系统类: 钱包动作 + 签名动作 (脱敏的 audit log)
  try {
    const audit = listAudit({ limit: 50 })
    systemMessages.value = audit
      .filter((a: AuditEntry) => SYSTEM_CATEGORIES.has(a.category))
      .map((a: AuditEntry, i: number): MsgItem => ({
        id: `audit-${a.ts}-${i}`,
        title: categoryLabel(a.category),
        subtitle: a.summary,
        type: a.status,
        time: fmtTime(a.ts),
        unread: false,
      }))
  } catch (e) { console.warn('[Messages] audit load failed:', e) }

  // 2. 交易类: txHistory 全部
  try {
    const txs = listAllTx().slice(0, 50)
    transactionMessages.value = txs.map((t: TxRecord): MsgItem => ({
      id: `tx-${t.txid}`,
      title: t.kind,
      subtitle: t.amountSats != null ? `${(t.amountSats / 1e8).toFixed(8)} BTC` : (t.to ? `→ ${t.to.slice(0, 10)}…` : ''),
      type: t.status,
      time: fmtTime(t.timestamp),
      unread: t.status === 'pending' || t.status === 'confirming',
    }))
  } catch (e) { console.warn('[Messages] tx load failed:', e) }

  // 3. 提醒类: priceAlertStore.alerts
  try {
    alertMessages.value = priceAlertStore.alerts.value.map((a: PriceAlert): MsgItem => ({
      id: `alert-${a.id}`,
      title: `${a.symbol} ${a.direction === 'above' ? '高于' : '低于'} ${a.targetPrice}`,
      subtitle: a.triggered ? '已触发' : (a.enabled ? '监控中' : '已暂停'),
      type: a.triggered ? 'fired' : (a.enabled ? 'active' : 'paused'),
      time: fmtTime(a.createdAt),
      unread: a.triggered,
    }))
  } catch (e) { console.warn('[Messages] alert load failed:', e) }
}

onMounted(loadMessages)

// 空状态判断
const showEmptyState = computed(() => {
  switch (activeTab.value) {
    case 'system': return systemMessages.value.length === 0
    case 'transaction': return transactionMessages.value.length === 0
    case 'alert': return alertMessages.value.length === 0
    default: return true
  }
})

// 方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const openSearch = () => {
  router.push('/search')
}

const switchTab = (tabId: string) => {
  activeTab.value = tabId
}

const goToAnnouncement = (id: string) => {
  router.push({ path: '/announcement', query: { id } })
}

const goToTransaction = (id: string) => {
  // id 形如 'tx-<txid>', 截前缀拿 txid
  const txid = id.startsWith('tx-') ? id.slice(3) : id
  if (!txid) return
  router.push(`/tx/${encodeURIComponent(txid)}`)
}

const goToAlert = (_id: string) => {
  // 跳转到价格提醒设置
  router.push('/reminder/settings')
}
</script>

<style scoped>
.scope-messages {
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

.scope-messages * {
  box-sizing: border-box;
}

.scope-messages {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-messages .phone {
  width: 393px;
  min-height: 852px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.scope-messages .content {
  padding: 10px 16px 40px;
}

.scope-messages .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-messages .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-messages .back {
  font-size: 28px;
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
}

.scope-messages .back:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.scope-messages .back:active {
  background-color: rgba(0, 0, 0, 0.1);
}

.scope-messages .title {
  font-size: 32px;
  font-weight: 900;
  letter-spacing: -0.5px;
}

.scope-messages .top-icons {
  display: flex;
  gap: 14px;
  font-size: 22px;
  color: #333;
}

.scope-messages .search-icon {
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  transition: all 0.2s;
}

.scope-messages .search-icon:hover {
  background-color: rgba(0, 0, 0, 0.05);
  transform: scale(1.1);
}

.scope-messages .search-icon:active {
  background-color: rgba(0, 0, 0, 0.1);
  transform: scale(0.95);
}

.scope-messages .tabs {
  display: flex;
  gap: 20px;
  align-items: flex-end;
  margin-top: 20px;
  padding: 0 2px 10px;
  white-space: nowrap;
  overflow: hidden;
}

.scope-messages .tabs span {
  font-size: 20px;
  font-weight: 800;
  color: #9aa1ad;
  cursor: pointer;
  padding: 4px 0;
  position: relative;
}

.scope-messages .tabs .active {
  color: #111;
}

.scope-messages .tabs .active:after {
  content: "";
  position: absolute;
  left: 0;
  bottom: -10px;
  width: 24px;
  height: 5px;
  border-radius: 999px;
  background: #111;
}

.scope-messages .group {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  overflow: hidden;
}

.scope-messages .group-title {
  padding: 16px 18px 8px;
  font-size: 14px;
  color: var(--sub);
  font-weight: 700;
}

.scope-messages .message-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border-top: 1px solid #F5F5F5;
  cursor: pointer;
  transition: background-color 0.2s;
}

.scope-messages .message-row:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.scope-messages .message-row:first-of-type {
  border-top: none;
}

.scope-messages .message-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.scope-messages .message-icon {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex: none;
}

.scope-messages .message-icon.up {
  background: #f0f9f5;
  color: var(--green);
}

.scope-messages .message-icon.down {
  background: #fef0f3;
  color: var(--red);
}

.scope-messages .message-title {
  font-size: 16px;
  font-weight: 800;
  line-height: 1.1;
}

.scope-messages .message-sub {
  margin-top: 4px;
  font-size: 14px;
  color: var(--sub);
}

.scope-messages .message-time {
  margin-top: 4px;
  font-size: 12px;
  color: var(--sub);
}

.scope-messages .message-right {
  display: flex;
  align-items: center;
}

.scope-messages .unread-badge {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--blue);
}

.scope-messages .empty-state {
  margin-top: 60px;
  text-align: center;
}

.scope-messages .empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.scope-messages .empty-title {
  font-size: 18px;
  font-weight: 800;
  margin-bottom: 8px;
}

.scope-messages .empty-sub {
  font-size: 14px;
  color: var(--sub);
}

@media (max-width: 399px) {
  .scope-messages .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-messages .tabs span {
    font-size: 18px;
  }
  
  .scope-messages .message-row {
    padding: 14px 16px;
  }
  
  .scope-messages .message-icon {
    width: 38px;
    height: 38px;
    font-size: 16px;
  }
  
  .scope-messages .message-title {
    font-size: 15px;
  }
}
</style>