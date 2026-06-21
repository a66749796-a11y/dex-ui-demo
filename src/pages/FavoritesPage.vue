<!--
  FavoritesPage.vue — 我的收藏 (关注的 BRC-20 / Ordinals 集合)

  功能:
    - 显示所有已收藏集合 (按收藏时间倒序)
    - 实时拉 Magic Eden floor 价格, 对比快照显示涨跌幅
    - 点击集合跳到 MagicEdenPage 详情
    - 移除收藏

  路由: /favorites
-->
<template>
  <div class="fp-page">
    <header class="fp-top">
      <button class="fp-back" @click="goBack">‹</button>
      <h1 class="fp-title">{{ t('ordnft.tab.my') }}</h1>
      <span class="fp-count">{{ favorites.length }}</span>
    </header>

    <!-- Hero -->
    <div class="fp-hero">
      <div class="fp-hero-emoji">⭐</div>
      <div class="fp-hero-text">
        <div class="fp-hero-title">关注的集合</div>
        <div class="fp-hero-sub">{{ favorites.length }} 个集合 · 实时 floor + 涨跌</div>
      </div>
    </div>

    <!-- Empty (统一 EmptyState 组件) -->
    <EmptyState
      v-if="favorites.length === 0"
      preset="list"
      title="还没有收藏的集合"
      desc="在 Magic Eden / 铭文榜单页点击 ⭐ 添加"
      action-label="去 Magic Eden 浏览 →"
      :action-fn="() => gotoDex(router, '/marketplace/magic-eden')"
    />

    <!-- List -->
    <div v-else class="fp-list">
      <div
        v-for="f in favoritesWithLive"
        :key="f.id"
        class="fp-item"
        @click="goToCollection(f)"
      >
        <img
          v-if="f.image"
          :src="f.image"
          :alt="f.name"
          class="fp-item-img"
          loading="lazy"
          @error="($event.target as HTMLImageElement).style.display='none'"
        />
        <div v-else class="fp-item-img placeholder">{{ f.name.charAt(0).toUpperCase() }}</div>
        <div class="fp-item-body">
          <div class="fp-item-name">{{ f.name }}</div>
          <div class="fp-item-meta">
            <span v-if="f.snapshotFloor" class="fp-item-snapshot">
              收藏时 {{ formatSats(f.snapshotFloor) }}
            </span>
            <span v-else class="fp-item-snapshot muted">收藏 {{ formatTimeAgo(f.addedAt) }}</span>
          </div>
        </div>
        <div class="fp-item-right">
          <div v-if="f.liveFloor !== undefined" class="fp-floor">
            {{ formatSats(f.liveFloor) }}
          </div>
          <div v-else-if="f.loading" class="fp-floor muted">…</div>
          <div v-else class="fp-floor muted">—</div>
          <div v-if="f.changePct !== null && f.changePct !== undefined" class="fp-change" :class="f.changePct >= 0 ? 'up' : 'down'">
            {{ f.changePct >= 0 ? '+' : '' }}{{ f.changePct.toFixed(1) }}%
          </div>
        </div>
        <button class="fp-remove" @click.stop="onRemove(f.id)" title="移除收藏">✕</button>
      </div>
    </div>

    <!-- 提示 -->
    <div v-if="favorites.length > 0" class="fp-footer">
      <span>📌 涨跌按收藏时的 floor 快照对比 · 点击集合跳详情</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, computed } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack, gotoDex } from '../utils/navigation'
import { toast } from '../stores/useToastStore'
import EmptyState from '../components/EmptyState.vue'
import {
  loadFavorites,
  removeFavorite,
  calcFloorPct,
  type FavoriteCollection,
} from '../services/collectionFavorites'
import { getCollection } from '../services/magicEdenApi'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()

interface FavoriteWithLive extends FavoriteCollection {
  liveFloor?: number
  changePct?: number | null
  loading?: boolean
}

const favorites = ref<FavoriteCollection[]>(loadFavorites())
const liveData = ref<Record<string, { floor: number; loading: boolean }>>({})

const favoritesWithLive = computed<FavoriteWithLive[]>(() =>
  [...favorites.value]
    .sort((a, b) => b.addedAt - a.addedAt)
    .map(f => {
      const live = liveData.value[f.id]
      const liveFloor = live?.floor
      const changePct = liveFloor ? calcFloorPct(f.snapshotFloor, liveFloor) : null
      return {
        ...f,
        liveFloor,
        changePct,
        loading: live?.loading,
      }
    })
)

let abortCtrl: AbortController | null = null

async function loadAllFloors() {
  abortCtrl?.abort()
  abortCtrl = new AbortController()
  const signal = abortCtrl.signal

  for (const f of favorites.value) {
    if (!f.symbol) continue
    liveData.value[f.id] = { floor: 0, loading: true }
    try {
      const r = await getCollection(f.symbol, { signal })
      if (r?.floorPrice) {
        liveData.value[f.id] = { floor: r.floorPrice, loading: false }
      } else {
        liveData.value[f.id] = { floor: 0, loading: false }
      }
    } catch { /* skip 单个失败 */ }
  }
}

function onRemove(id: string) {
  favorites.value = removeFavorite(id)
  toast.info('已移除收藏')
}

function goToCollection(f: FavoriteCollection) {
  if (f.symbol) {
    router.push(`/marketplace/magic-eden?symbol=${encodeURIComponent(f.symbol)}`)
  }
}

function formatSats(s: number): string {
  if (s >= 100_000_000) return (s / 1e8).toFixed(2) + ' BTC'
  if (s >= 1_000_000) return (s / 1e6).toFixed(2) + 'M sats'
  if (s >= 1_000) return (s / 1e3).toFixed(1) + 'k sats'
  return s.toLocaleString() + ' sats'
}

function formatTimeAgo(unixMs: number): string {
  const diff = (Date.now() - unixMs) / 1000
  if (diff < 60) return '刚刚'
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)} 天前`
  return `${Math.floor(diff / 86400 / 30)} 月前`
}

function goBack() {
  safeBack(router, 'favorites')
}

onMounted(() => {
  loadAllFloors()
})
onBeforeUnmount(() => abortCtrl?.abort())
</script>

<style scoped>
.fp-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.fp-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.fp-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.fp-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.fp-count {
  font-size: 11px; font-weight: 700;
  background: rgba(247, 147, 26, 0.15);
  color: #F7931A;
  padding: 4px 10px;
  border-radius: 999px;
}

.fp-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.10), rgba(28, 28, 33, 0.5));
  border: 1px solid rgba(247, 147, 26, 0.2);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.fp-hero-emoji { font-size: 36px; }
.fp-hero-title { font-size: 14px; font-weight: 700; }
.fp-hero-sub { font-size: 11px; color: var(--sub); margin-top: 4px; }

.fp-empty {
  text-align: center;
  padding: 60px 20px;
}
.fp-empty-icon { font-size: 48px; margin-bottom: 12px; }
.fp-empty-title { font-size: 14px; font-weight: 700; }
.fp-empty-sub {
  font-size: 11px;
  color: var(--sub);
  margin-top: 6px;
  margin-bottom: 18px;
}
.fp-empty-btn {
  background: var(--orange, #f7931a);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 8px 18px;
  font-size: 12px; font-weight: 700;
  cursor: pointer;
}

.fp-list {
  display: flex; flex-direction: column;
  gap: 8px;
}
.fp-item {
  display: flex; align-items: center; gap: 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 10px 12px;
  cursor: pointer;
  transition: transform 0.1s, border-color 0.15s;
  position: relative;
}
.fp-item:hover {
  border-color: rgba(247, 147, 26, 0.3);
  transform: translateY(-1px);
}
.fp-item-img {
  width: 48px; height: 48px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
  background: var(--bg);
}
.fp-item-img.placeholder {
  display: flex; align-items: center; justify-content: center;
  font-size: 18px; font-weight: 700;
  color: var(--orange);
  background: rgba(247, 147, 26, 0.08);
}
.fp-item-body {
  flex: 1;
  min-width: 0;
}
.fp-item-name {
  font-size: 13px; font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fp-item-meta {
  font-size: 10px;
  color: var(--sub);
  margin-top: 3px;
}
.fp-item-snapshot {
  font-family: 'SF Mono', monospace;
}
.fp-item-snapshot.muted { color: var(--muted, #5b6068); }
.fp-item-right {
  text-align: right;
  margin-right: 8px;
}
.fp-floor {
  font-size: 12px; font-weight: 700;
  font-family: 'SF Mono', monospace;
}
.fp-floor.muted { color: var(--muted, #5b6068); }
.fp-change {
  font-size: 11px;
  font-family: monospace;
  margin-top: 2px;
  font-weight: 600;
}
.up { color: #19c37d; }
.down { color: #F45B73; }

.fp-remove {
  background: none; border: none;
  color: var(--muted, #5b6068);
  font-size: 14px;
  width: 24px; height: 24px;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
  border-radius: 50%;
  transition: all 0.15s;
}
.fp-remove:hover {
  color: #F45B73;
  background: rgba(244, 91, 115, 0.08);
}

.fp-footer {
  font-size: 10px;
  color: var(--muted, #5b6068);
  text-align: center;
  margin-top: 16px;
  padding: 10px;
  border-top: 1px dashed var(--line);
}
</style>
