// =====================================================================
// useAssetHidden — 资产估值隐藏切换 (👁 / 👁‍🗨)
// =====================================================================
// 用户公共场所怕被偷瞄, 可点眼睛图标全局把所有金额数字替换为 "*****"
// 持久化到 localStorage, 全局一份单例, 任何页面读 hidden 即响应
//
// 使用:
//   const { hidden, toggle, mask } = useAssetHidden()
//   <span>{{ mask(123456.78, '$') }}</span>  // 隐藏时显示 "$ ******"
//   <button @click="toggle">{{ hidden ? '👁' : '👁‍🗨' }}</button>
// =====================================================================

import { ref, watch } from 'vue'

const STORAGE_KEY = 'dex:asset-hidden'

// 单例 (跨组件共享一个 ref)
const _hidden = ref<boolean>(loadFromStorage())
let _initialized = false

function loadFromStorage(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function saveToStorage(v: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, v ? '1' : '0')
  } catch {
    /* ignore */
  }
}

export function useAssetHidden() {
  if (!_initialized) {
    watch(_hidden, (v) => saveToStorage(v))
    _initialized = true
  }

  /**
   * 切换隐藏状态
   */
  function toggle() {
    _hidden.value = !_hidden.value
  }

  /**
   * mask(value, prefix?) — 渲染金额时统一调用
   *   隐藏时返回 "${prefix} ******"
   *   显示时返回原 stringified 值
   */
  function mask(value: string | number | null | undefined, prefix = ''): string {
    if (_hidden.value) return prefix ? `${prefix} ******` : '******'
    if (value === null || value === undefined) return '—'
    return prefix ? `${prefix}${value}` : String(value)
  }

  return {
    hidden: _hidden,
    toggle,
    mask,
  }
}
