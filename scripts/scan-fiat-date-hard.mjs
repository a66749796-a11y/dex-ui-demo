#!/usr/bin/env node
/**
 * 扫描全局硬编码点位:
 *   - 货币符号 ¥ / ￥ (除非已是 t(...))
 *   - 日期 toLocaleString('zh-...')
 *   - 字面 'zh-CN' / 'en-US' (除字典 / locale 元数据外)
 *
 * 用法: node scripts/scan-fiat-date-hard.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, ent.name)
    if (ent.isDirectory()) walk(fp, out)
    else if (/\.(vue|ts|js|tsx|jsx)$/.test(ent.name)) out.push(fp)
  }
  return out
}

const files = walk(path.join(ROOT, 'src'))
const hits = []
for (const fp of files) {
  // 跳过 i18n 字典自身
  if (/\/i18n\/(zh|en|ja|ko|fr)\.ts$/.test(fp)) continue
  if (/\/i18n\/index\.ts$/.test(fp)) continue
  if (/useFiat\.ts$/.test(fp)) continue
  if (/useDisplayCurrencyStore\.ts$/.test(fp)) continue
  const rel = path.relative(ROOT, fp)
  const lines = fs.readFileSync(fp, 'utf8').split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const trimmed = line.trim()
    // 跳过注释
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('<!--')) continue
    // ¥ 硬编码 (排除 import / 注释 / 模板 t() 块 / 已经是 fiat.format 的)
    if (/[¥￥]/.test(line) && !/import\s/.test(line) && !/^\s*\*/.test(line)) {
      hits.push({ kind: 'CNY', rel, line: i + 1, code: trimmed.slice(0, 120) })
    }
    // toLocaleString('zh-...') / 'zh_CN' 等
    if (/toLocaleString\s*\(\s*['"]zh[-_]/.test(line)) {
      hits.push({ kind: 'zhLocale', rel, line: i + 1, code: trimmed.slice(0, 120) })
    }
    // 字面量 'zh-CN' / 'en-US' (排除 LOCALE 元数据声明上下文 - 简单按 key 名过滤)
    if (/['"](zh-CN|en-US|ja-JP|ko-KR|zh-TW)['"]/.test(line)) {
      // 排除 useLocaleStore options / LOCALE_BCP47 之类
      if (/LOCALE_BCP47|LOCALE_META|i18nCode|locale\.code|getIntlLocale/.test(line)) continue
      hits.push({ kind: 'bcp47Lit', rel, line: i + 1, code: trimmed.slice(0, 120) })
    }
  }
}

const byKind = hits.reduce((m, h) => ((m[h.kind] = (m[h.kind] || 0) + 1), m), {})
console.log('=== Fiat / Date hard-code scan ===')
console.log(JSON.stringify(byKind, null, 2))
console.log('---')
hits.sort((a, b) => a.kind.localeCompare(b.kind) || a.rel.localeCompare(b.rel) || a.line - b.line)
for (const h of hits) {
  console.log(`[${h.kind}] ${h.rel}:${h.line}\n    ${h.code}`)
}
console.log('---')
console.log('TOTAL:', hits.length)
