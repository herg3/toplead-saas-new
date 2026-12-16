<template>
  <view class="empty-state">
    <view class="empty-state__panel">
      <view class="empty-state__icon">
        <text v-if="icon" class="empty-state__icon-text">{{ icon }}</text>
        <image
          v-else-if="iconImage"
          :src="iconImage"
          mode="aspectFit"
          class="empty-state__icon-image"
        />
        <text v-else class="empty-state__icon-text">·</text>
      </view>

      <text class="empty-state__title">{{ title }}</text>
      <text v-if="subtitle" class="empty-state__subtitle">{{ subtitle }}</text>

      <view v-if="showButton" class="empty-state__button">
        <ThemeButton :type="buttonType" @click="handleClick">
          {{ buttonText }}
        </ThemeButton>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import ThemeButton from './theme-button.vue'

interface Props {
  icon?: string
  iconImage?: string
  title?: string
  subtitle?: string
  showButton?: boolean
  buttonText?: string
  buttonType?: 'primary' | 'default' | 'success' | 'warning' | 'danger'
}

withDefaults(defineProps<Props>(), {
  icon: '',
  iconImage: '',
  title: '暂无内容',
  subtitle: '',
  showButton: false,
  buttonText: '重新加载',
  buttonType: 'primary',
})

const emit = defineEmits<{ click: [] }>()
const handleClick = () => emit('click')
</script>

<style lang="scss" scoped>
.empty-state {
  padding: 32rpx 0;

  &__panel {
    padding: 40rpx 28rpx;
    border-radius: 28rpx;
    background: var(--surface-color);
    border: 1rpx solid var(--border-color);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }

  &__icon {
    width: 108rpx;
    height: 108rpx;
    border-radius: 32rpx;
    background: rgba(255, 255, 255, 0.03);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__icon-text {
    font-size: 52rpx;
    color: var(--primary-color);
    line-height: 1;
  }

  &__icon-image {
    width: 84rpx;
    height: 84rpx;
  }

  &__title {
    margin-top: 24rpx;
    font-size: 30rpx;
    font-weight: 700;
    color: var(--text-color);
  }

  &__subtitle {
    margin-top: 12rpx;
    font-size: 24rpx;
    line-height: 1.7;
    color: var(--text-muted);
  }

  &__button {
    margin-top: 28rpx;
  }
}
</style>

