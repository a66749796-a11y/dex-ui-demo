<template>
  <div class="scope-network-status">
    <div class="phone">

      <div class="content">
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">{{ t('me.network_status') }}</div>
          </div>
          <div class="top-icons">
            <span @click="refreshAll">⟳</span>
          </div>
        </div>

        <!-- Overall Status -->
        <div class="card status-overview">
          <div class="status-title">{{ t('networkStatus.status_title') }}</div>
          <div class="status-badge" :style="{ backgroundColor: overallStatusColor }">
            {{ overallStatusText }}
          </div>
          <div class="status-desc">{{ t('networkStatus.last_update', { time: lastUpdateTime }) }}</div>
        </div>

        <!-- Wallet Connection -->
        <div class="card">
          <div class="card-title">{{ t('networkStatus.wallet_card_title') }}</div>
          <div class="connection-item">
            <div class="connection-left">
              <div class="connection-name">{{ t('networkStatus.wallet_name') }}</div>
              <div class="connection-details">
                <span>{{ walletStatusText }}</span>
                <span class="connection-address">{{ walletAddress }}</span>
              </div>
            </div>
            <div class="connection-right">
              <div class="connection-status" :style="{ color: walletStatusColor }">
                {{ walletStatus }}
              </div>
              <button 
                v-if="!walletStore.isConnected"
                class="connect-btn"
                @click="connectWallet">
                {{ t('common.import') }}
              </button>
            </div>
          </div>
        </div>

        <!-- 自有节点状态 (本地节点) -->
        <div class="card" v-if="nodeStatus">
          <div class="card-title">{{ t('networkStatus.self_node_title') }}</div>
          <div class="network-details">
            <div class="detail-row">
              <span>₿ Bitcoin Core</span>
              <span :style="{ color: nodeStatus.bitcoin.connected ? 'var(--green)' : 'var(--red)' }">
                {{ nodeStatus.bitcoin.connected ? (nodeStatus.bitcoin.ibd ? t('networkStatus.node_syncing', { p: nodeStatus.bitcoin.progress }) : t('networkStatus.node_synced')) : t('networkStatus.node_offline') }}
              </span>
            </div>
            <div class="detail-row" v-if="nodeStatus.bitcoin.connected">
              <span>  {{ t('mempool.block_height') }}</span>
              <span>{{ nodeStatus.bitcoin.blocks.toLocaleString() }} / {{ nodeStatus.bitcoin.headers.toLocaleString() }}</span>
            </div>
            <div class="detail-row">
              <span>🟧 DEMO</span>
              <span :style="{ color: nodeStatus.dex.connected ? 'var(--green)' : 'var(--red)' }">
                {{ nodeStatus.dex.connected ? t('networkStatus.dex_status', { v: nodeStatus.dex.version, h: nodeStatus.dex.height.toLocaleString() }) : t('networkStatus.node_offline') }}
              </span>
            </div>
            <div class="detail-row">
              <span>🪙 BRC-20</span>
              <span :style="{ color: nodeStatus.brc20.connected ? 'var(--green)' : 'var(--red)' }">
                {{ nodeStatus.brc20.connected ? (nodeStatus.brc20.blockHeight ? t('networkStatus.brc20_status_synced', { v: nodeStatus.brc20.dbVersion ?? '?', h: nodeStatus.brc20.blockHeight.toLocaleString() }) : t('networkStatus.brc20_status_waiting', { v: nodeStatus.brc20.dbVersion ?? '?' })) : t('networkStatus.node_offline') }}
              </span>
            </div>
          </div>
        </div>

        <!-- 链 & 节点健康 (演示数据) -->
        <div class="card" v-if="chainStatus">
          <div class="card-title">链 & 节点健康</div>
          <div class="network-details">
            <div class="detail-row">
              <span>L2 主网连接</span>
              <span :style="{ color: chainStatus.l2?.connected ? 'var(--green)' : 'var(--red)' }">
                {{ chainStatus.l2?.connected ? '已连接' : '离线' }}
              </span>
            </div>
            <div class="detail-row" v-if="chainStatus.l2">
              <span>链 / 区块高度</span>
              <span>{{ chainStatus.l2.chain }} · {{ (chainStatus.l2.height ?? 0).toLocaleString() }}</span>
            </div>
            <div class="detail-row">
              <span>节点数</span>
              <span>{{ chainStatus.multisig?.members ?? 0 }} 个</span>
            </div>
            <div class="detail-row">
              <span>违约 / 订阅</span>
              <span :style="{ color: (chainStatus.multisig?.breaches ?? 0) > 0 ? 'var(--red)' : 'var(--green)' }">
                违约 {{ chainStatus.multisig?.breaches ?? 0 }} · 订阅 {{ chainStatus.multisig?.subscriptions ?? 0 }}
              </span>
            </div>
          </div>
        </div>

        <!-- 本地闪电节点身份 (演示数据) -->
        <div class="card" v-if="peerInfo">
          <div class="card-title">本地闪电节点</div>
          <div class="network-details">
            <div class="detail-row">
              <span>监听状态</span>
              <span :style="{ color: peerInfo.listener_enabled ? 'var(--green)' : 'var(--red)' }">
                {{ peerInfo.listener_enabled ? '运行中' : '未监听' }} · {{ peerInfo.listen_addr }}
              </span>
            </div>
            <div class="detail-row">
              <span>通道库</span>
              <span :style="{ color: peerInfo.channel_db_enabled ? 'var(--green)' : 'var(--red)' }">
                {{ peerInfo.channel_db_enabled ? '已启用' : '未启用' }}
              </span>
            </div>
            <div class="detail-row" v-if="peerInfo.local_node_pub">
              <span>节点公钥</span>
              <span class="connection-address">{{ peerInfo.local_node_pub.slice(0, 10) }}…{{ peerInfo.local_node_pub.slice(-8) }}</span>
            </div>
          </div>
        </div>

        <!-- 演示网 (DEMO) -->
        <div class="card">
          <div class="card-title">{{ t('networkStatus.dex_card_title') }}</div>
          <div class="connection-item">
            <div class="connection-left">
              <div class="connection-name">{{ t('networkStatus.dex_card_desc') }}</div>
              <div class="connection-details">
                <span>{{ t('networkStatus.node_status_label', { status: dexNodeStatus }) }}</span>
                <span>{{ t('networkStatus.sync_height_label', { h: syncProgress }) }}</span>
              </div>
            </div>
            <div class="connection-right">
              <div class="connection-status" :style="{ color: dexStatusColor }">
                {{ dexStatusText }}
              </div>
              <button 
                v-if="!dexNetworkStore.isConnected && walletStore.isConnected"
                class="connect-btn"
                @click="connectDexNetwork"
                :disabled="dexNetworkStore.isLoading">
                {{ dexNetworkStore.isLoading ? t('networkStatus.connecting') : t('networkStatus.connect') }}
              </button>
            </div>
          </div>
          
          <div class="network-details">
            <div class="detail-row">
              <span>{{ t('wallet.mainnet_balance') }}</span>
              <span>{{ formattedMainnetBalance }} BTC</span>
            </div>
            <div class="detail-row">
              <span>{{ t('networkStatus.dex_balance') }}</span>
              <span>{{ formattedDexBalance }} DEMO</span>
            </div>
            <div class="detail-row">
              <span>{{ t('networkStatus.pending_transfers') }}</span>
              <span>{{ t('networkStatus.transfers_count', { n: pendingTransfersCount }) }}</span>
            </div>
          </div>
        </div>

        <!-- WebSocket Connection -->
        <div class="card">
          <div class="card-title">{{ t('networkStatus.rt_card_title') }}</div>
          <div class="connection-item">
            <div class="connection-left">
              <div class="connection-name">{{ t('networkStatus.rt_card_name') }}</div>
              <div class="connection-details">
                <span>{{ t('networkStatus.server_label', { url: webSocketUrl }) }}</span>
                <span>{{ t('networkStatus.last_update', { time: webSocketLastUpdate }) }}</span>
              </div>
            </div>
            <div class="connection-right">
              <div class="connection-status" :style="{ color: webSocketStatusColor }">
                {{ webSocketStatusText }}
              </div>
              <button 
                v-if="!webSocketStore.isConnected"
                class="connect-btn"
                @click="connectWebSocket"
                :disabled="webSocketStore.isConnecting">
                {{ webSocketStore.isConnecting ? t('networkStatus.connecting') : t('networkStatus.connect') }}
              </button>
            </div>
          </div>
          
          <div class="subscriptions">
            <div class="subscription-title">{{ t('networkStatus.subscription_title') }}</div>
            <div class="subscription-list">
              <div 
                v-for="sub in activeSubscriptions"
                :key="sub.type + (sub.pairId || '')"
                class="subscription-item">
                <div class="subscription-name">{{ getSubscriptionName(sub.type) }}</div>
                <div class="subscription-status">
                  <span class="subscription-dot" :style="{ backgroundColor: subscriptionDotColor(sub) }"></span>
                  {{ formatLastUpdate(sub.lastUpdate) }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Connection Statistics -->
        <div class="card">
          <div class="card-title">{{ t('networkStatus.stats_title') }}</div>
          <div class="stats-grid">
            <div class="stat-item">
              <div class="stat-value">{{ connectionUptime }}</div>
              <div class="stat-label">{{ t('networkStatus.stat_uptime') }}</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">{{ messageCount }}</div>
              <div class="stat-label">{{ t('networkStatus.stat_messages') }}</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">{{ subscriptionCount }}</div>
              <div class="stat-label">{{ t('networkStatus.stat_subscriptions') }}</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">{{ reconnectAttempts }}</div>
              <div class="stat-label">{{ t('networkStatus.stat_reconnects') }}</div>
            </div>
          </div>
        </div>

        <!-- Actions -->
        <div class="action-buttons">
          <button class="action-btn" @click="refreshAll">
            <div class="action-icon">⟳</div>
            <div class="action-text">{{ t('networkStatus.refresh_all') }}</div>
          </button>
          
          <button class="action-btn" @click="disconnectAll">
            <div class="action-icon">✕</div>
            <div class="action-text">{{ t('networkStatus.disconnect_all') }}</div>
          </button>
          
          <button class="action-btn" @click="goToTransfer">
            <div class="action-icon">⇄</div>
            <div class="action-text">{{ t('wallet.asset_transfer') }}</div>
          </button>
        </div>

        <!-- Error Log -->
        <div class="card" v-if="errorMessages.length > 0">
          <div class="card-title">{{ t('networkStatus.errors_title') }}</div>
          <div class="error-list">
            <div 
              v-for="(error, index) in errorMessages"
              :key="index"
              class="error-item">
              <div class="error-time">{{ formatErrorTime(error.timestamp) }}</div>
              <div class="error-text">{{ error.message }}</div>
            </div>
          </div>
          <button class="clear-btn" @click="clearErrors">{{ t('networkStatus.clear_errors') }}</button>
        </div>
      </div>

      <!-- Bottom nav is in App.vue -->
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { fmtTime } from '../utils/intlDate'

import { useWalletStore } from '@/stores/useWalletStore'
import { useDexNetworkStore } from '@/stores/useDexNetworkStore'
import { useWebSocketStore } from '@/stores/useWebSocketStore'
import * as nodeApi from '@/services/nodeApi'
import type { NodeStatus } from '@/services/nodeApi'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()

const goBack = () => {
  safeBack(router, route.name as string)
}
const walletStore = useWalletStore()
const dexNetworkStore = useDexNetworkStore()
const webSocketStore = useWebSocketStore()

// 自有节点状态
const nodeStatus = ref<NodeStatus | null>(null)

async function fetchNodeStatus() {
  try {
    nodeStatus.value = await nodeApi.getNodeStatus()
  } catch { /* 节点不可用 */ }
}

// 链状态 + 节点健康 (demo 不连后端, 数据保持空)
interface ChainStatus {
  l2?: { connected: boolean; height: number; bestHash: string; chain: string }
  multisig?: { members: number; breaches: number; subscriptions: number }
}
const chainStatus = ref<ChainStatus | null>(null)

// 本地闪电节点身份 (演示数据)
interface PeerInfo {
  channel_db_enabled: boolean
  listen_addr: string
  listener_enabled: boolean
  local_node_pub: string
  protocol: string
}
const peerInfo = ref<PeerInfo | null>(null)

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? ''

async function fetchChainAndPeer() {
  // [SAFETY-SCRUBBED] demo 不连任何真实链状态/节点端点, 直接保持空 (UI 显示离线).
  void API_BASE
  chainStatus.value = null
  peerInfo.value = null
}

// Error log
const errorMessages = ref<Array<{ message: string; timestamp: Date }>>([])

// Computed properties
const overallStatusText = computed(() => {
  if (!walletStore.isConnected) return t('networkStatus.status_no_wallet')
  if (!dexNetworkStore.isConnected) return t('networkStatus.status_btc_error')
  if (!webSocketStore.isConnected) return t('networkStatus.status_ws_error')
  return t('networkStatus.status_all_ok')
})

const overallStatusColor = computed(() => {
  if (!walletStore.isConnected) return 'var(--red)'
  if (!dexNetworkStore.isConnected) return 'var(--red)'
  if (!webSocketStore.isConnected) return 'var(--blue)'
  return 'var(--green)'
})

const lastUpdateTime = computed(() => {
  // 跟随 locale
  return fmtTime(Date.now(), { hour: '2-digit', minute: '2-digit', second: '2-digit' })
})

const walletStatusText = computed(() => {
  return walletStore.isConnected ? t('networkStatus.wallet_imported') : t('networkStatus.wallet_not_imported')
})

const walletStatusColor = computed(() => {
  return walletStore.isConnected ? 'var(--green)' : 'var(--red)'
})

const walletStatus = computed(() => {
  if (!walletStore.isConnected) return t('networkStatus.wallet_not_imported')
  return t('networkStatus.wallet_local')
})

const walletAddress = computed(() => {
  return walletStore.shortAddress || t('networkStatus.wallet_not_imported')
})

const dexStatusText = computed(() => {
  if (!dexNetworkStore.isConnected) return t('networkStatus.dot_disconnect')
  return dexNetworkStore.nodeStatus === 'syncing' ? t('networkStatus.dot_syncing') : t('networkStatus.dot_online')
})

const dexStatusColor = computed(() => {
  if (!dexNetworkStore.isConnected) return 'var(--red)'
  if (dexNetworkStore.nodeStatus === 'syncing') return 'var(--blue)'
  return 'var(--green)'
})

const dexNodeStatus = computed(() => {
  switch (dexNetworkStore.nodeStatus) {
    case 'online':  return t('networkStatus.dot_online')
    case 'offline': return t('networkStatus.dot_offline')
    case 'syncing': return t('networkStatus.dot_syncing')
    default:        return dexNetworkStore.nodeStatus
  }
})

const syncProgress = computed(() => {
  if (nodeStatus.value?.bitcoin.connected) {
    return `${nodeStatus.value.bitcoin.blocks.toLocaleString()} / ${nodeStatus.value.bitcoin.headers.toLocaleString()}`
  }
  return t('networkStatus.dot_disconnected')
})

const formattedMainnetBalance = computed(() => dexNetworkStore.formattedMainnetBalance)
const formattedDexBalance = computed(() => dexNetworkStore.formattedDexBalance)
const pendingTransfersCount = computed(() => dexNetworkStore.pendingTransfers.length)

const webSocketStatusText = computed(() => webSocketStore.connectionStatusText)
const webSocketStatusColor = computed(() => webSocketStore.connectionStatusColor)
const webSocketUrl = computed(() => {
  const url = webSocketStore.url
  return url.replace('wss://', '').replace('/ws', '')
})

const webSocketLastUpdate = computed(() => webSocketStore.formattedLastUpdate)

const activeSubscriptions = computed(() => webSocketStore.activeSubscriptions)
const subscriptionCount = computed(() => webSocketStore.subscriptionCount)

const connectionUptime = computed(() => {
  if (!webSocketStore.lastConnectedAt) return t('networkStatus.time_zero_min')
  
  const now = new Date()
  const diff = now.getTime() - webSocketStore.lastConnectedAt.getTime()
  const minutes = Math.floor(diff / 60000)
  
  if (minutes < 60) return t('networkStatus.time_minutes', { n: minutes })
  const hours = Math.floor(minutes / 60)
  return t('networkStatus.time_hours_minutes', { h: hours, m: minutes % 60 })
})

const messageCount = computed(() => webSocketStore.messageQueue.length)
const reconnectAttempts = computed(() => webSocketStore.connectionAttempts)

// Methods
const getSubscriptionName = (type: string) => {
  switch (type) {
    case 'orderbook':    return t('networkStatus.sub_orderbook')
    case 'trades':       return t('networkStatus.sub_trades')
    case 'ticker':       return t('networkStatus.sub_ticker')
    case 'user_orders':  return t('networkStatus.sub_user_orders')
    case 'user_balance': return t('networkStatus.sub_user_balance')
    default:             return type
  }
}

const subscriptionDotColor = (subscription: any) => {
  if (!subscription.lastUpdate) return 'var(--sub)'
  
  const now = new Date()
  const diff = now.getTime() - subscription.lastUpdate.getTime()
  const seconds = Math.floor(diff / 1000)
  
  if (seconds < 10) return 'var(--green)'
  if (seconds < 30) return 'var(--blue)'
  return 'var(--red)'
}

const formatLastUpdate = (timestamp: Date | null) => {
  if (!timestamp) return t('networkStatus.time_never')
  
  const now = new Date()
  const diff = now.getTime() - timestamp.getTime()
  const seconds = Math.floor(diff / 1000)
  
  if (seconds < 60) return t('networkStatus.time_seconds_ago', { n: seconds })
  return t('networkStatus.time_minutes_ago', { n: Math.floor(seconds / 60) })
}

const formatErrorTime = (timestamp: Date) => {
  return fmtTime(timestamp)
}

const connectWallet = () => {
  router.push('/wallet/import')
}

const connectDexNetwork = async () => {
  try {
    await dexNetworkStore.connectToNetwork()
  } catch (error) {
    errorMessages.value.unshift({
      message: t('networkStatus.err_btc_failed', { err: String(error) }),
      timestamp: new Date()
    })
  }
}

const connectWebSocket = async () => {
  try {
    await webSocketStore.connect()
  } catch (error) {
    errorMessages.value.unshift({
      message: t('networkStatus.err_ws_failed', { err: String(error) }),
      timestamp: new Date()
    })
  }
}

const refreshAll = async () => {
  await Promise.all([
    walletStore.getBalance(),
    dexNetworkStore.syncBalances(),
    webSocketStore.reconnect(),
    fetchNodeStatus(),
    fetchChainAndPeer(),
  ])
}

const disconnectAll = () => {
  webSocketStore.disconnect()
  dexNetworkStore.disconnectFromNetwork()
  // Note: We don't disconnect wallet as user might want to keep it connected
}

const goToTransfer = () => {
  router.push('/L2/transfer')
}

const clearErrors = () => {
  errorMessages.value = []
}

// Initialize
onMounted(() => {
  // Log any existing errors
  if (walletStore.error) {
    errorMessages.value.unshift({
      message: t('networkStatus.err_wallet', { err: String(walletStore.error) }),
      timestamp: new Date()
    })
  }
  
  if (dexNetworkStore.error) {
    errorMessages.value.unshift({
      message: t('networkStatus.err_btc', { err: String(dexNetworkStore.error) }),
      timestamp: new Date()
    })
  }
  
  if (webSocketStore.error) {
    errorMessages.value.unshift({
      message: t('networkStatus.err_ws', { err: String(webSocketStore.error) }),
      timestamp: new Date()
    })
  }

  // 拉取节点状态
  fetchNodeStatus()
  // 拉取链状态 + 节点健康 + 本地闪电节点身份 (演示数据)
  fetchChainAndPeer()
})
</script>

<style scoped>
.scope-network-status {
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

.scope-network-status * {
  box-sizing: border-box;
}

.scope-network-status {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: transparent;
  display: flex;
  width: 100%;
  height: 100%;
  width: 100%;
  height: 100%;
  justify-content: center;
  padding: 0;
  color: var(--text);
}

.scope-network-status .phone {
  width: 100%;
  min-height: 100%;
  background: var(--bg);
  
  overflow: hidden;
  
  position: relative;
}

.scope-network-status .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

.scope-network-status .content {
  padding: 10px 16px 104px;
}

.scope-network-status .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-network-status .topbar .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-network-status .back {
  font-size: var(--font-size-4xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
}

.scope-network-status .title {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  letter-spacing: -0.5px;
}

.scope-network-status .top-icons {
  display: flex;
  gap: 14px;
  font-size: var(--font-size-2xl);
  color: #333;
}

.scope-network-status .top-icons span {
  cursor: pointer;
}

.scope-network-status .card {
  background: var(--card);
  border-radius: 22px;
  border: 1px solid var(--line);
  padding: 16px 18px;
  margin-top: 16px;
}

.scope-network-status .card-title {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 10px;
  font-weight: 700;
}

.scope-network-status .status-overview {
  text-align: center;
  background: linear-gradient(135deg, #f8f9fa, #F5F5F5);
}

.scope-network-status .status-title {
  font-size: var(--font-size-lg);
  font-weight: 800;
  margin-bottom: 12px;
}

.scope-network-status .status-badge {
  display: inline-block;
  padding: 10px 20px;
  border-radius: 999px;
  color: white;
  font-size: var(--font-size-xl);
  font-weight: 900;
  margin-bottom: 8px;
}

.scope-network-status .status-desc {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-network-status .connection-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
}

.scope-network-status .connection-left {
  flex: 1;
}

.scope-network-status .connection-name {
  font-size: var(--font-size-lg);
  font-weight: 800;
  margin-bottom: 6px;
}

.scope-network-status .connection-details {
  font-size: var(--font-size-md);
  color: var(--sub);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.scope-network-status .connection-address {
  font-family: monospace;
}

.scope-network-status .connection-right {
  text-align: right;
}

.scope-network-status .connection-status {
  font-size: var(--font-size-lg);
  font-weight: 800;
  margin-bottom: 8px;
}

.scope-network-status .connect-btn {
  padding: 6px 12px;
  background: var(--blue);
  color: white;
  border: none;
  border-radius: 8px;
  font-size: var(--font-size-sm);
  font-weight: 700;
  cursor: pointer;
}

.scope-network-status .connect-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.scope-network-status .network-details {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #F5F5F5;
}

.scope-network-status .detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  font-size: var(--font-size-md);
}

.scope-network-status .detail-row span:first-child {
  color: var(--sub);
}

.scope-network-status .detail-row span:last-child {
  font-weight: 700;
}

.scope-network-status .subscriptions {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #F5F5F5;
}

.scope-network-status .subscription-title {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 8px;
  font-weight: 700;
}

.scope-network-status .subscription-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.scope-network-status .subscription-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
}

.scope-network-status .subscription-name {
  font-size: var(--font-size-md);
  font-weight: 700;
}

.scope-network-status .subscription-status {
  font-size: var(--font-size-sm);
  color: var(--sub);
  display: flex;
  align-items: center;
  gap: 6px;
}

.scope-network-status .subscription-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.scope-network-status .stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.scope-network-status .stat-item {
  text-align: center;
  padding: 12px;
  background: var(--soft);
  border-radius: 14px;
}

.scope-network-status .stat-value {
  font-size: var(--font-size-2xl);
  font-weight: 900;
  margin-bottom: 4px;
}

.scope-network-status .stat-label {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.scope-network-status .action-buttons {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-top: 16px;
}

.scope-network-status .action-btn {
  background: var(--soft);
  border: none;
  border-radius: 16px;
  padding: 16px 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-network-status .action-btn:hover {
  background: transparent;
}

.scope-network-status .action-icon {
  font-size: var(--font-size-3xl);
  margin-bottom: 8px;
}

.scope-network-status .action-text {
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.scope-network-status .error-list {
  max-height: 200px;
  overflow-y: auto;
  margin-bottom: 12px;
}

.scope-network-status .error-item {
  padding: 12px 0;
  border-top: 1px solid #F5F5F5;
}

.scope-network-status .error-item:first-child {
  border-top: none;
}

.scope-network-status .error-time {
  font-size: var(--font-size-sm);
  color: var(--sub);
  margin-bottom: 4px;
}

.scope-network-status .error-text {
  font-size: var(--font-size-md);
  color: #6d7481;
  line-height: 1.4;
}

.scope-network-status .clear-btn {
  width: 100%;
  padding: 10px;
  background: var(--soft);
  color: var(--text);
  border: none;
  border-radius: 12px;
  font-size: var(--font-size-md);
  font-weight: 700;
  cursor: pointer;
}

.scope-network-status .clear-btn:hover {
  background: transparent;
}
</style>