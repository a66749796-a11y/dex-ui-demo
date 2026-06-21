<template>
  <div class="scope-launchpool">
    <div class="phone">
      <div class="content">
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack">‹</div>
            <div class="title">列表展示 (演示)</div>
          </div>
        </div>

        <div class="demo-banner">演示 · 非真实募资 · 仅静态 UI 展示,数据为占位示例,不涉及任何资金</div>

        <div class="info-card">
          <div class="info-title">说明</div>
          <div class="info-body">
            本页为开源前端的纯展示页面,所有内容均为占位示例数据,
            不连接任何链上合约,不涉及任何认购、募集、资金托管或分配,
            仅用于演示界面布局与组件样式。
          </div>
        </div>

        <!-- Tabs (演示用筛选) -->
        <div class="tabs">
          <button :class="{ active: tab === 'active' }" @click="tab = 'active'">进行中</button>
          <button :class="{ active: tab === 'upcoming' }" @click="tab = 'upcoming'">即将开始</button>
          <button :class="{ active: tab === 'closed' }" @click="tab = 'closed'">已结束</button>
        </div>

        <!-- 演示聚合卡 (占位示例数据) -->
        <div class="stats-card" v-if="!loading && pools.length > 0">
          <div class="stat">
            <div class="num">{{ pools.length }}</div>
            <div class="lbl">示例条目总数</div>
          </div>
          <div class="stat">
            <div class="num">{{ totalRegistrations }}</div>
            <div class="lbl">示例条目数</div>
          </div>
          <div class="stat">
            <div class="num">{{ totalRewardSats.toLocaleString() }}</div>
            <div class="lbl">示例数值</div>
          </div>
        </div>

        <!-- Pool 列表 -->
        <div v-if="loading" class="loading">加载中...</div>
        <div v-else-if="filteredPools.length === 0" class="empty">
          {{ tab === 'active' ? '没有进行中的示例条目' : tab === 'upcoming' ? '没有即将开始的示例条目' : '没有已结束的示例条目' }}
        </div>
        <div v-else class="pool-list">
          <div v-for="p in filteredPools" :key="p.id" class="pool-item" @click="viewPool(p)">
            <div class="pool-head">
              <span class="pool-ticker">{{ p.ticker }}</span>
              <span class="pool-status" :class="p.status">{{ statusLabel(p.status) }}</span>
            </div>
            <div class="pool-body">
              <div class="pool-meta">
                <span>示例价格: {{ p.pricePerToken }} sat</span>
                <span>进度: {{ formatProgress(p.raised, p.target) }}</span>
              </div>
              <div class="progress-bar">
                <div class="progress-fill" :style="{ width: progressPercent(p.raised, p.target) + '%' }"></div>
              </div>
              <div class="pool-meta">
                <span>示例人数: {{ p.participants }}</span>
                <span>{{ p.timeRemaining }}</span>
              </div>
              <!-- 演示占位字段 -->
              <div v-if="p.rewardPoolSats !== undefined" class="pool-meta onchain-row">
                <span>示例数值A: {{ p.rewardPoolSats.toLocaleString() }} sat</span>
                <span>示例数值B: {{ p.registrationCount }}</span>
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
// [DEMO] 纯展示页:不连接任何链上合约,不涉及任何认购/募集/资金,仅用内置占位示例数据渲染 UI

const router = useRouter()
const goBack = () => router.back()

// 演示占位条目类型(仅用于 UI 渲染,字段均为示例数值)
interface LaunchPool {
  id: string
  ticker: string
  status: 'active' | 'upcoming' | 'closed'
  pricePerToken: number
  raised: number
  target: number
  participants: number
  timeRemaining: string
  contractUrl: string
  // 演示占位字段
  registrationCount?: number
  rewardPoolSats?: number
}

const tab = ref<'active' | 'upcoming' | 'closed'>('active')
const pools = ref<LaunchPool[]>([])
const loading = ref(false)
const error = ref('')

const filteredPools = computed(() => pools.value.filter(p => p.status === tab.value))

// 演示聚合:对占位示例数据做简单求和,仅用于 UI 展示
const totalRegistrations = computed(() =>
  pools.value.reduce((acc, p) => acc + (p.registrationCount || 0), 0)
)
const totalRewardSats = computed(() =>
  pools.value.reduce((acc, p) => acc + (p.rewardPoolSats || 0), 0)
)

async function loadPools() {
  loading.value = true
  error.value = ''
  try {
    // [DEMO] 纯展示页:不发起任何网络请求、不连接任何合约,返回内置占位示例数组
    pools.value = [
      {
        id: 'demo-pool-1',
        ticker: 'DEMO',
        status: 'active',
        pricePerToken: 120,
        raised: 6_500_000,
        target: 10_000_000,
        participants: 142,
        timeRemaining: '剩余 2 天 06:00',
        contractUrl: 'demo://launchpool/demo-pool-1',
        registrationCount: 142,
        rewardPoolSats: 880_000,
      },
      {
        id: 'demo-pool-2',
        ticker: 'MOCK',
        status: 'upcoming',
        pricePerToken: 80,
        raised: 0,
        target: 5_000_000,
        participants: 0,
        timeRemaining: '3 天后开始',
        contractUrl: 'demo://launchpool/demo-pool-2',
        registrationCount: 0,
        rewardPoolSats: 0,
      },
      {
        id: 'demo-pool-3',
        ticker: 'SAMPLE',
        status: 'closed',
        pricePerToken: 200,
        raised: 8_000_000,
        target: 8_000_000,
        participants: 320,
        timeRemaining: '已结束',
        contractUrl: 'demo://launchpool/demo-pool-3',
        registrationCount: 320,
        rewardPoolSats: 1_600_000,
      },
    ]
  } catch (e: any) {
    error.value = '加载示例数据失败: ' + (e?.message || String(e))
  } finally {
    loading.value = false
  }
}

// [DEMO] 纯展示页:无任何链上状态查询,占位示例数据已自带所有展示字段
async function refreshOnchainState() {
  return
}

function mapStatus(state: string): LaunchPool['status'] {
  if (state === 'open' || state === 'active') return 'active'
  if (state === 'pending' || state === 'upcoming') return 'upcoming'
  return 'closed'
}

function statusLabel(s: string) {
  return { active: '进行中', upcoming: '即将开始', closed: '已结束' }[s] || s
}

function progressPercent(raised: number, target: number) {
  if (target <= 0) return 0
  return Math.min(100, (raised / target) * 100)
}

function formatProgress(raised: number, target: number) {
  return `${raised.toLocaleString()} / ${target.toLocaleString()} sat`
}

function viewPool(p: LaunchPool) {
  router.push(`/launchpool/${p.id}`)
}

onMounted(loadPools)
</script>

<style scoped>
.scope-launchpool { min-height: 100vh; background: var(--color-bg); color: var(--color-text); }
.phone { max-width: 480px; margin: 0 auto; }
.content { padding: 16px; }
.topbar { display: flex; align-items: center; margin-bottom: 16px; }
.topbar .left { display: flex; align-items: center; gap: 12px; }
.back { font-size: 24px; cursor: pointer; }
.title { font-size: 18px; font-weight: 600; }
.demo-banner { background: rgba(247,147,26,0.12); border: 1px solid var(--color-primary, #f7931a);
               color: var(--color-primary, #f7931a); border-radius: 8px; padding: 10px 12px;
               font-size: 12px; line-height: 1.5; margin-bottom: 16px; text-align: center; }
.info-card, .pool-list, .error-card, .stats-card { background: var(--color-card); border-radius: 12px; padding: 16px; margin-bottom: 16px; }
.stats-card { display: flex; justify-content: space-around; }
.stat { text-align: center; }
.stat .num { font-size: 20px; font-weight: 700; }
.stat .lbl { font-size: 11px; color: var(--color-sub); margin-top: 2px; }
.onchain-row { color: #4caf50; font-size: 11px; }
.info-title { font-size: 14px; font-weight: 600; margin-bottom: 8px; }
.info-body { font-size: 13px; line-height: 1.6; color: var(--color-sub); }
.tabs { display: flex; gap: 4px; margin-bottom: 12px; }
.tabs button { flex: 1; padding: 8px; border: 1px solid var(--color-border, #ccc); border-radius: 6px;
               background: transparent; color: var(--color-sub); font-size: 13px; cursor: pointer; }
.tabs button.active { background: var(--color-primary, #f7931a); color: white; border-color: var(--color-primary, #f7931a); }
.empty, .loading { text-align: center; padding: 24px; color: var(--color-sub); font-size: 13px; }
.pool-list { display: flex; flex-direction: column; gap: 8px; }
.pool-item { padding: 12px; background: var(--color-bg); border-radius: 8px; cursor: pointer;
             border: 1px solid var(--color-border, #2a2a2a); }
.pool-head { display: flex; justify-content: space-between; margin-bottom: 8px; }
.pool-ticker { font-size: 15px; font-weight: 700; }
.pool-status { font-size: 11px; padding: 2px 8px; border-radius: 4px; }
.pool-status.active { background: #4caf50; color: white; }
.pool-status.upcoming { background: #2680c2; color: white; }
.pool-status.closed { background: #888; color: white; }
.pool-body { font-size: 12px; color: var(--color-sub); }
.pool-meta { display: flex; justify-content: space-between; margin-bottom: 6px; }
.progress-bar { height: 6px; background: var(--color-bg, #222); border-radius: 3px; overflow: hidden; margin-bottom: 6px; }
.progress-fill { height: 100%; background: linear-gradient(90deg, #f7931a, #ffb84d); transition: width 0.3s; }
.btn-primary { margin-top: 12px; width: 100%; padding: 12px; background: var(--color-primary, #f7931a);
               color: white; border: none; border-radius: 8px; font-size: 14px; cursor: pointer; }
.error-card { color: #e54; }
</style>
