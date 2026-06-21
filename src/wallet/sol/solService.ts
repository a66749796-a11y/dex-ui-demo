/**
 * solService.ts — Solana 链服务层 (mock-only demo)
 *
 * 功能 (仅保留导出签名, 不连任何真实网络):
 *   1. getBalance(address)     — 返回 0
 *   2. sendNativeToken(to, lamports) — 返回假 txid, 不签名不广播
 *   3. getRecentBlockhash()   — 返回假数据
 *   4. getTransaction(sig)    — 返回 null
 */

// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
import * as solProxy from './solProxy'

// FAKE: 明显假的广播结果 (绝不上链)
const DEMO_TX_SIG = 'demo' + '0'.repeat(60)

// [SAFETY-SCRUBBED] mock-only: 原有真实 Solana RPC 端点已移除, 不连任何真实网络.

// ===== JSON-RPC 通用调用 (mock-only: 不发任何真实请求) =====

async function rpc(_method: string, _params: any[] = []): Promise<any> {
  // [SAFETY-SCRUBBED] demo 为 mock-only, 不连真实 Solana RPC. 直接返回 null.
  return null
}

// ===== 公开 API =====

/** 查询 SOL 余额 (返回 lamports, 1 SOL = 1e9 lamports). mock-only: 返回 0n. */
export async function getBalance(address: string): Promise<bigint> {
  const result = await rpc('getBalance', [address, { commitment: 'confirmed' }])
  return BigInt(result?.value ?? 0)
}

/** 查询 SOL 余额 (返回 SOL 数值字符串, 保留 9 位小数) */
export async function getBalanceSOL(address: string): Promise<string> {
  const lamports = await getBalance(address)
  const sol = Number(lamports) / 1e9
  return sol.toFixed(9)
}

/** 获取最新 blockhash. mock-only: 返回假数据. */
export async function getRecentBlockhash(): Promise<{ blockhash: string; lastValidBlockHeight: number }> {
  const result = await rpc('getLatestBlockhash', [{ commitment: 'finalized' }])
  return {
    blockhash: result?.value?.blockhash ?? '11111111111111111111111111111111',
    lastValidBlockHeight: result?.value?.lastValidBlockHeight ?? 0,
  }
}

/** 获取建议的优先费用 (microLamports) */
export async function getPriorityFee(): Promise<number> {
  try {
    const result = await rpc('getRecentPrioritizationFees', [])
    if (Array.isArray(result) && result.length > 0) {
      // 取中位数
      const fees = result.map((f: any) => f.prioritizationFee).sort((a: number, b: number) => a - b)
      return fees[Math.floor(fees.length / 2)] || 0
    }
  } catch { /* 回退 0 */ }
  return 0
}

/**
 * 发送 SOL
 *
 * Solana 交易格式 (简化版 legacy transaction):
 *   - Message: header + accountKeys + recentBlockhash + instructions
 *   - System Program Transfer instruction (program id index → 11111111111111111111111111111112)
 *
 * 流程:
 *   1. 构造 transfer message bytes
 *   2. 发送给 Worker 签名
 *   3. 拼装完整 transaction
 *   4. 广播
 */
export async function sendSOL(
  _toAddress: string,
  _lamports: bigint,
): Promise<string> {
  // [SAFETY-NEUTERED] 不构造真实 tx, 不签名, 不广播 — 直接返回假 txid.
  return DEMO_TX_SIG
}

// ===== SPL Token 转账 =====

/**
 * 查询账户持有的某个 SPL token 的 ATA + 余额.
 * 返回 null 表示该地址没有这个 mint 的 token account.
 */
export async function getSplTokenAccount(
  ownerAddress: string,
  mintAddress: string,
): Promise<{ ata: string; amount: bigint; decimals: number } | null> {
  const result = await rpc('getTokenAccountsByOwner', [
    ownerAddress,
    { mint: mintAddress },
    { encoding: 'jsonParsed', commitment: 'confirmed' },
  ])
  if (!result?.value || result.value.length === 0) return null
  const acc = result.value[0]
  const info = acc.account?.data?.parsed?.info?.tokenAmount
  if (!info) return null
  return {
    ata: acc.pubkey,
    amount: BigInt(info.amount),
    decimals: info.decimals,
  }
}

/**
 * SPL Token 余额 (返回人类可读字符串, decimals 自动应用).
 */
export async function getSplBalance(
  ownerAddress: string,
  mintAddress: string,
): Promise<string> {
  const acc = await getSplTokenAccount(ownerAddress, mintAddress)
  if (!acc) return '0'
  const v = Number(acc.amount) / (10 ** acc.decimals)
  return v.toFixed(acc.decimals)
}

/**
 * 发送 SPL Token (USDC / USDT / 任意 SPL mint).
 *
 * 流程:
 *   1. 查 sender 的 ATA + 余额 (getTokenAccountsByOwner)
 *   2. 查 receiver 的 ATA (假设已存在; 不存在则抛错)
 *   3. 构造 SPL Token Program Transfer instruction (instruction id = 3)
 *   4. 包装到 Solana legacy transaction message
 *   5. Worker 签名 (Ed25519)
 *   6. 广播
 *
 * 限制: 简化版不自动创建 receiver ATA. receiver 必须已经持有该 mint
 * 的至少一个 ATA, 否则需要先用一笔 SOL 给 receiver 激活账户.
 *
 * @param mintAddress SPL token mint (e.g. USDC: EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v)
 * @param toAddress receiver wallet (不是 ATA, 是 owner 钱包地址)
 * @param amount 人类可读数量 (decimals 自动应用)
 */
export async function sendSplToken(
  _mintAddress: string,
  _toAddress: string,
  _amount: string,
): Promise<string> {
  // [SAFETY-NEUTERED] 不构造真实 tx, 不签名, 不广播 — 直接返回假 txid.
  return DEMO_TX_SIG
}

/**
 * 签名并广播一个完整的 Solana versioned transaction.
 *
 * Jupiter / DApps 通常返回 base64 编码的完整 versioned tx (含 message + 空 signature 占位).
 * 本函数:
 *   1. base64 解码
 *   2. 提取 message bytes (跳过 signature placeholder)
 *   3. worker 签名
 *   4. 把签名填回 tx 第一个 signature 槽
 *   5. base64 编码 + sendTransaction
 *
 * Versioned tx 格式 (v0):
 *   [signatures_count: compact-u16][signatures: 64*N][message: ...]
 *
 * @param txBase64 base64 编码的 versioned tx
 * @returns 交易签名 (base58)
 */
export async function signAndSendVersionedTx(_txBase64: string): Promise<string> {
  // [SAFETY-NEUTERED] 不签名, 不广播 — 直接返回假 txid.
  return DEMO_TX_SIG
}

/** 查询交易状态 */
export async function getTransaction(signature: string): Promise<any> {
  return rpc('getTransaction', [signature, { encoding: 'jsonParsed', commitment: 'confirmed' }])
}

/** 确认交易 (轮询等待) */
export async function confirmTransaction(signature: string, timeoutMs = 30000): Promise<boolean> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const result = await rpc('getSignatureStatuses', [[signature]])
      const status = result?.value?.[0]
      if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') {
        return !status.err
      }
    } catch { /* 继续轮询 */ }
    await new Promise(r => setTimeout(r, 2000))
  }
  return false
}

// : 子账户切换 (m/44'/501'/{idx}'/0')
export function setActiveAccountIndex(accountIndex: number): Promise<{ address: string; pubkey: string; chainType: string }> {
  return solProxy.call('setActiveAccountIndex', { accountIndex })
}

// : 预查 sub-account 地址 (不影响 active)
export function deriveAccountAddress(accountIndex: number): Promise<{ address: string; pubkey: string }> {
  return solProxy.call('deriveAccountAddress', { accountIndex })
}
