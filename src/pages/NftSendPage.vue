<!--
  NftSendPage.vue — NFT 转账页 (ERC-721 / ERC-1155).

  路由: /send/nft?chain=ethereum&contract=0x...&tokenId=123&standard=erc721
   - 显示 NFT 信息 (合约/tokenId/标准)
   - 接收方 (复用 AddressInput, 含风险扫描)
   - 数量 (仅 ERC-1155 显示)
   - 一键调 evmService.sendErc721 / sendErc1155
-->
<template>
  <div class="ns-page">
    <header class="ns-top">
      <button class="ns-back" @click="goBack">‹</button>
      <h1 class="ns-title">{{ t('send.nft_title') }}</h1>
    </header>

    <!-- NFT 信息卡 -->
    <div class="ns-nft-card">
      <div class="ns-nft-image">{{ nftEmoji }}</div>
      <div class="ns-nft-meta">
        <div class="ns-nft-title">
          {{ nftName || `Token #${tokenIdQuery}` }}
        </div>
        <div class="ns-nft-info">
          <span class="ns-info-tag">{{ standard.toUpperCase() }}</span>
          <span class="ns-info-tag">{{ chainLabel }}</span>
        </div>
        <div class="ns-nft-contract">
          合约 {{ shortAddr(contractQuery) }}
        </div>
        <div class="ns-nft-tokenid">
          Token ID: {{ tokenIdQuery }}
        </div>
      </div>
    </div>

    <!-- 接收方 -->
    <div class="ns-section">
      <label class="ns-label">接收方地址</label>
      <AddressInput
        v-model="toAddress"
        placeholder="0x... / vitalik.eth"
        :validator="evmValidator"
        :chain-id="chainQuery"
        invalid-msg="EVM 地址必须以 0x 开头, 长度 42"
      />
    </div>

    <!-- 数量 (仅 ERC-1155) -->
    <div class="ns-section" v-if="standard === 'erc1155'">
      <label class="ns-label">{{ t('common.amount') }}</label>
      <input
        v-model="amount"
        type="text"
        class="ns-input"
        placeholder="1"
        inputmode="numeric"
      />
    </div>

    <!-- gas 提示 -->
    <div class="ns-gas-hint">
      ⛽ 实际 gas 由 RPC 估算, 高峰期可能 0.005~0.02 ETH
    </div>

    <!-- 错误 (用 ErrorBanner) -->
    <ErrorBanner
      v-if="errorMsg"
      severity="error"
      :title="t('send.failed')"
      :message="errorMsg"
      retry-label="重试"
      @retry="onSubmit"
    />

    <!-- 提交按钮 -->
    <button
      class="ns-submit"
      :disabled="!canSubmit || submitting"
      @click="onSubmit">
      {{ submitting ? '发送中...' : '发送 NFT' }}
    </button>

    <!-- 成功 (统一 TransferSuccess 组件) -->
    <TransferSuccess
      v-if="successInfo"
      title="NFT 已发送"
      :amount="`${nftName || 'NFT'} #${tokenIdQuery}`"
      :to="toAddress"
      :txid="successInfo.shortHash"
      :explorer-url="successInfo.explorerUrl"
      @view-detail="viewExplorer"
      @done="goBack"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useChainStore } from '../stores/useChainStore'

import { toast } from '../stores/useToastStore'
import AddressInput from '../components/AddressInput.vue'
import TransferSuccess from '@/components/TransferSuccess.vue'
import ErrorBanner from '@/components/ErrorBanner.vue'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()
const route = useRoute()
const chainStore = useChainStore()

// 路由参数
const chainQuery = computed(() => (route.query.chain as string) || 'ethereum')
const contractQuery = computed(() => (route.query.contract as string) || '')
const tokenIdQuery = computed(() => (route.query.tokenId as string) || '')
const standard = computed<'erc721' | 'erc1155'>(() =>
  ((route.query.standard as string) || 'erc721').toLowerCase() === 'erc1155' ? 'erc1155' : 'erc721'
)
const nftName = computed(() => (route.query.name as string) || '')
const nftEmoji = computed(() => (route.query.emoji as string) || '🖼️')

const chainLabel = computed(() => {
  const c = chainStore.allChains.find(c => c.id === chainQuery.value)
  return c?.shortName ?? c?.name ?? chainQuery.value
})

const toAddress = ref('')
const amount = ref('1')
const submitting = ref(false)
const errorMsg = ref('')
const successInfo = ref<{ explorerUrl: string; shortHash: string } | null>(null)

// EVM 地址校验 (复用 ChainSendPage 同套逻辑)
function evmValidator(addr: string): boolean | string {
  if (!addr) return false
  if (!/^0x[a-fA-F0-9]{40}$/.test(addr)) return 'EVM 地址格式错误'
  return true
}

const canSubmit = computed(() => {
  if (!toAddress.value) return false
  if (!contractQuery.value || !tokenIdQuery.value) return false
  if (standard.value === 'erc1155') {
    if (!amount.value || isNaN(parseInt(amount.value)) || parseInt(amount.value) <= 0) return false
  }
  return true
})

function shortAddr(a: string): string {
  if (!a) return ''
  return `${a.slice(0, 6)}…${a.slice(-4)}`
}

async function onSubmit() {
  errorMsg.value = ''
  successInfo.value = null
  submitting.value = true
  try {
    const evmSvc = await import('../wallet/evm/evmService')

    let txHash = ''
    if (standard.value === 'erc721') {
      const r = await evmSvc.sendErc721({
        chainId: chainQuery.value,
        contractAddress: contractQuery.value,
        to: toAddress.value,
        tokenId: tokenIdQuery.value,
      })
      txHash = r.txHash
    } else {
      const r = await evmSvc.sendErc1155({
        chainId: chainQuery.value,
        contractAddress: contractQuery.value,
        to: toAddress.value,
        tokenId: tokenIdQuery.value,
        amount: amount.value,
      })
      txHash = r.txHash
    }

    const explorerBase = ({
      ethereum:  'https://etherscan.io',
      bsc:       'https://bscscan.com',
      polygon:   'https://polygonscan.com',
      arbitrum:  'https://arbiscan.io',
      optimism:  'https://optimistic.etherscan.io',
      base:      'https://basescan.org',
      avalanche: 'https://snowtrace.io',
    } as Record<string, string>)[chainQuery.value] ?? 'https://etherscan.io'
    const explorerUrl = `${explorerBase}/tx/${txHash}`
    successInfo.value = {
      explorerUrl,
      shortHash: txHash.length > 16 ? `${txHash.slice(0, 8)}...${txHash.slice(-6)}` : txHash,
    }
    toast.success('NFT 已发送')

    // 写入 pendingTxs (chainId 感知 + 地址簿)
    try {
      const { usePendingTxs } = await import('../composables/usePendingTxs')
      usePendingTxs().addPendingTx({
        txid: txHash,
        chainId: chainQuery.value,
        type: 'transfer',
        ticker: nftName.value || `NFT#${tokenIdQuery.value.slice(0, 6)}`,
        toAddress: toAddress.value,
      })
    } catch { /* ignore */ }
    try {
      const { useAddressBookStore } = await import('../stores/useAddressBookStore')
      useAddressBookStore().markUsed(toAddress.value, chainQuery.value)
    } catch { /* ignore */ }
  } catch (err: any) {
    errorMsg.value = err.message ?? String(err)
    toast.error(`发送失败: ${errorMsg.value.slice(0, 80)}`)
  } finally {
    submitting.value = false
  }
}

function goBack() {
  safeBack(router, 'send-nft')
}

function viewExplorer() {
  if (successInfo.value) window.open(successInfo.value.explorerUrl, '_blank')
}
</script>

<style scoped>
.ns-page {
  min-height: 100vh;
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  padding: 16px;
  padding-bottom: 60px;
}

.ns-top {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0 16px;
}
.ns-back {
  background: none; border: none;
  font-size: 28px;
  color: var(--text);
  cursor: pointer;
  width: 32px; height: 32px;
}
.ns-title {
  flex: 1;
  font-size: 18px;
  font-weight: 700;
  margin: 0;
}

.ns-nft-card {
  background: var(--card, #1c1c21);
  border: 1px solid var(--line, #333);
  border-radius: 14px;
  padding: 16px;
  margin-bottom: 18px;
  display: flex; gap: 14px;
  align-items: center;
}
.ns-nft-image {
  width: 64px; height: 64px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  font-size: 32px;
  flex-shrink: 0;
}
.ns-nft-meta { flex: 1; min-width: 0; }
.ns-nft-title {
  font-size: 15px; font-weight: 700;
  margin-bottom: 4px;
}
.ns-nft-info {
  display: flex; gap: 6px;
  margin-bottom: 6px;
}
.ns-info-tag {
  font-size: 10px;
  background: rgba(247, 147, 26, 0.15);
  color: var(--orange, #f7931a);
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: 600;
}
.ns-nft-contract,
.ns-nft-tokenid {
  font-size: 11px;
  font-family: monospace;
  color: var(--sub, #888);
  line-height: 1.5;
}

.ns-section {
  margin-bottom: 14px;
}
.ns-label {
  display: block;
  font-size: 12px;
  color: var(--sub, #888);
  font-weight: 500;
  margin-bottom: 6px;
}
.ns-input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--line, #333);
  border-radius: 8px;
  background: var(--card, #1c1c21);
  color: var(--text);
  font-size: 14px;
  box-sizing: border-box;
  outline: none;
}
.ns-input:focus { border-color: var(--orange, #f7931a); }

.ns-gas-hint {
  font-size: 11px;
  color: var(--sub, #888);
  background: rgba(247, 147, 26, 0.06);
  padding: 8px 10px;
  border-radius: 6px;
  margin-bottom: 12px;
}

.ns-error {
  font-size: 12px;
  color: #F45B73;
  background: rgba(244, 91, 115, 0.08);
  padding: 8px 12px;
  border-radius: 6px;
  margin-bottom: 12px;
}

.ns-submit {
  width: 100%;
  padding: 14px;
  background: var(--orange, #f7931a);
  color: #fff;
  border: none;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}
.ns-submit:disabled { opacity: 0.4; cursor: not-allowed; }

.ns-success {
  margin-top: 18px;
  padding: 18px;
  background: rgba(25, 195, 125, 0.1);
  border: 1px solid rgba(25, 195, 125, 0.3);
  border-radius: 12px;
  text-align: center;
}
.ns-success-icon { font-size: 36px; color: #19C37D; }
.ns-success-title { font-weight: 700; margin: 6px 0; }
.ns-success-link {
  color: var(--orange, #f7931a);
  font-family: monospace;
  font-size: 12px;
  text-decoration: none;
}
</style>
