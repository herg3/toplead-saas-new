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
            <text class="my-coupons-page__title">积分与优惠券集中管理</text>
            <text class="my-coupons-page__subtitle">
              当前积分 {{ myPoints }}，支持兑换商城优惠券并查看使用状态。
            </text>
          </view>
          <ThemeButton type="default" size="small" @click="goToPointRecords">积分明细</ThemeButton>
        </view>

        <view class="my-coupons-page__section">
          <view class="my-coupons-page__section-head">
            <text class="my-coupons-page__section-title">积分兑换</text>
            <text class="my-coupons-page__section-tip">积分可直接兑换优惠券</text>
          </view>

          <view v-if="redeemRules.length > 0" class="my-coupons-page__redeem-list">
            <view
              v-for="rule in redeemRules"
              :key="rule.id"
              class="my-coupons-page__redeem-card"
            >
              <view class="my-coupons-page__redeem-main">
                <text class="my-coupons-page__redeem-name">{{ rule.name }}</text>
                <text class="my-coupons-page__redeem-desc">{{ formatRedeemBenefit(rule) }}</text>
                <text class="my-coupons-page__redeem-meta">
                  {{ rule.triggerValue }} 积分 · {{ rule.validDays }} 天有效
                </text>
              </view>
              <ThemeButton
                type="primary"
                size="small"
                :disabled="redeemingRuleId === rule.id || myPoints < rule.triggerValue"
                :loading="redeemingRuleId === rule.id"
                @click="handleRedeem(rule)"
              >
                {{ myPoints >= rule.triggerValue ? '立即兑换' : '积分不足' }}
              </ThemeButton>
            </view>
          </view>

          <view v-else class="my-coupons-page__redeem-empty">
            <text class="my-coupons-page__redeem-empty-title">暂无可兑换优惠券</text>
            <text class="my-coupons-page__redeem-empty-desc">
              商家配置积分兑换规则后，用户可在这里直接用积分兑换优惠券。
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
          subtitle="上课积累积分后，可在这里兑换并查看优惠券。"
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
import {
  getCouponRedeemRules,
  getMyCoupons,
  getMyPointRecords,
  redeemCouponRule,
  type CouponItem,
  type CouponRedeemRule,
} from '@/services/coupon-service'
import { usePageTheme } from '@/utils/page-theme'

const { pageStyle } = usePageTheme()
const tabs = [
  { label: '未使用', value: 0 },
  { label: '已使用', value: 1 },
  { label: '已过期', value: 2 },
]

const activeTab = ref(0)
const allCoupons = ref<CouponItem[]>([])
const redeemRules = ref<CouponRedeemRule[]>([])
const myPoints = ref(0)
const redeemingRuleId = ref<number | null>(null)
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

const loadPoints = async () => {
  try {
    const result = await getMyPointRecords({ page: 1, pageSize: 1 })
    myPoints.value = result?.balance || 0
  } catch (error) {
    console.error('loadPoints failed', error)
    myPoints.value = 0
  }
}

const loadRedeemRules = async () => {
  try {
    redeemRules.value = await getCouponRedeemRules()
  } catch (error) {
    console.error('loadRedeemRules failed', error)
    redeemRules.value = []
  }
}

const onRefresh = async () => {
  refreshing.value = true
  await Promise.all([loadCoupons(), loadPoints(), loadRedeemRules()])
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

const formatRedeemBenefit = (rule: CouponRedeemRule) => {
  if (rule.couponType === 'discount') {
    return `${Number(rule.couponValue || 0).toFixed(1)} 折券`
  }
  return `满减券 ¥${Number(rule.couponValue || 0).toFixed(2)}`
}

const formatExpire = (dateText: string) => {
  if (!dateText) return '有效期未设置'
  const date = new Date(dateText)
  const diffDays = Math.ceil((date.getTime() - Date.now()) / 86400000)
  if (diffDays <= 0) return '已过期'
  if (diffDays <= 3) return `剩余 ${diffDays} 天`
  return `有效期至 ${date.getMonth() + 1}/${date.getDate()}`
}

const handleRedeem = async (rule: CouponRedeemRule) => {
  if (redeemingRuleId.value || myPoints.value < Number(rule.triggerValue || 0)) return

  redeemingRuleId.value = rule.id
  try {
    await redeemCouponRule(rule.id)
    uni.showToast({
      title: '兑换成功',
      icon: 'success',
    })
    await Promise.all([loadCoupons(), loadPoints(), loadRedeemRules()])
  } catch (error: any) {
    uni.showToast({
      title: error?.message || '兑换失败',
      icon: 'none',
    })
  } finally {
    redeemingRuleId.value = null
  }
}

const goToPointRecords = () => {
  uni.navigateTo({ url: '/pages/user/point-records/index' })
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
