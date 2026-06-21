<template>
  <div class="scope-open-market">
    <div class="phone">
      <div class="content">
        <div class="topbar">
          <div class="left">
            <div class="back" @click="goBack"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></div>
            <div class="title">开市场 / 上新交易对</div>
          </div>
        </div>

        <!-- 说明 -->
        <div class="card note">
          <div class="note-title">演示入口 · 给某资产部署撮合市场</div>
          <p class="note-body">
            一个资产对应一个撮合市场。市场部署后,用户在交易页挂限价单(buy/sell)即对这个市场下单成交。
            这里只"开市场"(部署合约),不下任何订单。部署需用钱包持有者本人签名 —— 请先解锁钱包。
          </p>
        </div>

        <!-- 表单 -->
        <div class="card">
          <label class="fld-label">协议 (Protocol)</label>
          <div class="seg">
            <button v-for="p in protocols" :key="p" :class="['seg-btn', { active: form.protocol === p }]" @click="form.protocol = p">{{ p }}</button>
          </div>

          <label class="fld-label">资产代号 (Ticker)</label>
          <input class="fld-input" v-model.trim="form.ticker" placeholder="例: dex" />
          <p class="fld-hint">brc20 代号须 4–5 位字符。当前要开的市场: <b>{{ assetName }}</b></p>

          <label class="fld-label">起始区块 (Start Block)</label>
          <input class="fld-input" v-model.trim="form.startBlock" type="number" placeholder="0 = 部署即可用" />

          <label class="fld-label">结束区块 (End Block)</label>
          <input class="fld-input" v-model.trim="form.endBlock" type="number" placeholder="0 = 永久可用" />

          <button class="btn-primary" :disabled="!canSubmit || busy" @click="openMarket">
            {{ busy ? '部署中…(请在钱包里确认签名)' : '部署撮合市场 (需钱包签名)' }}
          </button>
        </div>

        <!-- 现状: 是否已存在 -->
        <div class="card" v-if="existing !== null">
          <div class="status-row" v-if="existing">
            <span class="dot ok"></span>该市场已存在: <span class="mono">{{ existing }}</span>
          </div>
          <div class="status-row" v-else>
            <span class="dot warn"></span>节点上暂无 <span class="mono">{{ contractName }}</span>,可部署。
          </div>
        </div>

        <!-- 结果 -->
        <div class="card result" v-if="result">
          <div class="result-title">部署已提交</div>
          <div class="result-row"><span>txId</span><span class="mono">{{ result.txId || '(无)' }}</span></div>
          <div class="result-row"><span>contractURL</span><span class="mono">{{ result.contractURL || '(无)' }}</span></div>
          <div class="result-row"><span>resvId</span><span class="mono">{{ result.resvId ?? '(无)' }}</span></div>
          <p class="fld-hint">等 L2 出块确认后,交易页该对即可挂单成交。</p>
        </div>

        <div class="card err" v-if="errMsg">{{ errMsg }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWalletStore } from '../stores/useWalletStore'
import { toast } from '../stores/useToastStore'
import { safeBack } from '../utils/navigation'

const route = useRoute()
const router = useRouter()
const wallet = useWalletStore()
const goBack = () => safeBack(router, route.name as string)

const protocols = ['brc20', 'ordx', 'runes'] as const

// 默认开 brc20:f:dex 这个对 (本次任务目标)
const form = reactive({
  protocol: 'brc20' as (typeof protocols)[number],
  ticker: 'dex',
  startBlock: '0',
  endBlock: '0',
})

const busy = ref(false)
const errMsg = ref('')
const result = ref<{ txId?: string; contractURL?: string; resvId?: number } | null>(null)
// null=未查; string=已存在的合约 url; ''=不存在
const existing = ref<string | null>(null)

// 资产全名 protocol:f:ticker (Type 固定 f = FT 同质化代币)
const assetName = computed(() => `${form.protocol}:f:${form.ticker}`)
const contractName = computed(() => `${assetName.value}_通道合约`)

const canSubmit = computed(() => {
  if (!form.ticker) return false
  if (form.protocol === 'brc20' && (form.ticker.length < 4 || form.ticker.length > 5)) return false
  return true
})

type DexWasm = {
  deployContract?: (templateName: string, content: string, feeRate: string, sendInL1: boolean) => Promise<{ txId?: string; contractURL?: string; resvId?: number }>
  getDeployedContracts?: () => Promise<any>
}
const getDex = (): DexWasm | undefined => (window as unknown as { dex?: DexWasm }).dex

// 查是否已有该市场 (查到就别重复部署)
// [SAFETY-SCRUBBED] demo 不连任何后端/WASM 钱包, 始终返回空 (无已部署合约).
async function checkExisting(): Promise<string> {
  void getDex(); void contractName
  return ''
}

onMounted(async () => {
  existing.value = await checkExisting()
})

async function openMarket() {
  errMsg.value = ''
  result.value = null

  const addr = wallet.account?.address
  if (!addr) {
    errMsg.value = '请先解锁钱包 (部署需钱包持有者签名)'
    toast.warn(errMsg.value)
    return
  }

  // [SAFETY-SCRUBBED] demo 不部署任何合约。下面保留 UI 流程, 但只产出占位结果。

  // 先复查是否已存在,避免重复开市场
  const exist = await checkExisting()
  existing.value = exist
  if (exist) {
    errMsg.value = `该市场已存在: ${exist},无需重复部署`
    toast.warn('该市场已存在')
    return
  }

  // content 形状:
  //   contractType 撮合市场; assetName 用大写字段 {Protocol,Type,Ticker};
  //   startBlock/endBlock 为数字; 不含任何订单参数 (price/amt/orderType 一律不传)。
  const content = JSON.stringify({
    contractType: '通道合约',
    startBlock: Number(form.startBlock) || 0,
    endBlock: Number(form.endBlock) || 0,
    assetName: {
      Protocol: form.protocol,
      Type: 'f',
      Ticker: form.ticker,
    },
  })

  busy.value = true
  try {
    void content
    // [SAFETY-SCRUBBED] 不调用真实 WASM 部署。返回明显假的占位部署结果。
    const ret = { txId: 'DEMO_TXID_NOT_REAL', contractURL: '', resvId: 0 }
    result.value = ret
    toast.success('（演示）市场部署已模拟提交，未发起任何真实交易')
    existing.value = ''
  } catch (e) {
    const m = (e as Error)?.message || String(e)
    errMsg.value = '部署失败: ' + m
    toast.error(errMsg.value)
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.scope-open-market { min-height: 100%; background: #0F1318; color: #EDEDED; }
.phone { max-width: 480px; margin: 0 auto; }
.content { padding: 0 16px 32px; }
.topbar { display: flex; align-items: center; justify-content: space-between; padding: 14px 0 10px; position: sticky; top: 0; background: #0F1318; z-index: 5; }
.topbar .left { display: flex; align-items: center; gap: 10px; }
.topbar .back { cursor: pointer; color: #EDEDED; display: flex; }
.topbar .title { font-size: 17px; font-weight: 700; }
.card { background: #171B22; border: 1px solid #232a33; border-radius: 14px; padding: 16px; margin-top: 12px; }
.note .note-title { font-weight: 700; margin-bottom: 6px; color: #FF8A3D; }
.note .note-body { font-size: 13px; line-height: 1.6; color: #B9C0C9; margin: 0; }
.fld-label { display: block; font-size: 13px; color: #9aa3ad; margin: 12px 0 6px; }
.fld-label:first-child { margin-top: 0; }
.fld-input { width: 100%; box-sizing: border-box; background: #0F1318; border: 1px solid #2b323c; border-radius: 10px; padding: 12px; color: #EDEDED; font-size: 15px; }
.fld-hint { font-size: 12px; color: #8b939d; margin: 6px 0 0; }
.fld-hint b { color: #EDEDED; }
.seg { display: flex; gap: 8px; }
.seg-btn { flex: 1; padding: 10px; border-radius: 10px; border: 1px solid #2b323c; background: #0F1318; color: #9aa3ad; font-size: 14px; cursor: pointer; }
.seg-btn.active { background: linear-gradient(90deg,#7C3AED,#A855F7); color: #fff; border-color: #7C3AED; }
.btn-primary { width: 100%; margin-top: 18px; padding: 14px; border-radius: 12px; border: none; background: linear-gradient(90deg,#7C3AED,#A855F7); color: #fff; font-size: 15px; font-weight: 700; cursor: pointer; }
.btn-primary:disabled { opacity: .5; cursor: not-allowed; }
.status-row { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #B9C0C9; }
.dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
.dot.ok { background: #34d399; }
.dot.warn { background: #fbbf24; }
.mono { font-family: ui-monospace, monospace; font-size: 12px; word-break: break-all; }
.result .result-title { font-weight: 700; color: #34d399; margin-bottom: 8px; }
.result-row { display: flex; justify-content: space-between; gap: 12px; font-size: 12px; padding: 4px 0; color: #B9C0C9; }
.err { color: #f87171; font-size: 13px; word-break: break-all; }
</style>
