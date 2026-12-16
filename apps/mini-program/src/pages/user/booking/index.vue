<template>
  <view class="booking-page" :style="pageStyle">
    <view class="booking-page__header">
      <view class="booking-page__capsule-row" :style="{ paddingTop: `${statusBarHeight}px` }">
        <view class="booking-page__capsule">
          <view class="booking-page__capsule-dot"></view>
          <view class="booking-page__capsule-divider"></view>
          <view class="booking-page__capsule-dot booking-page__capsule-dot--small"></view>
        </view>
      </view>

      <view class="booking-page__nav">
        <view class="booking-page__nav-back" @tap="goBack">
          <AppIcon name="back" :size="18" :color="theme.primaryColor" />
        </view>
        <text class="booking-page__nav-title">预约确认</text>
        <view class="booking-page__nav-spacer"></view>
      </view>
    </view>

    <LoadingSpinner v-if="loading" text="正在加载预约信息..." />

    <scroll-view v-else-if="course" scroll-y class="booking-page__scroll">
      <view class="booking-page__content">
        <view class="booking-page__course-card">
          <view class="booking-page__course-head">
            <view class="booking-page__course-copy">
              <text class="booking-page__course-chip">{{ courseChipText }}</text>
              <text class="booking-page__course-name">{{ course.name }}</text>
            </view>

            <view class="booking-page__course-image-wrap">
              <RemoteImage
                :src="courseImage"
                mode="aspectFill"
                class="booking-page__course-image"
                fallback="/static/course-default.png"
              />
            </view>
          </view>

          <view class="booking-page__course-grid">
            <view class="booking-page__course-item">
              <view class="booking-page__course-icon">
                <AppIcon name="calendar" :size="18" :color="theme.primaryColor" />
              </view>
              <view class="booking-page__course-text">
                <text class="booking-page__course-label">日期时间</text>
                <text class="booking-page__course-value">{{ scheduleText }}</text>
              </view>
            </view>

            <view class="booking-page__course-item">
              <view class="booking-page__course-icon">
                <AppIcon name="user" :size="18" :color="theme.primaryColor" />
              </view>
              <view class="booking-page__course-text">
                <text class="booking-page__course-label">执教教练</text>
                <text class="booking-page__course-value">{{ coachName }}</text>
              </view>
            </view>
          </view>

          <view class="booking-page__location">
            <AppIcon name="location" :size="18" :color="theme.primaryColor" />
            <view class="booking-page__location-text">
              <text class="booking-page__course-label">训练地点</text>
              <text class="booking-page__location-value">{{ locationText }}</text>
            </view>
          </view>
        </view>

        <view class="booking-page__section">
          <text class="booking-page__section-title">支付方式</text>

          <view v-if="availableEntitlements.length" class="booking-page__card-list booking-page__entitlement-list">
            <view
              v-for="entitlement in availableEntitlements"
              :key="entitlement.id"
              class="booking-page__payment-card"
              :class="{ 'booking-page__payment-card--active': selectedPaymentMode === 'entitlement' && selectedEntitlementId === entitlement.id }"
              @tap="selectEntitlement(entitlement.id)"
            >
              <view class="booking-page__payment-icon">
                <AppIcon name="gem" :size="20" :color="selectedPaymentMode === 'entitlement' && selectedEntitlementId === entitlement.id ? '#ffffff' : theme.primaryColor" />
              </view>

              <view class="booking-page__payment-body">
                <view class="booking-page__payment-head">
                  <text class="booking-page__payment-title">{{ entitlementCourseName(entitlement) }}</text>
                  <text class="booking-page__payment-tag">拼团权益</text>
                </view>
                <text class="booking-page__payment-desc">{{ entitlementDescription(entitlement) }}</text>
              </view>

              <view class="booking-page__radio">
                <view
                  v-if="selectedPaymentMode === 'entitlement' && selectedEntitlementId === entitlement.id"
                  class="booking-page__radio-dot"
                ></view>
              </view>
            </view>
          </view>

          <view v-if="availableCards.length" class="booking-page__card-list">
            <view
              v-for="card in availableCards"
              :key="card.id"
              class="booking-page__payment-card"
              :class="{ 'booking-page__payment-card--active': selectedPaymentMode === 'card' && selectedCardId === card.id }"
              @tap="selectCard(card.id)"
            >
              <view class="booking-page__payment-icon">
                <AppIcon name="card" :size="20" :color="selectedPaymentMode === 'card' && selectedCardId === card.id ? '#ffffff' : theme.primaryColor" />
              </view>

              <view class="booking-page__payment-body">
                <view class="booking-page__payment-head">
                  <text class="booking-page__payment-title">{{ card.displayName }}</text>
                  <text class="booking-page__payment-tag">{{ card.cardTypeText }}</text>
                </view>
                <text class="booking-page__payment-desc">{{ card.description }}</text>
              </view>

              <view class="booking-page__radio">
                <view
                  v-if="selectedPaymentMode === 'card' && selectedCardId === card.id"
                  class="booking-page__radio-dot"
                ></view>
              </view>
            </view>
          </view>

          <view v-else-if="!availableEntitlements.length" class="booking-page__helper" @tap="goPurchaseCard">
            <text class="booking-page__helper-title">暂无可用会员卡</text>
            <text class="booking-page__helper-desc">你可以先去购买会员卡，再返回完成预约。</text>
          </view>

          <view
            class="booking-page__payment-card booking-page__payment-card--single"
            :class="{ 'booking-page__payment-card--active': selectedPaymentMode === 'single' }"
            @tap="selectSinglePay"
          >
            <view class="booking-page__payment-icon booking-page__payment-icon--single">
              <AppIcon name="receipt" :size="20" :color="selectedPaymentMode === 'single' ? '#ffffff' : theme.primaryColor" />
            </view>

            <view class="booking-page__payment-body">
              <view class="booking-page__payment-head">
                <text class="booking-page__payment-title">单次预约</text>
                <text class="booking-page__payment-tag booking-page__payment-tag--muted">即将开通</text>
              </view>
              <text class="booking-page__payment-desc">需支付 ¥{{ singlePriceText }}</text>
            </view>

            <view class="booking-page__radio">
              <view v-if="selectedPaymentMode === 'single'" class="booking-page__radio-dot"></view>
            </view>
          </view>
        </view>

        <view class="booking-page__agreement" @tap="toggleAgreement">
          <view class="booking-page__checkbox" :class="{ 'booking-page__checkbox--checked': agreed }">
            <AppIcon v-if="agreed" name="check" :size="14" color="#ffffff" />
          </view>
          <text class="booking-page__agreement-text">
            我已阅读并同意
            <text class="booking-page__agreement-link" @tap.stop="showAgreementNotice">《预约协议及注意事项》</text>
            ，课程开始前 6 小时内取消将扣除相应课时。
          </text>
        </view>

        <view class="booking-page__bottom-space"></view>
      </view>
    </scroll-view>

    <view v-else class="booking-page__empty">
      <text class="booking-page__empty-title">课程信息加载失败</text>
      <text class="booking-page__empty-desc">请返回课程详情页后重试。</text>
      <view class="booking-page__empty-button" @tap="goBack">返回上一页</view>
    </view>

    <view v-if="course" class="booking-page__footer">
      <view
        class="booking-page__submit"
        :class="{ 'booking-page__submit--disabled': submitting }"
        :style="submitButtonStyle"
        @tap="confirmBooking"
      >
        <text class="booking-page__submit-text">{{ submitting ? '提交中...' : '确认预约' }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { storeToRefs } from 'pinia'
import AppIcon from '@/components/AppIcon.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import RemoteImage from '@/components/remote-image.vue'
import { API } from '@/services/api'
import { bookCourse, getCourseDetail, getMyCourseEntitlements } from '@/services/course-service'
import { useThemeStore } from '@/store/theme'
import { useUserStore } from '@/store/user'
import type { Course, CourseEntitlement } from '@/types'
import { formatDate } from '@/utils/formatters'
import { safeNavigateBack } from '@/utils/navigation'
import { get } from '@/utils/request'
import { resolveThemeConfig } from '@/utils/theme-config'

interface BookingCardOption {
  id: number
  cardType: 'TIMES' | 'PERIOD'
  cardTypeText: string
  displayName: string
  description: string
  status: string
  remainingTimes: number
  totalTimes: number
  endDate: string
}

const themeStore = useThemeStore()
const userStore = useUserStore()
const { themeConfig } = storeToRefs(themeStore)

const courseId = ref(0)
const course = ref<Course | null>(null)
const cards = ref<BookingCardOption[]>([])
const entitlements = ref<CourseEntitlement[]>([])
const selectedPaymentMode = ref<'entitlement' | 'card' | 'single'>('single')
const selectedCardId = ref<number | null>(null)
const selectedEntitlementId = ref<number | null>(null)
const loading = ref(false)
const submitting = ref(false)
const agreed = ref(true)
const statusBarHeight = ref(0)

const theme = computed(() => resolveThemeConfig(themeConfig.value as any))

const pageStyle = computed(() => ({
  background: theme.value.bgColor,
  '--page-bg': theme.value.bgColor,
  '--page-surface': theme.value.surfaceColor,
  '--page-surface-low': theme.value.surfaceLowColor,
  '--page-surface-high': theme.value.surfaceHighColor,
  '--page-text': theme.value.textColor,
  '--page-text-muted': theme.value.textMutedColor,
  '--page-text-secondary': theme.value.textSecondaryColor,
  '--page-outline': theme.value.outlineColor,
  '--page-primary': theme.value.primaryColor,
  '--page-secondary': theme.value.secondaryColor,
  '--page-shadow': theme.value.cardShadow,
  '--page-nav-bg': theme.value.navBgColor,
  '--page-nav-border': theme.value.navBorderColor,
}))

const courseImage = computed(
  () =>
    course.value?.coverImage ||
    '/static/course-default.png',
)

const courseChipText = computed(() =>
  course.value?.type === 'PRIVATE' ? 'PRIVATE SESSION' : 'GROUP CLASS',
)

const coachName = computed(
  () =>
    course.value?.coachName ||
    `${themeConfig.value.storeNameDisplay || themeConfig.value.storeName || 'TOPLEAD'}${themeConfig.value.coachLabel || '教练'}`,
)

const scheduleText = computed(() => {
  if (!course.value?.startTime) return '时间待定'
  return `${formatMonthDay(course.value.startTime)} ${formatTimeRange(course.value.startTime, course.value.endTime)}`
})

const locationText = computed(
  () => course.value?.location || `${themeConfig.value.storeNameDisplay || themeConfig.value.storeName || '门店'} 地址待补充`,
)

const singlePriceText = computed(() => formatPrice(course.value?.price))

const availableCards = computed(() => cards.value.filter(isCardAvailable))

const realCourseId = computed(() => Number(course.value?.courseId || course.value?.id || 0))

const availableEntitlements = computed(() =>
  entitlements.value.filter(
    (item) =>
      item.status === 'ACTIVE' &&
      Number(item.remainingUses || 0) > 0 &&
      (!realCourseId.value || Number(item.courseId) === realCourseId.value),
  ),
)

const selectedCard = computed(
  () => availableCards.value.find((item) => item.id === selectedCardId.value) || null,
)

const selectedEntitlement = computed(
  () => availableEntitlements.value.find((item) => item.id === selectedEntitlementId.value) || null,
)

const submitButtonStyle = computed(() =>
  submitting.value
    ? { background: 'linear-gradient(135deg, #3a2626 0%, #2a2020 100%)' }
    : { background: `linear-gradient(135deg, ${theme.value.primaryColor} 0%, ${theme.value.secondaryColor} 100%)` },
)

function formatMonthDay(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

function formatTimeRange(start?: string, end?: string) {
  if (!start) return ''
  const startDate = new Date(start)
  if (Number.isNaN(startDate.getTime())) return ''
  const pad = (num: number) => String(num).padStart(2, '0')
  const startText = `${pad(startDate.getHours())}:${pad(startDate.getMinutes())}`

  if (!end) return startText
  const endDate = new Date(end)
  if (Number.isNaN(endDate.getTime())) return startText
  return `${startText} - ${pad(endDate.getHours())}:${pad(endDate.getMinutes())}`
}

function formatPrice(price?: number) {
  const value = Number(price || 0)
  if (!Number.isFinite(value)) return '0.00'
  return value.toFixed(2)
}

function normalizeCard(item: any): BookingCardOption | null {
  if (!item || typeof item !== 'object') return null

  const template = item.template || {}
  const rawType = String(item.cardType || item.type || template.type || 'PERIOD').toUpperCase()
  const cardType: 'TIMES' | 'PERIOD' = rawType === 'TIMES' ? 'TIMES' : 'PERIOD'
  const statusRaw = String(item.status || '').toUpperCase()
  const status =
    statusRaw === 'ACTIVE' || statusRaw === '1'
      ? 'ACTIVE'
      : statusRaw === 'EXPIRED' || statusRaw === '2'
        ? 'EXPIRED'
        : statusRaw === 'USED_UP' || statusRaw === '3'
          ? 'USED_UP'
          : 'ACTIVE'

  const remainingTimes = Number(item.remainingTimes ?? item.timesRemaining ?? item.remainTimes ?? 0)
  const totalTimes = Number(item.totalTimes ?? item.timesTotal ?? template.timesTotal ?? template.times ?? 0)
  const endDate = String(item.expiredAt || item.endDate || item.validUntil || '')
  const displayName = String(template.name || item.name || (cardType === 'TIMES' ? '次卡权益' : '会员卡权益'))

  return {
    id: Number(item.id || 0),
    cardType,
    cardTypeText: cardType === 'TIMES' ? '次卡' : '会员卡',
    displayName,
    description:
      cardType === 'TIMES'
        ? `剩余 ${remainingTimes} 次${totalTimes > 0 ? ` · 共 ${totalTimes} 次` : ''}`
        : `有效期至 ${endDate ? formatDate(endDate, 'YYYY.MM.DD') : '待补充'}`,
    status,
    remainingTimes,
    totalTimes,
    endDate,
  }
}

function isCardAvailable(card: BookingCardOption) {
  if (card.status !== 'ACTIVE') return false
  if (card.cardType === 'TIMES') return card.remainingTimes > 0
  if (!card.endDate) return true
  const endTime = new Date(card.endDate).getTime()
  return Number.isNaN(endTime) ? true : endTime >= Date.now()
}

function entitlementCourseName(entitlement: CourseEntitlement) {
  return entitlement.course?.name || entitlement.groupSession?.courseName || course.value?.name || '拼团课程权益'
}

function entitlementDescription(entitlement: CourseEntitlement) {
  return `可抵扣 ${Number(entitlement.remainingUses || 0)} 次预约`
}

const loadCourseDetail = async () => {
  course.value = await getCourseDetail(courseId.value)
}

const loadCards = async () => {
  try {
    const payload = await get<any[]>(API.CARD.LIST, undefined, {
      showLoading: false,
      showError: false,
    })

    const normalized = Array.isArray(payload)
      ? payload.map(normalizeCard).filter((item): item is BookingCardOption => !!item)
      : []

    cards.value = normalized

    const firstAvailable = normalized.find(isCardAvailable) || null
    if (firstAvailable) {
      selectedPaymentMode.value = 'card'
      selectedCardId.value = firstAvailable.id
    } else {
      selectedPaymentMode.value = 'single'
      selectedCardId.value = null
    }
  } catch (error) {
    console.error('loadCards failed', error)
    cards.value = []
    selectedPaymentMode.value = 'single'
    selectedCardId.value = null
  }
}

const loadEntitlements = async () => {
  if (!realCourseId.value) {
    entitlements.value = []
    selectedEntitlementId.value = null
    return
  }

  try {
    entitlements.value = await getMyCourseEntitlements(realCourseId.value)
    const firstAvailable = availableEntitlements.value[0] || null
    if (firstAvailable) {
      selectedPaymentMode.value = 'entitlement'
      selectedEntitlementId.value = firstAvailable.id
      selectedCardId.value = null
    }
  } catch (error) {
    console.error('loadEntitlements failed', error)
    entitlements.value = []
    selectedEntitlementId.value = null
  }
}

const selectEntitlement = (entitlementId: number) => {
  selectedPaymentMode.value = 'entitlement'
  selectedEntitlementId.value = entitlementId
  selectedCardId.value = null
}

const selectCard = (cardId: number) => {
  selectedPaymentMode.value = 'card'
  selectedCardId.value = cardId
  selectedEntitlementId.value = null
}

const selectSinglePay = () => {
  selectedPaymentMode.value = 'single'
  selectedCardId.value = null
  selectedEntitlementId.value = null
}

const toggleAgreement = () => {
  agreed.value = !agreed.value
}

const showAgreementNotice = () => {
  uni.showToast({ title: '协议内容可在后端装修页配置', icon: 'none' })
}

const goPurchaseCard = () => {
  uni.navigateTo({ url: '/pages/user/buy-card/index' })
}

const goBack = () => {
  safeNavigateBack(courseId.value ? `/pages/user/course-detail/index?id=${courseId.value}` : '/pages/user/course-list/index')
}

const confirmBooking = async () => {
  if (!userStore.checkAuth()) return
  if (!course.value) return
  if (!agreed.value) {
    uni.showToast({ title: '请先同意预约协议', icon: 'none' })
    return
  }

  if (selectedPaymentMode.value === 'single') {
    uni.showToast({ title: '单次支付暂未开通', icon: 'none' })
    return
  }

  if (selectedPaymentMode.value === 'entitlement') {
    if (!selectedEntitlement.value) {
      uni.showToast({ title: '请选择可用拼团权益', icon: 'none' })
      return
    }
  } else if (!selectedCard.value) {
    uni.showToast({ title: '请选择可用会员卡', icon: 'none' })
    return
  }

  submitting.value = true
  try {
    await bookCourse(
      courseId.value,
      selectedPaymentMode.value === 'entitlement'
        ? { courseEntitlementId: selectedEntitlement.value!.id }
        : { cardId: selectedCard.value!.id },
    )
    uni.showToast({ title: '预约成功', icon: 'success' })
    setTimeout(() => {
      uni.switchTab({ url: '/pages/user/my-bookings/index' })
    }, 350)
  } catch (error: any) {
    console.error('confirmBooking failed', error)
    uni.showToast({ title: error?.message || '预约失败', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

onLoad(async (options: any) => {
  const sys = uni.getSystemInfoSync()
  statusBarHeight.value = sys.statusBarHeight || 0
  courseId.value = Number(options?.courseId || options?.id || 0)

  if (!courseId.value) {
    uni.showToast({ title: '课程参数错误', icon: 'none' })
    goBack()
    return
  }

  loading.value = true
  try {
    await loadCourseDetail()
    await loadCards()
    await loadEntitlements()
  } catch (error) {
    console.error('load booking page failed', error)
    uni.showToast({ title: '预约信息加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
})
</script>

<style lang="scss" scoped>
.booking-page {
  height: 100vh;
  overflow: hidden;
  background: var(--page-bg);
  color: var(--page-text);
}

.booking-page__header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 30;
  background: var(--page-nav-bg, rgba(19, 19, 19, 0.88));
  backdrop-filter: blur(18rpx);
}

.booking-page__capsule-row {
  height: 44rpx;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-right: 24rpx;
}

.booking-page__capsule {
  width: 152rpx;
  height: 56rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.04);
  border: 1rpx solid var(--page-nav-border, rgba(255, 255, 255, 0.08));
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  padding: 0 18rpx;
}

.booking-page__capsule-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.48);
}

.booking-page__capsule-dot--small {
  width: 12rpx;
  height: 12rpx;
}

.booking-page__capsule-divider {
  width: 1rpx;
  height: 22rpx;
  background: rgba(255, 255, 255, 0.16);
}

.booking-page__nav {
  height: 92rpx;
  padding: 0 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.booking-page__nav-back,
.booking-page__nav-spacer {
  width: 64rpx;
  height: 64rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.booking-page__nav-back {
  background: rgba(255, 255, 255, 0.04);
  border: 1rpx solid var(--page-nav-border, rgba(255, 255, 255, 0.08));
}

.booking-page__nav-title {
  font-size: 34rpx;
  font-weight: 700;
  color: var(--page-text);
  letter-spacing: 1rpx;
}

.booking-page__scroll {
  height: 100vh;
}

.booking-page__content {
  padding: 184rpx 24rpx calc(230rpx + env(safe-area-inset-bottom));
}

.booking-page__course-card,
.booking-page__section,
.booking-page__agreement,
.booking-page__empty {
  border: 1rpx solid var(--page-outline);
  background: var(--page-surface);
  box-shadow: var(--page-shadow);
}

.booking-page__course-card {
  border-radius: 26rpx;
  padding: 26rpx;
}

.booking-page__course-head {
  display: flex;
  flex-direction: column;
  gap: 22rpx;
}

.booking-page__course-copy {
  min-width: 0;
  flex: 1;
}

.booking-page__course-chip {
  display: inline-flex;
  padding: 8rpx 14rpx;
  border-radius: 999rpx;
  background: rgba(255, 68, 68, 0.12);
  color: var(--page-primary);
  font-size: 18rpx;
  font-weight: 800;
  letter-spacing: 1.2rpx;
}

.booking-page__course-name {
  display: block;
  margin-top: 14rpx;
  font-size: 44rpx;
  line-height: 1.15;
  font-weight: 900;
  color: var(--page-text);
}

.booking-page__course-image-wrap {
  width: 100%;
  height: 270rpx;
  border-radius: 22rpx;
  overflow: hidden;
  flex-shrink: 0;
}

.booking-page__course-image {
  width: 100%;
  height: 100%;
}

.booking-page__course-grid {
  margin-top: 22rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.booking-page__course-item {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.booking-page__course-icon {
  width: 80rpx;
  height: 80rpx;
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.03);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.booking-page__course-text,
.booking-page__location-text {
  min-width: 0;
}

.booking-page__course-label {
  display: block;
  font-size: 18rpx;
  font-weight: 800;
  letter-spacing: 1.2rpx;
  color: var(--page-text-muted);
}

.booking-page__course-value,
.booking-page__location-value {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.55;
  font-weight: 700;
  color: var(--page-text);
}

.booking-page__location {
  margin-top: 18rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid rgba(255, 255, 255, 0.08);
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
}

.booking-page__section {
  margin-top: 22rpx;
  padding: 24rpx;
  border-radius: 24rpx;
}

.booking-page__section-title {
  display: block;
  margin-bottom: 16rpx;
  font-size: 30rpx;
  font-weight: 900;
  color: var(--page-text);
}

.booking-page__card-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.booking-page__entitlement-list {
  margin-bottom: 14rpx;
}

.booking-page__payment-card {
  padding: 20rpx;
  border-radius: 22rpx;
  border: 1rpx solid rgba(255, 255, 255, 0.06);
  background: var(--page-surface-low);
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.booking-page__payment-card--active {
  background: linear-gradient(135deg, rgba(255, 68, 68, 0.96), rgba(201, 48, 48, 0.96));
  border-color: rgba(255, 68, 68, 0.28);
}

.booking-page__payment-card--single {
  margin-top: 14rpx;
}

.booking-page__payment-icon {
  width: 76rpx;
  height: 76rpx;
  border-radius: 18rpx;
  background: rgba(255, 68, 68, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.booking-page__payment-icon--single {
  background: rgba(255, 255, 255, 0.03);
}

.booking-page__payment-body {
  min-width: 0;
  flex: 1;
}

.booking-page__payment-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.booking-page__payment-title {
  min-width: 0;
  font-size: 28rpx;
  font-weight: 800;
  color: var(--page-text);
}

.booking-page__payment-tag {
  padding: 6rpx 10rpx;
  border-radius: 999rpx;
  background: rgba(255, 68, 68, 0.12);
  font-size: 16rpx;
  font-weight: 800;
  color: var(--page-primary);
  flex-shrink: 0;
}

.booking-page__payment-tag--muted {
  background: rgba(255, 255, 255, 0.04);
  color: var(--page-text-muted);
}

.booking-page__payment-card--active .booking-page__payment-title,
.booking-page__payment-card--active .booking-page__payment-desc {
  color: #ffffff;
}

.booking-page__payment-card--active .booking-page__payment-tag {
  background: rgba(255, 255, 255, 0.16);
  color: #ffffff;
}

.booking-page__payment-desc {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: var(--page-text-muted);
}

.booking-page__radio {
  width: 34rpx;
  height: 34rpx;
  border-radius: 50%;
  border: 2rpx solid rgba(255, 68, 68, 0.42);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.booking-page__payment-card--active .booking-page__radio {
  border-color: rgba(255, 255, 255, 0.68);
}

.booking-page__radio-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: var(--page-primary);
}

.booking-page__payment-card--active .booking-page__radio-dot {
  background: #ffffff;
}

.booking-page__helper {
  padding: 20rpx;
  border-radius: 20rpx;
  background: rgba(255, 68, 68, 0.06);
  margin-bottom: 14rpx;
}

.booking-page__helper-title {
  display: block;
  font-size: 26rpx;
  font-weight: 800;
  color: var(--page-text);
}

.booking-page__helper-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--page-text-muted);
  line-height: 1.6;
}

.booking-page__agreement {
  margin: 22rpx 24rpx 0;
  padding: 18rpx 20rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
}

.booking-page__checkbox {
  width: 30rpx;
  height: 30rpx;
  border-radius: 8rpx;
  border: 1rpx solid rgba(255, 68, 68, 0.42);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 4rpx;
  background: transparent;
}

.booking-page__checkbox--checked {
  background: var(--page-primary);
  border-color: var(--page-primary);
}

.booking-page__agreement-text {
  font-size: 22rpx;
  line-height: 1.8;
  color: var(--page-text-muted);
}

.booking-page__agreement-link {
  color: var(--page-primary);
  font-weight: 800;
}

.booking-page__bottom-space {
  height: calc(170rpx + env(safe-area-inset-bottom));
}

.booking-page__footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 35;
  padding: 18rpx 24rpx calc(20rpx + env(safe-area-inset-bottom));
  background: linear-gradient(to top, rgba(13, 13, 13, 0.98), rgba(13, 13, 13, 0.72));
  backdrop-filter: blur(18rpx);
}

.booking-page__submit {
  height: 92rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 12rpx 28rpx rgba(255, 68, 68, 0.22);
}

.booking-page__submit--disabled {
  opacity: 0.72;
}

.booking-page__submit-text {
  font-size: 30rpx;
  font-weight: 800;
  color: #ffffff;
}

.booking-page__empty {
  margin: 210rpx 24rpx 0;
  padding: 40rpx 28rpx;
  border-radius: 26rpx;
  text-align: center;
}

.booking-page__empty-title {
  display: block;
  font-size: 32rpx;
  font-weight: 900;
}

.booking-page__empty-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--page-text-muted);
}

.booking-page__empty-button {
  display: inline-flex;
  margin-top: 22rpx;
  padding: 18rpx 28rpx;
  border-radius: 999rpx;
  background: var(--page-primary);
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 800;
}
</style>
