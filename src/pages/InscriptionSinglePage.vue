<!--
  InscriptionSinglePage.vue — 单 Inscription 详情页

  通用 钱包铭文详情. 调 ord API (公开节点, 不依赖交易所).
  显示:
    - Inscription content 内联预览
    - 全网编号 + 内容类型 + 大小
    - 所在 sat (含 rarity / name / cycle / epoch)
    - Parent / children (recursive Ordinals)
    - Charms (cursed / palindrome / nineball / lost / ...)
    - Genesis tx + 当前持有地址 + output value

  路由: /inscription/single/:insId
-->
<template>
  <div class="is-page">
    <header class="is-top">
      <button class="is-back" @click="goBack">‹</button>
      <h1 class="is-title">{{ t('inscription.detail') }}</h1>
      <a v-if="ordinalsUrl" :href="ordinalsUrl" target="_blank" class="is-external" :title="t('inscriptionSingle.open_on_ordinals')">↗</a>
    </header>

    <!-- 内容预览 -->
    <div class="is-preview-box">
      <iframe
        v-if="contentUrl && !previewError"
        :src="previewUrl"
        class="is-preview-iframe"
        sandbox="allow-scripts"
        loading="lazy"
        @load="onPreviewLoad"
      ></iframe>
      <!--  D3 fix v8 (2026-05): <iframe @error> 在浏览器不触发,
           改用 @load + 8s timeout 兑底. timeout 到未 load → fallback. -->
      <div v-if="previewError" class="is-preview-fallback">
        <div class="is-preview-emoji">📜</div>
        <div>{{ t('inscription.no_preview') }}</div>
        <a v-if="ordinalsUrl" :href="ordinalsUrl" target="_blank" rel="noopener" class="is-preview-link">
          {{ t('inscription.view_on_ordinals') }}
        </a>
      </div>
    </div>

    <!-- 加载中 (: Skeleton 骨架屏) -->
    <div v-if="loading" class="is-loading-sk">
      <div class="is-sk-card">
        <div class="is-sk-row">
          <Skeleton width="32%" height="12px" />
          <Skeleton width="50%" height="14px" />
        </div>
        <div class="is-sk-row">
          <Skeleton width="32%" height="12px" />
          <Skeleton width="50%" height="14px" />
        </div>
        <div class="is-sk-row">
          <Skeleton width="32%" height="12px" />
          <Skeleton width="50%" height="14px" />
        </div>
      </div>
      <div class="is-sk-card">
        <Skeleton variant="text" :rows="3" row-gap="12px" />
      </div>
    </div>

    <!-- 错误 (统一 ErrorBanner) -->
    <!-- : 404/400 重试无意义, 不显示按钮 -->
    <ErrorBanner
      v-else-if="errorMsg"
      severity="error"
      :title="t('common.load_failed')"
      :message="errorMsg"
      :retry-label="errorRetryable ? t('inscriptionSingle.retry') : ''"
      @retry="reload"
    />

    <!-- 详情 -->
    <template v-else-if="detail">
      <!-- 编号 + Charms -->
      <div class="is-card">
        <div class="is-row">
          <span class="is-label">{{ t('inscriptionSingle.label_inscr_num') }}</span>
          <strong class="is-value">
            #{{ detail.inscription_number?.toLocaleString() ?? '?' }}
            <span v-if="(detail.inscription_number ?? 0) < 0" class="is-tag cursed">CURSED</span>
          </strong>
        </div>
        <div v-if="detail.content_type" class="is-row">
          <span class="is-label">{{ t('inscription.content_type') }}</span>
          <span class="is-value">{{ detail.content_type }}</span>
        </div>
        <div v-if="detail.content_length" class="is-row">
          <span class="is-label">{{ t('inscription.size') }}</span>
          <span class="is-value">{{ formatSize(detail.content_length) }}</span>
        </div>
        <div v-if="detail.charms && detail.charms.length" class="is-charms-row">
          <span class="is-label">{{ t('inscriptionSingle.feature_label') }}</span>
          <div class="is-charms">
            <span v-for="c in detail.charms" :key="c" class="is-charm" :class="c">{{ charmLabel(c) }}</span>
          </div>
        </div>
        <div v-if="detail.reinscription" class="is-row">
          <span class="is-label">Reinscription</span>
          <span class="is-tag">{{ t('inscriptionSingle.reinsc_already_tag') }}</span>
        </div>
      </div>

      <!-- Sat 信息 (rarity 高亮) -->
      <div v-if="sat" class="is-card sat-card" :style="{ '--rarity-color': rarityColor }">
        <div class="is-card-header">
          <span class="is-card-title">{{ t('inscriptionSingle.sat_card_title') }}</span>
          <span class="is-rarity-badge" :style="{ background: rarityColor }">{{ rarityLabel }}</span>
        </div>
        <div class="is-row">
          <span class="is-label">{{ t('inscription.sat') }}</span>
          <strong class="is-value">{{ sat.number?.toLocaleString() }}</strong>
        </div>
        <div v-if="sat.name" class="is-row">
          <span class="is-label">{{ t('common.name') }}</span>
          <span class="is-value mono">{{ sat.name }}</span>
        </div>
        <div v-if="sat.decimal" class="is-row">
          <span class="is-label">{{ t('inscriptionSingle.label_decimal') }}</span>
          <span class="is-value mono">{{ sat.decimal }}</span>
        </div>
        <div v-if="sat.degree" class="is-row">
          <span class="is-label">{{ t('inscription.degree') }}</span>
          <span class="is-value mono">{{ sat.degree }}</span>
        </div>
        <div class="is-row">
          <span class="is-label">{{ t('inscription.birth_block') }}</span>
          <span class="is-value">#{{ sat.block?.toLocaleString() }}</span>
        </div>
        <div class="is-row">
          <span class="is-label">{{ t('inscriptionSingle.label_block_offset') }}</span>
          <span class="is-value">{{ sat.offset?.toLocaleString() }}</span>
        </div>
        <div class="is-row">
          <span class="is-label">{{ t('inscriptionSingle.label_cycle_epoch') }}</span>
          <span class="is-value">{{ sat.cycle }} / {{ sat.epoch }}</span>
        </div>
      </div>

      <!-- Reinscription 历史 (同 sat 上的所有 inscription, 按时间序) -->
      <div v-if="reinscriptionList.length > 1" class="is-card">
        <div class="is-card-header">
          <span class="is-card-title">{{ t('inscriptionSingle.reinsc_history_title') }}</span>
          <span class="is-tag">{{ t('inscriptionSingle.reinsc_count_tag', { n: reinscriptionList.length }) }}</span>
        </div>
        <div class="is-row" style="border-bottom: 1px dashed var(--line); margin-bottom: 8px; padding-bottom: 8px;">
          <span class="is-label">{{ t('common.total') }}</span>
          <span class="is-value" v-html="t('inscriptionSingle.reinsc_summary', { n: `<strong>${reinscriptionList.length}</strong>` })"></span>
        </div>
        <div class="is-reinsc-list">
          <div
            v-for="(rid, i) in reinscriptionList"
            :key="rid"
            class="is-reinsc-item"
            :class="{ active: rid === insId }"
            @click="onReinscriptionClick(rid)"
            :title="rid"
          >
            <div class="is-reinsc-idx">#{{ i + 1 }}</div>
            <InscriptionThumb :id="rid" :alt="rid" />
            <div class="is-reinsc-meta">
              <div class="is-reinsc-id">{{ shortHash(rid) }}</div>
              <div v-if="rid === insId" class="is-reinsc-current">{{ t('common.current') }}</div>
              <div v-else-if="i === 0" class="is-reinsc-current genesis">{{ t('inscriptionSingle.reinsc_genesis') }}</div>
              <div v-else class="is-reinsc-current reinsc">{{ t('inscriptionSingle.reinsc_reinsc') }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Recursive: Parent / Children (含展开列表) -->
      <div v-if="detail.parent || (detail.children && detail.children.length) || detail.delegate" class="is-card">
        <div class="is-card-header">
          <span class="is-card-title">Recursive Ordinals</span>
        </div>
        <div v-if="detail.parent" class="is-row">
          <span class="is-label">Parent</span>
          <a class="is-link" @click.prevent="$router.push(`/inscription/single/${detail.parent}`)">
            {{ shortHash(detail.parent) }} ›
          </a>
        </div>
        <div v-if="detail.children && detail.children.length" class="is-children">
          <div class="is-row">
            <span class="is-label">Children ({{ detail.children.length }})</span>
            <button
              class="is-children-toggle"
              @click="showAllChildren = !showAllChildren"
            >
              {{ showAllChildren ? t('inscriptionSingle.children_collapse') : t('inscriptionSingle.children_expand') }} {{ detail.children.length > 12 ? t('inscriptionSingle.children_first_n', { n: Math.min(12, detail.children.length) }) : '' }}
            </button>
          </div>
          <div v-if="showAllChildren" class="is-children-grid">
            <div
              v-for="cid in detail.children.slice(0, 12)"
              :key="cid"
              class="is-child-tile"
              :title="cid"
              @click="$router.push(`/inscription/single/${cid}`)"
            >
              <InscriptionThumb :id="cid" :alt="cid" />
              <div class="is-child-tile-tag">{{ shortHash(cid) }}</div>
            </div>
            <div
              v-if="detail.children.length > 12"
              class="is-child-tile more"
              @click="openOrdinals"
            >
              <span>+{{ detail.children.length - 12 }}</span>
              <span class="is-child-tile-tag">{{ t('inscriptionSingle.children_view_all') }}</span>
            </div>
          </div>
        </div>
        <div v-if="detail.delegate" class="is-row">
          <span class="is-label">Delegate</span>
          <a class="is-link" @click.prevent="$router.push(`/inscription/single/${detail.delegate}`)">
            {{ shortHash(detail.delegate) }} ›
          </a>
        </div>
      </div>

      <!-- 链上轨迹时间线 (Genesis → Current) -->
      <div class="is-card">
        <div class="is-card-header">
          <span class="is-card-title">{{ t('inscriptionSingle.timeline_title') }}</span>
        </div>
        <div class="is-timeline">
          <!-- Genesis 节点 -->
          <div v-if="detail.genesis_transaction" class="is-tl-node genesis">
            <div class="is-tl-dot"></div>
            <div class="is-tl-content">
              <div class="is-tl-title">{{ t('inscriptionSingle.tl_genesis_title') }}</div>
              <div class="is-tl-meta">
                <a
                  class="is-link mono"
                  :href="txExplorerUrl(detail.genesis_transaction, walletStore.network)"
                  target="_blank">
                  {{ shortHash(detail.genesis_transaction) }} ↗
                </a>
                <span v-if="detail.genesis_block_height" class="is-tl-block">
                  {{ t('inscriptionSingle.tl_block_prefix') }} #{{ detail.genesis_block_height.toLocaleString() }}
                </span>
              </div>
              <div v-if="detail.genesis_fee" class="is-tl-sub">
                Genesis fee: {{ detail.genesis_fee.toLocaleString() }} sats
              </div>
            </div>
          </div>

          <!-- Reinscription 标记 (如有) -->
          <div v-if="detail.reinscription" class="is-tl-node reinscription">
            <div class="is-tl-dot"></div>
            <div class="is-tl-content">
              <div class="is-tl-title">{{ t('inscriptionSingle.tl_reinsc_title') }}</div>
              <div class="is-tl-sub">{{ t('inscriptionSingle.tl_reinsc_sub') }}</div>
            </div>
          </div>

          <!-- 当前节点 -->
          <div v-if="detail.address" class="is-tl-node current">
            <div class="is-tl-dot"></div>
            <div class="is-tl-content">
              <div class="is-tl-title">{{ t('inscriptionSingle.tl_current_title') }}</div>
              <div class="is-tl-meta">
                <a
                  class="is-link mono"
                  :href="addressExplorerUrl(detail.address, walletStore.network)"
                  target="_blank">
                  {{ shortHash(detail.address) }} ↗
                </a>
                <span v-if="detail.output_value" class="is-tl-block">
                  · {{ detail.output_value.toLocaleString() }} sats
                </span>
              </div>
            </div>
          </div>

          <!-- 提示: 完整转账历史 -->
          <div v-if="detail.address && detail.genesis_transaction" class="is-tl-hint">
            {{ t('inscriptionSingle.tl_history_hint') }}
          </div>
        </div>
      </div>

      <!-- Metadata (CBOR 解码) -->
      <div v-if="metadataDisplay" class="is-card">
        <div class="is-card-header">
          <span class="is-card-title">{{ t('inscriptionSingle.metadata_title') }}</span>
        </div>
        <pre class="is-metadata">{{ metadataDisplay }}</pre>
      </div>

      <!-- 操作按钮 -->
      <div class="is-actions">
        <button class="is-action-btn primary" @click="onSend">{{ t('inscriptionSingle.btn_send') }}</button>
        <button class="is-action-btn" @click="copyId">{{ t('inscriptionSingle.btn_copy_id') }}</button>
        <button class="is-action-btn nostr" @click="onSearchNostr" :disabled="nostrSearching">
          {{ nostrSearching ? t('inscriptionSingle.btn_nostr_searching') : t('inscriptionSingle.btn_nostr_search') }}
        </button>
        <a v-if="ordinalsUrl" :href="ordinalsUrl" target="_blank" class="is-action-btn">🔗 ordinals.com</a>
      </div>

      <!-- Nostr 搜索结果横幅 -->
      <div v-if="nostrSearchResult" class="is-nostr-result" :class="nostrSearchResult.found ? 'found' : 'notfound'">
        <div class="is-nostr-result-h">
          <template v-if="nostrSearchResult.found">
            {{ t('inscriptionSingle.nostr_found', { price: nostrSearchResult.priceSats?.toLocaleString() ?? '?' }) }}
          </template>
          <template v-else>
            {{ t('inscriptionSingle.nostr_not_found') }}
          </template>
        </div>
        <div class="is-nostr-result-actions">
          <button v-if="nostrSearchResult.found" class="is-nostr-btn primary" @click="$router.push(`/order/nostr/${nostrSearchResult.eventId}`)">
            {{ t('inscriptionSingle.nostr_buy') }}
          </button>
          <button v-else class="is-nostr-btn primary" @click="$router.push('/inscription/list')">
            {{ t('inscriptionSingle.nostr_publish_first') }}
          </button>
        </div>
      </div>

      <!-- 🔗 跨市场链接 (inscription 通用) -->
      <EcosystemMarketCard
        :title="t('inscriptionSingle.markets_title')"
        :markets="ecosystemMarkets"
      />

      <!-- 🪙 BRC-20 协议解析卡 (自动检测 + 解析 inscription 内 JSON) -->
      <div v-if="brc20Parsed" class="is-brc20-card" :class="`op-${brc20Parsed.op}`">
        <div class="is-brc20-h">
          <span class="is-brc20-tag">{{ t('inscriptionSingle.brc20_protocol_tag') }}</span>
          <span class="is-brc20-op">
            <template v-if="brc20Parsed.op === 'deploy'">🚀 DEPLOY</template>
            <template v-else-if="brc20Parsed.op === 'mint'">⛏ MINT</template>
            <template v-else-if="brc20Parsed.op === 'transfer'">↔ TRANSFER</template>
            <template v-else>{{ brc20Parsed.op.toUpperCase() }}</template>
          </span>
        </div>
        <div class="is-brc20-grid">
          <div class="is-brc20-row">
            <span class="is-brc20-k">Ticker</span>
            <span class="is-brc20-v big">{{ brc20Parsed.tick.toUpperCase() }}</span>
          </div>
          <div v-if="brc20Parsed.amt" class="is-brc20-row">
            <span class="is-brc20-k">{{ t('inscriptionSingle.brc20_amt') }}</span>
            <span class="is-brc20-v mono">{{ Number(brc20Parsed.amt).toLocaleString() }}</span>
          </div>
          <div v-if="brc20Parsed.max" class="is-brc20-row">
            <span class="is-brc20-k">{{ t('inscriptionSingle.brc20_max') }}</span>
            <span class="is-brc20-v mono">{{ Number(brc20Parsed.max).toLocaleString() }}</span>
          </div>
          <div v-if="brc20Parsed.lim" class="is-brc20-row">
            <span class="is-brc20-k">{{ t('inscriptionSingle.brc20_lim') }}</span>
            <span class="is-brc20-v mono">{{ Number(brc20Parsed.lim).toLocaleString() }}</span>
          </div>
          <div v-if="brc20Parsed.dec" class="is-brc20-row">
            <span class="is-brc20-k">{{ t('inscriptionSingle.brc20_dec') }}</span>
            <span class="is-brc20-v mono">{{ brc20Parsed.dec }}</span>
          </div>
        </div>
        <div class="is-brc20-actions">
          <button class="is-brc20-btn primary" @click="$router.push(`/inscription/market?ticker=${brc20Parsed.tick.toUpperCase()}`)">
            {{ t('inscriptionSingle.brc20_view_market', { tick: brc20Parsed.tick.toUpperCase() }) }}
          </button>
          <button class="is-brc20-btn" @click="$router.push(`/onchain-brc20/${brc20Parsed.tick.toLowerCase()}`)">
            {{ t('inscriptionSingle.brc20_onchain_detail') }}
          </button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { txExplorerUrl, addressExplorerUrl } from '../utils/explorerUrl'
import { toast } from '../stores/useToastStore'
import { getInscription, getSat, inscriptionContentUrl, inscriptionPreviewUrl, RARITY_COLOR, RARITY_LABEL, type InscriptionDetail, type SatDetail } from '../services/ordApi'
import InscriptionThumb from '../components/InscriptionThumb.vue'
import EcosystemMarketCard, { type EcosystemMarket } from '../components/EcosystemMarketCard.vue'
import ErrorBanner from '@/components/ErrorBanner.vue'
import Skeleton from '@/components/Skeleton.vue'

const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

const insId = computed(() => (route.params.insId as string) ?? '')

const loading = ref(true)
const errorMsg = ref('')
// : 是否可重试 — 404/400 无意义则隐藏按钮
const errorRetryable = ref(true)
const detail = ref<InscriptionDetail | null>(null)
const sat = ref<SatDetail | null>(null)
/**
 *  D3 fix v8 (2026-05): preview iframe 加载状态
 *
 * 问题: <iframe @error> 在主流浏览器 从未触发 — iframe 加载失败
 *   (404 / CSP / 跨域) 是静默的, 原代码的 fallback emoji 从未显示过.
 *
 * 修: @load 触发时记表 loaded; 8s 超时还未 load → 判定失败 → fallback.
 */
const previewError = ref(false)
const previewLoaded = ref(false)
let previewTimeoutId: ReturnType<typeof setTimeout> | undefined

function onPreviewLoad() {
  previewLoaded.value = true
  if (previewTimeoutId) {
    clearTimeout(previewTimeoutId)
    previewTimeoutId = undefined
  }
}

function resetPreviewState() {
  previewError.value = false
  previewLoaded.value = false
  if (previewTimeoutId) clearTimeout(previewTimeoutId)
  previewTimeoutId = setTimeout(() => {
    if (!previewLoaded.value) previewError.value = true
  }, 8_000)
}
const showAllChildren = ref(false)

function openOrdinals() {
  if (ordinalsUrl.value) window.open(ordinalsUrl.value, '_blank')
}

function onSend() {
  if (!insId.value) return
  router.push({
    path: '/inscription/send',
    query: { id: insId.value },
  })
}

let abortCtrl: AbortController | null = null

const contentUrl = computed(() => insId.value ? inscriptionContentUrl(insId.value) : '')
const previewUrl = computed(() => insId.value ? inscriptionPreviewUrl(insId.value) : '')
const ordinalsUrl = computed(() => insId.value ? `https://ordinals.com/inscription/${insId.value}` : '')

// 跨市场链接 (inscription 通用第三方查看, 全部公开免 key)
const ecosystemMarkets = computed<EcosystemMarket[]>(() => {
  const id = insId.value
  if (!id) return []
  const markets: EcosystemMarket[] = [
    {
      name: '🌐 ordinals.com',
      url: `https://ordinals.com/inscription/${id}`,
      sub: t('inscriptionSingle.market_ordinals_sub'),
    },
    {
      name: '🔍 ord.io',
      url: `https://ord.io/${id}`,
      sub: t('inscriptionSingle.market_ord_io_sub'),
    },
    {
      name: '🪄 Magic Eden',
      url: `https://magiceden.io/ordinals/item-details/${id}`,
      sub: t('inscriptionSingle.market_me_sub'),
    },
    {
      name: '📊 Unisat',
      url: `https://unisat.io/inscription/${id}`,
      sub: t('inscriptionSingle.market_unisat_sub'),
    },
  ]
  // 如果是 BRC-20, 不在此卡内放 BRC-20 特定链接 (BRC-20 卡里有 "看 ticker 市场")
  if (detail.value?.genesis_transaction || (detail.value as any)?.txid) {
    const txid = detail.value?.genesis_transaction || (detail.value as any)?.txid
    markets.push({
      name: '⛓ mempool.space (genesis tx)',
      url: txExplorerUrl(txid, walletStore.network),
      sub: t('inscriptionSingle.market_mempool_sub'),
    })
  }
  return markets
})

const rarityColor = computed(() => sat.value ? RARITY_COLOR[sat.value.rarity] : '#888')
const rarityLabel = computed(() => sat.value ? RARITY_LABEL[sat.value.rarity] : '')

/** 同 sat 上的所有 inscription (按时间序). 当 length > 1 视为 reinscription. */
const reinscriptionList = computed<string[]>(() => sat.value?.inscriptions ?? [])

/** 点击 reinscription 列表条目: 跳转到对应详情页 (router.push 重新加载) */
function onReinscriptionClick(rid: string) {
  if (rid === insId.value) return
  router.push(`/inscription/single/${rid}`)
}

const metadataDisplay = computed(() => {
  if (!detail.value?.metadata) return ''
  try {
    return JSON.stringify(detail.value.metadata, null, 2)
  } catch {
    return String(detail.value.metadata)
  }
})

async function load() {
  if (!insId.value) {
    errorMsg.value = t('inscriptionSingle.err_missing_id')
    loading.value = false
    return
  }
  abortCtrl?.abort()
  abortCtrl = new AbortController()
  loading.value = true
  errorMsg.value = ''
  errorRetryable.value = true
  //  : 启动 preview iframe 加载状态机 (8s 超时兜底)
  resetPreviewState()
  //  : 重置次要 state, 切换 inscription 时旧的 brc20/nostr/sat 不应沿用
  // nostrSearching 也 reset, 否则旧的 A 的 search 阻止 B 启动 (onSearchNostr 有 nostrSearching guard)
  detail.value = null
  sat.value = null
  brc20Parsed.value = null
  nostrSearchResult.value = null
  nostrSearching.value = false
  try {
    detail.value = await getInscription(insId.value, abortCtrl.signal)
    // 异步拿 sat 详情 (失败静默)
    if (detail.value.sat !== undefined) {
      try {
        sat.value = await getSat(detail.value.sat, abortCtrl.signal)
        /**
         *  D3 fix v8 (2026-05): reinscription 字段推算
         *
         * recursive endpoint /r/inscription/ 不给 reinscription 标记, 但 /r/sat/<num>
         * 给同 sat 上所有 inscription 列表. 如该 sat 有 > 1 条 inscription 且当前
         * 不是 inscriptions[0] (genesis), 那当前就是 reinscription.
         */
        if (sat.value?.inscriptions && sat.value.inscriptions.length > 1) {
          const idx = sat.value.inscriptions.indexOf(insId.value)
          if (idx > 0 && detail.value) {
            detail.value.reinscription = true
          }
        }
      } catch (e) {
        console.warn('[ord] sat fetch failed:', e)
      }
    }
  } catch (e: any) {
    if (e.name !== 'AbortError') {
      errorMsg.value = t('inscriptionSingle.err_load_failed', { err: e.message ?? e })
      // : 404/400 是确定性失败, 重试无意义 → 不显示重试按钮
      errorRetryable.value = e.status !== 404 && e.status !== 400
    }
  } finally {
    loading.value = false
  }
  // 静默后台搜 Nostr (用户不用点按钮就能看到 P2P 价)
  // 无 detail 不搜; 无 nostrSearchResult (避免重复) 才搜
  if (detail.value && !nostrSearchResult.value && !nostrSearching.value) {
    onSearchNostr().catch(() => { /* 静默 */ })
  }

  // 静默后台检测 BRC-20: 如果 inscription 是 text/plain 或 application/json, 拉 content 解析
  if (detail.value && !brc20Parsed.value) {
    detectBrc20().catch(() => { /* 静默 */ })
  }
}

// === 🪙 BRC-20 协议自动解析 ===
interface Brc20ParsedData {
  p: 'brc-20'
  op: string
  tick: string
  amt?: string
  max?: string
  lim?: string
  dec?: string
}
const brc20Parsed = ref<Brc20ParsedData | null>(null)

async function detectBrc20() {
  if (!detail.value || !insId.value) return
  const ct = (detail.value.content_type || '').toLowerCase()
  // BRC-20 协议铭文 content_type 通常是 text/plain 或 application/json
  if (!ct.startsWith('text/plain') && !ct.startsWith('application/json')) return
  // : stale check — 完成时若 insId 已变, 丢弃 (异步 fetch 与路由切换的 race)
  const myInsId = insId.value
  try {
    const { fetchInscriptionContent } = await import('../services/ordinalsComApi')
    const c = await fetchInscriptionContent(myInsId, { signal: abortCtrl?.signal })
    if (insId.value !== myInsId) return
    const trimmed = c.trim()
    if (!trimmed.startsWith('{') || !trimmed.includes('brc-20')) return
    const j = JSON.parse(trimmed)
    if (j && j.p === 'brc-20' && typeof j.op === 'string' && typeof j.tick === 'string') {
      if (insId.value !== myInsId) return
      brc20Parsed.value = {
        p: 'brc-20',
        op: String(j.op).toLowerCase(),
        tick: String(j.tick),
        amt: j.amt ? String(j.amt) : undefined,
        max: j.max ? String(j.max) : undefined,
        lim: j.lim ? String(j.lim) : undefined,
        dec: j.dec ? String(j.dec) : undefined,
      }
    }
  } catch (e) {
    console.warn('[InscriptionSinglePage] BRC-20 解析失败:', e)
  }
}

function reload() { load() }

async function copyId() {
  try {
    await navigator.clipboard.writeText(insId.value)
    toast.success(t('inscriptionSingle.toast_copied'))
  } catch { /* ignore */ }
}

// === 跨数据生态: 在 Nostr 上搜此 inscription 的 P2P 挂单 ===
const nostrSearching = ref(false)
const nostrSearchResult = ref<{ found: boolean; eventId?: string; priceSats?: number } | null>(null)

async function onSearchNostr() {
  if (!insId.value || nostrSearching.value) return
  // : stale check — 异步 fetch 与路由切换的 race
  const myInsId = insId.value
  nostrSearching.value = true
  nostrSearchResult.value = null
  try {
    const { fetchOrdexListings } = await import('../services/nostrOrdexApi')
    const listings = await fetchOrdexListings({ limit: 100, timeoutMs: 6000 })
    if (insId.value !== myInsId) return
    const hit = listings.find(l => l.inscriptionId === myInsId)
    if (hit) {
      nostrSearchResult.value = {
        found: true,
        eventId: hit.eventId,
        priceSats: hit.priceSats,
      }
    } else {
      nostrSearchResult.value = { found: false }
    }
  } catch (e) {
    console.warn('[InscriptionSinglePage] Nostr search failed:', e)
    if (insId.value !== myInsId) return
    nostrSearchResult.value = { found: false }
    toast.warn(t('inscriptionSingle.toast_nostr_failed'))
  } finally {
    // : 只在我仍是当前 insId 才 reset nostrSearching (否则 override 新 search 的状态)
    if (insId.value === myInsId) nostrSearching.value = false
  }
}

function shortHash(h: string): string {
  if (!h) return ''
  if (h.length <= 16) return h
  return h.slice(0, 8) + '…' + h.slice(-6)
}

function formatSize(b: number): string {
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1024 / 1024).toFixed(2)} MB`
}

// 复用 ordinalsComApi 共享 charm 调色板 (全站统一)
import { charmLabel as charmLabelShared } from '../services/ordinalsComApi'
import { useT } from '@/i18n'

const { t } = useT()





function charmLabel(c: string): string {
  const m = charmLabelShared(c)
  return `${m.icon} ${m.name}`
}

function goBack() {
  safeBack(router, 'inscription-single')
}

onMounted(load)
// 当路由参数 insId 变化时 (例如点击 reinscription 列表跳到同 sat 的另一个 inscription), 重新拉
watch(insId, (n, o) => { if (n && n !== o) load() })
onBeforeUnmount(() => {
  abortCtrl?.abort()
  if (previewTimeoutId) clearTimeout(previewTimeoutId)
})
</script>

<style scoped>
.is-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.is-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.is-back {
  background: none; border: none;
  font-size: 28px; color: var(--text);
  width: 32px; height: 32px; cursor: pointer;
}
.is-title {
  flex: 1;
  font-size: 17px; font-weight: 700;
  margin: 0;
}
.is-external {
  width: 32px; height: 32px;
  display: flex; align-items: center; justify-content: center;
  border: 1px solid var(--line, #2a2a31);
  border-radius: 8px;
  color: var(--orange, #f7931a);
  text-decoration: none;
}

.is-preview-box {
  width: 100%;
  aspect-ratio: 1;
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 14px;
  overflow: hidden;
  margin-bottom: 16px;
  position: relative;
}
.is-preview-iframe {
  width: 100%; height: 100%;
  border: none;
  background: #fff;
}
.is-preview-fallback {
  position: absolute; inset: 0;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  color: var(--sub, #707A8A);
  font-size: 13px;
}
.is-preview-emoji { font-size: 56px; margin-bottom: 10px; }
.is-preview-link {
  margin-top: 10px;
  color: var(--brand, #f7931a);
  text-decoration: none;
  font-size: 12px;
  padding: 4px 10px;
  border: 1px solid var(--border, rgba(255,255,255,0.14));
  border-radius: 6px;
}
.is-preview-link:hover { background: rgba(247,147,26,0.08); }

/*  Skeleton loading 容器 */
.is-loading-sk {
  display: flex; flex-direction: column; gap: 12px;
  padding: 12px 14px;
}
.is-sk-card {
  background: var(--card, #fff);
  border-radius: 14px;
  padding: 16px 14px;
  border: 1px solid var(--line, #e6e8ee);
  display: flex; flex-direction: column; gap: 12px;
}
.is-sk-row { display: flex; justify-content: space-between; align-items: center; }

.is-error {
  display: flex; flex-direction: column; align-items: center;
  padding: 40px 16px;
  color: #F45B73;
  font-size: 13px;
  text-align: center;
}
.is-error-icon { font-size: 32px; margin-bottom: 8px; }
.is-retry-btn {
  margin-top: 16px;
  padding: 8px 20px;
  background: var(--orange);
  color: #fff;
  border: none;
  border-radius: 999px;
  font-size: 13px;
  cursor: pointer;
}

.is-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 12px;
}
.is-card-header {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 12px;
  color: var(--sub, #707A8A);
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--line);
}
.is-card-title { font-weight: 600; }

.sat-card {
  border-color: var(--rarity-color);
  background: linear-gradient(180deg, color-mix(in oklch, var(--rarity-color) 8%, var(--card)), var(--card));
}

.is-rarity-badge {
  font-size: 11px;
  padding: 3px 10px;
  border-radius: 999px;
  color: #fff;
  font-weight: 700;
  letter-spacing: 1px;
}

.is-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 6px 0;
  font-size: 13px;
}
.is-label { color: var(--sub, #707A8A); }
.is-value { font-weight: 500; }
.mono { font-family: 'SF Mono', 'Fira Code', monospace; }
.is-tag {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--sub);
  margin-left: 6px;
  letter-spacing: 0.5px;
}
.is-tag.cursed {
  background: rgba(244, 91, 115, 0.15);
  color: #F45B73;
}

/* Children 展开网格 */
.is-children { display: block; }
.is-children-toggle {
  background: none; border: 1px solid var(--line);
  color: var(--orange, #f7931a);
  font-size: 11px;
  padding: 3px 10px;
  border-radius: 999px;
  cursor: pointer;
}
.is-children-toggle:hover { background: rgba(247, 147, 26, 0.05); }
.is-children-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--line);
}
.is-child-tile {
  position: relative;
  aspect-ratio: 1 / 1;
  background: var(--bg);
  border-radius: 6px;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.1s;
}
.is-child-tile:hover { transform: scale(1.04); }
.is-child-tile img {
  width: 100%; height: 100%;
  object-fit: cover;
}
.is-child-tile.more {
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  background: rgba(247, 147, 26, 0.08);
  font-size: 14px;
  font-weight: 700;
  color: var(--orange);
}
/* Reinscription 列表 */
.is-reinsc-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 6px;
}
.is-reinsc-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--bg, #0d0d0f);
  border: 1px solid var(--line);
  cursor: pointer;
  transition: all 0.18s ease;
}
.is-reinsc-item:hover {
  border-color: var(--orange);
  background: rgba(247, 147, 26, 0.04);
}
.is-reinsc-item.active {
  border-color: var(--orange);
  background: rgba(247, 147, 26, 0.10);
  cursor: default;
}
.is-reinsc-idx {
  width: 28px;
  flex-shrink: 0;
  font-family: 'SF Mono', monospace;
  color: var(--sub);
  font-size: 11px;
  font-weight: 700;
  text-align: center;
}
.is-reinsc-item img {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  object-fit: cover;
  flex-shrink: 0;
  background: var(--card);
}
.is-reinsc-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.is-reinsc-id {
  font-family: 'SF Mono', monospace;
  font-size: 11px;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.is-reinsc-current {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: var(--orange);
}
.is-reinsc-current.genesis { color: #19c37d; }
.is-reinsc-current.reinsc { color: var(--sub); }

.is-child-tile-tag {
  position: absolute;
  bottom: 0; left: 0; right: 0;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-size: 8px;
  text-align: center;
  padding: 2px;
  font-family: monospace;
}
.is-child-tile.more .is-child-tile-tag {
  position: static;
  background: none;
  color: var(--sub);
  margin-top: 2px;
  font-size: 9px;
}

/* 链上轨迹时间线 */
.is-timeline {
  position: relative;
  padding-left: 4px;
}
.is-tl-node {
  position: relative;
  display: flex;
  gap: 14px;
  padding: 8px 0 8px 0;
  margin-left: 8px;
}
.is-tl-node::before {
  content: '';
  position: absolute;
  left: 5px; top: 16px; bottom: -8px;
  width: 1px;
  background: var(--line);
}
.is-tl-node:last-of-type::before { display: none; }
.is-tl-dot {
  position: relative;
  z-index: 1;
  width: 11px; height: 11px;
  border-radius: 50%;
  margin-top: 8px;
  flex-shrink: 0;
}
.is-tl-node.genesis .is-tl-dot { background: #19c37d; box-shadow: 0 0 0 3px rgba(25, 195, 125, 0.15); }
.is-tl-node.reinscription .is-tl-dot { background: #F7931A; box-shadow: 0 0 0 3px rgba(255, 167, 38, 0.15); }
.is-tl-node.current .is-tl-dot { background: #707A8A; box-shadow: 0 0 0 3px rgba(247, 147, 26, 0.15); }
.is-tl-content {
  flex: 1;
  min-width: 0;
}
.is-tl-title {
  font-size: 12px; font-weight: 700;
  margin-bottom: 4px;
}
.is-tl-meta {
  font-size: 11px;
  display: flex; align-items: center; gap: 4px;
  flex-wrap: wrap;
}
.is-tl-block {
  color: var(--sub);
  font-family: monospace;
}
.is-tl-sub {
  font-size: 10px;
  color: var(--sub);
  margin-top: 2px;
}
.is-tl-hint {
  font-size: 10px;
  color: var(--muted, #5b6068);
  font-style: italic;
  text-align: center;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--line);
}

.is-charms-row {
  display: flex; align-items: flex-start;
  padding: 6px 0;
  font-size: 13px;
  gap: 12px;
}
.is-charms {
  display: flex; flex-wrap: wrap; gap: 4px;
  flex: 1;
  justify-content: flex-end;
}
.is-charm {
  font-size: 10px;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(247, 147, 26, 0.15);
  color: var(--orange);
  font-weight: 600;
}
/* 与 HomePage / InscriptionMarketPage 同一调色板 (全站视觉统一) */
.is-charm.mythic,
.is-charm.legendary { background: rgba(255, 87, 34, 0.15); color: #ff5722; border: 1px solid rgba(255, 87, 34, 0.40); }
.is-charm.epic { background: rgba(156, 39, 176, 0.15); color: #ba68c8; border: 1px solid rgba(156, 39, 176, 0.40); }
.is-charm.rare { background: rgba(247, 147, 26, 0.15); color: #707A8A; border: 1px solid rgba(247, 147, 26, 0.40); }
.is-charm.pizza { background: rgba(255, 152, 0, 0.15); color: #F7931A; border: 1px solid rgba(255, 152, 0, 0.40); }
.is-charm.vintage { background: rgba(192, 57, 43, 0.15); color: #e57373; border: 1px solid rgba(192, 57, 43, 0.40); }
.is-charm.uncommon,
.is-charm.palindrome,
.is-charm.nineball { background: rgba(25, 195, 125, 0.15); color: #19C37D; border: 1px solid rgba(25, 195, 125, 0.40); }
.is-charm.cursed { background: rgba(247, 147, 26, 0.15); color: #9575cd; border: 1px solid rgba(247, 147, 26, 0.40); }
.is-charm.lost,
.is-charm.burned { background: rgba(96, 125, 139, 0.15); color: #90a4ae; border: 1px solid rgba(96, 125, 139, 0.40); }
.is-charm.coin { background: rgba(255, 183, 77, 0.15); color: #F7931A; border: 1px solid rgba(255, 183, 77, 0.40); }
.is-charm.vindicated { background: rgba(0, 188, 212, 0.15); color: #00bcd4; border: 1px solid rgba(0, 188, 212, 0.40); }
.is-charm.reinscription { background: rgba(121, 85, 72, 0.15); color: #a1887f; border: 1px solid rgba(121, 85, 72, 0.40); }
.is-charm.unbound { background: rgba(255, 213, 79, 0.15); color: #ffd54f; border: 1px solid rgba(255, 213, 79, 0.40); }

.is-link {
  color: var(--orange, #f7931a);
  text-decoration: none;
  font-weight: 500;
  cursor: pointer;
}

.is-metadata {
  font-size: 11px;
  font-family: 'SF Mono', monospace;
  background: var(--bg);
  padding: 10px 12px;
  border-radius: 8px;
  margin: 0;
  white-space: pre-wrap;
  word-break: break-all;
  color: var(--orange);
  max-height: 240px;
  overflow-y: auto;
}

.is-actions {
  display: flex; gap: 8px;
  margin-top: 16px;
}
.is-action-btn {
  flex: 1;
  padding: 12px 16px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
}
.is-action-btn:active { background: rgba(255, 255, 255, 0.08); }
.is-action-btn.primary {
  background: var(--orange, #f7931a);
  color: #fff;
  border-color: var(--orange);
  font-weight: 700;
}
.is-action-btn.primary:hover { background: #ffa83d; }
.is-action-btn.nostr {
  background: rgba(25, 195, 125, 0.10);
  border-color: rgba(25, 195, 125, 0.30);
  color: #19C37D;
}
.is-action-btn.nostr:hover {
  background: rgba(25, 195, 125, 0.18);
  border-color: rgba(25, 195, 125, 0.50);
}
.is-action-btn.nostr:disabled { opacity: 0.5; cursor: wait; }

/* === 跨数据生态搜索结果横幅 === */
.is-nostr-result {
  margin: 12px 14px 0;
  padding: 12px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.is-nostr-result.found {
  background: rgba(25, 195, 125, 0.08);
  border: 1px solid rgba(25, 195, 125, 0.30);
}
.is-nostr-result.notfound {
  background: rgba(255, 152, 0, 0.06);
  border: 1px solid rgba(255, 152, 0, 0.30);
}
.is-nostr-result-h {
  font-size: 12px;
  font-weight: 700;
  flex: 1;
}
.is-nostr-result.found .is-nostr-result-h { color: #19C37D; }
.is-nostr-result.notfound .is-nostr-result-h { color: #F7931A; }
.is-nostr-btn {
  padding: 6px 12px;
  border: none;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  white-space: nowrap;
}
.is-nostr-btn.primary {
  background: linear-gradient(135deg, #19C37D, #19C37D);
  color: #fff;
}
.is-nostr-result.notfound .is-nostr-btn.primary {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
}
.is-nostr-btn.primary:hover { filter: brightness(1.1); }

/* === 🪙 BRC-20 协议解析卡 === */
.is-brc20-card {
  margin: 12px 14px 0;
  padding: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.08), rgba(247, 147, 26, 0.02));
  border: 1px solid rgba(247, 147, 26, 0.30);
  border-radius: 10px;
}
.is-brc20-card.op-deploy { border-color: rgba(244, 91, 115, 0.40); background: linear-gradient(135deg, rgba(244, 91, 115, 0.08), rgba(244, 91, 115, 0.02)); }
.is-brc20-card.op-mint   { border-color: rgba(25, 195, 125, 0.40); background: linear-gradient(135deg, rgba(25, 195, 125, 0.08), rgba(25, 195, 125, 0.02)); }
.is-brc20-card.op-transfer { border-color: rgba(247, 147, 26, 0.40); background: linear-gradient(135deg, rgba(247, 147, 26, 0.08), rgba(247, 147, 26, 0.02)); }
.is-brc20-h {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}
.is-brc20-tag {
  font-size: 11px;
  font-weight: 800;
  color: #9c8aff;
}
.is-brc20-card.op-deploy .is-brc20-tag { color: #ff7878; }
.is-brc20-card.op-mint .is-brc20-tag { color: #6bd76b; }
.is-brc20-card.op-transfer .is-brc20-tag { color: #6cb5ff; }
.is-brc20-op {
  font-size: 11px;
  font-weight: 800;
  font-family: 'SF Mono', Menlo, monospace;
  letter-spacing: 0.5px;
  padding: 4px 8px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 6px;
}
.is-brc20-card.op-deploy .is-brc20-op { color: #ff7878; }
.is-brc20-card.op-mint .is-brc20-op { color: #6bd76b; }
.is-brc20-card.op-transfer .is-brc20-op { color: #6cb5ff; }
.is-brc20-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}
.is-brc20-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 12px;
  padding: 4px 0;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.08);
}
.is-brc20-row:last-child { border-bottom: none; }
.is-brc20-k { color: var(--sub, #707A8A); }
.is-brc20-v { color: var(--text, #fff); font-weight: 600; }
.is-brc20-v.big { font-size: 16px; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; }
.is-brc20-v.mono { font-family: 'SF Mono', Menlo, monospace; }
.is-brc20-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.is-brc20-btn {
  padding: 7px 12px;
  border: 1px solid rgba(247, 147, 26, 0.30);
  background: rgba(247, 147, 26, 0.10);
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  color: #9c8aff;
  cursor: pointer;
  font-family: inherit;
  flex: 1;
  white-space: nowrap;
}
.is-brc20-btn:hover { background: rgba(247, 147, 26, 0.20); border-color: #6750f5; }
.is-brc20-btn.primary {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  border-color: #6750f5;
  color: #fff;
}
.is-brc20-btn.primary:hover { filter: brightness(1.1); }
</style>
