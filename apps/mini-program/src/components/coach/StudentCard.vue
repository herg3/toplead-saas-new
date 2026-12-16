<template>
  <view class="student-card" @click="handleClick">
    <!-- 学员信息 -->
    <view class="student-card__header">
      <RemoteImage
        :src="student.avatar || '/static/default-avatar.png'"
        mode="aspectFill"
        class="student-card__avatar"
        fallback="/static/default-avatar.png"
      />
      <view class="student-card__info">
        <view class="student-card__name">{{ student.name }}</view>
        <view class="student-card__phone">{{ student.phone }}</view>
      </view>
    </view>
    
    <!-- 卡片信息 -->
    <view class="student-card__card-info">
      <view class="student-card__card-type">
        {{ getCardTypeName(student.cardType) }}
      </view>
      <view class="student-card__card-detail">
        <text v-if="student.cardType === 'TIMES'">
          剩余 {{ student.remainingTimes }} 次
        </text>
        <text v-else>
          有效期至 {{ formatDate(student.expiryDate) }}
        </text>
      </view>
    </view>
    
    <!-- 标签 -->
    <view v-if="student.tags && student.tags.length > 0" class="student-card__tags">
      <view
        v-for="tag in student.tags"
        :key="tag"
        class="student-card__tag"
      >
        {{ tag }}
      </view>
    </view>
    
    <!-- 最后到访 -->
    <view class="student-card__footer">
      <text class="student-card__last-visit">
        最后到访：{{ formatLastVisit(student.lastVisitDate) }}
      </text>
    </view>
    
    <!-- 快捷操作 -->
    <view v-if="showActions" class="student-card__actions" @click.stop>
      <view class="student-card__action" @click="handleMessage">
        <text class="student-card__action-icon">💬</text>
        <text class="student-card__action-text">发消息</text>
      </view>
      <view class="student-card__action" @click="handleBooking">
        <text class="student-card__action-icon">📅</text>
        <text class="student-card__action-text">预约</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
/**
 * 文件路径: src/components/coach/StudentCard.vue
 * 功能: 学员卡片
 * 
 * 使用示例:
 * <StudentCard
 *   :student="studentData"
 *   :showActions="true"
 *   @click="goStudentDetail"
 *   @message="handleMessage"
 *   @booking="handleBooking"
 * />
 */

import { formatDate } from '../../utils/formatters';
import type { Student } from '../../types/coach';
import RemoteImage from '../remote-image.vue';

/**
 * Props 定义
 */
interface Props {
  /** 学员信息 */
  student: Student;
  /** 是否显示快捷操作 */
  showActions?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showActions: false
});

/**
 * Emits 定义
 */
const emit = defineEmits<{
  click: [];
  message: [];
  booking: [];
}>();

/**
 * 获取卡片类型名称
 */
const getCardTypeName = (cardType: string) => {
  const typeMap: Record<string, string> = {
    TIMES: '次卡',
    PERIOD: '期限卡'
  };
  return typeMap[cardType] || cardType;
};

/**
 * 格式化最后到访时间
 */
const formatLastVisit = (date: string) => {
  if (!date) return '暂无记录';
  
  const visitDate = new Date(date);
  const now = new Date();
  const diff = now.getTime() - visitDate.getTime();
  const days = Math.floor(diff / (24 * 60 * 60 * 1000));
  
  if (days === 0) {
    return '今天';
  } else if (days === 1) {
    return '昨天';
  } else if (days < 7) {
    return `${days} 天前`;
  } else if (days < 30) {
    return `${Math.floor(days / 7)} 周前`;
  } else {
    return formatDate(date);
  }
};

/**
 * 点击卡片
 */
const handleClick = () => {
  emit('click');
};

/**
 * 发消息
 */
const handleMessage = () => {
  emit('message');
};

/**
 * 预约
 */
const handleBooking = () => {
  emit('booking');
};
</script>

<style lang="scss" scoped>
.student-card {
  background-color: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.05);
  transition: all 0.3s;
  
  &:active {
    transform: scale(0.98);
    opacity: 0.9;
  }
  
  &__header {
    display: flex;
    align-items: center;
    gap: 24rpx;
    margin-bottom: 24rpx;
  }
  
  &__avatar {
    width: 96rpx;
    height: 96rpx;
    border-radius: 50%;
    flex-shrink: 0;
  }
  
  &__info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8rpx;
  }
  
  &__name {
    font-size: 32rpx;
    font-weight: 600;
    color: var(--text-color);
  }
  
  &__phone {
    font-size: 24rpx;
    color: var(--text-secondary);
  }
  
  &__card-info {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16rpx;
    background-color: var(--background-color);
    border-radius: 12rpx;
    margin-bottom: 16rpx;
  }
  
  &__card-type {
    font-size: 28rpx;
    font-weight: 600;
    color: var(--primary-color);
  }
  
  &__card-detail {
    font-size: 28rpx;
    color: var(--text-secondary);
  }
  
  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 12rpx;
    margin-bottom: 16rpx;
  }
  
  &__tag {
    padding: 8rpx 16rpx;
    background-color: rgba(24, 144, 255, 0.1);
    color: var(--primary-color);
    border-radius: 8rpx;
    font-size: 24rpx;
  }
  
  &__footer {
    padding-top: 16rpx;
    border-top: 1rpx solid var(--border-color);
  }
  
  &__last-visit {
    font-size: 24rpx;
    color: var(--text-secondary);
  }
  
  &__actions {
    display: flex;
    gap: 16rpx;
    margin-top: 16rpx;
    padding-top: 16rpx;
    border-top: 1rpx solid var(--border-color);
  }
  
  &__action {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8rpx;
    padding: 16rpx;
    background-color: var(--background-color);
    border-radius: 12rpx;
    transition: all 0.3s;
    
    &:active {
      opacity: 0.7;
    }
  }
  
  &__action-icon {
    font-size: 32rpx;
  }
  
  &__action-text {
    font-size: 28rpx;
    color: var(--text-color);
  }
}
</style>


