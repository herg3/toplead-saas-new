<template>
  <view class="my-coupons-page" :style="pageStyle">
    <PageTopBar title="我的优惠券" fallback-url="/pages/user/profile/index" />

    <scroll-view
      scroll-y
      class="my-coupons-page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="my-coupons-page__inner">
        <view class="my-coupons-page__hero">
          <view class="my-coupons-page__hero-main">
            <text class="my-coupons-page__eyebrow">COUPON CENTER</text>
            <text class="my-coupons-page__title">我的优惠券</text>
            <text class="my-coupons-page__subtitle">
              查看可用、已使用与已过期的优惠券。
            </text>
          </view>
        </view>

        <view class="my-coupons-page__tabs">
          <view
            v-for="tab in tabs"
            :key="tab.value"
            class="my-coupons-page__tab"
            :class="{ 'my-coupons-page__tab--active': activeTab === tab.value }"
            @tap="activeTab = tab.value"
          >
            {{ tab.label }}
          </view>
        </view>

        <LoadingSpinner v-if="loading" text="正在加载优惠券..." />

        <EmptyState
          v-else-if="filteredCoupons.length === 0"
          icon="○"
          :title="`暂无${tabLabel}优惠券`"
          subtitle="暂无可用优惠券"
        />

        <view v-else class="my-coupons-page__coupon-list">
          <view
            v-for="coupon in filteredCoupons"
            :key="coupon.id"
            class="my-coupons-page__coupon-card"
            :class="{ 'my-coupons-page__coupon-card--inactive': coupon.status !== 0 }"
          >
            <view class="my-coupons-page__coupon-left">
              <text class="my-coupons-page__coupon-value">
                {{ getCouponValueLabel(coupon) }}
              </text>
              <text class="my-coupons-page__coupon-type">{{ getCouponTypeText(coupon.type) }}</text>
            </view>
            <view class="my-coupons-page__coupon-right">
              <text class="my-coupons-page__coupon-name">
                {{ coupon.description || coupon.rule?.name || '优惠券' }}
              </text>
              <text class="my-coupons-page__coupon-meta">
                {{ coupon.minOrderAmount > 0 ? `满 ¥${coupon.minOrderAmount} 可用` : '无门槛使用' }}
              </text>
              <text class="my-coupons-page__coupon-meta">{{ formatExpire(coupon.expiredAt) }}</text>
            </view>
            <view v-if="coupon.status !== 0" class="my-coupons-page__coupon-status">
              {{ coupon.status === 1 ? '已使用' : '已过期' }}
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
import ThemeButton from '@/components/theme-button.vue'
import { getMyCoupons, type CouponItem } from '@/services/coupon-service'
import { usePageTheme } from '@/utils/page-theme'

const { pageStyle } = usePageTheme()
const tabs = [
  { label: '未使用', value: 0 },
  { label: '已使用', value: 1 },
  { label: '已过期', value: 2 },
]

const activeTab = ref(0)
const allCoupons = ref<CouponItem[]>([])
const loading = ref(false)
const refreshing = ref(false)

const tabLabel = computed(() => tabs.find((item) => item.value === activeTab.value)?.label || '')
const filteredCoupons = computed(() => allCoupons.value.filter((item) => item.status === activeTab.value))

const loadCoupons = async () => {
  loading.value = true
  try {
    allCoupons.value = await getMyCoupons()
  } catch (error) {
    console.error('loadCoupons failed', error)
    allCoupons.value = []
  } finally {
    loading.value = false
  }
}

const onRefresh = async () => {
  refreshing.value = true
  await loadCoupons()
  refreshing.value = false
}

const getCouponTypeText = (type: string) => {
  return {
    cash_off: '满减券',
    discount: '折扣券',
    free_class: '免费课',
  }[type] || '优惠券'
}

const getCouponValueLabel = (coupon: CouponItem) => {
  const value = Number(coupon.value || 0)
  if (coupon.type === 'discount') return `${value.toFixed(1)} 折`
  if (coupon.type === 'free_class') return `${value} 节`
  return `¥${value % 1 === 0 ? value : value.toFixed(2)}`
}

const formatExpire = (dateText: string) => {
  if (!dateText) return '有效期未设置'
  const date = new Date(dateText)
  const diffDays = Math.ceil((date.getTime() - Date.now()) / 86400000)
  if (diffDays <= 0) return '已过期'
  if (diffDays <= 3) return `剩余 ${diffDays} 天`
  return `有效期至 ${date.getMonth() + 1}/${date.getDate()}`
}

onShow(() => {
  onRefresh()
})
</script>

<style lang="scss" scoped>
.my-coupons-page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 24rpx 24rpx calc(120rpx + env(safe-area-inset-bottom));
  }

  &__hero,
  &__section,
  &__coupon-card {
    border-radius: 28rpx;
    border: 1rpx solid var(--border-color);
    background: var(--surface-color);
    box-shadow: var(--card-shadow);
  }

  &__hero {
    padding: 30rpx 28rpx;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18rpx;
    background:
      linear-gradient(135deg, var(--primary-soft-color), var(--secondary-soft-color)),
      var(--surface-color);
  }

  &__hero-main {
    flex: 1;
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
    font-size: 36rpx;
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

  &__section {
    margin-top: 22rpx;
    padding: 28rpx 24rpx;
  }

  &__section-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 16rpx;
  }

  &__section-title {
    font-size: 28rpx;
    font-weight: 700;
    color: var(--text-color);
  }

  &__section-tip {
    font-size: 22rpx;
    color: var(--text-muted);
  }

  &__redeem-list {
    margin-top: 18rpx;
    display: flex;
    flex-direction: column;
    gap: 14rpx;
  }

  &__redeem-card {
    padding: 22rpx 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18rpx;
  }

  &__redeem-card + &__redeem-card {
    border-top: 1rpx solid var(--border-color);
  }

  &__redeem-main {
    flex: 1;
  }

  &__redeem-empty {
    margin-top: 18rpx;
    padding: 24rpx;
    border-radius: 22rpx;
    background: var(--surface-low-color);
  }

  &__redeem-empty-title {
    display: block;
    font-size: 26rpx;
    font-weight: 800;
    color: var(--text-color);
  }

  &__redeem-empty-desc {
    display: block;
    margin-top: 10rpx;
    font-size: 22rpx;
    line-height: 1.6;
    color: var(--text-muted);
  }

  &__redeem-name {
    display: block;
    font-size: 28rpx;
    font-weight: 700;
    color: var(--text-color);
  }

  &__redeem-desc,
  &__redeem-meta,
  &__coupon-meta {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
    color: var(--text-muted);
  }

  &__tabs {
    margin-top: 22rpx;
    display: flex;
    gap: 12rpx;
  }

  &__tab {
    flex: 1;
    padding: 18rpx 12rpx;
    text-align: center;
    border-radius: 999rpx;
    background: var(--surface-low-color);
    color: var(--text-muted);
    font-size: 24rpx;
  }

  &__tab--active {
    background: var(--primary-soft-color);
    color: var(--primary-color);
    border: 1rpx solid var(--primary-faint-color);
  }

  &__coupon-list {
    margin-top: 22rpx;
    display: flex;
    flex-direction: column;
    gap: 16rpx;
  }

  &__coupon-card {
    position: relative;
    display: flex;
    overflow: hidden;
  }

  &__coupon-card--inactive {
    opacity: 0.54;
  }

  &__coupon-left {
    width: 200rpx;
    padding: 24rpx 16rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8rpx;
    background: var(--primary-faint-color);
    border-right: 1rpx dashed var(--border-color);
  }

  &__coupon-value {
    font-size: 44rpx;
    font-weight: 900;
    color: var(--primary-color);
  }

  &__coupon-type {
    font-size: 20rpx;
    color: var(--text-muted);
  }

  &__coupon-right {
    flex: 1;
    padding: 24rpx;
  }

  &__coupon-name {
    display: block;
    font-size: 28rpx;
    font-weight: 700;
    color: var(--text-color);
  }

  &__coupon-status {
    position: absolute;
    top: 18rpx;
    right: 18rpx;
    padding: 6rpx 14rpx;
    border-radius: 999rpx;
    background: rgba(255, 255, 255, 0.06);
    font-size: 20rpx;
    color: var(--text-muted);
  }
}
</style>
