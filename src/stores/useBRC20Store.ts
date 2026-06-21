// BRC-20 状态 store. 通过 api (@/api/backend) 走 /brc20/* 端点 (demo: mock-only, 不连真实索引器).
//
// 字段语义 (与公开 BRC-20 钱包行为对齐):
//   - available     = 可 inscribe transfer 的部分
//   - transferable  = 已 inscribe 未 send 的部分 (锁在 inscriptions 中)
//   - total         = available + transferable
//   - inscriptions  = 该地址未发送的 transfer inscriptions 列表 (可一一 send 给别人)
//
// VITE_INDEXER_BASE 没配时, store 安全降级 (空数据 + isIndexerEnabled=false), 不会抛.

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { api, isIndexerEnabled, type BRC20Balance, type BRC20TransferableItem } from '../api/backend'

export const useBRC20Store = defineStore('brc20', () => {
  const balances = ref<Record<string, BRC20Balance>>({}) // key = `${addr}|${ticker}`
  const transferables = ref<BRC20TransferableItem[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  const lastUpdate = ref<Date | null>(null)

  const enabled = computed(() => isIndexerEnabled())

  /** 拉某地址某 ticker 的余额 (available / transferable / total). */
  async function loadBalance(address: string, ticker: string) {
    if (!enabled.value) return
    if (!address || !ticker) return
    isLoading.value = true
    error.value = null
    try {
      const res = await api.brc20Balance(address, ticker)
      balances.value[`${address}|${ticker.toUpperCase()}`] = res
      lastUpdate.value = new Date()
    } catch (err: any) {
      error.value = err?.message ?? String(err)
    } finally {
      isLoading.value = false
    }
  }

  /** 列某地址所有未发送 transfer inscriptions. ticker="" 表全部 ticker. */
  async function loadTransferables(address: string, ticker = '') {
    if (!enabled.value) {
      transferables.value = []
      return
    }
    if (!address) return
    isLoading.value = true
    error.value = null
    try {
      const res = ticker
        ? await api.brc20TransferableByAddressTicker(address, ticker)
        : await api.brc20TransferableByAddress(address)
      transferables.value = res.items ?? []
      lastUpdate.value = new Date()
    } catch (err: any) {
      error.value = err?.message ?? String(err)
      transferables.value = []
    } finally {
      isLoading.value = false
    }
  }

  /** 取某 (addr, ticker) 的余额对象. 没拉过返 null. */
  function getBalance(address: string, ticker: string): BRC20Balance | null {
    return balances.value[`${address}|${ticker.toUpperCase()}`] ?? null
  }

  /** 该地址某 ticker 的 transferable inscriptions 子集. */
  const transferablesForTicker = computed(() => (ticker: string) => {
    const t = ticker.toUpperCase()
    return transferables.value.filter((x) => x.ticker.toUpperCase() === t)
  })

  /** 重置 — 钱包断开时调用. */
  function reset() {
    balances.value = {}
    transferables.value = []
    error.value = null
    lastUpdate.value = null
  }

  return {
    // state
    balances,
    transferables,
    isLoading,
    error,
    lastUpdate,
    enabled,
    // getters
    transferablesForTicker,
    // actions
    loadBalance,
    loadTransferables,
    getBalance,
    reset,
  }
})
