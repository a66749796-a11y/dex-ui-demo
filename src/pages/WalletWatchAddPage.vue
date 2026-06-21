<template>
  <!-- 重构 (v4): 单一观察钱包输入页. 极简设计:
       - 顶栏: ← + 右上 ⛶ 扫码 icon (无中央标题)
       - 大字标题区: "观察钱包 ⓘ" 26px / 800 + 副标题
       - 单行无边框 input (placeholder "输入钱包地址或域名")
       - 浮 "粘贴" pill 在输入区右上 (输入空时显示, 有内容时移走)
       - 底部 fixed "确认" pill (DEMO 橙色, disabled 灰)
       - 高级选项折叠默认隐藏 (有效地址识别后自动出来 hint, 不弹出 radio group)
       - 删除介绍栏 / 钱包名称 input / 计数器 (名称可在确认后弹层补) -->
  <div class="ww-page">
    <div class="phone">
      <div class="ww-content">
        <!-- 顶栏: 左 ← + 右上 ⛶ 扫码 -->
        <header class="ww-top">
          <button class="ww-back" type="button" :aria-label="t('nav.back')" @click="goBack">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <span class="ww-spacer" aria-hidden="true"></span>
          <button class="ww-scan-icon" type="button" :aria-label="t('common.scan') || '扫描'" @click="onScan">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/>
              <line x1="7" y1="12" x2="17" y2="12"/>
            </svg>
          </button>
        </header>

        <!-- 大字标题 (: "观察钱包 ⓘ" 大字 + 副标题) -->
        <section class="ww-hero">
          <h1 class="ww-hero-title">
            <span>{{ t('walletWatch.title') || '观察钱包' }}</span>
            <button
              class="ww-info-btn"
              type="button"
              :aria-label="t('walletWatch.info_label') || '观察钱包说明'"
              @click="showInfo = !showInfo"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
            </button>
          </h1>
          <p class="ww-hero-sub">{{ t('walletWatch.hero_sub') || '仅追踪余额和交易, 不持私钥, 无法发送资产' }}</p>
          <!-- ⓘ 气泡说明 -->
          <div v-if="showInfo" class="ww-info-bubble" @click="showInfo = false">
            {{ t('walletWatch.info_text') || '观察钱包是只读的, 你可以追踪任意地址的资产动态, 但无法用此地址签名转账. 添加后可在钱包列表查看. 支持 BTC / EVM 地址 + .sats / .bitmap 域名.' }}
          </div>
        </section>

        <!-- 输入区 (: 无边框 input, 占大空白, 浮 "粘贴" pill 在右上方) -->
        <div class="ww-input-area">
          <textarea
            v-model="walletAddress"
            class="ww-addr-input-borderless"
            :placeholder="t('walletWatch.addr_placeholder') || '输入钱包地址或域名'"
            rows="2"
            spellcheck="false"
            autocapitalize="none"
            autocomplete="off"
          ></textarea>
          <!-- 浮 "粘贴" pill (仅在输入空时显示) -->
          <button
            v-if="!walletAddress"
            class="ww-paste-pill"
            type="button"
            @click="onPaste"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            <span>{{ t('common.paste') || '粘贴' }}</span>
          </button>
          <!-- 校验提示 (输入有内容但无效时显示) -->
          <div
            v-if="walletAddress && !isValidAddress"
            class="ww-validation-err"
          >{{ validationMsg }}</div>
          <div
            v-else-if="isValidAddress"
            class="ww-validation-ok"
          >✓ {{ validationMsg || (t('walletWatch.valid_addr') || '地址有效') }}</div>
        </div>

      </div>
    </div>

    <!-- 底部 fixed "确认" CTA pill (DEMO 橙色品牌色, disabled 灰) -->
    <button
      class="ww-fab-confirm"
      type="button"
      :class="{ disabled: !canSubmit }"
      :disabled="!canSubmit"
      @click="onAdd"
    >
      {{ t('common.confirm') || '确认' }}
    </button>

    <!-- QrScanSheet 已迁移到全局 ModalManager -->
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useModal } from '@/composables/useModal'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()

const walletAddress = ref('')

// — ⓘ 气泡说明显示状态 (点击大字标题旁的 ⓘ icon 切换)
const showInfo = ref(false)

// 旧 state 保留供 onAdd 内部使用 (默认值, 不再暴露 UI)
const walletName = ref('')
const addressType = ref<'auto' | 'p2pkh' | 'p2sh' | 'segwit' | 'taproot'>('auto')

// BTC 地址格式校验 (简化版)
const isValidAddress = computed(() => {
  const a = walletAddress.value.trim()
  if (!a) return false
  // Legacy P2PKH: 1...
  if (/^1[a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(a)) return true
  // P2SH: 3...
  if (/^3[a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(a)) return true
  // Bech32 SegWit: bc1q...
  if (/^bc1q[a-z0-9]{38,90}$/i.test(a)) return true
  // Taproot: bc1p...
  if (/^bc1p[a-z0-9]{38,90}$/i.test(a)) return true
  return false
})

const validationMsg = computed(() => {
  const a = walletAddress.value.trim()
  if (!a) return '支持 Legacy / SegWit / Taproot 多种格式'
  if (isValidAddress.value) return '✓ 地址格式正确'
  return '✗ 地址格式不正确, 请检查后重试'
})

// : confirm 仅依赖地址有效性 (名称在确认后用 "观察 [短地址]" 自动生成, 用户事后可改)
const canSubmit = computed(() => isValidAddress.value)

async function onPaste() {
  haptic.tap()
  try {
    const txt = await navigator.clipboard.readText()
    if (txt) {
      walletAddress.value = txt.trim()
      toast.success('已粘贴')
    }
  } catch {
    toast.error('无法读取剪贴板')
  }
}

const modal = useModal()
async function onScan() {
  haptic.tap()
  const value = await modal.scanQr({
    title: '扫描钱包地址',
    description: '扫描需要观察的钱包二维码',
    pastePlaceholder: '或粘贴钱包地址',
  })
  if (!value) return
  let addr = value.trim()
  const m = addr.match(/^[a-z]+:([^?]+)/i)
  if (m) addr = m[1]
  walletAddress.value = addr
  toast.success('已填入地址')
}

function onAdd() {
  if (!canSubmit.value) return
  haptic.tap()
  const addr = walletAddress.value.trim()
  // : 名称用户没填则自动生成"观察 + 地址前 4 后 4". 后续可在钱包列表 ⋯ 菜单改名
  const name = walletName.value.trim() || `观察 ${addr.slice(0, 4)}…${addr.slice(-4)}`
  try {
    const key = 'dex_watch_wallets'
    const existing: Array<{ name: string; address: string; type: string; addedAt: number }> =
      JSON.parse(localStorage.getItem(key) || '[]')
    if (existing.some(w => w.address === addr)) {
      toast.error('该地址已在观察列表中')
      return
    }
    existing.push({ name, address: addr, type: addressType.value, addedAt: Date.now() })
    localStorage.setItem(key, JSON.stringify(existing))
  } catch { /* 静默 */ }
  toast.success(`已添加观察钱包「${name}」`)
  setTimeout(() => router.push('/wallet/switch'), 600)
}

function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}
</script>

<style scoped>
.ww-page { background: var(--bg); color: var(--text); min-height: 100%; }
.ww-page .phone { background: var(--bg); }
.ww-content { padding: 0 14px 32px; }

.ww-top {
  display: grid;
  grid-template-columns: 32px 1fr 32px;
  align-items: center;
  padding: 12px 0;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 5;
}
.ww-back {
  width: 32px; height: 32px;
  border: none;
  background: transparent;
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
  cursor: pointer;
  border-radius: 999px;
}
.ww-back:active { background: var(--soft); }
.ww-title {
  font-size: 16px;
  font-weight: 800;
  margin: 0;
  text-align: center;
  color: var(--text);
}
.ww-spacer { width: 32px; }

.ww-intro {
  display: grid;
  grid-template-columns: 56px 1fr;
  gap: 12px;
  padding: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.08), rgba(247, 147, 26, 0.04));
  border: 1px solid rgba(247, 147, 26, 0.25);
  border-radius: 14px;
  margin-bottom: 18px;
}
.ww-intro-icon {
  width: 56px; height: 56px;
  border-radius: 14px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  display: grid;
  place-items: center;
  font-size: 28px;
}
.ww-intro-title {
  font-size: 15px;
  font-weight: 800;
  color: var(--text);
  margin-bottom: 4px;
}
.ww-intro-sub {
  font-size: 12px;
  color: var(--sub);
  line-height: 1.5;
}

.ww-section { margin-bottom: 16px; }
.ww-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--sub);
  margin-bottom: 8px;
  padding-left: 4px;
}
.ww-input {
  width: 100%;
  padding: 12px 14px;
  border: 1.5px solid var(--line);
  border-radius: 12px;
  background: var(--card);
  color: var(--text);
  font-size: 14px;
  font-weight: 600;
  outline: none;
  transition: border-color 0.15s;
  box-sizing: border-box;
  font-family: inherit;
}
.ww-input:focus { border-color: #F7931A; }
.ww-tip-row {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--sub);
  margin-top: 6px;
  padding: 0 4px;
}

.ww-addr-input-wrap {
  position: relative;
  background: var(--card);
  border: 1.5px solid var(--line);
  border-radius: 12px;
  transition: border-color 0.15s;
}
.ww-addr-input-wrap:focus-within { border-color: #F7931A; }
.ww-addr-input {
  width: 100%;
  padding: 12px 80px 12px 14px;
  background: transparent;
  border: none;
  resize: none;
  outline: none;
  font-size: 13px;
  font-weight: 500;
  font-family: 'SF Mono', Menlo, monospace;
  color: var(--text);
  word-break: break-all;
  box-sizing: border-box;
}
.ww-addr-actions {
  position: absolute;
  top: 8px; right: 8px;
  display: flex;
  gap: 4px;
}
.ww-addr-btn {
  width: 32px; height: 32px;
  border: none;
  border-radius: 8px;
  background: var(--soft);
  font-size: 16px;
  cursor: pointer;
  transition: all 0.15s;
}
.ww-addr-btn:active { transform: scale(0.92); background: var(--line); }
.ww-validation {
  font-size: 11px;
  margin-top: 6px;
  padding: 0 4px;
  color: var(--sub);
}
.ww-validation.ok { color: #19c37d; }
.ww-validation.err { color: #f45b73; }

/* 高级选项 */
.ww-advanced {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 4px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
  border-top: 1px solid var(--line);
  margin-top: 18px;
}
.ww-advanced .ww-arrow { font-size: 10px; color: var(--sub); }

.ww-radio-group {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  overflow: hidden;
}
.ww-radio {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  cursor: pointer;
  border-bottom: 1px solid var(--line);
  transition: background 0.15s;
}
.ww-radio:last-child { border-bottom: none; }
.ww-radio:active { background: var(--soft); }
.ww-radio-info { flex: 1; min-width: 0; }
.ww-radio-name { font-size: 13px; font-weight: 700; }
.ww-radio-sub { font-size: 11px; color: var(--sub); margin-top: 2px; }
.ww-radio-dot {
  width: 18px; height: 18px;
  border-radius: 50%;
  border: 2px solid var(--line);
  flex-shrink: 0;
  transition: all 0.15s;
}
.ww-radio.selected .ww-radio-dot {
  border-color: #F7931A;
  background: radial-gradient(#F7931A 40%, transparent 50%);
}

/* 提交按钮 */
.ww-submit-area {
  margin-top: 24px;
}
.ww-submit-btn {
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
  transition: all 0.15s;
}
.ww-submit-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  background: var(--soft);
  color: var(--sub);
  box-shadow: none;
}
.ww-submit-btn:not(:disabled):active { transform: scale(0.98); }
.ww-tip {
  text-align: center;
  font-size: 11px;
  color: var(--sub);
  margin-top: 12px;
}

/* ===========================================================
 * 视觉重构 (v4) — WalletWatchAddPage
 * 顶栏 / 大字标题 / 无边框输入 + 浮粘贴 / 底部 fixed 确认 pill
 * =========================================================== */

/* 顶栏右上扫码 icon (替换原中央标题) */
.ww-scan-icon {
  width: 36px; height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  background: transparent;
  color: var(--text);
  cursor: pointer;
  border-radius: 50%;
  transition: background 0.15s;
}
.ww-scan-icon:hover { background: var(--fill); }
.ww-scan-icon:active { transform: scale(0.94); }
.ww-spacer { flex: 1; }

/* 大字标题区 */
.ww-hero {
  margin-top: 16px;
  margin-bottom: 24px;
  position: relative;
}
.ww-hero-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 26px;
  font-weight: 800;
  line-height: 1.2;
  color: var(--text);
  margin: 0 0 6px;
}
.ww-info-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: 0;
  background: transparent;
  color: var(--sub);
  cursor: pointer;
  border-radius: 50%;
  padding: 0;
  transition: background 0.15s, color 0.15s;
}
.ww-info-btn:hover { background: var(--fill); color: var(--text); }
.ww-hero-sub {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--sub);
}
.ww-info-bubble {
  margin-top: 12px;
  padding: 12px 14px;
  background: var(--fill);
  border: 1px solid var(--border);
  border-radius: 12px;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--sub);
  cursor: pointer;
}

/* 输入区 (: 无边框, 大量留白, 浮粘贴 pill 在右上) */
.ww-input-area {
  position: relative;
  margin-top: 8px;
  padding: 8px 0 24px;
  min-height: 240px;
}
.ww-addr-input-borderless {
  width: 100%;
  border: 0 !important;
  outline: none !important;
  background: transparent !important;
  padding: 8px 0 !important;
  font-size: 16px;
  font-family: inherit;
  color: var(--text);
  resize: none;
  line-height: 1.6;
  font-feature-settings: 'tnum';
  font-variant-numeric: tabular-nums;
}
.ww-addr-input-borderless::placeholder {
  color: var(--sub);
  opacity: 0.6;
}
.ww-addr-input-borderless:focus {
  border: 0 !important;
  box-shadow: none !important;
  outline: none !important;
}

/* 浮粘贴 pill (右上方, 仅在输入空时显示) */
.ww-paste-pill {
  position: absolute;
  top: 60px;
  right: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background: var(--fill);
  color: var(--text);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s, transform 0.1s;
}
.ww-paste-pill:hover { background: var(--line); }
.ww-paste-pill:active { transform: scale(0.96); }

/* 校验提示 (输入有内容时显示) */
.ww-validation-err {
  margin-top: 12px;
  font-size: 12.5px;
  color: var(--red, #ff4d4f);
}
.ww-validation-ok {
  margin-top: 12px;
  font-size: 12.5px;
  color: var(--green, #19c37d);
}

/* 底部 fixed "确认" CTA pill (DEMO 橙色, disabled 灰) */
.ww-fab-confirm {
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
  box-shadow: 0 6px 20px rgba(247, 147, 26, 0.18);
  transition: transform 0.15s, box-shadow 0.15s, background 0.15s, opacity 0.15s;
  z-index: 100;
}
.ww-fab-confirm:hover:not(:disabled) {
  background: var(--brand-2);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.22);
}
.ww-fab-confirm:active:not(:disabled) { transform: translateX(-50%) scale(0.97); }
.ww-fab-confirm.disabled,
.ww-fab-confirm:disabled {
  background: var(--fill);
  color: var(--sub);
  box-shadow: none;
  cursor: not-allowed;
  opacity: 0.6;
}
</style>
