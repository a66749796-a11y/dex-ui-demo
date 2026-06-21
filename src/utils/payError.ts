/**
 * DEMO 支付失败分类器.
 *
 * 输入: store.pay 抛出的 Error.message (约定格式 `code: detail`, 如 `liquidity_insufficient: ...`).
 * 输出: 场景化的展示信息 (emoji / 主色 / 标题 / 描述 / 建议 / 主按钮动作类型).
 *
 * 纯函数: 不依赖 Vue/router/store, 便于单测.
 * 组件层负责把 primaryAction 的动作类型映射为实际 callback (close / router.push / 切换 phase).
 */

export type PayErrCategory =
  | 'insufficient'
  | 'congested'
  | 'rejected'
  | 'timeout'
  | 'wallet'
  | 'default'

/**
 * 主按钮动作类型. 组件层据此 dispatch 对应动作 (演示):
 *   - retry-input      → 让用户重填/重试
 *   - goto-hub         → 关闭并跳转到充值页面 (演示)
 *   - goto-validators  → 关闭并跳转到状态页面 (演示)
 *   - connect-wallet   → 关闭并触发钱包连接
 *   - close            → 仅关闭抽屉
 */
export type PayErrActionType =
  | 'retry-input'
  | 'goto-hub'
  | 'goto-validators'
  | 'connect-wallet'
  | 'close'

export interface PayErrorInfo {
  category: PayErrCategory
  emoji: string
  /** hex 色值, 由模板注入到 CSS 变量 --pcs-err-accent */
  accentColor: string
  title: string
  desc: string
  /** 2-3 条可操作建议 */
  suggestions: string[]
  primaryLabel: string
  primaryAction: PayErrActionType
}

/**
 * 根据原始错误消息分类. 大小写不敏感, 支持中英关键字.
 */
export function classifyPayError(rawMessage: string | null | undefined): PayErrorInfo {
  const raw = (rawMessage || '').toLowerCase()

  if (/insufficient|liquidity|balance.*low|不足/.test(raw)) {
    return {
      category: 'insufficient',
      emoji: '💸',
      accentColor: '#DC2626',
      title: '余额不足',
      desc: '可用余额不够完成这笔付款 (演示). 你可以先充值, 或改用其他资产.',
      suggestions: [
        '前往「充值」, 把更多 sats 转入 (演示)',
        '若金额较大, 可考虑分多次付款',
        '切换为商户接受的其他资产 (如 BRC-20)',
      ],
      primaryLabel: '前往充值',
      primaryAction: 'goto-hub',
    }
  }

  if (/congest|busy|queue|拥堵|繁忙/.test(raw)) {
    return {
      category: 'congested',
      emoji: '🚦',
      accentColor: '#F7931A',
      title: '当前繁忙',
      desc: '后端当前处理量较大, 暂时无法完成这笔付款 (演示). 通常 30 秒内会恢复.',
      suggestions: [
        '稍候 10–30 秒后点击重试',
        '查看实时状态 (演示)',
      ],
      primaryLabel: '重试',
      primaryAction: 'retry-input',
    }
  }

  if (/reject|denied|blacklist|blocked|拒绝/.test(raw)) {
    return {
      category: 'rejected',
      emoji: '🛑',
      accentColor: '#8B5CF6',
      title: '请求被拒',
      desc: '后端拒绝了这笔交易 (演示). 可能触发了安全规则 (异常金额/收款方异常/速率限制).',
      suggestions: [
        '确认收款方地址无误',
        '查看详情了解具体原因 (演示)',
        '如商户可信可联系客服加白名单',
      ],
      primaryLabel: '查看详情',
      primaryAction: 'goto-validators',
    }
  }

  if (/timeout|timed.?out|超时/.test(raw)) {
    return {
      category: 'timeout',
      emoji: '⏱',
      accentColor: '#3B82F6',
      title: '请求超时',
      desc: '未在限定时间内收到后端响应 (演示). 这笔交易可能未实际提交, 重试不会重复扣款.',
      suggestions: [
        '检查网络后重试',
        '超时交易不扣款, 可放心重试',
      ],
      primaryLabel: '重试',
      primaryAction: 'retry-input',
    }
  }

  if (/wallet|not.?connect|钱包|未连接/.test(raw)) {
    return {
      category: 'wallet',
      emoji: '👛',
      accentColor: '#0EA5E9',
      title: '钱包未连接',
      desc: '请先连接你的比特币钱包, 才能进行付款 (演示).',
      suggestions: [
        '点击右上角「连接钱包」',
        '支持 Sparrow / BitGo / Xverse / OKX',
      ],
      primaryLabel: '去连接',
      primaryAction: 'connect-wallet',
    }
  }

  return {
    category: 'default',
    emoji: '⚠️',
    accentColor: '#6B7280',
    title: '支付失败',
    desc: '发生了未知错误. 可以重试, 或保留技术详情联系客服.',
    suggestions: [
      '重新尝试这笔付款',
      '保留「技术详情」截图联系客服',
    ],
    primaryLabel: '重试',
    primaryAction: 'retry-input',
  }
}
