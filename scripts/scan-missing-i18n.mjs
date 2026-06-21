#!/usr/bin/env node
/**
 * 扫描 src/pages/*.vue <template> 里未在 zh.ts 字典命中的 CJK 短语.
 * 按频次排序输出, 方便扩字典.
 *
 * 用法:
 *   node scripts/scan-missing-i18n.mjs              # 全部页面
 *   node scripts/scan-missing-i18n.mjs 30           # 只出 Top 30
 *   node scripts/scan-missing-i18n.mjs 50 --json    # JSON 输出, 供下游脚本使用
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

const args = process.argv.slice(2)
const asJson = args.includes('--json')
const limit = Number(args.find(a => /^\d+$/.test(a))) || 100

// 1. 读 zh.ts, 抓 value 集合 (被忽略)
const zhSrc = fs.readFileSync(path.join(ROOT, 'src/i18n/zh.ts'), 'utf8')
const known = new Set()
const KEY_RE = /'([^']+)':\s*'((?:[^'\\]|\\.)*)',/g
let km
while ((km = KEY_RE.exec(zhSrc))) {
  known.add(km[2].replace(/\\'/g, "'").replace(/\\\\/g, '\\'))
}

// 2. 收集 pages 下所有 .vue 文件的 template
const pagesDir = path.join(ROOT, 'src/pages')
const files = fs.readdirSync(pagesDir).filter(f => f.endsWith('.vue'))

/** @type {Map<string, { count: number, files: Set<string> }>} */
const counter = new Map()
function add(text, file) {
  const t = text.trim()
  if (!t) return
  if (known.has(t)) return
  if (t.length > 40) return // 超长多半是复合句, 后续手工处理
  if (/^[\s\d¥$\.,:;\-+%x]+$/.test(t)) return
  if (!/[\u4e00-\u9fff]/.test(t)) return
  if (/\{\{|\}\}/.test(t)) return
  let e = counter.get(t)
  if (!e) {
    e = { count: 0, files: new Set() }
    counter.set(t, e)
  }
  e.count++
  e.files.add(file)
}

for (const f of files) {
  const src = fs.readFileSync(path.join(pagesDir, f), 'utf8')
  const tplM = src.match(/<template[^>]*>([\s\S]*?)<\/template>/)
  if (!tplM) continue
  const tpl = tplM[1]
  // 2a. 文本节点 >文字<
  const TXT = />([^<>{}]*[\u4e00-\u9fff][^<>{}]*)</g
  let tm
  while ((tm = TXT.exec(tpl))) add(tm[1], f)
  // 2b. 属性 placeholder/title/aria-label/alt/label="文字"
  const ATTR = /(?:placeholder|title|aria-label|alt|label|aria-labelledby)="([^"]*[\u4e00-\u9fff][^"]*)"/g
  let am
  while ((am = ATTR.exec(tpl))) add(am[1], f)
}

const arr = [...counter.entries()]
  .sort((a, b) => b[1].count - a[1].count || a[0].length - b[0].length)
  .slice(0, limit)

if (asJson) {
  process.stdout.write(JSON.stringify(arr.map(([text, e]) => ({ text, count: e.count, files: [...e.files] })), null, 2))
} else {
  console.log(`[dict] known entries: ${known.size}`)
  console.log(`[scan] unique new CJK phrases: ${counter.size}`)
  console.log(`--- Top ${Math.min(limit, arr.length)} (freq, len) ---`)
  for (const [text, e] of arr) {
    const files = [...e.files].slice(0, 3).map(f => f.replace(/\.vue$/, '')).join(',')
    console.log(`${String(e.count).padStart(3)} | ${text}   (${files}${e.files.size > 3 ? '+' + (e.files.size - 3) : ''})`)
  }
}
