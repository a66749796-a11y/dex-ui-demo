<!--
  PayConfirmSheet.vue — 多资产支付确认抽屉 (Alipay/WeChat Style)

  UX 基调 (参考支付宝 + 微信 + 区块链):
    - 底部滑入抽屉, 圆角顶, 70vh 高
    - 顶部: 链标识徽章 + 关闭 ×
    - 主区 (支付宝风格):
        ① 大号金额 (48px, 可切换 BTC/sats/¥)
        ② 收款方卡片 (头像圆 + 地址缩写/备注)
        ③ 资产 chip 行 (sats/BRC-20/Ordinals/Runes/NFT, 5 选 1)
        ④ 支付通道信息 (类比支付宝 "余额/银行卡", 但显示通道容量/剩余)
        ⑤ 网络费估算 (区块链特色, 预估 sats)
    - 底部: 渐变橙大按钮 "确认付款" + 🔐 Touch ID hint
    - 成功/失败态内嵌切换

  为什么不用 PaymentSheet.vue:
    PaymentSheet 是扫码后付款 (读 invoice), 被动; 这个是主动发起,
    需要选资产 + 手输金额/收款方.

  props:
    - open: 控制显示
    - asset: 'sats' | 'brc20' | 'ordinals' | 'runes' | 'nft' (初始选中)

  emits:
    - update:open
    - paid (result: { paymentId: string; asset: string; amount: number })
-->
<template>
  <transition name="pcs-fade">
    <div v-if="open" class="pcs-mask" @click.self="close">
      <transition name="pcs-slide" appear>
        <div class="pcs-sheet" @click.stop>
          <!-- 顶部: 关闭 + 链标识 -->
          <header class="pcs-head">
            <button class="pcs-close" @click="close" :aria-label="t('payConfirmSheet.close')">×</button>
            <div class="pcs-chain-badge">
              <span class="pcs-chain-bolt">⚡</span>
              <span class="pcs-chain-name">Lightning Pay</span>
            </div>
            <div class="pcs-spacer"></div>
          </header>

          <!-- 主态: 录入 -->
          <div v-if="phase === 'input'" class="pcs-body">
            <!-- ⓪ 扫码识别成功微提示 (1.8s 自动消失, 仅扫码场景) -->
            <Transition name="pcs-scan-flash">
              <div v-if="scanRecognized" class="pcs-scan-flash" role="status">
                <span class="pcs-scan-flash-tick">✓</span>
                <span class="pcs-scan-flash-text">{{ t('payConfirmSheet.scan_ok') }}</span>
                <span v-if="amountLocked" class="pcs-scan-flash-sub">{{ t('payConfirmSheet.scan_ok_sub') }}</span>
              </div>
            </Transition>

            <!-- ① 大金额 -->
            <div class="pcs-amount-card">
              <div class="pcs-amount-label">
                <span v-if="amountLocked" class="pcs-lock-badge">{{ t('payConfirmSheet.amount_locked_badge') }}</span>
                <span v-else>{{ t('payConfirmSheet.amount_label') }}</span>
              </div>
              <div class="pcs-amount-row">
                <span class="pcs-amount-symbol">{{ unitSymbol }}</span>
                <input
                  ref="amountInputRef"
                  v-model="amountText"
                  class="pcs-amount-input"
                  :class="{ 'pcs-amount-input-locked': amountLocked }"
                  type="text"
                  inputmode="decimal"
                  :placeholder="amountPlaceholder"
                  :readonly="amountLocked"
                  @input="onAmountInput"
                />
              </div>
              <div class="pcs-amount-sub">
                <span v-if="!amountLocked" @click="cycleUnit" class="pcs-unit-switch">
                  {{ unitSwitchText }} ⇌
                </span>
                <span class="pcs-amount-fiat">≈ ¥{{ formatFiat(fiatValue) }}</span>
              </div>
            </div>

            <!-- ①.5 余额不足警示 (支付宝式: 正常态隐藏, 仅不足时大红显示) -->
            <div v-if="insufficientBalance" class="pcs-warn-banner">
              <span class="pcs-warn-icon">⚠️</span>
              <span class="pcs-warn-text">
                {{ t('payConfirmSheet.warn_insufficient', { diff: formatSats(amountSat - totalBalance) }) }}
                <span class="pcs-warn-sub">{{ t('payConfirmSheet.warn_available', { total: formatSats(totalBalance) }) }}</span>
              </span>
            </div>

            <!-- ② 收款方 -->
            <div class="pcs-payee">
              <div class="pcs-payee-avatar" :style="{ background: payeeColor }">
                <img
                  v-if="props.payeeAvatar && !avatarImgErr"
                  :src="props.payeeAvatar"
                  :alt="payeeName"
                  class="pcs-payee-avatar-img"
                  @error="avatarImgErr = true"
                />
                <span v-else>{{ payeeInitial }}</span>
              </div>
              <div class="pcs-payee-info">
                <div class="pcs-payee-name">{{ payeeName }}</div>
                <div class="pcs-payee-addr">{{ payeeAddrShort }}</div>
              </div>
              <button v-if="!amountLocked" class="pcs-payee-edit" @click="editPayee">{{ t('payConfirmSheet.payee_edit') }}</button>
              <span v-else class="pcs-payee-verified">{{ t('payConfirmSheet.payee_verified') }}</span>
            </div>

            <!-- ②.5 备注 (仅扫码 invoice 带 memo 时显示) -->
            <div v-if="parsedMemo" class="pcs-memo-row">
              <span class="pcs-memo-icon">📝</span>
              <span class="pcs-memo-text">{{ parsedMemo }}</span>
            </div>

            <!-- ③ 付款方式 1 行入口 (点展开子弹层选择, 微信支付宝式) -->
            <button
              type="button"
              class="pcs-pay-method-row"
              :class="{ 'pcs-pay-method-warn': selectedAssetInfo.disabled }"
              @click="assetPickerOpen = true"
            >
              <span
                class="pcs-pm-icon"
                :style="{ background: selectedAssetInfo.color + '1F', borderColor: selectedAssetInfo.color + '33' }"
              >{{ selectedAssetInfo.icon }}</span>
              <span class="pcs-pm-main">
                <span class="pcs-pm-label">{{ t('payConfirmSheet.pay_method') }}</span>
                <span class="pcs-pm-name">
                  {{ selectedAssetInfo.name }}
                  <span class="pcs-pm-sub">· {{ selectedAssetInfo.sub }}</span>
                </span>
              </span>
              <span class="pcs-pm-chev">›</span>
            </button>


            <!-- ⑤ 确认按钮 -->
            <button
              class="pcs-confirm-btn"
              :class="{ 'pcs-confirm-btn-warn': insufficientBalance }"
              :disabled="!canPay"
              @click="onConfirm"
            >
              <span class="pcs-confirm-lock">{{ insufficientBalance ? '⚠️' : '🔐' }}</span>
              <span class="pcs-confirm-text">
                <template v-if="insufficientBalance">{{ t('payConfirmSheet.confirm_insufficient', { diff: formatSats(amountSat - totalBalance) }) }}</template>
                <template v-else-if="canPay">{{ t('payConfirmSheet.confirm_pay_now', { unit: unitSymbol, amount: amountText || '0' }) }}</template>
                <template v-else>{{ t('payConfirmSheet.confirm_enter_amount') }}</template>
              </span>
            </button>

            <!-- 底部技术详情 1 行入口 (点展开 bottom-sheet 看通道路径/多签/网络费) -->
            <button type="button" class="pcs-tech-link" @click="channelDetailOpen = true">
              <span class="pcs-tech-icon">🛡</span>
              <span class="pcs-tech-text">{{ t('payConfirmSheet.tech_title') }}</span>
              <span class="pcs-tech-more">{{ t('payConfirmSheet.tech_more') }}</span>
            </button>

            <!-- 子弹层 A: 付款方式选择 (资产列表) -->
            <div
              v-if="assetPickerOpen"
              class="pcs-subsheet-mask"
              @click.self="assetPickerOpen = false"
            >
              <div class="pcs-subsheet">
                <header class="pcs-subsheet-head">
                  <span class="pcs-subsheet-title">{{ t('payConfirmSheet.asset_picker_title') }}</span>
                  <button class="pcs-subsheet-close" @click="assetPickerOpen = false" :aria-label="t('payConfirmSheet.close')">×</button>
                </header>
                <div v-if="allowedAssets && allowedAssets.length > 0" class="pcs-subsheet-tip">
                  {{ t('payConfirmSheet.merchant_accepts', { n: allowedAssets.length }) }}
                </div>
                <ul class="pcs-asset-list">
                  <li
                    v-for="a in visibleAssets"
                    :key="a.id"
                    class="pcs-asset-item"
                    :class="{
                      active: selectedAsset === a.id,
                      disabled: isAssetDisabled(a.id),
                      'no-balance': !assetMeta(a.id).hasBalance && !isAssetDisabled(a.id),
                    }"
                    @click="isAssetDisabled(a.id) ? null : (selectedAsset = a.id, assetPickerOpen = false)"
                  >
                    <span
                      class="pcs-ai-icon"
                      :style="{ background: a.color + '1F', borderColor: a.color + '33' }"
                    >{{ a.icon }}</span>
                    <span class="pcs-ai-main">
                      <span class="pcs-ai-name">{{ a.label }}</span>
                      <span class="pcs-ai-sub">
                        <template v-if="isAssetDisabled(a.id)">{{ t('payConfirmSheet.merchant_not_accept') }}</template>
                        <template v-else>{{ assetMeta(a.id).label }}</template>
                      </span>
                    </span>
                    <span class="pcs-ai-radio" :class="{ checked: selectedAsset === a.id }">
                      <span v-if="selectedAsset === a.id" class="pcs-ai-dot">✓</span>
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <!-- 子弹层 B: 技术详情 (通道路径/签名/安全) -->
            <div
              v-if="channelDetailOpen"
              class="pcs-subsheet-mask"
              @click.self="channelDetailOpen = false"
            >
              <div class="pcs-subsheet">
                <header class="pcs-subsheet-head">
                  <span class="pcs-subsheet-title">{{ t('payConfirmSheet.tech_detail_title') }}</span>
                  <button class="pcs-subsheet-close" @click="channelDetailOpen = false" :aria-label="t('payConfirmSheet.close')">×</button>
                </header>
                <div class="pcs-channel-detail">
                  <div class="pcs-channel-row">
                    <span class="pcs-channel-icon">⚡</span>
                    <span class="pcs-channel-label">{{ t('payConfirmSheet.channel_type_label') }}</span>
                    <span class="pcs-channel-value">{{ t('payConfirmSheet.channel_type_val') }}</span>
                  </div>
                  <div class="pcs-channel-row">
                    <span class="pcs-channel-icon">🔗</span>
                    <span class="pcs-channel-label">{{ t('payConfirmSheet.channel_path_label') }}</span>
                    <span class="pcs-channel-value">{{ t('payConfirmSheet.channel_path_val', { n: currentValidators }) }}</span>
                  </div>
                  <div class="pcs-channel-row">
                    <span class="pcs-channel-icon">💰</span>
                    <span class="pcs-channel-label">{{ t('payConfirmSheet.network_fee_label') }}</span>
                    <span class="pcs-channel-value">{{ networkFeeSat }} sat</span>
                  </div>
                  <div class="pcs-channel-row">
                    <span class="pcs-channel-icon">🔒</span>
                    <span class="pcs-channel-label">{{ t('payConfirmSheet.sign_method_label') }}</span>
                    <span class="pcs-channel-value">{{ t('payConfirmSheet.sign_method_val') }}</span>
                  </div>
                  <div class="pcs-channel-row">
                    <span class="pcs-channel-icon">🔐</span>
                    <span class="pcs-channel-label">{{ t('payConfirmSheet.custody_label') }}</span>
                    <span class="pcs-channel-value">演示数据 · 不代表真实资金状态</span>
                  </div>
                </div>
                <div class="pcs-subsheet-footer">
                  <button class="pcs-subsheet-safety-link" @click="goSafety">{{ t('payConfirmSheet.safety_link') }}</button>
                </div>
              </div>
            </div>
          </div>

          <!-- w96 · PIN 验证态 (跟支付宝/微信"输入支付密码"页对齐) -->
          <div v-else-if="phase === 'verify'" class="pcs-body pcs-verify-body">
            <!-- 返回 input (类似 iOS 导航栏左上 ‹) -->
            <button
              type="button"
              class="pcs-verify-back"
              @click="cancelVerify"
              :aria-label="t('payConfirmSheet.verify_back')"
            >‹</button>

            <!-- 标题 + 金额 + 收款方 (紧凑版, 让 PIN 键盘占主视觉) -->
            <div class="pcs-verify-title">{{ t('payConfirmSheet.verify_title') }}</div>
            <div class="pcs-verify-amount">
              <span class="pcs-verify-amount-sym">{{ unitSymbol }}</span>{{ amountText }}
            </div>
            <div class="pcs-verify-to">
              {{ t('payConfirmSheet.paying_to') }} <strong>{{ payeeName }}</strong>
            </div>

            <!-- 6 格 PIN 显示 -->
            <div class="pcs-pin-cells" :class="{ 'pcs-pin-shake': pinError }" role="status">
              <span
                v-for="i in 6"
                :key="i"
                class="pcs-pin-cell"
                :class="{ 'pcs-pin-cell-filled': pinInput.length >= i }"
              >
                <span v-if="pinInput.length >= i" class="pcs-pin-dot"></span>
              </span>
            </div>

            <!-- 错误提示 (shake 过程中同步显示) -->
            <div class="pcs-pin-hint" :class="{ 'pcs-pin-hint-err': pinError }">
              <template v-if="pinError">
                {{ t('payConfirmSheet.pin_error', { left: PIN_MAX_RETRIES - pinRetries }) }}
              </template>
              <template v-else>
                {{ t('payConfirmSheet.pin_hint') }}
              </template>
            </div>

            <!-- 数字键盘 3x4 (跟支付宝/微信一致) -->
            <div class="pcs-pin-keypad" role="group" :aria-label="t('payConfirmSheet.pin_keypad_aria')">
              <button
                v-for="(k, i) in PIN_KEYPAD"
                :key="i"
                type="button"
                class="pcs-pin-key"
                :class="{ 'pcs-pin-key-placeholder': !k, 'pcs-pin-key-back': k === '⌫' }"
                :disabled="!k"
                @click="onPinKey(k)"
                :aria-label="k === '⌫' ? t('payConfirmSheet.pin_backspace') : k"
              >{{ k }}</button>
            </div>
          </div>

          <!-- 加载态: 极简化 (大圆环 + "正在付款" + 金额 + 微缩 9 dots) -->
          <div v-else-if="phase === 'loading'" class="pcs-body pcs-loading-body">
            <!-- 大旋转圆环 (微信支付宝式, 主视觉只有这一个) -->
            <div class="pcs-loading-circle">
              <svg viewBox="0 0 60 60" class="pcs-loading-spinner">
                <circle cx="30" cy="30" r="26" fill="none" stroke="rgba(247,147,26,0.15)" stroke-width="3"/>
                <circle
                  cx="30" cy="30" r="26" fill="none"
                  stroke="#F7931A" stroke-width="3" stroke-linecap="round"
                  stroke-dasharray="60 200"
                  class="pcs-loading-spin-arc"
                />
              </svg>
            </div>

            <!-- 文字 + 金额 -->
            <div class="pcs-loading-text">{{ t('payConfirmSheet.paying') }}</div>
            <div class="pcs-loading-amount-min">
              <span class="pcs-loading-amount-sym">{{ unitSymbol }}</span>{{ amountText }}
            </div>
            <div class="pcs-loading-to-min">
              {{ t('payConfirmSheet.paying_to') }} <strong>{{ payeeName }}</strong>
            </div>

            <!-- 微缩 9 dots 小条 (保留 demo 特色, 视觉占比 < 10%) -->
            <div class="pcs-loading-mini-dots" :aria-label="t('payConfirmSheet.sig_aria')">
              <span
                v-for="i in 9"
                :key="i"
                class="pcs-mini-dot"
                :class="{ 'pcs-mini-dot-done': signedCount >= i }"
              ></span>
            </div>
            <div class="pcs-loading-mini-label">
              {{ t('payConfirmSheet.sig_progress', { n: signedCount }) }}
            </div>
          </div>

          <!-- 成功态: 极简 (✓ 圆 + 付款成功 + 大金额 + 收款方 + L1 锚定 mini + 双按钮) -->
          <div v-else-if="phase === 'success'" class="pcs-body pcs-success-body">
            <div class="pcs-ok-circle pcs-ok-circle-pop">
              <svg viewBox="0 0 52 52" class="pcs-ok-check">
                <circle cx="26" cy="26" r="24" fill="none" stroke="#19C37D" stroke-width="3"/>
                <path d="M14 27l9 9 17-19" fill="none" stroke="#19C37D" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <div class="pcs-phase-title pcs-ok">{{ t('payConfirmSheet.pay_success') }}</div>

            <!-- [SAFETY-NEUTERED] 原"返 X sats 已发放"返现彩蛋承诺不存在的入账; 纯 UI 展示版桩为 0, 此 chip 不再渲染 (示意, 不实际入账). -->
            <Transition name="pcs-reward">
              <div v-if="rewardSats > 0 && rewardVisible" class="pcs-reward-chip" role="status">
                <span class="pcs-reward-icon">✨</span>
                <span class="pcs-reward-text">演示彩蛋 · 示意, 不实际入账</span>
              </div>
            </Transition>

            <!-- 金额滚动 -->
            <div class="pcs-amount-success">
              <span class="pcs-amount-success-sym">{{ unitSymbol }}</span>{{ formatFiat(displayedAmount) }}
            </div>
            <div class="pcs-success-to">
              <span class="pcs-success-arrow">→</span>
              {{ payeeName }}
            </div>

            <!-- L1 锚定 mini 状态 (1 行 + 细进度条, 保留 L2→L1 锚定特色) -->
            <button
              type="button"
              class="pcs-anchor-mini"
              :data-phase="anchorStatus?.phase ?? 'pending'"
              @click="successDetailOpen = true"
              :title="t('payConfirmSheet.view_success_detail_title')"
            >
              <span class="pcs-anchor-mini-status">
                <template v-if="!anchorStatus || anchorStatus.phase === 'pending'">
                  <span class="pcs-ap-dot pcs-ap-dot-pending"></span>
                  {{ t('payConfirmSheet.l1_anchoring') }}
                </template>
                <template v-else-if="anchorStatus.phase === 'confirming'">
                  <span class="pcs-ap-dot pcs-ap-dot-confirming"></span>
                  {{ t('payConfirmSheet.l1_confirming', { n: anchorStatus.confirmations, total: anchorStatus.targetConfirmations }) }}
                </template>
                <template v-else>
                  <span class="pcs-ap-dot pcs-ap-dot-done">✓</span>
                  {{ t('payConfirmSheet.l1_confirmed') }}
                </template>
              </span>
              <span class="pcs-anchor-mini-bar">
                <span
                  class="pcs-anchor-mini-fill"
                  :style="{ width: anchorProgressPct + '%' }"
                ></span>
              </span>
              <span class="pcs-anchor-mini-chev">›</span>
            </button>

            <!-- 主副按钮 -->
            <div class="pcs-success-actions">
              <button class="pcs-view-btn" @click="successDetailOpen = true">{{ t('payConfirmSheet.view_detail') }}</button>
              <button class="pcs-done-btn pcs-done-btn-v2" @click="close">{{ t('payConfirmSheet.done') }}</button>
            </div>

            <!-- 子弹层: 付款详情 (timeline / 凭证 / L1 tx, 默认收起, 点 "查看详情"展开) -->
            <div
              v-if="successDetailOpen"
              class="pcs-subsheet-mask"
              @click.self="successDetailOpen = false"
            >
              <div class="pcs-subsheet">
                <header class="pcs-subsheet-head">
                  <span class="pcs-subsheet-title">{{ t('payConfirmSheet.success_detail_title') }}</span>
                  <button class="pcs-subsheet-close" @click="successDetailOpen = false" :aria-label="t('payConfirmSheet.close')">×</button>
                </header>

                <!-- L1 锚定进度条 (大版) -->
                <div class="pcs-detail-section">
                  <div class="pcs-anchor-progress" :data-phase="anchorStatus?.phase ?? 'pending'">
                    <div class="pcs-anchor-progress-label">
                      <span class="pcs-anchor-progress-text">
                        <template v-if="!anchorStatus || anchorStatus.phase === 'pending'">
                          <span class="pcs-ap-dot pcs-ap-dot-pending"></span>
                          {{ t('payConfirmSheet.l1_anchoring') }}
                        </template>
                        <template v-else-if="anchorStatus.phase === 'confirming'">
                          <span class="pcs-ap-dot pcs-ap-dot-confirming"></span>
                          {{ t('payConfirmSheet.l1_confirming_detail') }}
                        </template>
                        <template v-else>
                          <span class="pcs-ap-dot pcs-ap-dot-done">✓</span>
                          {{ t('payConfirmSheet.l1_confirmed') }}
                        </template>
                      </span>
                      <span class="pcs-anchor-progress-pct">{{ anchorProgressPct }}%</span>
                    </div>
                    <div class="pcs-anchor-progress-bar">
                      <div
                        class="pcs-anchor-progress-fill"
                        :style="{ width: anchorProgressPct + '%' }"
                      ></div>
                    </div>
                  </div>
                </div>

                <!-- 3 行状态轨迹 -->
                <div class="pcs-detail-section pcs-success-timeline">
                  <div class="pcs-st-item pcs-st-done">
                    <span class="pcs-st-icon">✓</span>
                    <span class="pcs-st-title">{{ t('payConfirmSheet.st_validator_sig', { n: currentValidators }) }}</span>
                    <span class="pcs-st-time">&lt; 1s</span>
                  </div>
                  <div class="pcs-st-item pcs-st-done">
                    <span class="pcs-st-icon">✓</span>
                    <span class="pcs-st-title">{{ t('payConfirmSheet.st_l2_inchannel') }}</span>
                    <span class="pcs-st-time">{{ t('payConfirmSheet.st_instant') }}</span>
                  </div>
                  <div
                    class="pcs-st-item"
                    :class="{
                      'pcs-st-done': anchorStatus?.phase === 'confirmed',
                      'pcs-st-confirming': anchorStatus?.phase === 'confirming',
                      'pcs-st-pending': !anchorStatus || anchorStatus.phase === 'pending',
                    }"
                  >
                    <span v-if="anchorStatus?.phase === 'confirmed'" class="pcs-st-icon">✓</span>
                    <span v-else-if="anchorStatus?.phase === 'confirming'" class="pcs-st-icon pcs-st-spin">↻</span>
                    <span v-else class="pcs-st-icon pcs-st-pulse"></span>

                    <span class="pcs-st-title">
                      <template v-if="anchorStatus?.phase === 'confirmed'">
                        {{ t('payConfirmSheet.l1_anchored_block', { n: anchorStatus.blockHeight?.toLocaleString('en-US') ?? '?' }) }}
                      </template>
                      <template v-else-if="anchorStatus?.phase === 'confirming'">
                        {{ t('payConfirmSheet.l1_packed_waiting', { n: anchorStatus.blockHeight?.toLocaleString('en-US') ?? '?' }) }}
                      </template>
                      <template v-else>
                        {{ t('payConfirmSheet.l1_anchoring') }}
                      </template>
                    </span>

                    <span class="pcs-st-time">
                      <template v-if="anchorStatus?.phase === 'confirmed'">
                        {{ formatElapsed(anchorStatus.elapsedMs) }}
                      </template>
                      <template v-else-if="anchorStatus?.phase === 'confirming'">
                        {{ anchorStatus.confirmations }}/{{ anchorStatus.targetConfirmations }}
                      </template>
                      <template v-else>
                        {{ t('payConfirmSheet.waited_sec', { n: Math.floor(anchorElapsedSec) }) }}
                      </template>
                    </span>
                  </div>
                </div>

                <!-- L1 tx 链接 (confirming+ 才显示) -->
                <div
                  v-if="anchorStatus && anchorStatus.btcTxId"
                  class="pcs-detail-section pcs-anchor-tx"
                  :class="{ 'pcs-anchor-tx-done': anchorStatus.phase === 'confirmed' }"
                >
                  <span class="pcs-anchor-tx-label">L1 tx</span>
                  <code class="pcs-anchor-tx-hash">{{ shortId(anchorStatus.btcTxId) }}</code>
                  <button class="pcs-anchor-tx-view" @click="onViewAnchor">
                    {{ t('payConfirmSheet.view_arrow') }}
                  </button>
                </div>

                <!-- 凭证号 -->
                <div class="pcs-detail-section pcs-payid">
                  <span class="pcs-payid-label">{{ t('payConfirmSheet.payid_label') }}</span>
                  <code class="pcs-payid-code">{{ shortId(resultId) }}</code>
                  <button class="pcs-payid-copy" @click="copyId">{{ t('payConfirmSheet.copy') }}</button>
                </div>

                <div class="pcs-subsheet-footer">
                  <button class="pcs-subsheet-safety-link" @click="onViewReceipt">{{ t('payConfirmSheet.goto_history') }}</button>
                </div>
              </div>
            </div>
          </div>

          <!-- 失败态 · 极简化 (大 emoji + 标题 + 描述 + 首条建议 + 双按钮) -->
          <div
            v-else-if="phase === 'error'"
            class="pcs-body pcs-error-body"
            :data-cat="errorInfo.category"
            :style="{ '--pcs-err-accent': errorInfo.accentColor }"
          >
            <div class="pcs-err-emoji">{{ errorInfo.emoji }}</div>
            <div class="pcs-err-title">{{ errorInfo.title }}</div>
            <div class="pcs-err-desc">{{ errorInfo.desc }}</div>

            <!-- 首条建议 inline (微信式: 不堆 list, 只显示最关键的一条) -->
            <div v-if="errorInfo.suggestions.length > 0" class="pcs-err-hint">
              <span class="pcs-err-hint-icon">💡</span>
              <span class="pcs-err-hint-text">{{ errorInfo.suggestions[0] }}</span>
            </div>

            <!-- 操作按钮 -->
            <div class="pcs-action-row">
              <button class="pcs-retry-btn pcs-err-primary" @click="dispatchErrAction">
                {{ errorInfo.primaryLabel }}
              </button>
              <button class="pcs-cancel-btn" @click="close">{{ t('payConfirmSheet.close') }}</button>
            </div>

            <!-- "更多建议 / 技术详情 ›" 1 行入口 (有更多建议或 errorMessage 时才显示) -->
            <button
              v-if="errorInfo.suggestions.length > 1 || errorMessage"
              type="button"
              class="pcs-err-more-link"
              @click="errorDetailOpen = true"
            >
              <span v-if="errorInfo.suggestions.length > 1">
                {{ t('payConfirmSheet.more_suggestions', { n: errorInfo.suggestions.length - 1 }) }}
              </span>
              <span v-else>{{ t('payConfirmSheet.tech_detail_title') }}</span>
              <span class="pcs-err-more-chev">›</span>
            </button>

            <!-- 子弹层: 完整建议 + 技术详情 -->
            <div
              v-if="errorDetailOpen"
              class="pcs-subsheet-mask"
              @click.self="errorDetailOpen = false"
            >
              <div class="pcs-subsheet">
                <header class="pcs-subsheet-head">
                  <span class="pcs-subsheet-title">{{ t('payConfirmSheet.suggestion_detail_title') }}</span>
                  <button class="pcs-subsheet-close" @click="errorDetailOpen = false" :aria-label="t('payConfirmSheet.close')">×</button>
                </header>

                <!-- 全部建议 -->
                <div v-if="errorInfo.suggestions.length > 0" class="pcs-detail-section">
                  <div class="pcs-detail-section-title">
                    <span class="pcs-err-tips-icon">💡</span>
                    {{ t('payConfirmSheet.suggestion_header') }}
                  </div>
                  <ul class="pcs-err-tips-list">
                    <li v-for="(s, i) in errorInfo.suggestions" :key="i">{{ s }}</li>
                  </ul>
                </div>

                <!-- 技术详情 (开发者调试) -->
                <div v-if="errorMessage" class="pcs-detail-section">
                  <div class="pcs-detail-section-title">
                    <span>🔧</span>
                    {{ t('payConfirmSheet.tech_detail_title') }}
                  </div>
                  <code class="pcs-err-tech-code">{{ errorMessage }}</code>
                </div>
              </div>
            </div>
          </div>
        </div>
      </transition>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useChannelStore, type AnchorStatus } from '../stores/useChannelStore'
import { usePriceStore } from '../stores/usePriceStore'
import { toast } from '../stores/useToastStore'
import { useT } from '@/i18n'

const { t } = useT()
// [SAFETY-NEUTERED] 商户收款推送(useMerchantPushChannel / publishOrderPaid)已移除 —— 纯 UI 展示版不含商户收款闭环。
import { classifyPayError } from '../utils/payError'
import { parseInvoice as parseInvoiceUri } from '../utils/payInvoice'
import { vibrate, VIBRATE_PATTERNS } from '../utils/vibrate'
import { needsAuth as computeNeedsAuth, verifyPin, appendPinDigit, PIN_KEYPAD } from '../utils/pinVerify'
// [SAFETY-NEUTERED] computeReward(返现彩蛋)已移除 —— 纯 UI 展示版不承诺任何返现入账.

type AssetId = 'sats' | 'brc20' | 'ordinals' | 'runes' | 'nft'
// w96 · verify = PIN 密码验证 phase, 跟支付宝/微信"输入支付密码"步骤对齐
type Phase = 'input' | 'verify' | 'loading' | 'success' | 'error'

const props = defineProps<{
  open: boolean
  asset?: AssetId
  /** 可选 ‧ 预填收款方地址 / 商户 ID */
  payee?: string
  /** 可选 ‧ 商户名 */
  payeeName?: string
  /** 可选 · 商户头像/Logo URL (有则显图片, 无则 fallback 首字母渐变圆); w95 · 支付宝/微信式官方感 */
  payeeAvatar?: string
  /**
   * 可选 · 扫码得到的 invoice URI. 存在时自动解析:
   *   - 金额 amt=N: 预填并锁定 (显示"商户指定金额")
   *   - 商户 m=mh-xxx: 收款方显示商户名
   *   - 资产 assets=csv: 资产 chip 只渲染允许的集合
   *   - 备注 memo=...: 额外显示 memo 行
   * 格式参考: dex:l2:m=mh-xxx&qr=qr-xxx&amt=8500&assets=btc,brc20&memo=咖啡
   *          dex:l2:recv-12345?amt=100&addr=bc1q...
   *          dex:l2:pay:v1?a=N&r=addr&as=asset (主动发起构造, 不锁金额)
   */
  invoice?: string
  /**
   * w96 · 是否需要支付密码验证 (跟支付宝/微信对齐). 默认 false, demo 直接放行.
   * 真实场景可由钱包/商户配置按 "首次/大额/每次" 开启.
   */
  requireAuth?: boolean
  /**
   * w96 · 免密额度阈值 (单位 sats). 金额低于此值即使 requireAuth=true 也直接放行.
   * 默认 0 (所有金额都要验证); 设置为 100000 约等于微信"小额免密 1000 元".
   */
  authThreshold?: number
  /**
   * w96 · 期望的 PIN. 调用方配 PIN 才校验; 不传 → 不走 PIN 验证 (等同 requireAuth=false).
   * 不再用默认 '123456' demo PIN (会让任意输入 123456 通过).
   */
  expectedPin?: string
}>()

const emit = defineEmits<{
  (e: 'update:open', v: boolean): void
  (e: 'paid', result: { paymentId: string; asset: AssetId; amountSat: number }): void
}>()

const router = useRouter()
const route = useRoute()
const store = useChannelStore()

// ===== 资产可选项 =====
const assetOptions: { id: AssetId; label: string; icon: string; color: string }[] = [
  // w97 · 品牌色 (跟支付宝花呗蓝 / 余额宝绿 / 银行卡 Logo 同款视觉, 每个资产独立色圆圈)
  { id: 'sats',     label: 'sats',     icon: '⚡', color: '#F7931A' }, // Bitcoin 橙
  { id: 'brc20',    label: 'BRC-20',   icon: '🪙', color: '#F7931A' }, // BRC-20 Bitcoin 橙
  { id: 'ordinals', label: 'Ordinals', icon: '🖼', color: '#F7931A' }, // Ordinals Bitcoin 橙
  { id: 'runes',    label: 'Runes',    icon: 'ᚱ', color: '#19C37D' }, // Runes 协议绿
  { id: 'nft',      label: 'NFT',      icon: '🎨', color: '#707A8A' }, // NFT 中性灰
]

// ===== 状态 =====
const phase = ref<Phase>('input')
// w103-C · 资产选择记忆: 上次选什么资产, 下次默认同一个 (跟支付宝/微信付款一致)
const LAST_ASSET_KEY = 'pcs.lastAsset'
function readLastAsset(): AssetId | null {
  try {
    const v = localStorage.getItem(LAST_ASSET_KEY)
    if (v && (v === 'sats' || v === 'brc20' || v === 'ordinals' || v === 'runes' || v === 'nft')) return v as AssetId
  } catch { /* SSR / disabled storage */ }
  return null
}
const selectedAsset = ref<AssetId>(props.asset ?? readLastAsset() ?? 'sats')
const amountText = ref('')
const amountInputRef = ref<HTMLInputElement | null>(null)
const resultId = ref('')
const errorMessage = ref('')

// 扫码商户码 → 锁定金额 (用户不可改) + 限制可选资产 + 展示 memo/商户名
const amountLocked = ref(false)
const allowedAssets = ref<AssetId[] | null>(null) // null = 全部
const parsedMemo = ref('')
const invoiceMerchantId = ref('') // 从 invoice 解析出的 m=xxx
const invoicePayeeAddr = ref('')  // 从 invoice 解析出的 addr 或 r=xxx

// ===== v2 升级: 多签节点依次签名动画 (演示) + 金额到位滚动 =====
const signedCount = ref(0)
const displayedAmount = ref(0)
let signTimer: number | null = null
let amountRaf: number | null = null
// w103-A · 成功后 1.8s 自动关 sheet 计时器
let autoCloseTimer: number | null = null

/**
 * loading 阶段: 9 个签名点每 100ms 点亮一个, 总 900ms 完成.
 * 纯前端视觉反馈, 与任何后端进度无关 (演示).
 */
function startSignatureAnimation() {
  signedCount.value = 0
  if (signTimer) {
    clearInterval(signTimer)
    signTimer = null
  }
  signTimer = window.setInterval(() => {
    signedCount.value++
    if (signedCount.value >= 9) {
      if (signTimer) {
        clearInterval(signTimer)
        signTimer = null
      }
    }
  }, 100)
}

/**
 * success 阶段: 金额 0 → target 滚动 700ms (cubic ease-out), 数字故意缓出给用户"成功"感.
 */
function animateSuccessAmount(target: number) {
  if (amountRaf) {
    cancelAnimationFrame(amountRaf)
    amountRaf = null
  }
  const start = performance.now()
  const duration = 700
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration)
    const eased = 1 - Math.pow(1 - t, 3)
    displayedAmount.value = target * eased
    if (t < 1) {
      amountRaf = requestAnimationFrame(step)
    } else {
      displayedAmount.value = target
      amountRaf = null
    }
  }
  amountRaf = requestAnimationFrame(step)
}

function stopAnimations() {
  if (signTimer) {
    clearInterval(signTimer)
    signTimer = null
  }
  if (amountRaf) {
    cancelAnimationFrame(amountRaf)
    amountRaf = null
  }
  signedCount.value = 0
  displayedAmount.value = 0
  stopAnchorWatch()
}

// ===== v3 L1 锚定实时轮询 =====
const anchorStatus = ref<AnchorStatus | null>(null)
const anchorElapsedSec = ref(0) // 秒级滴答, 驱动 "已等待 Xs" 计数
let cancelAnchorWatch: (() => void) | null = null
let anchorTickTimer: number | null = null

/**
 * success 阶段调用: 订阅 store.watchAnchorStatus(paymentId),
 * 同时启动 1s 滴答更新 anchorElapsedSec, 直到 confirmed 或关闭.
 */
function startAnchorWatch(paymentId: string) {
  stopAnchorWatch()
  anchorElapsedSec.value = 0
  const startMs = Date.now()

  cancelAnchorWatch = store.watchAnchorStatus(paymentId, (s: AnchorStatus) => {
    anchorStatus.value = s
    if (s.phase === 'confirmed') {
      // confirmed 后停止秒级滴答, elapsedMs 已由 store 给出
      if (anchorTickTimer) {
        clearInterval(anchorTickTimer)
        anchorTickTimer = null
      }
    }
  })

  // 秒级滴答 (只在 pending 态显示 "已等待 Xs", 所以 confirmed 时停)
  anchorTickTimer = window.setInterval(() => {
    anchorElapsedSec.value = (Date.now() - startMs) / 1000
  }, 1000)
}

function stopAnchorWatch() {
  if (cancelAnchorWatch) {
    cancelAnchorWatch()
    cancelAnchorWatch = null
  }
  if (anchorTickTimer) {
    clearInterval(anchorTickTimer)
    anchorTickTimer = null
  }
  anchorStatus.value = null
  anchorElapsedSec.value = 0
}

/**
 * anchor 进度条百分比 (配合 CSS width transition 平滑过渡):
 *   pending     → 15%  (L2 已到账, L1 尚未打包)
 *   confirming  → 65%  (已打包, 等待 1 个 confirmation)
 *   confirmed   → 100% (锚定完成, 不可逆)
 */
const anchorProgressPct = computed(() => {
  const p = anchorStatus.value?.phase ?? 'pending'
  if (p === 'pending') return 15
  if (p === 'confirming') return 65
  return 100
})

/** 人类可读耗时 ('8.2s' / '1m 23s') */
function formatElapsed(ms: number): string {
  const s = Math.max(0, ms / 1000)
  if (s < 60) return `${s.toFixed(1)}s`
  const m = Math.floor(s / 60)
  const rem = Math.floor(s - m * 60)
  return `${m}m ${rem}s`
}

/** 点击 "查看 ↗" 跳区块浏览器 (demo 版 tx 都是 mock, 不会真有) */
function onViewAnchor() {
  const txId = anchorStatus.value?.btcTxId
  if (!txId) return
  if (txId.startsWith('mock-')) {
    toast.info(t('payConfirmSheet.toast_mock_tx'))
    return
  }
  // [SAFETY-SCRUBBED] 原跳真实 mempool.space/tx/{txId}, 改为占位 example.invalid.
  window.open(`https://example.invalid/tx/${txId}`, '_blank', 'noopener,noreferrer')
}

// BTC 法币价格 (CNY/BTC) — 取 priceStore.bySymbol('BTC').cny.
// [SAFETY-SCRUBBED] demo 版价格 store 不连真实行情源; 取不到时用 700_000 常量兜底.
const BTC_PRICE_FALLBACK_CNY = 700_000
const _priceStore = usePriceStore()
const BTC_PRICE_CNY = computed(() => {
  const v = _priceStore.bySymbol('BTC')?.cny
  return Number.isFinite(v) && (v as number) > 0 ? (v as number) : BTC_PRICE_FALLBACK_CNY
})

// 单位 (sats/BTC/¥ 循环切换)
type Unit = 'sats' | 'btc' | 'cny'
const unit = ref<Unit>('sats')
const unitSymbol = computed(() => unit.value === 'sats' ? '⚡ ' : unit.value === 'btc' ? '₿ ' : '¥ ')
const unitSwitchText = computed(() => {
  const next = unit.value === 'sats' ? 'BTC' : unit.value === 'btc' ? '¥' : 'sats'
  return t('payConfirmSheet.switch_unit_to', { unit: next })
})
const amountPlaceholder = computed(() => unit.value === 'sats' ? '0' : unit.value === 'btc' ? '0.00000000' : '0.00')

// ===== 解析 invoice (扫码得到的 dex:l2:... URI) =====
// 解析逻辑已抽到 utils/payInvoice (纯函数 + 单测覆盖).
// 这里只做 "纯结果 → ref 副作用" 的胶水.
function applyInvoice(raw: string) {
  const parsed = parseInvoiceUri(raw)
  if (!parsed.ok) return

  if (parsed.amountLocked && parsed.amountSat > 0) {
    amountText.value = String(parsed.amountSat)
    unit.value = 'sats' // 扫码金额永远按 sats (商户标的)
    amountLocked.value = true
  }

  if (parsed.merchantId) invoiceMerchantId.value = parsed.merchantId
  if (parsed.payeeAddr) invoicePayeeAddr.value = parsed.payeeAddr

  if (parsed.allowedAssets && parsed.allowedAssets.length > 0) {
    allowedAssets.value = parsed.allowedAssets
    // 当前选中不在允许集 → 切到第一个允许
    if (!parsed.allowedAssets.includes(selectedAsset.value)) {
      selectedAsset.value = parsed.allowedAssets[0]
    }
  }

  if (parsed.memo) parsedMemo.value = parsed.memo

  // 识别成功反馈: 顶部 chip 闪 1.8s + 短震动 (Android 真机感受 "扫码已识别")
  scanRecognized.value = true
  vibrate(VIBRATE_PATTERNS.scanRecognized)
  if (scanFlashTimer) clearTimeout(scanFlashTimer)
  scanFlashTimer = window.setTimeout(() => {
    scanRecognized.value = false
    scanFlashTimer = null
  }, 1800)
}

// ===== 打开时重置 + 解析 invoice =====
watch(() => [props.open, props.invoice] as const, ([open, invoice]) => {
  if (!open) {
    stopAnimations()
    // 关 Sheet 时清 sub-sheet 状态 (用 isFromPopstate 阻止 watch 自动 history.back, 因为大 Sheet 已关)
    if (anySubSheetOpen.value) {
      isFromPopstate = true
      assetPickerOpen.value = false
      channelDetailOpen.value = false
      successDetailOpen.value = false
      errorDetailOpen.value = false
    }
    // w96 · 关 Sheet 时清 PIN state (避免下次打开残留上次错误次数/半输入)
    pinInput.value = ''
    pinError.value = false
    pinRetries.value = 0
    // w98 · 清 reward chip state + timer (防 setTimeout 泄漏)
    if (rewardTimer) {
      clearTimeout(rewardTimer)
      rewardTimer = null
    }
    rewardSats.value = 0
    rewardVisible.value = false
    return
  }
  phase.value = 'input'
  if (props.asset) selectedAsset.value = props.asset
  amountText.value = ''
  resultId.value = ''
  errorMessage.value = ''
  amountLocked.value = false
  allowedAssets.value = null
  parsedMemo.value = ''
  invoiceMerchantId.value = ''
  invoicePayeeAddr.value = ''
  stopAnimations()
  if (typeof invoice === 'string' && invoice) {
    applyInvoice(invoice)
  }
  nextTick(() => {
    // 金额锁定时焦点在确认按钮更顺 (不自动聚焦 input)
    if (!amountLocked.value) amountInputRef.value?.focus()
  })
})

// ===== 金额换算 (sats 为底) =====
const amountSat = computed<number>(() => {
  const n = Number(amountText.value.replace(/,/g, ''))
  if (!isFinite(n) || n <= 0) return 0
  if (unit.value === 'sats') return Math.floor(n)
  if (unit.value === 'btc') return Math.floor(n * 100_000_000)
  // cny → 按 BTC 价反算 sats
  const sats = (n / BTC_PRICE_CNY.value) * 100_000_000
  return Math.floor(sats)
})

const fiatValue = computed<number>(() => {
  return (amountSat.value / 100_000_000) * BTC_PRICE_CNY.value
})

function cycleUnit() {
  const order: Unit[] = ['sats', 'btc', 'cny']
  const idx = order.indexOf(unit.value)
  unit.value = order[(idx + 1) % order.length]
}

function onAmountInput(e: Event) {
  const v = (e.target as HTMLInputElement).value
  // 只留数字和一个小数点
  const cleaned = v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
  amountText.value = cleaned
}

// ===== 收款方 =====
// 优先级: props.payeeName > invoice 商户 ID > 默认
const payeeName = computed(() => {
  if (props.payeeName) return props.payeeName
  if (invoiceMerchantId.value) return t('payConfirmSheet.payee_default_merchant', { short: invoiceMerchantId.value.slice(0, 10) })
  if (invoicePayeeAddr.value) return t('payConfirmSheet.payee_receiver')
  return t('payConfirmSheet.payee_default')
})
const payeeAddr = computed(() => {
  if (invoicePayeeAddr.value) return invoicePayeeAddr.value
  if (invoiceMerchantId.value) return invoiceMerchantId.value
  // 删 'bc1p...demo' fallback (会让用户误以为是真地址), 改为 i18n '未知收款方' 占位.
  return props.payee ?? t('payConfirmSheet.payee_default')
})
const payeeAddrShort = computed(() => {
  const a = payeeAddr.value
  if (a.length < 18) return a
  return a.slice(0, 8) + '...' + a.slice(-6)
})
// 资产卡全部展示 (不接受的通过 isAssetDisabled 灰掉 + "商户不接受" 副标)
// 这样用户能看到全貌, 而不是被悄悄过滤掉某些选项
const visibleAssets = computed(() => assetOptions)
const payeeInitial = computed(() => payeeName.value.charAt(0).toUpperCase())
// w95 · 商户头像图片加载失败时回退首字母 (CDN 挂/404 都不影响体验)
const avatarImgErr = ref(false)
watch(() => props.payeeAvatar, () => { avatarImgErr.value = false })
const payeeColor = computed(() => {
  // 按地址/名字 hash 生成稳定渐变
  const hash = [...payeeName.value].reduce((a, c) => a + c.charCodeAt(0), 0)
  const hues: [number, number][] = [
    [200, 260], // 蓝→紫
    [20, 45],   // 橙 (Bitcoin)
    [140, 180], // 绿→青
    [320, 350], // 粉红
  ]
  const pair = hues[hash % hues.length]
  return `linear-gradient(135deg, hsl(${pair[0]}, 70%, 55%), hsl(${pair[1]}, 70%, 60%))`
})

function editPayee() {
  toast.info(t('payConfirmSheet.toast_edit_payee_tip'))
}

// ===== 通道/网络费 =====
const currentValidators = computed(() => store.activeValidatorCount ?? 9)
const networkFeeSat = computed(() => {
  // 通道内转账网络费 ≈ 0 (链下), 只收节点撮合费 ~1 sat (演示)
  // 如果金额 > 100k sats → 费率 0.001% 按比例
  const base = 1
  return Math.max(base, Math.floor(amountSat.value * 0.00001))
})

// ===== v2 input: 通道余额 + 余额不足校验 =====
/** 通道内可用余额 (sats). 聚合 fungible 资产, 不含 NFT/Ordinals */
const totalBalance = computed(() => store.totalBalanceSat ?? 0)

/** 余额不足判定 (仅 sats/brc20/runes 等 fungible; NFT/Ordinals 是非 fungible 不走余额) */
const insufficientBalance = computed(() => {
  if (selectedAsset.value === 'ordinals' || selectedAsset.value === 'nft') return false
  return amountSat.value > 0 && amountSat.value > totalBalance.value
})

// 余额不足从 false → true 时短震一下 (用户输入金额超过余额, 立即反馈)
watch(insufficientBalance, (now, prev) => {
  if (now && !prev) vibrate(VIBRATE_PATTERNS.insufficientBalance)
})

/** 通道技术详情 bottom-sheet (原 inline 折叠卡, 现抽到主屏外部) */
const channelDetailOpen = ref(false)
/** 付款方式选择 bottom-sheet (原 6 张资产竖排, 现 1 行入口 + 点开选) */
const assetPickerOpen = ref(false)
/** 成功态付款详情 bottom-sheet (L1 锚定/状态轨迹/凭证/L1 tx, 默认收起) */
const successDetailOpen = ref(false)
/** 失败态额外建议 + 技术详情 bottom-sheet (默认收起) */
const errorDetailOpen = ref(false)

// w96 · PIN 验证 state
const pinInput = ref('')
const pinError = ref(false)
const pinRetries = ref(0)
const PIN_MAX_RETRIES = 3

// w98 · 返现彩蛋 state (success phase 切换时计算, 3s 后 chip 自动淡出)
const rewardSats = ref(0)
const rewardVisible = ref(false)
let rewardTimer: number | null = null

/**
 * w96 · PIN 键盘处理. 数字累积到 6 位自动校验, 错误 shake+清空, 正确走 executePay.
 * key 取值:
 *   - '0'-'9': 累加到 pinInput
 *   - '⌫': 退一位
 *   - '': 占位空键 (跟 '0' 左右对齐), 不触发任何事
 */
function onPinKey(key: string) {
  if (!key) return
  if (phase.value !== 'verify') return
  // 清错误态 (重新输入代表放弃上次错误)
  if (pinError.value) pinError.value = false
  // 状态转换委托给 utils/pinVerify (单源, 便于单测)
  const next = appendPinDigit(pinInput.value, key)
  if (next === pinInput.value) return
  pinInput.value = next
  vibrate(10)
  if (pinInput.value.length === 6) {
    // 没传 expectedPin (调用方未配 PIN) → 不走假 '123456' demo, 直接放行 (相当于 requireAuth=false 语义).
    // 设了 PIN 则严格比对; 比对失败走 shake/重试流程.
    const expected = props.expectedPin
    if (!expected || verifyPin(pinInput.value, expected)) {
      // 通过: 确认震动 + 走 loading
      vibrate(VIBRATE_PATTERNS.confirmTap)
      pinRetries.value = 0
      executePay()
    } else {
      // 错误: shake + BUZZ + 800ms 后清空允许重试
      pinError.value = true
      pinRetries.value += 1
      vibrate(VIBRATE_PATTERNS.paymentFailure)
      setTimeout(() => {
        pinInput.value = ''
        // 超过最大重试: 回 input phase 并 toast
        if (pinRetries.value >= PIN_MAX_RETRIES) {
          pinError.value = false
          pinRetries.value = 0
          phase.value = 'input'
          toast.error(t('payConfirmSheet.pin_too_many_tries'))
        }
      }, 800)
    }
  }
}

/** w96 · 从 verify 退回 input phase (用户取消输密码) */
function cancelVerify() {
  phase.value = 'input'
  pinInput.value = ''
  pinError.value = false
}

// w94 · 浏览器/Android 物理返回键先关 sub-sheet, 而非整个 Sheet (跟微信支付宝原生一致)
//
// 实现思路:
//   1. 任一 sub-sheet 从 false→true 时 history.pushState 一个 dummy state
//   2. 浏览器按返回 → popstate 触发 → 主动关闭所有 sub-sheet (设 false)
//   3. 通过 close button / 选项点击关 sub-sheet 时 → history.back() 撤销 dummy state
//   4. isFromPopstate flag 区分两种触发源, 避免 watch ↔ popstate 死循环
const anySubSheetOpen = computed(
  () => assetPickerOpen.value || channelDetailOpen.value
    || successDetailOpen.value || errorDetailOpen.value,
)
let isFromPopstate = false
watch(anySubSheetOpen, (now, prev) => {
  if (isFromPopstate) {
    isFromPopstate = false
    return
  }
  if (now && !prev) {
    // 新开 sub-sheet → push 一个 dummy state (返回键先弹 sub-sheet)
    try { history.pushState({ pcsSubSheet: Date.now() }, '') } catch { /* SSR/iframe 容错 */ }
  } else if (!now && prev) {
    // sub-sheet 全部关闭 (close button/选项点击) → 撤销 dummy state
    try { history.back() } catch { /* ignore */ }
  }
})

function handleSheetPopstate() {
  // 仅在大 Sheet 打开 + 有 sub-sheet 时拦截; 否则让浏览器/路由正常处理
  if (!props.open) return
  if (!anySubSheetOpen.value) return
  isFromPopstate = true
  assetPickerOpen.value = false
  channelDetailOpen.value = false
  successDetailOpen.value = false
  errorDetailOpen.value = false
}

onMounted(() => {
  window.addEventListener('popstate', handleSheetPopstate)
})
onBeforeUnmount(() => {
  window.removeEventListener('popstate', handleSheetPopstate)
})
/** 扫码识别成功提示 (1.8s 自动消失, 顶部绿条 chip) */
const scanRecognized = ref(false)
let scanFlashTimer: number | null = null

// vibrate helper + VIBRATE_PATTERNS 已抽到 utils/vibrate (含单测), 此处直接 import 使用
function toggleChannelDetail() {
  channelDetailOpen.value = !channelDetailOpen.value
}

/** 千分位格式化 sats (整数) */
function formatSats(n: number): string {
  return n.toLocaleString('zh-CN')
}

/**
 * v2 \u8d44\u4ea7\u7ad6\u6392\u5361: \u805a\u5408 store.assets \u6309\u7c7b\u522b\u6c47\u603b, \u8f93\u51fa\u7ed9\u6bcf\u4e2a AssetId \u5361\u663e\u793a\u7684\u526f\u6807.
 *   sats (btc)      \u2192 \"518,000 sats\u201d / \u672a\u6301\u6709\u201c
 *   brc20           \u2192 \u201c3 \u79cd \u00b7 123,456 sats\u201d / \u672a\u6301\u6709\u201d
 *   runes           \u2192 \"2 \u79cd\" / \u672a\u6301\u6709\"
 *   ordinals / nft  \u2192 \u201cN \u4ef6\u201d / \u672a\u6301\u6709\u201c
 */
function assetMeta(id: AssetId): { label: string; hasBalance: boolean; count: number } {
  const list = store.assets ?? []
  if (id === 'sats') {
    const dex = list.filter((a) => a.type === 'btc')
    const sum = dex.reduce((s, a) => s + a.amountSat, 0)
    if (sum <= 0) return { label: t('payConfirmSheet.asset_no_balance'), hasBalance: false, count: 0 }
    return { label: `${formatSats(sum)} sats`, hasBalance: true, count: dex.length }
  }
  if (id === 'brc20') {
    const toks = list.filter((a) => a.type === 'brc20')
    if (toks.length === 0) return { label: t('payConfirmSheet.asset_no_balance'), hasBalance: false, count: 0 }
    const sum = toks.reduce((s, a) => s + a.amountSat, 0)
    return { label: t('payConfirmSheet.asset_brc20_summary', { n: toks.length, sats: formatSats(sum) }), hasBalance: true, count: toks.length }
  }
  if (id === 'runes') {
    const rs = list.filter((a) => a.type === 'runes')
    if (rs.length === 0) return { label: t('payConfirmSheet.asset_no_balance'), hasBalance: false, count: 0 }
    return { label: t('payConfirmSheet.asset_count_types', { n: rs.length }), hasBalance: true, count: rs.length }
  }
  if (id === 'ordinals') {
    const os = list.filter((a) => a.type === 'ordinals')
    if (os.length === 0) return { label: t('payConfirmSheet.asset_no_balance'), hasBalance: false, count: 0 }
    return { label: t('payConfirmSheet.asset_count_pieces', { n: os.length }), hasBalance: true, count: os.length }
  }
  // nft \u2192 \u6fa7\u679c\u5230 ordx \u5206\u7c7b (store \u6ca1\u6709\u5355\u72ec NFT)
  const nfts = list.filter((a) => a.type === 'ordx')
  if (nfts.length === 0) return { label: t('payConfirmSheet.asset_no_balance'), hasBalance: false, count: 0 }
  return { label: t('payConfirmSheet.asset_count_pieces', { n: nfts.length }), hasBalance: true, count: nfts.length }
}

/** \u5546\u6237\u662f\u5426\u63a5\u53d7\u8be5\u8d44\u4ea7 (allowedAssets \u5916\u7684 disabled) */
function isAssetDisabled(id: AssetId): boolean {
  if (!allowedAssets.value || allowedAssets.value.length === 0) return false
  return !allowedAssets.value.includes(id)
}

/**
 * 主屏"付款方式"1 行入口用: 根据 selectedAsset 拼 icon / 名字 / 副标题 (余额 or 状态).
 * 副标题优先级: 不可用 > 无余额 > 余额.
 */
const selectedAssetInfo = computed(() => {
  const opt = assetOptions.find((a) => a.id === selectedAsset.value)
  const meta = assetMeta(selectedAsset.value)
  const disabled = isAssetDisabled(selectedAsset.value)
  return {
    icon: opt?.icon ?? '💰',
    name: opt?.label ?? 'sats',
    sub: disabled ? t('payConfirmSheet.asset_not_accept_sub') : meta.label,
    hasBalance: meta.hasBalance,
    disabled,
    color: opt?.color ?? '#F7931A', // w97 · 品牌色, template 绑 icon 圆圈 bg
  }
})

// ===== v2 error 精细化: 场景分类 (util 纯函数) + 按 action 类型 dispatch 真实 callback =====
/**
 * errorInfo 直接调用 utils/payError.classifyPayError (已单测),
 * 组件层只负责把 primaryAction 的 action 类型映射为真实副作用.
 */
const errorInfo = computed(() => classifyPayError(errorMessage.value))

function dispatchErrAction() {
  switch (errorInfo.value.primaryAction) {
    case 'retry-input':
      phase.value = 'input'
      break
    case 'goto-hub':
      close()
      router.push('/dex-l2/hub')
      break
    case 'goto-validators':
      close()
      router.push('/dex-l2')
      break
    case 'connect-wallet':
      // (2026-05-09) 用户需求 "不要锁": 不再跳 /wallet/unlock 锁屏页.
      // 改为跳 /wallet/import (没钱包就导入), 已有钱包的场景由 App.vue 静默 auto-unlock 处理.
      close()
      router.push({ path: '/wallet/import', query: { redirect: route.fullPath } })
      break
    case 'close':
    default:
      close()
  }
}

// ===== 确认可用性 =====
const canPay = computed(() =>
  amountSat.value > 0 && phase.value === 'input' && !insufficientBalance.value,
)

// w96 · 是否需要 PIN 验证 (requireAuth 开 + 金额 >= 免密阈值), 委托给 utils/pinVerify
const needsAuth = computed(() => computeNeedsAuth({
  requireAuth: !!props.requireAuth,
  authThreshold: props.authThreshold,
  amountSat: amountSat.value,
}))

async function onConfirm() {
  if (!canPay.value) return
  // 点击主按钮: 中度单震 (跟支付宝/微信"咚"一声反馈一致)
  vibrate(VIBRATE_PATTERNS.confirmTap)
  // w96: 需要密码验证 → 跳 verify phase, 等 PIN 通过再 executePay
  if (needsAuth.value) {
    phase.value = 'verify'
    pinInput.value = ''
    pinError.value = false
    return
  }
  executePay()
}

/** w96 · 真正触发 store.pay, 从原 onConfirm 抽出以便 verify 通过后复用 */
async function executePay() {
  phase.value = 'loading'
  errorMessage.value = ''
  startSignatureAnimation() // v2: 启动签名点依次点亮 (演示)
  try {
    // 通道支付:
    //   - 扫码场景 (props.invoice 存在): 直接把原 invoice 丢给 store.pay,
    //     商户 ID / amount / assets 都已编码在里面.
    //   - 主动发起场景: 合成一个 dex:l2:pay:v1?... invoice 走同一接口.
    const invoice = props.invoice
      ? props.invoice
      : buildMockInvoice({
          asset: selectedAsset.value,
          amountSat: amountSat.value,
          payee: payeeAddr.value,
        })
    const res = await store.pay(invoice)
    resultId.value = res.paymentId
    // 确保签名动画至少跑完 (避免瞬抽)
    signedCount.value = 9
    phase.value = 'success'
    // w103-C · 记住本次资产选择 (仅成功后, 失败不记录避免"坏选择"被记忆)
    try { localStorage.setItem(LAST_ASSET_KEY, selectedAsset.value) } catch { /* ignore */ }
    // 成功震动: 双段长震 (跟微信支付宝"叮咚"两声反馈一致)
    vibrate(VIBRATE_PATTERNS.paymentSuccess)
    // v2: 金额滑入动画
    animateSuccessAmount(Number(amountText.value.replace(/,/g, '')) || 0)
    // [SAFETY-NEUTERED] 原"返 X sats 已发放"返现彩蛋承诺不存在的入账, 纯 UI 展示版桩为 0 不展示.
    rewardSats.value = 0
    rewardVisible.value = false
    // w103-A · 1.8s 自动关 sheet (跟支付宝一致: 付完自动退), 同时在主屏 toast 提示.
    // 用户主动点 "查看凭证" / "分享" 会提前关, 那些路径自带 close().
    if (autoCloseTimer) clearTimeout(autoCloseTimer)
    autoCloseTimer = window.setTimeout(() => {
      autoCloseTimer = null
      // 主屏提示 (sheet 关闭后才看得到)
      try {
        toast.success(t('payConfirmSheet.toast_paid_main', {
          amount: '¥' + formatFiat(fiatValue.value),
        }))
      } catch { /* 静默关 */ }
      close()
    }, 1800)
    // v3: 订阅 L1 锚定 (pending → confirming → confirmed 自动更新 timeline)
    startAnchorWatch(res.paymentId)
    emit('paid', {
      paymentId: res.paymentId,
      asset: selectedAsset.value,
      amountSat: amountSat.value,
    })
    // [SAFETY-NEUTERED] 原"商户扫码收款闭环"(publishOrderPaid 广播到商户 Tab) 已移除 —— 纯 UI 展示版不含商户收款回执推送.
  } catch (e: any) {
    errorMessage.value = e?.message ?? String(e)
    phase.value = 'error'
    // 修复: loading→error 切换时停止签名动画, 否则 signTimer 仍跑完 (setInterval 内存泄漏)
    stopAnimations()
    // 失败震动: 短促双震 (BUZZ 模式, 跟系统错误反馈一致)
    vibrate(VIBRATE_PATTERNS.paymentFailure)
  }
}

function buildMockInvoice(opts: { asset: AssetId; amountSat: number; payee: string }): string {
  // dex:l2:pay:v1?a=amt&r=payee&as=asset  (简化 mock 格式, 跟 QRCodeSheet 一致)
  const q = new URLSearchParams({
    a: String(opts.amountSat),
    r: opts.payee,
    as: opts.asset,
  })
  return `dex:l2:pay:v1?${q.toString()}`
}

// ===== 工具 =====
function formatFiat(n: number): string {
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
}

function shortId(id: string): string {
  if (!id) return ''
  if (id.length < 16) return id
  return id.slice(0, 8) + '...' + id.slice(-6)
}

async function copyId() {
  try {
    await navigator.clipboard.writeText(resultId.value)
    toast.success(t('payConfirmSheet.toast_id_copied'))
  } catch {
    toast.error(t('payConfirmSheet.toast_copy_failed'))
  }
}

function goSafety() {
  close()
  router.push('/dex-l2')
}

/**
 * success 阶段: "查看凭证" 按钮 → 跳转交易历史 (TODO: 应当跳到该笔订单详情)
 */
function onViewReceipt() {
  close()
  router.push('/dex-l2/history')
}

function close() {
  if (scanFlashTimer) {
    clearTimeout(scanFlashTimer)
    scanFlashTimer = null
  }
  // w103-A · 清 1.8s 自动关计时器 (避免重复 close)
  if (autoCloseTimer) {
    clearTimeout(autoCloseTimer)
    autoCloseTimer = null
  }
  scanRecognized.value = false
  emit('update:open', false)
}
</script>

<style scoped>
/* ===== 遮罩 + 抽屉容器 ===== */
.pcs-mask {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  backdrop-filter: blur(2px);
}
.pcs-sheet {
  width: 100%;
  max-width: 540px;
  max-height: 88vh;
  background: #FFFFFF;
  border-radius: 24px 24px 0 0;
  box-shadow: 0 -8px 32px rgba(0, 0, 0, 0.12);
  padding: 18px 20px 24px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  display: flex;
  flex-direction: column;
}

/* ===== 进出动画 ===== */
.pcs-fade-enter-active, .pcs-fade-leave-active {
  transition: opacity 0.28s ease;
}
.pcs-fade-enter-from, .pcs-fade-leave-to {
  opacity: 0;
}
.pcs-slide-enter-active, .pcs-slide-leave-active {
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
.pcs-slide-enter-from, .pcs-slide-leave-to {
  transform: translateY(100%);
}

/* ===== 头部 ===== */
.pcs-head {
  display: grid;
  grid-template-columns: 40px 1fr 40px;
  align-items: center;
  margin-bottom: 14px;
}
.pcs-close {
  width: 32px;
  height: 32px;
  border: none;
  background: rgba(0, 0, 0, 0.05);
  border-radius: 50%;
  font-size: 20px;
  color: #666;
  cursor: pointer;
  transition: background 0.2s;
}
.pcs-close:hover { background: rgba(0, 0, 0, 0.1); }

.pcs-chain-badge {
  justify-self: center;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(255, 180, 70, 0.08));
  border: 1px solid rgba(247, 147, 26, 0.25);
  border-radius: 20px;
  font-size: 13px;
  font-weight: 600;
}
.pcs-chain-bolt {
  color: #F7931A;
  font-size: 14px;
  filter: drop-shadow(0 0 4px rgba(247, 147, 26, 0.6));
}
.pcs-chain-name { color: #222; }
.pcs-chain-sub { color: #999; font-weight: 500; font-size: 11px; }
.pcs-spacer { width: 32px; }

/* ===== 主体 ===== */
.pcs-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 12px;
}
.pcs-center {
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  min-height: 380px;
}

/* ===== ① 金额 ===== */
.pcs-amount-card {
  padding: 18px 4px 10px;
  text-align: center;
}
.pcs-amount-label {
  font-size: 13px;
  color: #888;
  margin-bottom: 8px;
}
.pcs-amount-row {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  max-width: 100%;
}
.pcs-amount-symbol {
  font-size: 28px;
  color: #F7931A;
  font-weight: 600;
}
.pcs-amount-input {
  font-size: 48px;
  font-weight: 700;
  color: #111;
  text-align: center;
  border: none;
  outline: none;
  background: transparent;
  width: 240px;
  max-width: 100%;
  font-family: inherit;
  letter-spacing: -1px;
}
.pcs-amount-input::placeholder { color: #DDD; font-weight: 500; }
.pcs-amount-input-locked {
  color: #F7931A;
  caret-color: transparent;
  cursor: default;
}
.pcs-lock-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.14), rgba(255, 180, 70, 0.1));
  color: #B36200;
  font-size: 12px;
  font-weight: 600;
}
.pcs-memo-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  background: #FFF8E6;
  border: 1px dashed #F7931A;
  border-radius: 12px;
  font-size: 13px;
  color: #8B5A00;
}
.pcs-memo-icon { font-size: 14px; }
.pcs-memo-text { line-height: 1.4; word-break: break-word; }
.pcs-payee-verified {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border-radius: 10px;
  background: rgba(25, 195, 125, 0.12);
  color: #059669;
  font-size: 12px;
  font-weight: 600;
}
.pcs-payee-verified::before {
  content: '✓';
  font-weight: 900;
}
.pcs-asset-restrict {
  color: #F7931A;
  font-size: 12px;
  font-weight: 500;
}
.pcs-amount-sub {
  display: flex;
  justify-content: center;
  gap: 18px;
  margin-top: 8px;
  font-size: 13px;
}
.pcs-unit-switch {
  color: #F7931A;
  cursor: pointer;
  padding: 2px 8px;
  border-radius: 10px;
  background: rgba(247, 147, 26, 0.08);
  user-select: none;
}
.pcs-unit-switch:hover { background: rgba(247, 147, 26, 0.15); }
.pcs-amount-fiat { color: #888; }

/* ===== ①.5 通道余额横幅 (v2) ===== */
.pcs-balance-bar {
  display: grid;
  grid-template-columns: 20px auto 1fr;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  margin-top: -4px;
  background: linear-gradient(135deg, rgba(25, 195, 125, 0.08), rgba(25, 195, 125, 0.03));
  border: 1px solid rgba(25, 195, 125, 0.2);
  border-radius: 12px;
  font-size: 12px;
}
.pcs-balance-bar.pcs-balance-bar-warn {
  background: linear-gradient(135deg, rgba(244, 91, 115, 0.1), rgba(244, 91, 115, 0.04));
  border-color: rgba(244, 91, 115, 0.3);
  animation: pcs-balance-shake 0.3s ease-in-out;
}
@keyframes pcs-balance-shake {
  0%, 100% { transform: translateX(0); }
  25%      { transform: translateX(-3px); }
  75%      { transform: translateX(3px); }
}
.pcs-balance-icon { font-size: 14px; }
.pcs-balance-label {
  color: #19C37D;
  font-weight: 600;
}
.pcs-balance-bar-warn .pcs-balance-label { color: #DC2626; }
.pcs-balance-value {
  text-align: right;
  color: #222;
  font-weight: 700;
  font-family: ui-monospace, monospace;
  font-size: 13px;
  font-feature-settings: 'tnum';
}
.pcs-balance-fiat {
  margin-left: 6px;
  font-size: 11px;
  font-weight: 500;
  color: #888;
  font-family: inherit;
}

/* ===== ② 收款方 ===== */
.pcs-payee {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  background: #F8F9FB;
  border-radius: 14px;
}
.pcs-payee-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 18px;
  font-weight: 700;
  flex-shrink: 0;
  overflow: hidden; /* w95 · 配合 img 裁切 */
  position: relative;
}
.pcs-payee-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover; /* w95 · 商户 Logo 非方形也填满裁切 */
  display: block;
}
.pcs-payee-info { flex: 1; min-width: 0; }
.pcs-payee-name {
  font-size: 15px;
  font-weight: 600;
  color: #222;
  margin-bottom: 2px;
}
.pcs-payee-addr {
  font-size: 12px;
  color: #999;
  font-family: 'SF Mono', Menlo, monospace;
}
.pcs-payee-edit {
  border: none;
  background: #fff;
  border: 1px solid #EAECEF;
  color: #F7931A;
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 13px;
  cursor: pointer;
}
.pcs-payee-edit:hover { background: #F0F5FF; }

/* ===== ③ 资产 chip ===== */
.pcs-asset-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pcs-asset-label {
  font-size: 13px;
  color: #888;
  padding: 0 4px;
}
/* ===== 资产竖排卡 (v2 · 支付宝式) ===== */
.pcs-asset-cards {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 0 0;
}
.pcs-asset-card {
  display: grid;
  grid-template-columns: 40px 1fr 22px;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1.5px solid #EAECEF;
  background: #fff;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.18s cubic-bezier(0.4, 0, 0.2, 1);
  text-align: left;
  font-family: inherit;
  position: relative;
  overflow: hidden;
}
.pcs-asset-card:hover:not(.disabled):not(.active) {
  border-color: rgba(247, 147, 26, 0.5);
  background: rgba(247, 147, 26, 0.03);
}
.pcs-asset-card.active {
  border-color: #F7931A;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.1), rgba(255, 180, 70, 0.04));
  box-shadow: 0 4px 16px rgba(247, 147, 26, 0.18);
  transform: translateY(-1px);
}
.pcs-asset-card.disabled {
  opacity: 0.4;
  cursor: not-allowed;
  filter: grayscale(1);
}
.pcs-asset-card.no-balance:not(.active) { opacity: 0.72; }

/* 左侧图标 (40×40 圆底) */
.pcs-ac-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.15), rgba(255, 180, 70, 0.08));
  transition: background 0.2s;
}
.pcs-asset-card.active .pcs-ac-icon {
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  box-shadow: 0 2px 8px rgba(247, 147, 26, 0.20);
}

/* 中间文案 (两行) */
.pcs-ac-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.pcs-ac-name {
  font-size: 14px;
  font-weight: 600;
  color: #222;
  line-height: 1.3;
}
.pcs-asset-card.active .pcs-ac-name { color: #F7931A; }
.pcs-ac-sub {
  font-size: 11.5px;
  color: #888;
  line-height: 1.3;
  font-family: ui-monospace, monospace;
  font-feature-settings: 'tnum';
}
.pcs-asset-card.no-balance .pcs-ac-sub { color: #AAA; font-style: italic; }
.pcs-asset-card.disabled .pcs-ac-sub { color: #DC2626; font-weight: 500; }

/* 右侧 radio */
.pcs-ac-radio {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1.8px solid #D4D8E0;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  flex-shrink: 0;
}
.pcs-ac-radio.checked {
  border-color: #19C37D;
  background: #19C37D;
  box-shadow: 0 0 0 3px rgba(25, 195, 125, 0.2);
}
.pcs-ac-dot {
  color: #fff;
  font-size: 12px;
  font-weight: 800;
  line-height: 1;
  animation: pcs-ac-dot-pop 0.25s cubic-bezier(0.22, 1.22, 0.36, 1);
}
@keyframes pcs-ac-dot-pop {
  0%   { transform: scale(0.2); opacity: 0; }
  60%  { transform: scale(1.2); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

/* ===== ④ 通道信息 (区块链特色) ===== */
.pcs-channel {
  background: linear-gradient(135deg, rgba(247, 147, 26, 0.04), rgba(25, 195, 125, 0.04));
  border: 1px solid rgba(247, 147, 26, 0.1);
  border-radius: 14px;
  overflow: hidden;
  transition: border-color 0.2s;
}
.pcs-channel.open { border-color: rgba(247, 147, 26, 0.25); }

/* 折叠 header (可点击) */
.pcs-channel-header {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  color: inherit;
  text-align: left;
}
.pcs-channel-hd-left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pcs-channel-hd-icon {
  font-size: 16px;
  color: #F7931A;
}
.pcs-channel-hd-title {
  font-weight: 600;
  color: #222;
}
.pcs-channel-hd-badge {
  font-size: 10px;
  font-weight: 700;
  color: #19C37D;
  background: rgba(25, 195, 125, 0.12);
  padding: 2px 7px;
  border-radius: 8px;
  letter-spacing: 0.3px;
}
.pcs-channel-hd-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.pcs-channel-hd-fee {
  font-size: 11px;
  color: #888;
  font-family: ui-monospace, monospace;
}
.pcs-channel-hd-chev {
  font-size: 20px;
  color: #AAA;
  font-weight: 300;
  transition: transform 0.22s cubic-bezier(0.4, 0, 0.2, 1);
  display: inline-block;
  line-height: 1;
}
.pcs-channel-hd-chev.rot { transform: rotate(90deg); color: #F7931A; }

/* 展开内容 */
.pcs-channel-detail {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 4px 14px 14px;
  border-top: 1px dashed rgba(247, 147, 26, 0.15);
  animation: pcs-channel-slide 0.22s ease-out;
}
@keyframes pcs-channel-slide {
  from { opacity: 0; transform: translateY(-4px); }
  to   { opacity: 1; transform: translateY(0); }
}
.pcs-channel-row {
  display: grid;
  grid-template-columns: 20px 80px 1fr;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  padding-top: 6px;
}
.pcs-channel-icon { font-size: 14px; }
.pcs-channel-label { color: #888; }
.pcs-channel-value {
  text-align: right;
  color: #333;
  font-weight: 500;
  font-family: 'SF Mono', Menlo, monospace;
  font-size: 12px;
}
.pcs-fast { color: #19C37D !important; font-weight: 600 !important; }

/* ===== ⑤ 确认按钮 ===== */
.pcs-confirm-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  padding: 16px;
  margin-top: 6px;
  border: none;
  border-radius: 14px;
  background: linear-gradient(135deg, #F7931A 0%, #F7931A 100%);
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 6px 20px rgba(247, 147, 26, 0.18);
  transition: all 0.2s;
}
.pcs-confirm-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 10px 28px rgba(247, 147, 26, 0.22);
}
/* w103-D · 主按钮 按下微 scale + translate, 跟支付宝/iOS 原生迫觉反馈一致 */
.pcs-confirm-btn:active:not(:disabled) {
  transform: translateY(0) scale(0.97);
  box-shadow: 0 4px 12px rgba(247, 147, 26, 0.28);
}
.pcs-confirm-btn:disabled {
  background: #D4D8E0;
  box-shadow: none;
  color: #999;
  cursor: not-allowed;
}
/* v2: 余额不足警告态 (覆盖 disabled 灰色) */
.pcs-confirm-btn.pcs-confirm-btn-warn:disabled {
  background: linear-gradient(135deg, rgba(244, 91, 115, 0.15), rgba(244, 91, 115, 0.08));
  color: #DC2626;
  border: 1px solid rgba(244, 91, 115, 0.3);
  box-shadow: none;
  cursor: not-allowed;
}
.pcs-confirm-lock { font-size: 15px; }

/* ===== 安全说明 ===== */
.pcs-safety {
  font-size: 11px;
  color: #888;
  text-align: center;
  line-height: 1.55;
  padding: 0 8px;
}
.pcs-safety b { color: #F7931A; font-weight: 700; }
.pcs-safety-link {
  color: #F7931A;
  cursor: pointer;
  text-decoration: underline;
}

/* ===== 加载态 ===== */
.pcs-spinner-ring {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  border: 4px solid rgba(247, 147, 26, 0.15);
  border-top-color: #F7931A;
  animation: pcs-spin 0.9s linear infinite;
  margin-bottom: 18px;
}
@keyframes pcs-spin { to { transform: rotate(360deg); } }
.pcs-phase-title {
  font-size: 18px;
  font-weight: 700;
  color: #222;
  margin-bottom: 6px;
}
.pcs-phase-sub {
  font-size: 13px;
  color: #888;
  text-align: center;
  line-height: 1.5;
}

/* ===== 成功态 ===== */
.pcs-ok-circle {
  width: 72px;
  height: 72px;
  margin-bottom: 14px;
  animation: pcs-ok-pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes pcs-ok-pop {
  0%   { transform: scale(0.3); opacity: 0; }
  60%  { transform: scale(1.1); opacity: 1; }
  100% { transform: scale(1); }
}
.pcs-ok-check { width: 100%; height: 100%; }
.pcs-ok { color: #19C37D; }
.pcs-amount-success {
  font-size: 30px;
  font-weight: 700;
  color: #111;
  margin: 10px 0 14px;
}
.pcs-payid {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--color-soft, #F5F5F5);
  border-radius: 10px;
  margin-bottom: 14px;
  font-size: 13px;
}
.pcs-payid-label { color: #888; }
.pcs-payid-code { font-family: 'SF Mono', Menlo, monospace; color: #222; }
.pcs-payid-copy {
  border: none;
  background: #fff;
  color: #F7931A;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
}
.pcs-ok-dot { margin-right: 4px; }
.pcs-done-btn {
  margin-top: 24px;
  padding: 12px 48px;
  border: none;
  border-radius: 24px;
  background: var(--color-soft, #F5F5F5);
  color: #333;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}
.pcs-done-btn:hover { background: #E9ECF0; }

/* ===== v2 · 加载态 (多签节点签名动画 · 演示) ===== */
.pcs-loading-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 28px 20px 36px;
  gap: 0;
}
.pcs-loading-amount {
  font-size: 40px;
  font-weight: 800;
  color: #111;
  letter-spacing: -1px;
  font-feature-settings: 'tnum';
  line-height: 1.1;
  margin-bottom: 6px;
}
.pcs-loading-amount-sym {
  font-size: 26px;
  margin-right: 2px;
  opacity: 0.85;
}
.pcs-loading-to {
  font-size: 13px;
  color: #888;
  margin-bottom: 28px;
}
.pcs-loading-to strong {
  color: #F7931A;
  font-weight: 700;
}

/* 签名点阵 (演示) */
.pcs-vp-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #444;
  font-weight: 600;
  margin-bottom: 16px;
}
.pcs-vp-emoji { font-size: 16px; }
.pcs-vp-ellipsis {
  display: inline-block;
  width: 16px;
  text-align: left;
}
.pcs-vp-ellipsis::after {
  content: '...';
  display: inline-block;
  animation: pcs-dots-flash 1.2s infinite;
}
@keyframes pcs-dots-flash {
  0%   { content: '.'; }
  33%  { content: '..'; }
  66%  { content: '...'; }
  100% { content: '.'; }
}

.pcs-vp-dots {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}
.pcs-vp-dot {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--color-soft, #F5F5F5);
  border: 2px solid #EAECEF;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  color: #AAA;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
}
.pcs-vp-dot.pcs-vp-active {
  border-color: #F7931A;
  background: rgba(247, 147, 26, 0.1);
  color: #F7931A;
  box-shadow: 0 0 0 4px rgba(247, 147, 26, 0.15);
  animation: pcs-vp-pulse 0.4s ease-in-out;
}
.pcs-vp-dot.pcs-vp-done {
  background: linear-gradient(135deg, #19C37D, #19C37D);
  border-color: #19C37D;
  color: #fff;
  box-shadow: 0 2px 6px rgba(25, 195, 125, 0.35);
}
.pcs-vp-tick {
  animation: pcs-vp-pop 0.28s cubic-bezier(0.22, 1.22, 0.36, 1);
}
@keyframes pcs-vp-pop {
  0%   { transform: scale(0.3); opacity: 0; }
  60%  { transform: scale(1.18); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}
@keyframes pcs-vp-pulse {
  0%   { transform: scale(1); }
  50%  { transform: scale(1.18); }
  100% { transform: scale(1); }
}

.pcs-vp-counter {
  font-size: 13px;
  color: #666;
  margin-bottom: 24px;
}
.pcs-vp-counter-n {
  font-size: 22px;
  font-weight: 800;
  color: #19C37D;
  font-feature-settings: 'tnum';
}
.pcs-vp-counter-total { color: #AAA; font-weight: 600; }
.pcs-vp-counter-tail { margin-left: 6px; }

/* 3 步流程指示 */
.pcs-ls-steps {
  display: flex;
  align-items: center;
  gap: 0;
  padding: 10px 12px;
  background: var(--color-soft, #F5F5F5);
  border-radius: 12px;
  width: 100%;
  box-sizing: border-box;
}
.pcs-ls-item {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #AAA;
  white-space: nowrap;
  flex-shrink: 0;
  transition: color 0.3s;
}
.pcs-ls-item.done { color: #19C37D; font-weight: 600; }
.pcs-ls-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #CFD4DC;
  transition: all 0.3s;
  flex-shrink: 0;
}
.pcs-ls-item.done .pcs-ls-dot {
  background: #19C37D;
  box-shadow: 0 0 0 3px rgba(25, 195, 125, 0.2);
}
.pcs-ls-line {
  flex: 1;
  height: 2px;
  background: #CFD4DC;
  margin: 0 6px;
  border-radius: 1px;
  transition: background 0.3s;
}
.pcs-ls-line.done { background: #19C37D; }

/* ===== v2 · 成功态 ===== */
.pcs-success-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 20px 32px;
}
.pcs-ok-circle-pop {
  animation: pcs-ok-pop 0.5s cubic-bezier(0.22, 1.3, 0.36, 1);
}
@keyframes pcs-ok-pop {
  0%   { transform: scale(0.3); opacity: 0; }
  60%  { transform: scale(1.15); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}
.pcs-amount-success-sym {
  font-size: 22px;
  opacity: 0.85;
  margin-right: 2px;
}
.pcs-amount-success {
  font-size: 40px;
  font-weight: 800;
  color: #19C37D;
  letter-spacing: -1px;
  font-feature-settings: 'tnum';
  line-height: 1.1;
  margin: 8px 0 4px;
  /* w103-B · 金额弹出 (跟大绿勾 pcs-ok-pop 同节奏, 延迟 0.18s 让绿勾先出来) */
  animation: pcs-amount-pop 0.55s cubic-bezier(0.22, 1.3, 0.36, 1) 0.18s both;
}
@keyframes pcs-amount-pop {
  0%   { transform: scale(0.4) translateY(8px); opacity: 0; }
  60%  { transform: scale(1.08) translateY(0); opacity: 1; }
  100% { transform: scale(1) translateY(0); opacity: 1; }
}
.pcs-success-to {
  font-size: 13px;
  color: #666;
  margin-bottom: 20px;
  display: flex;
  align-items: center;
  gap: 4px;
}
.pcs-success-arrow {
  color: #19C37D;
  font-weight: 800;
}

/* v3 · L1 锚定总进度条 */
.pcs-anchor-progress {
  width: 100%;
  margin-bottom: 10px;
  padding: 10px 14px;
  background: var(--color-soft, #F5F5F5);
  border-radius: 10px;
  box-sizing: border-box;
}
.pcs-anchor-progress-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-size: 12px;
}
.pcs-anchor-progress-text {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #444;
  font-weight: 600;
  transition: color 0.3s;
}
.pcs-anchor-progress[data-phase="pending"] .pcs-anchor-progress-text { color: #F7931A; }
.pcs-anchor-progress[data-phase="confirming"] .pcs-anchor-progress-text { color: #F7931A; }
.pcs-anchor-progress[data-phase="confirmed"] .pcs-anchor-progress-text { color: #19C37D; }

.pcs-ap-dot {
  width: 10px; height: 10px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  font-weight: 800;
  color: #fff;
}
.pcs-ap-dot-pending { background: #F7931A; animation: pcs-ap-pulse 1.4s ease-in-out infinite; }
.pcs-ap-dot-confirming { background: #F7931A; animation: pcs-ap-pulse 1s ease-in-out infinite; }
.pcs-ap-dot-done { background: #19C37D; width: 13px; height: 13px; font-size: 10px; }
@keyframes pcs-ap-pulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50%      { transform: scale(1.3); opacity: 0.7; }
}

.pcs-anchor-progress-pct {
  font-family: ui-monospace, monospace;
  font-weight: 700;
  font-size: 12px;
  color: #666;
  font-feature-settings: 'tnum';
}
.pcs-anchor-progress[data-phase="confirmed"] .pcs-anchor-progress-pct { color: #19C37D; }

.pcs-anchor-progress-bar {
  width: 100%;
  height: 5px;
  background: rgba(0, 0, 0, 0.06);
  border-radius: 3px;
  overflow: hidden;
}
.pcs-anchor-progress-fill {
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #F7931A, #F7931A);
  transition: width 1.2s cubic-bezier(0.22, 1, 0.36, 1),
              background 0.6s ease;
  position: relative;
  overflow: hidden;
}
.pcs-anchor-progress[data-phase="confirming"] .pcs-anchor-progress-fill {
  background: linear-gradient(90deg, #F7931A, #19C37D);
}
.pcs-anchor-progress[data-phase="confirmed"] .pcs-anchor-progress-fill {
  background: linear-gradient(90deg, #19C37D, #19C37D);
}
/* 流光扫描 (仅 pending/confirming) */
.pcs-anchor-progress:not([data-phase="confirmed"]) .pcs-anchor-progress-fill::after {
  content: '';
  position: absolute;
  top: 0; bottom: 0;
  left: -40%;
  width: 40%;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent);
  animation: pcs-ap-shine 1.6s linear infinite;
}
@keyframes pcs-ap-shine {
  to { left: 100%; }
}

/* 状态轨迹 */
.pcs-success-timeline {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 12px 14px;
  background: var(--color-soft, #F5F5F5);
  border-radius: 12px;
  margin-bottom: 18px;
  box-sizing: border-box;
}
.pcs-st-item {
  display: grid;
  grid-template-columns: 22px 1fr auto;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  font-size: 12px;
  border-bottom: 1px dashed rgba(0, 0, 0, 0.06);
}
.pcs-st-item:last-child { border-bottom: none; }
.pcs-st-done .pcs-st-icon {
  color: #19C37D;
  background: rgba(25, 195, 125, 0.15);
  width: 20px; height: 20px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-weight: 800;
  font-size: 11px;
}
.pcs-st-pending .pcs-st-icon {
  background: rgba(247, 147, 26, 0.15);
  width: 20px; height: 20px;
  border-radius: 50%;
  position: relative;
}
.pcs-st-pulse::after {
  content: '';
  position: absolute;
  inset: 5px;
  border-radius: 50%;
  background: #F7931A;
  animation: pcs-st-pulse 1.4s ease-in-out infinite;
}
@keyframes pcs-st-pulse {
  0%, 100% { opacity: 0.4; transform: scale(0.8); }
  50%      { opacity: 1; transform: scale(1.2); }
}
.pcs-st-title {
  color: #222;
  font-weight: 500;
}
.pcs-st-pending .pcs-st-title { color: #F7931A; font-weight: 600; }
.pcs-st-time {
  color: #888;
  font-size: 11px;
  font-family: ui-monospace, monospace;
}
.pcs-st-done .pcs-st-time { color: #19C37D; font-weight: 600; }

/* v3 confirming 态 (L1 打包完, 等待确认) */
.pcs-st-confirming .pcs-st-icon {
  background: rgba(112, 122, 138, 0.15);
  color: #F7931A;
  width: 20px; height: 20px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 12px;
  font-weight: 800;
}
.pcs-st-spin {
  animation: pcs-st-spin-rot 1.4s linear infinite;
  display: inline-block;
}
@keyframes pcs-st-spin-rot {
  from { transform: rotate(0deg); }
  to   { transform: rotate(360deg); }
}
.pcs-st-confirming .pcs-st-title { color: #F7931A; font-weight: 600; }
.pcs-st-confirming .pcs-st-time { color: #F7931A; font-weight: 700; }

/* v3 L1 tx 链接区 */
.pcs-anchor-tx {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px 7px 12px;
  background: rgba(112, 122, 138, 0.08);
  border: 1px solid rgba(112, 122, 138, 0.2);
  border-radius: 10px;
  margin-bottom: 14px;
  font-size: 12px;
  transition: all 0.3s;
}
.pcs-anchor-tx-done {
  background: rgba(25, 195, 125, 0.08);
  border-color: rgba(25, 195, 125, 0.25);
}
.pcs-anchor-tx-label {
  color: #F7931A;
  font-weight: 600;
  font-size: 10px;
  letter-spacing: 0.3px;
  text-transform: uppercase;
}
.pcs-anchor-tx-done .pcs-anchor-tx-label { color: #19C37D; }
.pcs-anchor-tx-hash {
  font-family: ui-monospace, 'SF Mono', Menlo, monospace;
  font-size: 11px;
  color: #444;
}
.pcs-anchor-tx-view {
  border: none;
  background: transparent;
  color: #F7931A;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 6px;
  transition: background 0.15s;
}
.pcs-anchor-tx-view:hover { background: rgba(112, 122, 138, 0.12); }
.pcs-anchor-tx-done .pcs-anchor-tx-view { color: #19C37D; }
.pcs-anchor-tx-done .pcs-anchor-tx-view:hover { background: rgba(25, 195, 125, 0.12); }

/* 双按钮 */
.pcs-success-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  width: 100%;
  margin-top: 16px;
}
.pcs-view-btn {
  padding: 13px;
  border: 1px solid #EAECEF;
  border-radius: 12px;
  background: #fff;
  color: #F7931A;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.pcs-view-btn:hover { background: var(--color-soft, #F5F5F5); border-color: #F7931A; }
.pcs-done-btn-v2 {
  margin-top: 0;
  padding: 13px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #19C37D, #19C37D);
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
  box-shadow: 0 4px 14px rgba(25, 195, 125, 0.35);
}
.pcs-done-btn-v2:hover { filter: brightness(1.05); transform: translateY(-1px); }
.pcs-done-btn-v2:active { transform: scale(0.98); }

/* ===== 失败态 v2 · 场景化分类 ===== */
.pcs-error-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 20px 32px;
  /* 每种错误类别由 errorInfo.accentColor 注入到 --pcs-err-accent */
  --pcs-err-accent: #707A8A;
}

/* 顶部 emoji (大号 + pop + 环形光晕) */
.pcs-err-emoji {
  width: 84px;
  height: 84px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--pcs-err-accent) 12%, transparent);
  border: 3px solid color-mix(in srgb, var(--pcs-err-accent) 35%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 42px;
  margin-bottom: 16px;
  animation: pcs-err-emoji-pop 0.5s cubic-bezier(0.22, 1.3, 0.36, 1);
  position: relative;
}
.pcs-err-emoji::after {
  content: '';
  position: absolute;
  inset: -6px;
  border-radius: 50%;
  border: 2px solid color-mix(in srgb, var(--pcs-err-accent) 25%, transparent);
  animation: pcs-err-halo 1.6s ease-in-out infinite;
}
@keyframes pcs-err-emoji-pop {
  0%   { transform: scale(0.3) rotate(-8deg); opacity: 0; }
  60%  { transform: scale(1.15) rotate(3deg); opacity: 1; }
  100% { transform: scale(1) rotate(0); opacity: 1; }
}
@keyframes pcs-err-halo {
  0%, 100% { transform: scale(1); opacity: 0.5; }
  50%      { transform: scale(1.08); opacity: 0; }
}

.pcs-err-title {
  font-size: 20px;
  font-weight: 700;
  color: var(--pcs-err-accent);
  margin-bottom: 8px;
  text-align: center;
}
.pcs-err-desc {
  font-size: 13px;
  color: #666;
  line-height: 1.6;
  text-align: center;
  padding: 0 4px;
  margin-bottom: 18px;
  max-width: 340px;
}

/* 建议盒 */
.pcs-err-tips {
  width: 100%;
  padding: 14px 16px;
  background: color-mix(in srgb, var(--pcs-err-accent) 5%, #F8F9FB);
  border: 1px solid color-mix(in srgb, var(--pcs-err-accent) 15%, transparent);
  border-radius: 12px;
  margin-bottom: 14px;
  box-sizing: border-box;
}
.pcs-err-tips-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  color: var(--pcs-err-accent);
  margin-bottom: 8px;
  letter-spacing: 0.3px;
}
.pcs-err-tips-icon { font-size: 14px; }
.pcs-err-tips-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.pcs-err-tips-list li {
  font-size: 12.5px;
  color: #444;
  line-height: 1.55;
  padding-left: 14px;
  position: relative;
}
.pcs-err-tips-list li::before {
  content: '›';
  position: absolute;
  left: 2px;
  top: 0;
  color: var(--pcs-err-accent);
  font-weight: 700;
}

/* 技术详情折叠 */
.pcs-err-tech {
  width: 100%;
  margin-bottom: 14px;
  box-sizing: border-box;
}
.pcs-err-tech summary {
  font-size: 11px;
  color: #AAA;
  cursor: pointer;
  padding: 6px 10px;
  border-radius: 8px;
  list-style: none;
  user-select: none;
  transition: background 0.15s;
}
.pcs-err-tech summary::-webkit-details-marker { display: none; }
.pcs-err-tech summary::before {
  content: '▸ ';
  display: inline-block;
  margin-right: 4px;
  transition: transform 0.15s;
}
.pcs-err-tech[open] summary::before { transform: rotate(90deg); }
.pcs-err-tech summary:hover { background: var(--color-soft, #F5F5F5); }
.pcs-err-tech code {
  display: block;
  margin-top: 6px;
  padding: 10px 12px;
  background: #1A1D23;
  color: #E8EBF0;
  border-radius: 8px;
  font-family: ui-monospace, 'SF Mono', Menlo, monospace;
  font-size: 11px;
  line-height: 1.5;
  word-break: break-all;
  white-space: pre-wrap;
}

/* 按钮 (继承原有样式, 失败态主按钮用 accent 色渐变) */
.pcs-action-row {
  display: flex;
  gap: 10px;
  margin-top: 4px;
  width: 100%;
}
.pcs-retry-btn {
  flex: 1.3;
  padding: 13px 18px;
  border: none;
  border-radius: 12px;
  background: #F7931A;
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.pcs-retry-btn:hover { filter: brightness(1.05); transform: translateY(-1px); }
.pcs-retry-btn:active { transform: scale(0.98); }
/* 场景化主按钮 (失败态覆盖 #F7931A 为 accent) */
.pcs-err-primary {
  background: linear-gradient(135deg,
    var(--pcs-err-accent),
    color-mix(in srgb, var(--pcs-err-accent) 80%, white)
  );
  box-shadow: 0 4px 14px color-mix(in srgb, var(--pcs-err-accent) 35%, transparent);
}
.pcs-cancel-btn {
  flex: 1;
  padding: 13px 18px;
  border: 1px solid #EAECEF;
  border-radius: 12px;
  background: #fff;
  color: #666;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.pcs-cancel-btn:hover { background: var(--color-soft, #F5F5F5); }

/* ===== 深色模式兼容 ===== */
@media (prefers-color-scheme: dark) {
  .pcs-sheet {
    background: #15181E;
    color: #EAECEF;
  }
  .pcs-amount-input { color: #FFF; }
  .pcs-close { background: rgba(255, 255, 255, 0.08); color: #AAA; }
  .pcs-close:hover { background: rgba(255, 255, 255, 0.14); }
  .pcs-chain-badge { background: rgba(247, 147, 26, 0.15); }
  .pcs-chain-name { color: #EEE; }
  .pcs-payee { background: #232832; }
  .pcs-payee-name { color: #EEE; }
  .pcs-payee-edit { background: #2B303C; border-color: #3A4050; color: var(--orange, #F7931A); }
  /* v2 资产卡深色 */
  .pcs-asset-card { background: #232832; border-color: #3A4050; }
  .pcs-ac-name { color: #EEE; }
  .pcs-ac-sub { color: #707A8A; }
  .pcs-asset-card:hover:not(.disabled):not(.active) {
    background: rgba(247, 147, 26, 0.08);
    border-color: rgba(247, 147, 26, 0.5);
  }
  .pcs-asset-card.active .pcs-ac-name { color: #F7931A; }
  .pcs-ac-radio { border-color: #3A4050; }
  .pcs-channel { background: linear-gradient(135deg, rgba(247, 147, 26, 0.12), rgba(25, 195, 125, 0.08)); border-color: rgba(247, 147, 26, 0.25); }
  .pcs-channel-value { color: #DDD; }
  .pcs-payid { background: #232832; }
  .pcs-payid-code { color: #EEE; }
  .pcs-done-btn { background: #2B303C; color: #DDD; }

  /* v2 loading 深色 */
  .pcs-loading-amount { color: #EEE; }
  .pcs-loading-to { color: #707A8A; }
  .pcs-vp-label { color: #CCC; }
  .pcs-vp-dot {
    background: #232832;
    border-color: #3A4050;
    color: #777;
  }
  .pcs-vp-counter { color: #AAA; }
  .pcs-ls-steps { background: #232832; }
  .pcs-ls-item { color: #777; }
  .pcs-ls-dot { background: #3A4050; }
  .pcs-ls-line { background: #3A4050; }

  /* v2 input 深色 */
  .pcs-balance-value { color: #EEE; }
  .pcs-channel-hd-title { color: #EEE; }
  .pcs-channel-hd-fee { color: #707A8A; }
  .pcs-channel-detail { border-top-color: rgba(255, 255, 255, 0.08); }

  /* v2 success 深色 */
  .pcs-success-to { color: #CCC; }
  .pcs-success-timeline { background: #232832; }
  .pcs-anchor-progress { background: #232832; }
  .pcs-anchor-progress-bar { background: rgba(255, 255, 255, 0.08); }
  .pcs-anchor-progress-pct { color: #BBB; }
  .pcs-st-item { border-bottom-color: rgba(255, 255, 255, 0.08); }
  .pcs-st-title { color: #DDD; }
  .pcs-view-btn {
    background: #232832;
    border-color: #3A4050;
    color: var(--orange, #F7931A);
  }
  .pcs-view-btn:hover { background: #2B303C; border-color: var(--orange, #F7931A); }
}

/* ============================================================
   w87 · 加载态极简化 (微信支付宝式: 大旋转圈 + 微缩 9 dots)
   ============================================================ */
.pcs-loading-circle {
  display: flex;
  justify-content: center;
  margin: 24px 0 18px;
}
.pcs-loading-spinner {
  width: 64px;
  height: 64px;
  animation: pcs-spin 1.2s linear infinite;
}
.pcs-loading-spin-arc {
  transform-origin: center;
}
@keyframes pcs-spin {
  from { transform: rotate(0deg); }
  to   { transform: rotate(360deg); }
}
.pcs-loading-text {
  text-align: center;
  font-size: 16px;
  font-weight: 700;
  color: var(--text, #f5f5f5);
  margin-bottom: 8px;
}
.pcs-loading-amount-min {
  text-align: center;
  font-size: 28px;
  font-weight: 700;
  color: var(--text, #f5f5f5);
  font-family: ui-monospace, monospace;
  font-feature-settings: 'tnum';
  letter-spacing: -0.5px;
  margin-bottom: 4px;
}
.pcs-loading-amount-min .pcs-loading-amount-sym {
  font-size: 22px;
  margin-right: 2px;
  color: var(--sub, rgba(255,255,255,0.55));
}
.pcs-loading-to-min {
  text-align: center;
  font-size: 12px;
  color: var(--sub, rgba(255,255,255,0.55));
  margin-bottom: 24px;
}
.pcs-loading-to-min strong {
  color: var(--text, #f5f5f5);
  font-weight: 600;
}

/* 微缩 9 dots 小条 (保留 demo 特色, 视觉占比 < 10%) */
.pcs-loading-mini-dots {
  display: flex;
  justify-content: center;
  gap: 4px;
  margin-top: 8px;
  margin-bottom: 6px;
}
.pcs-mini-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgba(247, 147, 26, 0.18);
  transition: all 0.2s;
}
.pcs-mini-dot-done {
  background: #F7931A;
  box-shadow: 0 0 4px rgba(247, 147, 26, 0.5);
  transform: scale(1.15);
}
.pcs-loading-mini-label {
  text-align: center;
  font-size: 11px;
  color: rgba(247, 147, 26, 0.7);
  font-weight: 500;
  font-family: ui-monospace, monospace;
}

/* ============================================================
   w88 · 成功态极简化 (mini L1 锚定 + 详情子弹层)
   ============================================================ */
.pcs-anchor-mini {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  margin-top: 18px;
  margin-bottom: 14px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--line, rgba(255, 255, 255, 0.08));
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s;
  text-align: left;
  font-family: inherit;
  color: inherit;
}
.pcs-anchor-mini:hover {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.15);
}
.pcs-anchor-mini[data-phase="confirmed"] {
  background: rgba(25, 195, 125, 0.06);
  border-color: rgba(25, 195, 125, 0.25);
}
.pcs-anchor-mini-status {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text, #f5f5f5);
}
.pcs-anchor-mini-bar {
  flex: 1;
  height: 4px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 2px;
  overflow: hidden;
  position: relative;
}
.pcs-anchor-mini-fill {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #F7931A, #F7931A);
  border-radius: 2px;
  transition: width 0.4s cubic-bezier(0.33, 1, 0.68, 1);
}
.pcs-anchor-mini[data-phase="confirmed"] .pcs-anchor-mini-fill {
  background: linear-gradient(90deg, #19C37D, #19C37D);
}
.pcs-anchor-mini-chev {
  flex-shrink: 0;
  font-size: 18px;
  color: var(--sub, rgba(255,255,255,0.4));
  font-weight: 300;
}

/* 详情子弹层内 section 间距 */
.pcs-detail-section {
  padding: 14px 16px;
  border-bottom: 1px solid var(--line, rgba(255, 255, 255, 0.08));
}
.pcs-detail-section:last-child {
  border-bottom: none;
}
.pcs-detail-section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--sub, rgba(255,255,255,0.55));
  margin-bottom: 8px;
  letter-spacing: 0.3px;
}

/* ============================================================
   w90 · 错误态精简 (首条建议 inline + 更多详情入口)
   ============================================================ */
.pcs-err-hint {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  margin: 12px 0;
  background: rgba(247, 147, 26, 0.08);
  border: 1px solid rgba(247, 147, 26, 0.25);
  border-radius: 10px;
}
.pcs-err-hint-icon {
  flex-shrink: 0;
  font-size: 14px;
  margin-top: 1px;
}
.pcs-err-hint-text {
  flex: 1;
  font-size: 13px;
  line-height: 1.45;
  color: var(--text, #f5f5f5);
  font-weight: 500;
}

.pcs-err-more-link {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
  padding: 10px 12px;
  margin-top: 12px;
  background: transparent;
  border: none;
  color: var(--sub, rgba(255,255,255,0.5));
  font-size: 12px;
  cursor: pointer;
  transition: color 0.15s;
  font-family: inherit;
}
.pcs-err-more-link:hover { color: var(--text, rgba(255,255,255,0.85)); }
.pcs-err-more-chev {
  font-size: 16px;
  font-weight: 300;
  color: rgba(255, 255, 255, 0.4);
  line-height: 1;
}

/* 子弹层内技术详情 code 框 (溢出滚动) */
.pcs-err-tech-code {
  display: block;
  padding: 10px 12px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid var(--line, rgba(255, 255, 255, 0.08));
  border-radius: 8px;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: rgba(255, 100, 100, 0.85);
  word-break: break-all;
  line-height: 1.5;
  max-height: 200px;
  overflow-y: auto;
}

/* ============================================================
   w98 · 返现彩蛋 chip (金色 gradient, 3s 自动淡出)
   ============================================================ */
.pcs-reward-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 4px auto 10px;
  padding: 5px 12px;
  background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
  border: 1px solid rgba(247, 147, 26, 0.35);
  border-radius: 100px;
  font-size: 12px;
  font-weight: 600;
  color: #B45309;
  box-shadow: 0 2px 8px rgba(247, 147, 26, 0.18);
  animation: pcs-reward-glow 2s ease-in-out infinite;
}
.pcs-reward-icon {
  font-size: 13px;
  display: inline-block;
  animation: pcs-reward-sparkle 1.5s ease-in-out infinite;
}
.pcs-reward-text {
  font-family: ui-monospace, monospace;
  font-feature-settings: 'tnum';
  letter-spacing: 0.2px;
}
@keyframes pcs-reward-glow {
  0%, 100% { box-shadow: 0 2px 8px rgba(247, 147, 26, 0.18); }
  50%      { box-shadow: 0 2px 16px rgba(247, 147, 26, 0.20); }
}
@keyframes pcs-reward-sparkle {
  0%, 100% { transform: scale(1)   rotate(0deg); }
  50%      { transform: scale(1.2) rotate(15deg); }
}
/* 进入: 从左滑入 + 轻微 scale; 退出: 向上淡出 */
.pcs-reward-enter-active,
.pcs-reward-leave-active {
  transition: opacity 0.4s cubic-bezier(0.33, 1, 0.68, 1), transform 0.4s cubic-bezier(0.33, 1, 0.68, 1);
}
.pcs-reward-enter-from {
  opacity: 0;
  transform: translateX(-20px) scale(0.85);
}
.pcs-reward-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.9);
}

@media (prefers-color-scheme: light) {
  .pcs-reward-chip {
    background: linear-gradient(135deg, #F5F5F5 0%, #F5F5F5 100%);
    color: #92400E;
  }
}

/* ============================================================
   w96 · PIN 验证态 (跟支付宝/微信"输入支付密码"页对齐)
   ============================================================ */
.pcs-verify-body {
  position: relative;
  padding-top: 44px; /* 留空间放返回键 */
}
.pcs-verify-back {
  position: absolute;
  top: 8px;
  left: 8px;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  color: var(--sub, rgba(255,255,255,0.55));
  font-size: 28px;
  line-height: 1;
  font-weight: 300;
  cursor: pointer;
  border-radius: 50%;
  transition: background 0.15s;
}
.pcs-verify-back:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text, #f5f5f5);
}

.pcs-verify-title {
  text-align: center;
  font-size: 15px;
  font-weight: 600;
  color: var(--text, #f5f5f5);
  margin-bottom: 10px;
}
.pcs-verify-amount {
  text-align: center;
  font-size: 26px;
  font-weight: 700;
  color: var(--text, #f5f5f5);
  font-family: ui-monospace, monospace;
  font-feature-settings: 'tnum';
  letter-spacing: -0.5px;
  line-height: 1.15;
  margin-bottom: 2px;
}
.pcs-verify-amount-sym {
  font-size: 20px;
  margin-right: 2px;
  color: var(--sub, rgba(255,255,255,0.55));
}
.pcs-verify-to {
  text-align: center;
  font-size: 12px;
  color: var(--sub, rgba(255,255,255,0.55));
  margin-bottom: 18px;
}
.pcs-verify-to strong {
  color: var(--text, #f5f5f5);
  font-weight: 600;
}

/* 6 格 PIN 显示 */
.pcs-pin-cells {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin: 6px 0 8px;
}
.pcs-pin-cell {
  width: 36px;
  height: 42px;
  border: 1px solid var(--line, rgba(255,255,255,0.15));
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.03);
  transition: border-color 0.15s, background 0.15s;
}
.pcs-pin-cell-filled {
  border-color: var(--accent, #F7931A);
  background: rgba(247, 147, 26, 0.08);
}
.pcs-pin-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--text, #f5f5f5);
  animation: pcs-pin-dot-pop 0.15s ease-out;
}
@keyframes pcs-pin-dot-pop {
  from { transform: scale(0.3); opacity: 0; }
  to   { transform: scale(1);   opacity: 1; }
}
/* 错误 shake */
.pcs-pin-shake {
  animation: pcs-pin-shake 0.4s cubic-bezier(0.36, 0.07, 0.19, 0.97);
}
.pcs-pin-shake .pcs-pin-cell {
  border-color: #F45B73;
  background: rgba(244, 91, 115, 0.08);
}
@keyframes pcs-pin-shake {
  10%, 90% { transform: translateX(-2px); }
  20%, 80% { transform: translateX(3px); }
  30%, 50%, 70% { transform: translateX(-5px); }
  40%, 60% { transform: translateX(5px); }
}

.pcs-pin-hint {
  text-align: center;
  font-size: 11px;
  color: var(--sub, rgba(255,255,255,0.45));
  margin-bottom: 14px;
  min-height: 16px;
  transition: color 0.15s;
}
.pcs-pin-hint-err {
  color: #F45B73;
  font-weight: 500;
}

/* 数字键盘 3x4 */
.pcs-pin-keypad {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  max-width: 320px;
  margin: 0 auto;
}
.pcs-pin-key {
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--line, rgba(255, 255, 255, 0.08));
  border-radius: 10px;
  font-size: 22px;
  font-weight: 500;
  color: var(--text, #f5f5f5);
  cursor: pointer;
  transition: background 0.1s, transform 0.05s;
  font-family: inherit;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.pcs-pin-key:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.08);
}
.pcs-pin-key:active:not(:disabled) {
  background: rgba(247, 147, 26, 0.15);
  transform: scale(0.96);
}
.pcs-pin-key-placeholder {
  background: transparent;
  border-color: transparent;
  cursor: default;
  pointer-events: none;
}
.pcs-pin-key-back {
  font-size: 20px;
  color: var(--sub, rgba(255,255,255,0.55));
}

/* dark theme 浅色背景变体 */
@media (prefers-color-scheme: light) {
  .pcs-pin-cell {
    background: #F9FAFB;
    border-color: #EAECEF;
  }
  .pcs-pin-cell-filled {
    background: #FFF7ED;
    border-color: #F7931A;
  }
  .pcs-pin-dot { background: #1E2329; }
  .pcs-pin-key {
    background: #F9FAFB;
    border-color: #EAECEF;
    color: #1E2329;
  }
  .pcs-pin-key:hover:not(:disabled) { background: #F3F4F6; }
  .pcs-pin-key-back { color: #707A8A; }
  .pcs-verify-back { color: #707A8A; }
  .pcs-verify-title { color: #1E2329; }
  .pcs-verify-amount { color: #1E2329; }
  .pcs-verify-to { color: #707A8A; }
  .pcs-verify-to strong { color: #1E2329; }
}

/* ============================================================
   w83 · 扫码识别成功微提示
   ============================================================ */
.pcs-scan-flash {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 12px;
  margin-bottom: 12px;
  background: linear-gradient(90deg, rgba(25, 195, 125, 0.18), rgba(25, 195, 125, 0.08));
  border: 1px solid rgba(25, 195, 125, 0.35);
  border-radius: 10px;
  font-size: 12px;
  color: #19C37D;
  font-weight: 600;
  box-shadow: 0 0 0 0 rgba(25, 195, 125, 0.4);
  animation: pcs-scan-pulse 0.8s ease-out;
}
.pcs-scan-flash-tick {
  display: inline-flex; align-items: center; justify-content: center;
  width: 18px; height: 18px;
  background: #19C37D;
  color: #fff;
  border-radius: 50%;
  font-size: 11px;
  font-weight: 700;
  flex-shrink: 0;
}
.pcs-scan-flash-text { flex: 1; }
.pcs-scan-flash-sub {
  font-size: 11px;
  font-weight: 500;
  color: rgba(25, 195, 125, 0.75);
}
@keyframes pcs-scan-pulse {
  0%   { box-shadow: 0 0 0 0 rgba(25, 195, 125, 0.5); }
  60%  { box-shadow: 0 0 0 8px rgba(25, 195, 125, 0); }
  100% { box-shadow: 0 0 0 0 rgba(25, 195, 125, 0); }
}
/* Transition: 顶部下滑入, 透明度淡入淡出 */
.pcs-scan-flash-enter-active,
.pcs-scan-flash-leave-active {
  transition: all 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}
.pcs-scan-flash-enter-from {
  opacity: 0;
  transform: translateY(-8px);
}
.pcs-scan-flash-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* ============================================================
   w80 · 极简化主屏 (支付宝/微信式)
   ============================================================ */

/* ───── 余额不足警示: 支付宝式, 仅不足时大红显示 ───── */
.pcs-warn-banner {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 12px;
  background: rgba(244, 91, 115, 0.12);
  border: 1px solid rgba(244, 91, 115, 0.3);
  border-radius: 10px;
  margin-bottom: 12px;
  animation: pcs-warn-shake 0.4s ease-out;
}
.pcs-warn-icon { font-size: 18px; flex-shrink: 0; }
.pcs-warn-text {
  font-size: 13px; color: #FCA5A5; line-height: 1.4;
  flex: 1;
}
.pcs-warn-text b { color: #FEE2E2; font-weight: 700; }
.pcs-warn-sub {
  display: block;
  font-size: 11px;
  color: rgba(252, 165, 165, 0.7);
  margin-top: 2px;
}
@keyframes pcs-warn-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-3px); }
  75% { transform: translateX(3px); }
}

/* ───── 付款方式 1 行入口 (替换原 6 张卡竖排) ───── */
.pcs-pay-method-row {
  display: flex; align-items: center; gap: 10px;
  width: 100%;
  padding: 12px 14px;
  margin-top: 10px;
  border: 1px solid var(--line, rgba(255, 255, 255, 0.08));
  background: rgba(255, 255, 255, 0.04);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.15s;
  text-align: left;
  font-family: inherit;
  color: inherit;
}
.pcs-pay-method-row:hover {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.15);
}
.pcs-pay-method-row:active { transform: scale(0.99); }
.pcs-pm-icon {
  font-size: 22px;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  display: inline-flex; align-items: center; justify-content: center;
  background: rgba(247, 147, 26, 0.1); /* fallback, inline style 覆盖为品牌色 */
  border: 1px solid transparent;       /* w97 · inline borderColor 覆盖为品牌色 33% */
  border-radius: 50%;
  transition: background 0.15s, border-color 0.15s;
}
.pcs-pm-main {
  flex: 1; min-width: 0;
  display: flex; flex-direction: column; gap: 2px;
}
.pcs-pm-label {
  font-size: 11px;
  color: var(--sub, rgba(255,255,255,0.5));
  letter-spacing: 0.3px;
}
.pcs-pm-name {
  font-size: 14px; font-weight: 600;
  color: var(--text, #f5f5f5);
  display: inline-flex; align-items: baseline; gap: 6px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.pcs-pm-sub {
  font-size: 12px; font-weight: 400;
  color: var(--sub, rgba(255,255,255,0.55));
}
.pcs-pm-chev {
  flex-shrink: 0;
  font-size: 20px;
  color: var(--sub, rgba(255,255,255,0.4));
  font-weight: 300;
}
.pcs-pay-method-warn {
  border-color: rgba(244, 91, 115, 0.4);
  background: rgba(244, 91, 115, 0.06);
}
.pcs-pay-method-warn .pcs-pm-sub { color: #FCA5A5; }

/* ───── 底部技术详情 1 行入口 ───── */
.pcs-tech-link {
  display: flex; align-items: center; gap: 8px;
  width: 100%;
  padding: 10px 12px;
  margin-top: 12px;
  background: transparent;
  border: none;
  color: var(--sub, rgba(255,255,255,0.5));
  font-size: 12px;
  cursor: pointer;
  transition: color 0.15s;
  font-family: inherit;
}
.pcs-tech-link:hover { color: var(--text, rgba(255,255,255,0.8)); }
.pcs-tech-icon { font-size: 14px; }
.pcs-tech-text { flex: 1; text-align: left; }
.pcs-tech-more {
  font-size: 11px;
  color: rgba(25, 195, 125, 0.7);
  font-weight: 500;
}

/* ───── 子弹层: 共用 mask + sheet 容器 ───── */
.pcs-subsheet-mask {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex; align-items: flex-end; justify-content: center;
  z-index: 10;
  animation: pcs-fade-in 0.18s ease-out;
}
.pcs-subsheet {
  width: 100%;
  max-height: 75%;
  background: var(--bg, #1a1a1a);
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
  box-shadow: 0 -8px 40px rgba(0,0,0,0.5);
  overflow-y: auto;
  animation: pcs-slide-up 0.22s cubic-bezier(0.33, 1, 0.68, 1);
}
@keyframes pcs-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes pcs-slide-up {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
.pcs-subsheet-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line, rgba(255, 255, 255, 0.08));
  position: sticky; top: 0;
  background: var(--bg, #1a1a1a);
  z-index: 1;
}
.pcs-subsheet-title {
  font-size: 15px; font-weight: 700;
  color: var(--text, #f5f5f5);
}
.pcs-subsheet-close {
  background: transparent;
  border: none;
  color: var(--sub, rgba(255,255,255,0.5));
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  padding: 0 4px;
  font-family: inherit;
}
.pcs-subsheet-close:hover { color: var(--text, #f5f5f5); }
.pcs-subsheet-tip {
  padding: 8px 16px;
  font-size: 11px;
  color: rgba(247, 147, 26, 0.75);
  background: rgba(247, 147, 26, 0.06);
  border-bottom: 1px solid rgba(247, 147, 26, 0.12);
}
.pcs-subsheet-footer {
  padding: 10px 16px 14px;
  text-align: center;
  border-top: 1px solid var(--line, rgba(255, 255, 255, 0.08));
}
.pcs-subsheet-safety-link {
  background: transparent;
  border: none;
  font-size: 12px;
  color: rgba(25, 195, 125, 0.75);
  cursor: pointer;
  padding: 4px 8px;
  font-family: inherit;
}
.pcs-subsheet-safety-link:hover { color: #19C37D; }

/* ───── 资产列表 (subsheet 内, 替换原 pcs-asset-cards) ───── */
.pcs-asset-list {
  list-style: none;
  padding: 6px 0 14px;
  margin: 0;
}
.pcs-asset-item {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 16px;
  cursor: pointer;
  transition: background 0.15s;
}
.pcs-asset-item:hover:not(.disabled) {
  background: rgba(255, 255, 255, 0.04);
}
.pcs-asset-item.active {
  background: rgba(247, 147, 26, 0.08);
}
.pcs-asset-item.disabled {
  cursor: not-allowed;
  opacity: 0.4;
}
.pcs-asset-item.no-balance .pcs-ai-sub {
  color: rgba(255, 255, 255, 0.35);
}
.pcs-ai-icon {
  font-size: 22px;
  width: 40px; height: 40px;
  display: inline-flex; align-items: center; justify-content: center;
  background: rgba(255, 255, 255, 0.08); /* fallback, inline style 覆盖为品牌色 */
  border: 1px solid transparent;         /* w97 · inline borderColor 覆盖为品牌色 33% */
  border-radius: 50%;
  flex-shrink: 0;
  transition: background 0.15s, border-color 0.15s, box-shadow 0.15s;
}
.pcs-asset-item.active .pcs-ai-icon {
  /* w97 · 选中态用 ring 外环突出 (避免覆盖 inline 品牌色 bg) */
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.15);
}
.pcs-ai-main {
  flex: 1; min-width: 0;
  display: flex; flex-direction: column; gap: 2px;
}
.pcs-ai-name {
  font-size: 14px; font-weight: 600;
  color: var(--text, #f5f5f5);
}
.pcs-ai-sub {
  font-size: 12px;
  color: var(--sub, rgba(255,255,255,0.5));
}
.pcs-ai-radio {
  flex-shrink: 0;
  width: 20px; height: 20px;
  border: 2px solid rgba(255,255,255,0.25);
  border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  transition: all 0.15s;
}
.pcs-ai-radio.checked {
  border-color: #F7931A;
  background: #F7931A;
}
.pcs-ai-dot {
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}

</style>
