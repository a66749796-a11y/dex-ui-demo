/**
 * useCosmosStore — Cosmos Hub (ATOM) 状态管理
 *
 * 派生路径: m/44'/118'/0'/0/0
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as cosmosProxy from '../wallet/cosmos/cosmosProxy'
import * as cosmosService from '../wallet/cosmos/cosmosService'
import { createMultiBlobStorage } from '../wallet/multiBlobStorage'  // P0.7

const STORAGE_KEY_BLOB = 'cosmos_encrypted_blob'
const STORAGE_KEY_META = 'cosmos_session_meta'
const STORAGE_KEY_V2_LIST = 'dex_cosmos_wallets_v2'

const blobStorage = createMultiBlobStorage<any>({
  blobKey: STORAGE_KEY_BLOB,
  v2ListKey: STORAGE_KEY_V2_LIST,
})

export interface CosmosSessionMeta {
  version: 1
  address: string
  pubkey: string
  chainType: 'cosmos'
}

export const useCosmosStore = defineStore('cosmos', () => {
  const isConnected = ref(false)
  const address = ref('')
  const pubkey = ref('')
  const balance = ref('0')
  const isLoading = ref(false)

  const shortAddress = computed(() => {
    if (!address.value) return ''
    return `${address.value.slice(0, 10)}...${address.value.slice(-4)}`
  })

  const createFromMnemonic = async (mnemonic: string, password: string) => {
    isLoading.value = true
    try {
      const result = await cosmosProxy.call<{ meta: CosmosSessionMeta; encryptedBlob: any }>(
        'createFromMnemonic', { mnemonic, password },
      )
      blobStorage.saveBlob(result.encryptedBlob)  // P0.7: 走 helper
      localStorage.setItem(STORAGE_KEY_META, JSON.stringify(result.meta))
      applyMeta(result.meta)
    } catch (e) {
      console.warn('[cosmos] create failed:', e)
    } finally { isLoading.value = false }
  }

  const unlock = async (password: string) => {
    const blob = blobStorage.loadBlob()
    if (!blob) return
    isLoading.value = true
    try {
      const meta = await cosmosProxy.call<CosmosSessionMeta>('unlock', { blob, password })
      localStorage.setItem(STORAGE_KEY_META, JSON.stringify(meta))
      applyMeta(meta)
    } catch (e) {
      console.warn('[cosmos] unlock failed:', e)
    } finally { isLoading.value = false }
  }

  const lock = async () => {
    await cosmosProxy.call('lock')
    isConnected.value = false
    address.value = ''
    pubkey.value = ''
    balance.value = '0'
  }

  // ===== P0.7 多钱包 API ===================================================
  const bindCurrentToWalletId = (walletId: string) => {
    try { const blob = blobStorage.loadBlob(); if (blob) blobStorage.addToV2List(walletId, blob) } catch (e) { console.warn('[cosmos] bindCurrentToWalletId failed', e) }
  }
  const setActiveWallet = async (walletId: string, password: string) => {
    if (!blobStorage.hasWalletId(walletId)) {
      await unlock(password); bindCurrentToWalletId(walletId); return
    }
    isLoading.value = true
    try {
      const oldBlob = blobStorage.setActiveBlob(walletId)
      try {
        await cosmosProxy.call('lock').catch(() => {})
        const blob = blobStorage.loadBlob()
        const meta = await cosmosProxy.call<CosmosSessionMeta>('unlock', { blob, password })
        localStorage.setItem(STORAGE_KEY_META, JSON.stringify(meta))
        applyMeta(meta)
        await refreshBalance()
      } catch (e) {
        if (oldBlob) blobStorage.saveBlob(oldBlob); else blobStorage.removeBlob()
        throw e
      }
    } finally { isLoading.value = false }
  }
  const removeFromV2List = (walletId: string) => {
    try { blobStorage.removeFromV2List(walletId) } catch (e) { console.warn('[cosmos] removeFromV2List failed', e) }
  }

  const refreshBalance = async () => {
    if (!address.value) return
    try {
      balance.value = await cosmosService.getBalanceATOM(address.value)
    } catch (e) {
      console.warn('[cosmos] balance refresh failed:', e)
    }
  }

  const hasSavedWallet = (): boolean => blobStorage.loadBlob() !== null

  function applyMeta(meta: CosmosSessionMeta) {
    address.value = meta.address
    pubkey.value = meta.pubkey
    isConnected.value = true
  }

  const initialize = () => {
    const metaStr = localStorage.getItem(STORAGE_KEY_META)
    if (metaStr) {
      try {
        const meta: CosmosSessionMeta = JSON.parse(metaStr)
        applyMeta(meta)
        refreshBalance()
      } catch { /* ignore */ }
    }
  }

  if (typeof window !== 'undefined') { initialize() }

  return {
    isConnected, address, pubkey, balance, isLoading, shortAddress,
    createFromMnemonic, unlock, lock, refreshBalance, hasSavedWallet, initialize,
    bindCurrentToWalletId, setActiveWallet, removeFromV2List,  // P0.7
  }
})
