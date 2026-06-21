/**
 * useEvmStore — EVM 链状态管理 (ETH/BSC/Polygon/Arbitrum/Base)
 *
 * 和 useWalletStore (BTC) 独立, 但共享同一助记词 (不同派生路径).
 * BTC: m/86'/0'/0'/0/0 (P2TR)
 * EVM: m/44'/60'/0'/0/0
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as evmService from '../wallet/evm/evmService'
import type { EvmSessionMeta } from '../wallet/evm/evmService'

export const useEvmStore = defineStore('evm', () => {
  // State
  const isConnected = ref(false)
  const address = ref('')
  const pubkey = ref('')
  const balances = ref<Record<string, string>>({})  // chainId → balance string
  const isLoading = ref(false)
  /** 反向 ENS (0x... → vitalik.eth), applyMeta 后异步查 */
  const ensName = ref('')

  // Getters
  const shortAddress = computed(() => {
    if (!address.value) return ''
    return `${address.value.slice(0, 6)}...${address.value.slice(-4)}`
  })

  const ethBalance = computed(() => balances.value['ethereum'] ?? '0')
  const bscBalance = computed(() => balances.value['bsc'] ?? '0')

  /**
   * 从同一助记词创建 EVM 钱包 (BTC 创建/导入时同步调用)
   */
  const createFromMnemonic = async (mnemonic: string, password: string) => {
    isLoading.value = true
    try {
      const meta = await evmService.createFromMnemonic(mnemonic, password)
      applyMeta(meta)
    } catch (e) {
      console.warn('[evm] create failed:', e)
    } finally {
      isLoading.value = false
    }
  }

  /** 解锁已持久化的 EVM 钱包 */
  const unlock = async (password: string) => {
    if (!evmService.hasSavedWallet()) return
    isLoading.value = true
    try {
      const meta = await evmService.unlock(password)
      applyMeta(meta)
    } catch (e) {
      console.warn('[evm] unlock failed:', e)
    } finally {
      isLoading.value = false
    }
  }

  const lock = () => {
    evmService.lock()
    isConnected.value = false
    address.value = ''
    pubkey.value = ''
    balances.value = {}
    ensName.value = ''
  }

  /**
   * P0.7 多钱包: 把当前 EVM blob 注册到 v2 list (key=walletId).
   * 应该在 createFromMnemonic / unlock 之后, walletId 已知时调用.
   */
  const bindCurrentToWalletId = (walletId: string) => {
    try { evmService.bindCurrentToWalletId(walletId) } catch (e) { console.warn('[evm] bindCurrentToWalletId failed', e) }
  }

  /**
   * P0.7 多钱包: 切到指定 walletId 的 EVM blob + 重 unlock worker.
   * 失败 (walletId 不在 v2 list / 密码错) 抛错, 调用方 try/catch.
   */
  const setActiveWallet = async (walletId: string, password: string) => {
    if (!evmService.hasWalletInV2(walletId)) {
      // v2 list 没该 walletId, 表示用户在多钱包功能上线前导入的, 走 fallback unlock
      console.warn(`[evm] walletId=${walletId} 不在 v2 list, fallback 用单 slot unlock`)
      await unlock(password)
      // 回写 v2 list 让下次能切
      bindCurrentToWalletId(walletId)
      return
    }
    isLoading.value = true
    try {
      const meta = await evmService.setActiveWallet(walletId, password)
      applyMeta(meta)
      await refreshBalances()
    } finally {
      isLoading.value = false
    }
  }

  /** P0.7: 删指定 walletId 的 EVM blob (multi-wallet delete cascade). */
  const removeFromV2List = (walletId: string) => {
    try { evmService.removeFromV2List(walletId) } catch (e) { console.warn('[evm] removeFromV2List failed', e) }
  }

  /** 刷新所有 EVM 链余额 */
  const refreshBalances = async () => {
    if (!address.value) return
    try {
      balances.value = await evmService.getAllBalances(address.value)
    } catch (e) {
      console.warn('[evm] balance refresh failed:', e)
    }
  }

  /** 查单链余额 */
  const getBalance = async (chainId: string) => {
    if (!address.value) return '0'
    try {
      const bal = await evmService.getBalance(chainId, address.value)
      balances.value = { ...balances.value, [chainId]: bal }
      return bal
    } catch { return '0' }
  }

  // 内部
  function applyMeta(meta: EvmSessionMeta) {
    address.value = meta.address
    pubkey.value = meta.pubkey
    isConnected.value = true
    // 后台异步查 ENS 反向解析, 失败静默
    refreshEnsName()
  }

  /** 后台查 ENS 反向解析 (0x... → vitalik.eth) */
  async function refreshEnsName() {
    if (!address.value) { ensName.value = ''; return }
    try {
      const { reverseEns } = await import('../services/nameResolver')
      const name = await reverseEns(address.value)
      if (name) ensName.value = name
    } catch { /* silent */ }
  }

  /** 初始化: 检查是否已有 EVM 钱包 session */
  const initialize = () => {
    const meta = evmService.getMeta()
    if (meta) {
      applyMeta(meta)
      // 后台刷新余额
      refreshBalances()
    }
  }

  // 启动时自动恢复
  if (typeof window !== 'undefined') {
    initialize()
  }

  return {
    isConnected,
    address,
    pubkey,
    balances,
    isLoading,
    ensName,
    shortAddress,
    ethBalance,
    bscBalance,
    createFromMnemonic,
    unlock,
    lock,
    bindCurrentToWalletId,  // P0.7
    setActiveWallet,        // P0.7
    removeFromV2List,       // P0.7
    refreshBalances,
    refreshEnsName,
    getBalance,
    initialize,
  }
})
