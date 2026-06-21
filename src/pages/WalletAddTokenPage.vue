<!--
  WalletAddTokenPage.vue — 自定义币种页 ( 整页表单, 2026-05-08)

  界面参考:
    - 标题: "自定义币种" (header 居中)
    - 第一字段: 网络 (chain 下拉, 点开链选 sheet)
    - BTC 链分支:
        协议 (BRC-20 / Runes)
        币种名称 (输入)
    - EVM/SOL/TRON 分支:
        合约地址 (输入 + 自动检测)
        符号 (输入, detected 时 disabled 显示)
        币种精度 (输入, detected 时 disabled 显示)
    - 底部固定 "确认" 按钮 (灰 disabled / 主色 enabled)

  完全独立, 不再 wrap AddCustomTokenSheet (避免上一版 sheet bottom mask
  退不掉 / sheet 体验体验不一致 的两个用户痛点).

  内部 logic 复用自 AddCustomTokenSheet (已经过 7 个安全 bug 加固):
    - isValidContract / sanitizeTokenString / decodeAbiString
    - localStorage dex_custom_tokens_v1 (200/链上限, schema 校验, 1MB cap)
-->
<template>
  <div class="wat-page">
    <header class="wat-header">
      <button class="wat-back" type="button" :aria-label="t('nav.back') || '返回'" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 18l-6-6 6-6"/>
        </svg>
      </button>
      <h1 class="wat-title">{{ t('addToken.title') || '自定义币种' }}</h1>
      <div class="wat-h-spacer"></div>
    </header>

    <div class="wat-form">
      <!-- 网络字段 -->
      <div class="wat-field">
        <label class="wat-label">{{ t('addToken.label_network') || '网络' }}</label>
        <button type="button" class="wat-select" @click="networkSheetOpen = true">
          <ChainLogo :chain="currentChain" size="xs" rounded="circle" />
          <span class="wat-select-text">{{ currentChain.name }}</span>
          <svg class="wat-select-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </button>
      </div>

      <!-- BTC 链分支: 协议 + 币种名称 -->
      <template v-if="currentChain.id === 'bitcoin'">
        <div class="wat-field">
          <label class="wat-label">{{ t('addToken.label_protocol') || '协议' }}</label>
          <button type="button" class="wat-select" @click="protocolSheetOpen = true">
            <span class="wat-select-text" :class="{ placeholder: !protocol }">
              {{ protocol ? protocolLabel(protocol) : (t('addToken.protocol_placeholder') || '请选择协议') }}
            </span>
            <svg class="wat-select-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="6 9 12 15 18 9"/>
            </svg>
          </button>
        </div>

        <div class="wat-field">
          <label class="wat-label">{{ t('addToken.label_ticker') || '币种名称' }}</label>
          <input
            v-model="tickerName"
            type="text"
            class="wat-input"
            :placeholder="t('addToken.ticker_placeholder') || '请输入币种名称'"
            :maxlength="32"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
      </template>

      <!-- EVM/SOL/TRON 分支: 合约地址 + 符号 + 币种精度 -->
      <template v-else>
        <div class="wat-field">
          <label class="wat-label">{{ t('addToken.label_contract') || '合约地址' }}</label>
          <input
            v-model="contractAddr"
            type="text"
            class="wat-input"
            :placeholder="t('addToken.contract_placeholder') || '输入合约地址'"
            :maxlength="100"
            autocomplete="off"
            spellcheck="false"
            @input="onContractChange"
          />
          <div v-if="loading" class="wat-hint loading">{{ t('addToken.detecting') || '链上检测中…' }}</div>
          <div v-else-if="errorMsg" class="wat-hint error">{{ errorMsg }}</div>
          <div v-else-if="detected" class="wat-hint ok">
            ✓ {{ t('addToken.detected') || '已检测' }} {{ detected.name ? '· ' + detected.name : '' }}
          </div>
        </div>

        <div class="wat-field">
          <label class="wat-label">{{ t('addToken.label_symbol') || '符号' }}</label>
          <input
            v-model="symbolInput"
            type="text"
            class="wat-input"
            :class="{ readonly: !!detected }"
            :placeholder="t('addToken.symbol_placeholder') || '输入货币符号'"
            :maxlength="12"
            :readonly="!!detected"
            autocomplete="off"
            spellcheck="false"
          />
        </div>

        <div class="wat-field">
          <label class="wat-label">{{ t('addToken.label_decimals') || '币种精度' }}</label>
          <input
            v-model="decimalsInput"
            type="text"
            inputmode="numeric"
            class="wat-input"
            :class="{ readonly: !!detected }"
            :placeholder="t('addToken.decimals_placeholder') || '支持最多小数点后 18 位'"
            :readonly="!!detected"
            autocomplete="off"
          />
        </div>
      </template>
    </div>

    <!-- 底部固定确认按钮 -->
    <div class="wat-footer">
      <button
        type="button"
        class="wat-confirm"
        :class="{ active: canConfirm, busy: adding }"
        :disabled="!canConfirm || adding"
        @click="onConfirm"
      >
        {{ adding ? (t('addToken.adding') || '添加中…') : (t('common.confirm') || '确认') }}
      </button>
    </div>

    <!-- 网络选择 sheet (内联 mini sheet, 与主 token-manage 页一致风格) -->
    <Teleport to="body">
      <div v-if="networkSheetOpen" class="wat-mask" @click.self="networkSheetOpen = false">
        <div class="wat-sheet">
          <div class="wat-sheet-h">
            <h2>{{ t('tokenManage.network_select') || '选择网络' }}</h2>
            <button type="button" class="wat-sheet-x" @click="networkSheetOpen = false">✕</button>
          </div>
          <ul class="wat-sheet-list">
            <li v-for="c in availableChains" :key="c.id" class="wat-sheet-row" @click="selectChain(c.id)">
              <ChainLogo :chain="c" size="sm" rounded="circle" />
              <div class="wat-sheet-mid">
                <div class="wat-sheet-name">{{ c.name }}</div>
                <div class="wat-sheet-sub">{{ chainKindLabel(c) }}</div>
              </div>
              <svg v-if="currentChain.id === c.id" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="var(--accent, #F7931A)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </li>
          </ul>
        </div>
      </div>
    </Teleport>

    <!-- BTC 协议选择 sheet -->
    <Teleport to="body">
      <div v-if="protocolSheetOpen" class="wat-mask" @click.self="protocolSheetOpen = false">
        <div class="wat-sheet">
          <div class="wat-sheet-h">
            <h2>{{ t('addToken.label_protocol') || '协议' }}</h2>
            <button type="button" class="wat-sheet-x" @click="protocolSheetOpen = false">✕</button>
          </div>
          <ul class="wat-sheet-list">
            <li v-for="p in BTC_PROTOCOLS" :key="p.id" class="wat-sheet-row" @click="selectProtocol(p.id)">
              <div class="wat-sheet-mid">
                <div class="wat-sheet-name">{{ p.label }}</div>
                <div class="wat-sheet-sub">{{ p.desc }}</div>
              </div>
              <svg v-if="protocol === p.id" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="var(--accent, #F7931A)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </li>
          </ul>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useChainStore } from '@/stores/useChainStore'
import { CHAIN_MAP } from '@/config/chains'
import type { ChainConfig } from '@/config/chains'
import ChainLogo from '@/components/ChainLogo.vue'
import { toast } from '@/stores/useToastStore'
import { useT } from '@/i18n'
import { bumpCustomTokensTick } from '@/services/customTokens'

const router = useRouter()
const route = useRoute()
const { t } = useT()
const chainStore = useChainStore()

// === state ===
const networkSheetOpen = ref(false)
const protocolSheetOpen = ref(false)
const protocol = ref<'brc20' | 'runes' | ''>('')
const tickerName = ref('')
const contractAddr = ref('')
const symbolInput = ref('')
const decimalsInput = ref('')
const detected = ref<{ contract: string; symbol: string; name: string; decimals: number } | null>(null)
const loading = ref(false)
const errorMsg = ref('')
const adding = ref(false)

const currentChain = computed<ChainConfig>(() => chainStore.activeChain)

const availableChains = computed<ChainConfig[]>(() => chainStore.enabledChains)

const BTC_PROTOCOLS = [
  { id: 'brc20', label: 'BRC-20', desc: 'Bitcoin Ordinals' },
  { id: 'runes', label: 'Runes', desc: 'Bitcoin Runes (Coming soon)' },
] as const

// === init: URL ?chain= 切换链 ===
onMounted(() => {
  const q = route.query.chain
  if (typeof q === 'string' && CHAIN_MAP[q]) {
    chainStore.switchChain(q)
  }
  // BTC 链默认协议 = brc20
  if (currentChain.value.id === 'bitcoin') protocol.value = 'brc20'
})

// 切链时 reset 字段 (避免脏数据)
watch(currentChain, () => {
  contractAddr.value = ''
  symbolInput.value = ''
  decimalsInput.value = ''
  detected.value = null
  errorMsg.value = ''
  tickerName.value = ''
  protocol.value = currentChain.value.id === 'bitcoin' ? 'brc20' : ''
})

// === navigation ===
function goBack() {
  // PWA / 直链 history.length ≤ 1 时 router.back() 静默失败。
  // fallback 优先 token-manage 父页; 如果是从 token-manage 进来 history.length > 1 的走 router.back。
  if (window.history.length > 1) router.back()
  else router.push('/wallet/token-manage')
}

function selectChain(chainId: string) {
  chainStore.switchChain(chainId)
  networkSheetOpen.value = false
}

function selectProtocol(p: 'brc20' | 'runes') {
  protocol.value = p
  protocolSheetOpen.value = false
}

function chainKindLabel(c: ChainConfig): string {
  if (c.id === 'bitcoin') return 'BRC-20 / Runes'
  if (c.id === 'solana') return 'SPL'
  if (c.id === 'tron') return 'TRC-20'
  if (c.kind === 'evm') return 'ERC-20'
  return c.kind || ''
}

function protocolLabel(id: 'brc20' | 'runes' | ''): string {
  return BTC_PROTOCOLS.find(p => p.id === id)?.label || ''
}

// === 安全常量 (复用自 AddCustomTokenSheet, Bug 259-264 加固) ===
const EVM_ADDR_RE = /^0x[0-9a-fA-F]{40}$/
const SOL_MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const TRON_ADDR_RE = /^T[1-9A-HJ-NP-Za-km-z]{33}$/
const SYMBOL_MAX_LEN = 12
const NAME_MAX_LEN = 64
const DECIMALS_MAX = 36
// 移除控制字符 / RTL override / zero-width, 防 symbol 钓鱼
const HIDDEN_UNICODE_RE = /[\u202A-\u202E\u2066-\u2069\u200B-\u200F\u061C\u00AD\u0000-\u001F\u007F]/g

function isValidContract(chainId: string, addr: string): boolean {
  const a = (addr ?? '').trim()
  if (!a) return false
  if (chainId === 'solana') return SOL_MINT_RE.test(a)
  if (chainId === 'tron') return TRON_ADDR_RE.test(a)
  return EVM_ADDR_RE.test(a)
}

function sanitizeTokenString(s: string, maxLen: number): string {
  if (typeof s !== 'string') return ''
  return s.replace(HIDDEN_UNICODE_RE, '').trim().slice(0, maxLen)
}

// [SAFETY-SCRUBBED] decodeAbiString 原供 EVM RPC 探测 symbol/name 解 ABI 字符串用,
// 该真实 RPC 探测路径已断开 (见 detectMetadata), 该 helper 随之移除。

// === 检测合约 ===
let debounceTimer: number | null = null
function onContractChange() {
  detected.value = null
  errorMsg.value = ''
  if (debounceTimer) window.clearTimeout(debounceTimer)
  if (!contractAddr.value.trim()) return
  debounceTimer = window.setTimeout(detectMetadata, 500)
}

async function detectMetadata() {
  loading.value = true
  errorMsg.value = ''
  try {
    const contract = contractAddr.value.trim()
    const cid = currentChain.value.id
    if (!isValidContract(cid, contract)) {
      throw new Error(t('addToken.err_invalid_contract') || '合约地址格式无效')
    }
    // [SAFETY-SCRUBBED] demo 不连任何真实链上 RPC 做代币元数据自动探测。
    // 原 Solana 走 fetch('https://api.mainnet-beta.solana.com') getTokenSupply,
    // 原 EVM 走 evmService.callContract 真 RPC 读 symbol/decimals/name, 已全部断开。
    // 这里改为不自动探测, 提示用户手动填写符号/精度 (UI 表单照常可用)。
    if (cid === 'solana') {
      detected.value = { contract, symbol: 'SPL', name: 'Custom SPL Token', decimals: 0 }
      symbolInput.value = ''
      decimalsInput.value = '0'
    } else {
      errorMsg.value = t('addToken.err_tron_manual') || '演示模式: 请手动填写符号和精度'
    }
  } catch (err: any) {
    errorMsg.value = err?.message ?? (t('addToken.err_query_failed') || '查询失败, 请手动填写')
  } finally {
    loading.value = false
  }
}

// === 表单校验 ===
const canConfirm = computed(() => {
  const cid = currentChain.value.id
  if (cid === 'bitcoin') {
    return !!protocol.value && !!sanitizeTokenString(tickerName.value, NAME_MAX_LEN)
  }
  if (!isValidContract(cid, contractAddr.value)) return false
  if (!sanitizeTokenString(symbolInput.value, SYMBOL_MAX_LEN)) return false
  const d = parseInt(decimalsInput.value, 10)
  if (!isFinite(d) || !Number.isInteger(d) || d < 0 || d > DECIMALS_MAX) return false
  return true
})

// === 提交 ===
async function onConfirm() {
  if (!canConfirm.value || adding.value) return
  adding.value = true
  try {
    const cid = currentChain.value.id
    if (cid === 'bitcoin') {
      // BRC-20: 名称即 ticker, 跳交易所/或本地记录到 hidden registry (这里只 toast 提示)
      if (protocol.value === 'runes') {
        throw new Error(t('addToken.err_runes_soon') || 'Runes 协议即将上线')
      }
      const ticker = sanitizeTokenString(tickerName.value, NAME_MAX_LEN)
      // 写入 brc20 自定义代币 (与 EVM 等共用 storage, 但 chainId='bitcoin' contract 字段=ticker 占位)
      saveCustomToken('bitcoin', { contract: 'brc20:' + ticker.toLowerCase(), symbol: ticker, name: ticker, decimals: 0 })
      toast.success(`${ticker} ${t('tokenManage.added_toast') || '已添加'}`)
    } else {
      const contract = contractAddr.value.trim()
      if (!isValidContract(cid, contract)) {
        throw new Error(t('addToken.err_invalid_contract') || '合约地址非法')
      }
      const symbol = sanitizeTokenString(symbolInput.value, SYMBOL_MAX_LEN)
      const d = parseInt(decimalsInput.value, 10)
      if (!isFinite(d) || !Number.isInteger(d) || d < 0 || d > DECIMALS_MAX) {
        throw new Error(`${t('addToken.err_decimals_range') || '精度必须是 0-36 整数'}`)
      }
      const token = { contract, symbol, name: detected.value?.name || symbol, decimals: d }
      saveCustomToken(cid, token)
      toast.success(`${symbol} ${t('tokenManage.added_toast') || '已添加'}`)
    }
    setTimeout(() => goBack(), 200)
  } catch (err: any) {
    errorMsg.value = err?.message ?? (t('addToken.err_save_failed') || '添加失败')
  } finally {
    adding.value = false
  }
}

function saveCustomToken(chainId: string, token: { contract: string; symbol: string; name?: string; decimals: number }) {
  const STORAGE_KEY = 'dex_custom_tokens_v1'
  let stored: Record<string, any[]> = {}
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? '{}'
    if (raw.length > 1_048_576) throw new Error('storage_too_large')
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      for (const [chainKey, list] of Object.entries(parsed)) {
        if (typeof chainKey === 'string' && chainKey.length <= 32 && Array.isArray(list)) {
          stored[chainKey] = (list as any[]).filter(x =>
            x && typeof x === 'object'
            && typeof x.contract === 'string' && x.contract.length <= 100
            && typeof x.symbol === 'string' && x.symbol.length <= SYMBOL_MAX_LEN
            && typeof x.decimals === 'number' && isFinite(x.decimals) && x.decimals >= 0 && x.decimals <= DECIMALS_MAX
          ).slice(0, 200)
        }
      }
    }
  } catch { /* fallback empty */ }
  if (!stored[chainId]) stored[chainId] = []
  const exists = stored[chainId].find((x: any) => x.contract.toLowerCase() === token.contract.toLowerCase())
  if (!exists) {
    if (stored[chainId].length >= 200) {
      throw new Error(t('addToken.err_chain_full') || '该链自定义代币已达 200 上限')
    }
    stored[chainId].push(token)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
    // (2026-05-09) bump reactive tick → BtcWalletPage 主页 token 列表 / 币种管理页
    // "已添加币种" 区 立即重算并显示新 token (没这一步 localStorage 不触发 reactivity).
    bumpCustomTokensTick()
  }
}
</script>

<style scoped>
.wat-page {
  min-height: 100vh;
  background: var(--bg, #fff);
  color: var(--text);
  padding-bottom: 96px; /* 给底部 confirm 留位 */
}

/* Header */
.wat-header {
  position: sticky; top: 0; z-index: 5;
  display: grid; grid-template-columns: 40px 1fr 40px;
  align-items: center;
  padding: 12px;
  background: var(--bg);
  border-bottom: 1px solid var(--line);
}
.wat-back {
  background: transparent; border: none; color: var(--text);
  width: 40px; height: 40px;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 12px;
  cursor: pointer;
}
.wat-back:hover { background: var(--soft, rgba(0,0,0,0.04)); }
.wat-title { font-size: 17px; font-weight: 800; text-align: center; margin: 0; }
.wat-h-spacer { width: 40px; height: 40px; }

/* Form */
.wat-form { padding: 8px 16px 0; }
.wat-field { margin-top: 18px; }
.wat-label {
  display: block;
  font-size: 14px; font-weight: 700; color: var(--text);
  margin-bottom: 8px;
}
.wat-input, .wat-select {
  width: 100%;
  height: 50px;
  padding: 0 14px;
  background: var(--soft, #f5f5f5);
  border: none;
  border-radius: 10px;
  font-size: 14px; color: var(--text);
  outline: none;
  box-sizing: border-box;
  display: flex; align-items: center; gap: 8px;
}
.wat-input::placeholder { color: var(--sub); opacity: 1; }
.wat-input.readonly { color: var(--sub); cursor: not-allowed; }
.wat-input:focus { outline: 1.5px solid var(--accent, #F7931A); outline-offset: -1.5px; }

.wat-select {
  cursor: pointer;
  text-align: left;
}
.wat-select:hover { background: var(--soft-hover, #ececec); }
.wat-select-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wat-select-text.placeholder { color: var(--sub); }
.wat-select-arrow { color: var(--sub); flex-shrink: 0; }

/* hint 行 (检测中 / 错误 / 成功) */
.wat-hint {
  margin-top: 8px;
  font-size: 12px;
  padding: 0 4px;
}
.wat-hint.loading { color: var(--sub); }
.wat-hint.error { color: var(--red, #F45B73); }
.wat-hint.ok { color: var(--green, #16a34a); }

/* Footer 确认按钮 */
.wat-footer {
  position: fixed;
  left: 0; right: 0; bottom: 0;
  padding: 14px 16px calc(14px + env(safe-area-inset-bottom, 0));
  background: linear-gradient(to top, var(--bg) 70%, transparent);
  z-index: 4;
}
.wat-confirm {
  width: 100%;
  height: 50px;
  border: none;
  border-radius: 999px;
  background: var(--soft, #ececec);
  color: var(--sub);
  font-size: 15px; font-weight: 700;
  cursor: not-allowed;
  transition: all 0.15s;
}
.wat-confirm.active {
  background: var(--accent, #F7931A);
  color: #fff;
  cursor: pointer;
}
.wat-confirm.active:hover { filter: brightness(1.05); }
.wat-confirm.busy { opacity: 0.6; }

/* === Mini sheet (网络/协议选择) === */
.wat-mask {
  position: fixed; inset: 0; z-index: 1000;
  background: rgba(0,0,0,0.5);
  display: flex; align-items: flex-end;
  animation: fadeIn 0.18s ease;
}
.wat-sheet {
  width: 100%;
  max-height: 70vh;
  background: var(--bg, #fff);
  border-radius: 16px 16px 0 0;
  padding: 8px 0 calc(20px + env(safe-area-inset-bottom, 0));
  display: flex; flex-direction: column;
  animation: slideUp 0.22s cubic-bezier(.2,.7,.2,1);
}
.wat-sheet-h {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line);
}
.wat-sheet-h h2 { font-size: 16px; font-weight: 800; margin: 0; color: var(--text); }
.wat-sheet-x {
  background: transparent; border: none; color: var(--sub);
  font-size: 18px; cursor: pointer; padding: 4px 8px;
}
.wat-sheet-list {
  list-style: none; margin: 0; padding: 6px 0;
  overflow-y: auto;
}
.wat-sheet-row {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 16px;
  cursor: pointer;
}
.wat-sheet-row:hover { background: var(--soft, rgba(0,0,0,0.04)); }
.wat-sheet-mid { flex: 1; min-width: 0; }
.wat-sheet-name { font-size: 14px; font-weight: 700; color: var(--text); }
.wat-sheet-sub { font-size: 12px; color: var(--sub); margin-top: 2px; }

@keyframes fadeIn {
  from { opacity: 0 } to { opacity: 1 }
}
@keyframes slideUp {
  from { transform: translateY(100%) }
  to { transform: translateY(0) }
}

/* dark */
:global(.theme-dark) .wat-input,
:global(.theme-dark) .wat-select {
  background: rgba(255, 255, 255, 0.08);
}
:global(.theme-dark) .wat-confirm {
  background: rgba(255, 255, 255, 0.08);
}
</style>
