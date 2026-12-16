<template>
  <view class="loading-spinner">
    <view class="loading-spinner__ring" :style="{ width: `${size}rpx`, height: `${size}rpx` }">
      <view
        class="loading-spinner__circle"
        :style="{
          borderWidth: `${borderWidth}rpx`,
          borderColor: `${trackColor}`,
          borderTopColor: color,
        }"
      ></view>
    </view>
    <text v-if="text" class="loading-spinner__text">{{ text }}</text>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  text?: string
  color?: string
  size?: number
  borderWidth?: number
}

const props = withDefaults(defineProps<Props>(), {
  text: '',
  color: 'var(--primary-color)',
  size: 56,
  borderWidth: 4,
})

const trackColor = computed(() => 'var(--border-color)')
</script>

<style lang="scss" scoped>
.loading-spinner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 22rpx;
  padding: 60rpx 24rpx;

  &__ring {
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__circle {
    width: 100%;
    height: 100%;
    border-style: solid;
    border-radius: 50%;
    animation: loading-spin 0.9s linear infinite;
  }

  &__text {
    font-size: 24rpx;
    color: var(--text-muted);
    letter-spacing: 1rpx;
  }
}

@keyframes loading-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
