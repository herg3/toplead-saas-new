<template>
  <view class="order-detail-page" :style="pageStyle">
    <view class="order-detail-page__header" :style="headerStyle">
      <view class="order-detail-page__header-inner" :style="headerInnerStyle">
        <view class="order-detail-page__header-left">
          <view class="order-detail-page__back" @tap="goBack">
            <AppIcon name="back" :size="30" :color="tc.primaryColor" />
          </view>
          <text class="order-detail-page__brand">{{ brandText }}</text>
        </view>

        <view class="order-detail-page__header-action" @tap="loadDetail(true)">
          <AppIcon name="refresh" :size="26" :color="tc.primaryColor" />
        </view>
      </view>
    </view>

    <LoadingSpinner
      v-if="loading && !order"
      class="order-detail-page__loading"
      text="正在加载订单详情..."
      :color="tc.primaryColor"
    />

    <scroll-view v-else-if="order" scroll-y class="order-detail-page__scroll">
      <view class="order-detail-page__content">
        <view class="order-detail-page__hero" :style="heroStyle">
          <view class="order-detail-page__hero-copy">
            <text class="order-detail-page__hero-status">{{ getStatusText(order.status) }}</text>
            <text class="order-detail-page__hero-no">{{ order.orderNo }}</text>
            <text class="order-detail-page__hero-desc">{{ formatDateTime(order.createdAt) }}</text>
          </view>
          <text class="order-detail-page__hero-amount">¥{{ formatMoney(order.payAmount) }}</text>
        </view>

        <view class="order-detail-page__section" :style="cardStyle" v-if="order.address">
          <text class="order-detail-page__section-title">收货信息</text>
          <text class="order-detail-page__section-main">{{ order.address.receiverName }} {{ order.address.phone }}</text>
          <text class="order-detail-page__section-desc">{{ order.address.fullAddress || formatAddress(order.address) }}</text>
        </view>

        <view class="order-detail-page__section" :style="cardStyle" v-if="order.shipment">
          <text class="order-detail-page__section-title">物流信息</text>
          <text class="order-detail-page__section-main">{{ order.shipment.company }} / {{ order.shipment.trackingNo }}</text>
          <text class="order-detail-page__section-desc">{{ order.shipment.remark || '暂无备注' }}</text>
          <text class="order-detail-page__section-desc">发货时间：{{ formatDateTime(order.shipment.shippedAt) }}</text>
        </view>

        <view class="order-detail-page__section" :style="cardStyle">
          <text class="order-detail-page__section-title">商品明细</text>
          <view
            v-for="item in order.items"
            :key="item.id"
            class="order-item"
          >
            <RemoteImage v-if="item.cover" :src="item.cover" class="order-item__cover" mode="aspectFill" />
            <view v-else class="order-item__cover order-item__cover--placeholder"></view>

            <view class="order-item__body">
              <text class="order-item__name">{{ item.productName }}</text>
              <text class="order-item__sku">{{ item.skuName || '默认规格' }}</text>

              <view v-if="item.review" class="order-item__review-chip">{{ reviewStatusText(item.review.status) }}</view>

              <view v-if="item.review?.reply" class="order-item__reply">
                <text class="order-item__reply-label">商家回复</text>
                <text class="order-item__reply-text">{{ item.review.reply }}</text>
              </view>
            </view>

            <view class="order-item__side">
              <text class="order-item__price">¥{{ formatMoney(item.price) }}</text>
              <text class="order-item__qty">x{{ item.quantity }}</text>
              <view
                v-if="order.status === 'COMPLETED' && !item.review"
                class="order-item__action"
                @tap="openReviewPopup(item)"
              >
                去评价
              </view>
            </view>
          </view>
        </view>

        <view class="order-detail-page__section" :style="cardStyle">
          <text class="order-detail-page__section-title">金额信息</text>
          <view class="order-detail-page__amount-row"><text>商品金额</text><text>¥{{ formatMoney(order.totalAmount) }}</text></view>
          <view class="order-detail-page__amount-row"><text>运费</text><text>¥{{ formatMoney(order.freightAmount) }}</text></view>
          <view class="order-detail-page__amount-row"><text>优惠</text><text>-¥{{ formatMoney(order.discountAmount) }}</text></view>
          <view class="order-detail-page__amount-row" v-if="order.couponDiscountAmount > 0">
            <text>优惠券抵扣 {{ order.couponCode || '' }}</text>
            <text>-¥{{ formatMoney(order.couponDiscountAmount) }}</text>
          </view>
          <view class="order-detail-page__amount-row" v-if="order.pointDiscountAmount > 0">
            <text>积分抵扣</text>
            <text>-¥{{ formatMoney(order.pointDiscountAmount) }}</text>
          </view>
          <view class="order-detail-page__amount-row" v-if="order.pointsUsed > 0">
            <text>已用积分</text>
            <text>{{ order.pointsUsed }}</text>
          </view>
          <view class="order-detail-page__amount-row" v-if="order.pointReward > 0">
            <text>奖励积分</text>
            <text>{{ order.status === 'COMPLETED' ? `+${order.pointReward}` : `待收货后 +${order.pointReward}` }}</text>
          </view>
          <view class="order-detail-page__amount-row order-detail-page__amount-row--strong">
            <text>应付金额</text>
            <text>¥{{ formatMoney(order.payAmount) }}</text>
          </view>
        </view>

        <view class="order-detail-page__section" :style="cardStyle">
          <text class="order-detail-page__section-title">订单信息</text>
          <text class="order-detail-page__section-desc">下单时间：{{ formatDateTime(order.createdAt) }}</text>
          <text class="order-detail-page__section-desc">支付时间：{{ formatDateTime(order.paidAt) }}</text>
          <text class="order-detail-page__section-desc" v-if="order.closedAt">关闭时间：{{ formatDateTime(order.closedAt) }}</text>
          <text class="order-detail-page__section-desc" v-if="order.remark">买家备注：{{ order.remark }}</text>
        </view>
      </view>
    </scroll-view>

    <view v-else class="order-detail-page__empty" :style="emptyCardStyle">
      <EmptyState
        icon="□"
        title="订单不存在"
        subtitle="当前订单可能已删除，或你没有查看权限。"
      />
    </view>

    <view v-if="order?.status === 'PENDING_PAYMENT' || order?.status === 'SHIPPED'" class="order-detail-page__footer" :style="footerStyle">
      <view class="order-detail-page__summary">
        <text class="order-detail-page__summary-label">应付金额</text>
        <text class="order-detail-page__summary-price">¥{{ formatMoney(order.payAmount) }}</text>
      </view>
      <button
        class="order-detail-page__cta"
        :style="ctaStyle"
        @tap="order?.status === 'PENDING_PAYMENT' ? payOrder() : confirmReceipt()"
      >
        {{ order?.status === 'PENDING_PAYMENT' ? '继续支付' : '确认收货' }}
      </button>
    </view>

    <view v-if="reviewPopupVisible && currentReviewItem" class="review-popup" @tap="closeReviewPopup">
      <view class="review-popup__panel" :style="popupStyle" @tap.stop>
        <text class="review-popup__title">商品评价</text>
        <text class="review-popup__subtitle">{{ currentReviewItem.productName }}</text>

        <view class="review-popup__stars">
          <view
            v-for="star in 5"
            :key="star"
            class="review-popup__star"
            :style="{ color: reviewForm.rating >= star ? tc.primaryColor : withAlpha(tc.primaryColor, 0.26) }"
            @tap="reviewForm.rating = star"
          >
            ★
          </view>
        </view>

        <textarea
          v-model="reviewForm.content"
          class="review-popup__textarea"
          maxlength="300"
          placeholder="说说商品和服务体验"
        />

        <view class="review-popup__actions">
          <button class="review-popup__button review-popup__button--ghost" :style="ghostButtonStyle" @tap="closeReviewPopup">
            取消
          </button>
          <button class="review-popup__button" :style="primaryButtonStyle" @tap="submitReview">
            提交评价
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { storeToRefs } from 'pinia'
import AppIcon from '@/components/AppIcon.vue'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import RemoteImage from '@/components/remote-image.vue'
import {
  confirmReceiptMallOrder,
  createMallOrderReview,
  getMallOrderDetail,
  mockPayMallOrder,
  type MallAddress,
  type MallOrder,
} from '@/services/mall-service'
import { useThemeStore } from '@/store/theme'
import { safeNavigateBack } from '@/utils/navigation'
import { resolveThemeConfig } from '@/utils/theme-config'

const themeStore = useThemeStore()
const { themeConfig } = storeToRefs(themeStore)
const tc = computed(() => resolveThemeConfig(themeConfig.value as any))

const orderId = ref(0)
const order = ref<MallOrder | null>(null)
const loading = ref(false)
const reviewPopupVisible = ref(false)
const currentReviewItem = ref<MallOrder['items'][number] | null>(null)
const reviewForm = ref({
  rating: 5,
  content: '',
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

const heroStyle = computed(() => ({
  background: `linear-gradient(135deg, ${withAlpha(tc.value.primaryColor, tc.value.isDark ? 0.84 : 0.92)} 0%, ${withAlpha(tc.value.secondaryColor, tc.value.isDark ? 0.84 : 0.96)} 100%)`,
}))

const cardStyle = computed(() => ({
  background: tc.value.surfaceColor,
  border: `1rpx solid ${tc.value.outlineColor}`,
  boxShadow: tc.value.cardShadow,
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

const popupStyle = computed(() => ({
  background: tc.value.surfaceColor,
  borderTop: `1rpx solid ${tc.value.outlineColor}`,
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

const ctaStyle = computed(() => ({
  background: `linear-gradient(135deg, ${tc.value.primaryColor} 0%, ${tc.value.secondaryColor} 100%)`,
  color: tc.value.isDark ? '#231b00' : '#ffffff',
  boxShadow: `0 20rpx 40rpx ${withAlpha(tc.value.primaryColor, 0.22)}`,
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

function formatDateTime(value?: string | null) {
  return !value ? '-' : value.replace('T', ' ').slice(0, 16)
}

function formatAddress(address?: MallAddress | null) {
  return address ? `${address.province}${address.city}${address.district}${address.detail}` : '-'
}

function getStatusText(status: string) {
  return {
    PENDING_PAYMENT: '待支付',
    PAID: '已支付',
    SHIPPED: '已发货',
    CLOSED: '已关闭',
    COMPLETED: '已完成',
  }[status] || status
}

function reviewStatusText(status?: number) {
  return ({ 0: '待审核', 1: '已展示', 2: '未通过' }[Number(status)] || '已评价')
}

async function loadDetail(showToast = false) {
  if (!orderId.value) return
  loading.value = true
  try {
    order.value = await getMallOrderDetail(orderId.value)
    if (showToast) {
      uni.showToast({ title: '订单详情已刷新', icon: 'none' })
    }
  } catch (error: any) {
    order.value = null
    uni.showToast({ title: error?.message || '加载订单失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function payOrder() {
  if (!order.value) return
  try {
    await mockPayMallOrder(order.value.id)
    uni.showToast({ title: '支付成功', icon: 'success' })
    await loadDetail()
  } catch (error: any) {
    uni.showToast({ title: error?.message || '支付失败', icon: 'none' })
  }
}

async function confirmReceipt() {
  if (!order.value) return
  try {
    await confirmReceiptMallOrder(order.value.id)
    uni.showToast({ title: '已确认收货', icon: 'success' })
    await loadDetail()
  } catch (error: any) {
    uni.showToast({ title: error?.message || '确认收货失败', icon: 'none' })
  }
}

function openReviewPopup(item: MallOrder['items'][number]) {
  currentReviewItem.value = item
  reviewForm.value = {
    rating: 5,
    content: '',
  }
  reviewPopupVisible.value = true
}

function closeReviewPopup() {
  reviewPopupVisible.value = false
  currentReviewItem.value = null
}

async function submitReview() {
  if (!order.value || !currentReviewItem.value) return
  if (!reviewForm.value.content.trim()) {
    uni.showToast({ title: '请填写评价内容', icon: 'none' })
    return
  }

  try {
    await createMallOrderReview(order.value.id, {
      orderItemId: currentReviewItem.value.id,
      rating: reviewForm.value.rating,
      content: reviewForm.value.content.trim(),
    })
    uni.showToast({ title: '评价已提交，待审核', icon: 'success' })
    closeReviewPopup()
    await loadDetail()
  } catch (error: any) {
    uni.showToast({ title: error?.message || '提交评价失败', icon: 'none' })
  }
}

function goBack() {
  safeNavigateBack('/pages/mall/orders/index')
}

onLoad((options) => {
  orderId.value = Number(options?.id || 0)
})

onShow(() => {
  loadDetail()
})
</script>

<style lang="scss" scoped>
.order-detail-page {
  min-height: 100vh;
  color: var(--page-text);
}

.order-detail-page__header {
  position: sticky;
  top: 0;
  z-index: 40;
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
}

.order-detail-page__header-inner {
  min-height: 112rpx;
  padding: 18rpx 24rpx 18rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}

.order-detail-page__header-left {
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.order-detail-page__back,
.order-detail-page__header-action {
  width: 56rpx;
  height: 56rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.order-detail-page__brand {
  font-size: 30rpx;
  line-height: 1.1;
  font-weight: 600;
  color: var(--page-primary);
}

.order-detail-page__loading,
.order-detail-page__empty {
  margin: 32rpx 24rpx 0;
}

.order-detail-page__scroll {
  height: 100vh;
}

.order-detail-page__content {
  padding: 28rpx 24rpx calc(188rpx + env(safe-area-inset-bottom));
}

.order-detail-page__hero {
  padding: 32rpx 28rpx;
  border-radius: 32rpx;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16rpx;
}

.order-detail-page__hero-copy {
  flex: 1;
  min-width: 0;
}

.order-detail-page__hero-status {
  display: block;
  font-size: 22rpx;
  line-height: 1;
  font-weight: 800;
  letter-spacing: 2rpx;
  color: rgba(255, 248, 239, 0.76);
}

.order-detail-page__hero-no {
  display: block;
  margin-top: 14rpx;
  font-size: 34rpx;
  line-height: 1.3;
  font-weight: 800;
  color: #fff8ef;
}

.order-detail-page__hero-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: rgba(255, 248, 239, 0.84);
}

.order-detail-page__hero-amount {
  font-size: 42rpx;
  line-height: 1;
  font-weight: 900;
  color: #fff8ef;
  flex-shrink: 0;
}

.order-detail-page__section {
  margin-top: 22rpx;
  padding: 28rpx 24rpx;
  border-radius: 28rpx;
}

.order-detail-page__section-title {
  display: block;
  margin-bottom: 14rpx;
  font-size: 30rpx;
  line-height: 1.2;
  font-weight: 800;
  color: var(--page-text);
}

.order-detail-page__section-main {
  display: block;
  font-size: 26rpx;
  line-height: 1.6;
  color: var(--page-text);
}

.order-detail-page__section-desc {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  line-height: 1.7;
  color: var(--page-text-secondary);
}

.order-item {
  display: flex;
  gap: 16rpx;
}

.order-item + .order-item {
  margin-top: 18rpx;
}

.order-item__cover {
  width: 120rpx;
  height: 120rpx;
  border-radius: 18rpx;
  flex-shrink: 0;
}

.order-item__cover--placeholder {
  background: linear-gradient(135deg, rgba(215, 198, 144, 0.14), rgba(159, 144, 94, 0.36));
}

.order-item__body {
  flex: 1;
}

.order-item__name {
  display: block;
  font-size: 28rpx;
  line-height: 1.45;
  font-weight: 700;
  color: var(--page-text);
}

.order-item__sku,
.order-item__qty,
.order-item__reply-label,
.order-item__reply-text {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--page-text-secondary);
}

.order-item__side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8rpx;
}

.order-item__price,
.order-detail-page__summary-price {
  font-size: 26rpx;
  line-height: 1.4;
  font-weight: 800;
  color: var(--page-primary);
}

.order-item__action,
.order-item__review-chip {
  margin-top: 10rpx;
  padding: 10rpx 18rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
  line-height: 1;
}

.order-item__action {
  color: #201b13;
  background: linear-gradient(135deg, #d7c690 0%, #9f905e 100%);
}

.order-item__review-chip {
  display: inline-flex;
  align-items: center;
  color: var(--page-primary);
  background: rgba(215, 198, 144, 0.12);
}

.order-item__reply {
  margin-top: 12rpx;
  padding: 14rpx 18rpx;
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.04);
}

.order-detail-page__amount-row {
  display: flex;
  justify-content: space-between;
  gap: 16rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--page-text-secondary);
}

.order-detail-page__amount-row + .order-detail-page__amount-row {
  margin-top: 12rpx;
}

.order-detail-page__amount-row--strong {
  font-weight: 800;
  color: var(--page-text);
}

.order-detail-page__footer {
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

.order-detail-page__summary {
  flex: 1;
  min-width: 0;
  padding: 18rpx 20rpx;
  border-radius: 24rpx;
  background: var(--page-surface);
  border: 1rpx solid var(--page-outline);
}

.order-detail-page__summary-label {
  display: block;
  font-size: 22rpx;
  line-height: 1.4;
  color: var(--page-text-secondary);
}

.order-detail-page__summary-price {
  display: block;
  margin-top: 8rpx;
}

.order-detail-page__cta,
.review-popup__button {
  min-width: 232rpx;
  height: 92rpx;
  padding: 0 26rpx;
  border-radius: 24rpx;
  font-size: 28rpx;
  font-weight: 800;
  line-height: 92rpx;
  border: none;
}

.order-detail-page__cta::after,
.review-popup__button::after {
  border: none;
}

.review-popup {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.56);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 80;
}

.review-popup__panel {
  width: 100%;
  padding: 32rpx 28rpx calc(32rpx + env(safe-area-inset-bottom));
  border-radius: 36rpx 36rpx 0 0;
}

.review-popup__title {
  display: block;
  font-size: 32rpx;
  line-height: 1.2;
  font-weight: 800;
  color: var(--page-text);
}

.review-popup__subtitle {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--page-text-secondary);
}

.review-popup__stars {
  display: flex;
  gap: 18rpx;
  margin-top: 24rpx;
}

.review-popup__star {
  font-size: 44rpx;
  line-height: 1;
}

.review-popup__textarea {
  width: 100%;
  min-height: 220rpx;
  margin-top: 24rpx;
  padding: 24rpx;
  border-radius: 24rpx;
  background: rgba(255, 255, 255, 0.04);
  box-sizing: border-box;
  color: var(--page-text);
}

.review-popup__actions {
  display: flex;
  gap: 16rpx;
  margin-top: 24rpx;
}

.review-popup__button {
  flex: 1;
  min-width: 0;
}
</style>
