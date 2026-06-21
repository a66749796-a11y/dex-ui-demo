/**
 * useMultiAccount — 多账户管理 composable
 *
 * 通用 钱包 "+ 添加账户": 同一助记词不同 BIP-44 account index 派生多个
 * 完全独立的子账户 (`m/{purpose}'/0'/{accountIndex}'/0/0`).
 *
 * 与 useMultiAddress 区别:
 *   - useMultiAddress: 同 account 不同 receive index (隐私增强)
 *   - useMultiAccount: 不同 BIP-44 account (子钱包独立, 资产独立追踪)
 *
 * 切 account 会重置 addressIndex=0, 重新拉余额.
 */

import { ref, computed } from 'vue'
import * as localWallet from '../wallet/local/walletService'
import { useWalletStore } from '../stores/useWalletStore'
import { toast } from '../stores/useToastStore'

export interface DerivedAccount {
  index: number
  address: string
  pubkey: string
  active: boolean
}

export function useMultiAccount() {
  const accounts = ref<DerivedAccount[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  const active = computed<DerivedAccount | null>(
    () => accounts.value.find(a => a.active) ?? null,
  )
  const activeIndex = computed<number>(() => active.value?.index ?? 0)

  /** 是否私钥导入 (无 mnemonic 不能多 account). */
  const isPrivateKeyOnly = computed<boolean>(() => accounts.value.length === 1 && activeIndex.value === 0)

  const maxDerivedIndex = computed<number>(
    () => accounts.value.length === 0 ? -1 : Math.max(...accounts.value.map(a => a.index)),
  )

  /** 拉账户列表 (默认 5 个: index 0-4). */
  async function loadAccounts(count = 5): Promise<void> {
    loading.value = true
    error.value = null
    try {
      accounts.value = await localWallet.listDerivedAccounts(Math.max(0, count - 1))
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      console.warn('[useMultiAccount] loadAccounts failed:', e)
    } finally {
      loading.value = false
    }
  }

  /** 切活动账户 — 之后所有交易/签名走新账户主地址. */
  async function selectAccount(index: number): Promise<void> {
    if (isPrivateKeyOnly.value && index !== 0) {
      toast.info?.('私钥导入用户只支持单一账户, 需用助记词才可多账户派生')
      return
    }
    loading.value = true
    try {
      await localWallet.setActiveAccountIndex(index)
      accounts.value = accounts.value.map(a => ({ ...a, active: a.index === index }))
      try {
        const store = useWalletStore() as any
        await store.syncFromWorker?.()
        await store.getBalance?.()
      } catch (e) {
        console.warn('[useMultiAccount] store resync after account switch failed:', e)
      }
      toast.success(`已切换到账户 #${index}`)
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      toast.error?.(`切换失败: ${error.value}`)
    } finally {
      loading.value = false
    }
  }

  /** + 新账户 — 拉下一个 account index. */
  async function addNewAccount(): Promise<DerivedAccount | null> {
    if (isPrivateKeyOnly.value) {
      toast.info?.('私钥导入用户无法 + 新账户, 需用助记词导入')
      return null
    }
    const nextIndex = maxDerivedIndex.value + 1
    if (nextIndex > 99) {
      toast.error?.('已达最大账户数 (100)')
      return null
    }
    await loadAccounts(nextIndex + 1)
    const added = accounts.value.find(a => a.index === nextIndex)
    if (added) toast.success(`已生成新账户 #${nextIndex}`)
    return added ?? null
  }

  return {
    accounts,
    active,
    activeIndex,
    maxDerivedIndex,
    isPrivateKeyOnly,
    loading,
    error,
    loadAccounts,
    selectAccount,
    addNewAccount,
  }
}
