<template>
  <div class="edit-profile-page">
    <!-- 顶栏 -->
    <div class="ep-topbar">
      <div class="ep-back" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </div>
      <div class="ep-title">编辑个人资料</div>
      <div class="ep-save" :class="{ 'is-active': hasChanges }" @click="saveProfile">{{ t('common.save') }}</div>
    </div>

    <!-- 头像区 (大头像 + 昵称) -->
    <div class="ep-avatar-section">
      <div class="ep-avatar-wrapper" @click="changeAvatar">
        <div class="ep-avatar" :style="{ background: avatarGradient }">
          <span class="ep-avatar-initial">{{ avatarInitial }}</span>
        </div>
        <div class="ep-avatar-edit">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
        </div>
      </div>
      <div class="ep-avatar-name">{{ nickname || '未设置昵称' }}</div>
      <div class="ep-avatar-sub">{{ shortAddress }}</div>
    </div>

    <!-- 卡 1: 基本资料 (昵称 + 简介) -->
    <div class="ep-card">
      <div class="ep-card-title">基本资料</div>
      <div class="ep-field">
        <div class="ep-field-head">
          <label class="ep-field-label">昵称</label>
          <span class="ep-counter" :class="{ 'over': nickname.length > 15 }">{{ nickname.length }}/15</span>
        </div>
        <input v-model="nickname" type="text" maxlength="15" class="ep-input" placeholder="输入你的昵称" />
      </div>
      <div class="ep-field">
        <div class="ep-field-head">
          <label class="ep-field-label">个人简介</label>
          <span class="ep-counter" :class="{ 'over': bio.length > 200 }">{{ bio.length }}/200</span>
        </div>
        <textarea v-model="bio" maxlength="200" class="ep-textarea" placeholder="介绍一下自己吧 ✨" rows="3"></textarea>
      </div>
    </div>

    <!-- 卡 2: 偏好设置 (行内币种与语言可切, 点击弹 BottomSheet) -->
    <div class="ep-card">
      <div class="ep-card-title">偏好设置</div>
      <div class="ep-row" @click="showCurrencySheet = true">
        <div class="ep-row-label">计价货币</div>
        <div class="ep-row-value">
          <span class="ep-row-icon">{{ currentCurrency.icon }}</span>
          <span>{{ currentCurrency.name }} · {{ currentCurrency.label }}</span>
          <svg class="ep-link-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
      </div>
      <div class="ep-divider"></div>
      <div class="ep-row" @click="showLocaleSheet = true">
        <div class="ep-row-label">{{ t('me.language') }}</div>
        <div class="ep-row-value">
          <span>{{ currentLocaleLabel }}</span>
          <svg class="ep-link-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
      </div>
    </div>

    <!-- 卡 3: 安全设置 子入口 -->
    <div class="ep-card">
      <div class="ep-card-title">{{ t('settings.security') }}</div>
      <div class="ep-link-row" @click="$router.push('/wallet/settings')">
        <div class="ep-link-meta">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          <div class="ep-link-text">
            <div class="ep-link-title">{{ t('me.security_settings') }}</div>
            <div class="ep-link-sub">密码 · 防钓鱼短语 · 自动锁屏</div>
          </div>
        </div>
        <svg class="ep-link-arrow" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
      </div>
    </div>

    <!-- 货币选择 BottomSheet -->
    <BottomSheet v-model:visible="showCurrencySheet" title="选择计价货币">
      <div class="ep-bs-list">
        <div
          v-for="opt in currencyStore.currencyOptions"
          :key="opt.id"
          class="ep-bs-row"
          :class="{ active: opt.id === currencyStore.selectedCurrency }"
          @click="selectCurrency(opt.id)"
        >
          <span class="ep-bs-icon">{{ opt.icon }}</span>
          <div class="ep-bs-info">
            <div class="ep-bs-name">{{ opt.name }} · {{ opt.label }}</div>
            <div class="ep-bs-sub">{{ opt.example }}</div>
          </div>
          <svg v-if="opt.id === currencyStore.selectedCurrency" class="ep-bs-check" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#19c37d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
      </div>
    </BottomSheet>

    <!-- 语言选择 BottomSheet -->
    <BottomSheet v-model:visible="showLocaleSheet" title="选择语言">
      <div class="ep-bs-list">
        <div
          v-for="opt in localeOptions"
          :key="opt.code"
          class="ep-bs-row"
          :class="{ active: opt.code === localeStore.locale }"
          @click="selectLocale(opt.code)"
        >
          <span class="ep-bs-icon">{{ opt.flag }}</span>
          <div class="ep-bs-info">
            <div class="ep-bs-name">{{ opt.label }}</div>
            <div class="ep-bs-sub">{{ opt.code }}</div>
          </div>
          <svg v-if="opt.code === localeStore.locale" class="ep-bs-check" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#19c37d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
      </div>
    </BottomSheet>

  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useWalletStore } from '../stores/useWalletStore'
import { useDisplayCurrencyStore } from '../stores/useDisplayCurrencyStore'
import { useLocaleStore, type LocaleCode } from '../stores/useLocaleStore'
import { toast } from '../stores/useToastStore'
import BottomSheet from '../components/BottomSheet.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()
const currencyStore = useDisplayCurrencyStore()
const localeStore = useLocaleStore()

// 表单字段 (本地持久化, localStorage 简单版本)
const STORAGE_KEY = 'dex_user_profile'
function loadProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch { return {} }
}
const saved = loadProfile()

const nickname = ref<string>(saved.nickname || '小比特币')
const bio = ref<string>(saved.bio || '')

// 钱包地址 (头像根据此 hash; 不再在卡片里展示, 仅头像区下方显示缩略版)
const fullAddress = computed(() => walletStore.account?.address || '')
const shortAddress = computed(() => {
  const a = fullAddress.value
  if (!a) return '未连接钱包'
  if (a.length < 12) return a
  return `${a.slice(0, 8)}…${a.slice(-6)}`
})

// 头像 identicon: 基于地址哈希计算渐变 + 首字母 (无 emoji)
const avatarInitial = computed(() => {
  const n = nickname.value.trim()
  if (n) return n.charAt(0).toUpperCase()
  return fullAddress.value.charAt(3) ? fullAddress.value.charAt(3).toUpperCase() : '₿'
})
const avatarGradient = computed(() => {
  const seed = (fullAddress.value || nickname.value || 'dex').toLowerCase()
  // 简单 hash → 0-359 hue
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  const hue = h % 360
  return `linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${(hue + 40) % 360} 70% 45%))`
})

// 偏好设置: 货币 + 语言 (BottomSheet visible state)
const showCurrencySheet = ref(false)
const showLocaleSheet = ref(false)
const currentCurrency = computed(() => currencyStore.getCurrencyInfo())

// 语言选项 (14 种, 与 useLocaleStore.LocaleCode 保持同步)
const localeOptions: { code: LocaleCode; label: string; flag: string }[] = [
  { code: 'zh', label: '简体中文', flag: '🇨🇳' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'ja', label: '日本語', flag: '🇯🇵' },
  { code: 'ko', label: '한국어', flag: '🇰🇷' },
  { code: 'es', label: 'Español', flag: '🇪🇸' },
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
  { code: 'de', label: 'Deutsch', flag: '🇩🇪' },
  { code: 'ru', label: 'Русский', flag: '🇷🇺' },
  { code: 'pt', label: 'Português', flag: '🇵🇹' },
  { code: 'ar', label: 'العربية', flag: '🇸🇦' },
  { code: 'vi', label: 'Tiếng Việt', flag: '🇻🇳' },
  { code: 'th', label: 'ภาษาไทย', flag: '🇹🇭' },
  { code: 'id', label: 'Bahasa Indonesia', flag: '🇮🇩' },
  { code: 'tr', label: 'Türkçe', flag: '🇹🇷' },
]
const currentLocaleLabel = computed(
  () => localeOptions.find(o => o.code === localeStore.locale)?.label || localeStore.locale
)

function selectCurrency(id: string) {
  currencyStore.setCurrency(id)
  showCurrencySheet.value = false
  toast.success('计价货币已切换')
}
function selectLocale(code: LocaleCode) {
  localeStore.setLocale(code)
  showLocaleSheet.value = false
  toast.success('语言已切换')
}

// 是否有改动 (仅昵称/简介)
const hasChanges = computed(() => {
  return (
    nickname.value !== (saved.nickname || '小比特币') ||
    bio.value !== (saved.bio || '')
  )
})

const goBack = () => safeBack(router, route.name as string)

const changeAvatar = () => {
  toast.info('头像上传 / NFT 选择 v3 即将开放')
}

const saveProfile = () => {
  if (!hasChanges.value) {
    safeBack(router, route.name as string)
    return
  }
  const payload = { nickname: nickname.value, bio: bio.value }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    toast.success('个人资料已保存')
  } catch {
    toast.error('保存失败')
  }
  safeBack(router, route.name as string)
}
</script>

<style scoped>
.edit-profile-page {
  --bg: #F5F5F5;
  --card: #ffffff;
  --soft: #F5F5F5;
  --line: #EAECEF;
  --text: #1E2329;
  --sub: #707A8A;
  --orange: #F7931A;
  --green: #19c37d;
  --red: #f45b73;

  background: var(--bg);
  color: var(--text);
  min-height: 100vh;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  padding: 0 16px 80px;
}
:root.theme-dark .edit-profile-page {
  --bg: #111114;
  --card: #1c1c21;
  --soft: #2a2a30;
  --line: #2c2c34;
  --text: #f1f1f3;
  --sub: #8a8a92;
}

/* 顶栏 */
.ep-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 0;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 10;
}
.ep-back {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 8px;
  -webkit-tap-highlight-color: transparent;
}
.ep-back:active { background: var(--soft); }
.ep-title {
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.2px;
  flex: 1;
  text-align: center;
}
.ep-save {
  font-size: 14.5px;
  font-weight: 800;
  color: var(--sub);
  cursor: pointer;
  padding: 6px 10px;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.15s;
}
.ep-save.is-active { color: var(--orange); }
.ep-save:active { opacity: 0.6; }

/* 头像区 */
.ep-avatar-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 18px 0 10px;
}
.ep-avatar-wrapper {
  position: relative;
  width: 88px;
  height: 88px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.ep-avatar-wrapper:active { transform: scale(0.96); transition: transform 0.1s; }
.ep-avatar {
  width: 88px;
  height: 88px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
}
.ep-avatar-initial {
  font-size: 38px;
  font-weight: 900;
  letter-spacing: -1px;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);
}
.ep-avatar-edit {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--orange);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid var(--bg);
  box-shadow: 0 2px 6px rgba(247, 147, 26, 0.20);
}
.ep-avatar-name {
  font-size: 17px;
  font-weight: 800;
  margin-top: 12px;
  color: var(--text);
}
.ep-avatar-sub {
  font-size: 12px;
  color: var(--sub);
  margin-top: 4px;
  font-family: 'SF Mono', Menlo, monospace;
  font-weight: 500;
  letter-spacing: -0.2px;
}

/* 偏好行内的货币 icon */
.ep-row-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  font-weight: 800;
  color: var(--orange);
}

/* BottomSheet 列表 (注意: BottomSheet 是 Teleport 到 body 的, scoped CSS 仍能命中
   但 var(--text) 等局部变量在 body 下不可访问, 必须显式色值 + prefers-color-scheme dark) */
.ep-bs-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 60vh;
  overflow-y: auto;
}
.ep-bs-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 8px;
  border-radius: 12px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background 0.12s;
  color: #111;
}
.ep-bs-row:active { background: rgba(0, 0, 0, 0.04); }
.ep-bs-row.active { background: rgba(25, 195, 125, 0.10); }
.ep-bs-icon {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #F5F5F5;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 800;
  color: #F7931A;
  flex-shrink: 0;
}
.ep-bs-info { flex: 1; min-width: 0; }
.ep-bs-name { font-size: 14.5px; font-weight: 800; color: #111; }
.ep-bs-sub { font-size: 11.5px; color: #707A8A; margin-top: 2px; font-weight: 500; }
.ep-bs-check { flex-shrink: 0; }

/* BottomSheet panel 暗模 fallback (与 BottomSheet 自身 prefers-color-scheme dark 同步) */
@media (prefers-color-scheme: dark) {
  .ep-bs-row { color: #f5f5f7; }
  .ep-bs-row:active { background: rgba(255, 255, 255, 0.08); }
  .ep-bs-row.active { background: rgba(25, 195, 125, 0.18); }
  .ep-bs-icon { background: #2c2c2e; color: #F7931A; }
  .ep-bs-name { color: #f5f5f7; }
  .ep-bs-sub { color: #aeaeb2; }
}

/* 卡片 */
.ep-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 14px 16px;
  margin-top: 14px;
}
.ep-card-title {
  font-size: 13px;
  font-weight: 800;
  color: var(--sub);
  letter-spacing: 0.3px;
  margin-bottom: 10px;
  text-transform: uppercase;
}
.ep-card-sub {
  font-size: 11px;
  font-weight: 500;
  color: var(--sub);
  text-transform: none;
  letter-spacing: normal;
  margin-left: 6px;
  opacity: 0.8;
}

/* 字段 (input/textarea wrapper) */
.ep-field {
  margin-bottom: 14px;
}
.ep-field:last-child { margin-bottom: 0; }
.ep-field-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}
.ep-field-label {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--sub);
}
.ep-with-icon {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.ep-counter {
  font-size: 11px;
  color: var(--sub);
  font-weight: 600;
}
.ep-counter.over { color: var(--red); }
.ep-input {
  width: 100%;
  background: var(--soft);
  border: 1px solid transparent;
  color: var(--text);
  font-size: 14.5px;
  font-weight: 600;
  outline: none;
  padding: 10px 12px;
  border-radius: 10px;
  transition: border-color 0.15s;
  font-family: inherit;
}
.ep-input:focus { border-color: var(--orange); background: var(--card); }
.ep-input::placeholder { color: var(--sub); font-weight: 500; }
.ep-textarea {
  width: 100%;
  background: var(--soft);
  border: 1px solid transparent;
  color: var(--text);
  font-size: 14px;
  outline: none;
  resize: none;
  padding: 10px 12px;
  border-radius: 10px;
  line-height: 1.5;
  font-family: inherit;
  transition: border-color 0.15s;
}
.ep-textarea:focus { border-color: var(--orange); background: var(--card); }
.ep-textarea::placeholder { color: var(--sub); }

/* 行 (label : value) */
.ep-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 0;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.ep-row:active { opacity: 0.7; }
.ep-row-label {
  font-size: 13.5px;
  color: var(--sub);
  font-weight: 700;
}
.ep-row-value {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
}
.ep-row-value.mono {
  font-family: 'SF Mono', Menlo, Monaco, monospace;
  font-size: 13px;
}
.ep-row-value.muted { color: var(--sub); font-weight: 500; }
.ep-copy-icon { color: var(--sub); }
.ep-divider {
  height: 1px;
  background: var(--line);
  margin: 0 -2px;
}

/* chip */
.ep-chip {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.2px;
  background: rgba(112, 122, 138, 0.12);
  color: var(--sub);
}
.ep-chip-warn {
  background: rgba(255, 176, 32, 0.14);
  color: #cc8800;
}
.ep-chip-good {
  background: rgba(25, 195, 125, 0.14);
  color: #19a96a;
}
.ep-chip-gold {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.18), rgba(255, 176, 32, 0.10));
  color: #b45a00;
}
:root.theme-dark .ep-chip-warn { color: #ffcc88; }
:root.theme-dark .ep-chip-good { color: #5be0a8; }
:root.theme-dark .ep-chip-gold { color: #ffcc88; }

/* 子入口链接行 */
.ep-link-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.ep-link-row:active { opacity: 0.7; }
.ep-link-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--text);
}
.ep-link-meta > svg {
  flex-shrink: 0;
  color: var(--orange);
}
.ep-link-text { display: flex; flex-direction: column; gap: 2px; }
.ep-link-title { font-size: 14.5px; font-weight: 700; color: var(--text); }
.ep-link-sub { font-size: 12px; color: var(--sub); }
.ep-link-arrow { color: var(--sub); flex-shrink: 0; }
</style>
