<template>
  <div class="scope-tx-hash-detail">
    <div class="phone">

      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">交易哈希详情</div>
          </div>
          <div class="top-icons">
            <span @click="openExternal">↗</span>
          </div>
        </div>

        <!-- 介绍区域 -->
        <div class="intro">
          <div class="label">链上交易详情</div>
          <div class="big">用于查看某笔主网交易的状态、确认数、金额和地址流向</div>
          <div class="sub">适合承接搜索页里的交易哈希结果、账单页和历史记录页的链上详情入口。</div>
        </div>

        <!-- 交易哈希 -->
        <div class="card">
          <div class="card-title">{{ t('history.txid') }}</div>
          <div class="textarea">{{ txHash }}</div>
        </div>

        <!-- 状态信息 -->
        <div class="card">
          <div class="card-title">状态信息</div>
          <div class="grid2">
            <div class="metric">
              <div class="label">{{ t('wallet.current_state') }}</div>
              <div class="value">{{ txStatus }}</div>
            </div>
            <div class="metric">
              <div class="label">{{ t('history.confirmations') }}</div>
              <div class="value">{{ confirmations }}</div>
            </div>
            <div class="metric">
              <div class="label">交易时间</div>
              <div class="value">{{ txTime }}</div>
            </div>
            <div class="metric">
              <div class="label">{{ t('common.miner_fee') }}</div>
              <div class="value">{{ minerFee }}</div>
            </div>
          </div>
        </div>

        <!-- 收发信息 -->
        <div class="card">
          <div class="card-title">收发信息</div>
          <div class="grid2">
            <div class="metric">
              <div class="label">发送方</div>
              <div class="value">{{ senderAddress }}</div>
            </div>
            <div class="metric">
              <div class="label">接收方</div>
              <div class="value">{{ receiverAddress }}</div>
            </div>
            <div class="metric">
              <div class="label">{{ t('common.fiat_amount') }}</div>
              <div class="value">{{ amount }} {{ currency }}</div>
            </div>
            <div class="metric">
              <div class="label">链上类型</div>
              <div class="value">{{ txType }}</div>
            </div>
          </div>
        </div>

        <!-- 底部操作按钮 -->
        <div class="bottom-actions">
          <button class="btn light" @click="copyTxHash">复制 TxID</button>
          <button class="btn primary" @click="goBackToHistory">返回记录</button>
        </div>

        <!-- 底部安全区域 -->
        <div class="bottom-safe"></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { mempoolApiBase, txExplorerUrl } from '../utils/explorerUrl'
import { useT } from '@/i18n'

const { t } = useT()





const route = useRoute()
const router = useRouter()
const walletStore = useWalletStore()

// 状态数据
// 删 currentTime '17:36' / signalStrength '75' 假状态栏 (零引用死代码).

// 交易数据 — 默认占位, onMounted 拉真数据
// 路由路径是 /tx/:id, 兼容历史 ?txid= query
const txHash = ref(String(route.params.id ?? route.params.txid ?? route.query.txid ?? ''))
const txStatus = ref('加载中...')
const confirmations = ref('-')
const txTime = ref('-')
const minerFee = ref('-')
const senderAddress = ref('-')
const receiverAddress = ref('-')
const amount = ref('-')
const currency = ref('BTC')
const txType = ref('链上转账')

const truncate = (s: string) => s.length > 12 ? `${s.slice(0, 6)}...${s.slice(-4)}` : s
const fmt = (sats: number) => (sats / 1e8).toFixed(8)

/**
 * 解析 tx 所在 network.
 *
 * : 优先 txHistory 记录的 network (本地发送过的 tx 都有), 兜底
 * walletStore.network. 解决以下场景:
 *   - 用户在 mainnet 发 tx, 切到 testnet 后点击历史详情 → 原来查 testnet 404
 *   - 从外部粘贴 mainnet tx URL 但钱包在 testnet → 原来查 testnet 404
 */
async function resolveTxNetwork(txid: string): Promise<'livenet' | 'testnet' | 'signet'> {
  try {
    const { get } = await import('../services/txHistory')
    const rec = get(txid)
    if (rec?.network) return rec.network as 'livenet' | 'testnet' | 'signet'
  } catch { /* 静默 */ }
  return walletStore.network
}

const loadTx = async () => {
  if (!txHash.value) { txStatus.value = '无 txid'; return }
  try {
    // [SAFETY-SCRUBBED] demo 不连任何真实区块链浏览器 API (mempool.space)。
    // 原 fetch(`${mempoolApiBase(net)}/tx/...`) + /blocks/tip/height 已断开, 仅显示占位详情。
    const net = await resolveTxNetwork(txHash.value)
    void net; void mempoolApiBase; void fmt; void truncate
    confirmations.value = '0'
    txStatus.value = '演示模式 (未连真实链上数据)'
    txTime.value = '-'
    minerFee.value = '- BTC'
    senderAddress.value = '-'
    receiverAddress.value = '-'
    amount.value = '-'
  } catch (e: any) {
    txStatus.value = `加载失败: ${e?.message ?? e}`
  }
}
onMounted(loadTx)

// 导航方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const openExternal = async () => {
  if (!txHash.value) return
  // 打开外部区块链浏览器 (mempool.space 比 blockstream 信息更全)
  // : 按 tx 记录的 network 跳 (跨网场景仍跳对 subpath).
  //               兜底 walletStore.network (老记录 / 外部粘贴).
  const net = await resolveTxNetwork(txHash.value)
  window.open(txExplorerUrl(txHash.value, net), '_blank', 'noopener')
}

const copyTxHash = async () => {
  if (!txHash.value) return
  try {
    await navigator.clipboard.writeText(txHash.value)
    const { toast } = await import('../stores/useToastStore')
    toast.success('TxID 已复制')
  } catch (err) {
    console.error('复制失败:', err)
  }
}

const goBackToHistory = () => {
  router.push('/history')
}
</script>

<style scoped>
.scope-tx-hash-detail .phone {
  background: var(--color-bg);
  min-height: 100%;
  max-width: 380px;
  margin: 0 auto;
}

.scope-tx-hash-detail .status {
  height: var(--button-height-sm);
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 var(--space-xs) var(--space-xxs);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.scope-tx-hash-detail .content {
  padding: var(--space-sm) var(--space-sm) var(--space-2xl);
}

/* 顶部标题栏 */
.scope-tx-hash-detail .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  padding: var(--space-xs) 0 var(--space-sm);
}

.scope-tx-hash-detail .topbar .left {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.scope-tx-hash-detail .back {
  font-size: var(--font-size-4xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  user-select: none;
  padding: var(--space-xxs);
  border-radius: var(--radius-sm);
}

.scope-tx-hash-detail .back:active {
  background: var(--color-soft);
}

.scope-tx-hash-detail .title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
  letter-spacing: -0.5px;
}

.scope-tx-hash-detail .top-icons {
  display: flex;
  gap: var(--space-md);
  font-size: var(--font-size-2xl);
  color: var(--color-text);
}

.scope-tx-hash-detail .top-icons span {
  cursor: pointer;
  user-select: none;
  padding: var(--space-xxs);
  border-radius: var(--radius-sm);
}

.scope-tx-hash-detail .top-icons span:active {
  background: var(--color-soft);
}

/* (2026-05-12 ) 介绍区域 — 透明浅灰底 黑字+灰字 */
.scope-tx-hash-detail .intro {
  margin-top: var(--space-sm);
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: var(--radius-xl);
  padding: var(--space-md) var(--space-md) var(--space-sm);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.scope-tx-hash-detail .intro .label {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.scope-tx-hash-detail .intro .big {
  margin-top: var(--space-xs);
  font-size: var(--font-size-3xl);
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -0.5px;
}

.scope-tx-hash-detail .intro .sub {
  margin-top: var(--space-xs);
  font-size: var(--font-size-sm);
  line-height: 1.6;
  color: var(--sub);
}

/* 卡片 */
.scope-tx-hash-detail .card {
  margin-top: var(--space-md);
  background: var(--color-card);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-xl);
  padding: var(--space-md) var(--space-md) var(--space-md);
}

.scope-tx-hash-detail .card-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  margin-bottom: var(--space-xs);
}

/* 网格布局 */
.scope-tx-hash-detail .grid2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-sm) var(--space-sm);
}

.scope-tx-hash-detail .metric .label {
  font-size: var(--font-size-xs);
  color: var(--color-sub);
  margin-bottom: var(--space-xs);
}

.scope-tx-hash-detail .metric .value {
  font-size: var(--font-size-md);
  font-weight: 800;
  line-height: 1.45;
  word-break: break-word;
}

/* 文本区域 */
.scope-tx-hash-detail .textarea {
  min-height: 80px;
  border-radius: var(--radius-lg);
  background: var(--color-soft);
  padding: var(--space-sm);
  font-size: var(--font-size-md);
  line-height: 1.7;
  color: var(--color-sub);
  word-break: break-all;
  font-family: monospace;
}

/* 底部操作按钮 */
.scope-tx-hash-detail .bottom-actions {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  height: var(--space-2xl);
  background: var(--color-card);
  border-top: 1px solid var(--color-line);
  display: grid;
  grid-template-columns: 120px 1fr;
  align-items: center;
  gap: var(--space-sm);
  padding: 0 var(--space-md);
}

.scope-tx-hash-detail .btn {
  height: var(--button-height-xl);
  border: none;
  border-radius: var(--radius-md);
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
}

.scope-tx-hash-detail .btn.light {
  background: var(--color-soft);
  color: var(--color-text);
}

.scope-tx-hash-detail .btn.light:active {
  opacity: 0.8;
}

.scope-tx-hash-detail .btn.primary {
  background: var(--blue);
  color: white;
}

.scope-tx-hash-detail .btn.primary:active {
  opacity: 0.8;
}

/* 底部安全区域 */
.scope-tx-hash-detail .bottom-safe {
  height: calc(var(--space-2xl) * 2);
}
</style>