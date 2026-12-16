<template>
  <view class="mall-page" :style="pageStyle">
    <view class="mall-page__header" :style="headerStyle">
      <view class="mall-page__header-inner" :style="headerInnerStyle">
        <view class="mall-page__header-left">
          <view class="mall-page__back" @tap="goBack">
            <AppIcon name="back" :size="30" :color="tc.primaryColor" />
          </view>
          <text class="mall-page__brand">{{ brandText }}</text>
        </view>

        <view class="mall-page__header-actions">
          <view class="mall-page__header-action" @tap="goToOrders">
            <AppIcon name="receipt" :size="24" :color="tc.primaryColor" />
          </view>
          <view class="mall-page__header-action mall-page__header-action--cart" @tap="goToCart">
            <AppIcon name="shopping-cart" :size="24" :color="tc.primaryColor" />
            <view v-if="cartCount > 0" class="mall-page__cart-badge">{{ cartBadgeText }}</view>
          </view>
        </view>
      </view>
    </view>

    <scroll-view
      scroll-y
      class="mall-page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="mall-page__content">
        <view class="mall-page__hero" :style="heroStyle">
          <view class="mall-page__hero-copy">
            <text class="mall-page__hero-kicker">商城中心</text>
            <text class="mall-page__hero-title">{{ storeTitle }}</text>
            <text class="mall-page__hero-desc">{{ heroDesc }}</text>
          </view>
        </view>

        <view class="mall-page__stats">
          <view class="mall-page__hero-stat" :style="heroStatStyle">
            <view>
              <text class="mall-page__stat-label">商品总数</text>
              <view class="mall-page__hero-value-row">
                <text class="mall-page__hero-value">{{ productCount }}</text>
                <text class="mall-page__hero-unit">件</text>
              </view>
            </view>

            <view class="mall-page__hero-icon" :style="heroIconStyle">
              <AppIcon name="shopping-cart" :size="34" :color="tc.primaryColor" />
            </view>
          </view>

          <view class="mall-page__mini-stat" :style="cardStyle">
            <text class="mall-page__stat-label">购物车</text>
            <view class="mall-page__mini-value-row">
              <text class="mall-page__mini-value">{{ cartCount }}</text>
              <text class="mall-page__mini-unit">件</text>
            </view>
          </view>

          <view class="mall-page__mini-stat" :style="cardStyle">
            <text class="mall-page__stat-label">商品分类</text>
            <view class="mall-page__mini-value-row">
              <text class="mall-page__mini-value">{{ categories.length }}</text>
              <text class="mall-page__mini-unit">类</text>
            </view>
          </view>
        </view>

        <view class="mall-page__quick-grid">
          <view class="quick-card" :style="cardStyle" @tap="goToOrders">
            <view class="quick-card__icon" :style="quickIconStyle">
              <AppIcon name="receipt" :size="28" :color="tc.primaryColor" />
            </view>
            <view class="quick-card__copy">
              <text class="quick-card__title">商城订单</text>
              <text class="quick-card__desc">查看支付、发货和收货状态</text>
            </view>
          </view>

          <view class="quick-card" :style="cardStyle" @tap="goToCart">
            <view class="quick-card__icon" :style="quickIconStyle">
              <AppIcon name="shopping-cart" :size="28" :color="tc.primaryColor" />
            </view>
            <view class="quick-card__copy">
              <text class="quick-card__title">购物车</text>
              <text class="quick-card__desc">{{ cartCount > 0 ? `当前有 ${cartCount} 件待结算商品` : '查看待结算商品' }}</text>
            </view>
          </view>
        </view>

        <LoadingSpinner
          v-if="loading && !products.length && mallConfig.mallEnabled"
          class="mall-page__loading"
          text="正在加载商城..."
          :color="tc.primaryColor"
        />

        <view v-else-if="!mallConfig.mallEnabled" class="mall-page__empty" :style="emptyCardStyle">
          <EmptyState
            icon="□"
            title="商城暂未开放"
            subtitle="当前商户还没有在后台开启商城功能，后续开通后会直接承接店铺装修主题。"
          />
        </view>

        <template v-else>
          <view class="mall-page__section" :style="cardStyle">
            <view class="mall-page__section-head">
              <view>
                <text class="mall-page__section-title">分类导航</text>
                <text class="mall-page__section-tip">{{ supportExpressText }}</text>
              </view>
              <text class="mall-page__section-side">{{ categoryTabs.length }} 项</text>
            </view>

            <scroll-view scroll-x class="mall-page__chip-scroll" show-scrollbar="false">
              <view class="mall-page__chip-row">
                <view
                  v-for="item in categoryTabs"
                  :key="item.id"
                  class="mall-page__chip"
                  :style="getChipStyle(item.id)"
                  @tap="changeCategory(item.id)"
                >
                  <text class="mall-page__chip-text" :style="getChipTextStyle(item.id)">{{ item.name }}</text>
                </view>
              </view>
            </scroll-view>
          </view>

          <view v-if="mallConfig.settings.orderNotice" class="mall-page__notice" :style="cardStyle">
            <text class="mall-page__notice-label">下单须知</text>
            <text class="mall-page__notice-text">{{ mallConfig.settings.orderNotice }}</text>
          </view>

          <view v-if="products.length" class="mall-page__product-list">
            <view
              v-for="item in products"
              :key="item.id"
              class="product-card"
              :style="cardStyle"
              @tap="goToDetail(item.id)"
            >
              <image v-if="item.cover" :src="item.cover" class="product-card__cover" mode="aspectFill" />
              <view v-else class="product-card__cover product-card__cover--placeholder"></view>

              <view class="product-card__body">
                <text class="product-card__category">{{ item.category?.name || '精选商品' }}</text>
                <text class="product-card__name">{{ item.name }}</text>
                <text class="product-card__subtitle">{{ item.subtitle || '延续当前店铺装修风格的商品卡片。' }}</text>

                <view class="product-card__meta">
                  <view class="product-card__price-wrap">
                    <text class="product-card__price">¥{{ formatMoney(item.price) }}</text>
                    <text v-if="item.marketPrice" class="product-card__market-price">¥{{ formatMoney(item.marketPrice) }}</text>
                  </view>
                  <text class="product-card__stock">库存 {{ item.stock }}</text>
                </view>
              </view>
            </view>
          </view>

          <view v-else class="mall-page__empty" :style="emptyCardStyle">
            <EmptyState
              icon="○"
              title="暂时没有商品"
              subtitle="你可以先返回稍后再看，或者切换到其他分类。"
            />
          </view>
        </template>
      </view>
    </scroll-view>

    <view v-if="mallConfig.mallEnabled" class="mall-page__footer" :style="footerStyle">
      <button class="mall-page__cta mall-page__cta--ghost" :style="ghostCtaStyle" @tap="goToOrders">
        商城订单
      </button>
      <button class="mall-page__cta" :style="ctaStyle" @tap="goToCart">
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
  getMallCart,
  getMallCategories,
  getMallProducts,
  getMallPublicConfig,
  type MallCategory,
  type MallProduct,
  type MallPublicConfig,
} from '@/services/mall-service'
import { useThemeStore } from '@/store/theme'
import { safeNavigateBack } from '@/utils/navigation'
import { resolveThemeConfig } from '@/utils/theme-config'

const themeStore = useThemeStore()
const { themeConfig } = storeToRefs(themeStore)

const fallbackConfig: MallPublicConfig = {
  tenantId: 0,
  tenantName: '',
  mallEnabled: false,
  settings: {
    supportExpress: true,
    orderNotice: '',
    afterSalePolicy: '',
    autoConfirmDays: 7,
  },
  theme: {
    storeName: '',
    logoUrl: '',
    bannerUrl: '',
    listImage: '',
    primaryColor: '#d7c690',
    secondaryColor: '#9f905e',
    backgroundColor: '#131313',
    isDark: true,
  },
}

const loading = ref(false)
const refreshing = ref(false)
const cartCount = ref(0)
const selectedCategoryId = ref(0)
const categories = ref<MallCategory[]>([])
const products = ref<MallProduct[]>([])
const mallConfig = ref<MallPublicConfig>(fallbackConfig)

const tenantId = computed(() => Number(uni.getStorageSync('tenantId') || '1'))
const pageThemeSource = computed(() => ({
  ...(themeConfig.value || {}),
  ...(mallConfig.value?.theme || {}),
  storeName: mallConfig.value?.theme?.storeName || themeConfig.value.storeName || themeConfig.value.storeNameDisplay,
  backgroundColor: mallConfig.value?.theme?.backgroundColor || themeConfig.value.backgroundColor,
  isDark: mallConfig.value?.theme?.isDark ?? themeConfig.value.isDark,
}))
const tc = computed(() => resolveThemeConfig(pageThemeSource.value as any))

const brandText = computed(() => {
  const storeName = String(tc.value.storeName || 'TOPLEAD')
  return storeName.includes('健身') ? `${storeName} 商城` : `${storeName} 健身商城`
})
const cartBadgeText = computed(() => (cartCount.value > 99 ? '99+' : String(cartCount.value)))
const storeTitle = computed(() => mallConfig.value.theme.storeName || tc.value.storeName)
const productCount = computed(() => products.value.length)
const categoryTabs = computed(() => [{ id: 0, name: '全部' }, ...categories.value])
const supportExpressText = computed(() => (mallConfig.value.settings.supportExpress ? '支持快递发货' : '仅支持线下或人工履约'))
const heroDesc = computed(() => (
  mallConfig.value.mallEnabled
    ? '商城已经接入门店主题、商品分类与真实商品列表，支持继续查看购物车和订单。'
    : '商城入口和视觉已经就绪，等待后台开通后即可直接接入商品与交易能力。'
))

const pageStyle = computed(() => ({
  background: tc.value.isDark
    ? `linear-gradient(180deg, ${tc.value.bgColor} 0%, ${tc.value.surfaceLowColor} 100%)`
    : `linear-gradient(180deg, ${tc.value.bgColor} 0%, ${tc.value.surfaceLowColor} 100%)`,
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
  background: tc.value.isDark ? withAlpha(tc.value.bgColor, 0.92) : withAlpha(tc.value.bgColor, 0.94),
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

const quickIconStyle = computed(() => ({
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
    : `linear-gradient(180deg, ${withAlpha(tc.value.bgColor, 0)} 0%, ${withAlpha(tc.value.bgColor, 0.98)} 44%)`,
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

const heroStyle = computed(() => {
  const image = mallConfig.value.theme.listImage || mallConfig.value.theme.bannerUrl
  if (image) {
    return {
      background: `linear-gradient(180deg, rgba(19, 19, 19, 0.12) 0%, rgba(19, 19, 19, 0.72) 100%), url(${image}) center / cover`,
    }
  }

  return {
    background: `linear-gradient(135deg, ${tc.value.primaryColor} 0%, ${tc.value.secondaryColor} 100%)`,
  }
})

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

async function loadCartSummary() {
  try {
    const payload = await getMallCart()
    cartCount.value = Number(payload?.summary?.totalCount || 0)
  } catch (error) {
    console.error('load mall cart summary failed', error)
    cartCount.value = 0
  }
}

async function loadProducts() {
  if (!mallConfig.value.mallEnabled) {
    products.value = []
    return
  }

  products.value = await getMallProducts(tenantId.value, {
    categoryId: selectedCategoryId.value > 0 ? selectedCategoryId.value : undefined,
  })
}

async function loadMallData(showToast = false) {
  loading.value = true
  try {
    const payload = await getMallPublicConfig(tenantId.value)
    mallConfig.value = payload

    if (payload.mallEnabled) {
      const [categoryData] = await Promise.all([
        getMallCategories(tenantId.value),
        loadCartSummary(),
      ])

      categories.value = categoryData
      await loadProducts()
    } else {
      categories.value = []
      products.value = []
      cartCount.value = 0
    }

    if (showToast) {
      uni.showToast({ title: '商城已刷新', icon: 'none' })
    }
  } catch (error) {
    console.error('load mall data failed', error)
    mallConfig.value = fallbackConfig
    categories.value = []
    products.value = []
    cartCount.value = 0
    uni.showToast({ title: '商城加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function onRefresh() {
  refreshing.value = true
  try {
    await loadMallData()
  } finally {
    refreshing.value = false
  }
}

async function changeCategory(categoryId: number) {
  if (selectedCategoryId.value === categoryId && products.value.length) return
  selectedCategoryId.value = categoryId
  loading.value = true
  try {
    await loadProducts()
  } catch (error) {
    console.error('change mall category failed', error)
    products.value = []
    uni.showToast({ title: '商品加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function getChipStyle(categoryId: number) {
  const active = selectedCategoryId.value === categoryId
  if (active) {
    return {
      background: `linear-gradient(135deg, ${tc.value.primaryColor} 0%, ${tc.value.secondaryColor} 100%)`,
      border: '1rpx solid transparent',
      boxShadow: `0 12rpx 24rpx ${withAlpha(tc.value.primaryColor, 0.18)}`,
    }
  }
  return {
    background: tc.value.surfaceColor,
    border: `1rpx solid ${tc.value.outlineColor}`,
  }
}

function getChipTextStyle(categoryId: number) {
  const active = selectedCategoryId.value === categoryId
  return {
    color: active ? (tc.value.isDark ? '#231b00' : '#ffffff') : tc.value.textSecondaryColor,
    fontWeight: active ? '800' : '600',
  }
}

function goBack() {
  safeNavigateBack('/pages/user/profile/index')
}

function goToDetail(id: number) {
  uni.navigateTo({ url: `/pages/mall/detail/index?id=${id}` })
}

function goToCart() {
  uni.navigateTo({ url: '/pages/mall/cart/index' })
}

function goToOrders() {
  uni.navigateTo({ url: '/pages/mall/orders/index' })
}

onShow(() => {
  loadMallData()
})
</script>

<style lang="scss" scoped>
.mall-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--page-text);
}

.mall-page__header {
  position: sticky;
  top: 0;
  z-index: 40;
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
}

.mall-page__header-inner {
  min-height: 112rpx;
  padding: 18rpx 24rpx 18rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}

.mall-page__header-left,
.mall-page__header-actions {
  display: flex;
  align-items: center;
}

.mall-page__header-left {
  gap: 18rpx;
}

.mall-page__header-actions {
  gap: 12rpx;
}

.mall-page__back,
.mall-page__header-action {
  width: 56rpx;
  height: 56rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.mall-page__header-action--cart {
  position: relative;
}

.mall-page__cart-badge {
  position: absolute;
  top: -6rpx;
  right: -6rpx;
  min-width: 30rpx;
  height: 30rpx;
  padding: 0 8rpx;
  border-radius: 999rpx;
  background: #ef4444;
  font-size: 18rpx;
  line-height: 30rpx;
  text-align: center;
  color: #ffffff;
}

.mall-page__brand {
  font-size: 30rpx;
  line-height: 1.1;
  font-weight: 600;
  color: var(--page-primary);
}

.mall-page__scroll {
  flex: 1;
  min-height: 0;
  height: auto;
}

.mall-page__content {
  padding: 28rpx 24rpx calc(360rpx + env(safe-area-inset-bottom));
}

.mall-page__hero {
  min-height: 340rpx;
  padding: 34rpx;
  border-radius: 32rpx;
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}

.mall-page__hero-copy {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  color: #ffffff;
}

.mall-page__hero-kicker {
  width: fit-content;
  padding: 8rpx 18rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.16);
  font-size: 20rpx;
  line-height: 1;
  font-weight: 800;
  letter-spacing: 2rpx;
}

.mall-page__hero-title {
  font-size: 48rpx;
  line-height: 1.08;
  font-weight: 800;
}

.mall-page__hero-desc {
  max-width: 620rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.9);
}

.mall-page__stats {
  margin-top: 30rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.mall-page__hero-stat {
  grid-column: span 2 / span 2;
  min-height: 164rpx;
  padding: 28rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
}

.mall-page__hero-icon {
  width: 82rpx;
  height: 82rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.mall-page__mini-stat {
  min-height: 118rpx;
  padding: 22rpx 24rpx;
  border-radius: 24rpx;
}

.mall-page__stat-label {
  display: block;
  font-size: 20rpx;
  line-height: 1;
  letter-spacing: 2rpx;
  color: var(--page-text-muted);
}

.mall-page__hero-value-row,
.mall-page__mini-value-row {
  margin-top: 14rpx;
  display: flex;
  align-items: baseline;
  gap: 8rpx;
}

.mall-page__hero-value {
  font-size: 60rpx;
  line-height: 1;
  font-weight: 800;
  color: var(--page-primary);
}

.mall-page__hero-unit,
.mall-page__mini-unit {
  font-size: 22rpx;
  line-height: 1;
  color: var(--page-text-secondary);
}

.mall-page__mini-value {
  font-size: 42rpx;
  line-height: 1;
  font-weight: 800;
  color: var(--page-text);
}

.mall-page__quick-grid {
  margin-top: 30rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.quick-card {
  padding: 24rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.quick-card__icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.quick-card__copy {
  flex: 1;
  min-width: 0;
}

.quick-card__title {
  display: block;
  font-size: 28rpx;
  line-height: 1.3;
  font-weight: 800;
  color: var(--page-text);
}

.quick-card__desc {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--page-text-secondary);
}

.mall-page__loading,
.mall-page__section,
.mall-page__notice,
.mall-page__product-list,
.mall-page__empty {
  margin-top: 30rpx;
}

.mall-page__section,
.mall-page__notice,
.mall-page__empty {
  padding: 28rpx;
  border-radius: 28rpx;
}

.mall-page__section-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
}

.mall-page__section-title {
  display: block;
  font-size: 30rpx;
  line-height: 1.2;
  font-weight: 800;
  color: var(--page-text);
}

.mall-page__section-tip,
.mall-page__section-side {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--page-text-muted);
}

.mall-page__section-side {
  margin-top: 0;
  white-space: nowrap;
}

.mall-page__chip-scroll {
  margin-top: 22rpx;
  white-space: nowrap;
}

.mall-page__chip-row {
  display: inline-flex;
  gap: 14rpx;
}

.mall-page__chip {
  padding: 14rpx 24rpx;
  border-radius: 999rpx;
}

.mall-page__chip-text {
  font-size: 24rpx;
  line-height: 1;
}

.mall-page__notice-label {
  display: block;
  font-size: 22rpx;
  line-height: 1;
  font-weight: 800;
  letter-spacing: 2rpx;
  color: var(--page-primary);
}

.mall-page__notice-text {
  display: block;
  margin-top: 14rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--page-text-secondary);
}

.mall-page__product-list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.product-card {
  overflow: hidden;
  border-radius: 28rpx;
  display: flex;
  align-items: stretch;
}

.product-card__cover {
  width: 208rpx;
  height: 208rpx;
  display: block;
  flex-shrink: 0;
}

.product-card__cover--placeholder {
  background: linear-gradient(135deg, rgba(215, 198, 144, 0.14), rgba(159, 144, 94, 0.36));
}

.product-card__body {
  flex: 1;
  min-width: 0;
  padding: 22rpx;
  display: flex;
  flex-direction: column;
}

.product-card__category {
  display: block;
  font-size: 20rpx;
  line-height: 1;
  letter-spacing: 2rpx;
  color: var(--page-primary);
}

.product-card__name {
  display: block;
  margin-top: 12rpx;
  font-size: 28rpx;
  line-height: 1.35;
  font-weight: 800;
  color: var(--page-text);
}

.product-card__subtitle {
  display: block;
  margin-top: 10rpx;
  font-size: 20rpx;
  line-height: 1.6;
  color: var(--page-text-secondary);
}

.product-card__meta {
  margin-top: auto;
  padding-top: 16rpx;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14rpx;
}

.product-card__price-wrap {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
}

.product-card__price {
  font-size: 30rpx;
  line-height: 1;
  font-weight: 800;
  color: var(--page-primary);
}

.product-card__market-price {
  font-size: 20rpx;
  line-height: 1;
  color: var(--page-text-muted);
  text-decoration: line-through;
}

.product-card__stock {
  flex-shrink: 0;
  font-size: 20rpx;
  line-height: 1.4;
  color: var(--page-text-muted);
}

.mall-page__footer {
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

.mall-page__cta {
  height: 92rpx;
  border-radius: 24rpx;
  font-size: 28rpx;
  font-weight: 800;
  line-height: 92rpx;
  border: none;
}

.mall-page__cta::after {
  border: none;
}
</style>
