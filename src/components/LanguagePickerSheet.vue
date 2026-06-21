<!--
  LanguagePickerSheet — 语言选择 BottomSheet (UI 按钮)

  显示全部 14 种支持语言, 用户点击切换. 当前语言显示对勾.

  用法:
  ```vue
  <LanguagePickerSheet v-model:visible="showLangPicker" />
  ```

  设计:
    - 接受 v-model:visible 控制显隐
    - 选完语言后自动关闭 sheet + toast 提示
    - 按 SUPPORTED_LOCALES 顺序渲染 (按用户基数排序)
    - 当前选中行高亮 + 显示 ✓
    - RTL 语言 (ar) 切换后 document.dir 自动改 (在 useLocaleStore.setLocale 中处理)
-->
<template>
  <BottomSheet
    :visible="visible"
    @update:visible="(v) => emit('update:visible', v)"
    :title="t('me.language')"
  >
    <div class="lps-list">
      <div
        v-for="loc in SUPPORTED_LOCALES"
        :key="loc.code"
        class="lps-row"
        :class="{ active: currentLocale === loc.code }"
        @click="onPick(loc.code)"
      >
        <span class="lps-flag">{{ loc.flag }}</span>
        <div class="lps-text">
          <div class="lps-native">
            {{ loc.native }}
            <span v-if="loc.rtl" class="lps-rtl-tag">RTL</span>
          </div>
          <div class="lps-english">{{ loc.english }}</div>
        </div>
        <span v-if="currentLocale === loc.code" class="lps-check">✓</span>
      </div>
    </div>
    <div class="lps-foot">
      <small>{{ t('common.info') }}: 14 {{ t('me.language') }} · i18n v2</small>
    </div>
  </BottomSheet>
</template>

<script setup lang="ts">
import BottomSheet from './BottomSheet.vue'
import {
  useT,
  SUPPORTED_LOCALES,
} from '@/i18n'
import { useLocaleStore, type LocaleCode } from '@/stores/useLocaleStore'
import { toast } from '@/stores/useToastStore'
import { computed } from 'vue'

defineProps<{
  visible: boolean
}>()
const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void
}>()

const { t } = useT()
const localeStore = useLocaleStore()
const currentLocale = computed(() => localeStore.locale)

function onPick(code: LocaleCode) {
  if (code === currentLocale.value) {
    emit('update:visible', false)
    return
  }
  localeStore.setLocale(code)
  // 翻译一段提示 (用刚切到的新 locale)
  toast.success(t('common.success'))
  emit('update:visible', false)
}
</script>

<style scoped>
.lps-list {
  display: flex;
  flex-direction: column;
  padding: 4px 0;
  max-height: 60vh;
  overflow-y: auto;
}
.lps-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  cursor: pointer;
  transition: background 0.15s;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}
.lps-row:hover {
  background: rgba(255, 255, 255, 0.04);
}
.lps-row.active {
  background: rgba(247, 147, 26, 0.08);
}
.lps-flag {
  font-size: 26px;
  line-height: 1;
  min-width: 32px;
  text-align: center;
}
.lps-text {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.lps-native {
  font-size: 14px;
  font-weight: 600;
  color: var(--text, #fff);
  display: flex;
  align-items: center;
  gap: 6px;
}
.lps-rtl-tag {
  font-size: 9px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255, 152, 0, 0.20);
  color: #F7931A;
  letter-spacing: 0.5px;
  font-family: 'SF Mono', monospace;
}
.lps-english {
  font-size: 11px;
  color: var(--sub, #707A8A);
  margin-top: 2px;
}
.lps-check {
  font-size: 18px;
  color: var(--orange, #f7931a);
  font-weight: 700;
}
.lps-foot {
  padding: 12px 16px;
  text-align: center;
  border-top: 1px solid rgba(255, 255, 255, 0.04);
}
.lps-foot small {
  font-size: 10px;
  color: var(--sub, #707A8A);
  font-family: 'SF Mono', monospace;
}
</style>
