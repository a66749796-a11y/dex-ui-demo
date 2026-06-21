<!--
  TokenIcon.vue — Token logo (圆形, 本地图优先, 多源 fallback, 字符占位兜底)

  Strategy:
    1. 从 TOKEN_ICON_SOURCES 取该 symbol 的本地 URL 数组
    2. 首个 404 → 自动 fallback 下一个 (递增 srcIdx)
    3. 所有源都失败 → 字符占位 (symbol 首字母 + 配色)

  [SAFETY-SCRUBBED] demo 版本: 原本会回退到 trustwallet / coingecko / unisat 等第三方图标 CDN,
    已全部断开, 仅保留本地 /public 图标, 取不到则用字符占位 (UI 行为不变).

  Usage:
    <TokenIcon symbol="USDT" :color="'#26A17B'" :size="36" />
    <TokenIcon symbol="DEMO" :color="'#F7931A'" :size="40" />
    <TokenIcon symbol="FOOZ" kind="brc20" :size="40" />
-->
<template>
  <div
    class="ti-wrap"
    :style="{
      width: size + 'px',
      height: size + 'px',
      background: failed ? color : 'transparent',
    }"
  >
    <img
      v-if="!failed"
      :src="currentSrc"
      :alt="symbol"
      class="ti-img"
      @error="onImgError"
      @load="loaded = true"
    />
    <span v-else class="ti-fallback" :style="{ fontSize: Math.floor(size * 0.4) + 'px' }">
      {{ fallbackChar }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

interface Props {
  symbol: string
  /** 资产类型. 传 'brc20' 后, 任意 ticker 都会 fallback UniSat CDN 拿 logo. */
  kind?: string
  color?: string
  size?: number
}
const props = withDefaults(defineProps<Props>(), {
  kind: '',
  color: '#9aa1ad',
  size: 36,
})

const failed = ref(false)
const loaded = ref(false)
/** 当前尝试到的 URL 下标 (多源 fallback 跳 chain). symbol 变时 reset 为 0. */
const srcIdx = ref(0)

// [SAFETY-SCRUBBED] 原本指向真实 trustwallet GitHub / coingecko 图标 CDN.
//   demo 版本不向任何第三方 CDN 拉图: 两个前缀置空, 远端图标 URL 不再解析,
//   组件自动 fallback 到本地 /public 图标或字符占位 (UI 行为不变).
const TW_PREFIX = ''
const CG_PREFIX = ''

// ============================================================
// Token logo 多源 fallback 表
// ============================================================
// key = symbol.toUpperCase() (调用时 props.symbol 大小写不敏, 'DEMO' / 'dex' / 'DEMO' 都到 'DEMO')
// value = URL 数组, 按顺序尝试 (本地 public > coingecko > trustwallet)
//
// 覆盖:
//   - L1 native (BTC/ETH/SOL/TRX/BNB/MATIC/AVAX/ARB/OP) — trustwallet
//   - ERC-20 主流 (USDT/USDC/DAI/WBTC/UNI/LINK/AAVE/MKR/BUSD/CAKE) — trustwallet
//   - BTC 生态 BRC-20 / Runes (DEMO/ORDI/SATS/RATS/ORID/ORDX/MUBI/PIZZA/SATX/...)
//     优先本地 public/*.{jpg,png} (用户已提供 5 个), fallback CG/TW
const TOKEN_ICON_SOURCES: Record<string, string[]> = {
  // ===== L1 native =====
  // 2026-05-16: 本地 /icon.svg 优先 (TrustWallet jsdelivr 在大陆偶尔被墙)
  BTC:  ['/icon.svg', `${TW_PREFIX}/bitcoin/info/logo.png`],
  ETH:  [`${TW_PREFIX}/ethereum/info/logo.png`],
  BNB:  [`${TW_PREFIX}/binance/info/logo.png`],
  SOL:  [`${TW_PREFIX}/solana/info/logo.png`],
  TRX:  [`${TW_PREFIX}/tron/info/logo.png`],
  MATIC: [`${TW_PREFIX}/polygon/info/logo.png`],
  AVAX: [`${TW_PREFIX}/avalanchec/info/logo.png`],
  ARB:  [`${TW_PREFIX}/arbitrum/info/logo.png`],
  OP:   [`${TW_PREFIX}/optimism/info/logo.png`],
  TON:  [`${TW_PREFIX}/ton/info/logo.png`],
  ATOM: [`${TW_PREFIX}/cosmos/info/logo.png`],
  DOGE: [`${TW_PREFIX}/doge/info/logo.png`],
  LTC:  [`${TW_PREFIX}/litecoin/info/logo.png`],

  // ===== ERC-20 主流 (assets/{checksum}/logo.png) =====
  USDT: [`${TW_PREFIX}/ethereum/assets/0xdAC17F958D2ee523a2206206994597C13D831ec7/logo.png`],
  USDC: [`${TW_PREFIX}/ethereum/assets/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png`],
  DAI:  [`${TW_PREFIX}/ethereum/assets/0x6B175474E89094C44Da98b954EedeAC495271d0F/logo.png`],
  WBTC: [`${TW_PREFIX}/ethereum/assets/0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599/logo.png`],
  UNI:  [`${TW_PREFIX}/ethereum/assets/0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984/logo.png`],
  LINK: [`${TW_PREFIX}/ethereum/assets/0x514910771AF9Ca656af840dff83E8264EcF986CA/logo.png`],
  AAVE: [`${TW_PREFIX}/ethereum/assets/0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9/logo.png`],
  MKR:  [`${TW_PREFIX}/ethereum/assets/0x9f8F72aA9304c8B593d555F12eF6589cC3A579A2/logo.png`],
  BUSD: [`${TW_PREFIX}/ethereum/assets/0x4Fabb145d64652a948d72533023f6E7A623C7C53/logo.png`],
  CAKE: [`${TW_PREFIX}/smartchain/assets/0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82/logo.png`],
  SHIB: [`${TW_PREFIX}/ethereum/assets/0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE/logo.png`],
  PEPE: [`${TW_PREFIX}/ethereum/assets/0x6982508145454Ce325dDbE47a25d4ec3d2311933/logo.png`],

  // ===== BTC 生态 BRC-20 / Runes (本地 public > coingecko) =====
  // public/{dex,ordi,sats,rats,orid}.{jpg,png} 五个本地 logo 已在用户主机
  DEMO: ['/icon.svg', `${CG_PREFIX}/37876/large/1000SATS.png`],
  ORDI: ['/icon.svg', `${CG_PREFIX}/30688/large/icon.svg`],
  SATS: ['/icon.svg', `${CG_PREFIX}/37876/large/1000SATS.png`],
  RATS: ['/icon.svg', `${CG_PREFIX}/35132/large/icon.svg`],
  ORID: ['/icon.svg'],
  // 表中未上本地 → coingecko 兑底
  MUBI: [`${CG_PREFIX}/32793/large/multibit.png`],
  ORDX: [`${CG_PREFIX}/36297/large/ordx.png`],
  PIZZA: [`${CG_PREFIX}/35155/large/pizza_brc.png`],
  SATX: [`${CG_PREFIX}/35134/large/satx.png`],
  TRAC: [`${CG_PREFIX}/35134/large/trac.png`],
  PUPS: [`${CG_PREFIX}/35135/large/pups.png`],
  DOG:  [`${CG_PREFIX}/39755/large/dog.png`],   // DOG·GO·TO·THE·MOON (Runes)
  PSAT: [`${CG_PREFIX}/35136/large/psat.png`],
}

// 24h 内隐性记录已完全 fail 的 symbol, 避免后续刷新反复走 4 个 URL 都 404
// .v2 (2026-05-12): 增加 UniSat CDN 兜底源后, 旧 .v1 缓存里被标"永久失败"的 ticker
//   (如 PIZZA/SATX, 因为 CG URL 404 但没 UniSat fallback) 永远走字符占位. 提升 key
//   版本让所有客户端重试一次, 让 UniSat 真 logo 显出来.
const NEVER_LOADED_KEY = 'tokenIcon.neverLoaded.v2'
function loadNeverLoaded(): Set<string> {
  try {
    const raw = localStorage.getItem(NEVER_LOADED_KEY)
    if (!raw) return new Set()
    const arr = JSON.parse(raw) as string[]
    return new Set(arr)
  } catch { return new Set() }
}
function markNeverLoaded(key: string) {
  try {
    const set = loadNeverLoaded()
    set.add(key)
    if (set.size > 200) return  // 防脱缰
    localStorage.setItem(NEVER_LOADED_KEY, JSON.stringify(Array.from(set)))
  } catch { /* SSR / quota 充满 都 ignore */ }
}

/** symbol 大小写不敏 查表 key. */
const symbolKey = computed(() => props.symbol.toUpperCase())

/** 是否为 BRC-20 (kind=brc20 或 tag=brc20 都算). */
const isBrc20 = computed(() => /brc[-_]?20/i.test(props.kind || ''))

/**
 * [SAFETY-SCRUBBED] 原本返回真实 UniSat 公共 BRC-20 icon CDN URL (static.unisat.io).
 *   demo 版本不向 UniSat CDN 拉图: 返回空串, 组件自动 fallback 到字符占位.
 *   保留函数签名供下方 sources computed 调用.
 */
function unisatBrc20IconUrl(_ticker: string): string {
  return ''
}

/** 该 symbol 的多源 URL 数组 (可能为空). [SAFETY-SCRUBBED] 过滤掉空串/远端占位, 仅保留本地资源. */
const sources = computed<string[]>(() => {
  const explicit = TOKEN_ICON_SOURCES[symbolKey.value]
  if (explicit && explicit.length > 0) {
    const merged = isBrc20.value
      ? [...explicit, unisatBrc20IconUrl(props.symbol)]
      : explicit
    return merged.filter(Boolean)
  }
  // 未在表中 — BRC-20 走 UniSat (已中性化为空); 其它 → 空 (走字符占位)
  return (isBrc20.value ? [unisatBrc20IconUrl(props.symbol)] : []).filter(Boolean)
})

/** 当前尝试的 URL (srcIdx 越界 → ''). */
const currentSrc = computed(() => sources.value[srcIdx.value] || '')

/**
 * fallback 字符 — 'DEMO' 保留原始大小写首字母 'B'.
 * 其它 ticker (ORDI/SATS/RATS) 统一取首字母 toUpperCase.
 */
const fallbackChar = computed(() => {
  const s = props.symbol
  return s.length > 0 ? s.charAt(0).toUpperCase() : '?'
})

/** 图片加载失败 → 跳下一个源; 所有源走完 → 记录 + 字符占位. */
function onImgError() {
  if (srcIdx.value + 1 < sources.value.length) {
    srcIdx.value += 1
  } else {
    failed.value = true
    markNeverLoaded(symbolKey.value)
  }
}

// symbol 变 → reset 状态 (列表复用 TokenIcon 时重用同一实例会传不同 symbol)
watch(() => props.symbol, () => {
  srcIdx.value = 0
  loaded.value = false
  // 查历史 fail 记录, 已被记录过的 symbol 直接进 fallback (不再看到 4 个 404 闪烁)
  const everFailed = loadNeverLoaded().has(props.symbol.toUpperCase())
  failed.value = everFailed || sources.value.length === 0
}, { immediate: true })
</script>

<style scoped>
.ti-wrap {
  flex-shrink: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.ti-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}
.ti-fallback {
  font-weight: 800;
  color: #fff;
  text-shadow: 0 1px 1px rgba(0,0,0,0.25);
}
</style>
