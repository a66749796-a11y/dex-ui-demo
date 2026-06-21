<!--
  UxShowcasePage.vue — 微交互新原子件实况演示页
  挂载路由: /ux-demo (App.vue dev+prod 皆可访问)

  覆盖组件:
  - BtcButton (6 variants × 3 sizes, loading/disabled)
  - Skeleton (text/circle/rect, shimmer)
  - TickerNumber (价格滚动 + 涨跌闪烁)
  - usePriceFlash (任意元素涨跌脉冲)
  - PriceText (主黑尾灰)
  - PercentSlider (25/50/75/100 吸附)
  - Switch
  - SegmentedControl
  - Skeleton 列表场景
  - AppToast (4 type + Snackbar action)
  - clipboard 复制反馈
  - 网络 Banner 状态 (通过 DevTools offline 触发)
-->
<template>
  <div class="scope-ux-demo">
    <div class="phone">
      <div class="content">
        <!-- 顶栏 -->
        <div class="topbar">
          <div class="back" @click="goBack">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          </div>
          <div class="title">UX 原子件演示</div>
        </div>
        <div class="subtitle">对照通用的微交互组件, 真机验证手感</div>

        <!-- ======================= 1. BtcButton ======================= -->
        <section class="sec">
          <div class="sec-title">1. BtcButton — 统一按钮 (6 variant × 3 size, loading/disabled, 自动 haptic)</div>
          <div class="grid3">
            <BtcButton variant="primary" size="sm">primary sm</BtcButton>
            <BtcButton variant="primary" size="md">primary md</BtcButton>
            <BtcButton variant="primary" size="lg">primary lg</BtcButton>
          </div>
          <div class="grid2">
            <BtcButton variant="buy" size="md">买入 (buy)</BtcButton>
            <BtcButton variant="sell" size="md">卖出 (sell)</BtcButton>
            <BtcButton variant="ghost" size="md">ghost</BtcButton>
            <BtcButton variant="soft" size="md">soft</BtcButton>
          </div>
          <div class="grid2">
            <BtcButton variant="primary" :loading="loadingA" @click="triggerLoading('A')">
              {{ loadingA ? '提交中...' : '点击触发 loading' }}
            </BtcButton>
            <BtcButton variant="danger" disabled>danger disabled</BtcButton>
          </div>
        </section>

        <!-- ======================= 2. Skeleton ======================= -->
        <section class="sec">
          <div class="sec-title">2. Skeleton — 骨架屏 (text / circle / rect, shimmer 1.4s 横扫光)</div>
          <div class="sk-row">
            <Skeleton variant="circle" width="40px" height="40px" />
            <div style="flex:1">
              <Skeleton variant="text" width="70%" height="14px" />
              <div style="height:6px"></div>
              <Skeleton variant="text" width="40%" height="10px" />
            </div>
          </div>
          <div style="height:12px"></div>
          <Skeleton variant="text" :rows="3" row-gap="10px" />
          <div style="height:12px"></div>
          <Skeleton width="100%" height="140px" rounded="12px" />
        </section>

        <!-- ======================= 3. TickerNumber + PriceFlash ======================= -->
        <section class="sec">
          <div class="sec-title">3. TickerNumber — 价格滚动 + 涨跌闪烁 (流畅 RAF, 0 依赖)</div>
          <div class="ticker-row">
            <div class="price-big">
              <TickerNumber :value="btcPrice" :decimals="2" prefix="$" flash-on-change />
            </div>
            <div class="ticker-controls">
              <BtcButton variant="buy" size="sm" @click="bumpPrice(+0.37)">+0.37%</BtcButton>
              <BtcButton variant="sell" size="sm" @click="bumpPrice(-0.52)">-0.52%</BtcButton>
              <BtcButton variant="ghost" size="sm" @click="bumpPrice(+2.8)">+2.8%</BtcButton>
              <BtcButton variant="ghost" size="sm" @click="bumpPrice(-1.9)">-1.9%</BtcButton>
            </div>
          </div>
          <div class="tip">
            任意元素绑定 <code>usePriceFlash</code> 也可:
          </div>
          <div class="ticker-row">
            <span class="price-alt" :class="flashClass">{{ btcPrice.toFixed(2) }}</span>
            <span class="tip">← 观察涨跌时背景脉冲</span>
          </div>
        </section>

        <!-- ======================= 4. PriceText (主黑尾灰) ======================= -->
        <section class="sec">
          <div class="sec-title">4. PriceText — 价格主数+尾灰 视觉权重</div>
          <div class="pt-row">
            <span class="pt-label">小额币价:</span>
            <PriceText :value="0.00012345" />
          </div>
          <div class="pt-row">
            <span class="pt-label">中额币价:</span>
            <PriceText :value="3.14159265" />
          </div>
          <div class="pt-row">
            <span class="pt-label">BTC 价格:</span>
            <PriceText :value="98765.4321" prefix="$" />
          </div>
          <div class="pt-row">
            <span class="pt-label">紧凑大数:</span>
            <span class="pt-plain">{{ formatCompact(1234567890, 'zh-CN') }} / {{ formatCompact(1234567890, 'en') }}</span>
          </div>
        </section>

        <!-- ======================= 5. PercentSlider ======================= -->
        <section class="sec">
          <div class="sec-title">5. PercentSlider — 下单百分比 (25/50/75/100 吸附 + haptic)</div>
          <PercentSlider v-model="pct" @snap="onSnap" />
          <div class="tip">当前: <strong>{{ pct }}%</strong> ({{ pctAmount.toFixed(6) }} BTC, 假设余额 0.5 BTC)</div>
        </section>

        <!-- ======================= 6. SegmentedControl ======================= -->
        <section class="sec">
          <div class="sec-title">6. SegmentedControl — 分段切换 (iOS 滑块, haptic.select)</div>
          <SegmentedControl
            v-model="orderType"
            :options="[
              { value: 'limit', label: '限价' },
              { value: 'market', label: '市价' },
              { value: 'stop', label: '止盈止损' },
            ]"
          />
          <div style="height:10px"></div>
          <SegmentedControl
            v-model="period"
            size="sm"
            :options="['1m', '5m', '15m', '1h', '4h', '1d']"
          />
          <div class="tip">订单类型: <strong>{{ orderType }}</strong> · K 线周期: <strong>{{ period }}</strong></div>
        </section>

        <!-- ======================= 7. Switch ======================= -->
        <section class="sec">
          <div class="sec-title">7. Switch — 开关 (iOS 风格, haptic.tap)</div>
          <div class="switch-row">
            <span>隐藏资产估值</span>
            <Switch v-model="assetHidden.hidden.value" />
          </div>
          <div class="switch-row">
            <span>夜间模式 (未接通 theme, 仅 demo)</span>
            <Switch v-model="darkMode" />
          </div>
          <div class="switch-row">
            <span>小号开关</span>
            <Switch v-model="smallOn" size="sm" />
          </div>
          <div class="switch-row">
            <span>disabled</span>
            <Switch v-model="disabledOn" disabled />
          </div>
          <div class="tip">资产估值示例: <strong>{{ assetHidden.mask('1,348.30', '¥') }}</strong></div>
        </section>

        <!-- ======================= 18. VirtualList (placeholder) ======================= -->
        <section class="sec">
          <div class="sec-title">18. VirtualList — 虚拟列表 (占位)</div>
          <div class="tip">列表共 1000 行, 仅可视区 ~6-8 行实际渲染, 60fps 滚动</div>
        </section>

        <!-- ======================= 19. LazyImage  ======================= -->
        <section class="sec">
          <div class="sec-title">19. LazyImage — 图片渐进加载 (IntersectionObserver + LQIP blur-up)</div>
          <div class="li-grid">
            <LazyImage
              v-for="(url, i) in lazyImages"
              :key="i"
              :src="url"
              aspect="1/1"
              rounded="10px"
            />
          </div>
          <div class="tip">列表外的图不会请求, 进入视口才加载; 加载中先显示 shimmer skeleton, 加载完 fade-in</div>
        </section>

        <!-- ======================= 20. OrderSuccess + Tutorial + SharePoster    ======================= -->
        <section class="sec">
          <div class="sec-title">20. 订单成功动画 / 新手引导 / 二维码海报</div>
          <div class="grid3">
            <BtcButton variant="buy" size="md" @click="showSuccess = true">订单成交动画</BtcButton>
            <BtcButton variant="ghost" size="md" @click="showTutorial = true">新手引导</BtcButton>
            <BtcButton variant="primary" size="md" :loading="poster.sharing.value" @click="onMakePoster">生成海报</BtcButton>
          </div>
          <div v-if="poster.lastDataUrl.value" class="poster-preview">
            <img :src="poster.lastDataUrl.value" alt="poster preview" />
            <BtcButton variant="soft" size="sm" block @click="onSharePoster">分享/下载海报</BtcButton>
          </div>
        </section>

        <!-- ======================= 21. EmptyState 插画  ======================= -->
        <section class="sec">
          <div class="sec-title">21. EmptyState — 5 个插画模式 (替代单线 icon)</div>
          <div class="empty-grid">
            <div class="empty-card">
              <EmptyState illustration="wallet-empty" title="钱包还是空的" desc="存入第一个 BTC 开始" />
            </div>
            <div class="empty-card">
              <EmptyState illustration="no-orders" title="还没有订单" desc="去市场看看吧" />
            </div>
            <div class="empty-card">
              <EmptyState illustration="searching" title="找不到了" desc="换个关键词试试" />
            </div>
            <div class="empty-card">
              <EmptyState illustration="connecting" :title="t('wallet.not_connected')" desc="先创建或导入钱包" />
            </div>
            <div class="empty-card">
              <EmptyState illustration="error-bot" title="出错了" desc="请稍后重试" />
            </div>
          </div>
        </section>

        <!-- 模态: OrderSuccessAnimation -->
        <OrderSuccessAnimation v-model:visible="showSuccess" title="买入 BTC 成功" subtitle="0.0185 BTC @ 98,432.15" />

        <!-- 模态: TutorialOverlay -->
        <TutorialOverlay
          v-model:visible="showTutorial"
          title="K 线手势"
          :steps="[
            { title: '双指捏合缩放', desc: '放大查看具体某一段' },
            { title: '长按看价', desc: '十字光标显示该时刻 OHLC' },
            { title: '双击复位', desc: '回到默认视图' },
          ]"
          @finish="onTutorialFinish"
        />

        <div style="height:40px"></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import BtcButton from '@/components/BtcButton.vue'
import Skeleton from '@/components/Skeleton.vue'
import TickerNumber from '@/components/TickerNumber.vue'
import PriceText from '@/components/PriceText.vue'
import PercentSlider from '@/components/PercentSlider.vue'
import Switch from '@/components/Switch.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import DotIndicator from '@/components/DotIndicator.vue'
import VirtualList from '@/components/VirtualList.vue'
import LazyImage from '@/components/LazyImage.vue'
import EmptyState from '@/components/EmptyState.vue'
import OrderSuccessAnimation from '@/components/OrderSuccessAnimation.vue'
import TutorialOverlay from '@/components/TutorialOverlay.vue'
import { toast } from '@/stores/useToastStore'
import { copy } from '@/utils/clipboard'
import { usePriceFlash } from '@/composables/usePriceFlash'
import { useAssetHidden } from '@/composables/useAssetHidden'
import { useLongPress } from '@/composables/useLongPress'
import { useModal } from '@/composables/useModal'
import { useThemeStore } from '@/stores/useThemeStore'
import { useSharePoster } from '@/composables/useSharePoster'
import { useTutorial } from '@/composables/useTutorial'
import { formatCompact } from '@/utils/numberFormat'
import { haptic } from '@/utils/haptic'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
function goBack() {
  if (window.history.length > 1) router.back()
  else router.push('/')
}

// 1. BtcButton loading demo
const loadingA = ref(false)
function triggerLoading(_key: string) {
  loadingA.value = true
  setTimeout(() => (loadingA.value = false), 1500)
}

// 3. TickerNumber + PriceFlash
const btcPrice = ref(98_432.15)
function bumpPrice(pctDelta: number) {
  btcPrice.value = Number((btcPrice.value * (1 + pctDelta / 100)).toFixed(2))
}
const flashClass = usePriceFlash(() => btcPrice.value)

// 5. PercentSlider
const pct = ref(0)
const BALANCE = 0.5
const pctAmount = computed(() => (pct.value / 100) * BALANCE)
function onSnap(stop: number) {
  // haptic 已经在组件内触发过, 这里只展示
  toast.info(`吸附到 ${stop}%`, 900)
}

// 6. SegmentedControl
const orderType = ref<'limit' | 'market' | 'stop'>('limit')
const period = ref('15m')

// 7. Switch
const assetHidden = useAssetHidden()
const darkMode = ref(false)
const smallOn = ref(true)
const disabledOn = ref(true)

// 8. Snackbar 撤销
let lastDeletedItem: string | null = null
function demoSnack() {
  lastDeletedItem = `铭文 #${Math.floor(Math.random() * 9999)}`
  toast.snack(
    `已删除 ${lastDeletedItem}`,
    {
      label: '撤销',
      fn: () => {
        toast.success(`已恢复 ${lastDeletedItem}`)
        haptic.notify()
      },
    },
    'info',
    5000,
  )
}

// 9. clipboard
async function onCopy() {
  await copy('bc1qxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', '地址已复制')
}

// 13. ColorRule
const theme = useThemeStore()

// 14. DotIndicator
const dotActive = ref(0)

// 15. ContextMenu (动态 import 避免循环依赖)
const modal = useModal()
const ContextMenu = () => import('@/components/ContextMenu.vue')

async function openCtxMenu() {
  const Comp = (await ContextMenu()).default
  const result = await modal.open<{ id: string; label: string }>(Comp, {
    title: '行情操作 (BTC/USDT)',
    items: [
      { id: 'fav', label: '加入自选', icon: '★' },
      { id: 'copy', label: '复制 symbol', icon: '⧉' },
      { id: 'alert', label: '设价格预警', icon: '⏰' },
      { id: 'share', label: '分享行情卡片', icon: '↗' },
      { id: 'remove', label: '移除自选', danger: true },
    ],
  })
  if (result) {
    toast.success(`已选: ${result.label}`)
  }
}

// 12. row 1 长按触发 ContextMenu
const rowRef1 = ref<HTMLElement | null>(null)
useLongPress(rowRef1, () => {
  openCtxMenu()
})

onMounted(() => {
  // 让 dotActive 自动循环 (演示)
  setInterval(() => {
    if (document.visibilityState === 'visible') {
      dotActive.value = (dotActive.value + 1) % 5
    }
  }, 3000)
})

// 18. VirtualList — 1000 行假数据
const virtualRows = computed(() => {
  const symbols = ['BTC', 'ORDI', 'SATS', 'RUNE', 'PEPE', 'WOJAK', 'BMNT', 'DOGI', 'CATS', 'BORG']
  return Array.from({ length: 1000 }, (_, i) => ({
    id: i,
    sym: symbols[i % symbols.length] + '/USDT',
  }))
})

// 19. LazyImage — 用 picsum 或 dicebear 占位 (无外网兜底用 base64 1x1 灰色)
const lazyImages = ref([
  '',
  '',
  '',
  '',
  '',
  '',
])

// 20. OrderSuccess + Tutorial + Poster
const showSuccess = ref(false)
const showTutorial = ref(false)
const tut = useTutorial('ux-demo-kline')
const poster = useSharePoster()

async function onMakePoster() {
  await poster.generatePoster({
    title: 'DEMO 钱包地址',
    subtitle: '扫码向我转账',
    qrText: 'bc1qxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    bottomText: 'bc1qxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    watermark: 'Powered by DEMO · 比特币原生 DEX',
  })
  if (poster.lastDataUrl.value) toast.success('海报已生成')
  else toast.error('生成失败')
}

async function onSharePoster() {
  if (!poster.lastDataUrl.value) return
  const result = await poster.sharePoster(poster.lastDataUrl.value)
  if (result === 'shared') toast.success('已通过系统分享')
  else if (result === 'downloaded') toast.success('海报已下载到本地')
  else toast.error('分享失败')
}

function onTutorialFinish() {
  tut.markSeen()
  toast.success('已记录, 下次不再弹')
}
</script>

<style scoped>
.scope-ux-demo {
  background: var(--bg);
  display: flex;
  justify-content: center;
  padding: 8px;
  min-height: 100vh;
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
}
.phone {
  width: 393px;
  background: var(--bg);
  border-radius: 18px;
  overflow: hidden;
}
.content {
  padding: 8px 14px 40px;
}

/* 顶栏 */
.topbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0 6px;
}
.back {
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  color: var(--text);
}
.back:active { background: var(--dex-yellow-soft); }
.title {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.2px;
}
.subtitle {
  padding: 4px 2px 12px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--sub);
}
.subtitle code {
  background: var(--color-soft);
  padding: 1px 4px;
  border-radius: 3px;
  font-size: 10px;
}

.sec {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 10px;
}
.sec-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--dex-orange-dark);
  margin-bottom: 10px;
  letter-spacing: 0.2px;
}
.tip {
  font-size: 11px;
  color: var(--sub);
  margin-top: 8px;
  line-height: 1.5;
}
.tip code {
  background: var(--color-soft);
  padding: 1px 4px;
  border-radius: 3px;
  font-family: 'SF Mono', 'Menlo', monospace;
  font-size: 10px;
}
.tip strong {
  color: var(--dex-orange-dark);
  font-weight: 700;
}

.grid2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 8px;
}
.grid3 {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 8px;
  margin-bottom: 8px;
}

/* Skeleton 展示 */
.sk-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* Ticker demo */
.ticker-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.price-big {
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
}
.ticker-controls {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.price-alt {
  font-family: 'SF Mono', 'Menlo', monospace;
  font-size: 16px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--color-soft);
}

/* PriceText demo */
.pt-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--line);
}
.pt-row:last-child { border-bottom: none; }
.pt-label {
  font-size: 11px;
  color: var(--sub);
  min-width: 68px;
}
.pt-plain {
  font-family: 'SF Mono', 'Menlo', monospace;
  font-size: 13px;
  font-weight: 700;
  color: var(--dex-orange-dark);
}

/* Switch demo */
.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px dashed var(--line);
  font-size: 13px;
}
.switch-row:last-child { border-bottom: none; }

/* clipboard */
.addr-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.addr {
  flex: 1;
  font-family: 'SF Mono', 'Menlo', monospace;
  font-size: 11px;
  background: var(--color-soft);
  color: var(--text);
  padding: 8px 10px;
  border-radius: 8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* row-tappable demo */
.rt-list {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow: hidden;
}
.rt-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  font-size: 13px;
  border-top: 1px solid var(--line);
}
.rt-row:first-child { border-top: none; }

/*  ColorRule */
.cr-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.cr-active {
  background: var(--dex-yellow-soft) !important;
  border-color: var(--dex-yellow) !important;
  color: var(--dex-orange-dark) !important;
}
.ticker-flash-test {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 700;
  border-radius: 6px;
  font-family: 'SF Mono', 'Menlo', monospace;
  border: 1px solid var(--color-line);
}
/* 持续脉动便于演示 */
.ticker-flash-test {
  animation-iteration-count: infinite !important;
  animation-duration: 1.6s !important;
}

/*  keyboard demo */
.kb-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
}
.kb-label {
  font-size: 11px;
  color: var(--sub);
  min-width: 40px;
}
.kb-input {
  flex: 1;
  border: 1px solid var(--color-line);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 13px;
  outline: none;
  background: var(--card);
  color: var(--text);
  font-family: 'SF Mono', 'Menlo', monospace;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.kb-input:focus {
  border-color: var(--dex-yellow);
  box-shadow: 0 0 0 3px var(--brand-glow);
}

/*  VirtualList demo */
.vl-wrap {
  border: 1px solid var(--color-line);
  border-radius: 10px;
  overflow: hidden;
  background: var(--bg);
}
.vl-demo-row {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 100%;
  padding: 0 12px;
  border-top: 1px solid var(--color-line);
  font-size: 13px;
}
.vl-demo-idx {
  font-family: 'SF Mono', 'Menlo', monospace;
  font-size: 10px;
  color: var(--sub);
  min-width: 38px;
}
.vl-demo-sym {
  flex: 1;
  font-weight: 700;
  color: var(--dex-orange-dark);
}

/*  LazyImage grid */
.li-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

/*  海报 preview */
.poster-preview {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
}
.poster-preview img {
  max-width: 100%;
  width: 220px;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

/*  EmptyState 插画网格 */
.empty-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.empty-card {
  border: 1px solid var(--color-line);
  border-radius: 10px;
  background: var(--card);
  overflow: hidden;
}
.empty-card :deep(.empty-state) {
  padding: 18px 12px;
}
.empty-card :deep(.empty-illustration) {
  width: 88px;
  height: 88px;
}
</style>
