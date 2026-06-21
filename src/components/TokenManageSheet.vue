<!--
  TokenManageSheet.vue — 通用风格代币管理 (P3, 2026-05-08)

  设计目的:
    用户在 BtcWalletPage 看到当前链所有代币 (含主流 + 用户持仓 token), 一键
    显示/隐藏, 调整列表展示, 不需通过长按 ⋯ 菜单 (老路径).  wallet
    的"代币管理"入口 (齿轮 ⚙ 按钮触发).

  能力:
    - 当前链 token 列表 (来自 BtcWalletPage.tokens computed, 已含 native + token)
    - 每行左滑或 toggle: 显示 / 隐藏 (写到 walletProfileStore.toggleHiddenToken)
    - 顶部搜索 (本地 filter)
    - 底部 "全部显示" 按钮 (走 clearHiddenTokens)
    - 底部 "+ 添加自定义代币" → 触发外部 AddCustomTokenSheet
    - 右上 X 关闭

  Props:
    open: boolean
    tokens: TokenItem[]         (BtcWalletPage 当前 chain 的 tokens computed)
    chainName: string           (顶部链标签)
    chainId: string             (传给 AddCustomTokenSheet)

  Emits:
    close
    add-custom                  (外部打开 AddCustomTokenSheet)
-->
<template>
  <Teleport to="body">
    <div v-if="open" class="tms-mask" @click.self="$emit('close')">
      <div class="tms-sheet">
        <div class="tms-header">
          <h2 class="tms-title">{{ t('btc_wallet.token_manage.title') || '代币管理' }}</h2>
          <button class="tms-close" type="button" @click="$emit('close')">✕</button>
        </div>

        <div class="tms-chain-tag">
          <span class="tms-chain-dot"></span>
          {{ chainName }}
        </div>

        <input
          v-model="search"
          type="text"
          class="tms-search"
          :placeholder="t('btc_wallet.search_token') || '搜索代币...'"
        />

        <div v-if="hiddenCount > 0" class="tms-hidden-bar">
          <span>{{ t('btc_wallet.token_manage.hidden_count', { n: hiddenCount }) || `已隐藏 ${hiddenCount} 个代币` }}</span>
          <button type="button" class="tms-show-all-btn" @click="onShowAll">
            {{ t('btc_wallet.token_manage.show_all') || '全部显示' }}
          </button>
        </div>

        <div class="tms-list">
          <div
            v-for="tk in filteredList"
            :key="tk.symbol + '-' + tk.kind"
            class="tms-row"
            :class="{ 'is-hidden': isHidden(tk.symbol) }"
          >
            <div class="tms-icon" :style="{ background: tk.color }">
              {{ tk.symbol.charAt(0) }}
            </div>
            <div class="tms-mid">
              <div class="tms-name-row">
                <span class="tms-sym">{{ tk.symbol }}</span>
                <span class="tms-kind">{{ tk.kind }}</span>
              </div>
              <div class="tms-bal">{{ tk.balance }} <span class="tms-net">· {{ tk.network }}</span></div>
            </div>
            <label class="tms-toggle">
              <input
                type="checkbox"
                :checked="!isHidden(tk.symbol)"
                @change="onToggle(tk.symbol)"
              />
              <span class="tms-track"><span class="tms-thumb"></span></span>
            </label>
          </div>
          <div v-if="filteredList.length === 0" class="tms-empty">
            {{ t('btc_wallet.token_manage.empty') || '没有匹配代币' }}
          </div>
        </div>

        <button type="button" class="tms-add-btn" @click="$emit('add-custom')">
          <span class="tms-add-plus">+</span>
          <span>{{ t('btc_wallet.add_token') || '添加自定义代币' }}</span>
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useWalletProfileStore } from '@/stores/useWalletProfileStore'
import { useT } from '@/i18n'

interface TokenItem {
  symbol: string
  network: string
  kind: string
  balance: string
  fiatValue: string
  fiatNum: number
  color: string
  change24h: number
  price: string
}

const props = defineProps<{
  open: boolean
  tokens: TokenItem[]
  chainName: string
  chainId: string
}>()

defineEmits<{
  (e: 'close'): void
  (e: 'add-custom'): void
}>()

const walletProfileStore = useWalletProfileStore()
const { t } = useT()

const search = ref('')

function isHidden(symbol: string): boolean {
  const pid = walletProfileStore.activeProfileId
  if (!pid) return false
  return walletProfileStore.isTokenHidden(pid, symbol)
}

function onToggle(symbol: string) {
  const pid = walletProfileStore.activeProfileId
  if (!pid) return
  walletProfileStore.toggleHiddenToken(pid, symbol)
}

function onShowAll() {
  const pid = walletProfileStore.activeProfileId
  if (!pid) return
  walletProfileStore.clearHiddenTokens(pid)
}

const filteredList = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return props.tokens
  return props.tokens.filter(t =>
    t.symbol.toLowerCase().includes(q) ||
    t.network.toLowerCase().includes(q),
  )
})

const hiddenCount = computed(() => {
  return props.tokens.filter(t => isHidden(t.symbol)).length
})
</script>

<style scoped>
.tms-mask {
  position: fixed; inset: 0; z-index: 1500;
  background: rgba(0,0,0,0.45);
  display: flex; align-items: flex-end; justify-content: center;
}
.tms-sheet {
  width: 100%; max-width: 480px;
  max-height: 86vh; min-height: 60vh;
  background: var(--bg, #fff);
  border-radius: 18px 18px 0 0;
  display: flex; flex-direction: column;
  padding: 14px 14px 22px;
  box-shadow: 0 -10px 30px rgba(0,0,0,0.2);
}
.tms-header {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 6px;
}
.tms-title {
  font-size: 17px; font-weight: 800; color: var(--text);
  margin: 0;
}
.tms-close {
  background: transparent; border: none;
  font-size: 18px; color: var(--sub);
  width: 32px; height: 32px; border-radius: 50%;
  cursor: pointer;
}
.tms-close:hover { background: var(--fill, rgba(0,0,0,0.04)); color: var(--text); }

.tms-chain-tag {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 4px 10px;
  background: var(--fill, rgba(0,0,0,0.05));
  border-radius: 12px;
  font-size: 12px; font-weight: 600; color: var(--sub);
  align-self: flex-start;
  margin-bottom: 10px;
}
.tms-chain-dot {
  width: 6px; height: 6px; border-radius: 50%;
  background: var(--green, #16a34a);
  display: inline-block;
}

.tms-search {
  width: 100%;
  padding: 10px 12px;
  font-size: 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card, #fff);
  color: var(--text);
  margin-bottom: 10px;
}
.tms-search:focus {
  outline: none;
  border-color: var(--accent, #F7931A);
}

.tms-hidden-bar {
  display: flex; align-items: center; justify-content: space-between;
  padding: 8px 12px;
  background: var(--fill, rgba(0,0,0,0.04));
  border-radius: 8px;
  margin-bottom: 10px;
  font-size: 12px; color: var(--sub);
}
.tms-show-all-btn {
  background: none; border: none;
  color: var(--accent, #F7931A);
  font-size: 12px; font-weight: 700;
  cursor: pointer;
  padding: 0;
}

.tms-list {
  flex: 1;
  overflow-y: auto;
  margin: 0 -14px 10px;
  padding: 0 14px;
}
.tms-row {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
  transition: opacity 0.15s;
}
.tms-row.is-hidden { opacity: 0.4; }
.tms-row:last-child { border-bottom: none; }

.tms-icon {
  width: 36px; height: 36px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; font-weight: 800; color: #fff;
  text-shadow: 0 1px 1px rgba(0,0,0,0.25);
  flex-shrink: 0;
}

.tms-mid { flex: 1; min-width: 0; }
.tms-name-row { display: flex; align-items: center; gap: 6px; }
.tms-sym { font-size: 14px; font-weight: 700; color: var(--text); }
.tms-kind {
  font-size: 10px; padding: 1px 5px;
  background: var(--fill, rgba(0,0,0,0.05));
  border-radius: 4px;
  color: var(--sub);
}
.tms-bal {
  font-size: 12px; color: var(--sub);
  margin-top: 2px;
  font-family: 'SF Mono', Menlo, monospace;
}
.tms-net { color: var(--sub); }

/* iOS 风格 toggle */
.tms-toggle {
  position: relative;
  display: inline-block;
  width: 44px; height: 24px;
  flex-shrink: 0;
  cursor: pointer;
}
.tms-toggle input {
  position: absolute;
  opacity: 0;
  width: 0; height: 0;
}
.tms-track {
  display: block;
  width: 100%; height: 100%;
  background: var(--line, #ccc);
  border-radius: 999px;
  transition: background 0.2s;
  position: relative;
}
.tms-thumb {
  position: absolute;
  top: 2px; left: 2px;
  width: 20px; height: 20px;
  background: #fff;
  border-radius: 50%;
  transition: transform 0.2s;
  box-shadow: 0 1px 3px rgba(0,0,0,0.2);
}
.tms-toggle input:checked + .tms-track { background: var(--green, #16a34a); }
.tms-toggle input:checked + .tms-track .tms-thumb { transform: translateX(20px); }

.tms-empty {
  text-align: center;
  padding: 30px 0;
  color: var(--sub);
  font-size: 13px;
}

.tms-add-btn {
  width: 100%;
  padding: 12px;
  background: var(--fill, rgba(0,0,0,0.04));
  border: 1px dashed var(--line);
  border-radius: 10px;
  font-size: 13px; font-weight: 700;
  color: var(--accent, #F7931A);
  cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: 6px;
}
.tms-add-btn:hover {
  background: var(--fill, rgba(0,0,0,0.08));
}
.tms-add-plus { font-size: 16px; font-weight: 800; }
</style>
