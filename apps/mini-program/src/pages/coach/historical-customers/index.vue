<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="历史顾客" fallback-url="/pages/coach/students/index" />

    <scroll-view
      scroll-y
      class="page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
      @scrolltolower="onLoadMore"
    >
      <view class="page__inner">
        <view class="page__search" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor }">
          <AppIcon name="search" :size="32" :color="tc.textSecondaryColor" />
          <input
            v-model="keyword"
            type="text"
            placeholder="搜索历史顾客姓名或手机号"
            class="page__search-input"
            :style="{ color: tc.textColor }"
            @confirm="handleSearch"
          />
          <text v-if="keyword" class="page__search-clear" :style="{ color: tc.textMutedColor }" @tap="clearSearch">x</text>
        </view>

        <view class="page__notice" :style="{ background: tc.softFillColor, color: tc.textSecondaryColor }">
          历史顾客为曾由你负责、现已转交给其他教练的顾客档案，仅支持查看。
        </view>

        <LoadingSpinner v-if="loading && customers.length === 0" text="加载历史顾客中..." />

        <EmptyState
          v-else-if="customers.length === 0"
          icon="○"
          :title="keyword ? '未找到历史顾客' : '暂无历史顾客'"
          subtitle="转交后的顾客会出现在这里"
        />

        <view v-else class="page__list">
          <view
            v-for="item in customers"
            :key="item.id"
            class="page__card"
            :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
            @tap="goCustomerDetail(item.id)"
          >
            <RemoteImage
              :src="item.avatar"
              mode="aspectFill"
              class="page__avatar"
              fallback="/static/avatar-default.png"
            />
            <view class="page__card-body">
              <view class="page__card-head">
                <text class="page__name" :style="{ color: tc.textColor }">{{ item.name }}</text>
                <text class="page__tag" :style="{ background: tc.softFillColor, color: tc.primaryTextColor }">只读</text>
              </view>
              <text class="page__meta" :style="{ color: tc.textSecondaryColor }">
                当前负责：{{ item.responsibleCoachName || '待分配' }}
              </text>
              <text class="page__meta" :style="{ color: tc.textMutedColor }">
                转出时间 {{ formatHistoricalDate(item.historicalAssignment?.endedAt) }}
              </text>
            </view>
            <AppIcon name="chevron-right" :size="30" :color="tc.textMutedColor" />
          </view>
        </view>

        <view v-if="hasMore && customers.length > 0" class="page__more">
          <text :style="{ color: tc.textMutedColor }">{{ loadingMore ? '加载中...' : '上拉加载更多' }}</text>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import { coachPageGuard } from '@/utils/coach-auth'
import { getHistoricalStudents } from '@/services/coach-service'
import type { Student } from '@/types/coach'
import PageTopBar from '@/components/page-top-bar.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import EmptyState from '@/components/empty-state.vue'
import AppIcon from '@/components/AppIcon.vue'
import RemoteImage from '@/components/remote-image.vue'
import { formatDate } from '@/utils/formatters'

const { tc, pageStyle } = usePageTheme()

const keyword = ref('')
const loading = ref(false)
const refreshing = ref(false)
const loadingMore = ref(false)
const hasMore = ref(true)
const currentPage = ref(1)
const pageSize = 10
const customers = ref<Student[]>([])

const formatHistoricalDate = (date?: string) => (date ? formatDate(date) : '暂无记录')

const loadCustomers = async (page = 1, append = false) => {
  if (!append) loading.value = true
  else loadingMore.value = true

  try {
    const result = await getHistoricalStudents({
      keyword: keyword.value || undefined,
      page,
      pageSize,
    })
    const list = Array.isArray(result.items) ? result.items : []
    customers.value = append ? [...customers.value, ...list] : list
    hasMore.value = list.length === pageSize
    currentPage.value = page
  } catch (error) {
    console.error('加载历史顾客失败:', error)
    uni.showToast({ title: '加载失败', icon: 'none' })
  } finally {
    loading.value = false
    loadingMore.value = false
    refreshing.value = false
  }
}

const handleSearch = () => {
  currentPage.value = 1
  hasMore.value = true
  loadCustomers(1)
}

const clearSearch = () => {
  keyword.value = ''
  handleSearch()
}

const onRefresh = () => {
  refreshing.value = true
  currentPage.value = 1
  hasMore.value = true
  loadCustomers(1)
}

const onLoadMore = () => {
  if (loadingMore.value || !hasMore.value) return
  loadCustomers(currentPage.value + 1, true)
}

const goCustomerDetail = (studentId: number) => {
  uni.navigateTo({ url: `/pages/coach/student-detail/index?id=${studentId}&historical=1` })
}

onShow(() => {
  if (!coachPageGuard()) return
  loadCustomers(1)
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 24rpx 24rpx calc(120rpx + env(safe-area-inset-bottom));
  }

  &__search {
    display: flex;
    align-items: center;
    gap: 14rpx;
    padding: 18rpx 24rpx;
    border: 1rpx solid transparent;
    border-radius: 999rpx;
    margin-bottom: 18rpx;
  }

  &__search-input {
    flex: 1;
    font-size: 26rpx;
  }

  &__search-clear {
    font-size: 26rpx;
    width: 40rpx;
    text-align: center;
  }

  &__notice {
    padding: 18rpx 22rpx;
    border-radius: 20rpx;
    font-size: 23rpx;
    line-height: 1.5;
    margin-bottom: 22rpx;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 16rpx;
  }

  &__card {
    display: flex;
    align-items: center;
    gap: 18rpx;
    padding: 24rpx;
    border: 1rpx solid transparent;
    border-radius: 24rpx;
  }

  &__avatar {
    width: 96rpx;
    height: 96rpx;
    border-radius: 22rpx;
    flex-shrink: 0;
  }

  &__card-body {
    flex: 1;
    min-width: 0;
  }

  &__card-head {
    display: flex;
    align-items: center;
    gap: 12rpx;
  }

  &__name {
    font-size: 30rpx;
    font-weight: 800;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 300rpx;
  }

  &__tag {
    padding: 5rpx 14rpx;
    border-radius: 999rpx;
    font-size: 20rpx;
    font-weight: 700;
    flex-shrink: 0;
  }

  &__meta {
    display: block;
    margin-top: 8rpx;
    font-size: 23rpx;
    line-height: 1.4;
  }

  &__more {
    padding: 28rpx 0;
    text-align: center;
    font-size: 22rpx;
  }
}
</style>
