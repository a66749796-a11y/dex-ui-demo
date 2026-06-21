#!/usr/bin/env node
/**
 * 扫描 Vue 文件 script/template 中"非注释"的 CJK (用户可见的残留).
 * 用法: node scripts/scan-page-code-cjk.mjs src/pages/HomePage.vue
 */
import fs from 'node:fs'

const target = process.argv[2]
if (!target) {
  console.error('Usage: node scripts/scan-page-code-cjk.mjs <file>')
  process.exit(1)
}
const src = fs.readFileSync(target, 'utf8')

// 把注释替换为等长空白, 保持行号
function stripComments(text) {
  // 先 /* ... */ (可跨行) → 用空白保留行号
  text = text.replace(/\/\*[\s\S]*?\*\//g, s => s.replace(/[^\n]/g, ' '))
  // 再 <!-- ... --> (HTML 注释)
  text = text.replace(/<!--[\s\S]*?-->/g, s => s.replace(/[^\n]/g, ' '))
  // 行内 //
  text = text
    .split('\n')
    .map(line => {
      // 粗暴: 如果 // 不在字符串内部, 截断
      // 简化: 找 // 不紧跟 http(s):
      const m = line.match(/^(.*?)\/\/(?!\S*['"]:).*/)
      if (m && !/['"`]/.test(m[1].slice(m[1].lastIndexOf('//')))) return m[1]
      return line
    })
    .join('\n')
  return text
}

const stripped = stripComments(src)
const lines = stripped.split('\n')
const orig = src.split('\n')
let hits = 0
lines.forEach((l, i) => {
  if (/[\u4e00-\u9fff]/.test(l)) {
    hits++
    console.log(`${String(i + 1).padStart(4)} | ${orig[i].trim().slice(0, 180)}`)
  }
})
console.log('---')
console.log('Non-comment CJK lines:', hits)
