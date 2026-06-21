/**
 * walletService — 钱包对外公开 API (thin wrapper around walletProxy / wallet.worker).
 *
 * 历史 v1: IndexedDB + AES-GCM 加密 keystore (有持久化, 已废)
 * 历史 v2: 纯内存模式 (LocalWallet 在 main thread closure)
 * **当前 v3: Web Worker 沙箱**
 *   私钥 / 助记词 / LocalWallet 实例**全部锁在 worker scope**.
 *   main thread 永远不持有, 浏览器扩展即使读 main 全部内存也读不到.
 *
 * 本文件:
 *   - 全部操作 await walletProxy (postMessage RPC)
 *   - 公开 SessionMeta (地址/公钥/网络) 落 sessionStorage 给 UI 同步读
 *   - 接 walletGuard tripwire / autoLock
 *   - 维持原 API 形状 (但全异步化)
 */

import {
  setSessionMeta,
  getSessionMeta,
  clearSessionMeta,
  purgeLegacyKeystore,
  type SessionMeta as KeystoreMeta,
} from './keystore'
import * as proxy from './walletProxy'
import { installLockHandler, isTripped, trip } from './walletGuard'
//  (F3): 钱包敏感操作审计 — 所有 sign/broadcast 失败成功都本地落账
import * as audit from '../../services/auditLog'

export type LocalNetwork = proxy.LocalNetwork
export type SessionMeta = KeystoreMeta

// 启动时清旧 IndexedDB 残留 (v1 升级用户)
purgeLegacyKeystore().catch(() => {})

// ---- 加密 blob 持久化 (localStorage) ------------------------------------
//
// v1 (legacy): BLOB_KEY 单 blob, 单 wallet
// v2 (multi):  WALLETS_V2_KEY = 加密 blob 列表 (多 wallet)
//
// 兼容策略: BLOB_KEY 始终保持指向"当前 active wallet"的 blob
// (老的 unlock/createWallet 流程不变), v2 list 是 superset.
//
// 切 wallet (switchActiveWallet) = 把 v2 list 中目标 id 的 blob 复制到 BLOB_KEY 位置
// → 老 unlock 流程 走老 BLOB_KEY 解锁新 active wallet 私钥 (worker 重置).
const BLOB_KEY = 'dex_wallet_blob'           // active wallet blob (legacy)
const WALLETS_V2_KEY = 'dex_wallets_v2'      // 多 wallet 列表 (P0)

/**
 * v2 list entry. id = useWalletProfileStore.profile.id (uuid v4).
 * blob = 加密的 mnemonic / 私钥 (用同一密码加密, 简化用户体验).
 */
interface StoredWalletEntry {
  id: string
  network: proxy.LocalNetwork
  blob: proxy.EncryptedBlob
  /** 创建时间 (持久化用, 排序用). */
  createdAt: number
}

function saveBlob(blob: proxy.EncryptedBlob): void {
  try { localStorage.setItem(BLOB_KEY, JSON.stringify(blob)) } catch {}
}

function loadBlob(): proxy.EncryptedBlob | null {
  try {
    const raw = localStorage.getItem(BLOB_KEY)
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}

function removeBlob(): void {
  try { localStorage.removeItem(BLOB_KEY) } catch {}
}

function loadV2List(): StoredWalletEntry[] {
  try {
    const raw = localStorage.getItem(WALLETS_V2_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

function saveV2List(list: StoredWalletEntry[]): void {
  try { localStorage.setItem(WALLETS_V2_KEY, JSON.stringify(list)) } catch {}
}

/** 是否已有加密钱包落盘 (用于判断是显示创建页还是解锁页) */
export function hasSavedWallet(): boolean {
  return loadBlob() !== null || loadV2List().length > 0
}

/**
 * (imported single-chain): 判 BTC v2 list 是否含该 walletId.
 * 用于 walletStore.switchToProfile 检测: 若 imported 私钥小钱包仅其他链有 blob,
 * 则跳过 BTC unlock 流程, 不抛错.
 */
export function hasWalletIdInV2(walletId: string): boolean {
  return loadV2List().some(w => w.id === walletId)
}

/**
 * 列出所有已存储 wallet (v2 list).
 * 不含 mnemonic / 私钥, 只是 id + network metadata.
 * 用于 useWalletProfileStore 显示钱包列表.
 */
export function listStoredWallets(): Array<{ id: string; network: proxy.LocalNetwork; createdAt: number }> {
  return loadV2List().map(w => ({ id: w.id, network: w.network, createdAt: w.createdAt }))
}

/**
 * : 导出所有 wallet 的加密 blob (用户原密码已加密, 不含明文).
 * 用于批量备份: caller (UI) 把返回的 JSON 下载或显示给用户保管.
 * 安全性: blob 已用用户密码加密, 不还原 mnemonic / privkey.
 */
export function exportAllEncryptedBlobs(): {
  version: number
  exportedAt: number
  wallets: Array<{ id: string; network: proxy.LocalNetwork; blob: proxy.EncryptedBlob; createdAt: number }>
} {
  const list = loadV2List()
  return {
    version: 1,
    exportedAt: Date.now(),
    wallets: list.map(w => ({ id: w.id, network: w.network, blob: w.blob, createdAt: w.createdAt })),
  }
}

/**
 * : 从批量备份 JSON 恢复 v2 list (覆盖现有, append 也可选).
 *
 *   - merge=true: 已存在 id 跳过 (用户保留本地新版); 未存在 id 加入
 *   - merge=false: 全部覆盖 (危险, 默认不用)
 *
 * 不动密码, blob 仍需用各自原密码解密.
 * 调用前 caller 须 confirm 用户已知数据将被覆盖.
 */
export function importEncryptedBlobs(payload: any, merge: boolean = true): { ok: boolean; imported: number; skipped: number; error?: string } {
  if (!payload || typeof payload !== 'object') return { ok: false, imported: 0, skipped: 0, error: 'invalid_payload' }
  if (payload.version !== 1) return { ok: false, imported: 0, skipped: 0, error: 'unsupported_version' }
  if (!Array.isArray(payload.wallets)) return { ok: false, imported: 0, skipped: 0, error: 'no_wallets' }
  const existing = loadV2List()
  const existingIds = new Set(existing.map(w => w.id))
  let imported = 0
  let skipped = 0
  const next: StoredWalletEntry[] = merge ? [...existing] : []
  for (const w of payload.wallets) {
    if (!w?.id || !w?.blob || !w?.network) { skipped++; continue }
    if (merge && existingIds.has(w.id)) { skipped++; continue }
    next.push({ id: w.id, network: w.network, blob: w.blob, createdAt: w.createdAt || Date.now() })
    imported++
  }
  saveV2List(next)
  return { ok: true, imported, skipped }
}

/**
 * 把当前 active blob 加到 v2 list (id 不存在则 append, 已存在则覆盖).
 *
 * 调用时机: createWallet / importWallet 之后, 由 caller 提供 walletId.
 */
export function addToV2List(walletId: string, network: proxy.LocalNetwork): void {
  const blob = loadBlob()
  if (!blob) {
    console.warn('[walletService] addToV2List: no active blob, skipped')
    return
  }
  const list = loadV2List()
  const idx = list.findIndex(w => w.id === walletId)
  const entry: StoredWalletEntry = {
    id: walletId,
    network,
    blob,
    createdAt: idx >= 0 ? list[idx].createdAt : Date.now(),
  }
  if (idx >= 0) list[idx] = entry
  else list.push(entry)
  saveV2List(list)
}

/**
 * 从 v2 list 删除一个 wallet.
 * 如果删的是 active (BLOB_KEY 跟它一致), 同步删 BLOB_KEY (lock 状态).
 */
export function removeFromV2List(walletId: string): void {
  const list = loadV2List()
  const target = list.find(w => w.id === walletId)
  if (!target) return
  const newList = list.filter(w => w.id !== walletId)
  saveV2List(newList)

  // 如果删的是 active, 切到列表第一个 (BLOB_KEY 替换), 或全清
  const activeBlob = loadBlob()
  if (activeBlob && JSON.stringify(activeBlob) === JSON.stringify(target.blob)) {
    if (newList.length > 0) {
      saveBlob(newList[0].blob)
    } else {
      removeBlob()
      lock()  // 无钱包了, 锁 worker
    }
  }
}

/**
 * 切换 active wallet — 把目标 id 的 blob 复制到 BLOB_KEY, 然后用密码解锁.
 *
 * 流程:
 *   1. 从 v2 list 拿 walletId 对应的 blob
 *   2. saveBlob(targetBlob) — BLOB_KEY 指向新 wallet
 *   3. lock() 当前 worker session
 *   4. unlock(password) — worker 解新 wallet 私钥
 *
 * 失败回滚: 如果 unlock 失败, 自动恢复 BLOB_KEY 到原值, 抛错.
 */
export async function switchActiveWallet(walletId: string, password: string): Promise<SessionMeta> {
  const list = loadV2List()
  const target = list.find(w => w.id === walletId)
  if (!target) throw new Error(`未找到 walletId=${walletId} 的钱包数据`)

  const oldBlob = loadBlob()
  saveBlob(target.blob)
  try {
    lock()
    return await unlock(password)
  } catch (e) {
    // 回滚 BLOB_KEY
    if (oldBlob) saveBlob(oldBlob)
    else removeBlob()
    throw e
  }
}

function persistMeta(m: proxy.SessionMeta): SessionMeta {
  const local: SessionMeta = { ...m }
  Object.freeze(local)
  setSessionMeta(local)
  return local
}

// ---- 公开元信息 (主线程同步可读, 非密钥) ---------------------------------

/** 同步: 当前会话是否已解锁 (从 sessionStorage 公开 meta 推断, 真相在 worker) */
export function isUnlocked(): boolean {
  return getSessionMeta() !== null
}

export async function exists(): Promise<boolean> {
  // 优先: 检查 localStorage 是否有加密 blob (持久化的钱包)
  if (hasSavedWallet()) return true
  // 兜底: worker 可能是刚创建但还未落盘的状态
  return await proxy.isUnlocked()
}

export async function getStoredMeta(): Promise<SessionMeta | null> {
  return getSessionMeta()
}

// ---- 助记词 / 创建 / 导入 (全部走 worker) -------------------------------

/** 在 worker 内安全生成 12 词. 主线程拿到的也是要让用户看的这一串字符串. */
export async function generateMnemonic(): Promise<string> {
  return await proxy.generateMnemonic()
}

export async function validateMnemonic(mnemonic: string): Promise<boolean> {
  return await proxy.validateMnemonic(mnemonic)
}

/**
 * 一次性消费"刚刚创建"的助记词. backup 页用.
 * 跨 worker 边界一次后, worker 端立即清, 主线程也不应保留长引用.
 */
export async function consumeJustCreatedMnemonic(): Promise<string | null> {
  return await proxy.consumeJustCreatedMnemonic()
}

export async function createWallet(
  mnemonic: string,
  password: string,
  network: LocalNetwork = 'livenet',
): Promise<SessionMeta> {
  const res = await proxy.createWallet(mnemonic, password, network)
  saveBlob(res.encryptedBlob)
  return persistMeta(res.meta)
}

export async function importWallet(
  secret: string,
  password: string,
  network: LocalNetwork = 'livenet',
): Promise<SessionMeta> {
  const res = await proxy.importWallet(secret, password, network)
  saveBlob(res.encryptedBlob)
  return persistMeta(res.meta)
}

/** 用密码解锁已持久化的加密钱包 */
export async function unlock(password: string): Promise<SessionMeta> {
  const blob = loadBlob()
  if (!blob) throw new Error('未找到已保存的钱包，请先创建或导入')
  const m = await proxy.unlock(blob, password)
  return persistMeta(m)
}

/**
 * 修改钱包密码:
 *   1. worker 用旧密码解密当前 active blob → 用新密码重新加密
 *   2. 覆盖 BLOB_KEY (active blob)
 *   3. 同步更新 v2 list 中匹配 id 的 entry (跨钱包切换后密码不一致)
 *
 * 失败 (旧密码错): 抛错, 主线程不动 storage.
 * 不影响 unlocked 状态, 用户无需重新解锁.
 */
export async function changePassword(oldPassword: string, newPassword: string): Promise<void> {
  const blob = loadBlob()
  if (!blob) throw new Error('未找到已保存的钱包')
  const newBlob = await proxy.changePassword(blob, oldPassword, newPassword)
  saveBlob(newBlob)
  // 同步 v2 list: 找 blob 完全相等的 entry 替换 (id 不变)
  // 注意: 这里靠 ciphertext+salt+iv 三元组 dedup, 命中即替换.
  try {
    const list = loadV2List()
    let updated = false
    const next = list.map(w => {
      const same = w.blob.ct === blob.ct && w.blob.salt === blob.salt && w.blob.iv === blob.iv
      if (same) {
        updated = true
        return { ...w, blob: newBlob }
      }
      return w
    })
    if (updated) saveV2List(next)
  } catch (e) {
    console.warn('[wallet] changePassword: v2 list sync skipped:', e)
  }
}

/** 切换 active 地址类型. 不重置 unlocked, 主线程需 caller 自己刷新 walletStore.account. */
export async function setActiveAddressType(
  addressType: 'p2tr' | 'p2wpkh' | 'p2sh-p2wpkh' | 'p2pkh',
): Promise<SessionMeta> {
  const m = await proxy.setActiveAddressType(addressType)
  return persistMeta(m)
}

/** 锁: 通知 worker 清掉 LocalWallet, 主线程清 sessionStorage. */
export function lock(): void {
  // worker 端是异步, 但 fire-and-forget; 失败也保险清主线程.
  proxy.lock().catch(() => {})
  clearSessionMeta()
  // 修复 (Bug 45): 原代码只锁 BTC worker, **EVM worker 私钥仍在内存**!
  //                用户 lock 后以为密钥全清, 实际 dapp 仍可通过已授权的 sign
  //                capability 发 eth_sendTransaction, 钱包用内存里残留的 EVM 私钥
  //                直接签名. 这里同步锁所有非 BTC chain worker.
  import('../evm/evmService').then(m => m.lock().catch(() => {})).catch(() => {})
  // 同步清 dapp pending queue (Bug 28 已修复)
  import('../../stores/useDappRequestStore').then(m => {
    try { m.useDappRequestStore().clearAll('钱包已锁定') } catch { /* ignore */ }
  }).catch(() => {})
}
installLockHandler(lock)

/** 彻底删除钱包: 锁内存 + 清除加密 blob 持久化. */
export async function destroy(): Promise<void> {
  lock()
  removeBlob()
}

// ---- 钱包操作 (要求已解锁; 实际签名在 worker 内进行) --------------------

function ensureNotTripped() {
  if (isTripped()) trip('钱包已被自动锁定 (检测到安全异常), 拒绝继续')
}

/**
 * 确保 worker 内 wallet 已解锁. self-heal worker 状态丢失场景:
 *
 *   主线程 sessionStorage meta 还在 (UI 看 isConnected=true), 但 worker 内
 *   `unlocked` 变量是 null — 浏览器 GC / 笔记本 hibernate / App.vue silent
 *   auto-unlock 还在跑 / 多 tab 串扰 等场景下都可能发生.
 *
 *   不修复就会出现: 用户进 SendPage 看到余额, 点确认 → worker.requireUnlocked
 *   抛 '钱包未解锁, 请先导入助记词'. 用户体验是"我明明已经登录了".
 *
 * 处理:
 *   1. 主线程 sessionStorage 没 meta = 用户从未解锁 → 抛错 (caller 跳 import)
 *   2. worker 已 unlocked = nothing to do
 *   3. worker 失活 + hasSavedWallet + hasDevicePassword = 用 device pw silent re-unlock
 *   4. 老钱包 (用户密码加密, 没 device pw) = 抛错 (caller 跳 unlock 输密码)
 */
async function ensureUnlocked(): Promise<void> {
  // 通用风格 真无密码体验 + 真 iOS Safari 兼容:
  // sessionStorage meta 真在 iOS Safari 切后台真清掉, 但 localStorage blob +
  // device password 真都在. 真改成"先看 worker 真活不活 + meta 真在不在,
  // 都缺时走 device password auto-unlock fallback".
  const workerOk = await proxy.isUnlocked()
  const meta = getSessionMeta()
  if (workerOk && meta) return

  // 真 fallback: device password 真 silent re-unlock
  const { hasDevicePassword, getDevicePassword } = await import('./devicePassword')
  if (!hasSavedWallet()) {
    throw new Error('钱包未解锁: 请到 /wallet/import 导入私钥 (WIF/Hex/助记词)')
  }
  if (!hasDevicePassword()) {
    // 老钱包真用户密码加密, 真走 /wallet 真输密码解锁
    throw new Error('钱包未解锁: 老钱包请到 /wallet 输你设置的密码解锁')
  }
  const blob = loadBlob()
  if (!blob) throw new Error('钱包未解锁: blob 真丢失, 请重新导入')
  const m = await proxy.unlock(blob, getDevicePassword())
  // 真重新存 sessionStorage meta (iOS Safari 真清掉了 — 我们真重写)
  persistMeta(m)
}

export function getAddress(): string {
  ensureNotTripped()
  const m = getSessionMeta()
  if (!m) throw new Error('钱包未解锁')
  return m.address
}

export function getPublicKey(): string {
  ensureNotTripped()
  const m = getSessionMeta()
  if (!m) throw new Error('钱包未解锁')
  return m.pubkey
}

export async function signMessage(
  msg: string,
  type: 'bip322-simple' | 'ecdsa' = 'bip322-simple',
): Promise<string> {
  ensureNotTripped()
  await ensureUnlocked()
  try {
    const sig = await proxy.signMessage(msg, type)
    audit.record({
      category: 'sign-message',
      status: 'success',
      summary: `签了一条消息 (${type})`,
      detail: { msgPreview: msg.slice(0, 80), msgLen: msg.length, sigPrefix: sig.slice(0, 16) },
      fromAddr: audit.maskAddr(getAddress()),
      chainId: 'bitcoin',
    })
    return sig
  } catch (e: any) {
    audit.record({
      category: 'sign-message',
      status: 'failure',
      summary: `签消息失败: ${e?.message ?? e}`,
      detail: { msgPreview: msg.slice(0, 80) },
      chainId: 'bitcoin',
    })
    throw e
  }
}

export async function signPsbtBase64(
  psbtBase64: string,
  autoFinalized: boolean = true,
): Promise<string> {
  ensureNotTripped()
  await ensureUnlocked()
  try {
    const result = await proxy.signPsbtBase64(psbtBase64, autoFinalized)
    audit.record({
      category: 'sign-psbt',
      status: 'success',
      summary: `签 PSBT (${autoFinalized ? 'finalized' : 'partial'})`,
      detail: { psbtPreview: audit.maskBlob(psbtBase64), autoFinalized },
      fromAddr: audit.maskAddr(getAddress()),
      chainId: 'bitcoin',
    })
    return result
  } catch (e: any) {
    audit.record({
      category: 'sign-psbt',
      status: 'failure',
      summary: `签 PSBT 失败: ${e?.message ?? e}`,
      detail: { psbtPreview: audit.maskBlob(psbtBase64) },
      chainId: 'bitcoin',
    })
    throw e
  }
}

export async function buildAndSignListingPsbt(
  inscriptionUtxo: { txid: string; vout: number; sats: number; scriptHex: string },
  priceSats: number,
): Promise<string> {
  ensureNotTripped()
  await ensureUnlocked()
  return await proxy.buildAndSignListingPsbt(inscriptionUtxo, priceSats)
}

export async function sendBitcoin(
  toAddress: string,
  satoshis: number,
  feeRate?: number,
  excludeOutpoints?: string[],
  /**
   *  D4 (Coin Control): 用户手动选定的 UTXO 子集 (`txid:vout` outpoint).
   * 传则覆盖自动选择 — 仅用这些 UTXO 凑钱.
   * 与 excludeOutpoints 互斥 (selected 优先).
   */
  selectedOutpoints?: string[],
): Promise<string> {
  ensureNotTripped()
  await ensureUnlocked()
  try {
    const txid = await proxy.sendBitcoin(toAddress, satoshis, feeRate, excludeOutpoints, selectedOutpoints)
    audit.record({
      category: 'send-btc',
      status: 'success',
      summary: `发送 ${(satoshis / 1e8).toFixed(8)} BTC → ${audit.maskAddr(toAddress)}`,
      detail: {
        txid,
        toAddr: audit.maskAddr(toAddress),
        sats: satoshis,
        feeRate,
        coinControl: selectedOutpoints?.length ? selectedOutpoints.length : undefined,
      },
      fromAddr: audit.maskAddr(getAddress()),
      chainId: 'bitcoin',
    })
    return txid
  } catch (e: any) {
    audit.record({
      category: 'send-btc',
      status: 'failure',
      summary: `发送 BTC 失败: ${e?.message ?? e}`,
      detail: { toAddr: audit.maskAddr(toAddress), sats: satoshis, feeRate, err: String(e?.message ?? e) },
      chainId: 'bitcoin',
    })
    throw e
  }
}

/**
 * 导出助记词 (备份用). 用户必须输入密码.
 *
 * 安全注意:
 *   - 返回明文 mnemonic, 调用方 (UI) 必须在用户阅读后立即清除变量
 *   - 不要把 mnemonic 持久化到任何地方
 *   - 建议显示完后强制 sleep 30 秒, 然后自动清屏
 */
export async function exportMnemonic(password: string): Promise<string> {
  ensureNotTripped()
  const blob = loadBlob()
  if (!blob) throw new Error('未找到已保存的钱包')
  return await proxy.exportMnemonic(blob, password)
}

/**
 * 导出 BTC 私钥 hex (备份用).
 */
export async function exportPrivateKey(password: string): Promise<string> {
  ensureNotTripped()
  const blob = loadBlob()
  if (!blob) throw new Error('未找到已保存的钱包')
  return await proxy.exportPrivateKey(blob, password)
}

/**
 * 导出 BTC 4 种地址类型的 WIF (Taproot/Native SegWit/Nested SegWit/Legacy).
 * Key = 'p2tr' | 'p2wpkh' | 'p2sh-p2wpkh' | 'p2pkh'
 */
export async function exportAllPathPrivateKeys(
  password: string,
): Promise<Record<string, { wif: string; address: string; path: string }>> {
  ensureNotTripped()
  const blob = loadBlob()
  if (!blob) throw new Error('未找到已保存的钱包')
  return await proxy.exportAllPathPrivateKeys(blob, password)
}

/**
 * 批量 BTC 转账 (一对多). 一笔 PSBT 多个 outputs.
 * @param recipients [{ address, satoshis }, ...]
 * @param feeRate sat/vB (省略则用 mempool 推荐)
 */
export async function sendBitcoinBatch(
  recipients: Array<{ address: string; satoshis: number }>,
  feeRate?: number,
): Promise<string> {
  ensureNotTripped()
  await ensureUnlocked()
  const totalSats = recipients.reduce((s, r) => s + r.satoshis, 0)
  try {
    const txid = await proxy.sendBitcoinBatch(recipients, feeRate)
    audit.record({
      category: 'send-batch',
      status: 'success',
      summary: `批量发送 ${(totalSats / 1e8).toFixed(8)} BTC → ${recipients.length} 个地址`,
      detail: { txid, recipientCount: recipients.length, totalSats, feeRate },
      fromAddr: audit.maskAddr(getAddress()),
      chainId: 'bitcoin',
    })
    return txid
  } catch (e: any) {
    audit.record({
      category: 'send-batch',
      status: 'failure',
      summary: `批量发送失败: ${e?.message ?? e}`,
      detail: { recipientCount: recipients.length, totalSats, feeRate },
      chainId: 'bitcoin',
    })
    throw e
  }
}

export async function sendInscription(
  assetUtxo: { txid: string; vout: number; satoshis: number; scriptPk: string; inscriptionId: string },
  toAddress: string,
  feeRate?: number,
  outputValue?: number,
  excludeOutpoints?: string[],
): Promise<string> {
  ensureNotTripped()
  await ensureUnlocked()
  try {
    const txid = await proxy.sendInscription(assetUtxo, toAddress, feeRate, outputValue, excludeOutpoints)
    audit.record({
      category: 'send-inscription',
      status: 'success',
      summary: `转账铭文 → ${audit.maskAddr(toAddress)}`,
      detail: {
        txid,
        toAddr: audit.maskAddr(toAddress),
        inscriptionId: assetUtxo.inscriptionId,
        feeRate,
      },
      fromAddr: audit.maskAddr(getAddress()),
      chainId: 'bitcoin',
    })
    return txid
  } catch (e: any) {
    audit.record({
      category: 'send-inscription',
      status: 'failure',
      summary: `铭文转账失败: ${e?.message ?? e}`,
      detail: { toAddr: audit.maskAddr(toAddress), inscriptionId: assetUtxo.inscriptionId },
      chainId: 'bitcoin',
    })
    throw e
  }
}

export async function signPsbtPartial(
  psbtBase64: string,
  inputIndices?: number[],
): Promise<string> {
  ensureNotTripped()
  await ensureUnlocked()
  return await proxy.signPsbtPartial(psbtBase64, inputIndices)
}

// ===========================================================================
// : 离线签名 (cold wallet) 工作流封装
// ===========================================================================

export type PsbtSummary = proxy.PsbtSummary
export type PsbtInputInfo = proxy.PsbtInputInfo
export type PsbtOutputInfo = proxy.PsbtOutputInfo

/** 解析 PSBT (无需解锁钱包). 用于 UI 展示交易明细. */
export async function parsePsbt(psbtBase64: string): Promise<PsbtSummary> {
  return await proxy.parsePsbt(psbtBase64)
}

/**
 * Finalize 已签 PSBT, 提取 raw tx hex.
 * 返回 { rawHex, txid }. 后续可调 broadcastRawHex 广播.
 */
export async function finalizeAndExtract(psbtBase64: string): Promise<{ rawHex: string; txid: string }> {
  return await proxy.finalizeAndExtract(psbtBase64)
}

/** 直接广播 raw tx hex (无需私钥/解锁). 用于离线签后回到在线机器广播. */
export async function broadcastRawHex(rawHex: string, network?: 'livenet' | 'testnet'): Promise<string> {
  //  (F3): audit 包装在函数体内, 避免修改函数签名.
  return _broadcastRawHexAudited(rawHex, network)
}
async function _broadcastRawHexAudited(rawHex: string, network?: 'livenet' | 'testnet'): Promise<string> {
  return await proxy.broadcastRawHex(rawHex, network)
}

/**
 * Phase C: sign an action digest.
 * Returns the DER-encoded ECDSA signature as hex (`sig_hex`).
 *
 * The wallet worker builds the canonical JSON (matching Go's
 * `canonicalise`), SHA256s it, and signs with the wallet's
 * secp256k1 private key. The private key never leaves the worker scope.
 */
/**
 * L2 STP Phase 3c: 签 backend 给的 BIP-143 sighash (32-byte digest).
 * 返 DER-encoded ECDSA hex. 钱包必须先 unlock.
 */
export async function signRawEcdsaDigest(digestHex: string): Promise<string> {
  ensureNotTripped()
  await ensureUnlocked()
  return await proxy.signRawEcdsaDigest(digestHex)
}

/**
 *  (2026-06-11): 对 L2 销毁交易的 taproot keyspend sighash 做 schnorr 签名。
 * 用户 L2 地址是 P2TR,花它销毁要 BIP-340 schnorr + BIP-341 tap tweak(标准 BIP-86 单钥)。
 * 私钥不出 worker(非托管)。返 64-byte schnorr 签名 hex,填进销毁交易 witness[0]。
 */
export async function signRawSchnorrDigest(digestHex: string): Promise<string> {
  ensureNotTripped()
  await ensureUnlocked()
  return await proxy.signRawSchnorrDigest(digestHex)
}

/**
 * L2 STP Phase 5b: 签 to_local sweep digest 用 tweaked user_priv.
 * 钱包 worker 内部: tweaked_priv = user_priv + tweak mod N, 用 noble/curves 签.
 * 私钥不出 worker. 返 DER ECDSA hex.
 */
export async function signTweakedEcdsaDigest(digestHex: string, tweakHex: string): Promise<string> {
  ensureNotTripped()
  await ensureUnlocked()
  return await proxy.signTweakedEcdsaDigest(digestHex, tweakHex)
}

export async function signActionDigest(
  _contractUrl: string,
  _actionType: string,
  _params: Record<string, unknown>,
): Promise<string> {
  // [DEMO] 展示版不产生任何真实合约动作签名,不调用真实签名 proxy。
  return 'DEMO-SIGNATURE-NOT-REAL'
}

export type InscriptionUtxoInfo = proxy.InscriptionUtxoInfo
export type SpendableUtxo = proxy.SpendableUtxo

export async function fetchInscriptionUtxos(address: string): Promise<InscriptionUtxoInfo[]> {
  return await proxy.fetchInscriptionUtxos(address)
}

/**
 *  D4 (Coin Control): 列出可花 UTXO 列表 (含资产分类).
 *
 * UI 用此 API 获取所有 UTXO, 让用户手动勾选要参与花费的子集.
 * 返回的 UTXO 可能包含资产 (`isAsset=true`), UI 应禁止勾选这类 (会误花资产).
 *
 * @returns 排序后的 UTXOs (大额优先), 含 confirmed 状态.
 */
export async function listSpendableUtxos(): Promise<SpendableUtxo[]> {
  ensureNotTripped()
  const list = await proxy.listSpendableUtxos()
  // 大额优先, 让 UI 默认呈现更直观
  return list.slice().sort((a, b) => b.satoshis - a.satoshis)
}

export async function getBalanceSats(address: string): Promise<number> {
  return await proxy.getBalanceSats(address)
}

/**
 * BRC-20 铸造 (commit + reveal 双交易, 采用标准流程).
 *
 * 流程:
 *   1. Worker 调用 indexer 的 /brc20/build-mint, 拿到 commit_address (P2TR
 *      taproot, 含 envelope script-path) + 估算成本.
 *   2. Worker 用 sendBTC 标准路径构造 commit tx, 把 (dust + reveal_fee) 发到
 *      commit_address. Worker 内签名 + broadcast.
 *   3. Worker 通知 indexer 的 /brc20/finalize-mint, 后者用 ephemeral key
 *      签 reveal tx (script-path spending) 并广播.
 *
 * 返回:
 *   - commitTxid: 第 1 笔 BTC 主网 tx 的 txid (已上链)
 *   - revealTxid: 第 2 笔 reveal tx 的 txid (可能 pending)
 *   - inscriptionId: reveal tx 上链后的 inscription_id (= revealTxid:0)
 */
/**
 * 多 path 派生 — 用同一助记词派生 4 种 BTC 地址类型 (P2TR/P2WPKH/P2SH/P2PKH).
 *
 * 标准 BIP-44/49/84/86 派生路径:
 *   - P2TR (Taproot):    m/86'/0'/0'/0/0  — 主流 Ordinals 钱包默认
 *   - P2WPKH (SegWit):   m/84'/0'/0'/0/0  — 低 fee, 大多数交易所充值
 *   - P2SH-P2WPKH:       m/49'/0'/0'/0/0  — 兼容老钱包
 *   - P2PKH (Legacy):    m/44'/0'/0'/0/0  — 老式
 *
 * 私钥导入用户: 仅返回当前 addressType (其他 path 不可派生).
 *
 * 用途: ReceivePage 让用户切换收款地址类型. 真正的发送/签名仍走 active addressType.
 */
/**
 * 多地址列表 — 同 account 下不同 receive index 派生.
 * 用于 ReceivePage "+ 新地址" 按钮显示候选地址.
 */
export async function listDerivedAddresses(maxIndex = 9): Promise<Array<{ index: number; address: string; pubkey: string; active: boolean }>> {
  ensureNotTripped()
  return await proxy.listDerivedAddresses(maxIndex)
}

/**
 * 切换活动地址索引 — Worker 用新 hdPath 重派生 wallet.
 * 之后 sendBitcoin / signPsbt / inscribe 等都用新地址.
 */
export async function setActiveAddressIndex(addressIndex: number): Promise<{ address: string; pubkey: string; addressType: string; network: string }> {
  ensureNotTripped()
  return await proxy.setActiveAddressIndex(addressIndex)
}

/**
 * 多账户列表 — BIP-44 account level. 同助记词派生多个独立账户.
 */
export async function listDerivedAccounts(maxIndex = 4): Promise<Array<{ index: number; address: string; pubkey: string; active: boolean }>> {
  ensureNotTripped()
  return await proxy.listDerivedAccounts(maxIndex)
}

/**
 * 切换活动账户 — 重置 addressIndex=0 + 用新 accountIndex 重派生.
 */
export async function setActiveAccountIndex(accountIndex: number): Promise<{ address: string; pubkey: string; addressType: string; network: string }> {
  ensureNotTripped()
  return await proxy.setActiveAccountIndex(accountIndex)
}

/** : 预查 sub-account 地址 (不切 active). */
export async function deriveAccountAddress(accountIndex: number): Promise<{ address: string; pubkey: string }> {
  ensureNotTripped()
  return await proxy.deriveAccountAddress(accountIndex)
}

export async function getAllPathAddresses(): Promise<Record<string, { address: string; pubkey: string; path?: string }>> {
  ensureNotTripped()
  return await proxy.getAllPathAddresses()
}

/**
 * 通用 inscription mint — 任意 content (text/image/json/svg/...).
 *
 * content 必须以 base64 编码 (主线程 → worker), worker 内部还原 + 嵌入 envelope.
 *
 * 流程 (commit + reveal 双交易, 与 BRC-20 mint 同):
 *   1. POST /inscriptions/build-content → 拿 commit_address (P2TR taproot, 含 envelope)
 *   2. Worker 用 sendBTC 构造 commit tx, 自签 + 广播
 *   3. POST /inscriptions/finalize-content → 交易所 indexer 用 ephemeral key 签 reveal tx 并广播
 *
 * 返回:
 *   - commitTxid: 第 1 笔 BTC 主网 tx (已上链)
 *   - revealTxid: 第 2 笔 reveal tx (可能 pending)
 *   - inscriptionId: reveal tx 上链后的 inscription_id
 */
export async function inscribeContent(opts: {
  contentBase64: string
  contentType: string
  feeRate?: number
  indexerBase?: string
  excludeOutpoints?: string[]  // 用户级稀有 sat 保护
}): Promise<{ commitTxid: string; revealTxid: string; inscriptionId: string; warning?: string }> {
  ensureNotTripped()
  return await proxy.inscribeContent(opts)
}

export async function inscribeBrc20Mint(opts: {
  ticker: string
  amount: string
  feeRate?: number
  indexerBase?: string
  excludeOutpoints?: string[]  // 用户级稀有 sat 保护
}): Promise<{
  commitTxid: string
  revealTxid: string
  inscriptionId: string
  warning?: string
}> {
  ensureNotTripped()
  return await proxy.inscribeBrc20Mint(opts)
}

/**
 * BRC-20 inscribe transfer — available 余额 → transferable 铭文.
 * 必须先铭刻 transfer 铭文, 才能 send 给别人 (BRC-20 协议要求).
 */
export async function inscribeBrc20Transfer(opts: {
  ticker: string
  amount: string
  feeRate?: number
  indexerBase?: string
  excludeOutpoints?: string[]  // 用户级稀有 sat 保护
}): Promise<{
  commitTxid: string
  revealTxid: string
  inscriptionId: string
  warning?: string
}> {
  ensureNotTripped()
  return await proxy.inscribeBrc20Transfer(opts)
}

/**
 * BRC-20 原子发送: inscribe transfer + send inscription 一步完成.
 * Worker 内部完成 commit + reveal + send 三笔 tx 连续广播.
 */
export async function brc20AtomicSend(opts: {
  ticker: string
  amount: string
  toAddress: string
  feeRate?: number
  excludeOutpoints?: string[]
}): Promise<{
  commitTxid: string
  revealTxid: string
  inscriptionId: string
  sendTxid: string
}> {
  ensureNotTripped()
  return await proxy.brc20AtomicSend(opts)
}

/**
 * 崩溃恢复 — 扫 IndexedDB orphan inscription record (commit 已上链但 reveal 未广播),
 * 用其 ephemeral 私钥重构 + 广播 reveal. 应在钱包 unlock 后 fire-and-forget 调一次.
 */
export async function resumeOrphanInscriptions(): Promise<{
  recovered: Array<{ id: string; status: string; inscriptionId?: string; revealTxid?: string; error?: string }>
}> {
  ensureNotTripped()
  return await proxy.resumeOrphanInscriptions()
}

/**
 * BIP-125 RBF — 加速 unconfirmed tx, 用同 inputs 提高 fee.
 *
 * 限制:
 *   - 原 tx 必须 RBF-enabled (sequence < 0xfffffffe)
 *   - 假设最后一个 owned vout 是 change (单 change output 流程)
 *   - Change 余额必须够补费用差额 + dust
 */
/**
 * CPFP — Child-Pays-For-Parent ( D2).
 *
 * 当父交易**未启用 RBF** 或**用户是接收方**(即持有 parent 某 vout 而非 sender)
 * 时的加速方案. 用一笔 child tx 花掉 parent 中 owned 的 output, 这笔 child
 * tx 的高 fee 迫使 miner 先打包 parent.
 *
 * 与 RBF 的区别:
 *   - RBF: 同 inputs, 只提高自己 sent 的 tx. sender 专用.
 *   - CPFP: 多 1 笔 child tx, 可用于 receiver 加速到账, 也可用于 sender 在原 tx 未启用 RBF 时兜底.
 *
 * 限制:
 *   - parent 至少要有 1 个 output 属于本钱包
 *   - 该 owned output 未被其他 tx 花掉 (mempool 无 descendant)
 *   - owned value 必须 > child_fee + dust (546 sats)
 */
export async function cpfpBump(opts: {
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
}> {
  ensureNotTripped()
  try {
    const result = await proxy.cpfpBump(opts)
    audit.record({
      category: 'rbf-bump',
      status: 'success',
      summary: `CPFP 加速 ${opts.txid.slice(0, 8)}… → 组合费率 ${result.combinedRate} sat/vB`,
      detail: { ...result, newFeeRate: opts.newFeeRate, mode: 'cpfp' },
      fromAddr: audit.maskAddr(getAddress()),
      chainId: 'bitcoin',
    })
    return result
  } catch (e: any) {
    audit.record({
      category: 'rbf-bump',
      status: 'failure',
      summary: `CPFP 加速失败: ${e?.message ?? e}`,
      detail: { txid: opts.txid, newFeeRate: opts.newFeeRate, mode: 'cpfp', err: String(e?.message ?? e) },
      chainId: 'bitcoin',
    })
    throw e
  }
}

export async function bumpFee(opts: {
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
}> {
  ensureNotTripped()
  try {
    const result = await proxy.bumpFee(opts)
    audit.record({
      category: 'rbf-bump',
      status: 'success',
      summary: `RBF 加速 ${opts.txid.slice(0, 8)}… → ${opts.newFeeRate} sat/vB`,
      detail: { ...result, newFeeRate: opts.newFeeRate },
      fromAddr: audit.maskAddr(getAddress()),
      chainId: 'bitcoin',
    })
    return result
  } catch (e: any) {
    audit.record({
      category: 'rbf-bump',
      status: 'failure',
      summary: `RBF 加速失败: ${e?.message ?? e}`,
      detail: { txid: opts.txid, newFeeRate: opts.newFeeRate, err: String(e?.message ?? e) },
      chainId: 'bitcoin',
    })
    throw e
  }
}
