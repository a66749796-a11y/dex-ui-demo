<template>
  <div class="ann-detail">
    <!-- 顶部栏 (固定) -->
    <div class="ann-topbar">
      <div class="ann-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
      <div class="ann-topbar-title">公告详情</div>
      <div class="ann-topbar-actions">
        <span @click="shareAnnouncement">↗</span>
        <span @click="toggleFavorite">{{ isFav ? '★' : '☆' }}</span>
      </div>
    </div>

    <!-- 可滚动内容区 -->
    <div class="ann-scroll">
    <!-- 头部卡片 -->
    <div class="ann-hero">
      <div class="ann-hero-badge">官方公告</div>
      <div class="ann-hero-title">比特币主网与交易区流转说明更新</div>
      <div class="ann-hero-meta">
        <span>{{ daysAgoStr(0) }} 10:30</span>
        <span>·</span>
        <span>官方发布</span>
        <span>·</span>
        <span>12,438 阅读</span>
      </div>
    </div>

    <!-- 文章正文 -->
    <div class="ann-body">
      <div class="ann-section">
        <div class="ann-h2">公告摘要</div>
        <p>为了让主网资产进入交易区的路径更清晰，当前版本已优化"转入交易"和"提回主网"的页面结构，并新增更明确的自托管说明。</p>
      </div>

      <div class="ann-section">
        <div class="ann-h2">本次更新内容</div>
        <ul>
          <li>首次转入时的流程说明更明确，强调自动建立交易通道。</li>
          <li>主网页增加"一键转入自托管交易区"和"一键提回主网"入口。</li>
          <li>资产、订单、账单等页面的结构做了统一整理，便于后续整套联动。</li>
        </ul>
      </div>

      <div class="ann-section">
        <div class="ann-h2">用户需要注意</div>
        <p>主网钱包和交易区相关页面都保持"自托管"的表达方式，页面中的导入密钥、钱包管理、签名授权等功能仅用于钱包管理与操作确认，不代表资产托管给平台。</p>
        <div class="ann-callout">
          <div class="ann-callout-icon">💡</div>
          <div>
            <div class="ann-callout-title">补充说明</div>
            <div class="ann-callout-text">后续如果继续增加页面联动或调整小接口，只要项目结构模块化，一般不需要整套重做，可以继续做局部修改与增量维护。</div>
          </div>
        </div>
      </div>

      <div class="ann-section">
        <div class="ann-h2">版本信息</div>
        <div class="ann-version-grid">
          <div class="ann-ver-item">
            <div class="ann-ver-label">当前版本</div>
            <div class="ann-ver-value">v1.2.0</div>
          </div>
          <div class="ann-ver-item">
            <div class="ann-ver-label">上一版本</div>
            <div class="ann-ver-value">v1.1.5</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 相关公告 -->
    <div class="ann-related">
      <div class="ann-h2" style="padding: 0 16px;">相关公告</div>
      <div class="ann-related-item" @click="$router.push('/announcement/detail')">
        <div>
          <div class="ann-related-title">DEX 页面结构调整通知</div>
          <div class="ann-related-sub">{{ daysAgoStr(1) }} · 产品更新</div>
        </div>
        <span class="ann-arrow">›</span>
      </div>
      <div class="ann-related-item" @click="$router.push('/announcement/detail')">
        <div>
          <div class="ann-related-title">铭文资产展示规则更新</div>
          <div class="ann-related-sub">{{ daysAgoStr(2) }} · 市场公告</div>
        </div>
        <span class="ann-arrow">›</span>
      </div>
    </div>

    </div>

    <!-- 底部操作 (贴底) -->
    <div class="ann-bottom">
      <button class="ann-btn-outline" @click="goBack">{{ t('nav.back') }}</button>
      <button class="ann-btn-primary" @click="shareAnnouncement">分享公告</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { haptic } from '@/utils/haptic'
import { useT } from '@/i18n'

// daysAgoStr(n): 'YYYY-MM-DD' 代表 n 天前. 原页硬编码 2026-04-13 等死时间, 改动态计算 — 后端 API 上线后改为真接.
function daysAgoStr(n: number): string {
  const d = new Date(Date.now() - n * 86_400_000)
  return d.toISOString().slice(0, 10)
}

const { t } = useT()





const router = useRouter()
const route = useRoute()
const isFav = ref(false)

const goBack = () => { haptic.tap(); safeBack(router, route.name as string) }
const shareAnnouncement = () => { haptic.tap() }
const toggleFavorite = () => { haptic.tap(); isFav.value = !isFav.value }
</script>

<style scoped>
.ann-detail {
  display: flex;
  flex-direction: column;
  /* 填满 .page-wrap 滚动容器 */
  min-height: 100%;
  background: var(--color-bg, #F5F5F5);
}

/* === TopBar (固定顶部) === */
.ann-topbar {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 16px 8px; flex: none;
  background: var(--color-bg, #F5F5F5); z-index: 10;
}

/* === 内容区 (flex:1 撑满) === */
.ann-scroll {
  flex: 1;
  padding: 0 16px;
}
.ann-back {
  width: 36px; height: 36px; border-radius: 50%;
  background: var(--color-soft, #F5F5F5);
  display: flex; align-items: center; justify-content: center;
  font-size: 22px; font-weight: 900; cursor: pointer; flex: none;
}
.ann-back:active { background: var(--color-line, #EAECEF); }
.ann-topbar-title { font-size: 18px; font-weight: 900; flex: 1; }
.ann-topbar-actions { display: flex; gap: 10px; font-size: 20px; color: #555; }
.ann-topbar-actions span {
  width: 36px; height: 36px; border-radius: 50%;
  background: var(--color-soft, #F5F5F5);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
}
.ann-topbar-actions span:active { background: var(--color-line, #EAECEF); }

/* === Hero Card — 橘黄渐变 === */
.ann-hero {
  margin-top: 4px;
  background: linear-gradient(135deg, #F5F5F5 0%, #ffcc02 45%, #f5a623 100%);
  border-radius: 16px;
  padding: 18px 20px 16px;
  position: relative; overflow: hidden;
}
.ann-hero::after {
  content: ''; position: absolute; top: 0; left: -60%;
  width: 40%; height: 100%;
  background: linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.3) 50%, transparent 60%);
  animation: heroShimmer 5s ease-in-out infinite;
}
@keyframes heroShimmer { 0%,100%{left:-60%} 50%{left:120%} }
.ann-hero-badge {
  display: inline-block; padding: 3px 10px;
  background: rgba(0,0,0,0.08); border-radius: 999px;
  font-size: 11px; font-weight: 700; color: #1E2329;
}
.ann-hero-title {
  margin-top: 10px; font-size: 20px; font-weight: 900;
  line-height: 1.35; color: #1a1a1a;
}
.ann-hero-meta {
  margin-top: 10px; display: flex; flex-wrap: wrap; gap: 6px;
  font-size: 12px; color: rgba(0,0,0,0.45); font-weight: 500;
}

/* === Body === */
.ann-body {
  margin-top: 16px;
  background: #fff; border-radius: 16px;
  padding: 20px; border: 1px solid #EAECEF;
}
.ann-section { margin-top: 20px; }
.ann-section:first-child { margin-top: 0; }
.ann-h2 {
  font-size: 16px; font-weight: 900; color: #111;
  margin-bottom: 10px;
  padding-left: 10px; border-left: 3px solid #f5a623;
}
.ann-body p {
  font-size: 14px; line-height: 1.75; color: #444; margin: 0;
}
.ann-body ul {
  margin: 8px 0 0; padding-left: 20px; color: #444;
}
.ann-body li {
  font-size: 14px; line-height: 1.75; margin: 6px 0;
}

/* === Callout === */
.ann-callout {
  margin-top: 14px; display: flex; gap: 10px;
  background: #fffbf0; border: 1px solid #ffe0a0;
  border-radius: 12px; padding: 12px 14px;
}
.ann-callout-icon { font-size: 20px; flex: none; }
.ann-callout-title { font-size: 13px; font-weight: 800; color: #8a5a00; }
.ann-callout-text { font-size: 12px; line-height: 1.6; color: #6b5a3a; margin-top: 4px; }

/* === Version Grid === */
.ann-version-grid {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}
.ann-ver-item {
  background: var(--color-soft, #F5F5F5); border-radius: 12px;
  padding: 12px 14px;
}
.ann-ver-label { font-size: 12px; color: #707A8A; font-weight: 600; }
.ann-ver-value { font-size: 18px; font-weight: 900; color: #111; margin-top: 4px; }

/* === Related === */
.ann-related {
  margin-top: 16px;
  background: #fff; border-radius: 16px;
  padding: 16px 0; border: 1px solid #EAECEF;
}
.ann-related-item {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px; cursor: pointer;
  border-top: 1px solid #F5F5F5;
}
.ann-related-item:active { background: #F5F5F5; }
.ann-related-title { font-size: 14px; font-weight: 800; color: #111; }
.ann-related-sub { font-size: 12px; color: #707A8A; margin-top: 4px; }
.ann-arrow { color: #c0c6ce; font-size: 20px; font-weight: 700; }

/* === Bottom (贴底) === */
.ann-bottom {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  flex: none;
  background: var(--color-bg, #F5F5F5);
  border-top: 1px solid #EAECEF;
}
.ann-btn-outline, .ann-btn-primary {
  height: 44px; border-radius: 12px; font-size: 14px;
  font-weight: 700; cursor: pointer; border: none;
  transition: all 0.15s;
}
.ann-btn-outline {
  background: var(--color-soft, #F5F5F5); color: #333;
}
.ann-btn-outline:active { background: #e4e7ec; }
.ann-btn-primary {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%); color: #1E2329;
  box-shadow: 0 4px 12px rgba(245,166,35,0.25);
}
.ann-btn-primary:active { filter: brightness(0.95); }
</style>
