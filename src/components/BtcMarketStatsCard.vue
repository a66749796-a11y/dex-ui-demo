<!--
  BtcMarketStatsCard.vue — BTC 市场状态卡 (UI 展示)

  4 个 metric:
    - 恐贪指数
    - 推荐 fee
    - 当前区块高度 + 减半倒计时
    - 难度调整 (本轮进度 + 估计变化)

  [SAFETY-SCRUBBED] demo 版数据由已中性化的 services/btcMarketStats 提供, 不连任何真实行情/节点源.
-->
<template>
  <div class="bm-card">
    <div class="bm-header">
      <span class="bm-title">📊 BTC 主网状态</span>
      <button class="bm-refresh" @click="loadAll" :disabled="loading" :title="loading ? '刷新中' : '手动刷新'">
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" :style="{ transform: loading ? 'rotate(180deg)' : '', transition: 'transform 0.6s' }"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
      </button>
    </div>

    <div class="bm-grid">
      <!-- 恐贪 -->
      <div class="bm-item" :title="fg ? `${fg.value}/100 · ${fearGreedLabel(fg.value_classification)}` : '加载中'">
        <div class="bm-item-label">恐贪指数</div>
        <div class="bm-item-value-row">
          <span v-if="fg" class="bm-item-value" :style="{ color: fearGreedColor(fg.value) }">{{ fg.value }}</span>
          <span v-else class="bm-item-value muted">—</span>
          <span v-if="fg" class="bm-item-tag" :style="{ background: fearGreedColor(fg.value) + '22', color: fearGreedColor(fg.value) }">
            {{ fearGreedLabel(fg.value_classification) }}
          </span>
        </div>
      </div>

      <!-- 推荐 fee -->
      <div class="bm-item" title="点击查看 mempool 详情" @click="openMempoolFees">
        <div class="bm-item-label">下区块 fee</div>
        <div class="bm-item-value-row">
          <span v-if="fees" class="bm-item-value">{{ fees.fastestFee }}</span>
          <span v-else class="bm-item-value muted">—</span>
          <span class="bm-item-unit">sat/vB</span>
        </div>
        <div v-if="fees" class="bm-item-sub">慢速 {{ fees.economyFee }} · 半小时 {{ fees.halfHourFee }}</div>
      </div>

      <!-- 区块高度 + 减半 -->
      <div class="bm-item" :title="halving ? `下次减半: 区块 #${halving.nextHalvingHeight.toLocaleString()}, 块奖励 ${halving.currentReward} → ${halving.nextReward} BTC` : ''">
        <div class="bm-item-label">区块高度</div>
        <div class="bm-item-value-row">
          <span v-if="height" class="bm-item-value mono">#{{ formatHeight(height) }}</span>
          <span v-else class="bm-item-value muted">—</span>
        </div>
        <div v-if="halving" class="bm-item-sub">
          减半 {{ formatCountdown(halving.remainingSeconds) }}
        </div>
      </div>

      <!-- 难度调整 -->
      <div class="bm-item" :title="diff ? `难度: ${diff.difficultyChange.toFixed(2)}%, ${diff.remainingBlocks} 块后调整` : ''">
        <div class="bm-item-label">难度调整</div>
        <div class="bm-item-value-row">
          <span v-if="diff" class="bm-item-value" :class="diff.difficultyChange >= 0 ? 'up' : 'down'">
            {{ diff.difficultyChange >= 0 ? '+' : '' }}{{ diff.difficultyChange.toFixed(2) }}%
          </span>
          <span v-else class="bm-item-value muted">—</span>
        </div>
        <div v-if="diff" class="bm-item-sub">
          进度 {{ diff.progressPercent.toFixed(0) }}% · 余 {{ diff.remainingBlocks }} 块
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import {
  getFearGreed,
  getRecommendedFees,
  getBlockHeight,
  getDifficultyAdjustment,
  calcHalvingCountdown,
  formatCountdown,
  fearGreedColor,
  fearGreedLabel,
  type FearGreedIndex,
  type MempoolFees,
  type DifficultyAdjustment,
} from '../services/btcMarketStats'

const fg = ref<FearGreedIndex | null>(null)
const fees = ref<MempoolFees | null>(null)
const height = ref<number | null>(null)
const halving = ref<ReturnType<typeof calcHalvingCountdown> | null>(null)
const diff = ref<DifficultyAdjustment | null>(null)
const loading = ref(false)

let timer: any = null

async function loadAll() {
  loading.value = true
  try {
    const [fgR, feesR, heightR, diffR] = await Promise.all([
      getFearGreed(),
      getRecommendedFees(),
      getBlockHeight(),
      getDifficultyAdjustment(),
    ])
    if (fgR) fg.value = fgR
    if (feesR) fees.value = feesR
    if (heightR) {
      height.value = heightR
      halving.value = calcHalvingCountdown(heightR)
    }
    if (diffR) diff.value = diffR
  } finally {
    loading.value = false
  }
}

function formatHeight(h: number): string {
  return h.toLocaleString()
}

function openMempoolFees() {
  // 修复 (Bug 318): window.open 加 noopener,noreferrer 防新 tab 通过 window.opener 攻击当前 page.
  // [SAFETY-SCRUBBED] 原跳真实 mempool.space, 改为占位 example.invalid.
  window.open('https://example.invalid/', '_blank', 'noopener,noreferrer')
}

onMounted(() => {
  loadAll()
  // 每 60 秒刷新 mempool / 高度 (恐贪每天才更新, 这里也跟着刷无伤)
  timer = setInterval(loadAll, 60_000)
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<style scoped>
.bm-card {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.08), rgba(28, 28, 33, 0.4));
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 12px 14px;
  margin-bottom: 14px;
}
.bm-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 10px;
}
.bm-title {
  font-size: 12px; font-weight: 700;
  color: var(--text);
}
.bm-refresh {
  background: none; border: none;
  color: var(--sub);
  cursor: pointer;
  width: 22px; height: 22px;
  display: flex; align-items: center; justify-content: center;
}
.bm-refresh:hover { color: var(--orange, #f7931a); }

.bm-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.bm-item {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px 6px;
  cursor: default;
  min-width: 0;
}
.bm-item:hover {
  border-color: rgba(247, 147, 26, 0.25);
}
.bm-item-label {
  font-size: 9px;
  color: var(--sub);
  margin-bottom: 2px;
  white-space: nowrap;
}
.bm-item-value-row {
  display: flex; align-items: baseline;
  gap: 3px;
  flex-wrap: wrap;
}
.bm-item-value {
  font-size: 14px; font-weight: 700;
  color: var(--text);
  line-height: 1;
}
.bm-item-value.up { color: #19c37d; }
.bm-item-value.down { color: #F45B73; }
.bm-item-value.muted { color: var(--muted, #5b6068); }
.bm-item-value.mono { font-family: 'SF Mono', monospace; font-size: 11px; }
.bm-item-unit {
  font-size: 9px;
  color: var(--sub);
}
.bm-item-tag {
  font-size: 8px;
  padding: 1px 4px;
  border-radius: 3px;
  font-weight: 600;
  white-space: nowrap;
  margin-left: auto;
}
.bm-item-sub {
  font-size: 9px;
  color: var(--sub);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (max-width: 480px) {
  .bm-grid { grid-template-columns: repeat(2, 1fr); gap: 6px; }
  .bm-item { padding: 8px; }
  .bm-item-label { font-size: 10px; }
  .bm-item-value { font-size: 15px; }
  .bm-item-sub { font-size: 10px; }
}
</style>
