<!--
  WalletRecentlyRemovedPage.vue — 近期移除子页 ( Sprint B)
  路由: /wallet/token-manage/recently-removed

  数据源: localStorage dex_recently_removed_v1 (Sprint A 写入, LRU 30)
  能力:
    - 列表所有最近移除的 token
    - 行 "恢复" 按钮 → 移出 hidden + 出队
    - 顶部 "全部恢复" → 全部 unhide + 清空队列
-->
<template>
  <div class="wrr-page">
    <header class="wrr-header">
      <button class="wrr-back" type="button" @click="goBack" :aria-label="t('nav.back') || '返回'">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 18l-6-6 6-6"/>
        </svg>
      </button>
      <h1 class="wrr-title">{{ t('tokenManage.recently_removed') || '近期移除' }}</h1>
      <button v-if="items.length > 0" class="wrr-restore-all" type="button" @click="onRestoreAll">
        {{ t('tokenManage.restore_all') || '全部恢复' }}
      </button>
      <span v-else class="wrr-h-spacer" />
    </header>

    <ul v-if="items.length > 0" class="wrr-list">
      <li
        v-for="item in items"
        :key="item.symbol + ':' + item.scope + ':' + item.ts"
        class="wrr-row"
      >
        <TokenIcon :symbol="item.symbol" :kind="item.scope === 'bitcoin' ? 'brc20' : ''" :size="36" color="#9aa1ad" />
        <div class="wrr-mid">
          <div class="wrr-sym">{{ item.symbol }}</div>
          <div class="wrr-meta">
            <span>{{ formatScope(item.scope) }}</span>
            <span class="wrr-dot">·</span>
            <span>{{ formatTime(item.ts) }}</span>
          </div>
        </div>
        <button type="button" class="wrr-action" @click="onRestore(item)">
          {{ t('tokenManage.restore') || '恢复' }}
        </button>
      </li>
    </ul>

    <div v-else class="wrr-empty">
      <div class="wrr-empty-icon">📋</div>
      <div class="wrr-empty-text">{{ t('tokenManage.no_recent') || '近期未移除币种' }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import TokenIcon from '@/components/TokenIcon.vue'
import { useT } from '@/i18n'
import { CHAIN_MAP } from '@/config/chains'

const router = useRouter()
const { t } = useT()
const walletProfileStore = useWalletProfileStore()

interface RemovedItem {
  symbol: string
  scope: string  // 'all' | chainId
  ts: number
}

const items = ref<RemovedItem[]>([])

onMounted(() => loadItems())

function loadItems() {
  try {
    const raw = localStorage.getItem('dex_recently_removed_v1')
    items.value = raw ? JSON.parse(raw) as RemovedItem[] : []
  } catch { items.value = [] }
}

function persist(list: RemovedItem[]) {
  localStorage.setItem('dex_recently_removed_v1', JSON.stringify(list))
  items.value = list
}

function goBack() {
  if (window.history.length > 1) router.back()
  else router.push('/wallet/token-manage')
}

function onRestore(item: RemovedItem) {
  const pid = walletProfileStore.activeProfileId
  if (pid && walletProfileStore.isTokenHidden(pid, item.symbol)) {
    walletProfileStore.toggleHiddenToken(pid, item.symbol)
  }
  persist(items.value.filter(x => !(x.symbol === item.symbol && x.scope === item.scope && x.ts === item.ts)))
}

function onRestoreAll() {
  const pid = walletProfileStore.activeProfileId
  if (pid) {
    for (const it of items.value) {
      if (walletProfileStore.isTokenHidden(pid, it.symbol)) {
        walletProfileStore.toggleHiddenToken(pid, it.symbol)
      }
    }
  }
  persist([])
}

function formatScope(scope: string): string {
  if (scope === 'all') return t('tokenManage.network_all') || '全部网络'
  const c = CHAIN_MAP[scope]
  return c?.name || scope
}

function formatTime(ts: number): string {
  const diff = Date.now() - ts
  if (diff < 60_000) return t('common.just_now') || '刚刚'
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)} ${t('common.minutes_ago') || '分钟前'}`
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} ${t('common.hours_ago') || '小时前'}`
  return `${Math.floor(diff / 86400_000)} ${t('common.days_ago') || '天前'}`
}
</script>

<style scoped>
.wrr-page {
  min-height: 100vh;
  background: var(--bg, #fff);
  color: var(--text);
  padding-bottom: 36px;
}
.wrr-header {
  position: sticky; top: 0; z-index: 5;
  display: grid; grid-template-columns: 40px 1fr auto;
  align-items: center;
  gap: 4px;
  padding: 12px;
  background: var(--bg);
  border-bottom: 1px solid var(--line);
}
.wrr-back {
  background: transparent; border: none; color: var(--text);
  width: 40px; height: 40px;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 12px;
  cursor: pointer;
}
.wrr-back:hover { background: var(--soft, rgba(0,0,0,0.04)); }
.wrr-title { font-size: 17px; font-weight: 800; text-align: center; margin: 0; }
.wrr-restore-all {
  background: transparent; border: none;
  padding: 6px 12px;
  font-size: 13px; font-weight: 700;
  color: var(--accent, #F7931A);
  cursor: pointer;
}
.wrr-h-spacer { width: 40px; }

.wrr-list { list-style: none; padding: 8px 0; margin: 0; }
.wrr-row {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 14px;
}
.wrr-icon {
  flex-shrink: 0;
  width: 36px; height: 36px;
  border-radius: 50%;
  background: var(--soft, #eee);
  color: var(--sub);
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; font-weight: 800;
}
.wrr-mid { flex: 1; min-width: 0; }
.wrr-sym { font-size: 15px; font-weight: 700; color: var(--text); }
.wrr-meta {
  margin-top: 2px;
  font-size: 12px; color: var(--sub);
  display: flex; gap: 6px;
}
.wrr-dot { color: var(--sub); }
.wrr-action {
  flex-shrink: 0;
  background: transparent;
  border: 1.5px solid var(--accent, #F7931A);
  color: var(--accent, #F7931A);
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 12px; font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.wrr-action:hover {
  background: var(--accent, #F7931A);
  color: #fff;
}

.wrr-empty {
  margin: 80px 14px;
  display: flex; flex-direction: column; align-items: center;
  gap: 10px;
}
.wrr-empty-icon { font-size: 36px; opacity: 0.5; }
.wrr-empty-text { color: var(--sub); font-size: 13px; }
</style>
