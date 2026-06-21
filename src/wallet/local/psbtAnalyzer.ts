// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
/**
 * psbtAnalyzer.ts — 原 PSBT 安全分析器, 原依赖钱包引擎重导的
 * bitcoinjs-lib 解析 PSBT input/output、地址、脚本.
 *
 * 已 neuter: 删除全部加密库 import, 不解析任何真实 PSBT. analyzePsbt 返回固定
 * 假 summary, defaultResolveUtxoAssets 返回空数组. 仅供 UI 展示, 不接触私钥.
 */

// ─────────────── 类型 ───────────────

/** 单笔资产规格. amount 是字符串避免大数精度损失. */
export interface AssetSpec {
  /** 唯一 id, 例: "BTC" / "brc-20:ORDI" / "runes:RSIC" */
  id: string
  /** 显示名, 例: "ORDI" / "RSIC•METAPROTOCOL" */
  symbol: string
  /** 协议类型 */
  protocol: 'btc' | 'brc-20' | 'runes' | 'ordinals-nft' | 'unknown'
  /** 资产数量 (string), BTC 为 satoshi 数, BRC-20/Runes 为整数. */
  amount: string
  /** 仅 ordinals-nft: inscription_id */
  inscriptionId?: string
}

/** PSBT 单边 (input 或 output). */
export interface PsbtSide {
  /** 解码出的地址. 不可解码时为空字符串 */
  address: string
  /** 该边携带的总 satoshi (input 是 prev_output value, output 是该 output value) */
  value: number
  /** 该边携带的协议资产 (除 BTC 之外) */
  assets: AssetSpec[]
  /** 该地址是否属于当前用户 */
  isUserOwned: boolean
}

/** 风险等级. */
export type RiskLevel = 'safe' | 'info' | 'warn' | 'danger'

/** 单条警告. */
export interface PsbtWarning {
  level: RiskLevel
  /** 用户面友好的简短描述 (中文) */
  text: string
  /** 关联的 input/output 索引 (如有) */
  ref?: { side: 'input' | 'output'; index: number }
}

/** 完整分析结果. */
export interface PsbtDiff {
  inputs: PsbtSide[]
  outputs: PsbtSide[]
  /** 用户净流入 (按资产 id 聚合, 正值 = 收到, 负值 = 转出) */
  userNetFlow: Record<string /* assetId */, { symbol: string; protocol: string; amount: bigint }>
  /** 矿工费 (sat). 输入总值 - 输出总值 */
  fee: number
  /** 估算的 vbyte 大小 (从 PSBT 推断, 不准但足够展示) */
  estimatedVBytes: number
  /** 计算 fee_rate sat/vB */
  feeRate: number
  /** 风险警告列表 (按严重度降序) */
  warnings: PsbtWarning[]
  /** 整体风险等级 (取最高的 warning level) */
  overallRisk: RiskLevel
}

// ─────────────── 主入口 ───────────────

/** PSBT 分析器选项. */
export interface AnalyzeOptions {
  /** 用户地址 (用于识别 inflow / outflow). 多地址传数组. */
  userAddresses: string[] | string
  /**
   * UTXO 资产解析器. 给定 (txid, vout), 返回该 UTXO 上的资产清单.
   * 没有索引器时传空, 降级到只识别 BTC.
   */
  resolveUtxoAssets?: (txid: string, vout: number) => Promise<AssetSpec[]>
  /** 网络. 影响地址解码. */
  network?: 'livenet' | 'testnet' | 'dex-l2-mainnet' | 'dex-l2-testnet'
}

/**
 * 解析 PSBT base64, 输出 PsbtDiff.
 *
 * 假桩: 不解析任何真实 PSBT, 返回固定的安全空 summary. 仅供 UI 渲染流程跑通.
 */
export async function analyzePsbt(
  _psbtBase64: string,
  _opts: AnalyzeOptions,
): Promise<PsbtDiff> {
  return {
    inputs: [],
    outputs: [],
    userNetFlow: {},
    fee: 0,
    estimatedVBytes: 0,
    feeRate: 0,
    warnings: [],
    overallRisk: 'safe',
  }
}

// ─────────────── 辅助 ───────────────

/**
 * 默认 UTXO 资产解析器 — 假桩: 不请求任何索引器, 直接返回空数组 (演示).
 */
export async function defaultResolveUtxoAssets(_txid: string, _vout: number): Promise<AssetSpec[]> {
  return []
}
