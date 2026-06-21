/**
 * ledgerService.ts — Ledger 硬件钱包接入 (BTC App)
 *
 * 状态: 骨架完工, 启用需要安装 @ledgerhq 包:
 *   pnpm add @ledgerhq/hw-app-btc @ledgerhq/hw-transport-webhid
 *
 * 启用后功能:
 *   - WebHID 连接 Ledger Nano S/Plus/X (Chrome/Edge ≥ 89 + macOS Catalina+)
 *   - 派生 BTC 地址 (P2TR Taproot / P2WPKH SegWit)
 *   - PSBT 签名 (用户在 Ledger 屏幕确认每个 input/output)
 *   - 与钱包 PSBT 流共用 (sendBitcoin / sendInscription / 通道撮合都可用 Ledger)
 *
 * 设计:
 *   - dynamic import 防止未装包时 build 失败
 *   - 检测 navigator.hid 兼容性 (WebHID API 必需)
 *   - Transport 单例复用 (避免重复 requestDevice)
 *   - 所有签名走 user-confirm-on-device, 私钥永不暴露浏览器
 *
 * 安全模型:
 *   - Ledger 设备 = 硬件安全模块, 私钥永不出 secure element
 *   - SPA 仅看到公钥 + 签名结果
 *   - 用户在 Ledger 屏幕看到 amount + 接收方地址 防中间人攻击
 */

let transportSingleton: any = null
let btcAppSingleton: any = null

export interface LedgerCapability {
  available: boolean
  reason?: string
}

/** 检查浏览器 + 包 是否支持. */
export function checkLedgerSupport(): LedgerCapability {
  if (typeof navigator === 'undefined') return { available: false, reason: '非浏览器环境' }
  if (!('hid' in navigator)) {
    return {
      available: false,
      reason: 'WebHID API 不可用 (需要 Chrome / Edge 89+, macOS Catalina+ 或 Windows 10+)',
    }
  }
  return { available: true }
}

/** 连接 Ledger 设备 (会弹浏览器原生 device picker). */
export async function connectLedger(): Promise<{ deviceName: string; productId: number }> {
  // [SAFETY-SCRUBBED] mock-only demo: 绝不连接真实 Ledger 硬件设备 / Transport.
  throw new Error('[demo] Ledger hardware wallet disabled (mock-only build)')
}

/** 断开 Ledger. */
export async function disconnectLedger(): Promise<void> {
  // [SAFETY-SCRUBBED] mock-only demo: 无真实 Transport 可断开.
  transportSingleton = null
  btcAppSingleton = null
}

/** 获取派生地址 (默认 P2TR Taproot, m/86'/0'/0'/0/0). */
export async function getLedgerAddress(opts: {
  /** BIP-32 path. P2TR: m/86'/0'/0'/0/{n}, P2WPKH: m/84'/0'/0'/0/{n} */
  path?: string
  /** 地址格式. bech32m = P2TR, bech32 = P2WPKH, legacy = P2PKH */
  format?: 'bech32m' | 'bech32' | 'p2sh' | 'legacy'
}): Promise<{ address: string; pubkey: string; path: string }> {
  // [SAFETY-SCRUBBED] mock-only demo: 绝不在真实 Ledger 设备上派生地址 / pubkey.
  void opts
  throw new Error('[demo] Ledger address derivation disabled (mock-only build)')
}

/** 派生多个地址 (默认 5 个 P2TR receive index). */
export async function listLedgerAddresses(count = 5, addressType: 'p2tr' | 'p2wpkh' = 'p2tr'): Promise<Array<{ index: number; address: string; pubkey: string; path: string }>> {
  // [SAFETY-SCRUBBED] mock-only demo: 绝不在真实 Ledger 设备上批量派生地址.
  void count
  void addressType
  throw new Error('[demo] Ledger address derivation disabled (mock-only build)')
}

/**
 * 签 PSBT (base64). 用户在 Ledger 屏幕确认每个 input.
 * 返回 finalized signed PSBT (base64).
 *
 * 注: Ledger 协议对 P2TR 签名支持要 BTC App ≥ 2.1.0; 老版本仅 P2WPKH/P2SH.
 * 失败时检查 Ledger 设备是否解锁 + BTC App 是否打开 + 版本.
 */
export async function signPsbtWithLedger(psbtBase64: string): Promise<string> {
  // [SAFETY-SCRUBBED] mock-only demo: 绝不连真实 Ledger 设备签名 PSBT.
  void psbtBase64
  throw new Error('[demo] Ledger PSBT signing disabled (mock-only build)')
}

/** 签 message (hex). 钱包认证场景. */
export async function signMessageWithLedger(opts: {
  path?: string
  messageHex: string
}): Promise<{ signature: string; recovery: number }> {
  // [SAFETY-SCRUBBED] mock-only demo: 绝不连真实 Ledger 设备签名 message.
  void opts
  return { signature: 'DEMO_SIGNATURE_NOT_REAL', recovery: 0 }
}
