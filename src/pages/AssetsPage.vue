<template>
  <div class="scope-assets">
    <div class="phone">
      <div class="content">
        <PullToRefresh :on-refresh="onPullRefresh">
        <div class="top-tabs">
          <span 
            v-for="tab in topTabs" 
            :key="tab"
            :class="{ active: activeTopTab === tab }"
            @click="activeTopTab = tab">
            {{ tab }}
          </span>
        </div>

        <div class="overview" @click="goToBill" role="button" tabindex="0" aria-label="点击查看资产明细">
          <div class="overview-head">
            <div class="overview-info">
              <div class="label">{{ t('btc_wallet.total_value') }} <span class="eye-icon" @click.stop="toggleAssetVisibility">{{ showAssetDetails ? '👁' : '👁️🗨️' }}</span>
                <button
                  class="wallet-mgmt-pill"
                  type="button"
                  :aria-label="t('wallet.management')"
                  @click.stop="gotoWallet(router, '/dex-wallet', { from: 'dex', keepNavMode: true })"
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 7h-3a2 2 0 0 0-2 2v0a2 2 0 0 0 2 2h3"/><path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M17 12h.01"/></svg>
                  <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                </button>
              </div>
              <div class="value-row">
                <div class="value">{{ showAssetDetails ? totalValueDisplay : '****' }}</div>
                <div class="currency" @click.stop="onCurrencyClick">{{ fiat.code.value }} ▾</div>
              </div>
              <div class="daily">
                <span class="name">{{ t('home.daily_pnl') }}</span>
                <span class="num" :style="{ color: profitLossColor }">{{ showAssetDetails ? profitLossDisplay + ' (' + profitLossPercentageDisplay + ')' : '****' }}</span>
              </div>
            </div>
            <div class="trend" aria-label="点击查看资产变动曲线">
              <svg viewBox="0 0 126 66" fill="none">
                <path d="M10 46 L34 46 L34 40 L64 40 L64 30 L98 30 L98 18 L118 18"
                      :stroke="profitLossColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
                <circle cx="20" cy="46" r="2.5" :fill="profitLossColor"/>
                <circle cx="52" cy="40" r="2.5" :fill="profitLossColor"/>
                <circle cx="82" cy="30" r="2.5" :fill="profitLossColor"/>
                <circle cx="108" cy="18" r="2.5" :fill="profitLossColor"/>
              </svg>
            </div>
          </div>
          <div class="overview-foot">
            <span class="of-text">查看资产明细</span>
            <span class="of-arrow">›</span>
          </div>
        </div>


        <div class="actions">
          <div 
            v-for="action in quickActions" 
            :key="action.id"
            class="action" 
            @click="handleAction(action.id)">
            <div class="action-icon">{{ action.icon }}</div>
            <div class="action-title">{{ action.title }}</div>
          </div>
        </div>

        <div class="notice" @click="goToDepositDetail">
          <div class="notice-left">
            <div class="dot"></div>
            <div class="notice-main">{{ recentDepositNotice }}</div>
          </div>
          <div :class="['notice-tag', syncStatusClass]">{{ syncStatusText }}</div>
        </div>

        <div class="switch-bar">
          <div class="switch-left">
            <span 
              v-for="switchTab in switchTabs" 
              :key="switchTab"
              :class="{ active: activeSwitchTab === switchTab }"
              @click="activeSwitchTab = switchTab">
              {{ switchTab }}
            </span>
          </div>
          <div class="switch-right">
            <span @click="goToSearch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          </div>
        </div>

        <div class="table-head">
          <div>名称/数量</div>
          <div class="right">价值/今日盈亏</div>
        </div>

        <div class="list" v-if="assets.length">
          <div
            v-for="asset in assets"
            :key="asset.id"
            class="row"
            @click="goToAssetDetail(asset.coinClass)">
            <img
              v-if="asset.hasKnownIcon"
              :class="['coin', asset.coinClass]"
              :src="getCoinIcon(asset.coinClass)"
              :alt="asset.name"
              loading="lazy"
              decoding="async"
              @error="handleImageError($event, asset.coinClass)"
            />
            <TokenIcon
              v-else
              :symbol="asset.name"
              :size="36"
              class="coin"
            />
            <div class="name-col">
              <div class="main-name">{{ asset.name }}</div>
              <div class="sub-amt">{{ showAssetDetails ? asset.amount : '****' }}</div>
            </div>
            <div class="right-side">
              <div class="right-main">{{ showAssetDetails ? asset.value : '****' }}</div>
              <div :class="['right-sub', asset.changeClass]">{{ showAssetDetails ? asset.change : '****' }}</div>
            </div>
          </div>
        </div>

        <!-- 加载中骨架 (首次拉取通道资产时, 避免空白闪烁) -->
        <div class="list-loading" v-else-if="channelStore.loading">
          <div class="row-skeleton" v-for="n in 3" :key="n">
            <div class="sk-coin"></div>
            <div class="sk-lines">
              <div class="sk-line sk-line-1"></div>
              <div class="sk-line sk-line-2"></div>
            </div>
          </div>
        </div>

        <!-- 空态引导: 无币种时, 引导用户先通过通道充值到 DEMO L2 -->
        <div class="empty-state" v-else>
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 11h20"/><path d="M12 16v-3"/><path d="M9.5 13.5 12 13l2.5.5"/></svg>
          </div>
          <div class="empty-title">还没有 DEMO 链资产</div>
          <div class="empty-desc">请先通过通道把 BTC 充值到 DEMO L2，资产会自动出现在这里。</div>
          <button class="empty-cta" type="button" @click="goToSplicingIn">充值到 DEMO L2</button>
        </div>
        </PullToRefresh>
      </div>

      <!-- Bottom nav is in App.vue -->
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, onActivated, onDeactivated, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useChannelStore } from '@/stores/useChannelStore'
import { useTickersStore } from '@/stores/useTickersStore'
import { usePriceStore } from '@/stores/usePriceStore'
import { useDexNetworkStore } from '@/stores/useDexNetworkStore'
import { useWalletStore } from '@/stores/useWalletStore'
import { getDexAddressSummary, type DexDisplayAsset } from '@/services/nodeApi'
import { useFiat } from '@/utils/useFiat'
import { gotoWallet } from '@/utils/navigation'
import PullToRefresh from '@/components/PullToRefresh.vue'
import TokenIcon from '@/components/TokenIcon.vue'
import { useT } from '@/i18n'

const { t } = useT()





const router = useRouter()
// 交易所资产页 = L2 钱包同款的 DEMO 链资产全视图.
//
// 用户明确 (2026-05-08): "交易所是 DEMO 链的所有资产和 L2 一样".
//
// 数据源 (与 L2 钱包同款):
//   1) DEMO indexer /address/summary/{addr} — 镜像该地址持有的
//      全部 BRC-20 / ORDX / Ordinals / Runes / 稀有聪等协议资产 (主源).
//   2) channelStore.assets — DEMO 通道里的资产 (补充, 同名去重).
//
// 同地址同私钥: DEMO 指数据层 (BTC mainnet 上的 ordinals/brc20/runes) 与通道层
// 共享同一套 bc1q.../bc1p... 地址, 这里取 walletStore.account.address 作为入参.
const channelStore = useChannelStore()
const tickersStore = useTickersStore()
const priceStore = usePriceStore()
const dexNetworkStore = useDexNetworkStore()
const walletStore = useWalletStore()

// indexer 拉回的地址资产汇总 (主源)
const indexerAssets = ref<DexDisplayAsset[]>([])
const indexerLoading = ref(false)
const indexerError = ref<string | null>(null)
// v3.3 全局货币响应
const fiat = useFiat()

// 资产显示控制
const showAssetDetails = ref(true)
const toggleAssetVisibility = () => {
  showAssetDetails.value = !showAssetDetails.value
}

// Coin icon URLs with multiple fallback sources
const coinIconSources = {
  btc: [
    '/icon.svg',
    ''
  ],
  dex: [
    '/icon.svg',  // 用户提供的DEMO logo
    '',
    ''
  ],

  ordi: [
    '/icon.svg',  // 用户提供的ORDI logo
    '',
    '',
    ''
  ],
  sats: [
    '/icon.svg',  // 用户提供的SATS logo
    '',
    '',
    ''
  ],
  rats: [
    '/icon.svg',  // 用户提供的RATS logo
    '',
    '',
    ''
  ],
  mubi: [
    '',
    '',
    ''
  ],
  ordx: [
    '',
    '',
    ''
  ],

}

// Track current source index for each coin type
const currentIconIndex = ref<Record<string, number>>({})

const getCoinIcon = (coinType: string) => {
  const sources = coinIconSources[coinType as keyof typeof coinIconSources]
  if (!sources || sources.length === 0) return ''
  
  // Get current index or default to 0
  const index = currentIconIndex.value[coinType] || 0
  
  // If index is beyond available sources, return empty
  if (index >= sources.length) return ''
  
  return sources[index]
}

const handleImageError = (event: Event, coinType: string) => {
  const img = event.target as HTMLImageElement
  
  // Get current index and sources
  const currentIndex = currentIconIndex.value[coinType] || 0
  const sources = coinIconSources[coinType as keyof typeof coinIconSources]
  
  if (!sources || currentIndex + 1 >= sources.length) {
    // No more sources to try, show fallback
    const parent = img.parentElement
    if (!parent) return
    
    // Hide the broken image
    img.style.display = 'none'
    
    // Create a fallback div
    const fallback = document.createElement('div')
    fallback.className = 'coin-fallback'
    
    // Set the symbol based on coin type
    const symbols: Record<string, string> = {
      btc: '₿',
      dex: '₿s',
      ordi: 'O',
      sats: 'S',
      orid: 'R',  // ORID使用R作为备选符号
      rats: 'R',
      mubi: 'M',
      ordx: 'X'
    }
    
    fallback.textContent = symbols[coinType] || coinType.charAt(0).toUpperCase()
    
    // Insert the fallback after the image
    parent.insertBefore(fallback, img.nextSibling)
    return
  }
  
  // Try next source
  currentIconIndex.value[coinType] = currentIndex + 1
  
  // Update image src to try next URL
  img.src = getCoinIcon(coinType)
  
  // Reset display in case it was hidden
  img.style.display = 'block'
  
  // Remove any existing fallback element
  const parent = img.parentElement
  if (parent) {
    const existingFallback = parent.querySelector('.coin-fallback')
    if (existingFallback) {
      parent.removeChild(existingFallback)
    }
  }
}

// Top tabs
const topTabs = ['总览']
const activeTopTab = ref('总览')

// Quick actions
const quickActions = [
  { id: 'withdraw', icon: '⇡', title: '发送' },
  { id: 'deposit', icon: '⇣', title: '接收' },
  { id: 'bill', icon: '🧾', title: '账单' },
  { id: 'earn', icon: '💰', title: '收益' },
]

// Switch tabs
// 「账户」tab 之前是空壳 (只切文字不切内容), 暂时隐藏, 待真实分组数据就绪再恢复.
const switchTabs = ['币种']
const activeSwitchTab = ref('币种')

// === 交易所 资产 = DEMO 通道资产 (channelStore.assets) ===
//   - assets: ChannelAsset[] (symbol / type / amountSat / amountFormatted / fiatValue / iconUrl)
//   - L1 主网 钱 包 资 产 (BTC 余额 / L1 BRC-20) 严格不进 本 页
//
// 24h 涨跌 依然 由 priceStore (CG 法币) 优先, fallback tickersStore (后端 BTC 计价).
// 价格 计算: ChannelAsset.fiatValue 已 含 法币 估值, 按 amountSat 实现 单 价.
function getChange24hForSymbol(symbol: string): number {
  const p = priceStore.bySymbol(symbol)
  if (p?.change24h != null && Number.isFinite(p.change24h)) return p.change24h
  const tk = tickersStore.bySymbol(symbol)
  if (tk) {
    const n = parseFloat(tk.change_24h)
    if (Number.isFinite(n)) return n
  }
  return 0
}

// 用 priceStore 重算 ChannelAsset 的法币估值 (而不是用后端给的 fiatValue),
// 保证主网钱包页 / 交易所 资产页看到的 "BTC/DEMO" 单价一致 (CG 法币 BTC 价).
// DEMO 是 L2 1:1 锚定 BTC 的资产 (用户澄清: 不是零 BTC 也不是 dex 恒定价),
// 法币估值用 BTC 单价乘以 DEMO 数量即可.
function computeFiatValue(symbol: string, balance: number, type: string): number {
  // 1) 先查 priceStore (CG 提供 BTC / 主流币法币价)
  const p = priceStore.bySymbol(symbol)
  if (p?.cny) return balance * p.cny

  // 2) DEMO 是 L2 锚定 BTC, 用 BTC 价
  if (symbol.toUpperCase() === 'DEMO' || symbol === 'DEMO') {
    const btcP = priceStore.bySymbol('BTC')
    if (btcP?.cny) return balance * btcP.cny
  }

  // 3) BTC type 资产 (channel 内 BTC) 用 BTC 价
  if (type === 'btc') {
    const btcP = priceStore.bySymbol('BTC')
    if (btcP?.cny) return balance * btcP.cny
  }

  return 0
}

// 把 indexer 返回的 DisplayAsset 转成 UI 行级数据.
// 字段含义说明 (演示实现):
//   - 资产类型:     ASSET_ALL_SAT   = {Protocol:"", Type:"*", Ticker:""}  全部聪 (含已锁仓)
//   - 资产类型:     ASSET_PLAIN_SAT = {Protocol:"", Type:"",  Ticker:""}  白聪/纯 BTC 可花费
//   - 模块:        ASSET_TYPE_NFT = "o" (单件铭文, 不在列表显示)
//                      ASSET_TYPE_FT  = "f" (BRC-20/ORDX 同质化)
//                      ASSET_TYPE_EXOTIC = "e" (稀有聪)
//                      ASSET_TYPE_NS  = "n" (name service)
// 交易所策略:
//   - 白聪 → 作为 "BTC" 行显示 (挂单买 BRC-20 的法币)
//   - ALL_SAT → 跳过 (只是聚合视图, 含不可花部分)
//   - FT  → 显示 (主要资产)
//   - NFT → 跳过 (单件, 不是 fungible token)
//   - NS  → 跳过 (域名, 另页显示)
//   - EXOTIC → 显示 (稀有聪可交易)
function isPlainBtc(a: DexDisplayAsset): boolean {
  const proto = a.Name?.Protocol ?? ''
  const type = a.Name?.Type ?? ''
  const ticker = a.Name?.Ticker ?? ''
  return proto === '' && type === '' && ticker === ''
}

function isFungibleProtocolAsset(a: DexDisplayAsset): boolean {
  const proto = (a.Name?.Protocol ?? '').toLowerCase()
  const type = a.Name?.Type ?? ''
  const ticker = a.Name?.Ticker ?? ''
  // 排除白聪 / ALL_SAT (单独走 BTC 行)
  if (!proto && !ticker) return false
  if (type === '*') return false
  // 排除 NFT (单件铭文) / NS (域名)
  if (type === 'o' || type === 'n') return false
  return ticker.length > 0
}

// 把 Amount 字符串解析成数字 (number).
// CRITICAL bug fix (2026-05-15):
// DEMO indexer /address/summary 的 Amount 始终是人类可读值 (已按 Precision 缩放).
// 例: "6802.061211669394228305" (有小数) 或 "100" (整数, 即 100 个 token).
// 之前对不含 '.' 的整数误做 /1e18, 导致 "100" → 1e-16 → 被过滤归零.
// 正确: 统一 parseFloat, 不再区分整数/小数.
function scaleAmount(amountStr: string, _precision: number): number {
  if (typeof amountStr !== 'string') return Number(amountStr) || 0
  return parseFloat(amountStr) || 0
}

// 交易所页主资产列表: indexer 镜像 L1 全部协议资产 (BRC-20/ORDX/Ordinals/Runes
// /稀有聪) + channel 通道资产合并.  钱包未连或地址为空时显示空列表.
const assets = computed(() => {
  type Row = {
    id: string
    coinClass: string
    coinSymbol: string
    name: string
    amount: string
    value: string
    change: string
    changeClass: string
    hasKnownIcon: boolean
    raw: { symbol: string; balance: number; fiatValue: number; protocol?: string }
  }

  const rows = new Map<string, Row>()
  const sym = fiat.symbol.value

  // 1a) 白聪 → BTC 行 (交易所挂单买 BRC-20 的法币资金)
  //     同地址同 UTXO: DEMO 跟 L2 一样, BTC 不是映射, 就是地址里可花费的白聪.
  const plain = indexerAssets.value.find(isPlainBtc)
  if (plain) {
    const sats = Number(plain.Amount) || 0
    if (sats > 0) {
      const btcBalance = sats / 1e8
      const change24h = getChange24hForSymbol('BTC')
      const fiatValue = computeFiatValue('BTC', btcBalance, 'btc')
      const changeSign = change24h >= 0 ? '+' : ''
      rows.set('btc', {
        id: 'btc',
        coinClass: 'btc',
        coinSymbol: getCoinSymbol('BTC'),
        name: 'BTC',
        amount: btcBalance.toFixed(8),
        value: `${sym}${fiatValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        change: `${changeSign}${sym}${Math.abs((change24h * fiatValue) / 100).toFixed(2)} (${changeSign}${change24h.toFixed(2)}%)`,
        changeClass: change24h >= 0 ? 'red' : 'green',
        hasKnownIcon: 'btc' in coinIconSources,
        raw: { symbol: 'BTC', balance: btcBalance, fiatValue, protocol: 'btc' },
      })
    }
  }

  // 1b) 协议资产 (BRC-20 / ORDX / Runes / 稀有聪)
  for (const a of indexerAssets.value) {
    if (!isFungibleProtocolAsset(a)) continue

    const ticker = a.Name.Ticker
    const symbol = ticker
    const protocol = a.Name.Protocol
    const balance = scaleAmount(a.Amount, a.Precision)
    if (balance <= 0) continue

    const change24h = getChange24hForSymbol(symbol)
    const changeClass = change24h >= 0 ? 'red' : 'green'

    // 显示用余额格式
    let amountDisplay: string
    if (balance >= 1) {
      amountDisplay = balance.toLocaleString('en-US', { maximumFractionDigits: 8 })
    } else if (balance > 0.0001) {
      amountDisplay = balance.toFixed(6)
    } else {
      amountDisplay = balance.toExponential(2)
    }

    // 法币估值: priceStore 优先 (DEMO/SATS/ORDI/RATS/MUBI 等已上线 CG 主流币),
    // 其它小众 ticker 没行情就显示 0
    const fiatValue = computeFiatValue(symbol, balance, protocol === 'btc' ? 'btc' : 'brc20')
    const sym = fiat.symbol.value
    const valueDisplay = `${sym}${fiatValue.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`

    const changeSign = change24h >= 0 ? '+' : ''
    const changeDisplay = `${changeSign}${sym}${Math.abs((change24h * fiatValue) / 100).toFixed(2)} (${changeSign}${change24h.toFixed(2)}%)`

    const id = symbol.toLowerCase()
    rows.set(id, {
      id,
      coinClass: id,
      coinSymbol: getCoinSymbol(symbol),
      name: symbol,
      amount: amountDisplay,
      value: valueDisplay,
      change: changeDisplay,
      changeClass,
      hasKnownIcon: id in coinIconSources,
      raw: { symbol, balance, fiatValue, protocol },
    })
  }

  // 2) DEMO 链账本资产 (补充): 同 ticker 合并余额, 不同 ticker 新增行
  // 2026-06-05 [demo]: channelStore.assets 已切到链上真聪 (非 demoStore 假账),
  // 删旧 "必须有真实 DEX 通道" 托管守卫 (非托管: 有链上聪即真).
  for (const ca of channelStore.assets) {
    const id = ca.symbol.toLowerCase()
    const balance = ca.type === 'btc' ? ca.amountSat / 1e8 : ca.amountSat
    if (balance <= 0) continue

    const exist = rows.get(id)
    if (exist) {
      // 已有 indexer 行 → 合并余额, 重算估值
      exist.raw.balance += balance
      exist.raw.fiatValue = computeFiatValue(ca.symbol, exist.raw.balance, ca.type) || exist.raw.fiatValue
      const sym = fiat.symbol.value
      exist.amount = exist.raw.balance.toLocaleString('en-US', { maximumFractionDigits: 8 })
      exist.value = `${sym}${exist.raw.fiatValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    } else {
      // indexer 没有但通道里有 → 新增一行
      const change24h = getChange24hForSymbol(ca.symbol)
      const fiatValue = computeFiatValue(ca.symbol, balance, ca.type) || ca.fiatValue || 0
      const sym = fiat.symbol.value
      // 修 (2026-05-14): BTC 行不复用后端 amountFormatted (它格式 '1,000 sats'),
      //   原 strip 'sats' 后剩 '1,000' 当显示 → 用户在 BTC 列看到 '1,000' 误读为
      //   1000 BTC, 实际只有 0.00001 BTC. 强制用 balance (已 ÷1e8) 重新格式化.
      const amountDisplay = ca.type === 'btc'
        ? balance.toLocaleString('en-US', { maximumFractionDigits: 8 })
        : ca.amountFormatted
          ? ca.amountFormatted.replace(/\s*[A-Za-z]+\s*$/, '').trim() || '0'
          : balance.toLocaleString('en-US', { maximumFractionDigits: 8 })
      const changeSign = change24h >= 0 ? '+' : ''
      rows.set(id, {
        id,
        coinClass: id,
        coinSymbol: getCoinSymbol(ca.symbol),
        name: ca.symbol,
        amount: amountDisplay,
        value: `${sym}${fiatValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        change: `${changeSign}${sym}${Math.abs((change24h * fiatValue) / 100).toFixed(2)} (${changeSign}${change24h.toFixed(2)}%)`,
        changeClass: change24h >= 0 ? 'red' : 'green',
        hasKnownIcon: id in coinIconSources,
        raw: { symbol: ca.symbol, balance, fiatValue, protocol: ca.type },
      })
    }
  }

  return Array.from(rows.values())
})

// 拉 indexer 资产汇总 — 已废弃 (2026-05-09).
//
// : "交易所...就是DEMO链的资产。主网钱包资产又不能在交易所用 显示干嘛。
//            他得充值到DEMO网才会显示 就STP 通道过来"
//
// 旧版调 getDexAddressSummary(walletStore.address) 拉 L1 主网地址上的全部协议
// 资产 (BRC-20/ORDX/Runes/稀有聪/Ordinals), 把主网钱包资产带进交易所页. 不正确.
//
// 修复: 该函数置空 — indexerAssets.value 永远 [], assets computed 内 1a/1b 段
// (基于 indexerAssets) 自然不出行. channelStore.assets (line ~506) 段保留, 即
// 交易所只显示用户已通过 STP 通道充入的 DEMO L2 资产. 跨页所有调用此函数处保留
// 兼容 (返 Promise<void>), 避免破坏 onMounted / pull-to-refresh / chain watcher.
async function loadIndexerAssets() {
  indexerAssets.value = []
  indexerLoading.value = false
  indexerError.value = null
}

// Total value display—总估值走 assets computed (内部已用 priceStore 重算 fiatValue,
// 与主网钱包同源 BTC 价格)
const totalFiatValue = computed(() =>
  assets.value.reduce((sum, a) => sum + (a.raw.fiatValue || 0), 0)
)
const totalValueDisplay = computed(() =>
  totalFiatValue.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
)
// 24h 总 盈 亏 价 = 所有 资 产 fiatValue * change24h 汇总
const todayProfitLoss = computed(() => {
  return assets.value.reduce((sum, a) => {
    const c = getChange24hForSymbol(a.raw.symbol)
    const fv = a.raw.fiatValue || 0
    if (!c || !fv) return sum
    const prevValue = fv / (1 + c / 100)
    return sum + (fv - prevValue)
  }, 0)
})
const profitLossDisplay = computed(() => {
  const v = todayProfitLoss.value
  const sign = v >= 0 ? '+' : ''
  return `${sign}${v.toFixed(2)}`
})
const profitLossPercentageDisplay = computed(() => {
  const total = channelStore.totalFiatValue || 0
  if (total === 0) return '+0.00%'
  const pct = (todayProfitLoss.value / total) * 100
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`
})
const profitLossColor = computed(() => todayProfitLoss.value >= 0 ? 'var(--green)' : 'var(--red)')

// 演示网络状态
const networkStatus = computed(() => {
  return dexNetworkStore.isConnected ? '已连接' : '未连接'
})

const networkStatusColor = computed(() => {
  return dexNetworkStore.isConnected ? 'var(--green)' : 'var(--sub)'
})

// Recent deposit notice 文案 (channelStore 没 transfers 列表;
// 如需真正的接收提醒, 以后从 backend transfers 拉, 并限 DEMO 来源)
const recentDepositNotice = computed(() => '资产动态实时同步')

// 实时同步状态 — 接 channelStore 真实 loading / error, 不再写死「已完成」.
//   - loading 中 → 同步中…
//   - error 非空 → 加载失败 (同步失败)
//   - 否则     → 已完成
const syncStatusText = computed(() => {
  if (channelStore.loading) return t('status.syncing')
  if (channelStore.error) return t('common.load_failed')
  return t('common.completed')
})
const syncStatusClass = computed(() => {
  if (channelStore.loading) return 'syncing'
  if (channelStore.error) return 'failed'
  return 'done'
})

// Methods
// DEX 资产页按钮 — 裸跳, 对齐 DEMO 钱包 (v2 方案 A)
// - deposit (充值)  → /receive?from=dex    (主网钱包接收地址展示)
// - withdraw (提现) → /send?from=dex        (主网钱包发送页)
const handleAction = (actionId: string) => {
  switch (actionId) {
    case 'deposit':
      gotoWallet(router, '/receive', { from: 'dex', keepNavMode: true })
      break
    case 'withdraw':
      gotoWallet(router, '/send', { from: 'dex', keepNavMode: true })
      break
    case 'bill':
      router.push('/bill')
      break
    case 'earn':
      gotoWallet(router, '/defi', { from: 'dex' })
      break
  }
}

const goToDepositDetail = () => {
  gotoWallet(router, '/deposit/detail', { from: 'dex', keepNavMode: true })
}

const goToBill = () => {
  router.push('/bill')
}

const onCurrencyClick = () => {
  // 切换显示币种 (CNY / USD), 跳到设置页
  router.push('/display/currency')
}

const goToSearch = () => {
  router.push('/search')
}

// 空态引导: 跳 DEMO L2 Hub 页 (顶部首个动作即 Splicing-In 充值入口).
const goToSplicingIn = () => {
  gotoWallet(router, '/receive', { from: 'dex', keepNavMode: true })
}

const toggleFilter = () => {
  router.push('/filter/overlay')
}

const goToAssetDetail = (assetId: string) => {
  router.push(`/asset/${assetId}`)
}

const refreshAssets = async () => {
  await Promise.all([
    loadIndexerAssets(),
    channelStore.loadAll(),
  ])
}

const onPullRefresh = async () => {
  // 下拉刷新: indexer 资产 + channel 资产 + tickers (并发)
  await Promise.all([
    loadIndexerAssets(),
    channelStore.loadAll(),
    tickersStore.fetch(),
  ])
}

const connectToDexNetwork = async () => {
  await dexNetworkStore.connectToNetwork()
}

// Helper function to get coin symbol
const getCoinSymbol = (symbol: string): string => {
  switch (symbol) {
    case 'BTC': return '₿'
    case 'DEMO': return '₿s'
    case 'ETH': return 'Ξ'
    case 'USDT': return 'U'
    case 'ORDI': return 'O'
    default: return symbol.charAt(0).toUpperCase()
  }
}

// === 启动 行情轮询 + 拉资产 ===
onMounted(async () => {
  // 1) 行情轮询 (refcount 共享, 与 home / markets 同一 timer)
  tickersStore.start(30_000)

  // 2) 并发拉 indexer 资产 (主源, 镜像 L1 全部协议持仓) +
  //    channel 资产 (通道补充).
  await Promise.all([
    loadIndexerAssets(),
    channelStore.loadAll(),
  ])

  // 3) DEMO 网连接状态 (独立 store, 原有逻辑)
  connectToDexNetwork()
})

// 地址变化 (切换帐号 / 解锁后存在) 自动重拉 indexer 资产.
watch(
  () => walletStore.account?.address,
  (next, prev) => {
    if (next && next !== prev) loadIndexerAssets()
  },
)

onUnmounted(() => {
  tickersStore.stop()
})

// keep-alive 兼容: 缓存中暂停轮询, 激活时恢复并重拉资产.
onDeactivated(() => { tickersStore.stop() })
onActivated(() => {
  tickersStore.start(30_000)
  loadIndexerAssets()
  channelStore.loadAll()
})
</script>

<style scoped>
.scope-assets * {
  box-sizing: border-box;
}

.scope-assets {
  min-height: 100%;
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
  background: transparent;
  display: flex;
  width: 100%;
  justify-content: center;
  padding: 0;
  color: var(--text);
  font-size: var(--font-size-base); /* 使用设计系统基准字体大小 */
}

.scope-assets .phone {
  width: 100%;
  min-height: 100%;
  background: var(--bg);
  position: relative;
}

.scope-assets .status {
  height: var(--button-height-md); /* 36px - 标准中等按钮高度 */
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 var(--space-md) 6px; /* 0 14px 6px */
  font-size: var(--font-size-md); /* 13px - 标准正文字体 */
  font-weight: 700;
}

.scope-assets .content {
  padding: var(--space-xs) var(--space-md) var(--space-md);
}

.scope-assets .top-tabs {
  display: flex;
  gap: var(--space-lg); /* 18px */
  align-items: flex-end;
  font-size: var(--font-size-2xl); /* 19px - 大标题 */
  font-weight: 800;
  padding: 6px 0 10px;
}

.scope-assets .top-tabs span {
  color: var(--sub);
  cursor: pointer;
}

.scope-assets .top-tabs .active {
  color: var(--text);
  position: relative;
}

.scope-assets .top-tabs .active:after {
  content: "";
  position: absolute;
  left: 0;
  bottom: -11px;
  width: 34px;
  height: 5px;
  border-radius: 999px;
  background: linear-gradient(90deg, #F7931A, #F7931A);
}

.scope-assets .overview {
  margin-top: 26px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: all 0.15s;
  /* 主题感知: 卡片底色用 var(--card), 三主题下都协调 */
  background: var(--card);
  border-left: 3px solid #F7931A; /* DEMO 橘黄装饰条 (品牌识别, 三主题保留) */
  border: 1px solid var(--line);
  border-left-width: 3px;
  border-radius: 12px;
  padding: 14px;
  box-shadow: 0 2px 8px rgba(247, 147, 26, 0.08);
}
.scope-assets .overview:hover {
  box-shadow: 0 4px 16px rgba(247, 147, 26, 0.16);
}
.scope-assets .overview:active {
  opacity: 0.85;
  transform: scale(0.998);
}
.scope-assets .overview-info {
  flex: 1;
  min-width: 0;
}
.scope-assets .bill-arrow {
  color: #F7931A;
  font-weight: 700;
  margin-left: 2px;
}

.scope-assets .overview-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}

/* 卡底 "查看资产明细 ›" 提示 */
.scope-assets .overview-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  padding-top: 10px;
  margin-top: 12px;
  border-top: 1px dashed rgba(247, 147, 26, 0.30);
  font-size: 12px;
  font-weight: 600;
  color: #C76E0A; /* 深一档保证可读性 */
}
.scope-assets .of-arrow {
  font-size: 14px;
  font-weight: 700;
}
.scope-assets .currency {
  cursor: pointer;
}
.scope-assets .currency:active {
  opacity: 0.7;
}
.scope-assets .trend {
  cursor: pointer;
}

.scope-assets .label {
  color: var(--sub);
  font-size: var(--font-size-md);
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
}

.scope-assets .eye-icon {
  font-size: var(--font-size-sm);
  cursor: pointer;
  opacity: 0.8;
  transition: opacity 0.2s;
}

.scope-assets .eye-icon:hover {
  opacity: 1;
}

/* 钱包管理 pill (跟 BtcWalletPage hero / HomePage 同款入口, 跳 /wallet/switch) */
.scope-assets .wallet-mgmt-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 24px;
  padding: 0 9px 0 8px;
  margin-left: 6px;
  border-radius: 999px;
  /* 柔和浅橙底 + 橙描边 + 橙 icon (与 MePage avatar / 界面整体浅色调统一) */
  background: rgba(247, 147, 26, 0.08);
  border: 1px solid rgba(247, 147, 26, 0.35);
  color: #F7931A;
  cursor: pointer;
  vertical-align: middle;
  transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease;
}
.scope-assets .wallet-mgmt-pill:hover {
  background: rgba(247, 147, 26, 0.14);
  border-color: rgba(247, 147, 26, 0.5);
}
.scope-assets .wallet-mgmt-pill:active {
  transform: translateY(1px) scale(0.96);
}

.scope-assets .value-row {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  min-width: 0; /* Enable text truncation in flex child */
}

.scope-assets .value {
  font-size: var(--font-size-3xl); /* 24px - 增大总资产估值 */
  font-weight: 900;
  letter-spacing: -0.6px;
  line-height: 1.0;
  /* 关键: 不截断, 数字完整显示 (用户偏好: 不要 ... 省略) */
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  /* 长数字自动缩字号兜底 */
  max-width: 100%;
}
/* 数字超长时自动缩小, 永不截断 */
.scope-assets .value-row {
  flex-wrap: nowrap;
}
.scope-assets .value:has(+ .currency) {
  min-width: 0;
}

.scope-assets .currency {
  font-size: var(--font-size-lg); /* 15px - 重要文字 */
  font-weight: 800;
  padding-bottom: var(--space-xxs); /* 4px */
  flex-shrink: 0; /* Prevent currency from shrinking */
}

.scope-assets .daily {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--font-size-md);
}

.scope-assets .daily .name {
  color: var(--sub);
}

.scope-assets .daily .num {
  color: var(--green);
  font-weight: 800;
}

.scope-assets .trend {
  width: 112px; /* 进一步缩小 */
  height: 60px; /* 进一步缩小 */
  margin-top: var(--space-md); /* 14px */
}

.scope-assets .trend svg {
  width: 100%;
  height: 100%;
}

.scope-assets .actions {
  margin-top: var(--space-md);
  display: grid;
  grid-template-columns: repeat(4, 1fr); /* 1行4列: 发送/接收/账单/收益 */
  gap: 6px;
}

.scope-assets .action {
  text-align: center;
  cursor: pointer;
}

.scope-assets .action-icon {
  width: 48px;
  height: 48px;
  margin: 0 auto 6px;
  border-radius: 14px;
  background: var(--soft);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-2xl);
  border: 1px solid #edf0f4;
  transition: all var(--transition-normal);
}

.scope-assets .action-icon:hover {
  background: var(--line);
  transform: translateY(-2px);
}

.scope-assets .action-icon:active {
  background: var(--sub);
  color: var(--text);
  transform: translateY(0);
}

.scope-assets .action-title {
  font-size: var(--font-size-md); /* 放大标题字体 */
  font-weight: 700;
  transition: color var(--transition-normal);
}

.scope-assets .action:hover .action-title {
  color: var(--blue);
}

.scope-assets .action:active .action-title {
  color: var(--text);
}

.scope-assets .notice {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  background: var(--color-soft);
  border-radius: 8px;
  font-size: var(--font-size-sm);
  cursor: pointer;
}

.scope-assets .notice-left {
  display: flex;
  align-items: center;
  gap: 4px;
}

.scope-assets .dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: transparent;
}

.scope-assets .notice-main {
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.scope-assets .notice-tag {
  font-size: var(--font-size-sm);
  color: #64c56f;
  background: transparent;
  padding: 2px 4px;
  border-radius: 4px;
  font-weight: 700;
}
/* 实时同步状态三态色: 同步中(橙) / 失败(红) / 已完成(绿) */
.scope-assets .notice-tag.syncing {
  color: #F7931A;
}
.scope-assets .notice-tag.failed {
  color: var(--red);
}
.scope-assets .notice-tag.done {
  color: #64c56f;
}

/* 空态引导 (无 DEMO 链资产时) */
.scope-assets .empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 48px 24px 40px;
  gap: 10px;
}
.scope-assets .empty-icon {
  color: #F7931A;
  opacity: 0.85;
  margin-bottom: 4px;
}
.scope-assets .empty-title {
  font-size: var(--font-size-lg);
  font-weight: 800;
  color: var(--text);
}
.scope-assets .empty-desc {
  font-size: var(--font-size-md);
  color: var(--sub);
  line-height: 1.5;
  max-width: 260px;
}
.scope-assets .empty-cta {
  margin-top: 10px;
  height: 40px;
  padding: 0 22px;
  border: none;
  border-radius: 999px;
  background: #F7931A;
  color: #fff;
  font-size: var(--font-size-md);
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.15s ease, opacity 0.15s ease;
}
.scope-assets .empty-cta:hover {
  opacity: 0.92;
}
.scope-assets .empty-cta:active {
  transform: translateY(1px) scale(0.98);
}

/* 加载中骨架 */
.scope-assets .list-loading {
  margin-top: 2px;
}
.scope-assets .row-skeleton {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 12px;
  align-items: center;
  padding: 18px 0;
}
.scope-assets .sk-coin {
  width: var(--icon-size-lg);
  height: var(--icon-size-lg);
  border-radius: 50%;
  background: var(--soft);
  animation: sk-pulse 1.2s ease-in-out infinite;
}
.scope-assets .sk-lines {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.scope-assets .sk-line {
  height: 12px;
  border-radius: 6px;
  background: var(--soft);
  animation: sk-pulse 1.2s ease-in-out infinite;
}
.scope-assets .sk-line-1 { width: 40%; }
.scope-assets .sk-line-2 { width: 60%; }
@keyframes sk-pulse {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}

.scope-assets .switch-bar {
  margin-top: 28px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
}

.scope-assets .switch-left {
  display: flex;
  gap: var(--space-xl); /* 22px */
  align-items: flex-end;
  font-size: var(--font-size-xl); /* 17px - 标题字体 */
  font-weight: 800;
}

.scope-assets .switch-left span {
  color: var(--sub);
  cursor: pointer;
}

.scope-assets .switch-left .active {
  color: var(--text);
  position: relative;
}

.scope-assets .switch-left .active:after {
  content: "";
  position: absolute;
  left: 0;
  bottom: -10px;
  width: 26px;
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(90deg, #F7931A, #F7931A);
}

.scope-assets .switch-right {
  display: flex;
  gap: var(--space-sm); /* 10px */
  font-size: var(--font-size-xl); /* 17px - 标题字体 */
  color: #333;
}

.scope-assets .switch-right span {
  cursor: pointer;
}

.scope-assets .table-head {
  margin-top: 26px;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 12px;
  color: var(--sub);
  font-size: var(--font-size-md);
  padding-bottom: 10px;
}

.scope-assets .table-head .right {
  text-align: right;
}

.scope-assets .list {
  margin-top: 2px;
}

.scope-assets .row {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 12px;
  align-items: center;
  padding: 18px 0;
  cursor: pointer;
}

.scope-assets .coin {
  width: var(--icon-size-lg); /* 28px - 缩小图标尺寸 */
  height: var(--icon-size-lg); /* 28px - 缩小图标尺寸 */
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md); /* 13px - 缩小字体 */
  font-weight: 900;
  color: #fff;
  overflow: hidden;
  object-fit: cover;
  background: #F5F5F5; /* Fallback background */
}

.scope-assets .coin-fallback {
  width: var(--icon-size-lg); /* 28px - 缩小图标尺寸 */
  height: var(--icon-size-lg); /* 28px - 缩小图标尺寸 */
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-md); /* 13px - 缩小字体 */
  font-weight: 900;
  color: #fff;
  overflow: hidden;
  background: #6c7480; /* Default fallback background */
}

.scope-assets .coin.btc {
  background: transparent;
}

.scope-assets .coin.usdt {
  background: transparent;
}

.scope-assets .coin.gt {
  background: transparent;
}

.scope-assets .coin.eth {
  background: transparent;
}

.scope-assets .coin.aster {
  background: transparent;
}

.scope-assets .coin.okb {
  background: transparent;
}

.scope-assets .main-name {
  font-size: var(--font-size-lg); /* 15px - 缩小字体 */
  font-weight: 800;
  line-height: 1.1;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.scope-assets .name-col {
  flex: 1;
  min-width: 0;
}

.scope-assets .sub-amt {
  margin-top: 6px;
  font-size: var(--font-size-md); /* 13px - 标准正文字体 */
  color: var(--sub);
}

.scope-assets .right-side {
  text-align: right;
}

.scope-assets .right-main {
  font-size: var(--font-size-lg); /* 15px - 缩小字体 */
  font-weight: 800;
  line-height: 1.1;
}

.scope-assets .right-sub {
  margin-top: 6px;
  font-size: var(--font-size-md); /* 13px - 标准正文字体 */
  color: var(--sub);
}

.scope-assets .right-sub.green {
  color: var(--green);
  font-weight: 700;
}

.scope-assets .right-sub.red {
  color: var(--red);
  font-weight: 700;
}
</style>
