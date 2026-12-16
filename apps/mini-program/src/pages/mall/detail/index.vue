<template>
  <view class="detail-page" :style="pageStyle">
    <view class="detail-page__header" :style="headerStyle">
      <view class="detail-page__header-inner" :style="headerInnerStyle">
        <view class="detail-page__header-left">
          <view class="detail-page__back" @tap="goBack">
            <AppIcon name="back" :size="30" :color="themeConfig.primaryColor" />
          </view>
          <text class="detail-page__brand">{{ brandText }}</text>
        </view>
      </view>
    </view>

    <scroll-view scroll-y class="detail-page__scroll">
      <view v-if="product" class="detail-page__content">
        <view class="detail-page__hero" :style="heroCardStyle">
          <swiper
            v-if="galleryImages.length > 0"
            class="detail-page__gallery"
            circular
            indicator-dots
            :indicator-color="indicatorColor"
            :indicator-active-color="themeConfig.primaryColor"
          >
            <swiper-item v-for="item in galleryImages" :key="item">
              <RemoteImage :src="item" class="detail-page__gallery-image" mode="aspectFill" />
            </swiper-item>
          </swiper>
          <view v-else class="detail-page__gallery detail-page__gallery--placeholder"></view>

          <view class="detail-page__hero-copy">
            <text class="detail-page__hero-kicker">{{ product.category?.name || '精选商品' }}</text>
            <text class="detail-page__hero-title">{{ product.name }}</text>
            <text class="detail-page__hero-subtitle">
              {{ product.subtitle || '继承当前店铺装修视觉的商品详情页。' }}
            </text>

            <view class="detail-page__price-row">
              <text class="detail-page__price-current">¥{{ formatMoney(product.price) }}</text>
              <text v-if="product.marketPrice" class="detail-page__price-market">¥{{ formatMoney(product.marketPrice) }}</text>
            </view>

            <view class="detail-page__chip-row">
              <view class="detail-page__chip">{{ product.type === 'PHYSICAL' ? '实物发货' : '虚拟权益' }}</view>
              <view class="detail-page__chip">库存 {{ product.stock }}</view>
              <view class="detail-page__chip">销量 {{ product.sales }}</view>
            </view>
          </view>
        </view>

        <view class="detail-page__stats">
          <view class="detail-page__stat" :style="cardStyle">
            <text class="detail-page__stat-label">商品状态</text>
            <text class="detail-page__stat-value">{{ Number(product.stock || 0) > 0 ? '可购买' : '暂时缺货' }}</text>
          </view>
          <view class="detail-page__stat" :style="cardStyle">
            <text class="detail-page__stat-label">评价数量</text>
            <text class="detail-page__stat-value">{{ reviewSummary.count || 0 }} 条</text>
          </view>
        </view>

        <view v-if="mallConfig.settings.orderNotice" class="detail-page__section" :style="cardStyle">
          <view class="detail-page__section-head">
            <text class="detail-page__section-title">下单须知</text>
            <text class="detail-page__section-tag">NOTICE</text>
          </view>
          <text class="detail-page__section-copy">{{ mallConfig.settings.orderNotice }}</text>
        </view>

        <view v-if="mallConfig.settings.afterSalePolicy" class="detail-page__section" :style="cardStyle">
          <view class="detail-page__section-head">
            <text class="detail-page__section-title">售后说明</text>
            <text class="detail-page__section-tag">SERVICE</text>
          </view>
          <text class="detail-page__section-copy">{{ mallConfig.settings.afterSalePolicy }}</text>
        </view>

        <view class="detail-page__section" :style="cardStyle">
          <view class="detail-page__section-head">
            <text class="detail-page__section-title">商品详情</text>
            <text class="detail-page__section-tag">DETAILS</text>
          </view>
          <text class="detail-page__section-copy">
            {{ product.detail || '商品详情正在持续完善中，后续会补充图文、规格和更多履约说明。' }}
          </text>
        </view>

        <view class="detail-page__section" :style="cardStyle">
          <view class="detail-page__section-head">
            <text class="detail-page__section-title">商品评价</text>
            <text class="detail-page__section-tag">
              {{ reviewSummary.count > 0 ? `${reviewSummary.averageRating.toFixed(1)} 分` : '暂无评价' }}
            </text>
          </view>

          <view v-if="reviews.length > 0" class="detail-page__review-list">
            <view v-for="item in reviews" :key="item.id" class="detail-page__review-card" :style="reviewCardStyle">
              <view class="detail-page__review-head">
                <text class="detail-page__review-name">{{ item.user?.nickname || '匿名用户' }}</text>
                <text class="detail-page__review-rating">{{ '★'.repeat(item.rating) }}</text>
              </view>
              <text class="detail-page__review-content">{{ item.content }}</text>
              <text class="detail-page__review-time">{{ item.createdAt.replace('T', ' ').slice(0, 16) }}</text>
              <view v-if="item.reply" class="detail-page__review-reply">
                <text class="detail-page__review-reply-label">商家回复</text>
                <text class="detail-page__review-reply-text">{{ item.reply }}</text>
              </view>
            </view>
          </view>

          <text v-else class="detail-page__section-copy">确认收货后可在订单详情页评价，审核通过后会展示在这里。</text>
        </view>
      </view>

      <view v-else-if="!loading" class="detail-page__empty" :style="cardStyle">
        <text class="detail-page__empty-title">商品不存在或暂未上架</text>
        <text class="detail-page__empty-desc">返回商城首页继续浏览其他商品。</text>
      </view>

      <view class="detail-page__safe-bottom"></view>
    </scroll-view>

    <view v-if="product" class="detail-page__footer" :style="footerStyle">
      <view class="detail-page__footer-copy">
        <text class="detail-page__footer-price">¥{{ formatMoney(product.price) }}</text>
        <text class="detail-page__footer-note">支持加入购物车和结算预览</text>
      </view>
      <view class="detail-page__footer-actions">
        <button class="detail-page__footer-btn detail-page__footer-btn--ghost" :style="ghostButtonStyle" @tap="handleAddToCart">
          加入购物车
        </button>
        <button class="detail-page__footer-btn" :style="primaryButtonStyle" @tap="handleBuyNow">
          立即购买
        </button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import RemoteImage from '@/components/remote-image.vue'
import { safeNavigateBack } from '@/utils/navigation'
import {
  addMallCartItem,
  getMallProductDetail,
  getMallProductReviews,
  getMallPublicConfig,
  type MallProduct,
  type MallProductReview,
  type MallPublicConfig,
} from '@/services/mall-service'

const fallbackTheme = {
  primaryColor: '#d7c690',
  secondaryColor: '#9f905e',
  storeName: 'TOPLEAD',
  isDark: true,
  bgColor: '#131313',
  surfaceColor: '#201f1f',
  textColor: '#e5e2e1',
  textMutedColor: '#969082',
}

const loading = ref(false)
const product = ref<MallProduct | null>(null)
const productId = ref(0)
const reviews = ref<MallProductReview[]>([])
const reviewSummary = ref({ count: 0, averageRating: 0 })
const themeConfig = ref({ ...fallbackTheme })
const mallConfig = ref<MallPublicConfig>({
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
    primaryColor: fallbackTheme.primaryColor,
    secondaryColor: fallbackTheme.secondaryColor,
    backgroundColor: fallbackTheme.bgColor,
    isDark: true,
  },
})

const tenantId = computed(() => Number(uni.getStorageSync('tenantId') || '1'))

const pageStyle = computed(() => ({
  background: themeConfig.value.isDark
    ? `linear-gradient(180deg, ${themeConfig.value.bgColor} 0%, ${themeConfig.value.surfaceColor} 100%)`
    : 'linear-gradient(180deg, #f8f9fa 0%, #f3f4f5 100%)',
  '--page-bg': themeConfig.value.bgColor,
  '--page-surface': themeConfig.value.surfaceColor,
  '--page-text': themeConfig.value.textColor,
  '--page-text-muted': themeConfig.value.textMutedColor,
  '--page-primary': themeConfig.value.primaryColor,
  '--page-secondary': themeConfig.value.secondaryColor,
}))

const headerStyle = computed(() => ({
  background: themeConfig.value.isDark ? 'rgba(19, 19, 19, 0.92)' : 'rgba(248, 249, 250, 0.92)',
  borderBottom: `1rpx solid ${themeConfig.value.isDark ? 'rgba(75, 70, 59, 0.18)' : 'rgba(139, 107, 78, 0.12)'}`,
}))

const headerInnerStyle = computed(() => {
  const statusBarHeight = uni.getSystemInfoSync().statusBarHeight || 0
  return {
    paddingTop: `${statusBarHeight + 18}px`,
    minHeight: `${statusBarHeight + 62}px`,
  }
})

const cardStyle = computed(() => ({
  background: themeConfig.value.surfaceColor,
  border: `1rpx solid ${themeConfig.value.isDark ? 'rgba(75, 70, 59, 0.18)' : 'rgba(139, 107, 78, 0.14)'}`,
  boxShadow: themeConfig.value.isDark ? '0 16rpx 64rpx rgba(0, 0, 0, 0.26)' : '0 14rpx 40rpx rgba(122, 93, 63, 0.10)',
}))

const heroCardStyle = computed(() => ({
  boxShadow: themeConfig.value.isDark ? '0 16rpx 64rpx rgba(0, 0, 0, 0.26)' : '0 14rpx 40rpx rgba(122, 93, 63, 0.10)',
}))

const reviewCardStyle = computed(() => ({
  background: themeConfig.value.isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(139, 107, 78, 0.05)',
}))

const footerStyle = computed(() => ({
  background: themeConfig.value.isDark
    ? 'linear-gradient(180deg, rgba(19, 19, 19, 0) 0%, rgba(19, 19, 19, 0.96) 44%)'
    : 'linear-gradient(180deg, rgba(248, 249, 250, 0) 0%, rgba(248, 249, 250, 0.98) 44%)',
}))

const primaryButtonStyle = computed(() => ({
  background: `linear-gradient(135deg, ${themeConfig.value.primaryColor} 0%, ${themeConfig.value.secondaryColor} 100%)`,
  color: themeConfig.value.isDark ? '#231b00' : '#ffffff',
  boxShadow: `0 20rpx 40rpx ${withAlpha(themeConfig.value.primaryColor, 0.2)}`,
}))

const ghostButtonStyle = computed(() => ({
  background: themeConfig.value.surfaceColor,
  color: themeConfig.value.textColor,
  border: `1rpx solid ${themeConfig.value.isDark ? 'rgba(75, 70, 59, 0.18)' : 'rgba(139, 107, 78, 0.14)'}`,
}))

const galleryImages = computed(() => {
  if (product.value?.images?.length) {
    return product.value.images
  }
  if (product.value?.cover) {
    return [product.value.cover]
  }
  return []
})

const indicatorColor = computed(() => (themeConfig.value.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.18)'))

const brandText = computed(() => {
  const storeName = String(themeConfig.value.storeName || 'TOPLEAD')
  return storeName.includes('健身') ? `${storeName} 商城` : `${storeName} 健身商城`
})

const formatMoney = (value?: number | null) => Number(value || 0).toFixed(2)

function withAlpha(color: string, alpha: number) {
  const normalized = String(color || '').trim()
  if (normalized.startsWith('rgba(') || normalized.startsWith('rgb(')) return normalized
  if (!normalized.startsWith('#')) return normalized

  let hex = normalized.slice(1)
  if (hex.length === 3) hex = hex.split('').map((char) => char + char).join('')
  if (hex.length !== 6) return normalized

  const red = Number.parseInt(hex.slice(0, 2), 16)
  const green = Number.parseInt(hex.slice(2, 4), 16)
  const blue = Number.parseInt(hex.slice(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

const hydrateTheme = (source?: Partial<MallPublicConfig['theme']>) => {
  try {
    const raw = uni.getStorageSync('themeConfig')
    if (raw) {
      const cached = typeof raw === 'string' ? JSON.parse(raw) : raw
      const isDark = cached.isDark !== false
      themeConfig.value = {
        primaryColor: cached.primaryColor || fallbackTheme.primaryColor,
        secondaryColor: cached.secondaryColor || fallbackTheme.secondaryColor,
        storeName: cached.storeName || fallbackTheme.storeName,
        isDark,
        bgColor: isDark ? '#131313' : (cached.bgColor || '#f5f0e8'),
        surfaceColor: isDark ? '#201f1f' : '#fffdf7',
        textColor: isDark ? '#e5e2e1' : '#1a1814',
        textMutedColor: isDark ? '#969082' : '#8c7b5e',
      }
    }
  } catch {}

  if (source) {
    const isDark = source.isDark !== false
    themeConfig.value = {
      primaryColor: source.primaryColor || themeConfig.value.primaryColor,
      secondaryColor: source.secondaryColor || themeConfig.value.secondaryColor,
      storeName: source.storeName || themeConfig.value.storeName,
      isDark,
      bgColor: isDark ? '#131313' : (source.backgroundColor || '#f5f0e8'),
      surfaceColor: isDark ? '#201f1f' : '#fffdf7',
      textColor: isDark ? '#e5e2e1' : '#1a1814',
      textMutedColor: isDark ? '#969082' : '#8c7b5e',
    }
  }
}

const loadDetail = async () => {
  if (!productId.value) return

  loading.value = true
  hydrateTheme()
  try {
    const [config, detail] = await Promise.all([
      getMallPublicConfig(tenantId.value),
      getMallProductDetail(tenantId.value, productId.value),
    ])
    mallConfig.value = config
    hydrateTheme(config.theme)
    product.value = detail
    if (detail?.id) {
      const reviewPayload = await getMallProductReviews(tenantId.value, detail.id)
      reviews.value = reviewPayload.list
      reviewSummary.value = reviewPayload.summary
    }
  } catch {
    product.value = null
    reviews.value = []
    reviewSummary.value = { count: 0, averageRating: 0 }
  } finally {
    loading.value = false
  }
}

const goBack = () => safeNavigateBack('/pages/mall/index')

const handleAddToCart = async () => {
  if (!product.value?.skuId) {
    uni.showToast({ title: '商品规格不可用', icon: 'none' })
    return
  }

  if (Number(product.value.stock || 0) < 1) {
    uni.showToast({ title: '库存不足', icon: 'none' })
    return
  }

  try {
    await addMallCartItem({
      productId: product.value.id,
      skuId: product.value.skuId,
      quantity: 1,
      selected: true,
    })
    uni.showToast({ title: '已加入购物车', icon: 'success' })
  } catch (error: any) {
    uni.showToast({ title: error?.message || '加入购物车失败', icon: 'none' })
  }
}

const handleBuyNow = () => {
  if (!product.value?.skuId) {
    uni.showToast({ title: '商品规格不可用', icon: 'none' })
    return
  }
  if (Number(product.value.stock || 0) < 1) {
    uni.showToast({ title: '库存不足', icon: 'none' })
    return
  }
  uni.navigateTo({
    url: `/pages/mall/checkout/index?productId=${product.value.id}&skuId=${product.value.skuId}&quantity=1`,
  })
}

onLoad((options) => {
  productId.value = Number(options?.id || '0')
  loadDetail()
})
</script>

<style lang="scss" scoped>
.detail-page {
  min-height: 100vh;
  color: var(--page-text);

  &__header {
    position: sticky;
    top: 0;
    z-index: 30;
    backdrop-filter: blur(24rpx);
    -webkit-backdrop-filter: blur(24rpx);
  }

  &__header-inner {
    min-height: 112rpx;
    padding: 18rpx 28rpx 22rpx;
    display: flex;
    align-items: center;
  }

  &__header-left {
    display: flex;
    align-items: center;
    gap: 18rpx;
    min-width: 0;
  }

  &__back {
    width: 60rpx;
    height: 60rpx;
    border-radius: 999rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.04);
    flex-shrink: 0;
  }

  &__brand {
    font-size: 28rpx;
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__scroll {
    height: 100vh;
  }

  &__content {
    padding: 24rpx 24rpx calc(180rpx + env(safe-area-inset-bottom));
  }

  &__hero,
  &__stat,
  &__section,
  &__empty {
    border-radius: 30rpx;
  }

  &__hero {
    overflow: hidden;
    background: var(--page-surface);
  }

  &__gallery {
    width: 100%;
    height: 620rpx;
    background: linear-gradient(135deg, rgba(215, 198, 144, 0.14), rgba(159, 144, 94, 0.36));
  }

  &__gallery--placeholder {
    display: block;
  }

  &__gallery-image {
    width: 100%;
    height: 100%;
  }

  &__hero-copy {
    padding: 30rpx;
  }

  &__hero-kicker {
    display: block;
    font-size: 20rpx;
    letter-spacing: 3rpx;
    color: var(--page-primary);
  }

  &__hero-title {
    display: block;
    margin-top: 12rpx;
    font-size: 42rpx;
    line-height: 1.2;
    font-weight: 900;
  }

  &__hero-subtitle,
  &__section-copy,
  &__empty-desc {
    display: block;
    margin-top: 14rpx;
    font-size: 24rpx;
    line-height: 1.8;
    color: var(--page-text-muted);
  }

  &__price-row {
    display: flex;
    align-items: baseline;
    gap: 16rpx;
    margin-top: 22rpx;
  }

  &__price-current {
    font-size: 44rpx;
    font-weight: 900;
    color: var(--page-primary);
  }

  &__price-market {
    font-size: 24rpx;
    color: var(--page-text-muted);
    text-decoration: line-through;
  }

  &__chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: 14rpx;
    margin-top: 22rpx;
  }

  &__chip {
    padding: 12rpx 20rpx;
    border-radius: 999rpx;
    font-size: 22rpx;
    color: var(--page-text-muted);
    background: rgba(255, 255, 255, 0.04);
  }

  &__stats {
    margin-top: 18rpx;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18rpx;
  }

  &__stat {
    min-height: 160rpx;
    padding: 26rpx 24rpx;
  }

  &__stat-label {
    display: block;
    font-size: 20rpx;
    color: var(--page-text-muted);
  }

  &__stat-value {
    display: block;
    margin-top: 16rpx;
    font-size: 32rpx;
    font-weight: 800;
  }

  &__section,
  &__empty {
    margin-top: 18rpx;
    padding: 28rpx 24rpx;
  }

  &__section-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 20rpx;
    margin-bottom: 18rpx;
  }

  &__section-title,
  &__empty-title {
    font-size: 30rpx;
    font-weight: 800;
  }

  &__section-tag {
    font-size: 18rpx;
    letter-spacing: 3rpx;
    color: var(--page-primary);
  }

  &__review-list {
    display: flex;
    flex-direction: column;
    gap: 18rpx;
  }

  &__review-card {
    padding: 24rpx;
    border-radius: 24rpx;
  }

  &__review-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
  }

  &__review-name {
    font-size: 24rpx;
    font-weight: 700;
  }

  &__review-rating {
    font-size: 22rpx;
    color: var(--page-primary);
  }

  &__review-content,
  &__review-time,
  &__review-reply-label,
  &__review-reply-text {
    display: block;
  }

  &__review-content {
    margin-top: 14rpx;
    font-size: 24rpx;
    line-height: 1.7;
  }

  &__review-time,
  &__review-reply-label,
  &__review-reply-text {
    margin-top: 10rpx;
    font-size: 22rpx;
    color: var(--page-text-muted);
  }

  &__review-reply {
    margin-top: 14rpx;
    padding-top: 14rpx;
    border-top: 1rpx solid rgba(255, 255, 255, 0.08);
  }

  &__safe-bottom {
    height: 20rpx;
  }

  &__footer {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 20;
    padding: 28rpx 24rpx calc(28rpx + env(safe-area-inset-bottom));
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18rpx;
  }

  &__footer-copy {
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8rpx;
  }

  &__footer-price {
    font-size: 38rpx;
    font-weight: 900;
    color: var(--page-primary);
  }

  &__footer-note {
    font-size: 22rpx;
    color: var(--page-text-muted);
  }

  &__footer-actions {
    display: flex;
    gap: 14rpx;
  }

  &__footer-btn {
    min-width: 196rpx;
    height: 88rpx;
    padding: 0 28rpx;
    border-radius: 999rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 26rpx;
    font-weight: 800;
    border: none;

    &::after {
      border: none;
    }
  }
}
</style>
