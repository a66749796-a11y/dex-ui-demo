<template>
  <div class="scope-help-orders">
    <div class="phone">

      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">订单帮助</div>
          </div>
          <div class="top-icons">
            <span @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          </div>
        </div>

        <!-- 介绍区域 -->
        <div class="intro">
          <div class="label">订单功能帮助</div>
          <div class="big">了解订单类型、状态和操作说明</div>
          <div class="sub">适合从订单页右上角帮助图标进入，提供订单相关的常见问题解答。</div>
        </div>

        <!-- 帮助内容卡片 -->
        <div class="card">
          <div class="card-title">订单类型说明</div>
          <div class="help-item">
            <div class="help-q">什么是限价单？</div>
            <div class="help-a">限价单是指以指定价格或更优价格买入/卖出的订单。只有当市场价格达到您设定的价格时，订单才会成交。</div>
          </div>
          <div class="help-item">
            <div class="help-q">什么是市价单？</div>
            <div class="help-a">市价单是指以当前市场最优价格立即成交的订单。市价单保证成交，但不保证成交价格。</div>
          </div>
          <div class="help-item">
            <div class="help-q">什么是条件单？</div>
            <div class="help-a">条件单是在满足特定条件时自动触发的订单，如价格达到某个水平时自动买入或卖出。</div>
          </div>
        </div>

        <div class="card">
          <div class="card-title">订单状态说明</div>
          <div class="help-item">
            <div class="help-q">待成交</div>
            <div class="help-a">订单已提交到市场，正在等待成交。可以修改或取消。</div>
          </div>
          <div class="help-item">
            <div class="help-q">部分成交</div>
            <div class="help-a">订单已部分成交，剩余部分仍在等待成交。可以修改剩余数量或取消。</div>
          </div>
          <div class="help-item">
            <div class="help-q">{{ t('common.filled') }}</div>
            <div class="help-a">订单已完全成交，交易完成。可以在历史记录中查看详情。</div>
          </div>
          <div class="help-item">
            <div class="help-q">{{ t('orders.cancelled') }}</div>
            <div class="help-a">订单已被取消，不会继续成交。取消的订单会保留在历史记录中。</div>
          </div>
        </div>

        <div class="card">
          <div class="card-title">{{ t('common.faq') }}</div>
          <div class="help-item">
            <div class="help-q">订单可以修改吗？</div>
            <div class="help-a">待成交和部分成交的订单可以修改价格和数量，已成交或已取消的订单不可修改。</div>
          </div>
          <div class="help-item">
            <div class="help-q">订单有有效期吗？</div>
            <div class="help-a">默认情况下，限价单有效期为当日有效（Good For Day），市价单立即成交。</div>
          </div>
          <div class="help-item">
            <div class="help-q">如何查看订单历史？</div>
            <div class="help-a">在订单页面切换到"历史"标签，可以查看所有已成交和已取消的订单记录。</div>
          </div>
        </div>

        <!-- 底部操作按钮 -->
        <div class="action-bar">
          <button class="action-btn" @click="goToFaq">📚 查看更多FAQ</button>
          <button class="action-btn" @click="goToContact">💬 联系客服</button>
        </div>

        <!-- 底部安全区域 -->
        <div class="bottom-safe"></div>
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

// 删 currentTime '15:45' / signalStrength '72' 假状态栏 (零引用死代码).
const goBack = () => {
  safeBack(router, route.name as string)
}

const openSearch = () => {
  router.push('/search')
}

const goToFaq = () => {
  router.push('/faq')
}

const goToContact = () => {
  // 工单/客服系统已删除 — 改为反馈页, 用户提交问题给团队人工跟进.
  router.push('/feedback/submit')
}
</script>

<style scoped>
.scope-help-orders .phone {
  background: var(--color-bg);
  min-height: 100%;
  max-width: 380px;
  margin: 0 auto;
}

.scope-help-orders .status {
  height: var(--button-height-sm);
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 var(--space-xs) var(--space-xxs);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.scope-help-orders .content {
  padding: var(--space-sm) var(--space-sm) var(--space-2xl);
}

.scope-help-orders .topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-md);
}

.scope-help-orders .topbar .left {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.scope-help-orders .back {
  font-size: var(--font-size-3xl);
  font-weight: 900;
  color: var(--color-text);
  padding: var(--space-xxs) var(--space-xs);
  border-radius: var(--radius-sm);
  cursor: pointer;
  user-select: none;
}

.scope-help-orders .back:active {
  background: var(--color-soft);
}

.scope-help-orders .title {
  font-size: var(--font-size-2xl);
  font-weight: 900;
  color: var(--color-text);
}

.scope-help-orders .top-icons {
  display: flex;
  gap: var(--space-md);
  font-size: var(--font-size-2xl);
  font-weight: 700;
  color: var(--color-text);
}

.scope-help-orders .top-icons span {
  cursor: pointer;
  user-select: none;
  padding: var(--space-xxs);
  border-radius: var(--radius-sm);
}

.scope-help-orders .top-icons span:active {
  background: var(--color-soft);
}

.scope-help-orders .intro {
  background: var(--color-soft);
  border-radius: var(--radius-xl);
  padding: var(--space-md) var(--space-md) var(--space-sm);
  margin-bottom: var(--space-md);
}

.scope-help-orders .intro .label {
  font-size: var(--font-size-md);
  color: var(--color-sub);
  font-weight: 700;
  margin-bottom: var(--space-xs);
}

.scope-help-orders .intro .big {
  font-size: var(--font-size-xl);
  font-weight: 900;
  color: var(--color-text);
  margin-bottom: var(--space-xs);
  line-height: 1.3;
}

.scope-help-orders .intro .sub {
  font-size: var(--font-size-md);
  color: var(--color-sub);
  line-height: 1.4;
}

.scope-help-orders .card {
  background: var(--color-card);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-xl);
  padding: var(--space-md) var(--space-md) var(--space-md);
  margin-bottom: var(--space-md);
}

.scope-help-orders .card-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  color: var(--color-text);
  margin-bottom: var(--space-sm);
}

.scope-help-orders .help-item {
  margin-bottom: var(--space-md);
}

.scope-help-orders .help-item:last-child {
  margin-bottom: 0;
}

.scope-help-orders .help-q {
  font-size: var(--font-size-md);
  font-weight: 900;
  color: var(--color-text);
  margin-bottom: var(--space-xs);
}

.scope-help-orders .help-a {
  font-size: var(--font-size-md);
  color: var(--color-sub);
  line-height: 1.5;
}

.scope-help-orders .action-bar {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-sm);
  margin-top: var(--space-lg);
}

.scope-help-orders .action-btn {
  background: var(--color-soft);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-lg);
  padding: var(--space-sm);
  font-size: var(--font-size-md);
  font-weight: 900;
  color: var(--color-text);
  cursor: pointer;
  user-select: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs);
}

.scope-help-orders .action-btn:active {
  background: var(--color-line);
}

.scope-help-orders .bottom-safe {
  height: var(--space-2xl);
}
</style>