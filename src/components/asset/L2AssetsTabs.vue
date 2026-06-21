<template>
  <div class="l2-assets-tabs">
    <!-- 资产类型 Tabs (BRC20 / ORDX / Runes) -->
    <div class="tabs-bar">
      <nav class="tabs-nav">
        <button
          v-for="type in assetTypes"
          :key="type"
          @click="selectedType = type"
          class="tab-btn"
          :class="{ 'tab-active': selectedType === type }">
          {{ type }}
        </button>
      </nav>
      <div class="tabs-actions">
        <button class="icon-btn" @click="$emit('refresh')" title="刷新">↻</button>
        <a :href="mempoolUrl" target="_blank" class="icon-btn" title="区块浏览器">🔗</a>
      </div>
    </div>

    <!-- 资产列表 -->
    <div class="asset-list">
      <div v-for="asset in filteredAssets" :key="asset.id || asset.ticker" class="asset-row">
        <!-- Logo (首字母圆) -->
        <div class="asset-logo">
          <span>{{ (asset.label || asset.ticker || '?').charAt(0).toUpperCase() }}</span>
        </div>

        <div class="asset-info">
          <!-- 资产名称 + 数量 -->
          <div class="asset-name-row">
            <div class="asset-label">{{ (asset.label || asset.ticker || '').toUpperCase() }}</div>
            <div class="asset-amount">{{ formatAmount(asset) }}</div>
          </div>

          <!-- 操作按钮: 发送 + 提回主网 -->
          <div class="asset-actions">
            <button class="action-btn" @click="$emit('send', asset)">↑ 发送</button>
            <button
              class="action-btn action-withdraw"
              :disabled="!canWithdraw"
              @click="$emit('withdraw', asset)">
              ↗ 提回主网
            </button>
          </div>
        </div>
      </div>

      <!-- 空列表占位 -->
      <div v-if="filteredAssets.length === 0" class="empty">
        当前类别没有资产 — 通过 "提回主网" 退回 (演示)
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'

// 资产接口 - 通用 Asset 字段 (id/ticker/label/amount/type)
interface Asset {
  id?: string
  ticker: string
  label?: string
  amount: number | string
  type?: string  // BRC20 / ORDX / Runes
}

const props = defineProps<{
  modelValue?: string
  assets: Asset[]
  address?: string  // 展示用 P2TR 地址 (用于浏览器 URL)
  canWithdraw?: boolean  // 是否允许提回主网 (助记词/WIF 钱包 = true)
}>()

const emit = defineEmits(['update:modelValue', 'send', 'withdraw', 'refresh'])

// 资产类型 (BRC20 / ORDX / Runes)
const assetTypes = ['BRC20', 'ORDX', 'Runes']
const selectedType = ref(props.modelValue || assetTypes[0])

// [SAFETY-SCRUBBED] 原 explorer 链接直接拼真实 mempool.space, 改为占位 example.invalid.
const mempoolUrl = computed(() => {
  return props.address ? `https://example.invalid/address/${props.address}` : 'https://example.invalid'
})

// canWithdraw: 助记词 + 私钥钱包能 withdraw, 由 parent 传入
const canWithdraw = computed(() => props.canWithdraw !== false)

// 过滤资产 - 按 selectedType 过滤 (type 字段大小写不严)
const filteredAssets = computed(() => {
  return props.assets.filter(asset => {
    if (!asset) return false
    if (!asset.type) return selectedType.value === 'BRC20'  // 没 type 默认 BRC20
    const assetType = String(asset.type).toUpperCase().replace('BRC-20', 'BRC20')
    return selectedType.value === assetType
  })
})

// 格式化金额
const formatAmount = (asset: Asset) => {
  const n = Number(asset.amount) || 0
  return n.toLocaleString('en-US')
}

watch(selectedType, (newType) => emit('update:modelValue', newType))
</script>

<style scoped>
.l2-assets-tabs {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px 0;
}
.tabs-bar {
  display: flex;
  justify-content: space-between;
  border-bottom: 1px solid #444;
  margin-bottom: 12px;
}
.tabs-nav {
  display: flex;
  gap: 16px;
}
.tab-btn {
  padding: 8px 4px;
  background: transparent;
  border: none;
  color: #888;
  cursor: pointer;
  font-weight: 600;
  font-size: 14px;
  border-bottom: 2px solid transparent;
}
.tab-btn.tab-active {
  color: #fff;
  border-bottom-color: #f7931a;
}
.tabs-actions {
  display: flex;
  gap: 8px;
}
.icon-btn {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  color: #ccc;
  cursor: pointer;
  text-decoration: none;
  font-size: 16px;
}
.asset-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.asset-row {
  display: flex;
  align-items: flex-start;
  padding: 12px;
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 8px;
  gap: 12px;
}
.asset-logo {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #444;
  color: #eee;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  font-size: 18px;
  flex-shrink: 0;
}
.asset-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.asset-name-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.asset-label {
  color: #ccc;
  font-weight: 500;
}
.asset-amount {
  color: #eee;
  font-weight: 600;
  font-size: 14px;
}
.asset-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
.action-btn {
  padding: 6px 12px;
  background: #2a2a2a;
  border: 1px solid #555;
  border-radius: 4px;
  color: #ccc;
  font-size: 12px;
  cursor: pointer;
}
.action-btn:hover {
  background: #333;
  border-color: #777;
}
.action-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.action-withdraw {
  color: #f7931a;
  border-color: #f7931a;
}
.empty {
  text-align: center;
  color: #777;
  padding: 24px;
  font-size: 13px;
}
</style>
