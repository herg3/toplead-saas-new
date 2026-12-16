<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="我的学员" fallback-url="/pages/coach/workbench/index" />

    <scroll-view
      scroll-y
      class="page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
      @scrolltolower="onLoadMore"
    >
      <view class="page__inner">
        <!-- 搜索框 -->
        <view class="page__search" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor }">
          <AppIcon name="search" :size="32" :color="tc.textSecondaryColor" />
          <input
            v-model="keyword"
            type="text"
            placeholder="搜索学员姓名或手机号"
            class="page__search-input"
            :style="{ color: tc.textColor }"
            @confirm="handleSearch"
          />
          <text v-if="keyword" class="page__search-clear" :style="{ color: tc.textMutedColor }" @click="clearSearch">✕</text>
        </view>

        <!-- 标签筛选 -->
        <scroll-view scroll-x class="page__filter-strip" show-scrollbar="false">
          <view class="page__filter-row">
            <view
              v-for="tag in tags"
              :key="tag.value"
              class="page__filter-chip"
              :style="currentTag === tag.value
                ? { background: `linear-gradient(135deg, ${tc.primaryColor}, ${tc.secondaryColor})`, color: '#211a13', borderColor: 'transparent' }
                : { background: tc.surfaceColor, color: tc.textSecondaryColor, borderColor: tc.outlineColor }"
              @click="filterByTag(tag.value)"
            >
              <text>{{ tag.label }}</text>
            </view>
          </view>
        </scroll-view>

        <view
          class="page__history-entry"
          :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
          @tap="goHistoricalCustomers"
        >
          <view class="page__history-icon" :style="{ background: tc.softFillColor }">
            <AppIcon name="clock" :size="34" :color="tc.primaryTextColor" />
          </view>
          <view class="page__history-body">
            <text class="page__history-title" :style="{ color: tc.textColor }">历史顾客</text>
            <text class="page__history-subtitle" :style="{ color: tc.textMutedColor }">查看已转交顾客的只读档案</text>
          </view>
          <AppIcon name="chevron-right" :size="30" :color="tc.textMutedColor" />
        </view>

        <LoadingSpinner v-if="loading && students.length === 0" text="加载学员中..." />

        <EmptyState
          v-else-if="students.length === 0"
          icon="○"
          :title="keyword ? '未找到相关学员' : '暂无学员'"
          :subtitle="getEmptySubtitle()"
        />

        <view v-else class="page__list">
          <view
            v-for="item in students"
            :key="item.id"
            class="page__card"
            :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
            @click="goStudentDetail(item.id)"
          >
            <RemoteImage
              :src="item.avatar"
              mode="aspectFill"
              class="page__card-avatar"
              fallback="/static/avatar-default.png"
            />
            <view class="page__card-body">
              <view class="page__card-head">
                <text class="page__card-name" :style="{ color: tc.textColor }">{{ item.name }}</text>
                <view
                  v-if="getStudentTag(item)"
                  class="page__card-tag"
                  :style="{ background: `${tc.primaryColor}1F`, color: tc.primaryTextColor }"
                >{{ getStudentTag(item) }}</view>
              </view>
              <text class="page__card-info" :style="{ color: tc.textSecondaryColor }">
                {{ getCardTypeText(item.cardType) }} · 剩余 {{ item.remainingTimes || 0 }}
              </text>
              <text class="page__card-meta" :style="{ color: tc.textMutedColor }">
                最近到店 {{ getLastVisitText(item.lastVisitDate) }}
              </text>
            </view>
            <text class="page__card-arrow" :style="{ color: tc.textMutedColor }">›</text>
          </view>
        </view>

        <view v-if="hasMore && students.length > 0" class="page__more">
          <text :style="{ color: tc.textMutedColor }">{{ loadingMore ? '加载中...' : '上拉加载更多' }}</text>
        </view>
      </view>
    </scroll-view>

    <CustomTabBar mode="coach" current="/pages/coach/students/index" />
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import { coachPageGuard } from '@/utils/coach-auth'
import { getStudents } from '@/services/coach-service'
import type { Student } from '@/types/coach'
import PageTopBar from '@/components/page-top-bar.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import EmptyState from '@/components/empty-state.vue'
import AppIcon from '@/components/AppIcon.vue'
import RemoteImage from '@/components/remote-image.vue'
import CustomTabBar from '@/components/CustomTabBar/index.vue'

const { tc, pageStyle } = usePageTheme()

const tags = [
  { label: '全部', value: '' },
  { label: '新学员', value: 'new' },
  { label: '即将到期', value: 'expiring' },
  { label: '长期未到店', value: 'inactive' },
]

const currentTag = ref('')
const keyword = ref('')
const loading = ref(false)
const refreshing = ref(false)
const loadingMore = ref(false)
const hasMore = ref(true)
const currentPage = ref(1)
const pageSize = 10
const students = ref<Student[]>([])

const getEmptySubtitle = () => {
  if (keyword.value) return '换个关键词试试'
  const map: Record<string, string> = {
    '': '还没有学员，完成授课后会自动沉淀',
    new: '暂无新学员',
    expiring: '暂无即将到期的学员',
    inactive: '暂无长期未到店的学员',
  }
  return map[currentTag.value] || ''
}

const getStudentTag = (item: Student) => {
  return Array.isArray(item.tags) && item.tags.length > 0 ? item.tags[0] : ''
}

const getCardTypeText = (cardType: Student['cardType']) => {
  if (cardType === 'PERIOD') return '期限卡'
  if (cardType === 'TIMES') return '次卡'
  return '暂无会员卡'
}

const getLastVisitText = (date: string) => date || '暂无记录'

const loadStudents = async (page = 1, append = false) => {
  if (!append) loading.value = true
  else loadingMore.value = true

  try {
    const result = await getStudents({
      keyword: keyword.value || undefined,
      tag: currentTag.value || undefined,
      page,
      pageSize,
    })

    const list = Array.isArray(result.items) ? result.items : []
    if (append) {
      students.value = [...students.value, ...list]
    } else {
      students.value = list
    }
    hasMore.value = list.length === pageSize
    currentPage.value = page
  } catch (error) {
    console.error('加载学员列表失败:', error)
  } finally {
    loading.value = false
    loadingMore.value = false
    refreshing.value = false
  }
}

const handleSearch = () => {
  currentPage.value = 1
  hasMore.value = true
  loadStudents(1)
}

const clearSearch = () => {
  keyword.value = ''
  handleSearch()
}

const filterByTag = (tag: string) => {
  if (currentTag.value === tag) return
  currentTag.value = tag
  currentPage.value = 1
  hasMore.value = true
  loadStudents(1)
}

const onRefresh = () => {
  refreshing.value = true
  currentPage.value = 1
  hasMore.value = true
  loadStudents(1)
}

const onLoadMore = () => {
  if (loadingMore.value || !hasMore.value) return
  loadStudents(currentPage.value + 1, true)
}

const goStudentDetail = (studentId: number) => {
  uni.navigateTo({ url: `/pages/coach/student-detail/index?id=${studentId}` })
}

const goHistoricalCustomers = () => {
  uni.navigateTo({ url: '/pages/coach/historical-customers/index' })
}

onShow(() => {
  if (!coachPageGuard()) return
  loadStudents(1)
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 24rpx 24rpx calc(160rpx + env(safe-area-inset-bottom));
  }

  /* 搜索框 */
  &__search {
    display: flex;
    align-items: center;
    gap: 14rpx;
    padding: 18rpx 24rpx;
    border: 1rpx solid transparent;
    border-radius: 999rpx;
    margin-bottom: 20rpx;
  }

  &__search-input {
    flex: 1;
    font-size: 26rpx;
  }

  &__search-clear {
    font-size: 28rpx;
    width: 40rpx;
    text-align: center;

    &:active {
      opacity: 0.7;
    }
  }

  /* 筛选条 */
  &__filter-strip {
    white-space: nowrap;
    margin-bottom: 22rpx;
  }

  &__filter-row {
    display: inline-flex;
    gap: 14rpx;
  }

  &__filter-chip {
    padding: 14rpx 28rpx;
    border-radius: 999rpx;
    font-size: 24rpx;
    border: 1rpx solid transparent;
    flex-shrink: 0;
  }

  &__history-entry {
    display: flex;
    align-items: center;
    gap: 18rpx;
    padding: 22rpx 24rpx;
    border: 1rpx solid transparent;
    border-radius: 24rpx;
    margin-bottom: 22rpx;

    &:active {
      opacity: 0.7;
    }
  }

  &__history-icon {
    width: 64rpx;
    height: 64rpx;
    border-radius: 18rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__history-body {
    flex: 1;
    min-width: 0;
  }

  &__history-title {
    display: block;
    font-size: 28rpx;
    font-weight: 800;
  }

  &__history-subtitle {
    display: block;
    margin-top: 6rpx;
    font-size: 22rpx;
  }

  /* 学员卡片列表 */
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

    &:active {
      opacity: 0.7;
    }
  }

  &__card-avatar {
    width: 100rpx;
    height: 100rpx;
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

  &__card-name {
    font-size: 30rpx;
    font-weight: 800;
  }

  &__card-tag {
    padding: 4rpx 14rpx;
    border-radius: 999rpx;
    font-size: 18rpx;
    font-weight: 600;
  }

  &__card-info {
    display: block;
    margin-top: 10rpx;
    font-size: 24rpx;
  }

  &__card-meta {
    display: block;
    margin-top: 6rpx;
    font-size: 22rpx;
  }

  &__card-arrow {
    font-size: 36rpx;
    flex-shrink: 0;
  }

  &__more {
    padding: 28rpx 0;
    text-align: center;
    font-size: 22rpx;
  }
}
</style>
