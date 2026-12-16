<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="计划详情" fallback-url="/pages/user/training-plan/index" />

    <LoadingSpinner v-if="loading" text="加载计划中..." />
    <scroll-view v-else-if="plan" scroll-y class="page__scroll">
      <view class="page__inner">
        <view class="page__hero" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <RemoteImage class="page__cover" :src="plan.courseCoverImage" mode="aspectFill" fallback="/static/course-default.png" />
          <view class="page__hero-copy">
            <text class="page__course" :style="{ color: tc.primaryTextColor }">{{ plan.courseName }}</text>
            <text class="page__title" :style="{ color: tc.textColor }">{{ plan.title }}</text>
            <text class="page__meta" :style="{ color: tc.textMutedColor }">{{ plan.coachName }} 更新于 {{ formatDate(plan.updatedAt) }}</text>
          </view>
        </view>

        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__section-title" :style="{ color: tc.textColor }">训练目标</text>
          <text class="page__paragraph" :style="{ color: tc.textSecondaryColor }">{{ plan.goal || '教练暂未填写目标' }}</text>
        </view>

        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__section-title" :style="{ color: tc.textColor }">计划内容</text>
          <text class="page__paragraph" :style="{ color: tc.textSecondaryColor }">{{ plan.content }}</text>
        </view>

        <view v-if="plan.coachNote" class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__section-title" :style="{ color: tc.textColor }">教练建议</text>
          <text class="page__paragraph" :style="{ color: tc.textSecondaryColor }">{{ plan.coachNote }}</text>
        </view>
      </view>
    </scroll-view>
    <EmptyState v-else icon="○" title="计划不存在" subtitle="该训练计划可能已被归档。" />
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import RemoteImage from '@/components/remote-image.vue'
import { getMyTrainingPlanDetail, type TrainingPlanItem } from '@/services/training-plan-service'
import { usePageTheme } from '@/utils/page-theme'
import { formatDate } from '@/utils/formatters'

const { tc, pageStyle } = usePageTheme()
const loading = ref(false)
const planId = ref(0)
const plan = ref<TrainingPlanItem | null>(null)

const loadDetail = async () => {
  if (!planId.value) return
  loading.value = true
  try {
    plan.value = await getMyTrainingPlanDetail(planId.value)
  } catch (error) {
    console.error('加载训练计划详情失败:', error)
    plan.value = null
  } finally {
    loading.value = false
  }
}

onLoad((options: any) => {
  planId.value = Number(options?.id || 0)
  loadDetail()
})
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

.page__hero,
.page__section {
  border: 1rpx solid transparent;
  border-radius: 30rpx;
}

.page__hero {
  overflow: hidden;
}

.page__cover {
  width: 100%;
  height: 320rpx;
}

.page__hero-copy {
  padding: 28rpx;
}

.page__course {
  display: block;
  font-size: 20rpx;
  font-weight: 900;
  letter-spacing: 4rpx;
}

.page__title {
  display: block;
  margin-top: 12rpx;
  font-size: 40rpx;
  line-height: 1.18;
  font-weight: 900;
}

.page__meta {
  display: block;
  margin-top: 12rpx;
  font-size: 23rpx;
}

.page__section {
  margin-top: 22rpx;
  padding: 28rpx;
}

.page__section-title {
  display: block;
  font-size: 30rpx;
  font-weight: 900;
  margin-bottom: 16rpx;
}

.page__paragraph {
  display: block;
  font-size: 26rpx;
  line-height: 1.75;
  white-space: pre-wrap;
}
</style>
