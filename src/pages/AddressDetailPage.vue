<template>
  <div class="scope-address_detail_static_v1">
    <div class="phone">
      <div class="content">
        <!-- 顶部标题栏 -->
        <div class="topbar">
          <div class="left">
            <div class="back" 
                 @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title" 
                 @click="onTitleClick">地址详情</div>
          </div>
          <div class="top-icons">
            <span class="share-icon" 
                  @click="shareAddress">↗</span>
            <span class="search-icon" 
                  @click="searchAddress"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          </div>
        </div>

        <!-- 介绍区域 -->
        <div class="intro" 
             @click="onIntroClick">
          <div class="label">主网地址详情</div>
          <div class="big">统一查看地址余额、二维码、最近记录和风险状态</div>
          <div class="sub">
            适合承接搜索结果里的地址、主网页当前地址和接收页里的地址详情入口。
          </div>
        </div>

        <!-- 地址信息卡片 -->
        <div class="card" 
             @click="onCardClick('address')">
          <div class="card-title">地址信息</div>
          <div class="textarea" 
               @click="onAddressTextClick">{{ address }}</div>
          <div class="row" style="margin-top:12px;">
            <div class="subhead" 
                 @click="onStatusSubheadClick">{{ t('wallet.current_state') }}</div>
            <div class="pill ok" 
                 @click.stop="onStatusPillClick">{{ t('common.normal') }}</div>
          </div>
        </div>

        <!-- 二维码卡片 -->
        <div class="card" 
             @click="onCardClick('qr')">
          <div class="card-title">{{ t('wallet.qr_code') }}</div>
          <div class="qr" 
               @click="onQrCodeClick">▣</div>
        </div>

        <!-- 余额与统计卡片 -->
        <div class="card" 
             @click="onCardClick('balance')">
          <div class="card-title">余额与统计</div>
          <div class="grid2" 
               @click="onBalanceGridClick">
            <!-- BTC余额度量 -->
            <div class="metric" 
                 @click="onMetricClick('btc')">
              <div class="label">BTC 余额</div>
              <div class="value">{{ balanceBtc }} BTC</div>
            </div>

            <!-- 资产估值度量 — 真接: balanceBtc × priceStore (BTC/CNY) -->
            <div class="metric" 
                 @click="onMetricClick('valuation')">
              <div class="label">资产估值</div>
              <div class="value">{{ valuationDisplay }}</div>
            </div>

            <!-- 最近收入度量 — 接 mempool tx 状态 -->
            <div class="metric" 
                 @click="onMetricClick('recentIncome')">
              <div class="label">最近收入</div>
              <div class="value">{{ recentIncome }} BTC <span v-if="recentIncomeStatus !== '-'" class="ad-status-tag">{{ recentIncomeStatus }}</span></div>
            </div>

            <!-- 最近支出度量 — 接 mempool tx 状态 -->
            <div class="metric" 
                 @click="onMetricClick('recentExpense')">
              <div class="label">最近支出</div>
              <div class="value">{{ recentExpense }} BTC <span v-if="recentExpenseStatus !== '-'" class="ad-status-tag">{{ recentExpenseStatus }}</span></div>
            </div>
          </div>
        </div>

        <!-- 最近交易列表 -->
        <div class="list" 
             @click="onListClick">
          <!-- 最近一笔收入 -->
          <div class="item" 
               @click="onListItemClick('income')">
            <div class="item-left" 
                 @click.stop="onItemLeftClick('income')">
              <div class="icon">⇣</div>
              <div class="item-content" 
                   @click.stop="onItemContentClick('income')">
                <div class="main" 
                     @click.stop="onIncomeMainClick">最近一笔收入</div>
                <div class="sub">{{ recentIncome }} BTC · {{ recentIncomeStatus }}</div>
              </div>
            </div>
            <div class="arrow">›</div>
          </div>

          <!-- 最近一笔支出 -->
          <div class="item" 
               @click="onListItemClick('expense')">
            <div class="item-left" 
                 @click.stop="onItemLeftClick('expense')">
              <div class="icon">⇡</div>
              <div class="item-content" 
                   @click.stop="onItemContentClick('expense')">
                <div class="main" 
                     @click.stop="onExpenseMainClick">最近一笔支出</div>
                <div class="sub">{{ recentExpense }} BTC · {{ recentExpenseStatus }}</div>
              </div>
            </div>
            <div class="arrow">›</div>
          </div>
        </div>
      </div>

      <!-- 完整交易列表 (mempool.space 真数据, 最多 25 笔) -->
      <div class="card full-txs">
        <div class="card-title">完整交易列表</div>
        <div v-if="txList.length === 0" class="empty-tx" style="padding: 20px; text-align: center; color: #999;">
          暂无链上交易
        </div>
        <div v-for="tx in txList" :key="tx.txid" class="tx-row"
             style="display: flex; justify-content: space-between; padding: 10px 14px; border-top: 1px solid rgba(0,0,0,0.05); cursor: pointer;"
             @click="goTx(tx.txid)">
          <div>
            <div :style="{ color: tx.netSats >= 0 ? '#16a34a' : '#dc2626', fontWeight: 600 }">
              {{ tx.netSats >= 0 ? '+' : '' }}{{ (tx.netSats / 1e8).toFixed(8).replace(/\.?0+$/, '') }} BTC
            </div>
            <div style="font-size: 12px; color: #666; margin-top: 2px;">
              {{ tx.txid.slice(0, 10) }}...{{ tx.txid.slice(-6) }}
            </div>
          </div>
          <div style="text-align: right; font-size: 12px; color: #666;">
            <div>{{ tx.confirmed ? '已确认' : '待打包' }}</div>
            <div>{{ tx.time }}</div>
          </div>
        </div>
      </div>

      <!-- 底部按钮栏 -->
      <div class="bottom">
        <button class="btn light" 
                @click="copyAddress">{{ t('receive.copy_address') }}</button>
        <button class="btn primary" 
                @click="viewTransactionHash">查看交易哈希</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { usePriceStore } from '../stores/usePriceStore'
import { useFiat } from '../utils/useFiat'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()

// 真数据 — 路由参数优先, 没传就用当前钱包地址
const address = ref<string>(
  String(route.params.addr ?? route.query.addr ?? walletStore.account?.address ?? '-')
)
const balanceBtc = ref('-')
// 资产估值 — 接 priceStore.bySymbol('BTC').cny × balanceBtc, 跟随 fiat 切语种.
const priceStore = usePriceStore()
const fiat = useFiat()
const valuationDisplay = computed(() => {
  const btc = parseFloat(balanceBtc.value)
  if (!Number.isFinite(btc) || btc <= 0) return '—'
  const cny = priceStore.bySymbol('BTC')?.cny
  if (!cny || !Number.isFinite(cny)) return '—'
  return '≈ ' + fiat.fromCny(btc * cny, { fractionDigits: 2 })
})
const recentIncome = ref('-')
const recentIncomeStatus = ref('-')
const recentExpense = ref('-')
const recentExpenseStatus = ref('-')

type TxRow = { txid: string; netSats: number; confirmed: boolean; time: string }
const txList = ref<TxRow[]>([])
const goTx = (txid: string) => router.push({ name: 'tx-hash-detail', params: { txid } })

const loadAddress = async () => {
  // [SAFETY-SCRUBBED] 原本会 fetch mempool.space (mempoolApiBase /address/{addr} 及 /txs)
  //   拉真实链上余额与交易历史. 本 demo 为 mock-only, 不连任何真实索引器/节点:
  //   直接保持初始 "-" 展示, 不发任何网络请求, 不解析任何真实链上数据.
  return
}
onMounted(loadAddress)

// 页面导航方法
const goBack = () => {
  safeBack(router, route.name as string)
}

const shareAddress = () => {
}

const searchAddress = () => {
}

const copyAddress = () => {
}

const viewTransactionHash = () => {
  // 这里可以导航到交易哈希详情页面
}

// 状态栏交互

// 顶部标题栏交互

// 介绍区域交互

// 卡片通用交互

// 地址信息卡片交互

// 二维码卡片交互

// 余额卡片交互

// 度量通用交互

// BTC余额度量交互

// 资产估值度量交互

// 最近收入度量交互

// 最近支出度量交互

// 列表交互

// 收入项交互

// 支出项交互

// 底部按钮交互

// noop handlers (auto-generated)
const onAddressTextClick = () => {}
const onBalanceGridClick = () => {}
const onCardClick = (_a: any) => {}
const onExpenseMainClick = () => {}
const onIncomeMainClick = () => {}
const onIntroClick = () => {}
const onItemContentClick = (_a: any) => {}
const onItemLeftClick = (_a: any) => {}
const onListClick = () => {}
const onListItemClick = (_a: any) => {}
const onMetricClick = (_a: any) => {}
const onQrCodeClick = () => {}
const onStatusPillClick = () => {}
const onStatusSubheadClick = () => {}
const onTitleClick = () => {}
</script>

<style scoped>
.scope-address_detail_static_v1 {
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

.scope-address_detail_static_v1 * {
  box-sizing: border-box;
}

.scope-address_detail_static_v1 {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: #dfe4eb;
  display: flex;
  justify-content: center;
  padding: 18px;
  color: var(--text);
}

.scope-address_detail_static_v1 .phone {
  width: 390px;
  min-height: 844px;
  background: var(--bg);
  border-radius: 26px;
  overflow: hidden;
  position: relative;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.10);
}

/* 状态栏 */
.scope-address_detail_static_v1 .status {
  height: 46px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 18px 8px;
  font-size: var(--font-size-xl);
  font-weight: 700;
}

.scope-address_detail_static_v1 .status .time-status,
.scope-address_detail_static_v1 .status .signal-status {
  cursor: pointer;
  transition: all 0.2s;
  padding: 4px 8px;
  border-radius: 8px;
}

.scope-address_detail_static_v1 .status .time-status:hover,
.scope-address_detail_static_v1 .status .signal-status:hover {
  background: rgba(0, 0, 0, 0.05);
  transform: translateY(-2px);
}

.scope-address_detail_static_v1 .content {
  padding: 0 16px 104px;
}

/* 顶部标题栏 */
.scope-address_detail_static_v1 .topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 0 10px;
}

.scope-address_detail_static_v1 .left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.scope-address_detail_static_v1 .back {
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

.scope-address_detail_static_v1 .back:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-address_detail_static_v1 .title {
  font-size: var(--font-size-4xl);
  font-weight: 900;
  letter-spacing: -0.5px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-address_detail_static_v1 .title:hover {
  color: var(--blue);
}

.scope-address_detail_static_v1 .top-icons {
  display: flex;
  gap: 14px;
  font-size: var(--font-size-2xl);
  color: #333;
}

.scope-address_detail_static_v1 .share-icon,
.scope-address_detail_static_v1 .search-icon {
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

.scope-address_detail_static_v1 .share-icon:hover,
.scope-address_detail_static_v1 .search-icon:hover {
  background: var(--line);
  transform: translateY(-2px);
}

/* (2026-05-12 ) 介绍区域 — 透明浅灰底 黑字+灰字 */
.scope-address_detail_static_v1 .intro {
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

.scope-address_detail_static_v1 .intro:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.scope-address_detail_static_v1 .intro .label {
  font-size: var(--font-size-md);
  color: var(--sub);
}

.scope-address_detail_static_v1 .intro .big {
  margin-top: 10px;
  font-size: var(--font-size-4xl);
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -0.5px;
  color: var(--text);
}

.scope-address_detail_static_v1 .intro .sub {
  margin-top: 10px;
  font-size: var(--font-size-md);
  line-height: 1.6;
  color: var(--sub);
}

/* 卡片 */
.scope-address_detail_static_v1 .card {
  margin-top: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  padding: 16px 18px 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-address_detail_static_v1 .card:hover {
  border-color: var(--blue);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.08);
  transform: translateY(-4px);
}

.scope-address_detail_static_v1 .card-title {
  font-size: var(--font-size-lg);
  font-weight: 900;
  margin-bottom: 10px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-address_detail_static_v1 .card-title:hover {
  color: var(--blue);
}

/* 地址文本区域 */
.scope-address_detail_static_v1 .textarea {
  min-height: 96px;
  border-radius: 18px;
  background: var(--soft);
  padding: 16px;
  font-size: var(--font-size-lg);
  line-height: 1.7;
  color: #7f8895;
  word-break: break-all;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-address_detail_static_v1 .textarea:hover {
  background: var(--line);
  transform: translateY(-2px);
}

/* 行布局 */
.scope-address_detail_static_v1 .row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.scope-address_detail_static_v1 .subhead {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 10px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-address_detail_static_v1 .subhead:hover {
  color: var(--blue);
}

.scope-address_detail_static_v1 .pill {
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

.scope-address_detail_static_v1 .pill:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
}

.scope-address_detail_static_v1 .pill.ok {
  background: #edf9ef;
  color: #28b86d;
}

.scope-address_detail_static_v1 .pill.ok:hover {
  background: #d8f2de;
  box-shadow: 0 4px 12px rgba(25, 195, 125, 0.2);
}

/* 二维码区域 */
.scope-address_detail_static_v1 .qr {
  height: 168px;
  border-radius: 22px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-4xl);
  cursor: pointer;
  transition: all 0.2s;
}

.scope-address_detail_static_v1 .qr:hover {
  background: var(--line);
  transform: scale(1.02);
}

/* 网格布局 */
.scope-address_detail_static_v1 .grid2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-address_detail_static_v1 .grid2:hover {
  transform: translateY(-2px);
}

.scope-address_detail_static_v1 .metric {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-address_detail_static_v1 .metric:hover {
  transform: translateY(-2px);
}

.scope-address_detail_static_v1 .metric .label {
  font-size: var(--font-size-md);
  color: var(--sub);
  margin-bottom: 6px;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-address_detail_static_v1 .metric .label:hover {
  color: var(--blue);
}

.scope-address_detail_static_v1 .metric .value {
  font-size: var(--font-size-lg);
  font-weight: 800;
  line-height: 1.45;
  word-break: break-word;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-address_detail_static_v1 .metric .value:hover {
  color: var(--blue);
}

/* 列表 */
.scope-address_detail_static_v1 .list {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 22px;
  overflow: hidden;
  margin-top: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-address_detail_static_v1 .list:hover {
  border-color: var(--blue);
  box-shadow: 0 8px 24px rgba(247, 147, 26, 0.08);
  transform: translateY(-4px);
}

.scope-address_detail_static_v1 .item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border-top: 1px solid #F5F5F5;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-address_detail_static_v1 .item:first-child {
  border-top: none;
}

.scope-address_detail_static_v1 .item:hover {
  background: #fafbfd;
  transform: translateY(-2px);
}

.scope-address_detail_static_v1 .item-left {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-address_detail_static_v1 .item-left:hover {
  transform: translateX(4px);
}

.scope-address_detail_static_v1 .icon {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-xl);
  font-weight: 900;
  color: #333;
  flex: none;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-address_detail_static_v1 .icon:hover {
  background: var(--line);
  transform: scale(1.1);
}

.scope-address_detail_static_v1 .item-content {
  cursor: pointer;
  transition: all 0.2s;
}

.scope-address_detail_static_v1 .item-content:hover {
  transform: translateX(4px);
}

.scope-address_detail_static_v1 .main {
  font-size: var(--font-size-xl);
  font-weight: 800;
  line-height: 1.15;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-address_detail_static_v1 .main:hover {
  color: var(--blue);
}

.scope-address_detail_static_v1 .sub {
  margin-top: 5px;
  font-size: var(--font-size-md);
  color: var(--sub);
  line-height: 1.55;
  cursor: pointer;
  transition: color 0.2s;
}

.scope-address_detail_static_v1 .sub:hover {
  color: var(--blue);
}

.scope-address_detail_static_v1 .arrow {
  color: #b0b8c3;
  font-size: var(--font-size-xl);
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-address_detail_static_v1 .arrow:hover {
  color: var(--blue);
  transform: translateX(4px);
}

/* 底部按钮栏 */
.scope-address_detail_static_v1 .bottom {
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

.scope-address_detail_static_v1 .btn {
  height: 52px;
  border: none;
  border-radius: 16px;
  font-size: var(--font-size-xl);
  font-weight: 900;
  cursor: pointer;
  transition: all 0.2s;
}

.scope-address_detail_static_v1 .btn:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);
}

.scope-address_detail_static_v1 .btn.light {
  background: var(--soft);
  color: #333;
}

.scope-address_detail_static_v1 .btn.light:hover {
  background: var(--line);
}

.scope-address_detail_static_v1 .btn.primary {
  background: var(--blue);
  color: #fff;
}

.scope-address_detail_static_v1 .btn.primary:hover {
  background: #C76E0A;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.12);
}

/* 响应式调整 */
@media (max-width: 399px) {
  .scope-address_detail_static_v1 .phone {
    width: 100%;
    min-height: auto;
    border-radius: 0;
    box-shadow: none;
  }
  
  .scope-address_detail_static_v1 .content {
    padding: 10px 14px 100px;
  }
  
  .scope-address_detail_static_v1 .topbar .title {
    font-size: var(--font-size-3xl);
  }
  
  .scope-address_detail_static_v1 .intro .big {
    font-size: var(--font-size-3xl);
  }
  
  .scope-address_detail_static_v1 .card-title {
    font-size: var(--font-size-lg);
  }
  
  .scope-address_detail_static_v1 .textarea {
    min-height: 84px;
    font-size: var(--font-size-md);
  }
  
  .scope-address_detail_static_v1 .qr {
    height: 150px;
    font-size: var(--font-size-4xl);
  }
  
  .scope-address_detail_static_v1 .grid2 {
    gap: 12px;
  }
  
  .scope-address_detail_static_v1 .metric .value {
    font-size: var(--font-size-md);
  }
  
  .scope-address_detail_static_v1 .main {
    font-size: var(--font-size-lg);
  }
  
  .scope-address_detail_static_v1 .sub {
    font-size: var(--font-size-sm);
  }
  
  .scope-address_detail_static_v1 .btn {
    height: 48px;
    font-size: var(--font-size-lg);
  }
  
  .scope-address_detail_static_v1 .bottom {
    grid-template-columns: 110px 1fr;
  }
}
</style>
