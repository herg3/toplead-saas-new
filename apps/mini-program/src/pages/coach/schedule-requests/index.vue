<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="调课管理" fallback-url="/pages/coach/schedule/index" />

    <view class="page__tabs" :style="{ background: tc.bgColor }">
      <view
        v-for="item in manageTabs"
        :key="item.value"
        class="page__tab"
        :style="activeTab === item.value
          ? { background: `linear-gradient(135deg, ${tc.primaryColor}F5, ${tc.secondaryColor}F5)`, color: '#211a13', borderColor: 'transparent', fontWeight: '700' }
          : { background: tc.surfaceColor, color: tc.textSecondaryColor, borderColor: tc.outlineColor }"
        @tap="switchTab(item.value)"
      >
        <text>{{ item.label }}</text>
      </view>
    </view>

    <scroll-view
      scroll-y
      class="page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="page__inner">
        <view v-if="activeTab === 'manage'">
          <view
            class="page__hero"
            :style="{
              background: `linear-gradient(135deg, ${tc.primaryColor}2E, ${tc.secondaryColor}14), ${tc.surfaceColor}`,
              borderColor: tc.outlineColor,
              boxShadow: tc.cardShadow,
            }"
          >
            <text :style="{ color: tc.primaryColor, fontSize: '18rpx', letterSpacing: '4rpx', display: 'block' }">CHANGE REQUESTS</text>
            <text class="page__hero-title" :style="{ color: tc.textColor }">从排课里直接发起调课</text>
            <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', lineHeight: '1.7', display: 'block', marginTop: '10rpx' }">
              选择待处理课程后，会直接进入课程详情页并自动打开调课或代课弹窗。
            </text>
          </view>

          <LoadingSpinner v-if="scheduleLoading && upcomingSchedules.length === 0" text="加载可调课排班..." />

          <EmptyState
            v-else-if="upcomingSchedules.length === 0"
            icon="○"
            title="暂无可处理排课"
            subtitle="当前没有待上课的排班，先去排课页新增课程。"
            :show-button="true"
            button-text="去排课"
            @click="goSchedulePage"
          />

          <view v-else class="page__list">
            <view
              v-for="item in upcomingSchedules"
              :key="item.id"
              class="page__card"
              :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
            >
              <view class="page__card-head">
                <text :style="{ color: tc.primaryColor, fontSize: '22rpx' }">待处理排课</text>
                <view class="page__chip" :style="getChipStyle('PENDING')">
                  <text>{{ getScheduleStatusLabel(item.status) }}</text>
                </view>
              </view>

              <text class="page__card-title" :style="{ color: tc.textColor }">{{ item.courseName }}</text>
              <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', display: 'block', lineHeight: '1.7' }">{{ formatDateTimeText(item.startTime) }} - {{ formatClock(item.endTime) }}</text>
              <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', display: 'block', lineHeight: '1.7' }">{{ item.location || '待定场地' }} · {{ item.studentCount || 0 }} 人已约</text>

              <view class="page__action-row">
                <ThemeButton type="default" size="large" @click="goActionPage(item, 'substitute')">
                  代课申请
                </ThemeButton>
                <ThemeButton type="primary" size="large" @click="goActionPage(item, 'reschedule')">
                  调课申请
                </ThemeButton>
              </view>
            </view>
          </view>
        </view>

        <view v-else>
          <view class="page__status-tabs">
            <view
              v-for="item in statusOptions"
              :key="item.value"
              class="page__status-tab"
              :style="filters.status === item.value
                ? { background: `linear-gradient(135deg, ${tc.primaryColor}F5, ${tc.secondaryColor}F5)`, color: '#211a13', borderColor: 'transparent', fontWeight: '700' }
                : { background: tc.surfaceColor, color: tc.textSecondaryColor, borderColor: tc.outlineColor }"
              @tap="switchStatus(item.value)"
            >
              <text>{{ item.label }}</text>
            </view>
          </view>

          <LoadingSpinner v-if="historyLoading && list.length === 0" text="加载申请记录..." />

          <view v-else-if="list.length" class="page__list">
            <view
              v-for="item in list"
              :key="item.id"
              class="page__card"
              :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
            >
              <view class="page__card-head">
                <text :style="{ color: tc.primaryColor, fontSize: '22rpx' }">{{ getActionLabel(item.actionType) }}</text>
                <view class="page__chip" :style="getChipStyle(item.status)">
                  <text>{{ getStatusLabel(item.status) }}</text>
                </view>
              </view>

              <text class="page__card-title" :style="{ color: tc.textColor }">{{ item.schedule?.course?.name || '未命名课程' }}</text>
              <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', display: 'block', lineHeight: '1.7' }">原排课：{{ formatDateTimeText(item.schedule?.startTime) }}</text>
              <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', display: 'block', lineHeight: '1.7' }">作用范围：{{ getScopeLabel(item.applyScope) }}</text>

              <text v-if="item.actionType === 'RESCHEDULE'" :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', display: 'block', lineHeight: '1.7' }">
                变更后：{{ formatDateTimeText(item.payload?.startTime) }} - {{ formatTime(item.payload?.endTime) }}
              </text>
              <text v-else :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', display: 'block', lineHeight: '1.7' }">
                代课教练 ID：{{ item.payload?.coachId || '-' }}
              </text>

              <view v-if="item.reason" class="page__card-block" :style="{ borderColor: tc.outlineColor }">
                <text :style="{ color: tc.textSecondaryColor, fontSize: '22rpx', display: 'block', marginBottom: '8rpx' }">申请说明</text>
                <text :style="{ color: tc.textColor, fontSize: '24rpx', lineHeight: '1.7' }">{{ item.reason }}</text>
              </view>

              <view v-if="item.auditRemark" class="page__card-block" :style="{ borderColor: tc.outlineColor }">
                <text :style="{ color: tc.textSecondaryColor, fontSize: '22rpx', display: 'block', marginBottom: '8rpx' }">审批备注</text>
                <text :style="{ color: tc.textColor, fontSize: '24rpx', lineHeight: '1.7' }">{{ item.auditRemark }}</text>
              </view>

              <view class="page__card-footer">
                <text :style="{ color: tc.textSecondaryColor, fontSize: '22rpx' }">{{ formatDateTimeText(item.createdAt) }}</text>
              </view>
            </view>
          </view>

          <EmptyState
            v-else
            icon="○"
            title="暂无申请记录"
            subtitle="提交调课或代课申请后，会在这里显示审批进度。"
          />
        </view>

        <view class="page__safe-bottom"></view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import EmptyState from '@/components/empty-state.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import ThemeButton from '@/components/theme-button.vue'
import { getSchedule, getScheduleChangeRequests } from '@/services/coach-service'
import type { Schedule, ScheduleChangeRequestItem } from '@/types/coach'
import { coachPageGuard } from '@/utils/coach-auth'

const { tc, pageStyle } = usePageTheme()

const manageTabs = [
  { label: '发起调课', value: 'manage' },
  { label: '申请记录', value: 'history' },
] as const

const statusOptions = [
  { label: '待审批', value: 'PENDING' },
  { label: '已通过', value: 'APPROVED' },
  { label: '已拒绝', value: 'REJECTED' },
]

const activeTab = ref<'manage' | 'history'>('manage')
const filters = ref({ status: 'PENDING', page: 1, pageSize: 20 })
const refreshing = ref(false)
const scheduleLoading = ref(false)
const historyLoading = ref(false)
const list = ref<ScheduleChangeRequestItem[]>([])
const scheduleList = ref<Schedule[]>([])

const upcomingSchedules = computed(() => {
  const now = Date.now()
  return [...scheduleList.value]
    .filter((item) => item.status === 'SCHEDULED')
    .filter((item) => {
      const time = new Date(item.startTime).getTime()
      return Number.isNaN(time) || time >= now
    })
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
})

const getChipStyle = (status?: string) => {
  const s = (status || '').toUpperCase()
  if (s === 'APPROVED') return { background: 'rgba(121, 186, 143, 0.12)', color: '#79ba8f' }
  if (s === 'REJECTED') return { background: 'rgba(219, 126, 114, 0.12)', color: '#db7e72' }
  return { background: `${tc.value.primaryColor}1F`, color: tc.value.primaryColor }
}

const loadManageList = async () => {
  scheduleLoading.value = true
  try {
    scheduleList.value = await getSchedule(new Date().toISOString().split('T')[0], 'month')
  } catch (error) {
    console.error('load coach schedule manage list failed', error)
    scheduleList.value = []
    uni.showToast({ title: '加载排课失败', icon: 'none' })
  } finally {
    scheduleLoading.value = false
  }
}

const loadHistoryList = async () => {
  historyLoading.value = true
  try {
    const result = await getScheduleChangeRequests(filters.value)
    list.value = result.items || []
  } catch (error) {
    console.error('load schedule requests failed', error)
    list.value = []
    uni.showToast({ title: '加载记录失败', icon: 'none' })
  } finally {
    historyLoading.value = false
  }
}

const loadCurrentTab = async () => {
  if (activeTab.value === 'manage') await loadManageList()
  else await loadHistoryList()
  refreshing.value = false
  uni.stopPullDownRefresh()
}

const switchTab = (tab: 'manage' | 'history') => {
  if (activeTab.value === tab) return
  activeTab.value = tab
  void loadCurrentTab()
}

const switchStatus = (status: string) => {
  if (filters.value.status === status) return
  filters.value.status = status
  filters.value.page = 1
  if (activeTab.value === 'history') void loadHistoryList()
}

const goActionPage = (item: Schedule, action: 'reschedule' | 'substitute') => {
  uni.navigateTo({
    url: `/pages/coach/course-detail/index?id=${item.id}&date=${String(item.startTime).split('T')[0]}&action=${action}`,
  })
}

const goSchedulePage = () => { uni.navigateTo({ url: '/pages/coach/schedule/index' }) }

const getActionLabel = (value?: string) => {
  if (value === 'SUBSTITUTE') return '代课申请'
  if (value === 'RESCHEDULE') return '调课申请'
  return value || '申请'
}

const getStatusLabel = (value?: string) => {
  if (value === 'APPROVED') return '已通过'
  if (value === 'REJECTED') return '已拒绝'
  return '待审批'
}

const getScheduleStatusLabel = (value?: string) => {
  if (value === 'IN_PROGRESS') return '进行中'
  if (value === 'COMPLETED') return '已完成'
  if (value === 'CANCELLED') return '已取消'
  return '待上课'
}

const getScopeLabel = (value?: string) => {
  if (value === 'future') return '本次及后续'
  if (value === 'series') return '整个系列'
  return '仅本次'
}

const formatDateTimeText = (value?: string) => {
  if (!value) return '-'
  const date = new Date(value)
  if (!Number.isNaN(date.getTime())) {
    const yyyy = date.getFullYear()
    const mm = String(date.getMonth() + 1).padStart(2, '0')
    const dd = String(date.getDate()).padStart(2, '0')
    const hh = String(date.getHours()).padStart(2, '0')
    const mi = String(date.getMinutes()).padStart(2, '0')
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}`
  }
  return String(value).replace('T', ' ').slice(0, 16)
}

const formatTime = (value?: string) => {
  if (!value) return '-'
  const raw = String(value)
  if (/^\d{2}:\d{2}/.test(raw)) return raw.slice(0, 5)
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return '-'
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

const formatClock = (value?: string) => formatTime(value)

const onRefresh = () => {
  refreshing.value = true
  void loadCurrentTab()
}

onShow(() => {
  if (!coachPageGuard()) return
  void loadCurrentTab()
})

onPullDownRefresh(() => { void loadCurrentTab() })
</script>

<style lang="scss" scoped>
.page {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  &__tabs {
    display: flex;
    gap: 16rpx;
    padding: 24rpx 24rpx 20rpx;
  }

  &__tab {
    flex: 1;
    text-align: center;
    padding: 14rpx 28rpx;
    border-radius: 999rpx;
    border: 1rpx solid;
    font-size: 24rpx;
  }

  &__status-tabs {
    display: flex;
    gap: 16rpx;
    margin-bottom: 20rpx;
  }

  &__status-tab {
    padding: 14rpx 28rpx;
    border-radius: 999rpx;
    border: 1rpx solid;
    font-size: 24rpx;
  }

  &__scroll {
    flex: 1;
    height: 0;
  }

  &__inner {
    padding: 0 24rpx;
    box-sizing: border-box;
  }

  &__hero {
    border-radius: 30rpx;
    border: 1rpx solid;
    padding: 30rpx 28rpx;
    margin-bottom: 22rpx;
  }

  &__hero-title {
    display: block;
    margin-top: 12rpx;
    font-size: 38rpx;
    font-weight: 900;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 20rpx;
  }

  &__card {
    border-radius: 28rpx;
    border: 1rpx solid;
    padding: 28rpx;
  }

  &__card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16rpx;
  }

  &__chip {
    padding: 8rpx 18rpx;
    border-radius: 999rpx;
    font-size: 22rpx;
  }

  &__card-title {
    display: block;
    font-size: 30rpx;
    font-weight: 700;
    margin-bottom: 12rpx;
  }

  &__card-block {
    margin-top: 18rpx;
    padding-top: 18rpx;
    border-top: 1rpx solid;
  }

  &__action-row {
    display: flex;
    gap: 16rpx;
    margin-top: 20rpx;
  }

  &__card-footer {
    margin-top: 18rpx;
  }

  &__safe-bottom {
    height: 80rpx;
  }
}
</style>
