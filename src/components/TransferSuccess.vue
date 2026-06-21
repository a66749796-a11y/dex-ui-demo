<!--
  TransferSuccess.vue — 统一转账成功页 (品质打磨 v2)

  使用场景:
  - BTC / 铭文 / BRC-20 / NFT 转账完成后展示
  - 替代各页面散落的 "成功" 状态 UI

  设计原则:
  - 顶部大型对勾动画 (success ✓ 出现 0.5s)
  - 统一字段 (金额 / 接收地址 / 网络费 / txid 链接)
  - 默认 2 个按钮 (查看详情 / 完成)
  - 简洁: 不超过一屏

  Props:
  - title:      主标题 (默认: "转账成功")
  - amount:     金额 (含单位)
  - to:         接收地址
  - fee:        网络费 (可选)
  - txid:       交易 ID (跳区块浏览器)
  - explorerUrl: 自定义浏览器链接 ([SAFETY-SCRUBBED] demo 版默认指向占位域名, 不连真实浏览器)

  Events:
  - viewDetail  点击"查看详情"
  - done        点击"完成"

  Slots:
  - extra-fields  追加字段 (插入在 fee 下方)

  示例:
    <TransferSuccess
      :amount="`${sendAmt} BTC`"
      :to="toAddress"
      :fee="`${feeRate} sat/vB`"
      :txid="txid"
      @done="$router.replace('/wallet/btc')"
    />
-->
<template>
  <div class="transfer-success">
    <div class="ts-icon-wrap">
      <svg
        class="ts-check"
        viewBox="0 0 52 52"
        width="80"
        height="80"
      >
        <circle class="ts-check-circle" cx="26" cy="26" r="25" fill="none" />
        <path class="ts-check-mark" fill="none" d="M14 27 l8 8 l16 -16" />
      </svg>
    </div>

    <div class="ts-title">{{ title }}</div>

    <div class="ts-fields">
      <div v-if="amount" class="ts-row">
        <span class="ts-label">金额</span>
        <span class="ts-value ts-amount">{{ amount }}</span>
      </div>
      <div v-if="to" class="ts-row">
        <span class="ts-label">接收</span>
        <span class="ts-value ts-mono">{{ truncatedTo }}</span>
      </div>
      <div v-if="fee" class="ts-row">
        <span class="ts-label">网络费</span>
        <span class="ts-value">{{ fee }}</span>
      </div>

      <slot name="extra-fields" />

      <div v-if="txid" class="ts-row">
        <span class="ts-label">TxID</span>
        <a
          :href="resolvedExplorerUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="ts-value ts-mono ts-link"
        >
          {{ truncatedTxid }}
          <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
            <polyline points="15 3 21 3 21 9"/>
            <line x1="10" y1="14" x2="21" y2="3"/>
          </svg>
        </a>
      </div>
    </div>

    <div class="ts-actions">
      <button
        v-if="txid"
        class="ts-btn ts-btn-secondary"
        @click="$emit('viewDetail')"
      >查看详情</button>
      <button
        class="ts-btn ts-btn-primary"
        @click="$emit('done')"
      >完成</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useWalletStore } from '@/stores/useWalletStore'
import { txExplorerUrl } from '@/utils/explorerUrl'

const props = withDefaults(defineProps<{
  title?: string
  amount?: string
  to?: string
  fee?: string
  txid?: string
  explorerUrl?: string
}>(), {
  title: '转账成功',
})

const walletStore = useWalletStore()

defineEmits<{
  (e: 'viewDetail'): void
  (e: 'done'): void
}>()

const truncatedTo = computed(() => {
  if (!props.to) return ''
  if (props.to.length <= 16) return props.to
  return `${props.to.slice(0, 8)}...${props.to.slice(-6)}`
})

const truncatedTxid = computed(() => {
  if (!props.txid) return ''
  if (props.txid.length <= 16) return props.txid
  return `${props.txid.slice(0, 8)}...${props.txid.slice(-6)}`
})

const resolvedExplorerUrl = computed(() => {
  if (props.explorerUrl) return props.explorerUrl
  // : 原硬编码 mainnet, testnet 用户发送后点链接跳 404
  return props.txid ? txExplorerUrl(props.txid, walletStore.network) : ''
})
</script>

<style scoped>
.transfer-success {
  padding: 32px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.ts-icon-wrap {
  margin-bottom: 16px;
}

.ts-check {
  display: block;
}
.ts-check-circle {
  stroke: #19C37D;
  stroke-width: 2;
  stroke-dasharray: 158;
  stroke-dashoffset: 158;
  animation: ts-circle 0.5s ease-out forwards;
}
.ts-check-mark {
  stroke: #19C37D;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 36;
  stroke-dashoffset: 36;
  animation: ts-mark 0.4s ease-out 0.4s forwards;
}

@keyframes ts-circle {
  to { stroke-dashoffset: 0; }
}
@keyframes ts-mark {
  to { stroke-dashoffset: 0; }
}

.ts-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--text, #f5f5f5);
  margin-bottom: 24px;
}

.ts-fields {
  width: 100%;
  background: var(--card, rgba(255,255,255,0.04));
  border-radius: 12px;
  padding: 4px 16px;
  margin-bottom: 24px;
}

.ts-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid var(--line, rgba(255, 255, 255, 0.08));
  font-size: 13px;
}
.ts-row:last-child {
  border-bottom: none;
}

.ts-label {
  color: var(--sub, #707A8A);
}
.ts-value {
  color: var(--text, #f5f5f5);
  font-weight: 600;
  text-align: right;
  max-width: 60%;
  word-break: break-all;
}
.ts-amount {
  font-size: 15px;
  color: var(--orange, #f7931a);
}
.ts-mono {
  font-family: 'SF Mono', Menlo, monospace;
  font-size: 12px;
}
.ts-link {
  color: #707A8A;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.ts-link:hover {
  text-decoration: underline;
}

.ts-actions {
  width: 100%;
  display: flex;
  gap: 12px;
  margin-top: 8px;
}

.ts-btn {
  flex: 1;
  padding: 13px 0;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 700;
  border: none;
  cursor: pointer;
  transition: all 0.15s;
}
.ts-btn-primary {
  background: var(--orange, #f7931a);
  color: #fff;
}
.ts-btn-primary:hover {
  background: #ffa83a;
}
.ts-btn-secondary {
  background: var(--card-2, rgba(255, 255, 255, 0.08));
  color: var(--text, #f5f5f5);
}
.ts-btn-secondary:hover {
  background: rgba(255,255,255,0.10);
}
</style>
