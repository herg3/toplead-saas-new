<template>
  <view class="orders-page" :style="pageStyle">
    <view class="orders-page__header" :style="headerStyle">
      <view class="orders-page__header-inner" :style="headerInnerStyle">
        <view class="orders-page__header-left">
          <view class="orders-page__back" @tap="goBack">
            <AppIcon name="back" :size="30" :color="tc.primaryColor" />
          </view>
          <text class="orders-page__brand">{{ brandText }}</text>
        </view>

        <view class="orders-page__header-action" @tap="handleRefresh">
          <AppIcon name="refresh" :size="26" :color="tc.primaryColor" />
        </view>
      </view>
    </view>

    <scroll-view
      scroll-y
      class="orders-page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="orders-page__content">
        <view class="orders-page__intro">
          <text class="orders-page__kicker">交易中心</text>
          <text class="orders-page__title">商城订单</text>
          <text class="orders-page__subtitle">订单支付、发货、收货和奖励积分状态都在这里统一查看。</text>
        </view>

        <view class="orders-page__stats">
          <view class="orders-page__hero-stat" :style="heroStatStyle">
            <view>
              <text class="orders-page__stat-label">订单总数</text>
              <view class="orders-page__hero-value-row">
                <text class="orders-page__hero-value">{{ orders.length }}</text>
                <text class="orders-page__hero-unit">单</text>
              </view>
            </view>

            <view class="orders-page__hero-icon" :style="heroIconStyle">
              <AppIcon name="receipt" :size="34" :color="tc.primaryColor" />
            </view>
          </view>

          <view class="orders-page__mini-stat" :style="cardStyle">
            <text class="orders-page__stat-label">待支付</text>
            <view class="orders-page__mini-value-row">
              <text class="orders-page__mini-value">{{ pendingPaymentCount }}</text>
              <text class="orders-page__mini-unit">单</text>
            </view>
          </view>

          <view class="orders-page__mini-stat" :style="cardStyle">
            <text class="orders-page__stat-label">待收货</text>
            <view class="orders-page__mini-value-row">
              <text class="orders-page__mini-value">{{ shippedCount }}</text>
              <text class="orders-page__mini-unit">单</text>
            </view>
          </view>
        </view>

        <view class="orders-page__tabs" :style="tabsWrapStyle">
          <view
            v-for="item in statusTabs"
            :key="item.value"
            class="orders-page__tab"
            :style="getTabStyle(item.value)"
            @tap="changeTab(item.value)"
          >
            <text class="orders-page__tab-text" :style="getTabTextStyle(item.value)">{{ item.label }}</text>
          </view>
        </view>

        <LoadingSpinner
          v-if="loading && !filteredOrders.length"
          class="orders-page__loading"
          text="正在加载商城订单..."
          :color="tc.primaryColor"
        />

        <view v-else-if="filteredOrders.length" class="orders-page__list">
          <view
            v-for="order in filteredOrders"
            :key="order.id"
            class="order-card"
            :style="cardStyle"
          >
            <view class="order-card__head">
              <view class="order-card__head-main">
                <text class="order-card__no">{{ order.orderNo }}</text>
                <text class="order-card__time">{{ formatDateTime(order.createdAt) }}</text>
              </view>
              <text class="order-card__status" :style="getStatusStyle(order.status)">
                {{ getStatusText(order.status) }}
              </text>
            </view>

            <view class="order-card__items">
              <view
                v-for="item in order.items"
                :key="item.id"
                class="order-card__item"
              >
                <image
                  v-if="item.cover"
                  :src="item.cover"
                  class="order-card__item-cover"
                  mode="aspectFill"
                />
                <view v-else class="order-card__item-cover order-card__item-cover--placeholder"></view>

                <view class="order-card__item-body">
                  <text class="order-card__item-name">{{ item.productName }}</text>
                  <text class="order-card__item-sku">{{ item.skuName || '默认规格' }}</text>
                  <view class="order-card__item-meta">
                    <text class="order-card__item-price">¥{{ formatMoney(item.price) }}</text>
                    <text class="order-card__item-qty">x{{ item.quantity }}</text>
                  </view>
                </view>
              </view>
            </view>

            <view class="order-card__summary">
              <text class="order-card__summary-line">合计 ¥{{ formatMoney(order.payAmount) }}</text>
              <text v-if="order.couponDiscountAmount > 0" class="order-card__summary-meta">
                优惠券抵扣 {{ order.couponCode || '已选择' }} -¥{{ formatMoney(order.couponDiscountAmount) }}
              </text>
              <text v-if="order.pointDiscountAmount > 0" class="order-card__summary-meta">
                积分抵扣 {{ order.pointsUsed }} 积分 / -¥{{ formatMoney(order.pointDiscountAmount) }}
              </text>
              <text v-if="order.pointReward > 0" class="order-card__summary-meta">
                {{ order.status === 'COMPLETED' ? `已得 ${order.pointReward} 积分` : `待完成后得 ${order.pointReward} 积分` }}
              </text>
            </view>

            <view class="order-card__footer">
              <button class="order-card__button order-card__button--ghost" :style="ghostButtonStyle" @tap="goToDetail(order.id)">
                详情
              </button>
              <button
                v-if="order.status === 'PENDING_PAYMENT'"
                class="order-card__button"
                :style="primaryButtonStyle"
                @tap="payOrder(order.id)"
              >
                继续支付
              </button>
              <button
                v-else-if="order.status === 'SHIPPED'"
                class="order-card__button"
                :style="primaryButtonStyle"
                @tap="confirmReceipt(order.id)"
              >
                确认收货
              </button>
            </view>
          </view>
        </view>

        <view v-else class="orders-page__empty" :style="emptyCardStyle">
          <EmptyState
            icon="○"
            title="暂无商城订单"
            subtitle="下单后会在这里展示订单状态、优惠信息和物流进度。"
          />
        </view>
      </view>
    </scroll-view>

    <view class="orders-page__footer" :style="footerStyle">
      <button class="orders-page__cta orders-page__cta--ghost" :style="ghostCtaStyle" @tap="goBack">
        返回商城
      </button>
      <button class="orders-page__cta" :style="ctaStyle" @tap="goToCart">
        购物车
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { storeToRefs } from 'pinia'
import AppIcon from '@/components/AppIcon.vue'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import {
  confirmReceiptMallOrder,
  getMyMallOrders,
  mockPayMallOrder,
  type MallOrder,
} from '@/services/mall-service'
import { useThemeStore } from '@/store/theme'
import { safeNavigateBack } from '@/utils/navigation'
import { resolveThemeConfig } from '@/utils/theme-config'

const themeStore = useThemeStore()
const { themeConfig } = storeToRefs(themeStore)
const tc = computed(() => resolveThemeConfig(themeConfig.value as any))

const loading = ref(false)
const refreshing = ref(false)
const activeStatus = ref('ALL')
const orders = ref<MallOrder[]>([])

const statusTabs = [
  { label: '全部', value: 'ALL' },
  { label: '待支付', value: 'PENDING_PAYMENT' },
  { label: '已支付', value: 'PAID' },
  { label: '已发货', value: 'SHIPPED' },
  { label: '已完成', value: 'COMPLETED' },
  { label: '已关闭', value: 'CLOSED' },
]

const brandText = computed(() => {
  const storeName = String(tc.value.storeName || 'TOPLEAD')
  return storeName.includes('健身') ? `${storeName} 商城` : `${storeName} 健身商城`
})

const filteredOrders = computed(() => (
  activeStatus.value === 'ALL'
    ? orders.value
    : orders.value.filter((item) => item.status === activeStatus.value)
))

const pendingPaymentCount = computed(() => orders.value.filter((item) => item.status === 'PENDING_PAYMENT').length)
const shippedCount = computed(() => orders.value.filter((item) => item.status === 'SHIPPED').length)

const pageStyle = computed(() => ({
  background: tc.value.isDark
    ? `linear-gradient(180deg, ${tc.value.bgColor} 0%, ${tc.value.surfaceLowColor} 100%)`
    : 'linear-gradient(180deg, #f8f9fa 0%, #f3f4f5 100%)',
  '--page-bg': tc.value.bgColor,
  '--page-surface': tc.value.surfaceColor,
  '--page-surface-low': tc.value.surfaceLowColor,
  '--page-surface-high': tc.value.surfaceHighColor,
  '--page-text': tc.value.textColor,
  '--page-text-secondary': tc.value.textSecondaryColor,
  '--page-text-muted': tc.value.textMutedColor,
  '--page-primary': tc.value.primaryColor,
  '--page-secondary': tc.value.secondaryColor,
  '--page-outline': tc.value.outlineColor,
  '--page-shadow': tc.value.cardShadow,
}))

const headerStyle = computed(() => ({
  background: tc.value.isDark ? withAlpha(tc.value.bgColor, 0.92) : 'rgba(248, 249, 250, 0.92)',
  borderBottom: `1rpx solid ${tc.value.navBorderColor}`,
}))

const headerInnerStyle = computed(() => {
  const statusBarHeight = uni.getSystemInfoSync().statusBarHeight || 0
  return {
    paddingTop: `${statusBarHeight + 18}px`,
    minHeight: `${statusBarHeight + 60}px`,
  }
})

const cardStyle = computed(() => ({
  background: tc.value.surfaceColor,
  border: `1rpx solid ${tc.value.outlineColor}`,
  boxShadow: tc.value.cardShadow,
}))

const heroStatStyle = computed(() => ({
  background: tc.value.surfaceLowColor,
  border: `1rpx solid ${tc.value.outlineColor}`,
  boxShadow: tc.value.cardShadow,
}))

const heroIconStyle = computed(() => ({
  background: tc.value.isDark ? withAlpha(tc.value.primaryColor, 0.08) : withAlpha(tc.value.primaryColor, 0.1),
}))

const tabsWrapStyle = computed(() => ({
  background: tc.value.surfaceLowColor,
  border: `1rpx solid ${tc.value.outlineColor}`,
}))

const emptyCardStyle = computed(() => ({
  background: tc.value.surfaceColor,
  border: `1rpx solid ${tc.value.outlineColor}`,
  boxShadow: tc.value.cardShadow,
}))

const footerStyle = computed(() => ({
  background: tc.value.isDark
    ? 'linear-gradient(180deg, rgba(19, 19, 19, 0) 0%, rgba(19, 19, 19, 0.95) 40%)'
    : 'linear-gradient(180deg, rgba(248, 249, 250, 0) 0%, rgba(248, 249, 250, 0.98) 44%)',
}))

const ghostCtaStyle = computed(() => ({
  background: tc.value.surfaceColor,
  color: tc.value.textColor,
  border: `1rpx solid ${tc.value.outlineColor}`,
}))

const ctaStyle = computed(() => ({
  background: `linear-gradient(135deg, ${tc.value.primaryColor} 0%, ${tc.value.secondaryColor} 100%)`,
  color: tc.value.isDark ? '#231b00' : '#ffffff',
  boxShadow: `0 20rpx 40rpx ${withAlpha(tc.value.primaryColor, 0.22)}`,
}))

const ghostButtonStyle = computed(() => ({
  background: tc.value.surfaceColor,
  color: tc.value.textColor,
  border: `1rpx solid ${tc.value.outlineColor}`,
}))

const primaryButtonStyle = computed(() => ({
  background: `linear-gradient(135deg, ${tc.value.primaryColor} 0%, ${tc.value.secondaryColor} 100%)`,
  color: tc.value.isDark ? '#231b00' : '#ffffff',
  boxShadow: `0 14rpx 28rpx ${withAlpha(tc.value.primaryColor, 0.16)}`,
}))

function withAlpha(color: string, alpha: number) {
  const normalized = String(color || '').trim()
  if (normalized.startsWith('rgba(') || normalized.startsWith('rgb(')) return normalized
  if (!normalized.startsWith('#')) return normalized

  let hex = normalized.slice(1)
  if (hex.length === 3) {
    hex = hex.split('').map((char) => char + char).join('')
  }
  if (hex.length !== 6) return normalized

  const red = Number.parseInt(hex.slice(0, 2), 16)
  const green = Number.parseInt(hex.slice(2, 4), 16)
  const blue = Number.parseInt(hex.slice(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

const formatMoney = (value?: number | null) => Number(value || 0).toFixed(2)
const formatDateTime = (value?: string | null) => (!value ? '-' : value.replace('T', ' ').slice(0, 16))

function getStatusText(status: string) {
  return {
    PENDING_PAYMENT: '待支付',
    PAID: '已支付',
    SHIPPED: '已发货',
    CLOSED: '已关闭',
    COMPLETED: '已完成',
  }[status] || status
}

function getStatusStyle(status: string) {
  if (status === 'COMPLETED') {
    return {
      background: tc.value.isDark ? 'rgba(127, 197, 148, 0.16)' : 'rgba(91, 154, 111, 0.14)',
      color: tc.value.isDark ? '#caefd6' : '#2d6a3f',
      border: '1rpx solid rgba(91, 154, 111, 0.18)',
    }
  }

  if (status === 'CLOSED') {
    return {
      background: tc.value.isDark ? 'rgba(255, 132, 132, 0.16)' : 'rgba(186, 26, 26, 0.10)',
      color: tc.value.isDark ? '#ffd7d7' : '#a11d1d',
      border: '1rpx solid rgba(186, 26, 26, 0.12)',
    }
  }

  return {
    background: withAlpha(tc.value.primaryColor, tc.value.isDark ? 0.18 : 0.1),
    color: tc.value.primaryColor,
    border: `1rpx solid ${withAlpha(tc.value.primaryColor, 0.18)}`,
  }
}

function getTabStyle(value: string) {
  if (activeStatus.value === value) {
    return {
      background: tc.value.surfaceColor,
      boxShadow: tc.value.cardShadow,
    }
  }
  return {
    background: 'transparent',
  }
}

function getTabTextStyle(value: string) {
  return {
    color: activeStatus.value === value ? tc.value.primaryColor : tc.value.textSecondaryColor,
    fontWeight: activeStatus.value === value ? '800' : '600',
  }
}

async function loadOrders(showToast = false) {
  loading.value = true
  try {
    orders.value = await getMyMallOrders()
    if (showToast) {
      uni.showToast({ title: '订单已刷新', icon: 'none' })
    }
  } catch (error) {
    console.error('load mall orders failed', error)
    orders.value = []
    uni.showToast({ title: '订单加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function onRefresh() {
  refreshing.value = true
  try {
    await loadOrders()
  } finally {
    refreshing.value = false
  }
}

function handleRefresh() {
  loadOrders(true)
}

function changeTab(value: string) {
  activeStatus.value = value
}

async function payOrder(id: number) {
  try {
    await mockPayMallOrder(id)
    uni.showToast({ title: '支付成功', icon: 'success' })
    await loadOrders()
  } catch (error: any) {
    uni.showToast({ title: error?.message || '支付失败', icon: 'none' })
  }
}

async function confirmReceipt(id: number) {
  try {
    await confirmReceiptMallOrder(id)
    uni.showToast({ title: '已确认收货', icon: 'success' })
    await loadOrders()
  } catch (error: any) {
    uni.showToast({ title: error?.message || '确认收货失败', icon: 'none' })
  }
}

function goToDetail(id: number) {
  uni.navigateTo({ url: `/pages/mall/order-detail/index?id=${id}` })
}

function goToCart() {
  uni.navigateTo({ url: '/pages/mall/cart/index' })
}

function goBack() {
  safeNavigateBack('/pages/mall/index')
}

onShow(() => {
  loadOrders()
})
</script>

<style lang="scss" scoped>
.orders-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--page-text);
}

.orders-page__header {
  position: sticky;
  top: 0;
  z-index: 40;
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
}

.orders-page__header-inner {
  min-height: 112rpx;
  padding: 18rpx 24rpx 18rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}

.orders-page__header-left {
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.orders-page__back,
.orders-page__header-action {
  width: 56rpx;
  height: 56rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.orders-page__brand {
  font-size: 30rpx;
  line-height: 1.1;
  font-weight: 600;
  color: var(--page-primary);
}

.orders-page__scroll {
  flex: 1;
  min-height: 0;
  height: auto;
  box-sizing: border-box;
}

.orders-page__content {
  padding: 28rpx 24rpx calc(230rpx + env(safe-area-inset-bottom));
}

.orders-page__intro {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.orders-page__kicker {
  font-size: 18rpx;
  line-height: 1;
  font-weight: 800;
  letter-spacing: 2rpx;
  color: var(--page-primary);
}

.orders-page__title {
  font-size: 56rpx;
  line-height: 1.06;
  font-weight: 800;
  color: var(--page-text);
}

.orders-page__subtitle {
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--page-text-secondary);
}

.orders-page__stats {
  margin-top: 30rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.orders-page__hero-stat {
  grid-column: span 2 / span 2;
  min-height: 164rpx;
  padding: 28rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
}

.orders-page__hero-icon {
  width: 82rpx;
  height: 82rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.orders-page__mini-stat {
  min-height: 118rpx;
  padding: 22rpx 24rpx;
  border-radius: 24rpx;
}

.orders-page__stat-label {
  display: block;
  font-size: 20rpx;
  line-height: 1;
  letter-spacing: 2rpx;
  color: var(--page-text-muted);
}

.orders-page__hero-value-row,
.orders-page__mini-value-row {
  margin-top: 14rpx;
  display: flex;
  align-items: baseline;
  gap: 8rpx;
}

.orders-page__hero-value {
  font-size: 60rpx;
  line-height: 1;
  font-weight: 800;
  color: var(--page-primary);
}

.orders-page__hero-unit,
.orders-page__mini-unit {
  font-size: 22rpx;
  line-height: 1;
  color: var(--page-text-secondary);
}

.orders-page__mini-value {
  font-size: 42rpx;
  line-height: 1;
  font-weight: 800;
  color: var(--page-text);
}

.orders-page__tabs {
  margin-top: 30rpx;
  padding: 8rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
  overflow-x: auto;
}

.orders-page__tab {
  min-width: 120rpx;
  min-height: 76rpx;
  padding: 0 18rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.orders-page__tab-text {
  font-size: 24rpx;
  line-height: 1;
}

.orders-page__loading,
.orders-page__list,
.orders-page__empty {
  margin-top: 32rpx;
}

.orders-page__list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.orders-page__empty {
  border-radius: 28rpx;
  overflow: hidden;
}

.order-card {
  padding: 24rpx;
  border-radius: 28rpx;
}

.order-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14rpx;
}

.order-card__head-main {
  flex: 1;
  min-width: 0;
}

.order-card__no {
  display: block;
  font-size: 26rpx;
  line-height: 1.4;
  font-weight: 800;
  color: var(--page-text);
}

.order-card__time {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--page-text-muted);
}

.order-card__status {
  padding: 10rpx 18rpx;
  border-radius: 999rpx;
  font-size: 18rpx;
  line-height: 1;
  font-weight: 800;
  flex-shrink: 0;
}

.order-card__items {
  margin-top: 20rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.order-card__item {
  display: flex;
  align-items: flex-start;
  gap: 18rpx;
}

.order-card__item-cover {
  width: 148rpx;
  height: 148rpx;
  border-radius: 22rpx;
  flex-shrink: 0;
  background: var(--page-surface-low);
}

.order-card__item-cover--placeholder {
  background: linear-gradient(135deg, rgba(215, 198, 144, 0.14), rgba(159, 144, 94, 0.36));
}

.order-card__item-body {
  flex: 1;
  min-width: 0;
}

.order-card__item-name {
  display: block;
  font-size: 26rpx;
  line-height: 1.45;
  font-weight: 800;
  color: var(--page-text);
}

.order-card__item-sku {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--page-text-secondary);
}

.order-card__item-meta {
  margin-top: 14rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.order-card__item-price {
  display: inline-flex;
  font-size: 24rpx;
  line-height: 1.4;
  font-weight: 700;
  color: var(--page-primary);
}

.order-card__item-qty {
  display: inline-flex;
  font-size: 20rpx;
  line-height: 1.4;
  color: var(--page-text-muted);
}

.order-card__summary {
  margin-top: 20rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid var(--page-outline);
}

.order-card__summary-line {
  display: block;
  font-size: 24rpx;
  line-height: 1.5;
  font-weight: 800;
  color: var(--page-text);
}

.order-card__summary-meta {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--page-text-secondary);
}

.order-card__footer {
  margin-top: 20rpx;
  display: flex;
  justify-content: flex-end;
  gap: 12rpx;
}

.order-card__button {
  min-width: 156rpx;
  height: 76rpx;
  padding: 0 18rpx;
  border-radius: 20rpx;
  font-size: 24rpx;
  font-weight: 800;
  line-height: 76rpx;
  border: none;
}

.order-card__button::after {
  border: none;
}

.orders-page__footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 50;
  padding: 24rpx 24rpx calc(28rpx + env(safe-area-inset-bottom));
  display: grid;
  grid-template-columns: 1fr 1.2fr;
  gap: 14rpx;
}

.orders-page__cta {
  height: 92rpx;
  border-radius: 24rpx;
  font-size: 28rpx;
  font-weight: 800;
  line-height: 92rpx;
  border: none;
}

.orders-page__cta::after {
  border: none;
}
</style>
