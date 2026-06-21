<template>
  <!-- 授权请求 -->
  <DappPermissionSheet
    :open="active?.type === 'request-permissions'"
    :origin="active?.origin ?? ''"
    :capabilities="(active as PermissionRequest | null)?.capabilities ?? []"
    @confirm="onPermissionConfirm"
    @cancel="onCancel"
  />

  <!-- PSBT 签名请求 (含 diff view) -->
  <PsbtSignSheet
    :open="active?.type === 'sign-psbt'"
    title="签名 PSBT"
    :origin="active?.origin"
    :diff="psbtDiff"
    :loading="psbtLoading"
    :error="psbtError"
    @confirm="onPsbtConfirm"
    @cancel="onCancel"
  />

  <!-- 消息 / EIP-712 签名请求 -->
  <SignMessageSheet
    :open="active?.type === 'sign-message'"
    :origin="active?.origin"
    :message="(active as SignMessageRequest | null)?.message ?? ''"
    :sign-type="(active as SignMessageRequest | null)?.signType"
    :typed-data="(active as SignMessageRequest | null)?.typedData"
    :loading="signMsgLoading"
    @confirm="onSignMessageConfirm"
    @cancel="onCancel"
  />

  <!-- EVM 交易请求 (D1: dapp eth_sendTransaction + WalletConnect) -->
  <SendEvmTxSheet
    :open="active?.type === 'send-evm-tx'"
    :origin="active?.origin"
    :chain-id="(active as SendEvmTxRequest | null)?.chainId"
    :to="(active as SendEvmTxRequest | null)?.to"
    :value="(active as SendEvmTxRequest | null)?.value"
    :data="(active as SendEvmTxRequest | null)?.data"
    :gas="(active as SendEvmTxRequest | null)?.gas"
    :gas-price="(active as SendEvmTxRequest | null)?.gasPrice"
    :loading="evmTxLoading"
    @confirm="onSendEvmTxConfirm"
    @cancel="onCancel"
  />

  <!-- send-bitcoin (修复 Bug 17: 原来只 TODO, dapp 调用永远挂起) -->
  <ConfirmSheet
    :visible="active?.type === 'send-bitcoin'"
    title="确认转账 BTC"
    confirmText="确认转账"
    :summary-items="sendBitcoinSummary"
    :on-execute="executeSendBitcoin"
    @update:visible="onConfirmSheetVisibleChange"
    @close="onCancel"
  />

  <!-- send-inscription -->
  <ConfirmSheet
    :visible="active?.type === 'send-inscription'"
    title="确认转账铭文"
    confirmText="确认转账"
    :summary-items="sendInscriptionSummary"
    :on-execute="executeSendInscription"
    @update:visible="onConfirmSheetVisibleChange"
    @close="onCancel"
  />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useDappRequestStore } from '../stores/useDappRequestStore'
import type {
  PermissionRequest,
  SignPsbtRequest,
  SignMessageRequest,
  SendEvmTxRequest,
  SendBitcoinRequest,
  SendInscriptionRequest,
} from '../stores/useDappRequestStore'
import DappPermissionSheet from './DappPermissionSheet.vue'
import PsbtSignSheet from './PsbtSignSheet.vue'
import SignMessageSheet from './SignMessageSheet.vue'
import SendEvmTxSheet from './SendEvmTxSheet.vue'
import ConfirmSheet, { type SummaryItem } from './ConfirmSheet.vue'
// psbtAnalyzer 改 dynamic import, 仅在 sign-psbt 路径才按需加载.
// [SAFETY-SCRUBBED] demo 版本: 所有签名/广播/构造都委托给已中性化的 walletService / evmService /
//   psbtAnalyzer (返回 DEMO 假数据, 不连真网络/真节点). 本组件只负责把请求转给这些服务并回填 store.
import type { PsbtDiff } from '../wallet/local/psbtAnalyzer'
import * as walletService from '../wallet/local/walletService'
import * as evmService from '../wallet/evm/evmService'

const reqStore = useDappRequestStore()
const active = computed(() => reqStore.active)

// PSBT diff 解析状态
const psbtDiff = ref<PsbtDiff | null>(null)
const psbtLoading = ref(false)
const psbtError = ref<string | undefined>(undefined)

// 当 active 切到 sign-psbt 时, 触发 diff 解析
watch(active, async (req) => {
  if (req?.type !== 'sign-psbt') {
    psbtDiff.value = null
    psbtLoading.value = false
    psbtError.value = undefined
    return
  }
  psbtLoading.value = true
  psbtError.value = undefined
  psbtDiff.value = null
  try {
    const meta = await walletService.getStoredMeta()
    if (!meta) {
      psbtError.value = '钱包未解锁'
      return
    }
    // 动态 import: PSBT 解析器仅在签名路径才加载, 首屏不阻塞 (demo 版返回假 diff).
    const { analyzePsbt } = await import('../wallet/local/psbtAnalyzer')
    const diff = await analyzePsbt((req as SignPsbtRequest).psbtBase64, {
      userAddresses: [meta.address],
      network: meta.network as any,
    })
    psbtDiff.value = diff
    // 填回 store, 让其它消费方也能拿到
    reqStore.updateActive({ diff } as Partial<SignPsbtRequest> as any)
  } catch (e) {
    console.error('PSBT 解析失败', e)
    psbtError.value = `PSBT 解析失败: ${(e as Error).message}`
  } finally {
    psbtLoading.value = false
  }
}, { immediate: true })

function onPermissionConfirm(granted: string[]) {
  reqStore.approve(granted)
}

async function onPsbtConfirm() {
  if (active.value?.type !== 'sign-psbt') return
  const req = active.value as SignPsbtRequest
  try {
    const inputIndices = req.options?.toSignInputs?.map(i => i.index)
    let signed: string
    if (req.options?.autoFinalized === false || inputIndices) {
      // 部分签名 (买卖单流程)
      signed = await walletService.signPsbtPartial(req.psbtBase64, inputIndices)
    } else {
      signed = await walletService.signPsbtBase64(req.psbtBase64, true)
    }
    reqStore.approve(signed)
  } catch (e) {
    // 修复 (Bug 43): 执行失败 ≠ 用户拒绝. 用 -32603 (internal error) 防 dapp 误判.
    reqStore.reject(`签名失败: ${(e as Error).message}`, -32603)
  }
}

// sign-message (含 EIP-712) 签名状态
const signMsgLoading = ref(false)

async function onSignMessageConfirm() {
  if (active.value?.type !== 'sign-message') return
  const req = active.value as SignMessageRequest
  signMsgLoading.value = true
  try {
    let sig: string
    if (req.typedData) {
      // EIP-712 签名委托给已中性化的 evmService (demo 版返回 DEMO 假签名, 不做真实密码学).
      const evmSvc = await import('../wallet/evm/evmService')
      sig = await evmSvc.signTypedDataV4(req.typedData as any)
    } else if (req.chainKind === 'evm') {
      // EIP-191 personal_sign / eth_sign — 走 EVM worker (修复 Bug 16).
      // 原代码一律走 BTC worker, EVM dapp 得到 BTC 私钥签名 → 验证必败.
      const evmSvc = await import('../wallet/evm/evmService')
      sig = await evmSvc.signMessage(req.message)
    } else {
      // 普通 BIP-322 / Bitcoin-ECDSA 走 BTC worker
      sig = await walletService.signMessage(req.message, req.signType ?? 'bip322-simple')
    }
    reqStore.approve(sig)
  } catch (e) {
    // 修复 (Bug 43): 执行失败 ≠ 用户拒绝.
    reqStore.reject(`签名失败: ${(e as Error).message}`, -32603)
  } finally {
    signMsgLoading.value = false
  }
}

// send-evm-tx (D1 — DApp eth_sendTransaction / WalletConnect)
const evmTxLoading = ref(false)

async function onSendEvmTxConfirm() {
  if (active.value?.type !== 'send-evm-tx') return
  const req = active.value as SendEvmTxRequest
  evmTxLoading.value = true
  try {
    const result = await evmService.sendContractCall({
      chainId: req.chainId,
      to: req.to,
      value: req.value ?? '0x0',
      data: req.data ?? '0x',
      gas: req.gas,
      gasPrice: req.gasPrice,
    })
    reqStore.approve(result.txHash)
  } catch (e) {
    // 修复 (Bug 43): 执行失败 ≠ 用户拒绝.
    reqStore.reject(`交易发送失败: ${(e as Error).message}`, -32603)
  } finally {
    evmTxLoading.value = false
  }
}

function onCancel() {
  reqStore.reject()
}

// ===== send-bitcoin / send-inscription (Bug 17 修复) =====

// 修复 (Bug 304-306): 显示前 sanitize, 防 attacker 注入隐形字符 / 超长字符串.
const HIDDEN_UNICODE_RE = /[\u202A-\u202E\u2066-\u2069\u200B-\u200F\u061C\u00AD\u0000-\u001F\u007F]/g
function safeStr(s: any, maxLen = 200): string {
  if (typeof s !== 'string') return ''
  return s.replace(HIDDEN_UNICODE_RE, '').slice(0, maxLen)
}

function maskAddr(a: string): string {
  const clean = safeStr(a, 100)
  if (!clean || clean.length <= 10) return clean
  return clean.slice(0, 6) + '…' + clean.slice(-4)
}

// 修复 (Bug 304): satoshis 安全格式化, 防 attacker 传 NaN/Infinity/超大数字让 UI 显示错误金额.
//   主要风险: Number(satoshis) / 1e8 对 > 2^53 sats 会精度丢失, 用户看到错误 BTC 数量.
//   主网总供应量 21M BTC = 2.1e15 sats < 2^53 (9e15), 但 attacker 仍可传 > 2^53 让显示骗人.
const SATS_HARD_MAX = 21_000_000 * 100_000_000  // 2.1e15
function formatSatsBtc(sats: any): { btc: string; sats: string; valid: boolean } {
  if (typeof sats !== 'number' || !isFinite(sats) || sats < 0 || sats > SATS_HARD_MAX || !Number.isInteger(sats)) {
    return { btc: '?', sats: '?', valid: false }
  }
  const btc = (sats / 1e8).toFixed(8).replace(/\.?0+$/, '')
  return { btc, sats: sats.toLocaleString(), valid: true }
}

const sendBitcoinSummary = computed<SummaryItem[]>(() => {
  if (active.value?.type !== 'send-bitcoin') return []
  const req = active.value as SendBitcoinRequest
  const fmt = formatSatsBtc(req.satoshis)
  const items: SummaryItem[] = [
    { label: '来源', value: safeStr(req.origin, 100) || '未知 dapp' },
    { label: '收款地址', value: maskAddr(req.toAddress) },
    {
      label: '数量',
      value: fmt.valid ? `${fmt.btc} BTC (${fmt.sats} sats)` : '⚠️ 金额非法, 请勿签名',
    },
  ]
  if (req.feeRate !== undefined) {
    const fr = typeof req.feeRate === 'number' && isFinite(req.feeRate) && req.feeRate > 0 && req.feeRate <= 1000
      ? `${req.feeRate} sat/vB`
      : '⚠️ 费率异常'
    items.push({ label: '费率', value: fr })
  }
  return items
})

const sendInscriptionSummary = computed<SummaryItem[]>(() => {
  if (active.value?.type !== 'send-inscription') return []
  const req = active.value as SendInscriptionRequest
  // 修复 (Bug 305): inscriptionId 校验格式 + 长度 cap, 防钓鱼.
  const idClean = safeStr(req.inscriptionId, 200)
  const idValid = /^[a-fA-F0-9]{64}i\d+$/.test(idClean)
  const idDisplay = idValid
    ? (idClean.length > 24 ? idClean.slice(0, 12) + '…' + idClean.slice(-8) : idClean)
    : '⚠️ 铭文 ID 格式非法'
  const items: SummaryItem[] = [
    { label: '来源', value: safeStr(req.origin, 100) || '未知 dapp' },
    { label: '收款地址', value: maskAddr(req.toAddress) },
    { label: '铭文 ID', value: idDisplay },
  ]
  if (req.feeRate !== undefined) {
    const fr = typeof req.feeRate === 'number' && isFinite(req.feeRate) && req.feeRate > 0 && req.feeRate <= 1000
      ? `${req.feeRate} sat/vB`
      : '⚠️ 费率异常'
    items.push({ label: '费率', value: fr })
  }
  return items
})

// ConfirmSheet 内部 success 后会 emit update:visible=false;
// 我们不应该因此 reject (用户已确认成功). 仅在用户主动 close 时 reject.
let sendExecResult = ''
function onConfirmSheetVisibleChange(v: boolean) {
  // 成功/取消都会触发. 成功路径已经在 executeSend* 里 approve 了.
  // 这里只处理 close (v=false 且未 approve)
  if (!v && sendExecResult) {
    // 已 approve — nothing to do
    sendExecResult = ''
  }
}

async function executeSendBitcoin(): Promise<void> {
  if (active.value?.type !== 'send-bitcoin') throw new Error('invalid state')
  const req = active.value as SendBitcoinRequest
  const txid = await walletService.sendBitcoin(req.toAddress, req.satoshis, req.feeRate)
  sendExecResult = txid
  reqStore.approve(txid)
}

async function executeSendInscription(): Promise<void> {
  if (active.value?.type !== 'send-inscription') throw new Error('invalid state')
  const req = active.value as SendInscriptionRequest
  // 1. 查当前钱包的 inscription UTXOs, 匹配指定 inscriptionId
  const meta = await walletService.getStoredMeta()
  if (!meta) throw new Error('钱包未解锁')
  const utxos = await walletService.fetchInscriptionUtxos(meta.address)
  const match = utxos.find(u => u.inscriptionId === req.inscriptionId)
  if (!match) throw new Error(`铭文 ${req.inscriptionId.slice(0, 12)}… 不在当前钱包`)
  // 2. 调 walletService.sendInscription 构造 + 广播
  const txid = await walletService.sendInscription(
    {
      txid: match.txid,
      vout: match.vout,
      satoshis: match.satoshis,
      scriptPk: match.scriptPk,
      inscriptionId: match.inscriptionId,
    },
    req.toAddress,
    req.feeRate,
  )
  sendExecResult = txid
  reqStore.approve(txid)
}
</script>
