<template>
  <view class="course-detail-page" :style="pageStyle">
    <LoadingSpinner v-if="loading" text="正在加载课程详情..." />

    <scroll-view v-else-if="course" scroll-y class="course-detail-page__scroll">
      <view class="course-detail-page__hero">
        <RemoteImage
          :src="heroImage"
          mode="aspectFill"
          class="course-detail-page__hero-image"
          fallback="/static/course-default.png"
        />
        <view class="course-detail-page__hero-overlay"></view>

        <view class="course-detail-page__hero-actions" :style="{ top: `${statusBarHeight + 16}px` }">
          <view class="course-detail-page__icon-btn" @tap="goBack">
            <AppIcon name="back" :size="18" color="#ffffff" />
          </view>
        </view>
      </view>

      <view class="course-detail-page__body">
        <view class="course-detail-page__info-card">
          <text class="course-detail-page__brand">{{ storeName }}</text>
          <text class="course-detail-page__title">{{ course.name }}</text>
          <text class="course-detail-page__meta">{{ scheduleMeta }}</text>

          <view class="course-detail-page__metrics">
            <view class="course-detail-page__metric">
              <AppIcon name="chart" :size="20" :color="theme.primaryColor" />
              <text class="course-detail-page__metric-label">强度</text>
              <text class="course-detail-page__metric-value">{{ intensityText }}</text>
            </view>
            <view class="course-detail-page__metric">
              <AppIcon name="clock" :size="20" :color="theme.primaryColor" />
              <text class="course-detail-page__metric-label">时长</text>
              <text class="course-detail-page__metric-value">{{ duration }} 分钟</text>
            </view>
            <view class="course-detail-page__metric">
              <AppIcon name="fire" :size="20" :color="theme.primaryColor" />
              <text class="course-detail-page__metric-label">热量</text>
              <text class="course-detail-page__metric-value">{{ estimatedCalories }} 千卡</text>
            </view>
          </view>
        </view>

        <view v-if="courseGroupFeatureEnabled && (groupRule || groupSession)" class="course-detail-page__group-card">
          <view class="course-detail-page__group-header">
            <view>
              <text class="course-detail-page__group-kicker">拼团课程</text>
              <text class="course-detail-page__group-title">{{ groupStatusTitle }}</text>
            </view>
            <view class="course-detail-page__group-price">
              <text class="course-detail-page__group-symbol">¥</text>
              <text class="course-detail-page__group-value">{{ groupPriceText }}</text>
            </view>
          </view>

          <view class="course-detail-page__group-meta">
            <text>{{ requiredParticipantsText }}</text>
            <text>{{ groupExpireText }}</text>
            <text v-if="groupInventoryText">{{ groupInventoryText }}</text>
          </view>

          <view v-if="groupSession" class="course-detail-page__group-members">
            <view
              v-for="member in groupSession.participants"
              :key="member.id"
              class="course-detail-page__group-member"
            >
              <image
                :src="member.user?.avatar || '/static/avatar-default.png'"
                mode="aspectFill"
                class="course-detail-page__group-avatar"
              />
              <text class="course-detail-page__group-name">{{ member.user?.nickname || '微信用户' }}</text>
              <text v-if="member.role === 'LEADER'" class="course-detail-page__group-role">团长</text>
              <text v-if="member.status === 'REFUNDED'" class="course-detail-page__group-role course-detail-page__group-role--muted">已退</text>
            </view>
          </view>

          <view
            class="course-detail-page__group-btn"
            :class="{ 'course-detail-page__group-btn--disabled': groupActionDisabled }"
            :style="!groupActionDisabled ? { background: theme.primaryColor } : undefined"
            @tap="handleGroupAction"
          >
            <text>{{ groupActionText }}</text>
          </view>
        </view>

        <view class="course-detail-page__coach-card" @tap="handleCoachTap">
          <view class="course-detail-page__coach-main">
            <image
              :src="coachAvatar"
              mode="aspectFill"
              class="course-detail-page__coach-avatar"
            />
            <view class="course-detail-page__coach-body">
              <text class="course-detail-page__coach-name">{{ coachDisplayName }}</text>
              <view class="course-detail-page__coach-tags">
                <text
                  v-for="tag in coachTags"
                  :key="tag"
                  class="course-detail-page__coach-tag"
                >
                  {{ tag }}
                </text>
              </view>
            </view>
            <view class="course-detail-page__coach-arrow">
              <AppIcon name="arrow-right" :size="18" :color="theme.textMutedColor" />
            </view>
          </view>
          <text class="course-detail-page__coach-desc">{{ coachDescription }}</text>
        </view>

        <view class="course-detail-page__section">
          <text class="course-detail-page__section-title">课程介绍</text>

          <rich-text
            v-if="descriptionIsRichText"
            :nodes="descriptionNodes"
            class="course-detail-page__rich-text"
          />

          <view v-else class="course-detail-page__paragraphs">
            <text
              v-for="(paragraph, index) in descriptionParagraphs"
              :key="`${index}-${paragraph}`"
              class="course-detail-page__paragraph"
            >
              {{ paragraph }}
            </text>
          </view>
        </view>

        <view class="course-detail-page__section">
          <text class="course-detail-page__section-title">准备物品</text>

          <view class="course-detail-page__prep-list">
            <view
              v-for="item in preparations"
              :key="item"
              class="course-detail-page__prep-item"
            >
              <AppIcon name="check" :size="16" :color="theme.primaryColor" />
              <text class="course-detail-page__prep-text">{{ item }}</text>
            </view>
          </view>
        </view>

        <view class="course-detail-page__bottom-space"></view>
      </view>
    </scroll-view>

    <view v-if="course" class="course-detail-page__footer">
      <view class="course-detail-page__price-wrap">
        <text class="course-detail-page__price-label">单次课程</text>
        <view class="course-detail-page__price-row">
          <text class="course-detail-page__price-symbol">¥</text>
          <text class="course-detail-page__price-value">{{ priceText }}</text>
        </view>
      </view>

      <view
        class="course-detail-page__book-btn"
        :class="{ 'course-detail-page__book-btn--disabled': remainingCapacity <= 0 }"
        :style="remainingCapacity > 0 ? { background: `linear-gradient(135deg, ${theme.primaryColor} 0%, ${theme.secondaryColor} 100%)` } : undefined"
        @tap="handleBook"
      >
        <text class="course-detail-page__book-text">
          {{ remainingCapacity <= 0 ? '当前课程已满' : '立即预约' }}
        </text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline } from '@dcloudio/uni-app'
import { storeToRefs } from 'pinia'
import AppIcon from '@/components/AppIcon.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import RemoteImage from '@/components/remote-image.vue'
import {
  createCourseGroupSession,
  getCourseDetail,
  getCourseGroupRule,
  getCourseGroupSession,
  joinCourseGroupSession,
} from '@/services/course-service'
import { useThemeStore } from '@/store/theme'
import { useUserStore } from '@/store/user'
import type { Course, CourseGroupRule, CourseGroupSession } from '@/types'
import { formatDate } from '@/utils/formatters'
import { safeNavigateBack } from '@/utils/navigation'
import { resolveThemeConfig } from '@/utils/theme-config'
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

const courseId = ref(0)
const groupId = ref(0)
const course = ref<Course | null>(null)
const groupRule = ref<CourseGroupRule | null>(null)
const groupSession = ref<CourseGroupSession | null>(null)
const loading = ref(false)
const groupLoading = ref(false)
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
  '--page-nav-bg': theme.value.navBgColor,
  '--page-nav-border': theme.value.navBorderColor,
  '--page-primary': theme.value.primaryColor,
  '--page-secondary': theme.value.secondaryColor,
}))

const heroImage = computed(
  () =>
    course.value?.coverImage ||
    themeConfig.value.bannerUrl ||
    themeConfig.value.listImage ||
    '/static/course-default.png',
)

const courseGroupFeatureEnabled = computed(() => themeConfig.value.courseGroupEnabled !== false)
const coachAvatar = computed(() => course.value?.coachAvatar || '/static/avatar-default.png')
const coachDisplayName = computed(() => course.value?.coachName || `${storeName.value}${coachLabel.value}`)

const duration = computed(() => {
  if (course.value?.duration) return Number(course.value.duration)
  if (!course.value?.startTime || !course.value?.endTime) return 45
  const start = new Date(course.value.startTime).getTime()
  const end = new Date(course.value.endTime).getTime()
  return Math.max(1, Math.round((end - start) / 60000))
})

const difficultyValue = computed(() => {
  const raw = Number(course.value?.difficulty || 1)
  if (!Number.isFinite(raw) || raw <= 0) return 1
  return raw
})

const intensityText = computed(() => {
  if (difficultyValue.value <= 1) return '入门'
  if (difficultyValue.value === 2) return '中等'
  if (difficultyValue.value === 3) return '进阶'
  return '高强度'
})

const estimatedCalories = computed(() => Math.max(120, Math.round(duration.value * (3 + difficultyValue.value))))

const remainingCapacity = computed(() => {
  if (!course.value) return 0
  return Math.max(0, Number(course.value.capacity || 0) - Number(course.value.bookedCount || 0))
})

const scheduleMeta = computed(() => {
  if (!course.value) return storeName.value
  const parts = [
    formatDate(course.value.startTime, 'MM月DD日'),
    formatRange(course.value.startTime, course.value.endTime),
    course.value.location || '门店待更新',
  ].filter(Boolean)
  return parts.join(' · ')
})

const priceText = computed(() => {
  const price = Number(course.value?.price || 0)
  if (!Number.isFinite(price)) return '0'
  return Number.isInteger(price) ? String(price) : price.toFixed(2)
})

const activeGroupId = computed(() => Number(groupSession.value?.id || groupId.value || 0))
const groupCourseId = computed(() => Number(course.value?.courseId || course.value?.id || courseId.value || 0))

const groupPriceText = computed(() => {
  const price = Number(groupSession.value?.groupPrice || groupRule.value?.groupPrice || 0)
  return Number.isInteger(price) ? String(price) : price.toFixed(2)
})

const requiredParticipantsText = computed(() => {
  const required = Number(groupSession.value?.requiredParticipants || groupRule.value?.requiredParticipants || 0)
  if (!required) return '拼团人数待设置'
  if (groupSession.value) {
    return `${groupSession.value.paidCount}/${required} 人，差 ${Math.max(0, groupSession.value.remainingCount || 0)} 人成团`
  }
  return `${required} 人成团`
})

const groupStatusTitle = computed(() => {
  if (!groupSession.value) return '邀请好友一起拼'
  const map: Record<string, string> = {
    PENDING: groupSession.value.currentUserJoined ? '已参团，邀请好友成团' : '好友邀请你参与拼团',
    SUCCESS: '拼团成功，课程权益已生成',
    FAILED: '拼团未成功，已模拟退款',
    CANCELLED: '拼团已取消，已模拟退款',
  }
  return map[groupSession.value.status] || '拼团课程'
})

const groupExpireText = computed(() => {
  if (!groupSession.value?.expiresAt) {
    const minutes = Number(groupRule.value?.validMinutes || 0)
    return minutes ? `发起后 ${formatValidMinutes(minutes)} 内有效` : '有效期待设置'
  }
  if (groupSession.value.status === 'SUCCESS') return '已成团'
  if (groupSession.value.status === 'FAILED') return '已超时'
  if (groupSession.value.status === 'CANCELLED') return '已取消'
  return `${formatDate(groupSession.value.expiresAt, 'MM月DD日')} ${formatRange(groupSession.value.expiresAt)} 截止`
})

const groupSoldOut = computed(() => Boolean(!groupSession.value && groupRule.value?.soldOut))

const groupInventoryText = computed(() => {
  if (!groupRule.value?.maxGroups) return ''
  if (groupRule.value.soldOut) return '已售罄'
  const remaining = Number(groupRule.value.remainingGroups ?? 0)
  return `剩余 ${Math.max(0, remaining)} 团`
})

const groupActionDisabled = computed(() => {
  if (groupLoading.value) return true
  if (!groupRule.value && !groupSession.value) return true
  if (groupSoldOut.value) return true
  if (groupSession.value && groupSession.value.status !== 'PENDING') return false
  return false
})

const groupActionText = computed(() => {
  if (groupLoading.value) return '处理中...'
  if (groupSoldOut.value) return '拼团已售罄'
  if (!groupSession.value) return '发起拼团'
  if (groupSession.value.status === 'PENDING') {
    return groupSession.value.currentUserJoined ? '邀请好友拼团' : '参与拼团'
  }
  return '重新开团'
})

const fallbackDescription = computed(
  () =>
    `这节${course.value?.name || '课程'}适合希望提升力量、柔韧性和动作控制的学员。课程介绍内容支持在后台编辑，门店可根据自身教练风格和课程安排自定义展示。`,
)

const descriptionContent = computed(() => {
  const raw = String(course.value?.description || '').trim()
  return raw || fallbackDescription.value
})

const descriptionIsRichText = computed(() => /<\/?[a-z][\s\S]*>/i.test(descriptionContent.value))
const descriptionNodes = computed(() => descriptionContent.value)
const descriptionParagraphs = computed(() =>
  descriptionContent.value
    .split(/\n+/)
    .map((item) => item.trim())
    .filter(Boolean),
)

const coachTags = computed(() => {
  const parsed = parseSpecialties(course.value?.coachSpecialty)
  if (parsed.length > 0) return parsed.slice(0, 2)
  return [course.value?.type === 'PRIVATE' ? '私教' : '团课', intensityText.value]
})

const coachDescription = computed(() => {
  const intro = String(course.value?.coachIntroduction || '').trim()
  if (intro) return intro
  return `点击查看${coachLabel.value}详情，了解擅长方向、课程安排与服务内容。`
})

const preparations = computed(() => {
  const name = String(course.value?.name || '')
  if (/瑜伽|普拉提/i.test(name)) {
    return ['舒适的瑜伽垫', '可循环使用的水瓶', '擦汗小毛巾', '放松的心态与专注']
  }
  return ['舒适的运动服', '可循环使用的水瓶', '擦汗小毛巾', '建议提前 10 分钟到店']
})

const parseSpecialties = (value: string | string[] | undefined) => {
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

const formatRange = (start?: string, end?: string) => {
  if (!start) return ''
  const startDate = new Date(start)
  const endDate = end ? new Date(end) : null
  if (Number.isNaN(startDate.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  const startText = `${pad(startDate.getHours())}:${pad(startDate.getMinutes())}`
  if (!endDate || Number.isNaN(endDate.getTime())) return startText
  return `${startText} - ${pad(endDate.getHours())}:${pad(endDate.getMinutes())}`
}

const formatValidMinutes = (minutes: number) => {
  if (minutes % 1440 === 0) return `${minutes / 1440} 天`
  if (minutes % 60 === 0) return `${minutes / 60} 小时`
  return `${minutes} 分钟`
}

const loadCourseDetail = async () => {
  loading.value = true
  try {
    course.value = await getCourseDetail(courseId.value)
  } catch (error) {
    console.error('loadCourseDetail failed', error)
    uni.showToast({ title: '课程加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

const loadGroupRule = async () => {
  if (!courseGroupFeatureEnabled.value) {
    groupRule.value = null
    return
  }
  if (!groupCourseId.value) {
    groupRule.value = null
    return
  }
  try {
    groupRule.value = await getCourseGroupRule(groupCourseId.value)
  } catch (error) {
    console.error('loadGroupRule failed', error)
    groupRule.value = null
  }
}

const loadGroupSession = async () => {
  if (!courseGroupFeatureEnabled.value) {
    groupSession.value = null
    return
  }
  if (!groupId.value) {
    groupSession.value = null
    return
  }
  try {
    groupSession.value = await getCourseGroupSession(groupId.value, groupCourseId.value)
  } catch (error) {
    console.error('loadGroupSession failed', error)
    groupSession.value = null
  }
}

const loadGroupData = async () => {
  groupLoading.value = true
  try {
    await Promise.all([loadGroupRule(), loadGroupSession()])
  } finally {
    groupLoading.value = false
  }
}

const goBack = () => {
  safeNavigateBack('/pages/user/course-list/index')
}

const handleCoachTap = () => {
  const coachId = Number(course.value?.coachId || 0)
  if (!coachId) {
    uni.showToast({ title: '暂无教练详情', icon: 'none' })
    return
  }
  uni.navigateTo({ url: `/pages/user/coach-detail/index?id=${coachId}` })
}

const handleBook = () => {
  if (!userStore.checkAuth()) return
  if (remainingCapacity.value <= 0) {
    uni.showToast({ title: '当前课程已满', icon: 'none' })
    return
  }
  uni.navigateTo({ url: `/pages/user/booking/index?courseId=${courseId.value}` })
}

const handleGroupAction = async () => {
  if (groupLoading.value) return
  if (!courseGroupFeatureEnabled.value) {
    uni.showToast({ title: '当前店铺未开启课程拼团', icon: 'none' })
    return
  }
  if (!userStore.checkAuth()) return
  if (!groupCourseId.value) {
    uni.showToast({ title: '课程信息未加载完成', icon: 'none' })
    return
  }
  if (groupSoldOut.value) {
    uni.showToast({ title: '该课程拼团名额已满', icon: 'none' })
    return
  }

  if (groupSession.value?.status === 'PENDING' && groupSession.value.currentUserJoined) {
    uni.showToast({ title: '点击右上角分享给好友', icon: 'none' })
    return
  }

  groupLoading.value = true
  try {
    if (!groupSession.value || groupSession.value.status !== 'PENDING') {
      const session = await createCourseGroupSession(groupCourseId.value)
      groupSession.value = session
      groupId.value = session.id
      uni.showToast({ title: '已发起拼团', icon: 'success' })
      return
    }

    groupSession.value = await joinCourseGroupSession(groupSession.value.id)
    uni.showToast({ title: groupSession.value.status === 'SUCCESS' ? '拼团成功' : '已参与拼团', icon: 'success' })
  } catch (error) {
    console.error('handleGroupAction failed', error)
  } finally {
    groupLoading.value = false
  }
}

onLoad((options: any) => {
  applySharedTenant(options)
  enableShareMenu()
  const sys = uni.getSystemInfoSync()
  statusBarHeight.value = sys.statusBarHeight || 0

  courseId.value = Number(options?.id || 0)
  groupId.value = Number(options?.groupId || 0)
  if (!courseId.value) {
    uni.showToast({ title: '课程参数错误', icon: 'none' })
    return
  }

  loadCourseDetail().then(() => loadGroupData())
})

onShareAppMessage(() => ({
  title: groupSession.value?.status === 'PENDING'
    ? `${course.value?.name || storeName.value} 拼团中`
    : course.value?.name || `${storeName.value} · 课程预约`,
  path: buildSharePath('/pages/user/course-detail/index', buildTenantShareQuery({
    id: courseId.value,
    ...(activeGroupId.value ? { groupId: activeGroupId.value } : {}),
  })),
  imageUrl: getShareImage(course.value?.coverImage, heroImage.value),
}))

onShareTimeline(() => ({
  title: groupSession.value?.status === 'PENDING'
    ? `${course.value?.name || storeName.value} 拼团中`
    : course.value?.name || `${storeName.value} · 课程预约`,
  query: buildTimelineQuery({
    id: courseId.value,
    ...(activeGroupId.value ? { groupId: activeGroupId.value } : {}),
  }),
  imageUrl: getShareImage(course.value?.coverImage, heroImage.value),
}))
</script>

<style lang="scss" scoped>
.course-detail-page {
  min-height: 100vh;
  background: var(--page-bg);
}

.course-detail-page__scroll {
  height: 100vh;
}

.course-detail-page__hero {
  position: relative;
  width: 100%;
  height: 560rpx;
  overflow: hidden;
}

.course-detail-page__hero-image {
  width: 100%;
  height: 100%;
}

.course-detail-page__hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(19, 19, 19, 0.12) 0%, rgba(19, 19, 19, 0.48) 52%, rgba(19, 19, 19, 0.96) 86%, var(--page-bg) 100%);
}

.course-detail-page__hero-actions {
  position: absolute;
  left: 24rpx;
  right: 24rpx;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.course-detail-page__icon-btn {
  width: 68rpx;
  height: 68rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(17, 17, 17, 0.28);
  backdrop-filter: blur(16rpx);
}

.course-detail-page__body {
  position: relative;
  z-index: 2;
  margin-top: -64rpx;
  padding: 0 24rpx;
}

.course-detail-page__info-card,
.course-detail-page__group-card,
.course-detail-page__coach-card,
.course-detail-page__section {
  background: var(--page-surface);
  border: 1rpx solid var(--page-outline);
  box-shadow: var(--page-shadow);
}

.course-detail-page__info-card {
  padding: 28rpx;
  border-radius: 28rpx;
}

.course-detail-page__group-card {
  margin-top: 20rpx;
  padding: 28rpx;
  border-radius: 28rpx;
}

.course-detail-page__group-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24rpx;
}

.course-detail-page__group-kicker {
  display: block;
  font-size: 22rpx;
  color: var(--page-text-muted);
  margin-bottom: 8rpx;
}

.course-detail-page__group-title {
  display: block;
  font-size: 32rpx;
  font-weight: 800;
  color: var(--page-text);
}

.course-detail-page__group-price {
  display: flex;
  align-items: baseline;
  flex-shrink: 0;
  color: var(--page-primary);
}

.course-detail-page__group-symbol {
  font-size: 24rpx;
  font-weight: 800;
}

.course-detail-page__group-value {
  font-size: 44rpx;
  font-weight: 900;
}

.course-detail-page__group-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 18rpx;
}

.course-detail-page__group-meta text {
  padding: 8rpx 14rpx;
  border-radius: 999rpx;
  background: var(--page-soft);
  font-size: 22rpx;
  color: var(--page-text-secondary);
}

.course-detail-page__group-members {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 22rpx;
}

.course-detail-page__group-member {
  display: flex;
  align-items: center;
  gap: 8rpx;
  max-width: 300rpx;
  padding: 8rpx 12rpx 8rpx 8rpx;
  border-radius: 999rpx;
  background: var(--page-surface-low);
}

.course-detail-page__group-avatar {
  width: 44rpx;
  height: 44rpx;
  border-radius: 50%;
  background: var(--page-soft);
}

.course-detail-page__group-name {
  max-width: 120rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 22rpx;
  color: var(--page-text);
}

.course-detail-page__group-role {
  padding: 2rpx 8rpx;
  border-radius: 999rpx;
  background: rgba(42, 129, 86, 0.12);
  color: #2a8156;
  font-size: 18rpx;
}

.course-detail-page__group-role--muted {
  background: rgba(126, 126, 126, 0.12);
  color: var(--page-text-muted);
}

.course-detail-page__group-btn {
  height: 76rpx;
  border-radius: 999rpx;
  margin-top: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 26rpx;
  font-weight: 800;
}

.course-detail-page__group-btn--disabled {
  background: #b8b8b8;
}

.course-detail-page__brand {
  display: block;
  font-size: 18rpx;
  font-weight: 800;
  letter-spacing: 3rpx;
  text-transform: uppercase;
  color: var(--page-primary);
}

.course-detail-page__title {
  display: block;
  margin-top: 14rpx;
  font-size: 48rpx;
  line-height: 1.12;
  font-weight: 900;
  color: var(--page-text);
}

.course-detail-page__meta {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--page-text-muted);
}

.course-detail-page__metrics {
  margin-top: 26rpx;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
}

.course-detail-page__metric {
  min-width: 0;
  padding: 18rpx 14rpx;
  border-radius: 22rpx;
  background: var(--page-surface-high);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.course-detail-page__metric-label {
  display: block;
  margin-top: 10rpx;
  font-size: 18rpx;
  color: var(--page-text-muted);
}

.course-detail-page__metric-value {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  font-weight: 800;
  color: var(--page-text);
}

.course-detail-page__coach-card {
  margin-top: 20rpx;
  padding: 22rpx;
  border-radius: 24rpx;
}

.course-detail-page__coach-main {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  min-width: 0;
}

.course-detail-page__coach-avatar {
  width: 96rpx;
  height: 96rpx;
  border-radius: 22rpx;
  flex-shrink: 0;
  background: var(--page-surface-high);
}

.course-detail-page__coach-body {
  min-width: 0;
  flex: 1;
  overflow: hidden;
}

.course-detail-page__coach-name {
  display: block;
  font-size: 28rpx;
  line-height: 1.35;
  font-weight: 800;
  color: var(--page-text);
}

.course-detail-page__coach-tags {
  margin-top: 10rpx;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx;
}

.course-detail-page__coach-tag {
  padding: 6rpx 12rpx;
  border-radius: 999rpx;
  background: var(--page-soft);
  font-size: 18rpx;
  color: var(--page-primary);
}

.course-detail-page__coach-desc {
  display: block;
  margin-top: 16rpx;
  padding: 18rpx;
  border-radius: 18rpx;
  background: var(--page-surface-high);
  font-size: 23rpx;
  line-height: 1.65;
  color: var(--page-text-muted);
}

.course-detail-page__coach-arrow {
  flex-shrink: 0;
}

.course-detail-page__section {
  margin-top: 20rpx;
  padding: 28rpx;
  border-radius: 24rpx;
}

.course-detail-page__section-title {
  display: block;
  padding-left: 16rpx;
  border-left: 6rpx solid var(--page-primary);
  font-size: 30rpx;
  font-weight: 900;
  color: var(--page-text);
}

.course-detail-page__paragraphs {
  margin-top: 20rpx;
}

.course-detail-page__paragraph {
  display: block;
  font-size: 26rpx;
  line-height: 1.9;
  color: var(--page-text-secondary);
}

.course-detail-page__paragraph + .course-detail-page__paragraph {
  margin-top: 12rpx;
}

.course-detail-page__rich-text {
  margin-top: 20rpx;
  font-size: 26rpx;
  line-height: 1.9;
  color: var(--page-text-secondary);
}

.course-detail-page__prep-list {
  margin-top: 20rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.course-detail-page__prep-item {
  padding: 22rpx 20rpx;
  border-radius: 18rpx;
  background: var(--page-surface-high);
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.course-detail-page__prep-text {
  font-size: 24rpx;
  color: var(--page-text-secondary);
}

.course-detail-page__bottom-space {
  height: calc(180rpx + env(safe-area-inset-bottom));
}

.course-detail-page__footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: 20rpx 24rpx calc(20rpx + env(safe-area-inset-bottom));
  background: var(--page-nav-bg);
  backdrop-filter: blur(18rpx);
  border-top: 1rpx solid var(--page-nav-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}

.course-detail-page__price-wrap {
  min-width: 0;
}

.course-detail-page__price-label {
  display: block;
  font-size: 18rpx;
  color: var(--page-text-muted);
}

.course-detail-page__price-row {
  margin-top: 8rpx;
  display: flex;
  align-items: baseline;
  gap: 6rpx;
}

.course-detail-page__price-symbol {
  font-size: 24rpx;
  font-weight: 800;
  color: var(--page-primary);
}

.course-detail-page__price-value {
  font-size: 42rpx;
  line-height: 1;
  font-weight: 900;
  color: var(--page-text);
}

.course-detail-page__book-btn {
  min-width: 260rpx;
  padding: 24rpx 32rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 12rpx 28rpx rgba(255, 68, 68, 0.18);
}

.course-detail-page__book-btn--disabled {
  background: rgba(255, 255, 255, 0.08);
  box-shadow: none;
}

.course-detail-page__book-text {
  font-size: 28rpx;
  font-weight: 800;
  color: #ffffff;
}
</style>
