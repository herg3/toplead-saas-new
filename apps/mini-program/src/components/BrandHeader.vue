<template>
  <view class="brand-header" :style="{ paddingTop: `${statusBarHeight}px` }">
    <view class="brand-header__content">
      <view class="brand-header__brand">
        <view class="brand-header__logo-wrap">
          <RemoteImage
            v-if="logoUrl"
            :src="logoUrl"
            mode="aspectFit"
            class="brand-header__logo-image"
            :download-http="false"
          />
          <view v-else class="brand-header__logo-fallback">T</view>
        </view>
        <view class="brand-header__title-wrap">
          <text class="brand-header__eyebrow">TOPLEAD</text>
          <text class="brand-header__title">{{ storeName }}</text>
        </view>
      </view>

      <view class="brand-header__right">
        <slot name="right">
          <view class="brand-header__dot"></view>
          <view class="brand-header__dot"></view>
          <view class="brand-header__dot"></view>
        </slot>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import RemoteImage from './remote-image.vue'
import { useThemeStore } from '@/store/theme'

const themeStore = useThemeStore()
const { themeConfig } = storeToRefs(themeStore)
const statusBarHeight = ref(0)

const logoUrl = computed(() => themeConfig.value.logoUrl || '')
const storeName = computed(() => themeConfig.value.storeNameDisplay || themeConfig.value.storeName || 'TOPLEAD')

onMounted(() => {
  const systemInfo = uni.getSystemInfoSync()
  statusBarHeight.value = systemInfo.statusBarHeight || 0
})
</script>

<style lang="scss" scoped>
.brand-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 90;
  background: linear-gradient(180deg, rgba(19, 19, 19, 0.98), rgba(19, 19, 19, 0.74));
  backdrop-filter: blur(18rpx);
  -webkit-backdrop-filter: blur(18rpx);
  border-bottom: 1rpx solid var(--nav-border-color);

  &__content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 92rpx;
    padding: 18rpx 28rpx 20rpx;
  }

  &__brand {
    display: flex;
    align-items: center;
    gap: 16rpx;
    min-width: 0;
  }

  &__logo-wrap {
    width: 52rpx;
    height: 52rpx;
    border-radius: 14rpx;
    background: rgba(255, 255, 255, 0.04);
    border: 1rpx solid rgba(255, 255, 255, 0.06);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    flex-shrink: 0;
  }

  &__logo-image {
    width: 100%;
    height: 100%;
  }

  &__logo-fallback {
    font-size: 24rpx;
    font-weight: 700;
    color: var(--primary-color);
  }

  &__title-wrap {
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__eyebrow {
    font-size: 18rpx;
    line-height: 1;
    letter-spacing: 4rpx;
    color: var(--primary-color);
  }

  &__title {
    margin-top: 6rpx;
    font-size: 28rpx;
    line-height: 1.2;
    font-weight: 700;
    color: var(--text-color);
    max-width: 360rpx;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__right {
    min-width: 96rpx;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8rpx;
    color: var(--text-secondary);
  }

  &__dot {
    width: 8rpx;
    height: 8rpx;
    border-radius: 50%;
    background: var(--text-secondary);
    opacity: 0.8;
  }
}
</style>

