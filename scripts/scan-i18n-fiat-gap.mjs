#!/usr/bin/env node
/**
 * 扫描 src/pages + src/components 下的 i18n / 货币硬编码
 * 输出:
 *   1. ¥ / CNY / $ 硬编码 (file:line + 行内容)
 *   2. 未接入 useT / useI18n 的页面清单
 *   3. 疑似硬编码中文字符串 (>= 4 字符连续中文)
 *
 * 用法: node scripts/scan-i18n-fiat-gap.mjs > coverage-gap.md
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SCAN_DIRS = ['src/pages', 'src/components']

function walk(dir, files = []) {
  const full = path.join(ROOT, dir)
  if (!fs.existsSync(full)) return files
  for (const name of fs.readdirSync(full)) {
    const abs = path.join(full, name)
    const stat = fs.statSync(abs)
    if (stat.isDirectory()) walk(path.join(dir, name), files)
    else if (abs.endsWith('.vue') || abs.endsWith('.ts')) files.push(path.join(dir, name))
  }
  return files
}

const FILES = SCAN_DIRS.flatMap(d => walk(d)).sort()

// 1. 货币硬编码扫描
const fiatHits = []
for (const rel of FILES) {
  const content = fs.readFileSync(path.join(ROOT, rel), 'utf8')
  const lines = content.split('\n')
  lines.forEach((line, idx) => {
    const trimmed = line.trim()
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) return
    // 检测 ¥ 或 CNY 硬编码 (排除注释和 i18n key)
    if (/['"`]¥|¥\s*[\d{]|¥\s*'|¥\s*`|'CNY'|"CNY"|`CNY`|\sCNY[\s<]/.test(line)) {
      fiatHits.push({ file: rel, line: idx + 1, content: trimmed.slice(0, 140) })
    }
  })
}

// 2. 未接 useT
const noI18n = FILES.filter(f => f.endsWith('.vue') && f.startsWith('src/pages/')).filter(rel => {
  const content = fs.readFileSync(path.join(ROOT, rel), 'utf8')
  return !/useT\s*\(|useI18n\s*\(|from ['"](@\/i18n|\.\.\/i18n)['"]/.test(content)
})

// 3. 硬编码中文 (> 3 连续汉字, 限 template 区)
const zhHits = []
const CJK = /[\u4e00-\u9fa5]{4,}/g
for (const rel of FILES.filter(f => f.endsWith('.vue'))) {
  const content = fs.readFileSync(path.join(ROOT, rel), 'utf8')
  const m = content.match(/<template[^>]*>([\s\S]*?)<\/template>/)
  if (!m) continue
  const tpl = m[1]
  const lines = content.split('\n')
  const templateStart = lines.findIndex(l => /<template/.test(l))
  const matches = new Set()
  let mm
  while ((mm = CJK.exec(tpl))) matches.add(mm[0])
  if (matches.size > 0) {
    // 定位首次出现的行号 (近似)
    const firstLine = lines.findIndex((l, i) => i > templateStart && CJK.test(l))
    zhHits.push({ file: rel, line: firstLine + 1, count: matches.size, samples: [...matches].slice(0, 3).join(' | ') })
  }
}

// 输出 markdown
console.log('# I18n / Fiat 全局响应 覆盖清单 (自动扫描)\n')
console.log(`> 生成时间: ${new Date().toISOString()}`)
console.log(`> 扫描范围: ${SCAN_DIRS.join(', ')}`)
console.log(`> 文件总数: ${FILES.length}\n`)

console.log('## 1. 货币硬编码 (¥ / CNY)\n')
console.log(`共 **${fiatHits.length}** 处命中, 分布在 **${new Set(fiatHits.map(h => h.file)).size}** 个文件:\n`)
// 按文件分组 top 20
const byFile = new Map()
for (const h of fiatHits) {
  if (!byFile.has(h.file)) byFile.set(h.file, [])
  byFile.get(h.file).push(h)
}
const sortedFiles = [...byFile.entries()].sort((a, b) => b[1].length - a[1].length)
for (const [f, hits] of sortedFiles) {
  console.log(`### \`${f}\` (${hits.length} 处)`)
  for (const h of hits.slice(0, 10)) {
    console.log(`- L${h.line}: \`${h.content.replace(/`/g, '\\`')}\``)
  }
  if (hits.length > 10) console.log(`- ... 还有 ${hits.length - 10} 处`)
  console.log('')
}

console.log('\n## 2. 未接入 useT / useI18n 的页面\n')
console.log(`共 **${noI18n.length}** 个页面缺 i18n, 语言切换对这些页无效:\n`)
for (const f of noI18n) {
  console.log(`- \`${f}\``)
}

console.log('\n## 3. 疑似硬编码中文 (template 区)\n')
console.log(`共 **${zhHits.length}** 个文件含 >= 4 字符连续中文 (可能需提 i18n):\n`)
zhHits.sort((a, b) => b.count - a.count)
for (const h of zhHits.slice(0, 40)) {
  console.log(`- \`${h.file}\` (~L${h.line}, ${h.count} 组): ${h.samples}`)
}
if (zhHits.length > 40) console.log(`\n> 省略 ${zhHits.length - 40} 个文件, 请运行完整脚本查看`)

console.log('\n## 4. 迁移优先级建议\n')
console.log('- **P0 高频页 (已迁移 v3.2)**: HomePage, BtcWalletPage, MePage, EditProfilePage')
console.log('- **P1 纯展示页 (建议 v3.3)**: AssetsPage, NftPage, InscriptionsPage, TokenInfoPage, DefiPage, SwapPage')
console.log('- **P2 轻度业务页 (建议 v3.3)**: SendPage 预览, ReceivePage, L2TransferPage, TransferIn/OutPage')
console.log('- **P3 深度业务页 (v4 后, 需重构)**: TradePage (CNY 业务绑定), TradeDepthViewPage')
console.log('- **P4 低优 (可后做)**: 设置子页 / 消息 / 推送通知等')
