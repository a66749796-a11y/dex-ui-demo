<!--
  AddCustomTokenSheet.vue — 用户手动添加自定义代币 (通用风格).

  支持:
   - EVM (ERC-20): 输入合约地址 → 链上 RPC 查 name/symbol/decimals → 加到本地列表
   - Solana (SPL): 输入 mint → tokenAccountInfo 拿 decimals
   - TRON (TRC-20): 输入合约 → balanceOf + symbol

  存储: localStorage `dex_custom_tokens_v1` 按链分组.

  集成方:
    - SwapPage token picker 用 customTokens.value 合并到 list
    - BtcWalletPage 钱包代币列表也会显示用户添加的 (无需手动输入合约就能看到余额)
-->
<template>
  <Teleport to="body">
    <div v-if="open" class="act-mask" @click.self="$emit('close')">
      <div class="act-sheet">
        <div class="act-header">
          <h2 class="act-title">添加自定义代币</h2>
          <button class="act-close" @click="$emit('close')">✕</button>
        </div>

        <div class="act-chain-tag">{{ chainLabel }}</div>

        <!-- 合约地址输入 -->
        <div class="act-section">
          <label class="act-label">{{ contractLabel }}</label>
          <input
            v-model="contractAddr"
            type="text"
            class="act-input mono"
            :placeholder="contractPlaceholder"
            @input="onContractChange"
          />
        </div>

        <!-- 自动检测结果 -->
        <div v-if="loading" class="act-status">⌛ 查询合约信息中...</div>
        <div v-else-if="detected" class="act-detected">
          <div class="act-d-row"><span>名称</span><span>{{ detected.name }}</span></div>
          <div class="act-d-row"><span>符号</span><strong>{{ detected.symbol }}</strong></div>
          <div class="act-d-row"><span>精度</span><span>{{ detected.decimals }}</span></div>
        </div>
        <div v-else-if="errorMsg" class="act-err">{{ errorMsg }}</div>

        <!-- 手动覆盖 (检测失败时) -->
        <div v-if="!detected && contractAddr && !loading" class="act-manual">
          <div class="act-section">
            <label class="act-label">符号 (手动)</label>
            <input v-model="manualSymbol" type="text" class="act-input" placeholder="USDT / 自定义" maxlength="10" />
          </div>
          <div class="act-section">
            <label class="act-label">精度</label>
            <input v-model.number="manualDecimals" type="text" inputmode="decimal" min="0" max="36" class="act-input" />
          </div>
        </div>

        <!-- 操作按钮 -->
        <div class="act-actions">
          <button class="act-btn light" @click="$emit('close')">取消</button>
          <button
            class="act-btn primary"
            :disabled="!canAdd || adding"
            @click="onAdd">
            {{ adding ? '添加中...' : '添加代币' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'

interface Props {
  open: boolean
  /** 'ethereum' / 'bsc' / 'solana' / 'tron' / ... */
  chainId: string
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'added', token: { contract: string; symbol: string; decimals: number; name?: string }): void
}>()

const contractAddr = ref('')
const detected = ref<{ contract: string; symbol: string; name: string; decimals: number } | null>(null)
const loading = ref(false)
const errorMsg = ref('')
const manualSymbol = ref('')
const manualDecimals = ref(18)
const adding = ref(false)

// 修复 (Bug 259-260): 合约地址 / symbol / name / decimals 校验常量, 防 attacker
//   合约伪造 USDT 元数据让用户误加.
const EVM_ADDR_RE = /^0x[0-9a-fA-F]{40}$/
const SOL_MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const TRON_ADDR_RE = /^T[1-9A-HJ-NP-Za-km-z]{33}$/
const SYMBOL_MAX_LEN = 12        // ERC-20 spec 最长一般 11, 留 1 余量
const NAME_MAX_LEN = 64
const ABI_STRING_MAX_LEN = 1024  // 修复 (Bug 261): 防 attacker 返回 4GB string OOM
const DECIMALS_MAX = 36          // 各链上限差不多在此
// 修复 (Bug 260): 移除控制字符 / RTL override / zero-width, 防 symbol 钓鱼.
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
  // 移除隐形 / 控制字符防 symbol 钓鱼.
  return s.replace(HIDDEN_UNICODE_RE, '').trim().slice(0, maxLen)
}

const chainLabel = computed(() => {
  return ({
    ethereum: '以太坊', bsc: 'BSC', polygon: 'Polygon', arbitrum: 'Arbitrum',
    optimism: 'Optimism', base: 'Base', avalanche: 'Avalanche',
    solana: 'Solana', tron: 'TRON',
  } as Record<string, string>)[props.chainId] ?? props.chainId
})

const contractLabel = computed(() => {
  if (props.chainId === 'solana') return 'SPL Token Mint 地址'
  if (props.chainId === 'tron') return 'TRC-20 合约 (T 开头)'
  return 'ERC-20 合约 (0x...)'
})

const contractPlaceholder = computed(() => {
  if (props.chainId === 'solana') return '例: EPjF...DvCN'
  if (props.chainId === 'tron') return '例: TR7N...j6t'
  return '例: 0xdAC17F958D2ee523a2206206994597C13D831ec7'
})

const canAdd = computed(() => {
  // 修复 (Bug 259, 262): contract 必须是合法格式; manualDecimals 必须是
  //   finite 整数且 0 <= n <= 36 (防 NaN/Infinity).
  if (!isValidContract(props.chainId, contractAddr.value)) return false
  if (detected.value) return true
  // 手动模式: 必须填 symbol + 合法 decimals.
  if (!sanitizeTokenString(manualSymbol.value, SYMBOL_MAX_LEN)) return false
  const d = manualDecimals.value
  if (typeof d !== 'number' || !isFinite(d) || !Number.isInteger(d) || d < 0 || d > DECIMALS_MAX) return false
  return true
})

let debounceTimer: number | null = null

function onContractChange() {
  detected.value = null
  errorMsg.value = ''
  if (debounceTimer) window.clearTimeout(debounceTimer)
  if (!contractAddr.value.trim()) return
  debounceTimer = window.setTimeout(detectMetadata, 500)
}

watch(() => props.open, (open) => {
  if (open) {
    // reset
    contractAddr.value = ''
    detected.value = null
    errorMsg.value = ''
    manualSymbol.value = ''
    manualDecimals.value = 18
  }
})

async function detectMetadata() {
  loading.value = true
  errorMsg.value = ''
  try {
    // 修复 (Bug 259): contract 格式严校验, 防 attacker 用剪贴板劫持塞入垃圾.
    const contract = contractAddr.value.trim()
    if (!isValidContract(props.chainId, contract)) {
      throw new Error('合约地址格式无效')
    }
    // [SAFETY-SCRUBBED] demo 版本不连任何真实 RPC / 索引器查询链上元数据.
    //   原本会向 Solana / EVM 节点发请求拉 symbol/decimals/name —— 已全部断开.
    //   这里改成: 提示用户手动填写, 不发任何网络请求. decodeAbiString 保留供 UI 引用.
    void decodeAbiString
    errorMsg.value = '演示模式: 请手动填写符号和精度'
  } catch (err: any) {
    errorMsg.value = err?.message ?? '查询失败, 请手动填写'
  } finally {
    loading.value = false
  }
}

/** 解码 ABI string 返回 (offset+length+bytes) */
function decodeAbiString(hex: string): string {
  if (!hex || hex === '0x') return ''
  const clean = hex.replace('0x', '')
  // 修复 (Bug 261): 整体 hex 长度先 cap, 防 attacker 合约返 4GB string 让 OOM.
  if (clean.length > ABI_STRING_MAX_LEN * 4) return ''
  // ABI string: 32-byte offset + 32-byte length + bytes (right-padded)
  if (clean.length < 128) {
    // 可能是 bytes32 (老式 token)
    let s = ''
    for (let i = 0; i < clean.length; i += 2) {
      const b = parseInt(clean.substr(i, 2), 16)
      if (b > 0) s += String.fromCharCode(b)
    }
    return s.replace(/\0+$/, '').trim()
  }
  const lenRaw = parseInt(clean.slice(64, 128), 16)
  // 修复 (Bug 261): len 严校验, 攻击合约可返 0xffffffff 让 slice OOM.
  if (!isFinite(lenRaw) || lenRaw < 0 || lenRaw > ABI_STRING_MAX_LEN) return ''
  const dataHex = clean.slice(128, 128 + lenRaw * 2)
  let str = ''
  for (let i = 0; i < dataHex.length; i += 2) {
    str += String.fromCharCode(parseInt(dataHex.substr(i, 2), 16))
  }
  return str
}

async function onAdd() {
  adding.value = true
  try {
    // 修复 (Bug 259, 262): 出口再校验所有字段, 双保险防绕过 canAdd.
    const contract = contractAddr.value.trim()
    if (!isValidContract(props.chainId, contract)) {
      throw new Error('合约地址非法')
    }
    let token: { contract: string; symbol: string; name: string; decimals: number }
    if (detected.value) {
      token = detected.value
    } else {
      const symbol = sanitizeTokenString(manualSymbol.value, SYMBOL_MAX_LEN)
      if (!symbol) throw new Error('符号必填')
      const d = manualDecimals.value
      if (typeof d !== 'number' || !isFinite(d) || !Number.isInteger(d) || d < 0 || d > DECIMALS_MAX) {
        throw new Error(`精度必须是 0-${DECIMALS_MAX} 整数`)
      }
      token = { contract, symbol, name: symbol, decimals: d }
    }
    // 持久化
    const STORAGE_KEY = 'dex_custom_tokens_v1'
    // 修复 (Bug 263): localStorage schema 校验, 防 attacker XSS 投毒已存在的列表.
    let stored: Record<string, any[]> = {}
    try {
      const raw = localStorage.getItem(STORAGE_KEY) ?? '{}'
      if (raw.length > 1_048_576) throw new Error('storage_too_large')  // 1MB cap
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        // 仅保留合法 chain 数组结构, 抛弃其他字段.
        for (const [chainKey, list] of Object.entries(parsed)) {
          if (typeof chainKey === 'string' && chainKey.length <= 32 && Array.isArray(list)) {
            stored[chainKey] = (list as any[]).filter(t =>
              t && typeof t === 'object'
              && typeof t.contract === 'string' && t.contract.length <= 100
              && typeof t.symbol === 'string' && t.symbol.length <= SYMBOL_MAX_LEN
              && typeof t.decimals === 'number' && isFinite(t.decimals) && t.decimals >= 0 && t.decimals <= DECIMALS_MAX
            ).slice(0, 200)  // 每链最多 200 token, 防无限增长
          }
        }
      }
    } catch { /* fallback to empty */ }
    if (!stored[props.chainId]) stored[props.chainId] = []
    // 去重
    const exists = stored[props.chainId].find((t: any) => t.contract.toLowerCase() === token.contract.toLowerCase())
    if (!exists) {
      if (stored[props.chainId].length >= 200) {
        throw new Error('该链自定义代币已达 200 上限')
      }
      stored[props.chainId].push(token)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
    }
    emit('added', token)
    emit('close')
  } catch (err: any) {
    errorMsg.value = err?.message ?? '添加失败'
  } finally {
    adding.value = false
  }
}
</script>

<style scoped>
.act-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.6);
  z-index: 9999;
  display: flex; align-items: flex-end; justify-content: center;
}
.act-sheet {
  width: 100%; max-width: 420px;
  background: var(--bg, #1c1c21);
  color: var(--text, #f5f5f5);
  border-radius: 16px 16px 0 0;
  padding: 16px;
  max-height: 85vh; overflow-y: auto;
  box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.08);
}
.act-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 12px;
}
.act-title {
  margin: 0; font-size: 17px; font-weight: 700;
}
.act-close {
  background: none; border: none;
  color: var(--sub, #888);
  font-size: 18px;
  cursor: pointer;
}
.act-chain-tag {
  display: inline-block;
  background: rgba(247, 147, 26, 0.15);
  color: var(--orange, #f7931a);
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  margin-bottom: 16px;
}
.act-section { margin-bottom: 14px; }
.act-label {
  display: block;
  font-size: 12px;
  color: var(--sub, #888);
  margin-bottom: 6px;
  font-weight: 500;
}
.act-input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--line, #333);
  border-radius: 8px;
  background: var(--card, #1c1c21);
  color: var(--text);
  font-size: 13px;
  box-sizing: border-box;
  outline: none;
}
.act-input.mono { font-family: monospace; }
.act-input:focus { border-color: var(--orange, #f7931a); }

.act-status {
  font-size: 12px;
  color: var(--orange);
  padding: 8px 0;
}
.act-detected {
  background: rgba(25, 195, 125, 0.1);
  border: 1px solid rgba(25, 195, 125, 0.3);
  border-radius: 8px;
  padding: 10px 12px;
  margin-bottom: 12px;
  display: flex; flex-direction: column; gap: 6px;
}
.act-d-row {
  display: flex; justify-content: space-between;
  font-size: 13px;
}
.act-d-row strong {
  font-weight: 700;
  color: var(--orange);
}
.act-err {
  font-size: 12px;
  color: #F45B73;
  padding: 8px 12px;
  background: rgba(244, 91, 115, 0.08);
  border-radius: 6px;
  margin-bottom: 12px;
}

.act-manual {
  background: var(--card, #1c1c21);
  padding: 12px;
  border-radius: 8px;
  border: 1px dashed var(--line);
  margin-bottom: 12px;
}

.act-actions {
  display: flex; gap: 8px;
  margin-top: 16px;
}
.act-btn {
  flex: 1;
  padding: 12px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.act-btn.light {
  background: var(--card, #2a2a30);
  color: var(--text);
}
.act-btn.primary {
  background: var(--orange, #f7931a);
  color: #fff;
}
.act-btn:disabled { opacity: 0.4; cursor: not-allowed; }
</style>
