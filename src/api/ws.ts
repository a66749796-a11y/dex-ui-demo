// WebSocket 实时推送客户端 (单例) — [DEMO] 纯展示版, 实时推送已禁用.
//
// 纯展示版说明:
//   - 不建立任何真实 WebSocket 连接, 无端点 / 重连 / 心跳 / 收发.
//   - 保留对外 API 形状 (wsClient.subscribe / close), 调用方无需改动,
//     但注册的 handler 永远不会被触发 (没有真实推送源).
//
// 用法 (签名不变):
//   import { wsClient } from '@/api/ws'
//   const off = wsClient.subscribe('market.depth.DEMO/BTC', (msg) => { ... })
//   onUnmounted(() => off())

type Handler = (msg: WsMessage) => void

export interface WsMessage {
  topic: string
  type: string
  data: unknown
  time: number
}

// 本地校验常量 (纯展示版仅用于 subscribe 入参防护, 无网络语义):
//   - MAX_TOPICS: 同时订阅 topic 上限. 防 caller bug 灌 10K topic.
//   - TOPIC_RE: topic 格式 (字母/数字/`._-/`). 拒绝控制字符 / 1MB 字符串.
const MAX_TOPICS = 100
const TOPIC_RE = /^[a-zA-Z0-9._\-/]{1,128}$/

function isValidTopic(t: any): t is string {
  return typeof t === 'string' && TOPIC_RE.test(t)
}

// [DEMO] 纯展示版: WebSocket 实时推送已禁用, 不建立任何真实连接.
//   - 真实 new WebSocket / 端点 (buildWsUrl) / 重连 / 心跳 / 收发已删除.
//   - subscribe() 保留签名: 仍做本地 topic 格式 / 数量校验, 但不触发任何 I/O,
//     返回的取消订阅函数为 no-op. 注册的 handler 永远不会被调用 (无真实推送).
//   - close() 仅清理本地 handler 表.
// MAX_MESSAGE_SIZE / MAX_RETRY 等网络相关常量随真实 I/O 一并移除.
class WsClient {
  private handlers = new Map<string, Set<Handler>>()

  /** 订阅 topic, 返回取消订阅函数. [DEMO] 不触发任何网络连接. */
  subscribe(topic: string, h: Handler): () => void {
    // 本地 topic 格式校验, 防 caller bug 传 1MB 字符串吃内存.
    if (!isValidTopic(topic)) {
      const t: any = topic
      console.warn('[ws] reject invalid topic:', typeof t === 'string' ? t.slice(0, 64) : typeof t)
      return () => {}
    }
    // 同时订阅 topic 数量上限.
    if (!this.handlers.has(topic) && this.handlers.size >= MAX_TOPICS) {
      console.warn('[ws] reject subscribe: topic count exceeds', MAX_TOPICS)
      return () => {}
    }

    let set = this.handlers.get(topic)
    if (!set) {
      set = new Set()
      this.handlers.set(topic, set)
    }
    set.add(h)

    // [DEMO] ws disabled: 不建立连接, 不发送 subscribe 帧.

    return () => {
      const s = this.handlers.get(topic)
      if (!s) return
      s.delete(h)
      if (s.size === 0) {
        this.handlers.delete(topic)
      }
    }
  }

  /** 调试用: 主动关闭. [DEMO] 仅清理本地状态, 无真实连接可关. */
  close() {
    this.handlers.clear()
  }
}

export const wsClient = new WsClient()
