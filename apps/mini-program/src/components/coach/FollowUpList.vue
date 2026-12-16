<template>
  <view class="follow-up-list">
    <!-- 标题 -->
    <view v-if="showTitle" class="follow-up-list__header">
      <text class="follow-up-list__title">跟进记录</text>
      <view v-if="showAddButton" class="follow-up-list__add" @click="handleAdd">
        <text class="follow-up-list__add-icon">+</text>
        <text class="follow-up-list__add-text">添加</text>
      </view>
    </view>
    
    <!-- 列表 -->
    <view v-if="followUps.length > 0" class="follow-up-list__content">
      <view
        v-for="followUp in followUps"
        :key="followUp.id"
        class="follow-up-list__item"
      >
        <!-- 时间线 -->
        <view class="follow-up-list__timeline">
          <view class="follow-up-list__dot"></view>
          <view class="follow-up-list__line"></view>
        </view>
        
        <!-- 内容 -->
        <view class="follow-up-list__item-content">
          <!-- 头部 -->
          <view class="follow-up-list__item-header">
            <text class="follow-up-list__creator">
              {{ followUp.createdByName || '教练' }}
            </text>
            <text class="follow-up-list__time">
              {{ formatTime(followUp.createdAt) }}
            </text>
          </view>
          
          <!-- 内容 -->
          <view class="follow-up-list__item-text">
            {{ followUp.content }}
          </view>
        </view>
      </view>
    </view>
    
    <!-- 空状态 -->
    <EmptyState
      v-else
      icon="📝"
      title="暂无跟进记录"
      subtitle="添加第一条跟进记录吧"
      :showButton="showAddButton"
      buttonText="添加跟进"
      @click="handleAdd"
    />
    
    <!-- 添加跟进弹窗 -->
    <view v-if="showAddDialog" class="follow-up-list__dialog" @click="closeAddDialog">
      <view class="follow-up-list__dialog-content" @click.stop>
        <view class="follow-up-list__dialog-header">
          <text class="follow-up-list__dialog-title">添加跟进记录</text>
          <text class="follow-up-list__dialog-close" @click="closeAddDialog">✕</text>
        </view>
        
        <view class="follow-up-list__dialog-body">
          <textarea
            v-model="newFollowUpContent"
            placeholder="请输入跟进内容（最多 500 字符）"
            maxlength="500"
            class="follow-up-list__textarea"
            :show-confirm-bar="false"
          />
          <view class="follow-up-list__count">
            {{ newFollowUpContent.length }}/500
          </view>
        </view>
        
        <view class="follow-up-list__dialog-footer">
          <ThemeButton
            type="default"
            size="large"
            @click="closeAddDialog"
          >
            取消
          </ThemeButton>
          <ThemeButton
            type="primary"
            size="large"
            :loading="submitting"
            @click="handleSubmit"
          >
            确定
          </ThemeButton>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
/**
 * 文件路径: src/components/coach/FollowUpList.vue
 * 功能: 跟进记录列表
 * 
 * 使用示例:
 * <FollowUpList
 *   :followUps="followUpList"
 *   :showTitle="true"
 *   :showAddButton="true"
 *   @add="handleAddFollowUp"
 * />
 */

import { ref } from 'vue';
import { formatDateTime } from '../../utils/formatters';
import type { FollowUp } from '../../types/coach';
import ThemeButton from '../theme-button.vue';
import EmptyState from '../empty-state.vue';

/**
 * Props 定义
 */
interface Props {
  /** 跟进记录列表 */
  followUps: FollowUp[];
  /** 是否显示标题 */
  showTitle?: boolean;
  /** 是否显示添加按钮 */
  showAddButton?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showTitle: true,
  showAddButton: true
});

/**
 * Emits 定义
 */
const emit = defineEmits<{
  add: [content: string];
}>();

/** 是否显示添加弹窗 */
const showAddDialog = ref(false);

/** 新跟进内容 */
const newFollowUpContent = ref('');

/** 提交状态 */
const submitting = ref(false);

/**
 * 格式化时间
 */
const formatTime = (time: string) => {
  const date = new Date(time);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (24 * 60 * 60 * 1000));
  
  if (days === 0) {
    // 今天，显示时间
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `今天 ${hours}:${minutes}`;
  } else if (days === 1) {
    return '昨天';
  } else if (days < 7) {
    return `${days} 天前`;
  } else {
    return formatDateTime(time);
  }
};

/**
 * 打开添加弹窗
 */
const handleAdd = () => {
  showAddDialog.value = true;
  newFollowUpContent.value = '';
};

/**
 * 关闭添加弹窗
 */
const closeAddDialog = () => {
  showAddDialog.value = false;
  newFollowUpContent.value = '';
};

/**
 * 提交跟进
 */
const handleSubmit = async () => {
  if (!newFollowUpContent.value || newFollowUpContent.value.trim() === '') {
    uni.showToast({
      title: '请输入跟进内容',
      icon: 'none'
    });
    return;
  }
  
  if (newFollowUpContent.value.length > 500) {
    uni.showToast({
      title: '跟进内容不能超过 500 字符',
      icon: 'none'
    });
    return;
  }
  
  submitting.value = true;
  
  try {
    emit('add', newFollowUpContent.value.trim());
    closeAddDialog();
  } catch (error) {
    console.error('添加跟进失败:', error);
  } finally {
    submitting.value = false;
  }
};
</script>

<style lang="scss" scoped>
.follow-up-list {
  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 24rpx;
  }
  
  &__title {
    font-size: 32rpx;
    font-weight: 600;
    color: var(--text-color);
  }
  
  &__add {
    display: flex;
    align-items: center;
    gap: 8rpx;
    padding: 12rpx 24rpx;
    background-color: var(--primary-color);
    color: #ffffff;
    border-radius: 32rpx;
    font-size: 24rpx;
    
    &:active {
      opacity: 0.7;
    }
  }
  
  &__add-icon {
    font-size: 28rpx;
    font-weight: 700;
  }
  
  &__content {
    display: flex;
    flex-direction: column;
  }
  
  &__item {
    display: flex;
    gap: 24rpx;
    
    &:last-child {
      .follow-up-list__line {
        display: none;
      }
    }
  }
  
  &__timeline {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-top: 8rpx;
  }
  
  &__dot {
    width: 16rpx;
    height: 16rpx;
    border-radius: 50%;
    background-color: var(--primary-color);
    flex-shrink: 0;
  }
  
  &__line {
    width: 2rpx;
    flex: 1;
    background-color: var(--border-color);
    margin: 8rpx 0;
  }
  
  &__item-content {
    flex: 1;
    padding-bottom: 32rpx;
  }
  
  &__item-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12rpx;
  }
  
  &__creator {
    font-size: 28rpx;
    font-weight: 600;
    color: var(--text-color);
  }
  
  &__time {
    font-size: 24rpx;
    color: var(--text-secondary);
  }
  
  &__item-text {
    font-size: 28rpx;
    color: var(--text-secondary);
    line-height: 1.6;
    word-break: break-all;
  }
  
  // 弹窗样式
  &__dialog {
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
  }
  
  &__dialog-content {
    background-color: #ffffff;
    border-radius: 16rpx;
    width: 100%;
    max-width: 600rpx;
    display: flex;
    flex-direction: column;
  }
  
  &__dialog-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 32rpx;
    border-bottom: 1rpx solid var(--border-color);
  }
  
  &__dialog-title {
    font-size: 32rpx;
    font-weight: 600;
    color: var(--text-color);
  }
  
  &__dialog-close {
    font-size: 40rpx;
    color: var(--text-secondary);
    width: 48rpx;
    height: 48rpx;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  
  &__dialog-body {
    padding: 32rpx;
  }
  
  &__textarea {
    width: 100%;
    min-height: 300rpx;
    font-size: 28rpx;
    color: var(--text-color);
    line-height: 1.6;
    padding: 24rpx;
    background-color: var(--background-color);
    border-radius: 12rpx;
  }
  
  &__count {
    text-align: right;
    font-size: 24rpx;
    color: var(--text-secondary);
    margin-top: 16rpx;
  }
  
  &__dialog-footer {
    display: flex;
    gap: 16rpx;
    padding: 32rpx;
    border-top: 1rpx solid var(--border-color);
  }
}
</style>


