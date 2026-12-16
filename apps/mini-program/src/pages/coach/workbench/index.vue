<template>
  <view class="page" :style="pageStyle">
    <BrandHeader />

    <LoadingSpinner v-if="loading" text="加载中..." />

    <scroll-view
      v-else
      scroll-y
      class="page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="page__inner">
        <view
          class="page__coach-hero"
          :style="{ background: `linear-gradient(135deg, ${tc.primaryColor}33, ${tc.secondaryColor}12)`, borderColor: tc.outlineColor }"
        >
          <view class="page__coach-hero-text">
            <text class="page__coach-hero-title" :style="{ color: tc.textColor }">教练工作台</text>
            <text class="page__coach-hero-subtitle" :style="{ color: tc.textSecondaryColor }">授课、核销、学员跟进</text>
          </view>
          <view class="page__coach-hero-badge" :style="{ color: tc.primaryTextColor, background: tc.softFillColor }">
            COACH
          </view>
        </view>

        <!-- 今日数据 -->
        <view class="page__stats">
          <view
            class="page__stat"
            :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
            @click="goSchedule"
          >
            <text class="page__stat-value" :style="{ color: tc.primaryTextColor }">{{ stats.todayCourses }}</text>
            <text class="page__stat-unit" :style="{ color: tc.textMutedColor }">节</text>
            <text class="page__stat-label" :style="{ color: tc.textMutedColor }">今日课程</text>
          </view>
          <view
            class="page__stat"
            :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
            @click="goStudents"
          >
            <text class="page__stat-value" :style="{ color: tc.primaryTextColor }">{{ stats.todayStudents }}</text>
            <text class="page__stat-unit" :style="{ color: tc.textMutedColor }">人</text>
            <text class="page__stat-label" :style="{ color: tc.textMutedColor }">今日学员</text>
          </view>
          <view
            class="page__stat"
            :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
            @click="goEarnings"
          >
            <text class="page__stat-value" :style="{ color: tc.primaryTextColor }">{{ stats.todayIncome }}</text>
            <text class="page__stat-unit" :style="{ color: tc.textMutedColor }">元</text>
            <text class="page__stat-label" :style="{ color: tc.textMutedColor }">预计收入</text>
          </view>
        </view>

        <!-- 开卡销售 -->
        <view
          class="page__card"
          :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
        >
          <view class="page__card-header">
            <text class="page__card-title" :style="{ color: tc.textColor }">开卡销售</text>
            <text class="page__card-more" :style="{ color: tc.textMutedColor }">本人本期</text>
          </view>
          <view class="page__sales-grid">
            <view class="page__sales-primary" :style="{ background: tc.softFillColor }">
              <text class="page__sales-value" :style="{ color: tc.primaryTextColor }">{{ formatMoney(salesSummary.saleAmount) }}</text>
              <text class="page__sales-label" :style="{ color: tc.textMutedColor }">开卡业绩</text>
            </view>
            <view class="page__sales-item" :style="{ background: tc.softFillColor }">
              <text class="page__sales-value" :style="{ color: tc.primaryTextColor }">{{ salesSummary.cardCount }}</text>
              <text class="page__sales-label" :style="{ color: tc.textMutedColor }">单数</text>
            </view>
            <view class="page__sales-item" :style="{ background: tc.softFillColor }">
              <text class="page__sales-value" :style="{ color: tc.primaryTextColor }">{{ salesSummary.newCustomerCount }}</text>
              <text class="page__sales-label" :style="{ color: tc.textMutedColor }">新客</text>
            </view>
            <view class="page__sales-item" :style="{ background: tc.softFillColor }">
              <text class="page__sales-value" :style="{ color: tc.primaryTextColor }">{{ salesSummary.renewalCount }}</text>
              <text class="page__sales-label" :style="{ color: tc.textMutedColor }">续卡</text>
            </view>
            <view class="page__sales-item" :style="{ background: tc.softFillColor }">
              <text class="page__sales-value" :style="{ color: tc.primaryTextColor }">{{ formatRate(salesSummary.churnRate) }}</text>
              <text class="page__sales-label" :style="{ color: tc.textMutedColor }">流失率</text>
            </view>
          </view>
        </view>

        <!-- 快捷入口 -->
        <view
          class="page__actions"
          :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
        >
          <view class="page__action" @click="handleQuickAction('verify')">
            <view class="page__action-icon" :style="{ background: tc.softFillColor }">
              <AppIcon name="scan" :size="44" :color="tc.primaryTextColor" />
            </view>
            <text class="page__action-text" :style="{ color: tc.textSecondaryColor }">扫码核销</text>
          </view>
          <view class="page__action" @click="handleQuickAction('schedule')">
            <view class="page__action-icon" :style="{ background: tc.softFillColor }">
              <AppIcon name="courses" :size="44" :color="tc.primaryTextColor" />
            </view>
            <text class="page__action-text" :style="{ color: tc.textSecondaryColor }">我的课表</text>
          </view>
          <view class="page__action" @click="handleQuickAction('students')">
            <view class="page__action-icon" :style="{ background: tc.softFillColor }">
              <AppIcon name="group" :size="44" :color="tc.primaryTextColor" />
            </view>
            <text class="page__action-text" :style="{ color: tc.textSecondaryColor }">我的学员</text>
          </view>
          <view class="page__action" @click="handleQuickAction('cardSales')">
            <view class="page__action-icon" :style="{ background: tc.softFillColor }">
              <AppIcon name="card" :size="44" :color="tc.primaryTextColor" />
            </view>
            <text class="page__action-text" :style="{ color: tc.textSecondaryColor }">售卡</text>
          </view>
          <view class="page__action" @click="handleQuickAction('earnings')">
            <view class="page__action-icon" :style="{ background: tc.softFillColor }">
              <AppIcon name="wallet" :size="44" :color="tc.primaryTextColor" />
            </view>
            <text class="page__action-text" :style="{ color: tc.textSecondaryColor }">我的收入</text>
          </view>
        </view>

        <!-- 顾客提醒 -->
        <view
          class="page__card"
          :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
        >
          <view class="page__card-header">
            <text class="page__card-title" :style="{ color: tc.textColor }">顾客提醒</text>
            <text class="page__card-more" :style="{ color: tc.primaryTextColor }" @click="goReminders()">查看全部 ›</text>
          </view>
          <view class="page__reminder-grid">
            <view class="page__reminder-item" :style="{ background: tc.softFillColor }" @click="goReminders('birthday')">
              <text class="page__reminder-value" :style="{ color: tc.primaryTextColor }">{{ reminders.birthday.length }}</text>
              <text class="page__reminder-label" :style="{ color: tc.textMutedColor }">生日</text>
            </view>
            <view class="page__reminder-item" :style="{ background: tc.softFillColor }" @click="goReminders('expiring')">
              <text class="page__reminder-value" :style="{ color: tc.primaryTextColor }">{{ reminders.expiring.length }}</text>
              <text class="page__reminder-label" :style="{ color: tc.textMutedColor }">到期</text>
            </view>
            <view class="page__reminder-item" :style="{ background: tc.softFillColor }" @click="goReminders('lowTimes')">
              <text class="page__reminder-value" :style="{ color: tc.primaryTextColor }">{{ reminders.lowTimes.length }}</text>
              <text class="page__reminder-label" :style="{ color: tc.textMutedColor }">余次</text>
            </view>
            <view class="page__reminder-item" :style="{ background: tc.softFillColor }" @click="goReminders('inactive')">
              <text class="page__reminder-value" :style="{ color: tc.primaryTextColor }">{{ reminders.inactive.length }}</text>
              <text class="page__reminder-label" :style="{ color: tc.textMutedColor }">沉默</text>
            </view>
            <view class="page__reminder-item" :style="{ background: tc.softFillColor }" @click="goReminders('followDue')">
              <text class="page__reminder-value" :style="{ color: tc.primaryTextColor }">{{ reminders.followDue.length }}</text>
              <text class="page__reminder-label" :style="{ color: tc.textMutedColor }">跟进</text>
            </view>
          </view>
        </view>

        <!-- 今日课表 -->
        <view
          class="page__card"
          :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
        >
          <view class="page__card-header">
            <text class="page__card-title" :style="{ color: tc.textColor }">今日课表</text>
            <text class="page__card-more" :style="{ color: tc.primaryTextColor }" @click="goSchedule">查看全部 ›</text>
          </view>

          <EmptyState
            v-if="todaySchedules.length === 0"
            icon="○"
            title="今日暂无课程"
            subtitle="可到课表页查看更多安排"
          />

          <view v-else class="page__schedule-list">
            <view
              v-for="item in todaySchedules"
              :key="item.id || item.courseId"
              class="page__schedule-item"
              :style="{ background: tc.softFillColor, borderColor: tc.outlineColor }"
              @click="goScheduleDetail(item)"
            >
              <view class="page__schedule-time">
                <text class="page__schedule-start" :style="{ color: tc.textColor }">{{ formatScheduleTime(item.startTime) }}</text>
                <view class="page__schedule-line" :style="{ background: tc.outlineColor }"></view>
                <text class="page__schedule-end" :style="{ color: tc.textColor }">{{ formatScheduleTime(item.endTime) }}</text>
              </view>
              <view class="page__schedule-info">
                <text class="page__schedule-name" :style="{ color: tc.textColor }">{{ item.courseName }}</text>
                <text class="page__schedule-meta" :style="{ color: tc.textMutedColor }">
                  {{ item.location || '待定场地' }} · {{ item.studentCount || 0 }} 人已约
                </text>
              </view>
              <view
                class="page__schedule-status"
                :class="`page__schedule-status--${(item.status || '').toLowerCase()}`"
                :style="getStatusStyle(item.status)"
              >
                {{ getScheduleStatusText(item.status) }}
              </view>
            </view>
          </view>
        </view>

        <!-- 待办事项 -->
        <view
          v-if="todos.length > 0"
          class="page__card"
          :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
        >
          <view class="page__card-header">
            <text class="page__card-title" :style="{ color: tc.textColor }">待办事项</text>
          </view>
          <view class="page__todo-list">
            <view
              v-for="todo in todos"
              :key="todo.id"
              class="page__todo"
              :style="{ background: tc.softFillColor, borderColor: tc.outlineColor }"
              @click="handleTodo(todo)"
            >
              <text class="page__todo-icon">{{ todo.icon }}</text>
              <view class="page__todo-body">
                <text class="page__todo-title" :style="{ color: tc.textColor }">{{ todo.title }}</text>
                <text class="page__todo-desc" :style="{ color: tc.textMutedColor }">{{ todo.description }}</text>
              </view>
              <text class="page__todo-arrow" :style="{ color: tc.textMutedColor }">›</text>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>

    <CustomTabBar mode="coach" current="/pages/coach/workbench/index" />
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import { coachPageGuard } from '@/utils/coach-auth'
import { getWorkbenchStats, getSchedule, getCustomerReminders, getCoachSalesSummary } from '@/services/coach-service'
import { scanAndVerify } from '@/services/verification-service'
import type { CoachSalesSummary, CoachStats, CustomerReminders, CustomerReminderType, Schedule } from '@/types/coach'
import BrandHeader from '@/components/brand-header.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import EmptyState from '@/components/empty-state.vue'
import AppIcon from '@/components/AppIcon.vue'
import CustomTabBar from '@/components/CustomTabBar/index.vue'

const { tc, pageStyle } = usePageTheme()

const loading = ref(false)
const refreshing = ref(false)

const stats = ref<CoachStats>({
  todayCourses: 0,
  todayStudents: 0,
  todayIncome: 0,
  weekCourses: 0,
  monthIncome: 0,
})

const todaySchedules = ref<Schedule[]>([])
const emptyReminders = (): CustomerReminders => ({
  birthday: [],
  expiring: [],
  lowTimes: [],
  inactive: [],
  followDue: [],
  total: 0,
})
const reminders = ref<CustomerReminders>(emptyReminders())
const emptySalesSummary = (): CoachSalesSummary => ({
  coachId: 0,
  coachName: '',
  coachAvatar: '',
  saleAmount: 0,
  cardCount: 0,
  customerCount: 0,
  newCustomerCount: 0,
  renewalCount: 0,
  averageOrderAmount: 0,
  refundOrVoidCount: 0,
  responsibleCustomerCount: 0,
  churnedCustomerCount: 0,
  riskCustomerCount: 0,
  churnRate: 0,
})
const salesSummary = ref<CoachSalesSummary>(emptySalesSummary())

const todos = ref<Array<{
  id: number
  icon: string
  title: string
  description: string
  type: string
}>>([])

const formatScheduleTime = (time: string) => {
  if (!time) return '--:--'
  try {
    const d = new Date(time)
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  } catch {
    return '--:--'
  }
}

const getScheduleStatusText = (status: string) => {
  const map: Record<string, string> = {
    SCHEDULED: '待上课',
    IN_PROGRESS: '进行中',
    COMPLETED: '已完成',
    CANCELLED: '已取消',
  }
  return map[status] || '待确认'
}

const getStatusStyle = (status: string) => {
  const s = (status || '').toUpperCase()
  if (s === 'SCHEDULED') return { background: `${tc.value.primaryColor}1F`, color: tc.value.primaryTextColor }
  if (s === 'IN_PROGRESS') return { background: 'rgba(121, 186, 143, 0.12)', color: '#79ba8f' }
  if (s === 'COMPLETED') return { background: 'rgba(151, 143, 128, 0.12)', color: tc.value.textMutedColor }
  if (s === 'CANCELLED') return { background: 'rgba(219, 126, 114, 0.12)', color: '#db7e72' }
  return {}
}

const formatMoney = (amount: number) => `¥${Number(amount || 0).toFixed(0)}`
const formatRate = (rate: number) => `${Math.round(Number(rate || 0) * 100)}%`

const loadStats = async () => {
  try {
    const data = await getWorkbenchStats()
    stats.value = data
  } catch (error) {
    console.error('加载统计数据失败:', error)
  }
}

const loadTodaySchedule = async () => {
  try {
    const today = new Date().toISOString().split('T')[0]
    const schedules = await getSchedule(today, 'day')
    todaySchedules.value = schedules

    const todoList: typeof todos.value = []
    const upcoming = schedules.filter((s) => s.status === 'SCHEDULED')
    if (upcoming.length > 0) {
      todoList.push({
        id: 1,
        icon: '⏰',
        title: '即将开始的课程',
        description: `您有 ${upcoming.length} 节课程即将开始`,
        type: 'upcoming',
      })
    }
    todos.value = todoList
  } catch (error) {
    console.error('加载今日课表失败:', error)
  }
}

const loadReminders = async () => {
  try {
    reminders.value = await getCustomerReminders()
  } catch (error) {
    console.error('加载顾客提醒失败:', error)
    reminders.value = emptyReminders()
  }
}

const loadSalesSummary = async () => {
  try {
    salesSummary.value = await getCoachSalesSummary()
  } catch (error) {
    console.error('加载开卡销售概览失败:', error)
    salesSummary.value = emptySalesSummary()
  }
}

const loadData = async () => {
  loading.value = true
  try {
    await Promise.all([loadStats(), loadTodaySchedule(), loadReminders(), loadSalesSummary()])
    if (reminders.value.total > 0) {
      todos.value = [
        ...todos.value,
        {
          id: 2,
          icon: '!',
          title: '顾客提醒待处理',
          description: `您有 ${reminders.value.total} 条顾客服务提醒`,
          type: 'reminders',
        },
      ]
    }
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const onRefresh = () => {
  refreshing.value = true
  loadData()
}

const handleQuickAction = async (action: string) => {
  switch (action) {
    case 'verify':
      try {
        await scanAndVerify()
      } catch (error) {
        console.error('核销失败:', error)
      }
      break
    case 'schedule':
      goSchedule()
      break
    case 'students':
      goStudents()
      break
    case 'cardSales':
      goCardSales()
      break
    case 'earnings':
      goEarnings()
      break
  }
}

const goSchedule = () => {
  uni.navigateTo({ url: '/pages/coach/schedule/index' })
}

const goStudents = () => {
  uni.navigateTo({ url: '/pages/coach/students/index' })
}

const goCardSales = () => {
  uni.navigateTo({ url: '/pages/coach/card-sales/index' })
}

const goEarnings = () => {
  uni.navigateTo({ url: '/pages/coach/earnings/index' })
}

const goReminders = (type?: CustomerReminderType) => {
  const query = type ? `?type=${type}` : ''
  uni.navigateTo({ url: `/pages/coach/customer-reminders/index${query}` })
}

const goScheduleDetail = (schedule: Schedule) => {
  uni.navigateTo({ url: `/pages/coach/course-detail/index?id=${schedule.courseId}` })
}

const handleTodo = (todo: (typeof todos.value)[0]) => {
  if (todo.type === 'upcoming') goSchedule()
  if (todo.type === 'reminders') goReminders()
}

onShow(() => {
  if (!coachPageGuard()) return
  loadData()
})
</script>

<style lang="scss" scoped>
.page {
  height: 100vh;
  overflow: hidden;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: calc(172rpx + env(safe-area-inset-top, 0px)) 24rpx calc(160rpx + env(safe-area-inset-bottom));
  }

  &__coach-hero {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20rpx;
    padding: 30rpx 28rpx;
    margin-bottom: 22rpx;
    border: 1rpx solid transparent;
    border-radius: 30rpx;
  }

  &__coach-hero-text {
    display: flex;
    flex-direction: column;
    gap: 8rpx;
  }

  &__coach-hero-title {
    font-size: 38rpx;
    font-weight: 900;
    line-height: 1.2;
  }

  &__coach-hero-subtitle {
    font-size: 24rpx;
    font-weight: 600;
  }

  &__coach-hero-badge {
    flex-shrink: 0;
    padding: 10rpx 18rpx;
    border-radius: 999rpx;
    font-size: 20rpx;
    font-weight: 900;
    letter-spacing: 2rpx;
  }

  /* 数据统计 */
  &__stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16rpx;
    margin-bottom: 22rpx;
  }

  &__stat {
    border: 1rpx solid transparent;
    border-radius: 28rpx;
    padding: 24rpx 18rpx;
    text-align: center;
  }

  &__stat-value {
    display: block;
    font-size: 42rpx;
    font-weight: 900;
  }

  &__stat-unit {
    font-size: 20rpx;
    margin-left: 4rpx;
  }

  &__stat-label {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
  }

  /* 快捷入口 */
  &__actions {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16rpx;
    border: 1rpx solid transparent;
    border-radius: 28rpx;
    padding: 32rpx 16rpx;
    margin-bottom: 22rpx;
  }

  &__action {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12rpx;

    &:active {
      opacity: 0.7;
    }
  }

  &__action-icon {
    width: 96rpx;
    height: 96rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 24rpx;
  }

  &__action-text {
    font-size: 24rpx;
  }

  /* 卡片区块 */
  &__card {
    border: 1rpx solid transparent;
    border-radius: 28rpx;
    padding: 28rpx 24rpx;
    margin-bottom: 22rpx;
  }

  &__card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 22rpx;
  }

  &__card-title {
    font-size: 30rpx;
    font-weight: 800;
  }

  &__card-more {
    font-size: 24rpx;

    &:active {
      opacity: 0.7;
    }
  }

  &__sales-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10rpx;
  }

  &__sales-primary {
    grid-column: span 2;
    min-height: 112rpx;
    border-radius: 20rpx;
    padding: 18rpx;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 8rpx;
  }

  &__sales-item {
    min-height: 112rpx;
    border-radius: 20rpx;
    padding: 18rpx 10rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8rpx;
  }

  &__sales-value {
    display: block;
    font-size: 30rpx;
    font-weight: 900;
    line-height: 1.1;
  }

  &__sales-label {
    display: block;
    font-size: 20rpx;
    line-height: 1;
  }

  &__reminder-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 10rpx;
  }

  &__reminder-item {
    min-height: 96rpx;
    border-radius: 18rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6rpx;

    &:active {
      opacity: 0.7;
    }
  }

  &__reminder-value {
    font-size: 30rpx;
    font-weight: 900;
    line-height: 1;
  }

  &__reminder-label {
    font-size: 20rpx;
    line-height: 1;
  }

  /* 课表列表 */
  &__schedule-list {
    display: flex;
    flex-direction: column;
    gap: 16rpx;
  }

  &__schedule-item {
    display: flex;
    align-items: center;
    gap: 18rpx;
    padding: 20rpx;
    border: 1rpx solid transparent;
    border-radius: 20rpx;

    &:active {
      opacity: 0.7;
    }
  }

  &__schedule-time {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6rpx;
    width: 90rpx;
    flex-shrink: 0;
  }

  &__schedule-start,
  &__schedule-end {
    font-size: 22rpx;
    font-weight: 700;
  }

  &__schedule-line {
    width: 2rpx;
    height: 16rpx;
  }

  &__schedule-info {
    flex: 1;
    min-width: 0;
  }

  &__schedule-name {
    display: block;
    font-size: 28rpx;
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__schedule-meta {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
  }

  &__schedule-status {
    flex-shrink: 0;
    padding: 6rpx 16rpx;
    border-radius: 999rpx;
    font-size: 20rpx;
    font-weight: 600;
  }

  /* 待办事项 */
  &__todo-list {
    display: flex;
    flex-direction: column;
    gap: 14rpx;
  }

  &__todo {
    display: flex;
    align-items: center;
    gap: 18rpx;
    padding: 22rpx;
    border: 1rpx solid transparent;
    border-radius: 20rpx;

    &:active {
      opacity: 0.7;
    }
  }

  &__todo-icon {
    font-size: 40rpx;
    flex-shrink: 0;
  }

  &__todo-body {
    flex: 1;
    min-width: 0;
  }

  &__todo-title {
    display: block;
    font-size: 28rpx;
    font-weight: 700;
  }

  &__todo-desc {
    display: block;
    margin-top: 6rpx;
    font-size: 22rpx;
  }

  &__todo-arrow {
    font-size: 36rpx;
  }
}
</style>
