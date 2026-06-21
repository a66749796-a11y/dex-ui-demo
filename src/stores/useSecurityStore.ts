/**
 * useSecurityStore — 钱包安全设置 (2026 钱包标配).
 *
 * 包括:
 *   - MEV protection (Flashbots Protect RPC, 仅 ETH 主网)
 *   - Tx 签名前模拟开关
 *   - 高风险地址硬阻止 (vs 仅警告)
 *   - 自动 revoke 无限授权 (不实现, 只 hint)
 *
 * 持久化: localStorage `dex_security_v1`
 */

import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'

const STORAGE_KEY = 'dex_security_v1'

interface PersistedConfig {
  mevProtect: boolean
  txSimulation: boolean
  blockDangerous: boolean
}

const DEFAULTS: PersistedConfig = {
  mevProtect: true,        // 默认开
  txSimulation: true,      // 默认开
  blockDangerous: true,    // 默认开
}

// 修复 (Bug 242): 高危安全开关严 schema 校验.
//   attacker / XSS 可写入 {blockDangerous: false} 让 UI 不再阻止
//   钓鱼地址, 用户直接签名送钱. 只接 boolean + 字段 whitelist.
function loadConfig(): PersistedConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULTS }
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULTS }
    }
    // 逐字段强类型校验, 只接受 boolean; 非法字段回退到默认.
    //   **默认值都是 true (安全优先)**, 所以 attacker 注入非 boolean 反而让安全开关维持开启.
    return {
      mevProtect:     typeof parsed.mevProtect === 'boolean' ? parsed.mevProtect : DEFAULTS.mevProtect,
      txSimulation:   typeof parsed.txSimulation === 'boolean' ? parsed.txSimulation : DEFAULTS.txSimulation,
      blockDangerous: typeof parsed.blockDangerous === 'boolean' ? parsed.blockDangerous : DEFAULTS.blockDangerous,
    }
  } catch { return { ...DEFAULTS } }
}

function saveConfig(c: PersistedConfig): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(c)) } catch { /* quota */ }
}

export const useSecurityStore = defineStore('security', () => {
  const config = ref<PersistedConfig>(loadConfig())

  watch(config, (v) => saveConfig(v), { deep: true })

  const mevProtect = computed(() => config.value.mevProtect)
  const txSimulation = computed(() => config.value.txSimulation)
  const blockDangerous = computed(() => config.value.blockDangerous)

  // 修复 (Bug 242): setter 入参类型校验, 防 caller 传 null/undefined/object
  //   经隐式 coercion 关闭安全开关.
  function setMevProtect(v: boolean) { if (typeof v === 'boolean') config.value.mevProtect = v }
  function setTxSimulation(v: boolean) { if (typeof v === 'boolean') config.value.txSimulation = v }
  function setBlockDangerous(v: boolean) { if (typeof v === 'boolean') config.value.blockDangerous = v }

  /**
   * 获取 EVM RPC URL — 如果启用 MEV protection, ethereum 主网走 Flashbots Protect.
   * 其他链不受影响.
   */
  function getRpcOverride(chainId: string): string | null {
    if (!config.value.mevProtect) return null
    // [SAFETY-SCRUBBED] 原返回真实 Flashbots Protect RPC (https://rpc.flashbots.net/fast)
    // 用于 ETH 主网 MEV protection. demo 版返回占位符, 绝不指向真实可提交交易的 RPC 端点.
    if (chainId === 'ethereum') return 'https://example.invalid/rpc'
    return null
  }

  return {
    config,
    mevProtect,
    txSimulation,
    blockDangerous,
    setMevProtect,
    setTxSimulation,
    setBlockDangerous,
    getRpcOverride,
  }
})
