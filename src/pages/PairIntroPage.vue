<template>
  <div class="pair-intro-page">
    <!-- 顶部标题栏 -->
    <div class="top-bar">
      <div class="back-button" 
           @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </div>
      <div class="title" 
           @click="onTitleClick">
        {{ t('pairIntro.page_title') }}
      </div>
      <div class="icon-buttons">
        <span class="icon-btn" 
              @click="onShareClick">↗</span>
      </div>
    </div>

    <!-- 介绍卡片 -->
    <div class="intro-card" 
         @click="onIntroClick">
      <div class="intro-label">{{ t('pairIntro.intro_label') }}</div>
      <div class="intro-title">{{ t('pairIntro.intro_title') }}</div>
      <div class="intro-subtitle">{{ t('pairIntro.intro_subtitle') }}</div>
    </div>

    <!-- 示例交易对卡片 -->
    <div class="pair-card">
      <div class="card-title" 
           @click="onPairTitleClick">{{ t('pairIntro.example_pair') }}</div>
      <div class="pair-grid">
        <div class="pair-metric" 
             v-for="metric in pairMetrics" 
             :key="metric.label"
             @click="onPairMetricClick(metric)">
          <div class="metric-label">{{ metric.label }}</div>
          <div class="metric-value" :class="metric.class">{{ metric.value }}</div>
        </div>
      </div>
      <div class="pair-info">
        <div class="info-icon" 
             @click="togglePairInfo">i</div>
        <div class="info-text" v-if="showPairInfo">
          {{ t('pairIntro.pair_info_text') }}
        </div>
      </div>
    </div>

    <!-- 说明卡片 -->
    <div class="explanation-card" 
         @click="onExplanationClick">
      <div class="card-title" 
           @click="onExplanationTitleClick">{{ t('common.description') }}</div>
      <div class="explanation-content">
        {{ t('pairIntro.explanation_text') }}
      </div>
      <div class="explanation-toggle" 
           @click="toggleExplanationDetails">
        <span class="toggle-icon">{{ showExplanationDetails ? '▲' : '▼' }}</span>
        <span class="toggle-text">{{ t('pairIntro.toggle_detail') }}</span>
      </div>
      <div class="explanation-details" v-if="showExplanationDetails">
        <div class="detail-item" 
             v-for="detail in explanationDetails" 
             :key="detail.title"
             @click="onDetailItemClick(detail)">
          <div class="detail-icon" v-html="detail.icon"></div>
          <div class="detail-content">
            <div class="detail-title">{{ detail.title }}</div>
            <div class="detail-text">{{ detail.text }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 交易对详情 -->
    <div class="pair-details" v-if="showPairDetails">
      <div class="details-title" 
           @click="togglePairDetails">
        {{ t('pairIntro.details_title') }} <span class="toggle-icon">{{ showDetailsList ? '▲' : '▼' }}</span>
      </div>
      <div class="details-list" v-if="showDetailsList">
        <div class="detail-item" 
             v-for="detail in pairDetails" 
             :key="detail.label"
             @click="onPairDetailClick(detail)">
          <div class="detail-label">{{ detail.label }}</div>
          <div class="detail-value">{{ detail.value }}</div>
          <div class="detail-action" v-if="detail.action" @click.stop="onDetailActionClick(detail)">{{ t('me.action.view') }}</div>
        </div>
      </div>
    </div>

    <!-- 相关资产 -->
    <div class="related-assets" v-if="showRelatedAssets">
      <div class="assets-title" @click="toggleRelatedAssets">{{ t('pairIntro.related_assets_title') }}</div>
      <div class="assets-grid">
        <div class="asset-item" 
             v-for="asset in relatedAssets" 
             :key="asset.symbol"
             @click="onAssetItemClick(asset)">
          <div class="asset-icon" v-html="asset.icon"></div>
          <div class="asset-info">
            <div class="asset-symbol">{{ asset.symbol }}</div>
            <div class="asset-name">{{ asset.name }}</div>
          </div>
          <div class="asset-price">{{ asset.price }}</div>
          <div class="asset-change" :class="{ 'positive': asset.change > 0, 'negative': asset.change < 0 }">
            {{ asset.change > 0 ? '+' : '' }}{{ asset.change }}%
          </div>
        </div>
      </div>
    </div>

    <!-- 交易建议 -->
    <div class="trading-tips" v-if="showTradingTips">
      <div class="tips-title" @click="toggleTradingTips">{{ t('pairIntro.trading_tips_title') }}</div>
      <div class="tips-content">
        <div class="tip-item" 
             v-for="tip in tradingTips" 
             :key="tip.id"
             @click="onTipItemClick(tip)">
          <div class="tip-icon" v-html="tip.icon"></div>
          <div class="tip-text">{{ tip.text }}</div>
          <div class="tip-action" @click.stop="onTipActionClick(tip)">{{ tip.action }}</div>
        </div>
      </div>
    </div>

    <!-- 常见问题 -->
    <div class="faq-section" v-if="showFAQ">
      <div class="faq-title" @click="toggleFAQ">{{ t('common.faq') }}</div>
      <div class="faq-list">
        <div class="faq-item" 
             v-for="faq in faqList" 
             :key="faq.id"
             @click="toggleFAQAnswer(faq)">
          <div class="faq-question">
            <span class="faq-icon">{{ faq.isOpen ? '▼' : '▶' }}</span>
            <span class="faq-text">{{ faq.question }}</span>
          </div>
          <div class="faq-answer" v-if="faq.isOpen">{{ faq.answer }}</div>
        </div>
      </div>
    </div>

    <!-- 底部操作栏 -->
    <div class="bottom-actions">
      <button class="back-btn" @click="goToTradePage">{{ t('pairIntro.btn_back_trade') }}</button>
      <button class="confirm-btn" @click="confirmUnderstanding">{{ t('common.got_it') }}</button>
    </div>

    <!-- 分享模态框 -->
    <div class="share-modal" v-if="showShareModal" @click="closeShareModal">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <div class="modal-title">{{ t('pairIntro.modal_share_title') }}</div>
          <div class="modal-close" @click="closeShareModal">×</div>
        </div>
        <div class="share-options">
          <div class="share-option" 
               v-for="option in shareOptions" 
               :key="option.id"
               @click="shareViaOption(option)">
            <div class="option-icon" v-html="option.icon"></div>
            <div class="option-label">{{ option.label }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 确认提示 -->
    <div class="confirmation-toast" v-if="showConfirmationToast">
      <div class="toast-content">
        <div class="toast-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#19C37D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>
        <div class="toast-text">{{ t('pairIntro.toast_confirmed') }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const si = (d: string, w = 18) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`

// 响应式状态
const showPairInfo = ref(false)
const showExplanationDetails = ref(false)
const showPairDetails = ref(false)
const showDetailsList = ref(false)
const showRelatedAssets = ref(false)
const showTradingTips = ref(false)
const showFAQ = ref(false)
const showShareModal = ref(false)
const showConfirmationToast = ref(false)

// 数据 (带中文的 label/title/text/action/question/answer 都走 i18n -> computed)
const pairMetrics = computed(() => [
  { label: t('pairIntro.metric_base_asset'),    value: 'DEMO',                                        class: 'primary' },
  { label: t('pairIntro.metric_quote_asset'),   value: 'BTC',                                         class: 'secondary' },
  { label: t('pairIntro.metric_market_cat'),    value: t('pairIntro.metric_market_cat_value'),        class: 'category' },
  { label: t('pairIntro.metric_price_display'), value: t('pairIntro.metric_price_display_value'),     class: 'feature' },
])

const explanationDetails = computed(() => [
  { icon: si('<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>'), title: t('pairIntro.detail_fiat_title'),    text: t('pairIntro.detail_fiat_text') },
  { icon: si('<path d="M12 3v18M5.5 8l13 8M18.5 8l-13 8"/>'),                                                                            title: t('pairIntro.detail_pricing_title'), text: t('pairIntro.detail_pricing_text') },
  { icon: si('<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>'), title: t('pairIntro.detail_market_title'),  text: t('pairIntro.detail_market_text') },
])

const pairDetails = computed(() => [
  { label: t('pairIntro.pd_pair_code'),     value: 'DEMO/BTC',       action: t('pairIntro.pd_action_copy') },
  { label: t('pairIntro.pd_volume_24h'),    value: '1,234.56 DEMO',  action: t('pairIntro.pd_action_view') },
  { label: t('pairIntro.pd_current_price'), value: '0.00012345 BTC', action: t('pairIntro.pd_action_trade') },
  { label: t('pairIntro.pd_change_24h'),    value: '+5.67%',         action: t('pairIntro.pd_action_chart') },
  { label: t('pairIntro.pd_trade_zone'),    value: t('pairIntro.pd_spot'), action: t('pairIntro.pd_action_go_trade') },
])

const relatedAssets = computed(() => [
  { icon: si('<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>'), symbol: 'BTC',  name: 'Bitcoin',                        price: '￥478,900', change: 2.34 },
  { icon: si('<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/>'),                                                                 symbol: 'DEMO', name: t('pairIntro.asset_dex_name'),     price: '￥58.76',   change: 5.67 },
  { icon: si('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>'),             symbol: 'ORDI', name: 'ORDI',                           price: '￥3,456',   change: -1.23 },
  { icon: si('<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>'), symbol: 'RATS', name: 'RATS', price: '￥0.0234', change: 12.45 },
])

const tradingTips = computed(() => [
  { id: 1, icon: si('<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>'),                                                                            text: t('pairIntro.tip1_text'), action: t('pairIntro.tip1_action') },
  { id: 2, icon: si('<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>'),                                                          text: t('pairIntro.tip2_text'), action: t('pairIntro.tip2_action') },
  { id: 3, icon: si('<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>'),                  text: t('pairIntro.tip3_text'), action: t('pairIntro.tip3_action') },
])

// FAQ 开关状态 (与文案解耦: 保留 ref 允许 toggle; 文案走 computed)
const faqOpen = ref<Record<number, boolean>>({ 1: false, 2: false, 3: false, 4: false })
const faqList = computed(() => [
  { id: 1, question: t('pairIntro.faq1_q'), answer: t('pairIntro.faq1_a'), isOpen: !!faqOpen.value[1] },
  { id: 2, question: t('pairIntro.faq2_q'), answer: t('pairIntro.faq2_a'), isOpen: !!faqOpen.value[2] },
  { id: 3, question: t('pairIntro.faq3_q'), answer: t('pairIntro.faq3_a'), isOpen: !!faqOpen.value[3] },
  { id: 4, question: t('pairIntro.faq4_q'), answer: t('pairIntro.faq4_a'), isOpen: !!faqOpen.value[4] },
])

const shareOptions = computed(() => [
  { id: 'wechat',   icon: si('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'), label: t('pairIntro.share_wechat') },
  { id: 'whatsapp', icon: si('<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>'), label: 'WhatsApp' },
  { id: 'twitter',  icon: si('<path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z"/>'), label: 'Twitter' },
  { id: 'copy',     icon: si('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'), label: t('pairIntro.share_copy_link') },
  { id: 'save',     icon: si('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>'), label: t('pairIntro.share_save_image') },
  { id: 'qr',       icon: si('<rect x="2" y="2" width="8" height="8" rx="1"/><rect x="14" y="2" width="8" height="8" rx="1"/><rect x="2" y="14" width="8" height="8" rx="1"/><rect x="14" y="14" width="4" height="4"/><rect x="20" y="20" width="2" height="2"/>'), label: t('pairIntro.share_qr') },
])

// 计算属性
const currentPair = computed(() => {
  return `${pairMetrics.value[0].value}/${pairMetrics.value[1].value}`
})

const pairStatus = computed(() => {
  return t('pairIntro.pair_status_trading')
})

// 方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const goToTradePage = () => {
  router.push('/trade')
}

const onShareClick = () => {
  showShareModal.value = true
}

const togglePairInfo = () => {
  showPairInfo.value = !showPairInfo.value
}

const toggleExplanationDetails = () => {
  showExplanationDetails.value = !showExplanationDetails.value
}

const togglePairDetails = () => {
  showPairDetails.value = !showPairDetails.value
}

const toggleRelatedAssets = () => {
  showRelatedAssets.value = !showRelatedAssets.value
}

const toggleTradingTips = () => {
  showTradingTips.value = !showTradingTips.value
}

const toggleFAQ = () => {
  showFAQ.value = !showFAQ.value
}

const toggleFAQAnswer = (faq: any) => {
  // faqList 改为 computed, isOpen 来自 faqOpen map
  faqOpen.value[faq.id] = !faqOpen.value[faq.id]
}

const closeShareModal = () => {
  showShareModal.value = false
}

const shareViaOption = (option: any) => {
  showShareModal.value = false
  // 实际分享逻辑
}

const confirmUnderstanding = () => {
  showConfirmationToast.value = true
  
  setTimeout(() => {
    showConfirmationToast.value = false
    router.push('/trade')
  }, 2000)
}

// 交互事件处理}...`)

onMounted(() => {
})

// noop handlers (auto-generated)
const onAssetItemClick = (_a: any) => {}
const onDetailActionClick = (_a: any) => {}
const onDetailItemClick = (_a: any) => {}
const onExplanationClick = () => {}
const onExplanationTitleClick = () => {}
const onIntroClick = () => {}
const onPairDetailClick = (_a: any) => {}
const onPairMetricClick = (_a: any) => {}
const onPairTitleClick = () => {}
const onTipActionClick = (_a: any) => {}
const onTipItemClick = (_a: any) => {}
const onTitleClick = () => {}
</script>

<style scoped>
.pair-intro-page {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --blue: #F7931A;
  --green: #19c37d;
  --red: #f45b73;
  --amber: #F7931A;
  
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 18px;
  color: var(--text);
  min-height: 100dvh;
  box-sizing: border-box;
}

.phone-container {
  width: 393px;
  min-height: 852px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
  position: relative;
}

/* 顶部标题栏 */
.top-bar {
  padding: 10px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(8px);
}

.back-button {
  font-size: var(--font-size-4xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.back-button:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.back-button:active {
  background-color: rgba(0, 0, 0, 0.1);
}

.title {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  letter-spacing: -0.5px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.title:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.icon-buttons {
  display: flex;
  gap: 14px;
  font-size: var(--font-size-2xl);
}

.icon-btn {
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  transition: all 0.2s;
  user-select: none;
}

.icon-btn:hover {
  background-color: rgba(0, 0, 0, 0.05);
  transform: scale(1.1);
}

.icon-btn:active {
  background-color: rgba(0, 0, 0, 0.1);
  transform: scale(0.95);
}

/* 介绍卡片 — 透明浅灰底 黑字+灰字 */
.intro-card {
  margin-top: 10px;
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 24px;
  padding: 18px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  user-select: none;
}

.intro-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.intro-label {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.intro-title {
  margin-top: 10px;
  font-size: var(--font-size-4xl);
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -0.5px;
  color: var(--text);
}

.intro-subtitle {
  margin-top: 10px;
  font-size: var(--font-size-md);
  line-height: 1.6;
  color: var(--sub);
}

/* 交易对卡片 */
.pair-card {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px 18px;
  width: 100%;
}

.card-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  margin-bottom: 10px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: background-color 0.2s;
  user-select: none;
}

.card-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.pair-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 16px;
}

.pair-metric {
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.pair-metric:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.metric-label {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 6px;
}

.metric-value {
  font-size: var(--font-size-lg);
  font-weight: 800;
  line-height: 1.45;
  word-break: break-word;
}

.metric-value.primary {
  color: var(--blue);
}

.metric-value.secondary {
  color: var(--green);
}

.metric-value.category {
  color: var(--amber);
}

.metric-value.feature {
  color: var(--text);
}

.pair-info {
  margin-top: 12px;
  padding: 8px;
  border-radius: 8px;
  background: #f8f9fa;
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.info-icon {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--blue);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-sm);
  font-weight: 900;
  cursor: pointer;
  flex: none;
  transition: transform 0.2s;
}

.info-icon:hover {
  transform: scale(1.1);
}

.info-text {
  font-size: var(--font-size-md);
  color: var(--sub);
  line-height: 1.5;
  flex: 1;
}

/* 说明卡片 */
.explanation-card {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px 18px;
  width: 100%;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.explanation-card:hover {
  background: #FAFAFA;
  border-color: var(--blue);
}

.explanation-content {
  font-size: var(--font-size-lg);
  line-height: 1.8;
  color: #353d48;
}

.explanation-toggle {
  margin-top: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--blue);
  font-size: var(--font-size-md);
  font-weight: 700;
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
}

.explanation-toggle:hover {
  background-color: rgba(247, 147, 26, 0.1);
}

.toggle-icon {
  font-size: var(--font-size-sm);
}

.toggle-text {
  font-size: var(--font-size-md);
}

.explanation-details {
  margin-top: 12px;
  border-top: 1px solid #F5F5F5;
  padding-top: 12px;
}

.detail-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.detail-item:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.detail-icon {
  font-size: var(--font-size-2xl);
  flex: none;
}

.detail-content {
  flex: 1;
}

.detail-title {
  font-size: var(--font-size-md);
  font-weight: 800;
  margin-bottom: 4px;
}

.detail-text {
  font-size: var(--font-size-md);
  color: var(--sub);
  line-height: 1.5;
}

/* 交易对详情 */
.pair-details {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px;
  width: 100%;
}

.details-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.details-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.details-list {
  margin-top: 12px;
  border-top: 1px solid #F5F5F5;
  padding-top: 12px;
}

.detail-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid #F5F5F5;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.detail-item:last-child {
  border-bottom: none;
}

.detail-item:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.detail-label {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.detail-value {
  font-size: var(--font-size-md);
  font-weight: 800;
}

.detail-action {
  font-size: var(--font-size-sm);
  color: var(--blue);
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 6px;
  background: rgba(247, 147, 26, 0.1);
  cursor: pointer;
  transition: background-color 0.2s;
}

.detail-action:hover {
  background-color: rgba(247, 147, 26, 0.2);
}

/* 相关资产 */
.related-assets {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px;
  width: 100%;
}

.assets-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.assets-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.assets-grid {
  margin-top: 12px;
  border-top: 1px solid #F5F5F5;
  padding-top: 12px;
}

.asset-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.asset-item:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.asset-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-lg);
  font-weight: 900;
  flex: none;
}

.asset-info {
  flex: 1;
}

.asset-symbol {
  font-size: var(--font-size-md);
  font-weight: 800;
}

.asset-name {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.asset-price {
  font-size: var(--font-size-md);
  font-weight: 800;
  text-align: right;
}

.asset-change {
  font-size: var(--font-size-sm);
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 4px;
  text-align: right;
}

.asset-change.positive {
  background: rgba(25, 195, 125, 0.1);
  color: #28b86d;
}

.asset-change.negative {
  background: rgba(244, 91, 115, 0.1);
  color: #f45b73;
}

/* 交易建议 */
.trading-tips {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px;
  width: 100%;
}

.tips-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.tips-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.tips-content {
  margin-top: 12px;
  border-top: 1px solid #F5F5F5;
  padding-top: 12px;
}

.tip-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.tip-item:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.tip-icon {
  font-size: var(--font-size-2xl);
  flex: none;
}

.tip-text {
  flex: 1;
  font-size: var(--font-size-md);
  line-height: 1.5;
}

.tip-action {
  font-size: var(--font-size-sm);
  color: var(--blue);
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 6px;
  background: rgba(247, 147, 26, 0.1);
  cursor: pointer;
  transition: background-color 0.2s;
}

.tip-action:hover {
  background-color: rgba(247, 147, 26, 0.2);
}

/* 常见问题 */
.faq-section {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px;
  width: 100%;
}

.faq-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.faq-title:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.faq-list {
  margin-top: 12px;
  border-top: 1px solid #F5F5F5;
  padding-top: 12px;
}

.faq-item {
  cursor: pointer;
  padding: 12px;
  border-radius: 12px;
  transition: background-color 0.2s;
  user-select: none;
}

.faq-item:hover {
  background-color: rgba(0, 0, 0, 0.03);
}

.faq-question {
  display: flex;
  align-items: center;
  gap: 8px;
}

.faq-icon {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.faq-text {
  font-size: var(--font-size-md);
  font-weight: 700;
  flex: 1;
}

.faq-answer {
  margin-top: 8px;
  padding-left: 20px;
  font-size: var(--font-size-md);
  color: var(--sub);
  line-height: 1.6;
}

/* 底部操作栏 */
.bottom-actions {
  position: fixed;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  width: 393px;
  padding: 0 16px 18px;
  background: #fff;
  border-top: 1px solid var(--line);
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: 12px;
  align-items: center;
}

.back-btn, .confirm-btn {
  height: 52px;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-xl);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.back-btn:hover, .confirm-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.back-btn:active, .confirm-btn:active {
  transform: translateY(0);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

.back-btn {
  background: var(--soft);
  color: #333;
}

.confirm-btn {
  background: var(--blue);
  color: #fff;
}

/* 分享模态框 */
.share-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(4px);
}

.modal-content {
  background: white;
  border-radius: 24px;
  padding: 24px;
  width: 320px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.modal-title {
  font-size: var(--font-size-3xl);
  font-weight: 900;
}

.modal-close {
  font-size: var(--font-size-4xl);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 0.2s;
  user-select: none;
}

.modal-close:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.share-options {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.share-option {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.share-option:hover {
  background: #f8f9fa;
  transform: translateY(-2px);
}

.option-icon {
  font-size: var(--font-size-3xl);
}

.option-label {
  font-size: var(--font-size-sm);
  font-weight: 700;
}

/* 确认提示 */
.confirmation-toast {
  position: fixed;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(17, 17, 17, 0.9);
  color: white;
  padding: 12px 24px;
  border-radius: 12px;
  font-size: var(--font-size-md);
  font-weight: 800;
  z-index: 1000;
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  animation: slideIn 0.3s ease-out;
}

.toast-content {
  display: flex;
  align-items: center;
  gap: 8px;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateX(-50%) translateY(-20px);
  }
  to {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
}

/* 响应式调整 */
@media (max-width: 399px) {
  .phone-container {
    width: 100%;
    min-height: auto;
    border-radius: 0;
  }
  
  .bottom-actions {
    width: 100%;
    border-radius: 0;
  }
  
  .pair-grid {
    grid-template-columns: 1fr;
  }
  
  .share-options {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .modal-content {
    width: 90%;
    margin: 0 auto;
  }
}
</style>