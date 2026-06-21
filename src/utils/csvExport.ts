/**
 * CSV 导出工具.
 *
 * 设计为**纯 + 副作用分离**:
 *   - csvEscape / formatTimestampLocal / buildCsv 都是纯函数, 单测直接验证.
 *   - downloadCsv 单独负责 Blob + 触发浏览器下载 (副作用), 单测时跳过.
 *
 * 用例 (来自 MerchantSetupPage 订单导出):
 *
 *   const csv = buildCsv({
 *     rows: filtered,
 *     columns: [
 *       { key: 'id',              header: '订单号' },
 *       { key: 'memo',             header: '商品备注' },
 *       { key: 'fiatValue',        header: '法币(¥)', format: (v) => v.toFixed(2) },
 *       { key: 'createdAt',        header: '创建时间', format: (v) => formatTimestampLocal(v) },
 *     ],
 *   })
 *   downloadCsv('orders-20260505.csv', csv)
 */

// ===== 转义 / 格式化 =====

/**
 * RFC 4180 CSV 字段转义.
 *
 *   - 包含 `,` / `"` / `\n` / `\r` 任一 → 整体用 `"` 包裹, 内部 `"` → `""`
 *   - undefined/null → `''`
 *   - 数字/布尔 → `String(v)`
 *
 * 修复 (Bug 219): CSV formula injection 防御 (OWASP).
 *   Excel/LibreOffice 把以 `=` / `+` / `-` / `@` / `\t` / `\r` 开头的字段当公式
 *   执行: `=cmd|'/c calc'!A1` 会跳出 calculator (命令执行); `=HYPERLINK(...)`
 *   会渲染钓鱼链接. 商户导出 customer memo 直接到 Excel = 高危场景.
 *   防御: 检测危险首字符, 前缀单引号 (Excel 显示时自动剥离, 但不执行公式).
 */
const CSV_FORMULA_DANGEROUS_PREFIX = /^[=+\-@\t\r]/

export function csvEscape(v: unknown): string {
  if (v === undefined || v === null) return ''
  let s = typeof v === 'string' ? v : String(v)
  // 修复 (Bug 219): 危险首字符前缀单引号防 Excel 把它当公式.
  if (typeof v === 'string' && CSV_FORMULA_DANGEROUS_PREFIX.test(s)) {
    s = "'" + s
  }
  if (/[,"\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"'
  return s
}

/**
 * 时间戳格式化为本地时区 `YYYY-MM-DD HH:MM:SS`.
 * 0 / undefined / null → ''.
 */
export function formatTimestampLocal(ms?: number | null): string {
  if (!ms || !Number.isFinite(ms)) return ''
  const d = new Date(ms)
  const pad = (n: number) => n.toString().padStart(2, '0')
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  )
}

// ===== 构建 CSV =====

export interface CsvColumn<T> {
  /** 行对象的字段名 */
  key: keyof T
  /** 列头 (CSV 第一行) */
  header: string
  /** 可选的格式化函数 (e.g. 数字 toFixed / 时间戳 → 字符串). 默认 String(v). */
  format?: (v: T[keyof T], row: T) => string | number | boolean | undefined | null
}

export interface BuildCsvOptions<T> {
  rows: T[]
  columns: CsvColumn<T>[]
  /**
   * 是否前置 UTF-8 BOM (`\uFEFF`).
   * 默认 true — Excel 默认按 GBK 解析, BOM 才能让中文正确显示.
   */
  withBom?: boolean
  /** 行分隔符. 默认 LF (\n). 给老 Excel 兼容也可传 '\r\n'. */
  rowSeparator?: string
}

/**
 * 把 rows 数组按 columns 配置序列化为 CSV 字符串.
 *
 * 不抛错 (rows 空 → 只输出 header 行); 由调用方决定空时是否 toast 跳过下载.
 */
export function buildCsv<T extends object>(
  opts: BuildCsvOptions<T>,
): string {
  const { rows, columns, withBom = true, rowSeparator = '\n' } = opts
  const headerLine = columns.map((c) => csvEscape(c.header)).join(',')
  const dataLines = rows.map((row) =>
    columns
      .map((c) => {
        const raw = row[c.key]
        const formatted = c.format ? c.format(raw as T[keyof T], row) : raw
        return csvEscape(formatted)
      })
      .join(','),
  )
  const body = [headerLine, ...dataLines].join(rowSeparator)
  return withBom ? '\uFEFF' + body : body
}

// ===== 浏览器下载 (副作用, 测试时跳过) =====

/**
 * 触发浏览器下载. 仅在 browser 环境调用 (有 Blob/URL/document).
 *
 * 不返回 Promise: 同步触发 click 即可, URL.revokeObjectURL 在 click 之后立即可清.
 */
export function downloadCsv(filename: string, csvContent: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * 一站式: 构建 + 下载. 返回行数 (含 header), 调用方可用来 toast.
 *
 *   const n = exportCsv({ filename: 'orders.csv', rows, columns })
 *   toast.success(`已导出 ${rows.length} 条`)
 */
export function exportCsv<T extends object>(
  opts: BuildCsvOptions<T> & { filename: string },
): number {
  const csv = buildCsv(opts)
  downloadCsv(opts.filename, csv)
  return opts.rows.length
}
