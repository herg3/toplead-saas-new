<template>
  <view class="my-coach-page" :style="pageStyle">
    <PageTopBar :title="`我的${coachLabelText}`" fallback-url="/pages/user/profile/index" />

    <scroll-view scroll-y class="my-coach-page__scroll">
      <view class="my-coach-page__inner">
        <view class="my-coach-page__hero">
          <text class="my-coach-page__eyebrow">MY {{ coachLabelText.toUpperCase() }}</text>
          <text class="my-coach-page__title">查看服务过你的{{ coachLabelText }}</text>
          <text class="my-coach-page__subtitle">
            已关联 {{ coaches.length }} 位{{ coachLabelText }}，可进入详情查看课程与介绍。
          </text>
        </view>

        <view v-if="isLoggedIn" class="my-coach-page__stats">
          <view class="my-coach-page__stat">
            <text class="my-coach-page__stat-value">{{ coaches.length }}</text>
            <text class="my-coach-page__stat-label">已关联{{ coachLabelText }}</text>
          </view>
          <view class="my-coach-page__stat">
            <text class="my-coach-page__stat-value">{{ bookingCount }}</text>
            <text class="my-coach-page__stat-label">关联预约</text>
          </view>
        </view>

        <EmptyState
          v-if="!isLoggedIn"
          icon="□"
          title="请先登录"
          subtitle="登录后可查看你的专属教练与历史服务记录。"
          :show-button="true"
          button-text="立即登录"
          @click="goLogin"
        />

        <LoadingSpinner v-else-if="loading" text="正在加载教练信息..." />

        <EmptyState
          v-else-if="coaches.length === 0"
          icon="○"
          :title="`暂无关联${coachLabelText}`"
          subtitle="完成课程预约或私教预约后，这里会自动沉淀服务你的教练。"
          :show-button="true"
          button-text="去看课程"
          @click="goCourseList"
        />

        <view v-else class="my-coach-page__list">
          <view
            v-for="item in coaches"
            :key="item.id"
            class="my-coach-page__card"
            @tap="goCoach(item.id)"
          >
            <image
              :src="item.avatar || '/static/avatar-default.png'"
              class="my-coach-page__avatar"
              mode="aspectFill"
            />
            <view class="my-coach-page__content">
              <view class="my-coach-page__head">
                <view class="my-coach-page__head-main">
                  <text class="my-coach-page__name">{{ item.name }}</text>
                  <text class="my-coach-page__badge">{{ coachLabelText }}</text>
                </view>
                <text class="my-coach-page__count">{{ item.bookingCount }} 次服务</text>
              </view>

              <text class="my-coach-page__intro">{{ item.desc }}</text>

              <view class="my-coach-page__footer">
                <text class="my-coach-page__footer-text">
                  最近服务 {{ item.latestCourseName || '课程预约' }}
                </text>
                <text class="my-coach-page__link">查看详情</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import { getApiOrigin } from '@/services/api'
import { get } from '@/utils/request'
import { resolveImageUrl } from '@/utils/image'
import { formatCoachDisplayName, getCoachLabel } from '@/utils/role-label'
import { useThemeStore } from '@/store/theme'
import { usePageTheme } from '@/utils/page-theme'

interface CoachItem {
  id: number
  name: string
  avatar: string
  desc: string
  bookingCount: number
  latestCourseName: string
}

const themeStore = useThemeStore()
const { pageStyle } = usePageTheme()
const coaches = ref<CoachItem[]>([])
const loading = ref(false)
const bookingCount = ref(0)

const isLoggedIn = computed(() => !!uni.getStorageSync('token'))
const coachLabelText = computed(() => getCoachLabel(themeStore.themeConfig))

const loadCoaches = async () => {
  if (!isLoggedIn.value) {
    coaches.value = []
    bookingCount.value = 0
    return
  }

  loading.value = true
  try {
    const bookings: any[] = await get('/booking/my', undefined, { showLoading: false, showError: false })
    const map = new Map<number, CoachItem>()

    bookingCount.value = Array.isArray(bookings) ? bookings.length : 0

    if (Array.isArray(bookings)) {
      bookings.forEach((item: any) => {
        const coach = item.schedule?.coach
        const coachId = Number(coach?.id || 0)
        if (!coachId) return

        const existing = map.get(coachId)
        if (existing) {
          existing.bookingCount += 1
          if (!existing.latestCourseName && item.schedule?.course?.name) {
            existing.latestCourseName = String(item.schedule.course.name)
          }
          return
        }

        map.set(coachId, {
          id: coachId,
          name: coach?.name ? formatCoachDisplayName(String(coach.name), themeStore.themeConfig) : coachLabelText.value,
          avatar: resolveImageUrl(coach?.avatar, getApiOrigin(), '/static/avatar-default.png'),
          desc: String(coach?.introduction || `${coachLabelText.value}详情与课程安排`),
          bookingCount: 1,
          latestCourseName: String(item.schedule?.course?.name || ''),
        })
      })
    }

    coaches.value = Array.from(map.values())
  } catch (error) {
    console.error('loadCoaches failed', error)
    coaches.value = []
    bookingCount.value = 0
  } finally {
    loading.value = false
  }
}

const goCoach = (id: number) => {
  uni.navigateTo({ url: `/pages/user/coach-detail/index?id=${id}` })
}

const goLogin = () => {
  uni.navigateTo({ url: '/pages/common/login/login' })
}

const goCourseList = () => {
  uni.switchTab({ url: '/pages/user/course-list/index' })
}

onShow(() => {
  loadCoaches()
})
</script>

<style lang="scss" scoped>
.my-coach-page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 24rpx 24rpx calc(160rpx + env(safe-area-inset-bottom));
  }

  &__hero,
  &__stats,
  &__card {
    border-radius: 28rpx;
    border: 1rpx solid var(--border-color);
    background: var(--surface-color);
    box-shadow: var(--card-shadow);
  }

  &__hero {
    padding: 32rpx 28rpx;
    background:
      linear-gradient(135deg, var(--primary-soft-color), var(--secondary-soft-color)),
      var(--surface-color);
  }

  &__eyebrow {
    display: block;
    font-size: 18rpx;
    letter-spacing: 3rpx;
    color: var(--primary-color);
  }

  &__title {
    display: block;
    margin-top: 14rpx;
    font-size: 38rpx;
    line-height: 1.24;
    font-weight: 900;
    color: var(--text-color);
  }

  &__subtitle {
    display: block;
    margin-top: 12rpx;
    font-size: 24rpx;
    line-height: 1.7;
    color: var(--text-secondary);
  }

  &__stats {
    margin-top: 20rpx;
    padding: 24rpx;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16rpx;
  }

  &__stat {
    text-align: center;
  }

  &__stat-value {
    display: block;
    font-size: 40rpx;
    font-weight: 900;
    color: var(--primary-color);
  }

  &__stat-label {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
    color: var(--text-muted);
  }

  &__list {
    margin-top: 22rpx;
    display: flex;
    flex-direction: column;
    gap: 18rpx;
  }

  &__card {
    padding: 24rpx;
    display: flex;
    align-items: flex-start;
    gap: 18rpx;
  }

  &__avatar {
    width: 132rpx;
    height: 132rpx;
    flex-shrink: 0;
    border-radius: 22rpx;
  }

  &__content {
    flex: 1;
    min-width: 0;
    overflow: hidden;
  }

  &__head {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12rpx;
  }

  &__head-main {
    min-width: 0;
  }

  &__name {
    display: block;
    font-size: 32rpx;
    font-weight: 800;
    color: var(--text-color);
  }

  &__badge {
    display: inline-flex;
    margin-top: 10rpx;
    padding: 8rpx 16rpx;
    border-radius: 999rpx;
    background: var(--primary-soft-color);
    font-size: 20rpx;
    color: var(--primary-color);
  }

  &__count {
    font-size: 20rpx;
    color: var(--text-muted);
  }

  &__intro {
    display: block;
    margin-top: 16rpx;
    font-size: 24rpx;
    line-height: 1.65;
    color: var(--text-secondary);
  }

  &__footer {
    margin-top: 18rpx;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
  }

  &__footer-text {
    font-size: 22rpx;
    color: var(--text-muted);
  }

  &__link {
    font-size: 22rpx;
    font-weight: 700;
    color: var(--primary-color);
  }
}
</style>
