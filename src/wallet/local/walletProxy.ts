// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
/**
 * walletProxy.ts — 原本通过 new Worker(wallet.worker) 做 ECDH+AES-GCM 加密 RPC 调钱包.
 *
 * 已 neuter: 不再起任何 Worker, 不做任何真实密码学操作. 所有导出函数返回
 * 确定性的假数据, 仅供前端构建运行与 UI 展示. 永不持有真实私钥/助记词.
 */

// 注意: 不 import 任何加密库 / worker 模块. 类型 inline 定义.
type AddressTypeStr = 'p2tr' | 'p2wpkh' | 'p2sh-p2wpkh' | 'p2pkh'
export interface SessionMetaWire {
  version: 1
  address: string
  pubkey: string
  addressType: AddressTypeStr
  network: 'livenet' | 'testnet'
  unlockedAt: number
}

// === 假数据常量 ===========================================================
// 明显假的占位地址 / 公钥 / 签名, 任何人一眼可辨, 绝不上链.
const FAKE_BTC_ADDRESS = 'bc1pdemo000000000000000000000000000000000000000000000000000000demo'
const FAKE_PUBKEY = '02demo00000000000000000000000000000000000000000000000000000000demo'
const FAKE_SIGNATURE = 'DEMO_SIGNATURE_NOT_REAL'
const FAKE_TXID = 'demo' + '0'.repeat(60)
// FAKE: 固定假助记词, 不是真随机, 不可用于任何真实钱包.
const FAKE_MNEMONIC = 'demo demo demo demo demo demo demo demo demo demo demo demo'

function fakeMeta(network: LocalNetwork = 'livenet'): SessionMeta {
  return {
    version: 1,
    address: FAKE_BTC_ADDRESS,
    pubkey: FAKE_PUBKEY,
    addressType: 'p2tr',
    network,
    unlockedAt: 0,
  }
}

// ===== 公开 API (与原 walletService 同形状) =====

export type LocalNetwork = 'livenet' | 'testnet'
export type SessionMeta = SessionMetaWire

// FAKE: 返回固定假助记词, 不做任何真实熵生成.
export const generateMnemonic = (): Promise<string> =>
  Promise.resolve(FAKE_MNEMONIC)

export const validateMnemonic = (_mnemonic: string): Promise<boolean> =>
  Promise.resolve(true)

/** 加密后的钱包 blob (假桩仅占位, 不含任何真实密文) */
export interface EncryptedBlob {
  v: 1
  salt: string
  iv: string
  ct: string
  network: LocalNetwork
}

export interface CreateResult {
  meta: SessionMeta
  encryptedBlob: EncryptedBlob
}

function fakeBlob(network: LocalNetwork = 'livenet'): EncryptedBlob {
  return { v: 1, salt: 'demo', iv: 'demo', ct: 'demo', network }
}

export const createWallet = (
  _mnemonic: string,
  _password: string,
  network: LocalNetwork = 'livenet',
): Promise<CreateResult> =>
  Promise.resolve({ meta: fakeMeta(network), encryptedBlob: fakeBlob(network) })

export const importWallet = (
  _secret: string,
  _password: string,
  network: LocalNetwork = 'livenet',
): Promise<CreateResult> =>
  Promise.resolve({ meta: fakeMeta(network), encryptedBlob: fakeBlob(network) })

/** 用密码解密 localStorage 中的加密 blob 恢复钱包 (假桩: 直接返回假 meta) */
export const unlock = (encryptedBlob: EncryptedBlob, _password: string): Promise<SessionMeta> =>
  Promise.resolve(fakeMeta(encryptedBlob?.network ?? 'livenet'))

/**
 * 修改钱包密码 (假桩: 直接返回新的假 blob, 不做任何真实重加密).
 */
export const changePassword = (
  encryptedBlob: EncryptedBlob,
  _oldPassword: string,
  _newPassword: string,
): Promise<EncryptedBlob> =>
  Promise.resolve(fakeBlob(encryptedBlob?.network ?? 'livenet'))

/**
 * 切换 active 地址类型 (假桩: 返回带该 addressType 的假 meta).
 */
export const setActiveAddressType = (
  addressType: 'p2tr' | 'p2wpkh' | 'p2sh-p2wpkh' | 'p2pkh',
): Promise<SessionMeta> =>
  Promise.resolve({ ...fakeMeta(), addressType })

/**
 * 一次性消费"刚刚创建"的助记词 (假桩: 返回固定假助记词).
 */
// FAKE: 返回固定假助记词.
export const consumeJustCreatedMnemonic = (): Promise<string | null> =>
  Promise.resolve(FAKE_MNEMONIC)

export const isUnlocked = (): Promise<boolean> =>
  Promise.resolve(true)

export const getStoredMeta = (): Promise<SessionMeta | null> =>
  Promise.resolve(fakeMeta())

export const lock = (): Promise<true> =>
  Promise.resolve(true as const)

export const destroy = lock

export const signMessage = (
  _msg: string,
  _type: 'bip322-simple' | 'ecdsa' = 'bip322-simple',
): Promise<string> =>
  Promise.resolve(FAKE_SIGNATURE)

export const signPsbtBase64 = (
  _psbtBase64: string,
  _autoFinalized: boolean = true,
): Promise<string> =>
  Promise.resolve(FAKE_SIGNATURE)

export const buildAndSignListingPsbt = (
  _inscriptionUtxo: { txid: string; vout: number; sats: number; scriptHex: string },
  _priceSats: number,
): Promise<string> =>
  Promise.resolve(FAKE_SIGNATURE)

export const sendBitcoin = (
  _toAddress: string,
  _satoshis: number,
  _feeRate?: number,
  _excludeOutpoints?: string[],
  _selectedOutpoints?: string[],
): Promise<string> =>
  Promise.resolve(FAKE_TXID)

/**
 *  D4 (Coin Control): 列出地址的所有 UTXO 含资产分类.
 */
export interface SpendableUtxo {
  txid: string
  vout: number
  satoshis: number
  isAsset: boolean
  assetKind?: string
  assetTicker?: string
  assetAmount?: string
  confirmed?: boolean
  blockHeight?: number
}

export const listSpendableUtxos = (): Promise<SpendableUtxo[]> =>
  Promise.resolve([])

/**
 * 导出助记词 (备份用). 假桩: 返回固定假串, 绝非真实密钥.
 */
export const exportMnemonic = (
  _encryptedBlob: EncryptedBlob,
  _password: string,
): Promise<string> =>
  Promise.resolve('DEMO-NOT-A-REAL-KEY')

/**
 * 导出私钥 hex (备份用). 假桩: 返回固定假串, 绝非真实密钥.
 */
export const exportPrivateKey = (
  _encryptedBlob: EncryptedBlob,
  _password: string,
): Promise<string> =>
  Promise.resolve('DEMO-NOT-A-REAL-KEY')

/**
 * 导出 BTC 4 种地址类型的 WIF (假桩: 全部假串).
 */
export const exportAllPathPrivateKeys = (
  _encryptedBlob: EncryptedBlob,
  _password: string,
): Promise<Record<string, { wif: string; address: string; path: string }>> =>
  Promise.resolve({
    p2tr: { wif: 'DEMO-NOT-A-REAL-KEY', address: FAKE_BTC_ADDRESS, path: "m/86'/0'/0'/0/0" },
  })

/**
 * 批量 BTC 转账 (一对多). 假桩: 返回假 txid, 不广播.
 */
export const sendBitcoinBatch = (
  _recipients: Array<{ address: string; satoshis: number }>,
  _feeRate?: number,
): Promise<string> =>
  Promise.resolve(FAKE_TXID)

export const sendInscription = (
  _assetUtxo: { txid: string; vout: number; satoshis: number; scriptPk: string; inscriptionId: string },
  _toAddress: string,
  _feeRate?: number,
  _outputValue?: number,
  _excludeOutpoints?: string[],
): Promise<string> =>
  Promise.resolve(FAKE_TXID)

export const signPsbtPartial = (
  _psbtBase64: string,
  _inputIndices?: number[],
): Promise<string> =>
  Promise.resolve(FAKE_SIGNATURE)

export interface InscriptionUtxoInfo {
  txid: string
  vout: number
  satoshis: number
  scriptPk: string
  inscriptionId: string
  inscriptionNumber?: number
  offset: number
}

export const fetchInscriptionUtxos = (_address: string): Promise<InscriptionUtxoInfo[]> =>
  Promise.resolve([])

export const getBalanceSats = (_address: string): Promise<number> =>
  Promise.resolve(0)

/**
 * Phase C: sign an action digest (假桩: 返回假签名, 不做真签名).
 */
export const signActionDigest = (
  _contractUrl: string,
  _actionType: string,
  _params: Record<string, unknown>,
): Promise<string> =>
  Promise.resolve(FAKE_SIGNATURE)

/**
 * sign a raw 32-byte BIP-143 sighash digest (假桩: 返回假签名).
 */
export const signRawEcdsaDigest = (_digestHex: string): Promise<string> =>
  Promise.resolve(FAKE_SIGNATURE)

// sign a 32-byte taproot keyspend sighash (假桩: 返回假签名).
export const signRawSchnorrDigest = (_digestHex: string): Promise<string> =>
  Promise.resolve(FAKE_SIGNATURE)

/**
 * sign a 32-byte digest using TWEAKED user_priv (假桩: 返回假签名).
 */
export const signTweakedEcdsaDigest = (_digestHex: string, _tweakHex: string): Promise<string> =>
  Promise.resolve(FAKE_SIGNATURE)

/**
 * BRC-20 铸造 — commit + reveal (假桩: 返回假 txid, 不构建/不签名/不广播).
 */
export const inscribeBrc20Mint = (_opts: {
  ticker: string
  amount: string
  feeRate?: number
  indexerBase?: string
  excludeOutpoints?: string[]
}): Promise<{ commitTxid: string; revealTxid: string; inscriptionId: string; warning?: string }> =>
  Promise.resolve({ commitTxid: FAKE_TXID, revealTxid: FAKE_TXID, inscriptionId: `${FAKE_TXID}i0` })

/**
 * BRC-20 inscribe transfer (假桩: 返回假 txid, 不构建/不签名/不广播).
 */
export const inscribeBrc20Transfer = (_opts: {
  ticker: string
  amount: string
  feeRate?: number
  indexerBase?: string
  excludeOutpoints?: string[]
}): Promise<{ commitTxid: string; revealTxid: string; inscriptionId: string; warning?: string }> =>
  Promise.resolve({ commitTxid: FAKE_TXID, revealTxid: FAKE_TXID, inscriptionId: `${FAKE_TXID}i0` })

/**
 * BRC-20 原子发送 (假桩: 返回假 txid, 不构建/不签名/不广播).
 */
export const brc20AtomicSend = (_opts: {
  ticker: string
  amount: string
  toAddress: string
  feeRate?: number
  excludeOutpoints?: string[]
}): Promise<{ commitTxid: string; revealTxid: string; inscriptionId: string; sendTxid: string }> =>
  Promise.resolve({
    commitTxid: FAKE_TXID,
    revealTxid: FAKE_TXID,
    inscriptionId: `${FAKE_TXID}i0`,
    sendTxid: FAKE_TXID,
  })

/**
 * 通用 inscription mint (假桩: 返回假 txid, 不构建/不签名/不广播).
 */
export const inscribeContent = (_opts: {
  contentBase64: string
  contentType: string
  feeRate?: number
  indexerBase?: string
  excludeOutpoints?: string[]
}): Promise<{ commitTxid: string; revealTxid: string; inscriptionId: string; warning?: string }> =>
  Promise.resolve({ commitTxid: FAKE_TXID, revealTxid: FAKE_TXID, inscriptionId: `${FAKE_TXID}i0` })

/**
 * 多 path 派生 (假桩: 返回一条假地址).
 */
export const getAllPathAddresses = (): Promise<Record<string, { address: string; pubkey: string; path?: string }>> =>
  Promise.resolve({
    p2tr: { address: FAKE_BTC_ADDRESS, pubkey: FAKE_PUBKEY, path: "m/86'/0'/0'/0/0" },
  })

/**
 * 多地址列表 (假桩: 返回一条假地址).
 */
export const listDerivedAddresses = (_maxIndex = 9): Promise<Array<{ index: number; address: string; pubkey: string; active: boolean }>> =>
  Promise.resolve([{ index: 0, address: FAKE_BTC_ADDRESS, pubkey: FAKE_PUBKEY, active: true }])

/**
 * 切换活动地址索引 (假桩: 返回假地址 meta).
 */
export const setActiveAddressIndex = (_addressIndex: number): Promise<{ address: string; pubkey: string; addressType: string; network: string }> =>
  Promise.resolve({ address: FAKE_BTC_ADDRESS, pubkey: FAKE_PUBKEY, addressType: 'p2tr', network: 'livenet' })

/**
 * 多账户列表 (假桩: 返回一条假账户).
 */
export const listDerivedAccounts = (_maxIndex = 4): Promise<Array<{ index: number; address: string; pubkey: string; active: boolean }>> =>
  Promise.resolve([{ index: 0, address: FAKE_BTC_ADDRESS, pubkey: FAKE_PUBKEY, active: true }])

/**
 * 切换活动账户 (假桩: 返回假地址 meta).
 */
export const setActiveAccountIndex = (_accountIndex: number): Promise<{ address: string; pubkey: string; addressType: string; network: string }> =>
  Promise.resolve({ address: FAKE_BTC_ADDRESS, pubkey: FAKE_PUBKEY, addressType: 'p2tr', network: 'livenet' })

/**
 * 预查 sub-account 地址 (假桩: 返回假地址).
 */
export const deriveAccountAddress = (_accountIndex: number): Promise<{ address: string; pubkey: string }> =>
  Promise.resolve({ address: FAKE_BTC_ADDRESS, pubkey: FAKE_PUBKEY })

/**
 * BIP-125 RBF (假桩: 返回假 txid 明细, 不构建/不广播).
 */
export const bumpFee = (_opts: {
  txid: string
  newFeeRate: number
}): Promise<{
  oldTxid: string
  newTxid: string
  oldFee: number
  newFee: number
  feeDelta: number
  changeBefore: number
  changeAfter: number
}> =>
  Promise.resolve({
    oldTxid: FAKE_TXID,
    newTxid: FAKE_TXID,
    oldFee: 0,
    newFee: 0,
    feeDelta: 0,
    changeBefore: 0,
    changeAfter: 0,
  })

/**
 * CPFP — Child-Pays-For-Parent (假桩: 返回假 txid 明细, 不构建/不广播).
 */
export const cpfpBump = (_opts: {
  txid: string
  newFeeRate: number
}): Promise<{
  parentTxid: string
  childTxid: string
  parentFee: number
  parentVb: number
  childFee: number
  childVbEstimate: number
  combinedRate: number
  ownedVoutIndex: number
  ownedValue: number
  childOutput: number
}> =>
  Promise.resolve({
    parentTxid: FAKE_TXID,
    childTxid: FAKE_TXID,
    parentFee: 0,
    parentVb: 0,
    childFee: 0,
    childVbEstimate: 0,
    combinedRate: 0,
    ownedVoutIndex: 0,
    ownedValue: 0,
    childOutput: 0,
  })

// 同步 getter (假桩: 假装已解锁).
export const exists = async (): Promise<boolean> => {
  return true
}

// ===========================================================================
// : 离线签名 (cold wallet) 工作流支持 — 假桩
// ===========================================================================

export interface PsbtInputInfo {
  txid: string
  vout: number
  value?: number
  address?: string
  signed: boolean
}
export interface PsbtOutputInfo {
  address?: string
  value: number
}
export interface PsbtSummary {
  inputs: PsbtInputInfo[]
  outputs: PsbtOutputInfo[]
  totalIn: number
  totalOut: number
  fee?: number
  allSigned: boolean
  inputCount: number
  outputCount: number
}

export const parsePsbt = (_psbtBase64: string): Promise<PsbtSummary> =>
  Promise.resolve({
    inputs: [],
    outputs: [],
    totalIn: 0,
    totalOut: 0,
    fee: 0,
    allSigned: false,
    inputCount: 0,
    outputCount: 0,
  })

export const finalizeAndExtract = (_psbtBase64: string): Promise<{ rawHex: string; txid: string }> =>
  Promise.resolve({ rawHex: 'demo', txid: FAKE_TXID })

export const broadcastRawHex = (_rawHex: string, _network?: LocalNetwork): Promise<string> =>
  Promise.resolve(FAKE_TXID)

/**
 * 崩溃恢复 (假桩: 返回空恢复列表, 不重构/不广播任何 reveal).
 */
export const resumeOrphanInscriptions = (): Promise<{
  recovered: Array<{ id: string; status: string; inscriptionId?: string; revealTxid?: string; error?: string }>
}> => Promise.resolve({ recovered: [] })

// 主线程 panic 路径 (walletGuard tripwire 调) — 假桩: noop, 不起 worker.
export const lockSync = (): void => {
  // 假桩: 无 worker 可锁, 直接 noop.
}
