<template>
  <view
    class="page-top-bar"
    :class="{ 'page-top-bar--overlay': overlay }"
    :style="pageTopBarStyle"
  >
    <view class="page-top-bar__content">
      <view class="page-top-bar__side page-top-bar__side--left" @tap="handleBack">
        <text class="page-top-bar__back" :style="{ color: tc.primaryColor }">{{ backText }}</text>
      </view>
      <text class="page-top-bar__title" :style="{ color: tc.textColor }">{{ title }}</text>
      <view class="page-top-bar__side page-top-bar__side--right">
        <slot name="right">
          <text class="page-top-bar__more" :style="{ color: tc.textMutedColor }">...</text>
        </slot>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useThemeStore } from '@/store/theme'
import { resolveThemeConfig } from '@/utils/theme-config'
import { safeNavigateBack } from '@/utils/navigation'

interface Props {
  title: string
  overlay?: boolean
  backText?: string
  fallbackUrl?: string
}

const props = withDefaults(defineProps<Props>(), {
  overlay: false,
  backText: '<',
  fallbackUrl: '/pages/user/home/index',
})

const emit = defineEmits<{ back: [] }>()
const statusBarHeight = ref(0)

const themeStore = useThemeStore()
const { themeConfig } = storeToRefs(themeStore)
const tc = computed(() => resolveThemeConfig(themeConfig.value as any))

const overlayBg = computed(() => `linear-gradient(180deg, ${tc.value.navBgColor}, transparent)`)
const pageTopBarStyle = computed(() => ({
  paddingTop: `${statusBarHeight.value}px`,
  background: props.overlay ? overlayBg.value : tc.value.navBgColor,
  borderBottom: props.overlay ? 'none' : `1rpx solid ${tc.value.navBorderColor}`,
}))

const handleBack = () => {
  emit('back')
  safeNavigateBack(props.fallbackUrl)
}

onMounted(() => {
  statusBarHeight.value = uni.getSystemInfoSync().statusBarHeight || 0
})
</script>

<style lang="scss" scoped>
.page-top-bar {
  position: sticky;
  top: 0;
  z-index: 80;
  backdrop-filter: blur(20rpx);
  -webkit-backdrop-filter: blur(20rpx);
  transition: background 0.2s ease;

  &--overlay {
    position: fixed;
    left: 0;
    right: 0;
  }

  &__content {
    min-height: 104rpx;
    padding: 24rpx 28rpx 20rpx;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
  }

  &__side {
    width: 88rpx;
    display: flex;
    align-items: center;
  }

  &__side--left {
    justify-content: flex-start;
  }

  &__side--right {
    justify-content: flex-end;
  }

  &__back,
  &__more {
    font-size: 34rpx;
    font-weight: 700;
    line-height: 1;
  }

  &__title {
    flex: 1;
    text-align: center;
    font-size: 30rpx;
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
