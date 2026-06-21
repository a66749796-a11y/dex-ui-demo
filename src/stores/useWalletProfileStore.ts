/**
 * useWalletProfileStore — 多钱包管理 (通用风格)
 *
 * 职责:
 *   - profiles[] = 用户导入的所有 mnemonic / 私钥钱包 (各自独立加密)
 *   - activeProfileId = 当前活动钱包, 各 chain store 显示这个钱包的派生地址 + 余额
 *   - addProfile / removeProfile / renameProfile / switchProfile / setActiveProfile
 *   - localStorage 持久化 metadata (无 mnemonic, 派生地址 cache 显示用)
 *   - 加密 mnemonic 存 walletService 的 v2 list (dex_wallets_v2)
 *
 * 与 useMultiAccount 区别:
 *   - useMultiAccount = 同一 mnemonic 多 BIP-44 account (同钱包内子账户)
 *   - useWalletProfileStore = 多个独立 mnemonic / 私钥 (跨钱包)
 *
 * 切钱包流程 (P0 最小可行):
 *   1. switchProfile(id) → walletService.switchActiveWallet(id) → worker reload
 *   2. 各 chain store (BTC/EVM/SOL/...) 调 syncFromWorker() / getBalance()
 *   3. UI 顶部 "总余额" computed 跟 activeProfile + 多链 USD
 *
 * 总余额聚合 (P1):
 *   - activeWalletTotalUsd = 当前钱包多链 USD 累加
 *   - allWalletsTotalUsd = 所有 profile 多链 USD 累加 (需后台 30s 并行 refresh)
 */

import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { removeFromV2List, getBalanceSats } from '@/wallet/local/walletService'
import { CHAIN_MAP } from '@/config/chains'
import { usePriceStore } from '@/stores/usePriceStore'
import { useInscriptionFloorStore } from '@/stores/useInscriptionFloorStore'

export type WalletKind = 'hd' | 'imported' | 'watch'

/**
 * 钱包派生地址 cache.
 *
 * 各链地址是从 mnemonic 派生出来的, 一旦派生缓存即可 (无需密码即可显示)
 * 用于钱包列表显示, 不暴露私钥.
 */
export interface ProfileAddresses {
  btc?: string         // BTC mainnet (Taproot, m/86'/0'/0'/0/0)
  dexL2?: string      // DEMO (= BTC 地址, 同一私钥)
  eth?: string         // EVM (m/44'/60'/0'/0/0), 所有 EVM 链共用
  sol?: string         // Solana (m/44'/501'/0'/0')
  tron?: string        // TRON (m/44'/195'/0'/0/0)
  ton?: string         // TON
  cosmos?: string      // Cosmos (atom)
  doge?: string        // Dogecoin
  ltc?: string         // Litecoin
}

/**
 * : 子账户条目 (通用风格 "Account 01/02/03...").
 *
 * 同一 mnemonic 通过不同 BIP-44 accountIndex (m/86'/0'/{N}'/0/0) 派生独立地址组.
 * accounts 长度 ≥ 1 (即使老 profile, migration 也至少给 1 个).
 *
 *   addresses: 该 accountIndex 派生的各链地址.  主要填 BTC,
 *              EVM/SOL/TRON 等链将在后续 sprint 支持子账户派生. 缺失链
 *              UI 显示 "未派生" / 0 余额.
 *   hidden:    用户隐藏 (UI 不显, 不删除, 还可恢复).
 *   emoji:      自定义图标.
 *   color:      自定义颜色.
 */
export interface AccountEntry {
  index: number                     // BIP-44 account index (0/1/2...)
  name: string                      // 用户取名 "Account 01"
  addresses: ProfileAddresses
  hidden?: boolean
  emoji?: string
  color?: string
  /**
   * per-chain 自定义身份 (alias / emoji / color override).
   * 例: 同一 sub-account, BTC 显示 "主交易号 🟧", ETH 显示 "DeFi 主仓 🦄".
   * key = chainId (与 CHAIN_MAP 对齐, 例: 'bitcoin' / 'ethereum' / 'solana').
   * 任意字段缺失则 fallback 到全局 name/emoji/color.
   */
  perChainOverrides?: Record<string, { name?: string; emoji?: string; color?: string }>
  createdAt: number
}

export interface WalletProfile {
  id: string                        // uuid v4
  name: string                      // 用户取名 "我的主钱包"
  kind: WalletKind                  // hd (mnemonic) / imported (私钥/wif) / watch (观察地址)
  network: 'livenet' | 'testnet'
  /**
   * @deprecated v2: legacy 单 account 字段, 仍保留作为 active account 的 mirror.
   *   实际 source of truth = accounts[activeAccountIndex].addresses.
   *   各调用方继续用 profile.addresses 不会出错 (内部 mutation 会同步 mirror).
   */
  addresses: ProfileAddresses
  /** : 子账户列表. Migration 自动从老 profile.addresses 构造 [{ index: 0, ... }]. */
  accounts: AccountEntry[]
  /** : 当前活跃子账户 index. 默认 0. 调 setActiveAccount 修改. */
  activeAccountIndex: number
  /**
   * .3: 该 wallet 隐藏的链列表 (chainId数组).
   * UI (资产列表/多链头像) 过滤这些 chain. 不影响全局 enabledChains.
   * 使用场景: 冷钱包只看 BTC, 隐藏其他链; DeFi 钱包只看 ETH/Polygon 隐藏 BTC.
   */
  hiddenChains?: string[]
  /**
   * .4: 该 wallet 默认打开时使用的链 (chainId).
   * walletStore.switchToProfile 后, 如果该字段有值且该链未隐藏, 自动 chainStore.switchChain.
   * 不设则保持用户上次选的全局 chain.
   */
  defaultChainId?: string
  /**
   * : 是否置顶 (收藏).
   * WalletSwitchPage 列表会把 pinned 钱包排在最前 (再按 lastUsedAt 排序).
   * 用户可通过菜单 → 置顶 / 取消置顶 切换.
   */
  pinned?: boolean
  /**
   * : per-wallet 钉住的 token (symbol 列表, 不区分链).
   * BtcWalletPage 资产列表排序时 pinned token 在最前 (再按 fiat 排序).
   * 不钉 ≡ 默认 (= 可能排后), pin/unpin 不影响 "隐藏小额".
   */
  pinnedTokens?: string[]
  /**
   *  (): per-profile 隐藏 token list.
   * 用户在 token 长按菜单点 "隐藏" 后写入, BtcWalletPage tokens computed 过滤之.
   * key = uppercase symbol (BTC/ETH/USDT 等).
   */
  hiddenTokens?: string[]
  /**
   * : per-account defaultChainId.
   * 记录每个 sub-account 上次用的链 (chainId), 切到该 sub-account 时自动恢复.
   * 覆盖 wallet-level defaultChainId (仅与该 sub-account 未记时才用 wallet-level).
   * key = accountIndex (number), value = chainId.
   */
  perAccountChain?: Record<number, string>
  /**
   * : 手动拖拽排序顺序. 越小越前.
   * 未设 = 按 createdAt asc 占位 (default UI 排序: pinned 在前, 然后 sortOrder, 然后 lastUsedAt).
   * reorderProfiles 重新赋值.
   */
  sortOrder?: number
  /**
   * : 用户自定义 tags (例 'DeFi' / 'Trading' / '冷钱包').
   * 多个 tag 以字符串数组存. 单个 tag 限 ≤ 16 char × 总计 ≤ 8 个 tag × ASCII/Unicode word characters.
   * UI: WalletSwitchPage 卡片显示 chip; 搜索检索支持 "#tagname".
   */
  tags?: string[]
  /**
   * : 用户备注 (主要是提醒自己, 不是上链数据).
   * 例: 'DeFi 专用, 不买币' / '冷钱包 勿动'.
   * 可在 WalletDetailPage settings tab 输入, 限 200 字.
   */
  notes?: string
  createdAt: number
  /** 上次切到此钱包的时间, 用于钱包列表排序. */
  lastUsedAt: number
}

const PROFILES_LS_KEY = 'dex.wallet.profiles.v1'
const ACTIVE_LS_KEY = 'dex.wallet.activeProfileId.v1'
const GROUPS_LS_KEY = 'dex.wallet.groups.v1'  // wallet group/folder
// 2026-05-13: 持久化 BRC-20 / 多链 native 余额 cache. 用户反馈 '钱包管理页第一下
//   只显 BTC, 缓一会才跳出 DEMO (BRC-20) 余额'. 之前 cache 只在内存, 重启/直接进
//   WalletSwitchPage 都得等 BtcWalletPage 重拉. 持久化后启动从 LS 立即恢复 stale
//   值, 后台 refresh 完再覆盖最新.
const BRC20_BY_ACCT_LS_KEY = 'dex.wallet.balanceCacheBrc20ByAccount.v1'
const BTC_BY_ACCT_LS_KEY = 'dex.wallet.balanceCacheBtcByAccount.v1'
const MULTI_CHAIN_LS_KEY = 'dex.wallet.balanceCacheMultiChain.v1'

/**
 * Wallet Group / Folder.
 * 让用户把钱包分类 (例: "个人" / "DeFi" / "冷钱包"). 与 tags 区别:
 *   - tags = 自由打多个标签 (一个钱包可有多个 tag, 用于搜索)
 *   - group = 独占归属 (一个钱包属于 0 或 1 个 group, 用于切换可见列表)
 * 'all' (虚拟 group) = 不过滤, 显示所有 profile.
 */
export interface WalletGroup {
  id: string
  name: string
  emoji?: string
  color?: string         // CSS color (例: '#5b8def')
  walletIds: string[]    // 顺序保留 (可拖拽内部排序)
  sortOrder: number      // group 之间的排序 (0..N)
  createdAt: number
}

function uuidV4(): string {
  // Web Crypto 优先, fallback Math.random
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/**
 *  migration helper: 老 profile (无 accounts 字段) → 加 1 个默认 account.
 *   - accounts[0].addresses = profile.addresses (镜像, 保证后发能跳项)
 *   - activeAccountIndex = 0
 *   - name = 'Account 01'
 */
function migrateProfileV2(p: any): WalletProfile {
  if (Array.isArray(p.accounts) && p.accounts.length > 0 && typeof p.activeAccountIndex === 'number') {
    return p as WalletProfile
  }
  const baseAddr: ProfileAddresses = (p.addresses && typeof p.addresses === 'object') ? { ...p.addresses } : {}
  const account: AccountEntry = {
    index: 0,
    name: '账户 01',
    addresses: { ...baseAddr },
    createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
  }
  return {
    ...p,
    addresses: baseAddr,
    accounts: [account],
    activeAccountIndex: 0,
  } as WalletProfile
}

function loadProfiles(): WalletProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_LS_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    return arr.map(migrateProfileV2)
  } catch {
    return []
  }
}

function saveProfiles(profiles: WalletProfile[]): void {
  try {
    localStorage.setItem(PROFILES_LS_KEY, JSON.stringify(profiles))
  } catch (e) {
    console.warn('[walletProfile] persist failed:', e)
  }
}

// groups load/save helpers
function loadGroups(): WalletGroup[] {
  try {
    const raw = localStorage.getItem(GROUPS_LS_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    return arr
  } catch { return [] }
}
function saveGroups(groups: WalletGroup[]): void {
  try { localStorage.setItem(GROUPS_LS_KEY, JSON.stringify(groups)) } catch {}
}

function loadActiveId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_LS_KEY)
  } catch {
    return null
  }
}

function saveActiveId(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTIVE_LS_KEY, id)
    else localStorage.removeItem(ACTIVE_LS_KEY)
  } catch {}
}

export const useWalletProfileStore = defineStore('walletProfile', () => {
  const profiles = ref<WalletProfile[]>(loadProfiles())
  const activeProfileId = ref<string | null>(loadActiveId())

  // wallet groups (folders).
  // 一个 wallet 最多归属 1 个 group; 'all' 是虚拟 group (不过滤).
  const groups = ref<WalletGroup[]>(loadGroups())
  // 当前可见 group 的 id, null = 'all' (显示所有 wallet).
  // 不持久化, 每次启动默认 all.
  const activeGroupId = ref<string | null>(null)

  /**
   * P1.2: BTC 余额 cache (sats), key=profile.id.
   * 含义: profile.activeAccountIndex 对应 account 的 BTC 余额 (镜像 byAccount[active]).
   * 后台 30s 并行 refresh 所有 profile, 让 WalletSwitchPage 跨钱包都能看真余额.
   */
  const balanceCacheBtc = ref<Record<string, number>>({})

  /**
   * : per-account BTC 余额 cache (sats).
   *   结构: balanceCacheBtcByAccount[profileId][accountIndex] = sats
   *   覆盖 profile 内所有非 hidden accounts.
   *   解决  留下的"非 active sub-account 显示 0"问题.
   */
  // 2026-05-13: hydrate from LS, 防止冷启动后 WalletSwitchPage 首帧空白
  const balanceCacheBtcByAccount = ref<Record<string, Record<number, number>>>(
    (() => {
      try {
        const raw = localStorage.getItem(BTC_BY_ACCT_LS_KEY)
        return raw ? JSON.parse(raw) : {}
      } catch { return {} }
    })()
  )

  /**
   * : per-account-per-chain native 余额 cache.
   *   结构: balanceCacheMultiChain[profileId][accountIndex][chainId] = nativeAmount.
   *
   * 每个 profile × 每个 sub-account 独立 cache. 30s 后台并行 refresh 迫使所有
   * sub-accounts × 多链 都查. UI 切 sub-account 后不需等 refresh, 直接读阶
   * sub-account 的 cache (饱等 0 则 fallback active profile cache).
   *
   * v3 schema (与之前 v2 [profileId][chainId] 不兼容, migration 在读取时作 per-account[0] 处理)
   */
  const balanceCacheMultiChain = ref<Record<string, Record<number, Record<string, number>>>>(
    (() => {
      try {
        const raw = localStorage.getItem(MULTI_CHAIN_LS_KEY)
        return raw ? JSON.parse(raw) : {}
      } catch { return {} }
    })()
  )

  /**
   * FT (2026-05-08): per-account BRC-20 持仓 cache.
   *   结构: balanceCacheBrc20ByAccount[profileId][accountIndex][TICKER] = amount
   *
   * 数据来自 BtcWalletPage 拉的 backendBalances (api.balances), 写入时调
   * setBrc20BalancesForAccount. getAccountFiat 用这份 cache + floorStore +
   * priceStore 算 BRC-20 法币估值, 接入总资产 + Top Holdings 聚合.
   *
   * 不主动后台 refresh — BtcWalletPage 切到 / mount 时拉一次, 5min 自然滚动.
   * 不重复给每个 sub-account 拉 (BRC-20 query 走 indexer, 网络成本高).
   */
  const balanceCacheBrc20ByAccount = ref<Record<string, Record<number, Record<string, number>>>>(
    (() => {
      try {
        const raw = localStorage.getItem(BRC20_BY_ACCT_LS_KEY)
        return raw ? JSON.parse(raw) : {}
      } catch { return {} }
    })()
  )

  // 2026-05-13: deep watch 3 个 cache → 自动持久化 LS. cache 变更频率低 (BTC 30s
  //   refresh / BRC-20 用户进 BtcWalletPage 时拉), 写 LS 开销可忽略. 启动时其他页
  //   首帧就能拿 stale 真值显示, 避免"先显 BTC, 几秒后跳出 DEMO (BRC-20)" 闪烁.
  watch(balanceCacheBtcByAccount, (v) => {
    try { localStorage.setItem(BTC_BY_ACCT_LS_KEY, JSON.stringify(v)) } catch { /* 配额超等静默 */ }
  }, { deep: true })
  watch(balanceCacheMultiChain, (v) => {
    try { localStorage.setItem(MULTI_CHAIN_LS_KEY, JSON.stringify(v)) } catch {}
  }, { deep: true })
  watch(balanceCacheBrc20ByAccount, (v) => {
    try { localStorage.setItem(BRC20_BY_ACCT_LS_KEY, JSON.stringify(v)) } catch {}
  }, { deep: true })

  let refreshTimer: ReturnType<typeof setInterval> | null = null
  let refreshing = false
  let refreshingMultiChain = false

  /** 当前活动 profile (无则 null). */
  const activeProfile = computed<WalletProfile | null>(() => {
    if (!activeProfileId.value) return null
    return profiles.value.find(p => p.id === activeProfileId.value) ?? null
  })

  /** 钱包数. */
  const count = computed(() => profiles.value.length)

  /** 是否有任何钱包. */
  const hasAny = computed(() => count.value > 0)

  /**
   * 加新 profile (导入 / 创建后调用).
   * id 不传则自动生成 uuid.
   * 加完自动设为 active (新导入用户期望直接看到新钱包).
   */
  function addProfile(
    p: Omit<WalletProfile, 'id' | 'createdAt' | 'lastUsedAt' | 'accounts' | 'activeAccountIndex'> & {
      id?: string
      accounts?: AccountEntry[]
      activeAccountIndex?: number
    },
  ): WalletProfile {
    const id = p.id ?? uuidV4()
    const now = Date.now()
    const baseAddr: ProfileAddresses = { ...p.addresses }
    // : 默认创建 1 个 accounts[0] 镜像 addresses
    const accounts: AccountEntry[] = p.accounts && p.accounts.length > 0
      ? p.accounts.map(a => ({ ...a, addresses: { ...a.addresses } }))
      : [{
          index: 0,
          name: '账户 01',
          addresses: { ...baseAddr },
          createdAt: now,
        }]
    const profile: WalletProfile = {
      id,
      name: p.name,
      kind: p.kind,
      network: p.network,
      addresses: baseAddr,
      accounts,
      activeAccountIndex: p.activeAccountIndex ?? 0,
      createdAt: now,
      lastUsedAt: now,
    }
    profiles.value = [...profiles.value, profile]
    saveProfiles(profiles.value)
    setActiveProfileId(id)
    return profile
  }

  /**
   * 移除 profile + walletService v2 list 加密 blob (一站式干净删除).
   * 如果删的是 active, 自动切到列表第一个 (无则 null).
   */
  async function removeProfile(id: string): Promise<void> {
    profiles.value = profiles.value.filter(p => p.id !== id)
    saveProfiles(profiles.value)
    if (activeProfileId.value === id) {
      const first = profiles.value[0]
      setActiveProfileId(first?.id ?? null)
    }
    // 同步删 walletService v2 list 加密 blob (失败忽略, metadata 已删)
    try {
      removeFromV2List(id)
    } catch (e) {
      console.warn('[walletProfile] removeFromV2List failed', e)
    }
  }

  /** 重命名. */
  function renameProfile(id: string, name: string): void {
    const trimmed = name.trim()
    if (!trimmed) return
    profiles.value = profiles.value.map(p =>
      p.id === id ? { ...p, name: trimmed } : p,
    )
    saveProfiles(profiles.value)
  }

  /**
   * 设 active id (仅 metadata 层, 不触发 worker 切换).
   * 真实切钱包用 switchProfile (P0.3 实现).
   */
  function setActiveProfileId(id: string | null): void {
    activeProfileId.value = id
    saveActiveId(id)
    if (id) {
      const p = profiles.value.find(x => x.id === id)
      if (p) {
        p.lastUsedAt = Date.now()
        saveProfiles(profiles.value)
      }
    }
  }

  /**
   * 更新 profile 的派生地址 cache (chain store 派生完后调用).
   *
   * 例: EVM store createFromMnemonic 后, 调
   *   walletProfileStore.updateAddresses(id, { eth: '0x...' })
   *
   * : 同时镜像更新 active account 的 addresses (保证 source-of-truth 一致).
   */
  function updateAddresses(id: string, partial: Partial<ProfileAddresses>): void {
    profiles.value = profiles.value.map(p => {
      if (p.id !== id) return p
      const newAddrs = { ...p.addresses, ...partial }
      // 同步 mirror 到 active account
      const accounts = p.accounts.map(a =>
        a.index === p.activeAccountIndex ? { ...a, addresses: { ...a.addresses, ...partial } } : a,
      )
      return { ...p, addresses: newAddrs, accounts }
    })
    saveProfiles(profiles.value)
  }

  // ============================================================
  // : 子账户 (AccountEntry) API
  // ============================================================

  /**
   * : 派生新子账户 (同 mnemonic, BIP-44 accountIndex+1).
   *
   * 前置条件: profile 必须是 active (worker 已用此 profile 的 mnemonic 解锁).
   *   调用方需先 await walletStore.switchToProfile(profileId, password).
   *
   * 副作用: 调 worker setActiveAccountIndex 派生 → BTC 主链切到新 account →
   *         加 accounts[] + 设为 activeAccountIndex + 同步 addresses mirror.
   *         其他链 (EVM/SOL/...)  暂留空 (后续 sprint 扩派生).
   *
   * 返回: 新创建的 AccountEntry.
   */
  /** 单个 HD 钱包最多 200 个 sub-accounts (BIP44 子账户). 需求 (2026-05-08). */
  const MAX_ACCOUNTS_PER_WALLET = 200

  async function addDerivedAccount(profileId: string): Promise<AccountEntry> {
    const profile = profiles.value.find(p => p.id === profileId)
    if (!profile) throw new Error('profile not found')
    if (profile.kind !== 'hd') {
      throw new Error('only HD wallet supports sub-accounts')
    }
    if (activeProfileId.value !== profileId) {
      throw new Error('please switch to this wallet (with password) before adding sub-account')
    }
    if (profile.accounts.length >= MAX_ACCOUNTS_PER_WALLET) {
      throw new Error(`已达单钱包账户上限 ${MAX_ACCOUNTS_PER_WALLET} 个`)
    }
    // nextIndex = 现有最大 + 1 (即使中间有删, 也不复用旧 index 防地址冲突)
    const nextIndex = profile.accounts.reduce((m, a) => Math.max(m, a.index), -1) + 1
    // +7: 同步切所有解锁链 (BTC + EVM + SOL + TRON + TON + COSMOS + DOGE + LTC) 的 active accountIndex
    const { setAllChainsActiveAccountIndex } = await import('@/wallet/walletAccountSync')
    const addrs = await setAllChainsActiveAccountIndex(nextIndex)
    const num = String(nextIndex + 1).padStart(2, '0')
    const newAccount: AccountEntry = {
      index: nextIndex,
      name: `账户 ${num}`,
      addresses: {
        btc: addrs.btc,
        dexL2: addrs.btc,
        eth: addrs.evm,
        sol: addrs.sol,
        tron: addrs.tron,
        ton: addrs.ton,
        cosmos: addrs.cosmos,
        doge: addrs.dogecoin,
        ltc: addrs.litecoin,
      },
      createdAt: Date.now(),
    }
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      return {
        ...p,
        accounts: [...p.accounts, newAccount],
        activeAccountIndex: nextIndex,
        addresses: { ...newAccount.addresses },
        lastUsedAt: Date.now(),
      }
    })
    saveProfiles(profiles.value)
    return newAccount
  }

  /**
   * Account Discovery — 扫描 mnemonic 派生的 0~maxIdx accountIndex,
   * 把所有有非 0 余额的 sub-account 自动加入 profile.accounts.
   *
   * 前置: profile 必须 kind=hd 且为 active (worker 已用此 mnemonic 解锁).
   * 通常在 walletStore.createWallet/importWallet (mnemonic) 完成后 fire-and-forget 调.
   *
   * 流程:
   *   1. discoverActiveAccounts(1, maxIdx) — skip idx=0 (默认已加)
   *   2. 把 hasBalance=true 且不在 profile.accounts 里的加进去
   *   3. 切回 activeAccountIndex (避免污染 worker active state)
   *
   * 返回新增的 accountIndex 数组 (供 caller toast 提示用户).
   */
  async function runAccountDiscovery(profileId: string, maxIdx = 10): Promise<number[]> {
    const profile = profiles.value.find(p => p.id === profileId)
    if (!profile) return []
    if (profile.kind !== 'hd') return []
    if (activeProfileId.value !== profileId) return []
    const { discoverActiveAccounts, setAllChainsActiveAccountIndex } = await import('@/wallet/walletAccountSync')
    const existingIdxs = new Set(profile.accounts.map(a => a.index))
    const oldActive = profile.activeAccountIndex
    let added: number[] = []
    try {
      const found = await discoverActiveAccounts(1, maxIdx)
      const toAdd = found.filter(d => d.hasBalance && !existingIdxs.has(d.index))
      if (toAdd.length === 0) return []
      // 加之前先按 idx 升序保证 Account name 序号
      toAdd.sort((a, b) => a.index - b.index)
      const now = Date.now()
      profiles.value = profiles.value.map(p => {
        if (p.id !== profileId) return p
        const newAccounts: AccountEntry[] = toAdd.map(d => ({
          index: d.index,
          name: '账户 ' + String(d.index + 1).padStart(2, '0'),
          addresses: {
            btc: d.addresses.btc,
            dexL2: d.addresses.btc,
            eth: d.addresses.evm,
            sol: d.addresses.sol,
            tron: d.addresses.tron,
            ton: d.addresses.ton,
            cosmos: d.addresses.cosmos,
            doge: d.addresses.dogecoin,
            ltc: d.addresses.litecoin,
          },
          createdAt: now,
        }))
        return { ...p, accounts: [...p.accounts, ...newAccounts] }
      })
      saveProfiles(profiles.value)
      added = toAdd.map(d => d.index)
    } catch (e) {
      console.warn('[walletProfile] runAccountDiscovery failed', e)
    } finally {
      // worker active state 在 discoverActiveAccounts 内部用的是 deriveAccountAddress (不影响 active),
      // 但保险起见恢复到 oldActive 避免下游误用.
      try { await setAllChainsActiveAccountIndex(oldActive) } catch { /* ignore */ }
    }
    return added
  }

  /**
   * : 切活动子账户 (worker re-derive BTC).
   *
   * 前置: profile 必须是 active (worker 已解锁此 profile mnemonic).
   *
   * 副作用: BTC 主链派生切到该 accountIndex; profile.activeAccountIndex 更新;
   *         profile.addresses 同步 mirror.
   */
  async function setActiveAccount(profileId: string, accountIndex: number): Promise<void> {
    const profile = profiles.value.find(p => p.id === profileId)
    if (!profile) throw new Error('profile not found')
    const account = profile.accounts.find(a => a.index === accountIndex)
    if (!account) throw new Error('account not found')
    if (account.hidden) throw new Error('cannot activate a hidden account')
    if (activeProfileId.value !== profileId) {
      throw new Error('please switch to this wallet (with password) before switching sub-account')
    }
    // +7: 同步切所有链
    const { setAllChainsActiveAccountIndex } = await import('@/wallet/walletAccountSync')
    const addrs = await setAllChainsActiveAccountIndex(accountIndex)
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      // 优先用本次 setAll 返的新地址, fallback 到 account.addresses (指定链未解锁返空)
      const updatedAccount: AccountEntry = {
        ...account,
        addresses: {
          ...account.addresses,
          btc: addrs.btc ?? account.addresses.btc,
          dexL2: addrs.btc ?? account.addresses.dexL2,
          eth: addrs.evm ?? account.addresses.eth,
          sol: addrs.sol ?? account.addresses.sol,
          tron: addrs.tron ?? account.addresses.tron,
          ton: addrs.ton ?? account.addresses.ton,
          cosmos: addrs.cosmos ?? account.addresses.cosmos,
          doge: addrs.dogecoin ?? account.addresses.doge,
          ltc: addrs.litecoin ?? account.addresses.ltc,
        },
      }
      return {
        ...p,
        accounts: p.accounts.map(a => a.index === accountIndex ? updatedAccount : a),
        activeAccountIndex: accountIndex,
        addresses: { ...updatedAccount.addresses },
        lastUsedAt: Date.now(),
      }
    })
    saveProfiles(profiles.value)
    // : 如果该 sub-account 有 perAccountChain 记忆, 自动切到该链.
    const remembered = profile.perAccountChain?.[accountIndex]
    if (remembered) {
      try {
        const { useChainStore } = await import('@/stores/useChainStore')
        const chainStore = useChainStore()
        if (chainStore.chainExists(remembered) && chainStore.activeChainId !== remembered) {
          chainStore.switchChain(remembered)
        }
      } catch { /* ignore */ }
    }
  }

  /** : 重命名子账户. 空名忽略. */
  function renameAccount(profileId: string, accountIndex: number, name: string): void {
    const trimmed = name.trim()
    if (!trimmed) return
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      return {
        ...p,
        accounts: p.accounts.map(a => a.index === accountIndex ? { ...a, name: trimmed } : a),
      }
    })
    saveProfiles(profiles.value)
  }

  /**
   * : 删子账户.
   *   - 必须保留至少 1 个 (不能全删)
   *   - 不能删 Account 01 (index=0, BIP-44 主账户)
   *   - 删的是 active 时, 自动切回 accounts[0]
   *   - 注意: 仅删 metadata, 不动 worker 私钥; 该 accountIndex 派生地址若再次添加会复用同地址
   */
  function removeAccount(profileId: string, accountIndex: number): void {
    const profile = profiles.value.find(p => p.id === profileId)
    if (!profile) return
    if (profile.accounts.length <= 1) {
      throw new Error('at least 1 account required, cannot delete the last one')
    }
    if (accountIndex === 0) {
      throw new Error('Account 01 is the default account and cannot be deleted')
    }
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      const newAccounts = p.accounts.filter(a => a.index !== accountIndex)
      let newActive = p.activeAccountIndex
      let newAddrs = p.addresses
      if (p.activeAccountIndex === accountIndex) {
        const first = newAccounts[0]
        newActive = first.index
        newAddrs = { ...first.addresses }
      }
      return {
        ...p,
        accounts: newAccounts,
        activeAccountIndex: newActive,
        addresses: newAddrs,
      }
    })
    saveProfiles(profiles.value)
  }

  /** : 切子账户隐藏标志. active account 不能隐藏 (UX). */
  function toggleAccountHidden(profileId: string, accountIndex: number): void {
    const profile = profiles.value.find(p => p.id === profileId)
    if (!profile) return
    const account = profile.accounts.find(a => a.index === accountIndex)
    if (!account) return
    if (account.index === profile.activeAccountIndex) {
      throw new Error('cannot hide active account, switch to another first')
    }
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      return {
        ...p,
        accounts: p.accounts.map(a =>
          a.index === accountIndex ? { ...a, hidden: !a.hidden } : a,
        ),
      }
    })
    saveProfiles(profiles.value)
  }

  /** : 设某 account 的自定义 emoji ('' 清除). */
  function setAccountEmoji(profileId: string, accountIndex: number, emoji: string): void {
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      return {
        ...p,
        accounts: p.accounts.map(a =>
          a.index === accountIndex ? { ...a, emoji: emoji || undefined } : a,
        ),
      }
    })
    saveProfiles(profiles.value)
  }

  /** : 设某 account 的自定义颜色 ('' 清除). 需为 CSS 有效 color (如 #aabbcc). */
  function setAccountColor(profileId: string, accountIndex: number, color: string): void {
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      return {
        ...p,
        accounts: p.accounts.map(a =>
          a.index === accountIndex ? { ...a, color: color || undefined } : a,
        ),
      }
    })
    saveProfiles(profiles.value)
  }

  // ============================================================
  // per-chain 自定义身份 (alias / emoji / color override)
  // ============================================================

  /**
   * 设/清某 sub-account 在某链上的 override.
   * partial 任一字段为 '' 视为清除该字段.
   * 三个字段都清后 perChainOverrides[chainId] entry 被删, 整个 obj 空则字段被 unset.
   */
  function setAccountChainOverride(
    profileId: string,
    accountIndex: number,
    chainId: string,
    partial: { name?: string; emoji?: string; color?: string },
  ): void {
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      return {
        ...p,
        accounts: p.accounts.map(a => {
          if (a.index !== accountIndex) return a
          const cur = { ...(a.perChainOverrides || {}) }
          const prev = { ...(cur[chainId] || {}) }
          if (partial.name !== undefined) {
            if (partial.name) prev.name = partial.name
            else delete prev.name
          }
          if (partial.emoji !== undefined) {
            if (partial.emoji) prev.emoji = partial.emoji
            else delete prev.emoji
          }
          if (partial.color !== undefined) {
            if (partial.color) prev.color = partial.color
            else delete prev.color
          }
          if (Object.keys(prev).length === 0) delete cur[chainId]
          else cur[chainId] = prev
          return {
            ...a,
            perChainOverrides: Object.keys(cur).length > 0 ? cur : undefined,
          }
        }),
      }
    })
    saveProfiles(profiles.value)
  }

  /** 拿 sub-account 在指定链上展示用的 name (override 优先, fallback 全局 name). */
  function getAccountChainName(profileId: string, accountIndex: number, chainId: string): string {
    const p = profiles.value.find(pp => pp.id === profileId)
    if (!p) return ''
    const a = p.accounts.find(ac => ac.index === accountIndex)
    if (!a) return ''
    return a.perChainOverrides?.[chainId]?.name || a.name
  }
  function getAccountChainEmoji(profileId: string, accountIndex: number, chainId: string): string | undefined {
    const p = profiles.value.find(pp => pp.id === profileId)
    if (!p) return undefined
    const a = p.accounts.find(ac => ac.index === accountIndex)
    if (!a) return undefined
    return a.perChainOverrides?.[chainId]?.emoji || a.emoji
  }
  function getAccountChainColor(profileId: string, accountIndex: number, chainId: string): string | undefined {
    const p = profiles.value.find(pp => pp.id === profileId)
    if (!p) return undefined
    const a = p.accounts.find(ac => ac.index === accountIndex)
    if (!a) return undefined
    return a.perChainOverrides?.[chainId]?.color || a.color
  }

  // ============================================================
  // .3 / 4.4: per-wallet 链偏好 (隐藏某链 + 默认链)
  // ============================================================

  /** .3: 切某链在该 wallet 上的隐藏状态. */
  function toggleHiddenChain(profileId: string, chainId: string): void {
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      const list = p.hiddenChains || []
      const has = list.includes(chainId)
      const newList = has ? list.filter(c => c !== chainId) : [...list, chainId]
      return { ...p, hiddenChains: newList.length > 0 ? newList : undefined }
    })
    saveProfiles(profiles.value)
  }

  /** .3: 判该 wallet 是否隐藏了某链 (UI 快查). */
  function isChainHidden(profileId: string, chainId: string): boolean {
    const p = profiles.value.find(pp => pp.id === profileId)
    return !!p?.hiddenChains?.includes(chainId)
  }

  /**
   * : 判某 wallet 是否支持某链 (kind ↔ 链兼容性).
   *
   *   - hd (mnemonic): 所有链都支持 (运行时按需派生).
   *   - imported (私钥): 仅检查 profile.addresses 里有该链的地址.
   *     例: BTC secp256k1 私钥 → 兼容 BTC/EVM/TRON 但 SOL/TON 不兼容 (ed25519).
   *     该兼容性在 createWallet 时已决定, 这里只通过 addresses 实现.
   *   - watch: 仅检查 profile.addresses 里有该链的地址 (用户输入的观察地址).
   *
   * UI 用法 (NetworksPage / ChainSwitchSheet 等): 把不支持的链显示为 disabled / 灰.
   */
  function isChainSupported(profileId: string, chainId: string): boolean {
    const p = profiles.value.find(pp => pp.id === profileId)
    if (!p) return false
    if (p.kind === 'hd') return true  // HD 全兼容
    // imported / watch: 看 profile.addresses 是否有此链地址
    return chainHasAddressInProfile(p.addresses, chainId)
  }

  /**
   *  helper: 判 ProfileAddresses 是否包含该 chainId 对应的地址字段.
   * 仅用于 imported / watch profile (hd profile 总是 true).
   */
  function chainHasAddressInProfile(addrs: WalletProfile['addresses'], chainId: string): boolean {
    if (chainId === 'bitcoin' || chainId === 'dex-l2') return !!addrs.btc
    // EVM 系列: ethereum + 主流 L1/L2
    const EVM_IDS = ['ethereum', 'polygon', 'bsc', 'arbitrum', 'optimism', 'avalanche', 'base', 'fantom', 'cronos', 'klaytn', 'celo', 'gnosis', 'manta', 'linea', 'scroll']
    if (EVM_IDS.includes(chainId)) return !!addrs.eth
    if (chainId === 'solana') return !!addrs.sol
    if (chainId === 'tron') return !!addrs.tron
    if (chainId === 'ton') return !!addrs.ton
    if (chainId === 'cosmos') return !!addrs.cosmos
    if (chainId === 'dogecoin') return !!addrs.doge
    if (chainId === 'litecoin') return !!addrs.ltc
    // 未知链默认兼容 (避免 false-negative 阻断 UI)
    return true
  }

  /** .4: 设该 wallet 默认链 (null 为清除). */
  function setDefaultChainId(profileId: string, chainId: string | null): void {
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      return { ...p, defaultChainId: chainId || undefined }
    })
    saveProfiles(profiles.value)
  }

  /**
   * : 记某 sub-account 上次用的链 (per-account defaultChainId).
   * 作为反向记忆: 切到该 sub-account 时 UI 恢复该链.
   * 传 null 清除该 account 的记忆.
   */
  function setAccountChain(profileId: string, accountIndex: number, chainId: string | null): void {
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      const next = { ...(p.perAccountChain || {}) }
      if (chainId) next[accountIndex] = chainId
      else delete next[accountIndex]
      return { ...p, perAccountChain: Object.keys(next).length > 0 ? next : undefined }
    })
    saveProfiles(profiles.value)
  }

  /**
   * : 查 sub-account 应用的链.
   * 顺序: perAccountChain[idx] > profile.defaultChainId > null (交 caller 默认)
   */
  function getAccountChain(profileId: string, accountIndex: number): string | null {
    const p = profiles.value.find(pp => pp.id === profileId)
    if (!p) return null
    return p.perAccountChain?.[accountIndex] || p.defaultChainId || null
  }

  // ============================================================
  //  / 12: 钱包元数据 (pinned, notes)
  // ============================================================

  /**
   * : 按顺序重设 profiles 的 sortOrder.
   * orderedIds[i] 会被给予 sortOrder = i. 不在数组里的 profile 保留原 sortOrder (或 undefined).
   * UI 按 sortOrder 插入 (越小越前, undefined 排在有值后).
   */
  /**
   * : 设某 wallet 的 tag 列表. 传 [] 清空.
   * 各 tag trim/limit 后去重. 超 8 个 tag 被截断.
   */
  function setTags(profileId: string, tags: string[]): void {
    const cleaned = Array.from(new Set(
      tags
        .map(t => t.trim())
        .filter(t => t.length > 0 && t.length <= 16)
    )).slice(0, 8)
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      return { ...p, tags: cleaned.length > 0 ? cleaned : undefined }
    })
    saveProfiles(profiles.value)
  }

  // ============================================================
  // Wallet Group / Folder CRUD + assignment
  // ============================================================

  /** 创建新 group; 返回 group 对象. */
  function createGroup(name: string, opts?: { emoji?: string; color?: string }): WalletGroup {
    const trimmed = name.trim().slice(0, 24)
    if (!trimmed) throw new Error('group name 不能为空')
    const sortOrder = groups.value.length
    const g: WalletGroup = {
      id: uuidV4(),
      name: trimmed,
      emoji: opts?.emoji,
      color: opts?.color,
      walletIds: [],
      sortOrder,
      createdAt: Date.now(),
    }
    groups.value = [...groups.value, g]
    saveGroups(groups.value)
    return g
  }

  function renameGroup(groupId: string, name: string): void {
    const trimmed = name.trim().slice(0, 24)
    if (!trimmed) return
    groups.value = groups.value.map(g => g.id === groupId ? { ...g, name: trimmed } : g)
    saveGroups(groups.value)
  }

  function setGroupMeta(groupId: string, partial: Partial<Pick<WalletGroup, 'emoji' | 'color'>>): void {
    groups.value = groups.value.map(g => g.id === groupId ? { ...g, ...partial } : g)
    saveGroups(groups.value)
  }

  /** 删 group (不删 wallet). 该 group 下的 wallet 自动归 'all' (无 group). */
  function deleteGroup(groupId: string): void {
    groups.value = groups.value.filter(g => g.id !== groupId)
    saveGroups(groups.value)
    if (activeGroupId.value === groupId) activeGroupId.value = null
  }

  /** 把 wallet 加到 group (从原 group 自动移除, 一个 wallet 最多 1 个 group). */
  function moveWalletToGroup(walletId: string, groupId: string | null): void {
    // 先从所有 group 移除
    groups.value = groups.value.map(g => ({
      ...g,
      walletIds: g.walletIds.filter(id => id !== walletId),
    }))
    // 加到目标 group (null = 不分组)
    if (groupId) {
      groups.value = groups.value.map(g => {
        if (g.id !== groupId) return g
        if (g.walletIds.includes(walletId)) return g
        return { ...g, walletIds: [...g.walletIds, walletId] }
      })
    }
    saveGroups(groups.value)
  }

  /** 查 wallet 当前所属 group (null = 未分组). */
  function getWalletGroupId(walletId: string): string | null {
    for (const g of groups.value) {
      if (g.walletIds.includes(walletId)) return g.id
    }
    return null
  }

  /** 切活动 group (null = all). UI 用. */
  function setActiveGroupId(groupId: string | null): void {
    activeGroupId.value = groupId
  }

  /** 当前 group 下的 wallet IDs. activeGroupId=null → 返回所有 profile.id. */
  const visibleProfileIds = computed<string[]>(() => {
    if (!activeGroupId.value) return profiles.value.map(p => p.id)
    const g = groups.value.find(gr => gr.id === activeGroupId.value)
    if (!g) return profiles.value.map(p => p.id)
    return g.walletIds
  })

  /**
   * : 批量备份 — 导出所有 wallet 的加密 blob + profile metadata 到 JSON.
   * 用户应保管该文件 (例: 1Password / Drive). 文件已用各 wallet 原密码加密.
   */
  async function exportAllProfilesBackup(): Promise<{
    version: number
    exportedAt: number
    profiles: WalletProfile[]
    encrypted: any  // walletService.exportAllEncryptedBlobs 的结构
  }> {
    const { exportAllEncryptedBlobs } = await import('@/wallet/local/walletService')
    return {
      version: 1,
      exportedAt: Date.now(),
      profiles: profiles.value,
      encrypted: exportAllEncryptedBlobs(),
    }
  }

  /**
   * : 从批量备份 JSON 恢复 wallet 列表 + profiles metadata.
   * 默认 merge=true, 已存在 id 跳过 (用户保留本地新版).
   */
  async function importAllProfilesBackup(payload: any, merge: boolean = true): Promise<{ ok: boolean; imported: number; skipped: number; error?: string }> {
    if (!payload || typeof payload !== 'object') return { ok: false, imported: 0, skipped: 0, error: 'invalid_payload' }
    if (payload.version !== 1) return { ok: false, imported: 0, skipped: 0, error: 'unsupported_version' }
    const { importEncryptedBlobs } = await import('@/wallet/local/walletService')
    const result = importEncryptedBlobs(payload.encrypted, merge)
    if (!result.ok) return result
    // 同步 profiles metadata (按 id merge)
    if (Array.isArray(payload.profiles)) {
      const existingIds = new Set(profiles.value.map(p => p.id))
      const newProfiles = payload.profiles.filter((p: any) => p?.id && (!merge || !existingIds.has(p.id)))
      profiles.value = [...profiles.value, ...newProfiles]
      saveProfiles(profiles.value)
    }
    return result
  }

  function reorderProfiles(orderedIds: string[]): void {
    const idToOrder = new Map<string, number>()
    orderedIds.forEach((id, i) => idToOrder.set(id, i))
    const byId = new Map(profiles.value.map(p => [p.id, p]))
    const ordered = orderedIds
      .map(id => byId.get(id))
      .filter((p): p is WalletProfile => !!p)
      .map(p => ({ ...p, sortOrder: idToOrder.get(p.id)! }))
    const orderedSet = new Set(orderedIds)
    const rest = profiles.value.filter(p => !orderedSet.has(p.id))
    profiles.value = [...ordered, ...rest]
    saveProfiles(profiles.value)
  }

  function reorderAccounts(profileId: string, orderedIndexes: number[]): void {
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      const byIndex = new Map(p.accounts.map(a => [a.index, a]))
      const ordered = orderedIndexes
        .map(idx => byIndex.get(idx))
        .filter((a): a is AccountEntry => !!a)
      const orderedSet = new Set(orderedIndexes)
      const rest = p.accounts.filter(a => !orderedSet.has(a.index))
      return { ...p, accounts: [...ordered, ...rest] }
    })
    saveProfiles(profiles.value)
  }

  /** : 切置顶 (收藏). UI 列表排序: pinned 在前. */
  function togglePinned(profileId: string): void {
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      return { ...p, pinned: !p.pinned || undefined }
    })
    saveProfiles(profiles.value)
  }

  /** : per-wallet 钉住 token. UI 资产列表会把 pinned token 排在前. */
  function togglePinnedToken(profileId: string, symbol: string): void {
    if (!symbol) return
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      const list = p.pinnedTokens || []
      const has = list.includes(symbol)
      const newList = has ? list.filter(s => s !== symbol) : [...list, symbol]
      return { ...p, pinnedTokens: newList.length > 0 ? newList : undefined }
    })
    saveProfiles(profiles.value)
  }

  /** : 判某 token 是否被钉住. */
  function isTokenPinned(profileId: string, symbol: string): boolean {
    const p = profiles.value.find(pp => pp.id === profileId)
    return !!p?.pinnedTokens?.includes(symbol)
  }

  /**
   *  (): 隐藏 token (从 wallet token 列表过滤掉).
   * symbol 大小写无关 (内部统一 upper).
   */
  function toggleHiddenToken(profileId: string, symbol: string): void {
    if (!symbol) return
    const sym = symbol.toUpperCase()
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      const list = p.hiddenTokens || []
      const has = list.includes(sym)
      const newList = has ? list.filter(s => s !== sym) : [...list, sym]
      return { ...p, hiddenTokens: newList.length > 0 ? newList : undefined }
    })
    saveProfiles(profiles.value)
  }
  function isTokenHidden(profileId: string, symbol: string): boolean {
    if (!symbol) return false
    const sym = symbol.toUpperCase()
    const p = profiles.value.find(pp => pp.id === profileId)
    return !!p?.hiddenTokens?.includes(sym)
  }
  /** 取消所有隐藏 (UI "全部显示" 入口) */
  function clearHiddenTokens(profileId: string): void {
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      return { ...p, hiddenTokens: undefined }
    })
    saveProfiles(profiles.value)
  }

  /** : 设钱包备注 (空字符串清除). */
  function setNotes(profileId: string, notes: string): void {
    const trimmed = notes.trim()
    profiles.value = profiles.value.map(p => {
      if (p.id !== profileId) return p
      return { ...p, notes: trimmed || undefined }
    })
    saveProfiles(profiles.value)
  }

  /**
   * 并行 refresh 所有 profile × 所有 sub-account 的 BTC 余额 (mempool API, 不需私钥).
   *
   * : 改造为 by-account 维度.
   *   - 旧: 每 profile 1 个 BTC 地址 → 1 个 task
   *   - 新: 遍历 profile.accounts[], 每 account.addresses.btc → 1 个 task
   *   - 限流 12 并发 (mempool 公开 API 容忍 ~10 RPS)
   *   - balanceCacheBtcByAccount[profileId][accountIndex] = sats
   *   - balanceCacheBtc[profileId] = activeAccount 的 sats (镜像, 兼容老 API)
   *   - 失败的 task 保留旧 cache, 不污染
   */
  async function refreshAllBalancesBtc(): Promise<void> {
    if (refreshing) return
    refreshing = true
    try {
      type Task = { profileId: string; accountIndex: number; address: string }
      const tasks: Task[] = []
      for (const p of profiles.value) {
        if (p.kind === 'watch') continue
        for (const a of p.accounts) {
          if (a.hidden) continue
          if (!a.addresses.btc) continue
          tasks.push({ profileId: p.id, accountIndex: a.index, address: a.addresses.btc })
        }
      }
      // 并发拉 (限流 12)
      const MAX = 12
      const nextByAccount: Record<string, Record<number, number>> = {}
      for (const k of Object.keys(balanceCacheBtcByAccount.value)) {
        nextByAccount[k] = { ...balanceCacheBtcByAccount.value[k] }
      }
      let cursor = 0
      async function worker() {
        while (cursor < tasks.length) {
          const i = cursor++
          const t = tasks[i]
          try {
            const sats = await getBalanceSats(t.address)
            if (!nextByAccount[t.profileId]) nextByAccount[t.profileId] = {}
            nextByAccount[t.profileId][t.accountIndex] = sats
          } catch {
            // 静默, 保留旧值
          }
        }
      }
      await Promise.all(
        Array.from({ length: Math.min(MAX, tasks.length) }, () => worker()),
      )
      balanceCacheBtcByAccount.value = nextByAccount

      // 镜像 active account 的 sats 到 balanceCacheBtc (兼容老调用方)
      const nextActive: Record<string, number> = { ...balanceCacheBtc.value }
      for (const p of profiles.value) {
        const sats = nextByAccount[p.id]?.[p.activeAccountIndex]
        if (typeof sats === 'number') nextActive[p.id] = sats
      }
      balanceCacheBtc.value = nextActive
    } catch (e) {
      console.warn('[walletProfile] refreshAllBalancesBtc failed', e)
    } finally {
      refreshing = false
    }
  }

  /**
   * P3: 并行 refresh 所有 profile 的多链 native 余额.
   *
   * 各链按 profile.addresses 拉 native (无私钥, 公开 RPC). 单 chain × 单 profile 失败
   * 静默, 保留旧 cache 值. 限流 8 并发, 避免被 RPC 限速.
   *
   * 设计: BTC/EVM 各链/SOL/TRON/TON/Cosmos/UTXO 都拉. EVM 7 条链共用 eth address,
   * 故 5 个 profile × 14 链 ≈ 70 个调用, 8 并发 ~3-5 秒完成.
   */
  async function refreshAllBalancesMultiChain(): Promise<void> {
    if (refreshingMultiChain) return
    refreshingMultiChain = true
    try {
      const list = profiles.value.filter(p => p.kind !== 'watch')
      type Task = { profileId: string; accountIndex: number; chainId: string; load: () => Promise<number> }
      const tasks: Task[] = []
      // : 每 profile × 每 sub-account × 每链各一 task.
      // EVM 各链共用 eth address. 隐藏 account 不刷.
      for (const p of list) {
        const visibleAccounts = p.accounts.filter(a => !a.hidden)
        for (const acct of visibleAccounts) {
          const a = acct.addresses
          const accIdx = acct.index
          if (a.btc) {
            tasks.push({
              profileId: p.id, accountIndex: accIdx, chainId: 'bitcoin',
              load: async () => (await getBalanceSats(a.btc!)) / 1e8,
            })
          }
          if (a.eth) {
            const evmSvc = await import('@/wallet/evm/evmService')
            for (const cid of ['ethereum', 'bsc', 'polygon', 'arbitrum', 'optimism', 'base', 'avalanche']) {
              tasks.push({
                profileId: p.id, accountIndex: accIdx, chainId: cid,
                load: async () => parseFloat(await evmSvc.getBalance(cid, a.eth!)) || 0,
              })
            }
          }
          if (a.sol) {
            tasks.push({
              profileId: p.id, accountIndex: accIdx, chainId: 'solana',
              load: async () => parseFloat(
                await (await import('@/wallet/sol/solService')).getBalanceSOL(a.sol!),
              ) || 0,
            })
          }
          if (a.tron) {
            tasks.push({
              profileId: p.id, accountIndex: accIdx, chainId: 'tron',
              load: async () => parseFloat(
                await (await import('@/wallet/tron/tronService')).getBalanceTRX(a.tron!),
              ) || 0,
            })
          }
          if (a.ton) {
            tasks.push({
              profileId: p.id, accountIndex: accIdx, chainId: 'ton',
              load: async () => parseFloat(
                await (await import('@/wallet/ton/tonService')).getBalanceTON(a.ton!),
              ) || 0,
            })
          }
          if (a.cosmos) {
            tasks.push({
              profileId: p.id, accountIndex: accIdx, chainId: 'cosmos',
              load: async () => parseFloat(
                await (await import('@/wallet/cosmos/cosmosService')).getBalanceATOM(a.cosmos!),
              ) || 0,
            })
          }
          if (a.doge) {
            tasks.push({
              profileId: p.id, accountIndex: accIdx, chainId: 'dogecoin',
              load: async () => parseFloat(
                await (await import('@/wallet/utxo/utxoService')).getBalance('dogecoin', a.doge!),
              ) || 0,
            })
          }
          if (a.ltc) {
            tasks.push({
              profileId: p.id, accountIndex: accIdx, chainId: 'litecoin',
              load: async () => parseFloat(
                await (await import('@/wallet/utxo/utxoService')).getBalance('litecoin', a.ltc!),
              ) || 0,
            })
          }
        }
      }

      // worker 池 8 并发. 复制旧 cache 作 base, 失败 chain 保留旧值.
      const next: Record<string, Record<number, Record<string, number>>> = {}
      for (const k of Object.keys(balanceCacheMultiChain.value)) {
        const accMap: Record<number, Record<string, number>> = {}
        for (const accStr of Object.keys(balanceCacheMultiChain.value[k])) {
          const acc = Number(accStr)
          accMap[acc] = { ...balanceCacheMultiChain.value[k][acc] }
        }
        next[k] = accMap
      }
      const MAX_CONCURRENCY = 8
      let cursor = 0
      async function worker() {
        while (cursor < tasks.length) {
          const i = cursor++
          const t = tasks[i]
          try {
            const balance = await t.load()
            if (!next[t.profileId]) next[t.profileId] = {}
            if (!next[t.profileId][t.accountIndex]) next[t.profileId][t.accountIndex] = {}
            next[t.profileId][t.accountIndex][t.chainId] = balance
          } catch {
            // 静默, 保留旧 cache
          }
        }
      }
      await Promise.all(
        Array.from({ length: Math.min(MAX_CONCURRENCY, tasks.length) }, () => worker()),
      )
      balanceCacheMultiChain.value = next
    } catch (e) {
      console.warn('[walletProfile] refreshAllBalancesMultiChain failed', e)
    } finally {
      refreshingMultiChain = false
    }
  }

  /**
   * : per-account-per-chain 法币聚合 (CNY).
   *   - BTC: 用 balanceCacheBtcByAccount[profileId][accountIndex] (真值)
   *   - 其他链: 读 balanceCacheMultiChain[profileId][accountIndex] (per-account)
   *   - fallback: 该 sub-account cache 方 → active account cache (启动 warmup)
   */
  function getAccountFiat(profileId: string, accountIndex: number): number {
    const priceStore = usePriceStore()
    let total = 0
    // BTC by-account
    const sats = balanceCacheBtcByAccount.value[profileId]?.[accountIndex] ?? 0
    const pBtc = priceStore.bySymbol('BTC')
    if (sats > 0 && pBtc) {
      total += (sats / 1e8) * pBtc.cny
    }

    // FT: BRC-20 持仓 (per-account cache) × floor (sats/unit) × BTC.cny
    // 缺 floor 的 ticker 跳过 — 避免假 0 估值进总数 (用户看到偏低比错的好).
    if (pBtc) {
      const brc20Cache = balanceCacheBrc20ByAccount.value[profileId]?.[accountIndex]
      if (brc20Cache) {
        // 动态 import 避免循环依赖 (floor store 在 FT 才引入)
        try {
          const floorStore = useInscriptionFloorStore()
          for (const [ticker, amount] of Object.entries(brc20Cache)) {
            if (amount <= 0) continue
            const sats = floorStore.getFloor(ticker)
            if (sats <= 0) continue
            total += (amount * sats / 1e8) * pBtc.cny
          }
        } catch { /* floor store 未 mount 时静默 */ }
      }
    }

    // : 其他链 — 读 sub-account cache
    const profileCache = balanceCacheMultiChain.value[profileId]
    let chainCache = profileCache?.[accountIndex]
    // fallback: 本 sub-account 还未警增 refresh → 用 active account cache (UI 启动 warmup)
    if (!chainCache) {
      const profile = profiles.value.find(p => p.id === profileId)
      if (profile && profile.activeAccountIndex !== accountIndex) {
        chainCache = profileCache?.[profile.activeAccountIndex]
      }
    }
    if (chainCache) {
      for (const [chainId, amount] of Object.entries(chainCache)) {
        if (chainId === 'bitcoin' || chainId === 'dex-l2') continue  // 已含
        const chain = CHAIN_MAP[chainId]
        if (!chain) continue
        const p = priceStore.bySymbol(chain.symbol)
        if (p) total += amount * p.cny
      }
    }
    return total
  }

  /**
   * : profile 总资产 = 所有可见 sub-accounts 的法币累加.
   * 不在用 profile-level cache (已升级 per-account schema).
   */
  function getProfileFiat(profileId: string): number {
    const profile = profiles.value.find(p => p.id === profileId)
    if (!profile) return 0
    let total = 0
    for (const acct of profile.accounts) {
      if (acct.hidden) continue
      total += getAccountFiat(profileId, acct.index)
    }
    return total
  }

  /** P3: 当前活动 profile 的多链法币聚合 (CNY). UI 顶部 "总资产" 用. */
  const activeWalletTotalFiat = computed<number>(() => {
    if (!activeProfileId.value) return 0
    return getProfileFiat(activeProfileId.value)
  })

  /** P3: 所有 profile 多链法币累加 (CNY). 多钱包总览用. */
  const allWalletsTotalFiat = computed<number>(() => {
    let total = 0
    for (const p of profiles.value) {
      total += getProfileFiat(p.id)
    }
    return total
  })

  /**
   * 演示-1: 当前活动 sub-account 的多链 CNY 聚合 (单 sub 视图).
   * profileStore.activeProfile?.activeAccountIndex 为入参. 用于 home 顶部
   * "Account 模式" 显示当前选中 sub 的资产 (排除其他 sub).
   */
  const activeAccountTotalFiat = computed<number>(() => {
    if (!activeProfileId.value) return 0
    const profile = profiles.value.find(p => p.id === activeProfileId.value)
    if (!profile) return 0
    return getAccountFiat(profile.id, profile.activeAccountIndex)
  })

  /**
   * 演示-2: 单 sub-account 24h P&L (CNY 价值变化 + 加权百分比).
   *
   * 算法 (与 BtcWalletPage.pnl24h 对齐):
   *   prev_i = cur_i / (1 + change_i / 100)   每币种独立实现前 24h 价值
   *   pnl    = Σ (cur_i - prev_i)
   *   pct    = pnl / Σ prev_i × 100           按持仓加权
   *
   * 缺 24h 数据 (例 DOGE/LTC/部分 EVM): change=0, 当 0% 变化, 不影响其他币精度.
   * 已知限制: 仅按链 native 算 (含 BTC), 不含 ERC20/SPL/TRC20/Jetton —
   * 这些 token 的 24h cache 暂未维护 (与 BtcWalletPage.pnl24h 当前精度一致).
   */
  function getAccountPnl24h(profileId: string, accountIndex: number): { value: number; pct: number } {
    const priceStore = usePriceStore()
    let pnl = 0
    let prevTotal = 0

    // BTC: 用 by-account cache
    const sats = balanceCacheBtcByAccount.value[profileId]?.[accountIndex] ?? 0
    if (sats > 0) {
      const p = priceStore.bySymbol('BTC')
      if (p) {
        const cur = (sats / 1e8) * p.cny
        const change = p.change24h ?? 0
        const prev = change ? cur / (1 + change / 100) : cur
        pnl += cur - prev
        prevTotal += prev
      }
    }

    // 其他链: 用 multi-chain cache
    const profileCache = balanceCacheMultiChain.value[profileId]
    let chainCache = profileCache?.[accountIndex]
    if (!chainCache) {
      const profile = profiles.value.find(p => p.id === profileId)
      if (profile && profile.activeAccountIndex !== accountIndex) {
        chainCache = profileCache?.[profile.activeAccountIndex]
      }
    }
    if (chainCache) {
      for (const [chainId, amount] of Object.entries(chainCache)) {
        if (chainId === 'bitcoin' || chainId === 'dex-l2') continue
        const chain = CHAIN_MAP[chainId]
        if (!chain || amount <= 0) continue
        const p = priceStore.bySymbol(chain.symbol)
        if (!p) continue
        const cur = amount * p.cny
        const change = p.change24h ?? 0
        const prev = change ? cur / (1 + change / 100) : cur
        pnl += cur - prev
        prevTotal += prev
      }
    }

    if (prevTotal <= 0) return { value: 0, pct: 0 }
    return { value: pnl, pct: (pnl / prevTotal) * 100 }
  }

  /** 演示-2: profile 24h P&L = 所有可见 sub 累加 (再加权). */
  function getProfilePnl24h(profileId: string): { value: number; pct: number } {
    const profile = profiles.value.find(p => p.id === profileId)
    if (!profile) return { value: 0, pct: 0 }
    let pnl = 0
    let prevTotal = 0
    for (const acct of profile.accounts) {
      if (acct.hidden) continue
      const sub = getAccountPnl24h(profileId, acct.index)
      pnl += sub.value
      // 实现 sub 的 prev 累加 (sub.pct = 0 时 prev 由 sub.fiat 直接补偿)
      const subFiat = getAccountFiat(profileId, acct.index)
      const subPrev = sub.pct !== 0 ? sub.value / (sub.pct / 100) : subFiat
      prevTotal += subPrev > 0 ? subPrev : subFiat
    }
    if (prevTotal <= 0) return { value: 0, pct: 0 }
    return { value: pnl, pct: (pnl / prevTotal) * 100 }
  }

  /** 演示-2: 当前活动 sub-account 的 24h P&L. */
  const activeAccountPnl24h = computed<{ value: number; pct: number }>(() => {
    if (!activeProfileId.value) return { value: 0, pct: 0 }
    const profile = profiles.value.find(p => p.id === activeProfileId.value)
    if (!profile) return { value: 0, pct: 0 }
    return getAccountPnl24h(profile.id, profile.activeAccountIndex)
  })

  /** 演示-2: 当前活动 profile 的 24h P&L (多 sub 加权). */
  const activeWalletPnl24h = computed<{ value: number; pct: number }>(() => {
    if (!activeProfileId.value) return { value: 0, pct: 0 }
    return getProfilePnl24h(activeProfileId.value)
  })

  /** 演示-2: 所有 profile 24h P&L (多钱包加权). */
  const allWalletsPnl24h = computed<{ value: number; pct: number }>(() => {
    let pnl = 0
    let prevTotal = 0
    for (const p of profiles.value) {
      const pp = getProfilePnl24h(p.id)
      pnl += pp.value
      const pFiat = getProfileFiat(p.id)
      const pPrev = pp.pct !== 0 ? pp.value / (pp.pct / 100) : pFiat
      prevTotal += pPrev > 0 ? pPrev : pFiat
    }
    if (prevTotal <= 0) return { value: 0, pct: 0 }
    return { value: pnl, pct: (pnl / prevTotal) * 100 }
  })

  /**
   * P2 通用风格 portfolio: 给定 scope 返回按法币降序 top-N native 资产.
   *
   * 三档 scope:
   *   - 'account'    当前 profile.activeAccountIndex
   *   - 'wallet'     当前 profile 的所有可见 sub-accounts
   *   - 'allWallets' 所有 profile 的所有可见 sub-accounts (多 seed 累加)
   *
   * 聚合粒度: 按 (symbol+chainId) 维度聚合 — 同币不同链分开 (主流一致).
   *   例: BTC@bitcoin 和 BTC@dex-l2 是两行 (虽然都叫 BTC).
   *
   * 数据源: balanceCacheBtcByAccount (BTC), balanceCacheMultiChain (其他链 native).
   * Token (BRC-20/ERC-20/SPL/TRC-20/Jetton) 不含 — 这些 token 持仓 cache
   * 在 BtcWalletPage 内部 (erc20Balances/splBalances/...), 跨页 share 需另起一坑,
   * P2.6 暂只 native 已经达到 OKX 主页 portfolio 一级 80% 信息密度.
   *
   * 返回每行字段:
   *   - symbol     'BTC' / 'ETH' / ...
   *   - chainId    'bitcoin' / 'ethereum' / ...
   *   - chainName  'Bitcoin' / 'Ethereum'
   *   - chainColor 链主题色 (UI 头像渐变背景)
   *   - balance    人类可读单位 (BTC, ETH, ...)
   *   - fiatCny    持仓总法币 (CNY 计价)
   *   - change24h  CoinGecko 24h 涨跌% (priceStore)
   *   - priceCny   单价 (CNY)
   */
  interface TopHolding {
    symbol: string
    chainId: string
    chainName: string
    chainColor: string
    balance: number
    fiatCny: number
    change24h: number
    priceCny: number
  }

  function getTopHoldings(
    scope: 'account' | 'wallet' | 'allWallets',
    n = 5,
  ): TopHolding[] {
    const priceStore = usePriceStore()

    // 1. 决定要遍历哪些 (profileId, accountIndex)
    const targets: Array<{ profileId: string; accountIndex: number }> = []
    if (scope === 'allWallets') {
      for (const p of profiles.value) {
        for (const acct of p.accounts) {
          if (!acct.hidden) targets.push({ profileId: p.id, accountIndex: acct.index })
        }
      }
    } else if (scope === 'account' && activeProfileId.value) {
      const profile = profiles.value.find(p => p.id === activeProfileId.value)
      if (profile) targets.push({ profileId: profile.id, accountIndex: profile.activeAccountIndex })
    } else if (scope === 'wallet' && activeProfileId.value) {
      const profile = profiles.value.find(p => p.id === activeProfileId.value)
      if (profile) {
        for (const acct of profile.accounts) {
          if (!acct.hidden) targets.push({ profileId: profile.id, accountIndex: acct.index })
        }
      }
    }
    if (targets.length === 0) return []

    // 2. 按 (symbol+chainId) 聚合余额
    const agg: Record<string, { balance: number; symbol: string; chainId: string; chainName: string; chainColor: string }> = {}

    function add(symbol: string, chainId: string, chainName: string, chainColor: string, amount: number) {
      if (amount <= 0) return
      const k = symbol + '|' + chainId
      if (!agg[k]) agg[k] = { balance: 0, symbol, chainId, chainName, chainColor }
      agg[k].balance += amount
    }

    for (const { profileId, accountIndex } of targets) {
      // BTC L1
      const sats = balanceCacheBtcByAccount.value[profileId]?.[accountIndex] ?? 0
      add('BTC', 'bitcoin', 'Bitcoin', '#f7931a', sats / 1e8)

      // FT: BRC-20 持仓也加进 Top Holdings (chainId='bitcoin', symbol=ticker).
      // amount 单位是 ticker unit (非 sats), 价格通过 floor sats × BTC.cny 算法在
      // 下面 toRows 阶段单独走, 这里只塞原始 amount, fiatCny 在 row 阶段算.
      // 注: agg key 是 'TICKER|bitcoin', 与 BTC|bitcoin 不冲突.
      const brc20Cache = balanceCacheBrc20ByAccount.value[profileId]?.[accountIndex]
      if (brc20Cache) {
        for (const [ticker, amount] of Object.entries(brc20Cache)) {
          if (amount <= 0) continue
          add(ticker.toUpperCase(), 'bitcoin', 'Bitcoin', '#f7931a', amount)
        }
      }

      // 其他链 native (含 ETH/BNB/SOL/MATIC/TRX/ARB/OP/TON/ATOM/DOGE/LTC...)
      const profileCache = balanceCacheMultiChain.value[profileId]
      let chainCache = profileCache?.[accountIndex]
      // sub-account cache 缺 → fallback active (启动 warmup)
      if (!chainCache) {
        const profile = profiles.value.find(p => p.id === profileId)
        if (profile && profile.activeAccountIndex !== accountIndex) {
          chainCache = profileCache?.[profile.activeAccountIndex]
        }
      }
      if (chainCache) {
        for (const [chainId, amount] of Object.entries(chainCache)) {
          if (chainId === 'bitcoin' || chainId === 'dex-l2') continue  // BTC 已加, dex-l2 暂不分开 native
          const chain = CHAIN_MAP[chainId]
          if (!chain) continue
          add(chain.symbol, chainId, chain.name, chain.color || '#666', amount)
        }
      }
    }

    // 3. 转换成带 fiat 的行, 按 fiatCny 降序, 取前 N
    //    - native (BTC/ETH/...): priceStore.bySymbol(symbol)
    //    - BRC-20 (chainId='bitcoin' 且 symbol≠'BTC'): floorStore.getFloor(ticker) sats × BTC.cny / 1e8
    const rows: TopHolding[] = []
    const pBtcForBrc20 = priceStore.bySymbol('BTC')
    let floorStoreLazy: ReturnType<typeof useInscriptionFloorStore> | null = null
    function getFloorStore() {
      if (!floorStoreLazy) {
        try { floorStoreLazy = useInscriptionFloorStore() } catch { /* idle */ }
      }
      return floorStoreLazy
    }

    for (const v of Object.values(agg)) {
      const isBrc20 = v.chainId === 'bitcoin' && v.symbol !== 'BTC'
      let priceCny = 0
      let change24h = 0

      if (isBrc20) {
        const fs = getFloorStore()
        if (!fs || !pBtcForBrc20) continue
        const sats = fs.getFloor(v.symbol)
        if (sats <= 0) continue   // 无 floor 报价 → 跳过 (避免假 0)
        priceCny = (sats / 1e8) * pBtcForBrc20.cny
        const c = fs.getChange24h(v.symbol)
        change24h = c !== null ? c * 100 : 0  // floorStore 返 -1~1, 转成百分比
      } else {
        const p = priceStore.bySymbol(v.symbol)
        if (!p) continue
        priceCny = p.cny
        change24h = p.change24h ?? 0
      }

      const fiatCny = v.balance * priceCny
      if (fiatCny <= 0) continue
      rows.push({
        symbol: v.symbol,
        chainId: v.chainId,
        chainName: v.chainName,
        chainColor: v.chainColor,
        balance: v.balance,
        fiatCny,
        change24h,
        priceCny,
      })
    }
    rows.sort((a, b) => b.fiatCny - a.fiatCny)
    return rows.slice(0, Math.max(1, n))
  }

  /**
   * FT: BtcWalletPage 拉到 backendBalances 后调这个写到 store,
   * walletProfileStore.getAccountFiat 和 getTopHoldings 自动接入估值.
   *
   * @param balances Array of { asset: ticker, amount: string } (即 BackendBalance)
   *                 — 只取 asset !== 'BTC' 的 BRC-20 项, 数值 parseFloat
   */
  function setBrc20BalancesForAccount(
    profileId: string,
    accountIndex: number,
    balances: Array<{ asset: string; amount: string | number }>,
  ): void {
    const next: Record<string, number> = {}
    for (const b of balances) {
      if (!b || !b.asset) continue
      const sym = b.asset.toUpperCase()
      if (sym === 'BTC') continue
      const amt = typeof b.amount === 'number' ? b.amount : parseFloat(b.amount) || 0
      if (amt <= 0) continue
      // 同 ticker 多笔合并
      next[sym] = (next[sym] ?? 0) + amt
    }
    const profileCache = balanceCacheBrc20ByAccount.value[profileId] ?? {}
    balanceCacheBrc20ByAccount.value = {
      ...balanceCacheBrc20ByAccount.value,
      [profileId]: { ...profileCache, [accountIndex]: next },
    }
  }

  /** 启 30s 后台 refresh (幂等; 重复调用不会启多个 timer). */
  function startBackgroundBalanceRefresh(intervalMs = 30_000): void {
    if (refreshTimer) return
    // 立刻拉一次 BTC + 多链, 然后周期 refresh
    void refreshAllBalancesBtc()
    void refreshAllBalancesMultiChain()
    refreshTimer = setInterval(() => {
      void refreshAllBalancesBtc()
      void refreshAllBalancesMultiChain()
    }, intervalMs)
    // : 启动 chainStore.activeChainId watcher — 切链时记到当前 sub-account
    void startPerAccountChainTracker()
  }

  /**
   * : chainStore.activeChainId 变化 → 写到 active profile 的
   * perAccountChain[activeAccountIndex]. 仅启动一次 (默认 idle).
   */
  let perAccountChainTrackerStarted = false
  async function startPerAccountChainTracker(): Promise<void> {
    if (perAccountChainTrackerStarted) return
    perAccountChainTrackerStarted = true
    try {
      const { useChainStore } = await import('@/stores/useChainStore')
      const chainStore = useChainStore()
      watch(
        () => chainStore.activeChainId,
        (newCid) => {
          if (!newCid || !activeProfileId.value) return
          const profile = profiles.value.find(p => p.id === activeProfileId.value)
          if (!profile) return
          const accIdx = profile.activeAccountIndex
          // 如果记与当前一致 — skip (避免重复写入 + 递归)
          if (profile.perAccountChain?.[accIdx] === newCid) return
          setAccountChain(profile.id, accIdx, newCid)
        },
        { flush: 'post' },
      )
    } catch { /* ignore */ }
  }

  function stopBackgroundBalanceRefresh(): void {
    if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null }
  }

  function migrateFromLegacyIfNeeded(legacy: {
    address: string
    network: 'livenet' | 'testnet'
    name?: string
  }): WalletProfile | null {
    if (profiles.value.length > 0) return null
    if (!legacy.address) return null
    const profile = addProfile({
      name: legacy.name ?? 'DEMO Wallet',
      kind: 'hd',
      network: legacy.network,
      addresses: { btc: legacy.address, dexL2: legacy.address },
    })
    console.info('[walletProfile] migrated legacy single-wallet → profile:', profile.id)
    return profile
  }

  return {
    profiles,
    activeProfileId,
    activeProfile,
    count,
    hasAny,
    balanceCacheBtc,  // P1.2 BTC 余额 cache (sats), key=profile.id (= active account 镜像)
    balanceCacheBtcByAccount,  // : per-account BTC 余额 cache, [profileId][accountIndex]=sats
    balanceCacheMultiChain,  // P3 多链 native 余额 cache (人类单位), [profileId][chainId]=amount
    activeWalletTotalFiat,   // P3 当前 profile 多链 CNY 聚合
    allWalletsTotalFiat,     // P3 所有 profile 多链 CNY 累加
    activeAccountTotalFiat,  // 演示-1 当前 sub-account 跨链 CNY 聚合
    activeAccountPnl24h,     // 演示-2 当前 sub-account 24h P&L
    activeWalletPnl24h,      // 演示-2 当前 profile 24h P&L (多 sub 加权)
    allWalletsPnl24h,        // 演示-2 所有 profile 24h P&L (多钱包加权)
    getAccountFiat,          // .3 单 sub-account CNY 法币聚合
    getAccountPnl24h,        // 演示-2 单 sub-account 24h P&L
    getProfilePnl24h,        // 演示-2 单 profile 24h P&L
    getTopHoldings,          // P2/通用风格 portfolio: top-N 持仓 (按 scope)
    setBrc20BalancesForAccount,  // FT: BtcWalletPage 同步 backendBalances 写入
    addProfile,
    removeProfile,
    renameProfile,
    setActiveProfileId,
    updateAddresses,
    migrateFromLegacyIfNeeded,
    refreshAllBalancesBtc,
    refreshAllBalancesMultiChain,  // P3
    getProfileFiat,                // P3 profile→CNY 法币聚合
    startBackgroundBalanceRefresh,
    stopBackgroundBalanceRefresh,
    // : 子账户 API
    addDerivedAccount,
    runAccountDiscovery,  // 
    setActiveAccount,
    renameAccount,
    removeAccount,
    toggleAccountHidden,
    setAccountEmoji,
    setAccountColor,
    // per-chain 自定义身份
    setAccountChainOverride,
    getAccountChainName,
    getAccountChainEmoji,
    getAccountChainColor,
    // .3 / 4.4: per-wallet 链偏好
    toggleHiddenChain,
    isChainHidden,
    setDefaultChainId,
    setAccountChain,        // 
    getAccountChain,        // 
    // : 链兼容性
    isChainSupported,
    //  / 12: 置顶 + 备注
    togglePinned,
    reorderProfiles,        // 
    reorderAccounts,
    setTags,                // 
    // wallet group / folder
    groups,
    activeGroupId,
    visibleProfileIds,
    createGroup,
    renameGroup,
    setGroupMeta,
    deleteGroup,
    moveWalletToGroup,
    getWalletGroupId,
    setActiveGroupId,
    exportAllProfilesBackup,  // 
    importAllProfilesBackup,  // 
    togglePinnedToken,
    isTokenPinned,
    toggleHiddenToken,
    isTokenHidden,
    clearHiddenTokens,
    setNotes,
  }
})
