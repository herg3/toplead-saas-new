<template>
  <button
    class="theme-button"
    :class="[
      `theme-button--${type}`,
      `theme-button--${size}`,
      {
        'theme-button--block': block,
        'theme-button--disabled': disabled || loading,
        'theme-button--plain': plain,
      },
    ]"
    :disabled="disabled || loading"
    @click="handleClick"
  >
    <view v-if="loading" class="theme-button__loading">
      <view class="theme-button__spinner"></view>
    </view>
    <view class="theme-button__content" :class="{ 'theme-button__content--hidden': loading }">
      <slot></slot>
    </view>
  </button>
</template>

<script setup lang="ts">
interface Props {
  type?: 'primary' | 'default' | 'success' | 'warning' | 'danger'
  size?: 'small' | 'normal' | 'large'
  loading?: boolean
  disabled?: boolean
  block?: boolean
  plain?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  type: 'primary',
  size: 'normal',
  loading: false,
  disabled: false,
  block: false,
  plain: false,
})

const emit = defineEmits<{ click: [] }>()

const handleClick = () => {
  if (!props.disabled && !props.loading) {
    emit('click')
  }
}
</script>

<style lang="scss" scoped>
.theme-button {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  padding: 0 30rpx;
  border: 1rpx solid transparent;
  border-radius: 999rpx;
  line-height: 1;
  font-weight: 700;
  letter-spacing: 0.6rpx;
  overflow: hidden;
  transition: transform 0.18s ease, opacity 0.18s ease, background 0.24s ease, border-color 0.24s ease;

  &::after {
    border: none;
  }

  &:active:not(.theme-button--disabled) {
    transform: scale(0.985);
  }

  &--small {
    min-height: 58rpx;
    padding: 0 22rpx;
    font-size: 22rpx;
  }

  &--normal {
    min-height: 72rpx;
    padding: 0 30rpx;
    font-size: 26rpx;
  }

  &--large {
    min-height: 92rpx;
    padding: 0 34rpx;
    font-size: 28rpx;
  }

  &--block {
    width: 100%;
    display: flex;
  }

  &--disabled {
    opacity: 0.5;
  }

  &--primary {
    color: var(--button-on-primary, #221b13);
    background: linear-gradient(135deg, var(--primary-color), var(--secondary-color));
    box-shadow: 0 12rpx 28rpx var(--primary-faint-color, rgba(159, 144, 94, 0.22));
  }

  &--default {
    color: var(--text-color);
    background: rgba(255, 255, 255, 0.02);
    border-color: var(--border-color);
  }

  &--success {
    color: #101611;
    background: linear-gradient(135deg, #84c399, #69a880);
  }

  &--warning {
    color: #2c2010;
    background: linear-gradient(135deg, #f0c57a, #d9a85f);
  }

  &--danger {
    color: #fff7f4;
    background: linear-gradient(135deg, #c66e64, #a85b52);
  }

  &--plain.theme-button--primary,
  &--plain.theme-button--success,
  &--plain.theme-button--warning,
  &--plain.theme-button--danger {
    background: rgba(255, 255, 255, 0.02);
    color: var(--text-color);
    border-color: var(--border-color);
    box-shadow: none;
  }

  &__loading {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__spinner {
    width: 28rpx;
    height: 28rpx;
    border-radius: 50%;
    border: 3rpx solid rgba(34, 27, 19, 0.24);
    border-top-color: rgba(34, 27, 19, 0.88);
    animation: button-spin 0.9s linear infinite;
  }

  &__content {
    transition: opacity 0.2s ease;
  }

  &__content--hidden {
    opacity: 0;
  }
}

@keyframes button-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
