<!--
  EcosystemMarketCard — 跨生态市场链接卡 (通用组件)

  在任何资产详情页 (Inscription / Stamp / SRC-20 / BRC-20) 显示一组指向
  外部第三方市场的链接, 让用户一眼对比多个市场的挂单/价格.

  设计:
    - 接受 markets prop: 数组, 每项 { name, icon, url, sub? }
    - 自动按行渲染, 每行可点击跳外链 (target="_blank")
    - 支持自定义标题 + 子标题
    - 视觉风格与 .sd-card / .is-card 一致 (卡片, 暗色, 白色透明边)

  用法示例 ([SAFETY-SCRUBBED] markets 由父组件传入; demo 版应传占位 url):
  ```vue
  <EcosystemMarketCard
    title="🔍 跨市场找此挂单"
    :markets="[
      { name: '市场 A', sub: '示例', url: 'https://example.invalid' },
      { name: '市场 B', sub: '示例', url: 'https://example.invalid' },
    ]"
  />
  ```
-->
<template>
  <div class="emc-card">
    <div class="emc-header">
      <span class="emc-title">{{ title }}</span>
      <span v-if="subtitle" class="emc-subtitle">{{ subtitle }}</span>
    </div>
    <a
      v-for="m in markets"
      :key="m.url"
      :href="m.url"
      target="_blank"
      rel="noopener noreferrer"
      class="emc-link"
    >
      <span class="emc-link-name">{{ m.name }}</span>
      <small v-if="m.sub" class="emc-link-sub">{{ m.sub }}</small>
      <span class="emc-link-arrow">↗</span>
    </a>
  </div>
</template>

<script setup lang="ts">
export interface EcosystemMarket {
  /** 市场名称 (含 emoji) */
  name: string
  /** 市场 URL */
  url: string
  /** 副标题 (可选), 如 '官方主市场, 看出价/成交' */
  sub?: string
}

defineProps<{
  /** 卡标题, 如 '🔍 跨市场找此 Stamp 挂单' */
  title: string
  /** 卡副标题 (可选) */
  subtitle?: string
  /** 市场链接列表 */
  markets: EcosystemMarket[]
}>()
</script>

<style scoped>
.emc-card {
  margin: 12px 14px 0;
  padding: 12px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
}
.emc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.emc-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--text, #fff);
}
.emc-subtitle {
  font-size: 10px;
  color: var(--sub, #707A8A);
}
.emc-link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  margin-top: 6px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  text-decoration: none;
  color: var(--text, #fff);
  cursor: pointer;
  transition: all 0.15s;
}
.emc-link:first-child { margin-top: 0; }
.emc-link:hover {
  border-color: rgba(247, 147, 26, 0.45);
  background: rgba(247, 147, 26, 0.06);
  transform: translateX(2px);
}
.emc-link-name {
  font-size: 13px;
  font-weight: 600;
}
.emc-link-sub {
  flex: 1;
  font-size: 10px;
  color: var(--sub, #707A8A);
  margin-left: 4px;
}
.emc-link-arrow {
  font-size: 14px;
  color: var(--sub, #707A8A);
  font-weight: 700;
}
.emc-link:hover .emc-link-arrow {
  color: #9c8aff;
}
</style>
