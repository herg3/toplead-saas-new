<template>
  <view class="page" :style="pageStyle">
    <scroll-view
      scroll-y
      class="page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
      @scrolltolower="onLoadMore"
    >
      <view class="page__body">
        <view :style="{ height: `${statusBarHeight + 12}px` }"></view>

        <view class="page__intro">
          <text class="page__store">{{ storeName }}</text>
          <text class="page__title">我的预约</text>
          <text class="page__subtitle">预约样式会自动跟随门店装修配置</text>
          <view class="page__badge">
            <text class="page__badge-text">{{ currentTabLabel }}</text>
          </view>
        </view>

        <view class="page__tabs">
          <view
            v-for="tab in tabs"
            :key="tab.value"
            class="page__tab"
            :class="{ 'page__tab--active': activeTab === tab.value }"
            @tap="changeTab(tab.value)"
          >
            <text>{{ tab.label }}</text>
          </view>
        </view>

        <LoadingSpinner v-if="loading && bookings.length === 0" :text="loadingText" />

        <EmptyState
          v-else-if="bookings.length === 0"
          icon="⌁"
          title="还没有预约记录"
          subtitle="完成课程预约后，这里会自动展示你的预约状态。"
        />

        <view v-else class="page__list">
          <view
            v-for="booking in bookings"
            :key="booking.id"
            class="page__card"
            @tap="goBookingDetail(booking.id)"
          >
            <view class="page__card-head">
              <view class="page__course">
                <RemoteImage
                  :src="booking.course?.coverImage || '/static/course-default.png'"
                  mode="aspectFill"
                  class="page__course-cover"
                  fallback="/static/course-default.png"
                />
                <view class="page__course-body">
                  <text class="page__course-name">{{ booking.course?.name }}</text>
                  <text class="page__course-meta">
                    {{ coachLabel }}：{{ booking.course?.coachName || `${storeName} 教练` }}
                  </text>
                </view>
              </view>

            </view>

            <view class="page__status-row">
              <text class="page__status-chip" :class="statusChipClass(booking.status)">
                {{ getStatusText(booking.status) }}
              </text>
            </view>

            <view class="page__meta-grid">
              <view class="page__meta-item">
                <text class="page__meta-label">时间</text>
                <text class="page__meta-value">
                  {{ formatTimeRange(booking.course?.startTime, booking.course?.endTime) }}
                </text>
              </view>
              <view class="page__meta-item">
                <text class="page__meta-label">日期</text>
                <text class="page__meta-value">{{ formatDate(booking.course?.startTime) }}</text>
              </view>
              <view class="page__meta-item page__meta-item--wide">
                <text class="page__meta-label">门店</text>
                <text class="page__meta-value">{{ storeName }} · 预约中心</text>
              </view>
            </view>

            <view class="page__card-footer">
              <view class="page__attendees">
                <view class="page__avatar-stack">
                  <view class="page__avatar">
                    <RemoteImage
                      :src="booking.course?.coachAvatar || '/static/avatar-default.png'"
                      mode="aspectFill"
                      class="page__avatar-image"
                      fallback="/static/avatar-default.png"
                    />
                  </view>
                  <view class="page__avatar page__avatar--ghost">
                    <text>U</text>
                  </view>
                  <view class="page__avatar page__avatar--count">
                    <text>+{{ Math.max(0, (booking.course?.bookedCount || 0) - 2) }}</text>
                  </view>
                </view>
                <text class="page__attendee-text">
                  已预约 {{ booking.course?.bookedCount || 0 }}/{{ booking.course?.capacity || 0 }}
                </text>
              </view>

              <button class="page__ticket-btn" @tap.stop="viewTicket(booking.id)">
                {{ booking.status === 'CONFIRMED' ? '查看券码' : '查看详情' }}
              </button>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>

    <CustomTabBar current="/pages/user/my-bookings/index" />
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { storeToRefs } from 'pinia'
import CustomTabBar from '@/components/CustomTabBar/index.vue'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import RemoteImage from '@/components/remote-image.vue'
import { getMyBookings } from '@/services/booking.service'
import { useThemeStore } from '@/store/theme'
import { syncCustomTabBar } from '@/utils/navigation'
import { formatDate, formatDateTime } from '@/utils/formatters'
import { resolveThemeConfig } from '@/utils/theme-config'
import type { Booking } from '@/types'

const themeStore = useThemeStore()
const { themeConfig } = storeToRefs(themeStore)

const tabs = [
  { label: '待上课', value: 'CONFIRMED' },
  { label: '已完成', value: 'CHECKED_IN' },
  { label: '已取消', value: 'CANCELLED' },
]

const activeTab = ref('CONFIRMED')
const bookings = ref<Booking[]>([])
const loading = ref(false)
const refreshing = ref(false)
const statusBarHeight = ref(0)

const tc = computed(() => {
  return resolveThemeConfig(themeConfig.value as any)
})

const storeName = computed(() => themeConfig.value.storeNameDisplay || themeConfig.value.storeName || 'TOPLEAD')
const coachLabel = computed(() => themeConfig.value.coachLabel || '教练')
const currentTabLabel = computed(() => tabs.find((tab) => tab.value === activeTab.value)?.label || '预约')
const loadingText = computed(() => `正在加载${currentTabLabel.value}记录...`)

const pageStyle = computed(() => ({
  background: tc.value.bgColor,
  '--page-primary': tc.value.primaryColor,
  '--page-secondary': tc.value.secondaryColor,
  '--page-surface': tc.value.surfaceColor,
  '--page-surface-low': tc.value.surfaceLowColor,
  '--page-text': tc.value.textColor,
  '--page-text-secondary': tc.value.textSecondaryColor,
  '--page-text-muted': tc.value.textMutedColor,
  '--page-border': tc.value.outlineColor,
  '--page-shadow': tc.value.cardShadow,
  '--page-soft': tc.value.softFillColor,
}))

const getStatusText = (status: string) =>
  ({
    CONFIRMED: '待上课',
    WAITLIST: '候补中',
    CHECKED_IN: '已完成',
    CANCELLED: '已取消',
    NO_SHOW: '未到店',
  }[status] || status)

const statusChipClass = (status: string) =>
  `page__status-chip--${status.toLowerCase().replace(/_/g, '-')}`

const formatTimeRange = (start?: string, end?: string) => {
  if (!start) return ''
  const startText = formatDateTime(start).split(' ')[1] || ''
  const endText = end ? formatDateTime(end).split(' ')[1] || '' : ''
  return endText ? `${startText} - ${endText}` : startText
}

const loadBookings = async () => {
  loading.value = true
  try {
    const result = await getMyBookings({
      page: 1,
      pageSize: 20,
      status: activeTab.value as any,
    })
    bookings.value = Array.isArray(result?.items) ? result.items : []
  } catch (error) {
    console.error('loadBookings failed', error)
    bookings.value = []
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const changeTab = (tab: string) => {
  if (activeTab.value === tab) return
  activeTab.value = tab
  loadBookings()
}

const onRefresh = () => {
  refreshing.value = true
  loadBookings()
}

const onLoadMore = () => {}

const goBookingDetail = (id: number) => {
  uni.navigateTo({ url: `/pages/user/booking-detail/index?id=${id}` })
}

const viewTicket = (id: number) => {
  goBookingDetail(id)
}

onMounted(() => {
  const sys = uni.getSystemInfoSync()
  statusBarHeight.value = sys.statusBarHeight || 0
  loadBookings()
})

onShow(() => {
  syncCustomTabBar(2)
  loadBookings()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  color: var(--page-text);

  &__scroll {
    height: 100vh;
  }

  &__body {
    padding: 0 24rpx calc(190rpx + env(safe-area-inset-bottom));
  }

  &__intro {
    margin-bottom: 24rpx;
    padding: 6rpx 4rpx 0;
  }

  &__store {
    display: block;
    font-size: 20rpx;
    font-weight: 800;
    letter-spacing: 3rpx;
    text-transform: uppercase;
    color: var(--page-primary);
  }

  &__title {
    display: block;
    margin-top: 8rpx;
    font-size: 42rpx;
    font-weight: 900;
    line-height: 1.08;
    color: var(--page-text);
  }

  &__subtitle {
    display: block;
    margin-top: 10rpx;
    font-size: 22rpx;
    line-height: 1.6;
    color: var(--page-text-muted);
  }

  &__badge {
    margin-top: 18rpx;
    display: inline-flex;
    align-items: center;
    padding: 12rpx 18rpx;
    border-radius: 999rpx;
    background: var(--page-soft);
    border: 1rpx solid var(--page-border);
  }

  &__badge-text {
    font-size: 20rpx;
    font-weight: 800;
    color: var(--page-primary);
  }

  &__tabs {
    display: flex;
    gap: 28rpx;
    margin: 10rpx 4rpx 10rpx;
  }

  &__tab {
    padding: 10rpx 2rpx 14rpx;
    border-bottom: 3rpx solid transparent;
    color: var(--page-text-muted);
    font-size: 24rpx;
    font-weight: 700;
  }

  &__tab--active {
    color: var(--page-primary);
    border-bottom-color: var(--page-primary);
  }

  &__list {
    margin-top: 22rpx;
    display: flex;
    flex-direction: column;
    gap: 20rpx;
  }

  &__card {
    padding: 24rpx;
    border-radius: 28rpx;
    background: var(--page-surface);
    border: 1rpx solid var(--page-border);
    box-shadow: var(--page-shadow);
  }

  &__card-head {
    display: flex;
    align-items: stretch;
  }

  &__course {
    display: flex;
    align-items: flex-start;
    gap: 18rpx;
    min-width: 0;
    width: 100%;
  }

  &__course-cover {
    width: 144rpx;
    height: 112rpx;
    border-radius: 20rpx;
    flex-shrink: 0;
    background: var(--page-surface-low);
  }

  &__course-body {
    min-width: 0;
    flex: 1;
  }

  &__course-name {
    display: block;
    font-size: 30rpx;
    font-weight: 900;
    line-height: 1.2;
    color: var(--page-text);
  }

  &__course-meta {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
    line-height: 1.45;
    color: var(--page-text-muted);
  }

  &__status-row {
    margin-top: 16rpx;
    display: flex;
    justify-content: flex-start;
  }

  &__status-chip {
    padding: 8rpx 16rpx;
    border-radius: 999rpx;
    font-size: 18rpx;
    font-weight: 800;
    letter-spacing: 1rpx;
    background: var(--page-soft);
    color: var(--page-primary);
  }

  &__status-chip--checked-in {
    color: rgba(255, 255, 255, 0.82);
    background: rgba(255, 255, 255, 0.08);
  }

  &__status-chip--cancelled,
  &__status-chip--no-show {
    color: rgba(255, 255, 255, 0.72);
    background: rgba(255, 68, 68, 0.1);
  }

  &__meta-grid {
    margin-top: 18rpx;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14rpx 16rpx;
  }

  &__meta-item {
    min-width: 0;
  }

  &__meta-item--wide {
    grid-column: span 2;
  }

  &__meta-label {
    display: block;
    font-size: 18rpx;
    font-weight: 700;
    color: var(--page-text-muted);
  }

  &__meta-value {
    display: block;
    margin-top: 8rpx;
    font-size: 24rpx;
    font-weight: 600;
    color: var(--page-text);
  }

  &__card-footer {
    margin-top: 20rpx;
    padding-top: 16rpx;
    border-top: 1rpx solid var(--page-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
  }

  &__attendees {
    min-width: 0;
  }

  &__avatar-stack {
    display: flex;
    align-items: center;
  }

  &__avatar {
    width: 36rpx;
    height: 36rpx;
    border-radius: 50%;
    overflow: hidden;
    margin-left: -10rpx;
    border: 2rpx solid var(--page-surface);
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--page-surface-low);

    &:first-child {
      margin-left: 0;
    }
  }

  &__avatar-image {
    width: 100%;
    height: 100%;
  }

  &__avatar--ghost {
    color: var(--page-text-muted);
    font-size: 16rpx;
    font-weight: 800;
  }

  &__avatar--count {
    color: #fff;
    font-size: 14rpx;
    font-weight: 800;
    background: var(--page-primary);
  }

  &__attendee-text {
    display: block;
    margin-top: 10rpx;
    font-size: 20rpx;
    color: var(--page-text-muted);
  }

  &__ticket-btn {
    flex-shrink: 0;
    min-width: 176rpx;
    height: 72rpx;
    padding: 0 22rpx;
    border: none;
    border-radius: 20rpx;
    background: linear-gradient(135deg, var(--page-primary), var(--page-secondary));
    color: #fff;
    font-size: 24rpx;
    font-weight: 800;
    line-height: 72rpx;
  }

  &__ticket-btn::after {
    border: none;
  }
}
</style>
