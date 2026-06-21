<template>
  <div class="scope-risk_alerts_static_v1">
    <div class="phone">

      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" 
                 @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title" 
                 @click="onTitleClick">{{ t('riskAlerts.title') }}</div>
          </div>
          <div class="top-icons">
            <span class="search-icon" 
                  @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
            <span class="menu-icon" 
                  @click="openMenu">≣</span>
          </div>
        </div>

        <!-- 英雄区域 -->
        <div class="hero" 
             @click="onHeroClick">
          <div class="label">{{ t('riskAlerts.hero_label') }}</div>
          <div class="big">{{ t('riskAlerts.hero_big') }}</div>
          <div class="sub">
            {{ t('riskAlerts.hero_sub') }}
          </div>
        </div>

        <!-- 风险统计卡片 -->
        <div class="summary" 
             @click="onSummaryClick">
          <!-- 高风险统计 -->
          <div class="sum-card" 
               @click="onHighRiskCardClick">
            <div class="sum-label">{{ t('risk.high') }}</div>
            <div class="sum-value red">1</div>
          </div>

          <!-- 中风险统计 -->
          <div class="sum-card" 
               @click="onMidRiskCardClick">
            <div class="sum-label">{{ t('risk.medium') }}</div>
            <div class="sum-value amber">2</div>
          </div>

          <!-- 正常统计 -->
          <div class="sum-card" 
               @click="onNormalRiskCardClick">
            <div class="sum-label">{{ t('common.normal') }}</div>
            <div class="sum-value green">3</div>
          </div>
        </div>

        <!-- 待处理风险标题 -->
        <div class="section-title" 
             @click="onSectionTitleClick">
          <span class="section-text">{{ t('riskAlerts.section_pending') }}</span>
          <span class="right" 
                @click.stop="onRightCountClick">{{ t('riskAlerts.section_count', { n: 3 }) }}</span>
        </div>

        <!-- 风险列表 -->
        <div class="list">
          <!-- 高风险卡片 - 未知来源签名请求 -->
          <div class="card" 
               @click="onRiskCardClick('high')">
            <div class="card-top">
              <div class="riskbox">
                <div class="riskicon">⚠️</div>
                <div>
                  <div class="riskname">{{ t('riskAlerts.high_name') }}</div>
                  <div class="risksub">
                    {{ t('riskAlerts.high_sub') }}
                  </div>
                </div>
              </div>
              <div class="level high" 
                   @click.stop="onHighRiskLevelClick">{{ t('risk.high') }}</div>
            </div>

            <div class="detail-grid">
              <div class="metric" 
                   @click="onHighRiskMetricClick('time')">
                <div class="label">{{ t('riskAlerts.metric_recent_time') }}</div>
                <div class="value">2026-04-13 14:42</div>
              </div>
              <div class="metric" 
                   @click="onHighRiskMetricClick('address')">
                <div class="label">{{ t('riskAlerts.metric_related_addr') }}</div>
                <div class="value">bc1q7y...6v8n3r0</div>
              </div>
            </div>

            <div class="tips" 
                 @click="onHighRiskTipsClick">
              <div class="tips-title">{{ t('riskAlerts.tips_title') }}</div>
              <div class="tip" 
                   @click="onHighRiskTipClick(1)">
                <span class="dot" 
                      @click.stop="onHighRiskDotClick(1)"></span>
                <span class="tip-text" 
                      @click.stop="onHighRiskTipTextClick(1)">{{ t('riskAlerts.high_tip_1') }}</span>
              </div>
              <div class="tip" 
                   @click="onHighRiskTipClick(2)">
                <span class="dot" 
                      @click.stop="onHighRiskDotClick(2)"></span>
                <span class="tip-text" 
                      @click.stop="onHighRiskTipTextClick(2)">{{ t('riskAlerts.high_tip_2') }}</span>
              </div>
              <div class="tip" 
                   @click="onHighRiskTipClick(3)">
                <span class="dot" 
                      @click.stop="onHighRiskDotClick(3)"></span>
                <span class="tip-text" 
                      @click.stop="onHighRiskTipTextClick(3)">{{ t('riskAlerts.high_tip_3') }}</span>
              </div>
            </div>

            <div class="actions" 
                 @click="onHighRiskActionsClick">
              <button class="btn light" 
                      @click="viewHighRiskDetail">{{ t('common.view_detail') }}</button>
              <button class="btn red" 
                      @click="handleHighRiskNow">{{ t('riskAlerts.btn_handle_now') }}</button>
            </div>
          </div>

          <!-- 中风险卡片 1 - 长期未使用授权 -->
          <div class="card" 
               @click="onRiskCardClick('mid1')">
            <div class="card-top">
              <div class="riskbox">
                <div class="riskicon">🔒</div>
                <div>
                  <div class="riskname">{{ t('riskAlerts.mid1_name') }}</div>
                  <div class="risksub">
                    {{ t('riskAlerts.mid1_sub') }}
                  </div>
                </div>
              </div>
              <div class="level mid" 
                   @click.stop="onMid1RiskLevelClick">{{ t('risk.medium') }}</div>
            </div>

            <div class="detail-grid">
              <div class="metric" 
                   @click="onMid1RiskMetricClick('time')">
                <div class="label">{{ t('wallet.recent_used') }}</div>
                <div class="value">{{ t('riskAlerts.mid1_value_30d') }}</div>
              </div>
              <div class="metric" 
                   @click="onMid1RiskMetricClick('page')">
                <div class="label">{{ t('riskAlerts.metric_pages') }}</div>
                <div class="value">{{ t('riskAlerts.mid1_pages_value') }}</div>
              </div>
            </div>

            <div class="actions" 
                 @click="onMid1RiskActionsClick">
              <button class="btn light" 
                      @click="viewMid1RiskDetail">{{ t('common.view_detail') }}</button>
              <button class="btn red" 
                      @click="handleMid1RiskNow">{{ t('riskAlerts.btn_clean_auth') }}</button>
            </div>
          </div>

          <!-- 中风险卡片 2 - 页面地址异常提醒 -->
          <div class="card" 
               @click="onRiskCardClick('mid2')">
            <div class="card-top">
              <div class="riskbox">
                <div class="riskicon">🌐</div>
                <div>
                  <div class="riskname">{{ t('riskAlerts.mid2_name') }}</div>
                  <div class="risksub">
                    {{ t('riskAlerts.mid2_sub') }}
                  </div>
                </div>
              </div>
              <div class="level mid" 
                   @click.stop="onMid2RiskLevelClick">{{ t('risk.medium') }}</div>
            </div>

            <div class="detail-grid">
              <div class="metric" 
                   @click="onMid2RiskMetricClick('time')">
                <div class="label">{{ t('riskAlerts.metric_detect_time') }}</div>
                <div class="value">2026-04-13 09:16</div>
              </div>
              <div class="metric" 
                   @click="onMid2RiskMetricClick('type')">
                <div class="label">{{ t('riskAlerts.metric_risk_type') }}</div>
                <div class="value">{{ t('riskAlerts.mid2_type_value') }}</div>
              </div>
            </div>

            <div class="actions" 
                 @click="onMid2RiskActionsClick">
              <button class="btn light" 
                      @click="viewMid2RiskDetail">{{ t('common.view_detail') }}</button>
              <button class="btn red" 
                      @click="handleMid2RiskNow">{{ t('riskAlerts.btn_mark_block') }}</button>
            </div>
          </div>
        </div>
      </div>

      <!-- 底部按钮栏 -->
      <div class="bottom">
        <button class="footbtn primary" 
                @click="checkAllRisks">{{ t('riskAlerts.btn_check_all') }}</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { safeBack } from '@/utils/navigation'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()

// 页面导航方法
const goBack = () => {
  safeBack(router, 'risk-alerts')
}

const openSearch = () => {
}

const openMenu = () => {
}

const viewHighRiskDetail = () => {
  router.push({ path: '/risk/detail', query: { level: 'high' } })
}

const handleHighRiskNow = () => {
  // 显示处理确认模态框
}

const viewMid1RiskDetail = () => {
  router.push({ path: '/risk/detail', query: { level: 'mid1' } })
}

const handleMid1RiskNow = () => {
}

const viewMid2RiskDetail = () => {
  router.push({ path: '/risk/detail', query: { level: 'mid2' } })
}

const handleMid2RiskNow = () => {
}


const checkAllRisks = () => {
  // 执行风险检查逻辑
}

// 交互事件处理

// noop handlers (auto-generated)
const onHeroClick = () => {}
const onHighRiskActionsClick = () => {}
const onHighRiskCardClick = () => {}
const onHighRiskDotClick = (_a: any) => {}
const onHighRiskLevelClick = () => {}
const onHighRiskMetricClick = (_a: any) => {}
const onHighRiskTipClick = (_a: any) => {}
const onHighRiskTipTextClick = (_a: any) => {}
const onHighRiskTipsClick = () => {}
const onMid1RiskActionsClick = () => {}
const onMid1RiskLevelClick = () => {}
const onMid1RiskMetricClick = (_a: any) => {}
const onMid2RiskActionsClick = () => {}
const onMid2RiskLevelClick = () => {}
const onMid2RiskMetricClick = (_a: any) => {}
const onMidRiskCardClick = () => {}
const onNormalRiskCardClick = () => {}
const onRightCountClick = () => {}
const onRiskCardClick = (_a: any) => {}
const onSectionTitleClick = () => {}
const onSummaryClick = () => {}
const onTitleClick = () => {}
</script>

<style scoped>
.scope-risk_alerts_static_v1 {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --blue: #F7931A;
  --green: #19c37d;
  --red: #f45b73;
  --warn: #fff7f8;
  --warnline: #f7d6dd;
  --amber: #F7931A;
}

.scope-risk_alerts_static_v1 * {
  box-sizing: border-box;
}

.scope-risk_alerts_static_v1 {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-risk_alerts_static_v1 .phone {
  width: 390px;
  min-height: 844px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.scope-risk_alerts_static_v1 .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

.scope-risk_alerts_static_v1 .content {
  padding: 10px 16px 104px;
}

/* 顶部标题栏 */
.scope-risk_alerts_static_v1 .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-risk_alerts_static_v1 .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-risk_alerts_static_v1 .back {
  font-size: var(--font-size-4xl);
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
}

.scope-risk_alerts_static_v1 .back:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-risk_alerts_static_v1 .title {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  letter-spacing: -0.5px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-risk_alerts_static_v1 .title:hover {
  color: var(--blue);
}

.scope-risk_alerts_static_v1 .top-icons {
  display: flex;
  gap: 14px;
  font-size: var(--font-size-2xl);
  color: #333;
}

.scope-risk_alerts_static_v1 .search-icon,
.scope-risk_alerts_static_v1 .menu-icon {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_alerts_static_v1 .search-icon:hover,
.scope-risk_alerts_static_v1 .menu-icon:hover {
  background: var(--line);
  transform: translateY(-2px);
}

/* 英雄区域 */
.scope-risk_alerts_static_v1 .hero {
  margin-top: 10px;
  background: linear-gradient(135deg, #F45B73 0%, #F45B73 100%);
  color: #fff;
  border-radius: 24px;
  padding: 18px 18px 16px;
  box-shadow: 0 12px 26px rgba(244, 91, 115, 0.18);
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_alerts_static_v1 .hero:hover {
  transform: translateY(-4px);
  box-shadow: 0 16px 36px rgba(244, 91, 115, 0.24);
}

.scope-risk_alerts_static_v1 .hero .label {
  font-size: var(--font-size-md);
  opacity: 0.9;
}

.scope-risk_alerts_static_v1 .hero .big {
  margin-top: 10px;
  font-size: var(--font-size-4xl);
  font-weight: 900;
  line-height: 1.22;
  letter-spacing: -0.5px;
}

.scope-risk_alerts_static_v1 .hero .sub {
  margin-top: 10px;
  font-size: var(--font-size-md);
  line-height: 1.6;
  opacity: 0.95;
}

/* 风险统计卡片 */
.scope-risk_alerts_static_v1 .summary {
  margin-top: 16px;
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 10px;
  cursor: pointer;
}

.scope-risk_alerts_static_v1 .sum-card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 14px 12px 12px;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_alerts_static_v1 .sum-card:hover {
  border-color: var(--blue);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.08);
  transform: translateY(-4px);
}

.scope-risk_alerts_static_v1 .sum-label {
  font-size: var(--font-size-sm);
  color: var(--sub);
}

.scope-risk_alerts_static_v1 .sum-value {
  margin-top: 8px;
  font-size: var(--font-size-2xl);
  font-weight: 900;
}

.scope-risk_alerts_static_v1 .sum-value.green {
  color: var(--green);
}

.scope-risk_alerts_static_v1 .sum-value.red {
  color: var(--red);
}

.scope-risk_alerts_static_v1 .sum-value.amber {
  color: var(--amber);
}

/* 待处理风险标题 */
.scope-risk_alerts_static_v1 .section-title {
  margin-top: 22px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_alerts_static_v1 .section-title:hover {
  color: var(--blue);
}

.scope-risk_alerts_static_v1 .section-title .right {
  color: var(--sub);
  font-size: var(--font-size-md);
  font-weight: 700;
}

/* 风险卡片列表 */
.scope-risk_alerts_static_v1 .list {
  margin-top: 12px;
}

.scope-risk_alerts_static_v1 .card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px 18px 14px;
  margin-bottom: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_alerts_static_v1 .card:hover {
  border-color: var(--blue);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.08);
  transform: translateY(-4px);
}

.scope-risk_alerts_static_v1 .card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.scope-risk_alerts_static_v1 .riskbox {
  display: flex;
  align-items: center;
  gap: 12px;
}

.scope-risk_alerts_static_v1 .riskicon {
  width: 46px;
  height: 46px;
  border-radius: 16px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-2xl);
  font-weight: 900;
  color: #333;
  flex: none;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_alerts_static_v1 .riskicon:hover {
  background: var(--line);
  transform: scale(1.1);
}

.scope-risk_alerts_static_v1 .riskname {
  font-size: var(--font-size-xl);
  font-weight: 900;
  line-height: 1.15;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-risk_alerts_static_v1 .riskname:hover {
  color: var(--blue);
}

.scope-risk_alerts_static_v1 .risksub {
  margin-top: 6px;
  font-size: var(--font-size-md);
  color: var(--sub);
  line-height: 1.55;
}

.scope-risk_alerts_static_v1 .level {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-sm);
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_alerts_static_v1 .level.high {
  background: #fff1f3;
  color: #d95b70;
}

.scope-risk_alerts_static_v1 .level.high:hover {
  background: #ffd9de;
  transform: translateY(-2px);
}

.scope-risk_alerts_static_v1 .level.mid {
  background: #fff8ea;
  color: #cc8b11;
}

.scope-risk_alerts_static_v1 .level.mid:hover {
  background: #ffeed2;
  transform: translateY(-2px);
}

.scope-risk_alerts_static_v1 .level.low {
  background: #edf9ef;
  color: #28b86d;
}

.scope-risk_alerts_static_v1 .level.low:hover {
  background: #d8f0de;
  transform: translateY(-2px);
}

/* 详细网格 */
.scope-risk_alerts_static_v1 .detail-grid {
  margin-top: 16px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 18px;
}

.scope-risk_alerts_static_v1 .metric {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_alerts_static_v1 .metric:hover {
  background: var(--soft);
  border-radius: 12px;
  padding: 8px 12px;
  margin: -8px -12px 0 -12px;
}

.scope-risk_alerts_static_v1 .metric .label {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 6px;
}

.scope-risk_alerts_static_v1 .metric .value {
  font-size: var(--font-size-lg);
  font-weight: 800;
  line-height: 1.45;
  word-break: break-all;
}

/* 建议提示 */
.scope-risk_alerts_static_v1 .tips {
  margin-top: 14px;
  background: #FAFAFA;
  border: 1px solid #edf1f5;
  border-radius: 18px;
  padding: 12px 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_alerts_static_v1 .tips:hover {
  background: #F5F5F5;
  border-color: #e1e7ee;
}

.scope-risk_alerts_static_v1 .tips-title {
  font-size: var(--font-size-md);
  font-weight: 900;
  margin-bottom: 8px;
}

.scope-risk_alerts_static_v1 .tip {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: var(--font-size-md);
  color: #4d5663;
  padding: 6px 0;
  line-height: 1.6;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_alerts_static_v1 .tip:hover {
  background: #fff;
  border-radius: 8px;
  padding: 6px 10px;
  margin: -6px -10px 0 -10px;
}

.scope-risk_alerts_static_v1 .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--amber);
  margin-top: 7px;
  flex: none;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_alerts_static_v1 .dot:hover {
  transform: scale(1.5);
}

/* 操作按钮 */
.scope-risk_alerts_static_v1 .actions {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.scope-risk_alerts_static_v1 .btn {
  height: 40px;
  padding: 0 14px;
  border: none;
  border-radius: 12px;
  font-size: var(--font-size-md);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_alerts_static_v1 .btn:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12);
}

.scope-risk_alerts_static_v1 .btn.light {
  background: var(--soft);
  color: #333;
}

.scope-risk_alerts_static_v1 .btn.light:hover {
  background: var(--line);
}

.scope-risk_alerts_static_v1 .btn.red {
  background: #111;
  color: #fff;
}

.scope-risk_alerts_static_v1 .btn.red:hover {
  background: #333;
  transform: translateY(-4px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.2);
}

/* 底部按钮栏 */
.scope-risk_alerts_static_v1 .bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 82px;
  background: #fff;
  border-top: 1px solid var(--line);
  display: grid;
  grid-template-columns: 120px 1fr;
  align-items: center;
  gap: 12px;
  padding: 0 16px;
}

.scope-risk_alerts_static_v1 .footbtn {
  height: 52px;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-xl);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_alerts_static_v1 .footbtn:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);
}

.scope-risk_alerts_static_v1 .footbtn.light {
  background: var(--soft);
  color: #333;
}

.scope-risk_alerts_static_v1 .footbtn.light:hover {
  background: var(--line);
}

.scope-risk_alerts_static_v1 .footbtn.primary {
  background: var(--blue);
  color: #fff;
}

.scope-risk_alerts_static_v1 .footbtn.primary:hover {
  background: #C76E0A;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.12);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .scope-risk_alerts_static_v1 .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-risk_alerts_static_v1 .content {
    padding: 10px 14px 100px;
  }
  
  .scope-risk_alerts_static_v1 .topbar .title {
    font-size: var(--font-size-3xl);
  }
  
  .scope-risk_alerts_static_v1 .hero .big {
    font-size: var(--font-size-3xl);
  }
  
  .scope-risk_alerts_static_v1 .riskicon {
    width: 42px;
    height: 42px;
    font-size: var(--font-size-xl);
  }
  
  .scope-risk_alerts_static_v1 .riskname {
    font-size: var(--font-size-lg);
  }
  
  .scope-risk_alerts_static_v1 .detail-grid {
    gap: 12px 16px;
  }
  
  .scope-risk_alerts_static_v1 .metric .value {
    font-size: var(--font-size-md);
  }
  
  .scope-risk_alerts_static_v1 .footbtn {
    height: 48px;
    font-size: var(--font-size-lg);
  }
  
  .scope-risk_alerts_static_v1 .bottom {
    grid-template-columns: 110px 1fr;
  }
}
</style>