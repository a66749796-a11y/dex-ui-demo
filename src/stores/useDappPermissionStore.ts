/**
 * Dapp 授权权限管理 (与 OKX 钱包 dapp permissions 模型对齐).
 *
 * 一个 origin (例如 https://magiceden.io) 可以请求多种 capability:
 *   - 'accounts'    — 读地址 / 读公钥
 *   - 'sign'        — 签消息 / 签 PSBT
 *   - 'auto-sign'   — 信任此域, 后续 sign 不再弹窗 (高风险, 默认关)
 *
 * 用户可在 CurrentPermissionsPage 查看 + 撤销.
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export type DappCapability = 'accounts' | 'sign' | 'auto-sign'

export interface DappPermission {
  origin: string
  /** 友好名 (来自 dapp 的 manifest, 没有就 = origin) */
  name?: string
  /** 已授权的能力 */
  capabilities: DappCapability[]
  /** 首次授权时间 */
  grantedAt: number
  /** 最后一次活动时间 */
  lastUsedAt: number
}

const STORAGE_KEY = 'dex-dapp-permissions'

function loadPermissions(): Record<string, DappPermission> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

function savePermissions(map: Record<string, DappPermission>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch { /* ignore */ }
}

export const useDappPermissionStore = defineStore('dappPermissions', () => {
  const permissions = ref<Record<string, DappPermission>>(loadPermissions())

  const list = computed(() => Object.values(permissions.value).sort(
    (a, b) => b.lastUsedAt - a.lastUsedAt
  ))

  /** 检查 origin 是否已被授予某 capability. */
  function has(origin: string, cap: DappCapability): boolean {
    const p = permissions.value[origin]
    if (!p) return false
    return p.capabilities.includes(cap)
  }

  /** 给 origin 授予 capabilities (并集). */
  function grant(origin: string, caps: DappCapability[], name?: string) {
    const now = Date.now()
    const cur = permissions.value[origin]
    const merged: DappCapability[] = Array.from(
      new Set([...(cur?.capabilities ?? []), ...caps])
    ) as DappCapability[]
    permissions.value = {
      ...permissions.value,
      [origin]: {
        origin,
        name: name ?? cur?.name,
        capabilities: merged,
        grantedAt: cur?.grantedAt ?? now,
        lastUsedAt: now,
      },
    }
    savePermissions(permissions.value)
  }

  /** 撤销 origin 的某些 capability (空数组 = 全部撤销). */
  function revoke(origin: string, caps?: DappCapability[]) {
    const cur = permissions.value[origin]
    if (!cur) return
    if (!caps || caps.length === 0) {
      const next = { ...permissions.value }
      delete next[origin]
      permissions.value = next
    } else {
      const remaining = cur.capabilities.filter(c => !caps.includes(c))
      if (remaining.length === 0) {
        const next = { ...permissions.value }
        delete next[origin]
        permissions.value = next
      } else {
        permissions.value = {
          ...permissions.value,
          [origin]: { ...cur, capabilities: remaining },
        }
      }
    }
    savePermissions(permissions.value)
  }

  /** 更新 origin 的最后使用时间. */
  function touch(origin: string) {
    const cur = permissions.value[origin]
    if (!cur) return
    permissions.value = {
      ...permissions.value,
      [origin]: { ...cur, lastUsedAt: Date.now() },
    }
    savePermissions(permissions.value)
  }

  /** 全部撤销. */
  function revokeAll() {
    permissions.value = {}
    savePermissions(permissions.value)
  }

  /** 从 localStorage 重新加载 (供下拉刷新等场景调用, 跨 tab 同步也可用). */
  function reload() {
    permissions.value = loadPermissions()
  }

  return {
    permissions,
    list,
    has,
    grant,
    revoke,
    touch,
    revokeAll,
    reload,
  }
})
