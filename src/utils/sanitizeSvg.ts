/**
 * sanitizeSvg.ts — SVG fragment 清洗工具.
 *
 * 多个 components 用 `v-html` 绑定来自 props 的 SVG fragment (如 EmptyState 的
 * `iconPath`, ContextMenu 的 `item.icon`). 如果 caller 不可信或 props 来自外部
 * 数据 (URL query / dapp / 后端), attacker 可注入 `<script>` / `onclick=` 实施 XSS.
 *
 * 此 helper 提供保守清洗:
 *   - 删除 `<script>`, `<style>`, `<iframe>`, `<foreignObject>`, `<object>`, `<embed>`
 *     等危险标签 (无论开闭).
 *   - 删除所有 `on*=` 事件属性 (onclick / onload / onerror / ...).
 *   - 删除所有 `xlink:href` / `href` 中的 `javascript:` / `data:` 协议.
 *   - 长度 cap (默认 16KB) 防 OOM.
 *
 * 不依赖 DOMParser, 用纯正则避免 SSR 兼容问题. 弱点是不能完全严格,
 * 但对常见攻击 vector 已足够. 真正高安全场景应该用受信任 icon 库 +
 * Vue `<component :is>` 而非 v-html.
 */

const MAX_SVG_LEN = 16 * 1024  // 16KB

const DANGEROUS_TAGS = [
  'script', 'style', 'iframe', 'foreignObject', 'object', 'embed',
  'link', 'meta', 'base', 'form', 'input', 'button', 'video', 'audio',
]

// `on*=` event handlers (onclick, onload, onerror, etc.)
const EVENT_ATTR_RE = /\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi

// javascript:/data:/vbscript:/file: in href / xlink:href / src
const DANGEROUS_PROTO_RE = /(href|xlink:href|src|action|formaction)\s*=\s*("|')\s*(javascript|data|vbscript|file):[^"']*\2/gi

/**
 * 清洗 SVG fragment 字符串. 输入无效 / 含有危险内容时返回空字符串.
 */
export function sanitizeSvgFragment(input: any): string {
  if (typeof input !== 'string') return ''
  if (input.length === 0) return ''
  if (input.length > MAX_SVG_LEN) return ''  // OOM 防御

  let s = input

  // 1. 删除危险标签 (含开闭 / 自闭).
  for (const tag of DANGEROUS_TAGS) {
    // 开闭标签: <script>...</script> + 自闭 <script />
    const openClose = new RegExp(`<\\s*${tag}[\\s\\S]*?<\\s*/\\s*${tag}\\s*>`, 'gi')
    const selfClose = new RegExp(`<\\s*${tag}[^>]*/?>`, 'gi')
    s = s.replace(openClose, '').replace(selfClose, '')
  }

  // 2. 删除 on*= 事件属性.
  s = s.replace(EVENT_ATTR_RE, '')

  // 3. 删除危险协议 href.
  s = s.replace(DANGEROUS_PROTO_RE, '')

  return s
}

/**
 * 清洗一般 HTML fragment (比 SVG 更严, 仅允许 inline 文本元素).
 * 当前未用, 保留扩展位.
 */
export function sanitizeInlineHtml(input: any): string {
  if (typeof input !== 'string') return ''
  return input.replace(/<[^>]+>/g, '').slice(0, 1024)
}
