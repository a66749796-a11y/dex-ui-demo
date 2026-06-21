<template>
  <div class="scope-announcement_static_v1">
    <div class="phone">
      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" 
                 @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title" 
                 @click="onTitleClick">公告</div>
          </div>
          <div class="top-icons">
            <span class="search-icon" 
                  @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          </div>
        </div>

        <!-- 公告列表 -->
        <div class="list" 
             @click="onListClick">
          <!-- 第一个公告（最新公告） -->
          <div class="item" 
               @click="onItemClick(1)">
            <div class="item-head" 
                 @click="onItemHeadClick(1)">
              <div class="item-head-content" 
                   @click.stop="onItemHeadContentClick(1)">
                <div class="item-title" 
                     @click.stop="onItemTitleClick(1)">比特币主网与交易区流转说明</div>
                <div class="item-sub" 
                     @click.stop="onItemSubClick(1)">{{ daysAgoStr(0) }} · 官方公告</div>
              </div>
              <div class="tag" 
                   @click.stop="onTagClick(1)">{{ t('common.latest') }}</div>
            </div>
            <div class="line" 
                 @click="onLineClick(1)"></div>
            <div class="item-content" 
                 @click="onItemContentClick(1)">
              <div class="content-text" 
                   @click.stop="onContentTextClick(1)">
                转入交易与提回主网流程已优化，首次转入会自动建立交易通道，后续无需再次单独操作。
              </div>
            </div>
          </div>

          <!-- 第二个公告 -->
          <div class="item" 
               @click="onItemClick(2)">
            <div class="item-head" 
                 @click="onItemHeadClick(2)">
              <div class="item-head-content" 
                   @click.stop="onItemHeadContentClick(2)">
                <div class="item-title" 
                     @click.stop="onItemTitleClick(2)">DEX 页面结构调整通知</div>
                <div class="item-sub" 
                     @click.stop="onItemSubClick(2)">{{ daysAgoStr(1) }} · 产品更新</div>
              </div>
              <div class="item-right" 
                   @click.stop="onItemRightViewClick(2)">{{ t('me.action.view') }}</div>
            </div>
          </div>

          <!-- 第三个公告 -->
          <div class="item" 
               @click="onItemClick(3)">
            <div class="item-head" 
                 @click="onItemHeadClick(3)">
              <div class="item-head-content" 
                   @click.stop="onItemHeadContentClick(3)">
                <div class="item-title" 
                     @click.stop="onItemTitleClick(3)">铭文资产展示规则更新</div>
                <div class="item-sub" 
                     @click.stop="onItemSubClick(3)">{{ daysAgoStr(2) }} · 市场公告</div>
              </div>
              <div class="item-right" 
                   @click.stop="onItemRightViewClick(3)">{{ t('me.action.view') }}</div>
            </div>
          </div>

          <!-- 第四个公告 -->
          <div class="item" 
               @click="onItemClick(4)">
            <div class="item-head" 
                 @click="onItemHeadClick(4)">
              <div class="item-head-content" 
                   @click.stop="onItemHeadContentClick(4)">
                <div class="item-title" 
                     @click.stop="onItemTitleClick(4)">订单与账单页面上线</div>
                <div class="item-sub" 
                     @click.stop="onItemSubClick(4)">{{ daysAgoStr(3) }} · 系统公告</div>
              </div>
              <div class="item-right" 
                   @click.stop="onItemRightViewClick(4)">{{ t('me.action.view') }}</div>
            </div>
          </div>
        </div>
      </div>
      <!-- 底部导航由 App.vue 全局 TabBar 提供 -->
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useT } from '@/i18n'

// daysAgoStr(n) 返 'YYYY-MM-DD' 代表 n 天前. 原页硬编码 2026-04-13 / 04-12 / 04-11 / 04-10 死时间,
// 改动态计算 (当前 原、昨、前2、前3 天) 避免过期 — 后端公告 API 上线后改为真接.
function daysAgoStr(n: number): string {
  const d = new Date(Date.now() - n * 86_400_000)
  return d.toISOString().slice(0, 10)
}

const { t } = useT()






const router = useRouter()
const route = useRoute()

// 页面导航方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const openSearch = () => {
}

const navigateTo = (routeName: string) => {
  router.push({ name: routeName })
}

const onItemClick = (itemId: number) => {
  // 这里可以添加查看公告详情的逻辑
}

// 状态栏交互

// 顶部标题栏交互

// 列表区域交互

// 公告项通用交互

// 第一个公告特有交互

// 其他公告特有交互

// 底部导航栏交互

// noop handlers (auto-generated)
const onContentTextClick = (_a: any) => {}
const onItemContentClick = (_a: any) => {}
const onItemHeadClick = (_a: any) => {}
const onItemHeadContentClick = (_a: any) => {}
const onItemRightViewClick = (_a: any) => {}
const onItemSubClick = (_a: any) => {}
const onItemTitleClick = (_a: any) => {}
const onLineClick = (_a: any) => {}
const onListClick = () => {}
const onTagClick = (_a: any) => {}
const onTitleClick = () => {}
</script>

<style scoped>
.scope-announcement_static_v1 {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --green: #19c37d;
  --red: #f45b73;
  --blue: #F7931A;
}

.scope-announcement_static_v1 * {
  box-sizing: border-box;
}

.scope-announcement_static_v1 {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-announcement_static_v1 .phone {
  width: 390px;
  min-height: 844px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
  position: relative;
}

/* 状态栏 */
.scope-announcement_static_v1 .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

.scope-announcement_static_v1 .status .time-status,
.scope-announcement_static_v1 .status .signal-status {
  cursor: pointer;
  transition: all 0.2s;
  padding: 4px 8px;
  border-radius: 8px;
}

.scope-announcement_static_v1 .status .time-status:hover,
.scope-announcement_static_v1 .status .signal-status:hover {
  background: rgba(0, 0, 0, 0.05);
  transform: translateY(-2px);
}

.scope-announcement_static_v1 .content {
  padding: 0 16px 104px;
}

/* 顶部标题栏 */
.scope-announcement_static_v1 .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-announcement_static_v1 .topbar .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-announcement_static_v1 .back {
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

.scope-announcement_static_v1 .back:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-announcement_static_v1 .title {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  letter-spacing: -0.5px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-announcement_static_v1 .title:hover {
  color: var(--blue);
}

.scope-announcement_static_v1 .top-icons {
  display: flex;
  gap: 14px;
  font-size: var(--font-size-2xl);
  color: #333;
}

.scope-announcement_static_v1 .search-icon {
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

.scope-announcement_static_v1 .search-icon:hover {
  background: var(--line);
  transform: translateY(-2px);
}

/* 公告列表 */
.scope-announcement_static_v1 .list {
  margin-top: 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-announcement_static_v1 .list:hover {
  transform: translateY(-2px);
}

.scope-announcement_static_v1 .item {
  background: var(--card);
  border-radius: 12px;
  border: 1px solid var(--line);
  padding: 10px 12px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-announcement_static_v1 .item:hover {
  border-color: var(--blue);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.08);
  transform: translateY(-4px);
}

.scope-announcement_static_v1 .item-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-announcement_static_v1 .item-head:hover {
  transform: translateY(-2px);
}

.scope-announcement_static_v1 .item-head-content {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-announcement_static_v1 .item-head-content:hover {
  transform: translateX(4px);
}

.scope-announcement_static_v1 .item-title {
  font-size: var(--font-size-lg);
  font-weight: 800;
  line-height: 1.2;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-announcement_static_v1 .item-title:hover {
  color: var(--blue);
}

.scope-announcement_static_v1 .item-sub {
  font-size: var(--font-size-sm);
  color: var(--sub);
  margin-top: 4px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-announcement_static_v1 .item-sub:hover {
  color: var(--blue);
}

.scope-announcement_static_v1 .tag {
  background: #edf9ef;
  color: #28b86d;
  font-size: 10px;
  font-weight: 700;
  padding: 3px 7px;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-announcement_static_v1 .tag:hover {
  background: #d8f2de;
  transform: scale(1.1);
}

.scope-announcement_static_v1 .item-right {
  font-size: var(--font-size-md);
  color: var(--sub);
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-announcement_static_v1 .item-right:hover {
  color: var(--blue);
  transform: scale(1.1);
}

.scope-announcement_static_v1 .line {
  height: 1px;
  background: #F5F5F5;
  margin: 14px 0;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-announcement_static_v1 .line:hover {
  background: var(--line);
  height: 2px;
}

.scope-announcement_static_v1 .item-content {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-announcement_static_v1 .item-content:hover {
  transform: translateY(-2px);
}

.scope-announcement_static_v1 .content-text {
  font-size: var(--font-size-sm);
  line-height: 1.5;
  color: #5b6470;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-announcement_static_v1 .content-text:hover {
  color: var(--blue);
}

/* 底部导航栏 */
.scope-announcement_static_v1 .bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 82px;
  background: #fff;
  border-top: 1px solid var(--line);
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  align-items: center;
  padding-top: 4px;
}

.scope-announcement_static_v1 .nav-item {
  text-align: center;
  color: #949ba8;
  font-size: var(--font-size-md);
  cursor: pointer;
  transition: all 0.2s;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
}

.scope-announcement_static_v1 .nav-item:hover {
  color: var(--blue);
  transform: translateY(-4px);
}

.scope-announcement_static_v1 .nav-item.active {
  color: #111;
  font-weight: 700;
}

.scope-announcement_static_v1 .nav-item.active:hover {
  color: var(--blue);
}

.scope-announcement_static_v1 .nav-item .ico {
  font-size: var(--font-size-3xl);
  line-height: 1;
  margin-bottom: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-announcement_static_v1 .nav-item .ico:hover {
  transform: scale(1.2);
}

.scope-announcement_static_v1 .nav-item.trade .ico {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: var(--blue);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: -28px auto 6px;
  font-size: var(--font-size-4xl);
  box-shadow: 0 8px 18px rgba(247, 147, 26, 0.28);
  cursor: pointer;
  transition: all 0.2s;
}

.scope-announcement_static_v1 .nav-item.trade .ico:hover {
  background: #C76E0A;
  transform: scale(1.1) translateY(-4px);
  box-shadow: 0 12px 24px rgba(247, 147, 26, 0.36);
}

.scope-announcement_static_v1 .nav-text {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-announcement_static_v1 .nav-text:hover {
  color: var(--blue);
  transform: translateY(-2px);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .scope-announcement_static_v1 .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-announcement_static_v1 .content {
    padding: 10px 14px 100px;
  }
  
  .scope-announcement_static_v1 .topbar .title {
    font-size: var(--font-size-3xl);
  }
  
  .scope-announcement_static_v1 .item-title {
    font-size: var(--font-size-lg);
  }
  
  .scope-announcement_static_v1 .item-sub {
    font-size: var(--font-size-sm);
  }
  
  .scope-announcement_static_v1 .content-text {
    font-size: var(--font-size-md);
  }
  
  .scope-announcement_static_v1 .bottom {
    height: 76px;
  }
  
  .scope-announcement_static_v1 .nav-item.trade .ico {
    width: 56px;
    height: 56px;
    margin: -26px auto 6px;
    font-size: var(--font-size-4xl);
  }
  
  .scope-announcement_static_v1 .nav-item .ico {
    font-size: var(--font-size-2xl);
  }
  
  .scope-announcement_static_v1 .nav-item {
    font-size: var(--font-size-sm);
  }
}
</style>
