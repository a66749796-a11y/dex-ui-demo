/**
 * useChannelReadStore — 通道只读展示 (演示)
 *
 * 纯 UI 展示版:不接触私钥 / 通道结算逻辑,运行时通道恒为空。
 * 仅保留页面展示所需的最小只读面。
 */
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

/** 解析后的单个资产项 (演示) */
export interface StpChannelAsset {
  id: string
  key: string
  protocol: string
  type: string
  ticker: string
  label: string
  utxos: any[]
  amount: number
}

export const useChannelReadStore = defineStore('channel-read', () => {
  const channel = ref<Record<string, any> | null>(null)
  const allAssetList = ref<StpChannelAsset[]>([])
  const totalSats = ref(0)
  const loading = ref(false)
  const error = ref<string | null>(null)

  /** 是否已有可读通道 (UI 判空用) */
  const hasChannel = computed(() => channel.value !== null)

  /** 演示: 不读任何真实通道, 保持空态。 */
  async function loadCurrentChannel(): Promise<void> {
    // [DEMO] 纯 UI 展示版: 通道恒为空, 不发任何请求。
    channel.value = null
    totalSats.value = 0
    allAssetList.value = []
  }

  return {
    channel,
    allAssetList,
    totalSats,
    loading,
    error,
    hasChannel,
    loadCurrentChannel,
  }
})
