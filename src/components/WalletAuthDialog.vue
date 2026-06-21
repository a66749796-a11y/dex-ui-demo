<!--
  WalletAuthDialog.vue — 动钱操作「需用户显式授权」确认弹窗 (去中心化通道 Phase 1 收尾)

  作用:
    这是 walletAuthGuard 护栏的「真实人脸」。任何会动用户资金的去中心化通道操作
    (开通道 / 注资 / 取回 / 充值 / 提取 / 关通道 / 发资产 ...) 在真正调 wasm 之前,
    都会先弹这个框,把「要干什么 · 多少钱 · 到哪 · 手续费」清清楚楚摆给用户看。
      - 用户点「确认授权」→ 放行 (resolve true),操作才继续。
      - 用户点「取消」/ 点遮罩关闭 → 拒绝 (resolve false),操作中断,钱一分不动。

  fail-closed (安全红线):
    - 本组件**没有任何自动点确认的代码**。唯一调 store.approve() 的地方是用户点确认按钮。
    - 遮罩点击、取消按钮、组件卸载 (onBeforeUnmount) 全部走 store.deny()。
    - 因此「不点确认 = 拒绝」是默认结果,绝不会出现「自动放行」。

  Phase 1 收尾: 本阶段 UI 不调任何动钱方法,所以这个框此刻不会被弹出 —— 它是把安全门
    提前装好,真机验证时用户能看到护栏已就位,为 Phase 3 真动钱铺路。

  样式: 居中弹层样式。
  隐私: 只展示 store.pending 里的公开字段 (操作类型/金额/地址/费率),不含私钥/助记词/密码。
-->
<template>
  <transition name="wad-fade">
    <div v-if="store.visible && req" class="wad-mask" @click.self="onCancel">
      <div class="wad-dialog" role="alertdialog" aria-modal="true" :aria-label="title">
        <!-- header -->
        <div class="wad-header">
          <div class="wad-title">
            <span class="wad-icon">🔐</span>
            <span>{{ title }}</span>
          </div>
          <button class="wad-close" type="button" aria-label="取消" @click="onCancel">✕</button>
        </div>

        <!-- body -->
        <div class="wad-body">
          <p class="wad-lead">
            这笔操作会动用你的资金，需要你<strong>亲自确认</strong>后才会执行。请核对下面的信息：
          </p>

          <!-- 操作摘要卡 -->
          <div class="wad-summary">
            <div class="wad-row">
              <span class="wad-k">操作</span>
              <strong class="wad-v">{{ actionLabel }}</strong>
            </div>
            <div v-if="req.summary" class="wad-row">
              <span class="wad-k">说明</span>
              <strong class="wad-v">{{ req.summary }}</strong>
            </div>
            <div v-if="amountText" class="wad-row">
              <span class="wad-k">金额</span>
              <strong class="wad-v wad-amount">{{ amountText }}</strong>
            </div>
            <div v-if="req.target" class="wad-row">
              <span class="wad-k">目标</span>
              <strong class="wad-v wad-mono">{{ shortTarget }}</strong>
            </div>
            <div v-if="req.feeRate !== undefined && req.feeRate !== ''" class="wad-row">
              <span class="wad-k">手续费率</span>
              <strong class="wad-v">{{ req.feeRate }} sat/vB</strong>
            </div>
          </div>

          <!-- 安全提示 -->
          <div class="wad-warn">
            <span class="wad-warn-icon">⚠️</span>
            <span>只有你点「确认授权」才会动钱。如果你没主动发起这笔操作，请点「取消」。</span>
          </div>
        </div>

        <!-- footer -->
        <div class="wad-footer">
          <button class="wad-btn-cancel" type="button" @click="onCancel">取消</button>
          <button class="wad-btn-primary" type="button" @click="onApprove">确认授权</button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue'
import { useWalletAuthDialogStore } from '@/stores/useWalletAuthDialogStore'
import type { MoneyMoveAction } from '@/utils/walletAuthGuard'

const store = useWalletAuthDialogStore()
const req = computed(() => store.pending)

/** 动钱操作类型 → 中文人话标签 (讲清「这是在干嘛」)。 */
const ACTION_LABELS: Record<MoneyMoveAction, string> = {
  openChannel: '开通你的专属通道',
  closeChannel: '关闭通道',
  splicingIn: '把钱注入通道',
  splicingOut: '从通道取回钱',
  deposit: '充值到通道',
  withdraw: '从通道提取',
  lockToChannel: '锁定资产到通道',
  unlockFromChannel: '从通道解锁资产',
  sendAssets: '发送资产（主网）',
  sendAssets_Demo: '发送资产（演示网）',
}

const actionLabel = computed(() => {
  const a = req.value?.action
  return a ? ACTION_LABELS[a] ?? a : ''
})

const title = computed(() => '需要你的授权')

/** 金额展示: 有 assetName 拼在后面,纯数字也直接显示。 */
const amountText = computed(() => {
  const r = req.value
  if (!r?.amount) return ''
  return r.assetName ? `${r.amount} ${r.assetName}` : r.amount
})

/** 目标地址 / 通道点截断展示 (太长就头尾省略,避免撑破弹窗)。 */
const shortTarget = computed(() => {
  const t = req.value?.target ?? ''
  if (!t || t.length <= 22) return t
  return `${t.slice(0, 12)}…${t.slice(-8)}`
})

/** 用户点确认: 唯一放行路径。 */
function onApprove(): void {
  store.approve()
}

/** 用户取消 / 点遮罩: 拒绝。 */
function onCancel(): void {
  store.deny()
}

// 组件被卸载时若还有挂起请求 (例如路由跳走), 一律按拒绝兜底, 不留悬空 Promise。
onBeforeUnmount(() => {
  if (store.visible) store.deny()
})
</script>

<style scoped>
/* 居中弹层 — 复用 签名弹层 的 bl-sigdlg-* 视觉规范 (橙色调, 不新增颜色)。 */
.wad-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9600; /* 高于一般 sheet/sub-sheet, 授权框必须压在最上层 */
  padding: 16px;
  backdrop-filter: blur(4px);
}
.wad-dialog {
  width: 100%;
  max-width: 380px;
  background: var(--card, #1c1c21);
  border-radius: 14px;
  border: 1px solid rgba(247, 147, 26, 0.35);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
}
.wad-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 14px;
  border-bottom: 1px solid var(--line, #2a2a31);
}
.wad-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 700;
  color: var(--text, #f5f5f5);
}
.wad-icon {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(247, 147, 26, 0.15);
  color: #f7931a;
  border-radius: 50%;
  font-size: 13px;
}
.wad-close {
  background: none;
  border: none;
  font-size: 16px;
  color: var(--sub, rgba(255, 255, 255, 0.55));
  cursor: pointer;
  width: 28px;
  height: 28px;
}
.wad-body {
  padding: 14px;
}
.wad-lead {
  margin: 0 0 12px;
  font-size: 12px;
  color: var(--sub, rgba(255, 255, 255, 0.7));
  line-height: 1.6;
}
.wad-lead strong {
  color: #f7931a;
}
.wad-summary {
  background: var(--bg, #0d0d0f);
  border: 1px solid var(--line, #2a2a31);
  border-radius: 8px;
  padding: 8px 12px;
  margin-bottom: 12px;
}
.wad-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  font-size: 12px;
  padding: 4px 0;
}
.wad-k {
  color: var(--sub, rgba(255, 255, 255, 0.55));
  flex-shrink: 0;
}
.wad-v {
  color: var(--text, #f5f5f5);
  font-weight: 600;
  text-align: right;
  word-break: break-word;
}
.wad-amount {
  color: #f7931a;
  font-size: 13px;
}
.wad-mono {
  font-family: ui-monospace, 'SF Mono', SFMono-Regular, Menlo, monospace;
  font-size: 11px;
}
.wad-warn {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 11px;
  line-height: 1.5;
  color: #f7931a;
  background: rgba(247, 147, 26, 0.08);
  border-left: 3px solid #f7931a;
  border-radius: 4px;
  padding: 8px 10px;
}
.wad-warn-icon {
  flex-shrink: 0;
}
.wad-footer {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 10px 14px;
  border-top: 1px solid var(--line, #2a2a31);
}
.wad-btn-cancel,
.wad-btn-primary {
  padding: 11px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  border: none;
}
.wad-btn-cancel {
  background: var(--bg, #0d0d0f);
  color: var(--text, #f5f5f5);
  border: 1px solid var(--line, #2a2a31);
}
.wad-btn-primary {
  background: #f7931a;
  color: #000;
}
.wad-btn-primary:active {
  filter: brightness(0.92);
}

/* light 主题适配 (跟随系统; 项目其它弹窗也用 prefers-color-scheme) */
@media (prefers-color-scheme: light) {
  .wad-dialog {
    background: #ffffff;
    border-color: rgba(247, 147, 26, 0.4);
  }
  .wad-title { color: #1e2329; }
  .wad-summary {
    background: #f7f8fa;
    border-color: #eaecef;
  }
  .wad-v { color: #1e2329; }
  .wad-btn-cancel {
    background: #f2f3f5;
    color: #1e2329;
    border-color: #eaecef;
  }
}

.wad-fade-enter-active,
.wad-fade-leave-active {
  transition: opacity 0.18s;
}
.wad-fade-enter-active .wad-dialog,
.wad-fade-leave-active .wad-dialog {
  transition: transform 0.18s;
}
.wad-fade-enter-from,
.wad-fade-leave-to {
  opacity: 0;
}
.wad-fade-enter-from .wad-dialog,
.wad-fade-leave-to .wad-dialog {
  transform: scale(0.94);
}
</style>
