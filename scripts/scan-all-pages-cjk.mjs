#!/usr/bin/env node
/**
 * 批量扫描 src/pages/*.vue 与 src/components/*.vue 的非注释 CJK 行数,
 * 按 TOP N 输出,用于规划精修轮次.
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOTS = ['src/pages', 'src/components']

function stripComments(text) {
  text = text.replace(/\/\*[\s\S]*?\*\//g, s => s.replace(/[^\n]/g, ' '))
  text = text.replace(/<!--[\s\S]*?-->/g, s => s.replace(/[^\n]/g, ' '))
  text = text
    .split('\n')
    .map(line => {
      const m = line.match(/^(.*?)\/\/(?!\S*['"]:).*/)
      if (m && !/['"`]/.test(m[1].slice(m[1].lastIndexOf('//')))) return m[1]
      return line
    })
    .join('\n')
  return text
}

function scanFile(abs) {
  const src = fs.readFileSync(abs, 'utf8')
  const stripped = stripComments(src)
  const lines = stripped.split('\n')
  let count = 0
  lines.forEach(l => {
    if (/[\u4e00-\u9fff]/.test(l)) count++
  })
  return count
}

function walk(dir, acc) {
  if (!fs.existsSync(dir)) return
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name)
    if (ent.isDirectory()) walk(full, acc)
    else if (ent.isFile() && ent.name.endsWith('.vue')) acc.push(full)
  }
}

const files = []
for (const r of ROOTS) walk(r, files)

const rows = []
for (const f of files) {
  try {
    const n = scanFile(f)
    if (n > 0) rows.push({ file: f, count: n })
  } catch {}
}
rows.sort((a, b) => b.count - a.count)

console.log(`Scanned files: ${files.length}`)
console.log(`Files with CJK (non-comment): ${rows.length}`)
console.log(`Total non-comment CJK lines: ${rows.reduce((s, r) => s + r.count, 0)}`)
console.log('---')
console.log('TOP 40:')
rows.slice(0, 40).forEach(r => {
  console.log(`${String(r.count).padStart(4)}  ${r.file}`)
})
