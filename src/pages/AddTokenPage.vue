<template>
  <div class="at-page">
    <div class="phone">
      <div class="at-content">
        <header class="at-top">
          <button class="at-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
          <h1 class="at-title">{{ t('asset.add') }}</h1>
          <span class="at-spacer"></span>
        </header>

        <!-- Tab: 搜索 / 自定义 -->
        <div class="at-tabs">
          <span :class="{ active: tab === 'search' }" @click="tab = 'search'">{{ t('common.search') }}</span>
          <span :class="{ active: tab === 'custom' }" @click="tab = 'custom'">{{ t('common.custom') }}</span>
        </div>

        <!-- 搜索代币 -->
        <div v-if="tab === 'search'" class="at-search-pane">
          <div class="at-search-box">
            <span class="at-search-ico"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
            <input
              v-model="keyword"
              class="at-search-input"
              placeholder="搜索代币名称或合约地址"
              @input="onSearch"
            />
            <span v-if="keyword" class="at-clear" @click="keyword = ''">✕</span>
          </div>

          <!-- 当前链提示 -->
          <div class="at-chain-tip">
            <span class="at-chip" :style="{ background: chainStore.activeChain.bgGradient }">
              {{ chainStore.activeChain.emoji }}
            </span>
            <span>在 {{ chainStore.activeChain.name }} 上搜索</span>
            <span class="at-switch-link" @click="onSwitchChain">{{ t('common.switch_arrow') }}</span>
          </div>

          <!-- 流行代币 -->
          <div class="at-section-head" v-if="!keyword">流行代币</div>
          <div v-if="!keyword" class="at-list">
            <div
              v-for="t in popularTokens"
              :key="t.symbol"
              class="at-token-row"
              @click="onAddToken(t)">
              <TokenIcon :symbol="t.symbol" :color="t.color" :size="36" />
              <div class="at-token-info">
                <div class="at-token-name">
                  <span>{{ t.symbol }}</span>
                  <span v-if="t.verified" class="at-verified">✓</span>
                </div>
                <div class="at-token-sub">{{ t.name }} · {{ t.network }}</div>
              </div>
              <button class="at-add-btn" :class="{ added: addedSet.has(t.symbol) }" @click.stop="onAddToken(t)">
                {{ addedSet.has(t.symbol) ? '已添加' : '+ 添加' }}
              </button>
            </div>
          </div>

          <!-- 搜索结果 -->
          <div v-if="keyword" class="at-list">
            <div v-if="filteredResults.length === 0" class="at-empty">
              未找到 "{{ keyword }}"
            </div>
            <div
              v-for="t in filteredResults"
              :key="t.symbol"
              class="at-token-row"
              @click="onAddToken(t)">
              <TokenIcon :symbol="t.symbol" :color="t.color" :size="36" />
              <div class="at-token-info">
                <div class="at-token-name">
                  <span>{{ t.symbol }}</span>
                  <span v-if="t.verified" class="at-verified">✓</span>
                </div>
                <div class="at-token-sub">{{ t.name }} · {{ t.network }}</div>
              </div>
              <button class="at-add-btn" :class="{ added: addedSet.has(t.symbol) }" @click.stop="onAddToken(t)">
                {{ addedSet.has(t.symbol) ? '已添加' : '+ 添加' }}
              </button>
            </div>
          </div>
        </div>

        <!-- 自定义合约地址 -->
        <div v-else class="at-custom-pane">
          <div class="at-warn-card">
            <div class="at-warn-ico">⚠️</div>
            <div class="at-warn-text">
              <div class="at-warn-title">自定义代币风险</div>
              <div class="at-warn-sub">仅添加你信任的代币。恶意合约可能有交易陷阱、抽水或无法卖出</div>
            </div>
          </div>

          <div class="at-section">
            <label class="at-label">合约地址</label>
            <div class="at-input-wrap">
              <input
                v-model="contractAddr"
                class="at-input"
                :class="{ valid: isValidContract, invalid: contractAddr && !isValidContract }"
                placeholder="0x... (在当前网络上)"
                spellcheck="false"
                @input="onContractInput"
              />
              <button class="at-paste-btn" @click="onPasteContract" :title="t('common.paste')">📋</button>
              <button class="at-scan-btn" @click="openScan" :title="t('common.scan')">⊞</button>
            </div>
            <div class="at-validation" :class="{ ok: isValidContract, err: contractAddr && !isValidContract }">
              {{ contractValidationMsg }}
            </div>
          </div>

          <!-- 自动识别后的代币信息 -->
          <div v-if="detectedToken" class="at-detected">
            <div class="at-detected-head">✓ 已识别代币</div>
            <div class="at-detected-row">
              <TokenIcon :symbol="detectedToken.symbol" :color="detectedToken.color" :size="36" />
              <div class="at-detected-info">
                <div class="at-detected-name">{{ detectedToken.symbol }}</div>
                <div class="at-detected-sub">{{ detectedToken.name }}</div>
              </div>
            </div>
            <div class="at-detected-meta">
              <div class="at-meta-item">
                <span class="at-meta-label">精度</span>
                <span class="at-meta-val">{{ detectedToken.decimals }}</span>
              </div>
              <div class="at-meta-item">
                <span class="at-meta-label">{{ t('brc20.max_supply') }}</span>
                <span class="at-meta-val">{{ detectedToken.totalSupply }}</span>
              </div>
            </div>
          </div>

          <button
            class="at-submit-btn"
            :disabled="!detectedToken"
            @click="onAddCustom">
            {{ detectedToken ? `添加 ${detectedToken.symbol}` : '请输入有效合约地址' }}
          </button>
        </div>
      </div>
    </div>

    <!-- QrScanSheet 已迁移到全局 ModalManager -->
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useChainStore } from '@/stores/useChainStore'
import { api, isBackendEnabled } from '@/api/backend'
import { getTokenMeta } from '@/services/approvalScanner'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import { useModal } from '@/composables/useModal'
import TokenIcon from '@/components/TokenIcon.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const chainStore = useChainStore()

const tab = ref<'search' | 'custom'>('search')

// === 搜索代币 ===
type Token = {
  symbol: string
  name: string
  network: string
  color: string
  verified: boolean
  decimals?: number
  totalSupply?: string
}

const popularTokens = ref<Token[]>([
  { symbol: 'USDT',  name: 'Tether USD',         network: 'Bitcoin',  color: 'linear-gradient(135deg,#26A17B,#5DCFAE)', verified: true },
  { symbol: 'USDC',  name: 'USD Coin',           network: 'Bitcoin',  color: 'linear-gradient(135deg,#2775CA,#5394DD)', verified: true },
  { symbol: 'ORDI',  name: 'Ordinals',           network: 'Bitcoin',  color: 'linear-gradient(135deg,#000,#404040)',     verified: true },
  { symbol: 'SATS',  name: '1000Sats',           network: 'Bitcoin',  color: 'linear-gradient(135deg,#a18cd1,#fbc2eb)', verified: true },
  { symbol: 'RATS',  name: 'Rats (Ordinals)',    network: 'Bitcoin',  color: 'linear-gradient(135deg,#ee9ca7,#ffdde1)', verified: true },
  { symbol: 'PEPE',  name: 'Pepe',               network: 'Ethereum', color: 'linear-gradient(135deg,#3D8E2F,#A4D87A)', verified: true },
  { symbol: 'SHIB',  name: 'Shiba Inu',          network: 'Ethereum', color: 'linear-gradient(135deg,#FFA40A,#FFD37A)', verified: true },
  { symbol: 'LINK',  name: 'Chainlink',          network: 'Ethereum', color: 'linear-gradient(135deg,#2A5ADA,#6884E5)', verified: true },
  { symbol: 'UNI',   name: 'Uniswap',            network: 'Ethereum', color: 'linear-gradient(135deg,#FF007A,#FF6BAA)', verified: true },
  { symbol: 'CAKE',  name: 'PancakeSwap',        network: 'BNB Chain', color: 'linear-gradient(135deg,#D1884F,#E8B27E)', verified: true },
])

const keyword = ref('')
const ADDED_TOKENS_KEY = 'dex_added_tokens'
function loadAddedTokens(): Set<string> {
  try {
    const raw = localStorage.getItem(ADDED_TOKENS_KEY)
    if (raw) return new Set(JSON.parse(raw))
  } catch { /* 静默 */ }
  return new Set(['USDT'])
}
function saveAddedTokens() {
  try { localStorage.setItem(ADDED_TOKENS_KEY, JSON.stringify([...addedSet.value])) } catch { /* 静默 */ }
}
const addedSet = ref<Set<string>>(loadAddedTokens())

// 后端交易对缓存
const backendTokens = ref<Token[]>([])

async function loadBackendPairs() {
  if (!isBackendEnabled()) return
  try {
    const pairs = await api.listPairs()
    if (!pairs?.length) return
    const seen = new Set(popularTokens.value.map(t => t.symbol))
    for (const p of pairs) {
      const base = p.base_asset
      if (!seen.has(base)) {
        seen.add(base)
        backendTokens.value.push({
          symbol: base,
          name: base,
          network: 'Bitcoin',
          color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
          verified: false,
        })
      }
    }
  } catch { /* 静默 */ }
}

const allTokens = computed(() => [...popularTokens.value, ...backendTokens.value])

const filteredResults = computed(() => {
  if (!keyword.value.trim()) return []
  const k = keyword.value.trim().toLowerCase()
  return allTokens.value.filter(t =>
    t.symbol.toLowerCase().includes(k) ||
    t.name.toLowerCase().includes(k)
  )
})

function onSearch() {/* search trigger */}

function onAddToken(t: Token) {
  haptic.tap()
  if (addedSet.value.has(t.symbol)) {
    toast.info(`${t.symbol} 已在你的代币列表`)
    return
  }
  addedSet.value = new Set([...addedSet.value, t.symbol])
  saveAddedTokens()
  toast.success(`已添加 ${t.symbol}`)
}

function onSwitchChain() {
  router.push('/wallet/networks')
}

// === 自定义代币 ===
const contractAddr = ref('')
const detectedToken = ref<Token | null>(null)

const isValidContract = computed(() => {
  const a = contractAddr.value.trim()
  if (!a) return false
  // EVM 地址
  if (/^0x[a-fA-F0-9]{40}$/.test(a)) return true
  // BTC 铭文/Runes ID (mock)
  if (/^[a-z0-9]{6,}/i.test(a) && a.length >= 6) return true
  return false
})

const contractValidationMsg = computed(() => {
  const a = contractAddr.value.trim()
  if (!a) return ''
  return isValidContract.value ? '✓ 地址格式正确, 正在识别...' : '✗ 无效合约地址'
})

let detectTimer: any = null
function onContractInput() {
  detectedToken.value = null
  if (detectTimer) clearTimeout(detectTimer)
  if (!isValidContract.value) return

  detectTimer = setTimeout(async () => {
    const addr = contractAddr.value.trim()
    const chain = chainStore.activeChain
    // EVM 链: 真调 ERC20 metadata RPC
    if (chain.kind === 'evm' && /^0x[a-fA-F0-9]{40}$/.test(addr)) {
      try {
        const meta = await getTokenMeta(chain.id, addr)
        detectedToken.value = {
          symbol: meta.symbol || 'UNKNOWN',
          name: meta.name || '自定义代币',
          network: chain.name,
          color: 'linear-gradient(135deg,#707A8A,#D1D5DB)',
          verified: false,
          decimals: typeof meta.decimals === 'number' ? meta.decimals : 18,
          totalSupply: '',
        }
      } catch (e) {
        console.warn('[AddToken] getTokenMeta failed:', e)
        detectedToken.value = null
      }
      return
    }
    // 非 EVM 链 (BTC 铭文/Runes 等): 暂无统一 metadata 路径, 显占位让用户手填
    detectedToken.value = {
      symbol: 'CUSTOM',
      name: '自定义代币',
      network: chain.name,
      color: 'linear-gradient(135deg,#707A8A,#D1D5DB)',
      verified: false,
      decimals: 0,
      totalSupply: '',
    }
  }, 500)
}

const modal = useModal()
async function openScan() {
  const value = await modal.scanQr({
    title: '扫描合约地址',
    description: `扫描 ${chainStore.activeChain.name} 上的代币合约二维码`,
    pastePlaceholder: '或粘贴合约地址',
  })
  if (!value) return
  contractAddr.value = value.trim()
  onContractInput()
  toast.success('已填入合约地址')
}

function onPasteContract() {
  haptic.tap()
  navigator.clipboard?.readText().then((txt) => {
    if (txt) {
      contractAddr.value = txt.trim()
      onContractInput()
      toast.success('已粘贴')
    }
  }).catch(() => toast.error('读取剪贴板失败'))
}

function onAddCustom() {
  if (!detectedToken.value) return
  haptic.tap()
  addedSet.value = new Set([...addedSet.value, detectedToken.value.symbol])
  toast.success(`已添加 ${detectedToken.value.symbol}`)
  setTimeout(() => safeBack(router, route.name as string), 600)
}

function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}

onMounted(() => {
  loadBackendPairs()
})
</script>

<style scoped>
.at-page { background: var(--bg); color: var(--text); min-height: 100%; }
.at-page .phone { background: var(--bg); }
.at-content { padding: 0 14px 32px; }

.at-top {
  display: grid;
  grid-template-columns: 32px 1fr 32px;
  align-items: center;
  padding: 12px 0;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 5;
}
.at-back {
  width: 32px; height: 32px;
  border: none;
  background: transparent;
  font-size: 22px;
  color: var(--text);
  cursor: pointer;
  border-radius: 999px;
}
.at-back:active { background: var(--soft); }
.at-title { font-size: 16px; font-weight: 800; margin: 0; text-align: center; }
.at-spacer { width: 32px; }

/* Tabs */
.at-tabs {
  display: flex;
  background: var(--soft);
  border-radius: 999px;
  padding: 4px;
  margin-bottom: 16px;
}
.at-tabs span {
  flex: 1;
  padding: 8px 0;
  text-align: center;
  font-size: 13px;
  font-weight: 700;
  color: var(--sub);
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.18s;
}
.at-tabs .active {
  background: var(--card);
  color: var(--text);
  box-shadow: 0 1px 3px rgba(0,0,0,0.08);
}

/* 搜索 */
.at-search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--soft);
  border-radius: 12px;
  margin-bottom: 12px;
}
.at-search-ico { font-size: 16px; color: var(--sub); }
.at-search-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  font-size: 13px;
  color: var(--text);
  font-family: inherit;
}
.at-search-input::placeholder { color: var(--sub); }
.at-clear { font-size: 12px; color: var(--sub); cursor: pointer; padding: 0 4px; }

.at-chain-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.08), rgba(247, 147, 26, 0.04));
  border: 1px solid rgba(247, 147, 26, 0.18);
  border-radius: 10px;
  font-size: 12px;
  color: var(--text);
  margin-bottom: 14px;
}
.at-chip {
  width: 22px; height: 22px;
  border-radius: 6px;
  display: grid; place-items: center;
  color: #fff;
  font-weight: 900;
  font-size: 12px;
}
.at-switch-link {
  margin-left: auto;
  font-size: 12px;
  font-weight: 700;
  color: #C76E0A;
  cursor: pointer;
}

.at-section-head {
  font-size: 12px;
  font-weight: 700;
  color: var(--sub);
  padding: 12px 4px 8px;
}

.at-list { display: grid; gap: 8px; }

.at-token-row {
  display: grid !important;
  grid-template-columns: 40px 1fr auto !important;
  gap: 12px;
  align-items: center;
  padding: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
}
.at-token-row:active { background: var(--soft); }
.at-token-icon {
  width: 40px; height: 40px;
  border-radius: 50%;
  display: grid; place-items: center;
  color: #fff;
  font-weight: 900;
  font-size: 16px;
}
.at-token-info { min-width: 0; overflow: hidden; }
.at-token-name {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
}
.at-verified {
  font-size: 10px;
  font-weight: 900;
  color: #fff;
  background: #F7931A;
  width: 14px; height: 14px;
  border-radius: 50%;
  display: inline-grid;
  place-items: center;
}
.at-token-sub {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
}
.at-add-btn {
  padding: 6px 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.15s;
}
.at-add-btn:active { transform: scale(0.95); }
.at-add-btn.added {
  background: var(--soft);
  color: var(--sub);
}

.at-empty {
  text-align: center;
  padding: 32px 0;
  color: var(--sub);
  font-size: 13px;
}

/* 自定义 */
.at-warn-card {
  display: grid;
  grid-template-columns: 32px 1fr;
  gap: 10px;
  padding: 12px;
  background: linear-gradient(135deg, rgba(244,91,115,0.08), rgba(255,180,70,0.04));
  border: 1px solid rgba(244,91,115,0.20);
  border-radius: 12px;
  margin-bottom: 16px;
}
.at-warn-ico {
  font-size: 20px;
  align-self: center;
}
.at-warn-title {
  font-size: 13px;
  font-weight: 800;
  color: #C76E0A;
}
.at-warn-sub {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
  line-height: 1.5;
}

.at-section { margin-bottom: 16px; }
.at-label {
  display: block;
  font-size: 12px;
  font-weight: 700;
  color: var(--sub);
  margin-bottom: 8px;
  padding-left: 4px;
}
.at-input-wrap {
  position: relative;
}
.at-input {
  width: 100%;
  padding: 12px 48px 12px 14px;
  border: 1.5px solid var(--line);
  border-radius: 12px;
  background: var(--card);
  color: var(--text);
  font-size: 13px;
  font-family: 'SF Mono', Menlo, monospace;
  outline: none;
  transition: border-color 0.15s;
  box-sizing: border-box;
  word-break: break-all;
}
.at-input:focus { border-color: #F7931A; }
.at-input.valid { border-color: #19c37d; }
.at-input.invalid { border-color: #f45b73; }
.at-scan-btn {
  position: absolute;
  top: 50%;
  right: 48px;
  transform: translateY(-50%);
  width: 32px; height: 32px;
  border: none;
  border-radius: 6px;
  background: var(--soft);
  font-size: 14px;
  cursor: pointer;
  font-weight: 800;
  color: var(--text);
}
.at-scan-btn:active { transform: translateY(-50%) scale(0.92); }
.at-paste-btn {
  position: absolute;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  width: 32px; height: 32px;
  border: none;
  border-radius: 6px;
  background: var(--soft);
  font-size: 14px;
  cursor: pointer;
}
.at-paste-btn:active { transform: translateY(-50%) scale(0.92); }
.at-validation {
  font-size: 11px;
  margin-top: 6px;
  padding: 0 4px;
  color: var(--sub);
}
.at-validation.ok { color: #19c37d; }
.at-validation.err { color: #f45b73; }

.at-detected {
  background: linear-gradient(135deg, rgba(25,195,125,0.08), rgba(25, 195, 125, 0.04));
  border: 1px solid rgba(25,195,125,0.20);
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 16px;
}
.at-detected-head {
  font-size: 12px;
  font-weight: 800;
  color: #19c37d;
  margin-bottom: 10px;
}
.at-detected-row {
  display: grid;
  grid-template-columns: 44px 1fr;
  gap: 12px;
  align-items: center;
  margin-bottom: 12px;
}
.at-detected-icon {
  width: 44px; height: 44px;
  border-radius: 50%;
  display: grid; place-items: center;
  color: #fff;
  font-weight: 900;
  font-size: 18px;
}
.at-detected-name { font-size: 16px; font-weight: 800; color: var(--text); }
.at-detected-sub { font-size: 11px; color: var(--sub); margin-top: 2px; }
.at-detected-meta {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.at-meta-item {
  background: var(--card);
  border-radius: 8px;
  padding: 8px 10px;
}
.at-meta-label { display: block; font-size: 10px; color: var(--sub); }
.at-meta-val { display: block; font-size: 13px; font-weight: 700; margin-top: 2px; }

.at-submit-btn {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.15);
}
.at-submit-btn:disabled {
  opacity: 0.4;
  background: var(--soft);
  color: var(--sub);
  box-shadow: none;
  cursor: not-allowed;
}
.at-submit-btn:not(:disabled):active { transform: scale(0.98); }
</style>
