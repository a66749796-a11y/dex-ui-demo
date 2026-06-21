<template>
  <div class="scope-recycle">
    <div class="phone">
      <div class="content">
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack">‹</div>
            <div class="title">回收</div>
          </div>
        </div>

        <div class="info-card">
          <div class="info-title">怎么用</div>
          <div class="info-body">
            示例回收合约,用于演示 BRC-20 / Runes 代币回收流程。将弃用代币
            发送到指定地址,合约按设定比例返还奖励 (sat) 到回收人。
            本页为开源演示版,数据与合约均为占位示例。
          </div>
        </div>

        <!-- : 真链上聚合卡 (recycleState 真合) -->
        <div class="stats-card" v-if="!loading && recycles.length > 0">
          <div class="stat">
            <div class="num">{{ recycles.length }}</div>
            <div class="lbl">回收合约数</div>
          </div>
          <div class="stat">
            <div class="num">{{ totalRecycled }}</div>
            <div class="lbl">回收次数</div>
          </div>
          <div class="stat">
            <div class="num">{{ totalRewardPaid.toLocaleString() }}</div>
            <div class="lbl">已发奖励 (sat)</div>
          </div>
        </div>

        <!-- 回收合约列表 -->
        <div v-if="loading" class="loading">加载中...</div>
        <div v-else-if="recycles.length === 0" class="empty">
          当前还没有回收合约 — 等部署
        </div>
        <div v-else class="recycle-list">
          <div v-for="r in recycles" :key="r.contractUrl" class="recycle-item">
            <div class="recycle-head">
              <span class="recycle-name">{{ r.name }}</span>
              <span class="recycle-status" :class="r.status">{{ statusLabel(r.status) }}</span>
            </div>
            <div class="recycle-body">
              <div class="recycle-meta">
                <span>回收次数: {{ r.recycledCount }}</span>
                <span>奖励比例: {{ (r.rewardBps / 100).toFixed(2) }}%</span>
              </div>
              <div class="recycle-meta">
                <span>回收量: {{ r.recycledSats.toLocaleString() }} sat</span>
                <span>已发奖励: {{ r.rewardPaidSats.toLocaleString() }} sat</span>
              </div>
              <div class="recycle-meta burn-row">
                <span>燃烧地址: </span>
                <span class="burn-addr">{{ r.burnAddress }}</span>
              </div>
            </div>
          </div>
        </div>

        <div v-if="error" class="error-card">{{ error }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
// : wire contractFamilies.ts 真 recycleState
import { recycleState } from '../api/contractFamilies'

const router = useRouter()
const goBack = () => router.back()

interface RecycleContract {
  contractUrl: string
  name: string
  status: string
  recycledCount: number
  recycledSats: number
  rewardBps: number
  rewardPaidSats: number
  burnAddress: string
}

const API_BASE = import.meta.env.VITE_API_BASE || '/demo-api'

const recycles = ref<RecycleContract[]>([])
const loading = ref(false)
const error = ref('')

const totalRecycled = computed(() =>
  recycles.value.reduce((acc, r) => acc + r.recycledCount, 0)
)
const totalRewardPaid = computed(() =>
  recycles.value.reduce((acc, r) => acc + r.rewardPaidSats, 0)
)

async function loadRecycles() {
  loading.value = true
  error.value = ''
  try {
    // [SAFETY-SCRUBBED] demo 不连任何真实后端/索引器, 不查真实已部署合约。
    // 原 fetch(`${API_BASE}/contract/deployed?template=recycle`) + recycleState() 已断开。
    void API_BASE; void recycleState
    recycles.value = []
  } catch (e: any) {
    error.value = '加载回收合约失败: ' + (e?.message || String(e))
  } finally {
    loading.value = false
  }
}

function statusLabel(s: string) {
  return { running: '运行中', paused: '暂停', closed: '已关闭' }[s] || s
}

onMounted(loadRecycles)
</script>

<style scoped>
.scope-recycle { min-height: 100vh; background: var(--color-bg); color: var(--color-text); }
.phone { max-width: 480px; margin: 0 auto; }
.content { padding: 16px; }
.topbar { display: flex; align-items: center; margin-bottom: 16px; }
.topbar .left { display: flex; align-items: center; gap: 12px; }
.back { font-size: 24px; cursor: pointer; }
.title { font-size: 18px; font-weight: 600; }
.info-card, .recycle-list, .error-card, .stats-card {
  background: var(--color-card); border-radius: 12px; padding: 16px; margin-bottom: 16px;
}
.info-title { font-size: 14px; font-weight: 600; margin-bottom: 8px; }
.info-body { font-size: 13px; line-height: 1.6; color: var(--color-sub); }
.stats-card { display: flex; justify-content: space-around; }
.stat { text-align: center; }
.stat .num { font-size: 20px; font-weight: 700; }
.stat .lbl { font-size: 11px; color: var(--color-sub); margin-top: 2px; }
.empty, .loading { text-align: center; padding: 24px; color: var(--color-sub); font-size: 13px; }
.recycle-list { display: flex; flex-direction: column; gap: 8px; }
.recycle-item { padding: 12px; background: var(--color-bg); border-radius: 8px;
                border: 1px solid var(--color-border, #2a2a2a); }
.recycle-head { display: flex; justify-content: space-between; margin-bottom: 8px; }
.recycle-name { font-size: 15px; font-weight: 700; }
.recycle-status { font-size: 11px; padding: 2px 8px; border-radius: 4px; background: #4caf50; color: white; }
.recycle-status.paused { background: #f7931a; }
.recycle-status.closed { background: #888; }
.recycle-body { font-size: 12px; color: var(--color-sub); }
.recycle-meta { display: flex; justify-content: space-between; margin-bottom: 6px; }
.burn-row { font-size: 11px; color: #888; }
.burn-addr { font-family: monospace; }
.error-card { color: #e54; }
</style>
