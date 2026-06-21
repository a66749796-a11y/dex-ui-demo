<!--
  ChannelAssetsTabs.vue — L2 通道资产 Tab 组件 (UI 展示)

  字段说明:
  - 用 BtcButton + addressExplorerUrl + 内部 useChannelStore
  - props.assets (ChannelAsset[]: symbol/type/amountSat/amountFormatted), 内部 adapter 映射

  布局:
  - 顶部资产 Tab 列 (BRC20 / ORDX / Runes) + 切换下划线动画
  - 右侧 L1 / L2 explorer 链接 ([SAFETY-SCRUBBED] demo 版指向占位 example.invalid, 不连真实浏览器)
  - 资产列表: 圆形首字母头像 + 资产名 + 数量 + Splicing-Out / Unlock 双按钮

  事件: splicing_out, unlock, update:modelValue (Tab 切换)
  Props: modelValue (默认选中 Tab), assets (ChannelAsset[])
-->
<template>
  <div class="cat-root">
    <!-- 资产类型 Tabs (BRC20 / ORDX / Runes) -->
    <div class="cat-tabs-bar">
      <nav class="cat-tabs-nav">
        <button
          v-for="(type, index) in assetTypes"
          :key="index"
          @click="selectedType = type"
          class="cat-tab-btn"
          :class="{ 'cat-tab-active': selectedType === type }"
        >
          {{ t(`channelAssetsTabs.assetType.${type}`) }}
          <div class="cat-tab-underline" :class="{ 'cat-tab-underline-active': selectedType === type }" />
        </button>
      </nav>

      <div class="cat-tabs-actions">
        <span class="cat-link-wrap" :title="t('channelAssetsTabs.viewTradeHistory')">
          <a
            :href="l1ExplorerUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="cat-link"
          >
            <span class="cat-link-icon">L1</span>
          </a>
        </span>
        <span class="cat-link-wrap" :title="t('channelAssetsTabs.viewL2History')">
          <a
            :href="l2ExplorerUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="cat-link"
          >
            <span class="cat-link-icon cat-link-icon-l2">L2</span>
          </a>
        </span>
      </div>
    </div>

    <!-- 资产列表 -->
    <div class="cat-asset-list">
      <div
        v-for="asset in filteredAssets"
        :key="asset.symbol + asset.type"
        class="cat-asset-row"
      >
        <!-- 圆形首字母头像 -->
        <div class="cat-asset-avatar">
          <span>{{ getLabel(asset).charAt(0).toUpperCase() }}</span>
        </div>

        <div class="cat-asset-body">
          <!-- 第一行: 资产名 + 数量 -->
          <div class="cat-asset-name-row">
            <div class="cat-asset-label">{{ getLabel(asset).toUpperCase() }}</div>
            <div class="cat-asset-amount">{{ formatAmount(asset) }}</div>
          </div>

          <!-- 第二行: 双按钮 (Splicing-Out + Unlock) -->
          <div class="cat-asset-actions">
            <BtcButton
              size="sm"
              variant="ghost"
              class="cat-action-btn"
              @click="$emit('splicing_out', asset)"
            >
              <span class="cat-btn-icon">↗</span>
              {{ t('channelAssetsTabs.splicingOut') }}
            </BtcButton>
            <BtcButton
              size="sm"
              variant="ghost"
              class="cat-action-btn"
              @click="$emit('unlock', asset)"
            >
              <span class="cat-btn-icon">🔓</span>
              {{ t('channelAssetsTabs.unlock') }}
            </BtcButton>
          </div>
        </div>
      </div>

      <!-- 空状态 -->
      <div v-if="filteredAssets.length === 0" class="cat-empty">
        {{ t('channelAssetsTabs.empty') }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useChannelStore } from '@/stores/useChannelStore'
import { useWalletStore } from '@/stores/useWalletStore'
import { useT } from '@/i18n'
import { addressExplorerUrl } from '@/utils/explorerUrl'
import BtcButton from '@/components/BtcButton.vue'
import type { ChannelAsset } from '@/stores/useChannelStore'

// === Props / Emits (1:1 上游) ===
const props = defineProps<{
  modelValue?: string
  assets: ChannelAsset[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'splicing_out', asset: ChannelAsset): void
  (e: 'unlock', asset: ChannelAsset): void
}>()

const { t } = useT()

// === Store wiring (内部 store 路径) ===
const channelStore = useChannelStore()
const walletStore = useWalletStore()
const { network } = storeToRefs(walletStore)
const { channels } = storeToRefs(channelStore)

// 当前选中通道 (取第一条, 跟其它页面一致)
const channel = computed(() => channels.value[0] || null)

// === Tab 类型 (1:1 上游: BRC20 / ORDX / Runes) ===
const assetTypes = ['BRC20', 'ORDX', 'Runes'] as const
type AssetTabType = typeof assetTypes[number]
const selectedType = ref<AssetTabType>(
  (assetTypes as readonly string[]).includes(props.modelValue || '')
    ? (props.modelValue as AssetTabType)
    : assetTypes[0],
)

// === L1 / L2 explorer URL ===
// [SAFETY-SCRUBBED] 原 L1 默认指向真实 mempool.space 区块浏览器, 改为占位 example.invalid.
const l1ExplorerUrl = computed(() => {
  const addr = channel.value?.address || ''
  if (!addr) return 'https://example.invalid'
  return addressExplorerUrl(addr, network.value as 'livenet' | 'testnet' | 'signet')
})

// [SAFETY-SCRUBBED] L2 explorer 也改为占位 example.invalid, 不指向任何真实自定义端点.
const l2ExplorerUrl = computed(() => {
  const addr = channel.value?.address || ''
  const envBase = (import.meta.env.VITE_DEMO_L2_MEMPOOL_BASE as string | undefined)?.trim()
  const isSafe = envBase && /^https?:\/\/[^\s<>"'`]+$/i.test(envBase)
  const base = (isSafe ? envBase! : 'https://example.invalid').replace(/\/+$/, '')
  if (!addr) return base
  return `${base}/address/${encodeURIComponent(addr)}`
})

// === Asset adapter (内部 ChannelAsset → Asset 字段语义) ===

/** 取显示用 label (ChannelAsset.symbol) */
function getLabel(asset: ChannelAsset): string {
  return asset.symbol || ''
}

/** Tab 类型 → 内部 AssetCategory 集合
 *  - BRC20 → brc20
 *  - ORDX  → ordx + ordinals (ORDX 是 ordinals 扩展, 合并显示)
 *  - Runes → runes
 */
function tabMatchesAsset(tab: AssetTabType, asset: ChannelAsset): boolean {
  switch (tab) {
    case 'BRC20':
      return asset.type === 'brc20'
    case 'ORDX':
      return asset.type === 'ordx' || asset.type === 'ordinals'
    case 'Runes':
      return asset.type === 'runes'
    default:
      return false
  }
}

// === 过滤资产 ===
const filteredAssets = computed(() => {
  return props.assets.filter((asset) => {
    if (!asset) return false
    return tabMatchesAsset(selectedType.value, asset)
  })
})

// === 格式化金额 ===
//   内部 ChannelAsset.amountFormatted 已是 '0.00518 BTC' / '10,000 DEMO' 等成品串,
//   直接用; 兜底用 amountSat 千分位
function formatAmount(asset: ChannelAsset): string {
  if (asset.amountFormatted) return asset.amountFormatted
  const n = Number(asset.amountSat) || 0
  return n.toLocaleString('en-US')
}

// === Tab 切换同步 modelValue ===
watch(selectedType, (newType) => {
  emit('update:modelValue', newType)
})
</script>

<style scoped>
.cat-root {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* === Tabs Bar === */
.cat-tabs-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #3f3f46;
  margin-bottom: 4px;
}
.cat-tabs-nav {
  display: flex;
  gap: 16px;
  margin-bottom: -1px;
}
.cat-tab-btn {
  position: relative;
  padding: 8px 4px;
  background: transparent;
  border: none;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-weight: 600;
  font-size: 13px;
  color: #71717a;
  cursor: pointer;
  transition: color 0.15s ease;
}
.cat-tab-btn.cat-tab-active {
  color: #fafafa;
}
.cat-tab-underline {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(to right, #f7931a, rgba(247, 147, 26, 0.5));
  transform: scaleX(0);
  transition: transform 0.2s ease;
}
.cat-tab-underline.cat-tab-underline-active {
  transform: scaleX(1);
}

.cat-tabs-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px;
  margin-bottom: 4px;
}
.cat-link-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 6px;
  height: 24px;
  border: 1px solid #52525b;
  border-radius: 4px;
  background: transparent;
  transition: background 0.15s ease;
}
.cat-link-wrap:hover {
  background: #3f3f46;
}
.cat-link {
  display: inline-flex;
  align-items: center;
  text-decoration: none;
  color: #a1a1aa;
  transition: color 0.15s ease;
}
.cat-link:hover {
  color: #f7931a;
}
.cat-link-icon {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.5px;
}
.cat-link-icon-l2 {
  color: #fbbf24;
}

/* === Asset List === */
.cat-asset-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.cat-asset-row {
  display: flex;
  align-items: flex-start;
  padding: 12px;
  padding-left: 4px;
  background: #18181b;
  border: 1px solid #27272a;
  border-radius: 8px;
  transition: border-color 0.15s ease;
}
.cat-asset-row:hover {
  border-color: rgba(247, 147, 26, 0.4);
}
.cat-asset-avatar {
  width: 40px;
  height: 40px;
  margin-top: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #3f3f46;
  color: #e4e4e7;
  font-weight: 700;
  font-size: 16px;
  flex-shrink: 0;
}
.cat-asset-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  margin-left: 12px;
  min-height: 48px;
}
.cat-asset-name-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.cat-asset-label {
  color: #a1a1aa;
  font-weight: 500;
  font-size: 14px;
}
.cat-asset-amount {
  color: #d4d4d8;
  font-weight: 600;
  font-size: 13px;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
}
.cat-asset-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}
.cat-action-btn {
  /* 跟随 BtcButton ghost 主题 */
  font-size: 12px;
}
.cat-btn-icon {
  display: inline-block;
  margin-right: 4px;
  font-size: 13px;
}
.cat-empty {
  padding: 24px 12px;
  text-align: center;
  color: #71717a;
  font-size: 13px;
  background: #18181b;
  border: 1px dashed #3f3f46;
  border-radius: 8px;
}
</style>
