/**
 * useMempoolBlocks — mempool.space WebSocket 实时新区块订阅 composable.
 *
 * mempool.space 提供免费 WebSocket API:
 *   wss://mempool.space/demo-api/ws
 *
 * 订阅消息:
 *   { "action": "want", "data": ["blocks"] }
 *
 * 接收消息会包含:
 *   { "block": { "height": 947312, "hash": "...", "timestamp": ..., "tx_count": ..., "size": ... } }
 *
 * 设计:
 *   - 全局单例: 多个组件共用一个 WS 连接 (引用计数)
 *   - 第一个组件 mount 启动连接; 最后一个 unmount 关闭
 *   - 自动重连: 连接断开 5s 后重连
 *   - 失败静默 (网络受限/CSP 限制时不报错)
 *
 * 用法:
 * ```ts
 * const { latestBlock, connected, lastNewBlockAt } = useMempoolBlocks()
 *
 * // 监听新区块
 * watch(latestBlock, (b) => {
 *   if (b) toast.info(`新区块 #${b.height}`)
 * })
 * ```
 */
import { ref, onMounted, onBeforeUnmount } from 'vue'

// [SAFETY-SCRUBBED] 原模块在顶层从 mempoolWsUrl('livenet') 派生 wss://mempool.space/demo-api/ws
// 端点常量 (MEMPOOL_WS_URL) 供 new WebSocket() 连接. 纯展示版不连任何真实 mempool 节点:
// 该端点常量 + mempoolWsUrl 导入已删除, 不残留任何 ws/wss 字面量或派生逻辑.

export interface MempoolBlock {
  height: number
  hash?: string
  timestamp?: number
  tx_count?: number
  size?: number
}

/** 待打包区块 (mempool 中, 还未上链) */
export interface MempoolPendingBlock {
  blockSize: number
  blockVSize: number
  nTx: number              // tx 数量
  totalFees: number        // 总 fee (sat)
  medianFee: number        // 中位 fee (sat/vB)
  feeRange: number[]       // [min, ..., max] fee/vB 分布
}

/** mempool 总览 (实时) */
export interface MempoolInfo {
  size: number             // 当前 mempool 中 tx 数
  bytes: number            // mempool 字节数
  vsize?: number
}

// === 全局共享状态 ===
const _latestBlock = ref<MempoolBlock | null>(null)
const _pendingBlocks = ref<MempoolPendingBlock[]>([])  // 待打包队列 (按优先级排, [0] 最先打)
const _mempoolInfo = ref<MempoolInfo | null>(null)
const _connected = ref(false)
const _lastNewBlockAt = ref<number>(0)
let _refCount = 0

// [SAFETY-SCRUBBED] 本 demo 为 mock-only.
// 原实现持有一个 WebSocket 实例 (_ws) + 重连定时器 (_reconnectTimer) + 重连开关
// (_shouldReconnect), 向 mempool.space WebSocket (wss://.../demo-api/ws) 建立长连接,
// 订阅 ['blocks','mempool-blocks','stats'] 实时推送, 并带 5s 自动重连. 为避免连接
// 任何真实节点, WS 实例 / 重连状态 / 连接 / 重连 / 消息解析逻辑已全部移除. 这里只
// 保留 no-op 的 _connect/_disconnect 占位 (与原签名一致), 响应式状态保持初始值,
// UI 照常渲染.
function _connect() {
  _connected.value = false
}

function _disconnect() {
  _connected.value = false
}

/**
 * Composable: 实时订阅 mempool.space 新区块流.
 *
 * 多个组件共用同一个 WebSocket 连接 (引用计数).
 */
export function useMempoolBlocks() {
  onMounted(() => {
    _refCount++
    if (_refCount === 1) {
      _connect()
    }
  })

  onBeforeUnmount(() => {
    _refCount = Math.max(0, _refCount - 1)
    if (_refCount === 0) _disconnect()
  })

  return {
    /** 最新区块 (响应式 — 收到新块自动更新) */
    latestBlock: _latestBlock,
    /** 待打包区块队列 (mempool 中, 按优先级排, [0] 是下一个块) */
    pendingBlocks: _pendingBlocks,
    /** mempool 总览 (size/bytes) */
    mempoolInfo: _mempoolInfo,
    /** WS 是否已连接 */
    connected: _connected,
    /** 上次收到新块的时间戳 (ms) */
    lastNewBlockAt: _lastNewBlockAt,
  }
}
