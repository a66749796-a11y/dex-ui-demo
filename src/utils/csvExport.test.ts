/**
 * csvExport 单测.
 *
 * 覆盖:
 *   - csvEscape: RFC 4180 字段转义 (逗号/引号/换行/CRLF/中文/数字/null)
 *   - formatTimestampLocal: 本地时区 YYYY-MM-DD HH:MM:SS, 边界 0/undefined/NaN
 *   - buildCsv: 基础/空 rows/UTF-8 BOM/列 format 函数/缺值/数据顺序
 *   - downloadCsv: SSR 守卫 (无 window 直接 return)
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  csvEscape,
  formatTimestampLocal,
  buildCsv,
  downloadCsv,
  exportCsv,
  type CsvColumn,
} from './csvExport'

describe('csvEscape', () => {
  it('plain string passes through', () => {
    expect(csvEscape('hello')).toBe('hello')
  })
  it('null/undefined → empty string', () => {
    expect(csvEscape(null)).toBe('')
    expect(csvEscape(undefined)).toBe('')
  })
  it('comma → wrap with quotes', () => {
    expect(csvEscape('a,b')).toBe('"a,b"')
  })
  it('double quote → escape with double-double + wrap', () => {
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""')
  })
  it('newline LF → wrap with quotes', () => {
    expect(csvEscape('line1\nline2')).toBe('"line1\nline2"')
  })
  it('CRLF → wrap with quotes', () => {
    expect(csvEscape('line1\r\nline2')).toBe('"line1\r\nline2"')
  })
  it('Chinese chars pass through unwrapped', () => {
    expect(csvEscape('咖啡 拿铁')).toBe('咖啡 拿铁')
  })
  it('Chinese with comma → wrap', () => {
    expect(csvEscape('咖啡,拿铁')).toBe('"咖啡,拿铁"')
  })
  it('number → string', () => {
    expect(csvEscape(42)).toBe('42')
    expect(csvEscape(3.14)).toBe('3.14')
    expect(csvEscape(0)).toBe('0')
  })
  it('boolean → string', () => {
    expect(csvEscape(true)).toBe('true')
    expect(csvEscape(false)).toBe('false')
  })
  it('empty string → empty (no wrap needed)', () => {
    expect(csvEscape('')).toBe('')
  })
})

describe('formatTimestampLocal', () => {
  it('formats valid timestamp as YYYY-MM-DD HH:MM:SS', () => {
    // 2026-04-26 15:30:42 (本地时区)
    const d = new Date(2026, 3, 26, 15, 30, 42)
    expect(formatTimestampLocal(d.getTime())).toBe('2026-04-26 15:30:42')
  })
  it('pads single digits with zero', () => {
    const d = new Date(2026, 0, 5, 9, 7, 3) // Jan 5, 09:07:03
    expect(formatTimestampLocal(d.getTime())).toBe('2026-01-05 09:07:03')
  })
  it('0 → empty string', () => {
    expect(formatTimestampLocal(0)).toBe('')
  })
  it('undefined → empty string', () => {
    expect(formatTimestampLocal(undefined)).toBe('')
  })
  it('null → empty string', () => {
    expect(formatTimestampLocal(null)).toBe('')
  })
  it('NaN → empty string (not crash)', () => {
    expect(formatTimestampLocal(NaN)).toBe('')
  })
  it('Infinity → empty string', () => {
    expect(formatTimestampLocal(Infinity)).toBe('')
  })
})

describe('buildCsv', () => {
  interface Row {
    id: string
    name: string
    amount: number
  }
  const sample: Row[] = [
    { id: '1', name: 'Alice', amount: 100 },
    { id: '2', name: 'Bob, Jr.', amount: 50 },
  ]
  const cols: CsvColumn<Row>[] = [
    { key: 'id', header: '订单号' },
    { key: 'name', header: '客户' },
    { key: 'amount', header: '金额', format: (v) => Number(v).toFixed(2) },
  ]

  it('header + 2 rows with BOM (default)', () => {
    const csv = buildCsv({ rows: sample, columns: cols })
    expect(csv.startsWith('\uFEFF')).toBe(true)
    const body = csv.slice(1) // strip BOM
    expect(body).toBe(
      '订单号,客户,金额\n' +
      '1,Alice,100.00\n' +
      '2,"Bob, Jr.",50.00',
    )
  })

  it('without BOM when withBom=false', () => {
    const csv = buildCsv({ rows: sample, columns: cols, withBom: false })
    expect(csv.startsWith('\uFEFF')).toBe(false)
    expect(csv.split('\n')).toHaveLength(3)
  })

  it('empty rows → only header (with BOM)', () => {
    const csv = buildCsv({ rows: [], columns: cols })
    expect(csv).toBe('\uFEFF订单号,客户,金额')
  })

  it('CRLF rowSeparator (legacy Excel)', () => {
    const csv = buildCsv({
      rows: sample,
      columns: cols,
      withBom: false,
      rowSeparator: '\r\n',
    })
    expect(csv).toContain('Alice,100.00\r\n2')
  })

  it('format function receives raw value + row', () => {
    let rowSnap: Row | null = null
    const cols2: CsvColumn<Row>[] = [
      { key: 'id', header: 'ID' },
      {
        key: 'amount',
        header: 'Amount',
        format: (v, row) => {
          rowSnap = row
          return `¥${v}`
        },
      },
    ]
    const csv = buildCsv({ rows: [sample[0]], columns: cols2, withBom: false })
    expect(csv).toContain('¥100')
    expect(rowSnap).toEqual(sample[0])
  })

  it('null/undefined values → empty CSV cell', () => {
    interface PartialRow { id: string; memo: string | null; addr?: string }
    const rows: PartialRow[] = [
      { id: '1', memo: null },
      { id: '2', memo: 'note', addr: 'bc1q' },
    ]
    const csv = buildCsv({
      rows,
      columns: [
        { key: 'id', header: 'ID' },
        { key: 'memo', header: 'Memo' },
        { key: 'addr', header: 'Addr' },
      ],
      withBom: false,
    })
    expect(csv).toBe(
      'ID,Memo,Addr\n' +
      '1,,\n' +
      '2,note,bc1q',
    )
  })

  it('special chars in header are also escaped', () => {
    const csv = buildCsv({
      rows: [],
      columns: [{ key: 'id', header: 'a,b' as never }],
      withBom: false,
    })
    expect(csv).toBe('"a,b"')
  })

  it('preserves row order', () => {
    const rows = [
      { id: 'z' },
      { id: 'a' },
      { id: 'm' },
    ]
    const csv = buildCsv({
      rows,
      columns: [{ key: 'id', header: 'ID' }],
      withBom: false,
    })
    expect(csv).toBe('ID\nz\na\nm')
  })
})

describe('downloadCsv (browser DOM 副作用)', () => {
  let createElementSpy: ReturnType<typeof vi.spyOn>
  let appendChildSpy: ReturnType<typeof vi.spyOn>
  let clickSpy: ReturnType<typeof vi.fn>
  let revokeSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    clickSpy = vi.fn()
    revokeSpy = vi.fn()
    // happy-dom 没有原生 createObjectURL/revokeObjectURL, mock 全套
    Object.defineProperty(URL, 'createObjectURL', {
      value: vi.fn(() => 'blob:mock-url'),
      configurable: true,
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeSpy,
      configurable: true,
    })
    // 拦截 createElement 返回带 click spy 的 a 元素
    const origCreate = document.createElement.bind(document)
    createElementSpy = vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = origCreate(tag)
      if (tag === 'a') {
        ;(el as HTMLAnchorElement).click = clickSpy
      }
      return el
    })
    appendChildSpy = vi.spyOn(document.body, 'appendChild')
  })

  afterEach(() => {
    createElementSpy.mockRestore()
    appendChildSpy.mockRestore()
  })

  it('creates anchor with download attr + clicks + revokes URL', () => {
    downloadCsv('test.csv', 'a,b\n1,2')

    expect(createElementSpy).toHaveBeenCalledWith('a')
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-url')

    // 验证 anchor 上设了 download + href
    const anchor = createElementSpy.mock.results[0].value as HTMLAnchorElement
    expect(anchor.download).toBe('test.csv')
    expect(anchor.href).toContain('blob:mock-url')
  })

  it('exportCsv() returns row count', () => {
    const rows = [{ id: '1' }, { id: '2' }, { id: '3' }]
    const n = exportCsv({
      filename: 'x.csv',
      rows,
      columns: [{ key: 'id', header: 'ID' }],
    })
    expect(n).toBe(3)
    expect(clickSpy).toHaveBeenCalledTimes(1)
  })
})
