/**
 * customTokens.ts — 用户自定义代币 (合约地址手动添加) 共享 service
 *
 * 用户在 `/wallet/token-manage/add` 通过合约地址加进来的 token. 三方共用:
 *   - WalletAddTokenPage   (写)
 *   - WalletTokenManagePage (读: "已添加币种"列表)
 *   - BtcWalletPage         (读: 主网钱包页 token 列表占位)
 *
 * Storage:
 *   localStorage `dex_custom_tokens_v1`
 *   schema: Record<chainId, Array<{contract, symbol, name?, decimals}>>
 *   per-chain 200 cap, 1MB total (写在 WalletAddTokenPage saveCustomToken)
 *
 * Reactivity:
 *   localStorage 不是 Vue reactive. 用 `customTokensTick` ref + `bumpCustomTokensTick()`
 *   组合让消费侧 computed/effect 可订阅变化. 写入端 (WalletAddTokenPage) 必须调
 *   `bumpCustomTokensTick()` 才能触发读取端重算.
 *
 *   跨 tab 同步: 监听 storage 事件 (window 'storage') 自动 bump tick.
 */
import { ref } from 'vue'

export interface CustomToken {
  chainId: string
  symbol: string
  name?: string
  contract: string
  decimals?: number
}

const STORAGE_KEY = 'dex_custom_tokens_v1'

/**
 * customTokensTick — reactive 信号. 任何 listCustomTokens() 的消费 computed
 * 应在 effect 内 access 一次 .value 来订阅变化.
 *
 * Example:
 *   const list = computed(() => {
 *     customTokensTick.value  // subscribe
 *     return listCustomTokens()
 *   })
 */
export const customTokensTick = ref(0)

/** 写入端调: 通知所有 reactive 消费者重读 */
export function bumpCustomTokensTick(): void {
  customTokensTick.value++
}

/** 全部 (跨链) 自定义 token */
export function listCustomTokens(): CustomToken[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const all = JSON.parse(raw) as Record<string, Array<{ contract: string; symbol: string; name?: string; decimals?: number }>>
    const out: CustomToken[] = []
    for (const [chainId, list] of Object.entries(all)) {
      if (!Array.isArray(list)) continue
      for (const t of list) {
        if (!t || typeof t !== 'object') continue
        if (typeof t.contract !== 'string' || typeof t.symbol !== 'string') continue
        out.push({
          chainId,
          symbol: t.symbol,
          name: t.name,
          contract: t.contract,
          decimals: t.decimals,
        })
      }
    }
    return out
  } catch {
    return []
  }
}

/** 指定链的自定义 token */
export function listCustomTokensByChain(chainId: string): CustomToken[] {
  return listCustomTokens().filter(t => t.chainId === chainId)
}

// 跨 tab 同步: 任何 tab 改了 localStorage, 其它 tab 自动 bump tick → reactive 消费者重算
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) bumpCustomTokensTick()
  })
}
