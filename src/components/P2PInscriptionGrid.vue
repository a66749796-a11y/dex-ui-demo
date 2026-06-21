<!--
  [SAFETY-NEUTERED] P2PInscriptionGrid —— 纯 UI 展示版占位组件。

  原组件用于展示来自 Nostr OpenOrdex 的 P2P 挂单卡片网格。展示版已关闭一切 P2P/OTC
  网络读取(见 nostrOrdexApi.isNostrEnabled = false)与成交能力,故此处仅渲染一个中性占位,
  保留组件接口让父页面(WalletMarketHubPage / Brc20MarketCenter)继续正常构建与渲染。
-->
<template>
  <div class="p2p-grid-demo">
    <p class="p2p-grid-demo__title">P2P 挂单展示</p>
    <p class="p2p-grid-demo__hint">
      演示版未连接任何真实挂单网络,此区块仅作界面占位。
    </p>
  </div>
</template>

<script setup lang="ts">
// 接受父组件的全部 props/events(声明为可选,纯占位,不做任何处理)。
defineProps<{
  items?: unknown[]
  loading?: boolean
  refreshing?: boolean
  inscriptionItems?: unknown[]
  inscriptionLoading?: boolean
}>()
defineEmits<{
  (e: 'click', payload?: unknown): void
  (e: 'refresh'): void
  (e: 'refresh-inscriptions'): void
}>()
</script>

<style scoped>
.p2p-grid-demo {
  padding: 40px 16px;
  text-align: center;
  color: var(--text-secondary, #888);
}
.p2p-grid-demo__title {
  font-size: 15px;
  font-weight: 600;
  margin: 0 0 8px;
}
.p2p-grid-demo__hint {
  font-size: 13px;
  margin: 0;
  opacity: 0.8;
}
</style>
