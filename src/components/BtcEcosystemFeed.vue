<!--
  BtcEcosystemFeed.vue — BTC 生态实时信息流 (5 卡片)

  从 HomePage.vue 抽出. 用户反馈这些属于"钱包/生态"
  而不是交易所首页, 故迁移到 BtcEcosystemHubPage 作为"生态" Tab 主屏内容.

  包含 5 张生态卡片 (UI 展示):
  - 🪐 最新链上铭文
  - 🎟 最新 Stamps (SRC-20 / Counterparty)
  - 📡 Nostr P2P 活跃度
  - 🪙 链上 BRC-20 操作流 (deploy / mint / transfer)
  - 🩺 mempool 实时心跳

  [SAFETY-SCRUBBED] demo 版本: 所有数据加载已断开真实网络, 仅保留 UI 占位展示.
-->
<template>
  <div class="btc-eco-feed">
    <!-- 🪐 最新链上铭文 -->
    <div class="onchain-strip">
      <div class="onchain-strip-head">
        <span class="onchain-strip-title">{{ t('ecoFeed.title_onchain_ins') }}</span>
        <span v-if="onchainBlockHeight > 0" class="onchain-strip-block">
          <span class="onchain-live-dot" :class="{ ws: mempoolWsConnected }"></span>
          #{{ onchainBlockHeight.toLocaleString() }}
          <span v-if="mempoolWsConnected" class="onchain-ws-tag">LIVE</span>
        </span>
        <span
          v-if="mempoolPendingBlocks.length > 0"
          class="onchain-pending-bars"
          :title="pendingBlocksTitle"
        >
          ⛏
          <span
            v-for="(b, i) in mempoolPendingBlocks.slice(0, 4)"
            :key="i"
            class="onchain-pending-bar"
            :style="{ height: pendingBarHeight(b.medianFee) + 'px', background: pendingBarColor(b.medianFee) }"
            :title="t('ecoFeed.pending_block_tip', { i: i + 1, n: b.nTx.toLocaleString(), fee: Math.round(b.medianFee) })"
          ></span>
          <span class="onchain-pending-fee mono">{{ Math.round(nextPendingBlock?.medianFee ?? 0) }} sat/vB</span>
        </span>
        <span class="onchain-strip-more" @click="$router.push('/inscription/market?mode=onchain')">{{ t('ecoFeed.more') }}</span>
      </div>
      <div v-if="onchainStripLoading && onchainStripList.length === 0" class="onchain-strip-loading">
        {{ t('ecoFeed.loading_ordinals') }}
      </div>
      <div v-else-if="onchainStripList.length === 0" class="onchain-strip-loading">
        {{ t('ecoFeed.unable_ordinals') }}
      </div>
      <div v-else class="onchain-strip-scroll">
        <div
          v-for="ins in onchainStripList"
          :key="ins.id"
          class="onchain-strip-card"
          :class="getTopCharm(ins.charms) ? `charm-${getTopCharm(ins.charms)}` : ''"
          :title="ins.charms && ins.charms.length > 0 ? t('ecoFeed.charm_tip', { list: ins.charms.join(', ') }) : ''"
          @click="$router.push(`/inscription/single/${ins.id}`)"
        >
          <div class="onchain-strip-thumb">
            <img
              v-if="ins.content_type?.startsWith('image/')"
              :src="ins.contentUrl"
              loading="lazy"
              :alt="`#${ins.number}`"
              @error="($event.target as HTMLImageElement).style.display='none'"
            />
            <div v-else class="onchain-strip-text-type">📝</div>
            <div v-if="ins.charms && ins.charms.length > 0" class="onchain-strip-charm">
              {{ getCharmIcon(getTopCharm(ins.charms) ?? ins.charms[0]) }}
            </div>
          </div>
          <div class="onchain-strip-num">#{{ ins.number.toLocaleString() }}</div>
        </div>
      </div>
    </div>

    <!-- 🎟 最新 Stamps -->
    <div class="stamps-strip">
      <div class="stamps-strip-head">
        <span class="stamps-strip-title">{{ t('ecoFeed.title_stamps') }}</span>
        <span class="stamps-strip-tag">SRC-20 / Counterparty</span>
        <span class="stamps-strip-more" @click="$router.push('/inscription/market?mode=stamps')">{{ t('ecoFeed.more') }}</span>
      </div>
      <div v-if="stampsStripLoading && stampsStripList.length === 0" class="stamps-strip-loading">
        {{ t('ecoFeed.loading_stamp') }}
      </div>
      <div v-else-if="stampsStripList.length === 0" class="stamps-strip-loading">
        {{ t('ecoFeed.unable_stamp') }}
      </div>
      <div v-else class="stamps-strip-scroll">
        <div
          v-for="s in stampsStripList"
          :key="s.stamp"
          class="stamps-strip-card"
          @click="$router.push(`/stamp/${s.stamp}`)"
        >
          <div class="stamps-strip-thumb">
            <img
              v-if="s.isImage"
              :src="s.contentUrl"
              loading="lazy"
              :alt="`#${s.stamp}`"
              @error="($event.target as HTMLImageElement).style.display='none'"
            />
            <div v-else class="stamps-strip-text">🎟</div>
          </div>
          <div class="stamps-strip-num">#{{ s.stamp.toLocaleString() }}</div>
        </div>
      </div>
    </div>

    <!-- 📡 Nostr P2P 活跃度 -->
    <div
      v-if="nostrStats.loaded"
      class="info-strip nostr-stats-strip"
      :class="{ active: nostrStats.count > 0 }"
      @click="$router.push('/inscription/market?mode=nostr')"
    >
      <span class="info-strip-icon">📡</span>
      <div class="info-strip-text">
        <b v-if="nostrStats.count > 0">{{ t('ecoFeed.nostr_main_withcount', { n: nostrStats.count }) }}</b>
        <b v-else>{{ t('ecoFeed.nostr_main_empty') }}</b>
        <small v-if="nostrStats.count > 0">
          {{ t('ecoFeed.nostr_sub_stats', { avg: formatStatsPrice(nostrStats.avgSats), min: formatStatsPrice(nostrStats.minSats) }) }}
        </small>
        <small v-else>{{ t('ecoFeed.nostr_sub_empty') }}</small>
      </div>
      <span class="info-strip-arrow">›</span>
    </div>

    <!-- 🪙 链上 BRC-20 操作流 -->
    <div
      v-if="brc20Stats.loaded"
      class="info-strip brc20-stats-strip"
      :class="{ active: brc20Stats.totalOps > 0 }"
      @click="$router.push('/inscription/market')"
    >
      <span class="info-strip-icon">🪙</span>
      <div class="info-strip-text">
        <b v-if="brc20Stats.totalOps > 0">{{ t('ecoFeed.brc20_main_withcount', { n: brc20Stats.totalOps }) }}</b>
        <b v-else>{{ t('ecoFeed.brc20_main_empty') }}</b>
        <small v-if="brc20Stats.totalOps > 0">
          🚀 {{ brc20Stats.deploys }} deploy · ⛏ {{ brc20Stats.mints }} mint · ↔ {{ brc20Stats.transfers }} transfer
        </small>
        <small v-else>{{ t('ecoFeed.brc20_sub_empty') }}</small>
      </div>
      <span class="info-strip-arrow">›</span>
    </div>

    <!-- 🩺 mempool 实时心跳 -->
    <div
      v-if="mempoolWsConnected && mempoolInfo"
      class="info-strip mempool-pulse-strip"
      @click="$router.push('/inscription/market?mode=onchain')"
    >
      <span class="info-strip-icon">🩺</span>
      <div class="info-strip-text">
        <b>
          {{ t('ecoFeed.mempool_main', { n: formatMempoolSize(mempoolInfo.size) }) }}
          <span class="mempool-pulse-live">● LIVE</span>
        </b>
        <small v-if="nextPendingBlock">
          {{ t('ecoFeed.mempool_sub_stats', { n: nextPendingBlock.nTx, fee: nextPendingBlock.medianFee.toFixed(0), size: formatBytes(mempoolInfo.bytes) }) }}
        </small>
        <small v-else>{{ t('ecoFeed.mempool_sub_empty') }}</small>
      </div>
      <span class="info-strip-arrow">›</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import type { OrdInscription } from '@/services/ordinalsComApi'
import type { StampItem } from '@/services/stampchainApi'
import { useBlockHeightPolling } from '@/composables/useBlockHeightPolling'
import { useMempoolBlocks } from '@/composables/useMempoolBlocks'
import { charmLabel as charmLabelShared, getTopCharm } from '@/services/ordinalsComApi'
import { toast } from '@/stores/useToastStore'
import { useT } from '@/i18n'

const { t } = useT()

// === 🪐 最新链上铭文 ===
const onchainStripList = ref<OrdInscription[]>([])
const onchainStripLoading = ref(false)
const { blockHeight: onchainBlockHeight } = useBlockHeightPolling()
const {
  latestBlock: mempoolLatestBlock,
  pendingBlocks: mempoolPendingBlocks,
  mempoolInfo,
  connected: mempoolWsConnected,
} = useMempoolBlocks()
const nextPendingBlock = computed(() => mempoolPendingBlocks.value[0] ?? null)

function pendingBarHeight(medianFee: number): number {
  if (!medianFee || medianFee <= 0) return 6
  const h = 6 + Math.min(12, Math.log10(Math.max(1, medianFee)) * 6)
  return Math.round(h)
}
function pendingBarColor(medianFee: number): string {
  if (medianFee < 5) return '#19C37D'
  if (medianFee < 20) return '#8bc34a'
  if (medianFee < 50) return '#F7931A'
  if (medianFee < 100) return '#F7931A'
  return '#F45B73'
}
const pendingBlocksTitle = computed(() => {
  const blocks = mempoolPendingBlocks.value.slice(0, 4)
  if (blocks.length === 0) return ''
  return blocks.map((b, i) =>
    t('ecoFeed.pending_block_tip_median', { i: i + 1, n: b.nTx.toLocaleString(), fee: Math.round(b.medianFee) })
  ).join('\n')
})

async function loadOnchainStrip() {
  // [SAFETY-SCRUBBED] 原本动态 import ordinalsComApi 并向真实 ordinals.com / mempool 拉最新铭文.
  //   demo 版本不连任何真实数据源: 直接置空 (UI 显示"暂无"占位), 不发任何网络请求.
  if (onchainStripLoading.value) return
  onchainStripList.value = []
}

function getCharmIcon(charm: string): string {
  return charmLabelShared(charm).icon
}

watch(onchainBlockHeight, (newH, oldH) => {
  if (oldH > 0 && newH > oldH && onchainStripList.value.length > 0) {
    loadOnchainStrip()
  }
})

watch(mempoolLatestBlock, (b, prev) => {
  if (b && (!prev || b.height > prev.height)) {
    if (prev) {
      toast.success(t('ecoFeed.toast_new_block', { height: b.height.toLocaleString() }))
      if (onchainStripList.value.length > 0) loadOnchainStrip()
    }
  }
})

const lastSeenInsNumber = ref<number>(0)
watch(() => onchainStripList.value[0]?.number, (newNum) => {
  if (typeof newNum === 'number') {
    if (lastSeenInsNumber.value > 0 && newNum > lastSeenInsNumber.value) {
      const cnt = newNum - lastSeenInsNumber.value
      toast.info(t('ecoFeed.toast_new_inscriptions', { n: cnt.toLocaleString(), num: newNum.toLocaleString() }))
    }
    lastSeenInsNumber.value = newNum
  }
})

onMounted(loadOnchainStrip)

// === 📡 Nostr P2P 全网活跃度 ===
const nostrStats = ref<{
  loaded: boolean; count: number; avgSats: number; minSats: number
}>({ loaded: false, count: 0, avgSats: 0, minSats: 0 })

async function loadNostrStats() {
  // [SAFETY-SCRUBBED] 原本动态 import nostrOrdexApi 并连真实 Nostr relay 拉 P2P 挂单.
  //   demo 版本不连任何真实 relay: 直接置空 loaded 状态, 不发任何网络请求.
  nostrStats.value = { loaded: true, count: 0, avgSats: 0, minSats: 0 }
}

function formatStatsPrice(sats: number): string {
  if (sats <= 0) return '-'
  if (sats >= 1e8) return (sats / 1e8).toFixed(3) + ' BTC'
  if (sats >= 1e5) return (sats / 1e3).toFixed(1) + 'K sats'
  return sats.toLocaleString() + ' sats'
}

// === 🩺 mempool 格式化 ===
function formatMempoolSize(n: number): string {
  if (!n || n <= 0) return '0'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return n.toLocaleString()
}
function formatBytes(b: number): string {
  if (!b || b <= 0) return '0 B'
  if (b >= 1e9) return (b / 1e9).toFixed(2) + ' GB'
  if (b >= 1e6) return (b / 1e6).toFixed(1) + ' MB'
  if (b >= 1e3) return (b / 1e3).toFixed(0) + ' KB'
  return b + ' B'
}

// === 🪙 链上 BRC-20 操作流 ===
const brc20Stats = ref<{
  loaded: boolean; totalOps: number; deploys: number; mints: number; transfers: number
}>({ loaded: false, totalOps: 0, deploys: 0, mints: 0, transfers: 0 })

async function loadBrc20Stats() {
  // [SAFETY-SCRUBBED] 原本动态 import ordinalsComApi 并向真实 ordinals.com 拉链上 BRC-20 操作流.
  //   demo 版本不连任何真实数据源: 直接置空 loaded 状态, 不发任何网络请求.
  brc20Stats.value = { loaded: true, totalOps: 0, deploys: 0, mints: 0, transfers: 0 }
}

// === 🎟 最新 Stamps ===
const stampsStripList = ref<StampItem[]>([])
const stampsStripLoading = ref(false)

async function loadStampsStrip() {
  // [SAFETY-SCRUBBED] 原本动态 import stampchainApi 并连真实 stampchain.io 拉最新 Stamps.
  //   demo 版本不连任何真实数据源: 直接置空 (UI 显示"暂无"占位), 不发任何网络请求.
  if (stampsStripLoading.value) return
  stampsStripList.value = []
}

// === 自动轮询: 30s BRC-20 / 60s Nostr ===
let brc20StatsTimer: number | null = null
let nostrStatsTimer: number | null = null

onMounted(() => {
  loadStampsStrip()
  loadNostrStats().catch(() => {})
  loadBrc20Stats().catch(() => {})

  brc20StatsTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      loadBrc20Stats().catch(() => {})
    }
  }, 30_000)
  nostrStatsTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      loadNostrStats().catch(() => {})
    }
  }, 60_000)
})

onUnmounted(() => {
  if (brc20StatsTimer !== null) { window.clearInterval(brc20StatsTimer); brc20StatsTimer = null }
  if (nostrStatsTimer !== null) { window.clearInterval(nostrStatsTimer); nostrStatsTimer = null }
})
</script>

<style scoped>
.btc-eco-feed {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
}

/* === 🪐 最新链上铭文滚动条 === */
.onchain-strip {
  background: rgba(247, 147, 26, 0.05);
  border: 1px solid rgba(247, 147, 26, 0.18);
  border-radius: 12px;
  padding: 12px;
}
.onchain-strip-head {
  display: flex; align-items: center; gap: 8px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.onchain-strip-title {
  font-size: 13px; font-weight: 700;
  color: var(--text);
}
.onchain-strip-block {
  font-size: 11px;
  color: var(--orange, #f7931a);
  display: flex; align-items: center; gap: 4px;
  font-family: ui-monospace, monospace;
  padding: 2px 6px;
  background: rgba(247, 147, 26, 0.12);
  border-radius: 6px;
}
.onchain-live-dot {
  width: 6px; height: 6px;
  background: #888; border-radius: 50%;
}
.onchain-live-dot.ws {
  background: #19C37D;
  box-shadow: 0 0 6px #19C37D;
  animation: pulse-dot 2s infinite;
}
.onchain-ws-tag {
  font-size: 9px;
  background: #19C37D; color: #fff;
  padding: 1px 4px; border-radius: 3px;
  font-weight: 700;
}
.onchain-pending-bars {
  display: flex; align-items: flex-end; gap: 2px;
  font-size: 11px; color: var(--sub);
  padding: 2px 6px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 6px;
  min-height: 24px;
}
.onchain-pending-bar {
  width: 4px;
  border-radius: 2px;
  transition: all 0.3s;
}
.onchain-pending-fee {
  font-size: 10px;
  color: var(--orange, #f7931a);
  margin-left: 4px;
  font-weight: 600;
}
.onchain-strip-more {
  margin-left: auto;
  font-size: 11px;
  color: var(--sub, #888);
  cursor: pointer;
}
.onchain-strip-more:hover { color: var(--orange); }

.onchain-strip-loading {
  font-size: 11px; color: var(--sub);
  padding: 12px;
  text-align: center;
}

.onchain-strip-scroll {
  display: flex; gap: 8px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  padding-bottom: 4px;
  scrollbar-width: none;
}
.onchain-strip-scroll::-webkit-scrollbar { display: none; }
.onchain-strip-card {
  flex-shrink: 0;
  width: 70px;
  cursor: pointer;
  scroll-snap-align: start;
}
.onchain-strip-thumb {
  width: 70px; height: 70px;
  background: rgba(255, 255, 255, 0.04);
  border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
  overflow: hidden;
  position: relative;
}
.onchain-strip-thumb img {
  width: 100%; height: 100%;
  object-fit: cover;
}
.onchain-strip-text-type {
  font-size: 24px;
}
.onchain-strip-charm {
  position: absolute;
  top: 2px; right: 2px;
  font-size: 14px;
  filter: drop-shadow(0 0 3px rgba(0,0,0,0.6));
}
.onchain-strip-num {
  font-size: 10px;
  color: var(--sub);
  margin-top: 4px;
  text-align: center;
  font-family: ui-monospace, monospace;
}
/* charm 边框颜色 */
.onchain-strip-card.charm-vindicated .onchain-strip-thumb { border: 2px solid #ff5b9b; }
.onchain-strip-card.charm-mythic    .onchain-strip-thumb { border: 2px solid #ff9c40; }
.onchain-strip-card.charm-epic      .onchain-strip-thumb { border: 2px solid #c47cff; }
.onchain-strip-card.charm-legendary .onchain-strip-thumb { border: 2px solid #ffeb3b; }
.onchain-strip-card.charm-rare      .onchain-strip-thumb { border: 2px solid #19C37D; }
.onchain-strip-card.charm-uncommon  .onchain-strip-thumb { border: 2px solid #03a9f4; }

/* === 🎟 最新 Stamps 滚动条 === */
.stamps-strip {
  background: rgba(247, 147, 26, 0.05);
  border: 1px solid rgba(247, 147, 26, 0.18);
  border-radius: 12px;
  padding: 12px;
}
.stamps-strip-head {
  display: flex; align-items: center; gap: 8px;
  margin-bottom: 10px;
}
.stamps-strip-title {
  font-size: 13px; font-weight: 700;
  color: var(--text);
}
.stamps-strip-tag {
  font-size: 9px;
  background: rgba(247, 147, 26, 0.15);
  color: var(--orange);
  padding: 1px 6px;
  border-radius: 4px;
  font-weight: 600;
}
.stamps-strip-more {
  margin-left: auto;
  font-size: 11px;
  color: var(--sub);
  cursor: pointer;
}
.stamps-strip-more:hover { color: var(--orange); }
.stamps-strip-loading {
  font-size: 11px; color: var(--sub);
  padding: 12px;
  text-align: center;
}
.stamps-strip-scroll {
  display: flex; gap: 8px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}
.stamps-strip-scroll::-webkit-scrollbar { display: none; }
.stamps-strip-card {
  flex-shrink: 0;
  width: 70px;
  cursor: pointer;
}
.stamps-strip-thumb {
  width: 70px; height: 70px;
  background: rgba(247, 147, 26, 0.05);
  border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
  overflow: hidden;
}
.stamps-strip-thumb img {
  width: 100%; height: 100%;
  object-fit: cover;
  image-rendering: pixelated; /* Stamps 是 24x24 像素艺术 */
}
.stamps-strip-text { font-size: 24px; }
.stamps-strip-num {
  font-size: 10px;
  color: var(--sub);
  margin-top: 4px;
  text-align: center;
  font-family: ui-monospace, monospace;
}

/* === 通用信息条 (Nostr / BRC-20 / mempool) === */
.info-strip {
  display: flex; align-items: center; gap: 12px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.15s;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a30);
}
.info-strip.active { border-color: rgba(247, 147, 26, 0.3); }
.info-strip:hover { transform: translateY(-1px); }

.nostr-stats-strip.active {
  background: linear-gradient(135deg, rgba(123, 97, 255, 0.08), rgba(123, 97, 255, 0.02));
  border-color: rgba(123, 97, 255, 0.3);
}
.brc20-stats-strip.active {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.08), rgba(247, 147, 26, 0.02));
  border-color: rgba(247, 147, 26, 0.3);
}
.mempool-pulse-strip {
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.08), rgba(25, 195, 125, 0.02));
  border-color: rgba(25, 195, 125, 0.3);
}

.info-strip-icon {
  font-size: 22px;
  flex-shrink: 0;
}
.info-strip-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.info-strip-text b {
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
}
.info-strip-text small {
  font-size: 11px;
  color: var(--sub);
}
.info-strip-arrow {
  color: var(--sub);
  font-size: 18px;
}

.mempool-pulse-live {
  display: inline-block;
  font-size: 9px;
  color: #19C37D;
  margin-left: 4px;
  animation: pulse-dot 1.5s infinite;
}

@keyframes pulse-dot {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
</style>
