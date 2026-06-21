import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { api, isBackendEnabled } from '../api/backend'
import * as localWallet from '../wallet/local/walletService'
import { useEvmStore } from './useEvmStore'
import { useDappRequestStore } from './useDappRequestStore'
import { useSolStore } from './useSolStore'
import { useTronStore } from './useTronStore'
import { useTonStore } from './useTonStore'
import { useCosmosStore } from './useCosmosStore'
import { useUtxoStore } from './useUtxoStore'
import { useWalletProfileStore, type ProfileAddresses } from './useWalletProfileStore'
// [DEMO] 纯展示版: 已移除对 SDK 层 (src/utils/channelSdk.ts) 的引用,
// 不再向演示通道内核注入任何钱包密钥。原 import 通道内核 from '@/utils/channelSdk' 已删除。

// 本应用自己就是钱包，用户导入助记词/私钥即可。
// 不依赖任何外部浏览器扩展钱包。
export type WalletType = 'local'
export type NetworkType = 'livenet' | 'testnet'

export interface WalletAccount {
  address: string
  publicKey: string
  compressedPublicKey: string
}

export interface WalletBalance {
  total: number
  confirmed: number
  unconfirmed: number
}

export const useWalletStore = defineStore('wallet', () => {
  // State
  const isConnected = ref(false)
  const walletType = ref<WalletType | null>(null)
  const account = ref<WalletAccount | null>(null)
  const balance = ref<WalletBalance | null>(null)
  const network = ref<NetworkType>('livenet')
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  // 后端登录后的会话 token (challenge → signMessage → verify)
  const sessionToken = ref<string | null>(localStorage.getItem('dex_session_token'))
  // P1.9: 钱包命名 ( 多钱包列表). 单钱包阶段先用一个全局名称, 默认 "DEMO Wallet".
  // localStorage key: dex.wallet.name. P2 多钱包并存时改为每钱包独立 name.
  const walletName = ref<string>(localStorage.getItem('dex.wallet.name') || 'DEMO Wallet')

  // Getters
  const shortAddress = computed(() => {
    if (!account.value?.address) return ''
    const addr = account.value.address
    return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`
  })

  const formattedBalance = computed(() => {
    if (!balance.value?.total) return '0.00000000'
    return (balance.value.total / 1e8).toFixed(8)
  })

  /**
   * 把当前已派生的钱包注册为 walletProfile (P0 多钱包根基).
   *
   * 调用时机: createWallet / importWallet / unlock 之后, 各 chain store
   * 已 createFromMnemonic 完毕, 各链地址都已派生.
   *
   * 流程:
   *   1. 生成 walletId (uuid v4)
   *   2. 调 walletService.addToV2List(id, network) — 加密 blob 加到 v2 list
   *   3. 收集各链派生地址 (BTC + EVM + SOL + TRON + TON + COSMOS)
   *   4. 调 walletProfileStore.addProfile(...) — metadata 加进列表, 自动 setActive
   *
   * 注意: 不会重复注册. 已有同 BTC 地址的 profile, 只更新 lastUsedAt.
   */
  const registerCurrentAsProfile = async (
    customName?: string,
    kind: 'hd' | 'imported' | 'watch' = 'hd',
  ): Promise<string | null> => {
    if (!account.value?.address) {
      console.warn('[wallet] registerCurrentAsProfile: no active account, skipped')
      return null
    }
    const profileStore = useWalletProfileStore()
    const btcAddr = account.value.address

    // 已存在同 BTC 地址的 profile? 复用它, 只 setActive
    const existing = profileStore.profiles.find(p => p.addresses.btc === btcAddr)
    if (existing) {
      profileStore.setActiveProfileId(existing.id)
      // 同步把当前各链 blob 都补到 v2 list (老用户首次解锁后 backfill)
      try { localWallet.addToV2List(existing.id, network.value) } catch (e) { console.warn('[wallet] BTC addToV2List skipped:', e) }
      try { (useEvmStore() as any).bindCurrentToWalletId(existing.id) } catch {}
      try { (useSolStore() as any).bindCurrentToWalletId(existing.id) } catch {}
      try { (useTronStore() as any).bindCurrentToWalletId(existing.id) } catch {}
      try { (useTonStore() as any).bindCurrentToWalletId(existing.id) } catch {}
      try { (useCosmosStore() as any).bindCurrentToWalletId(existing.id) } catch {}
      try { (useUtxoStore() as any).bindCurrentToWalletId(existing.id) } catch {}
      return existing.id
    }

    // 收集各链派生地址 (失败的链 silently 跳过, 后期再补)
    const addresses: ProfileAddresses = {
      btc: btcAddr,
      dexL2: btcAddr,  // DEMO 跟 BTC 主网共用一把私钥, 同地址 (taproot)
    }
    try { addresses.eth = useEvmStore().address || undefined } catch {}
    try { addresses.sol = (useSolStore() as any).address || undefined } catch {}
    try { addresses.tron = (useTronStore() as any).address || undefined } catch {}
    try { addresses.ton = (useTonStore() as any).address || undefined } catch {}
    try { addresses.cosmos = (useCosmosStore() as any).address || undefined } catch {}
    try {
      const utxo = useUtxoStore() as any
      addresses.doge = utxo.dogeAddress || utxo.addresses?.dogecoin || undefined
      addresses.ltc = utxo.ltcAddress || utxo.addresses?.litecoin || undefined
    } catch {}

    // 需求 (2026-05-08): 新增钱包用中文 "钱包 N" 而非 "Wallet #N"
    const defaultName = customName || `钱包 ${profileStore.count + 1}`
    const profile = profileStore.addProfile({
      name: defaultName,
      kind,
      network: network.value,
      addresses,
    })
    // P0.7: 各链加密 blob 同步加到各自 v2 list (key=profile.id)
    try { localWallet.addToV2List(profile.id, network.value) } catch (e) { console.warn('[wallet] BTC addToV2List skipped:', e) }
    try { (useEvmStore() as any).bindCurrentToWalletId(profile.id) } catch (e) { console.warn('[wallet] EVM bind skipped:', e) }
    try { (useSolStore() as any).bindCurrentToWalletId(profile.id) } catch (e) { console.warn('[wallet] SOL bind skipped:', e) }
    try { (useTronStore() as any).bindCurrentToWalletId(profile.id) } catch (e) { console.warn('[wallet] TRON bind skipped:', e) }
    try { (useTonStore() as any).bindCurrentToWalletId(profile.id) } catch (e) { console.warn('[wallet] TON bind skipped:', e) }
    try { (useCosmosStore() as any).bindCurrentToWalletId(profile.id) } catch (e) { console.warn('[wallet] COSMOS bind skipped:', e) }
    try { (useUtxoStore() as any).bindCurrentToWalletId(profile.id) } catch (e) { console.warn('[wallet] UTXO bind skipped:', e) }
    return profile.id
  }

  // 钱包签名登录后端: 不可用时静默 noop, 不阻断 UI 流.
  const loginToBackend = async () => {
    if (!isBackendEnabled() || !account.value?.address) return
    try {
      const ch = await api.authChallenge(account.value.address)
      const sig = await signMessage(ch.message ?? ch.nonce)
      if (!sig) return
      const v = await api.authVerify(account.value.address, ch.nonce, sig)
      sessionToken.value = v.token
      localStorage.setItem('dex_session_token', v.token)
    } catch (e) {
      console.warn('[wallet] auth flow failed:', e)
    }
  }

  // 同步内部状态（解锁后调用）
  const syncFromWorker = async () => {
    if (!localWallet.isUnlocked()) {
      throw new Error('钱包未解锁，请先创建或导入')
    }
    const meta = await localWallet.getStoredMeta()
    if (!meta) throw new Error('未找到钱包数据')
    const pubHex = localWallet.getPublicKey()
    account.value = {
      address: localWallet.getAddress(),
      publicKey: pubHex,
      compressedPublicKey: pubHex,
    }
    network.value = meta.network
  }

  /**
   * 同步 unlock wasm 内部 keystore (演示).
   * SPA 主路径走 web worker (localWallet). 这里 fire-and-forget 同步,
   * 失败不影响 worker 路径 (降级).
   * 私钥红线: password 来自用户输入 → wasm 边界, 不打印, 不落盘, 不传输.
   *
   * 演示阶段: 同名空实现, 不向任何 wasm 钱包内核灌密钥 (见下方实现).
   */
  const syncUnlockToWasm = async (
    _action: 'create' | 'import-mnemonic' | 'import-priv' | 'unlock',
    _secretOrPassword: string,
    _password?: string,
  ): Promise<void> => {
    // [DEMO] 纯展示版: 不向任何 wasm 钱包内核灌入助记词/私钥/密码.
    // 原真实逻辑已移除, 此处保持同名签名的空实现, 不引用任何 secret/password.
    return
  }

  /**
   * 演示通道 Phase 1: 演示阶段同名空实现 (占位)。
   *
   * 私钥安全 (同业界钱包标准): 助记词/私钥/密码只穿过、不落盘、不打印明文、不传后端。
   *
   * 本阶段零动钱: 不涉及任何真实充值/提现/通道操作, 绝不签名、绝不广播。
   */
  const syncUnlockToStp = async (
    _action: 'create' | 'import-mnemonic' | 'import-priv' | 'unlock',
    _secretOrPassword: string,
    _password?: string,
  ): Promise<void> => {
    // [DEMO] 纯展示版: 不向任何演示通道内核灌入助记词/私钥/密码.
    // 原真实逻辑已移除, 此处保持同名签名的空实现, 不引用任何 secret/password.
    return
  }

  /** 一键创建: 给定 mnemonic + password, 派生 + 进入 connected 状态. */
  const createWallet = async (mnemonic: string, password: string, net: NetworkType = 'livenet') => {
    isLoading.value = true; error.value = null
    try {
      await localWallet.createWallet(mnemonic, password, net)
      walletType.value = 'local'
      isConnected.value = true
      await syncFromWorker()
      // [DEMO] 纯展示版: 不再向真实 wasm 钱包内核灌助记词/密码 (syncUnlockToWasm 已空实现).
      // void syncUnlockToWasm('create', mnemonic, password)
      // 修"私钥导入超时": 之前 await loginToBackend() 走 challenge+verify
      // 两次网络往返, 弱网高延迟时单次 15s 超时, 累计 30s 卡死. 现改 fire-and-forget
      // (token 是 placeOrder/Transfer 等鉴权 API 才需要, 这里完全可异步; 用户拿到钱包
      // 已立刻可以做本地操作如查地址/导出 etc). 失败仅 console.warn, 真要鉴权 API 时
      // 后端会 401 触发 UI 提示, 不再悬挂导入主流程.
      loginToBackend().catch(e => console.warn('[wallet] backend login skipped:', e))
      // P0 多钱包: BTC profile 立即注册 (addresses.btc + dexL2 已就绪).
      let createdProfileId: string | null = null
      try { createdProfileId = await registerCurrentAsProfile(undefined, 'hd') } catch (e) { console.warn('[wallet] register profile skipped:', e) }
      // 2026-05-14 修"创建超时": 之前 6 chain createFromMnemonic 串行 await, 每个
      // 跑 PBKDF2 600k + BIP32 派生, 低端手机单个 ~3-5s, 串行总 20-30s 让用户等死.
      // 改 fire-and-forget + 并行 Promise.allSettled: BTC 已 await 完成, UI 可立即跳
      // 钱包管理页; 6 chain 后台派生, 完成后 updateAddresses backfill 到 active profile.
      const pid = createdProfileId
      ;(async () => {
        await Promise.allSettled([
          useEvmStore().createFromMnemonic(mnemonic, password).catch(e => { console.warn('[wallet] EVM create skipped:', e); return null }),
          useSolStore().createFromMnemonic(mnemonic, password).catch(e => { console.warn('[wallet] SOL create skipped:', e); return null }),
          useTronStore().createFromMnemonic(mnemonic, password).catch(e => { console.warn('[wallet] TRON create skipped:', e); return null }),
          useTonStore().createFromMnemonic(mnemonic, password).catch(e => { console.warn('[wallet] TON create skipped:', e); return null }),
          useCosmosStore().createFromMnemonic(mnemonic, password).catch(e => { console.warn('[wallet] COSMOS create skipped:', e); return null }),
          useUtxoStore().createFromMnemonic(mnemonic, password).catch(e => { console.warn('[wallet] UTXO create skipped:', e); return null }),
        ])
        // backfill chain 地址到 profile + bind 加密 blob 到 v2 list
        if (pid) {
          const patch: any = {}
          try { patch.eth = useEvmStore().address || undefined } catch {}
          try { patch.sol = (useSolStore() as any).address || undefined } catch {}
          try { patch.tron = (useTronStore() as any).address || undefined } catch {}
          try { patch.ton = (useTonStore() as any).address || undefined } catch {}
          try { patch.cosmos = (useCosmosStore() as any).address || undefined } catch {}
          try {
            const u = useUtxoStore() as any
            patch.doge = u.dogeAddress || u.addresses?.dogecoin || undefined
            patch.ltc = u.ltcAddress || u.addresses?.litecoin || undefined
          } catch {}
          try { useWalletProfileStore().updateAddresses(pid, patch) } catch (e) { console.warn('[wallet] backfill profile addresses skipped:', e) }
          try { (useEvmStore() as any).bindCurrentToWalletId(pid) } catch {}
          try { (useSolStore() as any).bindCurrentToWalletId(pid) } catch {}
          try { (useTronStore() as any).bindCurrentToWalletId(pid) } catch {}
          try { (useTonStore() as any).bindCurrentToWalletId(pid) } catch {}
          try { (useCosmosStore() as any).bindCurrentToWalletId(pid) } catch {}
          try { (useUtxoStore() as any).bindCurrentToWalletId(pid) } catch {}
        }
        // 6 chain 到位后再跑 Account Discovery
        if (pid) {
          useWalletProfileStore().runAccountDiscovery(pid, 10)
            .then(async (added) => {
              if (added.length === 0) return
              const { toast } = await import('./useToastStore')
              toast.success(`已自动发现 ${added.length} 个有余额的子账户`)
            })
            .catch(e => console.warn('[wallet] account discovery skipped:', e))
        }
      })().catch(e => console.warn('[wallet] multichain bootstrap skipped:', e))
      // BRC-20 inscriber 崩溃恢复 — 续跑因浏览器崩溃 / 关闭中断的 reveal 阶段.
      // fire-and-forget: 不阻塞解锁流程, 失败仅打日志 (record 保留以便下次重试).
      localWallet.resumeOrphanInscriptions()
        .then(async (r: { recovered: Array<{ status: string }> }) => {
          if (!r?.recovered?.length) return
          const recovered = r.recovered.filter(x => x.status === 'recovered')
          const failed = r.recovered.filter(x => x.status === 'failed')
          console.info('[inscriber] resumed orphans:', r.recovered)
          if (recovered.length || failed.length) {
            const { toast } = await import('./useToastStore')
            if (recovered.length) toast.success(`已自动续跑 ${recovered.length} 笔被中断的铭文刻录`)
            if (failed.length) toast.info?.(`${failed.length} 笔铭文刻录恢复失败, 下次解锁将重试`)
          }
        })
        .catch((e: unknown) => console.warn('[inscriber] resume failed:', e))
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      throw e
    } finally { isLoading.value = false }
  }

  /** 导入助记词或 WIF 私钥. */
  const importWallet = async (secret: string, password: string, net: NetworkType = 'livenet') => {
    isLoading.value = true; error.value = null
    try {
      await localWallet.importWallet(secret, password, net)
      walletType.value = 'local'
      isConnected.value = true
      await syncFromWorker()
      // [DEMO] 纯展示版: 不再向真实 wasm 钱包内核灌助记词/私钥/密码 (syncUnlockToWasm 已空实现).
      // const wasmAction = secret.includes(' ') ? 'import-mnemonic' : 'import-priv'
      // void syncUnlockToWasm(wasmAction, secret, password)
      // 2026-05-13 修"导入超时": fire-and-forget, 见 createWallet 同步说明.
      loginToBackend().catch(e => console.warn('[wallet] backend login skipped:', e))
      // P0 多钱包: 注册为 walletProfile.
      // hd = 助记词导入 (含空格), imported = WIF 私钥导入.
      const kind: 'hd' | 'imported' = secret.includes(' ') ? 'hd' : 'imported'
      // BTC profile 立即注册 (addresses.btc + dexL2 已就绪),
      // 其他 chain 地址等 6 worker 后台完成时通过 updateAddresses backfill.
      let importedProfileId: string | null = null
      try { importedProfileId = await registerCurrentAsProfile(undefined, kind) } catch (e) { console.warn('[wallet] register profile skipped:', e) }
      // 2026-05-14 修"导入一直转圈+60s 超时":
      //   - 之前 await Promise.allSettled(6 chain createFromMnemonic).
      //     每个 worker 跑 PBKDF2 600k + BIP32 派生, 6 worker 并行 CPU 竞争严重,
      //     低端手机单个 worker 可能超 60s (proxy.call timeout), 整段卡死失败.
      //   - 改 fire-and-forget: BTC worker 已 await 完成, 用户可立即看到 BTC 钱包;
      //     6 chain 后台派生, 完成后通过 walletProfileStore.updateAddresses backfill
      //     到 active profile (addresses.eth / sol / tron 等补上).
      if (secret.includes(' ')) {
        const pid = importedProfileId
        ;(async () => {
          await Promise.allSettled([
            useEvmStore().createFromMnemonic(secret, password).catch(e => { console.warn('[wallet] EVM create skipped:', e); return null }),
            useSolStore().createFromMnemonic(secret, password).catch(e => { console.warn('[wallet] SOL create skipped:', e); return null }),
            useTronStore().createFromMnemonic(secret, password).catch(e => { console.warn('[wallet] TRON create skipped:', e); return null }),
            useTonStore().createFromMnemonic(secret, password).catch(e => { console.warn('[wallet] TON create skipped:', e); return null }),
            useCosmosStore().createFromMnemonic(secret, password).catch(e => { console.warn('[wallet] COSMOS create skipped:', e); return null }),
            useUtxoStore().createFromMnemonic(secret, password).catch(e => { console.warn('[wallet] UTXO create skipped:', e); return null }),
          ])
          // backfill chain 地址到 profile + 把加密 blob bind 到 v2 list (钱包切换能找到)
          if (pid) {
            const patch: any = {}
            try { patch.eth = useEvmStore().address || undefined } catch {}
            try { patch.sol = (useSolStore() as any).address || undefined } catch {}
            try { patch.tron = (useTronStore() as any).address || undefined } catch {}
            try { patch.ton = (useTonStore() as any).address || undefined } catch {}
            try { patch.cosmos = (useCosmosStore() as any).address || undefined } catch {}
            try {
              const u = useUtxoStore() as any
              patch.doge = u.dogeAddress || u.addresses?.dogecoin || undefined
              patch.ltc = u.ltcAddress || u.addresses?.litecoin || undefined
            } catch {}
            try { useWalletProfileStore().updateAddresses(pid, patch) } catch (e) { console.warn('[wallet] backfill profile addresses skipped:', e) }
            try { (useEvmStore() as any).bindCurrentToWalletId(pid) } catch {}
            try { (useSolStore() as any).bindCurrentToWalletId(pid) } catch {}
            try { (useTronStore() as any).bindCurrentToWalletId(pid) } catch {}
            try { (useTonStore() as any).bindCurrentToWalletId(pid) } catch {}
            try { (useCosmosStore() as any).bindCurrentToWalletId(pid) } catch {}
            try { (useUtxoStore() as any).bindCurrentToWalletId(pid) } catch {}
          }
          // 6 chain 到位后再跑 Account Discovery (需要多链地址才能探索 sub-account 余额)
          if (pid && kind === 'hd') {
            useWalletProfileStore().runAccountDiscovery(pid, 10)
              .then(async (added) => {
                if (added.length === 0) return
                const { toast } = await import('./useToastStore')
                toast.success(`已自动发现 ${added.length} 个有余额的子账户`)
              })
              .catch(e => console.warn('[wallet] account discovery skipped:', e))
          }
        })().catch(e => console.warn('[wallet] multichain bootstrap skipped:', e))
      }
      // BRC-20 inscriber 崩溃恢复 — 续跑因浏览器崩溃 / 关闭中断的 reveal 阶段.
      // fire-and-forget: 不阻塞解锁流程, 失败仅打日志 (record 保留以便下次重试).
      localWallet.resumeOrphanInscriptions()
        .then(async (r: { recovered: Array<{ status: string }> }) => {
          if (!r?.recovered?.length) return
          const recovered = r.recovered.filter(x => x.status === 'recovered')
          const failed = r.recovered.filter(x => x.status === 'failed')
          console.info('[inscriber] resumed orphans:', r.recovered)
          if (recovered.length || failed.length) {
            const { toast } = await import('./useToastStore')
            if (recovered.length) toast.success(`已自动续跑 ${recovered.length} 笔被中断的铭文刻录`)
            if (failed.length) toast.info?.(`${failed.length} 笔铭文刻录恢复失败, 下次解锁将重试`)
          }
        })
        .catch((e: unknown) => console.warn('[inscriber] resume failed:', e))
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      throw e
    } finally { isLoading.value = false }
  }

  /** 解锁现有钱包 (页面刷新后或会话超时后调用). */
  /** 修改钱包密码. 不重置 unlocked, 用户无需重新解锁. */
  const changePassword = async (oldPassword: string, newPassword: string) => {
    await localWallet.changePassword(oldPassword, newPassword)
  }

  /** 切换 active 地址类型 (P2TR / P2WPKH / P2SH-P2WPKH / P2PKH). 自动刷新 account. */
  const setActiveAddressType = async (
    addressType: 'p2tr' | 'p2wpkh' | 'p2sh-p2wpkh' | 'p2pkh',
  ) => {
    await localWallet.setActiveAddressType(addressType)
    await syncFromWorker()
    await getBalance().catch(() => {})
  }

  const unlock = async (password: string) => {
    isLoading.value = true; error.value = null
    try {
      await localWallet.unlock(password)
      walletType.value = 'local'
      isConnected.value = true
      await syncFromWorker()
      // [DEMO] 纯展示版: 不再向真实 wasm 钱包内核灌密码 (syncUnlockToWasm 已空实现).
      // void syncUnlockToWasm('unlock', password)
      // 同步解锁 EVM + SOL 钱包
      try { await useEvmStore().unlock(password) } catch (e) { console.warn('[wallet] EVM unlock skipped:', e) }
      try { await useSolStore().unlock(password) } catch (e) { console.warn('[wallet] SOL unlock skipped:', e) }
      try { await useTronStore().unlock(password) } catch (e) { console.warn('[wallet] TRON unlock skipped:', e) }
      try { await useTonStore().unlock(password) } catch (e) { console.warn('[wallet] TON unlock skipped:', e) }
      try { await useCosmosStore().unlock(password) } catch (e) { console.warn('[wallet] COSMOS unlock skipped:', e) }
      try { await useUtxoStore().unlock(password) } catch (e) { console.warn('[wallet] UTXO unlock skipped:', e) }
      // 2026-05-13 修"解锁卡死": fire-and-forget loginToBackend, 不阻塞主解锁流程.
      // 用户解锁后立刻可看余额 (mempool 公开 API 不需 token); 鉴权 API 用时再触发 401.
      loginToBackend().catch(e => console.warn('[wallet] backend login skipped:', e))
      // P0 多钱包: 老用户首次解锁 (没经过 createWallet/importWallet 流程) 也补建 profile.
      // registerCurrentAsProfile 内部 dedupe by btc address, 已存在则只 setActive.
      try { await registerCurrentAsProfile(undefined, 'hd') } catch (e) { console.warn('[wallet] register profile skipped:', e) }
      // BRC-20 inscriber 崩溃恢复 — 续跑因浏览器崩溃 / 关闭中断的 reveal 阶段.
      // fire-and-forget: 不阻塞解锁流程, 失败仅打日志 (record 保留以便下次重试).
      localWallet.resumeOrphanInscriptions()
        .then(async (r: { recovered: Array<{ status: string }> }) => {
          if (!r?.recovered?.length) return
          const recovered = r.recovered.filter(x => x.status === 'recovered')
          const failed = r.recovered.filter(x => x.status === 'failed')
          console.info('[inscriber] resumed orphans:', r.recovered)
          if (recovered.length || failed.length) {
            const { toast } = await import('./useToastStore')
            if (recovered.length) toast.success(`已自动续跑 ${recovered.length} 笔被中断的铭文刻录`)
            if (failed.length) toast.info?.(`${failed.length} 笔铭文刻录恢复失败, 下次解锁将重试`)
          }
        })
        .catch((e: unknown) => console.warn('[inscriber] resume failed:', e))
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      throw e
    } finally { isLoading.value = false }
  }

  /** 锁定钱包: 清空内存中的私钥. */
  const lock = () => {
    localWallet.lock()
    try { useEvmStore().lock() } catch {}
    try { useSolStore().lock() } catch {}
    try { useTronStore().lock() } catch {}
    try { useTonStore().lock() } catch {}
    try { useCosmosStore().lock() } catch {}
    try { useUtxoStore().lock() } catch {}
    isConnected.value = false
    account.value = null
    balance.value = null
    // 修复 (Bug 28): 钱包锁定后, 还在 sheet 里等用户确认的 dapp 请求要全部 reject,
    //                 否则 dapp 永远 await — 也避免锁后用户一解锁旧 sheet 不一致.
    try { useDappRequestStore().clearAll('钱包已锁定') } catch { /* store 未初始化忽略 */ }
  }

  /** 是否钱包已存在 (磁盘) */
  const hasWallet = async () => localWallet.exists()

  const getBalance = async () => {
    if (!isConnected.value || !account.value?.address) {
      console.warn('[getBalance] skip: connected=', isConnected.value, 'addr=', account.value?.address)
      return
    }
    try {
      const sats = await localWallet.getBalanceSats(account.value.address)
      console.log('[getBalance]', account.value.address, '→', sats, 'sats')
      balance.value = { total: sats, confirmed: sats, unconfirmed: 0 }
    } catch (err) {
      console.error('获取余额失败:', err)
    }
  }

  /**
   * 切换到指定 profile (P0 多钱包切换核心).
   *
   * 流程:
   *   1. walletService.switchActiveWallet(id, password) — BTC blob 切到目标 wallet, worker 重 unlock
   *   2. syncFromWorker() — BTC 派生地址刷新到当前 store
   *   3. EVM/SOL/TRON/TON/COSMOS/UTXO 调 unlock(password) 各自重 derive
   *      (注: 各链 blob 仍是单 slot, 暂不支持每个 profile 独立的 EVM 私钥;
   *       P0.3 完整版需各链各做 v2 list. 现版本切 BTC 链有效, 其他链跟 BTC 主 mnemonic 派生)
   *   4. profileStore.setActiveProfileId(id) + updateAddresses(id, ...) — metadata 同步
   *
   * 失败抛错, 调用方需 try/catch (UI 弹错误 toast).
   * 已是 active profile 时 noop 直接 return.
   */
  const switchToProfile = async (walletId: string, password: string): Promise<void> => {
    const profileStore = useWalletProfileStore()
    if (profileStore.activeProfileId === walletId) {
      // 已经是 active, 不必折腾 worker; 但 lastUsedAt 还是 bump 一下
      profileStore.setActiveProfileId(walletId)
      return
    }
    isLoading.value = true; error.value = null
    try {
      // 1. BTC 主链切 blob + worker 解锁
      //    imported 单链小钱包 (例如纯 EVM/SOL/TRON 私钥) 的 BTC v2 list
      //             里没该 walletId. 跳过 BTC unlock 而不是抛错, 让其他链照样切.
      if (localWallet.hasWalletIdInV2(walletId)) {
        await localWallet.switchActiveWallet(walletId, password)
        walletType.value = 'local'
        isConnected.value = true
        await syncFromWorker()
      } else {
        // imported 单链小钱包: BTC 没 blob → lock BTC 让 UI 显示无 BTC 余额
        try { localWallet.lock() } catch {}
        walletType.value = null
        isConnected.value = false
        account.value = null
      }
      // 2. P0.7: 各链 setActiveWallet(walletId, password) — 真切 v2 list 对应 blob.
      //    fallback 内部已处理 (v2 list 没该 walletId 时 unlock + 回写).
      try { await (useEvmStore() as any).setActiveWallet(walletId, password) } catch (e) { console.warn('[wallet] EVM setActiveWallet skipped:', e) }
      try { await (useSolStore() as any).setActiveWallet(walletId, password) } catch (e) { console.warn('[wallet] SOL setActiveWallet skipped:', e) }
      try { await (useTronStore() as any).setActiveWallet(walletId, password) } catch (e) { console.warn('[wallet] TRON setActiveWallet skipped:', e) }
      try { await (useTonStore() as any).setActiveWallet(walletId, password) } catch (e) { console.warn('[wallet] TON setActiveWallet skipped:', e) }
      try { await (useCosmosStore() as any).setActiveWallet(walletId, password) } catch (e) { console.warn('[wallet] COSMOS setActiveWallet skipped:', e) }
      try { await (useUtxoStore() as any).setActiveWallet(walletId, password) } catch (e) { console.warn('[wallet] UTXO setActiveWallet skipped:', e) }
      // 3. profileStore: setActive + 同步最新派生地址 cache
      profileStore.setActiveProfileId(walletId)
      const btcAddr = account.value?.address
      const newAddrs: ProfileAddresses = {
        btc: btcAddr,
        dexL2: btcAddr,
      }
      try { newAddrs.eth = useEvmStore().address || undefined } catch {}
      try { newAddrs.sol = (useSolStore() as any).address || undefined } catch {}
      try { newAddrs.tron = (useTronStore() as any).address || undefined } catch {}
      try { newAddrs.ton = (useTonStore() as any).address || undefined } catch {}
      try { newAddrs.cosmos = (useCosmosStore() as any).address || undefined } catch {}
      try {
        const utxo = useUtxoStore() as any
        newAddrs.doge = utxo.dogeAddress || utxo.addresses?.dogecoin || undefined
        newAddrs.ltc = utxo.ltcAddress || utxo.addresses?.litecoin || undefined
      } catch {}
      profileStore.updateAddresses(walletId, newAddrs)
      // 3.5 修复: 切钱包必须清 auth token (演示). 否则上一个钱包的 token 残留,
      //   下一个钱包操作时会被误判为前一个身份. 清 token 后下次敏感操作会触发重新登录.
      try {
        const { clearToken } = await import('../api/auth')
        clearToken()
      } catch (e) {
        console.warn('[wallet] clearToken on switchProfile failed:', e)
      }
      // 4. .4: 切完后, 如果该 profile 设了 defaultChainId 且未隐藏, 自动切到该链
      try {
        const targetProfile = profileStore.profiles.find(p => p.id === walletId)
        const targetChain = targetProfile?.defaultChainId
        if (targetChain && !targetProfile?.hiddenChains?.includes(targetChain)) {
          const { useChainStore } = await import('@/stores/useChainStore')
          useChainStore().switchChain(targetChain)
        }
      } catch (e) {
        console.warn('[wallet] auto-switch defaultChainId skipped:', e)
      }
      // 5. 后台拉新余额 (失败不阻断切换)
      try { await getBalance() } catch (e) { console.warn('[wallet] getBalance(switch) skipped:', e) }
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      throw e
    } finally { isLoading.value = false }
  }

  /**
   * P0.7 多钱包删除: 级联删 metadata + 所有链的 v2 list entry.
   *
   * profileStore.removeProfile 内部已删 walletService BTC v2 list, 这里补 EVM/SOL/TRON/TON/COSMOS/UTXO.
   * 删 active profile 时, profileStore 会自动 setActive 到列表第一个 (无则 null).
   */
  const deleteProfile = async (walletId: string): Promise<void> => {
    // 1. 各非 BTC 链先删 v2 list entry
    try { (useEvmStore() as any).removeFromV2List(walletId) } catch {}
    try { (useSolStore() as any).removeFromV2List(walletId) } catch {}
    try { (useTronStore() as any).removeFromV2List(walletId) } catch {}
    try { (useTonStore() as any).removeFromV2List(walletId) } catch {}
    try { (useCosmosStore() as any).removeFromV2List(walletId) } catch {}
    try { (useUtxoStore() as any).removeFromV2List(walletId) } catch {}
    // 2. profileStore.removeProfile 内部删 BTC v2 list + metadata + 自动 setActive
    try { await useWalletProfileStore().removeProfile(walletId) } catch (e) { console.warn('[wallet] removeProfile failed', e) }
  }

  const disconnect = () => {
    lock()
    error.value = null
    sessionToken.value = null
    localStorage.removeItem('dex_session_token')
  }

  const signMessage = async (message: string) => {
    if (!isConnected.value || !account.value) {
      throw new Error('钱包未连接')
    }
    return await localWallet.signMessage(message, 'bip322-simple')
  }

  const sendBitcoin = async (
    toAddress: string,
    amount: number,
    feeRate?: number,
    excludeOutpoints?: string[],
    /**  D4 (Coin Control): 用户手动选定的 UTXO 子集 */
    selectedOutpoints?: string[],
  ) => {
    if (!isConnected.value || !account.value) {
      throw new Error('钱包未连接')
    }
    return await localWallet.sendBitcoin(
      toAddress, amount, feeRate, excludeOutpoints, selectedOutpoints,
    )
  }

  /**
   * 签名后端构造的 PSBT (DEX 撮合 / 充值流程).
   *
   * @param psbtBase64 后端 PSBT base64
   * @param options 可选: autoFinalized (默认 true), toSignInputs (指定签的 input 索引)
   * @returns 签后 PSBT base64
   */
  const signPsbt = async (
    psbtBase64: string,
    options?: { autoFinalized?: boolean; toSignInputs?: number[] },
  ): Promise<string> => {
    if (!isConnected.value) {
      throw new Error('钱包未连接')
    }
    const autoFinalized = options?.autoFinalized ?? true
    const toSignInputs = options?.toSignInputs

    if (!autoFinalized || (toSignInputs && toSignInputs.length > 0)) {
      return await localWallet.signPsbtPartial(psbtBase64, toSignInputs)
    }
    return await localWallet.signPsbtBase64(psbtBase64, autoFinalized)
  }

  // 自动恢复: 页面加载时检查可恢复状态. 三种情况:
  //   1. worker 已解锁 (cross-tab, 或 worker 仍存活)        → 完整恢复 (sign/send 可用)
  //   2. worker 未解锁但 sessionStorage 有 meta             → read-only 恢复
  //                                                          (显示地址 + 拉余额, 签名/发送时弹解锁框)
  //   3. 都没有                                              → 钱包未连接, UI 显示创建/导入入口
  //
  // 修复: 之前只走情况 1, refresh 时 worker 必然销毁重启 → isUnlocked=false → 余额完全消失
  // (用户报告: "导入私钥显示余额, 刷新一下余额全没了"). 现在加情况 2, 让用户刷新后地址 + 余额仍在.
  const initialize = async () => {
    if (typeof window === 'undefined') return
    try {
      const unlocked = await localWallet.isUnlocked()
      if (unlocked) {
        // 情况 1: 完整恢复
        walletType.value = 'local'
        isConnected.value = true
        await syncFromWorker()
        try { await getBalance() } catch {}
        // 2026-05-13: fire-and-forget initialize 时的 loginToBackend, 不卡冷启动.
        loginToBackend().catch(() => { /* silent on init */ })
        return
      }

      // 情况 2: read-only 恢复
      // sessionStorage 里 meta 是公开数据 (address/pubkey/network), 不含私钥;
      // 用它显示账户基本信息 + 拉余额 (mempool 查询无需私钥). 用户感知 "钱包还在".
      // sign/send 操作真用时, 会触发 walletService 内部 ensure unlock 流程, 弹密码框.
      const meta = await localWallet.getStoredMeta()
      if (meta) {
        walletType.value = 'local'
        isConnected.value = true
        account.value = {
          address: meta.address,
          publicKey: meta.pubkey,
          compressedPublicKey: meta.pubkey,
        }
        network.value = meta.network
        try { await getBalance() } catch {}
      }
    } catch {}
  }

  /**
   * 签名通道合约 action digest。
   * 返回 DER 编码 ECDSA 签名 hex。私钥始终在 Worker 内部。
   */
  const signActionDigest = async (
    contractUrl: string,
    actionType: string,
    params: Record<string, unknown>,
  ): Promise<string | undefined> => {
    if (!isConnected.value || !account.value?.compressedPublicKey) return undefined
    return await localWallet.signActionDigest(contractUrl, actionType, params)
  }

  // P1.9: 设置钱包命名, 同步落 localStorage. "" 视为重置回默认.
  function setWalletName(name: string) {
    const v = (name ?? '').trim()
    walletName.value = v || 'DEMO Wallet'
    if (v) localStorage.setItem('dex.wallet.name', v)
    else localStorage.removeItem('dex.wallet.name')
  }

  // 启动时自动恢复
  if (typeof window !== 'undefined') {
    initialize()
  }

  return {
    // State
    isConnected,
    walletType,
    account,
    balance,
    network,
    isLoading,
    error,
    sessionToken,
    walletName,  // P1.9

    // Getters
    shortAddress,
    formattedBalance,

    // Actions
    setWalletName,  // P1.9
    // [DEMO] 纯展示版桩: 保留同名空实现以维持可编译性, 不触碰任何真实 wasm 钱包内核.
    syncUnlockToWasm,
    syncUnlockToStp,
    createWallet,
    importWallet,
    unlock,
    changePassword,
    setActiveAddressType,
    lock,
    switchToProfile,  // P0.3 多钱包切换
    deleteProfile,    // P0.7 多钱包级联删除 (各链 v2 list + metadata)
    registerCurrentAsProfile,  // P0.5 (供 import/unlock 流程外的旁路场景)
    disconnect,
    hasWallet,
    getBalance,
    signMessage,
    signActionDigest,
    signPsbt,
    sendBitcoin,
    initialize,
  }
})