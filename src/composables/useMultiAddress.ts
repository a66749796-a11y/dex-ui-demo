/**
 * useMultiAddress — 多地址管理 composable
 *
 * 通用 钱包 "+ 新地址" 功能: 同一助记词同一 account 下不同 receive index
 * (BIP-32 m/.../0/{index}) 派生多个独立收款地址, 增强隐私.
 *
 * 用法:
 *   const { addresses, activeIndex, loadAddresses, selectAddress, addNewAddress } = useMultiAddress()
 *   onMounted(loadAddresses)
 *   // 在模板里: v-for="a in addresses" → 显示地址 index + active 标识
 *   // 用户点 → selectAddress(a.index)
 *   // + 新地址按钮 → addNewAddress()
 *
 * 限制:
 *   - 私钥导入用户 (无 mnemonic): 仅 1 个地址, 无法 add new
 *   - BIP-32 receive index 上限 99 (Worker 侧 clamp)
 *   - 切换地址会影响 wallet.worker unlocked 状态 → sendBitcoin / signPsbt /
 *     inscribe 等全部切到新地址. SPA 需要 reload 各 store 的 balance/history.
 */

import { ref, computed } from 'vue'
import * as localWallet from '../wallet/local/walletService'
import { useWalletStore } from '../stores/useWalletStore'
import { toast } from '../stores/useToastStore'

export interface DerivedAddress {
  index: number
  address: string
  pubkey: string
  active: boolean
}

export function useMultiAddress() {
  const addresses = ref<DerivedAddress[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  /** 当前活动地址 (从 addresses 里找 active=true 的). */
  const active = computed<DerivedAddress | null>(
    () => addresses.value.find(a => a.active) ?? null,
  )
  const activeIndex = computed<number>(() => active.value?.index ?? 0)

  /** 是否私钥导入 (无 mnemonic, 不能多地址). */
  const isPrivateKeyOnly = computed<boolean>(() => addresses.value.length === 1 && activeIndex.value === 0)

  /** 最大已派生 index (用于 "+ 新地址" 按钮判断下一个 index). */
  const maxDerivedIndex = computed<number>(
    () => addresses.value.length === 0 ? -1 : Math.max(...addresses.value.map(a => a.index)),
  )

  /** 从 Worker 拉派生地址列表 (默认 10 个: index 0-9). */
  async function loadAddresses(count = 10): Promise<void> {
    loading.value = true
    error.value = null
    try {
      addresses.value = await localWallet.listDerivedAddresses(Math.max(0, count - 1))
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      console.warn('[useMultiAddress] loadAddresses failed:', e)
    } finally {
      loading.value = false
    }
  }

  /** 切换活动地址 — 所有交易/签名都将用新地址. */
  async function selectAddress(index: number): Promise<void> {
    if (isPrivateKeyOnly.value && index !== 0) {
      toast.info?.('私钥导入用户只支持单一地址, 需用助记词才可多地址派生')
      return
    }
    loading.value = true
    try {
      await localWallet.setActiveAddressIndex(index)
      // 更新本地 addresses active 标记
      addresses.value = addresses.value.map(a => ({ ...a, active: a.index === index }))
      // 通知 SPA 其它 store 地址已变 — walletStore 重载余额
      // (syncFromWorker 是内部函数, 通过 any 强制访问; store 公开接口加进来后可换)
      try {
        const store = useWalletStore() as any
        await store.syncFromWorker?.()
        await store.getBalance?.()
      } catch (e) {
        console.warn('[useMultiAddress] store resync after address switch failed:', e)
      }
      toast.success(`已切换到地址 #${index}`)
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      toast.error?.(`切换失败: ${error.value}`)
    } finally {
      loading.value = false
    }
  }

  /** + 新地址 — 扩展 addresses 列表上限, 拉出下一个 index. */
  async function addNewAddress(): Promise<DerivedAddress | null> {
    if (isPrivateKeyOnly.value) {
      toast.info?.('私钥导入用户无法 + 新地址, 需用助记词导入')
      return null
    }
    const nextIndex = maxDerivedIndex.value + 1
    if (nextIndex > 99) {
      toast.error?.('已达最大地址数 (100)')
      return null
    }
    // 重拉列表, 把 nextIndex 包含进来
    await loadAddresses(nextIndex + 1)
    const added = addresses.value.find(a => a.index === nextIndex)
    if (added) toast.success(`已生成新地址 #${nextIndex}`)
    return added ?? null
  }

  return {
    addresses,
    active,
    activeIndex,
    maxDerivedIndex,
    isPrivateKeyOnly,
    loading,
    error,
    loadAddresses,
    selectAddress,
    addNewAddress,
  }
}
