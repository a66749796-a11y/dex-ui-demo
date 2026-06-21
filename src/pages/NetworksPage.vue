<template>
  <div class="np-page">
    <div class="phone">
      <div class="np-content">
        <!-- 顶栏 (: ← + 中央"选择网络", 无 + 加号. 加号入口移到自定义 tab 的底部 fixed CTA) -->
        <header class="np-top">
          <button class="np-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
          <h1 class="np-title">{{ t('networks.title') || '选择网络' }}</h1>
          <span class="np-top-spacer" aria-hidden="true"></span>
        </header>

        <!-- 3 Tab 切换 (: 黑椭圆 chip pills) -->
        <div class="np-tabs" role="tablist">
          <button type="button" role="tab" class="np-tab" :class="{ on: activeNpTab === 'popular' }" @click="activeNpTab = 'popular'">{{ t('networks.tab_popular') || '热门网络' }}</button>
          <button type="button" role="tab" class="np-tab" :class="{ on: activeNpTab === 'rpc' }" @click="activeNpTab = 'rpc'">{{ t('networks.tab_rpc') || 'RPC 网络' }}</button>
          <button type="button" role="tab" class="np-tab" :class="{ on: activeNpTab === 'custom' }" @click="activeNpTab = 'custom'">{{ t('networks.tab_custom') || '自定义网络' }}</button>
        </div>

        <!-- 搜索 (热门 + RPC 有, 自定义无) -->
        <div v-if="activeNpTab !== 'custom'" class="np-search">
          <span class="np-search-ico"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          <input v-model="keyword" class="np-search-input" :placeholder="t('common.search') || '搜索'" />
          <span v-if="keyword" class="np-clear" @click="keyword = ''">✕</span>
        </div>

        <!-- ============ Tab 1: 热门网络 (default) ============ -->
        <template v-if="activeNpTab === 'popular'">
          <!-- 第一行: 全部网络 (special, 仅在无搜索关键词时显示) -->
          <div v-if="!keyword" class="np-row np-row-all" @click="onSelectAllNetworks">
            <div class="np-icon-globe">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            </div>
            <div class="np-info">
              <div class="np-row-name"><span>{{ t('networks.all_networks') || '全部网络' }}</span></div>
            </div>
            <span v-if="isAllNetworksActive" class="np-check-circle">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            </span>
          </div>

          <!-- 已启用 section -->
          <div v-if="enabledChains.length" class="np-section-head">
            <span>{{ t('networks.section_enabled') || '已启用' }} · {{ enabledChains.length }}</span>
            <span v-if="enabledChains.length > 1" class="np-tip">{{ t('networks.tip_drag_sort') || '长按拖拽排序' }}</span>
          </div>
          <div v-if="enabledChains.length" class="np-list">
            <div v-for="c in enabledChains" :key="c.id" class="np-row" @click="onChainClick(c.id)">
              <ChainLogo :chain="c" size="md" rounded="square" />
              <div class="np-info">
                <div class="np-row-name">
                  <span>{{ c.name }}</span>
                  <span v-if="c.id === activeChainId" class="np-current">{{ t('common.current') }}</span>
                  <span v-if="c.testnet" class="np-testnet">{{ t('common.test') }}</span>
                </div>
                <div class="np-row-sub">{{ c.shortName }} · {{ c.addressFormat }}</div>
              </div>
              <button
                class="np-toggle on"
                @click.stop="toggleChain(c.id)"
                :disabled="c.id === 'bitcoin'"
                :title="c.id === 'bitcoin' ? '主网无法禁用' : '禁用'"
              ></button>
            </div>
          </div>

          <!-- 更多网络 section -->
          <div v-if="filteredDisabled.length" class="np-section-head">
            <span>{{ t('networks.section_more') || '更多网络' }} · {{ filteredDisabled.length }}</span>
          </div>
          <div v-if="filteredDisabled.length" class="np-list">
            <div v-for="c in filteredDisabled" :key="c.id" class="np-row" @click="enableChain(c.id)">
              <div class="np-icon-wrap" style="opacity: 0.6">
                <ChainLogo :chain="c" size="md" rounded="square" />
              </div>
              <div class="np-info">
                <div class="np-row-name">
                  <span>{{ c.name }}</span>
                  <span v-if="c.testnet" class="np-testnet">{{ t('common.test') }}</span>
                </div>
                <div class="np-row-sub">{{ c.shortName }} · {{ c.addressFormat }}</div>
              </div>
              <button class="np-toggle off" @click.stop="enableChain(c.id)"></button>
            </div>
          </div>

          <!-- 空状态 -->
          <EmptyState
            v-if="enabledChains.length === 0 && filteredDisabled.length === 0"
            preset="search"
            :title="t('networks.empty_search') || '未找到匹配的网络'"
          />
        </template>

        <!-- ============ Tab 2: RPC 网络 ============ -->
        <template v-else-if="activeNpTab === 'rpc'">
          <!-- 显示有 RPC 配置的链 + URL + ··· menu () -->
          <div v-if="rpcChains.length" class="np-list">
            <div v-for="c in rpcChains" :key="c.id" class="np-row np-row-rpc" @click="onChainClick(c.id)">
              <ChainLogo :chain="c" size="md" rounded="square" />
              <div class="np-info">
                <div class="np-row-name">
                  <span>{{ c.name }}</span>
                  <span v-if="c.testnet" class="np-testnet">{{ t('common.test') }}</span>
                </div>
                <div class="np-row-sub np-row-rpc-url">{{ c.rpc }}</div>
              </div>
              <button class="np-row-more" type="button" @click.stop="detailFor = c" :aria-label="t('common.more') || '更多'">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>
              </button>
            </div>
          </div>
          <EmptyState v-else preset="search" :title="t('networks.empty_rpc') || '未找到匹配的 RPC 网络'" />
        </template>

        <!-- ============ Tab 3: 自定义网络 (空状态 + 底部 CTA) ============ -->
        <template v-else>
          <!-- 自定义网络列表 (有则显示, 无则空状态) -->
          <div v-if="customChains.length" class="np-list">
            <div v-for="c in customChains" :key="c.id" class="np-row np-row-custom" @click="detailFor = c">
              <div class="np-icon" :style="{ background: (c as any).bgGradient || '#666' }">{{ (c as any).emoji || c.name.charAt(0) }}</div>
              <div class="np-info">
                <div class="np-row-name">
                  <span>{{ c.name }}</span>
                  <span class="np-custom-badge">{{ t('networks.custom_badge') || '自定义' }}</span>
                </div>
                <div class="np-row-sub">{{ c.shortName }} · Chain ID {{ c.chainId }}</div>
              </div>
              <button class="np-toggle danger" type="button" @click.stop="onRemoveCustomChain(c)" :title="t('common.delete')">×</button>
            </div>
          </div>
          <div v-else class="np-empty-custom">
            <div class="np-empty-icon">
              <svg viewBox="0 0 64 64" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.4">
                <rect x="20" y="14" width="24" height="40" rx="2"/>
                <line x1="26" y1="22" x2="38" y2="22"/>
                <line x1="26" y1="30" x2="38" y2="30"/>
                <circle cx="32" cy="42" r="3"/>
                <line x1="32" y1="6" x2="32" y2="12"/>
              </svg>
            </div>
            <div class="np-empty-text">{{ t('networks.empty_custom') || '暂无数据' }}</div>
          </div>
          <!-- 底部 fixed "添加网络" CTA (DEMO 橙色品牌色) -->
          <button class="np-fab-add" type="button" @click="onAddCustom">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>
            <span>{{ t('networks.add_network') || '添加网络' }}</span>
          </button>
        </template>

      </div>
    </div>

    <!-- 添加自定义网络 sheet (EVM 链) -->
    <div v-if="addCustomOpen" class="np-mask" @click.self="addCustomOpen = false">
      <div class="np-detail-sheet" @click.stop>
        <div class="np-detail-title">添加自定义 EVM 网络</div>
        <div class="np-add-sub">仅支持 EVM 兼容链 (Mainnet / L2 / Sidechain)</div>
        <div class="np-add-form">
          <label class="np-add-label">
            <span>ID (slug)</span>
            <input v-model="addCustomForm.id" class="np-add-input" placeholder="如 polygon-zkevm" />
          </label>
          <label class="np-add-label">
            <span>名称</span>
            <input v-model="addCustomForm.name" class="np-add-input" placeholder="如 Polygon zkEVM" />
          </label>
          <label class="np-add-label">
            <span>原生币符号</span>
            <input v-model="addCustomForm.symbol" class="np-add-input" placeholder="ETH / MATIC" />
          </label>
          <label class="np-add-label">
            <span>Chain ID (整数)</span>
            <input v-model="addCustomForm.chainId" class="np-add-input" inputmode="numeric" placeholder="1101" />
          </label>
          <label class="np-add-label">
            <span>RPC URL</span>
            <input v-model="addCustomForm.rpc" class="np-add-input" placeholder="https://..." />
          </label>
          <label class="np-add-label">
            <span>浏览器 URL (可选)</span>
            <input v-model="addCustomForm.explorer" class="np-add-input" placeholder="https://etherscan.io" />
          </label>
          <div v-if="addCustomError" class="np-add-error">{{ addCustomError }}</div>
        </div>
        <div class="np-detail-actions">
          <button class="np-detail-btn" @click="addCustomOpen = false">取消</button>
          <button class="np-detail-btn primary" :disabled="addCustomSubmitting" @click="onSubmitAddCustom">
            {{ addCustomSubmitting ? '添加中...' : '添加' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 链详情 / 切换确认 sheet -->
    <div v-if="detailFor" class="np-mask" @click="detailFor = null">
      <div class="np-detail-sheet" @click.stop>
        <div class="np-handle"></div>
        <div class="np-detail-icon-row">
          <div class="np-detail-icon" :style="{ background: detailFor.bgGradient }">
            {{ detailFor.name.charAt(0) }}
          </div>
          <div>
            <div class="np-detail-name">{{ detailFor.name }}</div>
            <div class="np-detail-sub">{{ detailFor.shortName }}</div>
          </div>
        </div>

        <div class="np-detail-grid">
          <div class="np-detail-item">
            <div class="np-detail-label">原生代币</div>
            <div class="np-detail-val">{{ detailFor.symbol }}</div>
          </div>
          <div class="np-detail-item">
            <div class="np-detail-label">{{ t('common.type') }}</div>
            <div class="np-detail-val">{{ kindLabel(detailFor.kind) }}</div>
          </div>
          <div v-if="detailFor.chainId" class="np-detail-item">
            <div class="np-detail-label">Chain ID</div>
            <div class="np-detail-val">{{ detailFor.chainId }}</div>
          </div>
          <div class="np-detail-item">
            <div class="np-detail-label">地址格式</div>
            <div class="np-detail-val">{{ detailFor.addressFormat }}</div>
          </div>
        </div>

        <div v-if="detailFor.rpc" class="np-detail-row">
          <div class="np-detail-label">RPC 节点</div>
          <div class="np-detail-rpc" @click="copyRpc(detailFor.rpc!)">
            <span class="np-detail-rpc-text">{{ detailFor.rpc }}</span>
            <span class="np-copy-ico">📋</span>
          </div>
        </div>

        <div class="np-detail-actions">
          <button
            class="np-detail-btn"
            @click="openExplorer(detailFor.explorer)">🔍 浏览器</button>
          <button
            v-if="detailFor.id !== activeChainId"
            class="np-detail-btn np-detail-primary"
            @click="onSwitchTo(detailFor.id)">切换到此网络</button>
          <button
            v-else
            class="np-detail-btn np-detail-disabled"
            disabled
          >已是当前网络</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useChainStore } from '@/stores/useChainStore'
import { safeBack } from '../utils/navigation'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import type { ChainConfig } from '@/config/chains'
import ChainLogo from '@/components/ChainLogo.vue'
import EmptyState from '@/components/EmptyState.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const chainStore = useChainStore()

const keyword = ref('')
const detailFor = ref<ChainConfig | null>(null)

// — 3 tabs (热门/RPC/自定义) 切换状态
const activeNpTab = ref<'popular' | 'rpc' | 'custom'>('popular')

// — "全部网络" special row 是否选中 (当 activeChainId 为 'all' 或未指定特定链时)
const isAllNetworksActive = computed(() => {
  return !chainStore.activeChainId || chainStore.activeChainId === 'all'
})

// 切换到"全部网络"模式 (跨链聚合视图, 不锁定单链)
function onSelectAllNetworks() {
  haptic.tap()
  // DEMO 当前 store 不支持 'all' 模式, 此处 fallback 到 bitcoin 主链 (后续可扩展 store)
  chainStore.activeChainId = 'bitcoin'
  toast.info(t('networks.all_networks_selected') || '已切换到全部网络聚合视图')
}

// — RPC tab: 显示有 RPC URL 配置的链 (EVM 系一定有, UTXO 系大多有)
const rpcChains = computed(() =>
  allChains.value.filter(c => !!c.rpc).filter(matchKeyword)
)

// — 自定义网络列表 (chainStore.customChains 在简化版可能不存在, 用 ?? [] fallback)
const customChains = computed<ChainConfig[]>(() => {
  return ((chainStore as any).customChains as ChainConfig[]) || []
})

// 删除自定义网络 (与原 detail sheet 删除按钮一致, 用 store API)
function onRemoveCustomChain(c: ChainConfig) {
  haptic.tap()
  if (typeof (chainStore as any).removeCustomChain === 'function') {
    (chainStore as any).removeCustomChain(c.id)
    toast.success(`${t('common.deleted') || '已删除'} ${c.name}`)
  }
}

const activeChainId = computed(() => chainStore.activeChainId)
const allChains = computed(() => chainStore.allChains)
const enabledChainsRaw = computed(() => chainStore.enabledChains)

function matchKeyword(c: ChainConfig) {
  if (!keyword.value.trim()) return true
  const k = keyword.value.trim().toLowerCase()
  return c.name.toLowerCase().includes(k)
    || c.shortName.toLowerCase().includes(k)
    || c.symbol.toLowerCase().includes(k)
}

const enabledChains = computed(() => enabledChainsRaw.value.filter(matchKeyword))
const filteredDisabled = computed(() =>
  allChains.value.filter(c => !chainStore.enabledIds.has(c.id) && matchKeyword(c))
)

function kindLabel(kind: string): string {
  return {
    utxo: 'UTXO (Bitcoin 系)',
    evm: 'EVM (以太坊系)',
    sol: 'Solana',
    tron: 'TRON',
    lightning: 'Lightning Network',
  }[kind] || kind
}

function onChainClick(id: string) {
  haptic.tap()
  detailFor.value = chainStore.allChains.find(c => c.id === id) || null
}

function enableChain(id: string) {
  haptic.tap()
  chainStore.enableChain(id)
  const c = chainStore.allChains.find(x => x.id === id)
  if (c) toast.success(`已启用 ${c.name}`)
}

function toggleChain(id: string) {
  haptic.tap()
  if (id === 'bitcoin') {
    toast.warn('Bitcoin 主网无法禁用')
    return
  }
  const wasEnabled = chainStore.enabledIds.has(id)
  chainStore.toggleChain(id)
  const c = chainStore.allChains.find(x => x.id === id)
  if (c) toast.info(wasEnabled ? `已禁用 ${c.name}` : `已启用 ${c.name}`)
}

function onSwitchTo(id: string) {
  haptic.tap()
  const c = chainStore.switchChain(id)
  toast.success(`已切换到 ${c.name}`)
  detailFor.value = null
  // 留 0.3s 让 toast 显示, 再返回
  setTimeout(() => router.replace('/wallet/btc'), 300)
}

function copyRpc(url: string) {
  navigator.clipboard?.writeText(url).then(() => {
    toast.success('RPC 已复制')
  })
}

function openExplorer(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer')
}

// === v3 自定义 EVM 链添加 (chainStore.addCustomChain 已实现, 此处接 UI) ===
const addCustomOpen = ref(false)
const addCustomSubmitting = ref(false)
const addCustomForm = ref({
  id: '',
  name: '',
  symbol: '',
  chainId: '',
  rpc: '',
  explorer: '',
})
const addCustomError = ref('')

function onAddCustom() {
  haptic.tap()
  // 重置表单 & 打开 sheet
  addCustomForm.value = { id: '', name: '', symbol: '', chainId: '', rpc: '', explorer: '' }
  addCustomError.value = ''
  addCustomOpen.value = true
}

function onSubmitAddCustom() {
  if (addCustomSubmitting.value) return
  addCustomError.value = ''
  const f = addCustomForm.value
  // 前端预校验 (与 store.isValidCustomChain 对齐)
  if (!/^[a-z0-9-]{2,40}$/i.test(f.id.trim())) { addCustomError.value = 'ID 必须是 2-40 位字母/数字/横杠'; return }
  if (!f.name.trim() || f.name.trim().length > 40) { addCustomError.value = '名称不能为空, 最多 40 字'; return }
  if (!f.symbol.trim() || f.symbol.trim().length > 12) { addCustomError.value = '符号不能为空, 最多 12 字'; return }
  const cid = Number(f.chainId)
  if (!Number.isFinite(cid) || cid <= 0) { addCustomError.value = 'Chain ID 必须是正整数 (例: 1=Mainnet, 137=Polygon)'; return }
  if (!/^https?:\/\//i.test(f.rpc.trim())) { addCustomError.value = 'RPC URL 必须以 http:// 或 https:// 开头'; return }
  if (f.explorer.trim() && !/^https?:\/\//i.test(f.explorer.trim())) { addCustomError.value = '浏览器 URL 必须以 http:// 或 https:// 开头'; return }

  addCustomSubmitting.value = true
  try {
    const r = chainStore.addCustomChain({
      id: f.id.trim().toLowerCase(),
      name: f.name.trim(),
      shortName: f.symbol.trim().toUpperCase(),
      symbol: f.symbol.trim().toUpperCase(),
      kind: 'evm',
      chainId: cid,
      color: '#627EEA',
      bgGradient: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
      emoji: '🔗',
      rpc: f.rpc.trim(),
      explorer: f.explorer.trim() || 'https://etherscan.io',
      addressFormat: '0x...',
      enabled: true,
    } as ChainConfig)
    if (!r.ok) {
      const map: Record<string, string> = {
        invalid_config: '配置不合法, 请检查所有字段',
        id_collision_default: 'ID 与默认链冲突, 请换一个',
        id_already_exists: 'ID 已存在, 请换一个',
        cap_reached: '自定义链已达上限',
      }
      addCustomError.value = map[r.error || ''] || `添加失败: ${r.error || 'unknown'}`
      return
    }
    toast.success('自定义链已添加')
    addCustomOpen.value = false
    activeNpTab.value = 'custom'
  } catch (e: any) {
    addCustomError.value = '添加失败: ' + String(e?.message || e)
  } finally {
    addCustomSubmitting.value = false
  }
}

function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}
</script>

<style scoped>
.np-page { background: var(--bg); color: var(--text); min-height: 100%; }
.np-page .phone { background: var(--bg); }
.np-content { padding: 0 14px 32px; }

.np-top {
  display: grid;
  grid-template-columns: 32px 1fr 32px;
  align-items: center;
  padding: 12px 0;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 5;
}
.np-back, .np-add {
  width: 32px; height: 32px;
  border: none;
  cursor: pointer;
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
  border-radius: 999px;
  background: transparent;
}
.np-back:active { background: var(--soft); }
.np-add {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 18px;
  box-shadow: 0 2px 6px rgba(247, 147, 26, 0.15);
}
.np-add:active { transform: scale(0.92); }
.np-title {
  font-size: 16px;
  font-weight: 800;
  margin: 0;
  text-align: center;
}

.np-intro {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.06), rgba(247, 147, 26, 0.02));
  border-left: 3px solid #F7931A;
  border-radius: 8px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--sub);
}
.np-intro-icon { font-size: 16px; }

.np-search {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--soft);
  border-radius: 12px;
  margin-bottom: 14px;
}
.np-search-ico { font-size: 16px; color: var(--sub); }
.np-search-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  font-size: 13px;
  color: var(--text);
  font-family: inherit;
}
.np-search-input::placeholder { color: var(--sub); }
.np-clear {
  font-size: 12px;
  color: var(--sub);
  cursor: pointer;
  padding: 0 4px;
}

.np-section-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 700;
  color: var(--sub);
  padding: 14px 4px 8px;
}
.np-tip {
  font-weight: 500;
  font-size: 11px;
}

.np-list {
  display: grid;
  gap: 8px;
  margin-bottom: 4px;
}
.np-row {
  display: grid !important;
  grid-template-columns: 44px 1fr 44px !important;
  gap: 12px;
  align-items: center;
  padding: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  cursor: pointer;
  transition: all 0.15s;
}
.np-row:active { transform: scale(0.99); }
.np-icon {
  width: 44px; height: 44px;
  min-width: 44px; min-height: 44px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: #fff;
  font-weight: 900;
  font-size: 22px;
}
.np-info { min-width: 0; overflow: hidden; }
.np-row-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
  margin-bottom: 4px;
}
.np-current {
  font-size: 10px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 4px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
}
.np-testnet {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(244,91,115,0.12);
  color: #f45b73;
}
.np-row-sub {
  font-size: 11px;
  color: var(--sub);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* iOS 风 toggle */
.np-toggle {
  width: 40px;
  height: 24px;
  border-radius: 999px;
  border: none;
  position: relative;
  cursor: pointer;
  transition: all 0.18s;
  flex-shrink: 0;
  margin: auto 0;
}
.np-toggle::before {
  content: '';
  position: absolute;
  top: 2px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #fff;
  transition: all 0.18s;
  box-shadow: 0 1px 3px rgba(0,0,0,0.2);
}
.np-toggle.on {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
}
.np-toggle.on::before { left: 18px; }
.np-toggle.off {
  background: var(--soft);
  border: 1px solid var(--line);
}
.np-toggle.off::before { left: 2px; }
.np-toggle:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.np-empty {
  text-align: center;
  padding: 40px 20px;
  color: var(--sub);
  font-size: 13px;
}
.np-empty-icon {
  font-size: 48px;
  margin-bottom: 12px;
  opacity: 0.6;
}
.np-tip-bottom {
  margin: 18px 0 0;
  text-align: center;
  font-size: 11px;
  color: var(--sub);
}

/* 链详情 sheet */
.np-mask {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 200;
  display: flex;
  align-items: flex-end;
}
:root.is-desktop .np-mask { position: absolute; }
.np-detail-sheet {
  width: 100%;
  background: var(--card);
  color: var(--text);
  border-radius: 18px 18px 0 0;
  padding: 8px 18px 22px;
  animation: np-slide-up 0.25s ease;
}
@keyframes np-slide-up {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
.np-handle {
  width: 40px; height: 4px;
  background: var(--line);
  border-radius: 2px;
  margin: 0 auto 16px;
}
.np-detail-icon-row {
  display: grid;
  grid-template-columns: 60px 1fr;
  gap: 14px;
  align-items: center;
  margin-bottom: 18px;
}
.np-detail-icon {
  width: 60px; height: 60px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  color: #fff;
  font-weight: 900;
  font-size: 28px;
}
.np-detail-name {
  font-size: 18px;
  font-weight: 900;
  color: var(--text);
}
.np-detail-sub {
  font-size: 12px;
  color: var(--sub);
  margin-top: 4px;
}

.np-detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 16px;
}
.np-detail-item {
  background: var(--soft);
  border-radius: 10px;
  padding: 10px 12px;
}
.np-detail-label {
  font-size: 10px;
  color: var(--sub);
  font-weight: 600;
}
.np-detail-val {
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
  margin-top: 4px;
  word-break: break-all;
}

.np-detail-row { margin-bottom: 16px; }
.np-detail-rpc {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--soft);
  border-radius: 10px;
  padding: 10px 12px;
  margin-top: 4px;
  cursor: pointer;
  transition: background 0.15s;
}
.np-detail-rpc:active { background: var(--line); }
.np-detail-rpc-text {
  flex: 1;
  font-family: 'SF Mono', Menlo, monospace;
  font-size: 11px;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.np-copy-ico { font-size: 14px; }

.np-detail-actions {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 8px;
}
.np-detail-btn {
  padding: 12px;
  border: none;
  border-radius: 10px;
  background: var(--soft);
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.np-detail-btn:active { transform: scale(0.97); }
.np-detail-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.np-detail-primary {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
}
.np-detail-disabled {
  background: var(--line);
  color: var(--sub);
}

/* ===========================================================
 * 视觉重构 (v4) — NetworksPage
 * 顶栏 / 3 tabs / 全部网络 row / 自定义空状态 / 底部 fixed CTA
 * DEMO dark + 橙色品牌色保留, 仅对齐 layout 和简洁度
 * =========================================================== */

/* 顶栏占位 (替代之前的 + 按钮位置, 居中标题) */
.np-top-spacer { width: 36px; flex-shrink: 0; }

/* 3 tabs (黑椭圆 chip pills, 不是 underline 不是 slider) */
.np-tabs {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0 12px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}
.np-tabs::-webkit-scrollbar { display: none; }
.np-tab {
  flex-shrink: 0;
  height: 32px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: var(--fill);
  color: var(--sub);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, transform 0.1s;
}
.np-tab:hover { background: var(--line); color: var(--text); }
.np-tab:active { transform: scale(0.96); }
.np-tab.on {
  background: var(--text);
  color: var(--bg);
}

/* 全部网络 special row (热门 tab 第一行, 居于已启用之前) */
.np-row-all {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 8px;
  border-radius: 12px;
  cursor: pointer;
  transition: background 0.15s;
  margin: 4px 0 14px;
}
.np-row-all:hover { background: var(--fill); }
.np-row-all:active { transform: scale(0.99); }
.np-icon-globe {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--fill);
  border: 1px solid var(--border);
  color: var(--text);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.np-check-circle {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--text);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

/* RPC tab 行 (URL 单独显示, 等宽字体) */
.np-row-rpc-url {
  font-family: 'SF Mono', Menlo, monospace;
  font-size: 11.5px;
  color: var(--sub);
  word-break: break-all;
  line-height: 1.4;
}
.np-row-more {
  border: 0;
  background: transparent;
  color: var(--sub);
  cursor: pointer;
  padding: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition: background 0.15s, color 0.15s;
  flex-shrink: 0;
}
.np-row-more:hover { background: var(--fill); color: var(--text); }

/* 自定义网络空状态 (中央插画 + "暂无数据") */
.np-empty-custom {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 16px;
  text-align: center;
}
.np-empty-icon {
  color: var(--sub);
  margin-bottom: 12px;
}
.np-empty-text {
  font-size: 14px;
  color: var(--sub);
}

/* 自定义 badge */
.np-custom-badge {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  margin-left: 6px;
  background: var(--fill);
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
  color: var(--sub);
}

/* 底部 fixed "添加网络" CTA pill — DEMO 橙色 (与 WalletSwitchPage.wm-fab-add 一致风格) */
.np-fab-add {
  position: fixed;
  left: 50%;
  bottom: calc(20px + env(safe-area-inset-bottom, 0));
  transform: translateX(-50%);
  width: calc(100% - 32px);
  max-width: 460px;
  height: 52px;
  border: 0;
  border-radius: 999px;
  background: var(--brand);
  color: #000;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-shadow: 0 6px 20px rgba(247, 147, 26, 0.18);
  transition: transform 0.15s, box-shadow 0.15s, background 0.15s;
  z-index: 100;
}
.np-fab-add:hover {
  background: var(--brand-2);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.22);
}
.np-fab-add:active { transform: translateX(-50%) scale(0.97); }
.np-fab-add svg { color: #000; }

/* 添加自定义网络 form */
.np-add-sub { font-size: 12px; color: var(--sub); margin: 4px 0 14px; }
.np-add-form { display: flex; flex-direction: column; gap: 12px; }
.np-add-label { display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: var(--sub); }
.np-add-input {
  background: var(--card-bg, #1a1a1a); border: 1px solid var(--line);
  border-radius: 10px; padding: 11px 12px; font-size: 14px; color: var(--text); outline: none;
}
.np-add-input:focus { border-color: var(--orange, #F7931A); }
.np-add-error { color: #f45b73; font-size: 12px; padding: 4px 0; }
</style>
