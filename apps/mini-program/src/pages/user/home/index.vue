<template>
  <view class="page" :style="{ background: tc.bgColor }">
    <!-- Glass Nav -->
    <view
      class="glass-nav"
      :style="{ paddingTop: `${statusBarHeight}px`, background: tc.navBgColor }"
    >
      <view class="glass-nav__inner">
        <view class="glass-nav__left">
          <view class="glass-nav__course-icon" :style="{ background: tc.softFillColor }">
            <AppIcon name="courses" :size="30" :color="tc.primaryColor" />
          </view>
          <text class="glass-nav__brand" :style="{ color: tc.textColor }">{{ storeName }}</text>
        </view>
        <view class="glass-nav__capsule"></view>
      </view>
    </view>

    <scroll-view
      scroll-y
      class="page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="page__body" :style="{ paddingTop: `${statusBarHeight + 52}px` }">
        <!-- Hero Banner -->
        <view class="hero" :style="{ background: tc.surfaceHighColor }">
          <RemoteImage
            v-if="bannerImageUrl"
            class="hero__bg"
            :src="bannerImageUrl"
            mode="aspectFill"
            fallback="/static/store-default.png"
          />
          <view class="hero__overlay" :style="{ background: tc.heroOverlay }"></view>
          <view class="hero__copy">
            <text class="hero__title" :style="{ color: tc.textColor }">REACH\nYOUR\nPEAK</text>
            <text class="hero__desc" :style="{ color: tc.textMutedColor }">专业精英级训练体验，为你的巅峰状态而生</text>
          </view>
        </view>

        <!-- Membership Card -->
        <view
          class="membership"
          :style="{ background: `linear-gradient(135deg, ${tc.primaryColor} 0%, ${tc.secondaryColor} 100%)` }"
          @tap="goMyCards"
        >
          <view class="membership__top">
            <view class="membership__info">
              <text class="membership__label">MEMBERSHIP STATUS</text>
              <text class="membership__title" :style="{ color: tc.textColor }">{{ membershipTitle }}</text>
            </view>
            <view class="membership__icon">
              <text class="membership__icon-text" :style="{ color: tc.textColor }">◇</text>
            </view>
          </view>
          <view class="membership__bottom">
            <view>
              <text class="membership__expire" :style="{ color: tc.textMutedColor }">{{ membershipMeta }}</text>
              <text class="membership__id" :style="{ color: tc.textSecondaryColor }">TL-{{ tenantIdText }}</text>
            </view>
            <view class="membership__btn" :style="{ background: tc.surfaceColor }" @tap.stop="goBuyCard">
              <text class="membership__btn-text" :style="{ color: tc.primaryColor }">续费 / 购卡</text>
            </view>
          </view>
        </view>

        <!-- Content Grid -->
        <view class="grid">
          <view v-if="activityEnabled" class="grid__left" :style="{ background: tc.surfaceColor }" @tap="goHotActivities">
            <RemoteImage
              :src="hotActivityImageUrl"
              class="grid__left-image"
              mode="aspectFill"
              fallback="/static/course-default.png"
            />
            <view class="grid__left-overlay"></view>
            <text class="grid__left-title" :style="{ color: tc.primaryColor }">热门活动</text>
          </view>
          <view class="grid__right">
            <view
              class="grid__card"
              :style="{ background: tc.surfaceLowColor, borderColor: tc.outlineColor }"
              @tap="goTrainingArchive"
            >
              <view class="grid__card-top">
                <text class="grid__card-title" :style="{ color: tc.textColor }">我的档案</text>
                <view class="grid__card-icon" :style="{ background: tc.softFillColor }">
                  <AppIcon name="chart" :size="34" :color="tc.primaryColor" />
                </view>
              </view>
              <text class="grid__card-sub" :style="{ color: tc.textMutedColor }">训练记录</text>
            </view>
            <view
              v-if="trainingPlanEnabled"
              class="grid__card"
              :style="{ background: tc.surfaceLowColor, borderColor: tc.outlineColor }"
              @tap="goTrainingPlan"
            >
              <view class="grid__card-top">
                <text class="grid__card-title" :style="{ color: tc.textColor }">训练计划</text>
                <view class="grid__card-icon" :style="{ background: tc.softFillColor }">
                  <AppIcon name="list" :size="34" :color="tc.primaryColor" />
                </view>
              </view>
              <text class="grid__card-sub" :style="{ color: tc.textMutedColor }">课程目标</text>
            </view>
          </view>
        </view>

        <!-- Today's Courses -->
        <view class="section">
          <view class="section__head">
            <text class="section__title" :style="{ color: tc.textColor }">今日课程</text>
            <view class="section__link" @tap="goCourseList()">
              <text class="section__link-text" :style="{ color: tc.textMutedColor }">查看全部</text>
              <text class="section__link-arrow" :style="{ color: tc.textMutedColor }">›</text>
            </view>
          </view>

          <view v-if="loading" class="section__loading">
            <text class="section__loading-text" :style="{ color: tc.textMutedColor }">正在加载课程...</text>
          </view>

          <view v-else-if="courseList.length === 0" class="section__empty">
            <text class="section__empty-text" :style="{ color: tc.textMutedColor }">暂时没有课程</text>
            <text class="section__empty-sub" :style="{ color: tc.textMutedColor }">商家上架课程后会展示在这里</text>
          </view>

          <view v-else class="course-list">
            <view
              v-for="course in displayCourses"
              :key="course.id"
              class="course-item"
              :style="{ background: tc.surfaceColor }"
              @tap="goToCourseDetail(course.id)"
            >
              <view class="course-item__img">
                <RemoteImage
                  v-if="getCourseImage(course)"
                  :src="getCourseImage(course)"
                  class="course-item__image"
                  mode="aspectFill"
                  fallback="/static/course-default.png"
                />
                <view
                  v-else
                  class="course-item__img-placeholder"
                  :style="{ background: `linear-gradient(135deg, ${tc.primaryColor}, ${tc.secondaryColor})` }"
                >
                  <text class="course-item__img-text">{{ course.name?.charAt(0) || '课' }}</text>
                </view>
              </view>
              <view class="course-item__info">
                <view class="course-item__row">
                  <text class="course-item__name" :style="{ color: tc.textColor }">{{ course.name }}</text>
                  <text
                    v-if="getRemainingCapacity(course) > 0 && getRemainingCapacity(course) <= 5"
                    class="course-item__badge"
                    :style="{ color: tc.primaryColor, background: tc.softFillColor }"
                  >余{{ getRemainingCapacity(course) }}位</text>
                  <text
                    v-else-if="getRemainingCapacity(course) <= 0"
                    class="course-item__badge course-item__badge--full"
                  >已满</text>
                </view>
                <text class="course-item__time" :style="{ color: tc.textMutedColor }">{{ formatRange(course.startTime, course.endTime) }}</text>
                <view class="course-item__meta">
                  <text v-if="course.coachName" class="course-item__coach" :style="{ color: tc.textSecondaryColor }">{{ coachLabel }} {{ course.coachName }}</text>
                </view>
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
import { computed, onMounted, ref, watch } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline, onShow } from '@dcloudio/uni-app'
import { storeToRefs } from 'pinia'
import AppIcon from '@/components/AppIcon.vue'
import CustomTabBar from '@/components/CustomTabBar/index.vue'
import RemoteImage from '@/components/remote-image.vue'
import { getActivityList } from '@/services/activity-service'
import { getCourseList } from '@/services/course-service'
import { getPublicTheme } from '@/services/theme-service'
import { getApiOrigin } from '@/services/api'
import { useThemeStore } from '@/store/theme'
import { useUserStore } from '@/store/user'
import { resolveThemeConfig } from '@/utils/theme-config'
import { resolveImageUrl } from '@/utils/image'
import type { Course, CourseType } from '@/types'
import { syncCustomTabBar } from '@/utils/navigation'
import {
  applySharedTenant,
  buildSharePath,
  buildTenantShareQuery,
  buildTimelineQuery,
  enableShareMenu,
  getShareImage,
} from '@/utils/share'

const themeStore = useThemeStore()
const userStore = useUserStore()
const { themeConfig } = storeToRefs(themeStore)

const loading = ref(false)
const refreshing = ref(false)
const courseList = ref<Course[]>([])
const activityCoverImageUrl = ref('')
const statusBarHeight = ref(0)

const storeName = computed(() => themeConfig.value.storeNameDisplay || themeConfig.value.storeName || '跃顶TOPLEAD')
const coachLabel = computed(() => themeConfig.value.coachLabel || '教练')

/* ── 解析主题配置为可直接使用的样式值 ── */
const tc = computed(() => resolveThemeConfig(themeConfig.value as any))

const displayCourses = computed(() => courseList.value.slice(0, 3))
const membershipTitle = computed(() => (userStore.isLogin ? '会员' : '游客'))
const membershipMeta = computed(() => (userStore.isLogin ? '有效期至 长期有效' : '登录后查看会员信息'))
const tenantIdText = computed(() => String(uni.getStorageSync('tenantId') || '1').padStart(4, '0'))
const normalizeAssetUrl = (value?: string | null, fallback = '') => resolveImageUrl(value, getApiOrigin(), fallback)
const bannerImageUrl = computed(() => normalizeAssetUrl(themeConfig.value.bannerUrl || themeConfig.value.listImage, ''))
const hotActivityImageUrl = computed(() => activityCoverImageUrl.value)
const activityEnabled = computed(() => themeConfig.value.activityEnabled === true)
const trainingPlanEnabled = computed(() => themeConfig.value.trainingPlanEnabled === true)

const getRemainingCapacity = (course: Course) =>
  Math.max(0, Number(course.capacity || 0) - Number(course.bookedCount || 0))

const getCourseImage = (course: Course) => normalizeAssetUrl(course.coverImage, '')

const formatRange = (start?: string, end?: string) => {
  if (!start) return ''
  const s = new Date(start)
  const e = end ? new Date(end) : null
  if (Number.isNaN(s.getTime())) return ''
  const pad = (v: number) => String(v).padStart(2, '0')
  const st = `${pad(s.getHours())}:${pad(s.getMinutes())}`
  if (!e || Number.isNaN(e.getTime())) return st
  return `${st} - ${pad(e.getHours())}:${pad(e.getMinutes())}`
}

const loadCourses = async () => {
  loading.value = true
  try {
    const result = await getCourseList({ page: 1, pageSize: 6 })
    courseList.value = Array.isArray(result?.items) ? result.items : []
  } catch (error) {
    console.error('loadCourses failed', error)
    courseList.value = []
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const loadActivityCover = async () => {
  if (!activityEnabled.value) {
    activityCoverImageUrl.value = ''
    return
  }

  try {
    const activities = await getActivityList()
    activityCoverImageUrl.value = activities.find((item) => item.coverImage)?.coverImage || ''
  } catch (error) {
    console.error('loadActivityCover failed', error)
    activityCoverImageUrl.value = ''
  }
}

const loadThemeConfig = async () => {
  const tenantId = Number(uni.getStorageSync('tenantId') || themeConfig.value.tenantId || 0)
  if (!tenantId) return
  await getPublicTheme(tenantId)
}

const ensureAuth = () => userStore.checkAuth()

const goCourseList = (type?: CourseType) => {
  if (type) {
    uni.setStorageSync('courseListType', type)
  } else {
    uni.removeStorageSync('courseListType')
  }
  uni.switchTab({ url: '/pages/user/course-list/index' })
}

const goHotActivities = () => {
  if (!activityEnabled.value) return
  uni.navigateTo({ url: '/pages/user/activity/index' })
}

const goTrainingArchive = () => {
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/user/training-record/index' })
}

const goTrainingPlan = () => {
  if (!trainingPlanEnabled.value) return
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/user/training-plan/index' })
}

const goMyCards = () => {
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/user/my-cards/index' })
}

const goBuyCard = () => {
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/user/buy-card/index' })
}

const goToCourseDetail = (id: number) => {
  uni.navigateTo({ url: `/pages/user/course-detail/index?id=${id}` })
}

const onRefresh = async () => {
  refreshing.value = true
  await loadThemeConfig()
  await Promise.all([loadCourses(), loadActivityCover()])
}

onMounted(() => {
  const sys = uni.getSystemInfoSync()
  statusBarHeight.value = sys.statusBarHeight || 0
  syncCustomTabBar(0)
  loadThemeConfig()
  loadCourses()
})

onLoad((options) => {
  applySharedTenant(options)
  enableShareMenu()
})

onShow(async () => {
  syncCustomTabBar(0)
  await loadThemeConfig()
  loadActivityCover()
})

watch(activityEnabled, () => {
  loadActivityCover()
}, { immediate: true })

onShareAppMessage(() => ({
  title: `${storeName.value} · 预约训练`,
  path: buildSharePath('/pages/user/home/index', buildTenantShareQuery()),
  imageUrl: getShareImage(themeConfig.value.bannerUrl, themeConfig.value.listImage),
}))

onShareTimeline(() => ({
  title: `${storeName.value} · 预约训练`,
  query: buildTimelineQuery(),
  imageUrl: getShareImage(themeConfig.value.bannerUrl, themeConfig.value.listImage),
}))
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
}

/* ── Glass Nav ── */
.glass-nav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 90;
  backdrop-filter: blur(30rpx);
  -webkit-backdrop-filter: blur(30rpx);
}

.glass-nav__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 28rpx 18rpx;
}

.glass-nav__left {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.glass-nav__course-icon {
  width: 54rpx;
  height: 54rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.glass-nav__brand {
  font-size: 30rpx;
  font-weight: 700;
  letter-spacing: -0.5rpx;
}

.glass-nav__capsule {
  width: 174rpx;
  height: 64rpx;
  border-radius: 32rpx;
  background: rgba(255, 255, 255, 0.6);
  border: 1rpx solid rgba(0, 0, 0, 0.06);
}

/* ── Scroll ── */
.page__scroll {
  height: 100vh;
}

.page__body {
  padding: 24rpx 28rpx calc(200rpx + env(safe-area-inset-bottom));
}

/* ── Hero ── */
.hero {
  position: relative;
  height: 640rpx;
  border-radius: 48rpx;
  overflow: hidden;
}

.hero__bg {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}

.hero__overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1;
}

.hero__copy {
  position: absolute;
  left: 40rpx;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
}

.hero__title {
  display: block;
  font-size: 80rpx;
  line-height: 0.88;
  font-weight: 900;
  letter-spacing: -3rpx;
  white-space: pre-line;
}

.hero__desc {
  display: block;
  margin-top: 28rpx;
  font-size: 22rpx;
  line-height: 1.5;
  max-width: 280rpx;
  font-weight: 500;
}

/* ── Membership ── */
.membership {
  margin-top: 24rpx;
  border-radius: 48rpx;
  padding: 36rpx 40rpx;
  overflow: hidden;
}

.membership__top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.membership__info {
  flex: 1;
}

.membership__label {
  display: block;
  font-size: 18rpx;
  letter-spacing: 4rpx;
  text-transform: uppercase;
  font-weight: 700;
  color: rgba(0, 0, 0, 0.35);
}

.membership__title {
  display: block;
  margin-top: 8rpx;
  font-size: 56rpx;
  font-weight: 700;
  line-height: 1;
}

.membership__icon {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
}

.membership__icon-text {
  font-size: 40rpx;
}

.membership__bottom {
  margin-top: 64rpx;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
}

.membership__expire {
  display: block;
  font-size: 22rpx;
  font-weight: 500;
}

.membership__id {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  font-weight: 700;
  letter-spacing: 4rpx;
}

.membership__btn {
  padding: 22rpx 36rpx;
  border-radius: 28rpx;
}

.membership__btn-text {
  font-size: 24rpx;
  font-weight: 700;
}

/* ── Grid ── */
.grid {
  margin-top: 24rpx;
  display: flex;
  gap: 16rpx;
  height: 520rpx;
}

.grid__left {
  flex: 7;
  border-radius: 40rpx;
  overflow: hidden;
  position: relative;
}

.grid__left-image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.grid__left-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.25);
  z-index: 1;
}

.grid__left-title {
  position: absolute;
  top: 36rpx;
  left: 36rpx;
  z-index: 2;
  font-size: 40rpx;
  font-weight: 700;
  letter-spacing: -1rpx;
}

.grid__right {
  flex: 5;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.grid__card {
  flex: 1;
  border-radius: 40rpx;
  padding: 28rpx 32rpx;
  border: 1rpx solid transparent;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.grid__card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.grid__card-title {
  font-size: 30rpx;
  font-weight: 700;
}

.grid__card-icon {
  width: 64rpx;
  height: 64rpx;
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.grid__card-sub {
  font-size: 22rpx;
  font-weight: 500;
}

/* ── Section ── */
.section {
  margin-top: 28rpx;
  padding-bottom: 20rpx;
}

.section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4rpx;
  margin-bottom: 20rpx;
}

.section__title {
  font-size: 36rpx;
  font-weight: 700;
}

.section__link {
  display: flex;
  align-items: center;
}

.section__link-text {
  font-size: 24rpx;
  font-weight: 500;
}

.section__link-arrow {
  font-size: 28rpx;
  margin-left: 2rpx;
}

.section__loading,
.section__empty {
  padding: 60rpx 0;
  text-align: center;
}

.section__loading-text,
.section__empty-text {
  display: block;
  font-size: 26rpx;
}

.section__empty-sub {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
}

/* ── Course List ── */
.course-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.course-item {
  display: flex;
  border-radius: 40rpx;
  overflow: hidden;
  height: 220rpx;
}

.course-item__img {
  width: 220rpx;
  flex-shrink: 0;
}

.course-item__image {
  width: 100%;
  height: 100%;
}

.course-item__img-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.course-item__img-text {
  font-size: 56rpx;
  font-weight: 900;
  color: rgba(255, 255, 255, 0.7);
}

.course-item__info {
  flex: 1;
  padding: 24rpx 28rpx;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.course-item__row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12rpx;
}

.course-item__name {
  font-size: 28rpx;
  font-weight: 700;
  flex: 1;
}

.course-item__badge {
  font-size: 20rpx;
  font-weight: 700;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  white-space: nowrap;
}

.course-item__badge--full {
  color: #999;
  background: rgba(0, 0, 0, 0.05);
}

.course-item__time {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
}

.course-item__meta {
  margin-top: 10rpx;
}

.course-item__coach {
  font-size: 22rpx;
  font-weight: 500;
}
</style>
