<template>
  <transition name="cs-fade">
    <div v-if="open" class="cs-mask" @click="onClose">
      <div class="cs-sheet" @click.stop>
        <div class="cs-handle"></div>
        <div class="cs-title">选择网络</div>

        <!-- 搜索 -->
        <div class="cs-search">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input v-model="searchQuery" placeholder="搜索网络" class="cs-search-input" />
          <span v-if="searchQuery" class="cs-search-clear" @click="searchQuery = ''">✕</span>
        </div>

        <!-- 已启用的链 -->
        <div class="cs-section-title">已启用 · {{ filteredChains.length }}</div>
        <div class="cs-list">
          <div
            v-for="c in filteredChains"
            :key="c.id"
            class="cs-row"
            :class="{ 'cs-active': c.id === activeChainId }"
            @click="onSelect(c.id)"
          >
            <ChainLogo :chain="c" size="md" rounded="circle" />
            <div class="cs-info">
              <div class="cs-name">{{ c.name }}</div>
              <div class="cs-sub">
                <template v-if="c.subtitle">{{ c.shortName }} · {{ c.subtitle }}</template>
                <template v-else>{{ c.shortName }} · {{ c.addressFormat }}</template>
              </div>
            </div>
            <div class="cs-bal">{{ getChainBalance(c) }}</div>
            <div v-if="c.id === activeChainId" class="cs-check"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>
            <div v-else class="cs-arrow">›</div>
          </div>
        </div>

        <!-- 管理网络入口 -->
        <button class="cs-manage-btn" @click="onManage">
          <span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09"/></svg>管理网络</span>
          <span>›</span>
        </button>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useChainStore } from '@/stores/useChainStore'
import { useWalletStore } from '@/stores/useWalletStore'
import { useEvmStore } from '@/stores/useEvmStore'
import { useSolStore } from '@/stores/useSolStore'
import { useTronStore } from '@/stores/useTronStore'
import { useTonStore } from '@/stores/useTonStore'
import { useCosmosStore } from '@/stores/useCosmosStore'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import type { ChainConfig } from '@/config/chains'
import ChainLogo from '@/components/ChainLogo.vue'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const router = useRouter()
const chainStore = useChainStore()

const walletStore = useWalletStore()
const evmStore = useEvmStore()
const solStore = useSolStore()
const tronStore = useTronStore()
const tonStore = useTonStore()
const cosmosStore = useCosmosStore()

const enabledChains = computed(() => chainStore.enabledChains)
const activeChainId = computed(() => chainStore.activeChainId)
const searchQuery = ref('')
const filteredChains = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return enabledChains.value
  return enabledChains.value.filter(c =>
    c.name.toLowerCase().includes(q) ||
    c.symbol.toLowerCase().includes(q) ||
    (c.shortName || '').toLowerCase().includes(q)
  )
})

function getChainBalance(c: ChainConfig): string {
  if (c.id === 'bitcoin') {
    const sats = walletStore.balance?.total ?? 0
    return (sats / 1e8).toFixed(8) + ' BTC'
  }
  if (c.kind === 'evm') {
    const bal = parseFloat(evmStore.balances[c.id] ?? '0') || 0
    return bal.toFixed(4) + ' ' + c.symbol
  }
  if (c.kind === 'sol') return (parseFloat(solStore.balance) || 0).toFixed(4) + ' SOL'
  if (c.kind === 'tron') return (parseFloat(tronStore.balance) || 0).toFixed(2) + ' TRX'
  if (c.kind === 'ton') return (parseFloat(tonStore.balance) || 0).toFixed(4) + ' TON'
  if (c.kind === 'cosmos') return (parseFloat(cosmosStore.balance) || 0).toFixed(4) + ' ' + c.symbol
  return '0 ' + c.symbol
}

function onSelect(id: string) {
  haptic.tap()
  if (id === activeChainId.value) {
    emit('close')
    return
  }
  const c = chainStore.switchChain(id)
  toast.success(`已切换到 ${c.name}`)
  emit('close')
}

function onClose() {
  emit('close')
}

function onManage() {
  haptic.tap()
  emit('close')
  setTimeout(() => router.push('/wallet/networks'), 200)
}

// avoid unused-prop warning
void props
</script>

<style scoped>
.cs-mask {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 220;
  display: flex;
  align-items: flex-end;
}
:root.is-desktop .cs-mask { position: absolute; }

.cs-sheet {
  width: 100%;
  background: var(--card);
  color: var(--text);
  border-radius: 18px 18px 0 0;
  padding: 8px 16px 24px;
  max-height: 75vh;
  overflow-y: auto;
}
.cs-fade-enter-active,
.cs-fade-leave-active {
  transition: opacity 0.2s ease;
}
.cs-fade-enter-active .cs-sheet,
.cs-fade-leave-active .cs-sheet {
  transition: transform 0.25s ease;
}
.cs-fade-enter-from { opacity: 0; }
.cs-fade-leave-to { opacity: 0; }
.cs-fade-enter-from .cs-sheet { transform: translateY(100%); }
.cs-fade-leave-to .cs-sheet { transform: translateY(100%); }

.cs-handle {
  width: 40px; height: 4px;
  background: var(--line);
  border-radius: 2px;
  margin: 0 auto 14px;
}
.cs-title {
  font-size: 16px;
  font-weight: 800;
  text-align: center;
  margin-bottom: 14px;
  color: var(--text);
}

.cs-search {
  display: flex; align-items: center; gap: 8px;
  background: var(--soft, #F5F5F5);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 8px 12px;
  margin-bottom: 12px;
  color: var(--sub);
}
.cs-search-input {
  flex: 1; border: none; background: transparent; outline: none;
  font-size: 13px; color: var(--text);
}
.cs-search-input::placeholder { color: var(--sub); }
.cs-search-clear {
  cursor: pointer; padding: 0 4px; font-size: 12px;
  -webkit-tap-highlight-color: transparent;
}

.cs-section-title {
  font-size: 11px;
  font-weight: 700;
  color: var(--sub);
  padding: 4px 4px 8px;
}

.cs-list {
  display: grid;
  gap: 6px;
}

.cs-row {
  display: grid;
  grid-template-columns: 40px 1fr auto 22px;
  gap: 12px;
  align-items: center;
  padding: 10px 12px;
  background: var(--soft);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.15s;
  border: 1.5px solid transparent;
}
.cs-row:active { transform: scale(0.98); }
.cs-row.cs-active {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(247, 147, 26, 0.05));
  border-color: #F7931A;
}
.cs-icon {
  width: 40px; height: 40px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: #fff;
  font-weight: 900;
  font-size: 20px;
  flex-shrink: 0;
}
.cs-info { min-width: 0; overflow: hidden; }
.cs-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
}
.cs-sub {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cs-check {
  color: #F7931A;
  font-weight: 900;
  font-size: 18px;
}
.cs-bal {
  font-size: 12px;
  font-weight: 600;
  color: var(--sub);
  font-family: 'SF Mono', Menlo, monospace;
  white-space: nowrap;
}
.cs-arrow {
  color: var(--sub);
  font-size: 16px;
}

.cs-manage-btn {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  margin-top: 16px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--card);
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.cs-manage-btn:active { background: var(--soft); }
</style>
