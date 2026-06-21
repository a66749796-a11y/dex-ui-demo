<template>
  <div class="touch-demo-page">
    <!-- 顶部导航 -->
    <div class="top-bar">
      <div class="back-button" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
      <div class="title">触控功能演示</div>
      <div class="right-space"></div>
    </div>

    <div class="content mobile-scroll">
      <!-- 1. 基础触控反馈 -->
      <section class="demo-section">
        <h2 class="section-title">1. 基础触控反馈</h2>
        <div class="demo-grid">
          <button class="mobile-btn mobile-btn-primary touch-feedback" @click="showToast('普通按钮点击')">
            普通按钮
          </button>
          <button class="mobile-btn mobile-btn-secondary touch-feedback-soft" @click="showToast('柔和反馈点击')">
            柔和反馈
          </button>
          <div class="touch-ripple touch-feedback demo-card" @click="showToast('涟漪效果点击')">
            涟漪效果
          </div>
        </div>
      </section>

      <!-- 2. 手势识别 -->
      <section class="demo-section">
        <h2 class="section-title">2. 手势识别</h2>
        <div class="gesture-area" 
             ref="gestureAreaRef">
          <div class="gesture-instruction">
            {{ gestureInstruction }}
          </div>
          <div class="gesture-feedback" v-if="lastGesture">
            检测到: <strong>{{ lastGesture }}</strong>
          </div>
        </div>
        <div class="gesture-history">
          <div v-for="(gesture, index) in gestureHistory" :key="index" class="gesture-item">
            {{ gesture }}
          </div>
        </div>
      </section>

      <!-- 3. 滑动删除 -->
      <section class="demo-section">
        <h2 class="section-title">3. 滑动删除</h2>
        <div class="swipe-list">
          <div v-for="item in swipeItems" :key="item.id" class="swipeable-item">
            <div class="swipe-content">
              <div class="item-icon">{{ item.icon }}</div>
              <div class="item-content">
                <div class="item-title">{{ item.title }}</div>
                <div class="item-subtitle">{{ item.subtitle }}</div>
              </div>
              <div class="item-value">{{ item.value }}</div>
            </div>
            <div class="swipe-actions">
              <button class="swipe-action-btn" @click="deleteItem(item.id)">{{ t('common.delete') }}</button>
              <button class="swipe-action-btn" @click="editItem(item.id)">{{ t('common.edit') }}</button>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. 下拉刷新 -->
      <section class="demo-section">
        <h2 class="section-title">4. 下拉刷新</h2>
        <div class="pull-refresh-demo" ref="pullRefreshRef">
          <div class="refresh-content">
            <div v-for="item in refreshItems" :key="item" class="refresh-item">
              项目 {{ item }}
            </div>
          </div>
        </div>
        <div class="refresh-status">
          最后刷新: {{ lastRefreshTime }}
        </div>
      </section>

      <!-- 5. 移动端输入优化 -->
      <section class="demo-section">
        <h2 class="section-title">5. 移动端输入优化</h2>
        <div class="input-demo">
          <input 
            type="text" 
            class="mobile-input" 
            placeholder="点击测试输入框优化"
            v-model="inputText"
            @focus="onInputFocus"
            @blur="onInputBlur"
          />
          <div class="input-hint">
            虚拟键盘弹出时会自动滚动到可视区域
          </div>
        </div>
      </section>

      <!-- 6. 长按菜单 -->
      <section class="demo-section">
        <h2 class="section-title">6. 长按菜单</h2>
        <div class="long-press-area" 
             @touchstart="startLongPress"
             @touchend="endLongPress">
          <div class="long-press-instruction">
            {{ longPressInstruction }}
          </div>
          <div class="long-press-timer" v-if="isLongPressing">
            长按中: {{ longPressDuration }}ms
          </div>
        </div>
        <div class="action-sheet" v-if="showActionSheet">
          <div class="action-sheet-backdrop" @click="closeActionSheet"></div>
          <div class="action-sheet-content">
            <div class="action-sheet-title">选择操作</div>
            <div class="action-sheet-options">
              <div class="action-sheet-option" @click="selectAction('copy')">{{ t('common.copy') }}</div>
              <div class="action-sheet-option" @click="selectAction('share')">{{ t('common.share') }}</div>
              <div class="action-sheet-option destructive" @click="selectAction('delete')">{{ t('common.delete') }}</div>
            </div>
            <div class="action-sheet-cancel" @click="closeActionSheet">{{ t('common.cancel') }}</div>
          </div>
        </div>
      </section>

      <!-- 7. 多点触控 -->
      <section class="demo-section">
        <h2 class="section-title">7. 多点触控</h2>
        <div class="multi-touch-area" 
             ref="multiTouchRef"
             @touchmove="onMultiTouchMove">
          <div class="multi-touch-info">
            触摸点: {{ touchPoints.length }}
            <div v-if="touchPoints.length >= 2">
              距离: {{ touchDistance.toFixed(0) }}px
              缩放: {{ touchScale.toFixed(2) }}x
            </div>
          </div>
          <div class="touch-points">
            <div 
              v-for="point in touchPoints" 
              :key="point.id"
              class="touch-point"
              :style="{
                left: point.x + 'px',
                top: point.y + 'px'
              }">
              {{ point.id }}
            </div>
          </div>
        </div>
      </section>

      <!-- 8. 设备检测 -->
      <section class="demo-section">
        <h2 class="section-title">8. 设备检测</h2>
        <div class="device-info">
          <div class="info-item">
            <span class="info-label">触摸设备:</span>
            <span class="info-value">{{ isTouchDevice ? '是' : '否' }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">设备类型:</span>
            <span class="info-value">{{ deviceType }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">屏幕尺寸:</span>
            <span class="info-value">{{ screenWidth }} × {{ screenHeight }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">像素密度:</span>
            <span class="info-value">{{ pixelRatio.toFixed(1) }}</span>
          </div>
        </div>
      </section>
    </div>

    <!-- 底部提示 -->
    <div class="bottom-hint" v-if="showGestureHint">
      <div class="gesture-hint">
        <span class="gesture-hint-icon">👆</span>
        尝试各种手势操作
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'

import { 

  addTouchListeners, 
  createSwipeToDelete, 
  createPullToRefresh,
  isTouchDevice as checkTouchDevice,
  getTouchDeviceType
} from '../utils/touch-utils'
import { useT } from '@/i18n'

const { t } = useT()




const router = useRouter()
const route = useRoute()

// 1. 基础触控反馈
const showToast = (message: string) => {
  alert(message) // 简化版，实际应用中可以使用更优雅的提示
}

// 2. 手势识别
const gestureAreaRef = ref<HTMLElement | null>(null)
const gestureInstruction = ref('在此区域尝试各种手势：点击、滑动、长按')
const lastGesture = ref('')
const gestureHistory = ref<string[]>([])

const onGestureTouchStart = () => {
  // 手势开始
}

const onGestureTouchEnd = () => {
  // 手势结束
}

// 3. 滑动删除
const swipeItems = ref([
  { id: 1, icon: '💰', title: '比特币', subtitle: 'BTC', value: '¥245,000' },
  { id: 2, icon: '🪙', title: '以太坊', subtitle: 'ETH', value: '¥18,500' },
  { id: 3, icon: '💎', title: '莱特币', subtitle: 'LTC', value: '¥1,200' },
  { id: 4, icon: '🌟', title: '狗狗币', subtitle: 'DOGE', value: '¥850' },
])

const deleteItem = (id: number) => {
  swipeItems.value = swipeItems.value.filter(item => item.id !== id)
  showToast(`已删除项目 ${id}`)
}

const editItem = (id: number) => {
  showToast(`编辑项目 ${id}`)
}

// 4. 下拉刷新
const pullRefreshRef = ref<HTMLElement | null>(null)
const refreshItems = ref([1, 2, 3, 4, 5])
const lastRefreshTime = ref('从未刷新')

const handleRefresh = async () => {
  return new Promise<void>((resolve) => {
    setTimeout(() => {
      const newItem = refreshItems.value.length + 1
      refreshItems.value.unshift(newItem)
      lastRefreshTime.value = new Date().toLocaleTimeString()
      showToast('刷新完成')
      resolve()
    }, 1000)
  })
}

// 5. 移动端输入优化
const inputText = ref('')
const onInputFocus = () => {
}

const onInputBlur = () => {
}

// 6. 长按菜单
const longPressInstruction = ref('长按此区域显示操作菜单')
const isLongPressing = ref(false)
const longPressDuration = ref(0)
const showActionSheet = ref(false)
let longPressTimer: NodeJS.Timeout | null = null

const startLongPress = () => {
  isLongPressing.value = true
  const startTime = Date.now()
  
  longPressTimer = setInterval(() => {
    longPressDuration.value = Date.now() - startTime
    
    if (longPressDuration.value >= 500) {
      // 长按超过500ms，显示菜单
      clearInterval(longPressTimer!)
      showActionSheet.value = true
      isLongPressing.value = false
    }
  }, 10)
}

const endLongPress = () => {
  if (longPressTimer) {
    clearInterval(longPressTimer)
    longPressTimer = null
  }
  
  if (longPressDuration.value < 500) {
    // 短按，不显示菜单
    showToast('短按')
  }
  
  isLongPressing.value = false
  longPressDuration.value = 0
}

const closeActionSheet = () => {
  showActionSheet.value = false
}

const selectAction = (action: string) => {
  showToast(`选择了: ${action}`)
  closeActionSheet()
}

// 7. 多点触控
const multiTouchRef = ref<HTMLElement | null>(null)
const touchPoints = ref<Array<{id: number, x: number, y: number}>>([])
const touchDistance = ref(0)
const touchScale = ref(1)

const onMultiTouchStart = (event: TouchEvent) => {
  updateTouchPoints(event)
}

const onMultiTouchMove = (event: TouchEvent) => {
  updateTouchPoints(event)
  
  if (touchPoints.value.length === 2) {
    const dx = touchPoints.value[0].x - touchPoints.value[1].x
    const dy = touchPoints.value[0].y - touchPoints.value[1].y
    touchDistance.value = Math.sqrt(dx * dx + dy * dy)
    
    // 计算缩放比例（简化版）
    touchScale.value = touchDistance.value / 100
  }
}

const onMultiTouchEnd = (event: TouchEvent) => {
  updateTouchPoints(event)
}

const updateTouchPoints = (event: TouchEvent) => {
  const touches = Array.from(event.touches)
  touchPoints.value = touches.map((touch, index) => ({
    id: index + 1,
    x: touch.clientX - (multiTouchRef.value?.getBoundingClientRect().left || 0),
    y: touch.clientY - (multiTouchRef.value?.getBoundingClientRect().top || 0)
  }))
}

// 8. 设备检测
const isTouchDevice = ref(false)
const deviceType = ref('')
const screenWidth = ref(0)
const screenHeight = ref(0)
const pixelRatio = ref(1)

// 9. 手势提示
const showGestureHint = ref(true)

// 初始化
onMounted(() => {
  // 设备检测
  isTouchDevice.value = checkTouchDevice()
  deviceType.value = getTouchDeviceType()
  screenWidth.value = window.innerWidth
  screenHeight.value = window.innerHeight
  pixelRatio.value = window.devicePixelRatio
  
  // 设置手势区域
  if (gestureAreaRef.value) {
    addTouchListeners(gestureAreaRef.value, {
      onTap: (x, y) => {
        lastGesture.value = `点击 (${x.toFixed(0)}, ${y.toFixed(0)})`
        gestureHistory.value.unshift(lastGesture.value)
      },
      onLongPress: (x, y) => {
        lastGesture.value = `长按 (${x.toFixed(0)}, ${y.toFixed(0)})`
        gestureHistory.value.unshift(lastGesture.value)
      },
      onSwipe: (direction, distance) => {
        lastGesture.value = `${direction}滑动 ${distance.toFixed(0)}px`
        gestureHistory.value.unshift(lastGesture.value)
      }
    })
  }
  
  // 设置滑动删除
  document.querySelectorAll('.swipeable-item').forEach((element, index) => {
    createSwipeToDelete(element as HTMLElement, () => {
      deleteItem(index + 1)
    })
  })
  
  // 设置下拉刷新
  if (pullRefreshRef.value) {
    createPullToRefresh(pullRefreshRef.value, handleRefresh)
  }
  
  // 隐藏手势提示
  setTimeout(() => {
    showGestureHint.value = false
  }, 5000)
})

// 清理
onUnmounted(() => {
  // 清理工作
})

// 返回
const goBack = () => {
  safeBack(router, route.name as string)
}
</script>

<style scoped>
.touch-demo-page {
  background: #FAFAFA;
  min-height: 100%;
}

.top-bar {
  background: white;
  padding: 12px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid #EAECEF;
  position: sticky;
  top: 0;
  z-index: 100;
}

.back-button {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #f3f4f6;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 700;
  color: #1E2329;
  cursor: pointer;
}

.title {
  font-weight: 700;
  font-size: 18px;
  color: #1E2329;
}

.right-space {
  width: 36px;
}

.content {
  padding: 16px;
}

.demo-section {
  background: white;
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}

.section-title {
  font-weight: 700;
  font-size: 18px;
  color: #1E2329;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 2px solid #f3f4f6;
}

.demo-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.demo-card {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: white;
  padding: 20px;
  border-radius: 12px;
  text-align: center;
  font-weight: 700;
  cursor: pointer;
}

.gesture-area {
  background: #FAFAFA;
  border: 2px dashed #d1d5db;
  border-radius: 12px;
  padding: 40px 20px;
  text-align: center;
  margin-bottom: 12px;
  cursor: pointer;
  user-select: none;
  transition: all 0.2s ease;
}

.gesture-area:active {
  background: #F5F5F5;
  border-color: #f7931a;
}

.gesture-instruction {
  color: #707A8A;
  font-size: 14px;
  margin-bottom: 8px;
}

.gesture-feedback {
  color: #f7931a;
  font-size: 16px;
  font-weight: 700;
}

.gesture-history {
  max-height: 120px;
  overflow-y: auto;
  background: #FAFAFA;
  border-radius: 8px;
  padding: 8px;
}

.gesture-item {
  padding: 6px 12px;
  border-bottom: 1px solid #EAECEF;
  font-size: 12px;
  color: #4b5563;
}

.gesture-item:last-child {
  border-bottom: none;
}

.swipe-list {
  background: white;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #EAECEF;
}

.swipeable-item {
  position: relative;
  overflow: hidden;
}

.swipe-content {
  display: flex;
  align-items: center;
  padding: 16px;
  background: white;
  transition: transform 0.3s ease;
}

.swipe-actions {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  padding-right: 12px;
  background: linear-gradient(to left, rgba(244, 91, 115, 0.9), rgba(244, 91, 115, 0.7));
  transform: translateX(100%);
  transition: transform 0.3s ease;
}

.swipe-action-btn {
  padding: 8px 16px;
  background: white;
  color: #F45B73;
  border-radius: 6px;
  font-weight: 700;
  font-size: 14px;
  margin-left: 8px;
  white-space: nowrap;
  border: none;
  cursor: pointer;
}

.item-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: rgba(247, 147, 26, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  margin-right: 12px;
}

.item-content {
  flex: 1;
}

.item-title {
  font-weight: 700;
  font-size: 16px;
  color: #1E2329;
  margin-bottom: 4px;
}

.item-subtitle {
  font-size: 14px;
  color: #707A8A;
}

.item-value {
  font-weight: 700;
  font-size: 16px;
  color: #1E2329;
}

.pull-refresh-demo {
  background: #FAFAFA;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #EAECEF;
  max-height: 200px;
  overflow-y: auto;
}

.refresh-content {
  padding: 8px;
}

.refresh-item {
  padding: 12px 16px;
  background: white;
  border-radius: 8px;
  margin-bottom: 8px;
  font-weight: 700;
  color: #1E2329;
}

.refresh-item:last-child {
  margin-bottom: 0;
}

.refresh-status {
  text-align: center;
  color: #707A8A;
  font-size: 14px;
  margin-top: 8px;
}

.input-demo {
  margin-top: 12px;
}

.input-hint {
  font-size: 12px;
  color: #707A8A;
  margin-top: 8px;
  text-align: center;
}

.long-press-area {
  background: #FAFAFA;
  border: 2px solid #d1d5db;
  border-radius: 12px;
  padding: 40px 20px;
  text-align: center;
  cursor: pointer;
  user-select: none;
  transition: all 0.2s ease;
}

.long-press-area:active {
  background: #F5F5F5;
  border-color: #f7931a;
}

.long-press-instruction {
  color: #707A8A;
  font-size: 14px;
  margin-bottom: 8px;
}

.long-press-timer {
  color: #f7931a;
  font-size: 16px;
  font-weight: 700;
}

.action-sheet {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1000;
}

.action-sheet-backdrop {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
}

.action-sheet-content {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: white;
  border-radius: 20px 20px 0 0;
  padding-bottom: env(safe-area-inset-bottom, 20px);
}

.action-sheet-title {
  padding: 20px;
  text-align: center;
  font-weight: 700;
  font-size: 16px;
  color: #1E2329;
  border-bottom: 1px solid #EAECEF;
}

.action-sheet-options {
  padding: 8px 0;
}

.action-sheet-option {
  padding: 16px;
  text-align: center;
  font-size: 16px;
  color: #1E2329;
  border-bottom: 1px solid #f3f4f6;
  transition: background 0.2s ease;
}

.action-sheet-option:active {
  background: #FAFAFA;
}

.action-sheet-option.destructive {
  color: #F45B73;
  font-weight: 700;
}

.action-sheet-cancel {
  margin-top: 8px;
  padding: 16px;
  text-align: center;
  font-size: 16px;
  color: #707A8A;
  background: #FAFAFA;
  border-radius: 0 0 20px 20px;
}

.multi-touch-area {
  background: #FAFAFA;
  border: 2px solid #d1d5db;
  border-radius: 12px;
  padding: 60px 20px;
  text-align: center;
  position: relative;
  overflow: hidden;
  user-select: none;
  height: 200px;
}

.multi-touch-info {
  color: #707A8A;
  font-size: 14px;
  margin-bottom: 12px;
}

.touch-points {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
}

.touch-point {
  position: absolute;
  width: 40px;
  height: 40px;
  background: #f7931a;
  color: white;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 16px;
  transform: translate(-50%, -50%);
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.15);
}

.device-info {
  background: #FAFAFA;
  border-radius: 12px;
  padding: 16px;
}

.info-item {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid #EAECEF;
}

.info-item:last-child {
  border-bottom: none;
}

.info-label {
  color: #707A8A;
  font-size: 14px;
}

.info-value {
  color: #1E2329;
  font-weight: 700;
  font-size: 14px;
}

.bottom-hint {
  position: fixed;
  bottom: 80px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  z-index: 999;
}

.gesture-hint {
  background: rgba(0, 0, 0, 0.8);
  color: white;
  padding: 12px 20px;
  border-radius: 25px;
  font-size: 14px;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 8px;
  animation: fadeInOut 3s ease;
}

.gesture-hint-icon {
  font-size: 18px;
}

@keyframes fadeInOut {
  0%, 100% { opacity: 0; }
  10%, 90% { opacity: 1; }
}

/* 响应式调整 */
@media (max-width: 768px) {
  .demo-grid {
    grid-template-columns: 1fr;
  }
  
  .gesture-area,
  .long-press-area,
  .multi-touch-area {
    padding: 30px 15px;
  }
}
</style>