<template>
  <view class="purchase-history-page" :style="pageStyle">
    <PageTopBar title="购买记录" fallback-url="/pages/user/profile/index" />

    <scroll-view scroll-y class="purchase-history-page__scroll">
      <view class="purchase-history-page__inner">
        <view class="purchase-history-page__hero">
          <text class="purchase-history-page__eyebrow">PURCHASE HISTORY</text>
          <text class="purchase-history-page__title">查看你的会员卡购买记录</text>
          <text class="purchase-history-page__subtitle">
            历史购买记录会按时间倒序展示，方便核对卡号与开通时间。
          </text>
        </view>

        <LoadingSpinner v-if="loading" text="正在加载购买记录..." />

        <EmptyState
          v-else-if="records.length === 0"
          icon="□"
          title="暂无购买记录"
          subtitle="购买会员卡后，会在这里展示已开通的卡项记录。"
        />

        <view v-else class="purchase-history-page__list">
          <view
            v-for="item in records"
            :key="item.id"
            class="purchase-history-page__card"
          >
            <text class="purchase-history-page__name">{{ item.name }}</text>
            <text class="purchase-history-page__meta">卡号：{{ item.cardNo }}</text>
            <text class="purchase-history-page__meta">购买时间：{{ item.createdAt }}</text>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import { get } from '@/utils/request'
import { usePageTheme } from '@/utils/page-theme'

interface PurchaseHistoryItem {
  id: number
  name: string
  cardNo: string
  createdAt: string
}

const loading = ref(false)
const records = ref<PurchaseHistoryItem[]>([])
const { pageStyle } = usePageTheme()

const loadRecords = async () => {
  loading.value = true
  try {
    const data = await get<any[]>('/member/my-cards', undefined, { showLoading: false, showError: false })
    records.value = Array.isArray(data)
      ? data.map((item: any) => ({
          id: Number(item.id),
          name: String(item.template?.name || item.cardNo || '会员卡'),
          cardNo: String(item.cardNo || `MC${item.id}`),
          createdAt: String(item.createdAt || '').slice(0, 16).replace('T', ' '),
        }))
      : []
  } catch (error) {
    console.error('loadRecords failed', error)
    records.value = []
  } finally {
    loading.value = false
  }
}

onLoad(() => {
  loadRecords()
})
</script>

<style lang="scss" scoped>
.purchase-history-page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 24rpx 24rpx calc(120rpx + env(safe-area-inset-bottom));
  }

  &__hero,
  &__card {
    border-radius: 28rpx;
    border: 1rpx solid var(--border-color);
    background: var(--surface-color);
    box-shadow: var(--card-shadow);
  }

  &__hero {
    padding: 32rpx 28rpx;
    background:
      linear-gradient(135deg, var(--primary-soft-color), var(--secondary-soft-color)),
      var(--surface-color);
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
    font-size: 38rpx;
    font-weight: 900;
    line-height: 1.24;
    color: var(--text-color);
  }

  &__subtitle {
    display: block;
    margin-top: 12rpx;
    font-size: 24rpx;
    line-height: 1.7;
    color: var(--text-secondary);
  }

  &__list {
    margin-top: 22rpx;
    display: flex;
    flex-direction: column;
    gap: 18rpx;
  }

  &__card {
    padding: 26rpx 24rpx;
  }

  &__name {
    display: block;
    font-size: 30rpx;
    font-weight: 800;
    color: var(--text-color);
  }

  &__meta {
    display: block;
    margin-top: 10rpx;
    font-size: 24rpx;
    color: var(--text-secondary);
  }
}
</style>
