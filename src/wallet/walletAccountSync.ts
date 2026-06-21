/**
 * walletAccountSync.ts — +7 全链子账户同步 helper
 *
 * 职责:
 *   1. setAllChainsActiveAccountIndex(idx) — 同步切所有 unlocked chain 的 active accountIndex
 *   2. deriveAllChainsAccountAddress(idx)  — 同时派生所有 unlocked chain 的 sub-account 地址
 *
 * 仅作用于已 unlocked 的链 (worker 内存中保存了 mnemonic 的链).
 * 仅导入助记词的链才能切子账户; 仅导入私钥的链不能切.
 *
 * BIP-44 路径 (各链):
 *   BTC:   m/86'/0'/0'/0/0   (Taproot, BTC accountIndex 由 wallet.worker setActiveAccountIndex 处理)
 *   EVM:   m/44'/60'/0'/0/{idx}
 *   SOL:   m/44'/501'/{idx}'/0'
 *   TRON:  m/44'/195'/{idx}'/0/0
 *   TON:   m/44'/607'/{idx}'
 *   COSMOS:m/44'/118'/{idx}'/0/0
 *   UTXO:  m/44'/{coinType}'/{idx}'/0/0
 */

import * as walletService from './local/walletService'
import * as evmService from './evm/evmService'
import * as solService from './sol/solService'
import * as tronService from './tron/tronService'
import * as tonService from './ton/tonService'
import * as cosmosService from './cosmos/cosmosService'
import * as utxoService from './utxo/utxoService'

// account-discovery 结果
export interface DiscoveredAccount {
  index: number
  addresses: MultiChainAddresses
  /** 任一链有非 0 余额 → true (用于 caller 决定是否加入 profile.accounts) */
  hasBalance: boolean
  /** 每条链的 native 余额数字 (BTC sats; EVM ETH wei→ ether 字符串; SOL lamports; TRON sun) */
  balances: {
    btc?: number       // sats
    eth?: number       // ether
    sol?: number       // SOL
    tron?: number      // TRX
  }
}

/** 多链 sub-account 地址 (一次派生 7 链 包括 BTC) */
export interface MultiChainAddresses {
  btc?: string
  evm?: string
  sol?: string
  tron?: string
  ton?: string
  cosmos?: string
  dogecoin?: string
  litecoin?: string
}

/** 派生指定 accountIndex 在所有解锁链上的地址 (不影响 active state). */
export async function deriveAllChainsAccountAddress(accountIndex: number): Promise<MultiChainAddresses> {
  const result: MultiChainAddresses = {}
  // 逐个调, 失败的链 swallow (未解锁 / 无助记词)
  await Promise.allSettled([
    walletService.deriveAccountAddress(accountIndex).then(r => { result.btc = r.address }).catch(() => {}),
    evmService.deriveAccountAddress(accountIndex).then(r => { result.evm = r.address }).catch(() => {}),
    solService.deriveAccountAddress(accountIndex).then(r => { result.sol = r.address }).catch(() => {}),
    tronService.deriveAccountAddress(accountIndex).then(r => { result.tron = r.address }).catch(() => {}),
    tonService.deriveAccountAddress(accountIndex).then(r => { result.ton = r.address }).catch(() => {}),
    cosmosService.deriveAccountAddress(accountIndex).then(r => { result.cosmos = r.address }).catch(() => {}),
    utxoService.deriveAccountAddress('dogecoin', accountIndex).then(r => { result.dogecoin = r.address }).catch(() => {}),
    utxoService.deriveAccountAddress('litecoin', accountIndex).then(r => { result.litecoin = r.address }).catch(() => {}),
  ])
  return result
}

/**
 * Account Discovery — 扫描 startIdx..maxIdx 的 sub-account 余额, 识别非 0 子账户.
 *
 * 实现:
 *   1. deriveAllChainsAccountAddress(idx) — 派生该 idx 在所有解锁链上的地址 (不影响 active)
 *   2. 并行查 BTC mempool / EVM eth_getBalance / SOL / TRON 余额
 *   3. 任一链 > 0 → hasBalance=true
 *
 * 限流: 每个 idx 内部各链 Promise.allSettled, idx 之间串行避免 RPC 限速.
 * caller (walletProfileStore) 拿到结果后决定 auto-add vs 弹 sheet 让用户选.
 */
export async function discoverActiveAccounts(startIdx = 1, maxIdx = 10): Promise<DiscoveredAccount[]> {
  const out: DiscoveredAccount[] = []
  for (let idx = startIdx; idx <= maxIdx; idx++) {
    const addresses = await deriveAllChainsAccountAddress(idx)
    if (!addresses.btc && !addresses.evm && !addresses.sol && !addresses.tron) {
      // 该 idx 没派生出任何地址 → 钱包没解锁/无助记词
      break
    }
    const balances: DiscoveredAccount['balances'] = {}
    let hasBalance = false
    await Promise.allSettled([
      addresses.btc
        ? walletService.getBalanceSats(addresses.btc).then(sats => {
            balances.btc = sats
            if (sats > 0) hasBalance = true
          }).catch(() => {})
        : Promise.resolve(),
      addresses.evm
        ? evmService.getBalance('ethereum', addresses.evm).then(b => {
            const v = parseFloat(b) || 0
            balances.eth = v
            if (v > 0) hasBalance = true
          }).catch(() => {})
        : Promise.resolve(),
      addresses.sol
        ? solService.getBalance(addresses.sol).then(lamports => {
            const sol = Number(lamports) / 1e9
            balances.sol = sol
            if (sol > 0) hasBalance = true
          }).catch(() => {})
        : Promise.resolve(),
      addresses.tron
        ? tronService.getBalance(addresses.tron).then(sun => {
            const trx = Number(sun) / 1e6
            balances.tron = trx
            if (trx > 0) hasBalance = true
          }).catch(() => {})
        : Promise.resolve(),
    ])
    out.push({ index: idx, addresses, hasBalance, balances })
  }
  return out
}

/** 切所有解锁链的 active accountIndex. 同步切完 worker 后, 顺便同步前端 chain stores 的 address ref. */
export async function setAllChainsActiveAccountIndex(accountIndex: number): Promise<MultiChainAddresses> {
  const result: MultiChainAddresses = {}
  // 收集每条链 worker 返回的 meta (有 address + pubkey)
  const evmMeta = { address: '', pubkey: '' }
  const solMeta = { address: '', pubkey: '' }
  const tronMeta = { address: '', pubkey: '' }
  const tonMeta = { address: '', pubkey: '' }
  const cosmosMeta = { address: '', pubkey: '' }
  const dogeMeta = { address: '', pubkey: '' }
  const ltcMeta = { address: '', pubkey: '' }

  await Promise.allSettled([
    walletService.setActiveAccountIndex(accountIndex).then(m => { result.btc = m.address }).catch(() => {}),
    evmService.setActiveAccountIndex(accountIndex).then(m => { result.evm = m.address; evmMeta.address = m.address; evmMeta.pubkey = m.pubkey }).catch(() => {}),
    solService.setActiveAccountIndex(accountIndex).then(m => { result.sol = m.address; solMeta.address = m.address; solMeta.pubkey = m.pubkey }).catch(() => {}),
    tronService.setActiveAccountIndex(accountIndex).then(m => { result.tron = m.address; tronMeta.address = m.address; tronMeta.pubkey = m.pubkey }).catch(() => {}),
    tonService.setActiveAccountIndex(accountIndex).then(m => { result.ton = m.address; tonMeta.address = m.address; tonMeta.pubkey = m.pubkey }).catch(() => {}),
    cosmosService.setActiveAccountIndex(accountIndex).then(m => { result.cosmos = m.address; cosmosMeta.address = m.address; cosmosMeta.pubkey = m.pubkey }).catch(() => {}),
    utxoService.setActiveAccountIndex('dogecoin', accountIndex).then(m => { result.dogecoin = m.address; dogeMeta.address = m.address; dogeMeta.pubkey = m.pubkey }).catch(() => {}),
    utxoService.setActiveAccountIndex('litecoin', accountIndex).then(m => { result.litecoin = m.address; ltcMeta.address = m.address; ltcMeta.pubkey = m.pubkey }).catch(() => {}),
  ])

  // ⚠ 关键 (+7 收尾): 同步前端 chain store 的 address/pubkey ref.
  // worker 内部已切 active accountIndex, 但 store 的 reactive address 是 unlock 时设的 — 不刷会显示旧地址.
  // 用 dynamic import 避免顶层循环依赖 (chain store ↔ walletAccountSync).
  try {
    if (evmMeta.address) {
      const { useEvmStore } = await import('@/stores/useEvmStore')
      const s = useEvmStore()
      s.address = evmMeta.address
      s.pubkey = evmMeta.pubkey
      s.balances = {}  // 旧地址余额清掉, 等下个 refresh
    }
    if (solMeta.address) {
      const { useSolStore } = await import('@/stores/useSolStore')
      const s = useSolStore()
      s.address = solMeta.address
      s.pubkey = solMeta.pubkey
      s.balance = '0'
      s.balanceLamports = 0n
    }
    if (tronMeta.address) {
      const { useTronStore } = await import('@/stores/useTronStore')
      const s = useTronStore()
      s.address = tronMeta.address
      s.pubkey = tronMeta.pubkey
      s.balance = '0'
      s.balanceSun = 0n
    }
    if (tonMeta.address) {
      const { useTonStore } = await import('@/stores/useTonStore')
      const s = useTonStore()
      s.address = tonMeta.address
      s.pubkey = tonMeta.pubkey
      s.balance = '0'
    }
    if (cosmosMeta.address) {
      const { useCosmosStore } = await import('@/stores/useCosmosStore')
      const s = useCosmosStore()
      s.address = cosmosMeta.address
      s.pubkey = cosmosMeta.pubkey
      s.balance = '0'
    }
    if (dogeMeta.address || ltcMeta.address) {
      const { useUtxoStore } = await import('@/stores/useUtxoStore')
      const s = useUtxoStore()
      if (dogeMeta.address) s.setChainState('dogecoin', { address: dogeMeta.address, pubkey: dogeMeta.pubkey, balance: '0' })
      if (ltcMeta.address) s.setChainState('litecoin', { address: ltcMeta.address, pubkey: ltcMeta.pubkey, balance: '0' })
    }
  } catch (e) {
    console.warn('[walletAccountSync] chain store sync failed:', e)
  }

  return result
}
