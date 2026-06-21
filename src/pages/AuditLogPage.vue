<!--
  AuditLogPage — 本地钱包审计日志查看 ( F3)

  每一条 sign/broadcast/send 事件都由 walletService 落本地 localStorage,
  本页提供:
    - 列表 (新 → 旧), 按日期分组
    - 过滤 (全部 / 成功 / 失败 / 某类操作)
    - 详情查看 (脱敏后元数据)
    - 清空 (带二次确认)
    - 导出 JSON (给客服 / 自己备份)

  所有数据仅在用户本机 localStorage, 不上传任何服务器.
-->
<template>
  <div class="al-page">
    <!-- 顶栏 -->
    <header class="al-top">
      <button class="al-back" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
      <h1 class="al-title">安全审计日志</h1>
      <div class="al-actions">
        <button class="al-icon-btn" :title="'导出 JSON'" @click="onExport" :disabled="entries.length === 0">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        </button>
        <button class="al-icon-btn" :title="'清空'" @click="onClear" :disabled="entries.length === 0">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>
        </button>
      </div>
    </header>

    <!-- 说明横条 -->
    <div class="al-banner">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      <span>仅存储在本机, 不上传任何服务器. 保留最近 500 条.</span>
    </div>

    <!-- 过滤 chips -->
    <div class="al-filter-bar">
      <div class="al-chip" :class="{ active: filterStatus === 'all' }" @click="filterStatus = 'all'">
        全部 ({{ entries.length }})
      </div>
      <div class="al-chip ok" :class="{ active: filterStatus === 'success' }" @click="filterStatus = 'success'">
        成功 ({{ successCount }})
      </div>
      <div class="al-chip fail" :class="{ active: filterStatus === 'failure' }" @click="filterStatus = 'failure'">
        失败 ({{ failureCount }})
      </div>
    </div>

    <!-- 列表 -->
    <div class="al-list" v-if="filtered.length > 0">
      <div class="al-group" v-for="g in groups" :key="g.date">
        <div class="al-date-label">{{ g.date }}</div>
        <div
          v-for="e in g.entries"
          :key="e.ts + '-' + e.category"
          class="al-row"
          :class="{ fail: e.status === 'failure' }"
          @click="openDetail(e)">
          <!-- 状态点 -->
          <div class="al-dot" :class="e.status === 'success' ? 'ok' : 'fail'"></div>
          <!-- 主体 -->
          <div class="al-row-main">
            <div class="al-row-top">
              <span class="al-category">{{ categoryLabel(e.category) }}</span>
              <span class="al-time">{{ timeOfDay(e.ts) }}</span>
            </div>
            <div class="al-summary">{{ e.summary }}</div>
            <div v-if="e.fromAddr" class="al-from">{{ e.fromAddr }}</div>
          </div>
          <!-- 箭头 -->
          <svg class="al-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>
    </div>

    <!-- 空 (统一 EmptyState) -->
    <EmptyState
      v-else
      preset="list"
      :title="filterStatus === 'all' ? '暂无审计记录' : '此过滤条件下无记录'"
      :desc="filterStatus === 'all' ? '完成首笔操作后会在此显示' : '换一个过滤标签试试'"
    />

    <!-- 详情 modal -->
    <div v-if="detailTarget" class="al-modal-mask" @click="detailTarget = null">
      <div class="al-modal" @click.stop>
        <div class="al-modal-handle"></div>
        <div class="al-modal-title">{{ categoryLabel(detailTarget.category) }}</div>
        <div class="al-modal-status" :class="detailTarget.status">
          {{ detailTarget.status === 'success' ? '成功' : '失败' }}
        </div>
        <div class="al-modal-row"><span>时间</span><span>{{ fullDate(detailTarget.ts) }}</span></div>
        <div class="al-modal-row"><span>摘要</span><span class="al-modal-value">{{ detailTarget.summary }}</span></div>
        <div v-if="detailTarget.fromAddr" class="al-modal-row">
          <span>发起地址</span><span class="al-mono">{{ detailTarget.fromAddr }}</span>
        </div>
        <div v-if="detailTarget.chainId" class="al-modal-row"><span>链</span><span>{{ detailTarget.chainId }}</span></div>
        <div v-if="detailTarget.detail" class="al-modal-detail">
          <div class="al-modal-detail-label">详情</div>
          <pre class="al-modal-detail-pre">{{ prettyJson(detailTarget.detail) }}</pre>
        </div>
        <button class="al-modal-close" @click="detailTarget = null">关闭</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import * as audit from '../services/auditLog'
import type { AuditEntry, AuditStatus } from '../services/auditLog'
import { toast } from '../stores/useToastStore'
import { useModal } from '../composables/useModal'
import EmptyState from '@/components/EmptyState.vue'

const modal = useModal()

const router = useRouter()
const route = useRoute()
const goBack = () => safeBack(router, route.name as string)

const entries = ref<AuditEntry[]>([])
const filterStatus = ref<'all' | AuditStatus>('all')
const detailTarget = ref<AuditEntry | null>(null)

function load() {
  entries.value = audit.list()
}

const successCount = computed(() => entries.value.filter(e => e.status === 'success').length)
const failureCount = computed(() => entries.value.filter(e => e.status === 'failure').length)

const filtered = computed<AuditEntry[]>(() => {
  if (filterStatus.value === 'all') return entries.value
  return entries.value.filter(e => e.status === filterStatus.value)
})

/** 按日分组 (同一天一个 group) */
const groups = computed(() => {
  const map = new Map<string, AuditEntry[]>()
  for (const e of filtered.value) {
    const key = dateKey(e.ts)
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(e)
  }
  return Array.from(map.entries()).map(([date, list]) => ({ date, entries: list }))
})

function dateKey(ts: number): string {
  const d = new Date(ts)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return '今天'
  const y = new Date(today); y.setDate(y.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return '昨天'
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function timeOfDay(ts: number): string {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
}

function fullDate(ts: number): string {
  return new Date(ts).toLocaleString('zh-CN', { hour12: false })
}

function categoryLabel(c: AuditEntry['category']): string {
  return audit.categoryLabel(c)
}

function prettyJson(obj: unknown): string {
  try {
    return JSON.stringify(obj, null, 2)
  } catch {
    return String(obj)
  }
}

function openDetail(e: AuditEntry) {
  detailTarget.value = e
}

function onExport() {
  const json = audit.exportJSON()
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `dex-audit-log-${Date.now()}.json`
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, 200)
  toast.success(`已导出 ${entries.value.length} 条记录`)
}

async function onClear() {
  // 修复 (Bug 23): native confirm 在 P3 阶段被要求统一替换为 useModal.confirm
  const ok = await modal.confirm({
    title: '清空审计记录',
    message: `确认清空全部 ${entries.value.length} 条审计记录? 此操作不可撤销.`,
    confirmText: '清空',
    cancelText: '取消',
    danger: true,
  })
  if (!ok) return
  audit.clearAll()
  load()
  toast.success('已清空')
}

onMounted(load)
</script>

<style scoped>
.al-page {
  min-height: 100vh;
  background: var(--bg, #F5F5F5);
  color: var(--text, #1a1a1a);
  padding-bottom: 40px;
}

.al-top {
  display: flex;
  align-items: center;
  padding: 12px 14px;
  gap: 10px;
  background: var(--card, #fff);
  border-bottom: 1px solid var(--line, #EAECEF);
  position: sticky; top: 0;
  z-index: 10;
}
.al-back, .al-icon-btn {
  border: 0; background: transparent; cursor: pointer;
  color: var(--text); padding: 4px; border-radius: 6px;
}
.al-back:hover, .al-icon-btn:hover { background: rgba(0,0,0,0.05); }
.al-icon-btn:disabled { opacity: 0.3; cursor: not-allowed; }
.al-title { font-size: 16px; font-weight: 700; flex: 1; margin: 0; }
.al-actions { display: flex; gap: 4px; }

.al-banner {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  font-size: 11px;
  color: var(--sub, #888);
  background: rgba(64, 135, 247, 0.06);
  border-bottom: 1px solid var(--line, #EAECEF);
}

.al-filter-bar {
  display: flex;
  gap: 8px;
  padding: 10px 14px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}
.al-chip {
  padding: 4px 12px;
  font-size: 12px;
  border-radius: 12px;
  background: var(--card, #fff);
  border: 1px solid var(--line, #EAECEF);
  cursor: pointer;
  white-space: nowrap;
}
.al-chip.active { background: #1a1a1a; color: #fff; border-color: #1a1a1a; }
.al-chip.ok.active { background: #19C37D; border-color: #19C37D; }
.al-chip.fail.active { background: #F45B73; border-color: #F45B73; }

.al-list { padding: 0 14px; }
.al-group { margin-bottom: 16px; }
.al-date-label {
  font-size: 11px;
  color: var(--sub, #888);
  padding: 8px 4px;
  font-weight: 600;
}

.al-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  background: var(--card, #fff);
  border-radius: 10px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: background 0.15s;
}
.al-row:hover { background: rgba(247, 147, 26, 0.04); }
.al-row.fail { background: rgba(244, 91, 115, 0.04); }

.al-dot {
  width: 8px; height: 8px; border-radius: 50%;
  flex-shrink: 0;
}
.al-dot.ok { background: #19C37D; }
.al-dot.fail { background: #F45B73; }

.al-row-main { flex: 1; min-width: 0; }
.al-row-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.al-category {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}
.al-time {
  font-size: 11px;
  color: var(--sub, #888);
  font-feature-settings: 'tnum' 1;
}
.al-summary {
  font-size: 12px;
  color: var(--sub, #888);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.al-from {
  font-size: 10px;
  color: var(--sub, #aaa);
  margin-top: 2px;
  font-family: 'SF Mono', Menlo, monospace;
}
.al-arrow { color: var(--sub, #ccc); flex-shrink: 0; }

/* 详情 modal */
.al-modal-mask {
  position: fixed; inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 100;
  display: flex;
  align-items: flex-end;
  animation: al-fade 0.2s;
}
@keyframes al-fade { from { opacity: 0 } to { opacity: 1 } }
.al-modal {
  width: 100%;
  max-height: 80vh;
  overflow-y: auto;
  background: var(--card, #fff);
  border-radius: 16px 16px 0 0;
  padding: 20px;
  animation: al-slide 0.25s ease-out;
}
@keyframes al-slide {
  from { transform: translateY(100%) }
  to { transform: translateY(0) }
}
.al-modal-handle {
  width: 40px; height: 4px;
  background: var(--line, #EAECEF);
  border-radius: 2px;
  margin: 0 auto 16px;
}
.al-modal-title { font-size: 18px; font-weight: 700; margin-bottom: 8px; }
.al-modal-status {
  display: inline-block;
  padding: 2px 10px;
  font-size: 11px;
  border-radius: 10px;
  margin-bottom: 14px;
}
.al-modal-status.success { background: rgba(25, 195, 125, 0.12); color: #19C37D; }
.al-modal-status.failure { background: rgba(244, 91, 115, 0.12); color: #F45B73; }

.al-modal-row {
  display: flex;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid var(--line, #EAECEF);
  font-size: 13px;
  gap: 12px;
}
.al-modal-row > span:first-child { color: var(--sub, #888); flex-shrink: 0; }
.al-modal-value {
  text-align: right;
  word-break: break-word;
}
.al-mono {
  font-family: 'SF Mono', Menlo, monospace;
  font-size: 12px;
}

.al-modal-detail { margin-top: 16px; }
.al-modal-detail-label {
  font-size: 12px;
  color: var(--sub, #888);
  margin-bottom: 6px;
}
.al-modal-detail-pre {
  background: var(--bg, #f5f5f5);
  border-radius: 8px;
  padding: 10px;
  font-size: 11px;
  font-family: 'SF Mono', Menlo, monospace;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 240px;
  overflow-y: auto;
}

.al-modal-close {
  width: 100%;
  margin-top: 20px;
  padding: 12px;
  background: var(--orange, #f7931a);
  color: #fff;
  border: 0;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
</style>
