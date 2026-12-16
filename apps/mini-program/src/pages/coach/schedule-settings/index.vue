<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="排班设置" fallback-url="/pages/coach/schedule/index" />

    <!-- 加载状态 -->
    <LoadingSpinner v-if="loading" text="加载中..." />

    <!-- 内容 -->
    <scroll-view v-else scroll-y class="page__scroll">
      <view class="page__inner">
        <!-- 批量设置 -->
        <view class="page__batch" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text :style="{ color: tc.textColor, fontSize: '28rpx', fontWeight: '600' }">批量设置</text>
          <view class="page__batch-actions">
            <ThemeButton type="default" size="small" @click="selectAll">全选</ThemeButton>
            <ThemeButton type="default" size="small" @click="clearAll">清空</ThemeButton>
          </view>
        </view>

        <!-- 周视图 -->
        <view class="page__calendar">
          <view
            v-for="day in weekDays"
            :key="day.value"
            class="page__day"
            :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
          >
            <view class="page__day-header" :style="{ borderColor: tc.outlineColor }">
              <text :style="{ color: tc.textColor, fontSize: '28rpx', fontWeight: '600' }">{{ day.label }}</text>
              <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx' }">{{ getDateForDay(day.value) }}</text>
            </view>

            <view class="page__time-slots">
              <view
                v-for="slot in timeSlots"
                :key="slot.value"
                class="page__time-slot"
                :style="isSlotSelected(day.value, slot.value)
                  ? { background: `${tc.primaryColor}1A`, borderColor: tc.primaryColor }
                  : { background: tc.softFillColor, borderColor: 'transparent' }"
                @click="toggleSlot(day.value, slot.value)"
              >
                <text :style="{ color: isSlotSelected(day.value, slot.value) ? tc.primaryColor : tc.textColor, fontSize: '24rpx', fontWeight: '600' }">{{ slot.label }}</text>
                <text :style="{ color: isSlotSelected(day.value, slot.value) ? tc.primaryColor : tc.textSecondaryColor, fontSize: '20rpx' }">{{ slot.time }}</text>
              </view>
            </view>
          </view>
        </view>

        <!-- 说明 -->
        <view class="page__tips" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text :style="{ color: tc.textColor, fontSize: '28rpx', fontWeight: '600', display: 'block', marginBottom: '16rpx' }">💡 温馨提示</text>
          <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', lineHeight: '1.8', display: 'block', marginBottom: '8rpx' }">• 点击时间段可设置为可上课/不可上课</text>
          <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', lineHeight: '1.8', display: 'block', marginBottom: '8rpx' }">• 高亮表示可上课，灰色表示不可上课</text>
          <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', lineHeight: '1.8', display: 'block', marginBottom: '8rpx' }">• 设置后会影响学员的预约选择</text>
          <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', lineHeight: '1.8', display: 'block' }">• 建议提前规划好每周的上课时间</text>
        </view>

        <!-- 保存按钮 -->
        <view class="page__actions">
          <ThemeButton type="primary" size="large" block :loading="saving" @click="saveScheduleSettings">
            保存设置
          </ThemeButton>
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
import { getScheduleSettings, updateScheduleSettings } from '@/services/coach-service'
import type { ScheduleSlot } from '@/types/coach'
import PageTopBar from '@/components/page-top-bar.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import ThemeButton from '@/components/theme-button.vue'

const { tc, pageStyle } = usePageTheme()

const weekDays = [
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
  { label: '周日', value: 0 },
]

const timeSlots = [
  { label: '早晨', value: 'early-morning', time: '06:00-09:00' },
  { label: '上午', value: 'morning', time: '09:00-12:00' },
  { label: '中午', value: 'noon', time: '12:00-14:00' },
  { label: '下午', value: 'afternoon', time: '14:00-18:00' },
  { label: '晚上', value: 'evening', time: '18:00-21:00' },
  { label: '深夜', value: 'night', time: '21:00-23:00' },
]

const loading = ref(false)
const saving = ref(false)
const selectedSlots = ref<ScheduleSlot[]>([])

const getDateForDay = (dayOfWeek: number) => {
  const today = new Date()
  const currentDay = today.getDay()
  const diff = dayOfWeek - currentDay
  const targetDate = new Date(today)
  targetDate.setDate(today.getDate() + diff)
  return `${targetDate.getMonth() + 1}/${targetDate.getDate()}`
}

const isSlotSelected = (day: number, slot: string) => {
  return selectedSlots.value.some(item => item.dayOfWeek === day && item.timeSlot === slot)
}

const toggleSlot = (day: number, slot: string) => {
  const index = selectedSlots.value.findIndex(item => item.dayOfWeek === day && item.timeSlot === slot)
  if (index > -1) selectedSlots.value.splice(index, 1)
  else selectedSlots.value.push({ dayOfWeek: day, timeSlot: slot })
}

const selectAll = () => {
  const allSlots: ScheduleSlot[] = []
  weekDays.forEach(day => {
    timeSlots.forEach(slot => {
      allSlots.push({ dayOfWeek: day.value, timeSlot: slot.value })
    })
  })
  selectedSlots.value = allSlots
}

const clearAll = () => {
  uni.showModal({
    title: '清空设置',
    content: '确定要清空所有排班设置吗？',
    success: (res) => { if (res.confirm) selectedSlots.value = [] },
  })
}

const loadScheduleSettings = async () => {
  loading.value = true
  try {
    const settings = await getScheduleSettings()
    selectedSlots.value = settings
  } catch (error) {
    console.error('加载排班设置失败:', error)
    uni.showToast({ title: '加载失败，请重试', icon: 'none' })
  } finally {
    loading.value = false
  }
}

const saveScheduleSettings = async () => {
  if (selectedSlots.value.length === 0) {
    uni.showModal({
      title: '提示',
      content: '您还没有设置任何可上课时间段，确定要保存吗？',
      success: async (res) => { if (res.confirm) await doSave() },
    })
    return
  }
  await doSave()
}

const doSave = async () => {
  saving.value = true
  try {
    await updateScheduleSettings(selectedSlots.value)
    uni.showToast({ title: '保存成功', icon: 'success' })
    setTimeout(() => uni.navigateBack(), 1500)
  } catch (error) {
    console.error('保存排班设置失败:', error)
    uni.showToast({ title: '保存失败，请重试', icon: 'none' })
  } finally {
    saving.value = false
  }
}

onShow(() => {
  if (!coachPageGuard()) return
  loadScheduleSettings()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;

  &__scroll { height: 100vh; }

  &__inner {
    padding: 132rpx 24rpx calc(120rpx + env(safe-area-inset-bottom));
  }

  &__batch {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-radius: 28rpx;
    border: 1rpx solid;
    padding: 24rpx 32rpx;
    margin-bottom: 24rpx;
  }

  &__batch-actions {
    display: flex;
    gap: 16rpx;
  }

  &__calendar {
    display: flex;
    flex-direction: column;
    gap: 16rpx;
    margin-bottom: 24rpx;
  }

  &__day {
    border-radius: 28rpx;
    border: 1rpx solid;
    padding: 24rpx;
  }

  &__day-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16rpx;
    padding-bottom: 16rpx;
    border-bottom: 1rpx solid;
  }

  &__time-slots {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12rpx;
  }

  &__time-slot {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8rpx;
    padding: 16rpx;
    border: 2rpx solid;
    border-radius: 12rpx;

    &:active { opacity: 0.7; }
  }

  &__tips {
    border-radius: 28rpx;
    border: 1rpx solid;
    padding: 32rpx;
    margin-bottom: 24rpx;
  }

  &__actions {
    margin-bottom: 24rpx;
  }
}
</style>
