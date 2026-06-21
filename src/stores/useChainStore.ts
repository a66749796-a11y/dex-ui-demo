import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { DEFAULT_CHAINS, CHAIN_MAP, DEFAULT_CHAIN_ID, type ChainConfig } from '@/config/chains'

const STORAGE_KEY_ACTIVE = 'dex-active-chain'
const STORAGE_KEY_ENABLED = 'dex-enabled-chains'
const STORAGE_KEY_CUSTOM = 'dex-custom-chains'  // 
const CUSTOM_CHAIN_CAP = 50  // 防 attacker / XSS 塑 万条冲满 localStorage

// : 加载用户自定义的 EVM 网络 (Custom RPC).
function loadCustomChains(): ChainConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .slice(0, CUSTOM_CHAIN_CAP)
      .filter((c: any) => isValidCustomChain(c)) as ChainConfig[]
  } catch { return [] }
}

// : 校验自定义链配置是否合法 (防恶意字段).
function isValidCustomChain(c: any): boolean {
  if (!c || typeof c !== 'object') return false
  if (typeof c.id !== 'string' || !/^[a-z0-9-]{2,40}$/i.test(c.id)) return false
  if (typeof c.name !== 'string' || c.name.length > 40) return false
  if (typeof c.symbol !== 'string' || c.symbol.length > 12) return false
  if (c.kind !== 'evm') return false  // 当前仅支持 EVM custom
  if (typeof c.rpc !== 'string' || !/^https?:\/\//.test(c.rpc)) return false
  if (typeof c.chainId !== 'number' || c.chainId <= 0) return false
  return true
}

export const useChainStore = defineStore('chain', () => {
  // 修复 (Bug 119): 校验 localStorage — attacker / 扩展可能写入非法 chainId
  //                让 UI 卡在残留状态 (虽然 activeChain computed fallback 到 default,
  //                但 activeChainId.value 仍是脏值, 后续 switch 链逻辑会有奇怪行为).
  //                任何不在 CHAIN_MAP 的 id 一律忽略.
  const storedActive = localStorage.getItem(STORAGE_KEY_ACTIVE) || ''
  const activeChainId = ref<string>(
    CHAIN_MAP[storedActive] ? storedActive : DEFAULT_CHAIN_ID
  )

  // 用户启用的链列表 (持久化, 默认从 chains.enabled 读取)
  const enabledIds = ref<Set<string>>(loadEnabledIds())

  // : 用户自定义 EVM 网络 (Custom RPC)
  const customChains = ref<ChainConfig[]>(loadCustomChains())

  /** : 以 customChains 包含后的全集 lookup. */
  function chainExists(id: string): boolean {
    return Boolean(CHAIN_MAP[id]) || customChains.value.some(c => c.id === id)
  }

  function loadEnabledIds(): Set<string> {
    const raw = localStorage.getItem(STORAGE_KEY_ENABLED)
    if (raw) {
      try {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          // 修复 (Bug 119): 仅保留合法 chainId. 非法值丢弃, 防 UI 显示伪链.
          // : custom chain 也认合法
          const validIds = parsed.filter(
            (id): id is string => typeof id === 'string' && (Boolean(CHAIN_MAP[id]) || customChains.value.some(c => c.id === id))
          )
          if (validIds.length > 0) {
            const set = new Set(validIds)
            // P0.7 backfill: 老用户 localStorage 没有 'dex-l2', 强制加入让 DEMO
            //                显示在 ChainSwitchSheet (顺序由 DEFAULT_CHAINS 决定 = BTC 后第二).
            //                bitcoin 也保底 (主网不可禁).
            set.add('bitcoin')
            set.add('dex-l2')
            return set
          }
        }
      } catch {
        // fallthrough
      }
    }
    return new Set(DEFAULT_CHAINS.filter(c => c.enabled).map(c => c.id))
  }

  // 当前链对象 (: 加 custom chain lookup)
  const activeChain = computed<ChainConfig>(() => {
    return CHAIN_MAP[activeChainId.value]
      || customChains.value.find(c => c.id === activeChainId.value)
      || CHAIN_MAP[DEFAULT_CHAIN_ID]
  })

  // 已启用的链列表 (按默认顺序, default 在前, custom 附在后)
  const enabledChains = computed<ChainConfig[]>(() => [
    ...DEFAULT_CHAINS.filter(c => enabledIds.value.has(c.id)),
    ...customChains.value.filter(c => enabledIds.value.has(c.id)),
  ])

  // 全部链 (用于 NetworksPage; 包括 custom)
  const allChains = computed<ChainConfig[]>(() => [...DEFAULT_CHAINS, ...customChains.value])

  // 切换当前链 (返回新链对象). : 允许切到 custom chain.
  function switchChain(chainId: string): ChainConfig {
    if (!chainExists(chainId)) return activeChain.value
    // 自动启用未启用的链
    if (!enabledIds.value.has(chainId)) {
      enableChain(chainId)
    }
    activeChainId.value = chainId
    return activeChain.value
  }

  function enableChain(chainId: string) {
    if (chainExists(chainId)) {
      enabledIds.value = new Set([...enabledIds.value, chainId])
    }
  }

  function disableChain(chainId: string) {
    // 主网 (BTC) 不可禁用
    if (chainId === DEFAULT_CHAIN_ID) return
    const newSet = new Set(enabledIds.value)
    newSet.delete(chainId)
    enabledIds.value = newSet
    // 如果禁用的是当前链, 切回 default
    if (activeChainId.value === chainId) {
      activeChainId.value = DEFAULT_CHAIN_ID
    }
  }

  function toggleChain(chainId: string) {
    if (enabledIds.value.has(chainId)) {
      disableChain(chainId)
    } else {
      enableChain(chainId)
    }
  }

  // : 加/删 custom chain.
  function addCustomChain(c: ChainConfig): { ok: boolean; error?: string } {
    if (!isValidCustomChain(c)) return { ok: false, error: 'invalid_config' }
    if (CHAIN_MAP[c.id]) return { ok: false, error: 'id_collision_default' }
    if (customChains.value.some(x => x.id === c.id)) return { ok: false, error: 'id_already_exists' }
    if (customChains.value.length >= CUSTOM_CHAIN_CAP) return { ok: false, error: 'cap_reached' }
    customChains.value = [...customChains.value, { ...c, enabled: true }]
    enableChain(c.id)
    return { ok: true }
  }

  /**
   * v3 编辑现有自定义链 (修 RPC URL / Explorer / Name).
   * 不允许改 id / chainId (避免破坏已派生地址 / 历史交易).
   * 仅自定义链可改, 默认链拒绝.
   */
  function updateCustomChain(
    chainId: string,
    patch: { name?: string; rpc?: string; explorer?: string; symbol?: string },
  ): { ok: boolean; error?: string } {
    if (CHAIN_MAP[chainId]) return { ok: false, error: 'cannot_modify_default' }
    const idx = customChains.value.findIndex(c => c.id === chainId)
    if (idx < 0) return { ok: false, error: 'not_found' }
    // 校验 RPC URL 格式 (http/https)
    if (patch.rpc !== undefined) {
      const rpc = patch.rpc.trim()
      if (rpc && !/^https?:\/\//i.test(rpc)) return { ok: false, error: 'invalid_rpc' }
    }
    if (patch.explorer !== undefined) {
      const ex = patch.explorer.trim()
      if (ex && !/^https?:\/\//i.test(ex)) return { ok: false, error: 'invalid_explorer' }
    }
    const old = customChains.value[idx]
    const next: ChainConfig = {
      ...old,
      name: patch.name?.trim() || old.name,
      rpc: patch.rpc !== undefined ? (patch.rpc.trim() || old.rpc) : old.rpc,
      explorer: patch.explorer !== undefined ? (patch.explorer.trim() || old.explorer) : old.explorer,
      symbol: patch.symbol?.trim().toUpperCase() || old.symbol,
    }
    const arr = [...customChains.value]
    arr[idx] = next
    customChains.value = arr
    return { ok: true }
  }

  function removeCustomChain(chainId: string): boolean {
    const exists = customChains.value.some(c => c.id === chainId)
    if (!exists) return false
    customChains.value = customChains.value.filter(c => c.id !== chainId)
    // 同时从 enabled 列表除名
    if (enabledIds.value.has(chainId)) {
      const newSet = new Set(enabledIds.value)
      newSet.delete(chainId)
      enabledIds.value = newSet
    }
    if (activeChainId.value === chainId) {
      activeChainId.value = DEFAULT_CHAIN_ID
    }
    return true
  }

  // 持久化
  watch(activeChainId, (v) => localStorage.setItem(STORAGE_KEY_ACTIVE, v))
  watch(enabledIds, (v) => {
    localStorage.setItem(STORAGE_KEY_ENABLED, JSON.stringify([...v]))
  }, { deep: true })
  watch(customChains, (v) => {
    localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(v))
  }, { deep: true })

  return {
    activeChainId,
    activeChain,
    enabledIds,
    enabledChains,
    allChains,
    customChains,             // 
    switchChain,
    enableChain,
    disableChain,
    toggleChain,
    addCustomChain,           // 
    updateCustomChain,        // v3 ()
    removeCustomChain,        // 
    chainExists,              // 
  }
})
