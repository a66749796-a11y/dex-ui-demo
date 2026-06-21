<!--
  AssetInfoCardMatch.vue — Match 撮合页顶部资产信息卡 (撮合页)

  设计:
    - icon 占位: ticker 首字母 (圆形渐变, 等 U-BE-2 后端元数据接口出 logo URL 再升级)
    - ticker 名: 从 pair 拆出 assetA (主交易资产)
    - 合约地址截断: contractUrl.slice(0, 8) + '...' + slice(-4)
    - Detail 跳转: router-link 到 /asset/:id, id 用 ticker
    - 描述 / 社交链接 字段 placeholder (后端元数据接口未 ready)

  约束: 不引官方任何域名, 所有数据来自父级 props.
-->
<template>
  <div class="asset-info-card">
    <div class="aic-left">
      <div class="aic-icon" :style="{ background: bg }">{{ initial }}</div>
      <div class="aic-meta">
        <div class="aic-name">{{ ticker }}</div>
        <div class="aic-contract mono small" :title="contractUrl || '无合约地址'">
          {{ shortContract }}
        </div>
        <div class="aic-desc">{{ description || '资产描述待后端元数据接口接入' }}</div>
      </div>
    </div>
    <div class="aic-right">
      <div class="aic-socials">
        <span class="aic-social-ph">官 / 推 / 群</span>
      </div>
      <button class="aic-detail-btn" @click="onDetail">详情</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'

interface Props {
  ticker: string                  // 资产 ticker (assetA)
  contractUrl?: string            // 合约 URL (订单 contractUrl 或资产元数据)
  description?: string            // 描述 (placeholder 用)
}
const props = defineProps<Props>()
const router = useRouter()

const initial = computed(() => (props.ticker || '?').charAt(0).toUpperCase())
const bg = computed(() => {
  // 简单稳定的颜色: 用 ticker char code 取色
  const t = props.ticker || ''
  const seed = t.charCodeAt(0) || 0
  const hue = (seed * 37) % 360
  return `linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${(hue + 60) % 360} 70% 45%))`
})

const shortContract = computed(() => {
  const url = props.contractUrl || ''
  if (!url) return '—'
  if (url.length <= 12) return url
  return url.slice(0, 8) + '...' + url.slice(-4)
})

function onDetail() {
  if (!props.ticker) return
  router.push({ name: 'asset-detail', params: { id: props.ticker } })
}
</script>

<style scoped>
.asset-info-card {
  display: flex;
  justify-content: space-between;
  align-items: stretch;
  padding: 12px;
  margin: 12px 12px 8px;
  background: var(--color-surface-1, #181a26);
  border: 1px solid var(--color-border, #2a2e3f);
  border-radius: 12px;
  gap: 12px;
}
.aic-left {
  display: flex;
  gap: 12px;
  flex: 1;
  min-width: 0;
}
.aic-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-weight: 700;
  font-size: 18px;
  flex-shrink: 0;
}
.aic-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.aic-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text, #e6e8ef);
}
.aic-contract {
  font-size: 11px;
  color: var(--color-text-secondary, #9ba0b3);
}
.aic-desc {
  font-size: 11px;
  color: var(--color-text-tertiary, #6c7080);
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 240px;
}
.aic-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: space-between;
  gap: 6px;
}
.aic-socials {
  font-size: 11px;
  color: var(--color-text-tertiary, #6c7080);
}
.aic-detail-btn {
  padding: 6px 12px;
  background: var(--color-accent, #6c63ff);
  border: 0;
  border-radius: 6px;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.aic-detail-btn:hover {
  background: var(--color-accent-hover, #7a72ff);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.small {
  font-size: 11px;
}
</style>
