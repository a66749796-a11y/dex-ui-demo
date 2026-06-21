<!--
  SatHunterPage.vue — 钱包内稀有 sat 扫描

  通用 钱包 "Sat Hunter" 入口. 完全钱包端实现, 走公开 ord API.

  使用流程:
    1. 用户进入页面看缓存结果 (上次扫描)
    2. 点 "开始扫描" 触发 useSatHunter.scan(address)
    3. 显示进度 (M/N utxos)
    4. 显示发现的稀有 sat 列表 (按 rarity 排序)

  路由: /sat-hunter
-->
<template>
  <div class="sh-page">
    <header class="sh-top">
      <button class="sh-back" @click="goBack">‹</button>
      <h1 class="sh-title">稀有 Sat 扫描</h1>
      <a class="sh-help" href="https://docs.ordinals.com/overview.html#rarity" target="_blank" title="Ordinals 稀有度">?</a>
    </header>

    <!-- Hero 解释 -->
    <div class="sh-hero">
      <div class="sh-hero-icon">💎</div>
      <div class="sh-hero-text">
        <div class="sh-hero-title">每个 BTC 都不同</div>
        <div class="sh-hero-sub">扫描钱包 utxo, 发现稀有 sat (uncommon → mythic)</div>
      </div>
    </div>

    <!-- 钱包未连接 (统一 EmptyState) -->
    <EmptyState
      v-if="!walletStore.isConnected"
      preset="connect"
      :title="t('walletp2p.cta.connect')"
      action-label="导入钱包 ›"
      action-to="/wallet/import"
    />

    <template v-else>
      <!-- 控制条 -->
      <div class="sh-control">
        <button
          v-if="!scanning"
          class="sh-scan-btn"
          @click="onScan"
        >
          {{ rareSats.length > 0 ? '🔄 重新扫描' : '🔍 开始扫描' }}
        </button>
        <button v-else class="sh-cancel-btn" @click="cancel">
          ✕ 取消扫描
        </button>
        <div v-if="lastScanTime" class="sh-last-scan">
          上次扫描: {{ formatTime(lastScanTime) }}
        </div>
      </div>

      <!-- 扫描进度 -->
      <div v-if="scanning" class="sh-progress-box">
        <div class="sh-progress-bar">
          <div
            class="sh-progress-fill"
            :style="{ width: progress.total ? `${(progress.done / progress.total) * 100}%` : '0%' }"
          ></div>
        </div>
        <div class="sh-progress-text">
          扫描中 {{ progress.done }}/{{ progress.total }} utxo · {{ progress.current }}
        </div>
      </div>

      <!-- 错误 -->
      <div v-if="errorMsg" class="sh-error">{{ errorMsg }}</div>

      <!-- 发现统计 -->
      <div v-if="rareSats.length > 0 || (!scanning && progress.done > 0)" class="sh-stats">
        <div class="sh-stat-row">
          <span>已扫</span>
          <strong>{{ progress.done }} utxo</strong>
        </div>
        <div class="sh-stat-row">
          <span>{{ t('nav.discover') }}</span>
          <strong class="hilite">{{ rareSats.length }} 个稀有 sat</strong>
        </div>
        <div v-for="kind in rarityCounts" :key="kind.rarity" class="sh-stat-row">
          <span class="sh-rarity-dot" :style="{ background: kind.color }"></span>
          <span class="sh-rarity-name">{{ kind.label }}</span>
          <strong>{{ kind.count }}</strong>
        </div>
      </div>

      <!-- 稀有 sat 列表 -->
      <div v-if="rareSats.length > 0" class="sh-list">
        <div class="sh-list-header">发现的稀有 Sat</div>
        <div
          v-for="(sat, i) in rareSats"
          :key="i"
          class="sh-card"
          :style="{ '--rarity-color': rarityColor(sat.rarity) }"
        >
          <div class="sh-card-header">
            <span class="sh-rarity-badge" :style="{ background: rarityColor(sat.rarity) }">
              {{ rarityLabel(sat.rarity) }}
            </span>
            <span class="sh-sat-name mono">{{ sat.name || '-' }}</span>
            <!-- 特殊属性 tags (Vintage / Pizza / Palindrome / 等) -->
            <span
              v-for="(d, j) in detectSpecial(sat)"
              :key="j"
              class="sh-special-tag"
              :title="d.description"
            >
              {{ d.emoji }} {{ d.label }}
            </span>
          </div>
          <div class="sh-card-body">
            <div class="sh-card-row">
              <span>{{ t('inscription.sat') }}</span>
              <strong class="mono">{{ sat.number.toLocaleString() }}</strong>
            </div>
            <div class="sh-card-row">
              <span>{{ t('inscription.birth_block') }}</span>
              <span>#{{ sat.block.toLocaleString() }}</span>
            </div>
            <div v-if="sat.degree" class="sh-card-row">
              <span>{{ t('inscription.degree') }}</span>
              <span class="mono">{{ sat.degree }}</span>
            </div>
            <div class="sh-card-row">
              <span>所在 utxo</span>
              <a :href="`${txExplorerUrl(sat.utxo.txid, walletStore.network)}#vout=${sat.utxo.vout}`" target="_blank" class="sh-link mono">
                {{ shortHash(sat.utxo.txid) }}:{{ sat.utxo.vout }} ↗
              </a>
            </div>
            <div v-if="sat.inscriptions && sat.inscriptions.length" class="sh-card-row">
              <span>已铭文</span>
              <a
                class="sh-link mono"
                @click.prevent="$router.push(`/inscription/single/${sat.inscriptions![0]}`)"
              >
                {{ sat.inscriptions.length }} 个 ›
              </a>
            </div>
          </div>
        </div>
      </div>

      <!-- 空态 (统一 EmptyState) -->
      <EmptyState
        v-else-if="!scanning && progress.done > 0 && rareSats.length === 0"
        preset="list"
        title="未发现稀有 sat"
        desc="钱包内 sat 都是 common (普通) 等级"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '../utils/explorerUrl'
import { useSatHunter } from '../composables/useSatHunter'
import EmptyState from '@/components/EmptyState.vue'
import { RARITY_COLOR, RARITY_LABEL, type SatDetail } from '../services/ordApi'
import { detectSpecialSats, type SpecialSatDetection } from '../utils/specialSats'
import { useT } from '@/i18n'

const { t } = useT()





/** 检测某个 sat 的特殊属性 (Vintage / Pizza / Palindrome / ...) */
function detectSpecial(sat: { number: number; block: number; name?: string }): SpecialSatDetection[] {
  return detectSpecialSats(sat.number, sat.block, sat.name)
}

const router = useRouter()
const walletStore = useWalletStore()

const { scanning, progress, rareSats, errorMsg, lastScanTime, scan, cancel, loadFromCache } = useSatHunter()

const rarityCounts = computed(() => {
  const counts: Record<SatDetail['rarity'], number> = {
    common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0, mythic: 0,
  }
  for (const s of rareSats.value) counts[s.rarity]++
  return (Object.keys(counts) as Array<SatDetail['rarity']>)
    .filter(r => r !== 'common' && counts[r] > 0)
    .map(r => ({
      rarity: r,
      label: RARITY_LABEL[r],
      color: RARITY_COLOR[r],
      count: counts[r],
    }))
})

function rarityColor(r: SatDetail['rarity']): string {
  return RARITY_COLOR[r]
}
function rarityLabel(r: SatDetail['rarity']): string {
  return RARITY_LABEL[r]
}

function shortHash(h: string): string {
  if (!h) return ''
  return h.length <= 12 ? h : h.slice(0, 8) + '…'
}

function formatTime(ts: number): string {
  const d = Date.now() - ts
  if (d < 60_000) return '刚刚'
  if (d < 3600_000) return `${Math.floor(d / 60_000)} 分钟前`
  if (d < 86400_000) return `${Math.floor(d / 3600_000)} 小时前`
  return `${Math.floor(d / 86400_000)} 天前`
}

function onScan() {
  const address = walletStore.account?.address
  if (!address) return
  // : 透传 network, useSatHunter 内部 guard non-mainnet
  // (sat rarity 是 mainnet Ordinal Theory 概念, testnet/signet 无 ord 索引器)
  scan(address, { rateMs: 250, maxUtxos: 100, network: walletStore.network })
}

function goBack() {
  safeBack(router, 'sat-hunter')
}

onMounted(() => {
  // 加载缓存 (如果 24h 内有扫过)
  const address = walletStore.account?.address
  if (address) {
    loadFromCache(address)
  }
})
</script>

<style scoped>
.sh-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.sh-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.sh-back {
  background: none; border: none;
  font-size: 28px; color: var(--text);
  width: 32px; height: 32px; cursor: pointer;
}
.sh-title {
  flex: 1; font-size: 17px; font-weight: 700; margin: 0;
}
.sh-help {
  width: 28px; height: 28px;
  border-radius: 50%;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  color: var(--sub, #707A8A);
  text-align: center; line-height: 28px;
  font-size: 14px; text-decoration: none;
}

.sh-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(247, 147, 26, 0.04));
  border: 1px solid rgba(247, 147, 26, 0.25);
  border-radius: 14px;
  padding: 16px;
  margin-bottom: 16px;
}
.sh-hero-icon { font-size: 36px; }
.sh-hero-title {
  font-size: 15px; font-weight: 700;
  color: var(--orange, #f7931a);
}
.sh-hero-sub {
  font-size: 12px; color: var(--sub, #707A8A);
  margin-top: 2px;
}

.sh-empty, .sh-empty-result {
  text-align: center;
  padding: 60px 20px;
  color: var(--sub, #707A8A);
}
.sh-empty-icon { font-size: 48px; margin-bottom: 12px; }
.sh-empty-title { font-weight: 600; margin-bottom: 12px; color: var(--text); }
.sh-empty-sub { font-size: 11px; margin-top: 6px; }
.sh-link-btn {
  margin-top: 16px;
  padding: 10px 24px;
  background: var(--orange, #f7931a);
  color: #fff;
  border: none;
  border-radius: 999px;
  font-size: 13px; font-weight: 600;
  cursor: pointer;
}

.sh-control {
  display: flex; align-items: center; gap: 12px;
  margin-bottom: 12px;
}
.sh-scan-btn, .sh-cancel-btn {
  flex: 1;
  padding: 14px 20px;
  border: none;
  border-radius: 10px;
  font-size: 14px; font-weight: 700;
  cursor: pointer;
}
.sh-scan-btn {
  background: var(--orange, #F7931A);
  color: #fff;
}
.sh-cancel-btn {
  background: rgba(244, 91, 115, 0.12);
  color: #F45B73;
  border: 1px solid rgba(244, 91, 115, 0.4);
}
.sh-last-scan {
  font-size: 11px;
  color: var(--sub, #707A8A);
  white-space: nowrap;
}

.sh-progress-box {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 12px;
}
.sh-progress-bar {
  height: 6px;
  background: var(--line, #2a2a31);
  border-radius: 3px;
  overflow: hidden;
  margin-bottom: 8px;
}
.sh-progress-fill {
  height: 100%;
  background: var(--orange, #F7931A);
  transition: width 0.3s;
}
.sh-progress-text {
  font-size: 11px;
  color: var(--sub, #707A8A);
  font-family: 'SF Mono', monospace;
}

.sh-error {
  font-size: 12px;
  color: #F45B73;
  background: rgba(244, 91, 115, 0.08);
  padding: 10px 12px;
  border-radius: 8px;
  margin-bottom: 12px;
}

.sh-stats {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 16px;
}
.sh-stat-row {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 13px;
  padding: 6px 0;
}
.sh-stat-row .hilite {
  color: var(--orange, #f7931a);
}
.sh-rarity-dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  display: inline-block;
  margin-right: 6px;
}
.sh-rarity-name {
  flex: 1;
  color: var(--sub);
}

.sh-list {
  margin-top: 16px;
}
.sh-list-header {
  font-size: 13px; font-weight: 700;
  color: var(--orange, #f7931a);
  margin-bottom: 10px;
  padding-left: 4px;
}

.sh-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--rarity-color, var(--line));
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 10px;
  background: linear-gradient(180deg, color-mix(in oklch, var(--rarity-color) 6%, var(--card)), var(--card));
}
.sh-card-header {
  display: flex; align-items: center; flex-wrap: wrap; gap: 6px;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--line);
}
.sh-rarity-badge {
  font-size: 10px;
  padding: 3px 10px;
  border-radius: 999px;
  color: #fff;
  font-weight: 700;
  letter-spacing: 0.5px;
}
.sh-sat-name {
  flex: 1;
  font-family: 'SF Mono', monospace;
  font-size: 12px;
  color: var(--sub);
  text-align: right;
  min-width: 60px;
}
.sh-special-tag {
  font-size: 9px; font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(247, 147, 26, 0.12);
  color: var(--orange, #f7931a);
  border: 1px solid rgba(247, 147, 26, 0.25);
  white-space: nowrap;
  letter-spacing: 0.3px;
}

.sh-card-body {
  display: flex; flex-direction: column; gap: 4px;
}
.sh-card-row {
  display: flex; justify-content: space-between;
  font-size: 12px;
  padding: 3px 0;
}
.sh-card-row span:first-child { color: var(--sub, #707A8A); }
.mono { font-family: 'SF Mono', monospace; }
.sh-link {
  color: var(--orange, #f7931a);
  text-decoration: none;
  cursor: pointer;
}
</style>
