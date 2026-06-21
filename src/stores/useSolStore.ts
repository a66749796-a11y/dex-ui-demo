/**
 * useSolStore — Solana 链状态管理
 *
 * 和 useEvmStore 同一模式, 但走 Solana Worker (Ed25519).
 * 派生路径: m/44'/501'/0'/0'
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as solProxy from '../wallet/sol/solProxy'
import * as solService from '../wallet/sol/solService'
import { safeSetJSON } from '../utils/safeStorage'
// P0.7: 通用多钱包 blob 存储
import { createMultiBlobStorage } from '../wallet/multiBlobStorage'

const STORAGE_KEY_BLOB = 'sol_encrypted_blob'
const STORAGE_KEY_META = 'sol_session_meta'
const STORAGE_KEY_V2_LIST = 'dex_sol_wallets_v2'

const blobStorage = createMultiBlobStorage<any>({
  blobKey: STORAGE_KEY_BLOB,
  v2ListKey: STORAGE_KEY_V2_LIST,
})

export interface SolSessionMeta {
  version: 1
  address: string
  pubkey: string
  chainType: 'solana'
}

export const useSolStore = defineStore('sol', () => {
  const isConnected = ref(false)
  const address = ref('')
  const pubkey = ref('')
  const balance = ref('0')         // SOL 余额字符串
  const balanceLamports = ref(0n)  // lamports
  const isLoading = ref(false)

  const shortAddress = computed(() => {
    if (!address.value) return ''
    return `${address.value.slice(0, 4)}...${address.value.slice(-4)}`
  })

  /** 从助记词创建 (BTC 创建时同步调用) */
  const createFromMnemonic = async (mnemonic: string, password: string) => {
    isLoading.value = true
    try {
      const result = await solProxy.call<{ meta: SolSessionMeta; encryptedBlob: any }>(
        'createFromMnemonic',
        { mnemonic, password },
      )
      // : 写失败时 toast 提示, 避免 silent 丢失钱包
      blobStorage.saveBlob(result.encryptedBlob)  // P0.7: 走 helper, 保留单 slot 兼容
      const ok2 = safeSetJSON(STORAGE_KEY_META, result.meta)
      if (!ok2) throw new Error('keystore 写入失败')
      applyMeta(result.meta)
    } catch (e) {
      console.warn('[sol] create failed:', e)
    } finally {
      isLoading.value = false
    }
  }

  /**
   * 从裸 SOL 私钥导入 single-key 小钱包.
   * 接受 base58 (Phantom 64-byte / 32-byte seed) 或 hex 64-char seed.
   */
  const createFromPrivateKey = async (privateKey: string, password: string): Promise<SolSessionMeta> => {
    isLoading.value = true
    try {
      const result = await solProxy.call<{ meta: SolSessionMeta; encryptedBlob: any }>(
        'createFromPrivateKey', { privateKey, password },
      )
      blobStorage.saveBlob(result.encryptedBlob)
      const ok2 = safeSetJSON(STORAGE_KEY_META, result.meta)
      if (!ok2) throw new Error('keystore 写入失败')
      applyMeta(result.meta)
      return result.meta
    } finally { isLoading.value = false }
  }

  /** 解锁 */
  const unlock = async (password: string) => {
    const blob = blobStorage.loadBlob()
    if (!blob) return
    isLoading.value = true
    try {
      const meta = await solProxy.call<SolSessionMeta>('unlock', { blob, password })
      safeSetJSON(STORAGE_KEY_META, meta)  // meta 写失败不致命
      applyMeta(meta)
    } catch (e) {
      console.warn('[sol] unlock failed:', e)
    } finally {
      isLoading.value = false
    }
  }

  const lock = async () => {
    await solProxy.call('lock')
    isConnected.value = false
    address.value = ''
    pubkey.value = ''
    balance.value = '0'
    balanceLamports.value = 0n
  }

  // ===== P0.7 多钱包 API ===================================================

  /** 把当前 SOL blob 注册到 v2 list (key=walletId). */
  const bindCurrentToWalletId = (walletId: string) => {
    try {
      const blob = blobStorage.loadBlob()
      if (blob) blobStorage.addToV2List(walletId, blob)
    } catch (e) { console.warn('[sol] bindCurrentToWalletId failed', e) }
  }

  /** 切到指定 walletId 的 SOL blob + 重 unlock worker. */
  const setActiveWallet = async (walletId: string, password: string) => {
    if (!blobStorage.hasWalletId(walletId)) {
      console.warn(`[sol] walletId=${walletId} 不在 v2 list, fallback 用单 slot unlock`)
      await unlock(password)
      bindCurrentToWalletId(walletId)
      return
    }
    isLoading.value = true
    try {
      const oldBlob = blobStorage.setActiveBlob(walletId)
      try {
        await solProxy.call('lock').catch(() => {})
        const blob = blobStorage.loadBlob()
        const meta = await solProxy.call<SolSessionMeta>('unlock', { blob, password })
        safeSetJSON(STORAGE_KEY_META, meta)
        applyMeta(meta)
        await refreshBalance()
      } catch (e) {
        if (oldBlob) blobStorage.saveBlob(oldBlob)
        else blobStorage.removeBlob()
        throw e
      }
    } finally {
      isLoading.value = false
    }
  }

  const removeFromV2List = (walletId: string) => {
    try { blobStorage.removeFromV2List(walletId) } catch (e) { console.warn('[sol] removeFromV2List failed', e) }
  }

  /** 刷新余额 */
  const refreshBalance = async () => {
    if (!address.value) return
    try {
      const lamports = await solService.getBalance(address.value)
      balanceLamports.value = lamports
      balance.value = (Number(lamports) / 1e9).toFixed(9)
    } catch (e) {
      console.warn('[sol] balance refresh failed:', e)
    }
  }

  /** 发送 SOL */
  const sendSOL = async (to: string, amountSOL: number): Promise<string> => {
    const lamports = BigInt(Math.round(amountSOL * 1e9))
    const sig = await solService.sendSOL(to, lamports)
    // 等待确认
    await solService.confirmTransaction(sig, 30000)
    // 刷新余额
    await refreshBalance()
    return sig
  }

  /** 检查是否有已保存钱包 */
  const hasSavedWallet = (): boolean => {
    return blobStorage.loadBlob() !== null
  }

  /**
   * 导出 SOL 私钥 base58 (备份用). 需要密码二次验证.
   * @param accountIndex 不传则导出当前 active 子账户
   */
  const exportPrivateKey = async (password: string, accountIndex?: number): Promise<string> => {
    const blob = blobStorage.loadBlob()
    if (!blob) throw new Error('未找到已保存的 SOL 钱包')
    return await solProxy.call<string>('exportPrivateKey', { blob, password, accountIndex })
  }

  // 内部
  function applyMeta(meta: SolSessionMeta) {
    address.value = meta.address
    pubkey.value = meta.pubkey
    isConnected.value = true
  }

  /** 初始化: 从 localStorage 恢复 meta (不解锁) */
  const initialize = () => {
    const metaStr = localStorage.getItem(STORAGE_KEY_META)
    if (metaStr) {
      try {
        const meta: SolSessionMeta = JSON.parse(metaStr)
        applyMeta(meta)
        refreshBalance()
      } catch { /* ignore */ }
    }
  }

  if (typeof window !== 'undefined') {
    initialize()
  }

  return {
    isConnected,
    address,
    pubkey,
    balance,
    balanceLamports,
    isLoading,
    shortAddress,
    createFromMnemonic,
    createFromPrivateKey,
    unlock,
    lock,
    bindCurrentToWalletId,  // P0.7
    setActiveWallet,        // P0.7
    removeFromV2List,       // P0.7
    refreshBalance,
    sendSOL,
    hasSavedWallet,
    exportPrivateKey,
    initialize,
  }
})
