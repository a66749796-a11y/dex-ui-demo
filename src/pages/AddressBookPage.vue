<template>
  <div class="ab-page">
    <div class="phone">
      <div class="ab-content">
        <header class="ab-top">
          <button class="ab-back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
          <h1 class="ab-title">{{ t('me.address_book') }}</h1>
          <button class="ab-add" @click="openEditDialog(null)">＋</button>
        </header>

        <!-- 搜索 -->
        <div class="ab-search-box" v-if="contacts.length > 0">
          <span class="ab-search-ico"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          <input
            v-model="keyword"
            class="ab-search-input"
            :placeholder="t('addressBook.search_placeholder')"
          />
          <span v-if="keyword" class="ab-clear" @click="keyword = ''">✕</span>
        </div>

        <!-- 联系人列表 (按首字母分组) -->
        <div v-if="filteredContacts.length > 0" class="ab-list">
          <div
            v-for="group in groupedContacts"
            :key="group.letter"
            class="ab-group">
            <div class="ab-letter">{{ group.letter }}</div>
            <div class="ab-card">
              <div
                v-for="c in group.items"
                :key="c.id"
                class="ab-row"
                @click="onContactClick(c)">
                <div class="ab-avatar" :style="{ background: c.color }">
                  {{ c.name.charAt(0).toUpperCase() }}
                </div>
                <div class="ab-info">
                  <div class="ab-name">{{ c.name }}</div>
                  <div class="ab-addr">{{ shortAddr(c.address) }}</div>
                  <div v-if="c.tag" class="ab-tag">{{ c.tag }}</div>
                </div>
                <button class="ab-more" @click.stop="openEditDialog(c)" :title="t('common.edit')">⋯</button>
              </div>
            </div>
          </div>
        </div>

        <!-- 空状态 (统一 EmptyState 组件) -->
        <EmptyState
          v-else-if="keyword"
          preset="search"
          :title="t('addressBook.empty_search_title')"
          :desc="t('addressBook.empty_search_desc')"
        />
        <EmptyState
          v-else
          preset="list"
          :title="t('addressBook.empty_title')"
          :desc="t('addressBook.empty_desc')"
          :action-label="t('addressBook.empty_action')"
          :action-fn="() => openEditDialog(null)"
        />

        <!-- 底部说明 -->
        <p class="ab-tip" v-if="contacts.length > 0">
          {{ t('addressBook.tip_long_press') }}
        </p>
      </div>
    </div>

    <!-- 添加/编辑 dialog -->
    <div v-if="dialog.open" class="ab-mask" @click="closeDialog">
      <div class="ab-dialog" @click.stop>
        <div class="ab-dlg-title">{{ dialog.editing ? t('addressBook.dlg_edit') : t('addressBook.dlg_add') }}</div>
        <div class="ab-dlg-section">
          <label class="ab-dlg-label">{{ t('common.name') }}</label>
          <input
            v-model="dialog.name"
            class="ab-dlg-input"
            :placeholder="t('addressBook.name_placeholder')"
            maxlength="20"
          />
        </div>
        <div class="ab-dlg-section">
          <div class="ab-dlg-label-row">
            <label class="ab-dlg-label">{{ t('wallet.wallet_address') }}</label>
            <button class="ab-dlg-scan" @click="openScan" type="button">{{ t('addressBook.scan_btn') }}</button>
          </div>
          <textarea
            v-model="dialog.address"
            class="ab-dlg-input ab-dlg-addr"
            :placeholder="t('addressBook.addr_placeholder')"
            rows="3"
            spellcheck="false"></textarea>
        </div>
        <div class="ab-dlg-section">
          <label class="ab-dlg-label">{{ t('addressBook.tag_label') }}</label>
          <input
            v-model="dialog.tag"
            class="ab-dlg-input"
            :placeholder="t('addressBook.tag_placeholder')"
            maxlength="10"
          />
        </div>
        <div class="ab-dlg-actions">
          <button
            v-if="dialog.editing"
            class="ab-dlg-btn ab-dlg-danger"
            @click="onDelete">{{ t('common.delete') }}</button>
          <button class="ab-dlg-btn" @click="closeDialog">{{ t('common.cancel') }}</button>
          <button
            class="ab-dlg-btn ab-dlg-primary"
            :disabled="!canSave"
            @click="onSave">{{ t('common.save') }}</button>
        </div>
      </div>
    </div>

    <!-- QrScanSheet 已迁移到全局 ModalManager (): 按钮调用 openScan() -->
  </div>
</template>

<script setup lang="ts">
import { ref, computed, reactive } from 'vue'
import { useModal } from '@/composables/useModal'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import EmptyState from '@/components/EmptyState.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
const route = useRoute()

type Contact = {
  id: string
  name: string
  address: string
  tag: string
  color: string
}

const COLORS = [
  'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
  'linear-gradient(135deg,#19C37D,#80e5b3)',
  'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
  'linear-gradient(135deg,#a18cd1,#fbc2eb)',
  'linear-gradient(135deg,#fa709a,#fee140)',
  'linear-gradient(135deg, #F7931A 0%, #F7931A 100%)',
]
function pickColor(seed: string) {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return COLORS[h % COLORS.length]
}

const AB_STORAGE_KEY = 'dex_address_book'
function getDefaultContacts(): Contact[] {
  // 默认通讯录为空, 不预填假联系人.
  // 历史上曾预填示例地址, 但交易所命名易让用户误以为真充值地址 → 转账丢币.
  // 用户首次进通讯录看到空态 + 引导新建.
  return []
}
function loadContacts(): Contact[] {
  try {
    const raw = localStorage.getItem(AB_STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* 静默 */ }
  return getDefaultContacts()
}
function saveContacts() {
  try { localStorage.setItem(AB_STORAGE_KEY, JSON.stringify(contacts.value)) } catch { /* 静默 */ }
}
const contacts = ref<Contact[]>(loadContacts())

const keyword = ref('')

const filteredContacts = computed(() => {
  if (!keyword.value.trim()) return contacts.value
  const k = keyword.value.trim().toLowerCase()
  return contacts.value.filter(c =>
    c.name.toLowerCase().includes(k) ||
    c.address.toLowerCase().includes(k) ||
    c.tag.toLowerCase().includes(k)
  )
})

// 按首字母分组
const groupedContacts = computed(() => {
  const groups: Record<string, Contact[]> = {}
  for (const c of filteredContacts.value) {
    const first = c.name.charAt(0).toUpperCase()
    const letter = /[A-Z]/.test(first) ? first : '#'
    if (!groups[letter]) groups[letter] = []
    groups[letter].push(c)
  }
  return Object.keys(groups).sort().map(letter => ({
    letter,
    items: groups[letter].sort((a, b) => a.name.localeCompare(b.name)),
  }))
})

// === Dialog 状态 ===
const dialog = reactive({
  open: false,
  editing: null as Contact | null,
  name: '',
  address: '',
  tag: '',
})

function openEditDialog(c: Contact | null) {
  haptic.tap()
  dialog.open = true
  dialog.editing = c
  dialog.name = c?.name || ''
  dialog.address = c?.address || ''
  dialog.tag = c?.tag || ''
}

function closeDialog() {
  dialog.open = false
  dialog.editing = null
  dialog.name = ''
  dialog.address = ''
  dialog.tag = ''
}

const canSave = computed(() =>
  dialog.name.trim().length > 0 && dialog.address.trim().length > 16
)

function onSave() {
  if (!canSave.value) return
  haptic.tap()
  if (dialog.editing) {
    // 编辑
    dialog.editing.name = dialog.name.trim()
    dialog.editing.address = dialog.address.trim()
    dialog.editing.tag = dialog.tag.trim()
    dialog.editing.color = pickColor(dialog.name)
    toast.success(t('addressBook.toast_saved_edit'))
  } else {
    // 新增
    contacts.value.push({
      id: 'c_' + Date.now(),
      name: dialog.name.trim(),
      address: dialog.address.trim(),
      tag: dialog.tag.trim(),
      color: pickColor(dialog.name),
    })
    toast.success(t('addressBook.toast_added'))
  }
  saveContacts()
  closeDialog()
}

async function onDelete() {
  if (!dialog.editing) return
  const ok = await modal.confirmSimple({
    title: t('addressBook.confirm_delete_title'),
    message: t('addressBook.confirm_delete_msg', { name: dialog.editing.name }),
    confirmText: t('addressBook.confirm_delete_btn'),
    danger: true,
  })
  if (!ok) return
  contacts.value = contacts.value.filter(c => c.id !== dialog.editing!.id)
  saveContacts()
  toast.success(t('addressBook.toast_deleted'))
  closeDialog()
}

function onContactClick(c: Contact) {
  haptic.tap()
  // 实际项目: 跳到发送页 + 预填地址
  navigator.clipboard?.writeText(c.address)
  toast.success(t('addressBook.toast_copied', { name: c.name }))
}

const modal = useModal()
async function openScan() {
  const value = await modal.scanQr({
    title: t('addressBook.scan_title'),
    description: t('addressBook.scan_desc'),
    pastePlaceholder: t('addressBook.scan_paste'),
  })
  if (!value) return
  let addr = value.trim()
  const m = addr.match(/^[a-z]+:([^?]+)/i)
  if (m) addr = m[1]
  dialog.address = addr
  toast.success(t('addressBook.toast_addr_filled'))
}

function shortAddr(a: string) {
  return a && a.length >= 16 ? a.slice(0, 8) + '...' + a.slice(-6) : a
}

function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}
</script>

<style scoped>
.ab-page { background: var(--bg); color: var(--text); min-height: 100%; }
.ab-page .phone { background: var(--bg); }
.ab-content { padding: 0 14px 32px; }

.ab-top {
  display: grid;
  grid-template-columns: 32px 1fr 32px;
  align-items: center;
  padding: 12px 0;
  position: sticky;
  top: 0;
  background: var(--bg);
  z-index: 5;
}
.ab-back, .ab-add {
  width: 32px; height: 32px;
  border: none;
  cursor: pointer;
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
  border-radius: 999px;
  background: transparent;
}
.ab-back:active { background: var(--soft); transform: scale(0.95); }
.ab-add {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 18px;
  box-shadow: 0 2px 6px rgba(247, 147, 26, 0.15);
}
.ab-add:active { transform: scale(0.92); }
.ab-title {
  font-size: 16px;
  font-weight: 800;
  margin: 0;
  text-align: center;
  color: var(--text);
}

/* 搜索 */
.ab-search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--soft);
  border-radius: 12px;
  margin-bottom: 14px;
}
.ab-search-ico { font-size: 16px; color: var(--sub); }
.ab-search-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  font-size: 13px;
  color: var(--text);
  font-family: inherit;
}
.ab-search-input::placeholder { color: var(--sub); }
.ab-clear {
  font-size: 12px;
  color: var(--sub);
  cursor: pointer;
  padding: 0 4px;
}

/* 联系人列表 */
.ab-list { display: flex; flex-direction: column; gap: 10px; }
.ab-letter {
  font-size: 12px;
  font-weight: 800;
  color: var(--sub);
  padding: 4px 4px 6px;
  letter-spacing: 0.5px;
}
.ab-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  overflow: hidden;
}
.ab-row {
  display: grid;
  grid-template-columns: 40px 1fr 32px;
  gap: 12px;
  align-items: center;
  padding: 12px 14px;
  cursor: pointer;
  border-bottom: 1px solid var(--line);
  transition: background 0.15s;
}
.ab-row:last-child { border-bottom: none; }
.ab-row:active { background: var(--soft); }
.ab-avatar {
  width: 40px;
  height: 40px;
  min-width: 40px;
  min-height: 40px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 16px;
  font-weight: 900;
  color: #fff;
}
.ab-info { min-width: 0; overflow: hidden; }
.ab-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ab-addr {
  font-size: 11px;
  color: var(--sub);
  font-family: 'SF Mono', Menlo, monospace;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ab-tag {
  display: inline-block;
  margin-top: 4px;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--soft);
  color: var(--sub);
}
.ab-more {
  width: 32px; height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--sub);
  font-size: 18px;
  cursor: pointer;
}
.ab-more:active { background: var(--soft); transform: scale(0.85); }

/* 空状态 */
.ab-empty {
  text-align: center;
  padding: 60px 20px;
}
.ab-empty-icon {
  font-size: 56px;
  margin-bottom: 12px;
  opacity: 0.6;
}
.ab-empty-title {
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
  margin-bottom: 6px;
}
.ab-empty-sub {
  font-size: 12px;
  color: var(--sub);
  margin-bottom: 24px;
}
.ab-empty-btn {
  padding: 10px 20px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.15);
}
.ab-empty-btn:active { transform: scale(0.96); }

/* 底部 tip */
.ab-tip {
  margin: 18px 0 0;
  text-align: center;
  font-size: 11px;
  color: var(--sub);
}

/* Dialog */
.ab-mask {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
:root.is-desktop .ab-mask { position: absolute; }
.ab-dialog {
  width: 100%;
  max-width: 360px;
  background: var(--card);
  color: var(--text);
  border-radius: 18px;
  padding: 22px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  animation: ab-pop 0.18s ease;
}
@keyframes ab-pop {
  from { transform: scale(0.92); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
.ab-dlg-title {
  font-size: 16px;
  font-weight: 800;
  text-align: center;
  margin-bottom: 18px;
}
.ab-dlg-section { margin-bottom: 14px; }
.ab-dlg-label-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}
.ab-dlg-scan {
  padding: 4px 10px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--soft);
  color: var(--text);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.ab-dlg-scan:active { transform: scale(0.95); }
.ab-dlg-label {
  display: block;
  font-size: 11px;
  font-weight: 700;
  color: var(--sub);
  margin-bottom: 6px;
}
.ab-dlg-input {
  width: 100%;
  padding: 11px 14px;
  border: 1.5px solid var(--line);
  border-radius: 10px;
  background: var(--soft);
  color: var(--text);
  font-size: 13px;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.15s;
  font-family: inherit;
}
.ab-dlg-input:focus { border-color: #F7931A; }
.ab-dlg-addr {
  resize: none;
  font-family: 'SF Mono', Menlo, monospace;
  font-size: 12px;
  word-break: break-all;
}
.ab-dlg-actions {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}
.ab-dlg-btn {
  flex: 1;
  padding: 11px;
  border: none;
  border-radius: 10px;
  background: var(--soft);
  color: var(--text);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.ab-dlg-btn:active { transform: scale(0.97); }
.ab-dlg-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.ab-dlg-primary {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #1E2329;
}
.ab-dlg-danger {
  background: rgba(244,91,115,0.15);
  color: #f45b73;
}
</style>
