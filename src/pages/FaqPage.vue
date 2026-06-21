<template>
  <div class="scope-faq_static_v1">
    <div class="phone">

      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" 
                 @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title" 
                 @click="onTitleClick">{{ t('common.faq') }}</div>
          </div>
          <div class="top-icons">
            <span class="search-icon" 
                  @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          </div>
        </div>

        <!-- 搜索框 -->
        <div class="search" 
             @click="onSearchBoxClick">
          <div class="search-left" 
               @click.stop="onSearchLeftClick">
            <span class="search-icon-inner"
                  style="font-size: var(--font-size-2xl);"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
            <span class="search-text">搜索问题关键词</span>
          </div>
          <div class="search-arrow"
               style="font-size: var(--font-size-xl);color:#9aa1ad;">↗</div>
        </div>

        <!-- 介绍区域 -->
        <div class="intro" 
             @click="onIntroClick">
          <div class="label">{{ t('wallet_mgr.help_center') }}</div>
          <div class="big">把最常见的问题先集中整理给用户看</div>
          <div class="sub">
            这页主要承接转入交易、提回主网、钱包切换、导入密钥、交易与资产显示等常见问题。
          </div>
        </div>

        <!-- 标签页 -->
        <div class="tabs" 
             @click="onTabsClick">
          <div class="tab active" 
               @click="onTabClick('all')">{{ t('common.all') }}</div>
          <div class="tab" 
               @click="onTabClick('mainnet')">{{ t('btc_wallet.mode.mainnet') }}</div>
          <div class="tab" 
               @click="onTabClick('trade')">{{ t('nav.swap') }}</div>
          <div class="tab" 
               @click="onTabClick('wallet')">{{ t('wallet.title') }}</div>
          <div class="tab" 
               @click="onTabClick('security')">{{ t('settings.security') }}</div>
        </div>

        <!-- 热门问题组 -->
        <div class="group" 
             @click="onGroupClick">
          <div class="group-title">
            <span class="group-title-text">热门问题</span>
            <span class="right" 
                  @click.stop="onGroupCountClick">6 条</span>
          </div>

          <!-- 问题列表 -->
          <div class="list" 
               @click="onListClick">
            <!-- 问题1 -->
            <div class="row" 
                 @click="onRowClick(1)">
              <div class="qrow" 
                   @click.stop="onQRowClick(1)">
                <div class="qleft" 
                     @click.stop="onQLeftClick(1)">
                  <div class="qicon" 
                       @click.stop="onQIconClick(1)">1</div>
                  <div class="question" 
                       @click.stop="onQuestionClick(1)">转入交易和提回主网有什么区别？</div>
                </div>
                <div class="arrow" 
                     @click.stop="onArrowClick(1)">⌃</div>
              </div>
              <div class="answer" 
                   @click.stop="onAnswerClick(1)">
                转入交易是把主网资产变成交易区可用状态；提回主网则是把交易区资产提回到当前主网钱包地址。
              </div>
            </div>

            <!-- 问题2 -->
            <div class="row" 
                 @click="onRowClick(2)">
              <div class="qrow" 
                   @click.stop="onQRowClick(2)">
                <div class="qleft" 
                     @click.stop="onQLeftClick(2)">
                  <div class="qicon" 
                       @click.stop="onQIconClick(2)">2</div>
                  <div class="question" 
                       @click.stop="onQuestionClick(2)">页面里显示 CNY / USD，为什么最终还是按 BTC 交易？</div>
                </div>
                <div class="arrow" 
                     @click.stop="onArrowClick(2)">⌃</div>
              </div>
              <div class="answer" 
                   @click.stop="onAnswerClick(2)">
                页面中的法币展示主要用于帮助用户理解价格与估值，真实下单、成交、扣款与结算仍然以 BTC 为准。
              </div>
            </div>

            <!-- 问题3 -->
            <div class="row" 
                 @click="onRowClick(3)">
              <div class="qrow" 
                   @click.stop="onQRowClick(3)">
                <div class="qleft" 
                     @click.stop="onQLeftClick(3)">
                  <div class="qicon" 
                       @click.stop="onQIconClick(3)">3</div>
                  <div class="question" 
                       @click.stop="onQuestionClick(3)">导入私钥 / 密钥后，资产会不会交给平台托管？</div>
                </div>
                <div class="arrow" 
                     @click.stop="onArrowClick(3)">⌃</div>
              </div>
              <div class="answer" 
                   @click.stop="onAnswerClick(3)">
                不会。导入仅用于当前钱包管理、地址恢复与签名操作，不代表把资产交给平台托管。
              </div>
            </div>

            <!-- 问题4 -->
            <div class="row" 
                 @click="onRowClick(4)">
              <div class="qrow" 
                   @click.stop="onQRowClick(4)">
                <div class="qleft" 
                     @click.stop="onQLeftClick(4)">
                  <div class="qicon" 
                       @click.stop="onQIconClick(4)">4</div>
                  <div class="question" 
                       @click.stop="onQuestionClick(4)">如果我更换钱包，会不会影响已经通过的订单和资产？</div>
                </div>
                <div class="arrow" 
                     @click.stop="onArrowClick(4)">›</div>
              </div>
            </div>

            <!-- 问题5 -->
            <div class="row" 
                 @click="onRowClick(5)">
              <div class="qrow" 
                   @click.stop="onQRowClick(5)">
                <div class="qleft" 
                     @click.stop="onQLeftClick(5)">
                  <div class="qicon" 
                       @click.stop="onQIconClick(5)">5</div>
                  <div class="question" 
                       @click.stop="onQuestionClick(5)">为什么会出现签名授权提醒或风险提醒？</div>
                </div>
                <div class="arrow" 
                     @click.stop="onArrowClick(5)">›</div>
              </div>
            </div>

            <!-- 问题6 -->
            <div class="row" 
                 @click="onRowClick(6)">
              <div class="qrow" 
                   @click.stop="onQRowClick(6)">
                <div class="qleft" 
                     @click.stop="onQLeftClick(6)">
                  <div class="qicon" 
                       @click.stop="onQIconClick(6)">6</div>
                  <div class="question" 
                       @click.stop="onQuestionClick(6)">交易区和主网页面的资产为什么显示不完全一样？</div>
                </div>
                <div class="arrow" 
                     @click.stop="onArrowClick(6)">›</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 提示区域 -->
        <div class="tips" 
             @click="onTipsClick">
          常见问题页后续可以和搜索页打通，让用户直接从问题列表或搜索结果进入具体答案。
        </div>
      </div>

      <!-- 底部按钮栏 -->
      <div class="bottom">
        <button class="btn light" 
                @click="goBackToHelp">{{ t('support.back_to_help') }}</button>
        <button class="btn primary" 
                @click="contactSupport">联系支持</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useT } from '@/i18n'

const { t } = useT()






const router = useRouter()
const route = useRoute()

// 页面导航方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const openSearch = () => {
}

const goBackToHelp = () => {
  // 修 (2026-05-14): /help/feedback 页已彻底删除, 改用 safeBack 退到来源页.
  safeBack(router, route.name as string)
}

const contactSupport = () => {
  // 工单/客服系统已删除 — 改为反馈页, 用户提交问题给团队人工跟进.
  router.push('/feedback/submit')
}

// 标签页切换
const onTabClick = (tab: string) => {
  // 这里可以添加标签页切换逻辑
}

// 交互事件处理

// noop handlers (auto-generated)
const onAnswerClick = (_a: any) => {}
const onArrowClick = (_a: any) => {}
const onGroupClick = () => {}
const onGroupCountClick = () => {}
const onIntroClick = () => {}
const onListClick = () => {}
const onQIconClick = (_a: any) => {}
const onQLeftClick = (_a: any) => {}
const onQRowClick = (_a: any) => {}
const onQuestionClick = (_a: any) => {}
const onRowClick = (_a: any) => {}
const onSearchBoxClick = () => {}
const onSearchLeftClick = () => {}
const onTabsClick = () => {}
const onTipsClick = () => {}
const onTitleClick = () => {}
</script>

<style scoped>
.scope-faq_static_v1 {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --blue: #F7931A;
  --green: #19c37d;
}

.scope-faq_static_v1 * {
  box-sizing: border-box;
}

.scope-faq_static_v1 {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-faq_static_v1 .phone {
  width: 390px;
  min-height: 844px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.scope-faq_static_v1 .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

.scope-faq_static_v1 .content {
  padding: 10px 16px 104px;
}

/* 顶部标题栏 */
.scope-faq_static_v1 .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-faq_static_v1 .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-faq_static_v1 .back {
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

.scope-faq_static_v1 .back:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-faq_static_v1 .title {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  letter-spacing: -0.5px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-faq_static_v1 .title:hover {
  color: var(--blue);
}

.scope-faq_static_v1 .top-icons {
  display: flex;
  gap: 14px;
  font-size: var(--font-size-2xl);
  color: #333;
}

.scope-faq_static_v1 .search-icon {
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

.scope-faq_static_v1 .search-icon:hover {
  background: var(--line);
  transform: translateY(-2px);
}

/* 搜索框 */
.scope-faq_static_v1 .search {
  margin-top: 8px;
  background: var(--soft);
  border-radius: 18px;
  height: 54px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-faq_static_v1 .search:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-faq_static_v1 .search-left {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #88919d;
  font-size: var(--font-size-lg);
  font-weight: 700;
}

.scope-faq_static_v1 .search-icon-inner {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-faq_static_v1 .search-icon-inner:hover {
  transform: scale(1.2);
}

.scope-faq_static_v1 .search-text {
  cursor: pointer;
  transition: color 0.2s;
}

.scope-faq_static_v1 .search-text:hover {
  color: var(--blue);
}

.scope-faq_static_v1 .search-arrow {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-faq_static_v1 .search-arrow:hover {
  transform: scale(1.2);
  color: var(--blue);
}

/* 介绍区域 */
.scope-faq_static_v1 .intro {
  margin-top: 16px;
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 24px;
  padding: 18px 18px 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  cursor: pointer;
  transition: all 0.2s;
}

.scope-faq_static_v1 .intro:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.scope-faq_static_v1 .intro .label {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-faq_static_v1 .intro .big {
  margin-top: 10px;
  font-size: var(--font-size-4xl);
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -0.5px;
}

.scope-faq_static_v1 .intro .sub {
  margin-top: 10px;
  font-size: var(--font-size-md);
  line-height: 1.6;
  color: var(--sub);
}

/* 标签页 */
.scope-faq_static_v1 .tabs {
  margin-top: 20px;
  display: flex;
  gap: 10px;
  overflow: hidden;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-faq_static_v1 .tabs:hover {
  transform: translateY(-2px);
}

.scope-faq_static_v1 .tab {
  height: 38px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md);
  font-weight: 800;
  color: #596270;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-faq_static_v1 .tab:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-faq_static_v1 .tab.active {
  background: #111;
  color: #fff;
}

.scope-faq_static_v1 .tab.active:hover {
  background: #333;
  transform: translateY(-2px);
}

/* 问题组 */
.scope-faq_static_v1 .group {
  margin-top: 18px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-faq_static_v1 .group:hover {
  transform: translateY(-2px);
}

.scope-faq_static_v1 .group-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: var(--font-size-lg);
  font-weight: 900;
  margin-bottom: 12px;
}

.scope-faq_static_v1 .group-title-text {
  cursor: pointer;
  transition: color 0.2s;
}

.scope-faq_static_v1 .group-title-text:hover {
  color: var(--blue);
}

.scope-faq_static_v1 .group-title .right {
  color: var(--sub);
  font-size: var(--font-size-md);
  font-weight: 700;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-faq_static_v1 .group-title .right:hover {
  color: var(--blue);
}

/* 问题列表 */
.scope-faq_static_v1 .list {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  overflow: hidden;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-faq_static_v1 .list:hover {
  border-color: var(--blue);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.08);
}

.scope-faq_static_v1 .row {
  padding: 16px 18px;
  border-top: 1px solid #F5F5F5;
  transition: all 0.2s;
}

.scope-faq_static_v1 .row:first-child {
  border-top: none;
}

.scope-faq_static_v1 .row:hover {
  background: var(--soft);
}

.scope-faq_static_v1 .qrow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.scope-faq_static_v1 .qleft {
  display: flex;
  align-items: center;
  gap: 12px;
}

.scope-faq_static_v1 .qicon {
  width: 34px;
  height: 34px;
  border-radius: 12px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-lg);
  font-weight: 900;
  color: #333;
  flex: none;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-faq_static_v1 .qicon:hover {
  background: var(--line);
  transform: scale(1.1);
}

.scope-faq_static_v1 .question {
  font-size: var(--font-size-lg);
  font-weight: 800;
  line-height: 1.35;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-faq_static_v1 .question:hover {
  color: var(--blue);
}

.scope-faq_static_v1 .arrow {
  color: #b0b8c3;
  font-size: var(--font-size-xl);
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-faq_static_v1 .arrow:hover {
  color: var(--blue);
  transform: scale(1.2);
}

.scope-faq_static_v1 .answer {
  margin-top: 12px;
  margin-left: 46px;
  font-size: var(--font-size-md);
  line-height: 1.75;
  color: #586170;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-faq_static_v1 .answer:hover {
  background: #fff;
  border-radius: 8px;
  padding: 8px 12px;
  margin: 12px 12px 0 46px;
}

/* 提示区域 */
.scope-faq_static_v1 .tips {
  margin-top: 18px;
  background: #fff;
  border: 1px dashed #dbe2ec;
  border-radius: 18px;
  padding: 14px 16px;
  color: #5e6774;
  font-size: var(--font-size-md);
  line-height: 1.65;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-faq_static_v1 .tips:hover {
  background: var(--soft);
  border-color: var(--line);
  transform: translateY(-2px);
}

/* 底部按钮栏 */
.scope-faq_static_v1 .bottom {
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

.scope-faq_static_v1 .btn {
  height: 52px;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-xl);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-faq_static_v1 .btn:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);
}

.scope-faq_static_v1 .btn.light {
  background: var(--soft);
  color: #333;
}

.scope-faq_static_v1 .btn.light:hover {
  background: var(--line);
}

.scope-faq_static_v1 .btn.primary {
  background: var(--blue);
  color: #fff;
}

.scope-faq_static_v1 .btn.primary:hover {
  background: #C76E0A;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.12);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .scope-faq_static_v1 .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-faq_static_v1 .content {
    padding: 10px 14px 100px;
  }
  
  .scope-faq_static_v1 .topbar .title {
    font-size: var(--font-size-3xl);
  }
  
  .scope-faq_static_v1 .intro .big {
    font-size: var(--font-size-3xl);
  }
  
  .scope-faq_static_v1 .tabs {
    overflow-x: auto;
    padding-bottom: 4px;
  }
  
  .scope-faq_static_v1 .tab {
    flex-shrink: 0;
    font-size: var(--font-size-md);
    padding: 0 12px;
  }
  
  .scope-faq_static_v1 .qicon {
    width: 32px;
    height: 32px;
    font-size: var(--font-size-lg);
  }
  
  .scope-faq_static_v1 .question {
    font-size: var(--font-size-lg);
  }
  
  .scope-faq_static_v1 .answer {
    margin-left: 44px;
    font-size: var(--font-size-md);
  }
  
  .scope-faq_static_v1 .btn {
    height: 48px;
    font-size: var(--font-size-lg);
  }
  
  .scope-faq_static_v1 .bottom {
    grid-template-columns: 110px 1fr;
  }
}
</style>
