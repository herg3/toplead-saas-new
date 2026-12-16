<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="我的收入" fallback-url="/pages/coach/workbench/index" />

    <LoadingSpinner v-if="loading" text="加载收入数据..." />

    <scroll-view
      v-else
      scroll-y
      class="page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="page__inner">
        <!-- 收入统计卡片 -->
        <view class="page__stats">
          <view class="page__stat" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
            <text class="page__stat-value" :style="{ color: tc.primaryColor }">{{ summary.todayAmount || 0 }}</text>
            <text class="page__stat-label" :style="{ color: tc.textMutedColor }">今日收入</text>
          </view>
          <view class="page__stat" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
            <text class="page__stat-value" :style="{ color: tc.primaryColor }">{{ summary.weekAmount || 0 }}</text>
            <text class="page__stat-label" :style="{ color: tc.textMutedColor }">本周收入</text>
          </view>
          <view class="page__stat" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
            <text class="page__stat-value" :style="{ color: tc.primaryColor }">{{ summary.monthAmount || 0 }}</text>
            <text class="page__stat-label" :style="{ color: tc.textMutedColor }">本月收入</text>
          </view>
        </view>

        <!-- 收入汇总 -->
        <view class="page__summary" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__summary-row">
            <text class="page__summary-label" :style="{ color: tc.textSecondaryColor }">总收入</text>
            <text class="page__summary-val" :style="{ color: tc.textColor }">¥{{ summary.totalAmount || 0 }}</text>
          </view>
          <view class="page__summary-row" :style="{ borderTop: `1rpx solid ${tc.outlineColor}` }">
            <text class="page__summary-label" :style="{ color: tc.textSecondaryColor }">待结算</text>
            <text class="page__summary-val" :style="{ color: '#ddad67' }">¥{{ summary.pendingAmount || 0 }}</text>
          </view>
          <view class="page__summary-row" :style="{ borderTop: `1rpx solid ${tc.outlineColor}` }">
            <text class="page__summary-label" :style="{ color: tc.textSecondaryColor }">已结算</text>
            <text class="page__summary-val" :style="{ color: '#79ba8f' }">¥{{ summary.paidAmount || 0 }}</text>
          </view>
          <view class="page__summary-row" :style="{ borderTop: `1rpx solid ${tc.outlineColor}` }">
            <text class="page__summary-label" :style="{ color: tc.textSecondaryColor }">可提现</text>
            <text class="page__summary-val" :style="{ color: tc.primaryColor }">¥{{ summary.availableAmount || 0 }}</text>
          </view>
        </view>

        <!-- 提现按钮 -->
        <view class="page__withdraw-btn">
          <ThemeButton type="primary" size="large" block @click="goWithdraw">申请提现</ThemeButton>
        </view>

        <!-- 收入明细 -->
        <view class="page__card" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__card-header">
            <text class="page__card-title" :style="{ color: tc.textColor }">收入明细</text>
          </view>

          <EmptyState
            v-if="earningsList.length === 0"
            icon="○"
            title="暂无收入记录"
            subtitle="完成课程后会显示收入"
          />

          <view v-else class="page__detail-list">
            <view
              v-for="item in earningsList"
              :key="item.date + item.courseName"
              class="page__detail-item"
              :style="{ background: tc.softFillColor, borderColor: tc.outlineColor }"
            >
              <view class="page__detail-left">
                <text class="page__detail-name" :style="{ color: tc.textColor }">{{ item.courseName }}</text>
                <text class="page__detail-date" :style="{ color: tc.textMutedColor }">{{ formatDate(item.date) }}</text>
              </view>
              <view class="page__detail-right">
                <text class="page__detail-amount" :style="{ color: tc.primaryColor }">+¥{{ item.amount }}</text>
                <view class="page__detail-badge" :style="getEarningStatusStyle(item.status)">
                  {{ getStatusText(item.status) }}
                </view>
              </view>
            </view>
          </view>
        </view>

        <!-- 收入规则 -->
        <view
          class="page__card"
          :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow, padding: '24rpx' }"
        >
          <view class="page__rules-header" @click="showRules = !showRules">
            <text class="page__rules-title" :style="{ color: tc.textColor }">收入规则说明</text>
            <text class="page__rules-arrow" :style="{ color: tc.textMutedColor }">{{ showRules ? '▲' : '▼' }}</text>
          </view>
          <view v-if="showRules" class="page__rules-body" :style="{ borderTop: `1rpx solid ${tc.outlineColor}` }">
            <text class="page__rules-text" :style="{ color: tc.textSecondaryColor }">1. 课程结束后，收入进入待结算状态</text>
            <text class="page__rules-text" :style="{ color: tc.textSecondaryColor }">2. 每月 1 日结算上月收入</text>
            <text class="page__rules-text" :style="{ color: tc.textSecondaryColor }">3. 结算后的收入可申请提现</text>
            <text class="page__rules-text" :style="{ color: tc.textSecondaryColor }">4. 提现最低金额 100 元</text>
            <text class="page__rules-text" :style="{ color: tc.textSecondaryColor }">5. 提现申请 1-3 个工作日到账</text>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import { coachPageGuard } from '@/utils/coach-auth'
import { getEarnings } from '@/services/coach-service'
import { formatDate } from '@/utils/formatters'
import type { Earnings, EarningsSummary } from '@/types/coach'
import PageTopBar from '@/components/page-top-bar.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import EmptyState from '@/components/empty-state.vue'
import ThemeButton from '@/components/theme-button.vue'

const { tc, pageStyle } = usePageTheme()

const loading = ref(false)
const refreshing = ref(false)
const showRules = ref(false)

const summary = ref<EarningsSummary & { todayAmount?: number; weekAmount?: number; monthAmount?: number }>({
  totalAmount: 0,
  pendingAmount: 0,
  paidAmount: 0,
  withdrawnAmount: 0,
  availableAmount: 0,
  todayAmount: 0,
  weekAmount: 0,
  monthAmount: 0,
})

const earningsList = ref<Earnings[]>([])

const getStatusText = (status: string) => {
  const map: Record<string, string> = { PENDING: '待结算', PAID: '已结算', WITHDRAWN: '已提现' }
  return map[status] || status
}

const getEarningStatusStyle = (status: string) => {
  const s = (status || '').toUpperCase()
  if (s === 'PENDING') return { background: 'rgba(221, 173, 103, 0.12)', color: '#ddad67' }
  if (s === 'PAID') return { background: 'rgba(121, 186, 143, 0.12)', color: '#79ba8f' }
  return { background: 'rgba(151, 143, 128, 0.12)', color: tc.value.textMutedColor }
}

const calcAmount = (list: Earnings[], daysBack: number) => {
  const threshold = new Date()
  threshold.setDate(threshold.getDate() - daysBack)
  const ts = threshold.toISOString().split('T')[0]
  return list.filter((i) => i.date >= ts).reduce((s, i) => s + i.amount, 0)
}

const loadEarnings = async () => {
  loading.value = true
  try {
    const end = new Date()
    const start = new Date()
    start.setDate(start.getDate() - 30)

    const result = await getEarnings({
      startDate: start.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0],
    })

    earningsList.value = result.list
    const today = new Date().toISOString().split('T')[0]
    summary.value = {
      ...result.summary,
      todayAmount: result.list.filter((i) => i.date === today).reduce((s, i) => s + i.amount, 0),
      weekAmount: calcAmount(result.list, 7),
      monthAmount: calcAmount(result.list, 30),
    }
  } catch (error) {
    console.error('加载收入数据失败:', error)
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const onRefresh = () => {
  refreshing.value = true
  loadEarnings()
}

const goWithdraw = () => {
  uni.navigateTo({ url: '/pages/coach/withdraw/index' })
}

onShow(() => {
  if (!coachPageGuard()) return
  loadEarnings()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 132rpx 24rpx calc(160rpx + env(safe-area-inset-bottom));
  }

  /* 统计卡片 */
  &__stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16rpx;
    margin-bottom: 22rpx;
  }

  &__stat {
    border: 1rpx solid transparent;
    border-radius: 28rpx;
    padding: 24rpx 18rpx;
    text-align: center;
  }

  &__stat-value {
    display: block;
    font-size: 42rpx;
    font-weight: 900;
  }

  &__stat-label {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
  }

  /* 收入汇总 */
  &__summary {
    border: 1rpx solid transparent;
    border-radius: 28rpx;
    padding: 24rpx;
    margin-bottom: 22rpx;
  }

  &__summary-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16rpx 0;
  }

  &__summary-label {
    font-size: 26rpx;
  }

  &__summary-val {
    font-size: 30rpx;
    font-weight: 800;
  }

  /* 提现按钮 */
  &__withdraw-btn {
    margin-bottom: 22rpx;
  }

  /* 卡片区块 */
  &__card {
    border: 1rpx solid transparent;
    border-radius: 28rpx;
    padding: 28rpx 24rpx;
    margin-bottom: 22rpx;
  }

  &__card-header {
    margin-bottom: 22rpx;
  }

  &__card-title {
    font-size: 30rpx;
    font-weight: 800;
  }

  /* 收入明细 */
  &__detail-list {
    display: flex;
    flex-direction: column;
    gap: 14rpx;
  }

  &__detail-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
    padding: 20rpx;
    border: 1rpx solid transparent;
    border-radius: 20rpx;
  }

  &__detail-left {
    flex: 1;
    min-width: 0;
  }

  &__detail-name {
    display: block;
    font-size: 28rpx;
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__detail-date {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
  }

  &__detail-right {
    text-align: right;
    flex-shrink: 0;
  }

  &__detail-amount {
    display: block;
    font-size: 30rpx;
    font-weight: 800;
  }

  &__detail-badge {
    display: inline-block;
    margin-top: 8rpx;
    padding: 4rpx 14rpx;
    border-radius: 999rpx;
    font-size: 18rpx;
    font-weight: 600;
  }

  /* 收入规则 */
  &__rules-header {
    display: flex;
    align-items: center;
    justify-content: space-between;

    &:active {
      opacity: 0.7;
    }
  }

  &__rules-title {
    font-size: 28rpx;
    font-weight: 700;
  }

  &__rules-arrow {
    font-size: 22rpx;
  }

  &__rules-body {
    display: flex;
    flex-direction: column;
    gap: 14rpx;
    margin-top: 20rpx;
    padding-top: 20rpx;
  }

  &__rules-text {
    font-size: 24rpx;
    line-height: 1.6;
  }
}
</style>
