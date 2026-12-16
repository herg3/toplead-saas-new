<template>
  <view class="checkout-page" :style="pageStyle">
    <view class="top-nav">
      <view class="nav-inner">
        <view class="nav-back" @tap="goBack">
          <AppIcon name="back" :size="36" color="var(--text-color)" />
        </view>
        <text class="nav-title">确认订单</text>
        <view class="nav-slot"></view>
      </view>
    </view>

    <scroll-view scroll-y class="scroll-area">
      <view class="checkout-content">
      <view class="checkout-hero">
        <text class="checkout-hero__kicker">CHECKOUT</text>
        <text class="checkout-hero__title">确认订单</text>
        <text class="checkout-hero__desc">核对商品、地址和优惠后完成模拟支付。</text>
      </view>

      <view class="section-card">
        <view class="section-head">
          <text class="section-title">收货地址</text>
          <text class="section-action" @tap="openAddressPopup()">新增地址</text>
        </view>

        <view v-if="addresses.length > 0" class="address-list">
          <view
            v-for="item in addresses"
            :key="item.id"
            class="address-card"
            :class="{ 'address-card--active': selectedAddressId === item.id }"
            @tap="selectAddress(item.id)"
          >
            <view class="address-main">
              <text class="address-name">{{ item.receiverName }} {{ item.phone }}</text>
              <text class="address-detail">{{ item.fullAddress }}</text>
            </view>
            <view class="address-side">
              <text v-if="item.isDefault" class="address-tag">默认</text>
              <text class="address-link" @tap.stop="openAddressPopup(item)">编辑</text>
            </view>
          </view>
        </view>

        <view v-else class="address-empty">
          <text>还没有收货地址，请先添加。</text>
        </view>
      </view>

      <view class="section-card" v-if="preview">
        <view class="section-head">
          <text class="section-title">商品清单</text>
          <text class="section-sub">{{ preview.items.length }} 件商品</text>
        </view>

        <view class="product-list">
          <view v-for="item in preview.items" :key="item.cartItemId" class="product-row">
            <RemoteImage
              v-if="item.cover"
              :src="item.cover"
              class="product-cover"
              mode="aspectFill"
              fallback="/static/placeholder.png"
            />
            <view v-else class="product-cover product-cover--placeholder"></view>
            <view class="product-info">
              <text class="product-name">{{ item.productName }}</text>
              <text class="product-sku">{{ item.skuName }}</text>
            </view>
            <view class="product-side">
              <text class="product-price">￥{{ formatMoney(item.price) }}</text>
              <text class="product-qty">x{{ item.quantity }}</text>
            </view>
          </view>
        </view>
      </view>

      <view class="section-card" v-if="preview">
        <view class="section-head">
          <text class="section-title">优惠与积分</text>
          <text class="section-sub">100 积分抵 1 元</text>
        </view>

        <view v-if="couponOptions.length > 0" class="coupon-list">
          <view
            v-for="item in couponOptions"
            :key="item.id"
            class="coupon-card"
            :class="{ 'coupon-card--active': selectedCouponId === item.id, 'coupon-card--disabled': !item.usable }"
            @tap="toggleCoupon(item)"
          >
            <view class="coupon-main">
              <text class="coupon-title">{{ formatCouponLabel(item) }}</text>
              <text class="coupon-desc">{{ item.description || '商城订单可用' }}</text>
              <text v-if="Number(item.minOrderAmount || 0) > 0" class="coupon-threshold">满￥{{ formatMoney(item.minOrderAmount) }} 可用</text>
            </view>
            <text class="coupon-state" :class="{ 'coupon-state--active': item.usable, 'coupon-state--disabled': !item.usable }">
              {{ !item.usable ? '未达门槛' : (selectedCouponId === item.id ? '已选择' : '可使用') }}
            </text>
          </view>
        </view>

        <view v-else class="address-empty">
          <text>暂无可用优惠券</text>
        </view>

        <view class="points-row">
          <view class="points-copy">
            <text class="section-title section-title--small">积分抵扣</text>
            <text class="section-sub">当前可用 {{ pointsBalance }} 积分</text>
            <text class="section-sub">本单最多可用 {{ maxUsablePoints }} 积分，抵扣 ￥{{ formatMoney(maxPointDiscountAmount) }}</text>
          </view>
          <view class="points-input-wrap">
            <input
              class="points-input"
              type="number"
              :value="String(usePoints || '')"
              placeholder="输入积分"
              @input="handlePointsInput"
              @blur="applyPoints"
            />
            <text class="section-action" @tap="useAllPoints">全部使用</text>
          </view>
        </view>
      </view>

      <view class="section-card">
        <text class="section-title">订单备注</text>
        <textarea v-model="remark" class="remark-input" maxlength="200" placeholder="给商家留言，选填" />
      </view>

      <view class="section-card" v-if="preview">
        <text class="section-title">费用明细</text>
        <view class="amount-row">
          <text>商品金额</text>
          <text>￥{{ formatMoney(preview.totalAmount) }}</text>
        </view>
        <view class="amount-row">
          <text>运费</text>
          <text>￥{{ formatMoney(preview.freightAmount) }}</text>
        </view>
        <view class="amount-row">
          <text>优惠合计</text>
          <text>-￥{{ formatMoney(preview.discountAmount) }}</text>
        </view>
        <view v-if="preview.couponDiscountAmount > 0" class="amount-row amount-row--sub">
          <text>优惠券抵扣</text>
          <text>-￥{{ formatMoney(preview.couponDiscountAmount) }}</text>
        </view>
        <view v-if="preview.pointDiscountAmount > 0" class="amount-row amount-row--sub">
          <text>积分抵扣</text>
          <text>-￥{{ formatMoney(preview.pointDiscountAmount) }}</text>
        </view>
        <view v-if="preview.pointsUsed > 0" class="amount-row amount-row--sub">
          <text>已用积分</text>
          <text>{{ preview.pointsUsed }}</text>
        </view>
      </view>

      <view class="safe-bottom"></view>
      </view>
    </scroll-view>

    <view class="bottom-bar">
      <view class="bottom-summary">
        <text class="summary-label">应付金额</text>
        <text class="summary-price">￥{{ formatMoney(preview?.payAmount) }}</text>
      </view>
      <view class="submit-btn" :class="{ 'submit-btn--disabled': !preview }" @tap="submitOrder">
        <text>{{ preview ? '模拟支付' : '请先补全订单' }}</text>
      </view>
    </view>

    <view v-if="addressPopupVisible" class="popup-mask" @tap="closeAddressPopup">
      <view class="popup-panel" @tap.stop>
        <text class="popup-title">{{ editingAddressId ? '编辑地址' : '新增地址' }}</text>
        <input v-model="addressForm.receiverName" class="popup-input" placeholder="收货人" />
        <input v-model="addressForm.phone" class="popup-input" placeholder="手机号" />
        <input v-model="addressForm.province" class="popup-input" placeholder="省份" />
        <input v-model="addressForm.city" class="popup-input" placeholder="城市" />
        <input v-model="addressForm.district" class="popup-input" placeholder="区县" />
        <input v-model="addressForm.detail" class="popup-input" placeholder="详细地址" />
        <input v-model="addressForm.postalCode" class="popup-input" placeholder="邮编，可选" />
        <view class="popup-switch" @tap="addressForm.isDefault = !addressForm.isDefault">
          <view class="select-box" :class="{ 'select-box--active': addressForm.isDefault }">
            <text>{{ addressForm.isDefault ? '✓' : '' }}</text>
          </view>
          <text>设为默认地址</text>
        </view>

        <view class="popup-actions">
          <view v-if="editingAddressId" class="popup-btn popup-btn--danger" @tap="deleteCurrentAddress">
            <text>删除</text>
          </view>
          <view class="popup-btn popup-btn--ghost" @tap="closeAddressPopup">
            <text>取消</text>
          </view>
          <view class="popup-btn" @tap="submitAddress">
            <text>保存</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import RemoteImage from '@/components/remote-image.vue'
import { safeNavigateBack } from '@/utils/navigation'
import { usePageTheme } from '@/utils/page-theme'
import { getMyCoupons, getMyPointRecords, type CouponItem } from '@/services/coupon-service'
import {
  createMallAddress,
  createMallOrder,
  deleteMallAddress,
  getMallAddresses,
  mockPayMallOrder,
  previewMallOrder,
  updateMallAddress,
  type MallAddress,
  type MallOrderPreview,
} from '@/services/mall-service'

const cartItemIds = ref<number[]>([])
const buyNowPayload = ref<{ productId: number; skuId: number; quantity: number } | null>(null)
const addresses = ref<MallAddress[]>([])
const selectedAddressId = ref<number | undefined>(undefined)
const preview = ref<MallOrderPreview | null>(null)
const remark = ref('')
const coupons = ref<CouponItem[]>([])
const selectedCouponId = ref<number | undefined>(undefined)
const pointsBalance = ref(0)
const usePoints = ref(0)
const { pageStyle } = usePageTheme()

const addressPopupVisible = ref(false)
const editingAddressId = ref<number | null>(null)
const addressForm = ref({
  receiverName: '',
  phone: '',
  province: '',
  city: '',
  district: '',
  detail: '',
  postalCode: '',
  isDefault: false,
})

interface CheckoutCouponOption extends CouponItem {
  usable: boolean
}

type CheckoutRecoveryAction = 'none' | 'coupon' | 'benefits' | 'address'

const availableCoupons = computed(() => (
  coupons.value.filter((item) => item.status === 0 && ['cash_off', 'discount'].includes(item.type))
))
const orderAmount = computed(() => Number(preview.value?.totalAmount || 0) + Number(preview.value?.freightAmount || 0))
const currentAvailablePoints = computed(() => Number(preview.value?.availablePoints ?? pointsBalance.value ?? 0))
const maxPointDiscountAmount = computed(() => {
  if (!preview.value) return 0
  return Math.max(0, orderAmount.value - Number(preview.value.couponDiscountAmount || 0))
})
const maxUsablePoints = computed(() => (
  Math.max(0, Math.min(currentAvailablePoints.value, Math.floor(maxPointDiscountAmount.value * 100)))
))
const couponOptions = computed<CheckoutCouponOption[]>(() => (
  availableCoupons.value
    .map((item) => ({
      ...item,
      usable: orderAmount.value >= Number(item.minOrderAmount || 0),
    }))
    .sort((a, b) => Number(b.usable) - Number(a.usable) || Number(a.minOrderAmount || 0) - Number(b.minOrderAmount || 0))
))

const formatMoney = (value?: number | null) => Number(value || 0).toFixed(2)

const formatCouponLabel = (coupon: CouponItem) => {
  const value = Number(coupon.value || 0)
  if (coupon.type === 'cash_off') return `满减 ¥${value}`
  if (coupon.type === 'discount') return `${value.toFixed(1)} 折`
  return coupon.description || '优惠券'
}

const resolveCheckoutError = (error: any, scene: 'preview' | 'submit') => {
  const message = String(error?.message || '')

  if (message.includes('Coupon minimum order amount is not met')) {
    return { title: '当前订单未达到优惠券使用门槛，已为你取消选择', recovery: 'coupon' as CheckoutRecoveryAction }
  }

  if (message.includes('Coupon is unavailable') || message.includes('Coupon type is not supported')) {
    return { title: '所选优惠券已失效，已为你取消选择', recovery: 'coupon' as CheckoutRecoveryAction }
  }

  if (message.includes('Insufficient points')) {
    return { title: '积分余额已变化，已为你重新刷新', recovery: 'benefits' as CheckoutRecoveryAction }
  }

  if (message.includes('Please add a shipping address first')) {
    return { title: '请先添加收货地址', recovery: 'address' as CheckoutRecoveryAction }
  }

  if (message.includes('Mall address not found')) {
    return { title: '收货地址已失效，请重新选择', recovery: 'address' as CheckoutRecoveryAction }
  }

  if (
    message.includes('Insufficient stock')
    || message.includes(' is unavailable')
    || message.includes('Category for ')
  ) {
    return { title: '商品库存或状态已变化，请返回购物车确认后重试', recovery: 'none' as CheckoutRecoveryAction }
  }

  if (message.includes('Mall order not found')) {
    return { title: '订单不存在，请重新下单', recovery: 'none' as CheckoutRecoveryAction }
  }

  if (message.includes('Order status does not allow mock payment')) {
    return { title: '订单状态已变化，请到订单列表查看', recovery: 'none' as CheckoutRecoveryAction }
  }

  return {
    title: message || (scene === 'preview' ? '订单预览失败' : '提交订单失败'),
    recovery: 'none' as CheckoutRecoveryAction,
  }
}

const sanitizeUsePoints = () => {
  if (usePoints.value < 0) usePoints.value = 0
  if (usePoints.value > maxUsablePoints.value) usePoints.value = maxUsablePoints.value
}

const resetAddressForm = () => {
  editingAddressId.value = null
  addressForm.value = {
    receiverName: '',
    phone: '',
    province: '',
    city: '',
    district: '',
    detail: '',
    postalCode: '',
    isDefault: addresses.value.length === 0,
  }
}

const loadAddresses = async () => {
  addresses.value = await getMallAddresses()
  if (!selectedAddressId.value && addresses.value.length > 0) {
    selectedAddressId.value = addresses.value.find((item) => item.isDefault)?.id || addresses.value[0].id
  }
}

const loadBenefits = async () => {
  const [couponList, pointResult] = await Promise.all([
    getMyCoupons(),
    getMyPointRecords({ pageSize: 1 }),
  ])

  coupons.value = Array.isArray(couponList) ? couponList : []
  pointsBalance.value = pointResult?.balance ?? 0

  if (selectedCouponId.value && !availableCoupons.value.some((item) => item.id === selectedCouponId.value)) {
    selectedCouponId.value = undefined
  }

  sanitizeUsePoints()
}

const recoverCheckoutState = async (action: CheckoutRecoveryAction) => {
  if (action === 'coupon') {
    selectedCouponId.value = undefined
    await loadBenefits()
    await loadPreview(false)
    return
  }

  if (action === 'benefits') {
    await loadBenefits()
    await loadPreview(false)
    return
  }

  if (action === 'address') {
    selectedAddressId.value = undefined
    await loadAddresses()
    await loadPreview(false)
    return
  }
}

const loadPreview = async (showError = true) => {
  if (!cartItemIds.value.length && !buyNowPayload.value) {
    preview.value = null
    return
  }

  try {
    preview.value = await previewMallOrder({
      cartItemIds: cartItemIds.value,
      productId: buyNowPayload.value?.productId,
      skuId: buyNowPayload.value?.skuId,
      quantity: buyNowPayload.value?.quantity,
      addressId: selectedAddressId.value,
      couponId: selectedCouponId.value,
      usePoints: usePoints.value || undefined,
    })
    usePoints.value = preview.value?.pointsUsed || 0
  } catch (error: any) {
    preview.value = null
    if (showError) {
      const resolved = resolveCheckoutError(error, 'preview')
      await recoverCheckoutState(resolved.recovery)
      uni.showToast({ title: resolved.title, icon: 'none' })
    }
  }
}

const refreshData = async () => {
  await Promise.all([
    loadAddresses(),
    loadBenefits(),
  ])
  await loadPreview()
}

const selectAddress = async (id: number) => {
  selectedAddressId.value = id
  await loadPreview()
}

const toggleCoupon = async (coupon: CheckoutCouponOption) => {
  if (!coupon.usable) {
    uni.showToast({ title: `满￥${formatMoney(coupon.minOrderAmount)} 可使用`, icon: 'none' })
    return
  }
  selectedCouponId.value = selectedCouponId.value === coupon.id ? undefined : coupon.id
  await loadPreview()
}

const handlePointsInput = (event: any) => {
  usePoints.value = Number(event?.detail?.value || 0)
}

const applyPoints = async () => {
  sanitizeUsePoints()
  await loadPreview()
}

const useAllPoints = async () => {
  usePoints.value = maxUsablePoints.value
  await applyPoints()
}

const openAddressPopup = (address?: MallAddress) => {
  resetAddressForm()
  if (address) {
    editingAddressId.value = address.id
    addressForm.value = {
      receiverName: address.receiverName,
      phone: address.phone,
      province: address.province,
      city: address.city,
      district: address.district,
      detail: address.detail,
      postalCode: address.postalCode || '',
      isDefault: address.isDefault,
    }
  }
  addressPopupVisible.value = true
}

const closeAddressPopup = () => {
  addressPopupVisible.value = false
}

const submitAddress = async () => {
  if (!addressForm.value.receiverName || !addressForm.value.phone || !addressForm.value.province || !addressForm.value.city || !addressForm.value.district || !addressForm.value.detail) {
    uni.showToast({ title: '请完整填写地址信息', icon: 'none' })
    return
  }

  try {
    if (editingAddressId.value) {
      await updateMallAddress(editingAddressId.value, addressForm.value)
    } else {
      await createMallAddress(addressForm.value)
    }
    closeAddressPopup()
    await refreshData()
  } catch (error: any) {
    uni.showToast({ title: error?.message || '保存地址失败', icon: 'none' })
  }
}

const deleteCurrentAddress = async () => {
  if (!editingAddressId.value) return
  try {
    await deleteMallAddress(editingAddressId.value)
    closeAddressPopup()
    selectedAddressId.value = undefined
    await refreshData()
  } catch (error: any) {
    uni.showToast({ title: error?.message || '删除地址失败', icon: 'none' })
  }
}

const submitOrder = async () => {
  if (!preview.value) {
    uni.showToast({ title: '订单预览不可用，请先刷新后重试', icon: 'none' })
    return
  }

  try {
    const order = await createMallOrder({
      cartItemIds: cartItemIds.value,
      productId: buyNowPayload.value?.productId,
      skuId: buyNowPayload.value?.skuId,
      quantity: buyNowPayload.value?.quantity,
      addressId: selectedAddressId.value,
      couponId: selectedCouponId.value,
      usePoints: usePoints.value || undefined,
      remark: remark.value || undefined,
    })
    await mockPayMallOrder(order.id)
    uni.showToast({ title: '支付成功', icon: 'success' })
    setTimeout(() => {
      uni.redirectTo({ url: '/pages/mall/orders/index' })
    }, 600)
  } catch (error: any) {
    const resolved = resolveCheckoutError(error, 'submit')
    await recoverCheckoutState(resolved.recovery)
    uni.showToast({ title: resolved.title, icon: 'none' })
  }
}

const goBack = () => safeNavigateBack(
  buyNowPayload.value?.productId
    ? `/pages/mall/detail/index?id=${buyNowPayload.value.productId}`
    : '/pages/mall/cart/index',
)

onLoad((options) => {
  cartItemIds.value = String(options?.ids || '')
    .split(',')
    .map((item) => Number(item))
    .filter((item) => !!item)

  const productId = Number(options?.productId || 0)
  const skuId = Number(options?.skuId || 0)
  const quantity = Math.max(1, Number(options?.quantity || 1))
  buyNowPayload.value = productId && skuId ? { productId, skuId, quantity } : null
})

onShow(() => {
  refreshData()
})
</script>

<style lang="scss" scoped>
.checkout-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--background-color);
  color: var(--text-color);
}

.top-nav {
  flex-shrink: 0;
  z-index: 20;
  padding-top: calc(env(safe-area-inset-top, 0px) + 18rpx);
  background: rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(16px);
  border-bottom: 1rpx solid var(--border-color);
}

.nav-inner {
  height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 28rpx;
}

.nav-back,
.nav-slot {
  width: 72rpx;
  height: 72rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-back {
  background: rgba(255, 255, 255, 0.06);
  border: 1rpx solid var(--border-color);
}

.nav-title {
  font-size: 32rpx;
  font-weight: 800;
}

.scroll-area {
  flex: 1;
  min-height: 0;
  height: auto;
}

.checkout-content {
  padding: 22rpx 28rpx;
  box-sizing: border-box;
}

.checkout-hero {
  margin-bottom: 18rpx;
  padding: 24rpx 28rpx;
  border-radius: 30rpx;
  background:
    radial-gradient(circle at 84% 18%, rgba(255, 255, 255, 0.14), transparent 32%),
    linear-gradient(135deg, var(--surface-high-color), var(--surface-color));
  border: 1rpx solid var(--border-color);
  box-shadow: var(--card-shadow);
}

.checkout-hero__kicker {
  display: block;
  font-size: 18rpx;
  font-weight: 900;
  letter-spacing: 4rpx;
  color: var(--primary-color);
}

.checkout-hero__title {
  display: block;
  margin-top: 10rpx;
  font-size: 42rpx;
  line-height: 1.05;
  font-weight: 900;
}

.checkout-hero__desc {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--text-secondary);
}

.section-card {
  margin-bottom: 18rpx;
  padding: 24rpx;
  border-radius: 28rpx;
  background: var(--surface-color);
  border: 1rpx solid var(--border-color);
}

.section-head,
.amount-row,
.product-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.section-head {
  margin-bottom: 18rpx;
}

.section-title {
  font-size: 30rpx;
  font-weight: 600;
}

.section-title--small {
  font-size: 26rpx;
}

.section-action,
.address-link {
  font-size: 22rpx;
  color: var(--primary-color);
}

.section-sub,
.address-empty,
.product-sku {
  font-size: 22rpx;
  color: var(--text-secondary);
}

.address-list,
.product-list,
.coupon-list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.address-card,
.coupon-card {
  display: flex;
  justify-content: space-between;
  gap: 18rpx;
  padding: 22rpx;
  border-radius: 24rpx;
  background: rgba(255, 255, 255, 0.03);
  border: 1rpx solid transparent;
}

.address-card--active,
.coupon-card--active {
  border-color: rgba(215, 198, 144, 0.5);
  background: rgba(215, 198, 144, 0.08);
}

.address-main {
  flex: 1;
}

.address-name {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
}

.address-detail {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.address-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10rpx;
}

.address-tag {
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  background: rgba(215, 198, 144, 0.18);
  color: var(--primary-color);
  font-size: 20rpx;
}

.product-info {
  flex: 1;
  min-width: 0;
}

.product-cover {
  width: 132rpx;
  height: 132rpx;
  border-radius: 24rpx;
  flex-shrink: 0;
  background: var(--surface-low-color);
}

.product-cover--placeholder {
  background: linear-gradient(135deg, var(--primary-faint-color), var(--secondary-soft-color));
}

.product-name {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
}

.product-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8rpx;
}

.product-price,
.summary-price {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--primary-color);
}

.coupon-card {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}

.coupon-card--disabled {
  opacity: 0.58;
}

.coupon-main {
  flex: 1;
}

.coupon-title {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
}

.coupon-desc {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.coupon-threshold {
  display: block;
  margin-top: 8rpx;
  font-size: 20rpx;
  color: var(--secondary-color);
}

.coupon-state {
  padding: 8rpx 16rpx;
  border-radius: 999rpx;
  font-size: 20rpx;
  line-height: 1.2;
  white-space: nowrap;
}

.coupon-state--active {
  background: rgba(215, 198, 144, 0.14);
  color: var(--primary-color);
}

.coupon-state--disabled {
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-secondary);
}

.points-row {
  margin-top: 20rpx;
  display: flex;
  justify-content: space-between;
  gap: 20rpx;
}

.points-copy {
  flex: 1;
}

.points-input-wrap {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10rpx;
}

.points-input {
  width: 220rpx;
  padding: 16rpx 20rpx;
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-color);
  font-size: 24rpx;
}

.amount-row + .amount-row {
  margin-top: 16rpx;
}

.amount-row--sub {
  font-size: 22rpx;
  color: var(--text-secondary);
}

.remark-input {
  margin-top: 16rpx;
  width: 100%;
  min-height: 72rpx;
  font-size: 24rpx;
  color: var(--text-color);
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  padding: 22rpx 28rpx calc(22rpx + env(safe-area-inset-bottom));
  background: rgba(19, 19, 19, 0.95);
  border-top: 1rpx solid var(--border-color);
}

.bottom-summary {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.summary-label {
  font-size: 22rpx;
  color: var(--text-secondary);
}

.submit-btn {
  min-width: 220rpx;
  padding: 22rpx 30rpx;
  text-align: center;
  border-radius: 999rpx;
  color: #201b13;
  font-size: 28rpx;
  font-weight: 600;
  background: linear-gradient(135deg, #d7c690 0%, #9f905e 100%);
}

.submit-btn--disabled {
  opacity: 0.52;
}

.popup-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.52);
  display: flex;
  align-items: flex-end;
  z-index: 40;
}

.popup-panel {
  width: 100%;
  max-height: 86vh;
  padding: 32rpx;
  border-radius: 32rpx 32rpx 0 0;
  background: var(--surface-color);
  box-sizing: border-box;
  overflow-y: auto;
}

.popup-title {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  margin-bottom: 20rpx;
}

.popup-input {
  display: block;
  width: 100%;
  margin-bottom: 16rpx;
  padding: 18rpx 20rpx;
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-color);
  font-size: 24rpx;
}

.popup-switch {
  margin: 12rpx 0 24rpx;
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.select-box {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2rpx solid rgba(255, 255, 255, 0.18);
}

.select-box--active {
  background: linear-gradient(135deg, #d7c690 0%, #9f905e 100%);
  border-color: transparent;
  color: #201b13;
}

.popup-actions {
  display: flex;
  gap: 16rpx;
}

.popup-btn {
  flex: 1;
  padding: 22rpx 24rpx;
  text-align: center;
  border-radius: 999rpx;
  background: linear-gradient(135deg, #d7c690 0%, #9f905e 100%);
  color: #201b13;
  font-weight: 600;
}

.popup-btn--ghost {
  background: rgba(255, 255, 255, 0.06);
  color: #e5e2e1;
}

.popup-btn--danger {
  background: rgba(209, 106, 106, 0.18);
  color: #f3b0b0;
}

.safe-bottom {
  height: calc(150rpx + env(safe-area-inset-bottom));
}
</style>
