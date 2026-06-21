/**
 * useAddressBookStore — 地址簿 (常用收款方).
 *
 * 用户在 SendPage / BatchSendPage / 任意接收地址输入时, 可从地址簿快速选择.
 *
 * 数据结构:
 *   - 每条记录绑定 chainId (BTC 地址不能放到 EVM 链下用)
 *   - 标签 (User-defined name) 用于辨识
 *   - lastUsed 用于按使用频次排序
 *
 * 持久化: localStorage `dex_address_book_v1`
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export interface AddressBookEntry {
  /** UUID */
  id: string
  /** 用户起的名字, e.g. "Alice 主钱包" */
  label: string
  /** 链 ID (e.g. 'bitcoin', 'ethereum', 'solana', 'tron', 'ton') */
  chainId: string
  /** 地址 (按链 native 格式, EVM 0x..., BTC bc1..., 等) */
  address: string
  /** 用户备注 */
  note?: string
  /** 创建时间 (ms) */
  createdAt: number
  /** 最后使用时间 (ms) */
  lastUsedAt?: number
  /** 使用次数 */
  useCount: number
}

const STORAGE_KEY = 'dex_address_book_v1'

// 修复 (Bug 233-236): 地址簿严格 schema + cap. 高危:attacker / 恶意 dApp 通过
//   XSS 写入伪条目 (label="某官方", address=attacker_addr, useCount=9999)
//   让用户选中转账给 attacker.
const ADDRESS_BOOK_CAP = 500
const AB_LABEL_MAX_LEN = 80
const AB_NOTE_MAX_LEN = 256
const AB_ID_MAX_LEN = 64
const AB_ADDRESS_MAX_LEN = 100
const VALID_CHAIN_RE = /^[a-z0-9_-]{1,32}$/

function isValidEntry(x: any): x is AddressBookEntry {
  if (!x || typeof x !== 'object') return false
  if (typeof x.id !== 'string' || x.id.length === 0 || x.id.length > AB_ID_MAX_LEN) return false
  if (typeof x.label !== 'string' || x.label.length === 0 || x.label.length > AB_LABEL_MAX_LEN) return false
  if (typeof x.chainId !== 'string' || !VALID_CHAIN_RE.test(x.chainId)) return false
  if (typeof x.address !== 'string' || x.address.length === 0 || x.address.length > AB_ADDRESS_MAX_LEN) return false
  // 地址仅 ASCII 字母数字, 防控制字符 / 表情符 / 路径注入进入转账流程.
  if (!/^[a-zA-Z0-9]+$/.test(x.address)) return false
  if (x.note !== undefined && (typeof x.note !== 'string' || x.note.length > AB_NOTE_MAX_LEN)) return false
  if (typeof x.createdAt !== 'number' || !isFinite(x.createdAt) || x.createdAt < 0) return false
  if (x.lastUsedAt !== undefined && (typeof x.lastUsedAt !== 'number' || !isFinite(x.lastUsedAt) || x.lastUsedAt < 0)) return false
  if (typeof x.useCount !== 'number' || !isFinite(x.useCount) || x.useCount < 0 || x.useCount > 1_000_000) return false
  return true
}

function loadEntries(): AddressBookEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    // 修复 (Bug 236): 先 cap 再校验, 防 attacker 灌 1M 条让 filter 卡线程.
    const limited = parsed.length > ADDRESS_BOOK_CAP ? parsed.slice(0, ADDRESS_BOOK_CAP) : parsed
    return limited.filter(isValidEntry)
  } catch {
    return []
  }
}

function saveEntries(entries: AddressBookEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  } catch (err) {
    console.warn('[address-book] 持久化失败:', err)
  }
}

// 修复 (Bug 234): 用 crypto.randomUUID 防并发 collision, fallback 到 Date+random.
function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return 'ab-' + crypto.randomUUID()
  }
  return `ab-${Date.now()}-${Math.floor(Math.random() * 1e6)}-${Math.floor(Math.random() * 1e6)}`
}

export const useAddressBookStore = defineStore('addressBook', () => {
  const entries = ref<AddressBookEntry[]>(loadEntries())

  /** 按链筛选 */
  function entriesByChain(chainId: string): AddressBookEntry[] {
    return entries.value
      .filter(e => e.chainId === chainId)
      .sort((a, b) => {
        // 优先按使用次数, 再按最后使用时间
        if (b.useCount !== a.useCount) return b.useCount - a.useCount
        return (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0)
      })
  }

  /** 按地址查 (跨链) */
  function findByAddress(address: string): AddressBookEntry | undefined {
    const a = address.trim().toLowerCase()
    return entries.value.find(e => e.address.toLowerCase() === a)
  }

  /** 添加 / 更新 */
  function add(entry: Omit<AddressBookEntry, 'id' | 'createdAt' | 'useCount'>): AddressBookEntry {
    // 修复 (Bug 235): 严入参校验. 这是转账路径的第一道防线, caller 必须保证合法.
    if (!entry || typeof entry !== 'object') {
      throw new Error('地址簿条目必须是对象')
    }
    if (typeof entry.label !== 'string' || entry.label.trim().length === 0 || entry.label.length > AB_LABEL_MAX_LEN) {
      throw new Error(`标签必须是 1-${AB_LABEL_MAX_LEN} 字符字符串`)
    }
    if (typeof entry.chainId !== 'string' || !VALID_CHAIN_RE.test(entry.chainId)) {
      throw new Error(`链 ID 非法: ${entry.chainId}`)
    }
    const trimmedAddr = typeof entry.address === 'string' ? entry.address.trim() : ''
    if (!trimmedAddr || trimmedAddr.length > AB_ADDRESS_MAX_LEN || !/^[a-zA-Z0-9]+$/.test(trimmedAddr)) {
      throw new Error(`地址格式非法`)
    }
    if (entry.note !== undefined && (typeof entry.note !== 'string' || entry.note.length > AB_NOTE_MAX_LEN)) {
      throw new Error(`备注必须是字符串且 <= ${AB_NOTE_MAX_LEN} 字符`)
    }
    // 同链下相同地址只保留一份 (更新 label/note)
    const exists = entries.value.find(
      e => e.chainId === entry.chainId && e.address.toLowerCase() === trimmedAddr.toLowerCase()
    )
    if (exists) {
      exists.label = entry.label
      exists.note = entry.note
      saveEntries(entries.value)
      return exists
    }
    // 修复 (Bug 236): cap 防无限增长撑爆 localStorage.
    if (entries.value.length >= ADDRESS_BOOK_CAP) {
      throw new Error(`地址簿已达上限 (${ADDRESS_BOOK_CAP}), 请先删除不常用的`)
    }
    const created: AddressBookEntry = {
      id: newId(),
      label: entry.label,
      chainId: entry.chainId,
      address: trimmedAddr,
      note: entry.note,
      createdAt: Date.now(),
      useCount: 0,
    }
    entries.value.push(created)
    saveEntries(entries.value)
    return created
  }

  /** 删除 */
  function remove(id: string): void {
    entries.value = entries.value.filter(e => e.id !== id)
    saveEntries(entries.value)
  }

  /** 标记使用 (在转账成功后调) */
  function markUsed(address: string, chainId: string): void {
    const entry = entries.value.find(
      e => e.chainId === chainId && e.address.toLowerCase() === address.toLowerCase()
    )
    if (!entry) return
    entry.useCount++
    entry.lastUsedAt = Date.now()
    saveEntries(entries.value)
  }

  /** 总数 */
  const total = computed(() => entries.value.length)

  /** 按链分组数量 */
  const countByChain = computed(() => {
    const counts: Record<string, number> = {}
    for (const e of entries.value) {
      counts[e.chainId] = (counts[e.chainId] ?? 0) + 1
    }
    return counts
  })

  return {
    entries,
    total,
    countByChain,
    entriesByChain,
    findByAddress,
    add,
    remove,
    markUsed,
  }
})
