/**
 * useTronStore — TRON 链状态管理
 *
 * 派生路径: m/44'/195'/0'/0/0
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as tronProxy from '../wallet/tron/tronProxy'
import * as tronService from '../wallet/tron/tronService'
import { safeSetJSON } from '../utils/safeStorage'
// P0.7: 通用多钱包 blob 存储
import { createMultiBlobStorage } from '../wallet/multiBlobStorage'

const STORAGE_KEY_BLOB = 'tron_encrypted_blob'
const STORAGE_KEY_META = 'tron_session_meta'
const STORAGE_KEY_V2_LIST = 'dex_tron_wallets_v2'

const blobStorage = createMultiBlobStorage<any>({
  blobKey: STORAGE_KEY_BLOB,
  v2ListKey: STORAGE_KEY_V2_LIST,
})

export interface TronSessionMeta {
  version: 1
  address: string
  pubkey: string
  chainType: 'tron'
}

export const useTronStore = defineStore('tron', () => {
  const isConnected = ref(false)
  const address = ref('')
  const pubkey = ref('')
  const balance = ref('0')
  const balanceSun = ref(0n)
  const isLoading = ref(false)

  const shortAddress = computed(() => {
    if (!address.value) return ''
    return `${address.value.slice(0, 4)}...${address.value.slice(-4)}`
  })

  const createFromMnemonic = async (mnemonic: string, password: string) => {
    isLoading.value = true
    try {
      const result = await tronProxy.call<{ meta: TronSessionMeta; encryptedBlob: any }>(
        'createFromMnemonic', { mnemonic, password },
      )
      // : 写失败时 toast 提示, 避免 silent 丢失钱包
      blobStorage.saveBlob(result.encryptedBlob)  // P0.7: 走 helper
      const ok2 = safeSetJSON(STORAGE_KEY_META, result.meta)
      if (!ok2) throw new Error('keystore 写入失败')
      applyMeta(result.meta)
    } catch (e) {
      console.warn('[tron] create failed:', e)
    } finally { isLoading.value = false }
  }

  /**
   * 从裸 TRON 私钥 (64-char hex) 创建 single-key 小钱包.
   */
  const createFromPrivateKey = async (privateKeyHex: string, password: string): Promise<TronSessionMeta> => {
    isLoading.value = true
    try {
      const result = await tronProxy.call<{ meta: TronSessionMeta; encryptedBlob: any }>(
        'createFromPrivateKey', { privateKeyHex, password },
      )
      blobStorage.saveBlob(result.encryptedBlob)
      const ok2 = safeSetJSON(STORAGE_KEY_META, result.meta)
      if (!ok2) throw new Error('keystore 写入失败')
      applyMeta(result.meta)
      return result.meta
    } finally { isLoading.value = false }
  }

  const unlock = async (password: string) => {
    const blob = blobStorage.loadBlob()
    if (!blob) return
    isLoading.value = true
    try {
      const meta = await tronProxy.call<TronSessionMeta>('unlock', { blob, password })
      safeSetJSON(STORAGE_KEY_META, meta)  // meta 写失败不致命
      applyMeta(meta)
    } catch (e) {
      console.warn('[tron] unlock failed:', e)
    } finally { isLoading.value = false }
  }

  const lock = async () => {
    await tronProxy.call('lock')
    isConnected.value = false
    address.value = ''
    pubkey.value = ''
    balance.value = '0'
    balanceSun.value = 0n
  }

  // ===== P0.7 多钱包 API ===================================================
  const bindCurrentToWalletId = (walletId: string) => {
    try { const blob = blobStorage.loadBlob(); if (blob) blobStorage.addToV2List(walletId, blob) } catch (e) { console.warn('[tron] bindCurrentToWalletId failed', e) }
  }
  const setActiveWallet = async (walletId: string, password: string) => {
    if (!blobStorage.hasWalletId(walletId)) {
      await unlock(password); bindCurrentToWalletId(walletId); return
    }
    isLoading.value = true
    try {
      const oldBlob = blobStorage.setActiveBlob(walletId)
      try {
        await tronProxy.call('lock').catch(() => {})
        const blob = blobStorage.loadBlob()
        const meta = await tronProxy.call<TronSessionMeta>('unlock', { blob, password })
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
    try { blobStorage.removeFromV2List(walletId) } catch (e) { console.warn('[tron] removeFromV2List failed', e) }
  }

  const refreshBalance = async () => {
    if (!address.value) return
    try {
      const sun = await tronService.getBalance(address.value)
      balanceSun.value = sun
      balance.value = (Number(sun) / 1e6).toFixed(6)
    } catch (e) {
      console.warn('[tron] balance refresh failed:', e)
    }
  }

  const sendTRX = async (to: string, amountTRX: number): Promise<string> => {
    const sun = BigInt(Math.round(amountTRX * 1e6))
    const txId = await tronService.sendTRX(to, sun)
    await tronService.confirmTransaction(txId, 30000)
    await refreshBalance()
    return txId
  }

  const hasSavedWallet = (): boolean => blobStorage.loadBlob() !== null

  /**
   * 导出 TRON 私钥 hex (备份用). 需要密码二次验证.
   * @param accountIndex 不传则导出当前 active 子账户
   */
  const exportPrivateKey = async (password: string, accountIndex?: number): Promise<string> => {
    const blob = blobStorage.loadBlob()
    if (!blob) throw new Error('未找到已保存的 TRON 钱包')
    return await tronProxy.call<string>('exportPrivateKey', { blob, password, accountIndex })
  }

  function applyMeta(meta: TronSessionMeta) {
    address.value = meta.address
    pubkey.value = meta.pubkey
    isConnected.value = true
  }

  const initialize = () => {
    const metaStr = localStorage.getItem(STORAGE_KEY_META)
    if (metaStr) {
      try {
        const meta: TronSessionMeta = JSON.parse(metaStr)
        applyMeta(meta)
        refreshBalance()
      } catch { /* ignore */ }
    }
  }

  if (typeof window !== 'undefined') { initialize() }

  return {
    isConnected, address, pubkey, balance, balanceSun, isLoading, shortAddress,
    createFromMnemonic, createFromPrivateKey, unlock, lock, refreshBalance, sendTRX, hasSavedWallet, exportPrivateKey, initialize,
    bindCurrentToWalletId, setActiveWallet, removeFromV2List,  // P0.7
  }
})
