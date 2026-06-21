<template>
  <div class="scope-risk_detail_static_v1">
    <div class="phone">

      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" 
                 @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title" 
                 @click="onTitleClick">风险详情</div>
          </div>
          <div class="top-icons">
            <span class="menu-icon" 
                  @click="openMenu">≣</span>
          </div>
        </div>

        <!-- 介绍区域 -->
        <div class="intro" 
             @click="onIntroClick">
          <div class="label">单条风险详情</div>
          <div class="big">查看风险来源、影响范围和建议处理动作</div>
          <div class="sub">
            适合从"风险提醒页"里点进某一项风险继续查看。
          </div>
        </div>

        <!-- 风险对象卡片 -->
        <div class="card" 
             @click="onRiskObjectCardClick">
          <div class="card-title">风险对象</div>
          <div class="row">
            <div>
              <div class="main" 
                   @click.stop="onRiskObjectMainClick">未知来源签名请求</div>
              <div class="sub">
                最近 24 小时出现一次未知来源签名尝试
              </div>
            </div>
            <div class="pill bad" 
                 @click.stop="onRiskObjectPillClick">{{ t('risk.high') }}</div>
          </div>
        </div>

        <!-- 详情卡片 -->
        <div class="card" 
             @click="onDetailCardClick">
          <div class="card-title">{{ t('common.detail') }}</div>
          <div class="grid2">
            <!-- 检测时间 -->
            <div class="metric" 
                 @click="onMetricClick('time')">
              <div class="label">检测时间</div>
              <div class="value">2026-04-13 14:42</div>
            </div>

            <!-- 关联地址 -->
            <div class="metric" 
                 @click="onMetricClick('address')">
              <div class="label">关联地址</div>
              <div class="value">bc1q7y...6v8n3r0</div>
            </div>

            <!-- 风险类型 -->
            <div class="metric" 
                 @click="onMetricClick('type')">
              <div class="label">风险类型</div>
              <div class="value">来源未知 / 需要人工确认</div>
            </div>

            <!-- 建议动作 -->
            <div class="metric" 
                 @click="onMetricClick('action')">
              <div class="label">建议动作</div>
              <div class="value">核查来源、不要重复签名、必要时解除授权</div>
            </div>
          </div>
        </div>

        <!-- 警告框 -->
        <div class="warnbox" 
             @click="onWarnboxClick">
          如果这不是你本人主动操作，建议立即停止继续签名，并进入授权页检查相关连接。
        </div>

        <!-- 底部按钮栏 -->
        <div class="bottom">
          <button class="btn light" 
                  @click="goBackToRiskAlerts">返回风险页</button>
          <button class="btn red" 
                  @click="handleRiskNow">立即处理</button>
        </div>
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

const openMenu = () => {
}

const goBackToRiskAlerts = () => {
  router.push('/risk/alerts')
}

const handleRiskNow = () => {
  // 显示风险处理确认模态框
}

// 交互事件处理

// noop handlers (auto-generated)
const onDetailCardClick = () => {}
const onIntroClick = () => {}
const onMetricClick = (_a: any) => {}
const onRiskObjectCardClick = () => {}
const onRiskObjectMainClick = () => {}
const onRiskObjectPillClick = () => {}
const onTitleClick = () => {}
const onWarnboxClick = () => {}
</script>

<style scoped>
.scope-risk_detail_static_v1 {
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
}

.scope-risk_detail_static_v1 * {
  box-sizing: border-box;
}

.scope-risk_detail_static_v1 {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-risk_detail_static_v1 .phone {
  width: 390px;
  min-height: 844px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.scope-risk_detail_static_v1 .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

.scope-risk_detail_static_v1 .content {
  padding: 10px 16px 104px;
}

/* 顶部标题栏 */
.scope-risk_detail_static_v1 .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-risk_detail_static_v1 .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-risk_detail_static_v1 .back {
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

.scope-risk_detail_static_v1 .back:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-risk_detail_static_v1 .title {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  letter-spacing: -0.5px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-risk_detail_static_v1 .title:hover {
  color: var(--blue);
}

.scope-risk_detail_static_v1 .top-icons {
  display: flex;
  gap: 14px;
  font-size: var(--font-size-2xl);
  color: #333;
}

.scope-risk_detail_static_v1 .menu-icon {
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

.scope-risk_detail_static_v1 .menu-icon:hover {
  background: var(--line);
  transform: translateY(-2px);
}

/* 介绍区域 */
.scope-risk_detail_static_v1 .intro {
  margin-top: 10px;
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 24px;
  padding: 18px 18px 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_detail_static_v1 .intro:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.scope-risk_detail_static_v1 .intro .label {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-risk_detail_static_v1 .intro .big {
  margin-top: 10px;
  font-size: var(--font-size-4xl);
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -0.5px;
}

.scope-risk_detail_static_v1 .intro .sub {
  margin-top: 10px;
  font-size: var(--font-size-md);
  line-height: 1.6;
  color: var(--sub);
}

/* 卡片通用样式 */
.scope-risk_detail_static_v1 .card {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px 18px 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_detail_static_v1 .card:hover {
  border-color: var(--blue);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.08);
  transform: translateY(-4px);
}

.scope-risk_detail_static_v1 .card-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  margin-bottom: 10px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-risk_detail_static_v1 .card-title:hover {
  color: var(--blue);
}

/* 行样式 */
.scope-risk_detail_static_v1 .row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.scope-risk_detail_static_v1 .main {
  font-size: var(--font-size-xl);
  font-weight: 800;
  line-height: 1.15;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-risk_detail_static_v1 .main:hover {
  color: var(--blue);
}

.scope-risk_detail_static_v1 .sub {
  margin-top: 5px;
  font-size: var(--font-size-md);
  color: var(--sub);
  line-height: 1.55;
}

/* 药丸标签 */
.scope-risk_detail_static_v1 .pill {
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

.scope-risk_detail_static_v1 .pill.bad {
  background: #fff1f3;
  color: #d95b70;
}

.scope-risk_detail_static_v1 .pill.bad:hover {
  background: #ffd9de;
  transform: translateY(-2px);
}

.scope-risk_detail_static_v1 .pill.warn {
  background: #fff8ea;
  color: #cc8b11;
}

.scope-risk_detail_static_v1 .pill.warn:hover {
  background: #ffeed2;
  transform: translateY(-2px);
}

.scope-risk_detail_static_v1 .pill.ok {
  background: #edf9ef;
  color: #28b86d;
}

.scope-risk_detail_static_v1 .pill.ok:hover {
  background: #d8f0de;
  transform: translateY(-2px);
}

/* 网格样式 */
.scope-risk_detail_static_v1 .grid2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 16px;
}

.scope-risk_detail_static_v1 .metric {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_detail_static_v1 .metric:hover {
  background: var(--soft);
  border-radius: 12px;
  padding: 8px 12px;
  margin: -8px -12px 0 -12px;
}

.scope-risk_detail_static_v1 .metric .label {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 6px;
}

.scope-risk_detail_static_v1 .metric .value {
  font-size: var(--font-size-lg);
  font-weight: 800;
  line-height: 1.45;
  word-break: break-word;
}

/* 警告框 */
.scope-risk_detail_static_v1 .warnbox {
  margin-top: 16px;
  background: #fff7f8;
  border: 1px solid #f7d6dd;
  border-radius: 18px;
  padding: 14px 16px;
  color: #5f6876;
  font-size: var(--font-size-md);
  line-height: 1.65;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_detail_static_v1 .warnbox:hover {
  background: #ffeef1;
  border-color: #f4b7c3;
  transform: translateY(-2px);
}

/* 底部按钮栏 */
.scope-risk_detail_static_v1 .bottom {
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

.scope-risk_detail_static_v1 .btn {
  height: 52px;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-xl);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-risk_detail_static_v1 .btn:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);
}

.scope-risk_detail_static_v1 .btn.light {
  background: var(--soft);
  color: #333;
}

.scope-risk_detail_static_v1 .btn.light:hover {
  background: var(--line);
}

.scope-risk_detail_static_v1 .btn.red {
  background: #111;
  color: #fff;
}

.scope-risk_detail_static_v1 .btn.red:hover {
  background: #333;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .scope-risk_detail_static_v1 .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-risk_detail_static_v1 .content {
    padding: 10px 14px 100px;
  }
  
  .scope-risk_detail_static_v1 .topbar .title {
    font-size: var(--font-size-3xl);
  }
  
  .scope-risk_detail_static_v1 .intro .big {
    font-size: var(--font-size-3xl);
  }
  
  .scope-risk_detail_static_v1 .card {
    padding: 14px 16px;
  }
  
  .scope-risk_detail_static_v1 .grid2 {
    gap: 12px 14px;
  }
  
  .scope-risk_detail_static_v1 .metric .value {
    font-size: var(--font-size-md);
  }
  
  .scope-risk_detail_static_v1 .btn {
    height: 48px;
    font-size: var(--font-size-lg);
  }
  
  .scope-risk_detail_static_v1 .bottom {
    grid-template-columns: 110px 1fr;
  }
}
</style>
