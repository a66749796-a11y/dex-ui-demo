#!/usr/bin/env node
/**
 * i18n 翻译工单生成器
 *
 * 扫描所有 .vue template 里的硬编码中文字符串, 按页面分组输出:
 *   - 建议的 i18n key (基于文件名 + 序号 + 文字内容 hash)
 *   - 原文中文
 *   - 英文翻译 (留空待填)
 *   - 可直接粘贴到 zh.ts / en.ts 的 snippet
 *
 * 用法:
 *   node scripts/gen-i18n-todo.mjs > i18n-worklist.md
 *   node scripts/gen-i18n-todo.mjs --json > i18n-worklist.json
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SCAN_DIRS = ['src/pages', 'src/components']
const outputJson = process.argv.includes('--json')

function walk(dir, files = []) {
  const full = path.join(ROOT, dir)
  if (!fs.existsSync(full)) return files
  for (const name of fs.readdirSync(full)) {
    const abs = path.join(full, name)
    const stat = fs.statSync(abs)
    if (stat.isDirectory()) walk(path.join(dir, name), files)
    else if (abs.endsWith('.vue')) files.push(path.join(dir, name))
  }
  return files
}

/** 粗略检测字符是否为 CJK 字符 */
const CJK_RE = /[\u4e00-\u9fff]/
/** 扫描 template 里的硬编码中文 (tag 内 text 或 attribute 值) */
function extractTemplateStrings(template) {
  const hits = []
  // Match: 1) ">文本<"  2) placeholder="文本"  3) {{ '文本' }}  4) title="文本"
  const patterns = [
    // > 中文内容 < (tag 之间的文字)
    /(?:^|>)([^<>{]*[\u4e00-\u9fff][^<>{]*)(?=<)/g,
    // attribute="中文"
    /\s(?:placeholder|title|alt|aria-label|label)\s*=\s*"([^"]*[\u4e00-\u9fff][^"]*)"/g,
    // v-text 内的常量
    /{{\s*['"]([^'"]*[\u4e00-\u9fff][^'"]*)['"]\s*}}/g,
  ]
  for (const re of patterns) {
    let m
    while ((m = re.exec(template))) {
      const raw = m[1].trim()
      if (!raw || raw.length < 1 || !CJK_RE.test(raw)) continue
      // 过滤: 太长(多行样式)、含 HTML 残渣
      if (raw.length > 80) continue
      if (raw.includes('\n') || raw.includes('<')) continue
      if (!/[\u4e00-\u9fff]/.test(raw)) continue
      hits.push(raw)
    }
  }
  return [...new Set(hits)]
}

function suggestKey(fileName, text, idx) {
  // 文件名 camelCase → snake_case 命名空间
  const base = fileName.replace(/\.vue$/, '').replace(/Page$/, '')
  const ns = base.replace(/([A-Z])/g, (_, c, i) => (i === 0 ? c.toLowerCase() : '_' + c.toLowerCase()))
  // 文字 hash 前 6 位
  const hash = crypto.createHash('md5').update(text).digest('hex').slice(0, 6)
  return `${ns}.t${idx}_${hash}`
}

const FILES = SCAN_DIRS.flatMap(d => walk(d)).sort()
const report = []

for (const rel of FILES) {
  const content = fs.readFileSync(path.join(ROOT, rel), 'utf8')
  const m = content.match(/<template[^>]*>([\s\S]*?)<\/template>/)
  if (!m) continue
  const strings = extractTemplateStrings(m[1])
  if (strings.length === 0) continue
  const hasI18n = /useT\s*\(|useI18n\s*\(|from ['"](@\/i18n|\.\.\/i18n)['"]/.test(content)
  const fileName = path.basename(rel)
  const items = strings.map((text, idx) => ({
    key: suggestKey(fileName, text, idx),
    zh: text,
    en: '',
  }))
  report.push({ file: rel, hasI18n, count: items.length, items })
}

if (outputJson) {
  console.log(JSON.stringify(report, null, 2))
  process.exit(0)
}

// Markdown 输出
console.log('# i18n 翻译工单 (自动生成)\n')
console.log(`> 生成时间: ${new Date().toISOString()}`)
console.log(`> 扫描范围: ${SCAN_DIRS.join(', ')}`)
const totalStrings = report.reduce((s, r) => s + r.count, 0)
const filesWithI18n = report.filter(r => r.hasI18n).length
console.log(`> 总文件: ${report.length} / 硬编码中文总数: **${totalStrings}**`)
console.log(`> 已接 useT 的文件: ${filesWithI18n} / 未接: ${report.length - filesWithI18n}\n`)
console.log('## 使用方法\n')
console.log('1. 挑选页面,复制 `zh.ts` snippet 粘贴到对应命名空间')
console.log('2. 填写 en.ts / ja.ts 等其它语言翻译')
console.log('3. 在页面里把硬编码中文替换成 `{{ t(\'namespace.key\') }}`')
console.log('4. 跑单元测试或硬刷新验证\n')

console.log('## 分页清单 (按硬编码数量倒序)\n')
report.sort((a, b) => b.count - a.count)

for (const r of report.slice(0, 30)) {
  const tag = r.hasI18n ? '✅ 已接 i18n' : '❌ 未接 i18n'
  console.log(`### \`${r.file}\` — ${r.count} 处 ${tag}\n`)
  console.log('**建议补 zh.ts snippet:**\n')
  console.log('```ts')
  for (const it of r.items.slice(0, 15)) {
    console.log(`  // ${it.key}`)
    console.log(`  '${it.key}': '${it.zh.replace(/'/g, "\\'")}',`)
  }
  if (r.items.length > 15) console.log(`  // ... 还有 ${r.items.length - 15} 条`)
  console.log('```\n')
}

if (report.length > 30) {
  console.log(`> 省略后 ${report.length - 30} 个文件, 运行 \`node scripts/gen-i18n-todo.mjs --json\` 看完整 JSON\n`)
}

console.log('\n## 自动化脚本使用\n')
console.log('```bash')
console.log('# 重新生成完整清单')
console.log('node scripts/gen-i18n-todo.mjs > i18n-worklist.md')
console.log('# 输出 JSON 给其他工具链')
console.log('node scripts/gen-i18n-todo.mjs --json > i18n-worklist.json')
console.log('```')
