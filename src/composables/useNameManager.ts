// useNameManager.ts — 用户名 (ordx name service) 管理
//
// [DEMO] 纯展示版: 已移除所有真实网络 I/O.
//   - 名字列表不再向任何后端拉取, 统一返回空数组.
//   - 当前名字仅通过 localStorage 在本地读写 (dex.* 命名空间).
//   - useWalletStore 走 @/stores/useWalletStore.

import { ref, computed, readonly, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useWalletStore } from '@/stores/useWalletStore'

// 名字存储 key 生成 (加 dex.* 命名空间防与官方 L2 钱包数据冲突)
const getNameStorageKey = (address: string) => `dex.user_name.${address}`

export interface NameItem {
  id: string
  name: string
  address: string
}

// 名字管理 composable
export const useNameManager = () => {
  const walletStore = useWalletStore()
  const { network } = storeToRefs(walletStore)

  // 当前选择的名字
  const currentName = ref<string>('')
  // 名字列表 (替代 vue-query 的 data ref)
  const nameList = ref<NameItem[]>([])
  const isLoadingNames = ref(false)
  const nameError = ref<Error | null>(null)

  // 当前 address (computed 跟随 walletStore.account 变化)
  const currentAddress = computed(() => walletStore.account?.address || '')

  // 获取指定地址的所有名字列表
  // [DEMO] 纯展示版: 不发任何网络请求, 直接走本地缓存兜底 (返空列表).
  // 演示接口 /demo-api/names/list 及其网络调用已移除.
  const getNsListByAddress = async (address: string): Promise<NameItem[]> => {
    if (!address) return []
    // 本地兜底: 名字仅保存在 localStorage (见 getCurrentName/setCurrentName),
    // 此处不向任何后端拉取列表, 返回空数组.
    return []
  }

  // 主动刷新名字列表 (替代 vue-query 的 refetchNames)
  const refetchNames = async (): Promise<void> => {
    const addr = currentAddress.value
    if (!addr) {
      nameList.value = []
      return
    }
    isLoadingNames.value = true
    nameError.value = null
    try {
      nameList.value = await getNsListByAddress(addr)
    } catch (e: any) {
      nameError.value = e instanceof Error ? e : new Error(String(e))
      nameList.value = []
    } finally {
      isLoadingNames.value = false
    }
  }

  // address 或 network 变化时自动 refetch
  watch(
    [currentAddress, network],
    ([addr]) => {
      if (addr) {
        void refetchNames()
      } else {
        nameList.value = []
      }
    },
    { immediate: true },
  )

  // 获取当前地址保存的名字
  const getCurrentName = async (address: string): Promise<string> => {
    try {
      const savedName = localStorage.getItem(getNameStorageKey(address))
      return savedName || ''
    } catch (error) {
      console.error('Failed to get current name:', error)
      return ''
    }
  }

  // 设置当前地址的名字
  const setCurrentName = async (targetAddress: string, name: string): Promise<void> => {
    try {
      localStorage.setItem(getNameStorageKey(targetAddress), name)
      if (targetAddress === currentAddress.value) {
        currentName.value = name
      }
    } catch (error) {
      console.error('Failed to set current name:', error)
      throw error
    }
  }

  // 清空当前地址的名字
  const clearName = async (targetAddress: string): Promise<void> => {
    try {
      localStorage.setItem(getNameStorageKey(targetAddress), '')
      if (targetAddress === currentAddress.value) {
        currentName.value = ''
      }
    } catch (error) {
      console.error('Failed to clear name:', error)
      throw error
    }
  }

  // 校验名字是否有效 (是否在名字列表中)
  const validateName = async (address: string): Promise<boolean> => {
    try {
      const savedName = await getCurrentName(address)
      if (!savedName) return true // 没有保存名字也算有效

      const names = await getNsListByAddress(address)
      return names.some((item) => item.name === savedName)
    } catch (error) {
      console.error('Failed to validate name:', error)
      return false
    }
  }

  // 设置当前地址并加载相关数据
  const setCurrentAddress = async (address: string) => {
    const savedName = await getCurrentName(address)
    currentName.value = savedName
  }

  // 自动校验并清理无效名字
  const validateAndCleanName = async (address: string): Promise<void> => {
    const isValid = await validateName(address)
    if (!isValid) {
      await clearName(address)
    }
  }

  return {
    // 状态
    currentName: readonly(currentName),
    nameList: readonly(nameList),
    isLoadingNames: readonly(isLoadingNames),
    nameError: readonly(nameError),

    // 方法
    getCurrentName,
    setCurrentName,
    clearName,
    validateName,
    setCurrentAddress,
    validateAndCleanName,
    refetchNames,
  }
}
