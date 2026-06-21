<template>
  <div class="gs-page">
    <div class="phone">
      <div class="gs-content">
        <!-- 顶栏 -->
        <header class="gs-top">
          <button class="gs-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
          <h1 class="gs-title">{{ t('btc_wallet.scan') }}</h1>
          <span class="gs-spacer"></span>
        </header>

        <!-- 介绍 -->
        <div class="gs-intro">
          <span class="gs-intro-emoji"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2"/></svg></span>
          <div class="gs-intro-text">
            <div class="gs-intro-title">智能扫码</div>
            <div class="gs-intro-sub">扫描任意类型 QR, 自动跳到合适页面</div>
          </div>
        </div>

        <!-- 支持类型 -->
        <div class="gs-types">
          <div class="gs-type-row">
            <span class="gs-type-emoji"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></span>
            <span class="gs-type-name">WalletConnect URI</span>
            <span class="gs-type-tag">连接 dApp</span>
          </div>
          <div class="gs-type-row">
            <span class="gs-type-emoji"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 10h20"/><circle cx="17" cy="15" r="1.5"/></svg></span>
            <span class="gs-type-name">Bitcoin / EVM / Solana 地址</span>
            <span class="gs-type-tag">收款</span>
          </div>
          <div class="gs-type-row">
            <span class="gs-type-emoji"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg></span>
            <span class="gs-type-name">Keystone UR / xpub</span>
            <span class="gs-type-tag">硬件导入</span>
          </div>
          <div class="gs-type-row">
            <span class="gs-type-emoji"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg></span>
            <span class="gs-type-name">助记词 / 私钥</span>
            <span class="gs-type-tag">{{ t('wallet.import') }}</span>
          </div>
          <div class="gs-type-row">
            <span class="gs-type-emoji"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2"/></svg></span>
            <span class="gs-type-name">网页 URL</span>
            <span class="gs-type-tag">DApp 浏览</span>
          </div>
        </div>

        <!-- 启动扫码 -->
        <button class="gs-launch-btn" @click="showScan = true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:6px"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>开始扫描
        </button>

        <!-- 解析结果展示 (扫描完成后) -->
        <div v-if="parsed && parsed.kind !== 'unknown'" class="gs-result">
          <div class="gs-result-head">
            <span class="gs-check">✓</span>
            <span>已识别</span>
          </div>
          <div class="gs-result-card">
            <div class="gs-result-row">
              <span class="gs-result-label">{{ t('common.type') }}</span>
              <span class="gs-result-val">{{ parsed.description }}</span>
            </div>
            <div v-if="parsed.chain" class="gs-result-row">
              <span class="gs-result-label">{{ t('common.network') }}</span>
              <span class="gs-result-val">{{ parsed.chain }}</span>
            </div>
            <div class="gs-result-row">
              <span class="gs-result-label">内容</span>
              <span class="gs-result-val gs-mono">{{ shortValue(parsed.value) }}</span>
            </div>
            <div v-if="parsed.amount" class="gs-result-row">
              <span class="gs-result-label">{{ t('common.fiat_amount') }}</span>
              <span class="gs-result-val">{{ parsed.amount }}</span>
            </div>
          </div>
          <button class="gs-confirm-btn" @click="onConfirm">
            前往 {{ targetPageLabel }} ›
          </button>
          <button class="gs-rescan-btn" @click="parsed = null; showScan = true">
            {{ t('common.rescan') }}
          </button>
        </div>

        <div v-else-if="parsed && parsed.kind === 'unknown'" class="gs-unknown">
          <div class="gs-unknown-icon">❓</div>
          <div class="gs-unknown-title">未能识别此 QR 码</div>
          <div class="gs-unknown-desc gs-mono">{{ shortValue(parsed.value) }}</div>
          <button class="gs-unknown-btn" @click="onCopyUnknown">复制内容</button>
          <button class="gs-rescan-btn" @click="parsed = null; showScan = true">
            {{ t('common.rescan') }}
          </button>
        </div>
      </div>
    </div>

    <QrScanSheet
      :open="showScan"
      :title="t('btc_wallet.scan')"
      description="自动识别 WalletConnect / 地址 / 助记词 / URL 等"
      pastePlaceholder="或粘贴任意内容"
      @scan="onScanned"
      @close="showScan = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { parseScannedUri, type ParsedUri } from '@/utils/parseUri'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import QrScanSheet from '@/components/QrScanSheet.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()

const showScan = ref(false)
const parsed = ref<ParsedUri | null>(null)

function onScanned(value: string) {
  showScan.value = false
  const result = parseScannedUri(value)
  parsed.value = result
  if (result.kind === 'unknown') {
    haptic.tap()
    toast.warn('未能识别')
  } else {
    haptic.tap()
    toast.success(result.description)
  }
}

const targetPageLabel = computed(() => {
  if (!parsed.value) return ''
  switch (parsed.value.kind) {
    case 'walletconnect':   return 'WalletConnect'
    case 'bip21':
    case 'eip681':
    case 'solana-pay':
    case 'btc-address':
    case 'evm-address':
    case 'solana-address':
    case 'tron-address':    return '发送'
    case 'ur':
    case 'xpub':            return '硬件钱包'
    case 'mnemonic':
    case 'private-key':     return '导入钱包'
    case 'url':             return 'DApp 浏览器'
    case 'dex-l2-invoice': return 'DEMO 付款'
    default:                return '处理'
  }
})

function onConfirm() {
  if (!parsed.value?.targetRoute) return
  haptic.tap()
  router.push(parsed.value.targetRoute)
}

function onCopyUnknown() {
  if (!parsed.value) return
  navigator.clipboard?.writeText(parsed.value.value)
    .then(() => toast.success('已复制'))
    .catch(() => toast.error('复制失败'))
}

function shortValue(v: string) {
  if (!v) return ''
  if (v.length <= 40) return v
  return v.slice(0, 24) + '...' + v.slice(-12)
}

function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}
</script>

<style scoped>
.gs-page { background: var(--bg); color: var(--text); min-height: 100%; }
.gs-page .phone { background: var(--bg); }
.gs-content { padding: 0 14px 32px; }

.gs-top {
  display: grid;
  grid-template-columns: 32px 1fr 32px;
  align-items: center;
  padding: 12px 0;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 5;
}
.gs-back {
  width: 32px; height: 32px;
  border: none;
  background: transparent;
  font-size: 22px;
  color: var(--text);
  cursor: pointer;
  border-radius: 999px;
}
.gs-back:active { background: var(--soft); }
.gs-title { font-size: 16px; font-weight: 800; margin: 0; text-align: center; }
.gs-spacer { width: 32px; }

/* Intro */
.gs-intro {
  display: grid;
  grid-template-columns: 48px 1fr;
  gap: 12px;
  padding: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.08), rgba(247, 147, 26, 0.04));
  border: 1px solid rgba(247, 147, 26, 0.2);
  border-radius: 14px;
  margin-bottom: 16px;
}
.gs-intro-emoji {
  font-size: 36px;
  display: grid;
  place-items: center;
}
.gs-intro-title { font-size: 15px; font-weight: 800; }
.gs-intro-sub { font-size: 11px; color: var(--sub); margin-top: 2px; }

/* Types */
.gs-types {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 4px 12px;
  margin-bottom: 16px;
}
.gs-type-row {
  display: grid;
  grid-template-columns: 28px 1fr auto;
  gap: 10px;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.gs-type-row:last-child { border-bottom: none; }
.gs-type-emoji { font-size: 18px; }
.gs-type-name { font-size: 13px; font-weight: 700; color: var(--text); }
.gs-type-tag {
  font-size: 10px;
  font-weight: 800;
  color: #C76E0A;
  background: rgba(247, 147, 26, 0.12);
  padding: 2px 8px;
  border-radius: 999px;
}

/* Launch */
.gs-launch-btn {
  width: 100%;
  padding: 16px;
  border: none;
  border-radius: 14px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 16px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(247, 147, 26, 0.15);
  transition: transform 0.15s;
}
.gs-launch-btn:active { transform: scale(0.98); }

/* 解析结果 */
.gs-result {
  margin-top: 16px;
}
.gs-result-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 800;
  color: #19c37d;
  margin-bottom: 10px;
}
.gs-check {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #19c37d;
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 11px;
  font-weight: 900;
}
.gs-result-card {
  background: linear-gradient(135deg, rgba(25,195,125,0.06), rgba(25, 195, 125, 0.02));
  border: 1px solid rgba(25,195,125,0.18);
  border-radius: 12px;
  padding: 12px 14px;
  margin-bottom: 12px;
}
.gs-result-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px solid rgba(25,195,125,0.10);
  font-size: 12px;
  gap: 12px;
}
.gs-result-row:last-child { border-bottom: none; }
.gs-result-label { color: var(--sub); font-weight: 600; flex-shrink: 0; }
.gs-result-val {
  color: var(--text);
  font-weight: 700;
  text-align: right;
  word-break: break-all;
  min-width: 0;
}
.gs-mono { font-family: 'SF Mono', Menlo, monospace; font-size: 11px; }

.gs-confirm-btn {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.15);
  margin-bottom: 8px;
}
.gs-confirm-btn:active { transform: scale(0.98); }

.gs-rescan-btn {
  width: 100%;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: transparent;
  color: var(--sub);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.gs-rescan-btn:active { background: var(--soft); }

/* Unknown */
.gs-unknown {
  text-align: center;
  padding: 24px 16px;
  margin-top: 16px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
}
.gs-unknown-icon {
  font-size: 48px;
  margin-bottom: 10px;
  opacity: 0.7;
}
.gs-unknown-title {
  font-size: 14px;
  font-weight: 800;
  margin-bottom: 8px;
}
.gs-unknown-desc {
  word-break: break-all;
  color: var(--sub);
  background: var(--soft);
  border-radius: 8px;
  padding: 10px 12px;
  margin-bottom: 16px;
}
.gs-unknown-btn {
  padding: 10px 20px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  margin-bottom: 8px;
  margin-right: 8px;
}
</style>
