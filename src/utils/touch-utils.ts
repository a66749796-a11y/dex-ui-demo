/**
 * 移动端触控工具函数
 * 为DEMO小比特币应用提供专业的移动端触控交互
 */

// ==================== 手势识别类 ====================

export interface TouchPoint {
  x: number;
  y: number;
  id: number;
  timestamp: number;
}

export interface GestureState {
  isTouching: boolean;
  touchPoints: TouchPoint[];
  startTime: number;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  velocityX: number;
  velocityY: number;
  scale: number;
  rotation: number;
}

export class TouchGestureRecognizer {
  private state: GestureState;
  private onGesture: (gesture: string, data?: any) => void;
  
  constructor(onGestureCallback: (gesture: string, data?: any) => void) {
    this.state = {
      isTouching: false,
      touchPoints: [],
      startTime: 0,
      startX: 0,
      startY: 0,
      currentX: 0,
      currentY: 0,
      velocityX: 0,
      velocityY: 0,
      scale: 1,
      rotation: 0
    };
    this.onGesture = onGestureCallback;
  }
  
  // 处理触摸开始
  handleTouchStart(event: TouchEvent): void {
    event.preventDefault();
    const touches = Array.from(event.touches);
    
    this.state.isTouching = true;
    this.state.startTime = Date.now();
    this.state.touchPoints = touches.map(touch => ({
      x: touch.clientX,
      y: touch.clientY,
      id: touch.identifier,
      timestamp: Date.now()
    }));
    
    if (touches.length === 1) {
      // 单指触摸
      this.state.startX = touches[0].clientX;
      this.state.startY = touches[0].clientY;
      this.state.currentX = touches[0].clientX;
      this.state.currentY = touches[0].clientY;
      
      this.onGesture('touchStart', {
        x: this.state.startX,
        y: this.state.startY,
        single: true
      });
    } else if (touches.length === 2) {
      // 双指触摸
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      this.state.scale = Math.sqrt(dx * dx + dy * dy);
      
      this.onGesture('pinchStart', {
        scale: this.state.scale,
        centerX: (touches[0].clientX + touches[1].clientX) / 2,
        centerY: (touches[0].clientY + touches[1].clientY) / 2
      });
    }
  }
  
  // 处理触摸移动
  handleTouchMove(event: TouchEvent): void {
    if (!this.state.isTouching) return;
    event.preventDefault();
    
    const touches = Array.from(event.touches);
    const now = Date.now();
    const deltaTime = now - (this.state.touchPoints[0]?.timestamp || now);
    
    // 更新触摸点
    this.state.touchPoints = touches.map(touch => ({
      x: touch.clientX,
      y: touch.clientY,
      id: touch.identifier,
      timestamp: now
    }));
    
    if (touches.length === 1) {
      // 单指移动
      const prevX = this.state.currentX;
      const prevY = this.state.currentY;
      this.state.currentX = touches[0].clientX;
      this.state.currentY = touches[0].clientY;
      
      // 计算速度
      if (deltaTime > 0) {
        this.state.velocityX = (this.state.currentX - prevX) / deltaTime;
        this.state.velocityY = (this.state.currentY - prevY) / deltaTime;
      }
      
      const deltaX = this.state.currentX - this.state.startX;
      const deltaY = this.state.currentY - this.state.startY;
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
      
      // 判断手势类型
      if (distance > 10) {
        const angle = Math.atan2(deltaY, deltaX) * 180 / Math.PI;
        
        if (Math.abs(deltaX) > Math.abs(deltaY)) {
          // 水平滑动
          if (deltaX > 0) {
            this.onGesture('swipeRight', { deltaX, deltaY, velocity: this.state.velocityX });
          } else {
            this.onGesture('swipeLeft', { deltaX, deltaY, velocity: this.state.velocityX });
          }
        } else {
          // 垂直滑动
          if (deltaY > 0) {
            this.onGesture('swipeDown', { deltaX, deltaY, velocity: this.state.velocityY });
          } else {
            this.onGesture('swipeUp', { deltaX, deltaY, velocity: this.state.velocityY });
          }
        }
        
        this.onGesture('drag', {
          x: this.state.currentX,
          y: this.state.currentY,
          deltaX,
          deltaY,
          velocityX: this.state.velocityX,
          velocityY: this.state.velocityY
        });
      }
    } else if (touches.length === 2) {
      // 双指移动
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      const currentDistance = Math.sqrt(dx * dx + dy * dy);
      
      // 计算缩放
      const scaleChange = currentDistance / this.state.scale;
      this.state.scale = currentDistance;
      
      // 计算旋转
      const prevTouch1 = this.state.touchPoints.find(p => p.id === touches[0].identifier);
      const prevTouch2 = this.state.touchPoints.find(p => p.id === touches[1].identifier);
      
      if (prevTouch1 && prevTouch2) {
        const prevDx = prevTouch1.x - prevTouch2.x;
        const prevDy = prevTouch1.y - prevTouch2.y;
        const prevAngle = Math.atan2(prevDy, prevDx);
        const currentAngle = Math.atan2(dy, dx);
        const rotationChange = (currentAngle - prevAngle) * 180 / Math.PI;
        this.state.rotation += rotationChange;
        
        this.onGesture('rotate', {
          rotation: this.state.rotation,
          delta: rotationChange
        });
      }
      
      this.onGesture('pinch', {
        scale: scaleChange,
        centerX: (touches[0].clientX + touches[1].clientX) / 2,
        centerY: (touches[0].clientY + touches[1].clientY) / 2
      });
    }
  }
  
  // 处理触摸结束
  handleTouchEnd(event: TouchEvent): void {
    if (!this.state.isTouching) return;
    event.preventDefault();
    
    const touchDuration = Date.now() - this.state.startTime;
    const deltaX = this.state.currentX - this.state.startX;
    const deltaY = this.state.currentY - this.state.startY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    
    // 判断手势类型
    if (distance < 5) {
      // 点击或长按
      if (touchDuration < 300) {
        this.onGesture('tap', {
          x: this.state.currentX,
          y: this.state.currentY,
          duration: touchDuration
        });
      } else {
        this.onGesture('longPress', {
          x: this.state.currentX,
          y: this.state.currentY,
          duration: touchDuration
        });
      }
    } else {
      // 滑动结束
      const velocity = Math.sqrt(this.state.velocityX * this.state.velocityX + 
                                this.state.velocityY * this.state.velocityY);
      
      this.onGesture('swipeEnd', {
        startX: this.state.startX,
        startY: this.state.startY,
        endX: this.state.currentX,
        endY: this.state.currentY,
        deltaX,
        deltaY,
        distance,
        velocity,
        duration: touchDuration
      });
    }
    
    // 重置状态
    this.state.isTouching = false;
    this.state.touchPoints = [];
    this.state.velocityX = 0;
    this.state.velocityY = 0;
    
    this.onGesture('touchEnd');
  }
  
  // 处理触摸取消
  handleTouchCancel(event: TouchEvent): void {
    this.state.isTouching = false;
    this.state.touchPoints = [];
    this.onGesture('touchCancel');
  }
}

// ==================== 防抖和节流函数 ====================

export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number,
  immediate = false
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;
  
  return function(this: any, ...args: Parameters<T>) {
    const context = this;
    
    const later = () => {
      timeout = null;
      if (!immediate) func.apply(context, args);
    };
    
    const callNow = immediate && !timeout;
    
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(later, wait);
    
    if (callNow) func.apply(context, args);
  };
}

export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;
  
  return function(this: any, ...args: Parameters<T>) {
    const context = this;
    
    if (!inThrottle) {
      func.apply(context, args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

// ==================== 触摸事件工具函数 ====================

/**
 * 添加触摸事件监听器
 */
export function addTouchListeners(
  element: HTMLElement,
  callbacks: {
    onTap?: (x: number, y: number) => void;
    onLongPress?: (x: number, y: number) => void;
    onSwipe?: (direction: 'left' | 'right' | 'up' | 'down', distance: number) => void;
    onDrag?: (deltaX: number, deltaY: number) => void;
    onPinch?: (scale: number) => void;
  }
): () => void {
  const recognizer = new TouchGestureRecognizer((gesture, data) => {
    switch (gesture) {
      case 'tap':
        if (callbacks.onTap) {
          callbacks.onTap(data.x, data.y);
        }
        break;
      case 'longPress':
        if (callbacks.onLongPress) {
          callbacks.onLongPress(data.x, data.y);
        }
        break;
      case 'swipeLeft':
        if (callbacks.onSwipe) {
          callbacks.onSwipe('left', Math.abs(data.deltaX));
        }
        break;
      case 'swipeRight':
        if (callbacks.onSwipe) {
          callbacks.onSwipe('right', Math.abs(data.deltaX));
        }
        break;
      case 'swipeUp':
        if (callbacks.onSwipe) {
          callbacks.onSwipe('up', Math.abs(data.deltaY));
        }
        break;
      case 'swipeDown':
        if (callbacks.onSwipe) {
          callbacks.onSwipe('down', Math.abs(data.deltaY));
        }
        break;
      case 'drag':
        if (callbacks.onDrag) {
          callbacks.onDrag(data.deltaX, data.deltaY);
        }
        break;
      case 'pinch':
        if (callbacks.onPinch) {
          callbacks.onPinch(data.scale);
        }
        break;
    }
  });
  
  const touchStartHandler = (e: TouchEvent) => recognizer.handleTouchStart(e);
  const touchMoveHandler = (e: TouchEvent) => recognizer.handleTouchMove(e);
  const touchEndHandler = (e: TouchEvent) => recognizer.handleTouchEnd(e);
  const touchCancelHandler = (e: TouchEvent) => recognizer.handleTouchCancel(e);
  
  element.addEventListener('touchstart', touchStartHandler, { passive: false });
  element.addEventListener('touchmove', touchMoveHandler, { passive: false });
  element.addEventListener('touchend', touchEndHandler, { passive: false });
  element.addEventListener('touchcancel', touchCancelHandler, { passive: false });
  
  // 返回清理函数
  return () => {
    element.removeEventListener('touchstart', touchStartHandler);
    element.removeEventListener('touchmove', touchMoveHandler);
    element.removeEventListener('touchend', touchEndHandler);
    element.removeEventListener('touchcancel', touchCancelHandler);
  };
}

/**
 * 创建滑动删除功能
 */
export function createSwipeToDelete(
  element: HTMLElement,
  onDelete: () => void,
  options = { threshold: 80, maxSwipe: 120 }
): () => void {
  let startX = 0;
  let currentX = 0;
  let isSwiping = false;
  
  const touchStart = (e: TouchEvent) => {
    startX = e.touches[0].clientX;
    isSwiping = true;
  };
  
  const touchMove = (e: TouchEvent) => {
    if (!isSwiping) return;
    
    currentX = e.touches[0].clientX - startX;
    
    // 只允许向左滑动
    if (currentX < 0) {
      const swipeDistance = Math.min(Math.abs(currentX), options.maxSwipe);
      element.style.transform = `translateX(${-swipeDistance}px)`;
    }
  };
  
  const touchEnd = () => {
    if (!isSwiping) return;
    
    const swipeDistance = Math.abs(currentX);
    
    if (swipeDistance > options.threshold) {
      // 触发删除
      element.style.transition = 'transform 0.3s ease';
      element.style.transform = 'translateX(-100%)';
      element.style.opacity = '0';
      
      setTimeout(() => {
        onDelete();
      }, 300);
    } else {
      // 恢复原状
      element.style.transition = 'transform 0.3s ease';
      element.style.transform = 'translateX(0)';
    }
    
    isSwiping = false;
    startX = 0;
    currentX = 0;
    
    // 移除过渡效果
    setTimeout(() => {
      element.style.transition = '';
    }, 300);
  };
  
  element.addEventListener('touchstart', touchStart, { passive: true });
  element.addEventListener('touchmove', touchMove, { passive: true });
  element.addEventListener('touchend', touchEnd, { passive: true });
  
  return () => {
    element.removeEventListener('touchstart', touchStart);
    element.removeEventListener('touchmove', touchMove);
    element.removeEventListener('touchend', touchEnd);
  };
}

/**
 * 创建下拉刷新功能
 */
export function createPullToRefresh(
  container: HTMLElement,
  onRefresh: () => Promise<void>,
  options = { threshold: 80, maxPull: 150 }
): () => void {
  let startY = 0;
  let currentY = 0;
  let isPulling = false;
  let isLoading = false;
  
  // 创建刷新指示器
  const indicator = document.createElement('div');
  indicator.className = 'pull-refresh-indicator';
  indicator.innerHTML = `
    <div class="pull-refresh-spinner"></div>
    <span>下拉刷新</span>
  `;
  indicator.style.position = 'absolute';
  indicator.style.top = '0';
  indicator.style.left = '0';
  indicator.style.right = '0';
  indicator.style.height = '60px';
  indicator.style.display = 'flex';
  indicator.style.alignItems = 'center';
  indicator.style.justifyContent = 'center';
  indicator.style.transform = 'translateY(-100%)';
  indicator.style.transition = 'transform 0.3s ease';
  indicator.style.background = 'rgba(247, 147, 26, 0.1)';
  indicator.style.color = '#f7931a';
  indicator.style.fontWeight = '700';
  indicator.style.zIndex = '1000';
  
  const spinner = indicator.querySelector('.pull-refresh-spinner') as HTMLElement;
  if (spinner) {
    spinner.style.width = '24px';
    spinner.style.height = '24px';
    spinner.style.border = '3px solid rgba(247, 147, 26, 0.3)';
    spinner.style.borderTopColor = '#f7931a';
    spinner.style.borderRadius = '50%';
    spinner.style.marginRight = '10px';
    spinner.style.animation = 'spin 1s linear infinite';
    spinner.style.display = 'none';
  }
  
  container.parentNode?.insertBefore(indicator, container);
  
  const touchStart = (e: TouchEvent) => {
    if (isLoading || container.scrollTop > 0) return;
    
    startY = e.touches[0].clientY;
    isPulling = true;
  };
  
  const touchMove = (e: TouchEvent) => {
    if (!isPulling || isLoading) return;
    
    currentY = e.touches[0].clientY - startY;
    
    // 只允许向下拉动
    if (currentY > 0) {
      const pullDistance = Math.min(currentY, options.maxPull);
      container.style.transform = `translateY(${pullDistance}px)`;
      
      // 更新指示器
      indicator.style.transform = `translateY(${pullDistance - 60}px)`;
      
      if (pullDistance > options.threshold) {
        indicator.querySelector('span')!.textContent = '释放刷新';
      } else {
        indicator.querySelector('span')!.textContent = '下拉刷新';
      }
    }
  };
  
  const touchEnd = async () => {
    if (!isPulling || isLoading) return;
    
    if (currentY > options.threshold) {
      // 触发刷新
      isLoading = true;
      indicator.querySelector('span')!.textContent = '刷新中...';
      spinner.style.display = 'block';
      
      try {
        await onRefresh();
      } finally {
        // 恢复状态
        setTimeout(() => {
          container.style.transition = 'transform 0.3s ease';
          container.style.transform = 'translateY(0)';
          indicator.style.transform = 'translateY(-100%)';
          spinner.style.display = 'none';
          
          setTimeout(() => {
            container.style.transition = '';
            isLoading = false;
            isPulling = false;
            startY = 0;
            currentY = 0;
          }, 300);
        }, 1000);
      }
    } else {
      // 恢复原状
      container.style.transition = 'transform 0.3s ease';
      container.style.transform = 'translateY(0)';
      indicator.style.transform = 'translateY(-100%)';
      
      setTimeout(() => {
        container.style.transition = '';
        isPulling = false;
        startY = 0;
        currentY = 0;
      }, 300);
    }
  };
  
  container.addEventListener('touchstart', touchStart, { passive: true });
  container.addEventListener('touchmove', touchMove, { passive: true });
  container.addEventListener('touchend', touchEnd, { passive: true });
  
  // 添加CSS动画
  if (!document.querySelector('style#pull-refresh-animations')) {
    const style = document.createElement('style');
    style.id = 'pull-refresh-animations';
    style.textContent = `
      @keyframes spin {
        to { transform: rotate(360deg); }
      }
    `;
    document.head.appendChild(style);
  }
  
  return () => {
    container.removeEventListener('touchstart', touchStart);
    container.removeEventListener('touchmove', touchMove);
    container.removeEventListener('touchend', touchEnd);
    indicator.remove();
  };
}

/**
 * 优化虚拟键盘弹出时的布局
 */
export function optimizeForVirtualKeyboard(): () => void {
  const handleFocus = (e: FocusEvent) => {
    const target = e.target as HTMLElement;
    
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
      // 滚动到输入框
      setTimeout(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 300);
    }
  };
  
  const handleResize = () => {
    // 检测虚拟键盘是否弹出（窗口高度减小）
    const isKeyboardOpen = (window.visualViewport?.height ?? window.innerHeight) < window.innerHeight * 0.7;
    
    if (isKeyboardOpen) {
      document.body.classList.add('keyboard-open');
    } else {
      document.body.classList.remove('keyboard-open');
    }
  };
  
  document.addEventListener('focusin', handleFocus);
  window.addEventListener('resize', handleResize);
  
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', handleResize);
  }
  
  return () => {
    document.removeEventListener('focusin', handleFocus);
    window.removeEventListener('resize', handleResize);
    
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', handleResize);
    }
  };
}

/**
 * 检测设备触摸支持
 */
export function isTouchDevice(): boolean {
  return 'ontouchstart' in window || 
         navigator.maxTouchPoints > 0 || 
         (navigator as any).msMaxTouchPoints > 0;
}

/**
 * 获取触摸设备类型
 */
export function getTouchDeviceType(): 'phone' | 'tablet' | 'desktop' {
  if (!isTouchDevice()) return 'desktop';
  
  const width = window.innerWidth;
  const height = window.innerHeight;
  const ratio = width / height;
  
  if (width < 768 || (width < 1024 && ratio < 1)) {
    return 'phone';
  } else {
    return 'tablet';
  }
}

/**
 * 添加触摸震动反馈（如果设备支持）
 */
export function addHapticFeedback(element: HTMLElement, intensity: 'light' | 'medium' | 'heavy' = 'medium'): () => void {
  const intensities = {
    light: 50,
    medium: 100,
    heavy: 200
  };
  
  const vibrate = () => {
    if ('vibrate' in navigator) {
      navigator.vibrate(intensities[intensity]);
    }
  };
  
  element.addEventListener('touchstart', vibrate);
  
  return () => {
    element.removeEventListener('touchstart', vibrate);
  };
}

// ==================== Vue组合式API ====================

import { ref, onMounted, onUnmounted } from 'vue';

/**
 * Vue组合式API：使用触摸手势
 */
export function useTouchGesture(options: {
  onTap?: (x: number, y: number) => void;
  onLongPress?: (x: number, y: number) => void;
  onSwipe?: (direction: 'left' | 'right' | 'up' | 'down', distance: number) => void;
  onDrag?: (deltaX: number, deltaY: number) => void;
  onPinch?: (scale: number) => void;
}) {
  const elementRef = ref<HTMLElement | null>(null);
  let cleanup: (() => void) | null = null;
  
  onMounted(() => {
    if (elementRef.value) {
      cleanup = addTouchListeners(elementRef.value, options);
    }
  });
  
  onUnmounted(() => {
    if (cleanup) {
      cleanup();
    }
  });
  
  return { elementRef };
}

/**
 * Vue组合式API：使用滑动删除
 */
export function useSwipeToDelete(onDelete: () => void, options = { threshold: 80, maxSwipe: 120 }) {
  const elementRef = ref<HTMLElement | null>(null);
  let cleanup: (() => void) | null = null;
  
  onMounted(() => {
    if (elementRef.value) {
      cleanup = createSwipeToDelete(elementRef.value, onDelete, options);
    }
  });
  
  onUnmounted(() => {
    if (cleanup) {
      cleanup();
    }
  });
  
  return { elementRef };
}

/**
 * Vue组合式API：使用下拉刷新
 */
export function usePullToRefresh(onRefresh: () => Promise<void>, options = { threshold: 80, maxPull: 150 }) {
  const containerRef = ref<HTMLElement | null>(null);
  let cleanup: (() => void) | null = null;
  
  onMounted(() => {
    if (containerRef.value) {
      cleanup = createPullToRefresh(containerRef.value, onRefresh, options);
    }
  });
  
  onUnmounted(() => {
    if (cleanup) {
      cleanup();
    }
  });
  
  return { containerRef };
}

/**
 * Vue组合式API：优化虚拟键盘
 */
export function useVirtualKeyboardOptimization() {
  onMounted(() => {
    optimizeForVirtualKeyboard();
  });
}

/**
 * Vue组合式API：设备触摸检测
 */
export function useTouchDevice() {
  const isTouch = ref(isTouchDevice());
  const deviceType = ref(getTouchDeviceType());
  
  const updateDeviceInfo = () => {
    isTouch.value = isTouchDevice();
    deviceType.value = getTouchDeviceType();
  };
  
  onMounted(() => {
    window.addEventListener('resize', updateDeviceInfo);
    updateDeviceInfo();
  });
  
  onUnmounted(() => {
    window.removeEventListener('resize', updateDeviceInfo);
  });
  
  return { isTouch, deviceType };
}