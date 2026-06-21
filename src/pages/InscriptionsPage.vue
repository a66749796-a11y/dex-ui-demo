<template>
  <div class="scope-inscriptions">
    <div class="phone">
      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">我的铭文</div>
          </div>
          <div class="top-icons">
            <span class="search-icon" @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          </div>
        </div>

        <!-- 余额概览 -->
        <div class="balance-card">
          <div class="balance-label">铭文总价值</div>
          <div class="balance-value">{{ totalValue }}</div>
          <div class="balance-sub">包含 {{ inscriptionCount }} 个铭文</div>
        </div>

        <!-- 操作按钮 (通用风格) -->
        <div class="action-buttons">
          <button class="action-btn" @click="goToInscribe">
            <div class="action-circle inscribe"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg></div>
            <div class="action-label">刻录</div>
          </button>
          <button class="action-btn" @click="goToTransfer">
            <div class="action-circle transfer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg></div>
            <div class="action-label">转移</div>
          </button>
          <button class="action-btn" @click="goToHistory">
            <div class="action-circle history"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div>
            <div class="action-label">{{ t('nav.history') }}</div>
          </button>
        </div>

        <!-- 铭文列表 -->
        <div class="group">
          <div class="group-title">我的铭文收藏</div>
          
          <div 
            v-for="inscription in inscriptions" 
            :key="inscription.id"
            class="inscription-row" 
            @click="goToInscriptionDetail(inscription.id)">
            <div class="inscription-left">
              <div class="inscription-icon" v-html="inscription.icon"></div>
              <div>
                <div class="inscription-name">{{ inscription.name }}</div>
                <div class="inscription-id">{{ inscription.id }}</div>
              </div>
            </div>
            <div class="inscription-right">
              <div class="inscription-value">{{ fiat.symbol.value }}{{ inscription.value }}</div>
              <div class="inscription-meta">{{ inscription.date }}</div>
            </div>
          </div>
        </div>

        <!-- 空状态 (统一 EmptyState) -->
        <EmptyState
          v-if="inscriptions.length === 0"
          preset="list"
          :title="t('btc_wallet.empty_inscription')"
          desc="刻录或购买你的第一个铭文"
          action-label="刻录铭文"
          :action-fn="goToInscribe"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack, gotoWallet } from '../utils/navigation'
import { onMounted } from 'vue'
import { useWalletStore } from '../stores/useWalletStore'
import { useFiat } from '../utils/useFiat'
import { api } from '../api/backend'
import EmptyState from '@/components/EmptyState.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

// v3.3 全局货币响应
const fiat = useFiat()
// 后端数据 (演示数据源)
const sumCnyRaw = ref(0)
const inscriptionCount = ref(0)
const inscriptions = ref<{ id: string; name: string; icon: string; value: string; date: string }[]>([])
const totalValue = computed<string>(() => {
  if (sumCnyRaw.value <= 0) {
    return inscriptions.value.length > 0 ? '- (价格表未接)' : '-'
  }
  return fiat.fromCny(sumCnyRaw.value, { fractionDigits: 2 })
})

const loadInscriptions = async () => {
  const addr = walletStore.account?.address
  if (!addr) return
  try {
    const j = await api.brc20TransferableByAddress(addr)
    const items = (j?.items ?? []) as any[]
    inscriptions.value = items.map((it: any) => ({
      id: it.inscription_id ?? it.id ?? '',
      name: it.tick ? `${String(it.tick).toUpperCase()} #${String(it.inscription_id ?? '').slice(-6)}` : '未知',
      icon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
      value: String(it.amount ?? '-'),
      date: it.timestamp ? new Date(it.timestamp * 1000).toISOString().slice(0, 10) : '-',
    }))
    inscriptionCount.value = items.length
    // 总价值 — 按 tick 从 listPairs 拿 mark price 加权求和
    let sumCny = 0
    try {
      const { pairs } = await api.listPairs()
      const priceMap: Record<string, number> = {}
      for (const p of pairs ?? []) {
        const t = String((p as any).base_asset ?? (p as any).base ?? '').toUpperCase()
        priceMap[t] = Number((p as any).last_price ?? (p as any).price ?? 0)
      }
      for (const it of items) {
        const tick = String(it.tick ?? '').toUpperCase()
        const amt = Number(it.amount ?? 0)
        const px = priceMap[tick] ?? 0
        if (amt > 0 && px > 0) sumCny += amt * px
      }
    } catch { /* 后端未起保留 0 */ }
    sumCnyRaw.value = sumCny
  } catch { /* 后端没起就保持空 */ }
}
onMounted(loadInscriptions)

// 方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const openSearch = () => {
  router.push('/search')
}

const goToInscribe = () => {
  router.push('/inscription/mint')
}

const goToTransfer = () => {
  // : dex 銘文页 → wallet /send/brc20. keepNavMode 让用户 back 后仍在 dex
  gotoWallet(router, '/send/brc20', { from: 'dex', keepNavMode: true })
}

const goToHistory = () => {
  router.push('/history')
}

const goToInscriptionDetail = (id: string) => {
  // 跳转到铭文详情
}
</script>

<style scoped>
.scope-inscriptions {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --green: #19c37d;
  --red: #f45b73;
  --blue: #F7931A;
  --yellow: #f5b942;
}

.scope-inscriptions * {
  box-sizing: border-box;
}

.scope-inscriptions {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-inscriptions .phone {
  width: 393px;
  min-height: 852px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.scope-inscriptions .content {
  padding: 10px 16px 40px;
}

.scope-inscriptions .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-inscriptions .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-inscriptions .back {
  font-size: 28px;
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
}

.scope-inscriptions .back:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.scope-inscriptions .back:active {
  background-color: rgba(0, 0, 0, 0.1);
}

.scope-inscriptions .title {
  font-size: 32px;
  font-weight: 900;
  letter-spacing: -0.5px;
}

.scope-inscriptions .top-icons {
  display: flex;
  gap: 14px;
  font-size: 22px;
  color: #333;
}

.scope-inscriptions .search-icon {
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  transition: all 0.2s;
}

.scope-inscriptions .search-icon:hover {
  background-color: rgba(0, 0, 0, 0.05);
  transform: scale(1.1);
}

.scope-inscriptions .search-icon:active {
  background-color: rgba(0, 0, 0, 0.1);
  transform: scale(0.95);
}

.scope-inscriptions .balance-card {
  margin-top: 18px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #111;
  border-radius: 24px;
  padding: 18px;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.12);
}

.scope-inscriptions .balance-label {
  font-size: 14px;
  opacity: 0.86;
}

.scope-inscriptions .balance-value {
  margin-top: 10px;
  font-size: 32px;
  font-weight: 900;
  letter-spacing: -1.1px;
  line-height: 0.95;
}

.scope-inscriptions .balance-sub {
  margin-top: 10px;
  font-size: 14px;
  opacity: 0.92;
}

.scope-inscriptions .action-buttons {
  margin-top: 20px;
  display: flex;
  justify-content: space-around;
  padding: 0 8px;
}

.scope-inscriptions .action-btn {
  background: none;
  border: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.scope-inscriptions .action-btn:active { transform: scale(0.92); }

.scope-inscriptions .action-circle {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  transition: transform 0.15s;
}
.scope-inscriptions .action-circle svg {
  width: 22px;
  height: 22px;
}
.scope-inscriptions .action-circle.inscribe { background: #F7931A; }
.scope-inscriptions .action-circle.transfer { background: #19C37D; }
.scope-inscriptions .action-circle.market   { background: #F7931A; }
.scope-inscriptions .action-circle.history  { background: #707A8A; } /* () 历史 紫 → 中性灰 */

.scope-inscriptions .action-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
}

.scope-inscriptions .group {
  margin-top: 20px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  overflow: hidden;
}

.scope-inscriptions .group-title {
  padding: 16px 18px 8px;
  font-size: 14px;
  color: var(--sub);
  font-weight: 700;
}

.scope-inscriptions .inscription-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border-top: 1px solid #F5F5F5;
  cursor: pointer;
  transition: background-color 0.2s;
}

.scope-inscriptions .inscription-row:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.scope-inscriptions .inscription-row:first-of-type {
  border-top: none;
}

.scope-inscriptions .inscription-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.scope-inscriptions .inscription-icon {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex: none;
}

.scope-inscriptions .inscription-name {
  font-size: 16px;
  font-weight: 800;
  line-height: 1.1;
}

.scope-inscriptions .inscription-id {
  margin-top: 4px;
  font-size: 12px;
  color: var(--sub);
}

.scope-inscriptions .inscription-right {
  text-align: right;
}

.scope-inscriptions .inscription-value {
  font-size: 16px;
  font-weight: 800;
}

.scope-inscriptions .inscription-meta {
  margin-top: 4px;
  font-size: 12px;
  color: var(--sub);
}

.scope-inscriptions .empty-state {
  margin-top: 60px;
  text-align: center;
}

.scope-inscriptions .empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.scope-inscriptions .empty-title {
  font-size: 18px;
  font-weight: 800;
  margin-bottom: 8px;
}

.scope-inscriptions .empty-sub {
  font-size: 14px;
  color: var(--sub);
  margin-bottom: 20px;
}

.scope-inscriptions .empty-btn {
  background: var(--blue);
  color: white;
  border: none;
  border-radius: 12px;
  padding: 12px 24px;
  font-size: 16px;
  font-weight: 800;
  cursor: pointer;
}

@media (max-width: 399px) {
  .scope-inscriptions .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-inscriptions .action-buttons {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .scope-inscriptions .inscription-row {
    padding: 14px 16px;
  }
  
  .scope-inscriptions .inscription-icon {
    width: 38px;
    height: 38px;
    font-size: 16px;
  }
  
  .scope-inscriptions .inscription-name {
    font-size: 15px;
  }
}
</style>