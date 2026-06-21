/**
 * useBumpFee — 统一的 RBF / EVM speedUp 加速逻辑.
 *
 *  (F2): 此前 PendingTxBanner 内含完整的加速逻辑, 但 WalletHistoryPage
 *   的 "加速" 按钮只是 toast 提示 + router.push('/wallet/btc') 让用户去主页再点
 *   一次. 用户体验断裂. 抽 composable 让两处共用单一实现.
 *
 * 用法:
 *   const { bumpSheetOpen, bumpTarget, mempoolFeeRate, onBumpClick, onBumpConfirm, onBumpCancel } = useBumpFee()
 *
 *   // template:
 *   <button @click="onBumpClick(tx)">加速</button>
 *   <RbfBumpSheet :open="bumpSheetOpen" :tx="bumpTarget" :mempool-fee-rate="mempoolFeeRate"
 *                 @confirm="onBumpConfirm" @cancel="onBumpCancel" />
 */

import { ref, computed } from 'vue'
import { usePendingTxs, type PendingTx } from './usePendingTxs'
import { useFeeRates } from './useFeeRates'
import { toast } from '../stores/useToastStore'
import { useWalletStore } from '../stores/useWalletStore'
import * as walletService from '../wallet/local/walletService'

const EVM_CHAINS = ['ethereum', 'bsc', 'polygon', 'arbitrum', 'optimism', 'base', 'avalanche']

export function useBumpFee() {
  const { markReplaced, pendingTxs } = usePendingTxs()
  const walletStore = useWalletStore()
  // : 原硬编码 'livenet', testnet 钱包加速会推荐 mainnet 高费率.
  // 现按当前钱包网络拉对应 mempool fast rate (fetchFeeRates 已有 network fallback).
  const { rates: feeRates } = useFeeRates({ network: walletStore.network })

  const bumpSheetOpen = ref(false)
  const bumpTarget = ref<PendingTx | null>(null)

  /** 推荐起点: mempool fast 档 (>= 原 fee) */
  const mempoolFeeRate = computed<number>(() => feeRates.value?.fast ?? 0)

  function isEvm(tx: PendingTx): boolean {
    const cid = tx.chainId || 'bitcoin'
    return EVM_CHAINS.includes(cid)
  }

  function canBump(tx: PendingTx): boolean {
    const cid = tx.chainId || 'bitcoin'
    if (cid === 'bitcoin') return Boolean(tx.feeRate && tx.feeRate > 0)
    if (EVM_CHAINS.includes(cid)) return true
    return false
  }

  /**
   * 用户点击 "加速" 按钮:
   *   - 接受 PendingTx 或 txid (history page 只有 txid 时, 我们去 pending list 查)
   *   - 找不到 → toast 提示"已不在 mempool"
   */
  function onBumpClick(target: PendingTx | string) {
    let tx: PendingTx | null = null
    if (typeof target === 'string') {
      tx = pendingTxs.value.find(t => t.txid === target) ?? null
      if (!tx) {
        toast.info('交易已不在 mempool, 无需加速')
        return
      }
    } else {
      tx = target
    }
    if (!canBump(tx)) {
      toast.warn('该交易不支持加速 (链不支持 / 缺 fee 信息)')
      return
    }
    bumpTarget.value = tx
    bumpSheetOpen.value = true
  }

  async function onBumpConfirm(newFeeRate: number) {
    if (!bumpTarget.value) return
    const oldTx = bumpTarget.value
    bumpSheetOpen.value = false

    try {
      if (isEvm(oldTx)) {
        const evmSvc = await import('../wallet/evm/evmService')
        const result = await evmSvc.speedUpTx(oldTx.chainId!, oldTx.txid, 1.5)
        markReplaced(oldTx.txid, {
          txid: result.txHash,
          chainId: oldTx.chainId,
          type: oldTx.type,
          ticker: oldTx.ticker,
          amount: oldTx.amount,
          toAddress: oldTx.toAddress,
        })
        toast.success(`已加速 EVM tx! 新 tx ${result.txHash.slice(0, 10)}…`)
        return
      }
      // BTC 优先 RBF, 失败自动 fallback CPFP
      try {
        const result = await walletService.bumpFee({
          txid: oldTx.txid,
          newFeeRate,
        })
        markReplaced(oldTx.txid, {
          txid: result.newTxid,
          type: oldTx.type,
          ticker: oldTx.ticker,
          amount: oldTx.amount,
          totalSats: oldTx.totalSats,
          feeRate: newFeeRate,
          rbfEnabled: true,
          toAddress: oldTx.toAddress,
        })
        toast.success(`已加速 (RBF)! 新 tx ${result.newTxid.slice(0, 8)}…`)
      } catch (rbfErr: any) {
        const rbfMsg = String(rbfErr?.message ?? rbfErr)
        //  (D2): 只在 RBF 本质不可行时 fallback CPFP.
        // "Change 余额不够" 属于可重试场景 (降费率即可), 不 fallback.
        const shouldFallbackCpfp =
          rbfMsg.includes('未启用 RBF') ||
          rbfMsg.includes('sequence') ||
          rbfMsg.includes('找不到属于钱包的 change output')
        if (!shouldFallbackCpfp) throw rbfErr

        toast.info('RBF 不可用, 尝试 CPFP 加速中…')
        const cpfp = await walletService.cpfpBump({
          txid: oldTx.txid,
          newFeeRate,
        })
        // CPFP 不替换 parent, 只新增一笔 child. Parent 本身仍在 mempool,
        // 不应从 pending list 删掉 parent (它会在 child 入块时一起确认).
        // 但在 UI 里把 parent 标记为 "CPFP 已发起" 让用户看到进度.
        markReplaced(oldTx.txid, {
          txid: oldTx.txid,  // parent 保留
          type: oldTx.type,
          ticker: oldTx.ticker,
          amount: oldTx.amount,
          totalSats: oldTx.totalSats,
          feeRate: Math.round(cpfp.combinedRate),
          rbfEnabled: oldTx.rbfEnabled,
          toAddress: oldTx.toAddress,
        })
        toast.success(
          `已 CPFP 加速! child tx ${cpfp.childTxid.slice(0, 8)}… ` +
          `(组合费率 ${cpfp.combinedRate} sat/vB)`,
        )
      }
    } catch (e: any) {
      // 最外层: RBF 失败且 CPFP 也失败的情况 (或其他意外)
      const msg = String(e?.message ?? e)
      if (msg.includes('已确认')) {
        toast.info('交易已确认, 无需加速')
        markReplaced(oldTx.txid, { txid: oldTx.txid, type: oldTx.type })
      } else if (msg.includes('Change') && msg.includes('不够')) {
        toast.error(`Change 余额不足支付额外费用. 请降低新费率`)
      } else if (msg.includes('owned output') && msg.includes('不够')) {
        // CPFP 专属: owned vout 不够 budget
        toast.error(`CPFP 失败: ${msg}`)
      } else if (msg.includes('无属于本钱包') || msg.includes('vout') && msg.includes('花费')) {
        toast.error(`无法加速: ${msg}`)
      } else {
        toast.error(`加速失败: ${msg}`)
      }
    } finally {
      bumpTarget.value = null
    }
  }

  function onBumpCancel() {
    bumpSheetOpen.value = false
    bumpTarget.value = null
  }

  return {
    bumpSheetOpen,
    bumpTarget,
    mempoolFeeRate,
    canBump,
    onBumpClick,
    onBumpConfirm,
    onBumpCancel,
  }
}
