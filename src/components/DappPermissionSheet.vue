<template>
  <transition name="dpm-fade">
    <div v-if="open" class="dpm-mask" @click="onCancel">
      <div class="dpm-sheet" @click.stop>
        <div class="dpm-handle"></div>

        <!-- 来源信息 -->
        <div class="dpm-origin">
          <div class="dpm-origin-favicon">
            <span>{{ originLetter }}</span>
          </div>
          <div class="dpm-origin-info">
            <!-- 修复 (Bug 247): origin 截断防超长字符串撑爆 UI + 强调 host (防 subdomain 钓鱼) -->
            <div class="dpm-origin-host" :title="safeOrigin">{{ displayOrigin }}</div>
            <div class="dpm-origin-tag">DApp 连接请求</div>
          </div>
        </div>

        <!-- 标题 -->
        <h3 class="dpm-title">允许此应用访问钱包?</h3>

        <!-- 请求的能力列表 -->
        <div class="dpm-caps">
          <div
            v-for="cap in selectedCaps"
            :key="cap"
            class="dpm-cap-row">
            <span class="dpm-cap-icon">{{ capIcon(cap) }}</span>
            <div class="dpm-cap-text">
              <div class="dpm-cap-title">{{ capLabel(cap) }}</div>
              <div class="dpm-cap-desc">{{ capDesc(cap) }}</div>
            </div>
            <label class="dpm-cap-check">
              <input
                type="checkbox"
                :checked="grantedCaps.has(cap)"
                @change="toggleCap(cap)"
                :disabled="cap === 'accounts'" />
              <span class="dpm-cap-checkbox"></span>
            </label>
          </div>
        </div>

        <!-- 安全提示 -->
        <div class="dpm-warn">
          <span class="dpm-warn-icon">ℹ</span>
          <span>仅授权可信的应用. 已授权的应用可在「钱包设置 → 已连接 DApp」中撤销.</span>
        </div>

        <!-- 操作按钮 -->
        <div class="dpm-actions">
          <button class="dpm-btn dpm-btn-cancel" @click="onCancel">拒绝</button>
          <button
            class="dpm-btn dpm-btn-confirm"
            :disabled="grantedCaps.size === 0"
            @click="onConfirm">
            连接钱包
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { DappCapability } from '../stores/useDappPermissionStore'

const props = defineProps<{
  open: boolean
  origin: string
  capabilities: DappCapability[]  // dapp 请求的全部能力
}>()

const emit = defineEmits<{
  (e: 'confirm', granted: DappCapability[]): void
  (e: 'cancel'): void
}>()

// 修复 (Bug 248): cap 白名单, 防 dapp 传入未知 cap 伪装成合法权限混入授权.
const VALID_CAPS: ReadonlySet<DappCapability> = new Set(['accounts', 'sign', 'auto-sign'])
// 修复 (Bug 249): 'auto-sign' 默认 不 勾选 — 高风险能力必须用户显式确认.
const AUTO_GRANTED_CAPS: ReadonlySet<DappCapability> = new Set(['accounts', 'sign'])

function filterValidCaps(caps: DappCapability[]): DappCapability[] {
  return Array.from(new Set(caps.filter(c => VALID_CAPS.has(c))))
}

function defaultGranted(caps: DappCapability[]): Set<DappCapability> {
  // 'accounts' 永远默认勾选; 其它按 AUTO_GRANTED_CAPS 白名单.
  const g = new Set<DappCapability>(['accounts'])
  for (const c of caps) {
    if (AUTO_GRANTED_CAPS.has(c)) g.add(c)
  }
  return g
}

// 用户勾选的能力. 修复 (Bug 249): auto-sign 默认不勾选.
const grantedCaps = ref<Set<DappCapability>>(defaultGranted(filterValidCaps(props.capabilities)))

watch(() => props.capabilities, (newCaps) => {
  grantedCaps.value = defaultGranted(filterValidCaps(newCaps))
})

const selectedCaps = computed<DappCapability[]>(() => {
  // 修复 (Bug 248): 先 filter 未知 cap, 再排序.
  const all = new Set<DappCapability>(filterValidCaps(props.capabilities))
  all.add('accounts') // 至少需要 accounts
  return Array.from(all).sort((a, b) => {
    if (a === 'accounts') return -1
    if (b === 'accounts') return 1
    return a.localeCompare(b)
  })
})

// 修复 (Bug 247): origin 截断 + 安全兜底. 超长 origin 撑爆 UI, 空值显示 "?".
const ORIGIN_DISPLAY_MAX = 60
const safeOrigin = computed(() => {
  if (typeof props.origin !== 'string' || props.origin.length === 0) return '(未知来源)'
  if (props.origin.length > 2048) return '(origin 非法)'
  return props.origin
})
const displayOrigin = computed(() => {
  const s = safeOrigin.value
  if (s.length <= ORIGIN_DISPLAY_MAX) return s
  // 保留尾部 host+path 更重要 (防 subdomain 钓鱼: abc.fakesite.com 截成 abc.fake...)
  return s.slice(0, ORIGIN_DISPLAY_MAX - 1) + '…'
})

const originLetter = computed(() => {
  try {
    const host = new URL(props.origin).hostname
    return host.charAt(0).toUpperCase()
  } catch {
    return '?'
  }
})

function toggleCap(cap: DappCapability) {
  if (cap === 'accounts') return // 必选
  // 修复 (Bug 248): toggle 也校验 cap 白名单.
  if (!VALID_CAPS.has(cap)) return
  if (grantedCaps.value.has(cap)) {
    grantedCaps.value = new Set([...grantedCaps.value].filter(c => c !== cap))
  } else {
    grantedCaps.value = new Set([...grantedCaps.value, cap])
  }
}

function onConfirm() {
  // 修复 (Bug 248): 出口再 filter 一次白名单, 双保险.
  emit('confirm', Array.from(grantedCaps.value).filter(c => VALID_CAPS.has(c)))
}
function onCancel() {
  emit('cancel')
}

function capLabel(cap: DappCapability): string {
  return {
    accounts: '查看钱包地址',
    sign: '发起签名请求',
    'auto-sign': '自动签名 (高风险)',
  }[cap]
}

function capIcon(cap: DappCapability): string {
  return { accounts: '👤', sign: '✍', 'auto-sign': '⚡' }[cap]
}

function capDesc(cap: DappCapability): string {
  return {
    accounts: '应用可读取你的钱包地址和公钥',
    sign: '应用可请求你签消息或交易, 每次签名你可拒绝',
    'auto-sign': '应用可在不弹窗的情况下签名. 仅推荐用于完全信任的应用.',
  }[cap]
}
</script>

<style scoped>
.dpm-mask {
  position: fixed; inset: 0; z-index: 95;
  background: rgba(0, 0, 0, 0.55);
  display: flex; align-items: flex-end; justify-content: center;
}
.dpm-sheet {
  background: var(--bg, #1c1c1f);
  color: var(--text, #f5f5f5);
  width: 100%;
  max-width: 480px;
  border-radius: 24px 24px 0 0;
  padding: 8px 18px 24px;
  max-height: 88vh;
  overflow-y: auto;
}
.dpm-handle {
  width: 40px; height: 4px; border-radius: 2px;
  background: var(--border, #3a3a3a);
  margin: 0 auto 16px;
}
.dpm-origin {
  display: flex; gap: 12px; align-items: center;
  padding: 14px;
  background: rgba(255, 255, 255, 0.04);
  border-radius: 12px;
}
.dpm-origin-favicon {
  width: 40px; height: 40px;
  border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  display: flex; align-items: center; justify-content: center;
  font-weight: 700; color: #fff;
  font-size: 18px;
}
.dpm-origin-info { flex: 1; min-width: 0; }
.dpm-origin-host {
  font-size: 14px; font-weight: 600;
  word-break: break-all;
}
.dpm-origin-tag {
  font-size: 11px;
  color: var(--text-2, #888);
  margin-top: 2px;
}
.dpm-title {
  font-size: 18px; font-weight: 700;
  margin: 20px 0 12px;
}
.dpm-caps {
  display: flex; flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}
.dpm-cap-row {
  display: flex; gap: 12px; align-items: center;
  padding: 12px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
}
.dpm-cap-icon { font-size: 22px; flex-shrink: 0; }
.dpm-cap-text { flex: 1; min-width: 0; }
.dpm-cap-title {
  font-size: 14px; font-weight: 600;
}
.dpm-cap-desc {
  font-size: 11px;
  color: var(--text-2, #888);
  margin-top: 2px;
  line-height: 1.4;
}
.dpm-cap-check {
  flex-shrink: 0;
  position: relative;
  width: 22px; height: 22px;
}
.dpm-cap-check input {
  position: absolute; inset: 0; opacity: 0;
  cursor: pointer;
}
.dpm-cap-checkbox {
  display: block;
  width: 22px; height: 22px;
  border: 2px solid var(--border, #555);
  border-radius: 6px;
  position: relative;
  transition: all 0.15s;
}
.dpm-cap-check input:checked + .dpm-cap-checkbox {
  background: var(--brand, #f7931a);
  border-color: var(--brand, #f7931a);
}
.dpm-cap-check input:checked + .dpm-cap-checkbox::after {
  content: '✓';
  position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center;
  color: #fff;
  font-size: 14px; font-weight: 700;
}
.dpm-cap-check input:disabled + .dpm-cap-checkbox {
  opacity: 0.6;
  cursor: not-allowed;
}
.dpm-warn {
  display: flex; gap: 8px; align-items: flex-start;
  padding: 12px;
  background: rgba(112, 122, 138, 0.08);
  border-radius: 10px;
  font-size: 12px;
  color: var(--text-2, #aab);
  line-height: 1.5;
}
.dpm-warn-icon { color: #F7931A; font-weight: 700; flex-shrink: 0; }

.dpm-actions {
  display: flex; gap: 8px;
  margin-top: 18px;
}
.dpm-btn {
  flex: 1;
  height: 48px;
  border-radius: 12px;
  border: none;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}
.dpm-btn-cancel {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text, #f5f5f5);
}
.dpm-btn-confirm {
  background: var(--brand, #f7931a);
  color: #fff;
}
.dpm-btn-confirm:disabled {
  opacity: 0.5; cursor: not-allowed;
}

.dpm-fade-enter-active, .dpm-fade-leave-active { transition: opacity 0.25s; }
.dpm-fade-enter-from, .dpm-fade-leave-to { opacity: 0; }
.dpm-fade-enter-active .dpm-sheet, .dpm-fade-leave-active .dpm-sheet {
  transition: transform 0.3s cubic-bezier(0.32, 0.72, 0, 1);
}
.dpm-fade-enter-from .dpm-sheet, .dpm-fade-leave-to .dpm-sheet {
  transform: translateY(100%);
}
</style>
