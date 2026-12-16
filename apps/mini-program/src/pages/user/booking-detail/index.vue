<template>
  <view class="booking-detail-page" :style="pageStyle">
    <PageTopBar title="预约详情" fallback-url="/pages/user/my-bookings/index" />

    <LoadingSpinner v-if="loading" text="正在加载预约详情..." />

    <scroll-view v-else-if="booking" scroll-y class="booking-detail-page__scroll">
      <view v-if="booking.status === 'BOOKED' && booking.verifyCode" class="booking-detail-page__verify">
        <text class="booking-detail-page__verify-label">到店核销码</text>
        <text class="booking-detail-page__verify-code">{{ booking.verifyCode }}</text>
        <text class="booking-detail-page__verify-tip">到店后向教练出示此核销码即可签到。</text>
        <ThemeButton type="default" size="small" @click="copyVerifyCode">复制核销码</ThemeButton>
      </view>

      <view class="booking-detail-page__status">
        <text class="booking-detail-page__status-chip" :class="`booking-detail-page__status-chip--${booking.status.toLowerCase()}`">
          {{ getStatusText(booking.status) }}
        </text>
      </view>

      <view class="booking-detail-page__section">
        <text class="booking-detail-page__section-title">课程信息</text>
        <view class="booking-detail-page__course">
          <RemoteImage
            :src="booking.course?.coverImage || '/static/course-default.png'"
            mode="aspectFill"
            class="booking-detail-page__course-cover"
            fallback="/static/course-default.png"
          />
          <view class="booking-detail-page__course-body">
            <text class="booking-detail-page__course-name">{{ booking.course?.name }}</text>
            <text class="booking-detail-page__course-meta">{{ formatTime(booking.course?.startTime) }}</text>
            <text class="booking-detail-page__course-meta">教练：{{ booking.course?.coachName || 'TOPLEAD 教练' }}</text>
          </view>
        </view>
      </view>

      <view class="booking-detail-page__section">
        <text class="booking-detail-page__section-title">预约信息</text>
        <view class="booking-detail-page__info-list">
          <view class="booking-detail-page__info-item">
            <text class="booking-detail-page__info-label">预约时间</text>
            <text class="booking-detail-page__info-value">{{ formatTime(booking.createdAt) }}</text>
          </view>
          <view class="booking-detail-page__info-item">
            <text class="booking-detail-page__info-label">课程类型</text>
            <text class="booking-detail-page__info-value">{{ booking.course?.type === 'PRIVATE' ? '私教预约' : '精品课程' }}</text>
          </view>
          <view v-if="booking.checkedAt" class="booking-detail-page__info-item">
            <text class="booking-detail-page__info-label">签到时间</text>
            <text class="booking-detail-page__info-value">{{ formatTime(booking.checkedAt) }}</text>
          </view>
        </view>
      </view>

      <view class="booking-detail-page__section">
        <text class="booking-detail-page__section-title">到店提醒</text>
        <view class="booking-detail-page__tips">
          <text>建议提前 10 分钟到店，方便更衣与签到。</text>
          <text>如需取消，请尽量在开课前完成操作。</text>
          <text>课程开始后以门店规则为准处理迟到与爽约。</text>
        </view>
      </view>

      <view class="booking-detail-page__actions">
        <ThemeButton v-if="canCancel" type="danger" size="large" block :loading="cancelling" @click="cancelBooking">
          取消预约
        </ThemeButton>
        <ThemeButton type="default" size="large" block @click="contactService">联系门店</ThemeButton>
      </view>
    </scroll-view>

    <EmptyState
      v-else
      icon="•"
      title="预约不存在"
      subtitle="该预约可能已失效或被删除。"
      :show-button="true"
      button-text="返回"
      @click="goBack"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import RemoteImage from '@/components/remote-image.vue'
import ThemeButton from '@/components/theme-button.vue'
import { formatDateTime } from '@/utils/formatters'
import type { Booking } from '@/types'
import { usePageTheme } from '@/utils/page-theme'

const bookingId = ref(0)
const booking = ref<Booking | null>(null)
const loading = ref(false)
const cancelling = ref(false)
const { pageStyle } = usePageTheme()

const canCancel = computed(() => {
  if (!booking.value || booking.value.status !== 'BOOKED') return false
  if (!booking.value.course?.startTime) return false
  return new Date(booking.value.course.startTime).getTime() - Date.now() > 2 * 60 * 60 * 1000
})

const formatTime = (time?: string) => (time ? formatDateTime(time) : '')

const getStatusText = (status: string) => ({
  BOOKED: '待开始',
  CHECKED_IN: '已完成',
  CANCELLED: '已取消',
  NO_SHOW: '未到店',
}[status] || status)

const loadBookingDetail = async () => {
  loading.value = true
  try {
    await new Promise((resolve) => setTimeout(resolve, 240))
    booking.value = {
      id: bookingId.value,
      tenantId: 1,
      userId: 1,
      courseId: 1,
      status: 'BOOKED',
      verifyCode: `VF${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      createdAt: new Date().toISOString(),
      course: {
        id: 1,
        tenantId: 1,
        name: '燃脂搏击',
        type: 'GROUP',
        coachId: 1,
        coachName: 'Alex Rivera',
        coverImage: 'https://picsum.photos/400/300',
        startTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        endTime: new Date(Date.now() + 24 * 60 * 60 * 1000 + 60 * 60 * 1000).toISOString(),
        capacity: 16,
        bookedCount: 8,
        status: 'SCHEDULED',
      },
    }
  } catch (error) {
    console.error('loadBookingDetail failed', error)
    booking.value = null
  } finally {
    loading.value = false
  }
}

const cancelBooking = async () => {
  const result = await new Promise<boolean>((resolve) => {
    uni.showModal({
      title: '取消预约',
      content: '确定取消当前预约吗？',
      success: (res) => resolve(!!res.confirm),
    })
  })
  if (!result) return

  cancelling.value = true
  await new Promise((resolve) => setTimeout(resolve, 300))
  cancelling.value = false
  uni.showToast({ title: '已取消预约', icon: 'success' })
  setTimeout(() => {
    uni.navigateBack()
  }, 300)
}

const copyVerifyCode = () => {
  if (!booking.value?.verifyCode) return
  uni.setClipboardData({
    data: booking.value.verifyCode,
    success: () => uni.showToast({ title: '已复制', icon: 'success' }),
  })
}

const contactService = () => {
  uni.showToast({ title: '请联系门店前台或教练', icon: 'none' })
}

const goBack = () => uni.navigateBack()

onLoad((options: any) => {
  bookingId.value = Number(options?.id || 0)
  loadBookingDetail()
})
</script>

<style lang="scss" scoped>
.booking-detail-page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
    padding: 24rpx 24rpx calc(160rpx + env(safe-area-inset-bottom));
  }

  &__verify,
  &__section {
    border-radius: 28rpx;
    border: 1rpx solid var(--border-color);
    background: var(--surface-color);
  }

  &__verify {
    padding: 34rpx 24rpx;
    text-align: center;
    background:
      linear-gradient(135deg, var(--primary-soft-color), var(--secondary-soft-color)),
      var(--surface-color);
  }

  &__verify-label {
    display: block;
    font-size: 22rpx;
    color: var(--text-muted);
  }

  &__verify-code {
    display: block;
    margin-top: 18rpx;
    font-size: 56rpx;
    font-weight: 900;
    letter-spacing: 8rpx;
    color: var(--text-color);
  }

  &__verify-tip {
    display: block;
    margin: 14rpx 0 24rpx;
    font-size: 22rpx;
    line-height: 1.7;
    color: var(--text-muted);
  }

  &__status {
    margin: 18rpx 0 22rpx;
    text-align: center;
  }

  &__status-chip {
    display: inline-flex;
    padding: 10rpx 24rpx;
    border-radius: 999rpx;
    font-size: 22rpx;
    font-weight: 700;
  }

  &__status-chip--booked {
    background: var(--primary-soft-color);
    color: var(--primary-color);
  }

  &__status-chip--checked_in {
    background: rgba(121, 186, 143, 0.12);
    color: var(--success-color);
  }

  &__status-chip--cancelled,
  &__status-chip--no_show {
    background: rgba(219, 126, 114, 0.12);
    color: var(--error-color);
  }

  &__section {
    padding: 24rpx;
    margin-bottom: 20rpx;
  }

  &__section-title {
    display: block;
    margin-bottom: 18rpx;
    font-size: 30rpx;
    font-weight: 800;
    color: var(--text-color);
  }

  &__course {
    display: flex;
    gap: 18rpx;
  }

  &__course-cover {
    width: 168rpx;
    height: 168rpx;
    border-radius: 20rpx;
    flex-shrink: 0;
  }

  &__course-body {
    flex: 1;
  }

  &__course-name {
    display: block;
    font-size: 32rpx;
    font-weight: 800;
    color: var(--text-color);
  }

  &__course-meta {
    display: block;
    margin-top: 12rpx;
    font-size: 24rpx;
    line-height: 1.6;
    color: var(--text-muted);
  }

  &__info-list,
  &__tips,
  &__actions {
    display: flex;
    flex-direction: column;
    gap: 16rpx;
  }

  &__info-item {
    display: flex;
    justify-content: space-between;
    gap: 20rpx;
  }

  &__info-label {
    font-size: 24rpx;
    color: var(--text-muted);
  }

  &__info-value {
    font-size: 24rpx;
    color: var(--text-color);
    text-align: right;
  }

  &__tips {
    font-size: 24rpx;
    line-height: 1.7;
    color: var(--text-muted);
  }
}
</style>
