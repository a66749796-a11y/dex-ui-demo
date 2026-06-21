/**
 * useBlockHeightPolling — 共享的块高轮询 composable.
 *
 * 设计:
 *   - 全局单例: 多个组件共用一个轮询循环 (避免多次 fetch)
 *   - 引用计数: 第一个组件 mount 启动轮询; 最后一个 unmount 停止
 *   - 默认 30s 间隔 (ord 节点没有限流但避免无谓请求)
 *   - 失败静默 (网络受限时不报错)
 *
 * 用法:
 * ```ts
 * import { useBlockHeightPolling } from '@/composables/useBlockHeightPolling'
 * const { blockHeight, lastUpdated } = useBlockHeightPolling()
 * ```
 */
import { ref, onMounted, onBeforeUnmount } from 'vue'

const DEFAULT_INTERVAL_MS = 30_000

// === 全局共享状态 ===
const _blockHeight = ref(0)
const _lastUpdated = ref<number>(0)
let _refCount = 0
let _timer: ReturnType<typeof setInterval> | null = null
let _running = false

async function _tick() {
  // [SAFETY-SCRUBBED] 本 demo 为 mock-only: 不向 ordinals.com 等真实节点拉块高.
  // 原本会调用 services/ordinalsComApi.fetchBlockHeight() 的逻辑已移除.
  // 保留响应式状态与导出签名; 块高停在初始值 0 (UI 可显示 "—" / 占位).
  if (_running) return
  _running = true
  try {
    // 不发任何真实网络请求.
  } finally {
    _running = false
  }
}

function _start() {
  if (_timer) return
  _tick()
  _timer = setInterval(_tick, DEFAULT_INTERVAL_MS)
}

function _stop() {
  if (_timer) {
    clearInterval(_timer)
    _timer = null
  }
}

/**
 * Composable: 获取响应式块高 + 启动/停止轮询 (引用计数).
 */
export function useBlockHeightPolling() {
  onMounted(() => {
    _refCount++
    if (_refCount === 1) _start()
  })

  onBeforeUnmount(() => {
    _refCount = Math.max(0, _refCount - 1)
    if (_refCount === 0) _stop()
  })

  return {
    blockHeight: _blockHeight,
    lastUpdated: _lastUpdated,
    /** 强制立即拉一次 */
    refresh: _tick,
  }
}
