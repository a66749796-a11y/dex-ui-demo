<!--
  StampDetailPage.vue — 单个 Bitcoin Stamp 详情页 (SRC-20 / Counterparty)

  Stamps 详情 (Counterparty 协议) 协议 (Stamps).
  显示:
    - Stamp 内联预览 (img / iframe / 文本)
    - 全网编号 + cpid (Counterparty asset ID) + ident
    - 创建者 + 域名 + 块高 + tx hash + 时间
    - 供应量 + 是否可分 + 是否锁定
    - 跳 stampchain.io / 区块浏览器

  路由: /stamp/:stamp
-->
<template>
  <div class="sd-page">
    <header class="sd-top">
      <button class="sd-back" @click="goBack">‹</button>
      <h1 class="sd-title">{{ t('stampDetail.title') }}</h1>
      <a v-if="stampchainUrl" :href="stampchainUrl" target="_blank" class="sd-external" :title="t('stampDetail.external_title')">↗</a>
    </header>

    <!-- 内容预览 -->
    <div class="sd-preview-box">
      <img
        v-if="detail?.isImage && detail?.contentUrl"
        :src="detail.contentUrl"
        class="sd-preview-img"
        :alt="`Stamp #${detail.stamp}`"
        @error="previewError = true"
      />
      <iframe
        v-else-if="detail?.contentUrl && (detail.stamp_mimetype === 'text/html')"
        :src="detail.contentUrl"
        class="sd-preview-iframe"
        sandbox="allow-scripts"
        loading="lazy"
        @error="previewError = true"
      ></iframe>
      <div v-else-if="detail" class="sd-preview-fallback">
        <div class="sd-preview-emoji">🎟</div>
        <div>{{ detail.stamp_mimetype || t('stampDetail.unknown_type') }}</div>
      </div>
      <div v-if="previewError" class="sd-preview-fallback">
        <div class="sd-preview-emoji">⚠️</div>
        <div>{{ t('inscription.no_preview') }}</div>
      </div>
    </div>

    <!-- 加载中 (: Skeleton 骨架屏) -->
    <div v-if="loading" class="sd-loading-sk">
      <div class="sd-sk-card">
        <Skeleton width="40%" height="14px" />
        <Skeleton width="100%" height="44px" rounded="10px" style="margin-top:10px" />
        <div class="sd-sk-row" style="margin-top:14px">
          <Skeleton width="30%" height="12px" />
          <Skeleton width="35%" height="12px" />
        </div>
        <div class="sd-sk-row" style="margin-top:10px">
          <Skeleton width="30%" height="12px" />
          <Skeleton width="35%" height="12px" />
        </div>
      </div>
      <div class="sd-sk-card">
        <Skeleton variant="text" :rows="4" row-gap="10px" />
      </div>
    </div>

    <!-- 错误 -->
    <div v-else-if="errorMsg" class="sd-error">
      <div class="sd-error-icon">⚠</div>
      <div>{{ errorMsg }}</div>
      <button class="sd-retry-btn" @click="reload">{{ t('common.retry') }}</button>
    </div>

    <!-- 详情 -->
    <template v-else-if="detail">
      <!-- Stamp 基本信息 -->
      <div class="sd-card sd-card-primary">
        <div class="sd-card-header">
          <span class="sd-card-title">{{ t('stampDetail.card_info') }}</span>
          <span class="sd-ident-badge" :style="{ background: identInfo.color }">
            {{ detail.ident }}
          </span>
        </div>
        <div class="sd-row">
          <span class="sd-label">{{ t('inscription.number') }}</span>
          <span class="sd-value mono">#{{ Number(detail.stamp ?? 0).toLocaleString() }}</span>
        </div>
        <div class="sd-row">
          <span class="sd-label">cpid</span>
          <span class="sd-value mono">{{ shortHash(detail.cpid) }}</span>
        </div>
        <div class="sd-row">
          <span class="sd-label">{{ t('common.type') }}</span>
          <span class="sd-value">{{ detail.stamp_mimetype }}</span>
        </div>
        <div class="sd-row">
          <span class="sd-label">{{ t('mempool.block_height') }}</span>
          <span class="sd-value mono">#{{ Number(detail.block_index ?? 0).toLocaleString() }}</span>
        </div>
        <div class="sd-row">
          <span class="sd-label">{{ t('common.time') }}</span>
          <span class="sd-value">{{ formatTime(detail.block_time) }}</span>
        </div>
      </div>

      <!-- 供应量信息 -->
      <div class="sd-card">
        <div class="sd-card-header">
          <span class="sd-card-title">{{ t('stampDetail.card_supply') }}</span>
        </div>
        <div class="sd-row">
          <span class="sd-label">{{ t('stampDetail.total_supply') }}</span>
          <span class="sd-value mono">{{ Number(detail.supply ?? 0).toLocaleString() }}</span>
        </div>
        <div class="sd-row">
          <span class="sd-label">{{ t('stampDetail.divisible') }}</span>
          <span class="sd-value">{{ detail.divisible ? t('stampDetail.divisible_yes') : t('stampDetail.divisible_no') }}</span>
        </div>
        <div class="sd-row">
          <span class="sd-label">{{ t('wallet.lock') }}</span>
          <span class="sd-value">{{ detail.locked ? t('stampDetail.locked_yes') : t('stampDetail.locked_no') }}</span>
        </div>
      </div>

      <!-- 创建者信息 -->
      <div class="sd-card">
        <div class="sd-card-header">
          <span class="sd-card-title">{{ t('stampDetail.card_creator') }}</span>
        </div>
        <div class="sd-row">
          <span class="sd-label">{{ t('common.address') }}</span>
          <span class="sd-value mono">{{ shortHash(detail.creator) }}</span>
          <button class="sd-copy" @click="copy(detail.creator)">📋</button>
        </div>
        <div v-if="detail.creator_name" class="sd-row">
          <span class="sd-label">{{ t('stampDetail.domain') }}</span>
          <span class="sd-value">{{ detail.creator_name }}</span>
        </div>
      </div>

      <!-- 上链交易 -->
      <div class="sd-card">
        <div class="sd-card-header">
          <span class="sd-card-title">{{ t('stampDetail.card_tx') }}</span>
        </div>
        <div class="sd-row">
          <span class="sd-label">tx hash</span>
          <span class="sd-value mono">{{ shortHash(detail.tx_hash) }}</span>
          <button class="sd-copy" @click="copy(detail.tx_hash)">📋</button>
        </div>
        <a
          :href="txExplorerUrl(detail.tx_hash, 'livenet')"
          target="_blank"
          class="sd-explorer"
        >🔗 mempool.space</a>
      </div>

      <!-- 跨生态市场搜索 (用通用组件 EcosystemMarketCard) -->
      <EcosystemMarketCard
        :title="t('stampDetail.ecosystem_title')"
        :markets="ecosystemMarkets"
      />

      <!-- 操作按钮 -->
      <div class="sd-actions">
        <button class="sd-action-btn primary" @click="copy(String(detail.stamp))">{{ t('stampDetail.btn_copy_num') }}</button>
        <a :href="stampchainUrl" target="_blank" class="sd-action-btn">🔗 stampchain.io</a>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { txExplorerUrl, blockExplorerUrl } from '../utils/explorerUrl'
import { toast } from '../stores/useToastStore'
import { fetchStamp, identLabel, type StampItem } from '../services/stampchainApi'
import EcosystemMarketCard, { type EcosystemMarket } from '../components/EcosystemMarketCard.vue'
import Skeleton from '@/components/Skeleton.vue'
import { useT, getIntlLocale } from '@/i18n'

const { t } = useT()





const route = useRoute()
const router = useRouter()

const stampNum = computed(() => Number(route.params.stamp))
const detail = ref<StampItem | null>(null)
const loading = ref(false)
const errorMsg = ref('')
const previewError = ref(false)
let abortCtrl: AbortController | null = null

const stampchainUrl = computed(() => detail.value
  ? `https://stampchain.io/stamp/${detail.value.stamp}`
  : ''
)

const identInfo = computed(() => identLabel(detail.value?.ident ?? ''))

// 跨市场链接 (Stamp 主要在 stampchain marketplace + OpenStamp + Stamps Gallery 上交易)
// 加 mempool.space 链上验证 (tx hash + block height)
const ecosystemMarkets = computed<EcosystemMarket[]>(() => {
  const d = detail.value
  if (!d) return []
  const markets: EcosystemMarket[] = [
    {
      name: t('stampDetail.mk_stampchain_name'),
      url: `https://stampchain.io/stamp/${d.stamp}/listings`,
      sub: t('stampDetail.mk_stampchain_sub'),
    },
    {
      name: t('stampDetail.mk_openstamp_name'),
      url: `https://openstamp.io/marketplace/getStampDetail?stamp_id=${d.stamp}`,
      sub: t('stampDetail.mk_openstamp_sub'),
    },
    {
      name: t('stampDetail.mk_gallery_name'),
      url: `https://stamps.gallery/?search=${d.stamp}`,
      sub: t('stampDetail.mk_gallery_sub'),
    },
  ]
  if (d.tx_hash) {
    markets.push({
      name: t('stampDetail.mk_tx_name'),
      url: txExplorerUrl(d.tx_hash, 'livenet'),
      sub: t('stampDetail.mk_tx_sub'),
    })
  }
  if (d.block_index) {
    markets.push({
      name: t('stampDetail.mk_block_name'),
      url: blockExplorerUrl(String(d.block_index), 'livenet'),
      sub: t('stampDetail.mk_block_sub', { n: d.block_index }),
    })
  }
  return markets
})

function goBack() {
  safeBack(router)
}

async function load() {
  if (!stampNum.value || isNaN(stampNum.value)) {
    errorMsg.value = t('stampDetail.err_no_num')
    loading.value = false
    return
  }
  abortCtrl?.abort()
  abortCtrl = new AbortController()
  loading.value = true
  errorMsg.value = ''
  previewError.value = false
  try {
    detail.value = await fetchStamp(stampNum.value, { signal: abortCtrl.signal })
  } catch (e: any) {
    if (e.name !== 'AbortError') {
      errorMsg.value = t('stampDetail.err_load', { err: e.message ?? e })
    }
  } finally {
    loading.value = false
  }
}

function reload() { load() }

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(t('stampDetail.toast_copied'))
  } catch { /* ignore */ }
}

function shortHash(h: string | undefined | null): string {
  if (!h) return ''
  const s = String(h)
  if (s.length <= 16) return s
  return s.slice(0, 8) + '…' + s.slice(-6)
}

function formatTime(iso: string | number | undefined | null): string {
  if (!iso) return '-'
  // 兼容三种: ISO string / Unix 秒 / Unix 毫秒
  let d: Date
  if (typeof iso === 'number') {
    d = new Date(iso < 1e12 ? iso * 1000 : iso)
  } else {
    d = new Date(iso)
  }
  if (isNaN(d.getTime())) return String(iso)
  return d.toLocaleString(getIntlLocale(), { hour12: false })
}

onMounted(load)
onBeforeUnmount(() => abortCtrl?.abort())
</script>

<style scoped>
.sd-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif;
  padding-top: env(safe-area-inset-top, 0px);
}

.sd-top {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: var(--bg, #0d0d0f);
  border-bottom: 1px solid var(--line);
}
.sd-back {
  background: transparent;
  border: none;
  color: var(--text);
  font-size: 28px;
  cursor: pointer;
  padding: 0 8px;
  font-family: inherit;
}
.sd-title {
  font-size: 16px;
  font-weight: 700;
  margin: 0;
}
.sd-external {
  font-size: 18px;
  text-decoration: none;
  color: #F7931A;
}

.sd-preview-box {
  margin: 14px;
  background: rgba(247, 147, 26, 0.05);
  border: 1px solid rgba(247, 147, 26, 0.20);
  border-radius: 12px;
  aspect-ratio: 1;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sd-preview-img {
  max-width: 100%;
  max-height: 100%;
  image-rendering: pixelated;
}
.sd-preview-iframe {
  width: 100%;
  height: 100%;
  border: none;
}
.sd-preview-fallback {
  text-align: center;
  color: var(--sub);
}
.sd-preview-emoji {
  font-size: 60px;
  margin-bottom: 8px;
}

/*  Skeleton loading 容器 */
.sd-loading-sk {
  display: flex; flex-direction: column; gap: 12px;
  padding: 12px 14px;
}
.sd-sk-card {
  background: var(--card, #fff);
  border-radius: 14px;
  padding: 16px 14px;
  border: 1px solid var(--line, #e6e8ee);
}
.sd-sk-row { display: flex; justify-content: space-between; align-items: center; }
@keyframes sd-spin {
  to { transform: rotate(360deg); }
}

.sd-error {
  text-align: center;
  padding: 30px;
}
.sd-error-icon {
  font-size: 40px;
  margin-bottom: 8px;
}
.sd-retry-btn {
  margin-top: 12px;
  padding: 8px 16px;
  background: rgba(247, 147, 26, 0.15);
  color: #F7931A;
  border: 1px solid rgba(247, 147, 26, 0.40);
  border-radius: 6px;
  cursor: pointer;
  font-family: inherit;
}

/* === 详情卡片 === */
.sd-card {
  margin: 0 14px 12px;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 14px;
}
.sd-card-primary {
  border-color: rgba(247, 147, 26, 0.30);
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.04), rgba(247, 147, 26, 0.01));
}
.sd-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line);
}
.sd-card-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
}
.sd-ident-badge {
  font-size: 9px;
  font-weight: 800;
  color: #000;
  padding: 2px 8px;
  border-radius: 4px;
  letter-spacing: 0.3px;
}

.sd-row {
  display: flex;
  align-items: center;
  padding: 6px 0;
  font-size: 12px;
}
.sd-label {
  flex-shrink: 0;
  width: 80px;
  color: var(--sub);
}
.sd-value {
  flex: 1;
  color: var(--text);
  word-break: break-all;
}
.mono {
  font-family: 'SF Mono', Menlo, monospace;
}
.sd-copy {
  background: transparent;
  border: none;
  color: var(--sub);
  font-size: 14px;
  cursor: pointer;
  padding: 0 4px;
  flex-shrink: 0;
  font-family: inherit;
}
.sd-copy:hover { color: #F7931A; }

.sd-explorer {
  display: inline-block;
  margin-top: 8px;
  padding: 6px 12px;
  font-size: 11px;
  color: #F7931A;
  background: rgba(247, 147, 26, 0.10);
  border: 1px solid rgba(247, 147, 26, 0.30);
  border-radius: 6px;
  text-decoration: none;
}
.sd-explorer:hover {
  background: rgba(247, 147, 26, 0.18);
}

.sd-market-link {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  margin-bottom: 6px;
  background: rgba(247, 147, 26, 0.05);
  border: 1px solid rgba(247, 147, 26, 0.20);
  border-radius: 8px;
  text-decoration: none;
  color: var(--text);
  font-size: 12px;
  font-weight: 700;
  transition: all 0.15s;
}
.sd-market-link:hover {
  border-color: #F7931A;
  background: rgba(247, 147, 26, 0.10);
}
.sd-market-link small {
  flex: 1;
  font-weight: 400;
  color: var(--sub);
  font-size: 10px;
}
.sd-market-arrow {
  color: #F7931A;
  font-size: 14px;
}

.sd-actions {
  display: flex;
  gap: 8px;
  padding: 0 14px 24px;
  flex-wrap: wrap;
}
.sd-action-btn {
  flex: 1;
  min-width: 120px;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--card, #1c1c21);
  color: var(--text);
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
  font-family: inherit;
}
.sd-action-btn:active { background: rgba(255, 255, 255, 0.08); }
.sd-action-btn.primary {
  background: #F7931A;
  color: #000;
  border-color: #F7931A;
  font-weight: 700;
}
.sd-action-btn.primary:hover { background: #ffca28; }
</style>
