<template>
  <view class="schedule-timeline">
    <!-- 日期选择器 -->
    <view v-if="showDate" class="schedule-timeline__date">
      <view class="schedule-timeline__date-text">{{ formattedDate }}</view>
    </view>
    
    <!-- 时间轴列表 -->
    <view v-if="schedules.length > 0" class="schedule-timeline__list">
      <view
        v-for="(schedule, index) in schedules"
        :key="schedule.id"
        class="schedule-timeline__item"
        @click="handleScheduleClick(schedule)"
      >
        <!-- 时间轴线 -->
        <view class="schedule-timeline__timeline">
          <view 
            class="schedule-timeline__dot"
            :class="`schedule-timeline__dot--${schedule.status.toLowerCase()}`"
          ></view>
          <view 
            v-if="index < schedules.length - 1"
            class="schedule-timeline__line"
          ></view>
        </view>
        
        <!-- 课程内容 -->
        <view class="schedule-timeline__content">
          <!-- 时间 -->
          <view class="schedule-timeline__time">
            {{ formatTime(schedule.startTime) }} - {{ formatTime(schedule.endTime) }}
          </view>
          
          <!-- 课程信息 -->
          <view class="schedule-timeline__card">
            <view class="schedule-timeline__card-header">
              <text class="schedule-timeline__course-name">{{ schedule.courseName }}</text>
              <view 
                class="schedule-timeline__status"
                :class="`schedule-timeline__status--${schedule.status.toLowerCase()}`"
              >
                {{ getStatusText(schedule.status) }}
              </view>
            </view>
            
            <view class="schedule-timeline__card-body">
              <view class="schedule-timeline__info-item">
                <text class="schedule-timeline__info-icon">📍</text>
                <text class="schedule-timeline__info-text">{{ schedule.location }}</text>
              </view>
              
              <view class="schedule-timeline__info-item">
                <text class="schedule-timeline__info-icon">👥</text>
                <text class="schedule-timeline__info-text">
                  {{ schedule.studentCount }}{{ schedule.maxStudents ? `/${schedule.maxStudents}` : '' }} 人
                </text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>
    
    <!-- 空状态 -->
    <EmptyState
      v-else
      icon="📅"
      title="暂无课程安排"
      subtitle="今天没有课程哦"
    />
  </view>
</template>

<script setup lang="ts">
/**
 * 文件路径: src/components/coach/ScheduleTimeline.vue
 * 功能: 课表时间轴
 * 
 * 使用示例:
 * <ScheduleTimeline
 *   :schedules="scheduleList"
 *   :showDate="true"
 *   @schedule-click="handleScheduleClick"
 * />
 */

import { computed } from 'vue';
import { formatTime as formatTimeUtil, formatDate } from '../../utils/formatters';
import type { Schedule } from '../../types/coach';
import EmptyState from '../empty-state.vue';

/**
 * Props 定义
 */
interface Props {
  /** 课程排期列表 */
  schedules: Schedule[];
  /** 是否显示日期 */
  showDate?: boolean;
  /** 当前日期 */
  currentDate?: string;
}

const props = withDefaults(defineProps<Props>(), {
  showDate: true,
  currentDate: () => new Date().toISOString()
});

/**
 * Emits 定义
 */
const emit = defineEmits<{
  'schedule-click': [schedule: Schedule];
}>();

/**
 * 格式化日期
 */
const formattedDate = computed(() => {
  return formatDate(props.currentDate);
});

/**
 * 格式化时间（HH:mm）
 */
const formatTime = (time: string) => {
  const date = new Date(time);
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
};

/**
 * 获取状态文本
 */
const getStatusText = (status: string) => {
  const statusMap: Record<string, string> = {
    SCHEDULED: '待上课',
    COMPLETED: '已完成',
    CANCELLED: '已取消'
  };
  return statusMap[status] || status;
};

/**
 * 点击课程
 */
const handleScheduleClick = (schedule: Schedule) => {
  emit('schedule-click', schedule);
};
</script>

<style lang="scss" scoped>
.schedule-timeline {
  &__date {
    padding: 24rpx 32rpx;
    background-color: #ffffff;
    border-radius: 16rpx;
    margin-bottom: 24rpx;
  }
  
  &__date-text {
    font-size: 32rpx;
    font-weight: 600;
    color: var(--text-color);
  }
  
  &__list {
    display: flex;
    flex-direction: column;
  }
  
  &__item {
    display: flex;
    gap: 24rpx;
    
    &:active {
      opacity: 0.7;
    }
  }
  
  &__timeline {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-top: 8rpx;
  }
  
  &__dot {
    width: 24rpx;
    height: 24rpx;
    border-radius: 50%;
    flex-shrink: 0;
    
    &--scheduled {
      background-color: var(--primary-color);
    }
    
    &--completed {
      background-color: var(--success-color);
    }
    
    &--cancelled {
      background-color: var(--text-secondary);
    }
  }
  
  &__line {
    width: 2rpx;
    flex: 1;
    background-color: var(--border-color);
    margin: 8rpx 0;
  }
  
  &__content {
    flex: 1;
    padding-bottom: 32rpx;
  }
  
  &__time {
    font-size: 24rpx;
    color: var(--text-secondary);
    margin-bottom: 12rpx;
  }
  
  &__card {
    background-color: #ffffff;
    border-radius: 16rpx;
    padding: 24rpx;
    box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.05);
  }
  
  &__card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16rpx;
  }
  
  &__course-name {
    font-size: 32rpx;
    font-weight: 600;
    color: var(--text-color);
    flex: 1;
  }
  
  &__status {
    padding: 8rpx 16rpx;
    border-radius: 8rpx;
    font-size: 24rpx;
    
    &--scheduled {
      background-color: rgba(24, 144, 255, 0.1);
      color: var(--primary-color);
    }
    
    &--completed {
      background-color: rgba(82, 196, 26, 0.1);
      color: var(--success-color);
    }
    
    &--cancelled {
      background-color: rgba(0, 0, 0, 0.05);
      color: var(--text-secondary);
    }
  }
  
  &__card-body {
    display: flex;
    flex-direction: column;
    gap: 12rpx;
  }
  
  &__info-item {
    display: flex;
    align-items: center;
    gap: 12rpx;
  }
  
  &__info-icon {
    font-size: 28rpx;
  }
  
  &__info-text {
    font-size: 28rpx;
    color: var(--text-secondary);
  }
}
</style>


