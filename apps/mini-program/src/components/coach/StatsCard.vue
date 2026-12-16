<template>
  <view 
    class="stats-card" 
    :class="{ 'stats-card--clickable': clickable }"
    @click="handleClick"
  >
    <!-- 图标 -->
    <view v-if="icon" class="stats-card__icon">
      <text class="stats-card__icon-text">{{ icon }}</text>
    </view>
    
    <!-- 内容 -->
    <view class="stats-card__content">
      <!-- 标题 -->
      <view class="stats-card__title">{{ title }}</view>
      
      <!-- 数值 -->
      <view class="stats-card__value-wrapper">
        <text class="stats-card__value">{{ formattedValue }}</text>
        <text v-if="unit" class="stats-card__unit">{{ unit }}</text>
      </view>
      
      <!-- 趋势 -->
      <view v-if="trend" class="stats-card__trend" :class="`stats-card__trend--${trend.type}`">
        <text class="stats-card__trend-icon">{{ trend.type === 'up' ? '↑' : '↓' }}</text>
        <text class="stats-card__trend-text">{{ trend.text }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
/**
 * 文件路径: src/components/coach/StatsCard.vue
 * 功能: 数据统计卡片
 * 
 * 使用示例:
 * <StatsCard
 *   title="今日课程"
 *   :value="8"
 *   unit="节"
 *   icon="📚"
 *   :trend="{ type: 'up', text: '较昨日 +2' }"
 *   @click="handleClick"
 * />
 */

import { computed } from 'vue';

/**
 * Props 定义
 */
interface Props {
  /** 标题 */
  title: string;
  /** 数值 */
  value: number | string;
  /** 单位 */
  unit?: string;
  /** 图标 */
  icon?: string;
  /** 趋势 */
  trend?: {
    type: 'up' | 'down';
    text: string;
  };
  /** 是否可点击 */
  clickable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  unit: '',
  icon: '',
  trend: undefined,
  clickable: true
});

/**
 * Emits 定义
 */
const emit = defineEmits<{
  click: [];
}>();

/**
 * 格式化数值
 */
const formattedValue = computed(() => {
  if (typeof props.value === 'number') {
    // 如果是大数字，格式化为 K/M
    if (props.value >= 1000000) {
      return (props.value / 1000000).toFixed(1) + 'M';
    } else if (props.value >= 1000) {
      return (props.value / 1000).toFixed(1) + 'K';
    }
    return props.value.toString();
  }
  return props.value;
});

/**
 * 点击事件
 */
const handleClick = () => {
  if (props.clickable) {
    emit('click');
  }
};
</script>

<style lang="scss" scoped>
.stats-card {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 32rpx;
  background-color: #ffffff;
  border-radius: 16rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.05);
  transition: all 0.3s;
  
  &--clickable {
    &:active {
      transform: scale(0.98);
      opacity: 0.9;
    }
  }
  
  &__icon {
    width: 80rpx;
    height: 80rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, var(--primary-color) 0%, #40a9ff 100%);
    border-radius: 16rpx;
    flex-shrink: 0;
  }
  
  &__icon-text {
    font-size: 40rpx;
  }
  
  &__content {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8rpx;
  }
  
  &__title {
    font-size: 24rpx;
    color: var(--text-secondary);
  }
  
  &__value-wrapper {
    display: flex;
    align-items: baseline;
    gap: 8rpx;
  }
  
  &__value {
    font-size: 48rpx;
    font-weight: 700;
    color: var(--text-color);
    line-height: 1;
  }
  
  &__unit {
    font-size: 24rpx;
    color: var(--text-secondary);
  }
  
  &__trend {
    display: flex;
    align-items: center;
    gap: 4rpx;
    font-size: 24rpx;
    
    &--up {
      color: var(--success-color);
    }
    
    &--down {
      color: var(--error-color);
    }
  }
  
  &__trend-icon {
    font-size: 28rpx;
    font-weight: 700;
  }
  
  &__trend-text {
    opacity: 0.8;
  }
}
</style>


