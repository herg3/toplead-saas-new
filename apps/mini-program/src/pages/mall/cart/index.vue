<template>
  <view class="cart-page" :style="pageStyle">
    <view class="cart-page__header" :style="headerStyle">
      <view class="cart-page__header-inner" :style="headerInnerStyle">
        <view class="cart-page__header-left">
          <view class="cart-page__back" @tap="goBack">
            <AppIcon name="back" :size="30" :color="tc.primaryColor" />
          </view>
          <text class="cart-page__brand">{{ brandText }}</text>
        </view>

        <view class="cart-page__header-action" @tap="loadCart(true)">
          <AppIcon name="refresh" :size="26" :color="tc.primaryColor" />
        </view>
      </view>
    </view>

    <scroll-view
      scroll-y
      class="cart-page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="cart-page__content">
        <view class="cart-page__intro">
          <text class="cart-page__kicker">结算中心</text>
          <text class="cart-page__title">购物车</text>
          <text class="cart-page__subtitle">已加入的商品会在这里统一结算，支持勾选、改数量和删除。</text>
        </view>

        <view class="cart-page__stats">
          <view class="cart-page__hero-stat" :style="heroStatStyle">
            <view>
              <text class="cart-page__stat-label">商品总数</text>
              <view class="cart-page__hero-value-row">
                <text class="cart-page__hero-value">{{ cart.summary.totalCount }}</text>
                <text class="cart-page__hero-unit">件</text>
              </view>
            </view>

            <view class="cart-page__hero-icon" :style="heroIconStyle">
              <AppIcon name="shopping-cart" :size="34" :color="tc.primaryColor" />
            </view>
          </view>

          <view class="cart-page__mini-stat" :style="cardStyle">
            <text class="cart-page__stat-label">已选商品</text>
            <view class="cart-page__mini-value-row">
              <text class="cart-page__mini-value">{{ cart.summary.selectedCount }}</text>
              <text class="cart-page__mini-unit">件</text>
            </view>
          </view>

          <view class="cart-page__mini-stat" :style="cardStyle">
            <text class="cart-page__stat-label">待结算</text>
            <view class="cart-page__mini-value-row">
              <text class="cart-page__mini-value">¥{{ formatMoney(cart.summary.selectedAmount) }}</text>
            </view>
          </view>
        </view>

        <LoadingSpinner
          v-if="loading && !cart.list.length"
          class="cart-page__loading"
          text="正在加载购物车..."
          :color="tc.primaryColor"
        />

        <view v-else-if="cart.list.length" class="cart-page__list">
          <view
            v-for="item in cart.list"
            :key="item.id"
            class="cart-card"
            :style="cardStyle"
          >
            <view class="cart-card__select" :style="getSelectStyle(item.selected)" @tap="toggleSelect(item)">
              <AppIcon v-if="item.selected" name="check" :size="16" :color="tc.isDark ? '#231b00' : '#ffffff'" />
            </view>

            <RemoteImage v-if="item.product.cover" :src="item.product.cover" class="cart-card__cover" mode="aspectFill" />
            <view v-else class="cart-card__cover cart-card__cover--placeholder"></view>

            <view class="cart-card__body">
              <text class="cart-card__name">{{ item.product.name }}</text>
              <text class="cart-card__subtitle">{{ item.product.subtitle || item.product.category?.name || '商城商品' }}</text>

              <view class="cart-card__meta">
                <text class="cart-card__price">¥{{ formatMoney(item.product.sku?.price || item.product.price) }}</text>
                <view class="cart-card__stepper" :style="stepperStyle">
                  <view class="cart-card__step-btn" @tap="changeQuantity(item, item.quantity - 1)">-</view>
                  <text class="cart-card__step-value">{{ item.quantity }}</text>
                  <view class="cart-card__step-btn" @tap="changeQuantity(item, item.quantity + 1)">+</view>
                </view>
              </view>

              <view class="cart-card__foot">
                <text class="cart-card__stock">库存 {{ item.product.sku?.stock || item.product.stock }}</text>
                <text class="cart-card__delete" @tap="removeItem(item.id)">删除</text>
              </view>
            </view>
          </view>
        </view>

        <view v-else class="cart-page__empty" :style="emptyCardStyle">
          <EmptyState
            icon="□"
            title="购物车还是空的"
            subtitle="先去商城里挑几件商品，再回来统一结算。"
          />
        </view>
      </view>
    </scroll-view>

    <view class="cart-page__footer" :style="footerStyle">
      <view class="cart-page__summary">
        <text class="cart-page__summary-label">已选 {{ cart.summary.selectedCount }} 件</text>
        <text class="cart-page__summary-price">¥{{ formatMoney(cart.summary.selectedAmount) }}</text>
      </view>
      <button class="cart-page__cta" :style="ctaStyle" @tap="goToCheckout">
        去结算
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
import RemoteImage from '@/components/remote-image.vue'
import {
  getMallCart,
  removeMallCartItem,
  updateMallCartItem,
  type MallCartItem,
} from '@/services/mall-service'
import { useThemeStore } from '@/store/theme'
import { safeNavigateBack } from '@/utils/navigation'
import { resolveThemeConfig } from '@/utils/theme-config'

const themeStore = useThemeStore()
const { themeConfig } = storeToRefs(themeStore)
const tc = computed(() => resolveThemeConfig(themeConfig.value as any))

const loading = ref(false)
const refreshing = ref(false)
const cart = ref({
  list: [] as MallCartItem[],
  summary: {
    totalCount: 0,
    selectedCount: 0,
    selectedAmount: 0,
  },
})

const brandText = computed(() => {
  const storeName = String(tc.value.storeName || 'TOPLEAD')
  return storeName.includes('健身') ? `${storeName} 商城` : `${storeName} 健身商城`
})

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

const ctaStyle = computed(() => ({
  background: cart.value.summary.selectedCount > 0
    ? `linear-gradient(135deg, ${tc.value.primaryColor} 0%, ${tc.value.secondaryColor} 100%)`
    : (tc.value.isDark ? tc.value.surfaceHighColor : '#d8d1c7'),
  color: cart.value.summary.selectedCount > 0 ? (tc.value.isDark ? '#231b00' : '#ffffff') : tc.value.textMutedColor,
  boxShadow: cart.value.summary.selectedCount > 0 ? `0 20rpx 40rpx ${withAlpha(tc.value.primaryColor, 0.22)}` : 'none',
}))

const stepperStyle = computed(() => ({
  background: tc.value.isDark ? withAlpha('#ffffff', 0.04) : withAlpha(tc.value.primaryColor, 0.06),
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

function formatMoney(value?: number | null) {
  return Number(value || 0).toFixed(2)
}

function getSelectStyle(active: boolean) {
  return {
    background: active ? `linear-gradient(135deg, ${tc.value.primaryColor} 0%, ${tc.value.secondaryColor} 100%)` : 'transparent',
    border: `2rpx solid ${active ? 'transparent' : withAlpha(tc.value.textMutedColor, 0.3)}`,
  }
}

async function loadCart(showToast = false) {
  loading.value = true
  try {
    cart.value = await getMallCart()
    if (showToast) {
      uni.showToast({ title: '购物车已刷新', icon: 'none' })
    }
  } catch (error) {
    console.error('load cart failed', error)
    cart.value = {
      list: [],
      summary: { totalCount: 0, selectedCount: 0, selectedAmount: 0 },
    }
    uni.showToast({ title: '购物车加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function onRefresh() {
  refreshing.value = true
  try {
    await loadCart()
  } finally {
    refreshing.value = false
  }
}

async function toggleSelect(item: MallCartItem) {
  try {
    cart.value = await updateMallCartItem(item.id, { selected: !item.selected })
  } catch (error: any) {
    uni.showToast({ title: error?.message || '更新失败', icon: 'none' })
  }
}

async function changeQuantity(item: MallCartItem, quantity: number) {
  if (quantity < 1) return
  try {
    cart.value = await updateMallCartItem(item.id, { quantity })
  } catch (error: any) {
    uni.showToast({ title: error?.message || '更新失败', icon: 'none' })
  }
}

async function removeItem(id: number) {
  try {
    await removeMallCartItem(id)
    await loadCart()
    uni.showToast({ title: '已删除', icon: 'success' })
  } catch (error: any) {
    uni.showToast({ title: error?.message || '删除失败', icon: 'none' })
  }
}

function goBack() {
  safeNavigateBack('/pages/mall/index')
}

function goToCheckout() {
  const ids = cart.value.list.filter((item) => item.selected).map((item) => item.id)
  if (!ids.length) {
    uni.showToast({ title: '请先选择商品', icon: 'none' })
    return
  }
  uni.navigateTo({ url: `/pages/mall/checkout/index?ids=${ids.join(',')}` })
}

onShow(() => {
  loadCart()
})
</script>

<style lang="scss" scoped>
.cart-page {
  min-height: 100vh;
  color: var(--page-text);
}

.cart-page__header {
  position: sticky;
  top: 0;
  z-index: 40;
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
}

.cart-page__header-inner {
  min-height: 112rpx;
  padding: 18rpx 24rpx 18rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}

.cart-page__header-left {
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.cart-page__back,
.cart-page__header-action {
  width: 56rpx;
  height: 56rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.cart-page__brand {
  font-size: 30rpx;
  line-height: 1.1;
  font-weight: 600;
  color: var(--page-primary);
}

.cart-page__scroll {
  height: 100vh;
}

.cart-page__content {
  padding: 28rpx 24rpx calc(188rpx + env(safe-area-inset-bottom));
}

.cart-page__intro {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.cart-page__kicker {
  font-size: 18rpx;
  line-height: 1;
  font-weight: 800;
  letter-spacing: 2rpx;
  color: var(--page-primary);
}

.cart-page__title {
  font-size: 56rpx;
  line-height: 1.06;
  font-weight: 800;
  color: var(--page-text);
}

.cart-page__subtitle {
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--page-text-secondary);
}

.cart-page__stats {
  margin-top: 30rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.cart-page__hero-stat {
  grid-column: span 2 / span 2;
  min-height: 164rpx;
  padding: 28rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
}

.cart-page__hero-icon {
  width: 82rpx;
  height: 82rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.cart-page__mini-stat {
  min-height: 118rpx;
  padding: 22rpx 24rpx;
  border-radius: 24rpx;
}

.cart-page__stat-label {
  display: block;
  font-size: 20rpx;
  line-height: 1;
  letter-spacing: 2rpx;
  color: var(--page-text-muted);
}

.cart-page__hero-value-row,
.cart-page__mini-value-row {
  margin-top: 14rpx;
  display: flex;
  align-items: baseline;
  gap: 8rpx;
}

.cart-page__hero-value {
  font-size: 60rpx;
  line-height: 1;
  font-weight: 800;
  color: var(--page-primary);
}

.cart-page__hero-unit,
.cart-page__mini-unit {
  font-size: 22rpx;
  line-height: 1;
  color: var(--page-text-secondary);
}

.cart-page__mini-value {
  font-size: 32rpx;
  line-height: 1.2;
  font-weight: 800;
  color: var(--page-text);
}

.cart-page__loading,
.cart-page__list,
.cart-page__empty {
  margin-top: 32rpx;
}

.cart-page__list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.cart-page__empty {
  border-radius: 28rpx;
  overflow: hidden;
}

.cart-card {
  display: flex;
  gap: 18rpx;
  padding: 24rpx;
  border-radius: 28rpx;
}

.cart-card__select {
  width: 44rpx;
  height: 44rpx;
  margin-top: 8rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.cart-card__cover {
  width: 180rpx;
  height: 180rpx;
  border-radius: 22rpx;
  flex-shrink: 0;
}

.cart-card__cover--placeholder {
  background: linear-gradient(135deg, rgba(215, 198, 144, 0.14), rgba(159, 144, 94, 0.36));
}

.cart-card__body {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.cart-card__name {
  font-size: 28rpx;
  line-height: 1.4;
  font-weight: 700;
  color: var(--page-text);
}

.cart-card__subtitle,
.cart-card__stock {
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--page-text-secondary);
}

.cart-card__meta,
.cart-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-top: 16rpx;
}

.cart-card__price,
.cart-page__summary-price {
  font-size: 32rpx;
  line-height: 1.2;
  font-weight: 800;
  color: var(--page-primary);
}

.cart-card__stepper {
  display: inline-flex;
  align-items: center;
  gap: 16rpx;
  padding: 10rpx 18rpx;
  border-radius: 999rpx;
}

.cart-card__step-btn {
  width: 38rpx;
  height: 38rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.06);
}

.cart-card__step-value {
  min-width: 30rpx;
  text-align: center;
  font-size: 24rpx;
  font-weight: 700;
}

.cart-card__delete {
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--page-primary);
}

.cart-page__footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 50;
  padding: 24rpx 24rpx calc(28rpx + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}

.cart-page__summary {
  flex: 1;
  min-width: 0;
  padding: 18rpx 20rpx;
  border-radius: 24rpx;
  background: var(--page-surface);
  border: 1rpx solid var(--page-outline);
}

.cart-page__summary-label {
  display: block;
  font-size: 22rpx;
  line-height: 1.4;
  color: var(--page-text-secondary);
}

.cart-page__summary-price {
  display: block;
  margin-top: 8rpx;
}

.cart-page__cta {
  min-width: 232rpx;
  height: 92rpx;
  padding: 0 26rpx;
  border-radius: 24rpx;
  font-size: 28rpx;
  font-weight: 800;
  line-height: 92rpx;
  border: none;
}

.cart-page__cta::after {
  border: none;
}
</style>
