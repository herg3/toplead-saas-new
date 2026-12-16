<template>
  <view v-if="visible" class="verify-result" @click="handleMaskClick">
    <view class="verify-result__content" @click.stop>
      <!-- 结果图标 -->
      <view class="verify-result__icon" :class="`verify-result__icon--${success ? 'success' : 'error'}`">
        <text class="verify-result__icon-text">{{ success ? '✓' : '✕' }}</text>
      </view>
      
      <!-- 结果标题 -->
      <view class="verify-result__title" :class="`verify-result__title--${success ? 'success' : 'error'}`">
        {{ success ? '核销成功' : '核销失败' }}
      </view>
      
      <!-- 错误信息 -->
      <view v-if="!success && message" class="verify-result__message">
        {{ message }}
      </view>
      
      <!-- 预约信息 -->
      <view v-if="success && bookingInfo" class="verify-result__booking">
        <!-- 学员信息 -->
        <view class="verify-result__student">
          <RemoteImage
            :src="bookingInfo.studentAvatar || '/static/default-avatar.png'"
            mode="aspectFill"
            class="verify-result__student-avatar"
            fallback="/static/default-avatar.png"
          />
          <view class="verify-result__student-info">
            <view class="verify-result__student-name">{{ bookingInfo.studentName }}</view>
            <view v-if="bookingInfo.remainingTimes !== undefined" class="verify-result__student-times">
              剩余 {{ bookingInfo.remainingTimes }} 次
            </view>
          </view>
        </view>
        
        <!-- 课程信息 -->
        <view class="verify-result__course">
          <view class="verify-result__course-item">
            <text class="verify-result__course-label">课程</text>
            <text class="verify-result__course-value">{{ bookingInfo.courseName }}</text>
          </view>
          <view class="verify-result__course-item">
            <text class="verify-result__course-label">时间</text>
            <text class="verify-result__course-value">{{ formatTime(bookingInfo.courseTime) }}</text>
          </view>
        </view>
      </view>
      
      <!-- 确认按钮 -->
      <view class="verify-result__footer">
        <ThemeButton
          :type="success ? 'primary' : 'default'"
          size="large"
          block
          @click="handleConfirm"
        >
          确定
        </ThemeButton>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
/**
 * 文件路径: src/components/coach/VerifyResult.vue
 * 功能: 核销结果弹窗
 * 
 * 使用示例:
 * <VerifyResult
 *   :visible="showResult"
 *   :success="verifySuccess"
 *   :message="errorMessage"
 *   :bookingInfo="bookingData"
 *   @confirm="handleConfirm"
 * />
 */

import { formatDateTime } from '../../utils/formatters';
import RemoteImage from '../remote-image.vue';
import ThemeButton from '../theme-button.vue';

/**
 * Props 定义
 */
interface Props {
  /** 是否显示 */
  visible: boolean;
  /** 是否成功 */
  success: boolean;
  /** 错误信息 */
  message?: string;
  /** 预约信息 */
  bookingInfo?: {
    id: number;
    courseName: string;
    studentName: string;
    studentAvatar: string;
    courseTime: string;
    remainingTimes?: number;
  };
  /** 点击遮罩是否关闭 */
  maskClosable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  message: '',
  bookingInfo: undefined,
  maskClosable: false
});

/**
 * Emits 定义
 */
const emit = defineEmits<{
  confirm: [];
  close: [];
}>();

/**
 * 格式化时间
 */
const formatTime = (time: string) => {
  return formatDateTime(time);
};

/**
 * 点击遮罩
 */
const handleMaskClick = () => {
  if (props.maskClosable) {
    emit('close');
  }
};

/**
 * 确认
 */
const handleConfirm = () => {
  emit('confirm');
};
</script>

<style lang="scss" scoped>
.verify-result {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 48rpx;
  
  &__content {
    background-color: #ffffff;
    border-radius: 16rpx;
    padding: 48rpx 32rpx 32rpx;
    width: 100%;
    max-width: 600rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  
  &__icon {
    width: 120rpx;
    height: 120rpx;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 24rpx;
    
    &--success {
      background-color: var(--success-color);
    }
    
    &--error {
      background-color: var(--error-color);
    }
  }
  
  &__icon-text {
    font-size: 64rpx;
    font-weight: 700;
    color: #ffffff;
  }
  
  &__title {
    font-size: 36rpx;
    font-weight: 600;
    margin-bottom: 16rpx;
    
    &--success {
      color: var(--success-color);
    }
    
    &--error {
      color: var(--error-color);
    }
  }
  
  &__message {
    font-size: 28rpx;
    color: var(--text-secondary);
    text-align: center;
    line-height: 1.6;
    margin-bottom: 32rpx;
  }
  
  &__booking {
    width: 100%;
    margin-bottom: 32rpx;
  }
  
  &__student {
    display: flex;
    align-items: center;
    gap: 24rpx;
    padding: 24rpx;
    background-color: var(--background-color);
    border-radius: 12rpx;
    margin-bottom: 16rpx;
  }
  
  &__student-avatar {
    width: 96rpx;
    height: 96rpx;
    border-radius: 50%;
    flex-shrink: 0;
  }
  
  &__student-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8rpx;
  }
  
  &__student-name {
    font-size: 32rpx;
    font-weight: 600;
    color: var(--text-color);
  }
  
  &__student-times {
    font-size: 24rpx;
    color: var(--text-secondary);
  }
  
  &__course {
    display: flex;
    flex-direction: column;
    gap: 16rpx;
  }
  
  &__course-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  
  &__course-label {
    font-size: 28rpx;
    color: var(--text-secondary);
  }
  
  &__course-value {
    font-size: 28rpx;
    color: var(--text-color);
    font-weight: 500;
  }
  
  &__footer {
    width: 100%;
  }
}
</style>


