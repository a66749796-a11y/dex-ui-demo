<template>
  <div class="wallet-settings-page">
    <div class="topbar">
      <div class="topbar-left">
        <div class="back-btn" @click="goBack">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        </div>
        <div class="page-title">{{ t('walletSettings.page_title') }}</div>
      </div>
    </div>

    <div class="settings-card">
      <div class="settings-row" @click="go('/wallet/management')">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 10h20"/><circle cx="17" cy="15" r="1.5"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('wallet.management') }}</div>
            <div class="row-sub">{{ t('walletSettings.wallet_list_sub') }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>

      <div class="settings-row" @click="go('/wallet/backup')">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('walletSettings.backup_mnemonic') }}</div>
            <div class="row-sub">{{ t('walletSettings.backup_mnemonic_sub') }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>

      <!-- BTC 地址类型切换 (P0 同助记词不同 BIP-86/84/49/44 派生) -->
      <div class="settings-row" v-if="walletStore.isConnected" @click="addrTypeSheetOpen = true">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5M2 12l10 5 10-5"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">BTC 地址类型</div>
            <div class="row-sub">{{ currentAddrTypeLabel }} · 切换会重新派生地址</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>

      <!-- Plan B: \u65e0\u5bc6\u7801\u4f53\u9a8c\u4e0b\u9690\u85cf\u4fee\u6539\u5bc6\u7801\u5165\u53e3 -->
      <div v-if="false" class="settings-row" @click="go('/wallet/change-password')">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('wallet.change_password') }}</div>
            <div class="row-sub">{{ t('walletSettings.update_pwd_sub') }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>
    </div>

    <div class="settings-card">
      <div class="settings-row" @click="go('/wallet/networks')">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('walletSettings.network_mgmt') }}</div>
            <div class="row-sub">{{ t('walletSettings.network_mgmt_sub') }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>

      <div class="settings-row" @click="go('/wallet/address-book')">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('me.address_book') }}</div>
            <div class="row-sub">{{ t('me.sub.address_book') }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>

      <div class="settings-row" @click="go('/wallet/approvals')">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12l2 2 4-4"/><path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9c1.66 0 3.22.45 4.56 1.24"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('walletSettings.token_approve_mgmt') }}</div>
            <div class="row-sub">{{ t('walletSettings.token_approve_sub') }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>

      <!-- : PSBT 工具 (离线签名 / cold wallet) -->
      <div class="settings-row" @click="go('/wallet/psbt')">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h10M7 17h6"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('walletSettings.psbt_tool') }}</div>
            <div class="row-sub">{{ t('walletSettings.psbt_tool_sub') }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>

      <!--  (F3): 审计日志 -->
      <div class="settings-row" @click="go('/wallet/audit-log')">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('walletSettings.audit_log') }}</div>
            <div class="row-sub">{{ t('walletSettings.audit_log_sub') }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>

      <!-- MEV protection开关 (2026 标配) -->
      <div class="settings-row" @click.self="securityStore.setMevProtect(!securityStore.mevProtect)">
        <div class="row-left" @click="securityStore.setMevProtect(!securityStore.mevProtect)">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('walletSettings.mev_protect') }}</div>
            <div class="row-sub">{{ t('walletSettings.mev_protect_sub') }}</div>
          </div>
        </div>
        <div class="row-right" @click.stop>
          <label class="toggle-switch">
            <input type="checkbox" :checked="securityStore.mevProtect" @change="(e: any) => securityStore.setMevProtect(e.target.checked)" />
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>

      <!-- 交易模拟开关 -->
      <div class="settings-row" @click.self="securityStore.setTxSimulation(!securityStore.txSimulation)">
        <div class="row-left" @click="securityStore.setTxSimulation(!securityStore.txSimulation)">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('walletSettings.tx_simulate') }}</div>
            <div class="row-sub">{{ t('walletSettings.tx_simulate_sub') }}</div>
          </div>
        </div>
        <div class="row-right" @click.stop>
          <label class="toggle-switch">
            <input type="checkbox" :checked="securityStore.txSimulation" @change="(e: any) => securityStore.setTxSimulation(e.target.checked)" />
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>

      <div class="settings-row" @click="go('/display/currency')">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('walletSettings.currency_unit') }}</div>
            <div class="row-sub">{{ t('walletSettings.currency_unit_sub') }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>
    </div>

    <div class="settings-card">
      <div class="settings-row">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><circle cx="12" cy="16" r="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('wallet_mgr.biometric') }}</div>
            <div class="row-sub">Face ID / Touch ID</div>
          </div>
        </div>
        <div class="row-right">
          <label class="toggle-switch">
            <input type="checkbox" :checked="lockStore.bioEnabled" @change="lockStore.toggleBio()">
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>

      <div class="settings-row" @click="cycleTheme">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('walletSettings.theme_appearance') }}</div>
            <div class="row-sub">{{ themeLabel }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>
    </div>

    <div class="settings-card">
      <!-- 反钓鱼短语 — 2026-05-16: 需求隐藏 (保留 store 和 sheet 代码) -->
      <div v-if="false" class="settings-row" @click="openAntiPhishingSheet">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('walletSettings.anti_phishing') }}</div>
            <div class="row-sub">{{ antiPhishingStore.enabled ? t('walletSettings.anti_phishing_set', { phrase: antiPhishingStore.phrase }) : t('walletSettings.anti_phishing_unset') }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>

      <div class="settings-row" @click="go('/permissions/current')">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('walletSettings.dapp_auth') }}</div>
            <div class="row-sub">{{ t('walletSettings.dapp_auth_sub') }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>

      <div class="settings-row" @click="go('/wallet/history')">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('walletSettings.tx_history') }}</div>
            <div class="row-sub">{{ t('walletSettings.tx_history_sub') }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>

      <div class="settings-row" @click="go('/risk/alerts')">
        <div class="row-left">
          <div class="row-icon">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </div>
          <div class="row-text">
            <div class="row-name">{{ t('walletSettings.security_center') }}</div>
            <div class="row-sub">{{ t('walletSettings.security_center_sub') }}</div>
          </div>
        </div>
        <div class="row-right">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </div>
      </div>
    </div>

    <!-- Anti-phishing 短语设置 sheet -->
    <transition name="aps-fade">
      <div v-if="apsOpen" class="aps-mask" @click="apsOpen = false">
        <div class="aps-sheet" @click.stop>
          <div class="aps-handle"></div>
          <div class="aps-title">{{ t('walletSettings.anti_phishing') }}</div>
          <div class="aps-desc">
            {{ t('walletSettings.aps_desc') }}
          </div>
          <input
            v-model="apsInput"
            type="text"
            class="aps-input"
            :placeholder="t('walletSettings.aps_placeholder')"
            maxlength="32"
            @keyup.enter="saveAps"
          />
          <div v-if="apsError" class="aps-error">{{ apsError }}</div>
          <div class="aps-actions">
            <button v-if="antiPhishingStore.enabled" class="aps-btn aps-clear" @click="clearAps">{{ t('walletSettings.aps_clear') }}</button>
            <button class="aps-btn aps-cancel" @click="apsOpen = false">{{ t('common.cancel') }}</button>
            <button class="aps-btn aps-confirm" @click="saveAps">{{ t('common.save') }}</button>
          </div>
        </div>
      </div>
    </transition>

    <!-- BTC 地址类型切换 sheet -->
    <transition name="fade">
      <div v-if="addrTypeSheetOpen" class="aps-mask" @click.self="addrTypeSheetOpen = false">
        <div class="aps-sheet">
          <div class="aps-title">选择 BTC 地址类型</div>
          <div class="aps-sub">同助记词在不同 BIP 路径下派生独立地址 — 切换后余额会重新拉取</div>
          <ul class="addr-type-list">
            <li v-for="t in ADDR_TYPES" :key="t.key"
                class="addr-type-row"
                :class="{ active: currentAddrType === t.key }"
                @click="switchAddrType(t.key)">
              <div class="addr-type-info">
                <div class="addr-type-name">{{ t.label }}</div>
                <div class="addr-type-sub">{{ t.sub }}</div>
              </div>
              <svg v-if="currentAddrType === t.key" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#19c37d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            </li>
          </ul>
          <button class="aps-btn aps-cancel" :disabled="addrTypeSwitching" @click="addrTypeSheetOpen = false">取消</button>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '@/utils/navigation'
import { useLockStore } from '@/stores/useLockStore'
import { useThemeStore } from '@/stores/useThemeStore'
import { useAntiPhishingStore } from '@/stores/useAntiPhishingStore'
import { useSecurityStore } from '@/stores/useSecurityStore'
import { toast } from '@/stores/useToastStore'
import { useT } from '@/i18n'
import { useWalletStore } from '@/stores/useWalletStore'

const { t } = useT()





const router = useRouter()
const lockStore = useLockStore()
const walletStore = useWalletStore()

// BTC 地址类型切换 sheet
const addrTypeSheetOpen = ref(false)
const addrTypeSwitching = ref(false)
const ADDR_TYPES: Array<{ key: 'p2tr' | 'p2wpkh' | 'p2sh-p2wpkh' | 'p2pkh'; label: string; sub: string }> = [
  { key: 'p2tr',        label: 'Taproot (P2TR)',          sub: 'bc1p... · BIP-86 · 推荐' },
  { key: 'p2wpkh',      label: 'Native SegWit (P2WPKH)',  sub: 'bc1q... · BIP-84 · 兼容多数钱包' },
  { key: 'p2sh-p2wpkh', label: 'Nested SegWit (P2SH)',    sub: '3...   · BIP-49 · 兼容旧版' },
  { key: 'p2pkh',       label: 'Legacy (P2PKH)',          sub: '1...   · BIP-44 · 不推荐' },
]
const currentAddrType = computed(() => {
  const a = walletStore.account?.address || ''
  if (a.startsWith('bc1p') || a.startsWith('tb1p')) return 'p2tr'
  if (a.startsWith('bc1q') || a.startsWith('tb1q')) return 'p2wpkh'
  if (a.startsWith('3') || a.startsWith('2')) return 'p2sh-p2wpkh'
  return 'p2pkh'
})
const currentAddrTypeLabel = computed(() =>
  ADDR_TYPES.find(t => t.key === currentAddrType.value)?.label || 'P2TR'
)
async function switchAddrType(k: 'p2tr' | 'p2wpkh' | 'p2sh-p2wpkh' | 'p2pkh') {
  if (addrTypeSwitching.value) return
  if (k === currentAddrType.value) { addrTypeSheetOpen.value = false; return }
  addrTypeSwitching.value = true
  try {
    await walletStore.setActiveAddressType(k)
    toast.success('地址类型已切换')
    addrTypeSheetOpen.value = false
  } catch (e: any) {
    toast.error('切换失败: ' + String(e?.message || e))
  } finally {
    addrTypeSwitching.value = false
  }
}
const themeStore = useThemeStore()
const antiPhishingStore = useAntiPhishingStore()
const securityStore = useSecurityStore()

const goBack = () => safeBack(router, 'wallet-settings')
const go = (path: string) => router.push(path)

// === Anti-phishing 短语设置 sheet ===
const apsOpen = ref(false)
const apsInput = ref('')
const apsError = ref('')

function openAntiPhishingSheet() {
  apsInput.value = antiPhishingStore.phrase
  apsError.value = ''
  apsOpen.value = true
}

function saveAps() {
  const r = antiPhishingStore.setPhrase(apsInput.value)
  if (!r.ok) {
    apsError.value = r.error ?? t('walletSettings.aps_save_failed')
    return
  }
  apsOpen.value = false
  toast.success(antiPhishingStore.enabled ? t('walletSettings.aps_saved') : t('walletSettings.aps_cleared'))
}

function clearAps() {
  antiPhishingStore.clear()
  apsOpen.value = false
  toast.success(t('walletSettings.aps_cleared'))
}

const themes = ['dex', 'light', 'dark'] as const
// Computed for locale reactivity
const themeNames = computed<Record<string, string>>(() => ({
  dex: t('walletSettings.theme_dex'),
  light: t('walletSettings.theme_light'),
  dark: t('walletSettings.theme_dark'),
}))
const themeLabel = computed(() => themeNames.value[themeStore.theme] || t('walletSettings.theme_dex'))
function cycleTheme() {
  const idx = themes.indexOf(themeStore.theme as any)
  const next = themes[(idx + 1) % themes.length]
  themeStore.setTheme(next)
}
</script>

<style scoped>
/* Anti-phishing sheet */
.aps-mask {
  position: fixed; inset: 0; z-index: 95;
  background: rgba(0, 0, 0, 0.55);
  display: flex; align-items: flex-end; justify-content: center;
}
.aps-sheet {
  background: var(--card, #1c1c21);
  color: var(--text, #f5f5f5);
  width: 100%; max-width: 480px;
  border-radius: 24px 24px 0 0;
  padding: 8px 18px 24px;
}
.aps-handle {
  width: 40px; height: 4px; border-radius: 2px;
  background: rgba(255,255,255,0.2); margin: 0 auto 16px;
}
.aps-title { font-size: 17px; font-weight: 700; margin-bottom: 8px; }
.aps-desc {
  font-size: 12px; color: var(--sub, #888);
  line-height: 1.5; margin-bottom: 16px;
}
.aps-input {
  width: 100%; height: 44px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 10px;
  padding: 0 14px;
  color: var(--text, #f5f5f5);
  font-size: 14px;
  outline: none;
  box-sizing: border-box;
}
.aps-input:focus { border-color: #f7931a; }
.aps-error {
  font-size: 12px; color: #F45B73;
  margin-top: 6px;
}
.aps-actions {
  display: flex; gap: 8px;
  margin-top: 16px;
}
.aps-btn {
  flex: 1; height: 44px;
  border-radius: 10px;
  border: none;
  font-size: 14px; font-weight: 600;
  cursor: pointer;
}
.aps-clear {
  background: rgba(244, 91, 115, 0.15);
  color: #F45B73;
}
.aps-cancel {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text, #f5f5f5);
}
.aps-confirm {
  background: #f7931a; color: #fff;
}
.aps-fade-enter-active, .aps-fade-leave-active { transition: opacity 0.25s; }
.aps-fade-enter-from, .aps-fade-leave-to { opacity: 0; }
.aps-fade-enter-active .aps-sheet, .aps-fade-leave-active .aps-sheet {
  transition: transform 0.3s cubic-bezier(0.32, 0.72, 0, 1);
}
.aps-fade-enter-from .aps-sheet, .aps-fade-leave-to .aps-sheet {
  transform: translateY(100%);
}

.wallet-settings-page {
  --bg: #F5F5F5; --card: #ffffff; --soft: #F5F5F5; --line: #EAECEF;
  --text: #1E2329; --sub: #707A8A; --blue: #F7931A;
}
:root.theme-dark .wallet-settings-page {
  --bg: #111114; --card: #1c1c21; --soft: #2a2a30; --line: #333339;
  --text: #e8e8ec; --sub: #707A8A; --blue: #4d8eff;
}
.wallet-settings-page {
  min-height: 100dvh; background: var(--bg); color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  padding: 0 16px env(safe-area-inset-bottom, 20px); box-sizing: border-box;
}
.wallet-settings-page * { box-sizing: border-box; }
.topbar { display: flex; align-items: center; padding: 12px 0 8px; }
.topbar-left { display: flex; align-items: center; gap: 12px; }
.back-btn {
  width: 36px; height: 36px; border-radius: 12px; display: flex;
  align-items: center; justify-content: center; cursor: pointer;
  color: var(--text); transition: background .15s;
}
.back-btn:active { background: var(--soft); }
.page-title { font-size: 22px; font-weight: 800; letter-spacing: -0.3px; }
.settings-card {
  background: var(--card); border: 1px solid var(--line);
  border-radius: 16px; margin-top: 14px; overflow: hidden;
}
.settings-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px; cursor: pointer; transition: background .15s;
}
.settings-row + .settings-row { border-top: 1px solid var(--line); }
.settings-row:active { background: var(--soft); }
.row-left { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; }
.row-icon {
  width: 38px; height: 38px; border-radius: 12px; background: var(--soft);
  display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--text);
}
.row-text { min-width: 0; }
.row-name { font-size: 15px; font-weight: 700; line-height: 1.3; }
.row-sub { font-size: 12px; color: var(--sub); margin-top: 2px; line-height: 1.3; }
.row-right { display: flex; align-items: center; color: var(--sub); flex-shrink: 0; }

/* Toggle Switch */
.toggle-switch {
  position: relative; display: inline-block; width: 48px; height: 28px;
}
.toggle-switch input { opacity: 0; width: 0; height: 0; }
.toggle-slider {
  position: absolute; cursor: pointer; inset: 0;
  background: var(--line); border-radius: 28px; transition: 0.25s;
}
.toggle-slider::before {
  content: ''; position: absolute;
  width: 22px; height: 22px; border-radius: 50%;
  left: 3px; bottom: 3px;
  background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.2);
  transition: 0.25s;
}
.toggle-switch input:checked + .toggle-slider { background: var(--green, #19C37D); }
.toggle-switch input:checked + .toggle-slider::before { transform: translateX(20px); }

/* BTC 地址类型 sheet */
.addr-type-list { list-style: none; margin: 12px 0 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.addr-type-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 14px; border-radius: 10px; background: var(--card-bg, #1a1a1a);
  border: 1px solid var(--line); cursor: pointer; transition: 0.15s;
}
.addr-type-row:active { transform: scale(0.99); }
.addr-type-row.active { border-color: #19c37d; background: rgba(25,195,125,0.08); }
.addr-type-info { min-width: 0; }
.addr-type-name { font-size: 14px; font-weight: 700; }
.addr-type-sub { font-size: 12px; color: var(--sub); margin-top: 2px; }
</style>
