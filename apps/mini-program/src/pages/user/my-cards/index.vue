<template>
  <view class="my-cards-page" :style="pageStyle">
    <PageTopBar title="会员卡" fallback-url="/pages/user/profile/index" />

    <scroll-view scroll-y class="my-cards-page__scroll">
      <view class="my-cards-page__inner">
        <LoadingSpinner v-if="loading" text="正在加载会员卡..." />

        <EmptyState
          v-else-if="cards.length === 0"
          icon="•"
          title="暂无会员卡"
          subtitle="购买会员卡后，会在这里展示卡项信息与剩余权益。"
          :show-button="true"
          button-text="去购买"
          @click="purchaseCard"
        />

        <view v-else class="my-cards-page__list">
          <view
            v-for="card in cards"
            :key="card.id"
            class="my-cards-page__card"
            :class="`my-cards-page__card--${card.status.toLowerCase()}`"
            @tap="goCardDetail(card.id)"
          >
            <text class="my-cards-page__card-kicker">{{ getCardTypeName(card.cardType) }}</text>
            <text class="my-cards-page__card-name">{{ card.cardType === 'TIMES' ? '课时次卡' : '期限会员卡' }}</text>
            <text v-if="card.cardType === 'TIMES'" class="my-cards-page__card-value">{{ card.timesRemaining }}/{{ card.timesTotal }}</text>
            <text v-else class="my-cards-page__card-value">{{ getRemainingDays(card.endDate || '') }} 天</text>
            <text class="my-cards-page__card-meta">{{ getCardMeta(card) }}</text>
          </view>
        </view>

        <view class="my-cards-page__action">
          <ThemeButton type="primary" size="large" block @click="purchaseCard">购买会员卡</ThemeButton>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import ThemeButton from '@/components/theme-button.vue'
import { API } from '@/services/api'
import type { MemberCard } from '@/types'
import { usePageTheme } from '@/utils/page-theme'
import { get } from '@/utils/request'

const { pageStyle } = usePageTheme()
const loading = ref(false)
const cards = ref<MemberCard[]>([])

const getCardTypeName = (cardType: string) => ({ TIMES: '次卡权益', PERIOD: '会员身份' }[cardType] || cardType)

const getRemainingDays = (endDate: string) => {
  if (!endDate) return 0
  return Math.max(0, Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000))
}

const getCardMeta = (card: MemberCard) => (
  card.cardType === 'TIMES'
    ? `剩余 ${card.timesRemaining || 0} 次，共 ${card.timesTotal || 0} 次`
    : `有效期至 ${String(card.endDate || '').slice(0, 10)}`
)

const normalizeCard = (item: any): MemberCard => {
  const template = item?.template || {}
  const cardType = String(item?.cardType || item?.type || template?.type || 'PERIOD') === 'TIMES' ? 'TIMES' : 'PERIOD'
  const statusRaw = String(item?.status ?? 'ACTIVE').toUpperCase()
  const status =
    statusRaw === '1' || statusRaw === 'ACTIVE'
      ? 'ACTIVE'
      : statusRaw === '2' || statusRaw === 'EXPIRED'
        ? 'EXPIRED'
        : 'USED_UP'

  return {
    id: Number(item?.id || 0),
    tenantId: Number(item?.tenantId || 0),
    userId: Number(item?.userId || 0),
    cardType,
    timesTotal: Number(item?.timesTotal ?? item?.totalTimes ?? template?.times ?? 0) || undefined,
    timesRemaining: Number(item?.timesRemaining ?? item?.remainingTimes ?? 0) || undefined,
    startDate: String(item?.startDate || item?.createdAt || ''),
    endDate: String(item?.endDate || item?.expiredAt || ''),
    status,
    createdAt: String(item?.createdAt || ''),
  }
}

const loadCards = async () => {
  loading.value = true
  try {
    const payload = await get<any[]>(API.CARD.LIST, undefined, { showLoading: false, showError: false })
    cards.value = Array.isArray(payload) ? payload.map(normalizeCard) : []
  } catch (error) {
    console.error('loadCards failed', error)
    cards.value = []
  } finally {
    loading.value = false
  }
}

const purchaseCard = () => {
  uni.navigateTo({ url: '/pages/user/buy-card/index' })
}

const goCardDetail = (id: number) => {
  uni.navigateTo({ url: `/pages/user/card-detail/index?id=${id}` })
}

onShow(() => {
  loadCards()
})
</script>

<style lang="scss" scoped>
.my-cards-page {
  height: 100vh;
  display: flex;
  flex-direction: column;

  &__scroll {
    flex: 1;
    min-height: 0;
    height: auto;
  }

  &__inner {
    padding: 24rpx 24rpx calc(180rpx + env(safe-area-inset-bottom));
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 18rpx;
  }

  &__card {
    padding: 28rpx;
    border-radius: 28rpx;
    background:
      linear-gradient(135deg, var(--primary-soft-color), var(--secondary-soft-color)),
      var(--surface-color);
    border: 1rpx solid var(--border-color);
    box-shadow: var(--card-shadow);
  }

  &__card-kicker {
    display: block;
    font-size: 18rpx;
    letter-spacing: 1.8rpx;
    color: var(--text-muted);
  }

  &__card-name {
    display: block;
    margin-top: 14rpx;
    font-size: 36rpx;
    font-weight: 900;
    color: var(--text-color);
  }

  &__card-value {
    display: block;
    margin-top: 20rpx;
    font-size: 54rpx;
    font-weight: 900;
    color: var(--primary-color);
  }

  &__card-meta {
    display: block;
    margin-top: 12rpx;
    font-size: 22rpx;
    color: var(--text-secondary);
  }

  &__action {
    margin-top: 24rpx;
  }
}
</style>
