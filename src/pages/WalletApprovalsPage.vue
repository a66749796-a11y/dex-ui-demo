<template>
  <div class="wa-page">
    <header class="wa-top">
      <button class="wa-icon" type="button" :aria-label="t('nav.back')" @click="goBack">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
      <h1 class="wa-title">{{ t('approvals.title') || 'Token 授权管理' }}</h1>
      <button class="wa-icon" type="button" :aria-label="t('common.refresh')" @click="scanAll" :disabled="busy">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" :class="{ 'wa-spin': busy }">
          <polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
        </svg>
      </button>
    </header>

    <main class="wa-content">
      <!-- 链选择 chip 行 -->
      <div class="wa-chains">
        <button
          v-for="c in evmChains"
          :key="c.id"
          class="wa-chain-chip"
          :class="{ active: activeChain === c.id }"
          type="button"
          @click="activeChain = c.id"
        >
          <img v-if="c.logoUrl" :src="c.logoUrl" :alt="c.symbol" class="wa-chain-logo" @error="(e: any) => { e.target.style.display = 'none' }" />
          <span>{{ c.shortName }}</span>
        </button>
      </div>

      <!-- 风险提示 -->
      <div class="wa-tip">
        {{ t('approvals.tip') || '⚠ 检查所有授权: 限额过大或对未知合约的授权应及时 revoke 防资产被盗.' }}
      </div>

      <!-- 加载 -->
      <div v-if="busy" class="wa-loading">
        <div class="wa-spinner"></div>
        <span>{{ t('approvals.scanning') || '扫描中…' }}</span>
      </div>

      <!-- 空状态 -->
      <div v-else-if="!filteredApprovals.length && hasScanned" class="wa-empty">
        <div class="wa-empty-emoji">✅</div>
        <div class="wa-empty-text">{{ t('approvals.empty') || '该链无非零授权 — 钱包安全' }}</div>
      </div>

      <div v-else-if="!hasScanned" class="wa-empty">
        <div class="wa-empty-emoji">🔍</div>
        <div class="wa-empty-text">{{ t('approvals.click_scan') || '点上方刷新按钮开始扫描' }}</div>
      </div>

      <!-- 授权列表 -->
      <ul v-else class="wa-list">
        <li v-for="a in filteredApprovals" :key="a.chainId + '-' + a.token + '-' + a.spender" class="wa-row">
          <div class="wa-row-main">
            <div class="wa-token-name">
              {{ a.tokenSymbol || shortAddr(a.token) }}
              <span v-if="a.isUnlimited" class="wa-unlimited-badge">{{ t('approvals.unlimited') || '无限授权' }}</span>
            </div>
            <div class="wa-row-sub">
              {{ t('approvals.spender') || 'Spender' }}: <code>{{ shortAddr(a.spender) }}</code>
            </div>
            <div class="wa-row-sub">
              {{ t('approvals.allowance') || 'Allowance' }}: {{ formatAllowance(a) }}
            </div>
          </div>
          <button class="wa-revoke-btn" type="button" :disabled="revokingKey === keyOf(a)" @click="onRevoke(a)">
            {{ revokingKey === keyOf(a) ? '...' : (t('approvals.revoke') || '撤销') }}
          </button>
        </li>
      </ul>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation'
import { useT } from '@/i18n'
import { useChainStore } from '@/stores/useChainStore'
import { useEvmStore } from '@/stores/useEvmStore'
import { toast } from '@/stores/useToastStore'
import { haptic } from '@/utils/haptic'
import { scanApprovals, getTokenMeta, buildRevokeApprovalTx, type ApprovalEntry } from '@/services/approvalScanner'

const { t } = useT()
const router = useRouter()
const route = useRoute()
const chainStore = useChainStore()
const evmStore = useEvmStore()

// EVM 链 (排除 Bitcoin / SOL / 其他非 EVM)
const evmChains = computed(() =>
  chainStore.allChains.filter(c => c.kind === 'evm')
)

const activeChain = ref<string>(evmChains.value[0]?.id || 'ethereum')
const approvals = ref<ApprovalEntry[]>([])
const busy = ref(false)
const hasScanned = ref(false)
const revokingKey = ref<string | null>(null)

const filteredApprovals = computed(() => approvals.value.filter(a => a.chainId === activeChain.value))

function keyOf(a: ApprovalEntry): string { return `${a.chainId}-${a.token}-${a.spender}` }

function shortAddr(a: string): string {
  if (!a) return ''
  return a.slice(0, 6) + '...' + a.slice(-4)
}

function formatAllowance(a: ApprovalEntry): string {
  if (a.isUnlimited) return t('approvals.unlimited') || '无限'
  const decimals = a.decimals ?? 18
  try {
    const bn = BigInt(a.allowance)
    const divisor = 10n ** BigInt(decimals)
    const whole = bn / divisor
    const frac = bn % divisor
    if (frac === 0n) return whole.toString() + ' ' + (a.tokenSymbol || '')
    const fracStr = frac.toString().padStart(decimals, '0').slice(0, 4).replace(/0+$/, '')
    return whole.toString() + (fracStr ? '.' + fracStr : '') + ' ' + (a.tokenSymbol || '')
  } catch {
    return a.allowance + ' (raw)'
  }
}

async function scanAll() {
  if (!evmStore.address) {
    toast.error(t('approvals.no_evm_addr') || '未派生 EVM 地址')
    return
  }
  busy.value = true
  haptic.tap()
  try {
    // 仅扫当前选中的链 (避免一次扫多链拉太多 logs)
    // fromBlock 取 latest - 100k 块作 demo (用户可改)
    const latestBlock = 0  // 'earliest' fallback, 实际 RPC 会 reject
    const list = await scanApprovals(activeChain.value, evmStore.address, latestBlock || 'earliest')
    // 拉 token metadata
    for (const item of list) {
      try {
        const meta = await getTokenMeta(item.chainId, item.token)
        item.tokenSymbol = meta.symbol
        item.tokenName = meta.name
        item.decimals = meta.decimals
      } catch { /* ignore */ }
    }
    // 合并到 approvals (替换该 chainId 的)
    approvals.value = [
      ...approvals.value.filter(a => a.chainId !== activeChain.value),
      ...list,
    ]
    hasScanned.value = true
    if (list.length === 0) {
      toast.success(t('approvals.scan_done_empty') || '扫描完成 — 无授权')
    } else {
      toast.success(t('approvals.scan_done_count', { n: list.length }) || `发现 ${list.length} 条授权`)
    }
  } catch (e: any) {
    toast.error(e?.message || 'scan failed')
  } finally {
    busy.value = false
  }
}

async function onRevoke(a: ApprovalEntry) {
  if (!evmStore.address) return
  const ok = window.confirm(
    t('approvals.confirm_revoke', { spender: shortAddr(a.spender), token: a.tokenSymbol || shortAddr(a.token) })
    || `撤销 ${a.tokenSymbol || shortAddr(a.token)} 给 ${shortAddr(a.spender)} 的授权? 需支付 gas.`
  )
  if (!ok) return
  revokingKey.value = keyOf(a)
  try {
    const tx = buildRevokeApprovalTx(a.token, a.spender)
    // 实际签名 + 广播留给 evmService (此页面只构造 tx data + 跳转 send 页)
    // P0: 简化 — toast 告知用户需手动 send. P1 加完整流程.
    toast.info(
      t('approvals.tx_built', { to: shortAddr(tx.to) })
      || `已构造 revoke tx, 待签名: to=${shortAddr(tx.to)} data=approve(${shortAddr(a.spender)}, 0). 请在 send page 签名 + 广播.`
    )
    // 把 tx 信息写到 sessionStorage 让 send 页面可读
    try {
      sessionStorage.setItem('revoke-tx-pending', JSON.stringify({ chainId: a.chainId, ...tx }))
    } catch { /* ignore */ }
    // 5 秒后 rescan 看是否成功
    setTimeout(() => { void scanAll() }, 5000)
  } catch (e: any) {
    toast.error(e?.message || 'revoke failed')
  } finally {
    revokingKey.value = null
  }
}

function goBack() {
  haptic.tap()
  safeBack(router, route.name as string)
}

onMounted(() => {
  // 初始不自动扫 (避免大量 RPC 调用) — 用户主动触发
})
</script>

<style scoped>
.wa-page { background: var(--bg); color: var(--text); min-height: 100vh; padding-bottom: 32px; }
.wa-top {
  display: flex; align-items: center; justify-content: space-between;
  padding: 8px 12px; height: 56px;
  border-bottom: 1px solid var(--line);
  position: sticky; top: 0; z-index: 10; background: var(--bg);
}
.wa-icon {
  width: 36px; height: 36px;
  display: flex; align-items: center; justify-content: center;
  background: transparent; border: 0; color: var(--text); cursor: pointer; border-radius: 50%;
}
.wa-icon:hover { background: var(--fill); }
.wa-icon:disabled { opacity: 0.5; }
.wa-spin { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.wa-title { font-size: 16px; font-weight: 700; margin: 0; }
.wa-content { padding: 14px; }

.wa-chains { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 12px; }
.wa-chain-chip {
  display: flex; align-items: center; gap: 6px;
  padding: 6px 12px; border-radius: 16px;
  border: 1px solid var(--line); background: var(--card); color: var(--text);
  font-size: 13px; font-weight: 500; cursor: pointer; white-space: nowrap;
}
.wa-chain-chip.active { background: var(--accent, #5b8def); color: #fff; border-color: var(--accent, #5b8def); }
.wa-chain-logo { width: 16px; height: 16px; border-radius: 50%; }

.wa-tip {
  font-size: 12px; color: var(--sub); padding: 8px 12px;
  background: rgba(247, 147, 26, 0.08);
  border-radius: 8px; margin-bottom: 14px;
}

.wa-loading {
  display: flex; align-items: center; justify-content: center; gap: 10px;
  padding: 60px 0; color: var(--sub);
}
.wa-spinner {
  width: 20px; height: 20px; border-radius: 50%;
  border: 2px solid var(--line); border-top-color: var(--accent, #5b8def);
  animation: spin 0.8s linear infinite;
}

.wa-empty {
  text-align: center; padding: 60px 20px;
}
.wa-empty-emoji { font-size: 48px; margin-bottom: 12px; }
.wa-empty-text { color: var(--sub); font-size: 14px; }

.wa-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
.wa-row {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 14px;
  background: var(--card); border: 1px solid var(--line); border-radius: 12px;
}
.wa-row-main { flex: 1; min-width: 0; }
.wa-token-name { font-size: 14px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
.wa-unlimited-badge {
  font-size: 10px; padding: 1px 6px; border-radius: 4px;
  background: rgba(244, 91, 115, 0.12); color: #dc2626; font-weight: 600;
}
.wa-row-sub { font-size: 11px; color: var(--sub); margin-top: 2px; font-family: ui-monospace, monospace; }
.wa-row-sub code { font-family: inherit; color: var(--text); }
.wa-revoke-btn {
  padding: 8px 14px; border-radius: 8px;
  background: rgba(244, 91, 115, 0.12); color: #dc2626;
  border: 1px solid rgba(244, 91, 115, 0.3);
  font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap;
}
.wa-revoke-btn:hover:not(:disabled) { background: rgba(244, 91, 115, 0.2); }
.wa-revoke-btn:disabled { opacity: 0.6; cursor: not-allowed; }
</style>
