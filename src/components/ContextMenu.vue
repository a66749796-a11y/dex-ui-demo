<!--
  ContextMenu.vue — 长按上下文菜单
  行情行长按 / 持仓行长按弹半屏菜单

  Props:
  - visible: v-model 控制显隐
  - items: { id, label, icon?, danger? }[]
  - title?: 顶部标题
  - x / y: 触发点屏幕坐标 (可选, 不给则居中半屏底升起)

  事件:
  - @select(item)   选中某项
  - @close          关闭

  使用 (推荐通过 useModal):
    const item = await modal.open<MenuItem>(ContextMenu, {
      title: '行情操作',
      items: [
        { id: 'fav', label: '加入收藏', icon: '⭐' },
        { id: 'copy', label: '复制 symbol' },
        { id: 'alert', label: '设价格预警' },
        { id: 'remove', label: '移除', danger: true },
      ],
    })
    if (item?.id === 'fav') ...

  也可独立用:
    <ContextMenu v-model:visible="show" :items="items" @select="onSelect" />
-->
<template>
  <Teleport to="body">
    <Transition name="ctx">
      <div v-if="visible" class="ctx-overlay" @click.self="close">
        <div class="ctx-panel">
          <div class="ctx-handle"><div class="ctx-handle-bar"></div></div>
          <div v-if="title" class="ctx-title">{{ title }}</div>
          <div class="ctx-list">
            <button
              v-for="item in items"
              :key="String(item.id)"
              type="button"
              class="ctx-item"
              :class="{ 'ctx-item--danger': item.danger }"
              @click="onSelect(item)"
            >
              <span v-if="item.icon" class="ctx-icon" v-html="sanitizeSvgFragment(item.icon)"></span>
              <span class="ctx-label">{{ item.label }}</span>
              <svg class="ctx-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>
          <button type="button" class="ctx-cancel" @click="close">取消</button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { haptic } from '@/utils/haptic'
import { sanitizeSvgFragment } from '@/utils/sanitizeSvg'

export interface MenuItem {
  id: string | number
  label: string
  icon?: string
  danger?: boolean
}

withDefaults(defineProps<{
  visible: boolean
  items: MenuItem[]
  title?: string
}>(), {
  title: '',
})

const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void
  (e: 'select', item: MenuItem): void
  (e: 'close'): void
}>()

function onSelect(item: MenuItem) {
  haptic.tap()
  emit('select', item)
  emit('update:visible', false)
}

function close() {
  haptic.tap()
  emit('update:visible', false)
  emit('close')
}
</script>

<style scoped>
.ctx-overlay {
  position: fixed;
  inset: 0;
  z-index: 10080;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.ctx-panel {
  width: 100%;
  max-width: 500px;
  background: var(--card, #fff);
  border-radius: 16px 16px 0 0;
  display: flex;
  flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom, 0px);
  max-height: 80vh;
  overflow-y: auto;
}

.ctx-handle {
  display: flex;
  justify-content: center;
  padding: 10px 0 4px;
  flex: none;
}
.ctx-handle-bar {
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: var(--color-line, #EAECEF);
}

.ctx-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--dex-orange-dark, #C76E0A);
  text-align: center;
  padding: 6px 16px 10px;
  border-bottom: 1px solid var(--color-line, #F5E8C6);
}

.ctx-list {
  display: flex;
  flex-direction: column;
  padding: 4px 0;
}

.ctx-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  border: none;
  background: transparent;
  padding: 14px 18px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text, #1A1410);
  cursor: pointer;
  text-align: left;
  font-family: inherit;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.12s;
}

.ctx-item:active {
  background: var(--dex-yellow-soft, #F5F5F5);
}

.ctx-item--danger {
  color: var(--red, #f45b73);
}

.ctx-icon {
  width: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  flex: none;
}

.ctx-label {
  flex: 1;
}

.ctx-arrow {
  color: var(--sub, #9C8270);
  flex: none;
  opacity: 0.5;
}

.ctx-cancel {
  margin: 8px 14px calc(8px + env(safe-area-inset-bottom, 0px));
  border: none;
  background: var(--soft, #F5F5F5);
  color: var(--text, #1A1410);
  font-family: inherit;
  font-weight: 700;
  font-size: 14px;
  padding: 12px 16px;
  border-radius: 10px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.ctx-cancel:active {
  background: var(--dex-yellow-light, #F7931A);
}

/* 进出场动画 */
.ctx-enter-active {
  transition: opacity 0.22s ease;
}
.ctx-enter-active .ctx-panel {
  transition: transform 0.28s cubic-bezier(0.32, 0.72, 0, 1);
}
.ctx-leave-active {
  transition: opacity 0.18s ease;
}
.ctx-leave-active .ctx-panel {
  transition: transform 0.18s ease-in;
}
.ctx-enter-from   { opacity: 0; }
.ctx-enter-from .ctx-panel { transform: translateY(100%); }
.ctx-leave-to     { opacity: 0; }
.ctx-leave-to .ctx-panel  { transform: translateY(100%); }
</style>
