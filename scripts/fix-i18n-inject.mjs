#!/usr/bin/env node
/**
 * 修复 apply-i18n-batch 注入 useT 撞进 multi-line import 的 bug
 *
 * 症状:
 *   import {
 *   import { useT } from '@/i18n'   ← 撞入中间
 *   <original multi-line import continues>
 *   const { t } = useT()
 *     Foo,
 *     Bar
 *   } from '@/foo'
 *
 * 修复:
 *   1. 找到撞入的 import { useT } ... 行 + const { t } = useT() 行, 抽出
 *   2. 重新找 <script setup> 块所有 import 结束后的位置, 插入
 *   3. 去重: 如果已有正确的 import, 删除错误的
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const apply = process.argv.includes('--apply')

function scanVueFiles(dir) {
  const full = path.join(ROOT, dir)
  const out = []
  for (const name of fs.readdirSync(full)) {
    const abs = path.join(full, name)
    if (fs.statSync(abs).isDirectory()) continue
    if (!abs.endsWith('.vue')) continue
    out.push(path.join(dir, name))
  }
  return out
}

function fixFile(content) {
  const scriptMatch = content.match(/(<script setup[^>]*>)([\s\S]*?)(<\/script>)/)
  if (!scriptMatch) return { content, fixed: false }
  const [full, openTag, body, closeTag] = scriptMatch

  const lines = body.split('\n')

  // 1. 找出所有 injected lines:
  //    - 单独的 "import { useT } from '@/i18n'"
  //    - 单独的 "const { t } = useT()"
  const injectedImports = []
  const injectedCalls = []
  const kept = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (/^import\s*\{\s*useT\s*\}\s*from\s*['"]@\/i18n['"]\s*;?\s*$/.test(trimmed)) {
      injectedImports.push(line)
      continue
    }
    if (/^const\s*\{\s*t\s*\}\s*=\s*useT\s*\(\s*\)\s*;?\s*$/.test(trimmed)) {
      injectedCalls.push(line)
      continue
    }
    kept.push(line)
  }

  if (injectedImports.length === 0 && injectedCalls.length === 0) {
    return { content, fixed: false }
  }

  // 2. 判断 kept 里是否已有 useT 通过联合 import 被导入
  //    如: "import { useT, getLocaleMeta } from '@/i18n'"
  const hasExistingUseTImport = kept.some(line =>
    /import\s*\{[^}]*\buseT\b[^}]*\}\s*from\s*['"]@\/i18n['"]/.test(line)
  )
  const hasExistingUseTCall = kept.some(line =>
    /const\s*\{[^}]*\bt\b[^}]*\}\s*=\s*useT\s*\(\s*\)/.test(line.trim())
  )

  // 3. 找 last import end idx (支持多行 import)
  let lastImportEndIdx = -1
  let inMultiLineImport = false
  for (let i = 0; i < kept.length; i++) {
    const line = kept[i].trim()
    if (!line) continue
    if (line.startsWith('import ') && !/\bfrom\s+['"][^'"]+['"]/.test(line) && !line.endsWith(';')) {
      inMultiLineImport = true
      continue
    }
    if (inMultiLineImport) {
      if (/from\s*['"][^'"]+['"]\s*;?$/.test(line)) {
        inMultiLineImport = false
        lastImportEndIdx = i
      }
      continue
    }
    if (/^import\s.*from\s+['"][^'"]+['"]\s*;?$/.test(line)) {
      lastImportEndIdx = i
    }
  }

  // 4. 计算要插入什么
  const toInsert = []
  if (!hasExistingUseTImport) toInsert.push("import { useT } from '@/i18n'")
  if (!hasExistingUseTCall) {
    if (toInsert.length === 0) {
      // 已有 import, 只加 const 调用 (前留空行)
      toInsert.push('', 'const { t } = useT()')
    } else {
      toInsert.push('', 'const { t } = useT()')
    }
  }

  // 如果不需要插任何东西, 只是清理多余的 injected lines
  if (toInsert.length === 0) {
    const newBody = kept.join('\n')
    return { content: content.replace(full, openTag + newBody + closeTag), fixed: true }
  }

  // 插入到 last import 之后
  const insertAt = lastImportEndIdx + 1
  kept.splice(insertAt, 0, ...toInsert)

  const newBody = kept.join('\n')
  return { content: content.replace(full, openTag + newBody + closeTag), fixed: true }
}

const files = scanVueFiles('src/pages')
let fixed = 0
for (const rel of files) {
  const abs = path.join(ROOT, rel)
  const content = fs.readFileSync(abs, 'utf8')
  const result = fixFile(content)
  if (!result.fixed) continue
  fixed++
  console.log(`  fix: ${rel}`)
  if (apply) fs.writeFileSync(abs, result.content, 'utf8')
}
console.log(`\n${apply ? 'APPLIED' : 'DRY-RUN'}: ${fixed} files need fix`)
if (!apply) console.log('Add --apply to write.')
