<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="我的课表" fallback-url="/pages/coach/workbench/index" />

    <scroll-view scroll-y class="page__scroll">
      <view class="page__inner">
        <!-- 视图切换 -->
        <view class="page__tabs">
          <view
            v-for="v in views"
            :key="v.value"
            class="page__tab"
            :style="currentView === v.value
              ? { background: `linear-gradient(135deg, ${tc.primaryColor}, ${tc.secondaryColor})`, color: '#211a13', borderColor: 'transparent' }
              : { background: tc.surfaceColor, color: tc.textSecondaryColor, borderColor: tc.outlineColor }"
            @click="switchView(v.value)"
          >
            {{ v.label }}
          </view>
        </view>

        <!-- 日期选择 -->
        <view class="page__date-bar">
          <text
            class="page__date-arrow"
            :style="{ color: tc.textSecondaryColor, background: tc.surfaceColor, borderColor: tc.outlineColor }"
            @click="prevDate"
          >‹</text>
          <text class="page__date-text" :style="{ color: tc.textColor }" @click="showPicker = true">{{ formattedDate }}</text>
          <text
            class="page__date-arrow"
            :style="{ color: tc.textSecondaryColor, background: tc.surfaceColor, borderColor: tc.outlineColor }"
            @click="nextDate"
          >›</text>
        </view>

        <LoadingSpinner v-if="loading && schedules.length === 0" text="加载课表中..." />

        <EmptyState
          v-else-if="schedules.length === 0"
          icon="○"
          title="暂无课程安排"
          subtitle="换个日期看看，或联系管理员排课"
          :show-button="true"
          button-text="回到今天"
          @click="goToday"
        />

        <view v-else class="page__list">
          <view
            v-for="item in schedules"
            :key="item.id || item.courseId"
            class="page__item"
            :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
            @click="goScheduleDetail(item)"
          >
            <view class="page__item-time">
              <text class="page__item-start" :style="{ color: tc.textColor }">{{ fmtTime(item.startTime) }}</text>
              <view class="page__item-line" :style="{ background: tc.outlineColor }"></view>
              <text class="page__item-end" :style="{ color: tc.textColor }">{{ fmtTime(item.endTime) }}</text>
            </view>
            <view class="page__item-body">
              <text class="page__item-name" :style="{ color: tc.textColor }">{{ item.courseName }}</text>
              <text class="page__item-meta" :style="{ color: tc.textMutedColor }">
                {{ item.location || '待定场地' }} · {{ item.studentCount || 0 }}人
              </text>
            </view>
            <view class="page__item-badge" :style="getStatusStyle(item.status)">
              {{ statusText(item.status) }}
            </view>
          </view>
        </view>

        <view v-if="hasMore && schedules.length > 0" class="page__more">
          <text :style="{ color: tc.textMutedColor }">{{ loadingMore ? '加载中...' : '上拉加载更多' }}</text>
        </view>
      </view>
    </scroll-view>

    <!-- 底部操作 -->
    <view class="page__footer">
      <ThemeButton type="default" size="large" @click="applyScheduleChange">申请调课</ThemeButton>
      <ThemeButton type="primary" size="large" @click="goToday">回到今天</ThemeButton>
    </view>

    <CustomTabBar mode="coach" current="/pages/coach/schedule/index" />

    <picker
      v-if="showPicker"
      mode="date"
      :value="currentDate"
      @change="onDateChange"
      @cancel="showPicker = false"
    >
      <view></view>
    </picker>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import { coachPageGuard } from '@/utils/coach-auth'
import { getSchedule } from '@/services/coach-service'
import { formatDate } from '@/utils/formatters'
import type { Schedule } from '@/types/coach'
import PageTopBar from '@/components/page-top-bar.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import EmptyState from '@/components/empty-state.vue'
import ThemeButton from '@/components/theme-button.vue'
import CustomTabBar from '@/components/CustomTabBar/index.vue'

const { tc, pageStyle } = usePageTheme()

const views = [
  { label: '日', value: 'day' as const },
  { label: '周', value: 'week' as const },
  { label: '月', value: 'month' as const },
]

const currentView = ref<'day' | 'week' | 'month'>('day')
const currentDate = ref(new Date().toISOString().split('T')[0])
const showPicker = ref(false)
const loading = ref(false)
const refreshing = ref(false)
const loadingMore = ref(false)
const hasMore = ref(false)
const schedules = ref<Schedule[]>([])

const fmtTime = (time: string) => {
  if (!time) return '--:--'
  try {
    const d = new Date(time)
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  } catch {
    return '--:--'
  }
}

const statusText = (s: string) => {
  const m: Record<string, string> = {
    SCHEDULED: '待上课',
    IN_PROGRESS: '进行中',
    COMPLETED: '已完成',
    CANCELLED: '已取消',
  }
  return m[s] || '待确认'
}

const getStatusStyle = (status: string) => {
  const s = (status || '').toUpperCase()
  if (s === 'SCHEDULED') return { background: `${tc.value.primaryColor}1F`, color: tc.value.primaryTextColor }
  if (s === 'IN_PROGRESS') return { background: 'rgba(121, 186, 143, 0.12)', color: '#79ba8f' }
  if (s === 'COMPLETED') return { background: 'rgba(151, 143, 128, 0.12)', color: tc.value.textMutedColor }
  if (s === 'CANCELLED') return { background: 'rgba(219, 126, 114, 0.12)', color: '#db7e72' }
  return {}
}

const formattedDate = computed(() => {
  const date = new Date(currentDate.value)
  if (currentView.value === 'day') {
    return formatDate(currentDate.value)
  } else if (currentView.value === 'week') {
    const dow = date.getDay()
    const start = new Date(date)
    start.setDate(date.getDate() - dow)
    const end = new Date(start)
    end.setDate(start.getDate() + 6)
    return `${formatDate(start.toISOString())} - ${formatDate(end.toISOString())}`
  } else {
    return `${date.getFullYear()}年${String(date.getMonth() + 1).padStart(2, '0')}月`
  }
})

const loadSchedule = async () => {
  loading.value = true
  try {
    const data = await getSchedule(currentDate.value, currentView.value)
    schedules.value = data
    hasMore.value = currentView.value === 'month' && data.length >= 30
  } catch (error) {
    console.error('加载课表失败:', error)
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const switchView = (v: 'day' | 'week' | 'month') => {
  if (currentView.value === v) return
  currentView.value = v
  loadSchedule()
}

const prevDate = () => {
  const date = new Date(currentDate.value)
  if (currentView.value === 'day') date.setDate(date.getDate() - 1)
  else if (currentView.value === 'week') date.setDate(date.getDate() - 7)
  else date.setMonth(date.getMonth() - 1)
  currentDate.value = date.toISOString().split('T')[0]
  loadSchedule()
}

const nextDate = () => {
  const date = new Date(currentDate.value)
  if (currentView.value === 'day') date.setDate(date.getDate() + 1)
  else if (currentView.value === 'week') date.setDate(date.getDate() + 7)
  else date.setMonth(date.getMonth() + 1)
  currentDate.value = date.toISOString().split('T')[0]
  loadSchedule()
}

const goToday = () => {
  currentDate.value = new Date().toISOString().split('T')[0]
  loadSchedule()
}

const onDateChange = (e: any) => {
  currentDate.value = e.detail.value
  showPicker.value = false
  loadSchedule()
}

const goScheduleDetail = (schedule: Schedule) => {
  uni.navigateTo({ url: `/pages/coach/course-detail/index?id=${schedule.courseId}` })
}

const applyScheduleChange = () => {
  uni.navigateTo({ url: '/pages/coach/schedule-requests/index' })
}

onShow(() => {
  if (!coachPageGuard()) return
  loadSchedule()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 24rpx 24rpx calc(300rpx + env(safe-area-inset-bottom));
  }

  /* 视图 Tab */
  &__tabs {
    display: flex;
    gap: 12rpx;
    margin-bottom: 20rpx;
  }

  &__tab {
    flex: 1;
    text-align: center;
    padding: 18rpx 0;
    border-radius: 999rpx;
    font-size: 26rpx;
    font-weight: 600;
    border: 1rpx solid transparent;
    transition: all 0.2s;
  }

  /* 日期栏 */
  &__date-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16rpx 0;
    margin-bottom: 22rpx;
  }

  &__date-arrow {
    width: 64rpx;
    height: 64rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 48rpx;
    border: 1rpx solid transparent;
    border-radius: 16rpx;

    &:active {
      opacity: 0.7;
    }
  }

  &__date-text {
    flex: 1;
    text-align: center;
    font-size: 30rpx;
    font-weight: 800;

    &:active {
      opacity: 0.7;
    }
  }

  /* 课程列表 */
  &__list {
    display: flex;
    flex-direction: column;
    gap: 16rpx;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 18rpx;
    padding: 22rpx;
    border: 1rpx solid transparent;
    border-radius: 24rpx;

    &:active {
      opacity: 0.7;
    }
  }

  &__item-time {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6rpx;
    width: 90rpx;
    flex-shrink: 0;
  }

  &__item-start,
  &__item-end {
    font-size: 22rpx;
    font-weight: 700;
  }

  &__item-line {
    width: 2rpx;
    height: 16rpx;
  }

  &__item-body {
    flex: 1;
    min-width: 0;
  }

  &__item-name {
    display: block;
    font-size: 28rpx;
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__item-meta {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
  }

  &__item-badge {
    flex-shrink: 0;
    padding: 6rpx 16rpx;
    border-radius: 999rpx;
    font-size: 20rpx;
    font-weight: 600;
  }

  &__more {
    padding: 28rpx 0;
    text-align: center;
    font-size: 22rpx;
  }

  /* 底部操作栏 */
  &__footer {
    position: fixed;
    left: 24rpx;
    right: 24rpx;
    bottom: calc(150rpx + env(safe-area-inset-bottom));
    display: flex;
    gap: 16rpx;
    z-index: 90;
  }
}
</style>
