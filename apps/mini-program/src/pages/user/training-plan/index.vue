<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="训练计划" fallback-url="/pages/user/home/index" />

    <scroll-view scroll-y class="page__scroll" refresher-enabled :refresher-triggered="refreshing" @refresherrefresh="onRefresh">
      <view class="page__inner">
        <view class="page__hero" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__eyebrow" :style="{ color: tc.primaryTextColor }">TRAINING PLAN</text>
          <text class="page__title" :style="{ color: tc.textColor }">按课程推进你的训练目标</text>
          <text class="page__desc" :style="{ color: tc.textMutedColor }">计划由教练维护，会员端只读，避免训练目标被误改。</text>
        </view>

        <LoadingSpinner v-if="loading && plans.length === 0" text="加载训练计划中..." />
        <EmptyState
          v-else-if="plans.length === 0"
          icon="○"
          title="暂无训练计划"
          subtitle="教练为你设置课程计划后，会在这里按课程展示。"
        />

        <view v-else class="page__groups">
          <view
            v-for="group in groupedPlans"
            :key="group.courseName"
            class="page__group"
          >
            <view class="page__group-head">
              <text class="page__group-title" :style="{ color: tc.textColor }">{{ group.courseName }}</text>
              <text class="page__group-count" :style="{ color: tc.textMutedColor }">{{ group.items.length }} 项</text>
            </view>
            <view
              v-for="item in group.items"
              :key="item.id"
              class="page__card"
              :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
              @tap="goDetail(item.id)"
            >
              <RemoteImage
                class="page__cover"
                :src="item.courseCoverImage"
                mode="aspectFill"
                fallback="/static/course-default.png"
              />
              <view class="page__card-body">
                <text class="page__card-title" :style="{ color: tc.textColor }">{{ item.title }}</text>
                <text class="page__card-goal" :style="{ color: tc.textMutedColor }">{{ item.goal || '教练暂未填写目标' }}</text>
                <text class="page__card-meta" :style="{ color: tc.textSecondaryColor }">{{ item.coachName }} · {{ formatDate(item.updatedAt) }}</text>
              </view>
              <AppIcon name="chevron-right" :size="28" :color="tc.textMutedColor" />
            </view>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline, onShow } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import RemoteImage from '@/components/remote-image.vue'
import { getMyTrainingPlans, type TrainingPlanItem } from '@/services/training-plan-service'
import { useUserStore } from '@/store/user'
import { useThemeStore } from '@/store/theme'
import { usePageTheme } from '@/utils/page-theme'
import { formatDate } from '@/utils/formatters'
import {
  applySharedTenant,
  buildSharePath,
  buildTenantShareQuery,
  buildTimelineQuery,
  enableShareMenu,
  getShareImage,
} from '@/utils/share'

const userStore = useUserStore()
const themeStore = useThemeStore()
const { tc, pageStyle } = usePageTheme()

const loading = ref(false)
const refreshing = ref(false)
const plans = ref<TrainingPlanItem[]>([])
const storeName = computed(() => themeStore.themeConfig.storeNameDisplay || themeStore.themeConfig.storeName || 'TOPLEAD')

const groupedPlans = computed(() => {
  const map = new Map<string, TrainingPlanItem[]>()
  plans.value.forEach((item) => {
    const key = item.courseName || '未命名课程'
    map.set(key, [...(map.get(key) || []), item])
  })
  return Array.from(map.entries()).map(([courseName, items]) => ({ courseName, items }))
})

const loadPlans = async () => {
  if (!userStore.checkAuth()) return
  loading.value = true
  try {
    const result = await getMyTrainingPlans({ page: 1, pageSize: 100 })
    plans.value = result.items || []
  } catch (error) {
    console.error('加载训练计划失败:', error)
    plans.value = []
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const onRefresh = () => {
  refreshing.value = true
  loadPlans()
}

const goDetail = (id: number) => {
  uni.navigateTo({ url: `/pages/user/training-plan-detail/index?id=${id}` })
}

onLoad((options) => {
  applySharedTenant(options)
  enableShareMenu()
})
onShow(loadPlans)

onShareAppMessage(() => ({
  title: `${storeName.value} · 训练计划`,
  path: buildSharePath('/pages/user/training-plan/index', buildTenantShareQuery()),
  imageUrl: getShareImage(themeStore.themeConfig.bannerUrl, themeStore.themeConfig.listImage),
}))

onShareTimeline(() => ({
  title: `${storeName.value} · 训练计划`,
  query: buildTimelineQuery(),
  imageUrl: getShareImage(themeStore.themeConfig.bannerUrl, themeStore.themeConfig.listImage),
}))
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
}

.page__scroll {
  height: 100vh;
}

.page__inner {
  padding: 24rpx 24rpx calc(80rpx + env(safe-area-inset-bottom));
}

.page__hero {
  padding: 34rpx;
  border: 1rpx solid transparent;
  border-radius: 32rpx;
}

.page__eyebrow {
  display: block;
  font-size: 18rpx;
  font-weight: 900;
  letter-spacing: 4rpx;
}

.page__title {
  display: block;
  margin-top: 12rpx;
  font-size: 42rpx;
  line-height: 1.16;
  font-weight: 900;
}

.page__desc {
  display: block;
  margin-top: 16rpx;
  font-size: 24rpx;
  line-height: 1.6;
}

.page__groups {
  margin-top: 28rpx;
  display: flex;
  flex-direction: column;
  gap: 30rpx;
}

.page__group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8rpx 14rpx;
}

.page__group-title {
  font-size: 30rpx;
  font-weight: 900;
}

.page__group-count {
  font-size: 22rpx;
}

.page__card {
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 18rpx;
  border: 1rpx solid transparent;
  border-radius: 26rpx;
  margin-bottom: 16rpx;
}

.page__cover {
  width: 132rpx;
  height: 102rpx;
  border-radius: 20rpx;
  flex-shrink: 0;
}

.page__card-body {
  flex: 1;
  min-width: 0;
}

.page__card-title {
  display: block;
  font-size: 28rpx;
  font-weight: 900;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.page__card-goal {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.page__card-meta {
  display: block;
  margin-top: 8rpx;
  font-size: 21rpx;
}
</style>
