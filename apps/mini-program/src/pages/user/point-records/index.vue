<template>
  <view class="point-records-page" :style="pageStyle">
    <view class="point-records-page__header" :style="headerStyle">
      <view class="point-records-page__header-inner" :style="headerInnerStyle">
        <view class="point-records-page__header-left">
          <view class="point-records-page__back" @tap="goBack">
            <AppIcon name="back" :size="30" :color="tc.primaryColor" />
          </view>
          <text class="point-records-page__brand">{{ brandText }}</text>
        </view>

        <view class="point-records-page__header-action point-records-page__header-action--text" @tap="handleCheckIn">
          <text>签到</text>
        </view>
      </view>
    </view>

    <scroll-view
      scroll-y
      class="point-records-page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="point-records-page__content">
        <view class="point-records-page__intro">
          <text class="point-records-page__kicker">积分资产</text>
          <text class="point-records-page__title">积分明细</text>
          <text class="point-records-page__subtitle">完成预约、商城订单和活动任务后，积分会自动累计并记录在这里。</text>
        </view>

        <view class="point-records-page__stats">
          <view class="point-records-page__hero-stat" :style="heroStatStyle">
            <view>
              <text class="point-records-page__stat-label">当前余额</text>
              <view class="point-records-page__hero-value-row">
                <text class="point-records-page__hero-value">{{ balance }}</text>
                <text class="point-records-page__hero-unit">分</text>
              </view>
            </view>

            <view class="point-records-page__hero-icon" :style="heroIconStyle">
              <AppIcon name="gem" :size="34" :color="tc.primaryColor" />
            </view>
          </view>

          <view class="point-records-page__mini-stat" :style="cardStyle">
            <text class="point-records-page__stat-label">累计记录</text>
            <view class="point-records-page__mini-value-row">
              <text class="point-records-page__mini-value">{{ records.length }}</text>
              <text class="point-records-page__mini-unit">条</text>
            </view>
          </view>

          <view class="point-records-page__mini-stat" :style="cardStyle">
            <text class="point-records-page__stat-label">增加记录</text>
            <view class="point-records-page__mini-value-row">
              <text class="point-records-page__mini-value">{{ positiveCount }}</text>
              <text class="point-records-page__mini-unit">条</text>
            </view>
          </view>

          <view class="point-records-page__mini-stat" :style="cardStyle">
            <text class="point-records-page__stat-label">连续签到</text>
            <view class="point-records-page__mini-value-row">
              <text class="point-records-page__mini-value">{{ checkInSummary.streakDays }}</text>
              <text class="point-records-page__mini-unit">天</text>
            </view>
          </view>

          <view class="point-records-page__mini-stat" :style="cardStyle">
            <text class="point-records-page__stat-label">今日状态</text>
            <view class="point-records-page__mini-value-row">
              <text class="point-records-page__mini-value point-records-page__mini-value--text">{{ checkInSummary.checkedInToday ? '已签' : '待签' }}</text>
            </view>
          </view>
        </view>

        <view class="point-records-page__redeem-card" :style="cardStyle" @tap="handleCheckIn">
          <view class="point-records-page__redeem-copy">
            <text class="point-records-page__redeem-title">每日签到领积分</text>
            <text class="point-records-page__redeem-desc">每天可签到一次，积分会进入当前余额和积分明细。</text>
          </view>
          <view class="point-records-page__redeem-action">
            <text>{{ checkingIn ? '处理中' : '去签到' }}</text>
          </view>
        </view>

        <view v-if="tasks.length" class="point-records-page__task-section">
          <view class="point-records-page__section-head">
            <text class="point-records-page__section-title">积分任务</text>
            <text class="point-records-page__section-side">{{ tasks.length }} 项</text>
          </view>

          <view
            v-for="task in tasks"
            :key="task.eventType"
            class="point-records-page__task-card"
            :style="cardStyle"
            @tap="handleTaskTap(task)"
          >
            <view class="point-records-page__task-main">
              <view class="point-records-page__task-title-row">
                <text class="point-records-page__task-title">{{ task.title }}</text>
                <text class="point-records-page__task-points">+{{ task.points }}</text>
              </view>
              <text class="point-records-page__task-desc">{{ task.description }}</text>
              <text class="point-records-page__task-meta">累计完成 {{ task.completedTotal }} 次</text>
            </view>
            <view class="point-records-page__task-action" :class="`point-records-page__task-action--${task.status}`">
              <text>{{ getTaskActionText(task) }}</text>
            </view>
          </view>
        </view>

        <view class="point-records-page__redeem-card" :style="cardStyle" @tap="goRedeemCoupons">
          <view class="point-records-page__redeem-copy">
            <text class="point-records-page__redeem-title">积分兑换优惠券</text>
            <text class="point-records-page__redeem-desc">使用当前积分兑换商城优惠券，兑换后可在结算时抵扣。</text>
          </view>
          <view class="point-records-page__redeem-action">
            <text>去兑换</text>
          </view>
        </view>

        <view class="point-records-page__redeem-card" :style="cardStyle" @tap="goRedeemCenter">
          <view class="point-records-page__redeem-copy">
            <text class="point-records-page__redeem-title">积分兑换中心</text>
            <text class="point-records-page__redeem-desc">可兑换课程权益、会员卡、活动名额和实体商品。</text>
          </view>
          <view class="point-records-page__redeem-action">
            <text>进入</text>
          </view>
        </view>

        <LoadingSpinner
          v-if="loading && !records.length"
          class="point-records-page__loading"
          text="正在加载积分明细..."
          :color="tc.primaryColor"
        />

        <view v-else-if="records.length" class="point-records-page__list">
          <view
            v-for="item in records"
            :key="item.id"
            class="record-card"
            :style="cardStyle"
          >
            <view class="record-card__main">
              <text class="record-card__name">{{ getRecordTitle(item) }}</text>
              <text class="record-card__desc">{{ item.description || getRecordTypeText(item.type) }}</text>
              <text class="record-card__time">{{ formatTime(item.createdAt) }}</text>
            </view>

            <view class="record-card__side">
              <text class="record-card__points" :style="getPointStyle(item.points)">
                {{ item.points > 0 ? `+${item.points}` : item.points }}
              </text>
              <text class="record-card__balance">余额 {{ item.balance }}</text>
            </view>
          </view>
        </view>

        <view v-else class="point-records-page__empty" :style="emptyCardStyle">
          <EmptyState
            icon="○"
            title="暂无积分记录"
            subtitle="积分发生变动后，会在这里展示增加、消耗与余额。"
          />
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { storeToRefs } from 'pinia'
import AppIcon from '@/components/AppIcon.vue'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import {
  checkInForPoints,
  getMyPointRecords,
  getMyPointTasks,
  type PointCheckInSummary,
  type PointRecordItem,
  type PointTaskItem,
} from '@/services/coupon-service'
import { useThemeStore } from '@/store/theme'
import { safeNavigateBack } from '@/utils/navigation'
import { resolveThemeConfig } from '@/utils/theme-config'

const themeStore = useThemeStore()
const { themeConfig } = storeToRefs(themeStore)
const tc = computed(() => resolveThemeConfig(themeConfig.value as any))

const loading = ref(false)
const refreshing = ref(false)
const checkingIn = ref(false)
const balance = ref(0)
const records = ref<PointRecordItem[]>([])
const tasks = ref<PointTaskItem[]>([])
const checkInSummary = ref<PointCheckInSummary>({
  checkedInToday: false,
  streakDays: 0,
  today: 0,
  totalCheckInDays: 0,
})

const brandText = computed(() => {
  const storeName = String(tc.value.storeName || 'TOPLEAD')
  return storeName.includes('健身') ? storeName : `${storeName} 健身`
})
const positiveCount = computed(() => records.value.filter((item) => item.points > 0).length)

const pageStyle = computed(() => ({
  background: tc.value.bgColor,
  '--page-bg': tc.value.bgColor,
  '--page-surface': tc.value.surfaceColor,
  '--page-surface-low': tc.value.surfaceLowColor,
  '--page-surface-high': tc.value.surfaceHighColor,
  '--page-text': tc.value.textColor,
  '--page-text-secondary': tc.value.textSecondaryColor,
  '--page-text-muted': tc.value.textMutedColor,
  '--page-primary': tc.value.primaryColor,
  '--page-secondary': tc.value.secondaryColor,
  '--page-outline': tc.value.outlineColor,
  '--page-shadow': tc.value.cardShadow,
  '--primary-color': tc.value.primaryColor,
  '--secondary-color': tc.value.secondaryColor,
  '--surface-color': tc.value.surfaceColor,
  '--surface-low-color': tc.value.surfaceLowColor,
  '--surface-high-color': tc.value.surfaceHighColor,
  '--text-color': tc.value.textColor,
  '--text-secondary': tc.value.textSecondaryColor,
  '--text-muted': tc.value.textMutedColor,
  '--border-color': tc.value.outlineColor,
  '--card-shadow': tc.value.cardShadow,
}))

const headerStyle = computed(() => ({
  background: tc.value.navBgColor,
  borderBottom: `1rpx solid ${tc.value.navBorderColor}`,
}))

const headerInnerStyle = computed(() => {
  const statusBarHeight = uni.getSystemInfoSync().statusBarHeight || 0
  return {
    paddingTop: `${statusBarHeight + 14}px`,
    minHeight: `${statusBarHeight + 58}px`,
  }
})

const cardStyle = computed(() => ({
  background: tc.value.surfaceColor,
  border: `1rpx solid ${tc.value.outlineColor}`,
  boxShadow: tc.value.cardShadow,
}))

const heroStatStyle = computed(() => ({
  background: tc.value.surfaceLowColor,
  border: `1rpx solid ${tc.value.outlineColor}`,
  boxShadow: tc.value.cardShadow,
}))

const heroIconStyle = computed(() => ({
  background: tc.value.isDark ? withAlpha(tc.value.primaryColor, 0.08) : withAlpha(tc.value.primaryColor, 0.1),
}))

const emptyCardStyle = computed(() => ({
  background: tc.value.surfaceColor,
  border: `1rpx solid ${tc.value.outlineColor}`,
  boxShadow: tc.value.cardShadow,
}))

function withAlpha(color: string, alpha: number) {
  const normalized = String(color || '').trim()
  if (normalized.startsWith('rgba(') || normalized.startsWith('rgb(')) return normalized
  if (!normalized.startsWith('#')) return normalized

  let hex = normalized.slice(1)
  if (hex.length === 3) {
    hex = hex.split('').map((char) => char + char).join('')
  }
  if (hex.length !== 6) return normalized

  const red = Number.parseInt(hex.slice(0, 2), 16)
  const green = Number.parseInt(hex.slice(2, 4), 16)
  const blue = Number.parseInt(hex.slice(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

function getRecordTypeText(type: string) {
  return {
    booking_complete: '预约完成奖励',
    booking_verified: '预约核销奖励',
    class_completed: '上课完成奖励',
    member_card_purchased: '会员开卡奖励',
    invite_new_customer: '邀请新客奖励',
    activity_registered: '活动报名奖励',
    activity_paid: '活动支付奖励',
    activity_completed: '活动完成奖励',
    birthday_care: '生日关怀奖励',
    daily_checkin: '每日签到奖励',
    mall_order_complete: '商城订单奖励',
    mall_order_completed: '商城订单完成奖励',
    invite_new: '邀请奖励',
    coupon_redeem: '积分兑换',
    admin_adjust: '后台调整',
    mall_order_points_use: '商城积分抵扣',
    mall_order_points_refund: '商城积分退回',
    point_redeem_course: '兑换课程',
    point_redeem_member_card: '兑换会员卡',
    point_redeem_activity: '兑换活动',
    point_redeem_physical: '兑换商品',
  }[type] || '积分变动'
}

function getRecordTitle(item: PointRecordItem) {
  if ((item.type === 'mall_order_complete' || item.type === 'mall_order_completed') && item.relatedId) return `商城订单 #${item.relatedId}`
  return getRecordTypeText(item.type)
}

function getTaskActionText(task: PointTaskItem) {
  if (task.status === 'completed') return '已完成'
  if (task.status === 'pending_workflow') return '待接入'
  return task.actionText || '去完成'
}

function formatTime(value: string) {
  if (!value) return '--'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '--'
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${month}-${day} ${hours}:${minutes}`
}

function getPointStyle(points: number) {
  return {
    color: points < 0 ? '#d34c4c' : tc.value.primaryColor,
  }
}

async function loadRecords(showToast = false) {
  loading.value = true
  try {
    const result = await getMyPointRecords({ page: 1, pageSize: 100 })
    balance.value = result.balance || 0
    records.value = Array.isArray(result.list) ? result.list : []
    if (result.checkIn) {
      checkInSummary.value = result.checkIn
    }

    if (showToast) {
      uni.showToast({ title: '积分明细已刷新', icon: 'none' })
    }
  } catch (error) {
    console.error('load point records failed', error)
    records.value = []
    balance.value = 0
    uni.showToast({ title: '积分明细加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function loadTasks() {
  try {
    const result = await getMyPointTasks()
    balance.value = result.balance || balance.value
    checkInSummary.value = result.checkIn || checkInSummary.value
    tasks.value = Array.isArray(result.tasks) ? result.tasks : []
  } catch (error) {
    console.error('load point tasks failed', error)
    tasks.value = []
  }
}

async function onRefresh() {
  refreshing.value = true
  try {
    await loadRecords()
  } finally {
    refreshing.value = false
  }
}

async function handleCheckIn() {
  if (checkingIn.value) return
  checkingIn.value = true
  try {
    const result = await checkInForPoints()
    uni.showToast({
      title: getCheckInToastText(result),
      icon: 'none',
    })
    if (result.checkIn) checkInSummary.value = result.checkIn
    await Promise.all([loadRecords(), loadTasks()])
  } catch (error) {
    console.error('check in failed', error)
    uni.showToast({ title: '签到失败，请稍后重试', icon: 'none' })
  } finally {
    checkingIn.value = false
  }
}

function getCheckInToastText(result: Awaited<ReturnType<typeof checkInForPoints>>) {
  if (result.success) return '签到成功，积分已到账'
  if (result.checkIn?.checkedInToday || result.checkedIn) return '今天已经签到过了'
  if (result.reason === 'disabled' || result.reason === 'zero_points') return '签到积分未开启'
  return '暂不能签到'
}

function handleTaskTap(task: PointTaskItem) {
  if (task.eventType === 'DAILY_CHECKIN') {
    handleCheckIn()
    return
  }

  if (task.status === 'pending_workflow') {
    uni.showToast({ title: '该任务待业务流程接入', icon: 'none' })
    return
  }

  if (task.route) {
    uni.navigateTo({ url: task.route })
    return
  }

  uni.showToast({ title: task.description || '按页面提示完成任务后自动发放积分', icon: 'none' })
}

function goBack() {
  safeNavigateBack('/pages/user/my-coupons/index')
}

function goRedeemCoupons() {
  uni.navigateTo({ url: '/pages/user/my-coupons/index' })
}

function goRedeemCenter() {
  uni.navigateTo({ url: '/pages/user/point-redeem/index' })
}

onShow(() => {
  loadRecords()
  loadTasks()
})
</script>

<style lang="scss" scoped>
.point-records-page {
  min-height: 100vh;
  color: var(--page-text);
}

.point-records-page__header {
  position: sticky;
  top: 0;
  z-index: 40;
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
}

.point-records-page__header-inner {
  min-height: 128rpx;
  padding: calc(34rpx + env(safe-area-inset-top)) 24rpx 18rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}

.point-records-page__header-left {
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.point-records-page__back,
.point-records-page__header-action {
  width: 56rpx;
  height: 56rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.point-records-page__header-action--text {
  width: auto;
  min-width: 88rpx;
  padding: 0 20rpx;
  border: 1rpx solid var(--page-outline);
  font-size: 22rpx;
  font-weight: 800;
  color: var(--page-primary);
}

.point-records-page__brand {
  font-size: 30rpx;
  line-height: 1.1;
  font-weight: 600;
  color: var(--page-primary);
}

.point-records-page__scroll {
  height: 100vh;
}

.point-records-page__content {
  padding: 28rpx 24rpx calc(120rpx + env(safe-area-inset-bottom));
}

.point-records-page__intro {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.point-records-page__kicker {
  font-size: 18rpx;
  line-height: 1;
  font-weight: 800;
  letter-spacing: 2rpx;
  color: var(--page-primary);
}

.point-records-page__title {
  font-size: 56rpx;
  line-height: 1.06;
  font-weight: 800;
  color: var(--page-text);
}

.point-records-page__subtitle {
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--page-text-secondary);
}

.point-records-page__stats {
  margin-top: 30rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.point-records-page__hero-stat {
  grid-column: span 2 / span 2;
  min-height: 164rpx;
  padding: 28rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
}

.point-records-page__hero-icon {
  width: 82rpx;
  height: 82rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.point-records-page__mini-stat {
  min-height: 118rpx;
  padding: 22rpx 24rpx;
  border-radius: 24rpx;
}

.point-records-page__stat-label {
  display: block;
  font-size: 20rpx;
  line-height: 1;
  letter-spacing: 2rpx;
  color: var(--page-text-muted);
}

.point-records-page__hero-value-row,
.point-records-page__mini-value-row {
  margin-top: 14rpx;
  display: flex;
  align-items: baseline;
  gap: 8rpx;
}

.point-records-page__hero-value {
  font-size: 60rpx;
  line-height: 1;
  font-weight: 800;
  color: var(--page-primary);
}

.point-records-page__hero-unit,
.point-records-page__mini-unit {
  font-size: 22rpx;
  line-height: 1;
  color: var(--page-text-secondary);
}

.point-records-page__mini-value {
  font-size: 42rpx;
  line-height: 1;
  font-weight: 800;
  color: var(--page-text);
}

.point-records-page__mini-value--text {
  font-size: 34rpx;
}

.point-records-page__loading,
.point-records-page__list,
.point-records-page__empty {
  margin-top: 32rpx;
}

.point-records-page__redeem-card {
  margin-top: 18rpx;
  padding: 24rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}

.point-records-page__task-section {
  margin-top: 28rpx;
}

.point-records-page__section-head {
  margin-bottom: 14rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.point-records-page__section-title {
  font-size: 30rpx;
  line-height: 1.3;
  font-weight: 800;
  color: var(--page-text);
}

.point-records-page__section-side {
  font-size: 22rpx;
  color: var(--page-text-muted);
}

.point-records-page__task-card {
  margin-top: 14rpx;
  padding: 22rpx 24rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}

.point-records-page__task-main {
  min-width: 0;
  flex: 1;
}

.point-records-page__task-title-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.point-records-page__task-title {
  min-width: 0;
  flex: 1;
  font-size: 27rpx;
  line-height: 1.35;
  font-weight: 800;
  color: var(--page-text);
}

.point-records-page__task-points {
  flex-shrink: 0;
  font-size: 24rpx;
  line-height: 1;
  font-weight: 900;
  color: var(--page-primary);
}

.point-records-page__task-desc,
.point-records-page__task-meta {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.55;
  color: var(--page-text-muted);
}

.point-records-page__task-action {
  flex-shrink: 0;
  min-width: 92rpx;
  padding: 14rpx 18rpx;
  border-radius: 999rpx;
  background: var(--page-primary);
  text-align: center;
  font-size: 22rpx;
  font-weight: 800;
  color: #ffffff;
}

.point-records-page__task-action--completed {
  background: var(--page-surface-low);
  color: var(--page-text-muted);
}

.point-records-page__task-action--pending_workflow {
  background: var(--page-surface-low);
  color: var(--page-text-muted);
}

.point-records-page__redeem-copy {
  min-width: 0;
  flex: 1;
}

.point-records-page__redeem-title {
  display: block;
  font-size: 28rpx;
  line-height: 1.3;
  font-weight: 800;
  color: var(--page-text);
}

.point-records-page__redeem-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--page-text-muted);
}

.point-records-page__redeem-action {
  flex-shrink: 0;
  padding: 14rpx 22rpx;
  border-radius: 999rpx;
  background: var(--page-primary);
  font-size: 22rpx;
  font-weight: 800;
  color: #ffffff;
}

.point-records-page__list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.point-records-page__empty {
  border-radius: 28rpx;
  overflow: hidden;
}

.record-card {
  padding: 24rpx;
  border-radius: 28rpx;
  display: flex;
  justify-content: space-between;
  gap: 16rpx;
}

.record-card__main {
  flex: 1;
}

.record-card__name {
  display: block;
  font-size: 28rpx;
  line-height: 1.4;
  font-weight: 700;
  color: var(--page-text);
}

.record-card__desc,
.record-card__time,
.record-card__balance {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--page-text-muted);
}

.record-card__side {
  text-align: right;
}

.record-card__points {
  display: block;
  font-size: 34rpx;
  line-height: 1.2;
  font-weight: 900;
}
</style>
