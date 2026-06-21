<!--
  WalletCustomTokensPage.vue — 自定义币种子页 ( Sprint B)
  路由: /wallet/token-manage/custom

  数据源: localStorage dex_custom_tokens_v1 (用户加合约时写入)
  能力:
    - 按链分组显示
    - 每行 [合约地址 mono] + 删除按钮
    - 顶部 "+ 添加" → /wallet/token-manage/add
-->
<template>
  <div class="wct-page">
    <header class="wct-header">
      <button class="wct-back" type="button" @click="goBack" :aria-label="t('nav.back') || '返回'">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 18l-6-6 6-6"/>
        </svg>
      </button>
      <h1 class="wct-title">{{ t('tokenManage.custom_tokens') || '自定义币种' }}</h1>
      <button class="wct-add" type="button" @click="goAdd" :aria-label="t('tokenManage.add_custom') || '添加'">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 5v14M5 12h14"/>
        </svg>
      </button>
    </header>

    <div v-if="grouped.length > 0">
      <section v-for="g in grouped" :key="g.chainId" class="wct-section">
        <div class="wct-section-head">
          <ChainLogo :chain="g.chain" size="xs" rounded="circle" />
          <span>{{ g.chain.name }}</span>
          <span class="wct-section-count">{{ g.tokens.length }}</span>
        </div>
        <ul class="wct-list">
          <li v-for="tk in g.tokens" :key="tk.contract" class="wct-row">
            <TokenIcon :symbol="tk.symbol" :kind="g.chainId === 'bitcoin' ? 'brc20' : ''" :size="36" color="#5B7FFF" />
            <div class="wct-mid">
              <div class="wct-name-row">
                <span class="wct-sym">{{ tk.symbol }}</span>
                <span class="wct-tag">{{ kindTag(g.chain) }}</span>
              </div>
              <div class="wct-contract" :title="tk.contract">{{ tk.contract }}</div>
            </div>
            <button type="button" class="wct-action wct-delete" @click="onDelete(g.chainId, tk)" :title="t('common.delete') || '删除'">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                <line x1="10" y1="11" x2="10" y2="17"/>
                <line x1="14" y1="11" x2="14" y2="17"/>
              </svg>
            </button>
          </li>
        </ul>
      </section>
    </div>

    <div v-else class="wct-empty">
      <div class="wct-empty-icon">⊙</div>
      <div class="wct-empty-text">{{ t('tokenManage.no_custom') || '还未添加自定义币种' }}</div>
      <button type="button" class="wct-empty-cta" @click="goAdd">
        + {{ t('tokenManage.add_custom') || '添加自定义代币' }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import ChainLogo from '@/components/ChainLogo.vue'
import TokenIcon from '@/components/TokenIcon.vue'
import { useT } from '@/i18n'
import { CHAIN_MAP } from '@/config/chains'
import type { ChainConfig } from '@/config/chains'

const router = useRouter()
const { t } = useT()

interface CustomTk { contract: string; symbol: string; name?: string; decimals: number }
interface Group { chainId: string; chain: ChainConfig; tokens: CustomTk[] }

const customMap = ref<Record<string, CustomTk[]>>({})

function loadAll() {
  try {
    const raw = localStorage.getItem('dex_custom_tokens_v1')
    customMap.value = raw ? JSON.parse(raw) as Record<string, CustomTk[]> : {}
  } catch { customMap.value = {} }
}
loadAll()

const grouped = computed<Group[]>(() => {
  const out: Group[] = []
  for (const [chainId, list] of Object.entries(customMap.value)) {
    const chain = CHAIN_MAP[chainId]
    if (!chain || !list || list.length === 0) continue
    out.push({ chainId, chain, tokens: list })
  }
  return out
})

function kindTag(chain: ChainConfig): string {
  if (chain.id === 'solana') return 'SPL'
  if (chain.id === 'tron') return 'TRC-20'
  if (chain.kind === 'evm') return 'ERC-20'
  return ''
}

function onDelete(chainId: string, tk: CustomTk) {
  if (!confirm(`${t('common.delete') || '删除'} ${tk.symbol}?`)) return
  const list = (customMap.value[chainId] || []).filter(x => x.contract !== tk.contract)
  const newMap = { ...customMap.value, [chainId]: list }
  localStorage.setItem('dex_custom_tokens_v1', JSON.stringify(newMap))
  customMap.value = newMap
}

function goBack() {
  if (window.history.length > 1) router.back()
  else router.push('/wallet/token-manage')
}
function goAdd() { router.push('/wallet/token-manage/add') }
</script>

<style scoped>
.wct-page {
  min-height: 100vh;
  background: var(--bg, #fff);
  color: var(--text);
  padding-bottom: 36px;
}
.wct-header {
  position: sticky; top: 0; z-index: 5;
  display: grid; grid-template-columns: 40px 1fr 40px;
  align-items: center;
  padding: 12px;
  background: var(--bg);
  border-bottom: 1px solid var(--line);
}
.wct-back, .wct-add {
  background: transparent; border: none; color: var(--text);
  width: 40px; height: 40px;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 12px;
  cursor: pointer;
}
.wct-back:hover, .wct-add:hover { background: var(--soft, rgba(0,0,0,0.04)); }
.wct-title { font-size: 17px; font-weight: 800; text-align: center; margin: 0; }

.wct-section { margin: 16px 0 4px; }
.wct-section-head {
  padding: 0 14px; margin-bottom: 6px;
  display: flex; align-items: center; gap: 8px;
  font-size: 13px; font-weight: 600;
  color: var(--sub);
}
.wct-section-count {
  background: var(--soft, #eee);
  font-size: 11px; font-weight: 600;
  padding: 1px 6px;
  border-radius: 8px;
}

.wct-list { list-style: none; padding: 0; margin: 0; }
.wct-row {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 14px;
}
.wct-icon {
  flex-shrink: 0;
  width: 36px; height: 36px;
  border-radius: 50%;
  background: #5B7FFF;
  color: #fff;
  font-size: 14px; font-weight: 800;
  display: flex; align-items: center; justify-content: center;
}
.wct-mid { flex: 1; min-width: 0; }
.wct-name-row { display: flex; align-items: center; gap: 6px; }
.wct-sym { font-size: 15px; font-weight: 700; }
.wct-tag {
  font-size: 10px; padding: 1px 6px;
  background: var(--soft, #eee);
  color: var(--sub);
  border-radius: 4px;
  font-weight: 600;
}
.wct-contract {
  margin-top: 2px;
  font-size: 11px;
  color: var(--sub);
  font-family: 'SF Mono', Menlo, monospace;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.wct-action {
  flex-shrink: 0;
  width: 32px; height: 32px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--sub);
  display: inline-flex; align-items: center; justify-content: center;
  cursor: pointer;
}
.wct-delete:hover { color: var(--red, #F45B73); background: rgba(244, 91, 115, 0.08); }

.wct-empty {
  margin: 80px 14px;
  display: flex; flex-direction: column; align-items: center;
  gap: 12px;
}
.wct-empty-icon { font-size: 48px; opacity: 0.4; }
.wct-empty-text { color: var(--sub); font-size: 13px; }
.wct-empty-cta {
  background: var(--accent, #F7931A);
  color: #fff;
  border: none;
  padding: 10px 20px;
  border-radius: 999px;
  font-size: 13px; font-weight: 700;
  cursor: pointer;
}
</style>
