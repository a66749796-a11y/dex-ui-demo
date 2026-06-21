// =====================================================================
// useSharePoster — 一键合成"地址/订单/收款"二维码海报 (.2)
// =====================================================================
// 用法:
//   const { generatePoster, sharing, lastDataUrl } = useSharePoster()
//   const dataUrl = await generatePoster({
//     title: 'DEMO 钱包地址',
//     subtitle: '扫码向我转账',
//     qrText: 'bc1q...',
//     bottomText: 'bc1q...',         // 在 QR 下方显示文字 (地址)
//     accent: '#FFC107',
//   })
//   // dataUrl 是 PNG base64, 可直接 <img :src> 或 download
// =====================================================================

import { ref } from 'vue'
import QRCode from 'qrcode'

export interface PosterOptions {
  /** 顶部品牌名/标题 */
  title: string
  /** 顶部副标 */
  subtitle?: string
  /** 中间 QR 码文本 (地址 / 订单 URL) */
  qrText: string
  /** QR 下方文字 (通常是缩短的地址) */
  bottomText?: string
  /** 底部 watermark / slogan */
  watermark?: string
  /** QR 主色 (default 品牌黄) */
  accent?: string
  /** 海报宽度 px (default 750, 适配高清打印 / iPhone retina) */
  width?: number
  /** 高度 px (default 1334, 9:16 比例) */
  height?: number
  /** 卡片背景色 (default 暖白) */
  cardBg?: string
  /** 文字颜色 (default 暖黑) */
  textColor?: string
}

export function useSharePoster() {
  const sharing = ref(false)
  const lastDataUrl = ref<string | null>(null)
  const error = ref<string | null>(null)

  async function generatePoster(opts: PosterOptions): Promise<string | null> {
    sharing.value = true
    error.value = null
    try {
      const W = opts.width ?? 750
      const H = opts.height ?? 1334
      const accent = opts.accent ?? '#FFC107'
      const cardBg = opts.cardBg ?? '#FFFCF2'
      const textColor = opts.textColor ?? '#1A1410'

      const canvas = document.createElement('canvas')
      canvas.width = W
      canvas.height = H
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        throw new Error('Canvas context unavailable')
      }

      // ===== 渐变背景 =====
      const grad = ctx.createLinearGradient(0, 0, 0, H)
      grad.addColorStop(0, accent)
      grad.addColorStop(1, '#F7931A')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, W, H)

      // ===== 卡片 =====
      const padding = 60
      const cardX = padding
      const cardY = padding * 1.6
      const cardW = W - padding * 2
      const cardH = H - padding * 3
      drawRoundRect(ctx, cardX, cardY, cardW, cardH, 32)
      ctx.fillStyle = cardBg
      ctx.fill()

      // ===== 标题 =====
      ctx.fillStyle = textColor
      ctx.font = 'bold 48px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(opts.title, W / 2, cardY + 90)

      // 副标
      if (opts.subtitle) {
        ctx.font = '28px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif'
        ctx.fillStyle = '#9C8270'
        ctx.fillText(opts.subtitle, W / 2, cardY + 138)
      }

      // ===== QR 码 =====
      const qrSize = 460
      const qrX = (W - qrSize) / 2
      const qrY = cardY + 200

      const qrDataUrl = await QRCode.toDataURL(opts.qrText, {
        errorCorrectionLevel: 'M',
        margin: 2,
        width: qrSize,
        color: { dark: textColor, light: '#FFFFFF' },
      })
      const qrImg = await loadImage(qrDataUrl)
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize)

      // QR 边框
      ctx.strokeStyle = accent
      ctx.lineWidth = 4
      ctx.strokeRect(qrX, qrY, qrSize, qrSize)

      // ===== 底部地址文字 =====
      if (opts.bottomText) {
        ctx.font = '24px ui-monospace, "SF Mono", Menlo, monospace'
        ctx.fillStyle = '#9C8270'
        wrapText(ctx, opts.bottomText, W / 2, qrY + qrSize + 60, cardW - 80, 32)
      }

      // ===== 水印 =====
      const wm = opts.watermark ?? 'Powered by DEMO · 比特币原生 DEX'
      ctx.font = 'bold 22px -apple-system, "PingFang SC", sans-serif'
      ctx.fillStyle = accent
      ctx.fillText(wm, W / 2, cardY + cardH - 40)

      const dataUrl = canvas.toDataURL('image/png', 0.92)
      lastDataUrl.value = dataUrl
      return dataUrl
    } catch (e: any) {
      error.value = e?.message || 'Failed to generate poster'
      console.warn('[useSharePoster]', e)
      return null
    } finally {
      sharing.value = false
    }
  }

  /**
   * 触发浏览器下载 (PNG)
   */
  function downloadPoster(dataUrl: string, filename = 'share-poster.png') {
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  /**
   * 通过 navigator.share 调起系统分享 (iOS / Android 原生分享面板, 否则降级 download)
   */
  async function sharePoster(dataUrl: string, filename = 'share-poster.png'): Promise<'shared' | 'downloaded' | 'failed'> {
    try {
      const blob = await (await fetch(dataUrl)).blob()
      const file = new File([blob], filename, { type: 'image/png' })
      const navAny = navigator as any
      if (navAny?.canShare?.({ files: [file] }) && navAny.share) {
        await navAny.share({ files: [file], title: 'DEMO Share' })
        return 'shared'
      }
    } catch {
      /* fallthrough to download */
    }
    try {
      downloadPoster(dataUrl, filename)
      return 'downloaded'
    } catch {
      return 'failed'
    }
  }

  return { sharing, lastDataUrl, error, generatePoster, downloadPoster, sharePoster }
}

// ===== helpers =====
function drawRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = (e) => reject(e)
    img.src = src
  })
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  // 简单等宽切分 (适合 base58/bech32 地址)
  const chars = text.split('')
  const lines: string[] = []
  let line = ''
  for (const c of chars) {
    const test = line + c
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = c
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight))
}
