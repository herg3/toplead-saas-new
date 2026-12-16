<template>
  <view class="activity-page">
    <scroll-view
      scroll-y
      class="activity-page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="activity-page__inner">
        <view class="activity-nav">
          <view class="activity-nav__back" @tap="goBack">
            <AppIcon name="back" :size="30" color="#3a2a14" />
          </view>
          <text class="activity-nav__title">精选活动</text>
          <view class="activity-nav__ghost"></view>
        </view>

        <view class="activity-hero">
          <text class="activity-hero__eyebrow">EXCLUSIVE EXPERIENCES</text>
          <text class="activity-hero__title">探索超越极限的高端健身新境界</text>
        </view>

        <LoadingSpinner v-if="loading" text="正在加载活动..." />

        <EmptyState
          v-else-if="activities.length === 0"
          icon="◇"
          title="暂无热门活动"
          subtitle="商家发布活动后，会展示在这里。"
        />

        <view v-else class="activity-list">
          <view
            v-for="item in activities"
            :key="item.id"
            class="activity-card"
            :class="{ 'activity-card--ended': item.state === '已结束' }"
            @tap="goDetail(item.id)"
          >
            <view class="activity-card__media">
              <image
                v-if="item.coverImage"
                class="activity-card__image"
                :src="item.coverImage"
                mode="aspectFill"
              />
              <view v-else class="activity-card__fallback">
                <text>{{ item.title.slice(0, 2) }}</text>
              </view>
              <text class="activity-card__status">{{ item.state }}</text>
            </view>

            <view class="activity-card__body">
              <text v-if="item.eyebrow" class="activity-card__eyebrow">{{ item.eyebrow }}</text>
              <text class="activity-card__title">{{ item.title }}</text>
              <text v-if="item.description" class="activity-card__desc">{{ item.description }}</text>

              <view class="activity-card__meta">
                <AppIcon name="calendar" :size="18" color="#8b785a" />
                <text>{{ item.dateText }}</text>
              </view>
              <view class="activity-card__meta">
                <AppIcon name="location" :size="18" color="#8b785a" />
                <text>{{ item.thresholdText }}</text>
              </view>

              <view class="activity-card__footer">
                <view class="activity-card__price">
                  <text class="activity-card__price-main">{{ item.priceText }}</text>
                  <text class="activity-card__price-unit">/ 人</text>
                </view>
                <button
                  class="activity-card__button"
                  :class="{ 'activity-card__button--muted': item.state !== '报名中' }"
                  @tap.stop="goDetail(item.id)"
                >
                  {{ item.actionText }}
                </button>
              </view>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>

    <CustomTabBar current="/pages/user/home/index" />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline, onShow } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import CustomTabBar from '@/components/CustomTabBar/index.vue'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import { getActivityList, type ActivityItem } from '@/services/activity-service'
import { useThemeStore } from '@/store/theme'
import {
  applySharedTenant,
  buildSharePath,
  buildTenantShareQuery,
  buildTimelineQuery,
  enableShareMenu,
  getShareImage,
} from '@/utils/share'

const themeStore = useThemeStore()

interface DisplayActivity extends ActivityItem {
  dateText: string
  thresholdText: string
  priceText: string
  state: string
  actionText: string
  eyebrow: string
}

const loading = ref(false)
const refreshing = ref(false)
const rawActivities = ref<ActivityItem[]>([])

const activities = computed<DisplayActivity[]>(() => rawActivities.value.map(mapActivity))

const formatDate = (value?: string) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${year}.${month}.${day} ${hour}:${minute}`
}

const formatDateRange = (start?: string, end?: string) => {
  const startText = formatDate(start)
  if (!startText) return '时间待定'
  const endDate = end ? new Date(end) : null
  if (!endDate || Number.isNaN(endDate.getTime())) return startText
  const hour = String(endDate.getHours()).padStart(2, '0')
  const minute = String(endDate.getMinutes()).padStart(2, '0')
  return `${startText} - ${hour}:${minute}`
}

const getThresholdText = (item: ActivityItem) => {
  if (item.thresholdType === 'ACTIVE_MEMBER_CARD') return '会员权益：需有效会员卡'
  if (item.thresholdType === 'CARD_TEMPLATE') return '会员权益：指定会员卡可报名'
  if (item.thresholdType === 'TRAINING_COUNT') {
    return `训练门槛：至少 ${Number(item.thresholdConfig?.minCount || 0)} 次训练`
  }
  return '报名门槛：公开开放'
}

const getPriceText = (item: ActivityItem) => {
  if (item.thresholdType === 'TRAINING_COUNT') return `${Number(item.thresholdConfig?.minCount || 0)}次`
  if (item.thresholdType === 'ACTIVE_MEMBER_CARD') return '会员'
  if (item.thresholdType === 'CARD_TEMPLATE') return '专属'
  return '免费'
}

const getState = (item: ActivityItem) => {
  if (item.registered) return '已报名'
  const now = Date.now()
  const end = item.endTime ? new Date(item.endTime).getTime() : 0
  const regStart = item.registrationStartTime ? new Date(item.registrationStartTime).getTime() : 0
  const regEnd = item.registrationEndTime ? new Date(item.registrationEndTime).getTime() : 0
  if (end && now > end) return '已结束'
  if (regStart && now < regStart) return '即将开启'
  if (regEnd && now > regEnd) return '报名截止'
  return '报名中'
}

const getActionText = (state: string) => {
  if (state === '已报名') return '查看详情'
  if (state === '报名中') return '立即报名'
  return state
}

const mapActivity = (item: ActivityItem, index: number): DisplayActivity => {
  const state = getState(item)
  return {
    ...item,
    dateText: formatDateRange(item.startTime, item.endTime),
    thresholdText: getThresholdText(item),
    priceText: getPriceText(item),
    state,
    actionText: getActionText(state),
    eyebrow: index === 0 ? '' : index % 2 === 0 ? 'WEEKLY SPOTLIGHT' : '即将开启',
    description: item.description?.length > 54 ? `${item.description.slice(0, 54)}...` : item.description,
  }
}

const loadActivities = async () => {
  loading.value = true
  try {
    rawActivities.value = await getActivityList()
  } catch (error) {
    console.error('loadActivities failed', error)
    rawActivities.value = []
    uni.showToast({ title: '加载活动失败', icon: 'none' })
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const onRefresh = () => {
  refreshing.value = true
  loadActivities()
}

const goBack = () => {
  uni.switchTab({ url: '/pages/user/home/index' })
}

const goDetail = (id: number) => {
  uni.navigateTo({ url: `/pages/user/activity-detail/index?id=${id}` })
}

onLoad((options) => {
  applySharedTenant(options)
  enableShareMenu()
  loadActivities()
})
onShow(loadActivities)

onShareAppMessage(() => ({
  title: `${themeStore.themeConfig.storeNameDisplay || themeStore.themeConfig.storeName || 'TOPLEAD'} · 热门活动`,
  path: buildSharePath('/pages/user/activity/index', buildTenantShareQuery()),
  imageUrl: getShareImage(rawActivities.value[0]?.coverImage, themeStore.themeConfig.bannerUrl),
}))

onShareTimeline(() => ({
  title: `${themeStore.themeConfig.storeNameDisplay || themeStore.themeConfig.storeName || 'TOPLEAD'} · 热门活动`,
  query: buildTimelineQuery(),
  imageUrl: getShareImage(rawActivities.value[0]?.coverImage, themeStore.themeConfig.bannerUrl),
}))
</script>

<style lang="scss" scoped>
.activity-page {
  min-height: 100vh;
  background:
    radial-gradient(circle at 85% 6%, rgba(255, 255, 255, 0.7), transparent 18%),
    linear-gradient(180deg, #f2e6d1 0%, #f7ecd9 52%, #f2e2c5 100%);
}

.activity-page__scroll {
  height: 100vh;
}

.activity-page__inner {
  padding: calc(96rpx + env(safe-area-inset-top)) 28rpx calc(160rpx + env(safe-area-inset-bottom));
}

.activity-nav {
  height: 62rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.activity-nav__back,
.activity-nav__ghost {
  width: 54rpx;
  height: 54rpx;
  border-radius: 50%;
}

.activity-nav__back {
  background: rgba(255, 252, 244, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
}

.activity-nav__title {
  color: #75613b;
  font-size: 28rpx;
  font-weight: 900;
  letter-spacing: 1rpx;
}

.activity-hero {
  margin: 34rpx 0 46rpx;
}

.activity-hero__eyebrow {
  display: block;
  color: #a5834d;
  font-size: 20rpx;
  letter-spacing: 1rpx;
  font-weight: 800;
}

.activity-hero__title {
  display: block;
  margin-top: 18rpx;
  max-width: 620rpx;
  color: #17120a;
  font-size: 46rpx;
  font-weight: 1000;
  line-height: 1.08;
  letter-spacing: -1rpx;
}

.activity-list {
  display: flex;
  flex-direction: column;
  gap: 34rpx;
}

.activity-card {
  overflow: hidden;
  border-radius: 12rpx;
  background: rgba(255, 252, 245, 0.98);
  box-shadow: 0 18rpx 42rpx rgba(80, 55, 20, 0.1);
}

.activity-card--ended {
  opacity: 0.62;
}

.activity-card__media {
  position: relative;
  height: 326rpx;
  background: #342817;
}

.activity-card__image,
.activity-card__fallback {
  width: 100%;
  height: 100%;
}

.activity-card__fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background:
    linear-gradient(135deg, rgba(38, 28, 13, 0.78), rgba(201, 156, 82, 0.42)),
    radial-gradient(circle at 72% 35%, #d8a25a, transparent 32%);

  text {
    color: rgba(255, 239, 208, 0.86);
    font-size: 58rpx;
    font-weight: 1000;
  }
}

.activity-card__status {
  position: absolute;
  top: 18rpx;
  left: 18rpx;
  padding: 8rpx 18rpx;
  border-radius: 999rpx;
  background: rgba(53, 55, 26, 0.82);
  color: #fff6df;
  font-size: 20rpx;
  font-weight: 900;
}

.activity-card__body {
  padding: 30rpx 34rpx 28rpx;
}

.activity-card__eyebrow {
  display: block;
  margin-bottom: 8rpx;
  color: rgba(117, 95, 59, 0.68);
  font-size: 17rpx;
  font-weight: 1000;
  letter-spacing: 2rpx;
}

.activity-card__title {
  display: block;
  color: #151008;
  font-size: 30rpx;
  font-weight: 1000;
  line-height: 1.22;
}

.activity-card__desc {
  display: block;
  margin-top: 18rpx;
  color: #473621;
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1.56;
}

.activity-card__meta {
  margin-top: 16rpx;
  display: flex;
  align-items: center;
  gap: 10rpx;
  color: #6f6049;
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1.45;
}

.activity-card__footer {
  margin-top: 30rpx;
  padding-top: 24rpx;
  border-top: 1rpx solid rgba(101, 77, 38, 0.09);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.activity-card__price {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
}

.activity-card__price-main {
  color: #75592a;
  font-size: 32rpx;
  font-weight: 1000;
}

.activity-card__price-unit {
  color: #6f6049;
  font-size: 18rpx;
  font-weight: 900;
}

.activity-card__button {
  margin: 0;
  min-width: 142rpx;
  height: 56rpx;
  padding: 0 26rpx;
  border-radius: 14rpx;
  background: #726236;
  color: #fff8e6;
  font-size: 20rpx;
  font-weight: 1000;
  line-height: 56rpx;
}

.activity-card__button--muted {
  background: #efe7d7;
  color: #786a54;
}
</style>
