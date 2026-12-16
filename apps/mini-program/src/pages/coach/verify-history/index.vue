<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="核销历史" />

    <!-- 搜索框 -->
    <view class="page__search">
      <view class="page__search-box" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor }">
        <AppIcon name="search" :size="32" :color="tc.textSecondaryColor" />
        <input
          v-model="keyword"
          type="text"
          placeholder="搜索学员或课程"
          class="page__search-input"
          :style="{ color: tc.textColor }"
          @confirm="handleSearch"
        />
        <view v-if="keyword" class="page__search-clear" @click="clearSearch">
          <AppIcon name="close" :size="28" :color="tc.textSecondaryColor" />
        </view>
      </view>
    </view>

    <!-- 日期筛选 -->
    <view class="page__date-filter">
      <view class="page__date-item" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor }" @click="showStartDatePicker">
        <text :style="{ color: tc.textSecondaryColor, fontSize: '22rpx' }">开始日期</text>
        <text :style="{ color: tc.textColor, fontSize: '28rpx' }">{{ startDate || '请选择' }}</text>
      </view>
      <text :style="{ color: tc.textSecondaryColor, fontSize: '28rpx' }">至</text>
      <view class="page__date-item" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor }" @click="showEndDatePicker">
        <text :style="{ color: tc.textSecondaryColor, fontSize: '22rpx' }">结束日期</text>
        <text :style="{ color: tc.textColor, fontSize: '28rpx' }">{{ endDate || '请选择' }}</text>
      </view>
    </view>

    <!-- 加载状态 -->
    <LoadingSpinner v-if="loading && historyList.length === 0" text="加载中..." />

    <!-- 核销记录列表 -->
    <scroll-view
      v-else
      scroll-y
      class="page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <EmptyState
        v-if="historyList.length === 0"
        icon="clipboard"
        title="暂无核销记录"
        :subtitle="keyword ? '没有找到相关记录' : '还没有核销记录哦'"
      />

      <view v-else class="page__list">
        <view
          v-for="item in historyList"
          :key="item.code"
          class="page__card"
          :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
        >
          <view class="page__card-header" :style="{ borderColor: tc.outlineColor }">
            <text :style="{ color: tc.primaryColor, fontSize: '32rpx', fontWeight: '600', letterSpacing: '2rpx' }">{{ item.code }}</text>
            <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx' }">{{ formatTime(item.verifiedAt) }}</text>
          </view>
          <view class="page__card-body">
            <view class="page__card-row">
              <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', width: '80rpx', flexShrink: '0' }">学员</text>
              <text :style="{ color: tc.textColor, fontSize: '28rpx' }">{{ item.studentName }}</text>
            </view>
            <view class="page__card-row">
              <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', width: '80rpx', flexShrink: '0' }">课程</text>
              <text :style="{ color: tc.textColor, fontSize: '28rpx' }">{{ item.courseName }}</text>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>

    <!-- 日期选择器 -->
    <picker
      v-if="showStartPicker"
      mode="date"
      :value="startDate"
      :end="endDate || today"
      @change="onStartDateChange"
      @cancel="showStartPicker = false"
    >
      <view></view>
    </picker>

    <picker
      v-if="showEndPicker"
      mode="date"
      :value="endDate"
      :start="startDate"
      :end="today"
      @change="onEndDateChange"
      @cancel="showEndPicker = false"
    >
      <view></view>
    </picker>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import { coachPageGuard } from '@/utils/coach-auth'
import { getVerifyHistory } from '@/services/verification-service'
import { formatDateTime, formatDate } from '@/utils/formatters'
import type { VerifyHistory } from '@/types/coach'
import LoadingSpinner from '@/components/loading-spinner.vue'
import EmptyState from '@/components/empty-state.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import AppIcon from '@/components/AppIcon.vue'

const { tc, pageStyle } = usePageTheme()

const keyword = ref('')
const startDate = ref('')
const endDate = ref('')
const showStartPicker = ref(false)
const showEndPicker = ref(false)
const loading = ref(false)
const refreshing = ref(false)
const historyList = ref<VerifyHistory[]>([])

const today = computed(() => formatDate(new Date().toISOString()))

const formatTime = (time: string) => formatDateTime(time)

const loadVerifyHistory = () => {
  loading.value = true
  try {
    let history = getVerifyHistory()
    if (keyword.value) {
      const kw = keyword.value.toLowerCase()
      history = history.filter(item =>
        item.studentName.toLowerCase().includes(kw) ||
        item.courseName.toLowerCase().includes(kw) ||
        item.code.toLowerCase().includes(kw),
      )
    }
    if (startDate.value || endDate.value) {
      history = history.filter(item => {
        const itemDate = new Date(item.verifiedAt).toISOString().split('T')[0]
        if (startDate.value && itemDate < startDate.value) return false
        if (endDate.value && itemDate > endDate.value) return false
        return true
      })
    }
    historyList.value = history
  } catch (error) {
    console.error('加载核销历史失败:', error)
    uni.showToast({ title: '加载失败，请重试', icon: 'none' })
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const handleSearch = () => loadVerifyHistory()
const clearSearch = () => { keyword.value = ''; loadVerifyHistory() }
const showStartDatePicker = () => { showStartPicker.value = true }
const showEndDatePicker = () => { showEndPicker.value = true }

const onStartDateChange = (e: any) => {
  startDate.value = e.detail.value
  showStartPicker.value = false
  loadVerifyHistory()
}

const onEndDateChange = (e: any) => {
  endDate.value = e.detail.value
  showEndPicker.value = false
  loadVerifyHistory()
}

const onRefresh = () => {
  refreshing.value = true
  loadVerifyHistory()
}

onShow(() => {
  if (!coachPageGuard()) return
  loadVerifyHistory()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;

  &__search {
    padding: 128rpx 24rpx 24rpx;
  }

  &__search-box {
    display: flex;
    align-items: center;
    gap: 16rpx;
    padding: 16rpx 24rpx;
    border: 1rpx solid;
    border-radius: 999rpx;
  }

  &__search-input {
    flex: 1;
    font-size: 28rpx;
  }

  &__search-clear {
    width: 40rpx;
    height: 40rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;

    &:active { opacity: 0.7; }
  }

  &__date-filter {
    display: flex;
    align-items: center;
    gap: 16rpx;
    padding: 0 24rpx 24rpx;
  }

  &__date-item {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8rpx;
    padding: 20rpx;
    border: 1rpx solid;
    border-radius: 20rpx;

    &:active { opacity: 0.7; }
  }

  &__scroll {
    flex: 1;
    height: 0;
  }

  &__list {
    padding: 0 24rpx 24rpx;
    display: flex;
    flex-direction: column;
    gap: 16rpx;
  }

  &__card {
    border-radius: 28rpx;
    border: 1rpx solid;
    padding: 28rpx;
  }

  &__card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 20rpx;
    padding-bottom: 20rpx;
    border-bottom: 1rpx solid;
  }

  &__card-body {
    display: flex;
    flex-direction: column;
    gap: 12rpx;
  }

  &__card-row {
    display: flex;
    align-items: center;
    gap: 16rpx;
  }
}
</style>
