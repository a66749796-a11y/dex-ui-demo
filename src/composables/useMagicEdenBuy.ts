/**
 * useMagicEdenBuy — 在 DEMO 钱包内直接购买 Magic Eden 挂单.
 *
 * 这是 v6+ 提升体验的关键能力:
 *   OKX 钱包: 看 ME 挂单 → 跳 ME 网页 → 注册 / 登录 → 成交
 *   DEMO 钱包: 看 ME 挂单 → 钱包内一键 → 完成 (不跳外站)
 *
 * 流程 (基于 ME 公开免 key API):
 *   1. GET /v2/ord/btc/buy/btc/psbt → 获取卖家半签 PSBT (买家 input 待签)
 *   2. wallet.signPsbtBase64 (Worker 沙箱内, 私钥不出 Worker)
 *   3. POST /v2/ord/btc/buy/btc/submit → ME 服务器验证 + 广播
 *   4. 写 pendingTx + txHistory + 跳 TX 详情页
 *
 * 用法:
 *   const { busy, buyMeListing } = useMagicEdenBuy()
 *   await buyMeListing({
 *     inscriptionId: 'abcd…i0',
 *     priceSats: 50_000,
 *     feeRate: 20, // optional
 *   })
 *
 * @see src/services/magicEdenApi.ts (getBuyPsbt + submitSignedBuyPsbt)
 */

import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from '../stores/useToastStore'
import { useWalletStore } from '../stores/useWalletStore'
import { getBuyPsbt, submitSignedBuyPsbt } from '../services/magicEdenApi'

export interface BuyMeListingReq {
  inscriptionId: string
  /** 售价 (sats) */
  priceSats: number
  /** 矿工费率 sat/vB, 默认 20 */
  feeRate?: number
}

export function useMagicEdenBuy() {
  const router = useRouter()
  const walletStore = useWalletStore()

  const busy = ref(false)
  const lastTxid = ref<string | null>(null)

  async function buyMeListing(req: BuyMeListingReq): Promise<{ txid: string } | null> {
    if (!walletStore.isConnected || !walletStore.account?.address) {
      toast.warn('请先导入钱包')
      router.replace('/wallet/import')
      return null
    }

    busy.value = true
    try {
      // Step 1: 拉 ME 卖家半签 PSBT
      toast.info('从 Magic Eden 拉取购买 PSBT...')
      const prep = await getBuyPsbt({
        inscriptionId: req.inscriptionId,
        buyerAddress: walletStore.account.address,
        price: req.priceSats,
        feeRate: req.feeRate ?? 20,
      })

      if (!prep.psbt) throw new Error('Magic Eden 未返回 PSBT')

      // Step 2: 钱包签名
      toast.info('钱包签名中...')
      let signedPsbt: string
      if (walletStore.walletType === 'local') {
        const wallet = await import('../wallet/local/walletService')
        signedPsbt = await wallet.signPsbtBase64(prep.psbt, true)
      } else {
        signedPsbt = await walletStore.signPsbt(prep.psbt)
      }

      // Step 3: 提交到 ME 广播
      toast.info('广播交易...')
      const sub = await submitSignedBuyPsbt(signedPsbt)
      if (!sub.txid) throw new Error('Magic Eden 未返回 txid')

      lastTxid.value = sub.txid
      toast.success(`购买成功 — ${sub.txid.slice(0, 12)}...`)

      // Step 4: 写 pendingTx + txHistory + 跳详情
      try {
        const { usePendingTxs } = await import('./usePendingTxs')
        usePendingTxs().addPendingTx({
          txid: sub.txid,
          chainId: 'bitcoin',
          type: 'transfer',
          feeRate: req.feeRate ?? 20,
          rbfEnabled: false,
          toAddress: walletStore.account.address,
          network: 'livenet', // : Magic Eden 仅 mainnet
        })
        const { add: addTxHist } = await import('../services/txHistory')
        addTxHist({
          txid: sub.txid,
          kind: 'inscription-buy' as any,
          to: walletStore.account.address,
          feeSats: prep.totalCost - req.priceSats,
          network: 'livenet', // : Magic Eden 二级市场仅 mainnet
        })
      } catch { /* 静默 */ }

      setTimeout(() => router.push(`/tx/${sub.txid}`), 1200)
      return { txid: sub.txid }
    } catch (e: any) {
      const msg = e?.message ?? String(e)
      toast.error(`购买失败: ${msg.slice(0, 100)}`)
      return null
    } finally {
      busy.value = false
    }
  }

  return {
    busy,
    lastTxid,
    buyMeListing,
  }
}
