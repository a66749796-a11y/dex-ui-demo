<!--
  KlineMiniChart.vue — 现货页内嵌的迷你 K 线 (折叠区)

  设计目标 (用户需求 2026-05-12 "内嵌 折叠可以有 跳转保留"):
    - 默认折叠, 展开后省空间 (高度 ~140px), 只显示主图蜡烛
    - 不带工具条 / 周期切换 / 指标 / 十字星 → 这些重型功能去独立 K 线页看 (TradeDepthViewPage)
    - 数据真接: api.getKlines, pair 变 / 周期变 → 重拉

  Props:
    - symbol: string (必填) — 交易对 显示 "DEMO/SAT" 或后端 path 形式
    - interval?: string = '1H' — K 线周期
    - limit?: number = 60 — 拉取根数
    - height?: number = 140 — 容器高度 px
-->
<template>
  <div class="mini-kline" :style="{ height: height + 'px' }">
    <div v-if="loading" class="mini-kline-loading">加载中…</div>
    <div v-else-if="errMsg" class="mini-kline-err">{{ errMsg }}</div>
    <div v-else-if="data.length === 0" class="mini-kline-empty">暂无数据</div>
    <div ref="containerRef" class="mini-kline-canvas"></div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { init, dispose, type Chart, type KLineData, LineType, CandleType } from 'klinecharts'
import { api, isBackendEnabled, type BackendKline } from '@/api/backend'

interface Props {
  symbol: string
  interval?: string
  limit?: number
  height?: number
}
const props = withDefaults(defineProps<Props>(), {
  interval: '1H',
  limit: 60,
  height: 140,
})

const containerRef = ref<HTMLDivElement | null>(null)
const loading = ref(false)
const errMsg = ref('')
const data = ref<BackendKline[]>([])

let chart: Chart | null = null

function periodMs(p: string): number {
  switch (p) {
    case '1m': return 60_000
    case '5m': return 5 * 60_000
    case '15m': return 15 * 60_000
    case '30m': return 30 * 60_000
    case '1H': return 60 * 60_000
    case '4H': return 4 * 60 * 60_000
    case '1D': return 24 * 60 * 60_000
    default: return 60 * 60_000
  }
}

function toKLineData(arr: BackendKline[]): KLineData[] {
  const step = periodMs(props.interval)
  const now = Date.now()
  return arr
    .map((k, i) => ({
      timestamp: k.time && k.time > 0 ? k.time : now - (arr.length - 1 - i) * step,
      open: parseFloat(k.open) || 0,
      high: parseFloat(k.high) || 0,
      low: parseFloat(k.low) || 0,
      close: parseFloat(k.close) || 0,
      volume: parseFloat(k.volume) || 0,
    }))
    .filter(k => isFinite(k.open) && isFinite(k.close) && k.close > 0)
}

function initChart() {
  if (!containerRef.value || chart) return
  try {
    const c = init(containerRef.value, {
      styles: {
        grid: {
          horizontal: { color: 'rgba(0,0,0,0.04)', size: 1, style: LineType.Dashed, dashedValue: [2, 2] },
          vertical: { show: false },
        },
        candle: {
          type: CandleType.CandleSolid,
          bar: {
            upColor: '#16C784',
            downColor: '#F45B73',
            upBorderColor: '#16C784',
            downBorderColor: '#F45B73',
            upWickColor: '#16C784',
            downWickColor: '#F45B73',
            noChangeColor: '#888',
            noChangeBorderColor: '#888',
            noChangeWickColor: '#888',
          },
          priceMark: {
            show: true,
            high: { show: false },
            low: { show: false },
            last: {
              show: true,
              upColor: '#16C784',
              downColor: '#F45B73',
              noChangeColor: '#888',
              line: { show: true, style: LineType.Dashed, dashedValue: [3, 3], size: 1 },
              text: { show: true, size: 10, paddingLeft: 3, paddingRight: 3, paddingTop: 1, paddingBottom: 1, borderRadius: 2 },
            },
          },
          tooltip: { showRule: 'none' as any },
        },
        indicator: { tooltip: { showRule: 'none' as any } },
        crosshair: { show: false },
        xAxis: { show: false },
        yAxis: {
          show: true,
          inside: true,
          axisLine: { show: false },
          tickLine: { show: false },
          tickText: { color: 'rgba(0,0,0,0.45)', size: 9 },
        },
        separator: { size: 0 },
      },
    })
    if (c) chart = c
  } catch (e) {
    console.warn('[KlineMini] init fail:', e)
  }
}

async function loadKlines() {
  if (!isBackendEnabled()) {
    errMsg.value = '后端未连接'
    return
  }
  loading.value = true
  errMsg.value = ''
  try {
    const r = await api.getKlines(props.symbol, props.interval, props.limit)
    data.value = r.klines || []
  } catch (e: any) {
    errMsg.value = '加载失败: ' + (e?.message || String(e))
    data.value = []
  } finally {
    loading.value = false
    await nextTick()
    initChart()
    if (chart) {
      try {
        chart.applyNewData(toKLineData(data.value))
      } catch (e) {
        console.warn('[KlineMini] applyNewData fail:', e)
      }
    }
  }
}

onMounted(() => {
  void loadKlines()
})

onUnmounted(() => {
  if (chart && containerRef.value) {
    try { dispose(containerRef.value) } catch {}
    chart = null
  }
})

// pair / interval 变 → 重新拉
watch(() => [props.symbol, props.interval], async () => {
  await loadKlines()
})

defineExpose({ reload: loadKlines })
</script>

<style scoped>
.mini-kline {
  position: relative;
  width: 100%;
  background: var(--color-card, #fff);
  border-radius: 8px;
  overflow: hidden;
}
.mini-kline-canvas {
  width: 100%;
  height: 100%;
}
.mini-kline-loading,
.mini-kline-err,
.mini-kline-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--color-sub, #888);
  pointer-events: none;
  z-index: 1;
}
.mini-kline-err { color: #F45B73; }
</style>
