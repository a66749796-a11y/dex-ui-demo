<template>
  <div class="scope-vault">
    <div class="phone">
      <div class="content">
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack">‹</div>
            <div class="title">Vault 金库</div>
          </div>
        </div>

        <div class="info-card">
          <div class="info-title">怎么用</div>
          <div class="info-body">
            金库功能演示 · 无真实收益。本页仅展示金库列表与余额查询的界面结构,
            不涉及任何存款、放款、收益分发等真实操作,数据均为占位演示。
          </div>
        </div>

        <!-- 聚合卡 (演示数据) -->
        <div class="stats-card" v-if="!loading && vaults.length > 0">
          <div class="stat">
            <div class="num">{{ vaults.length }}</div>
            <div class="lbl">金库总数</div>
          </div>
          <div class="stat">
            <div class="num">{{ totalDeposited.toLocaleString() }}</div>
            <div class="lbl">总存款 (sat)</div>
          </div>
          <div class="stat">
            <div class="num">{{ totalPending.toLocaleString() }}</div>
            <div class="lbl">待提取 (sat)</div>
          </div>
        </div>

        <!-- 金库列表 -->
        <div v-if="loading" class="loading">加载中...</div>
        <div v-else-if="vaults.length === 0" class="empty">
          当前还没有金库合约 — 等部署
        </div>
        <div v-else class="vault-list">
          <div v-for="v in vaults" :key="v.contractUrl" class="vault-item">
            <div class="vault-head">
              <span class="vault-name">{{ v.name }}</span>
              <span class="vault-status" :class="v.status">{{ statusLabel(v.status) }}</span>
            </div>
            <div class="vault-body">
              <div class="vault-meta">
                <span>存款人: {{ v.depositorCount }}</span>
              </div>
              <div class="vault-meta">
                <span>总存款: {{ v.totalDeposited.toLocaleString() }} sat</span>
                <span>待提取: {{ v.pendingWithdraw.toLocaleString() }} sat</span>
              </div>
              <div class="vault-meta">
                <span>锁定块: {{ v.lockBlocks }}</span>
                <span>最低: {{ v.minDeposit.toLocaleString() }} sat</span>
              </div>
              <!-- 余额查询 (演示) -->
              <button class="btn-secondary" @click="onQueryBalance(v)">查我的余额</button>
              <div v-if="balanceMap[v.contractUrl]" class="my-balance">
                <div>余额: {{ balanceMap[v.contractUrl].balance.toLocaleString() }} sat</div>
                <div v-if="balanceMap[v.contractUrl].lockedUntil > 0">
                  锁定至 block: {{ balanceMap[v.contractUrl].lockedUntil }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 地址表单 (查余额用) -->
        <div class="info-card addr-card">
          <div class="info-title">查询地址</div>
          <input v-model="queryAddr" placeholder="输入 DEMO 地址查余额" />
          <div class="addr-hint">点上方金库 [查我的余额] 按此地址查</div>
        </div>

        <div v-if="error" class="error-card">{{ error }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
// : wire contractFamilies.ts 真 vaultState + vaultBalance
import {
  vaultState, vaultBalance,
  type VaultBalanceResp,
} from '../api/contractFamilies'

const router = useRouter()
const goBack = () => router.back()

interface Vault {
  contractUrl: string
  name: string
  status: string
  totalDeposited: number
  pendingWithdraw: number
  yieldRateBps: number
  lockBlocks: number
  minDeposit: number
  maxDeposit: number
  depositorCount: number
}

const API_BASE = import.meta.env.VITE_API_BASE || '/demo-api'

const vaults = ref<Vault[]>([])
const loading = ref(false)
const error = ref('')
const queryAddr = ref('')
const balanceMap = ref<Record<string, VaultBalanceResp>>({})

const totalDeposited = computed(() =>
  vaults.value.reduce((acc, v) => acc + v.totalDeposited, 0)
)
const totalPending = computed(() =>
  vaults.value.reduce((acc, v) => acc + v.pendingWithdraw, 0)
)

async function loadVaults() {
  loading.value = true
  error.value = ''
  try {
    // [SAFETY-SCRUBBED] demo 不连任何真实后端/索引器, 不查真实已部署金库合约。
    // 原 fetch(`${API_BASE}/contract/deployed?template=vault`) + vaultState() 已断开。
    void API_BASE; void vaultState
    vaults.value = []
  } catch (e: any) {
    error.value = '加载金库失败: ' + (e?.message || String(e))
  } finally {
    loading.value = false
  }
}

async function onQueryBalance(v: Vault) {
  if (!queryAddr.value) {
    error.value = '请先在下方填地址'
    return
  }
  try {
    const r = await vaultBalance(v.contractUrl, queryAddr.value)
    balanceMap.value[v.contractUrl] = r
    error.value = ''
  } catch (e: any) {
    error.value = '查询余额失败: ' + (e?.message || String(e))
  }
}

function statusLabel(s: string) {
  return { running: '运行中', paused: '暂停', closed: '已关闭' }[s] || s
}

onMounted(loadVaults)
</script>

<style scoped>
.scope-vault { min-height: 100vh; background: var(--color-bg); color: var(--color-text); }
.phone { max-width: 480px; margin: 0 auto; }
.content { padding: 16px; }
.topbar { display: flex; align-items: center; margin-bottom: 16px; }
.topbar .left { display: flex; align-items: center; gap: 12px; }
.back { font-size: 24px; cursor: pointer; }
.title { font-size: 18px; font-weight: 600; }
.info-card, .vault-list, .error-card, .stats-card, .addr-card {
  background: var(--color-card); border-radius: 12px; padding: 16px; margin-bottom: 16px;
}
.info-title { font-size: 14px; font-weight: 600; margin-bottom: 8px; }
.info-body { font-size: 13px; line-height: 1.6; color: var(--color-sub); }
.stats-card { display: flex; justify-content: space-around; }
.stat { text-align: center; }
.stat .num { font-size: 20px; font-weight: 700; }
.stat .lbl { font-size: 11px; color: var(--color-sub); margin-top: 2px; }
.empty, .loading { text-align: center; padding: 24px; color: var(--color-sub); font-size: 13px; }
.vault-list { display: flex; flex-direction: column; gap: 8px; }
.vault-item { padding: 12px; background: var(--color-bg); border-radius: 8px;
              border: 1px solid var(--color-border, #2a2a2a); }
.vault-head { display: flex; justify-content: space-between; margin-bottom: 8px; }
.vault-name { font-size: 15px; font-weight: 700; }
.vault-status { font-size: 11px; padding: 2px 8px; border-radius: 4px; background: #4caf50; color: white; }
.vault-status.paused { background: #f7931a; }
.vault-status.closed { background: #888; }
.vault-body { font-size: 12px; color: var(--color-sub); }
.vault-meta { display: flex; justify-content: space-between; margin-bottom: 6px; }
.btn-secondary { padding: 6px 12px; border: 1px solid var(--color-border, #ccc); border-radius: 6px;
                 background: transparent; color: var(--color-text); font-size: 12px; cursor: pointer; margin-top: 6px; }
.my-balance { margin-top: 8px; padding: 8px; background: var(--color-card); border-radius: 6px;
              font-size: 12px; color: var(--color-text); line-height: 1.6; }
.addr-card input { width: 100%; padding: 8px; border: 1px solid var(--color-border, #ccc);
                   border-radius: 6px; background: var(--color-bg); color: var(--color-text); font-size: 12px; }
.addr-hint { font-size: 11px; color: var(--color-sub); margin-top: 6px; }
.error-card { color: #e54; }
</style>
