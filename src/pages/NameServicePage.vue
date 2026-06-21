<!--
  NameServicePage.vue — Bitcoin 命名服务 (.sats / .bitmap 解析)

  通用 钱包内 Sats Names 入口. 完全前端调用, 走 GeniiData 公开 API.

  能力:
    - 输入 satoshi.sats / satoshi → 解析持有人 + inscription
    - 输入 840000.bitmap / 840000 → 解析持有人 + 区块信息
    - 输入 BTC 地址 → 列出该地址所有 .sats 域名
    - 跳到 ord.io 查看 inscription 详情 / mempool.space 查看地址

  路由: /name-service
-->
<template>
  <div class="ns-page">
    <header class="ns-top">
      <button class="ns-back" @click="goBack">‹</button>
      <h1 class="ns-title">{{ t('sattools.tab.name') }}</h1>
      <span class="ns-tag">SNS</span>
    </header>

    <!-- Hero -->
    <div class="ns-hero">
      <div class="ns-hero-emoji">🏷️</div>
      <div class="ns-hero-text">
        <div class="ns-hero-title">Sats Names + Bitmap</div>
        <div class="ns-hero-sub">.sats 域名 · .bitmap 区块字符 · BTC 链原生命名</div>
      </div>
    </div>

    <!-- 搜索框 -->
    <div class="ns-card">
      <div class="ns-tabs">
        <span :class="{ active: mode === 'sats' }" @click="mode = 'sats'">🏷️ .sats</span>
        <span :class="{ active: mode === 'bitmap' }" @click="mode = 'bitmap'">▦ .bitmap</span>
        <span :class="{ active: mode === 'address' }" @click="mode = 'address'">👁 地址查询</span>
      </div>
      <input
        v-model="query"
        type="text"
        class="ns-input"
        :placeholder="modePlaceholder"
        spellcheck="false"
        @keyup.enter="onSearch"
      />
      <button class="ns-search-btn" :disabled="!query.trim() || loading" @click="onSearch">
        {{ loading ? '查询中...' : '查询' }}
      </button>
      <ErrorBanner
        v-if="errMsg"
        severity="error"
        :message="errMsg"
        closable
        @close="errMsg = ''"
      />
    </div>

    <!-- 结果区 -->
    <div v-if="loading" class="ns-loading">
      <div class="ns-spinner"></div>
      解析中...
    </div>

    <!-- .sats 结果 -->
    <div v-else-if="satsResult" class="ns-result-card sats">
      <div class="ns-result-header">
        <span class="ns-result-emoji">🏷️</span>
        <div class="ns-result-name">{{ satsResult.name }}</div>
      </div>
      <div class="ns-result-row">
        <span>{{ t('inscription.holder_address') }}</span>
        <a :href="addressExplorerUrl(satsResult.owner_address, walletStore.network)" target="_blank" class="ns-link">
          {{ shortAddr(satsResult.owner_address) }} ↗
        </a>
      </div>
      <div v-if="satsResult.inscription_id" class="ns-result-row">
        <span>Inscription</span>
        <a :href="`/inscription/single/${satsResult.inscription_id}`" class="ns-link" @click.prevent="$router.push(`/inscription/single/${satsResult.inscription_id}`)">
          #{{ satsResult.inscription_number ?? '?' }} ›
        </a>
      </div>
      <div v-if="satsResult.sat" class="ns-result-row">
        <span>Sat number</span>
        <span class="ns-mono">{{ satsResult.sat.toLocaleString() }}</span>
      </div>
      <div v-if="satsResult.block_height" class="ns-result-row">
        <span>注册区块</span>
        <span class="ns-mono">#{{ satsResult.block_height.toLocaleString() }}</span>
      </div>
      <div v-if="satsResult.created_at" class="ns-result-row">
        <span>{{ t('inscription.reg_time') }}</span>
        <span>{{ formatTimeAgo(satsResult.created_at) }}</span>
      </div>
    </div>

    <!-- .bitmap 结果 -->
    <div v-else-if="bitmapResult" class="ns-result-card bitmap">
      <div class="ns-result-header">
        <span class="ns-result-emoji">▦</span>
        <div class="ns-result-name">{{ bitmapResult.block_height }}.bitmap</div>
      </div>
      <div class="ns-result-row">
        <span>{{ t('history.block') }}</span>
        <a :href="blockExplorerUrl(bitmapResult.block_height, walletStore.network)" target="_blank" class="ns-link">
          #{{ bitmapResult.block_height.toLocaleString() }} ↗
        </a>
      </div>
      <div class="ns-result-row">
        <span>{{ t('inscription.holder_address') }}</span>
        <a :href="addressExplorerUrl(bitmapResult.owner_address, walletStore.network)" target="_blank" class="ns-link">
          {{ shortAddr(bitmapResult.owner_address) }} ↗
        </a>
      </div>
      <div v-if="bitmapResult.inscription_id" class="ns-result-row">
        <span>Inscription</span>
        <a class="ns-link" @click.prevent="$router.push(`/inscription/single/${bitmapResult.inscription_id}`)">
          #{{ bitmapResult.inscription_number ?? '?' }} ›
        </a>
      </div>
      <div v-if="bitmapResult.district_count" class="ns-result-row">
        <span>区内交易数 (districts)</span>
        <span class="ns-mono">{{ bitmapResult.district_count.toLocaleString() }}</span>
      </div>
      <div v-if="bitmapResult.created_at" class="ns-result-row">
        <span>{{ t('inscription.reg_time') }}</span>
        <span>{{ formatTimeAgo(bitmapResult.created_at) }}</span>
      </div>
    </div>

    <!-- 地址查询结果: 持有的 .sats 域名列表 -->
    <div v-else-if="addressNames !== null" class="ns-card">
      <div class="ns-card-header">
        <span>该地址持有 .sats ({{ addressNames.length }})</span>
      </div>
      <div v-if="addressNames.length === 0" class="ns-empty">
        该地址暂无 .sats 域名
      </div>
      <div v-else class="ns-name-list">
        <div
          v-for="n in addressNames"
          :key="n.inscription_id"
          class="ns-name-item"
          @click="n.inscription_id && $router.push(`/inscription/single/${n.inscription_id}`)"
        >
          <span class="ns-name-text">🏷️ {{ n.name }}</span>
          <span v-if="n.inscription_number" class="ns-name-num">#{{ n.inscription_number }}</span>
        </div>
      </div>
    </div>

    <!-- 未查询时的引导 -->
    <div v-else class="ns-empty-state">
      <div class="ns-tip">
        <strong>{{ modeTitle }}</strong>
        <ul>
          <li v-if="mode === 'sats'">输入域名: <code>satoshi</code> {{ t('common.or') }} <code>satoshi.sats</code></li>
          <li v-if="mode === 'bitmap'">输入区块号: <code>840000</code> {{ t('common.or') }} <code>840000.bitmap</code></li>
          <li v-if="mode === 'address'">输入 BTC 地址: <code>bc1q...</code> / <code>bc1p...</code></li>
        </ul>
      </div>
      <a
        href="https://www.satsnames.org"
        target="_blank"
        class="ns-external"
      >
        前往 satsnames.org 查看完整 SNS ↗
      </a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { addressExplorerUrl, blockExplorerUrl } from '../utils/explorerUrl'
import ErrorBanner from '@/components/ErrorBanner.vue'
import {

  lookupSatsName,
  lookupBitmap,
  getAddressSatsNames,
  detectQueryType,
  formatTimeAgo,
  type SatsName,
  type BitmapInfo,
} from '../services/satsNamesApi'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()
const walletStore = useWalletStore()

type Mode = 'sats' | 'bitmap' | 'address'
const mode = ref<Mode>('sats')
const query = ref('')
const loading = ref(false)
const errMsg = ref('')

const satsResult = ref<SatsName | null>(null)
const bitmapResult = ref<BitmapInfo | null>(null)
const addressNames = ref<SatsName[] | null>(null)

const modeTitle = computed(() => {
  switch (mode.value) {
    case 'sats':    return '🏷️ Sats Names 查询'
    case 'bitmap':  return '▦ Bitmap 查询'
    case 'address': return '👁 地址持有的 .sats'
  }
  return ''
})

const modePlaceholder = computed(() => {
  switch (mode.value) {
    case 'sats':    return '输入 .sats 名字 (例: satoshi)'
    case 'bitmap':  return '输入区块号 (例: 840000)'
    case 'address': return '输入 BTC 地址 (例: bc1p...)'
  }
  return ''
})

async function onSearch() {
  const q = query.value.trim()
  if (!q) return
  loading.value = true
  errMsg.value = ''
  satsResult.value = null
  bitmapResult.value = null
  addressNames.value = null

  // 自动检测
  let actualMode = mode.value
  if (mode.value === 'sats' || mode.value === 'bitmap') {
    const detected = detectQueryType(q)
    if (detected !== 'unknown') actualMode = detected as Mode
  }

  try {
    if (actualMode === 'sats') {
      const r = await lookupSatsName(q)
      if (r) satsResult.value = r
      else errMsg.value = `未找到 .sats: ${q}`
    } else if (actualMode === 'bitmap') {
      const r = await lookupBitmap(q)
      if (r) bitmapResult.value = r
      else errMsg.value = `区块 ${q} 暂未注册 .bitmap`
    } else if (actualMode === 'address') {
      addressNames.value = await getAddressSatsNames(q)
    }
  } catch (e: any) {
    errMsg.value = e.message ?? String(e)
  } finally {
    loading.value = false
  }
}

function shortAddr(a: string): string {
  if (!a) return ''
  return a.length <= 14 ? a : a.slice(0, 8) + '…' + a.slice(-6)
}

function goBack() {
  safeBack(router, 'name-service')
}
</script>

<style scoped>
.ns-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.ns-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.ns-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.ns-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.ns-tag {
  font-size: 10px; font-weight: 700;
  background: rgba(247, 147, 26, 0.15);
  color: #c084fc;
  padding: 4px 10px;
  border-radius: 999px;
  letter-spacing: 1px;
}

.ns-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(247, 147, 26, 0.04));
  border: 1px solid rgba(247, 147, 26, 0.25);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.ns-hero-emoji { font-size: 36px; }
.ns-hero-title { font-size: 14px; font-weight: 700; color: #c084fc; }
.ns-hero-sub { font-size: 11px; color: var(--sub); margin-top: 4px; }

.ns-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.ns-card-header {
  font-size: 12px; font-weight: 600;
  color: var(--sub);
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--line);
}
.ns-tabs {
  display: flex; gap: 4px;
  margin-bottom: 12px;
  background: var(--bg);
  border-radius: 8px;
  padding: 3px;
}
.ns-tabs span {
  flex: 1;
  text-align: center;
  font-size: 11px; font-weight: 600;
  color: var(--sub);
  padding: 6px 4px;
  border-radius: 6px;
  cursor: pointer;
}
.ns-tabs span.active {
  background: var(--card);
  color: var(--text);
  box-shadow: 0 1px 3px rgba(0,0,0,0.3);
}

.ns-input {
  width: 100%;
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 13px;
  outline: none;
  margin-bottom: 8px;
  font-family: 'SF Mono', monospace;
  box-sizing: border-box;
}
.ns-input:focus { border-color: var(--orange); }
.ns-search-btn {
  width: 100%;
  padding: 10px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 13px; font-weight: 700;
  cursor: pointer;
}
.ns-search-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.ns-error {
  font-size: 11px;
  color: #F45B73;
  padding: 8px 0;
  text-align: center;
}

.ns-loading {
  display: flex; flex-direction: column; align-items: center;
  padding: 60px 0;
  color: var(--sub);
  font-size: 12px;
}
.ns-spinner {
  width: 28px; height: 28px;
  border: 3px solid var(--line);
  border-top-color: #a855f7;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 8px;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* 结果卡 */
.ns-result-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 14px 16px;
}
.ns-result-card.sats { border-left: 3px solid #c084fc; }
.ns-result-card.bitmap { border-left: 3px solid #19c37d; }
.ns-result-header {
  display: flex; align-items: center; gap: 10px;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px dashed var(--line);
}
.ns-result-emoji { font-size: 28px; }
.ns-result-name {
  font-size: 18px; font-weight: 700;
  font-family: 'SF Mono', monospace;
}
.ns-result-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 6px 0;
  font-size: 12px;
}
.ns-result-row > span:first-child { color: var(--sub); }
.ns-mono { font-family: monospace; font-weight: 600; }
.ns-link {
  color: #c084fc;
  text-decoration: none;
  cursor: pointer;
  font-family: monospace;
  font-weight: 600;
}
.ns-link:hover { text-decoration: underline; }

/* 地址查询: .sats 列表 */
.ns-name-list {
  display: flex; flex-direction: column;
  gap: 6px;
}
.ns-name-item {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 12px;
  background: var(--bg);
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.1s;
}
.ns-name-item:hover { background: rgba(247, 147, 26, 0.05); }
.ns-name-text { font-size: 13px; font-weight: 700; }
.ns-name-num {
  font-size: 11px; color: var(--sub);
  font-family: monospace;
}

.ns-empty {
  padding: 30px 0;
  text-align: center;
  color: var(--sub);
  font-size: 12px;
}

/* 引导 */
.ns-empty-state {
  background: var(--card);
  border: 1px dashed var(--line);
  border-radius: 12px;
  padding: 20px;
}
.ns-tip strong {
  font-size: 13px;
  color: var(--text);
  display: block;
  margin-bottom: 8px;
}
.ns-tip ul {
  margin: 0; padding-left: 20px;
  font-size: 12px;
  color: var(--sub);
  line-height: 1.8;
}
.ns-tip code {
  font-family: 'SF Mono', monospace;
  background: var(--bg);
  color: #c084fc;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
}
.ns-external {
  display: block;
  margin-top: 14px;
  padding: 10px;
  text-align: center;
  font-size: 12px;
  color: #c084fc;
  border: 1px dashed var(--line);
  border-radius: 8px;
  text-decoration: none;
}
.ns-external:hover { background: rgba(247, 147, 26, 0.05); }
</style>
