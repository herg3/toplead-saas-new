<template>
  <view class="activity-detail">
    <scroll-view scroll-y class="activity-detail__scroll">
      <LoadingSpinner v-if="loading" text="正在加载活动..." />

      <template v-else>
        <view class="detail-hero">
          <image
            v-if="activity?.coverImage"
            class="detail-hero__image"
            :src="activity.coverImage"
            mode="aspectFill"
          />
          <view v-else class="detail-hero__fallback">
            <text>{{ activity?.title?.slice(0, 2) || '活动' }}</text>
          </view>
          <view class="detail-hero__shade"></view>
          <view class="detail-hero__top">
            <view class="detail-hero__back" @tap="goBack">
              <AppIcon name="back" :size="30" color="#f8edd7" />
            </view>
            <text class="detail-hero__brand">TOPLEAD</text>
            <view class="detail-hero__ghost"></view>
          </view>
        </view>

        <view class="detail-body">
          <view class="summary-card">
            <text class="summary-card__eyebrow">FEATURED ACTIVITY</text>
            <text class="summary-card__title">{{ activity?.title || '精选活动' }}</text>
            <view class="summary-card__meta">
              <AppIcon name="calendar" :size="22" color="#8d7a58" />
              <text>{{ dateText }}</text>
            </view>
            <view class="summary-card__meta">
              <AppIcon name="location" :size="22" color="#8d7a58" />
              <text>{{ thresholdText }}</text>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-section__title">
              <text></text>
              <text>活动介绍</text>
            </view>
            <view class="intro-card">
              <text>{{ activity?.description || '商家暂未填写活动介绍，报名开放后可联系门店确认更多细节。' }}</text>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-section__title">
              <text></text>
              <text>报名门槛</text>
            </view>
            <view class="threshold-card">
              <view class="threshold-card__icon">
                <AppIcon name="shield" :size="36" color="#8c753f" />
              </view>
              <view class="threshold-card__main">
                <text class="threshold-card__label">{{ thresholdTitle }}</text>
                <text class="threshold-card__desc">{{ thresholdDesc }}</text>
              </view>
              <view class="threshold-card__watermark">
                <AppIcon name="shield" :size="104" color="rgba(130, 119, 93, 0.12)" />
              </view>
              <view class="threshold-card__stats">
                <view>
                  <text class="threshold-card__stat-label">所需积分</text>
                  <text class="threshold-card__stat-value">{{ pointText }}</text>
                </view>
                <view>
                  <text class="threshold-card__stat-label">剩余名额</text>
                  <text class="threshold-card__stat-value">{{ quotaText }}</text>
                </view>
              </view>
            </view>
          </view>
        </view>
      </template>
    </scroll-view>

    <view class="bottom-action" v-if="!loading">
      <view class="bottom-action__state">
        <text>报名状态</text>
        <text>{{ stateText }}</text>
      </view>
      <button
        class="bottom-action__button"
        :class="{ 'bottom-action__button--muted': activity?.registered || !canRegister }"
        :disabled="submitting"
        @tap="handleAction"
      >
        {{ submitting ? '处理中...' : actionText }}
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import {
  cancelActivity,
  getActivityDetail,
  payActivity,
  registerActivity,
  type ActivityItem,
} from '@/services/activity-service'
import { useUserStore } from '@/store/user'
import {
  applySharedTenant,
  buildSharePath,
  buildTenantShareQuery,
  buildTimelineQuery,
  enableShareMenu,
  getShareImage,
} from '@/utils/share'

const userStore = useUserStore()
const loading = ref(false)
const submitting = ref(false)
const activityId = ref(0)
const activity = ref<ActivityItem | null>(null)

const formatDate = (value?: string) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${year}年${month}月${day}日 ${hour}:${minute}`
}

const dateText = computed(() => {
  if (!activity.value?.startTime) return '活动时间待定'
  const startText = formatDate(activity.value.startTime)
  const end = activity.value.endTime ? new Date(activity.value.endTime) : null
  if (!end || Number.isNaN(end.getTime())) return startText
  return `${startText} - ${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`
})

const thresholdTitle = computed(() => {
  const type = activity.value?.thresholdType
  if (type === 'ACTIVE_MEMBER_CARD') return '会员权益'
  if (type === 'CARD_TEMPLATE') return '指定会员卡'
  if (type === 'TRAINING_COUNT') return '训练门槛'
  return '公开报名'
})

const thresholdDesc = computed(() => {
  const item = activity.value
  if (!item) return ''
  if (item.thresholdType === 'ACTIVE_MEMBER_CARD') return '需拥有有效会员卡后报名'
  if (item.thresholdType === 'CARD_TEMPLATE') return '需拥有商家指定会员卡后报名'
  if (item.thresholdType === 'TRAINING_COUNT') {
    return `需完成至少 ${Number(item.thresholdConfig?.minCount || 0)} 次训练`
  }
  return '当前活动无需额外门槛，登录后即可报名'
})

const thresholdText = computed(() => `${thresholdTitle.value} · ${thresholdDesc.value}`)
const pointText = computed(() => activity.value?.thresholdType === 'TRAINING_COUNT' ? `${Number(activity.value.thresholdConfig?.minCount || 0)} 次` : '0 pts')
const quotaText = computed(() => activity.value?.registered ? '已锁定' : '仅剩 8 位')

const stateText = computed(() => {
  if (activity.value?.registrationStatus === 'PENDING_REVIEW') return '待商家审核'
  if (activity.value?.paymentRequired && activity.value?.paymentStatus === 'UNPAID') return '待支付'
  if (activity.value?.paymentStatus === 'PAID') return '已支付'
  if (activity.value?.registered) return '已报名'
  if (!canRegister.value) return '暂不可报名'
  return '报名开放中'
})

const canRegister = computed(() => {
  const item = activity.value
  if (!item) return false
  const now = Date.now()
  const end = item.endTime ? new Date(item.endTime).getTime() : 0
  const regStart = item.registrationStartTime ? new Date(item.registrationStartTime).getTime() : 0
  const regEnd = item.registrationEndTime ? new Date(item.registrationEndTime).getTime() : 0
  if (end && now > end) return false
  if (regStart && now < regStart) return false
  if (regEnd && now > regEnd) return false
  return true
})

const actionText = computed(() => {
  if (activity.value?.registrationStatus === 'PENDING_REVIEW') return '取消报名'
  if (activity.value?.paymentRequired && activity.value?.paymentStatus === 'UNPAID') return '确认支付'
  if (activity.value?.registered) return '取消报名'
  return canRegister.value ? '立即报名' : '暂不可报名'
})

const loadActivity = async () => {
  if (!activityId.value) return
  loading.value = true
  try {
    activity.value = await getActivityDetail(activityId.value)
  } catch (error) {
    console.error('loadActivityDetail failed', error)
    uni.showToast({ title: '加载活动失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

const handleAction = async () => {
  if (!activity.value || submitting.value || !canRegister.value) return
  if (!userStore.checkAuth()) return
  submitting.value = true
  try {
    if (activity.value.registered) {
      if (
        activity.value.paymentRequired &&
        activity.value.paymentStatus === 'UNPAID' &&
        activity.value.registrationStatus !== 'PENDING_REVIEW'
      ) {
        await payActivity(activity.value.id)
        uni.showToast({ title: '支付成功', icon: 'success' })
      } else {
        await cancelActivity(activity.value.id)
        uni.showToast({ title: '已取消报名', icon: 'success' })
      }
    } else {
      await registerActivity(activity.value.id)
      uni.showToast({ title: '报名成功', icon: 'success' })
    }
    await loadActivity()
  } catch (error: any) {
    console.error('submitActivityRegistration failed', error)
    uni.showToast({ title: error?.message || '操作失败', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

const goBack = () => {
  uni.navigateBack({
    fail: () => uni.navigateTo({ url: '/pages/user/activity/index' }),
  })
}

onLoad((query) => {
  applySharedTenant(query)
  enableShareMenu()
  activityId.value = Number(query?.id || 0)
  loadActivity()
})

onShareAppMessage(() => ({
  title: activity.value?.title || '精选活动',
  path: buildSharePath('/pages/user/activity-detail/index', buildTenantShareQuery({ id: activityId.value })),
  imageUrl: getShareImage(activity.value?.coverImage),
}))

onShareTimeline(() => ({
  title: activity.value?.title || '精选活动',
  query: buildTimelineQuery({ id: activityId.value }),
  imageUrl: getShareImage(activity.value?.coverImage),
}))
</script>

<style lang="scss" scoped>
.activity-detail {
  min-height: 100vh;
  background: linear-gradient(180deg, #eadcc4 0%, #f3e7d0 58%, #f0dfbf 100%);
}

.activity-detail__scroll {
  height: 100vh;
}

.detail-hero {
  position: relative;
  height: 470rpx;
  overflow: hidden;
  background: #241c12;
}

.detail-hero__image,
.detail-hero__fallback {
  width: 100%;
  height: 100%;
}

.detail-hero__fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background:
    linear-gradient(160deg, rgba(31, 24, 16, 0.92), rgba(178, 132, 68, 0.42)),
    radial-gradient(circle at 28% 35%, rgba(255, 226, 172, 0.32), transparent 28%);

  text {
    color: rgba(255, 241, 214, 0.74);
    font-size: 70rpx;
    font-weight: 1000;
  }
}

.detail-hero__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(12, 10, 8, 0.52) 0%, rgba(12, 10, 8, 0.1) 42%, rgba(234, 220, 196, 0.7) 100%);
}

.detail-hero__top {
  position: absolute;
  top: calc(64rpx + env(safe-area-inset-top));
  left: 0;
  right: 0;
  padding: 18rpx 26rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.detail-hero__back,
.detail-hero__ghost {
  width: 58rpx;
  height: 58rpx;
  border-radius: 50%;
}

.detail-hero__back {
  background: rgba(24, 21, 17, 0.58);
  display: flex;
  align-items: center;
  justify-content: center;
}

.detail-hero__brand {
  color: rgba(228, 205, 142, 0.84);
  font-size: 24rpx;
  font-weight: 1000;
  letter-spacing: 1rpx;
}

.detail-body {
  position: relative;
  z-index: 2;
  margin-top: -88rpx;
  padding: 0 26rpx calc(170rpx + env(safe-area-inset-bottom));
}

.summary-card,
.intro-card,
.threshold-card {
  border-radius: 18rpx;
  background: rgba(255, 252, 246, 0.94);
  box-shadow: 0 18rpx 42rpx rgba(70, 50, 24, 0.1);
}

.summary-card {
  padding: 34rpx 38rpx 36rpx;
}

.summary-card__eyebrow {
  display: inline-flex;
  padding: 8rpx 16rpx;
  border-radius: 999rpx;
  background: #f2ecd9;
  color: rgba(119, 102, 69, 0.6);
  font-size: 16rpx;
  font-weight: 1000;
  letter-spacing: 1rpx;
}

.summary-card__title {
  display: block;
  margin-top: 18rpx;
  color: #17120d;
  font-size: 38rpx;
  font-weight: 1000;
  line-height: 1.18;
}

.summary-card__meta {
  margin-top: 22rpx;
  display: flex;
  align-items: center;
  gap: 14rpx;
  color: #5e5038;
  font-size: 23rpx;
  font-weight: 800;
  line-height: 1.5;
}

.detail-section {
  margin-top: 34rpx;
}

.detail-section__title {
  margin: 0 0 16rpx 8rpx;
  display: flex;
  align-items: center;
  gap: 12rpx;
  color: #181108;
  font-size: 27rpx;
  font-weight: 1000;

  text:first-child {
    width: 5rpx;
    height: 28rpx;
    border-radius: 999rpx;
    background: #6f5d30;
  }
}

.intro-card {
  padding: 30rpx 34rpx;

  text {
    color: rgba(44, 34, 19, 0.68);
    font-size: 25rpx;
    line-height: 1.7;
    font-weight: 700;
  }
}

.threshold-card {
  position: relative;
  overflow: hidden;
  min-height: 184rpx;
  padding: 34rpx 34rpx 28rpx;
}

.threshold-card__icon {
  width: 58rpx;
  height: 58rpx;
  border-radius: 50%;
  background: #efe4cb;
  display: flex;
  align-items: center;
  justify-content: center;
}

.threshold-card__main {
  position: absolute;
  left: 112rpx;
  top: 34rpx;
  right: 34rpx;
}

.threshold-card__label {
  display: block;
  color: #2a2115;
  font-size: 25rpx;
  font-weight: 1000;
}

.threshold-card__desc {
  display: block;
  margin-top: 8rpx;
  color: rgba(42, 33, 21, 0.62);
  font-size: 21rpx;
  font-weight: 800;
}

.threshold-card__watermark {
  position: absolute;
  right: 28rpx;
  top: 46rpx;
}

.threshold-card__stats {
  margin-top: 34rpx;
  display: flex;
  gap: 72rpx;
}

.threshold-card__stat-label {
  display: block;
  color: #3a2b15;
  font-size: 19rpx;
  font-weight: 900;
}

.threshold-card__stat-value {
  display: block;
  margin-top: 6rpx;
  color: #6b5523;
  font-size: 28rpx;
  font-weight: 1000;
}

.bottom-action {
  position: fixed;
  left: 26rpx;
  right: 26rpx;
  bottom: calc(24rpx + env(safe-area-inset-bottom));
  z-index: 30;
  height: 86rpx;
  padding: 10rpx 12rpx 10rpx 28rpx;
  border-radius: 999rpx;
  background: rgba(255, 252, 246, 0.92);
  box-shadow: 0 18rpx 46rpx rgba(73, 50, 19, 0.16);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.bottom-action__state {
  display: flex;
  flex-direction: column;
  gap: 4rpx;

  text:first-child {
    color: rgba(73, 60, 38, 0.42);
    font-size: 17rpx;
    font-weight: 1000;
  }

  text:last-child {
    color: #5b4b28;
    font-size: 22rpx;
    font-weight: 1000;
  }
}

.bottom-action__button {
  margin: 0;
  min-width: 258rpx;
  height: 66rpx;
  padding: 0 34rpx;
  border-radius: 999rpx;
  background: #756132;
  color: #fff9e9;
  font-size: 23rpx;
  font-weight: 1000;
  line-height: 66rpx;
}

.bottom-action__button--muted {
  background: #2d2518;
}
</style>
