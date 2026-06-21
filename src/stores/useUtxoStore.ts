/**
 * useUtxoStore — DOGE / LTC UTXO 链状态管理 (共用一个 Worker)
 *
 * 派生路径:
 *   DOGE: m/44'/3'/0'/0/0
 *   LTC:  m/44'/2'/0'/0/0
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as utxoProxy from '../wallet/utxo/utxoProxy'
import * as utxoService from '../wallet/utxo/utxoService'
import { safeSetJSON } from '../utils/safeStorage'
import { createMultiBlobStorage, type MultiBlobStorage } from '../wallet/multiBlobStorage'  // P0.7

const SUPPORTED_CHAINS = ['dogecoin', 'litecoin'] as const
type UtxoChainId = typeof SUPPORTED_CHAINS[number]

interface ChainState {
  isConnected: boolean
  address: string
  pubkey: string
  balance: string
}

function storageKey(chainId: string, suffix: string) {
  return `${chainId}_${suffix}`
}

// P0.7: 每条 UTXO 子链一个 multiBlobStorage (DOGE / LTC 各自 v2 list)
const blobStorages: Record<UtxoChainId, MultiBlobStorage<any>> = {
  dogecoin: createMultiBlobStorage<any>({
    blobKey: storageKey('dogecoin', 'blob'),
    v2ListKey: 'dex_dogecoin_wallets_v2',
  }),
  litecoin: createMultiBlobStorage<any>({
    blobKey: storageKey('litecoin', 'blob'),
    v2ListKey: 'dex_litecoin_wallets_v2',
  }),
}

export const useUtxoStore = defineStore('utxo', () => {
  // 每条链独立状态
  const chains = ref<Record<string, ChainState>>({})
  const isLoading = ref(false)

  function getChain(chainId: string): ChainState {
    if (!chains.value[chainId]) {
      chains.value[chainId] = { isConnected: false, address: '', pubkey: '', balance: '0' }
    }
    return chains.value[chainId]
  }

  // 快捷 computed
  const dogeAddress = computed(() => getChain('dogecoin').address)
  const dogeBalance = computed(() => getChain('dogecoin').balance)
  const dogeConnected = computed(() => getChain('dogecoin').isConnected)

  const ltcAddress = computed(() => getChain('litecoin').address)
  const ltcBalance = computed(() => getChain('litecoin').balance)
  const ltcConnected = computed(() => getChain('litecoin').isConnected)

  const createFromMnemonic = async (mnemonic: string, password: string) => {
    isLoading.value = true
    try {
      for (const chainId of SUPPORTED_CHAINS) {
        try {
          const result = await utxoProxy.call<{ meta: any; encryptedBlob: any }>(
            'createFromMnemonic', { mnemonic, password, chainId },
          )
          // : 写失败时 toast 提示
          blobStorages[chainId].saveBlob(result.encryptedBlob)  // P0.7: 走 helper
          const ok2 = safeSetJSON(storageKey(chainId, 'meta'), result.meta)
          if (!ok2) throw new Error('keystore 写入失败')
          applyMeta(chainId, result.meta)
        } catch (e) {
          console.warn(`[utxo] ${chainId} create failed:`, e)
        }
      }
    } finally { isLoading.value = false }
  }

  const unlock = async (password: string) => {
    isLoading.value = true
    try {
      for (const chainId of SUPPORTED_CHAINS) {
        const blob = blobStorages[chainId].loadBlob()
        if (!blob) continue
        try {
          const meta = await utxoProxy.call('unlock', { blob, password, chainId })
          safeSetJSON(storageKey(chainId, 'meta'), meta)  // meta 失败不致命
          applyMeta(chainId, meta)
        } catch (e) {
          console.warn(`[utxo] ${chainId} unlock failed:`, e)
        }
      }
    } finally { isLoading.value = false }
  }

  const lock = async () => {
    for (const chainId of SUPPORTED_CHAINS) {
      try { await utxoProxy.call('lock', { chainId }) } catch {}
      const c = getChain(chainId)
      c.isConnected = false; c.address = ''; c.pubkey = ''; c.balance = '0'
    }
  }

  // ===== P0.7 多钱包 API ===================================================
  // UTXO 双链 (DOGE+LTC) 共用一把 mnemonic + password, 切 walletId 时两条链同时切.
  const bindCurrentToWalletId = (walletId: string) => {
    for (const chainId of SUPPORTED_CHAINS) {
      try {
        const blob = blobStorages[chainId].loadBlob()
        if (blob) blobStorages[chainId].addToV2List(walletId, blob)
      } catch (e) { console.warn(`[utxo] ${chainId} bindCurrentToWalletId failed`, e) }
    }
  }
  const setActiveWallet = async (walletId: string, password: string) => {
    isLoading.value = true
    try {
      for (const chainId of SUPPORTED_CHAINS) {
        const storage = blobStorages[chainId]
        if (!storage.hasWalletId(walletId)) {
          // fallback: 当前 blob 解锁后回写 v2 list
          try {
            const blob = storage.loadBlob()
            if (!blob) continue
            const meta = await utxoProxy.call('unlock', { blob, password, chainId })
            safeSetJSON(storageKey(chainId, 'meta'), meta)
            applyMeta(chainId, meta)
            storage.addToV2List(walletId, blob)
          } catch (e) { console.warn(`[utxo] ${chainId} fallback unlock failed`, e) }
          continue
        }
        const oldBlob = storage.setActiveBlob(walletId)
        try {
          await utxoProxy.call('lock', { chainId }).catch(() => {})
          const blob = storage.loadBlob()
          const meta = await utxoProxy.call('unlock', { blob, password, chainId })
          safeSetJSON(storageKey(chainId, 'meta'), meta)
          applyMeta(chainId, meta)
        } catch (e) {
          if (oldBlob) storage.saveBlob(oldBlob); else storage.removeBlob()
          console.warn(`[utxo] ${chainId} setActiveWallet failed`, e)
        }
      }
      await refreshBalance()
    } finally { isLoading.value = false }
  }
  const removeFromV2List = (walletId: string) => {
    for (const chainId of SUPPORTED_CHAINS) {
      try { blobStorages[chainId].removeFromV2List(walletId) } catch (e) { console.warn(`[utxo] ${chainId} removeFromV2List failed`, e) }
    }
  }

  const refreshBalance = async (chainId?: string) => {
    const ids = chainId ? [chainId] : [...SUPPORTED_CHAINS]
    for (const cid of ids) {
      const c = getChain(cid)
      if (!c.address) continue
      try {
        c.balance = await utxoService.getBalance(cid, c.address)
      } catch (e) {
        console.warn(`[utxo] ${cid} balance refresh failed:`, e)
      }
    }
  }

  function applyMeta(chainId: string, meta: any) {
    const c = getChain(chainId)
    c.address = meta.address
    c.pubkey = meta.pubkey
    c.isConnected = true
  }

  const initialize = () => {
    for (const chainId of SUPPORTED_CHAINS) {
      const metaStr = localStorage.getItem(storageKey(chainId, 'meta'))
      if (metaStr) {
        try {
          applyMeta(chainId, JSON.parse(metaStr))
          // 后台刷新余额
          utxoService.getBalance(chainId, getChain(chainId).address)
            .then(bal => { getChain(chainId).balance = bal })
            .catch(() => {})
        } catch { /* ignore */ }
      }
    }
  }

  if (typeof window !== 'undefined') { initialize() }

  /**
   *  收尾: 切 sub-account 后, 由 walletAccountSync 调本方法把新派生的
   * address/pubkey/balance 写入指定 chainId 的 ChainState (避免显示旧地址).
   */
  function setChainState(chainId: string, partial: Partial<ChainState>) {
    const cur = getChain(chainId)
    chains.value = {
      ...chains.value,
      [chainId]: { ...cur, ...partial, isConnected: true },
    }
  }

  return {
    chains, isLoading,
    dogeAddress, dogeBalance, dogeConnected,
    ltcAddress, ltcBalance, ltcConnected,
    getChain,
    setChainState,  //  收尾: sub-account 切换同步
    createFromMnemonic, unlock, lock, refreshBalance, initialize,
    bindCurrentToWalletId, setActiveWallet, removeFromV2List,  // P0.7
  }
})
