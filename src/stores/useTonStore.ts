/**
 * useTonStore — TON 链状态管理
 *
 * 派生路径: m/44'/607'/0'
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as tonProxy from '../wallet/ton/tonProxy'
import * as tonService from '../wallet/ton/tonService'
import { safeSetJSON } from '../utils/safeStorage'
import { createMultiBlobStorage } from '../wallet/multiBlobStorage'  // P0.7

const STORAGE_KEY_BLOB = 'ton_encrypted_blob'
const STORAGE_KEY_META = 'ton_session_meta'
const STORAGE_KEY_V2_LIST = 'dex_ton_wallets_v2'

const blobStorage = createMultiBlobStorage<any>({
  blobKey: STORAGE_KEY_BLOB,
  v2ListKey: STORAGE_KEY_V2_LIST,
})

export interface TonSessionMeta {
  version: 1
  address: string
  pubkey: string
  chainType: 'ton'
}

export const useTonStore = defineStore('ton', () => {
  const isConnected = ref(false)
  const address = ref('')
  const pubkey = ref('')
  const balance = ref('0')
  const isLoading = ref(false)

  const shortAddress = computed(() => {
    if (!address.value) return ''
    return `${address.value.slice(0, 6)}...${address.value.slice(-4)}`
  })

  const createFromMnemonic = async (mnemonic: string, password: string) => {
    isLoading.value = true
    try {
      const result = await tonProxy.call<{ meta: TonSessionMeta; encryptedBlob: any }>(
        'createFromMnemonic', { mnemonic, password },
      )
      // : 写失败时 toast 提示, 避免 silent 丢失钱包
      blobStorage.saveBlob(result.encryptedBlob)  // P0.7: 走 helper
      const ok2 = safeSetJSON(STORAGE_KEY_META, result.meta)
      if (!ok2) throw new Error('keystore 写入失败')
      applyMeta(result.meta)
    } catch (e) {
      console.warn('[ton] create failed:', e)
    } finally { isLoading.value = false }
  }

  const unlock = async (password: string) => {
    const blob = blobStorage.loadBlob()
    if (!blob) return
    isLoading.value = true
    try {
      const meta = await tonProxy.call<TonSessionMeta>('unlock', { blob, password })
      safeSetJSON(STORAGE_KEY_META, meta)  // meta 写失败不致命, blob 已在 localStorage
      applyMeta(meta)
    } catch (e) {
      console.warn('[ton] unlock failed:', e)
    } finally { isLoading.value = false }
  }

  const lock = async () => {
    await tonProxy.call('lock')
    isConnected.value = false
    address.value = ''
    pubkey.value = ''
    balance.value = '0'
  }

  // ===== P0.7 多钱包 API ===================================================
  const bindCurrentToWalletId = (walletId: string) => {
    try { const blob = blobStorage.loadBlob(); if (blob) blobStorage.addToV2List(walletId, blob) } catch (e) { console.warn('[ton] bindCurrentToWalletId failed', e) }
  }
  const setActiveWallet = async (walletId: string, password: string) => {
    if (!blobStorage.hasWalletId(walletId)) {
      await unlock(password); bindCurrentToWalletId(walletId); return
    }
    isLoading.value = true
    try {
      const oldBlob = blobStorage.setActiveBlob(walletId)
      try {
        await tonProxy.call('lock').catch(() => {})
        const blob = blobStorage.loadBlob()
        const meta = await tonProxy.call<TonSessionMeta>('unlock', { blob, password })
        safeSetJSON(STORAGE_KEY_META, meta)
        applyMeta(meta)
        await refreshBalance()
      } catch (e) {
        if (oldBlob) blobStorage.saveBlob(oldBlob); else blobStorage.removeBlob()
        throw e
      }
    } finally { isLoading.value = false }
  }
  const removeFromV2List = (walletId: string) => {
    try { blobStorage.removeFromV2List(walletId) } catch (e) { console.warn('[ton] removeFromV2List failed', e) }
  }

  const refreshBalance = async () => {
    if (!address.value) return
    try {
      balance.value = await tonService.getBalanceTON(address.value)
    } catch (e) {
      console.warn('[ton] balance refresh failed:', e)
    }
  }

  const hasSavedWallet = (): boolean => blobStorage.loadBlob() !== null

  function applyMeta(meta: TonSessionMeta) {
    address.value = meta.address
    pubkey.value = meta.pubkey
    isConnected.value = true
  }

  const initialize = () => {
    const metaStr = localStorage.getItem(STORAGE_KEY_META)
    if (metaStr) {
      try {
        const meta: TonSessionMeta = JSON.parse(metaStr)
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
