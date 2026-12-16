<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="申请提现" fallback-url="/pages/coach/earnings/index" />

    <LoadingSpinner v-if="loading" text="加载中..." />

    <scroll-view
      v-else
      scroll-y
      class="page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="page__inner">
        <!-- 可提现金额 -->
        <view
          class="page__balance"
          :style="{
            background: `linear-gradient(135deg, ${tc.primaryColor}4D, ${tc.secondaryColor}2E), ${tc.surfaceColor}`,
            borderColor: tc.outlineColor,
            boxShadow: tc.cardShadow,
          }"
        >
          <text :style="{ color: `${tc.primaryColor}B3`, fontSize: '18rpx', letterSpacing: '3rpx', display: 'block' }">WITHDRAW</text>
          <text class="page__balance-label" :style="{ color: tc.textSecondaryColor }">可提现金额（元）</text>
          <text class="page__balance-amount" :style="{ color: tc.textColor }">{{ withdrawInfo.availableAmount || 0 }}</text>
          <text :style="{ color: tc.textMutedColor, fontSize: '22rpx', display: 'block', marginTop: '12rpx' }">最低提现金额 {{ withdrawInfo.minAmount || 100 }} 元</text>
        </view>

        <!-- 提现表单 -->
        <view class="page__card" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__card-title" :style="{ color: tc.textColor }">提现金额</text>
          <view class="page__amount-row" :style="{ background: tc.softFillColor, borderColor: tc.outlineColor }">
            <text :style="{ color: tc.textColor, fontSize: '34rpx', fontWeight: '700' }">¥</text>
            <input
              v-model="amount"
              type="digit"
              placeholder="请输入提现金额"
              class="page__amount-input"
              :style="{ color: tc.textColor }"
              @input="onAmountInput"
            />
            <text
              class="page__amount-all"
              :style="{ background: `linear-gradient(135deg, ${tc.primaryColor}F5, ${tc.secondaryColor}F5)`, color: '#211a13' }"
              @click="setAllAmount"
            >全部</text>
          </view>
          <text v-if="amountError" :style="{ color: '#db7e72', fontSize: '22rpx', display: 'block', marginTop: '12rpx' }">{{ amountError }}</text>
        </view>

        <!-- 提现账户 -->
        <view class="page__card" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__card-title" :style="{ color: tc.textColor }">提现账户</text>
          <view class="page__account-list">
            <view
              v-for="account in accounts"
              :key="account.type"
              class="page__account"
              :style="selectedAccount === account.type
                ? { background: `${tc.primaryColor}0F`, borderColor: tc.primaryColor }
                : { background: tc.softFillColor, borderColor: tc.outlineColor }"
              @click="selectAccount(account.type)"
            >
              <text class="page__account-icon">{{ account.icon }}</text>
              <view class="page__account-body">
                <text :style="{ color: tc.textColor, fontSize: '28rpx', fontWeight: '700', display: 'block' }">{{ account.name }}</text>
                <text :style="{ color: tc.textMutedColor, fontSize: '22rpx', display: 'block', marginTop: '6rpx' }">{{ account.number }}</text>
              </view>
              <text v-if="selectedAccount === account.type" :style="{ color: tc.primaryColor, fontWeight: '700', fontSize: '30rpx' }">✓</text>
            </view>
          </view>
          <text
            class="page__add-account"
            :style="{ color: tc.primaryColor, background: tc.softFillColor, borderColor: tc.outlineColor }"
            @click="addAccount"
          >+ 添加提现账户</text>
        </view>

        <!-- 提交按钮 -->
        <view class="page__submit">
          <ThemeButton type="primary" size="large" block :loading="submitting" :disabled="!canSubmit" @click="submitWithdraw">
            提交申请
          </ThemeButton>
        </view>

        <!-- 提现记录 -->
        <view class="page__card" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__card-title" :style="{ color: tc.textColor }">提现记录</text>

          <EmptyState
            v-if="withdrawRecords.length === 0"
            icon="○"
            title="暂无提现记录"
            subtitle="提交提现申请后会显示记录"
          />

          <view v-else class="page__record-list">
            <view
              v-for="record in withdrawRecords"
              :key="record.id"
              class="page__record"
              :style="{ background: tc.softFillColor, borderColor: tc.outlineColor }"
            >
              <view class="page__record-top" :style="{ borderColor: tc.outlineColor }">
                <text :style="{ color: tc.textColor, fontSize: '34rpx', fontWeight: '800' }">¥{{ record.amount }}</text>
                <view class="page__record-badge" :style="getRecordStatusStyle(record.status)">
                  {{ getStatusText(record.status) }}
                </view>
              </view>
              <view class="page__record-rows">
                <view class="page__record-row">
                  <text :style="{ color: tc.textMutedColor, fontSize: '22rpx', width: '120rpx', flexShrink: '0' }">提现账户</text>
                  <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx' }">{{ record.accountName }}</text>
                </view>
                <view class="page__record-row">
                  <text :style="{ color: tc.textMutedColor, fontSize: '22rpx', width: '120rpx', flexShrink: '0' }">申请时间</text>
                  <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx' }">{{ fmtTime(record.createdAt) }}</text>
                </view>
                <view v-if="record.completedAt" class="page__record-row">
                  <text :style="{ color: tc.textMutedColor, fontSize: '22rpx', width: '120rpx', flexShrink: '0' }">到账时间</text>
                  <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx' }">{{ fmtTime(record.completedAt) }}</text>
                </view>
                <view v-if="record.remark" class="page__record-row">
                  <text :style="{ color: tc.textMutedColor, fontSize: '22rpx', width: '120rpx', flexShrink: '0' }">备注</text>
                  <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx' }">{{ record.remark }}</text>
                </view>
              </view>
            </view>
          </view>
        </view>

        <!-- 提现规则 -->
        <view
          class="page__card"
          :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow, padding: '24rpx' }"
        >
          <view class="page__rules-header" @click="showRules = !showRules">
            <text :style="{ color: tc.textColor, fontSize: '28rpx', fontWeight: '700' }">提现规则说明</text>
            <text :style="{ color: tc.textMutedColor, fontSize: '22rpx' }">{{ showRules ? '▲' : '▼' }}</text>
          </view>
          <view v-if="showRules" class="page__rules-body" :style="{ borderColor: tc.outlineColor }">
            <text v-for="(rule, i) in rulesText" :key="i" :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', lineHeight: '1.6', display: 'block', marginBottom: '14rpx' }">{{ rule }}</text>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import { coachPageGuard } from '@/utils/coach-auth'
import { getWithdrawInfo, submitWithdrawRequest, getWithdrawRecords } from '@/services/coach-service'
import { formatDateTime } from '@/utils/formatters'
import type { WithdrawInfo, WithdrawRecord, WithdrawAccount } from '@/types/coach'
import PageTopBar from '@/components/page-top-bar.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import EmptyState from '@/components/empty-state.vue'
import ThemeButton from '@/components/theme-button.vue'

const { tc, pageStyle } = usePageTheme()

const loading = ref(false)
const refreshing = ref(false)
const submitting = ref(false)
const showRules = ref(false)

const withdrawInfo = ref<WithdrawInfo>({
  availableAmount: 0,
  minAmount: 100,
  maxAmount: 10000,
  dailyLimit: 3,
  todayCount: 0,
  feeRate: 0,
  minFee: 0,
})

const amount = ref('')
const amountError = ref('')
const selectedAccount = ref('')
const accounts = ref<WithdrawAccount[]>([])
const withdrawRecords = ref<WithdrawRecord[]>([])

const canSubmit = computed(() => amount.value && !amountError.value && selectedAccount.value && !submitting.value)

const rulesText = computed(() => [
  `1. 最低提现金额 ${withdrawInfo.value.minAmount || 100} 元`,
  `2. 单次最高提现金额 ${withdrawInfo.value.maxAmount || 10000} 元`,
  `3. 每日最多提现 ${withdrawInfo.value.dailyLimit || 3} 次`,
  '4. 提现申请提交后 1-3 个工作日到账',
  `5. 提现手续费：${withdrawInfo.value.feeRate || 0}%`,
  '6. 请确保提现账户信息正确',
])

const fmtTime = (time: string) => formatDateTime(time)

const getStatusText = (status: string) => {
  const m: Record<string, string> = { PENDING: '审核中', PROCESSING: '处理中', COMPLETED: '已完成', REJECTED: '已拒绝', FAILED: '失败', CANCELLED: '已取消' }
  return m[status] || status
}

const getRecordStatusStyle = (status: string) => {
  const s = (status || '').toUpperCase()
  if (s === 'PENDING') return { background: 'rgba(221, 173, 103, 0.12)', color: '#ddad67' }
  if (s === 'PROCESSING') return { background: `${tc.value.primaryColor}1F`, color: tc.value.primaryColor }
  if (s === 'COMPLETED') return { background: 'rgba(121, 186, 143, 0.12)', color: '#79ba8f' }
  return { background: 'rgba(151, 143, 128, 0.12)', color: tc.value.textMutedColor }
}

const loadWithdrawInfo = async () => {
  loading.value = true
  try {
    const info = await getWithdrawInfo()
    withdrawInfo.value = info
    accounts.value = info.accounts || []
    if (accounts.value.length > 0 && !selectedAccount.value) {
      selectedAccount.value = accounts.value[0].type
    }
  } catch (error) {
    console.error('加载提现信息失败:', error)
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const loadRecords = async () => {
  try {
    withdrawRecords.value = await getWithdrawRecords()
  } catch (error) {
    console.error('加载提现记录失败:', error)
  }
}

const onAmountInput = () => {
  const value = parseFloat(amount.value)
  if (!amount.value) { amountError.value = ''; return }
  if (isNaN(value)) { amountError.value = '请输入有效金额'; return }
  if (value < withdrawInfo.value.minAmount) { amountError.value = `最低提现金额 ${withdrawInfo.value.minAmount} 元`; return }
  if (value > withdrawInfo.value.maxAmount) { amountError.value = `单次最高 ${withdrawInfo.value.maxAmount} 元`; return }
  if (value > withdrawInfo.value.availableAmount) { amountError.value = '提现金额不能超过可提现金额'; return }
  amountError.value = ''
}

const setAllAmount = () => {
  amount.value = Math.min(withdrawInfo.value.availableAmount, withdrawInfo.value.maxAmount).toString()
  onAmountInput()
}

const selectAccount = (type: string) => { selectedAccount.value = type }

const addAccount = () => { uni.showToast({ title: '请联系客服添加提现账户', icon: 'none' }) }

const submitWithdraw = async () => {
  if (!canSubmit.value) return
  if (withdrawInfo.value.todayCount >= withdrawInfo.value.dailyLimit) {
    uni.showToast({ title: `每日最多提现 ${withdrawInfo.value.dailyLimit} 次`, icon: 'none' })
    return
  }
  const value = parseFloat(amount.value)
  const fee = Math.max(value * (withdrawInfo.value.feeRate / 100), withdrawInfo.value.minFee)
  const actual = value - fee

  uni.showModal({
    title: '确认提现',
    content: `提现金额：¥${value}\n手续费：¥${fee.toFixed(2)}\n实际到账：¥${actual.toFixed(2)}`,
    success: async (res) => {
      if (!res.confirm) return
      submitting.value = true
      try {
        await submitWithdrawRequest({ amount: value, accountType: selectedAccount.value })
        uni.showToast({ title: '提现申请已提交', icon: 'success' })
        amount.value = ''
        amountError.value = ''
        await loadWithdrawInfo()
        await loadRecords()
      } catch (error: any) {
        uni.showToast({ title: error.message || '提交失败', icon: 'none' })
      } finally {
        submitting.value = false
      }
    },
  })
}

const onRefresh = () => {
  refreshing.value = true
  Promise.all([loadWithdrawInfo(), loadRecords()])
}

onShow(() => {
  if (!coachPageGuard()) return
  loadWithdrawInfo()
  loadRecords()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;

  &__scroll { height: 100vh; }

  &__inner {
    padding: 132rpx 24rpx calc(160rpx + env(safe-area-inset-bottom));
  }

  &__balance {
    border-radius: 28rpx;
    border: 1rpx solid;
    padding: 34rpx 28rpx;
    margin-bottom: 22rpx;
    text-align: center;
  }

  &__balance-label {
    display: block;
    margin-top: 12rpx;
    font-size: 26rpx;
  }

  &__balance-amount {
    display: block;
    margin-top: 14rpx;
    font-size: 72rpx;
    font-weight: 900;
  }

  &__card {
    border-radius: 28rpx;
    border: 1rpx solid;
    padding: 28rpx 24rpx;
    margin-bottom: 22rpx;
  }

  &__card-title {
    display: block;
    font-size: 28rpx;
    font-weight: 800;
    margin-bottom: 20rpx;
  }

  &__amount-row {
    display: flex;
    align-items: center;
    gap: 14rpx;
    padding: 22rpx;
    border: 1rpx solid;
    border-radius: 20rpx;
  }

  &__amount-input {
    flex: 1;
    font-size: 34rpx;
    font-weight: 700;
  }

  &__amount-all {
    padding: 10rpx 24rpx;
    border-radius: 999rpx;
    font-size: 24rpx;
    font-weight: 600;

    &:active { opacity: 0.7; }
  }

  &__account-list {
    display: flex;
    flex-direction: column;
    gap: 14rpx;
    margin-bottom: 16rpx;
  }

  &__account {
    display: flex;
    align-items: center;
    gap: 16rpx;
    padding: 22rpx;
    border: 2rpx solid;
    border-radius: 20rpx;
  }

  &__account-icon {
    font-size: 42rpx;
    flex-shrink: 0;
  }

  &__account-body {
    flex: 1;
    min-width: 0;
  }

  &__add-account {
    display: block;
    text-align: center;
    padding: 20rpx;
    font-size: 26rpx;
    border: 1rpx solid;
    border-radius: 20rpx;

    &:active { opacity: 0.7; }
  }

  &__submit { margin-bottom: 22rpx; }

  &__record-list {
    display: flex;
    flex-direction: column;
    gap: 16rpx;
  }

  &__record {
    padding: 22rpx;
    border: 1rpx solid;
    border-radius: 20rpx;
  }

  &__record-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 14rpx;
    border-bottom: 1rpx solid;
    margin-bottom: 14rpx;
  }

  &__record-badge {
    padding: 4rpx 14rpx;
    border-radius: 999rpx;
    font-size: 20rpx;
    font-weight: 600;
  }

  &__record-rows {
    display: flex;
    flex-direction: column;
    gap: 10rpx;
  }

  &__record-row {
    display: flex;
    align-items: center;
    gap: 16rpx;
  }

  &__rules-header {
    display: flex;
    align-items: center;
    justify-content: space-between;

    &:active { opacity: 0.7; }
  }

  &__rules-body {
    display: flex;
    flex-direction: column;
    margin-top: 20rpx;
    padding-top: 20rpx;
    border-top: 1rpx solid;
  }
}
</style>
