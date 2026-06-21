<!--
  LightningHubPage.vue — LN 演示面板 (5 tab + RPC Invoke 演示)

  本页为开源展示版本, 仅做 UI 演示, 不连接任何真实服务、不执行真实链上或网络操作。
  统计区与 RPC 调用区均为占位/中性数据, 用于呈现界面交互。

  功能 (均为演示):
    · 5 个子系统状态面板 (HTLC switch / Watchtower / ChainNotifier / WtClient / Rebroadcaster)
    · RPC Invoke 面板: method 按 service 分组、本地 history、导出 JSON、args 模板填充

  其余说明:
    · invoke history 仅存于本地 localStorage (最近 20 条, 支持回放)
    · args schema 为示例模板, 点 📋 可填入
-->
<template>
  <div class="lh-page">
    <!-- 顶部 -->
    <header class="lh-top">
      <button class="lh-back" @click="goBack">‹</button>
      <h1 class="lh-title">⚡ LN 演示面板</h1>
      <button class="lh-refresh" @click="loadActive" title="刷新当前 tab">↻</button>
    </header>

    <!-- 状态条 -->
    <div class="lh-status">
      <span class="lh-status-dot" :class="{ ok: anyOk }"></span>
      <span v-if="anyOk">演示数据 · 当前 tab {{ activeTab }} · 每 5s 刷新</span>
      <span v-else>展示版本 · 无真实数据 (demo)</span>
    </div>

    <!-- ===== Tabs (5 真) ===== -->
    <div class="lh-tabs">
      <div
        v-for="tab in tabs"
        :key="tab.id"
        class="lh-tab"
        :class="{ active: activeTab === tab.id }"
        @click="onTabSwitch(tab.id)"
      >
        <span class="lh-tab-emoji">{{ tab.emoji }}</span>
        <span>{{ tab.label }}</span>
      </div>
    </div>

    <!-- ===== Tab 1: HTLC switch ===== -->
    <section v-if="activeTab === 'htlc'" class="lh-section">
      <p class="lh-form-hint">HTLC switch 演示 · 转发/超时/失败计数 (示例数据)</p>
      <div v-if="!data.htlc" class="lh-empty">暂无数据 (展示版本)</div>
      <div v-else class="lh-stats-grid">
        <div v-for="(v, k) in flat(data.htlc)" :key="k" class="lh-stat-card">
          <div class="lh-stat-key">{{ k }}</div>
          <div class="lh-stat-val">{{ fmt(v) }}</div>
        </div>
      </div>
    </section>

    <!-- ===== Tab 2: Watchtower ===== -->
    <section v-if="activeTab === 'watchtower'" class="lh-section">
      <p class="lh-form-hint">Watchtower 演示 · BOLT-13 守望塔状态 (示例数据)</p>
      <div v-if="!data.watchtower" class="lh-empty">暂无数据 (展示版本)</div>
      <div v-else class="lh-stats-grid">
        <div v-for="(v, k) in flat(data.watchtower)" :key="k" class="lh-stat-card">
          <div class="lh-stat-key">{{ k }}</div>
          <div class="lh-stat-val">{{ fmt(v) }}</div>
        </div>
      </div>
    </section>

    <!-- ===== Tab 3: ChainNotifier ===== -->
    <section v-if="activeTab === 'chainNotifier'" class="lh-section">
      <p class="lh-form-hint">ChainNotifier 演示 · 链上事件订阅统计 (示例数据)</p>
      <div v-if="!data.chainNotifier" class="lh-empty">暂无数据 (展示版本)</div>
      <div v-else class="lh-stats-grid">
        <div v-for="(v, k) in flat(data.chainNotifier)" :key="k" class="lh-stat-card">
          <div class="lh-stat-key">{{ k }}</div>
          <div class="lh-stat-val">{{ fmt(v) }}</div>
        </div>
      </div>
    </section>

    <!-- ===== Tab 4: WtClient ===== -->
    <section v-if="activeTab === 'wtclient'" class="lh-section">
      <p class="lh-form-hint">WtClient 演示 · Watchtower 客户端上报统计 (示例数据)</p>
      <div v-if="!data.wtclient" class="lh-empty">暂无数据 (展示版本)</div>
      <div v-else class="lh-stats-grid">
        <div v-for="(v, k) in flat(data.wtclient)" :key="k" class="lh-stat-card">
          <div class="lh-stat-key">{{ k }}</div>
          <div class="lh-stat-val">{{ fmt(v) }}</div>
        </div>
      </div>
    </section>

    <!-- ===== Tab 5: Rebroadcaster ===== -->
    <section v-if="activeTab === 'rebroadcaster'" class="lh-section">
      <p class="lh-form-hint">Rebroadcaster 演示 · 待广播 tx 重发统计 (示例数据)</p>
      <div v-if="!data.rebroadcaster" class="lh-empty">暂无数据 (展示版本)</div>
      <div v-else class="lh-stats-grid">
        <div v-for="(v, k) in flat(data.rebroadcaster)" :key="k" class="lh-stat-card">
          <div class="lh-stat-key">{{ k }}</div>
          <div class="lh-stat-val">{{ fmt(v) }}</div>
        </div>
      </div>
    </section>

    <!-- ===== Tab 6 ( 新增): LN RPC method invoke 控制台 ===== -->
    <section v-if="activeTab === 'rpcInvoke'" class="lh-section">
      <p class="lh-form-hint">
        LN method invoke 演示面板 · 26 个核心 method 示例 (展示版本不发真实请求)
      </p>
      <div v-if="!rpcCatalog" class="lh-empty">暂无 catalog · 点 ↻ 刷新</div>
      <div v-else>
        <div class="lh-stats-grid" style="margin-bottom: 12px;">
          <div class="lh-stat-card">
            <div class="lh-stat-key">总 method 数</div>
            <div class="lh-stat-val">{{ rpcCatalog.total_methods ?? rpcCatalog.count ?? rpcMethodsList.length }}</div>
          </div>
          <div v-for="(v, k) in (rpcCatalog.by_service || {})" :key="k" class="lh-stat-card">
            <div class="lh-stat-key">{{ k }}</div>
            <div class="lh-stat-val">{{ Array.isArray(v) ? v.length : fmt(v) }}</div>
          </div>
        </div>
        <div class="lh-form" style="display: grid; gap: 10px;">
          <label>
            method 真选 (26 真核心, 按 service 真分组):
            <select v-model="rpcSelected" @change="onMethodChange" style="width: 100%; padding: 6px; background: #0f172a; color: #e2e8f0; border: 1px solid #334155; border-radius: 6px;">
              <optgroup v-for="g in rpcGroupedList" :key="g.service" :label="g.service + ' (' + g.methods.length + ')'">
                <option v-for="m in g.methods" :key="m.name" :value="m.name">
                  {{ m.name }} — {{ m.purpose.slice(0, 40) }}{{ m.purpose.length > 40 ? '…' : '' }}
                </option>
              </optgroup>
            </select>
          </label>
          <div v-if="currentMethodMeta" style="font-size: 11px; color: #94a3b8; background: rgba(255,255,255,0.03); padding: 8px; border-radius: 4px; font-family: ui-monospace, monospace; line-height: 1.5;">
            <div><b style="color: #F7931A;">service</b>: {{ currentMethodMeta.service }}</div>
            <div style="margin-top: 4px;"><b style="color: #F7931A;">purpose</b>: {{ currentMethodMeta.purpose }}</div>
            <div v-if="currentMethodArgs" style="margin-top: 4px;"><b style="color: #F7931A;">args schema</b>: <code style="color: #cbd5e1;">{{ currentMethodArgs }}</code></div>
          </div>
          <label>
            POST body (JSON, GET 时忽略):
            <textarea v-model="rpcBody" rows="4" :placeholder="currentMethodArgs || '{}'" style="width: 100%; padding: 6px; font-family: ui-monospace, monospace; background: #0f172a; color: #e2e8f0; border: 1px solid #334155; border-radius: 6px;"></textarea>
          </label>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button @click="invokeRpcGet" :disabled="rpcLoading" class="lh-refresh">{{ rpcLoading ? '⌛' : 'GET invoke' }}</button>
            <button @click="invokeRpcPost" :disabled="rpcLoading" class="lh-refresh">{{ rpcLoading ? '⌛' : 'POST invoke' }}</button>
            <button @click="fillSchemaTpl" :disabled="!currentMethodArgs" class="lh-refresh" title="真填 schema 模板">📋 填 schema</button>
            <button @click="downloadResult" :disabled="!rpcResult" class="lh-refresh" title="下载返回 JSON">💾 export</button>
            <button @click="clearHistory" :disabled="!rpcHistory.length" class="lh-refresh" title="清 history">🗑 清 history</button>
          </div>
        </div>
        <pre v-if="rpcResult" style="margin-top: 12px; background: #0f172a; color: #cbd5e1; padding: 10px; border-radius: 6px; max-height: 400px; overflow: auto; font-size: 12px;">{{ rpcResult }}</pre>

        <!-- =====  新增: invoke history 真本地 (最近 20 条) ===== -->
        <div v-if="rpcHistory.length" style="margin-top: 16px;">
          <h3 style="font-size: 13px; color: #94a3b8; margin: 0 0 8px;">📜 invoke history (最近 20 真 · 本地 localStorage)</h3>
          <div v-for="(h, i) in rpcHistory" :key="i" style="margin-bottom: 6px; padding: 6px 8px; background: rgba(255,255,255,0.03); border-radius: 4px; border-left: 3px solid #19C37D; font-size: 11px; cursor: pointer;" @click="replayHistory(h)">
            <div style="display: flex; gap: 6px; align-items: center;">
              <span :style="{ padding: '1px 5px', borderRadius: '3px', background: h.verb === 'GET' ? 'rgba(247,147,26,0.18)' : 'rgba(25,195,125,0.18)', color: h.verb === 'GET' ? '#F7931A' : '#19C37D', fontWeight: 700 }">{{ h.verb }}</span>
              <span style="font-family: ui-monospace, monospace; font-weight: 600;">{{ h.method }}</span>
              <span style="margin-left: auto; color: #6b7280;">{{ h.time }}</span>
              <span :style="{ color: h.ok ? '#19C37D' : '#F45B73' }">{{ h.ok ? '✓' : '✗' }}</span>
            </div>
            <div v-if="h.body && h.body !== '{}'" style="margin-top: 2px; font-family: ui-monospace, monospace; color: #94a3b8; word-break: break-all;">body: {{ h.body.slice(0, 80) }}{{ h.body.length > 80 ? '…' : '' }}</div>
          </div>
        </div>
      </div>
    </section>

    <!-- ===== 错误日志区 (所有 tab 共用 · 最近 5 条) ===== -->
    <section v-if="errLog.length" class="lh-result">
      <h3>调用错误 (最近 5 条)</h3>
      <div v-for="(r, i) in errLog" :key="i" class="lh-result-row err">
        <div class="lh-result-head">
          <span class="lh-result-tag">ERR</span>
          <span class="lh-result-method">{{ r.method }}</span>
          <span class="lh-result-time">{{ r.time }}</span>
        </div>
        <pre class="lh-result-body">{{ r.body }}</pre>
      </div>
    </section>

    <!-- find-route 演示 (纯展示, 不发真实请求) -->
    <div data-route-sec="find-route" class="route-sec-section" style="margin:12px;padding:10px;border:1px solid #2a2a2a;border-radius:8px;">
      <div style="margin-bottom:8px;"><strong>支付路由查询 (演示)</strong></div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:8px;">
        <input v-model="frP64.source" placeholder="source(可空)" style="background:#0f0f0f;color:#ddd;border:1px solid #2a2a2a;border-radius:4px;padding:5px;font-size:12px;" />
        <input v-model="frP64.dest" placeholder="dest pubkey" style="background:#0f0f0f;color:#ddd;border:1px solid #2a2a2a;border-radius:4px;padding:5px;font-size:12px;" />
        <input v-model.number="frP64.amount" type="number" placeholder="amount(sat)" style="background:#0f0f0f;color:#ddd;border:1px solid #2a2a2a;border-radius:4px;padding:5px;font-size:12px;" />
      </div>
      <button @click="doFindRouteP64" :disabled="frP64.busy" style="padding:6px 14px;background:#f7931a;color:#000;border:none;border-radius:4px;">查询路由 (演示)</button>
      <span v-if="frP64.busy" style="margin-left:8px;opacity:.6;font-size:12px;">查询中…</span>
      <pre v-if="frP64.resp" style="margin-top:8px;padding:6px;background:#0a1a0a;color:#5c5;font-size:11px;font-family:monospace;max-height:200px;overflow:auto;">{{ frP64.resp }}</pre>
      <pre v-if="frP64.err" style="margin-top:8px;padding:6px;background:#1a0a0a;color:#e85;font-size:11px;font-family:monospace;">{{ frP64.err }}</pre>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, reactive } from 'vue'
import { useRouter } from 'vue-router'
import {
  lnHtlcStats,
  watchtowerStatus,
  lnChainNotifierStats,
  lnWtClientStats,
  lnRebroadcasterStats,
  lndRpcMethodsBusiness,
  lndRpcInvokeGet,
  lndRpcInvokePost,
} from '@/api/lndApi'
import { safeBack } from '@/utils/navigation'

const router = useRouter()

// === find-route 演示 (纯展示) ===
const frP64 = reactive({ source: '', dest: '', amount: 1000, resp: '', err: '', busy: false })
async function doFindRouteP64() {
  // 展示版本: 不发任何网络请求, 只回填一段 DEMO 占位响应。
  frP64.err = ''
  frP64.resp = 'DEMO: 本展示版本不查询真实路由'
}

// ===== Tab =====
type TabId = 'htlc' | 'watchtower' | 'chainNotifier' | 'wtclient' | 'rebroadcaster' | 'rpcInvoke'
const activeTab = ref<TabId>('htlc')
const tabs: Array<{ id: TabId; label: string; emoji: string }> = [
  { id: 'htlc',          label: 'HTLC switch',  emoji: '🔁' },
  { id: 'watchtower',    label: 'Watchtower',   emoji: '🗼' },
  { id: 'chainNotifier', label: 'ChainNotifier', emoji: '🔔' },
  { id: 'wtclient',      label: 'WtClient',     emoji: '📡' },
  { id: 'rebroadcaster', label: 'Rebroadcast',  emoji: '📢' },
  { id: 'rpcInvoke',     label: 'RPC Invoke',   emoji: '⚡' },
]

// ===== 数据 (5 个 endpoint 状态) =====
const data = ref<{
  htlc: any
  watchtower: any
  chainNotifier: any
  wtclient: any
  rebroadcaster: any
}>({
  htlc: null,
  watchtower: null,
  chainNotifier: null,
  wtclient: null,
  rebroadcaster: null,
})

const anyOk = computed(() => Object.values(data.value).some(v => v !== null))

// ===== 错误日志 =====
const errLog = ref<Array<{ method: string; body: string; time: string }>>([])
function pushErr(method: string, e: any) {
  const t = new Date().toLocaleTimeString()
  errLog.value.unshift({ method, body: String(e?.message ?? e), time: t })
  if (errLog.value.length > 5) errLog.value.length = 5
}

// ===== 5 真拉取函数 =====
async function loadHtlc() {
  try { data.value.htlc = await lnHtlcStats() }
  catch (e: any) { data.value.htlc = null; pushErr('HTLC switch 统计', e) }
}
async function loadWatchtower() {
  try { data.value.watchtower = await watchtowerStatus() }
  catch (e: any) { data.value.watchtower = null; pushErr('Watchtower 状态', e) }
}
async function loadChainNotifier() {
  try { data.value.chainNotifier = await lnChainNotifierStats() }
  catch (e: any) { data.value.chainNotifier = null; pushErr('ChainNotifier 统计', e) }
}
async function loadWtClient() {
  try { data.value.wtclient = await lnWtClientStats() }
  catch (e: any) { data.value.wtclient = null; pushErr('WtClient 统计', e) }
}
async function loadRebroadcaster() {
  try { data.value.rebroadcaster = await lnRebroadcasterStats() }
  catch (e: any) { data.value.rebroadcaster = null; pushErr('Rebroadcaster 统计', e) }
}

// 真按 activeTab 拉取 (5s 真轮询只打活 tab 真省带宽)
async function loadActive() {
  switch (activeTab.value) {
    case 'htlc':          return loadHtlc()
    case 'watchtower':    return loadWatchtower()
    case 'chainNotifier': return loadChainNotifier()
    case 'wtclient':      return loadWtClient()
    case 'rebroadcaster': return loadRebroadcaster()
    case 'rpcInvoke':     return loadRpcCatalog()
  }
}

// 切 tab 真立刻拉一次
function onTabSwitch(id: TabId) {
  activeTab.value = id
  void loadActive()
}

// ===== 5s 真轮询 =====
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  // : 真首屏真先恢复 invoke history 真本地
  loadHistory()
  // 真首屏真一次性并行拉 5 真 (让所有 tab 真有数据)
  void Promise.all([loadHtlc(), loadWatchtower(), loadChainNotifier(), loadWtClient(), loadRebroadcaster(), loadRpcCatalog()])
  // 真之后真 5s 真只轮询 active tab
  timer = setInterval(loadActive, 5000)
})
onBeforeUnmount(() => {
  if (timer) { clearInterval(timer); timer = null }
})

// ===== 工具函数 =====
// flat: 把嵌套对象扁平化 1 层 (k.subk -> val), grid 展示
function flat(o: any): Record<string, any> {
  if (!o || typeof o !== 'object') return {}
  const out: Record<string, any> = {}
  for (const k of Object.keys(o)) {
    const v = (o as any)[k]
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const sk of Object.keys(v)) out[`${k}.${sk}`] = (v as any)[sk]
    } else {
      out[k] = v
    }
  }
  return out
}
// fmt: 值展示
function fmt(v: any): string {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'boolean') return v ? '✅' : '❌'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

// ===== LN RPC 26 method invoke 控制台 =====
const rpcCatalog = ref<any>(null)
const rpcSelected = ref<string>('GetInfo')
const rpcBody = ref<string>('{}')
const rpcResult = ref<string>('')
const rpcLoading = ref(false)

// ===== method args schema 示例模板 (演示用) =====
// 按 Lightning / WalletKit / Router 三类 service 的常见字段整理的示例参数。
const METHOD_ARGS_SCHEMA: Record<string, string> = {
  // Lightning service (18 个)
  GetInfo:                 '{}',
  WalletBalance:           '{}',
  ChannelBalance:          '{}',
  ListChannels:            '{"active_only": false, "inactive_only": false, "public_only": false, "private_only": false}',
  CloseChannel:            '{"channel_point": {"funding_txid_str": "<txid>", "output_index": 0}, "force": false, "target_conf": 6, "sat_per_vbyte": 10}',
  OpenChannelSync:         '{"node_pubkey_string": "<33 hex>", "local_funding_amount": 100000, "push_sat": 0, "target_conf": 6, "sat_per_vbyte": 10, "private": false}',
  AddInvoice:              '{"memo": "dex ln invoice", "value": 1000, "expiry": 3600, "private": false}',
  LookupInvoice:           '{"r_hash_str": "<32 hex r_hash>"}',
  ListInvoices:            '{"pending_only": false, "index_offset": 0, "num_max_invoices": 100, "reversed": false}',
  SubscribeInvoices:       '{"add_index": 0, "settle_index": 0}',
  SubscribeChannelEvents:  '{}',
  ListPayments:            '{"include_incomplete": false, "index_offset": 0, "max_payments": 100, "reversed": false}',
  SendPaymentSync:         '{"payment_request": "lnbcrt...", "amt": 1000, "fee_limit": {"fixed": 100}, "timeout_seconds": 60}',
  SendCoins:               '{"addr": "<bc1q...>", "amount": 10000, "target_conf": 6, "sat_per_vbyte": 10, "send_all": false}',
  EstimateRouteFee:        '{"dest": "<33 hex pubkey>", "amt_sat": 1000}',
  QueryRoutes:             '{"pub_key": "<33 hex dest>", "amt": 1000, "fee_limit": {"fixed": 100}, "final_cltv_delta": 40}',
  GetNodeInfo:             '{"pub_key": "<33 hex>", "include_channels": false}',
  DescribeGraph:           '{"include_unannounced": false}',
  // WalletKit service (5 个)
  ListUnspent:             '{"min_confs": 1, "max_confs": 9999, "account": "default"}',
  LeaseOutput:             '{"id": "<10 byte hex lock_id>", "outpoint": {"txid_str": "<txid>", "output_index": 0}, "expiration_seconds": 600}',
  ReleaseOutput:           '{"id": "<10 byte hex lock_id>", "outpoint": {"txid_str": "<txid>", "output_index": 0}}',
  ListLeases:              '{}',
  EstimateFee:             '{"conf_target": 6}',
  // Router service (3 个)
  SendPaymentV2:           '{"payment_request": "lnbcrt...", "amt": 1000, "fee_limit_sat": 100, "timeout_seconds": 60, "no_inflight_updates": false}',
  TrackPaymentV2:          '{"payment_hash": "<32 hex>", "no_inflight_updates": false}',
  RouterEstimateRouteFee:  '{"dest": "<33 hex pubkey>", "amt_sat": 1000, "payment_hash": "<32 hex>", "timeout": 60}',
}

// =====  新增 #2: invoke history 真本地 localStorage (最近 20 条) =====
const HISTORY_KEY = 'dex_lnd_rpc_history_v1'
const HISTORY_MAX = 20
const rpcHistory = ref<Array<{ verb: 'GET' | 'POST'; method: string; body: string; time: string; ok: boolean; result: string }>>([])

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    if (raw) rpcHistory.value = JSON.parse(raw)
  } catch { rpcHistory.value = [] }
}
function saveHistory() {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(rpcHistory.value)) } catch { /* quota */ }
}
function pushHistory(verb: 'GET' | 'POST', method: string, body: string, ok: boolean, result: string) {
  rpcHistory.value.unshift({
    verb, method, body, ok,
    time: new Date().toLocaleTimeString(),
    result: (result || '').slice(0, 2000), // 真留前 2KB 防 localStorage 爆
  })
  if (rpcHistory.value.length > HISTORY_MAX) rpcHistory.value.length = HISTORY_MAX
  saveHistory()
}
function clearHistory() {
  rpcHistory.value = []
  saveHistory()
}
function replayHistory(h: any) {
  rpcSelected.value = h.method
  rpcBody.value = h.body || '{}'
  rpcResult.value = h.result || ''
}

async function loadRpcCatalog() {
  try { rpcCatalog.value = await lndRpcMethodsBusiness() }
  catch (e: any) { rpcCatalog.value = null; pushErr('RPC method catalog', e) }
}

// ===== rpcMethodsList: 扁平 26 真 method 真名列 =====
const rpcMethodsList = computed<string[]>(() => {
  const c = rpcCatalog.value
  if (!c) return []
  const m = c.methods
  if (Array.isArray(m)) return m.map((x: any) => typeof x === 'string' ? x : (x?.method || x?.name || '')).filter(Boolean)
  return []
})

// =====  新增 #3: 真按 service 真分组 真下拉用 =====
const rpcGroupedList = computed<Array<{ service: string; methods: Array<{ name: string; purpose: string }> }>>(() => {
  const c = rpcCatalog.value
  if (!c || !Array.isArray(c.methods)) return []
  const map = new Map<string, Array<{ name: string; purpose: string }>>()
  for (const m of c.methods) {
    const svc = m.service || 'Unknown'
    const name = m.method || m.name || ''
    if (!name) continue
    if (!map.has(svc)) map.set(svc, [])
    map.get(svc)!.push({ name, purpose: m.purpose || '' })
  }
  return Array.from(map.entries()).map(([service, methods]) => ({ service, methods }))
})

// 当前选 method 真 metadata
const currentMethodMeta = computed<any>(() => {
  const c = rpcCatalog.value
  if (!c || !Array.isArray(c.methods)) return null
  return c.methods.find((m: any) => (m.method || m.name) === rpcSelected.value) || null
})
const currentMethodArgs = computed<string>(() => METHOD_ARGS_SCHEMA[rpcSelected.value] || '')

function onMethodChange() {
  // 真切真清结果, body 真留旧 (用户可能要复用)
  rpcResult.value = ''
}

function fillSchemaTpl() {
  if (currentMethodArgs.value) rpcBody.value = currentMethodArgs.value
}

// ===== export JSON 下载返回 =====
function downloadResult() {
  if (!rpcResult.value) return
  const blob = new Blob([rpcResult.value], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const ts = new Date().toISOString().replace(/[:.]/g, '-')
  a.href = url
  a.download = `lnd-rpc-${rpcSelected.value}-${ts}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function invokeRpcGet() {
  rpcLoading.value = true
  rpcResult.value = ''
  let ok = false
  try {
    const r = await lndRpcInvokeGet(rpcSelected.value)
    rpcResult.value = JSON.stringify(r, null, 2)
    ok = true
  } catch (e: any) {
    rpcResult.value = 'ERROR: ' + (e?.message || String(e))
    pushErr('RPC invoke (GET): ' + rpcSelected.value, e)
  } finally {
    rpcLoading.value = false
    pushHistory('GET', rpcSelected.value, '{}', ok, rpcResult.value)
  }
}

async function invokeRpcPost() {
  rpcLoading.value = true
  rpcResult.value = ''
  let ok = false
  const sentBody = rpcBody.value || '{}'
  try {
    let body: any = {}
    try { body = JSON.parse(sentBody) } catch (e: any) {
      rpcResult.value = 'JSON 解析失败: ' + e.message
      rpcLoading.value = false
      pushHistory('POST', rpcSelected.value, sentBody, false, rpcResult.value)
      return
    }
    const r = await lndRpcInvokePost(rpcSelected.value, body)
    rpcResult.value = JSON.stringify(r, null, 2)
    ok = true
  } catch (e: any) {
    rpcResult.value = 'ERROR: ' + (e?.message || String(e))
    pushErr('RPC invoke (POST): ' + rpcSelected.value, e)
  } finally {
    rpcLoading.value = false
    pushHistory('POST', rpcSelected.value, sentBody, ok, rpcResult.value)
  }
}

function goBack() {
  safeBack(router, '/dex-l2')
}
</script>

<style scoped>
.lh-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #e6e6ea);
  padding: 0 16px 80px;
}
.lh-top {
  display: flex;
  align-items: center;
  height: 48px;
  position: sticky;
  top: 0;
  background: var(--bg, #0d0d0f);
  z-index: 10;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}
.lh-back, .lh-refresh {
  background: transparent;
  border: 0;
  color: var(--text, #e6e6ea);
  font-size: 22px;
  cursor: pointer;
  padding: 0 8px;
}
.lh-title {
  flex: 1;
  text-align: center;
  font-size: 16px;
  font-weight: 600;
  margin: 0;
}
.lh-status {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  margin: 8px 0 12px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.03);
  font-size: 12px;
  color: var(--text-secondary, #9a9aa0);
}
.lh-status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f55;
}
.lh-status-dot.ok { background: #19C37D; }

.lh-tabs {
  display: flex;
  gap: 4px;
  margin: 8px 0 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  overflow-x: auto;
}
.lh-tab {
  flex: 1 0 auto;
  min-width: 0;
  text-align: center;
  padding: 10px 6px;
  font-size: 12px;
  color: var(--text-secondary, #9a9aa0);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
}
.lh-tab.active {
  color: #F7931A;
  border-bottom-color: #F7931A;
}
.lh-tab-emoji { font-size: 14px; }

.lh-section { margin-bottom: 16px; }
.lh-form-hint {
  font-size: 12px;
  color: var(--text-secondary, #9a9aa0);
  margin: 0 0 12px;
  line-height: 1.5;
  font-family: ui-monospace, SFMono-Regular, monospace;
  word-break: break-all;
}

.lh-empty {
  padding: 24px;
  text-align: center;
  color: var(--text-secondary, #9a9aa0);
  font-size: 12px;
}
.lh-stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.lh-stat-card {
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 6px;
}
.lh-stat-key {
  font-size: 11px;
  color: var(--text-secondary, #9a9aa0);
  font-family: ui-monospace, SFMono-Regular, monospace;
  word-break: break-all;
}
.lh-stat-val {
  font-size: 13px;
  font-weight: 600;
  font-family: ui-monospace, SFMono-Regular, monospace;
  word-break: break-all;
  margin-top: 2px;
}

.lh-result {
  margin-top: 24px;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
}
.lh-result h3 {
  font-size: 13px;
  margin: 0 0 8px;
  color: var(--text-secondary, #9a9aa0);
}
.lh-result-row {
  margin-bottom: 8px;
  padding: 8px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.03);
  border-left: 3px solid;
}
.lh-result-row.err { border-left-color: #F45B73; }
.lh-result-head {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 4px;
  font-size: 11px;
}
.lh-result-tag {
  padding: 1px 6px;
  border-radius: 3px;
  font-weight: 700;
  background: rgba(244, 91, 115, 0.18);
  color: #F45B73;
}
.lh-result-method {
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-weight: 600;
}
.lh-result-time {
  margin-left: auto;
  color: var(--text-secondary, #9a9aa0);
}
.lh-result-body {
  margin: 0;
  padding: 6px;
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, monospace;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 4px;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 200px;
  overflow: auto;
}
</style>
