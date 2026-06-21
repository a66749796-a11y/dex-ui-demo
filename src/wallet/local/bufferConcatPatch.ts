// Buffer.concat 兼容 patch — 主线程 + Worker realm 都要 import. // [SAFETY-SCRUBBED]
//
// 背景: 浏览器 buffer polyfill 的 `Buffer.concat([...])` 严格要求每个元素都是 Buffer,
//      而 Node 的 Buffer.concat 较宽松, 某些调用方会传 hex string / Uint8Array / undefined.
// 处理: 把每个非 Buffer 元素自动 `Buffer.from(x, 'hex' | 'utf8')` wrap, 让浏览器 polyfill
//      行为跟 Node Buffer.concat 对齐.
// 覆盖: 主线程入口与 Worker 入口各 import 一次 (Worker 独立 globalThis, 主线程 patch 进不到).

import { Buffer as BufferShim } from 'buffer'

if (typeof globalThis !== 'undefined') {
  ;(globalThis as any).Buffer = (globalThis as any).Buffer || BufferShim
  const B: any = (globalThis as any).Buffer
  if (B && typeof B.concat === 'function' && !B.__dexConcatPatched) {
    const orig = B.concat.bind(B)
    B.concat = function patchedConcat(list: any[], totalLength?: number) {
      if (!Array.isArray(list)) return orig(list, totalLength)
      const fixed = list.map((x: any) => {
        if (x == null) return B.alloc(0) // 真兜底: undefined / null 真当空 Buffer
        if (B.isBuffer && B.isBuffer(x)) return x
        if (x instanceof Uint8Array) return B.from(x.buffer, x.byteOffset, x.byteLength)
        if (typeof x === 'string') {
          // 真智能识别: 纯 hex 真用 'hex' decode, 其他真 utf-8
          if (/^[0-9a-fA-F]+$/.test(x) && x.length % 2 === 0) return B.from(x, 'hex')
          return B.from(x, 'utf8')
        }
        return B.from(x)
      })
      return orig(fixed, totalLength)
    }
    B.__dexConcatPatched = true
  }
}
