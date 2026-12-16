<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="顾客提醒" fallback-url="/pages/coach/workbench/index" />

    <scroll-view
      scroll-y
      class="page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="page__inner">
        <view class="page__summary" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__summary-head">
            <view>
              <text class="page__summary-title" :style="{ color: tc.textColor }">今日服务提醒</text>
              <text class="page__summary-subtitle" :style="{ color: tc.textMutedColor }">生日、到期、沉默和跟进任务</text>
            </view>
            <view class="page__summary-badge" :style="{ background: tc.softFillColor, color: tc.primaryTextColor }">
              {{ reminders.total }}
            </view>
          </view>
          <view class="page__summary-grid">
            <view
              v-for="item in summaryItems"
              :key="item.type"
              class="page__summary-item"
              :style="{ background: tc.surfaceLowColor }"
              @tap="setType(item.type)"
            >
              <text class="page__summary-value" :style="{ color: tc.primaryTextColor }">{{ item.count }}</text>
              <text class="page__summary-label" :style="{ color: tc.textMutedColor }">{{ item.label }}</text>
            </view>
          </view>
        </view>

        <scroll-view scroll-x class="page__filter-strip" show-scrollbar="false">
          <view class="page__filter-row">
            <view
              v-for="tab in tabs"
              :key="tab.type"
              class="page__filter-chip"
              :style="currentType === tab.type
                ? { background: `linear-gradient(135deg, ${tc.primaryColor}, ${tc.secondaryColor})`, color: '#211a13', borderColor: 'transparent' }
                : { background: tc.surfaceColor, color: tc.textSecondaryColor, borderColor: tc.outlineColor }"
              @tap="setType(tab.type)"
            >
              <text>{{ tab.label }}</text>
            </view>
          </view>
        </scroll-view>

        <LoadingSpinner v-if="loading" text="加载提醒中..." />

        <EmptyState
          v-else-if="activeItems.length === 0"
          icon="○"
          :title="emptyTitle"
          subtitle="当前没有需要处理的顾客提醒"
        />

        <view v-else class="page__list">
          <view
            v-for="item in activeItems"
            :key="`${item.type}-${item.userId}`"
            class="page__card"
            :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
            @tap="goStudentDetail(item.userId)"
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
                <text class="page__tag" :style="{ background: tc.softFillColor, color: tc.primaryTextColor }">
                  {{ getTypeLabel(item.type) }}
                </text>
              </view>
              <text class="page__reason" :style="{ color: tc.textSecondaryColor }">{{ getReason(item) }}</text>
              <text class="page__meta" :style="{ color: tc.textMutedColor }">{{ getMeta(item) }}</text>
            </view>
            <AppIcon name="chevron-right" :size="30" :color="tc.textMutedColor" />
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import { coachPageGuard } from '@/utils/coach-auth'
import { getCustomerReminders } from '@/services/coach-service'
import type { CustomerReminderItem, CustomerReminderType, CustomerReminders } from '@/types/coach'
import PageTopBar from '@/components/page-top-bar.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import EmptyState from '@/components/empty-state.vue'
import RemoteImage from '@/components/remote-image.vue'
import AppIcon from '@/components/AppIcon.vue'
import { formatDate } from '@/utils/formatters'

type ReminderTab = CustomerReminderType | 'all'

const { tc, pageStyle } = usePageTheme()

const emptyReminders = (): CustomerReminders => ({
  birthday: [],
  expiring: [],
  lowTimes: [],
  inactive: [],
  followDue: [],
  total: 0,
})

const tabs: Array<{ label: string; type: ReminderTab }> = [
  { label: '全部', type: 'all' },
  { label: '生日', type: 'birthday' },
  { label: '到期', type: 'expiring' },
  { label: '余次', type: 'lowTimes' },
  { label: '沉默', type: 'inactive' },
  { label: '跟进', type: 'followDue' },
]

const loading = ref(false)
const refreshing = ref(false)
const currentType = ref<ReminderTab>('all')
const reminders = ref<CustomerReminders>(emptyReminders())

const summaryItems = computed(() => [
  { label: '生日', type: 'birthday' as const, count: reminders.value.birthday.length },
  { label: '到期', type: 'expiring' as const, count: reminders.value.expiring.length },
  { label: '余次', type: 'lowTimes' as const, count: reminders.value.lowTimes.length },
  { label: '沉默', type: 'inactive' as const, count: reminders.value.inactive.length },
  { label: '跟进', type: 'followDue' as const, count: reminders.value.followDue.length },
])

const activeItems = computed(() => {
  if (currentType.value === 'all') {
    return [
      ...reminders.value.birthday,
      ...reminders.value.expiring,
      ...reminders.value.lowTimes,
      ...reminders.value.inactive,
      ...reminders.value.followDue,
    ]
  }
  return reminders.value[currentType.value]
})

const emptyTitle = computed(() => (currentType.value === 'all' ? '暂无提醒' : `暂无${getTypeLabel(currentType.value)}提醒`))

const setType = (type: ReminderTab) => {
  currentType.value = type
}

const getTypeLabel = (type?: ReminderTab) => {
  const map: Record<ReminderTab, string> = {
    all: '全部',
    birthday: '生日',
    expiring: '到期',
    lowTimes: '余次',
    inactive: '沉默',
    followDue: '跟进',
  }
  return map[type || 'all']
}

const getReason = (item: CustomerReminderItem) => {
  if (item.type === 'birthday') {
    if (item.birthdayInDays === 0) return '今天生日'
    if (typeof item.birthdayInDays === 'number') return `${item.birthdayInDays} 天后生日`
    return '未来 7 天内生日'
  }
  if (item.type === 'expiring') return '会员卡 7 天内到期'
  if (item.type === 'lowTimes') return '次卡剩余次数不足'
  if (item.type === 'inactive') return '最近 14 天没有上课记录'
  if (item.type === 'followDue') return item.nextFollowDate ? `跟进已到期：${formatDate(item.nextFollowDate)}` : '跟进已到期'
  return '需要处理'
}

const getLastClassText = (date?: string | null) => {
  if (!date) return '暂无上课'
  const days = Math.floor((Date.now() - new Date(date).getTime()) / 86400000)
  if (days <= 0) return '今天上课'
  if (days === 1) return '昨天上课'
  if (days < 30) return `${days} 天前上课`
  return formatDate(date)
}

const getMeta = (item: CustomerReminderItem) => {
  const activeCardCount = item.stats?.activeCardCount ?? 0
  const completedClassCount = item.stats?.completedClassCount ?? 0
  const lastClass = getLastClassText(item.stats?.lastClassAt || item.lastVisitDate)
  return `${activeCardCount} 张有效卡 · ${completedClassCount} 次上课 · ${lastClass}`
}

const loadReminders = async () => {
  loading.value = true
  try {
    reminders.value = await getCustomerReminders()
  } catch (error) {
    console.error('加载顾客提醒失败:', error)
    reminders.value = emptyReminders()
    uni.showToast({ title: '加载提醒失败', icon: 'none' })
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const onRefresh = () => {
  refreshing.value = true
  loadReminders()
}

const goStudentDetail = (studentId: number) => {
  uni.navigateTo({ url: `/pages/coach/student-detail/index?id=${studentId}` })
}

onShow(() => {
  if (!coachPageGuard()) return
  loadReminders()
})

onLoad((options: any) => {
  const type = String(options?.type || '')
  if (tabs.some((item) => item.type === type)) {
    currentType.value = type as ReminderTab
  }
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

  &__summary {
    padding: 28rpx;
    border: 1rpx solid transparent;
    border-radius: 28rpx;
    margin-bottom: 22rpx;
  }

  &__summary-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20rpx;
    margin-bottom: 22rpx;
  }

  &__summary-title {
    display: block;
    font-size: 32rpx;
    font-weight: 900;
  }

  &__summary-subtitle {
    display: block;
    margin-top: 8rpx;
    font-size: 23rpx;
  }

  &__summary-badge {
    width: 72rpx;
    height: 72rpx;
    border-radius: 22rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 32rpx;
    font-weight: 900;
    flex-shrink: 0;
  }

  &__summary-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 10rpx;
  }

  &__summary-item {
    min-height: 96rpx;
    border-radius: 18rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6rpx;
  }

  &__summary-value {
    font-size: 30rpx;
    font-weight: 900;
    line-height: 1;
  }

  &__summary-label {
    font-size: 20rpx;
    line-height: 1;
  }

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
    max-width: 260rpx;
  }

  &__tag {
    padding: 5rpx 14rpx;
    border-radius: 999rpx;
    font-size: 20rpx;
    font-weight: 700;
    flex-shrink: 0;
  }

  &__reason {
    display: block;
    margin-top: 10rpx;
    font-size: 25rpx;
    line-height: 1.4;
  }

  &__meta {
    display: block;
    margin-top: 6rpx;
    font-size: 22rpx;
    line-height: 1.4;
  }
}
</style>
