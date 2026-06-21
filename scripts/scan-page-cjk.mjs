#!/usr/bin/env node
/**
 * 扫描单个文件所有含 CJK 的行, 按位置输出供人工精修.
 * 用法: node scripts/scan-page-cjk.mjs src/pages/HomePage.vue [--content]
 */
import fs from 'node:fs'

const target = process.argv[2]
const showContent = process.argv.includes('--content')
if (!target) {
  console.error('Usage: node scripts/scan-page-cjk.mjs <file> [--content]')
  process.exit(1)
}

const src = fs.readFileSync(target, 'utf8')
const lines = src.split('\n')
let total = 0
const cjkLines = []
lines.forEach((l, i) => {
  const m = l.match(/[\u4e00-\u9fff]/g)
  if (m) {
    total += m.length
    cjkLines.push({ line: i + 1, count: m.length, text: l })
  }
})

console.log(`File: ${target}`)
console.log(`Total lines: ${lines.length}`)
console.log(`CJK chars:   ${total}`)
console.log(`CJK lines:   ${cjkLines.length}`)
console.log('---')
if (showContent) {
  for (const c of cjkLines) {
    console.log(`${String(c.line).padStart(4)} [${c.count}]  ${c.text.trim().slice(0, 160)}`)
  }
}
