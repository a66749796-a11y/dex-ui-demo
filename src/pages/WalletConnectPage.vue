<template>
  <div class="wc-page">
    <div class="phone">
      <div class="wc-content">
        <header class="wc-top">
          <button class="wc-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
          <h1 class="wc-title">WalletConnect</h1>
          <span class="wc-spacer"></span>
        </header>

        <!-- Tab -->
        <div class="wc-tabs">
          <span :class="{ active: tab === 'connect' }" @click="tab = 'connect'">{{ t('common.connect') }}</span>
          <span :class="{ active: tab === 'sessions' }" @click="tab = 'sessions'">
            {{ t('wallet.connected') }}
            <i v-if="sessions.length" class="wc-tab-badge">{{ sessions.length }}</i>
          </span>
        </div>

        <!-- 连接 -->
        <div v-if="tab === 'connect'" class="wc-connect-pane">
          <!-- 扫描区 -->
          <div class="wc-scan-area" @click="openScan">
            <QrScannerFrame :size="200" placeholder="⊞" />
            <div class="wc-scan-text">{{ t('walletConnect.scan_text') }}</div>
            <div class="wc-scan-sub">{{ t('walletConnect.scan_sub') }}</div>
            <button class="wc-scan-btn">{{ t('walletConnect.scan_btn') }}</button>
          </div>

          <div class="wc-divider">
            <span>{{ t('walletConnect.divider_or') }}</span>
          </div>

          <!-- 粘贴 URI -->
          <div class="wc-section">
            <label class="wc-label">{{ t('walletConnect.paste_label') }}</label>
            <div class="wc-input-wrap">
              <input
                v-model="wcUri"
                class="wc-input"
                placeholder="wc:xxx@2?relay-protocol=irn&symKey=..."
                spellcheck="false"
              />
              <button class="wc-paste-btn" @click="onPaste">📋</button>
            </div>
            <div v-if="wcUri && !isValidUri" class="wc-validation err">
              {{ t('walletConnect.uri_invalid') }}
            </div>
            <div v-else-if="isValidUri" class="wc-validation ok">
              {{ t('walletConnect.uri_valid') }}
            </div>
          </div>

          <button
            class="wc-connect-btn"
            :disabled="!isValidUri || connecting"
            @click="onConnect">
            <span v-if="connecting" class="wc-spinner"></span>
            {{ connecting ? t('walletConnect.btn_connecting') : t('walletConnect.btn_connect_dapp') }}
          </button>

          <!-- 演示连接 -->
          <button class="wc-demo-btn" @click="onDemoConnect">
            {{ t('walletConnect.btn_demo') }}
          </button>
        </div>

        <!-- 已连接 sessions -->
        <div v-else-if="tab === 'sessions'" class="wc-sessions-pane">
          <EmptyState
            v-if="sessions.length === 0"
            preset="list"
            :title="t('walletConnect.empty_title')"
            :desc="t('walletConnect.empty_desc')"
          />

          <div
            v-for="s in sessions"
            :key="s.id"
            class="wc-session-card">
            <div class="wc-session-head">
              <div class="wc-session-icon" :style="{ background: s.color }">
                <img v-if="dappFavicon(s.dappUrl)" :src="dappFavicon(s.dappUrl)" :alt="s.dappName" loading="lazy" referrerpolicy="no-referrer" @error="onLogoError" />
                <span class="wc-session-letter">{{ s.dappName.charAt(0) }}</span>
              </div>
              <div class="wc-session-info">
                <div class="wc-session-name">{{ s.dappName }}</div>
                <div class="wc-session-url">{{ s.dappUrl }}</div>
              </div>
              <span class="wc-session-status">
                <span class="wc-dot"></span>
                <span>{{ t('walletConnect.status_active') }}</span>
              </span>
            </div>

            <div class="wc-session-meta">
              <div class="wc-meta-item">
                <span class="wc-meta-label">{{ t('walletConnect.meta_connected_at') }}</span>
                <span class="wc-meta-val">{{ s.connectedAt }}</span>
              </div>
              <div class="wc-meta-item">
                <span class="wc-meta-label">{{ t('walletConnect.meta_chains') }}</span>
                <span class="wc-meta-val">{{ s.chains.join(', ') }}</span>
              </div>
              <div class="wc-meta-item full">
                <span class="wc-meta-label">{{ t('walletConnect.meta_permissions') }}</span>
                <span class="wc-meta-val">{{ s.permissions.join(' · ') }}</span>
              </div>
            </div>

            <div class="wc-session-actions">
              <button class="wc-session-btn" @click="onViewSession(s)">{{ t('common.detail') }}</button>
              <button class="wc-session-btn danger" @click="onDisconnect(s)">{{ t('common.disconnect') }}</button>
            </div>
          </div>
        </div>

        <p class="wc-tip">
          {{ t('walletConnect.tip_trust') }}
        </p>
      </div>
    </div>

    <!-- QrScanSheet 已迁移到全局 ModalManager (P22) -->
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import QrScannerFrame from '@/components/QrScannerFrame.vue'
import { useModal } from '@/composables/useModal'
import EmptyState from '@/components/EmptyState.vue'
import { useT, getIntlLocale } from '@/i18n'

const { t } = useT()

/** dApp URL → Google s2 favicon (任意域都能拿到, 稳定, 0 维护). */
function dappFavicon(url: string): string {
  try { return `data:,${new URL(url).hostname}&sz=128` }
  catch { return '' }
}
/** img 加载失败 → 隐藏自身让色块字母 fallback. */
function onLogoError(e: Event) {
  const img = e.target as HTMLImageElement | null
  if (img) img.style.display = 'none'
}




// walletConnect.ts 动态 import 在调用处 (避免 build 静态解析 @walletconnect/web3wallet 可选依赖)

const router = useRouter()
const route = useRoute()

const tab = ref<'connect' | 'sessions'>('connect')
const wcUri = ref('')
const connecting = ref(false)
const modal = useModal()
async function openScan() {
  const value = await modal.scanQr({
    title: t('walletConnect.scan_title'),
    description: t('walletConnect.scan_desc'),
    pastePlaceholder: t('walletConnect.paste_placeholder'),
  })
  if (value) onScanResult(value)
}

function onScanResult(value: string) {
  if (/^wc:[a-z0-9-]+@\d+\?/i.test(value.trim())) {
    wcUri.value = value.trim()
    setTimeout(() => onConnect(), 200)
  } else {
    toast.warn(t('walletConnect.toast_invalid_uri'))
  }
}

// WalletConnect URI 格式: wc:xxx@2?relay-protocol=...
const isValidUri = computed(() => /^wc:[a-z0-9-]+@\d+\?/i.test(wcUri.value.trim()))

type Session = {
  id: string
  dappName: string
  dappUrl: string
  color: string
  connectedAt: string
  chains: string[]
  permissions: string[]
}

const sessions = ref<Session[]>([])

/**
 * 把 walletConnect.ts 的 WalletConnectSession (CAIP 标准) 转 UI 用 Session.
 * UI 用了 emoji color, peer 没图标时用主色生成.
 */
function mapWcSession(s: any): Session {
  const ts = s.createdAt
  const created = new Date(ts).toLocaleString(getIntlLocale(), { hour12: false })
  return {
    id: s.topic,
    dappName: s.peerName || 'unknown',
    dappUrl: s.peerUrl || 'unknown',
    color: 'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
    connectedAt: created,
    chains: (s.chains || []).map((c: string) => c.replace('eip155:1', 'Ethereum').replace('eip155:137', 'Polygon').replace('eip155:56', 'BSC')),
    permissions: [t('walletConnect.perm_view_address'), t('walletConnect.perm_request_sign')],
  }
}

async function refreshSessions() {
  try {
    const wc = await import('@/dapp/walletConnect')
    const list = wc.listSessions()
    sessions.value = list.map(mapWcSession)
  } catch (e) {
    console.warn('[wc] listSessions 失败:', e)
  }
}

onMounted(async () => {
  // 初始化 WC client (若 VITE_WALLETCONNECT_PROJECT_ID 未配, initWalletConnect 静默 noop)
  try {
    const wc = await import('@/dapp/walletConnect')
    await wc.initWalletConnect()
  } catch (e: any) {
    console.warn('[wc] init 失败:', e)
  }
  await refreshSessions()
})

async function onPaste() {
  haptic.tap()
  try {
    const txt = await navigator.clipboard.readText()
    if (txt) {
      wcUri.value = txt.trim()
      toast.success(t('walletConnect.toast_pasted'))
    }
  } catch {
    toast.error(t('walletConnect.toast_read_clipboard_failed'))
  }
}

async function onConnect() {
  if (!isValidUri.value) return
  haptic.tap()
  connecting.value = true

  try {
    // 真实调用: walletConnect.ts pair(uri) → 触发 session_proposal 事件
    // → 弹 dapp 授权 sheet (request-permissions) → 用户批准 → saveSession
    const wc = await import('@/dapp/walletConnect')
    await wc.pairWithUri(wcUri.value.trim())
    // pair 完成后等 200ms 让 session_proposal handler 入库 (异步)
    await new Promise(r => setTimeout(r, 800))
    await refreshSessions()
    wcUri.value = ''
    tab.value = 'sessions'
    toast.success(t('walletConnect.toast_connected'))
  } catch (e: any) {
    const msg = e?.message ?? String(e)
    if (msg.includes('VITE_WALLETCONNECT_PROJECT_ID') || msg.includes('未初始化')) {
      toast.error(t('walletConnect.toast_need_project_id'))
    } else {
      toast.error(t('walletConnect.toast_connect_failed', { msg: msg.slice(0, 80) }))
    }
  } finally {
    connecting.value = false
  }
}

/**
 * 旧 demo 按钮原本塞死链接 'wc:demo-mock-uri...' 走 onConnect, 实际会报无效 URI.
 * 修正为打开扫码面板, 复用真扫码流程 (与上方 wc-scan-area 一致).
 */
function onDemoConnect() {
  haptic.tap()
  openScan()
}

function onViewSession(s: Session) {
  haptic.tap()
  toast.info(t('walletConnect.toast_detail', { name: s.dappName }))
}

async function onDisconnect(s: Session) {
  haptic.tap()
  const ok = await modal.confirmSimple({
    title: t('walletConnect.confirm_disconnect_title'),
    message: t('walletConnect.confirm_disconnect_msg', { name: s.dappName }),
    confirmText: t('walletConnect.confirm_disconnect_btn'),
    danger: true,
  })
  if (!ok) return
  try {
    const wc = await import('@/dapp/walletConnect')
    await wc.disconnectSession(s.id)
    await refreshSessions()
    toast.success(t('walletConnect.toast_disconnected', { name: s.dappName }))
  } catch (e: any) {
    toast.error(t('walletConnect.toast_disconnect_failed', { msg: e?.message ?? e }))
  }
}

function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}
</script>

<style scoped>
.wc-page { background: var(--bg); color: var(--text); min-height: 100%; }
.wc-page .phone { background: var(--bg); }
.wc-content { padding: 0 14px 32px; }

.wc-top {
  display: grid;
  grid-template-columns: 32px 1fr 32px;
  align-items: center;
  padding: 12px 0;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 5;
}
.wc-back {
  width: 32px; height: 32px;
  border: none;
  background: transparent;
  font-size: 22px;
  color: var(--text);
  cursor: pointer;
  border-radius: 999px;
}
.wc-back:active { background: var(--soft); }
.wc-title { font-size: 16px; font-weight: 800; margin: 0; text-align: center; }
.wc-spacer { width: 32px; }

/* Tabs */
.wc-tabs {
  display: flex;
  background: var(--soft);
  border-radius: 999px;
  padding: 4px;
  margin-bottom: 18px;
}
.wc-tabs span {
  flex: 1;
  padding: 8px 0;
  text-align: center;
  font-size: 13px;
  font-weight: 700;
  color: var(--sub);
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.18s;
  position: relative;
}
.wc-tabs .active {
  background: var(--card);
  color: var(--text);
  box-shadow: 0 1px 3px rgba(0,0,0,0.08);
}
.wc-tab-badge {
  font-style: normal;
  font-size: 10px;
  font-weight: 800;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  padding: 1px 6px;
  border-radius: 999px;
  margin-left: 4px;
}

/* 扫描区 */
.wc-scan-area {
  text-align: center;
  margin: 12px 0 18px;
  cursor: pointer;
}
.wc-scan-text {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  margin: 14px 0 4px;
}
.wc-scan-sub {
  font-size: 11px;
  color: var(--sub);
  line-height: 1.55;
  margin-bottom: 12px;
}
.wc-scan-btn {
  padding: 10px 20px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.15);
  transition: all 0.15s;
}
.wc-scan-btn:active { transform: scale(0.97); }

/* 分隔 */
.wc-divider {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 18px 0;
  color: var(--sub);
  font-size: 11px;
}
.wc-divider::before,
.wc-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--line);
}

/* URI 输入 */
.wc-section { margin-bottom: 12px; }
.wc-label {
  display: block;
  font-size: 12px;
  font-weight: 700;
  color: var(--sub);
  margin-bottom: 8px;
  padding-left: 4px;
}
.wc-input-wrap {
  position: relative;
}
.wc-input {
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
}
.wc-input:focus { border-color: #F7931A; }
.wc-paste-btn {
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
.wc-paste-btn:active { transform: translateY(-50%) scale(0.92); }
.wc-validation {
  font-size: 11px;
  margin-top: 6px;
  padding: 0 4px;
}
.wc-validation.ok { color: #19c37d; }
.wc-validation.err { color: #f45b73; }

/* 连接按钮 */
.wc-connect-btn {
  width: 100%;
  margin-top: 16px;
  padding: 14px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.15);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.15s;
}
.wc-connect-btn:disabled {
  opacity: 0.4;
  background: var(--soft);
  color: var(--sub);
  box-shadow: none;
  cursor: not-allowed;
}
.wc-connect-btn:not(:disabled):active { transform: scale(0.98); }
.wc-spinner {
  width: 14px; height: 14px;
  border: 2px solid rgba(247, 147, 26, 0.3);
  border-top-color: #1E2329;
  border-radius: 50%;
  animation: wc-spin 0.8s linear infinite;
}
@keyframes wc-spin { to { transform: rotate(360deg); } }

.wc-demo-btn {
  width: 100%;
  margin-top: 8px;
  padding: 10px;
  border: 1px dashed var(--line);
  border-radius: 10px;
  background: transparent;
  color: var(--sub);
  font-size: 11px;
  cursor: pointer;
}
.wc-demo-btn:active { background: var(--soft); }

/* Sessions */
.wc-session-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px;
  margin-bottom: 10px;
}
.wc-session-head {
  display: grid;
  grid-template-columns: 44px 1fr auto;
  gap: 10px;
  align-items: center;
  margin-bottom: 12px;
}
.wc-session-icon {
  width: 44px; height: 44px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: #fff;
  font-weight: 900;
  font-size: 18px;
  position: relative; overflow: hidden;
}
.wc-session-icon img {
  position: absolute; inset: 0;
  width: 100%; height: 100%; object-fit: cover;
  z-index: 2;
}
.wc-session-letter { position: relative; z-index: 1; }
.wc-session-info { min-width: 0; overflow: hidden; }
.wc-session-name {
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
}
.wc-session-url {
  font-size: 11px;
  color: var(--sub);
  margin-top: 2px;
}
.wc-session-status {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  color: #19c37d;
  padding: 4px 10px;
  background: rgba(25,195,125,0.12);
  border-radius: 999px;
}
.wc-dot {
  width: 6px; height: 6px;
  border-radius: 50%;
  background: #19c37d;
}

.wc-session-meta {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  background: var(--soft);
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 12px;
}
.wc-meta-item.full { grid-column: 1 / -1; }
.wc-meta-label { display: block; font-size: 10px; color: var(--sub); font-weight: 600; }
.wc-meta-val { display: block; font-size: 12px; font-weight: 700; color: var(--text); margin-top: 2px; }

.wc-session-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.wc-session-btn {
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card);
  color: var(--text);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.wc-session-btn:active { transform: scale(0.97); background: var(--soft); }
.wc-session-btn.danger { color: #f45b73; }

.wc-empty {
  text-align: center;
  padding: 60px 20px;
}
.wc-empty-icon { font-size: 56px; margin-bottom: 12px; opacity: 0.6; }
.wc-empty-title { font-size: 14px; font-weight: 800; color: var(--text); margin-bottom: 6px; }
.wc-empty-sub { font-size: 12px; color: var(--sub); }

.wc-tip {
  margin: 18px 0 0;
  text-align: center;
  font-size: 11px;
  color: var(--sub);
}
</style>
