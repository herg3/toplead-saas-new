<template>
  <view class="card-detail-page" :style="pageStyle">
    <PageTopBar title="会员卡详情" fallback-url="/pages/user/my-cards/index" />

    <LoadingSpinner v-if="loading" text="正在加载会员卡..." />

    <scroll-view v-else-if="cardInfo" scroll-y class="card-detail-page__scroll">
      <view class="card-detail-page__inner">
        <view class="card-detail-page__visual">
          <text class="card-detail-page__visual-kicker">{{ getCardTypeText(cardInfo.type) }}</text>
          <text class="card-detail-page__visual-name">{{ cardInfo.name }}</text>
          <text class="card-detail-page__visual-number">{{ cardInfo.cardNo }}</text>
          <view class="card-detail-page__visual-footer">
            <text class="card-detail-page__visual-status">{{ getStatusText(cardInfo.status) }}</text>
            <text class="card-detail-page__visual-brand">TOPLEAD MEMBER</text>
          </view>
        </view>

        <view class="card-detail-page__stats">
          <view class="card-detail-page__stat">
            <text class="card-detail-page__stat-value">{{ getPrimaryStatValue(cardInfo) }}</text>
            <text class="card-detail-page__stat-label">{{ getPrimaryStatLabel(cardInfo) }}</text>
          </view>
          <view class="card-detail-page__stat">
            <text class="card-detail-page__stat-value">{{ formatDate(cardInfo.expiredAt) }}</text>
            <text class="card-detail-page__stat-label">到期时间</text>
          </view>
        </view>

        <view class="card-detail-page__section">
          <text class="card-detail-page__section-title">卡片信息</text>
          <view class="card-detail-page__info-item">
            <text class="card-detail-page__info-label">卡号</text>
            <text class="card-detail-page__info-value">{{ cardInfo.cardNo }}</text>
          </view>
          <view class="card-detail-page__info-item">
            <text class="card-detail-page__info-label">卡类型</text>
            <text class="card-detail-page__info-value">{{ getCardTypeText(cardInfo.type) }}</text>
          </view>
          <view class="card-detail-page__info-item">
            <text class="card-detail-page__info-label">开通时间</text>
            <text class="card-detail-page__info-value">{{ formatDate(cardInfo.createdAt) }}</text>
          </view>
          <view class="card-detail-page__info-item">
            <text class="card-detail-page__info-label">有效期</text>
            <text class="card-detail-page__info-value">{{ getValidityText(cardInfo) }}</text>
          </view>
        </view>

        <view class="card-detail-page__section">
          <text class="card-detail-page__section-title">使用说明</text>
          <text class="card-detail-page__desc">
            会员卡权益会在预约时自动校验。次卡会按上课次数扣减，期限卡会在有效期内持续可用。
          </text>
        </view>
      </view>
    </scroll-view>

    <EmptyState
      v-else
      icon="□"
      title="会员卡不存在"
      subtitle="这张会员卡可能已失效或无法访问。"
    />

    <view v-if="!loading && cardInfo" class="card-detail-page__footer">
      <ThemeButton type="primary" size="large" block @click="goToBooking">去预约课程</ThemeButton>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import ThemeButton from '@/components/theme-button.vue'
import { get } from '@/utils/request'
import { usePageTheme } from '@/utils/page-theme'

interface CardInfo {
  id: number
  cardNo: string
  name: string
  type: 'TIMES' | 'PERIOD'
  status: number
  remainingTimes?: number | null
  expiredAt?: string | null
  createdAt: string
}

const loading = ref(false)
const cardInfo = ref<CardInfo | null>(null)
const { pageStyle } = usePageTheme()

const loadCardDetail = async (id: number) => {
  loading.value = true
  try {
    const cards: any[] = await get('/member/my-cards', undefined, { showLoading: false, showError: false })
    const target = Array.isArray(cards) ? cards.find((item) => Number(item.id) === id) : null

    if (!target) {
      cardInfo.value = null
      return
    }

    cardInfo.value = {
      id: Number(target.id),
      cardNo: String(target.cardNo || ''),
      name: String(target.template?.name || '会员卡'),
      type: String(target.template?.type || 'PERIOD') as 'TIMES' | 'PERIOD',
      status: Number(target.status || 1),
      remainingTimes: target.remainingTimes ?? null,
      expiredAt: target.expiredAt || null,
      createdAt: String(target.createdAt || ''),
    }
  } catch (error) {
    console.error('loadCardDetail failed', error)
    cardInfo.value = null
  } finally {
    loading.value = false
  }
}

const getCardTypeText = (type: string) => {
  return type === 'TIMES' ? '次卡' : '期限卡'
}

const getStatusText = (status: number) => {
  return {
    0: '已停用',
    1: '使用中',
    2: '已过期',
    3: '已退款',
  }[status] || '未知状态'
}

const formatDate = (dateText?: string | null) => {
  if (!dateText) return '未设置'
  const date = new Date(dateText)
  if (Number.isNaN(date.getTime())) return '未设置'
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const getDaysRemaining = (dateText?: string | null) => {
  if (!dateText) return 0
  return Math.max(0, Math.ceil((new Date(dateText).getTime() - Date.now()) / 86400000))
}

const getPrimaryStatLabel = (card: CardInfo) => {
  return card.type === 'TIMES' ? '剩余次数' : '剩余天数'
}

const getPrimaryStatValue = (card: CardInfo) => {
  return card.type === 'TIMES' ? String(card.remainingTimes || 0) : String(getDaysRemaining(card.expiredAt))
}

const getValidityText = (card: CardInfo) => {
  if (card.type === 'TIMES') {
    return `剩余 ${card.remainingTimes || 0} 次`
  }
  return `至 ${formatDate(card.expiredAt)}`
}

const goToBooking = () => {
  uni.switchTab({ url: '/pages/user/course-list/index' })
}

onLoad((options: any) => {
  const id = Number(options?.id || 0)
  if (!id) {
    uni.showToast({
      title: '会员卡参数错误',
      icon: 'none',
    })
    return
  }
  loadCardDetail(id)
})
</script>

<style lang="scss" scoped>
.card-detail-page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 24rpx 24rpx calc(180rpx + env(safe-area-inset-bottom));
  }

  &__visual,
  &__stats,
  &__section {
    border-radius: 28rpx;
    border: 1rpx solid var(--border-color);
    box-shadow: var(--card-shadow);
  }

  &__visual {
    padding: 34rpx 28rpx;
    background: linear-gradient(135deg, var(--primary-color), var(--secondary-color));
  }

  &__visual-kicker {
    display: block;
    font-size: 18rpx;
    letter-spacing: 3rpx;
    color: var(--button-on-primary);
    opacity: 0.68;
  }

  &__visual-name {
    display: block;
    margin-top: 14rpx;
    font-size: 42rpx;
    font-weight: 900;
    color: var(--button-on-primary);
  }

  &__visual-number {
    display: block;
    margin-top: 34rpx;
    font-size: 28rpx;
    letter-spacing: 4rpx;
    color: var(--button-on-primary);
    opacity: 0.82;
  }

  &__visual-footer {
    margin-top: 34rpx;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12rpx;
  }

  &__visual-status,
  &__visual-brand {
    font-size: 20rpx;
    color: var(--button-on-primary);
    opacity: 0.82;
  }

  &__stats {
    margin-top: 22rpx;
    padding: 24rpx;
    background: var(--surface-color);
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16rpx;
  }

  &__stat {
    text-align: center;
  }

  &__stat-value {
    display: block;
    font-size: 34rpx;
    font-weight: 900;
    color: var(--primary-color);
  }

  &__stat-label {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
    color: var(--text-muted);
  }

  &__section {
    margin-top: 22rpx;
    padding: 28rpx 24rpx;
    background: var(--surface-color);
  }

  &__section-title {
    display: block;
    margin-bottom: 16rpx;
    font-size: 28rpx;
    font-weight: 700;
    color: var(--text-color);
  }

  &__info-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
    padding: 18rpx 0;
  }

  &__info-item + &__info-item {
    border-top: 1rpx solid var(--border-color);
  }

  &__info-label {
    font-size: 24rpx;
    color: var(--text-muted);
  }

  &__info-value,
  &__desc {
    font-size: 24rpx;
    color: var(--text-secondary);
  }

  &__desc {
    line-height: 1.8;
  }

  &__footer {
    position: fixed;
    left: 24rpx;
    right: 24rpx;
    bottom: calc(24rpx + env(safe-area-inset-bottom));
  }
}
</style>
