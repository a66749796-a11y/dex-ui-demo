<template>
  <div class="scope-current_permissions_static_v1">
    <PullToRefresh :on-refresh="onPullRefresh">
    <div class="phone">

      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" 
                 @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title" 
                 @click="onTitleClick">{{ t('currentPerms.title') }}</div>
          </div>
          <div class="top-icons">
            <span class="search-icon" 
                  @click="openSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
            <span class="menu-icon" 
                  @click="openMenu">≣</span>
          </div>
        </div>

        <!-- 功能介绍卡片 -->
        <div class="intro" 
             @click="onIntroClick">
          <div class="label">{{ t('currentPerms.intro_label') }}</div>
          <div class="big">{{ t('currentPerms.intro_big') }}</div>
          <div class="sub">
            {{ t('currentPerms.intro_sub') }}
          </div>
        </div>

        <!-- 安全警告卡片 -->
        <div class="warn" 
             @click="onWarnClick">
          <div class="warn-text">
            {{ t('currentPerms.warn_text') }}
          </div>
        </div>

        <!-- 授权列表标题 -->
        <div class="section-title" 
             @click="onSectionTitleClick">
          <span class="section-text">{{ t('currentPerms.section_active') }}</span>
          <span class="right" 
                @click.stop="onRightCountClick">{{ t('currentPerms.total_n_items', { n: permissions.length }) }}</span>
        </div>

        <!-- 授权列表 -->
        <div class="list">
          <!-- DEX 交易区授权卡片 -->
          <div class="card" 
               @click="onCardClick('dex')">
            <div class="card-top">
              <div class="appbox">
                <div class="appicon">⇄</div>
                <div>
                  <div class="appname">{{ t('wallet.dex_trade_area') }}</div>
                  <div class="appsub">{{ t('currentPerms.dex_sub') }}</div>
                </div>
              </div>
              <div class="status-pill ok" 
                   @click.stop="onDexStatusClick">{{ t('common.normal') }}</div>
            </div>

            <div class="detail-grid">
              <div class="metric" 
                   @click="onMetricClick('dex', 'address')">
                <div class="label">{{ t('wallet.authorized_address') }}</div>
                <div class="value">bc1q7y...6v8n3r0</div>
              </div>
              <div class="metric" 
                   @click="onMetricClick('dex', 'lastUsed')">
                <div class="label">{{ t('wallet.recent_used') }}</div>
                <div class="value">2026-04-13 15:18</div>
              </div>
            </div>

            <div class="permissions" 
                 @click="onPermissionsClick('dex')">
              <div class="permissions-title" 
                   @click.stop="onPermissionsTitleClick('dex')">{{ t('wallet.auth_content') }}</div>
              <div class="perm" 
                   @click="onPermissionClick('dex', 'read')">
                <span class="dot" 
                      @click.stop="onDotClick('dex', 'read')"></span>
                <span class="perm-text" 
                      @click.stop="onPermissionTextClick('dex', 'read')">{{ t('currentPerms.perm_dex_read') }}</span>
              </div>
              <div class="perm" 
                   @click="onPermissionClick('dex', 'sign')">
                <span class="dot" 
                      @click.stop="onDotClick('dex', 'sign')"></span>
                <span class="perm-text" 
                      @click.stop="onPermissionTextClick('dex', 'sign')">{{ t('currentPerms.perm_dex_sign') }}</span>
              </div>
              <div class="perm" 
                   @click="onPermissionClick('dex', 'order')">
                <span class="dot" 
                      @click.stop="onDotClick('dex', 'order')"></span>
                <span class="perm-text" 
                      @click.stop="onPermissionTextClick('dex', 'order')">{{ t('currentPerms.perm_dex_order') }}</span>
              </div>
            </div>

            <div class="actions" 
                 @click="onActionsClick('dex')">
              <button class="btn light" 
                      @click="viewDetail('dex')">{{ t('common.view_detail') }}</button>
              <button class="btn red" 
                      @click="revokePermission('dex')">{{ t('wallet.revoke_auth') }}</button>
            </div>
          </div>

          <!-- 主网页授权卡片 -->
          <div class="card" 
               @click="onCardClick('mainnet')">
            <div class="card-top">
              <div class="appbox">
                <div class="appicon">⌂</div>
                <div>
                  <div class="appname">{{ t('currentPerms.mainnet_name') }}</div>
                  <div class="appsub">{{ t('currentPerms.mainnet_sub') }}</div>
                </div>
              </div>
              <div class="status-pill ok" 
                   @click.stop="onMainnetStatusClick">{{ t('common.normal') }}</div>
            </div>

            <div class="detail-grid">
              <div class="metric" 
                   @click="onMetricClick('mainnet', 'address')">
                <div class="label">{{ t('wallet.authorized_address') }}</div>
                <div class="value">bc1q7y...6v8n3r0</div>
              </div>
              <div class="metric" 
                   @click="onMetricClick('mainnet', 'lastUsed')">
                <div class="label">{{ t('wallet.recent_used') }}</div>
                <div class="value">2026-04-13 14:32</div>
              </div>
            </div>

            <div class="permissions" 
                 @click="onPermissionsClick('mainnet')">
              <div class="permissions-title" 
                   @click.stop="onPermissionsTitleClick('mainnet')">{{ t('wallet.auth_content') }}</div>
              <div class="perm" 
                   @click="onPermissionClick('mainnet', 'read')">
                <span class="dot" 
                      @click.stop="onDotClick('mainnet', 'read')"></span>
                <span class="perm-text" 
                      @click.stop="onPermissionTextClick('mainnet', 'read')">{{ t('currentPerms.perm_mainnet_read') }}</span>
              </div>
              <div class="perm" 
                   @click="onPermissionClick('mainnet', 'transfer')">
                <span class="dot" 
                      @click.stop="onDotClick('mainnet', 'transfer')"></span>
                <span class="perm-text" 
                      @click.stop="onPermissionTextClick('mainnet', 'transfer')">{{ t('currentPerms.perm_mainnet_transfer') }}</span>
              </div>
            </div>

            <div class="actions" 
                 @click="onActionsClick('mainnet')">
              <button class="btn light" 
                      @click="viewDetail('mainnet')">{{ t('common.view_detail') }}</button>
              <button class="btn red" 
                      @click="revokePermission('mainnet')">{{ t('wallet.revoke_auth') }}</button>
            </div>
          </div>
        </div>
      </div>

      <!-- DApp 授权列表 (真实数据, useDappPermissionStore) -->
      <div class="section-title">
        <span class="section-text">{{ t('wallet_mgr.connected_dapps') }}</span>
        <span class="right">{{ t('currentPerms.dapp_count_unit', { n: dappPermissions.length }) }}</span>
      </div>

      <EmptyState
        v-if="dappPermissions.length === 0"
        preset="list"
        :title="t('currentPerms.dapp_empty_title')"
        :desc="t('currentPerms.dapp_empty_desc')"
      />

      <div v-else class="list">
        <div
          v-for="p in dappPermissions"
          :key="p.origin"
          class="card">
          <div class="card-top">
            <div class="appbox">
              <div class="appicon" :style="{ background: faviconColor(p.origin) }">
                {{ originLetter(p.origin) }}
              </div>
              <div>
                <div class="appname">{{ p.name || domainOf(p.origin) }}</div>
                <div class="appsub">{{ p.origin }}</div>
              </div>
            </div>
            <span class="status">{{ t('currentPerms.dapp_perm_count', { n: p.capabilities.length }) }}</span>
          </div>

          <div class="permissions">
            <div v-for="cap in p.capabilities" :key="cap" class="perm-item">
              <span class="dot"></span>
              <span class="perm-text">{{ capLabel(cap) }}</span>
            </div>
          </div>

          <div class="time">
            {{ t('currentPerms.granted_at', { date: formatDate(p.grantedAt), rel: formatRelative(p.lastUsedAt) }) }}
          </div>

          <div class="actions">
            <button class="btn red" @click="revokeDapp(p.origin)">{{ t('wallet.revoke_auth') }}</button>
          </div>
        </div>
      </div>

      <!-- 底部按钮栏 -->
      <div class="bottom">
        <button class="footbtn primary"
                @click="manageAllPermissions">{{ t('currentPerms.manage_all') }}</button>
      </div>
    </div>
    </PullToRefresh>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { fmtDate } from '../utils/intlDate'
import { useDappPermissionStore, type DappCapability } from '../stores/useDappPermissionStore'
import { toast } from '../stores/useToastStore'
import EmptyState from '@/components/EmptyState.vue'
import PullToRefresh from '@/components/PullToRefresh.vue'
import { useModal } from '@/composables/useModal'
import { useT } from '@/i18n'

const { t } = useT()


const modal = useModal()




const router = useRouter()
const route = useRoute()

const dappPermStore = useDappPermissionStore()
const dappPermissions = computed(() => dappPermStore.list)

// 响应式状态 (老 mock 数据保留)
// Computed for locale reactivity
const permissions = computed(() => [
  { id: 'dex', name: t('currentPerms.dex_name'), status: t('currentPerms.status_normal') },
  { id: 'mainnet', name: t('currentPerms.mainnet_name'), status: t('currentPerms.status_normal') },
])

async function onPullRefresh() {
  // 真实授权列表来自 localStorage, 重新加载即可同步跨 tab 修改
  dappPermStore.reload()
}

// === DApp 真实授权 helpers ===

async function revokeDapp(origin: string) {
  const ok = await modal.confirmSimple({
    title: t('currentPerms.revoke_dialog_title'),
    message: t('currentPerms.revoke_dialog_msg', { domain: domainOf(origin) }),
    confirmText: t('currentPerms.revoke_confirm'),
    danger: true,
  })
  if (!ok) return
  dappPermStore.revoke(origin)
  toast.success(t('currentPerms.toast_revoked', { domain: domainOf(origin) }))
}

function domainOf(origin: string): string {
  try { return new URL(origin).hostname } catch { return origin }
}

function originLetter(origin: string): string {
  const d = domainOf(origin)
  return d.charAt(0).toUpperCase() || '?'
}

function faviconColor(origin: string): string {
  // 用 origin 哈希出固定颜色
  let h = 0
  for (let i = 0; i < origin.length; i++) h = (h << 5) - h + origin.charCodeAt(i)
  const hue = Math.abs(h) % 360
  return `linear-gradient(135deg, hsl(${hue}, 65%, 55%), hsl(${(hue + 30) % 360}, 65%, 65%))`
}

function capLabel(cap: DappCapability): string {
  const map: Record<DappCapability, string> = {
    accounts: t('currentPerms.cap_accounts'),
    sign: t('currentPerms.cap_sign'),
    'auto-sign': t('currentPerms.cap_autosign'),
  }
  return map[cap] ?? cap
}

function formatDate(ts: number): string {
  // : 跟随 locale
  return fmtDate(ts)
}

function formatRelative(ts: number): string {
  const min = Math.floor((Date.now() - ts) / 60_000)
  if (min < 1) return t('currentPerms.rel_just_now')
  if (min < 60) return t('currentPerms.rel_min_ago', { n: min })
  const hr = Math.floor(min / 60)
  if (hr < 24) return t('currentPerms.rel_hour_ago', { n: hr })
  const day = Math.floor(hr / 24)
  if (day < 30) return t('currentPerms.rel_day_ago', { n: day })
  return formatDate(ts)
}

// 方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const openSearch = () => {
}

const openMenu = () => {
}

const viewDetail = (_appId: string) => {
  toast.info(t('currentPerms.toast_detail_wip'))
}

const revokePermission = (appId: string) => {
  // 显示确认模态框
  showRevokeConfirm.value = { show: true, appId }
}


const manageAllPermissions = () => {
  // 批量管理功能开发中, 当前页已展示所有授权; 给用户友好提示
  toast.info(t('currentPerms.toast_batch_wip'), 3200)
}

// 交互事件处理

// 模态框状态
const showRevokeConfirm = ref({ show: false, appId: '' })

// noop handlers (auto-generated)
// : 所有 click handler 改 vararg 接收, 修 pre-existing TS 类型 error.
const onActionsClick = (..._args: any[]) => {}
const onCardClick = (..._args: any[]) => {}
const onDexStatusClick = () => {}
const onDotClick = (..._args: any[]) => {}
const onIntroClick = () => {}
const onMainnetStatusClick = () => {}
const onMetricClick = (..._args: any[]) => {}
const onPermissionClick = (..._args: any[]) => {}
const onPermissionTextClick = (..._args: any[]) => {}
const onPermissionsClick = (..._args: any[]) => {}
const onPermissionsTitleClick = (..._args: any[]) => {}
const onRightCountClick = () => {}
const onSectionTitleClick = () => {}
const onTitleClick = () => {}
const onWarnClick = () => {}
</script>

<style scoped>
.scope-current_permissions_static_v1 {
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
}

.scope-current_permissions_static_v1 * {
  box-sizing: border-box;
}

.scope-current_permissions_static_v1 {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-current_permissions_static_v1 .phone {
  width: 390px;
  min-height: 844px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

.scope-current_permissions_static_v1 .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

.scope-current_permissions_static_v1 .content {
  padding: 10px 16px 104px;
}

/* 顶部标题栏 */
.scope-current_permissions_static_v1 .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-current_permissions_static_v1 .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-current_permissions_static_v1 .back {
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

.scope-current_permissions_static_v1 .back:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-current_permissions_static_v1 .title {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  letter-spacing: -0.5px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-current_permissions_static_v1 .title:hover {
  color: var(--blue);
}

.scope-current_permissions_static_v1 .top-icons {
  display: flex;
  gap: 14px;
  font-size: var(--font-size-2xl);
  color: #333;
}

.scope-current_permissions_static_v1 .search-icon,
.scope-current_permissions_static_v1 .menu-icon {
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

.scope-current_permissions_static_v1 .search-icon:hover,
.scope-current_permissions_static_v1 .menu-icon:hover {
  background: var(--line);
  transform: translateY(-2px);
}

/* 功能介绍卡片 */
.scope-current_permissions_static_v1 .intro {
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

.scope-current_permissions_static_v1 .intro:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.scope-current_permissions_static_v1 .intro .label {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-current_permissions_static_v1 .intro .big {
  margin-top: 10px;
  font-size: var(--font-size-4xl);
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -0.5px;
}

.scope-current_permissions_static_v1 .intro .sub {
  margin-top: 10px;
  font-size: var(--font-size-md);
  line-height: 1.6;
  color: var(--sub);
}

/* 安全警告卡片 */
.scope-current_permissions_static_v1 .warn {
  margin-top: 16px;
  background: var(--warn);
  border: 1px solid var(--warnline);
  border-radius: 18px;
  padding: 14px 16px;
  color: #5f6876;
  font-size: var(--font-size-md);
  line-height: 1.65;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-current_permissions_static_v1 .warn:hover {
  background: #fff1f3;
  border-color: #f5c8d2;
  transform: translateY(-2px);
}

/* 授权列表标题 */
.scope-current_permissions_static_v1 .section-title {
  margin-top: 22px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: var(--font-size-lg);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-current_permissions_static_v1 .section-title:hover {
  color: var(--blue);
}

.scope-current_permissions_static_v1 .section-title .right {
  color: var(--sub);
  font-size: var(--font-size-md);
  font-weight: 700;
}

/* 授权列表 */
.scope-current_permissions_static_v1 .list {
  margin-top: 12px;
}

.scope-current_permissions_static_v1 .card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px 18px 14px;
  margin-bottom: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-current_permissions_static_v1 .card:hover {
  border-color: var(--blue);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.08);
  transform: translateY(-4px);
}

.scope-current_permissions_static_v1 .card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.scope-current_permissions_static_v1 .appbox {
  display: flex;
  align-items: center;
  gap: 12px;
}

.scope-current_permissions_static_v1 .appicon {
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

.scope-current_permissions_static_v1 .appicon:hover {
  background: var(--line);
  transform: scale(1.1);
}

.scope-current_permissions_static_v1 .appname {
  font-size: var(--font-size-xl);
  font-weight: 900;
  line-height: 1.15;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-current_permissions_static_v1 .appname:hover {
  color: var(--blue);
}

.scope-current_permissions_static_v1 .appsub {
  margin-top: 6px;
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-current_permissions_static_v1 .status-pill {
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

.scope-current_permissions_static_v1 .status-pill.ok {
  background: #edf9ef;
  color: #28b86d;
}

.scope-current_permissions_static_v1 .status-pill.ok:hover {
  background: #d8f0de;
  transform: translateY(-2px);
}

/* 详细网格 */
.scope-current_permissions_static_v1 .detail-grid {
  margin-top: 16px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 18px;
}

.scope-current_permissions_static_v1 .metric {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-current_permissions_static_v1 .metric:hover {
  background: var(--soft);
  border-radius: 12px;
  padding: 8px 12px;
  margin: -8px -12px 0 -12px;
}

.scope-current_permissions_static_v1 .metric .label {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 6px;
}

.scope-current_permissions_static_v1 .metric .value {
  font-size: var(--font-size-lg);
  font-weight: 800;
  line-height: 1.45;
  word-break: break-all;
}

/* 权限列表 */
.scope-current_permissions_static_v1 .permissions {
  margin-top: 14px;
  background: #FAFAFA;
  border: 1px solid #edf1f5;
  border-radius: 18px;
  padding: 12px 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-current_permissions_static_v1 .permissions:hover {
  background: #F5F5F5;
  border-color: #e1e7ee;
}

.scope-current_permissions_static_v1 .permissions-title {
  font-size: var(--font-size-md);
  font-weight: 900;
  margin-bottom: 8px;
}

.scope-current_permissions_static_v1 .perm {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--font-size-md);
  color: #4d5663;
  padding: 6px 0;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-current_permissions_static_v1 .perm:hover {
  background: #fff;
  border-radius: 8px;
  padding: 6px 10px;
  margin: -6px -10px 0 -10px;
}

.scope-current_permissions_static_v1 .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--green);
  flex: none;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-current_permissions_static_v1 .dot:hover {
  transform: scale(1.5);
}

/* 操作按钮 */
.scope-current_permissions_static_v1 .actions {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.scope-current_permissions_static_v1 .btn {
  height: 40px;
  padding: 0 14px;
  border: none;
  border-radius: 12px;
  font-size: var(--font-size-md);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-current_permissions_static_v1 .btn:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12);
}

.scope-current_permissions_static_v1 .btn.light {
  background: var(--soft);
  color: #333;
}

.scope-current_permissions_static_v1 .btn.light:hover {
  background: var(--line);
}

.scope-current_permissions_static_v1 .btn.red {
  background: #111;
  color: #fff;
}

.scope-current_permissions_static_v1 .btn.red:hover {
  background: #333;
  transform: translateY(-4px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.2);
}

/* 底部按钮栏 */
.scope-current_permissions_static_v1 .bottom {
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

.scope-current_permissions_static_v1 .footbtn {
  height: 52px;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-xl);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-current_permissions_static_v1 .footbtn:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);
}

.scope-current_permissions_static_v1 .footbtn.light {
  background: var(--soft);
  color: #333;
}

.scope-current_permissions_static_v1 .footbtn.light:hover {
  background: var(--line);
}

.scope-current_permissions_static_v1 .footbtn.primary {
  background: var(--blue);
  color: #fff;
}

.scope-current_permissions_static_v1 .footbtn.primary:hover {
  background: #C76E0A;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.12);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .scope-current_permissions_static_v1 .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-current_permissions_static_v1 .content {
    padding: 10px 14px 100px;
  }
  
  .scope-current_permissions_static_v1 .topbar .title {
    font-size: var(--font-size-3xl);
  }
  
  .scope-current_permissions_static_v1 .intro .big {
    font-size: var(--font-size-3xl);
  }
  
  .scope-current_permissions_static_v1 .appicon {
    width: 42px;
    height: 42px;
    font-size: var(--font-size-xl);
  }
  
  .scope-current_permissions_static_v1 .appname {
    font-size: var(--font-size-lg);
  }
  
  .scope-current_permissions_static_v1 .detail-grid {
    gap: 12px 16px;
  }
  
  .scope-current_permissions_static_v1 .metric .value {
    font-size: var(--font-size-md);
  }
  
  .scope-current_permissions_static_v1 .footbtn {
    height: 48px;
    font-size: var(--font-size-lg);
  }
  
  .scope-current_permissions_static_v1 .bottom {
    grid-template-columns: 110px 1fr;
  }
}
</style>
