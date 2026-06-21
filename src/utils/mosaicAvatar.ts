/**
 * mosaicAvatar.ts — Web3 风钱包像素艺术 avatar 生成器 (v2)
 *
 * 需求 (2026-05-08): OKX 钱包那种"元宇宙"风渐变像素头像 — 不是简单 8x8 黑白 mosaic,
 * 而是多色调色板 + 渐变背景 + 10x10 网格 + 左右对称 几何纹样.
 *
 * 升级算法:
 *   1. seed 经 FNV-1a 哈希派生 3 种色相 (主色 H, 辅色 H+60°, 强调 H+180°) + 全部 HSL 编码.
 *   2. 10x10 网格 (偶数列保证中央完美对称), 左 5 列 50 cell 由 hash bits 决策三态 (空/主色/辅色),
 *      右 5 列镜像左半边; 对角线点缀强调色 (10% 概率).
 *   3. 背景: 线性渐变 (主色浅调 → 辅色浅调), 45° 方向.
 *   4. 输出 dataURL, 对不安全字符 (空格 < > #) 做 URI-encode 保证 CSS url() 解析.
 *
 * 向后兼容: 保留同名导出 mosaicAvatarSvg / mosaicAvatarBg. 原 8x8 单色版弃用.
 *
 * 性能: 同步, 单次 < 1ms; 调用方可自行 memo cache.
 *
 * @example
 *   const url = mosaicAvatarSvg('bc1qxy...wzj', 80)
 *   // <img :src="url" />
 */

/** FNV-1a 32-bit 哈希 — 轻量, 无需 crypto. */
function fnv1a(input: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** 从 seed 派生独立的 n-bit 伪随机流, 用于驱动 cell 决策. 返回 BigInt 大小至少 nBits. */
function deriveBits(seed: string, nBits: number): bigint {
  let out = 0n
  const chunks = Math.ceil(nBits / 32)
  for (let i = 0; i < chunks; i++) {
    const h = fnv1a(`${seed}:b${i}`)
    out = (out << 32n) | BigInt(h)
  }
  return out
}

function hsl(h: number, s: number, l: number): string {
  return `hsl(${Math.round(h)} ${s}% ${l}%)`
}

/**
 * 从 seed 派生 通用风 Web3 调色板.
 * - 主色 fg1: 主色相, 饱和 70, 亮度 55 (鲜艳)
 * - 辅色 fg2: 主色相 +60°, 饱和 72, 亮度 50 (邻近色)
 * - 强调 fg3: 主色相 +180°, 饱和 80, 亮度 60 (对比色 — 给对角线点缀)
 * - 背景 bg1/bg2: 主色与辅色的浅调 (亮度 28/24), 做渐变
 */
function derivePalette(seed: string): { fg1: string; fg2: string; fg3: string; bg1: string; bg2: string } {
  const h32 = fnv1a(`${seed}:palette`)
  const baseHue = h32 % 360
  const sat1 = 62 + ((h32 >> 4) % 18)       // 62-79
  const sat2 = 65 + ((h32 >> 12) % 18)      // 65-82
  return {
    fg1: hsl(baseHue, sat1, 54),
    fg2: hsl((baseHue + 60) % 360, sat2, 50),
    fg3: hsl((baseHue + 180) % 360, 78, 62),
    bg1: hsl(baseHue, 58, 28),
    bg2: hsl((baseHue + 80) % 360, 55, 24),
  }
}

/** 安全 URI encode — 对 CSS url() 里危险字符 (空格, <, >, #, ', ") 做百分号转义. */
function encodeSvgForUrl(svg: string): string {
  return svg
    .replace(/"/g, "'")
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E')
    .replace(/#/g, '%23')
    .replace(/\s+/g, ' ')
    .replace(/ /g, '%20')
}

/**
 * 生成 v2 Web3 风 mosaic avatar SVG, 输出为 dataURL (CSS url() 安全).
 * @param seed 钱包 id / 地址 / 任意稳定字符串
 * @param size 输出像素尺寸 (默认 40)
 */
export function mosaicAvatarSvg(seed: string, size: number = 40): string {
  if (!seed) seed = '_anon_'
  const grid = 10                              // 10x10 网格
  const half = 5                               // 左 5 列镜像到右 5 列
  const cellCount = grid * half                // 50 cells 决策
  const cell = size / grid
  const bits = deriveBits(seed, cellCount * 2) // 每 cell 2 bit (三态: 00 空 / 01 fg1 / 10 fg2 / 11 fg1-有点光泽)
  const accentBits = deriveBits(`${seed}:accent`, cellCount) // 强调色分布独立
  const { fg1, fg2, fg3, bg1, bg2 } = derivePalette(seed)

  // 预计算随机 rotation (4 种: 0/90/180/270) — 让纹样有轻微几何倾斜感
  const rot = fnv1a(`${seed}:rot`) % 4
  const rotDeg = rot * 90
  const rotCenter = size / 2

  let rects = ''
  for (let row = 0; row < grid; row++) {
    for (let col = 0; col < half; col++) {
      const idx = row * half + col
      const state = Number((bits >> BigInt(idx * 2)) & 0b11n)  // 0..3
      const accent = Number((accentBits >> BigInt(idx)) & 1n) && (idx % 9 === 0) // 1/9 cell 强调色
      let fill: string | null = null
      if (accent) fill = fg3
      else if (state === 1 || state === 3) fill = fg1
      else if (state === 2) fill = fg2
      // state === 0 留空 (显露背景渐变)
      if (!fill) continue

      const mirrorCol = grid - 1 - col
      const x1 = col * cell
      const x2 = mirrorCol * cell
      const y = row * cell
      const w = cell
      const h = cell
      rects += `<rect x="${x1.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="${fill}"/>`
      if (mirrorCol !== col) {
        rects += `<rect x="${x2.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="${fill}"/>`
      }
    }
  }

  // 线性渐变背景 — Web3 元宇宙风的关键
  const gradId = `g${fnv1a(seed) >>> 0}`
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}'>` +
      `<defs>` +
        `<linearGradient id='${gradId}' x1='0%' y1='0%' x2='100%' y2='100%'>` +
          `<stop offset='0%' stop-color='${bg1}'/>` +
          `<stop offset='100%' stop-color='${bg2}'/>` +
        `</linearGradient>` +
      `</defs>` +
      `<rect width='${size}' height='${size}' fill='url(%23${gradId})'/>` +
      `<g transform='rotate(${rotDeg} ${rotCenter} ${rotCenter})'>${rects}</g>` +
    `</svg>`

  return 'data:image/svg+xml;utf8,' + encodeSvgForUrl(svg)
}

/**
 * 给 v-bind:style 直接用的 background-image 表达式.
 * @example
 *   :style="{ backgroundImage: mosaicAvatarBg(wallet.id) }"
 */
export function mosaicAvatarBg(seed: string, size: number = 40): string {
  return `url("${mosaicAvatarSvg(seed, size)}")`
}
