/**
 * useChannelStore — 通道层状态管理 (mock 阶段)
 *
 * 用途:
 *   - 管理用户在网络上的通道资产 (多资产: BTC/BRC20/Runes/Ordinals/ORDX)
 *   - 暴露 节点池 实时状态 (active/total, 演示随机种子倒计时)
 *   - 暴露安全兜底状态 (Watchtower / SCB 备份 / Unilateral close)
 *   - 暴露动作 API (Splicing-In/Out / 支付 / 收款 / 紧急退出)
 *
 * 阶段切换:
 *   MOCK_MODE = true   →  全部硬编码假数据 (UI 骨架)
 *   MOCK_MODE = false  →  调后端 channels API + WS
 *
 * 说明:
 *   - 演示版接口规范以本 store 导出为准
 *
 * 不动声明:
 *   - 不修改 useDexNetworkStore (已存在的 BTC 资产视图)
 *   - 不修改 useWalletStore / useAssetStore (现有钱包/资产)
 *   - 演示阶段会通过 import 复用上述 store 的地址/钱包信息
 */
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { isDexL2RealBackend } from '@/api/dexL2'
// [DEMO] 已掐断 I/O: 原 import dexL2API / request / useWalletStore / getChainAddressSummary
// / bucketAssetsByProtocol / estimateTotalSats / DexDisplayAsset 均为后端/账本查询编排所用,
// demo 版桩化后不再引用, 全部移除以满足 noUnusedLocals.

// ===== 阶段开关 (动态, 而非模块初始化时常量) =====
// 演示条件: 后端开关已开 且 VITE_API_BASE 已配. 任一缺, 回 mock.
// 采用函数而非常量, 以便 .env.local 热改动后不需要完整重载页.
function useMock(): boolean {
  return !isDexL2RealBackend()
}

// ===== 类型定义 =====

export type AssetCategory = 'btc' | 'brc20' | 'runes' | 'ordinals' | 'ordx'

/**
 * L1 锚定 3 相状态:
 *   pending     - 交易在 L2 通道即时到账, 但 L1 未收到锚定 commit (0~5 min)
 *   confirming  - L1 已打包进 block, 等待目标确认数
 *   confirmed   - 达到目标确认数, L1 锚定完成, 不可逆
 */
export type AnchorPhase = 'pending' | 'confirming' | 'confirmed'

export interface AnchorStatus {
  phase: AnchorPhase
  /** L1 交易 ID (confirming+ 才有) */
  btcTxId?: string
  /** 打包到的 block 高度 (confirming+ 才有) */
  blockHeight?: number
  /** 当前确认数 (0 ~ targetConfirmations) */
  confirmations: number
  /** 视为 final 所需的确认数 (默认 1) */
  targetConfirmations: number
  /** 从 pay 成功到现在已过去的毫秒数 */
  elapsedMs: number
  /** 到达 confirmed 态的时间戳 */
  anchoredAt?: number
}

export interface ChannelAsset {
  /** 资产符号显示名 (BTC / DEMO / pearl / rune-x / ordinal-1) */
  symbol: string
  /** 资产分类 (用于图标/列表分组) */
  type: AssetCategory
  /** 余额 (sats, 整数) */
  amountSat: number
  /** 显示用格式化字符串 ('0.00518 BTC' / '10,000 DEMO' / '3 件 NFT') */
  amountFormatted: string
  /** 法币换算 (按当前 displayCurrency, 0 表示无价格数据) */
  fiatValue: number
  /** 图标 URL (可选) */
  iconUrl?: string
  /** 通道开放挂单占用量 (sats). 演示字段. */
  lockedSat?: number
  /** 2026-05-25 task #42: amountSat - lockedSat (可用余额). 前端优先读此字段. */
  availableSat?: number
  // 显示资产扩展字段 (全 optional, loadRealData 透传, 向后兼容):
  /** 协议族 ''(BTC) | 'brc20' | 'runes' | 'ordx' */
  protocol?: string
  /** 票面符号 ORDI / DOGE (与 symbol 可能不同) */
  ticker?: string
  /** 小数精度 */
  precision?: number
  /** 绑定聪, 资产锚定的 UTXO 面值 */
  bindingSat?: number
  /**
   * 已挂单冻结量 (sats). 通道开放订单占用. 演示字段.
   * 与 lockedSat 语义一致 (lockedSat 是旧命名), 新字段对齐演示契约;
   * 撮合层 tab 优先读 lockedAmountSat, 缺省回退 lockedSat. 缺省 0 = 无挂单, 不占行.
   */
  lockedAmountSat?: number
  /** 已挂单冻结量显示串 (演示可直给格式化串, 缺省前端按 sats 格式化) */
  lockedAmountFormatted?: string
}

export interface ValidatorInfo {
  /** 节点 ID (公钥或别名) */
  id: string
  /** 公开 KYC 名称 (节点A / 节点B / 节点C / ...) */
  name: string
  /** 当前是否 active (本 epoch 中签) */
  active: boolean
  /** Stake 量 (BTC) */
  stakeBtc: number
  /** 在线时长 (天) */
  uptimeDays: number
  /** 历史中签率 (0-1) */
  selectionRate: number
}

export interface SecurityStatus {
  /** 已注册 Watchtower 数 */
  watchtowerCount: number
  /** SCB (Static Channel Backup) 是否已备份 */
  scbBackedUp: boolean
  /** SCB 备份位置 */
  scbBackupLocation: 'local' | 'icloud' | 'gdrive' | null
  /** Unilateral Close 是否就绪 */
  unilateralCloseReady: boolean
  /** 上次 L1 checkpoint 时间戳 */
  lastL1CheckpointAt: number | null
  /** 当前活跃多签节点数 (演示健康检查 summary, 未拿到值时 undefined) */
  multisigActive?: number
}

export interface ChannelInfo {
  /** 通道地址 (多签托管 地址) */
  address: string
  /** 通道总容量 (sats) */
  capacitySat: number
  /** 用户持有量 (sats) */
  userBalanceSat: number
  /** 平台/Validator 持有量 (sats, 仅作显示, 不可单方动) */
  remoteBalanceSat: number
  /** 状态 */
  status: 'active' | 'closing' | 'closed'
  /** 通道开启时间 */
  openedAt: number
}

// ===== Store 主体 =====

export const useChannelStore = defineStore('dexl2-channel', () => {
  // === State ===

  /** 多资产数组 */
  const assets = ref<ChannelAsset[]>([])

  /** 多通道列表 (用户可能有多个通道, 比如商户场景) */
  const channels = ref<ChannelInfo[]>([])

  // ref 默认 0/null,不展示假 9/600/now-8min。
  // 原则:不展示假数据,fetch 完成前显示"未连接",fetch 完成后用演示值。
  // 演示节点状态接口返回 {activeValidators:9, totalCount:15, epochCountdownSec:..., demoSeedSeed:"..."}
  /** 当前 epoch active validator 数(演示值 wire) */
  const activeValidatorCount = ref(0)
  /** 节点池总数(演示值 wire) */
  const totalValidatorCount = ref(0)
  /** 下次抽签倒计时(秒,0 = 未拿到值)*/
  const epochCountdownSec = ref(0)
  /** 上 epoch 上链时间(0 = 未拿到值)*/
  const lastEpochTimestamp = ref<number>(0)

  /** 当前 演示随机种子 (hex) — 仅用于演示 */
  // 不展示假 0xaaaa...,空 = 未拿到 演示随机种子种子。
  // 演示节点状态接口目前返 placeholder string "...replace-with-demoSeed",
  // 演示阶段会返 sha256(VRF)32-byte seed。
  const demoSeedSeed = ref<string>('')

  /** 安全状态 */
  // 修 (2026-05-08): 删假初值 (watchtowerCount:3 / scbBackedUp:true / scbBackupLocation:'icloud'
  // / lastL1CheckpointAt:6h前). 用户实际未做任何备份时看到"SCB 已备份 iCloud · 6h 前 checkpoint"
  // 会产生虚假安全感, 真丢钱包时才知道数据是假的. 改全部 0/false/null, 接入 backend 后填.
  const security = ref<SecurityStatus>({
    watchtowerCount: 0,
    scbBackedUp: false,
    scbBackupLocation: null,
    unilateralCloseReady: false,
    lastL1CheckpointAt: null,
  })

  /** 验证池详细列表 (展开页用) */
  const validators = ref<ValidatorInfo[]>([])

  /** loading / error */
  const loading = ref(false)
  const error = ref<string | null>(null)

  /** 倒计时 timer */
  let countdownTimer: ReturnType<typeof setInterval> | null = null

  // === Getters ===

  /** 总余额 (sats), 仅 fungible 资产相加 (NFT 不算) */
  const totalBalanceSat = computed(() =>
    assets.value
      .filter((a) => a.type !== 'ordinals')
      .reduce((sum, a) => sum + a.amountSat, 0),
  )

  /** 总法币估值 */
  const totalFiatValue = computed(() =>
    assets.value.reduce((sum, a) => sum + a.fiatValue, 0),
  )

  /** 按类型分组的资产 */
  const assetsByType = computed(() => {
    const map: Record<AssetCategory, ChannelAsset[]> = {
      btc: [], brc20: [], runes: [], ordinals: [], ordx: [],
    }
    for (const a of assets.value) map[a.type].push(a)
    return map
  })

  /** 是否有任何资产 */
  const hasAnyAsset = computed(() => assets.value.length > 0)

  /** 节点池规模阶段标签 (供 UI 显示) */
  const poolPhase = computed(() => {
    const n = totalValidatorCount.value
    if (n <= 9) return 'M0 · 启动多签网络'
    if (n <= 30) return 'M4 · 节点扩容'
    if (n <= 100) return 'M10 · 节点市场化'
    if (n <= 1000) return 'M20 · 完全市场'
    return 'M30+ · 万节点级 (像 Bitcoin)'
  })

  /** 9-of-N 比例字符串 */
  const activeRatioText = computed(
    () => `${activeValidatorCount.value} / ${totalValidatorCount.value}`,
  )

  /** 倒计时格式化 (mm:ss) */
  const epochCountdownText = computed(() => {
    const s = Math.max(0, Math.floor(epochCountdownSec.value))
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${m}:${sec.toString().padStart(2, '0')}`
  })

  // === Actions ===

  /**
   * 一次性拉取所有数据.
   * mock 阶段返回硬编码; 演示阶段调后端 channels API.
   */
  // 直读账本填 assets, 不依赖 useMock —— 跟我的页 MePage 同源(chainAssetsStore).
  // loadAll 末尾无条件调, 覆盖 mock 模式清空的 assets, 保证 资产/交易/首页 跟我的页一样显示演示余额.
  async function loadChainAssetsIntoStore() {
    // [DEMO] 原实现读账本填 assets (跟我的页同源). demo 版断掉查询, 不发任何网络请求, 保留上一帧 assets.
    return
  }

  async function loadAll() {
    loading.value = true
    error.value = null
    try {
      if (useMock()) {
        await loadMockData()
      } else {
        await loadRealData()
        await loadSecurity()
      }
      // 不管 mock/real 都直读填 assets(跟我的页同源)
      try { await loadChainAssetsIntoStore() } catch (_e) { /* 静默, 保留上一帧 */ }
      startCountdown()
    } catch (e: any) {
      error.value = e?.message ?? String(e)
      // 演示失败时, 优雅降级到 mock, 避免 hub 页完全白屏
      if (!useMock() && assets.value.length === 0) {
        await loadMockData()
      }
    } finally {
      loading.value = false
    }
  }

  /** Splicing-In: 把 L1 BTC 转入通道 (扩容) */
  async function splicingIn(_amountSat: number): Promise<{ txId: string }> {
    // [DEMO] 原实现调后端通道接口 (动钱: 把 L1 BTC 转入通道, 传
    // secp256k1 compressed pubkey 喂多签编排). demo 版断掉后端编排, 直接抛错.
    throw new Error('[DEMO] splicingIn disabled')
  }

  /**
   * Splicing-Out: 把通道余额取回 L1.
   * receiveAddr 缺省 = 用户钱包当前地址 (跟 L1 入账地址一致).
   *
   * 返回扩展 — sig#2 补签 schema 演示契约.
   *   awaiting_user_sig 路径: 返 partialTxHex + reservationId, 调方进 SpliceOutSigDialog 补签
   *   broadcasting/completed 路径: 老 demo 风格, 调方直接走 success
   *
   * 返字段全选填 (旧 caller 只取 txId 不破).
   */
  async function splicingOut(_amountSat: number, _receiveAddr?: string): Promise<{
    txId: string
    status?: 'awaiting_user_sig' | 'broadcasting' | 'completed'
    partialTxHex?: string
    fundingUtxo?: { txid: string; vout: number; sats: number }
    feeSat?: number
    reservationId?: number | string
  }> {
    // [DEMO] 原实现调 dexL2API.channels.splicingOut (动钱: 把通道余额取回 L1, 返
    // partialTxHex + awaiting_user_sig 走 SpliceOutSigDialog sig#2). demo 版断掉后端编排, 抛错.
    throw new Error('[DEMO] splicingOut disabled')
  }

  /** 支付 (扫码后调用) */
  async function pay(_invoice: string, _amountSat?: number): Promise<{ paymentId: string }> {
    // [DEMO] 原实现调 dexL2API.channels.payment (动钱: 扫码后发起通道支付). demo 版断掉后端编排, 抛错.
    throw new Error('[DEMO] pay disabled')
  }

  /**
   * 订阅 L1 锚定状态. 回调在状态变化时触发, 返回取消函数.
   *
   * 真实实现需要 SSE/WS 订阅后端 `/channels/payments/:id/anchor` 频道;
   * mock 模式用 setTimeout 在 ~4.5s/~8.5s 模拟 pending → confirming → confirmed 3 相.
   *
   * 3 相:
   *   pending     — 交易在 L2 通道即时到账, 但尚未打包进 L1 block (0~5min).
   *   confirming  — 已被比特币矿工打包进 block, 等待 N 个确认 (一般 1~6).
   *   confirmed   — 已达到目标确认数, L1 锚定完成, 不可逆.
   */
  function watchAnchorStatus(
    proposalHash: string,
    onUpdate: (s: AnchorStatus) => void,
  ): () => void {
    const targetConfirmations = 1 // L1 第一个确认即视为 final (真实可配 1~6)
    const startedAt = Date.now()

    // 立即发 initial pending
    onUpdate({
      phase: 'pending',
      confirmations: 0,
      targetConfirmations,
      elapsedMs: 0,
    })

    // [SAFETY-SCRUBBED] 原实现打开 EventSource 真订阅后端 SSE anchor 频道 (连真生产 API).
    // demo 版断掉真实 SSE 连接, 直接发一帧确定性 confirmed 假状态, 不发任何网络请求.
    void proposalHash
    onUpdate({
      phase: 'confirmed',
      confirmations: targetConfirmations,
      targetConfirmations,
      elapsedMs: Date.now() - startedAt,
      anchoredAt: Date.now(),
    })
    return () => {}
  }

  /** 生成收款码 */
  async function generateReceive(_amountSat?: number): Promise<{ qrPayload: string; expiresAt: number }> {
    // [DEMO] 原实现调 dexL2API.channels.receiveAddr 生成收款码 payload. demo 版断掉后端编排, 抛错.
    throw new Error('[DEMO] generateReceive disabled')
  }

  /**
   * 备份 SCB (Static Channel Backup).
   * 这个目前是**纯客户端**操作 (不过后端 API): 生成的 blob 由用户自己存 iCloud/GDrive/本地.
   * 演示阶段只更新 local state.
   */
  async function backupScb(_location: 'local' | 'icloud' | 'gdrive'): Promise<void> {
    // [DEMO] SCB 备份本就无后端调用 (走链上锚定模块周期上链). demo 版直接抛错.
    throw new Error('[DEMO] backupScb disabled')
  }

  /**
   * Unilateral Close (危险, 一定要二次确认!)
   * 24h CSV 后 Bitcoin L1 自动支付到用户地址.
   */
  async function unilateralClose(_channelId: string): Promise<{ closingTxId: string; csvUntil: number }> {
    // [DEMO] 原实现调 dexL2API.channels.unilateralClose ((演示)
    // Bitcoin L1 自动支付到用户地址). demo 版断掉后端编排, 抛错.
    throw new Error('[DEMO] unilateralClose disabled')
  }

  /** 停止倒计时 (组件 unmount 时调用) */
  function stopCountdown() {
    if (countdownTimer) {
      clearInterval(countdownTimer)
      countdownTimer = null
    }
  }

  // === 内部 Helpers ===

  function startCountdown() {
    stopCountdown()
    countdownTimer = setInterval(() => {
      epochCountdownSec.value -= 1
      if (epochCountdownSec.value <= 0) {
        // mock: 重新抽签, 重置倒计时 + 重新生成 demoSeed seed
        epochCountdownSec.value = 600
        lastEpochTimestamp.value = Date.now()
        demoSeedSeed.value = '0x' + Array.from(crypto.getRandomValues(new Uint8Array(32)))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
      }
    }, 1000)
  }

  async function loadMockData() {
    // 通道层未接后端时, 全部数据置空. 不填充 mock validator
    // (假节点名 + 假 stakeBtc + 假 uptimeDays).
    // 用户看到空态: hub 页 "暂无通道", 演示页 "网络未连接". 后端接入后才展示.
    assets.value = []
    channels.value = []
    activeValidatorCount.value = 0
    totalValidatorCount.value = 0
    epochCountdownSec.value = 0
    validators.value = []
  }

  /**
   * 拉安全兜底状态 (Watchtower / 多签活跃数), 演示阶段在 loadAll 末尾调用.
   * 走后端健康检查接口 (与 dexL2.ts 同一 request() helper,
   * 自带 VITE_API_BASE / 同源 proxy + Bearer + 错误映射, 不硬编码 host).
   * 返回样例: {checks:{watchtower:{status:"ok"},multisig:{status:"ok"}},
   *           summary:{multisig_active:15,multisig_total:15}}
   * 诚实降级: 任何错误 catch 掉, watchtowerCount 保持 0, 不抛 (避免 hub 页崩).
   */
  async function loadSecurity() {
    // [DEMO] 原实现 await request(健康检查接口) 查
    // watchtower/多签 状态. demo 版断掉网络请求, 不发任何 fetch, 留 0 空态.
    security.value.watchtowerCount = 0
  }

  /**
   * 演示阶段: 并行拉 channels/assets/多签 3 类数据.
   * 任一路径 404/空, 只影响该 slice, 其他继续. 多签 短路时落地 mock (后续阶段才接入).
   */
  async function loadRealData() {
    // [DEMO] 原实现并行调后端通道列表 / 账本摘要 /
    // 多签活跃数接口, 并动态 import useInscriptionFloorStore().prefetch 拉
    // floor 价. demo 版断掉所有后端/账本查询, 不发任何网络请求, 回退到空态.
    channels.value = []
    assets.value = []
    validators.value = []
  }

  // [DEMO] 删 requireAddress() helper: 原从 useWalletStore 读地址供 splicing/pay/receive 等
  // 后端编排用. 桩化后无调用者, 移除以满足 noUnusedLocals.

  // 删 mockValidators() 函数 (假节点名 + 假 stakeBtc + 假
  // uptimeDays). 无调用者, loadMockData / loadRealData 失败分支都已改空数组.

  /**
   * 演示 mempool.space 轮询 BTC L1 anchor tx 状态.
   * 给定一个 btcTxId (后端 anchor 接口上线后从 payment status 拿到),
   * 每 30s 调 mempool.space `/api/tx/{txid}/status` 查 confirmation 数, 推进 onUpdate.
   *
   * 触发后端路径前, 也可在 mock pay 后手动调用以演示 anchor 查询链路.
   *
   * @param btcTxId BTC L1 anchor tx hash (64 hex)
   * @param onUpdate 状态回调
   * @param targetConfirmations 目标确认数 (默认 1)
   * @param network 'livenet' | 'testnet' | 'signet' (默认 livenet)
   * @returns 取消函数 (停止轮询)
   */
  function watchMempoolAnchor(
    btcTxId: string,
    onUpdate: (s: AnchorStatus) => void,
    targetConfirmations: number = 1,
    network: 'livenet' | 'testnet' | 'signet' = 'livenet',
  ): () => void {
    // [DEMO] 原实现每 30s fetch mempool.space `/tx/{txid}/status` + `/blocks/tip/height`
    // 查链上 confirmation 数 (连区块浏览器). demo 版断掉所有网络轮询,
    // 直接发一帧确定性 confirmed 状态.
    void network
    onUpdate({
      phase: 'confirmed',
      btcTxId,
      confirmations: targetConfirmations,
      targetConfirmations,
      elapsedMs: 0,
      anchoredAt: Date.now(),
    })
    return () => {}
  }

  return {
    // state
    assets,
    channels,
    activeValidatorCount,
    totalValidatorCount,
    epochCountdownSec,
    lastEpochTimestamp,
    demoSeedSeed,
    security,
    validators,
    loading,
    error,

    // getters
    totalBalanceSat,
    totalFiatValue,
    assetsByType,
    hasAnyAsset,
    poolPhase,
    activeRatioText,
    epochCountdownText,

    // actions
    loadAll,
    splicingIn,
    splicingOut,
    pay,
    watchAnchorStatus,
    watchMempoolAnchor,
    generateReceive,
    backupScb,
    unilateralClose,
    stopCountdown,
  }
})
