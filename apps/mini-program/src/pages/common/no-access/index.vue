<template>
  <view class="no-access-page">
    <view class="no-access-page__panel">
      <view class="no-access-page__icon">!</view>
      <text class="no-access-page__title">当前账号暂无门店权限</text>
      <text class="no-access-page__desc">你的手机号还没有在当前门店后台开通访问权限。</text>
      <text class="no-access-page__hint">请联系门店管理员开通，或者切换到其他门店后重新登录。</text>
      <ThemeButton type="primary" size="large" block @click="goToSelect">切换门店</ThemeButton>
    </view>
  </view>
</template>

<script setup lang="ts">
import ThemeButton from '@/components/theme-button.vue'

const goToSelect = () => {
  uni.reLaunch({ url: '/pages/tenant-select/index' })
}
</script>

<style lang="scss" scoped>
.no-access-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24rpx;
}

.no-access-page__panel {
  width: 100%;
  padding: 40rpx 30rpx;
  border-radius: 32rpx;
  background: var(--surface-color);
  border: 1rpx solid var(--border-color);
  text-align: center;
}

.no-access-page__icon {
  width: 120rpx;
  height: 120rpx;
  margin: 0 auto 28rpx;
  border-radius: 50%;
  background: rgba(215, 198, 144, 0.12);
  color: var(--primary-color);
  font-size: 58rpx;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
}

.no-access-page__title {
  display: block;
  font-size: 36rpx;
  font-weight: 800;
  color: var(--text-color);
}

.no-access-page__desc,
.no-access-page__hint {
  display: block;
  margin-top: 16rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--text-muted);
}

.no-access-page__hint {
  margin-bottom: 28rpx;
}
</style>

