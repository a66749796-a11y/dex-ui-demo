// [SAFETY-NEUTERED] wasm 加载器 —— 纯 UI 展示版已禁用,不加载任何引擎。
//   - loadDEMOWasm() 不加载、不实例化、不注入任何对象,返回 false;
//   - isWasmReady() 返回 false;
//   - 不在 window 上挂任何对象。
// 保留导出签名,使引用方继续正常构建。

declare global {
  interface Window {
    Go: any
    demoWasm: any
    demoWasm: any
  }
}

export async function loadDEMOWasm(): Promise<boolean> {
  console.log('[wasm] (demo) wasm 引擎已禁用,纯 UI 展示版不加载任何真实钱包/通道引擎。')
  return false
}

export function isWasmReady(): boolean {
  return false
}
