<template>
  <view class="coach-detail-page" :style="pageStyle">
    <LoadingSpinner v-if="loading" text="正在加载教练信息..." />

    <scroll-view v-else scroll-y class="coach-detail-page__scroll">
      <view class="coach-detail-page__hero">
        <RemoteImage
          :src="heroImage"
          mode="aspectFill"
          class="coach-detail-page__hero-image"
          fallback="/static/avatar-default.png"
        />
        <view class="coach-detail-page__hero-overlay"></view>

        <view class="coach-detail-page__hero-actions" :style="{ top: `${statusBarHeight + 16}px` }">
          <view class="coach-detail-page__icon-btn" @tap="goBack">
            <AppIcon name="back" :size="18" color="#ffffff" />
          </view>
        </view>

        <view class="coach-detail-page__hero-copy">
          <text class="coach-detail-page__brand">{{ storeName }}</text>
          <text class="coach-detail-page__name">{{ coach.name || `${coachLabel}详情` }}</text>

          <view class="coach-detail-page__hero-badges">
            <text class="coach-detail-page__hero-badge coach-detail-page__hero-badge--primary">
              {{ certificationText }}
            </text>
            <text v-if="coach.specialties.length" class="coach-detail-page__hero-badge">
              {{ coach.specialties[0] }}
            </text>
          </view>
        </view>
      </view>

      <view class="coach-detail-page__content">
        <view class="coach-detail-page__stats-card">
          <view v-for="item in stats" :key="item.label" class="coach-detail-page__stat-item">
            <text class="coach-detail-page__stat-value">{{ item.value }}</text>
            <text class="coach-detail-page__stat-label">{{ item.label }}</text>
          </view>
        </view>

        <view v-if="coach.specialties.length" class="coach-detail-page__chip-row">
          <view
            v-for="tag in coach.specialties"
            :key="tag"
            class="coach-detail-page__chip"
          >
            <AppIcon name="flash" :size="14" :color="theme.primaryColor" />
            <text class="coach-detail-page__chip-text">{{ tag }}</text>
          </view>
        </view>

        <view class="coach-detail-page__section">
          <view class="coach-detail-page__section-head">
            <text class="coach-detail-page__section-title">教练介绍</text>
          </view>

          <text class="coach-detail-page__section-text">{{ introductionText }}</text>
        </view>

        <view class="coach-detail-page__section">
          <view class="coach-detail-page__section-head">
            <text class="coach-detail-page__section-title">近期课程</text>
            <text class="coach-detail-page__section-link" @tap="goCourseList">查看全部</text>
          </view>

          <EmptyState
            v-if="courseList.length === 0"
            icon="暂无"
            title="近期暂无可预约课程"
            subtitle="门店排课后，这里会展示这位教练接下来可预约的课程。"
          />

          <view v-else class="coach-detail-page__course-list">
            <view
              v-for="item in courseList"
              :key="item.id"
              class="coach-detail-page__course-card"
              @tap="goCourse(item.id)"
            >
              <view class="coach-detail-page__course-cover-wrap">
                <RemoteImage
                  v-if="item.coverImage"
                  :src="item.coverImage"
                  mode="aspectFill"
                  class="coach-detail-page__course-cover"
                  fallback="/static/course-default.png"
                />
                <view
                  v-else
                  class="coach-detail-page__course-cover coach-detail-page__course-cover--placeholder"
                  :style="{ background: `linear-gradient(135deg, ${theme.primaryColor} 0%, ${theme.secondaryColor} 100%)` }"
                >
                  <text class="coach-detail-page__course-cover-letter">{{ item.name?.charAt(0) || '课' }}</text>
                </view>
              </view>

              <view class="coach-detail-page__course-body">
                <view class="coach-detail-page__course-topline">
                  <text
                    class="coach-detail-page__course-level"
                    :style="{ color: item.type === 'PRIVATE' ? theme.primaryColor : theme.textSecondaryColor }"
                  >
                    {{ getCourseLevel(item) }}
                  </text>
                  <text class="coach-detail-page__course-dot"></text>
                  <text class="coach-detail-page__course-duration">{{ getCourseDuration(item) }} 分钟</text>
                </view>

                <text class="coach-detail-page__course-name">{{ item.name }}</text>

                <view class="coach-detail-page__course-meta">
                  <view class="coach-detail-page__course-meta-item">
                    <AppIcon name="clock" :size="12" :color="theme.textMutedColor" />
                    <text>{{ formatTime(item.startTime) }}</text>
                  </view>
                  <view class="coach-detail-page__course-meta-item">
                    <AppIcon name="calendar" :size="12" :color="theme.textMutedColor" />
                    <text>{{ formatDateLabel(item.startTime) }}</text>
                  </view>
                </view>
              </view>

              <view
                class="coach-detail-page__course-book"
                :class="{ 'coach-detail-page__course-book--disabled': getRemaining(item) <= 0 }"
                :style="getRemaining(item) > 0 ? { background: `linear-gradient(135deg, ${theme.primaryColor} 0%, ${theme.secondaryColor} 100%)` } : undefined"
                @tap.stop="handleBook(item)"
              >
                <text>{{ getRemaining(item) > 0 ? '预约' : '已满' }}</text>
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
import { onLoad } from '@dcloudio/uni-app'
import { storeToRefs } from 'pinia'
import AppIcon from '@/components/AppIcon.vue'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import RemoteImage from '@/components/remote-image.vue'
import { API, getApiOrigin } from '@/services/api'
import { getCourseList } from '@/services/course-service'
import { get } from '@/utils/request'
import { resolveImageUrl } from '@/utils/image'
import { resolveThemeConfig } from '@/utils/theme-config'
import { useThemeStore } from '@/store/theme'
import { useUserStore } from '@/store/user'
import { safeNavigateBack } from '@/utils/navigation'
import type { Course } from '@/types'

interface CoachCourseTemplate {
  id: number
  name: string
  type: string
  price: number
}

interface CoachInfo {
  id: number
  name: string
  avatar: string
  introduction: string
  specialties: string[]
  profileStatus: number
  monthStats: {
    completedSchedules: number
    totalStudents: number
    totalEarnings: number
  }
  courses: CoachCourseTemplate[]
}

const themeStore = useThemeStore()
const userStore = useUserStore()
const { themeConfig } = storeToRefs(themeStore)

const coach = ref<CoachInfo>({
  id: 0,
  name: '',
  avatar: '/static/avatar-default.png',
  introduction: '',
  specialties: [],
  profileStatus: 0,
  monthStats: {
    completedSchedules: 0,
    totalStudents: 0,
    totalEarnings: 0,
  },
  courses: [],
})
const courseList = ref<Course[]>([])
const loading = ref(false)
const statusBarHeight = ref(0)

const theme = computed(() => resolveThemeConfig(themeConfig.value as any))
const storeName = computed(() => themeConfig.value.storeNameDisplay || themeConfig.value.storeName || 'TOPLEAD')
const coachLabel = computed(() => themeConfig.value.coachLabel || '教练')

const pageStyle = computed(() => ({
  background: theme.value.bgColor,
  '--page-bg': theme.value.bgColor,
  '--page-surface': theme.value.surfaceColor,
  '--page-surface-low': theme.value.surfaceLowColor,
  '--page-surface-high': theme.value.surfaceHighColor,
  '--page-text': theme.value.textColor,
  '--page-text-secondary': theme.value.textSecondaryColor,
  '--page-text-muted': theme.value.textMutedColor,
  '--page-outline': theme.value.outlineColor,
  '--page-shadow': theme.value.cardShadow,
  '--page-soft': theme.value.softFillColor,
  '--page-primary': theme.value.primaryColor,
  '--page-secondary': theme.value.secondaryColor,
}))

const heroImage = computed(
  () =>
    coach.value.avatar ||
    themeConfig.value.bannerUrl ||
    themeConfig.value.listImage ||
    '/static/avatar-default.png',
)

const certificationText = computed(() => (coach.value.profileStatus === 2 ? '认证教练' : '专业教练'))

const stats = computed(() => [
  { label: '课程项目', value: `${coach.value.courses.length}` },
  { label: '本月完课', value: `${coach.value.monthStats.completedSchedules}` },
  { label: '服务学员', value: `${coach.value.monthStats.totalStudents}` },
])

const introductionText = computed(() => {
  const intro = String(coach.value.introduction || '').trim()
  if (intro) return intro
  return `这位${coachLabel.value}暂未补充个人介绍，后续可在后台完善教练简介、擅长方向与课程信息。`
})

const parseTags = (value: any) => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean)
  }

  const raw = String(value || '').trim()
  if (!raw) return []

  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean)
    }
  } catch {}

  return raw
    .split(/[,\u3001\uff0c/]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

const getRemaining = (item: Course) => Math.max(0, Number(item.capacity || 0) - Number(item.bookedCount || 0))

const getCourseLevel = (item: Course) => {
  if (item.type === 'PRIVATE') return '私教'
  const difficulty = Number(item.difficulty || 1)
  if (difficulty <= 1) return '入门'
  if (difficulty === 2) return '中级'
  if (difficulty === 3) return '进阶'
  return '高阶'
}

const getCourseDuration = (item: Course) => {
  if (item.duration) return Number(item.duration)
  if (!item.startTime || !item.endTime) return 45
  const start = new Date(item.startTime).getTime()
  const end = new Date(item.endTime).getTime()
  return Math.max(1, Math.round((end - start) / 60000))
}

const formatTime = (date?: string) => {
  if (!date) return ''
  const value = new Date(date)
  if (Number.isNaN(value.getTime())) return ''
  const pad = (num: number) => String(num).padStart(2, '0')
  return `${pad(value.getHours())}:${pad(value.getMinutes())}`
}

const formatDateLabel = (date?: string) => {
  if (!date) return ''
  const value = new Date(date)
  if (Number.isNaN(value.getTime())) return ''

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const target = new Date(value)
  target.setHours(0, 0, 0, 0)

  if (target.getTime() === today.getTime()) return '今天'
  if (target.getTime() === tomorrow.getTime()) return '明天'

  return `${value.getMonth() + 1}月${value.getDate()}日`
}

const loadCoach = async (id: number) => {
  const tenantId = Number(uni.getStorageSync('tenantId') || 1)
  const data = await get<any>(
    API.COACH.PUBLIC_DETAIL(id),
    { tenantId },
    {
      showLoading: false,
      showError: false,
      header: {
        Authorization: '',
        'X-Tenant-Id': String(tenantId || ''),
      },
    },
  )

  coach.value = {
    id: Number(data?.id || 0),
    name: String(data?.name || `${storeName.value}${coachLabel.value}`),
    avatar: resolveImageUrl(data?.avatar || data?.user?.avatar, getApiOrigin(), '/static/avatar-default.png'),
    introduction: String(data?.introduction || ''),
    specialties: parseTags(data?.specialtyList || data?.specialty),
    profileStatus: Number(data?.profileStatus || 0),
    monthStats: {
      completedSchedules: Number(data?.monthStats?.completedSchedules || 0),
      totalStudents: Number(data?.monthStats?.totalStudents || 0),
      totalEarnings: Number(data?.monthStats?.totalEarnings || 0),
    },
    courses: Array.isArray(data?.courses)
      ? data.courses.map((item: any) => ({
          id: Number(item?.id || 0),
          name: String(item?.name || ''),
          type: String(item?.type || 'GROUP'),
          price: Number(item?.price || 0),
        }))
      : [],
  }
}

const loadCourses = async (coachId: number) => {
  const result = await getCourseList({ page: 1, pageSize: 8, coachId })
  courseList.value = Array.isArray(result?.items) ? result.items : []
}

const goBack = () => {
  safeNavigateBack('/pages/user/course-list/index')
}

const goCourse = (id: number) => {
  uni.navigateTo({ url: `/pages/user/course-detail/index?id=${id}` })
}

const handleBook = (item: Course) => {
  if (!userStore.checkAuth()) return
  if (getRemaining(item) <= 0) {
    uni.showToast({ title: '当前课程已满', icon: 'none' })
    return
  }
  uni.navigateTo({ url: `/pages/user/booking/index?courseId=${item.id}` })
}

const goCourseList = () => {
  uni.switchTab({ url: '/pages/user/course-list/index' })
}

onLoad(async (options: any) => {
  const sys = uni.getSystemInfoSync()
  statusBarHeight.value = sys.statusBarHeight || 0

  const id = Number(options?.id || 0)
  if (!id) {
    uni.showToast({ title: '教练参数错误', icon: 'none' })
    return
  }

  loading.value = true
  try {
    await Promise.all([loadCoach(id), loadCourses(id)])
  } catch (error) {
    console.error('load coach detail failed', error)
    uni.showToast({ title: '教练信息加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
})
</script>

<style lang="scss" scoped>
.coach-detail-page {
  min-height: 100vh;
  background: var(--page-bg);
}

.coach-detail-page__scroll {
  height: 100vh;
}

.coach-detail-page__hero {
  position: relative;
  height: 760rpx;
  overflow: hidden;
}

.coach-detail-page__hero-image {
  width: 100%;
  height: 100%;
}

.coach-detail-page__hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(19, 19, 19, 0.14) 0%, rgba(19, 19, 19, 0.42) 34%, rgba(19, 19, 19, 0.92) 76%, var(--page-bg) 100%);
}

.coach-detail-page__hero-actions {
  position: absolute;
  left: 24rpx;
  right: 24rpx;
  z-index: 3;
  display: flex;
  justify-content: space-between;
}

.coach-detail-page__icon-btn {
  width: 68rpx;
  height: 68rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(19, 19, 19, 0.38);
  border: 1rpx solid rgba(255, 255, 255, 0.12);
}

.coach-detail-page__hero-copy {
  position: absolute;
  left: 24rpx;
  right: 24rpx;
  bottom: 34rpx;
  z-index: 2;
}

.coach-detail-page__brand {
  display: block;
  font-size: 18rpx;
  font-weight: 800;
  letter-spacing: 4rpx;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.72);
}

.coach-detail-page__name {
  display: block;
  margin-top: 18rpx;
  font-size: 56rpx;
  line-height: 1.02;
  font-weight: 900;
  color: #ffffff;
}

.coach-detail-page__hero-badges {
  margin-top: 16rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.coach-detail-page__hero-badge {
  padding: 10rpx 18rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.08);
  border: 1rpx solid rgba(255, 255, 255, 0.14);
  font-size: 18rpx;
  color: rgba(255, 255, 255, 0.88);
}

.coach-detail-page__hero-badge--primary {
  background: var(--page-soft);
  border-color: rgba(255, 68, 68, 0.22);
  color: var(--page-primary);
}

.coach-detail-page__content {
  margin-top: -18rpx;
  padding: 0 24rpx 40rpx;
  position: relative;
  z-index: 2;
}

.coach-detail-page__stats-card,
.coach-detail-page__section,
.coach-detail-page__course-card {
  border: 1rpx solid var(--page-outline);
  background: var(--page-surface);
  box-shadow: var(--page-shadow);
}

.coach-detail-page__stats-card {
  padding: 22rpx 20rpx;
  border-radius: 24rpx;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
}

.coach-detail-page__stat-item {
  min-width: 0;
  padding: 10rpx 8rpx;
  text-align: center;
}

.coach-detail-page__stat-value {
  display: block;
  font-size: 34rpx;
  line-height: 1;
  font-weight: 900;
  color: var(--page-primary);
}

.coach-detail-page__stat-label {
  display: block;
  margin-top: 10rpx;
  font-size: 18rpx;
  color: var(--page-text-muted);
  letter-spacing: 2rpx;
}

.coach-detail-page__chip-row {
  margin-top: 20rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.coach-detail-page__chip {
  padding: 14rpx 18rpx;
  border-radius: 20rpx;
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  background: var(--page-surface-high);
  border: 1rpx solid var(--page-outline);
}

.coach-detail-page__chip-text {
  font-size: 22rpx;
  color: var(--page-text);
}

.coach-detail-page__section {
  margin-top: 20rpx;
  padding: 26rpx;
  border-radius: 26rpx;
}

.coach-detail-page__section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.coach-detail-page__section-title {
  font-size: 30rpx;
  font-weight: 900;
  color: var(--page-text);
}

.coach-detail-page__section-link {
  font-size: 22rpx;
  font-weight: 700;
  color: var(--page-primary);
}

.coach-detail-page__section-text {
  display: block;
  margin-top: 20rpx;
  font-size: 24rpx;
  line-height: 1.8;
  color: var(--page-text-muted);
}

.coach-detail-page__course-list {
  margin-top: 20rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.coach-detail-page__course-card {
  padding: 18rpx;
  border-radius: 22rpx;
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.coach-detail-page__course-cover-wrap {
  width: 104rpx;
  height: 104rpx;
  border-radius: 18rpx;
  overflow: hidden;
  flex-shrink: 0;
}

.coach-detail-page__course-cover {
  width: 100%;
  height: 100%;
}

.coach-detail-page__course-cover--placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
}

.coach-detail-page__course-cover-letter {
  font-size: 48rpx;
  font-weight: 900;
  color: rgba(255, 255, 255, 0.52);
}

.coach-detail-page__course-body {
  min-width: 0;
  flex: 1;
}

.coach-detail-page__course-topline {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.coach-detail-page__course-level,
.coach-detail-page__course-duration {
  font-size: 18rpx;
  text-transform: uppercase;
  letter-spacing: 1rpx;
}

.coach-detail-page__course-duration {
  color: var(--page-text-muted);
}

.coach-detail-page__course-dot {
  width: 6rpx;
  height: 6rpx;
  border-radius: 50%;
  background: var(--page-text-muted);
  opacity: 0.5;
}

.coach-detail-page__course-name {
  display: block;
  margin-top: 10rpx;
  font-size: 28rpx;
  line-height: 1.25;
  font-weight: 800;
  color: var(--page-text);
}

.coach-detail-page__course-meta {
  margin-top: 10rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.coach-detail-page__course-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
  font-size: 20rpx;
  color: var(--page-text-muted);
}

.coach-detail-page__course-book {
  min-width: 108rpx;
  padding: 18rpx 16rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.coach-detail-page__course-book text {
  font-size: 22rpx;
  font-weight: 800;
  color: #ffffff;
}

.coach-detail-page__course-book--disabled {
  background: rgba(150, 144, 130, 0.18);
}

.coach-detail-page__course-book--disabled text {
  color: rgba(229, 226, 225, 0.66);
}
</style>
