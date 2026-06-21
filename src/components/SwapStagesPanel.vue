<!--
  SwapStagesPanel.vue — 订单进度卡 (用户友好版)

  显示用户视角的订单进度 5 步: 提交 → 上链确认 → 撮合中 → 资金结算 → 完成

  Props:
    - contractUrl: string (必填) — 订单编号 (内部标识, 对外只展示编号)
    - summary?: SwapOrderSummary — 可选, 已有的订单摘要 (避免 fetch 前空闪)
    - autoRefreshMs?: number = 8000 — 进行中订单的轮询间隔, ≤0 关闭

  展示原则:
    所有面向用户的文案只用通用术语, 不出现任何底层技术名词.
    用户看到的就是普通订单进度: 提交 → 上链 → 成交 → 结算 → 完成.

  数据流:
    1. mount 立即调 api.getContractState(contractUrl)
    2. status==='open' 时启动 autoRefreshMs 轮询; 关闭/过期/卸载时停
    3. 父组件可通过 ref.refresh() 强刷
-->
<template>
  <div class="stages-card">
    <div class="stages-head">
      <h2>订单进度 <span class="mono small">#{{ shortContract(contractUrl) }}</span></h2>
      <button class="btn-secondary sm" :disabled="loading" @click="refresh">
        {{ loading ? '更新中…' : '刷新' }}
      </button>
    </div>
    <ol class="stages">
      <li
        v-for="(s, i) in stages"
        :key="s.key"
        class="stage"
        :data-phase="s.phase"
      >
        <div class="stage-idx">{{ i + 1 }}</div>
        <div class="stage-body">
          <div class="stage-title">
            <span>{{ s.title }}</span>
            <span class="stage-phase" :data-phase="s.phase">{{ phaseLabel(s.phase) }}</span>
          </div>
          <div class="stage-desc">{{ s.desc }}</div>
          <div v-if="s.meta" class="stage-meta mono">{{ s.meta }}</div>
        </div>
      </li>
    </ol>
    <!--
      底部: 订单编号 (可复制) + 区块浏览器入口.
      用户需求 2026-05-12 "记录可以做到 DEMO 区块浏览器自己查询" — 想看链上原始数据的用户
      可以复制订单编号去自己的浏览器查; 也可直接点跳到 EXPLORER_BASE.
    -->
    <div class="order-id-bar">
      <div class="order-id-line">
        <span class="lbl">订单编号</span>
        <span class="mono small id-value" :title="contractUrl">{{ shortContract(contractUrl) }}</span>
        <button class="copy-btn" :title="copied ? '已复制' : '复制'" @click="copyContractId">
          {{ copied ? '✓' : '复制' }}
        </button>
      </div>
      <a
        v-if="explorerUrl"
        :href="explorerUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="explorer-link"
      >在区块浏览器查询 ↗</a>
    </div>
    <div v-if="errMsg" class="err">{{ errMsg }}</div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { api, type SwapOrderSummary, type SwapState, type ContractStateResp } from '@/api/backend'

interface Props {
  contractUrl: string
  summary?: SwapOrderSummary | null
  autoRefreshMs?: number
}
const props = withDefaults(defineProps<Props>(), {
  summary: null,
  autoRefreshMs: 8000,
})

type StagePhase = 'pending' | 'active' | 'done' | 'skipped'
interface Stage {
  key: string
  title: string
  desc: string
  phase: StagePhase
  meta?: string
}

const loading = ref(false)
const errMsg = ref('')
const state = ref<SwapState | null>(null)
const status = ref<string>('')

// 复制订单编号 — clipboard 失败时 fallback 到选中文本
const copied = ref(false)
async function copyContractId() {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(props.contractUrl)
    } else {
      // legacy fallback: 用临时 textarea
      const ta = document.createElement('textarea')
      ta.value = props.contractUrl
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    copied.value = true
    setTimeout(() => { copied.value = false }, 1600)
  } catch (e) {
    errMsg.value = '复制失败, 请手动选中订单编号'
  }
}

// 区块浏览器入口 — 用 VITE_EXPLORER_BASE.
// [SAFETY-SCRUBBED] 原默认指向真实 mempool.space/signet, 改为占位 example.invalid.
const explorerUrl = computed<string | null>(() => {
  const raw = (import.meta.env.VITE_EXPLORER_BASE as string | undefined) ?? 'https://example.invalid'
  const base = raw.replace(/\/$/, '')
  if (!base) return null
  // 仅允许 https/http/相对路径, 防 javascript: 注入
  if (!/^https?:\/\/[^\s<>"'`]+$/i.test(base) && !/^\/[^\s<>"'`]*$/.test(base)) return null
  return base
})

function formatAmt(n: number | undefined | null): string {
  if (n == null || !isFinite(n)) return '—'
  if (n >= 1e8) return (n / 1e8).toFixed(8) + ' BTC'
  return n.toLocaleString()
}
function shortContract(s: string): string {
  if (!s) return ''
  if (s.length < 24) return s
  return s.slice(0, 12) + '…' + s.slice(-8)
}
function phaseLabel(p: StagePhase): string {
  switch (p) {
    case 'done': return '已完成'
    case 'active': return '进行中'
    case 'skipped': return '已跳过'
    default: return '等待中'
  }
}

async function refresh() {
  if (!props.contractUrl) return
  loading.value = true
  errMsg.value = ''
  try {
    const r: ContractStateResp = await api.getContractState(props.contractUrl)
    status.value = r.status
    state.value = (r.state as SwapState) || null
  } catch (e: any) {
    errMsg.value = '刷新状态失败: ' + (e?.message || String(e))
  } finally {
    loading.value = false
  }
}

const stages = computed<Stage[]>(() => {
  const o = props.summary
  // summary 缺时, 用 state 兜底渲染 (但少了 sellAsset/buyAsset 文案)
  const sellAsset = o?.sellAsset || state.value?.sellAsset || '?'
  const buyAsset = o?.buyAsset || state.value?.buyAsset || '?'
  const cur = status.value || o?.status || 'open'

  const st = state.value
  const sellAmount = o?.sellAmount ?? st?.sellAmount ?? 0
  const sellRem = st ? st.sellRemaining : (o?.sellRemaining ?? sellAmount)
  const buyAcc = st ? st.buyAccumulated : (o?.buyAccumulated ?? 0)
  const consumed = sellAmount - sellRem
  const consumedPct = sellAmount > 0 ? (consumed / sellAmount) * 100 : 0

  const result: Stage[] = []

  // 1. 提交订单 — 用户提交即完成
  result.push({
    key: 'submitted',
    title: '提交订单',
    desc: `挂出 ${formatAmt(sellAmount)} ${sellAsset}, 求购 ${buyAsset}`,
    phase: 'done',
  })

  // 2. 上链确认 — 合约部署完即完成
  const opened = cur === 'open' || cur === 'closed' || cur === 'expired' || cur === 'running'
  result.push({
    key: 'onchain',
    title: '上链确认',
    desc: '订单已写入区块链, 全网可见',
    phase: opened ? 'done' : 'active',
  })

  // 3. 撮合中 — 有 fill 即完成
  let matchPhase: StagePhase
  if (buyAcc > 0 || consumed > 0) matchPhase = 'done'
  else if (cur === 'open') matchPhase = 'active'
  else matchPhase = 'skipped'
  result.push({
    key: 'matching',
    title: '撮合中',
    desc: matchPhase === 'done'
      ? `已成交 ${consumedPct.toFixed(2)}%`
      : matchPhase === 'active'
        ? '等待对手方成交…'
        : '订单已结束, 无对手方',
    phase: matchPhase,
    meta: buyAcc > 0 ? `已收到 ${formatAmt(buyAcc)} ${buyAsset}` : undefined,
  })

  // 4. 资金结算 — 账本已扣减即完成
  const settlePhase: StagePhase = (buyAcc > 0 || consumed > 0) ? 'done' : 'pending'
  result.push({
    key: 'settle',
    title: '资金结算',
    desc: settlePhase === 'done'
      ? '成交部分的资金已实时到账'
      : '尚未成交, 暂无结算',
    phase: settlePhase,
    meta: st && consumed > 0 ? `剩余 ${formatAmt(sellRem)} ${sellAsset} 待成交` : undefined,
  })

  // 5. 完成 — 关闭/过期/售罄
  const unlockPhase: StagePhase = (cur === 'closed' || cur === 'expired' || sellRem === 0) ? 'done' : 'pending'
  const statusText: Record<string, string> = {
    closed: '订单已结束, 剩余部分已退回',
    expired: '订单已到期, 剩余部分已退回',
    open: '订单进行中',
    running: '订单进行中',
  }
  result.push({
    key: 'done',
    title: '完成',
    desc: statusText[cur] || (sellRem === 0 ? '已完全成交' : '等待订单结束'),
    phase: unlockPhase,
  })

  return result
})

// 自动轮询 — 仅在 'open' 状态下生效, 终态后自动停
let pollTimer: ReturnType<typeof setInterval> | null = null
function startPolling() {
  stopPolling()
  if (props.autoRefreshMs <= 0) return
  // status 未知时也尝试启动 (首次 fetch 后再判定)
  pollTimer = setInterval(() => {
    if (status.value && status.value !== 'open' && status.value !== 'running') {
      stopPolling()
      return
    }
    void refresh()
  }, props.autoRefreshMs)
}
function stopPolling() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
}

// contractUrl 变 (父组件切换看的订单) → 重新拉 + 重启轮询
watch(() => props.contractUrl, () => {
  state.value = null
  status.value = props.summary?.status || ''
  void refresh()
  startPolling()
})

onMounted(() => {
  status.value = props.summary?.status || ''
  void refresh()
  startPolling()
})

onUnmounted(() => {
  stopPolling()
})

defineExpose({ refresh })
</script>

<style scoped>
.stages-card {
  background: var(--surface-1, #fff);
  border: 1px solid var(--border-color, #EAECEF);
  border-radius: 12px;
  padding: 14px;
}
.stages-card .stages-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.stages-card .stages-head h2 {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
}
.btn-secondary {
  background: var(--input-bg, #f3f4f6);
  color: var(--text-primary, #111);
  border: 1px solid var(--border-color, #e5e7eb);
  border-radius: 8px;
  padding: 6px 12px;
  font-weight: 600;
  cursor: pointer;
}
.btn-secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.btn-secondary.sm {
  padding: 4px 10px;
  font-size: 0.78rem;
  min-width: 0;
}
.stages {
  list-style: none;
  padding: 0;
  margin: 0;
}
.stage {
  display: grid;
  grid-template-columns: 40px 1fr;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px dashed var(--border-color, #EAECEF);
}
.stage:last-child {
  border-bottom: 0;
}
.stage-idx {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--border-color, #e5e7eb);
  color: #6b7280;
  font-weight: 700;
  font-size: 0.88rem;
}
.stage[data-phase="done"] .stage-idx { background: #16a34a; color: #fff; }
.stage[data-phase="active"] .stage-idx {
  background: #d97706;
  color: #fff;
  animation: stage-pulse 1.2s ease-in-out infinite;
}
.stage[data-phase="skipped"] .stage-idx { background: #9ca3af; color: #fff; }
@keyframes stage-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(217, 119, 6, 0.4); }
  50% { box-shadow: 0 0 0 6px rgba(217, 119, 6, 0); }
}
.stage-title {
  font-weight: 700;
  font-size: 0.94rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}
.stage-phase {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 10px;
  background: var(--input-bg, #f3f4f6);
  color: #6b7280;
  flex: none;
}
.stage-phase[data-phase="done"] { background: rgba(22, 163, 74, 0.12); color: #16a34a; }
.stage-phase[data-phase="active"] { background: rgba(217, 119, 6, 0.14); color: #d97706; }
.stage-phase[data-phase="skipped"] { background: rgba(156, 163, 175, 0.18); color: #6b7280; }
.stage-desc {
  font-size: 0.82rem;
  color: var(--text-secondary, #555);
  margin-top: 2px;
}
.stage-meta {
  font-size: 0.76rem;
  color: var(--text-secondary, #888);
  margin-top: 2px;
  word-break: break-all;
}
.mono { font-family: 'SF Mono', Menlo, monospace; }
.mono.small { font-size: 0.82rem; }
.err {
  margin-top: 10px;
  padding: 6px 10px;
  font-size: 0.82rem;
  background: rgba(220, 38, 38, 0.1);
  color: #dc2626;
  border-radius: 6px;
}
/* 订单编号 + 区块浏览器入口 (用户需求: "记录可以做到 DEMO 区块浏览器自己查询") */
.order-id-bar {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed rgba(0, 0, 0, 0.08);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.order-id-line {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.78rem;
}
.order-id-line .lbl {
  color: var(--text-secondary, #888);
  flex-shrink: 0;
}
.order-id-line .id-value {
  flex: 1;
  color: var(--text-primary, #222);
  word-break: break-all;
  cursor: text;
}
.copy-btn {
  flex-shrink: 0;
  font-size: 0.7rem;
  font-weight: 600;
  color: #A86E1A;
  background: rgba(247, 147, 26, 0.10);
  border: 1px solid rgba(247, 147, 26, 0.22);
  border-radius: 4px;
  padding: 2px 8px;
  cursor: pointer;
  transition: all 0.15s;
  min-width: 40px;
}
.copy-btn:hover { background: rgba(247, 147, 26, 0.20); }
.explorer-link {
  font-size: 0.75rem;
  font-weight: 600;
  color: #F7931A;
  text-decoration: none;
  align-self: flex-start;
  padding: 3px 0;
  transition: opacity 0.15s;
}
.explorer-link:hover { opacity: 0.7; text-decoration: underline; }
</style>
