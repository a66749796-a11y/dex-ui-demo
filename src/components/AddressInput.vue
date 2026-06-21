<!--
  AddressInput.vue — 智能地址输入框.

  能力:
    1. 输入域名 (vitalik.eth / bonfida.sol / wallet.ton) 自动解析为地址
    2. 输入地址直接通过
    3. 解析中显示 spinner, 解析后底下显示原域名 + 解析地址
    4. 输入合法性视觉反馈
    5. 复制 / 粘贴 / 扫描二维码按钮
    6. 地址簿快速选择 (可选, 通过 props 控制)

  双向绑定: v-model 给最终的真实地址 (域名解析后的或直接的地址).
  resolved 事件: 域名解析成功时触发 (供调用方记录原始 input).
-->
<template>
  <div class="addr-input-wrap">
    <div class="addr-input-row" :class="{ invalid: invalid, resolving }">
      <input
        ref="inputRef"
        v-model="rawInput"
        type="text"
        class="addr-input"
        :placeholder="placeholder"
        :disabled="disabled"
        @input="onInput"
        @blur="onBlur"
        @paste="onPaste"
        @focus="isFocused = true"
      />
      <div class="addr-actions">
        <button
          v-if="!rawInput"
          class="addr-btn"
          title="粘贴"
          @click="pasteFromClipboard">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        </button>
        <button
          v-if="rawInput"
          class="addr-btn"
          title="清空"
          @click="clear">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
        </button>
        <button
          v-if="enableScan"
          class="addr-btn"
          title="扫描二维码"
          @click="$emit('scan')">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><line x1="15" y1="15" x2="21" y2="15"/><line x1="15" y1="21" x2="21" y2="21"/><line x1="21" y1="15" x2="21" y2="21"/></svg>
        </button>
      </div>
    </div>

    <!-- 解析状态 -->
    <div class="addr-status" v-if="rawInput">
      <span v-if="resolving" class="status-resolving">⌛ 解析 {{ rawInput }} 中...</span>
      <span v-else-if="resolvedDomain && resolvedAddress" class="status-resolved">
        ✓ <strong>{{ resolvedDomain }}</strong> → {{ shortAddr(resolvedAddress) }}
      </span>
      <span v-else-if="reverseEnsName" class="status-resolved">
        ↪ ENS: <strong>{{ reverseEnsName }}</strong>
      </span>
      <span v-else-if="resolveError" class="status-error">{{ resolveError }}</span>
      <span v-else-if="invalid" class="status-error">{{ invalidMsg || '地址格式无效' }}</span>
    </div>

    <!-- 风险扫描结果 (GoPlus, 显示在 status 之后) -->
    <div v-if="securityRisk && securityRisk !== 'safe'" class="addr-security" :class="`risk-${securityRisk}`">
      <div class="addr-security-icon">{{ securityRisk === 'dangerous' ? '🚨' : '⚠️' }}</div>
      <div class="addr-security-body">
        <div class="addr-security-title">
          {{ securityRisk === 'dangerous' ? '高风险地址' : '需注意' }}
        </div>
        <ul class="addr-security-list">
          <li v-for="(w, i) in securityWarnings" :key="i">{{ w }}</li>
        </ul>
      </div>
    </div>

    <!-- 地址簿快选 (focused + input 为空 + 该链有联系人时显示) -->
    <div v-if="showSuggestions && bookSuggestions.length > 0" class="addr-suggestions">
      <div class="addr-suggestions-title">最近联系人</div>
      <div
        v-for="c in bookSuggestions"
        :key="c.id"
        class="addr-suggestion-item"
        @mousedown.prevent="selectContact(c)">
        <div class="addr-suggestion-avatar">{{ c.label.charAt(0).toUpperCase() }}</div>
        <div class="addr-suggestion-body">
          <div class="addr-suggestion-name">{{ c.label }}</div>
          <div class="addr-suggestion-addr">{{ shortAddr(c.address) }}</div>
        </div>
        <div v-if="c.usedCount > 0" class="addr-suggestion-meta">
          {{ c.usedCount }} 次
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { useAddressBookStore } from '../stores/useAddressBookStore'

interface Props {
  /** v-model 输出: 已解析的真实地址 */
  modelValue?: string
  placeholder?: string
  disabled?: boolean
  enableScan?: boolean
  /**
   * 校验回调: 输入 (已解析或原始) 返回 true=合法 / false=非法 / 错误消息字符串
   * 用于针对特定链做地址格式校验.
   */
  validator?: (addr: string) => boolean | string
  invalidMsg?: string
  /**
   * 链 id (用于安全风险扫描). 提供时, 输入地址后会调 GoPlus API 检测.
   */
  chainId?: string
}
const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  placeholder: '输入地址或域名 (vitalik.eth)',
  disabled: false,
  enableScan: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', v: string): void
  (e: 'resolved', domain: string, address: string): void
  (e: 'scan'): void
}>()

const inputRef = ref<HTMLInputElement>()
const rawInput = ref(props.modelValue || '')
const resolving = ref(false)
const resolvedDomain = ref('')
const resolvedAddress = ref('')
const resolveError = ref('')
const invalid = ref(false)

// 修复 (Bug 277-278): 输入安全常量.
//   - MAX_INPUT_LEN: 防 attacker 让 dapp setValue 1MB 字符串卡线程
//   - HIDDEN_UNICODE_RE: 防剪贴板劫持塞 RTL override 让显示地址 != 实际地址
const ADDRESS_INPUT_MAX_LEN = 100  // 任何链地址都 <100 字符 (BTC 62 / EVM 42 / SOL 44)
const HIDDEN_UNICODE_RE = /[\u202A-\u202E\u2066-\u2069\u200B-\u200F\u061C\u00AD\u0000-\u001F\u007F]/g
function sanitizeAddressInput(s: string): string {
  if (typeof s !== 'string') return ''
  // 移除隐形字符防钓鱼 + cap 长度防 DoS.
  return s.replace(HIDDEN_UNICODE_RE, '').trim().slice(0, ADDRESS_INPUT_MAX_LEN)
}

// 风险扫描结果 (GoPlus 异步)
const securityRisk = ref<'safe' | 'warning' | 'dangerous' | null>(null)
const securityWarnings = ref<string[]>([])

// 反向 ENS 解析 (0x... → vitalik.eth, 显示给用户做二次确认)
const reverseEnsName = ref('')
async function reverseLookupIfApplicable(addr: string) {
  if (!addr || !addr.startsWith('0x')) return
  if (props.chainId && !['ethereum', 'bsc', 'polygon', 'arbitrum', 'optimism', 'base', 'avalanche'].includes(props.chainId)) return
  try {
    const { reverseLookup } = await import('../services/nameResolver')
    const name = await reverseLookup(addr, props.chainId)
    if (name) reverseEnsName.value = name
  } catch { /* silent */ }
}

// 地址簿快选 (focused + 空输入时下拉显示)
// 修复 (Bug 280-281): store 暴露的字段是 entries / useCount, 不是 contacts / usedCount.
//   原代码 addressBook.contacts 是 undefined → .filter() runtime crash → bookSuggestions
//   computed throw, UI 不再显示 suggestions. 改用正确字段名.
const addressBook = useAddressBookStore()
const isFocused = ref(false)
interface SuggestionEntry { id: string; label: string; address: string; usedCount: number; chainId: string }
const bookSuggestions = computed<SuggestionEntry[]>(() => {
  if (!props.chainId) return []
  const list = addressBook.entries
    .filter((c: { chainId: string }) => c.chainId === props.chainId)
    .slice()
    .sort((a: { useCount: number }, b: { useCount: number }) => (b.useCount || 0) - (a.useCount || 0))
    .slice(0, 5)
  // 兼容模板期待的 usedCount 字段名 (避免改模板).
  return list.map((c: any) => ({
    id: c.id,
    label: c.label,
    address: c.address,
    usedCount: c.useCount,
    chainId: c.chainId,
  }))
})

const showSuggestions = computed(() =>
  isFocused.value && !rawInput.value.trim()
)

function selectContact(c: { address: string; label: string }) {
  rawInput.value = c.address
  emit('update:modelValue', c.address)
  isFocused.value = false
  scanAddressIfApplicable(c.address)
}

async function scanAddressIfApplicable(addr: string) {
  if (!props.chainId || !addr) return
  try {
    const { scanAddressSecurity } = await import('../services/securityScanner')
    const result = await scanAddressSecurity(props.chainId, addr)
    if (result) {
      securityRisk.value = result.risk
      securityWarnings.value = result.warnings
    }
  } catch { /* silent */ }
}

// 监听外部 v-model 同步
watch(() => props.modelValue, (v) => {
  if (v !== rawInput.value && v !== resolvedAddress.value) {
    rawInput.value = v || ''
    resolvedDomain.value = ''
    resolvedAddress.value = ''
  }
})

let debounceTimer: number | null = null

function isDomain(input: string): boolean {
  const l = input.toLowerCase().trim()
  return l.endsWith('.eth') || l.endsWith('.sol') || l.endsWith('.ton')
}

function onInput() {
  resolveError.value = ''
  invalid.value = false
  resolvedDomain.value = ''
  resolvedAddress.value = ''
  securityRisk.value = null
  securityWarnings.value = []
  reverseEnsName.value = ''

  // 修复 (Bug 277-278): 清洗输入 (移隐形字符 + 长度 cap), 写回 input 让用户看到真值.
  const cleaned = sanitizeAddressInput(rawInput.value)
  if (cleaned !== rawInput.value) {
    rawInput.value = cleaned
  }
  const v = cleaned
  if (!v) {
    emit('update:modelValue', '')
    return
  }

  if (isDomain(v)) {
    // 防抖: 300ms 后解析
    if (debounceTimer) window.clearTimeout(debounceTimer)
    debounceTimer = window.setTimeout(() => resolveDomain(v), 300)
  } else {
    // 直接当地址用
    if (props.validator) {
      const r = props.validator(v)
      if (r === false) { invalid.value = true; emit('update:modelValue', ''); return }
      if (typeof r === 'string') { invalid.value = true; resolveError.value = r; emit('update:modelValue', ''); return }
    }
    emit('update:modelValue', v)
    // 触发风险扫描 + 反向 ENS (异步, 不阻塞)
    scanAddressIfApplicable(v)
    reverseLookupIfApplicable(v)
  }
}

async function resolveDomain(name: string) {
  resolving.value = true
  try {
    const { resolveName } = await import('../services/nameResolver')
    const addr = await resolveName(name)
    if (!addr) {
      resolveError.value = `无法解析 ${name}`
      emit('update:modelValue', '')
      return
    }
    if (props.validator) {
      const r = props.validator(addr)
      if (r === false) {
        invalid.value = true
        resolveError.value = `${name} 解析为 ${shortAddr(addr)}, 但不是有效的当前链地址`
        emit('update:modelValue', '')
        return
      }
      if (typeof r === 'string') {
        invalid.value = true
        resolveError.value = r
        emit('update:modelValue', '')
        return
      }
    }
    resolvedDomain.value = name
    resolvedAddress.value = addr
    emit('update:modelValue', addr)
    emit('resolved', name, addr)
    // 域名解析后触发风险扫描
    scanAddressIfApplicable(addr)
  } catch (err: any) {
    resolveError.value = `解析失败: ${err?.message || '未知错误'}`
    emit('update:modelValue', '')
  } finally {
    resolving.value = false
  }
}

function onBlur() {
  // 延迟关闭 suggestions, 让点击 suggestion 的 mousedown 先触发 selectContact
  setTimeout(() => { isFocused.value = false }, 200)
  // 失焦时若仍在防抖, 立刻执行
  if (debounceTimer) {
    window.clearTimeout(debounceTimer)
    debounceTimer = null
    if (isDomain(rawInput.value.trim())) {
      resolveDomain(rawInput.value.trim())
    }
  }
}

async function pasteFromClipboard() {
  try {
    const text = await navigator.clipboard.readText()
    if (text) {
      // 修复 (Bug 277): 剪贴板内容必经清洗, 防 attacker 注入超长 / 隐形字符地址.
      rawInput.value = sanitizeAddressInput(text)
      onInput()
    }
  } catch { /* 用户拒绝或不支持 */ }
}

function onPaste() {
  // 粘贴后浏览器会触发 input 事件, 已经被 onInput 处理
}

function clear() {
  rawInput.value = ''
  resolvedDomain.value = ''
  resolvedAddress.value = ''
  resolveError.value = ''
  invalid.value = false
  emit('update:modelValue', '')
  inputRef.value?.focus()
}

function shortAddr(a: string): string {
  if (!a) return ''
  if (a.length <= 16) return a
  return `${a.slice(0, 8)}…${a.slice(-6)}`
}

defineExpose({ focus: () => inputRef.value?.focus(), clear })
</script>

<style scoped>
.addr-input-wrap { width: 100%; }

.addr-input-row {
  display: flex; align-items: center;
  background: var(--card, #fff);
  border: 1px solid var(--line, #ddd);
  border-radius: 10px;
  padding: 0 8px 0 12px;
  transition: border-color 0.2s;
}
.addr-input-row.invalid { border-color: #F45B73; }
.addr-input-row.resolving {
  border-color: var(--orange, #f7931a);
  background: rgba(247, 147, 26, 0.04);
}

.addr-input {
  flex: 1; min-width: 0;
  height: 42px;
  border: none; outline: none;
  font-size: 13px;
  font-family: monospace;
  background: transparent;
  color: var(--text, #111);
}
.addr-input::placeholder { color: var(--sub, #999); }

.addr-actions {
  display: flex; gap: 4px;
  flex-shrink: 0;
}
.addr-btn {
  width: 28px; height: 28px;
  display: flex; align-items: center; justify-content: center;
  border: none;
  background: transparent;
  color: var(--sub, #888);
  border-radius: 6px;
  cursor: pointer;
}
.addr-btn:hover { background: rgba(0,0,0,0.06); color: var(--text); }

.addr-status {
  margin-top: 6px;
  font-size: 11px;
  padding: 0 4px;
  min-height: 14px;
}
.status-resolving { color: var(--orange, #f7931a); }
.status-resolved {
  color: #19C37D;
  font-family: monospace;
}
.status-resolved strong { font-weight: 700; color: #19C37D; }
.status-error { color: #F45B73; }

/* 风险扫描结果 (GoPlus) */
.addr-security {
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  display: flex; gap: 10px;
  align-items: flex-start;
  border: 1px solid;
}
.addr-security.risk-warning {
  background: rgba(255, 167, 38, 0.08);
  border-color: rgba(255, 167, 38, 0.4);
  color: #F7931A;
}
.addr-security.risk-dangerous {
  background: rgba(244, 91, 115, 0.08);
  border-color: rgba(244, 91, 115, 0.4);
  color: #F45B73;
}
.addr-security-icon { font-size: 18px; line-height: 1; flex-shrink: 0; }
.addr-security-title { font-size: 12px; font-weight: 700; margin-bottom: 4px; }
.addr-security-list {
  margin: 0; padding: 0 0 0 16px;
  font-size: 11px;
  line-height: 1.5;
}

/* 地址簿快选下拉 */
.addr-suggestions {
  margin-top: 8px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 10px;
  overflow: hidden;
  animation: dropdown-slide 0.15s ease-out;
}
@keyframes dropdown-slide {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}
.addr-suggestions-title {
  font-size: 11px;
  color: var(--sub, #888);
  font-weight: 600;
  padding: 8px 12px 4px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.addr-suggestion-item {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 12px;
  cursor: pointer;
  border-top: 1px solid var(--line, #333);
  transition: background 0.15s;
}
.addr-suggestion-item:hover {
  background: rgba(247, 147, 26, 0.08);
}
.addr-suggestion-avatar {
  width: 32px; height: 32px;
  border-radius: 50%;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  display: flex; align-items: center; justify-content: center;
  font-size: 14px;
  font-weight: 700;
  flex-shrink: 0;
}
.addr-suggestion-body { flex: 1; min-width: 0; }
.addr-suggestion-name {
  font-size: 13px; font-weight: 600;
  color: var(--text);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.addr-suggestion-addr {
  font-size: 11px;
  font-family: monospace;
  color: var(--sub, #888);
  margin-top: 2px;
}
.addr-suggestion-meta {
  font-size: 10px;
  color: var(--sub, #888);
  background: rgba(247, 147, 26, 0.1);
  padding: 2px 6px;
  border-radius: 4px;
}
</style>
