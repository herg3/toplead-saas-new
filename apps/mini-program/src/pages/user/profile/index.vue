<template>
  <view class="page" :style="pageStyle">
    <view class="page__inner">
      <view :style="{ height: `${statusBarHeight + 12}px` }"></view>

      <view class="page-title">
        <text class="page-title__eyebrow" :style="{ color: theme.primaryColor }">PROFILE CENTER</text>
        <text class="page-title__text">个人中心</text>
      </view>

      <view class="hero-card" :style="cardStyle">
        <view class="hero-card__overlay"></view>
        <view class="hero-card__content">
          <view class="hero-card__avatar-wrap">
            <image
              :src="avatarUrl"
              mode="aspectFill"
              class="hero-card__avatar"
            />
            <view class="hero-card__tag">
              <text>{{ memberBadge }}</text>
            </view>
          </view>

          <view class="hero-card__profile-main">
            <text class="hero-card__brand">{{ storeName }}</text>
            <text class="hero-card__name">{{ displayName }}</text>
            <text class="hero-card__meta">{{ profileMeta }}</text>

            <view class="hero-card__actions">
              <view class="hero-card__action" @tap="goProfileEdit">编辑资料</view>
              <view class="hero-card__action hero-card__action--ghost" @tap="goSettings">设置</view>
            </view>
          </view>
        </view>
      </view>

      <view class="stats-row">
        <view
          v-for="stat in quickStats"
          :key="stat.key"
          class="stat-card"
          :style="cardStyle"
          @tap="handleMenuTap(stat.key)"
        >
          <text class="stat-card__label">{{ stat.label }}</text>
          <view class="stat-card__value-row">
            <text class="stat-card__value">{{ stat.value }}</text>
            <text class="stat-card__unit">{{ stat.unit }}</text>
          </view>
          <text class="stat-card__hint">{{ stat.hint }}</text>
        </view>
      </view>

      <view class="menu-card" :style="cardStyle">
        <view class="menu-card__head">
          <text class="menu-card__title">业务功能</text>
          <text class="menu-card__tip">预约、卡包、商城、优惠券、积分一站式管理</text>
        </view>

        <view
          v-for="item in serviceMenus"
          :key="item.key"
          class="menu-item"
          @tap="handleMenuTap(item.key)"
        >
          <view class="menu-item__left">
            <view class="menu-item__icon" :style="iconStyle">
              <AppIcon :name="item.icon" :size="30" :color="theme.primaryColor" />
            </view>
            <view class="menu-item__copy">
              <text class="menu-item__name">{{ item.title }}</text>
              <text class="menu-item__desc">{{ item.desc }}</text>
            </view>
          </view>
          <view class="menu-item__right">
            <view v-if="item.badge" class="menu-item__badge" :class="`menu-item__badge--${item.badgeTone}`">
              {{ item.badge }}
            </view>
            <AppIcon name="arrow-right" :size="18" :color="theme.textMutedColor" />
          </view>
        </view>
      </view>

      <view class="menu-card" :style="cardStyle">
        <view class="menu-card__head">
          <text class="menu-card__title">账号支持</text>
          <text class="menu-card__tip">订单、反馈、设置与品牌信息</text>
        </view>

        <view
          v-for="item in supportMenus"
          :key="item.key"
          class="menu-item"
          @tap="handleMenuTap(item.key)"
        >
          <view class="menu-item__left">
            <view class="menu-item__icon" :style="iconStyle">
              <AppIcon :name="item.icon" :size="30" :color="theme.primaryColor" />
            </view>
            <view class="menu-item__copy">
              <text class="menu-item__name">{{ item.title }}</text>
              <text class="menu-item__desc">{{ item.desc }}</text>
            </view>
          </view>
          <AppIcon name="arrow-right" :size="18" :color="theme.textMutedColor" />
        </view>
      </view>

      <view class="logout-wrap">
        <text class="logout-wrap__text" @tap="handlePrimaryAction">
          {{ userStore.isLogin ? '退出登录' : '立即登录' }}
        </text>
      </view>
    </view>

    <CustomTabBar current="/pages/user/profile/index" />
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { storeToRefs } from 'pinia'
import AppIcon from '@/components/AppIcon.vue'
import CustomTabBar from '@/components/CustomTabBar/index.vue'
import { API, getApiOrigin } from '@/services/api'
import { getProfile } from '@/services/auth-service'
import { getMyPointRecords } from '@/services/coupon-service'
import { useThemeStore } from '@/store/theme'
import { useUserStore } from '@/store/user'
import { formatPhone } from '@/utils/formatters'
import { resolveThemeConfig } from '@/utils/theme-config'
import { syncCustomTabBar } from '@/utils/navigation'
import { usePageTheme } from '@/utils/page-theme'
import { resolveImageUrl } from '@/utils/image'
import { get } from '@/utils/request'

type MenuKey =
  | 'cards'
  | 'bookings'
  | 'coupons'
  | 'points'
  | 'mall'
  | 'mall-orders'
  | 'coach'
  | 'training'
  | 'purchase-history'
  | 'feedback'
  | 'settings'
  | 'about'

interface MenuItem {
  key: MenuKey
  title: string
  desc: string
  icon: string
  badge?: string
  badgeTone?: 'default' | 'alert' | 'positive'
}

const themeStore = useThemeStore()
const userStore = useUserStore()
const { themeConfig } = storeToRefs(themeStore)
const { pageStyle: themePageStyle } = usePageTheme()

const statusBarHeight = ref(0)
const bookingCount = ref(0)
const cardCount = ref(0)
const pointsBalance = ref(0)

const theme = computed(() => resolveThemeConfig(themeConfig.value as any))

const storeName = computed(() => themeConfig.value.storeNameDisplay || themeConfig.value.storeName || 'TOPLEAD')
const coachLabel = computed(() => themeConfig.value.coachLabel || '教练')
const avatarUrl = computed(() => resolveImageUrl(userStore.userInfo?.avatar, getApiOrigin(), '/static/avatar-default.png'))
const displayName = computed(() => userStore.userInfo?.nickname || `${storeName.value} 会员`)
const displayPhone = computed(() => formatPhone(userStore.userInfo?.phone || ''))
const memberBadge = computed(() => (userStore.isLogin ? 'MEMBER' : 'GUEST'))

const profileMeta = computed(() => {
  if (!userStore.isLogin) return '登录后查看卡包、预约、商城与优惠券'
  const parts = [displayPhone.value || '手机号未绑定', `${coachLabel.value}服务`]
  return parts.join(' · ')
})

const pageStyle = computed(() => ({
  ...themePageStyle.value,
  background: theme.value.bgColor,
  color: theme.value.textColor,
  '--page-primary': theme.value.primaryColor,
  '--page-secondary': theme.value.secondaryColor,
  '--page-surface': theme.value.surfaceColor,
  '--page-surface-low': theme.value.surfaceLowColor,
  '--page-surface-high': theme.value.surfaceHighColor,
  '--page-text': theme.value.textColor,
  '--page-text-secondary': theme.value.textSecondaryColor,
  '--page-text-muted': theme.value.textMutedColor,
  '--page-outline': theme.value.outlineColor,
  '--page-shadow': theme.value.cardShadow,
  '--page-soft': theme.value.softFillColor,
}))

const cardStyle = computed(() => ({
  background: 'var(--page-surface)',
  border: '1rpx solid var(--page-outline)',
  boxShadow: 'var(--page-shadow)',
}))

const iconStyle = computed(() => ({
  background: theme.value.softFillColor,
}))

const quickStats = computed(() => [
  {
    key: 'bookings' as MenuKey,
    label: '我的预约',
    value: userStore.isLogin ? String(bookingCount.value) : '--',
    unit: '次',
    hint: '预约与到课',
  },
  {
    key: 'cards' as MenuKey,
    label: '我的卡片',
    value: userStore.isLogin ? String(cardCount.value) : '--',
    unit: '张',
    hint: '会员卡与课卡',
  },
  {
    key: 'coupons' as MenuKey,
    label: '积分余额',
    value: userStore.isLogin ? String(pointsBalance.value) : '--',
    unit: '分',
    hint: '点击兑换',
  },
])

const serviceMenus = computed<MenuItem[]>(() => [
  { key: 'cards', title: '我的卡片', desc: '会员卡、课卡与剩余次数', icon: 'card' },
  { key: 'bookings', title: '我的预约', desc: '待上课、已完成与已取消', icon: 'calendar', badge: '预约', badgeTone: 'default' },
  { key: 'coupons', title: '积分兑换', desc: '用积分兑换优惠券，查看可用券', icon: 'star', badge: '兑换', badgeTone: 'positive' },
  { key: 'points', title: '积分记录', desc: '积分明细与当前可用余额', icon: 'gem' },
  { key: 'mall', title: '商城', desc: '商品浏览、购物车与下单', icon: 'shopping-cart', badge: '商城', badgeTone: 'positive' },
  { key: 'mall-orders', title: '商城订单', desc: '支付、发货与收货记录', icon: 'receipt' },
  { key: 'coach', title: `我的${coachLabel.value}`, desc: '查看服务你的教练信息', icon: 'coach' },
  { key: 'training', title: '训练记录', desc: '课程与到店训练记录', icon: 'chart' },
])

const supportMenus = computed<MenuItem[]>(() => [
  { key: 'purchase-history', title: '购买记录', desc: '卡项与商城购买历史', icon: 'list' },
  { key: 'feedback', title: '意见反馈', desc: '提交问题与运营建议', icon: 'help' },
  { key: 'settings', title: '设置', desc: '消息、隐私与通用配置', icon: 'settings' },
  { key: 'about', title: '关于我们', desc: '品牌介绍与服务说明', icon: 'globe' },
])

const ensureAuth = () => userStore.checkAuth()

const goProfileEdit = () => {
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/user/profile-edit/index' })
}

const goSettings = () => {
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/user/settings/index' })
}

const goMyCards = () => {
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/user/my-cards/index' })
}

const goMyBookings = () => {
  if (!ensureAuth()) return
  uni.switchTab({ url: '/pages/user/my-bookings/index' })
}

const goMyCoupons = () => {
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/user/my-coupons/index' })
}

const goPoints = () => {
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/user/point-records/index' })
}

const goMall = () => {
  uni.navigateTo({ url: '/pages/mall/index' })
}

const goMallOrders = () => {
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/mall/orders/index' })
}

const goCoach = () => {
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/user/my-coach/index' })
}

const goTraining = () => {
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/user/training-record/index' })
}

const goPurchaseHistory = () => {
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/user/purchase-history/index' })
}

const goFeedback = () => {
  if (!ensureAuth()) return
  uni.navigateTo({ url: '/pages/user/feedback/index' })
}

const goAbout = () => {
  uni.navigateTo({ url: '/pages/user/about/index' })
}

const goLogin = () => {
  uni.navigateTo({ url: '/pages/common/login/login' })
}

const readTotalCount = (payload: unknown) => {
  if (Array.isArray(payload)) return payload.length
  const result = payload as {
    total?: unknown
    list?: unknown
    items?: unknown
    data?: unknown
  } | null

  const total = Number(result?.total)
  if (Number.isFinite(total)) return total
  if (Array.isArray(result?.list)) return result.list.length
  if (Array.isArray(result?.items)) return result.items.length
  if (Array.isArray(result?.data)) return result.data.length
  return 0
}

const handleMenuTap = (key: MenuKey) => {
  const actions: Record<MenuKey, () => void> = {
    cards: goMyCards,
    bookings: goMyBookings,
    coupons: goMyCoupons,
    points: goPoints,
    mall: goMall,
    'mall-orders': goMallOrders,
    coach: goCoach,
    training: goTraining,
    'purchase-history': goPurchaseHistory,
    feedback: goFeedback,
    settings: goSettings,
    about: goAbout,
  }

  actions[key]?.()
}

const handlePrimaryAction = () => {
  if (userStore.isLogin) {
    userStore.logout()
    return
  }
  goLogin()
}

const loadProfileStats = async () => {
  if (!userStore.isLogin) {
    bookingCount.value = 0
    cardCount.value = 0
    pointsBalance.value = 0
    return
  }

  const [bookings, cards, points] = await Promise.allSettled([
    get<unknown>(API.BOOKING.LIST, undefined, { showLoading: false, showError: false }),
    get<unknown>(API.CARD.LIST, undefined, { showLoading: false, showError: false }),
    getMyPointRecords({ pageSize: 1 }),
  ])

  if (bookings.status === 'fulfilled') {
    bookingCount.value = readTotalCount(bookings.value)
  } else {
    console.error('loadProfileStats bookings failed', bookings.reason)
    bookingCount.value = 0
  }

  if (cards.status === 'fulfilled') {
    cardCount.value = readTotalCount(cards.value)
  } else {
    console.error('loadProfileStats cards failed', cards.reason)
    cardCount.value = 0
  }

  if (points.status === 'fulfilled') {
    pointsBalance.value = Number(points.value?.balance || 0)
  } else {
    console.error('loadProfileStats points failed', points.reason)
    pointsBalance.value = 0
  }
}

const refreshProfileInfo = async () => {
  if (!userStore.isLogin) return

  try {
    const latestUserInfo = await getProfile()
    userStore.updateInfo(latestUserInfo as any)
  } catch (error) {
    console.error('refreshProfileInfo failed', error)
  }
}

onMounted(() => {
  const sys = uni.getSystemInfoSync()
  statusBarHeight.value = sys.statusBarHeight || 0
})

onShow(() => {
  syncCustomTabBar(3)
  refreshProfileInfo()
  loadProfileStats()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  color: var(--page-text);
}

.page__inner {
  padding: 0 24rpx calc(188rpx + env(safe-area-inset-bottom));
}

.page-title {
  margin: 18rpx 4rpx 26rpx;

  &__eyebrow {
    display: block;
    font-size: 18rpx;
    line-height: 1;
    font-weight: 800;
    letter-spacing: 3rpx;
  }

  &__text {
    display: block;
    margin-top: 12rpx;
    font-size: 44rpx;
    line-height: 1.12;
    font-weight: 900;
    color: var(--page-text);
  }
}

.hero-card {
  position: relative;
  overflow: hidden;
  padding: 30rpx 28rpx;
  border-radius: 30rpx;

  &__overlay {
    display: none;
  }

  &__content {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 22rpx;
    flex-wrap: wrap;
  }

  &__profile-main {
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    text-align: left;
  }

  &__brand {
    display: block;
    font-size: 18rpx;
    font-weight: 800;
    letter-spacing: 4rpx;
    text-transform: uppercase;
    color: var(--page-primary);
  }

  &__avatar-wrap {
    position: relative;
    flex-shrink: 0;
  }

  &__avatar {
    width: 144rpx;
    height: 144rpx;
    border-radius: 50%;
    border: 6rpx solid var(--page-surface-high);
    box-shadow: 0 18rpx 30rpx rgba(0, 0, 0, 0.10);
    background: var(--page-surface-low);
  }

  &__tag {
    position: absolute;
    left: 50%;
    bottom: -12rpx;
    transform: translateX(-50%);
    padding: 8rpx 16rpx;
    border-radius: 999rpx;
    background: var(--page-primary);
    font-size: 18rpx;
    font-weight: 800;
    color: #ffffff;
    letter-spacing: 1.5rpx;
  }

  &__name {
    display: block;
    margin-top: 12rpx;
    font-size: 40rpx;
    line-height: 1.15;
    font-weight: 900;
    color: var(--page-text);
  }

  &__meta {
    display: block;
    margin-top: 10rpx;
    font-size: 22rpx;
    line-height: 1.6;
    color: var(--page-text-muted);
  }

  &__actions {
    margin-top: 20rpx;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 14rpx;
  }

  &__action {
    padding: 14rpx 22rpx;
    border-radius: 999rpx;
    background: var(--page-primary);
    font-size: 22rpx;
    font-weight: 700;
    color: #ffffff;
  }

  &__action--ghost {
    background: var(--page-surface-high);
    color: var(--page-text);
  }
}

.stats-row {
  margin-top: 20rpx;
  display: flex;
  gap: 14rpx;
}

.stat-card {
  flex: 1;
  min-width: 0;
  min-height: 132rpx;
  padding: 22rpx 16rpx;
  border-radius: 24rpx;
  display: flex;
  flex-direction: column;
  justify-content: center;
  text-align: center;

  &__label {
    display: block;
    font-size: 18rpx;
    font-weight: 800;
    letter-spacing: 2rpx;
    color: var(--page-text-muted);
  }

  &__value-row {
    margin-top: 10rpx;
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 6rpx;
  }

  &__value {
    font-size: 38rpx;
    line-height: 1;
    font-weight: 900;
    color: var(--page-text);
  }

  &__unit {
    font-size: 18rpx;
    line-height: 1;
    color: var(--page-text-muted);
  }

  &__hint {
    display: block;
    margin-top: 8rpx;
    font-size: 18rpx;
    color: var(--page-text-muted);
  }
}

.promo-card {
  position: relative;
  overflow: hidden;
  margin-top: 20rpx;
  min-height: 184rpx;
  padding: 26rpx;
  border-radius: 28rpx;
  box-shadow: var(--page-shadow);

  &__overlay {
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, rgba(17, 17, 17, 0.86) 0%, rgba(17, 17, 17, 0.24) 100%);
  }

  &__content {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    height: 100%;
    max-width: 520rpx;
  }

  &__eyebrow {
    display: block;
    font-size: 18rpx;
    font-weight: 800;
    letter-spacing: 4rpx;
    color: rgba(255, 248, 239, 0.7);
  }

  &__title {
    display: block;
    margin-top: 12rpx;
    font-size: 34rpx;
    font-weight: 900;
    line-height: 1.2;
    color: #fff8ef;
  }

  &__subtitle {
    display: block;
    margin-top: 10rpx;
    font-size: 22rpx;
    line-height: 1.7;
    color: rgba(255, 248, 239, 0.82);
  }
}

.menu-card {
  margin-top: 20rpx;
  overflow: hidden;
  border-radius: 28rpx;

  &__head {
    padding: 24rpx 24rpx 8rpx;
  }

  &__title {
    display: block;
    font-size: 26rpx;
    font-weight: 900;
  }

  &__tip {
    display: block;
    margin-top: 8rpx;
    font-size: 20rpx;
    color: var(--page-text-muted);
  }
}

.menu-item {
  padding: 22rpx 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;

  & + & {
    border-top: 1rpx solid var(--page-outline);
  }

  &__left {
    min-width: 0;
    flex: 1;
    display: flex;
    align-items: center;
    gap: 16rpx;
  }

  &__icon {
    width: 68rpx;
    height: 68rpx;
    border-radius: 20rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__copy {
    min-width: 0;
    flex: 1;
  }

  &__name {
    display: block;
    font-size: 28rpx;
    font-weight: 800;
    color: var(--page-text);
  }

  &__desc {
    display: block;
    margin-top: 6rpx;
    font-size: 22rpx;
    line-height: 1.5;
    color: var(--page-text-muted);
  }

  &__right {
    display: flex;
    align-items: center;
    gap: 10rpx;
    flex-shrink: 0;
  }

  &__badge {
    padding: 8rpx 14rpx;
    border-radius: 999rpx;
    font-size: 18rpx;
    font-weight: 800;
    line-height: 1;
  }

  &__badge--default {
    background: var(--page-soft);
    color: var(--page-primary);
  }

  &__badge--alert {
    background: rgba(239, 68, 68, 0.12);
    color: #ef4444;
  }

  &__badge--positive {
    background: rgba(255, 68, 68, 0.12);
    color: var(--page-primary);
  }
}

.logout-wrap {
  padding: 30rpx 0 14rpx;
  display: flex;
  justify-content: center;

  &__text {
    font-size: 20rpx;
    font-weight: 800;
    letter-spacing: 3rpx;
    color: var(--page-text-muted);
  }
}
</style>
