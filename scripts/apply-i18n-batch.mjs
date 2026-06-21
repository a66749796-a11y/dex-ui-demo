#!/usr/bin/env node
/**
 * i18n 批量替换器 (基于现有 zh.ts 字典)
 *
 * 工作原理:
 *   1. 读 src/i18n/zh.ts, 构建 { zh_text → key } 反向索引
 *   2. 扫描指定 .vue 文件的 <template> 段
 *   3. 自动替换:
 *      - 文本节点 ">中文<" → ">{{ t('key') }}<"
 *      - 属性 placeholder/title/aria-label/alt/label="中文" → :attr="t('key')"
 *   4. 输出 patch (dry-run 默认), 加 --apply 才真正写入
 *
 * 用法:
 *   node scripts/apply-i18n-batch.mjs src/pages/SendPage.vue
 *   node scripts/apply-i18n-batch.mjs src/pages/SendPage.vue --apply
 *   node scripts/apply-i18n-batch.mjs --all-pages          # 跑所有 src/pages/*.vue (dry-run)
 *   node scripts/apply-i18n-batch.mjs --all-pages --apply  # 跑所有 src/pages/*.vue 并写入
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

const apply = process.argv.includes('--apply')
const allPages = process.argv.includes('--all-pages')
const targets = process.argv
  .filter((a, i) => i >= 2 && !a.startsWith('--'))
  .map(a => path.relative(ROOT, path.resolve(a)))

if (!allPages && targets.length === 0) {
  console.error('Usage: node scripts/apply-i18n-batch.mjs <file.vue> [--apply]')
  console.error('       node scripts/apply-i18n-batch.mjs --all-pages [--apply]')
  process.exit(1)
}

// === 1. 读 zh.ts, 构建反向索引 ===
const zhSource = fs.readFileSync(path.join(ROOT, 'src/i18n/zh.ts'), 'utf8')
const dict = new Map() // zh_text → key
const KEY_RE = /'([^']+)':\s*'((?:[^'\\]|\\.)*)',/g
let m
while ((m = KEY_RE.exec(zhSource))) {
  const key = m[1]
  const text = m[2].replace(/\\'/g, "'").replace(/\\\\/g, '\\')
  // 同一个文本如多个 key, 保留第一个 (优先级: common.* < ns.*)
  if (!dict.has(text)) dict.set(text, key)
}
console.error(`[dict] loaded ${dict.size} translation entries from zh.ts`)

// === 2. 扫描目标文件 ===
function findVueFiles() {
  if (allPages) {
    const dir = path.join(ROOT, 'src/pages')
    return fs
      .readdirSync(dir)
      .filter(f => f.endsWith('.vue'))
      .map(f => path.join('src/pages', f))
  }
  return targets
}

// === 3. 替换函数 ===
function replaceTemplate(template, fileLabel) {
  let modified = template
  let count = 0
  const matches = []

  // 3a. 文本节点: ">中文<" 或 "{{ '中文' }}"
  // 注意: 不能跨行, 中文前后必须是 > 和 <, 中间不能有 < > {
  // 但允许 emoji + 中英文混合
  const TEXT_RE = />([^<>{]*[\u4e00-\u9fff][^<>{]*)</g
  modified = modified.replace(TEXT_RE, (match, raw) => {
    const trimmed = raw.trim()
    if (!trimmed) return match
    // 已经是 t() 调用的跳过
    if (trimmed.includes("t('") || trimmed.includes('t("')) return match
    // 含 Vue mustache 的不替换
    if (trimmed.includes('{{') || trimmed.includes('}}')) return match
    // 找字典
    const key = dict.get(trimmed)
    if (!key) return match
    // 保留首尾空白
    const leading = raw.match(/^\s*/)[0]
    const trailing = raw.match(/\s*$/)[0]
    count++
    matches.push({ type: 'text', zh: trimmed, key })
    return `>${leading}{{ t('${key}') }}${trailing}<`
  })

  // 3b. 属性 placeholder/title/aria-label/alt/label/aria-labelledby="中文"
  const ATTR_RE = /(\s)(placeholder|title|aria-label|alt|label)="([^"]*[\u4e00-\u9fff][^"]*)"/g
  modified = modified.replace(ATTR_RE, (match, sp, attr, value) => {
    const key = dict.get(value.trim())
    if (!key) return match
    count++
    matches.push({ type: 'attr', attr, zh: value, key })
    return `${sp}:${attr}="t('${key}')"`
  })

  return { modified, count, matches }
}

// === 4. useT 注入辅助 ===
function ensureUseT(content) {
  // 已有 useT 导入 + const { t } = useT() 调用 → 不动
  const hasImport = /import\s*\{[^}]*\buseT\b[^}]*\}\s*from\s*['"]@\/i18n['"]/.test(content)
  const hasCall = /const\s*\{\s*t\s*(?:,[^}]*)?\}\s*=\s*useT\s*\(\s*\)/.test(content)
  if (hasImport && hasCall) return { content, injected: false }

  // 找 <script setup> 块
  const scriptMatch = content.match(/(<script setup[^>]*>)([\s\S]*?)(<\/script>)/)
  if (!scriptMatch) return { content, injected: false }
  const [full, openTag, body, closeTag] = scriptMatch

  let newBody = body
  // 注入 import (如果没)
  if (!hasImport) {
    // 找最后一个 import 行
    const lines = newBody.split('\n')
    let lastImportIdx = -1
    for (let i = 0; i < lines.length; i++) {
      if (/^import\s/.test(lines[i].trim())) lastImportIdx = i
    }
    if (lastImportIdx >= 0) {
      lines.splice(lastImportIdx + 1, 0, "import { useT } from '@/i18n'")
    } else {
      // 没 import? 在 body 开头加
      lines.unshift("import { useT } from '@/i18n'")
    }
    newBody = lines.join('\n')
  }
  // 注入 const { t } = useT() (如果没)
  if (!hasCall) {
    const lines = newBody.split('\n')
    // 找最后一个 import 行 (注入 useT 后这就是最后)
    let lastImportIdx = -1
    for (let i = 0; i < lines.length; i++) {
      if (/^import\s/.test(lines[i].trim())) lastImportIdx = i
    }
    if (lastImportIdx >= 0) {
      lines.splice(lastImportIdx + 1, 0, '', 'const { t } = useT()')
    } else {
      lines.unshift('const { t } = useT()', '')
    }
    newBody = lines.join('\n')
  }

  return { content: content.replace(full, openTag + newBody + closeTag), injected: true }
}

// === 5. 处理每个文件 ===
const results = []
for (const rel of findVueFiles()) {
  const abs = path.join(ROOT, rel)
  if (!fs.existsSync(abs)) {
    console.error(`[skip] ${rel} not found`)
    continue
  }
  const content = fs.readFileSync(abs, 'utf8')
  const tplMatch = content.match(/(<template[^>]*>)([\s\S]*?)(<\/template>)/)
  if (!tplMatch) continue
  const [full, openTag, template, closeTag] = tplMatch
  const { modified, count, matches } = replaceTemplate(template, rel)
  if (count === 0) continue
  // 替换 template + 注入 useT (如需要)
  let newContent = content.replace(full, openTag + modified + closeTag)
  const ensured = ensureUseT(newContent)
  newContent = ensured.content
  results.push({ file: rel, count, matches, injected: ensured.injected, originalLength: content.length })

  if (apply) {
    fs.writeFileSync(abs, newContent, 'utf8')
  }
}

// === 5. 输出报告 ===
const totalReplaced = results.reduce((s, r) => s + r.count, 0)
console.log(`\n=== ${apply ? 'APPLIED' : 'DRY-RUN'} i18n batch replace ===`)
console.log(`Files modified: ${results.length}`)
console.log(`Total replacements: ${totalReplaced}\n`)

results.sort((a, b) => b.count - a.count)
for (const r of results) {
  const tag = r.injected ? '+ useT INJECTED' : '✓ useT'
  console.log(`${r.count.toString().padStart(3)} | ${r.file} (${tag})`)
  for (const m of r.matches.slice(0, 5)) {
    console.log(`     · [${m.type}] '${m.zh}' → t('${m.key}')`)
  }
  if (r.matches.length > 5) {
    console.log(`     · ... and ${r.matches.length - 5} more`)
  }
}

if (!apply) {
  console.log('\n--- Dry run. Add --apply to write changes. ---')
} else {
  console.log('\n--- Files written. Verify with git diff. ---')
}
