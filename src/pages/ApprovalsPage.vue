<!--
  ApprovalsPage.vue — ERC-20 授权管理 (授权管理).

  路由: /wallet/approvals
   - 列出当前链下用户所有 active ERC-20 approve
   - 显示: token / spender / allowance (Unlimited 红标)
   - 一键 revoke (approve(spender, 0))

  数据源: approvalsService.listApprovals (eth_getLogs Approval 事件)
-->
<template>
  <div class="ap-page">
    <header class="ap-top">
      <button class="ap-back" @click="goBack">‹</button>
      <h1 class="ap-title">代币授权管理</h1>
      <button class="ap-refresh" @click="loadApprovals" :disabled="loading">
        <span v-if="loading">⌛</span>
        <span v-else>↻</span>
      </button>
    </header>

    <PullToRefresh :on-refresh="onPullRefresh">
    <!-- 链筛选 chips -->
    <div class="ap-chains">
      <span
        v-for="c in supportedChains"
        :key="c.id"
        class="ap-chain-chip"
        :class="{ active: activeChainId === c.id }"
        @click="setChain(c.id)">
        {{ c.shortName ?? c.name }}
        <i v-if="c.id in countByChain" class="ap-count-badge">{{ countByChain[c.id] }}</i>
      </span>
    </div>

    <!-- 警告提示 -->
    <div class="ap-info">
      <span>🛡️</span>
      <span class="ap-info-text">
        授权过的 spender 可在合约被攻破时取走你的全部 token. 建议定期撤销不需要的授权.
      </span>
    </div>

    <!-- 加载中 (: Skeleton 骨架屏) -->
    <div v-if="loading" class="ap-loading-sk">
      <div v-for="n in 3" :key="n" class="ap-sk-card">
        <div class="ap-sk-row">
          <Skeleton width="40%" height="14px" />
          <Skeleton width="24%" height="12px" />
        </div>
        <Skeleton width="80%" height="11px" style="margin-top:8px" />
        <Skeleton width="100%" height="36px" rounded="8px" style="margin-top:12px" />
      </div>
    </div>

    <!-- 列表 -->
    <div v-else-if="approvals.length > 0" class="ap-list">
      <div
        v-for="(item, i) in approvals"
        :key="i"
        class="ap-item"
        :class="{ 'unlimited': item.isUnlimited }">
        <div class="ap-row">
          <div class="ap-info-block">
            <div class="ap-token">{{ item.tokenSymbol || shortAddr(item.tokenContract) }}</div>
            <div class="ap-spender">spender: {{ item.spenderName || shortAddr(item.spender) }}</div>
          </div>
          <div class="ap-allowance">
            <span v-if="item.isUnlimited" class="ap-unlimited-badge">∞ 无限</span>
            <span v-else>{{ formatAllowance(item.allowance, item.decimals) }}</span>
          </div>
        </div>
        <div class="ap-actions">
          <a
            :href="getExplorer(item.spender)"
            target="_blank"
            class="ap-action ap-link">
            查看 spender ↗
          </a>
          <button
            class="ap-action ap-revoke"
            :disabled="item.revoking"
            @click="onRevoke(item)">
            {{ item.revoking ? '撤销中...' : '撤销授权' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 空 (统一 EmptyState — 这里 list 表"安全无授权") -->
    <EmptyState
      v-else
      preset="list"
      title="该链下未发现 active 授权"
      desc="尚未对任何 dapp 授权 ERC-20, 资产相对安全"
    />
    </PullToRefresh>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useChainStore } from '../stores/useChainStore'
import { toast } from '../stores/useToastStore'
import { listApprovals, revokeApproval, type ApprovalRecord } from '../services/approvalsService'
import EmptyState from '@/components/EmptyState.vue'
import PullToRefresh from '@/components/PullToRefresh.vue'
import Skeleton from '@/components/Skeleton.vue'
import { useModal } from '@/composables/useModal'

const modal = useModal()
const router = useRouter()
const route = useRoute()
const chainStore = useChainStore()

interface ApprovalItem extends ApprovalRecord {
  tokenSymbol?: string
  decimals?: number
  spenderName?: string
  revoking?: boolean
}

const loading = ref(false)
const approvals = ref<ApprovalItem[]>([])
const activeChainId = ref<string>(chainStore.activeChainId)

const supportedChains = computed(() =>
  chainStore.allChains.filter(c => c.kind === 'evm')
)

const countByChain = ref<Record<string, number>>({})

function setChain(chainId: string) {
  activeChainId.value = chainId
  loadApprovals()
}

const explorerBaseByChain: Record<string, string> = {
  ethereum:  'https://etherscan.io',
  bsc:       'https://bscscan.com',
  polygon:   'https://polygonscan.com',
  arbitrum:  'https://arbiscan.io',
  optimism:  'https://optimistic.etherscan.io',
  base:      'https://basescan.org',
  avalanche: 'https://snowtrace.io',
}
function getExplorer(addr: string): string {
  const base = explorerBaseByChain[activeChainId.value] ?? 'https://etherscan.io'
  return `${base}/address/${addr}`
}

function shortAddr(a: string): string {
  if (!a) return ''
  return `${a.slice(0, 6)}…${a.slice(-4)}`
}

function formatAllowance(rawStr: string, decimals?: number): string {
  if (!rawStr) return '0'
  if (!decimals) return BigInt(rawStr).toString()
  const human = Number(BigInt(rawStr)) / (10 ** decimals)
  if (human < 0.0001) return '< 0.0001'
  return human.toLocaleString('en-US', { maximumFractionDigits: 6 })
}

async function onPullRefresh() {
  await loadApprovals()
}

async function loadApprovals() {
  if (loading.value) return
  loading.value = true
  approvals.value = []
  try {
    const evmSvc = await import('../wallet/evm/evmService')
    const myAddr = evmSvc.getAddress()
    if (!myAddr) {
      toast.error('请先解锁 EVM 钱包')
      loading.value = false
      return
    }
    const records = await listApprovals(activeChainId.value, myAddr)
    // 异步获取 token symbol/decimals
    const enriched: ApprovalItem[] = await Promise.all(records.map(async (r) => {
      let tokenSymbol = ''
      let decimals: number | undefined
      try {
        const symHex = await evmSvc.callContract(activeChainId.value, r.tokenContract, '0x95d89b41')
        const decHex = await evmSvc.callContract(activeChainId.value, r.tokenContract, '0x313ce567')
        if (decHex && decHex !== '0x') decimals = parseInt(decHex, 16)
        if (symHex && symHex !== '0x') tokenSymbol = decodeAbiString(symHex)
      } catch { /* keep raw contract */ }
      return { ...r, tokenSymbol, decimals }
    }))
    approvals.value = enriched
    countByChain.value[activeChainId.value] = enriched.length
  } catch (err: any) {
    toast.error(`扫描失败: ${err.message ?? err}`)
  } finally {
    loading.value = false
  }
}

function decodeAbiString(hex: string): string {
  if (!hex || hex === '0x') return ''
  const clean = hex.replace('0x', '')
  if (clean.length < 128) {
    let s = ''
    for (let i = 0; i < clean.length; i += 2) {
      const b = parseInt(clean.substr(i, 2), 16)
      if (b > 0) s += String.fromCharCode(b)
    }
    return s.replace(/\0+$/, '').trim()
  }
  const len = parseInt(clean.slice(64, 128), 16)
  const dataHex = clean.slice(128, 128 + len * 2)
  let str = ''
  for (let i = 0; i < dataHex.length; i += 2) {
    str += String.fromCharCode(parseInt(dataHex.substr(i, 2), 16))
  }
  return str
}

async function onRevoke(item: ApprovalItem) {
  const ok = await modal.confirmSimple({
    title: '撤销代币授权',
    message:
      `确认撤销「${item.tokenSymbol}」对 spender ${shortAddr(item.spender)} 的授权?\n` +
      `会发起一笔 approve(spender, 0) 链上交易, 需要支付 gas.`,
    confirmText: '确认撤销',
    danger: true,
  })
  if (!ok) return
  item.revoking = true
  try {
    const r = await revokeApproval(item.chainId, item.tokenContract, item.spender)
    toast.success(`已发起撤销, tx ${r.txHash.slice(0, 10)}…`)
    // 删除本地条目 (实际链上需等确认, 这里乐观更新)
    approvals.value = approvals.value.filter(a => a !== item)
  } catch (err: any) {
    toast.error(`撤销失败: ${err.message?.slice(0, 80) ?? err}`)
  } finally {
    item.revoking = false
  }
}

function goBack() {
  safeBack(router, route.name as string)
}

onMounted(loadApprovals)
</script>

<style scoped>
.ap-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}

.ap-top {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0 16px;
}
.ap-back {
  background: none; border: none;
  font-size: 28px;
  color: var(--text);
  cursor: pointer;
  width: 32px; height: 32px;
}
.ap-title {
  flex: 1;
  font-size: 18px;
  font-weight: 700;
  margin: 0;
}
.ap-refresh {
  width: 32px; height: 32px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 8px;
  color: var(--sub);
  font-size: 16px;
  cursor: pointer;
}

.ap-chains {
  display: flex; gap: 8px;
  overflow-x: auto;
  margin-bottom: 12px;
  padding: 4px 0;
}
.ap-chain-chip {
  flex-shrink: 0;
  padding: 6px 12px;
  border-radius: 16px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  font-size: 12px;
  cursor: pointer;
  position: relative;
}
.ap-chain-chip.active {
  background: var(--orange, #f7931a);
  color: #fff;
  border-color: var(--orange);
}
.ap-count-badge {
  margin-left: 4px;
  font-size: 10px;
  background: rgba(255,255,255,0.2);
  padding: 1px 5px;
  border-radius: 8px;
}

.ap-info {
  display: flex; gap: 8px;
  background: rgba(247, 147, 26, 0.08);
  border: 1px solid rgba(247, 147, 26, 0.3);
  padding: 10px 12px;
  border-radius: 8px;
  margin-bottom: 16px;
}
.ap-info-text {
  font-size: 12px;
  line-height: 1.5;
  color: var(--orange, #f7931a);
}

.ap-empty {
  text-align: center;
  padding: 40px 20px;
  color: var(--sub);
}
/*  Skeleton 列表骨架 */
.ap-loading-sk {
  display: flex; flex-direction: column; gap: 10px;
  padding: 12px 14px;
}
.ap-sk-card {
  background: var(--card, #fff);
  border-radius: 12px;
  padding: 14px;
  border: 1px solid var(--line, #e6e8ee);
}
.ap-sk-row { display: flex; justify-content: space-between; align-items: center; }
.ap-empty-icon { font-size: 48px; }
.ap-empty-title { font-size: 16px; font-weight: 600; margin: 8px 0 4px; color: var(--text); }
.ap-empty-sub { font-size: 12px; }

.ap-list { display: flex; flex-direction: column; gap: 10px; }
.ap-item {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 12px;
  padding: 12px 14px;
}
.ap-item.unlimited {
  border-color: rgba(244, 91, 115, 0.5);
  background: rgba(244, 91, 115, 0.04);
}
.ap-row {
  display: flex; justify-content: space-between;
  margin-bottom: 10px;
}
.ap-info-block { flex: 1; }
.ap-token {
  font-size: 15px; font-weight: 700;
  color: var(--text);
}
.ap-spender {
  font-size: 11px;
  font-family: monospace;
  color: var(--sub);
  margin-top: 2px;
}
.ap-allowance {
  font-size: 13px;
  font-weight: 600;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.ap-unlimited-badge {
  background: rgba(244, 91, 115, 0.15);
  color: #F45B73;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 700;
}
.ap-actions { display: flex; gap: 8px; }
.ap-action {
  flex: 1;
  padding: 7px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  cursor: pointer;
  border: none;
  text-decoration: none;
}
.ap-link {
  background: var(--card, #2a2a30);
  color: var(--text);
}
.ap-revoke {
  background: #F45B73;
  color: #fff;
}
.ap-revoke:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
