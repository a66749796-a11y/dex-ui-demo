<!--
  SignMessageSheet.vue — 消息签名 / EIP-712 typed data 签名弹层.

  显示模式:
    1. 普通文本签名 (signType=bip322-simple/ecdsa, 无 typedData):
       显示 raw message + 警告 "请确认 message 内容".
    2. EIP-712 typed data 签名 (有 typedData):
       结构化卡片展示:
         - Domain (合约名/版本/链/合约地址)
         - PrimaryType
         - Message fields (key: value 表格, 嵌套对象递归)
       支持折叠原始 JSON.

  对应 dapp 调用: personal_sign / eth_sign / eth_signTypedData_v4 / signMessage(BIP-322)
-->
<template>
  <Teleport to="body">
    <transition name="sheet">
      <div v-if="open" class="sm-mask" @click.self="onCancel">
        <div class="sm-sheet">
          <!-- 顶部 -->
          <div class="sm-header">
            <div class="sm-title">{{ isTypedData ? 'EIP-712 签名请求' : '消息签名请求' }}</div>
            <button class="sm-close" @click="onCancel">✕</button>
          </div>

          <!-- 来源 -->
          <div class="sm-origin">
            <div class="sm-origin-icon">🌐</div>
            <div class="sm-origin-info">
              <div class="sm-origin-host">{{ formatOrigin(origin) }}</div>
              <div class="sm-origin-warn">请仅在你信任的站点上签名</div>
            </div>
          </div>

          <!-- 危险警告 (legacy eth_sign) -->
          <div v-if="isLegacyEthSign" class="sm-danger">
            ⚠ 检测到 legacy <code>eth_sign</code> 调用. 这种签名可能被滥用为交易签名,
            请确认对方网站是否可信. 推荐使用 <code>personal_sign</code>.
          </div>

          <!-- : 安全风险提示横幅 (Permit / MaxUint256 / 无 chainId 等) -->
          <div v-if="hasSecurityWarning" class="sm-security-warnings" role="alert" aria-live="assertive">
            <div v-for="(w, i) in securityWarnings" :key="i" class="sm-security-warning">
              {{ w }}
            </div>
          </div>

          <!-- EIP-712 结构化展示 -->
          <div v-if="isTypedData && typedData" class="sm-eip712">
            <!-- Domain -->
            <div v-if="typedData.domain" class="sm-card">
              <div class="sm-card-title">Domain</div>
              <div class="sm-fields">
                <div v-if="typedData.domain.name" class="sm-field">
                  <span class="sm-fk">合约</span>
                  <span class="sm-fv">{{ typedData.domain.name }}</span>
                </div>
                <div v-if="typedData.domain.version" class="sm-field">
                  <span class="sm-fk">版本</span>
                  <span class="sm-fv">v{{ typedData.domain.version }}</span>
                </div>
                <div v-if="typedData.domain.chainId !== undefined" class="sm-field">
                  <span class="sm-fk">链 ID</span>
                  <span class="sm-fv">{{ typedData.domain.chainId }}</span>
                </div>
                <div v-if="typedData.domain.verifyingContract" class="sm-field">
                  <span class="sm-fk">合约地址</span>
                  <span class="sm-fv mono">{{ typedData.domain.verifyingContract }}</span>
                </div>
              </div>
            </div>

            <!-- 主要消息 -->
            <div class="sm-card">
              <div class="sm-card-title">
                {{ typedData.primaryType || '主消息' }}
              </div>
              <div class="sm-fields">
                <template v-for="(v, k) in (typedData.message || {})" :key="k">
                  <div class="sm-field">
                    <span class="sm-fk">{{ k }}</span>
                    <span class="sm-fv mono" :title="formatValue(v)">{{ formatValue(v) }}</span>
                  </div>
                </template>
              </div>
            </div>

            <!-- 折叠原始 JSON -->
            <details class="sm-raw">
              <summary>查看原始 JSON</summary>
              <pre class="sm-raw-pre">{{ rawJson }}</pre>
            </details>
          </div>

          <!-- 普通文本签名 -->
          <div v-else class="sm-text-area">
            <div class="sm-card">
              <div class="sm-card-title">消息内容</div>
              <pre class="sm-message">{{ message }}</pre>
            </div>
          </div>

          <!-- 底部按钮 -->
          <div class="sm-footer">
            <button class="sm-btn sm-cancel" @click="onCancel">取消</button>
            <button class="sm-btn sm-confirm" :disabled="loading" @click="onConfirm">
              {{ loading ? '签名中...' : '签名' }}
            </button>
          </div>
        </div>
      </div>
    </transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface TypedDataLike {
  domain?: {
    name?: string
    version?: string
    chainId?: number | string
    verifyingContract?: string
  }
  types?: Record<string, Array<{ name: string; type: string }>>
  primaryType?: string
  message?: Record<string, any>
}

interface Props {
  open: boolean
  origin?: string
  message: string
  signType?: 'bip322-simple' | 'ecdsa'
  typedData?: TypedDataLike
  loading?: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const isTypedData = computed(() => !!props.typedData)
const isLegacyEthSign = computed(() => {
  // legacy eth_sign 通常 message 是 0x 开头 hex 32 字节, 或者 plain 但没有 typedData
  if (isTypedData.value) return false
  return props.signType === 'ecdsa' && /^0x[0-9a-fA-F]{64}$/.test(props.message.trim())
})

const rawJson = computed(() => {
  if (!props.typedData) return ''
  try {
    return JSON.stringify(props.typedData, null, 2)
  } catch {
    return '(无法序列化)'
  }
})

// : EIP-712 钓鱼风险检测 — screen reader 友好 + 视觉提示
const MAX_UINT256_STRING = '115792089237316195423570985008687907853269984665640564039457584007913129639935'

const securityWarnings = computed<string[]>(() => {
  const out: string[] = []
  const td = props.typedData
  if (!td) return out

  // 1. Permit 签名 — 一次签名即可转走 ERC20, 钓鱼常见
  if (td.primaryType === 'Permit' || td.primaryType === 'PermitSingle' || td.primaryType === 'PermitBatch') {
    out.push('⚠️ 这是 Permit 签名, 签署后对方可以转走相应代币余额, 请仔细核对')
  }

  // 2. Seaport / OpenSea 挂单钓鱼
  if (td.primaryType === 'OrderComponents' || td.domain?.name === 'Seaport') {
    out.push('⚠️ 这是 NFT 挂单签名 (Seaport), 请确认挂单价格和过期时间')
  }

  // 3. 无限授权 (MaxUint256) 检测
  const msgStr = JSON.stringify(td.message || {})
  if (msgStr.includes(MAX_UINT256_STRING)) {
    out.push('🚨 签名中包含 MaxUint256 无限授权, 极其危险! 建议拒绝或限额签名')
  }

  // 4. chainId 缺失
  if (td.domain && td.domain.chainId === undefined) {
    out.push('⚠️ 未指定 chainId, 签名可能被跨链重放')
  }

  return out
})

const hasSecurityWarning = computed(() => securityWarnings.value.length > 0)

function formatOrigin(o?: string): string {
  if (!o) return '未知来源'
  try {
    const u = new URL(o)
    return u.hostname
  } catch {
    return o
  }
}

function formatValue(v: any): string {
  if (v === null || v === undefined) return '-'
  if (typeof v === 'object') {
    try { return JSON.stringify(v) } catch { return '[object]' }
  }
  return String(v)
}

function onConfirm() { emit('confirm') }
function onCancel() { emit('cancel') }
</script>

<style scoped>
.sm-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.55);
  z-index: 9999;
  display: flex; align-items: flex-end; justify-content: center;
}
.sm-sheet {
  width: 100%; max-width: 480px;
  background: var(--card, #fff);
  border-radius: 16px 16px 0 0;
  padding: 16px;
  max-height: 90vh; overflow-y: auto;
  box-shadow: 0 -4px 24px rgba(0, 0, 0, 0.18);
}

.sm-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 12px;
}
.sm-title {
  font-size: 16px; font-weight: 600;
}
.sm-close {
  background: none; border: none;
  font-size: 18px; cursor: pointer; color: var(--sub);
  padding: 4px 8px;
}

.sm-origin {
  display: flex; gap: 10px; align-items: center;
  background: var(--bg, #f5f5f5);
  padding: 10px 12px;
  border-radius: 10px;
  margin-bottom: 12px;
}
.sm-origin-icon { font-size: 24px; }
.sm-origin-host { font-weight: 600; font-size: 14px; }
.sm-origin-warn { font-size: 11px; color: var(--sub); margin-top: 2px; }

.sm-danger {
  background: rgba(244, 91, 115, 0.08);
  border: 1px solid #F45B73;
  color: #c62828;
  padding: 10px;
  border-radius: 8px;
  font-size: 12px;
  line-height: 1.5;
  margin-bottom: 12px;
}
.sm-danger code {
  background: rgba(244, 91, 115, 0.12);
  padding: 1px 4px; border-radius: 3px;
  font-family: monospace;
}

/* : 安全风险警告横幅 (比 sm-danger 稍弱, 橙色警示) */
.sm-security-warnings {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}
.sm-security-warning {
  background: rgba(255, 152, 0, 0.1);
  border: 1px solid #F7931A;
  color: #b45200;
  padding: 9px 11px;
  border-radius: 8px;
  font-size: 12.5px;
  line-height: 1.5;
}

.sm-eip712, .sm-text-area { margin-bottom: 12px; }

.sm-card {
  background: var(--bg, #f9f9f9);
  border: 1px solid var(--line, #e0e0e0);
  border-radius: 10px;
  padding: 12px;
  margin-bottom: 10px;
}
.sm-card-title {
  font-size: 12px; font-weight: 600; color: var(--orange, #f7931a);
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.sm-fields { display: flex; flex-direction: column; gap: 6px; }
.sm-field {
  display: flex; gap: 8px;
  font-size: 12px;
  align-items: flex-start;
}
.sm-fk {
  flex: 0 0 90px;
  color: var(--sub);
  font-weight: 500;
}
.sm-fv {
  flex: 1;
  color: var(--text);
  word-break: break-all;
}
.sm-fv.mono { font-family: monospace; font-size: 11px; }

.sm-raw { margin-top: 6px; }
.sm-raw summary {
  cursor: pointer;
  color: var(--sub);
  font-size: 11px;
  padding: 4px 0;
  user-select: none;
}
.sm-raw-pre {
  background: var(--bg, #f5f5f5);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 8px;
  font-size: 10px;
  font-family: monospace;
  max-height: 240px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
  margin: 6px 0 0;
  color: var(--text);
}

.sm-message {
  font-family: monospace;
  font-size: 12px;
  white-space: pre-wrap;
  word-break: break-all;
  margin: 0;
  color: var(--text);
  max-height: 280px;
  overflow-y: auto;
}

.sm-footer {
  display: flex; gap: 10px;
  margin-top: 16px;
}
.sm-btn {
  flex: 1; padding: 12px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  border: none;
  transition: opacity 0.15s;
}
.sm-cancel {
  background: var(--bg, #f5f5f5);
  color: var(--text);
  border: 1px solid var(--line);
}
.sm-confirm {
  background: var(--orange, #f7931a);
  color: #fff;
}
.sm-confirm:disabled { opacity: 0.5; cursor: not-allowed; }

.sheet-enter-active, .sheet-leave-active {
  transition: opacity 0.18s, transform 0.18s ease-out;
}
.sheet-enter-from, .sheet-leave-to {
  opacity: 0;
}
.sheet-enter-from .sm-sheet, .sheet-leave-to .sm-sheet {
  transform: translateY(40px);
}
</style>
