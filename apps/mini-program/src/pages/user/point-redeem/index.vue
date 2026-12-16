<template>
  <view class="redeem-page">
    <PageTopBar title="积分兑换" fallback-url="/pages/user/point-records/index" />

    <scroll-view
      scroll-y
      class="redeem-page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="redeem-page__inner">
        <view class="redeem-page__hero">
          <view>
            <text class="redeem-page__eyebrow">POINT MALL</text>
            <text class="redeem-page__title">积分兑换中心</text>
            <text class="redeem-page__subtitle">当前可用 {{ balance }} 积分</text>
          </view>
        </view>

        <view class="redeem-page__tabs">
          <view
            v-for="tab in tabs"
            :key="tab.value"
            class="redeem-page__tab"
            :class="{ 'redeem-page__tab--active': activeType === tab.value }"
            @tap="activeType = tab.value"
          >
            {{ tab.label }}
          </view>
        </view>

        <LoadingSpinner v-if="loading" text="正在加载兑换项目..." />

        <EmptyState
          v-else-if="filteredItems.length === 0"
          icon="◇"
          title="暂无可兑换项目"
          subtitle="商家配置兑换项目后，会在这里展示。"
        />

        <view v-else class="redeem-page__list">
          <view v-for="item in filteredItems" :key="item.id" class="redeem-card">
            <view class="redeem-card__main">
              <text class="redeem-card__type">{{ getTypeLabel(item.type) }}</text>
              <text class="redeem-card__name">{{ item.name }}</text>
              <text class="redeem-card__desc">{{ item.description || getDefaultDesc(item) }}</text>
              <view class="redeem-card__meta">
                <text>{{ item.pointsCost }} 积分</text>
                <text>{{ getStockText(item) }}</text>
                <text>{{ getLimitText(item) }}</text>
              </view>
            </view>
            <ThemeButton
              type="primary"
              size="small"
              :disabled="redeemingId === item.id || !canRedeem(item)"
              :loading="redeemingId === item.id"
              @click="handleRedeem(item)"
            >
              {{ getActionText(item) }}
            </ThemeButton>
          </view>
        </view>

        <view v-if="orders.length > 0" class="redeem-page__orders">
          <text class="redeem-page__section-title">兑换记录</text>
          <view v-for="order in orders" :key="order.id" class="order-card">
            <view>
              <text class="order-card__name">{{ order.item?.name || getTypeLabel(order.type) }}</text>
              <text class="order-card__desc">{{ getTypeLabel(order.type) }} · {{ order.pointsCost }} 积分</text>
            </view>
            <text class="order-card__status">{{ getOrderStatus(order.status) }}</text>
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
  getPointRedeemItems,
  getPointRedeemOrders,
  redeemPointItem,
  type PointRedeemItem,
  type PointRedeemOrder,
  type PointRedeemType,
} from '@/services/coupon-service'
import { getMallAddresses, type MallAddress } from '@/services/mall-service'

const tabs: Array<{ label: string; value: PointRedeemType | 'ALL' }> = [
  { label: '全部', value: 'ALL' },
  { label: '课程', value: 'COURSE' },
  { label: '会员卡', value: 'MEMBER_CARD' },
  { label: '活动', value: 'ACTIVITY' },
  { label: '商品', value: 'PHYSICAL' },
]

const loading = ref(false)
const refreshing = ref(false)
const redeemingId = ref<number | null>(null)
const activeType = ref<PointRedeemType | 'ALL'>('ALL')
const balance = ref(0)
const items = ref<PointRedeemItem[]>([])
const orders = ref<PointRedeemOrder[]>([])
const addresses = ref<MallAddress[]>([])

const filteredItems = computed(() => {
  if (activeType.value === 'ALL') return items.value
  return items.value.filter((item) => item.type === activeType.value)
})

function getTypeLabel(type: string) {
  return {
    COURSE: '课程权益',
    MEMBER_CARD: '会员卡',
    ACTIVITY: '活动名额',
    PHYSICAL: '实体商品',
  }[type] || type
}

function getDefaultDesc(item: PointRedeemItem) {
  if (item.type === 'COURSE') return `兑换后可预约该课程 ${item.quantity || 1} 次`
  if (item.type === 'MEMBER_CARD') return '兑换后自动进入我的会员卡'
  if (item.type === 'ACTIVITY') return '兑换后自动获得活动报名名额'
  return '兑换后生成商城订单，由商家发货'
}

function getStockText(item: PointRedeemItem) {
  if (item.remainingStock === null || item.remainingStock === undefined) return '库存不限'
  return `剩余 ${item.remainingStock}`
}

function getLimitText(item: PointRedeemItem) {
  return Number(item.perUserLimit || 0) > 0 ? `每人限 ${item.perUserLimit}` : '不限次数'
}

function canRedeem(item: PointRedeemItem) {
  if (balance.value < Number(item.pointsCost || 0)) return false
  if (item.remainingStock !== null && item.remainingStock !== undefined && item.remainingStock <= 0) return false
  return Number(item.status || 0) === 1
}

function getActionText(item: PointRedeemItem) {
  if (balance.value < Number(item.pointsCost || 0)) return '积分不足'
  if (item.remainingStock !== null && item.remainingStock !== undefined && item.remainingStock <= 0) return '已兑完'
  return '立即兑换'
}

function getOrderStatus(status: string) {
  return status === 'FULFILLED' ? '已完成' : status
}

async function loadData() {
  loading.value = true
  try {
    const [redeemResult, orderResult, addressResult] = await Promise.all([
      getPointRedeemItems(),
      getPointRedeemOrders(),
      getMallAddresses().catch(() => []),
    ])
    balance.value = Number(redeemResult?.balance || 0)
    items.value = Array.isArray(redeemResult?.list) ? redeemResult.list : []
    orders.value = Array.isArray(orderResult) ? orderResult : []
    addresses.value = Array.isArray(addressResult) ? addressResult : []
  } catch (error) {
    console.error('load point redeem data failed', error)
    uni.showToast({ title: '兑换项目加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function onRefresh() {
  refreshing.value = true
  try {
    await loadData()
  } finally {
    refreshing.value = false
  }
}

async function handleRedeem(item: PointRedeemItem) {
  if (!canRedeem(item) || redeemingId.value) return
  const defaultAddress = addresses.value.find((address) => address.isDefault) || addresses.value[0]
  if (item.type === 'PHYSICAL' && !defaultAddress) {
    uni.showToast({ title: '请先到商城结算页新增默认地址', icon: 'none' })
    return
  }

  redeemingId.value = item.id
  try {
    await redeemPointItem(item.id, item.type === 'PHYSICAL' ? { addressId: defaultAddress.id } : {})
    uni.showToast({ title: '兑换成功', icon: 'success' })
    await loadData()
  } catch (error: any) {
    uni.showToast({ title: error?.message || '兑换失败', icon: 'none' })
  } finally {
    redeemingId.value = null
  }
}

onShow(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.redeem-page {
  min-height: 100vh;
  background: var(--bg-color, #f7f3ea);
}

.redeem-page__scroll {
  height: 100vh;
}

.redeem-page__inner {
  padding: 24rpx 24rpx calc(120rpx + env(safe-area-inset-bottom));
}

.redeem-page__hero,
.redeem-card,
.order-card {
  border-radius: 20rpx;
  background: var(--surface-color, #ffffff);
  border: 1rpx solid var(--border-color, rgba(0, 0, 0, 0.08));
  box-shadow: var(--card-shadow, 0 8rpx 24rpx rgba(0, 0, 0, 0.05));
}

.redeem-page__hero {
  padding: 32rpx 28rpx;
}

.redeem-page__eyebrow,
.redeem-card__type {
  display: block;
  font-size: 22rpx;
  color: var(--primary-color, #9a8b5a);
  font-weight: 700;
}

.redeem-page__title {
  display: block;
  margin-top: 8rpx;
  font-size: 42rpx;
  font-weight: 800;
  color: var(--text-color, #222);
}

.redeem-page__subtitle {
  display: block;
  margin-top: 10rpx;
  font-size: 26rpx;
  color: var(--text-secondary, #666);
}

.redeem-page__tabs {
  display: flex;
  gap: 12rpx;
  margin: 24rpx 0;
  overflow-x: auto;
}

.redeem-page__tab {
  flex: 0 0 auto;
  min-width: 112rpx;
  padding: 14rpx 18rpx;
  border-radius: 999rpx;
  text-align: center;
  font-size: 24rpx;
  color: var(--text-secondary, #666);
  background: rgba(255, 255, 255, 0.68);
}

.redeem-page__tab--active {
  color: #fff;
  background: var(--primary-color, #9a8b5a);
}

.redeem-page__list,
.redeem-page__orders {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.redeem-card,
.order-card {
  padding: 24rpx;
}

.redeem-card {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.redeem-card__main {
  flex: 1;
  min-width: 0;
}

.redeem-card__name,
.order-card__name,
.redeem-page__section-title {
  display: block;
  font-size: 30rpx;
  font-weight: 700;
  color: var(--text-color, #222);
}

.redeem-card__desc,
.order-card__desc {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--text-secondary, #666);
}

.redeem-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 14rpx;
  font-size: 22rpx;
  color: var(--text-muted, #888);
}

.redeem-page__orders {
  margin-top: 32rpx;
}

.order-card {
  display: flex;
  justify-content: space-between;
  gap: 18rpx;
}

.order-card__status {
  flex: 0 0 auto;
  font-size: 24rpx;
  color: var(--primary-color, #9a8b5a);
}
</style>
