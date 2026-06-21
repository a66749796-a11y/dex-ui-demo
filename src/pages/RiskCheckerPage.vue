<!--
  RiskCheckerPage.vue — 铭文 / BRC-20 安全扫描器

  通用 钱包"安全卫士"功能. 完全前端检测, 走 utils/assetSafety + GeniiData 兜底.

  能力:
    - 输入 BRC-20 ticker → 多维度评分 (4 字符合规 / 视觉假冒 / 白名单 / 长度异常)
    - 输入 inscription ID → 检查 reinscription / output dust / fee 比例
    - 综合评分 (A 安全 / B 一般 / C 风险 / D 高危)
    - 用户教育: 解释每项扣分原因

  路由: /risk-checker
-->
<template>
  <div class="rc-page">
    <header class="rc-top">
      <button class="rc-back" @click="goBack">‹</button>
      <h1 class="rc-title">{{ t('riskChecker.page_title') }}</h1>
      <span class="rc-tag">BETA</span>
    </header>

    <!-- Hero -->
    <div class="rc-hero">
      <div class="rc-hero-emoji">🛡️</div>
      <div class="rc-hero-text">
        <div class="rc-hero-title">{{ t('riskChecker.hero_title') }}</div>
        <div class="rc-hero-sub">{{ t('riskChecker.hero_sub') }}</div>
      </div>
    </div>

    <!-- 输入区 -->
    <div class="rc-card">
      <div class="rc-tabs">
        <span :class="{ active: mode === 'ticker' }" @click="mode = 'ticker'">🔤 BRC-20 Ticker</span>
        <span :class="{ active: mode === 'inscription' }" @click="mode = 'inscription'">📜 Inscription</span>
      </div>
      <input
        v-model="query"
        type="text"
        class="rc-input"
        :placeholder="mode === 'ticker' ? t('riskChecker.placeholder_ticker') : t('riskChecker.placeholder_inscription')"
        spellcheck="false"
        @keyup.enter="onScan"
      />
      <button class="rc-scan-btn" :disabled="!query.trim() || loading" @click="onScan">
        {{ loading ? t('riskChecker.btn_scanning') : t('riskChecker.btn_scan') }}
      </button>
    </div>

    <!-- 扫描中 -->
    <div v-if="loading" class="rc-loading">
      <div class="rc-spinner"></div>
      <div>{{ t('riskChecker.loading_text') }}</div>
    </div>

    <!-- 扫描结果 -->
    <div v-else-if="result" class="rc-result">
      <!-- 综合评分卡 -->
      <div class="rc-grade-card" :class="`grade-${result.grade.toLowerCase()}`">
        <div class="rc-grade-letter">{{ result.grade }}</div>
        <div class="rc-grade-info">
          <div class="rc-grade-text">{{ gradeText(result.grade) }}</div>
          <div class="rc-grade-summary">{{ result.summary }}</div>
        </div>
        <div class="rc-grade-emoji">{{ gradeEmoji(result.grade) }}</div>
      </div>

      <!-- 检查项明细 -->
      <div class="rc-checks">
        <div class="rc-checks-header">{{ t('riskChecker.checks_header', { n: result.checks.length }) }}</div>
        <div
          v-for="(c, i) in result.checks"
          :key="i"
          class="rc-check"
          :class="`check-${c.status}`"
        >
          <span class="rc-check-icon">{{ checkIcon(c.status) }}</span>
          <div class="rc-check-body">
            <div class="rc-check-name">{{ c.name }}</div>
            <div class="rc-check-desc">{{ c.description }}</div>
          </div>
        </div>
      </div>

      <!-- 教育提示 (用 ErrorBanner severity=warn) -->
      <ErrorBanner
        v-if="result.grade === 'C' || result.grade === 'D'"
        severity="warn"
        :title="t('riskChecker.advice_title')"
      >
        <ul class="rc-warning-list">
          <li>{{ t('riskChecker.advice_1') }}</li>
          <li>{{ t('riskChecker.advice_2') }}</li>
          <li>{{ t('riskChecker.advice_3') }}</li>
          <li>{{ t('riskChecker.advice_4') }}</li>
        </ul>
      </ErrorBanner>
    </div>

    <!-- 引导 -->
    <div v-else class="rc-empty">
      <div class="rc-tips">
        <strong>{{ t('riskChecker.tips_strong') }}</strong>
        <ul>
          <li><b>{{ t('riskChecker.tips_label_visual') }}</b>: {{ t('riskChecker.tips_visual_desc') }}</li>
          <li><b>{{ t('riskChecker.tips_label_whitelist') }}</b>: {{ t('riskChecker.tips_whitelist_desc') }}</li>
          <li><b>{{ t('riskChecker.tips_label_length') }}</b>: {{ t('riskChecker.tips_length_desc') }}</li>
          <li><b>{{ t('riskChecker.tips_label_similarity') }}</b>: {{ t('riskChecker.tips_similarity_desc') }}</li>
          <li><b>{{ t('riskChecker.tips_label_dust') }}</b>: {{ t('riskChecker.tips_dust_desc') }}</li>
        </ul>
      </div>
      <div class="rc-quick">
        <div class="rc-quick-title">{{ t('riskChecker.quick_title') }}</div>
        <div class="rc-quick-btns">
          <button v-for="s in quickSamples" :key="s.ticker" @click="quickScan(s)">
            {{ s.label }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { detectFakeTicker, DUST_THRESHOLD_SATS } from '../utils/assetSafety'
import { getInscription } from '../services/ordApi'
import ErrorBanner from '@/components/ErrorBanner.vue'
import { useT } from '@/i18n'

const { t } = useT()

const router = useRouter()

type Mode = 'ticker' | 'inscription'
type CheckStatus = 'pass' | 'warn' | 'fail'
type Grade = 'A' | 'B' | 'C' | 'D'

interface Check {
  name: string
  description: string
  status: CheckStatus
  weight: number  // 用于 grade 计算
}

interface ScanResult {
  query: string
  mode: Mode
  grade: Grade
  summary: string
  checks: Check[]
}

const mode = ref<Mode>('ticker')
const query = ref('')
const loading = ref(false)
const result = ref<ScanResult | null>(null)

// quickSamples: label 走 i18n (随切语言反应)
const quickSamples = computed(() => [
  { ticker: 'ORDI',  label: t('riskChecker.sample_ordi_label'),     mode: 'ticker' as Mode },
  { ticker: 'ОRDI',  label: t('riskChecker.sample_cyrillic_label'), mode: 'ticker' as Mode },
  { ticker: 'NODES', label: t('riskChecker.sample_nodes_label'),    mode: 'ticker' as Mode },
  { ticker: 'XYZAB', label: t('riskChecker.sample_xyzab_label'),    mode: 'ticker' as Mode },
])

function quickScan(s: { ticker: string; mode: Mode }) {
  query.value = s.ticker
  mode.value = s.mode
  onScan()
}

async function onScan() {
  const q = query.value.trim()
  if (!q) return
  loading.value = true
  result.value = null
  try {
    if (mode.value === 'ticker') {
      result.value = scanTicker(q)
    } else {
      result.value = await scanInscription(q)
    }
  } finally {
    loading.value = false
  }
}

function scanTicker(ticker: string): ScanResult {
  const checks: Check[] = []

  // Check 1: 长度合规 (BRC-20 标准 4 字符 / 5 字符 = 扩展协议)
  if (ticker.length === 4) {
    checks.push({
      name: t('riskChecker.brc20_4byte_name'),
      description: t('riskChecker.brc20_4byte_desc'),
      status: 'pass',
      weight: 1,
    })
  } else if (ticker.length === 5) {
    checks.push({
      name: t('riskChecker.brc20_5byte_name'),
      description: t('riskChecker.brc20_5byte_desc'),
      status: 'warn',
      weight: 1,
    })
  } else if (ticker.length === 6) {
    checks.push({
      name: t('riskChecker.brc20_6byte_name'),
      description: t('riskChecker.brc20_6byte_desc'),
      status: 'warn',
      weight: 2,
    })
  } else if (ticker.length < 4) {
    checks.push({
      name: t('riskChecker.brc20_short_name'),
      description: t('riskChecker.brc20_short_desc', { n: ticker.length }),
      status: 'fail',
      weight: 3,
    })
  } else {
    checks.push({
      name: t('riskChecker.brc20_long_name'),
      description: t('riskChecker.brc20_long_desc', { n: ticker.length }),
      status: 'fail',
      weight: 3,
    })
  }

  // Check 2: 视觉假冒检测
  const fakeResult = detectFakeTicker(ticker)
  if (fakeResult === 'authentic') {
    checks.push({
      name: t('riskChecker.whitelist_match_name'),
      description: t('riskChecker.whitelist_match_desc'),
      status: 'pass',
      weight: 3,
    })
  } else if (fakeResult === 'suspicious-impersonation') {
    checks.push({
      name: t('riskChecker.fake_visual_name'),
      description: t('riskChecker.fake_visual_desc'),
      status: 'fail',
      weight: 4,
    })
  } else {
    checks.push({
      name: t('riskChecker.not_in_whitelist_name'),
      description: t('riskChecker.not_in_whitelist_desc'),
      status: 'warn',
      weight: 2,
    })
  }

  // Check 3: ASCII 合规
  const isAscii = /^[A-Za-z0-9]+$/.test(ticker)
  if (isAscii) {
    checks.push({
      name: t('riskChecker.ascii_name'),
      description: t('riskChecker.ascii_desc'),
      status: 'pass',
      weight: 1,
    })
  } else {
    checks.push({
      name: t('riskChecker.non_ascii_name'),
      description: t('riskChecker.non_ascii_desc'),
      status: 'fail',
      weight: 4,
    })
  }

  // Check 4: 大小写检测 (BRC-20 不区分大小写)
  if (ticker !== ticker.toUpperCase() && ticker !== ticker.toLowerCase()) {
    checks.push({
      name: t('riskChecker.mixed_case_name'),
      description: t('riskChecker.mixed_case_desc'),
      status: 'pass',
      weight: 0,
    })
  }

  return computeGrade(ticker, 'ticker', checks)
}

async function scanInscription(insId: string): Promise<ScanResult> {
  const checks: Check[] = []
  let detail: any = null
  try {
    detail = await getInscription(insId)
  } catch (e: any) {
    return {
      query: insId,
      mode: 'inscription',
      grade: 'D',
      summary: t('riskChecker.fetch_failed_summary'),
      checks: [{
        name: t('riskChecker.fetch_failed_name'),
        description: e.message ?? t('riskChecker.unknown_error'),
        status: 'fail',
        weight: 4,
      }],
    }
  }

  // Check 1: output value (dust attack 协议级)
  if (detail.output_value !== undefined) {
    if (detail.output_value < DUST_THRESHOLD_SATS) {
      checks.push({
        name: t('riskChecker.dust_protocol_name'),
        description: t('riskChecker.dust_protocol_desc', { n: detail.output_value }),
        status: 'fail',
        weight: 4,
      })
    } else {
      checks.push({
        name: t('riskChecker.output_ok_name'),
        description: t('riskChecker.output_ok_desc', { n: detail.output_value }),
        status: 'pass',
        weight: 1,
      })
    }
  }

  // Check 2: reinscription 标记
  if (detail.reinscription) {
    checks.push({
      name: t('riskChecker.reinscription_name'),
      description: t('riskChecker.reinscription_desc'),
      status: 'warn',
      weight: 2,
    })
  } else {
    checks.push({
      name: t('riskChecker.first_inscription_name'),
      description: t('riskChecker.first_inscription_desc'),
      status: 'pass',
      weight: 1,
    })
  }

  // Check 3: charms (cursed 等)
  if (detail.charms && detail.charms.length) {
    if (detail.charms.includes('cursed')) {
      checks.push({
        name: t('riskChecker.cursed_name'),
        description: t('riskChecker.cursed_desc'),
        status: 'warn',
        weight: 2,
      })
    } else {
      checks.push({
        name: t('riskChecker.charms_name', { list: detail.charms.join(', ') }),
        description: t('riskChecker.charms_desc'),
        status: 'pass',
        weight: 0,
      })
    }
  }

  // Check 4: 内容大小
  if (detail.content_length) {
    if (detail.content_length > 350_000) {
      checks.push({
        name: t('riskChecker.content_too_large_name'),
        description: t('riskChecker.content_too_large_desc', { n: (detail.content_length / 1024).toFixed(1) }),
        status: 'warn',
        weight: 2,
      })
    } else {
      checks.push({
        name: t('riskChecker.content_ok_name'),
        description: `${(detail.content_length / 1024).toFixed(1)} KB`,
        status: 'pass',
        weight: 0,
      })
    }
  }

  // Check 5: parent / delegate
  if (detail.delegate) {
    checks.push({
      name: t('riskChecker.delegate_name'),
      description: t('riskChecker.delegate_desc'),
      status: 'warn',
      weight: 1,
    })
  }

  return computeGrade(insId, 'inscription', checks)
}

function computeGrade(query: string, mode: Mode, checks: Check[]): ScanResult {
  // 加权评分: pass=+w, warn=-w, fail=-2w
  let score = 0
  let totalWeight = 0
  for (const c of checks) {
    totalWeight += c.weight
    if (c.status === 'pass') score += c.weight
    else if (c.status === 'warn') score -= c.weight
    else if (c.status === 'fail') score -= c.weight * 2
  }

  let grade: Grade = 'A'
  let summary = ''
  if (totalWeight === 0) {
    grade = 'B'
    summary = t('riskChecker.summary_no_dim')
  } else {
    const ratio = score / totalWeight
    if (ratio >= 0.8) {
      grade = 'A'
      summary = t('riskChecker.summary_a')
    } else if (ratio >= 0.3) {
      grade = 'B'
      summary = t('riskChecker.summary_b')
    } else if (ratio >= -0.3) {
      grade = 'C'
      summary = t('riskChecker.summary_c')
    } else {
      grade = 'D'
      summary = t('riskChecker.summary_d')
    }
  }

  return { query, mode, grade, summary, checks }
}

function gradeText(g: Grade): string {
  return {
    A: t('riskChecker.grade_a'),
    B: t('riskChecker.grade_b'),
    C: t('riskChecker.grade_c'),
    D: t('riskChecker.grade_d'),
  }[g]
}

function gradeEmoji(g: Grade): string {
  return { A: '✅', B: '🟡', C: '🟠', D: '🔴' }[g]
}

function checkIcon(s: CheckStatus): string {
  return { pass: '✅', warn: '⚠️', fail: '❌' }[s]
}

function goBack() {
  safeBack(router, 'risk-checker')
}
</script>

<style scoped>
.rc-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 80px;
}
.rc-top {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 0 12px;
}
.rc-back {
  background: none; border: none; font-size: 28px;
  color: var(--text); width: 32px; height: 32px; cursor: pointer;
}
.rc-title { flex: 1; font-size: 17px; font-weight: 700; margin: 0; }
.rc-tag {
  font-size: 10px; font-weight: 700;
  background: rgba(244, 91, 115, 0.15);
  color: #F45B73;
  padding: 4px 10px;
  border-radius: 999px;
  letter-spacing: 1px;
}

.rc-hero {
  display: flex; align-items: center; gap: 14px;
  background: linear-gradient(135deg, rgba(244, 91, 115, 0.10), rgba(28, 28, 33, 0.5));
  border: 1px solid rgba(244, 91, 115, 0.2);
  border-radius: 14px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.rc-hero-emoji { font-size: 36px; }
.rc-hero-title { font-size: 14px; font-weight: 700; }
.rc-hero-sub { font-size: 11px; color: var(--sub); margin-top: 4px; }

.rc-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 14px;
}
.rc-tabs {
  display: flex; gap: 4px;
  margin-bottom: 12px;
  background: var(--bg);
  border-radius: 8px;
  padding: 3px;
}
.rc-tabs span {
  flex: 1;
  text-align: center;
  font-size: 11px; font-weight: 600;
  color: var(--sub);
  padding: 6px 4px;
  border-radius: 6px;
  cursor: pointer;
}
.rc-tabs span.active {
  background: var(--card);
  color: var(--text);
  box-shadow: 0 1px 3px rgba(0,0,0,0.3);
}
.rc-input {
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
.rc-input:focus { border-color: #F45B73; }
.rc-scan-btn {
  width: 100%;
  padding: 10px;
  background: linear-gradient(135deg, #F45B73 0%, #F45B73 100%);
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 13px; font-weight: 700;
  cursor: pointer;
}
.rc-scan-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.rc-loading {
  display: flex; flex-direction: column; align-items: center;
  padding: 60px 0;
  color: var(--sub); font-size: 12px;
}
.rc-spinner {
  width: 28px; height: 28px;
  border: 3px solid var(--line);
  border-top-color: #F45B73;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 8px;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* 评分卡 */
.rc-grade-card {
  display: flex; align-items: center;
  gap: 12px;
  padding: 18px 20px;
  border-radius: 14px;
  margin-bottom: 12px;
  border: 2px solid;
}
.rc-grade-card.grade-a { border-color: #19c37d; background: rgba(25, 195, 125, 0.08); }
.rc-grade-card.grade-b { border-color: #F7931A; background: rgba(247, 147, 26, 0.08); }
.rc-grade-card.grade-c { border-color: #F7931A; background: rgba(255, 152, 0, 0.08); }
.rc-grade-card.grade-d { border-color: #F45B73; background: rgba(244, 91, 115, 0.08); }
.rc-grade-letter {
  font-size: 50px; font-weight: 900;
  font-family: 'SF Mono', monospace;
  line-height: 1;
}
.grade-a .rc-grade-letter { color: #19c37d; }
.grade-b .rc-grade-letter { color: #F7931A; }
.grade-c .rc-grade-letter { color: #F7931A; }
.grade-d .rc-grade-letter { color: #F45B73; }
.rc-grade-info {
  flex: 1;
  min-width: 0;
}
.rc-grade-text { font-size: 15px; font-weight: 700; }
.rc-grade-summary { font-size: 11px; color: var(--sub); margin-top: 4px; }
.rc-grade-emoji { font-size: 36px; }

/* 检查项 */
.rc-checks {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px 14px;
  margin-bottom: 12px;
}
.rc-checks-header {
  font-size: 11px; font-weight: 600;
  color: var(--sub);
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--line);
}
.rc-check {
  display: flex; gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}
.rc-check:last-child { border-bottom: none; }
.rc-check-icon { font-size: 16px; flex-shrink: 0; }
.rc-check-body { flex: 1; min-width: 0; }
.rc-check-name {
  font-size: 12px; font-weight: 700;
}
.rc-check.check-fail .rc-check-name { color: #F45B73; }
.rc-check.check-warn .rc-check-name { color: #F7931A; }
.rc-check.check-pass .rc-check-name { color: #19c37d; }
.rc-check-desc {
  font-size: 11px; color: var(--sub);
  margin-top: 2px;
  line-height: 1.5;
}

.rc-warning {
  background: rgba(244, 91, 115, 0.08);
  border: 1px dashed rgba(244, 91, 115, 0.3);
  border-radius: 12px;
  padding: 12px 16px;
  margin-bottom: 12px;
}
.rc-warning-title {
  font-size: 12px; font-weight: 700;
  color: #F45B73;
  margin-bottom: 8px;
}
.rc-warning-list {
  margin: 0; padding-left: 18px;
  font-size: 11px;
  color: var(--sub);
  line-height: 1.7;
}

/* 引导 */
.rc-empty {
  background: var(--card);
  border: 1px dashed var(--line);
  border-radius: 12px;
  padding: 18px 20px;
}
.rc-tips strong {
  font-size: 13px;
  display: block;
  margin-bottom: 8px;
}
.rc-tips ul {
  margin: 0 0 16px; padding-left: 18px;
  font-size: 11px;
  color: var(--sub);
  line-height: 1.7;
}
.rc-tips b { color: var(--text); font-weight: 700; }

.rc-quick {
  padding-top: 12px;
  border-top: 1px dashed var(--line);
}
.rc-quick-title {
  font-size: 11px; font-weight: 600;
  color: var(--sub);
  margin-bottom: 8px;
}
.rc-quick-btns {
  display: flex; flex-wrap: wrap;
  gap: 6px;
}
.rc-quick-btns button {
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 11px;
  font-family: 'SF Mono', monospace;
  cursor: pointer;
}
.rc-quick-btns button:hover {
  border-color: #F45B73;
  color: #F45B73;
}
</style>
