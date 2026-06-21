// =====================================================================
// useNetworkStatus — 监听浏览器在线/离线 + 短暂"已恢复"提示
// =====================================================================
// 使用:
//   const { online, justRecovered } = useNetworkStatus()
//   - online: ref<boolean>  当前是否有网
//   - justRecovered: ref<boolean>  断网后刚恢复, 持 2.5s 后回 false (用于绿色 ✓ 提示)
// =====================================================================

import { onMounted, onUnmounted, ref } from 'vue'

export function useNetworkStatus() {
  const online = ref<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const justRecovered = ref<boolean>(false)
  let recoveredTimer: number | null = null

  function onOnline() {
    if (!online.value) {
      // 断网后恢复
      justRecovered.value = true
      if (recoveredTimer !== null) clearTimeout(recoveredTimer)
      recoveredTimer = window.setTimeout(() => {
        justRecovered.value = false
        recoveredTimer = null
      }, 2500)
    }
    online.value = true
  }

  function onOffline() {
    online.value = false
    justRecovered.value = false
    if (recoveredTimer !== null) {
      clearTimeout(recoveredTimer)
      recoveredTimer = null
    }
  }

  onMounted(() => {
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
  })

  onUnmounted(() => {
    window.removeEventListener('online', onOnline)
    window.removeEventListener('offline', onOffline)
    if (recoveredTimer !== null) clearTimeout(recoveredTimer)
  })

  return { online, justRecovered }
}
