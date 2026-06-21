<!--
  SatProtectPage.vue — 稀有 sat 保护设置

  核心:
    - 复用 useSatHunter 扫描钱包稀有 sat
    - 用户标记保护的 utxo (存 localStorage)
    - 转账 BTC 时 coin-selection 自动排除 (避免误花)

  钱包"保护稀有 sat" 高级特性.

  路由: /sat-protect
-->
<template>
  <div class="sp-page">
    <header class="sp-top">
      <button class="sp-back" @click="goBack">‹</button>
      <h1 class="sp-title">{{ t('satProtect.title') }}</h1>
      <button v-if="protectedList.length > 0" class="sp-clear" @click="onClearAll">{{ t('common.clear') }}</button>
    </header>

    <!-- Hero -->
    <div class="sp-hero">
      <div class="sp-hero-emoji">🛡️</div>
      <div class="sp-hero-text">
        <div class="sp-hero-title">{{ t('satProtect.hero_title') }}</div>
        <div class="sp-hero-sub">
          {{ t('satProtect.hero_sub', { n: protectedList.length }) }}
        </div>
      </div>
    </div>

    <!-- 已保护列表 -->
    <section v-if="protectedList.length > 0" class="sp-section">
      <div class="sp-section-title">
        <span>{{ t('satProtect.protected_section', { n: protectedList.length }) }}</span>
      </div>
      <div class="sp-list">
        <div
          v-for="p in protectedList"
          :key="p.outpoint"
          class="sp-item protected"
        >
          <div class="sp-item-icon">🛡️</div>
          <div class="sp-item-body">
            <div class="sp-item-name">
              <span class="sp-tag" :class="reasonClass(p.reason)">{{ p.reason }}</span>
              <a
                v-if="p.outpoint"
                :href="txExplorerUrl(parseTxid(p.outpoint), walletStore.network)"
                target="_blank"
                class="sp-item-outpoint mono"
              >
                {{ shortOutpoint(p.outpoint) }} ↗
              </a>
            </div>
            <div v-if="p.satNumber" class="sp-item-meta">
              {{ t('satProtect.marked_at', { num: p.satNumber.toLocaleString(), rel: formatAgo(p.protectedAt) }) }}
            </div>
          </div>
          <button class="sp-item-remove" @click="onRemove(p.outpoint)">{{ t('satProtect.btn_remove') }}</button>
        </div>
      </div>
    </section>

    <!-- 钱包未连接 -->
    <EmptyState
      v-if="!walletStore.isConnected"
      preset="connect"
      :title="t('satProtect.empty_connect_title')"
      :action-label="t('satProtect.empty_connect_action')"
      action-to="/wallet/import"
    />

    <!-- 扫描区 -->
    <section v-else class="sp-section">
      <div class="sp-section-title">
        <span>{{ t('satProtect.scan_section') }}</span>
        <button
          class="sp-scan-btn"
          @click="onScan"
          :disabled="scanning"
        >
          {{ scanning ? t('satProtect.scanning_pct', { pct: progress }) : t('satProtect.btn_scan') }}
        </button>
      </div>

      <!-- 错误 -->
      <div v-if="errorMsg" class="sp-error">⚠ {{ errorMsg }}</div>

      <!-- 进度 -->
      <div v-if="scanning" class="sp-progress">
        <div class="sp-progress-bar">
          <div class="sp-progress-fill" :style="{ width: `${progress}%` }"></div>
        </div>
      </div>

      <!-- 扫描结果 -->
      <div v-if="rareSats.length > 0 && !scanning" class="sp-results">
        <div class="sp-results-summary">
          {{ t('satProtect.results_summary', { n: rareSats.length }) }}
          <button class="sp-results-protect-all" @click="onProtectAll">
            {{ t('satProtect.btn_protect_all') }}
          </button>
        </div>
        <div class="sp-list">
          <div
            v-for="sat in rareSats"
            :key="`${sat.utxo.txid}:${sat.utxo.vout}`"
            class="sp-item"
            :class="{ 'is-already-protected': isProtected(sat.utxo.txid, sat.utxo.vout) }"
          >
            <div class="sp-item-icon" :style="{ background: rarityBg(sat.rarity) }">
              {{ rarityIcon(sat.rarity) }}
            </div>
            <div class="sp-item-body">
              <div class="sp-item-name">
                <span class="sp-tag" :class="rarityClass(sat.rarity)">{{ sat.rarity }}</span>
                <span v-if="sat.name" class="sp-item-satname mono">{{ sat.name }}</span>
              </div>
              <div class="sp-item-meta">
                Sat #{{ sat.number?.toLocaleString() }} · UTXO {{ shortOutpoint(`${sat.utxo.txid}:${sat.utxo.vout}`) }}
              </div>
            </div>
            <button
              v-if="!isProtected(sat.utxo.txid, sat.utxo.vout)"
              class="sp-item-protect"
              @click="onProtect(sat)"
            >
              {{ t('satProtect.btn_protect') }}
            </button>
            <span v-else class="sp-item-protected-tag">{{ t('satProtect.btn_protected') }}</span>
          </div>
        </div>
      </div>

      <!-- 扫描完成无结果 -->
      <div v-else-if="lastScanTime && rareSats.length === 0 && !scanning" class="sp-empty-results">
        {{ t('satProtect.empty_results', { rel: formatAgo(lastScanTime ?? 0) }) }}
      </div>
    </section>

    <!-- 说明 -->
    <section class="sp-section">
      <div class="sp-info">
        <div class="sp-info-title">{{ t('satProtect.info_title') }}</div>
        <div class="sp-info-text">
          {{ t('satProtect.info_text') }}
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '../stores/useToastStore'
import { useModal } from '@/composables/useModal'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl } from '@/utils/explorerUrl'
import { useSatHunter } from '../composables/useSatHunter'
import EmptyState from '@/components/EmptyState.vue'
import {

  listProtected,
  isProtected as svcIsProtected,
  toggleProtection,
  removeProtection,
  addProtections,
  clearAll,
  type ProtectedUtxo,
} from '../services/satProtection'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()
const walletStore = useWalletStore()

const { scanning, progress, rareSats, errorMsg, lastScanTime, scan, loadFromCache } = useSatHunter()

const protectedList = ref<ProtectedUtxo[]>([])

function reload() {
  protectedList.value = listProtected()
}

function isProtected(txid: string, vout: number): boolean {
  return svcIsProtected(txid, vout)
}

async function onScan() {
  if (scanning.value) return
  const addr = walletStore.account?.address
  if (!addr) {
    toast.error(t('satProtect.toast_no_wallet'))
    return
  }
  // 透传 network, useSatHunter 内部 guard non-mainnet
  await scan(addr, { network: walletStore.network })
}

function onProtect(sat: { utxo: { txid: string; vout: number }; rarity: string; number?: number }) {
  const outpoint = `${sat.utxo.txid}:${sat.utxo.vout}`
  toggleProtection({
    outpoint,
    reason: sat.rarity,
    satNumber: sat.number,
  })
  reload()
  toast.success(t('satProtect.toast_protected_one', { outpoint: outpoint.slice(0, 10) }))
}

function onProtectAll() {
  if (rareSats.value.length === 0) return
  const list = rareSats.value
    .filter(sat => !svcIsProtected(sat.utxo.txid, sat.utxo.vout))
    .map(sat => ({
      outpoint: `${sat.utxo.txid}:${sat.utxo.vout}`,
      reason: sat.rarity,
      satNumber: sat.number,
    }))
  if (list.length === 0) {
    toast.info(t('satProtect.toast_all_already'))
    return
  }
  const n = addProtections(list)
  reload()
  toast.success(t('satProtect.toast_protected_n', { n }))
}

const modal = useModal()
async function onRemove(outpoint: string) {
  const ok = await modal.confirmSimple({
    title: t('satProtect.remove_dialog_title'),
    message: t('satProtect.remove_dialog_msg', { outpoint: outpoint.slice(0, 10) }),
    confirmText: t('satProtect.remove_confirm'),
    danger: true,
  })
  if (!ok) return
  removeProtection(outpoint)
  reload()
  toast.success(t('satProtect.toast_removed'))
}

async function onClearAll() {
  const ok = await modal.confirmSimple({
    title: t('satProtect.clear_dialog_title'),
    message: t('satProtect.clear_dialog_msg', { n: protectedList.value.length }),
    confirmText: t('satProtect.clear_confirm'),
    danger: true,
  })
  if (!ok) return
  clearAll()
  reload()
  toast.success(t('satProtect.toast_cleared'))
}

function shortOutpoint(o: string): string {
  if (!o) return ''
  const [txid, vout] = o.split(':')
  return `${txid.slice(0, 6)}…${txid.slice(-4)}:${vout}`
}

function parseTxid(o: string): string {
  return o.split(':')[0] ?? ''
}

function formatAgo(ts: number): string {
  if (!ts) return ''
  const diff = (Date.now() - ts) / 1000
  if (diff < 60) return t('satProtect.rel_just_now')
  if (diff < 3600) return t('satProtect.rel_min_ago', { n: Math.floor(diff / 60) })
  if (diff < 86400) return t('satProtect.rel_hour_ago', { n: Math.floor(diff / 3600) })
  return t('satProtect.rel_day_ago', { n: Math.floor(diff / 86400) })
}

const REASON_CLASS_MAP: Record<string, string> = {
  uncommon: 'tag-uncommon',
  rare: 'tag-rare',
  epic: 'tag-epic',
  legendary: 'tag-legendary',
  mythic: 'tag-mythic',
  vintage: 'tag-vintage',
  pizza: 'tag-pizza',
  palindrome: 'tag-palindrome',
}

function reasonClass(r: string): string {
  return REASON_CLASS_MAP[r] ?? 'tag-other'
}
function rarityClass(r: string): string {
  return REASON_CLASS_MAP[r] ?? 'tag-other'
}

const RARITY_BG: Record<string, string> = {
  uncommon: 'rgba(25, 195, 125, 0.15)',
  rare:     'rgba(247, 147, 26, 0.15)',
  epic:     'rgba(247, 147, 26, 0.15)',
  legendary:'rgba(247, 147, 26, 0.15)',
  mythic:   'rgba(244, 91, 115, 0.15)',
}
function rarityBg(r: string): string {
  return RARITY_BG[r] ?? 'rgba(112, 122, 138, 0.10)'
}
const RARITY_ICON: Record<string, string> = {
  uncommon: '🟢',
  rare:     '💎',
  epic:     '⭐',
  legendary:'🏆',
  mythic:   '👑',
}
function rarityIcon(r: string): string {
  return RARITY_ICON[r] ?? '✨'
}

function goBack() {
  safeBack(router, 'sat-protect')
}

onMounted(() => {
  reload()
  const addr = walletStore.account?.address
  if (addr) loadFromCache(addr)
})
onBeforeUnmount(() => { /* 扫描中止由 composable 处理 */ })
</script>

<style scoped>
.sp-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.sp-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.sp-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.sp-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.sp-clear {
  background: none; border: 1px solid var(--line);
  color: var(--sub);
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 11px; cursor: pointer;
}
.sp-clear:hover { color: #F45B73; border-color: #F45B73; }

.sp-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.08), rgba(28, 28, 33, 0.5));
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.sp-hero-emoji { font-size: 36px; }
.sp-hero-title { font-size: 14px; font-weight: 700; }
.sp-hero-sub { font-size: 11px; color: var(--sub); margin-top: 4px; }
.sp-hero-sub b { color: #19C37D; font-family: 'SF Mono', monospace; }

.sp-section {
  margin-bottom: 16px;
}
.sp-section-title {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 13px; font-weight: 700;
  margin-bottom: 10px;
}
.sp-scan-btn {
  background: var(--orange, #f7931a);
  color: #fff; border: none;
  border-radius: 6px;
  padding: 6px 14px;
  font-size: 11px; font-weight: 700;
  cursor: pointer;
}
.sp-scan-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.sp-scan-btn:hover:not(:disabled) { background: #ffa83d; }

.sp-error {
  color: #F45B73;
  background: rgba(244, 91, 115, 0.08);
  border-radius: 6px;
  padding: 8px 10px;
  font-size: 11px;
  margin-bottom: 10px;
}

.sp-progress {
  margin: 10px 0 14px;
}
.sp-progress-bar {
  height: 6px; border-radius: 3px;
  background: var(--card);
  overflow: hidden;
}
.sp-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--orange), #ffa83d);
  transition: width 0.3s ease;
}

.sp-results-summary {
  font-size: 11px;
  color: var(--sub);
  margin-bottom: 10px;
}
.sp-results-summary b { color: var(--orange); }
.sp-results-protect-all {
  background: rgba(25, 195, 125, 0.12);
  color: #19C37D;
  border: 1px solid rgba(25, 195, 125, 0.30);
  border-radius: 4px;
  padding: 3px 10px;
  font-size: 10px; font-weight: 700;
  cursor: pointer;
  margin-left: 8px;
}
.sp-results-protect-all:hover { background: rgba(25, 195, 125, 0.20); }

.sp-list {
  display: flex; flex-direction: column;
  gap: 6px;
}
.sp-item {
  display: flex; align-items: center; gap: 10px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 10px 12px;
}
.sp-item.protected {
  border-color: rgba(25, 195, 125, 0.30);
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.05), var(--card));
}
.sp-item.is-already-protected {
  opacity: 0.55;
}
.sp-item-icon {
  width: 36px; height: 36px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 16px;
  flex-shrink: 0;
}
.sp-item-body {
  flex: 1;
  min-width: 0;
}
.sp-item-name {
  display: flex; align-items: center; gap: 6px;
  font-size: 12px;
  font-weight: 700;
  flex-wrap: wrap;
}
.sp-item-meta {
  font-size: 10px;
  color: var(--sub);
  margin-top: 3px;
  font-family: 'SF Mono', monospace;
}
.sp-item-outpoint {
  color: var(--sub);
  font-size: 10px;
  text-decoration: none;
  font-family: 'SF Mono', monospace;
  font-weight: 400;
}
.sp-item-outpoint:hover { color: var(--orange); }
.sp-item-satname { color: var(--sub); font-weight: 500; font-size: 10px; }

.sp-tag {
  font-size: 9px;
  padding: 2px 7px;
  border-radius: 3px;
  font-weight: 700;
  letter-spacing: 0.4px;
  text-transform: uppercase;
}
.tag-uncommon  { background: rgba(25, 195, 125, 0.15);  color: #19C37D; }
.tag-rare      { background: rgba(247, 147, 26, 0.15); color: #707A8A; }
.tag-epic      { background: rgba(247, 147, 26, 0.15); color: #a855f7; }
.tag-legendary { background: rgba(247, 147, 26, 0.15); color: var(--orange); }
.tag-mythic    { background: rgba(244, 91, 115, 0.15);  color: #F45B73; }
.tag-vintage   { background: rgba(255, 167, 38, 0.15); color: #F7931A; }
.tag-pizza     { background: rgba(247, 147, 26, 0.10); color: #F7931A; }
.tag-palindrome{ background: rgba(247, 147, 26, 0.10); color: #a855f7; }
.tag-other     { background: rgba(112, 122, 138, 0.10); color: var(--sub); }

.sp-item-protect, .sp-item-remove {
  background: transparent;
  border: 1px solid var(--line);
  color: var(--text);
  border-radius: 5px;
  padding: 4px 12px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
}
.sp-item-protect:hover { border-color: #19C37D; color: #19C37D; }
.sp-item-remove:hover { border-color: #F45B73; color: #F45B73; }
.sp-item-protected-tag {
  font-size: 10px;
  color: #19C37D;
  font-weight: 700;
  flex-shrink: 0;
}

.sp-empty,
.sp-empty-results {
  text-align: center;
  padding: 40px 20px;
  color: var(--sub);
  font-size: 12px;
}
.sp-empty-icon { font-size: 36px; margin-bottom: 10px; }
.sp-empty-title { font-size: 13px; font-weight: 700; margin-bottom: 14px; }
.sp-empty-btn {
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 6px;
  padding: 8px 18px;
  font-size: 12px; font-weight: 700;
  cursor: pointer;
}
.sp-empty-results {
  background: rgba(25, 195, 125, 0.05);
  border: 1px solid rgba(25, 195, 125, 0.20);
  border-radius: 8px;
  color: #19C37D;
  font-size: 11px;
  padding: 14px;
  margin-top: 10px;
}

.sp-info {
  background: rgba(247, 147, 26, 0.05);
  border: 1px solid rgba(247, 147, 26, 0.18);
  border-radius: 8px;
  padding: 12px 14px;
}
.sp-info-title {
  font-size: 11px;
  font-weight: 700;
  color: #707A8A;
  margin-bottom: 6px;
}
.sp-info-text {
  font-size: 11px;
  color: var(--sub);
  line-height: 1.6;
}

.mono { font-family: 'SF Mono', monospace; }
</style>
