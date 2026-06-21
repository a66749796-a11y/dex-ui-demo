<template>
  <!-- 抄写备份助记词页
       入口: WalletSecurityNoticePage step=3 → "立即备份" → /wallet/backup-mnemonic?id=xxx
              WalletInfoPage 钱包备份 section → "助记词" → 同上
       视觉:
         顶栏: ‹ + 中央"钱包 XXX" + 右 ?
         大字"抄写备份助记词" + 副文
         中央灰卡: 默认 👁 关闭眼图标 + "点击查看助记词" + 周围警示
         点击后展开成 12/24 词网格 (3 列 4 行 / 6 行)
         底部: 深绿"完成"圆 pill → 进入下一步 (验词或直接 home)
       助记词来源: walletStore.consumeJustCreatedMnemonic () (创建钱包时 worker buffer 的明文)
                  / 或对已存在钱包 → 需输密码解锁后导出 (此流程不在本 turn) -->
  <div class="scope-wbm">
    <!-- 顶栏 -->
    <header class="wbm-top">
      <button class="wbm-back" type="button" :aria-label="t('nav.back', '返回')" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
      </button>
      <h1 class="wbm-title">{{ profileName ? `${t('walletBackup.wallet_prefix', '钱包')} ${profileName}` : (t('walletBackup.title', '备份助记词')) }}</h1>
      <button class="wbm-help" type="button" :aria-label="t('common.help', '帮助')">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
      </button>
    </header>

    <main class="wbm-main">
      <h2 class="wbm-page-title">{{ t('walletBackup.copy_title', '抄写备份助记词') }}</h2>
      <p class="wbm-page-desc">{{ t('walletBackup.copy_desc', '请按顺序抄写以下单词, 并妥善保管. 切勿向任何人透露你的助记词, 否则你可能会失去全部资产.') }}</p>

      <!-- 中央卡: 关闭/打开 眼睛 + 警示 / 助记词网格 -->
      <div class="wbm-card" :class="{ revealed: revealed }" @click="!revealed ? onReveal() : null">
        <!-- 默认状态 (未点击): 灰底 + 👁 (关闭) + 警示文字 -->
        <div v-if="!revealed" class="wbm-card-cover">
          <span class="wbm-eye-icon">
            <svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
          </span>
          <div class="wbm-cover-tap">{{ t('walletBackup.tap_to_view', '点击查看助记词') }}</div>
          <div class="wbm-cover-warn">{{ t('walletBackup.warn_no_camera', '请确保周围没有其他人及摄像头') }}</div>
        </div>

        <!-- 已显示: 12/24 词网格 -->
        <div v-else class="wbm-words" :class="`words-${words.length}`">
          <div v-if="loading" class="wbm-no-mnemonic">
            <p>{{ t('walletBackup.loading', '加载中…') }}</p>
          </div>
          <div v-else-if="loadError" class="wbm-no-mnemonic">
            <p>{{ loadError }}</p>
          </div>
          <div v-else-if="words.length === 0" class="wbm-no-mnemonic">
            <p>{{ t('walletBackup.no_mnemonic', '未能读取助记词. 请重新创建钱包或从设置中查看.') }}</p>
          </div>
          <template v-else>
            <div v-for="(w, idx) in words" :key="idx" class="wbm-word">
              <span class="wbm-word-idx">{{ idx + 1 }}</span>
              <span class="wbm-word-text">{{ w }}</span>
            </div>
          </template>
        </div>
      </div>
    </main>

    <!-- 底部完成 -->
    <button v-if="revealed && words.length > 0" class="wbm-cta" type="button" @click="onDone">
      {{ t('walletBackup.btn_done', '完成') }}
    </button>
    <button v-else-if="!revealed" class="wbm-cta wbm-cta-disabled" type="button" disabled>
      {{ t('walletBackup.btn_done', '完成') }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useWalletStore } from '@/stores/useWalletStore'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import { safeBack } from '../utils/navigation'
import { haptic } from '@/utils/haptic'
import { toast } from '@/stores/useToastStore'
import { useT } from '@/i18n'
import { getDevicePassword } from '@/wallet/local/devicePassword'
import * as walletService from '@/wallet/local/walletService'

const { t } = useT()
const router = useRouter()
const route = useRoute()
const walletStore = useWalletStore()
const walletProfileStore = useWalletProfileStore()

const profileId = computed(() => (route.query.id as string) || walletProfileStore.activeProfileId || '')
const profile = computed(() => walletProfileStore.profiles.find(p => p.id === profileId.value))
const profileName = computed(() => profile.value?.name || '')

const revealed = ref(false)
const words = ref<string[]>([])

// 助记词加载状态 (需求 2026-05-08 二轮: 必须真实可用, 不是变 stub)
const loading = ref(false)
const loadError = ref('')

onMounted(async () => {
  // bug 修复 2026-05-11: 原代码错调 walletStore.consumeJustCreatedMnemonic (不存在),
  // 正确 API 在 walletService 上且是 async. 修复后: 创建钱包刚跳过来用户点眼睛,
  // 直接拿到 worker buffer 里的明文 mnemonic, 不需密码.
  try {
    const mnemonic = await walletService.consumeJustCreatedMnemonic()
    if (mnemonic && typeof mnemonic === 'string') {
      words.value = mnemonic.trim().split(/\s+/).filter(Boolean)
    }
  } catch (e) {
    console.warn('[WalletBackupMnemonicPage] consume mnemonic failed:', e)
  }
})

// 点击眼睛: 如未从 buffer 到 → 静默 switchToProfile + 用设备密码解密导出 mnemonic
async function onReveal() {
  haptic.tap()
  revealed.value = true
  if (words.value.length > 0) return // buffer 已读到, 不重复
  if (!profile.value) {
    loadError.value = t('walletBackup.no_profile', '未找到该钱包')
    return
  }
  if (profile.value.kind === 'watch') {
    loadError.value = t('walletBackup.watch_no_mnemonic', '观察钱包没有助记词')
    return
  }
  loading.value = true
  loadError.value = ''
  // 15s 超时保护: 防止 worker 异常 / 网络问题导致 "加载中…" 永久卡住.
  // worker 内 decryptSecret + bip39 派生通常 <1s, 15s 足够宽裕同时不让用户傻等.
  const TIMEOUT_MS = 15000
  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('TIMEOUT')), TIMEOUT_MS)
  )
  try {
    const pwd = getDevicePassword()
    // 跨钱包切换 (老钱包 device key 改过 → 密码错丢出仅警告)
    if (walletProfileStore.activeProfileId !== profile.value.id) {
      await Promise.race([walletStore.switchToProfile(profile.value.id, pwd), timeoutPromise])
    }
    const mnemonic = await Promise.race([walletService.exportMnemonic(pwd), timeoutPromise])
    if (mnemonic && typeof mnemonic === 'string') {
      words.value = mnemonic.trim().split(/\s+/).filter(Boolean)
    } else {
      loadError.value = t('walletBackup.no_mnemonic_legacy', '未能读取助记词. 该钱包可能是私钥导入 (无助记词) 或老 device key 加密不一致.')
    }
  } catch (e: any) {
    const msg = String(e?.message || e || '')
    console.error('[WalletBackupMnemonicPage] exportMnemonic failed:', e)
    if (msg === 'TIMEOUT') {
      loadError.value = t('walletBackup.err_timeout', '读取助记词超时 (>15s). 请刷新页面重试; 仍卡住请清缓存重新加载.')
    } else if (/密码|password/i.test(msg)) {
      loadError.value = t('walletBackup.err_legacy_pwd', '老钱包加密 key 不一致, 无法读取助记词, 请重新创建钱包')
    } else {
      loadError.value = msg || t('walletBackup.err_failed', '读取助记词失败')
    }
  } finally {
    loading.value = false
  }
}

function onDone() {
  haptic.tap()
  toast.success(t('walletBackup.toast_done', '备份完成'))
  router.replace('/wallet/btc')
}

function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}
</script>

<style scoped>
.scope-wbm {
  --bg: #FFFFFF;
  --ink: #000000;
  --muted: #999999;
  --line: rgba(0, 0, 0, 0.06);
  --fill: #F0F0F0;
  --green: #0B7C36;
  --green-2: #0A6B2E;
  background: var(--bg);
  color: var(--ink);
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  padding-bottom: env(safe-area-inset-bottom, 0);
}

/* 顶栏 */
.wbm-top {
  display: grid;
  grid-template-columns: 40px 1fr 40px;
  align-items: center;
  padding: 8px 12px;
  height: 52px;
}
.wbm-back, .wbm-help {
  width: 40px; height: 40px;
  border: 0; background: transparent;
  color: var(--ink); cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 50%;
  transition: background 0.15s;
}
.wbm-back:hover, .wbm-help:hover { background: var(--fill); }
.wbm-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  text-align: center;
  color: var(--ink);
}

/* 主区 */
.wbm-main {
  flex: 1;
  padding: 16px 24px 32px;
}
.wbm-page-title {
  margin: 8px 0 12px;
  font-size: 26px;
  font-weight: 800;
  color: var(--ink);
  line-height: 1.25;
}
.wbm-page-desc {
  margin: 0 0 24px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--muted);
}

/* 中央卡: 浅灰底 */
.wbm-card {
  position: relative;
  background: var(--fill);
  border-radius: 16px;
  min-height: 320px;
  padding: 32px 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.15s;
}
.wbm-card.revealed { cursor: default; }
.wbm-card-cover {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;
}
.wbm-eye-icon {
  color: var(--ink);
  margin-bottom: 8px;
}
.wbm-cover-tap {
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
}
.wbm-cover-warn {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.5;
  max-width: 240px;
}

/* 助记词网格 */
.wbm-words {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.wbm-words.words-24 {
  grid-template-columns: repeat(3, 1fr);
}
.wbm-no-mnemonic {
  grid-column: span 3;
  text-align: center;
  color: var(--muted);
  font-size: 13px;
  padding: 32px 0;
}
.wbm-word {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  background: #fff;
  border-radius: 10px;
  font-size: 14px;
  font-family: "SF Mono", Menlo, Monaco, monospace;
  border: 1px solid var(--line);
}
.wbm-word-idx {
  color: var(--muted);
  font-size: 11px;
  font-family: inherit;
}
.wbm-word-text {
  color: var(--ink);
  font-weight: 600;
  font-family: inherit;
}

/* 底部 CTA */
.wbm-cta {
  display: block;
  width: calc(100% - 32px);
  margin: 0 16px max(20px, env(safe-area-inset-bottom));
  height: 52px;
  border: 0;
  border-radius: 999px;
  background: var(--green);
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s, transform 0.15s, opacity 0.15s;
}
.wbm-cta:hover:not(:disabled) { background: var(--green-2); }
.wbm-cta:active:not(:disabled) { transform: scale(0.98); }
.wbm-cta-disabled,
.wbm-cta:disabled {
  background: var(--fill);
  color: var(--muted);
  cursor: not-allowed;
}
</style>
