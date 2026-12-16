<template>
  <view class="about-page" :style="pageStyle">
    <PageTopBar title="关于我们" fallback-url="/pages/user/settings/index" />

    <scroll-view scroll-y class="about-page__scroll">
      <view class="about-page__inner">
        <view class="about-page__hero">
          <RemoteImage
            :src="themeStore.themeConfig.logoUrl || '/static/logo.png'"
            mode="aspectFit"
            class="about-page__logo"
            fallback="/static/logo.png"
            :download-http="false"
          />
          <text class="about-page__name">{{ displayName }}</text>
          <text class="about-page__version">版本 {{ version }}</text>
          <text class="about-page__summary">
            面向健身、格斗、团课与私教门店的品牌化预约与会员服务小程序。
          </text>
        </view>

        <view class="about-page__section">
          <text class="about-page__section-title">品牌介绍</text>
          <text class="about-page__paragraph">
            {{ displayName }} 通过课程预约、私教服务、会员卡与店铺装修能力，帮助门店把线上展示、
            用户触达和到店转化放到同一套产品里。
          </text>
        </view>

        <view class="about-page__section">
          <text class="about-page__section-title">联系我们</text>
          <view class="about-page__contact-list">
            <view class="about-page__contact-item" @tap="callPhone">
              <view class="about-page__contact-main">
                <text class="about-page__contact-label">客服电话</text>
                <text class="about-page__contact-value">{{ servicePhone }}</text>
              </view>
              <text class="about-page__arrow">›</text>
            </view>
            <view class="about-page__contact-item" @tap="copyEmail">
              <view class="about-page__contact-main">
                <text class="about-page__contact-label">商务邮箱</text>
                <text class="about-page__contact-value">{{ serviceEmail }}</text>
              </view>
              <text class="about-page__arrow">›</text>
            </view>
            <view class="about-page__contact-item">
              <view class="about-page__contact-main">
                <text class="about-page__contact-label">服务时间</text>
                <text class="about-page__contact-value">周一至周日 09:00 - 21:00</text>
              </view>
            </view>
          </view>
        </view>

        <view class="about-page__section">
          <text class="about-page__section-title">法律与说明</text>
          <view class="about-page__contact-list">
            <view class="about-page__contact-item" @tap="goUserAgreement">
              <view class="about-page__contact-main">
                <text class="about-page__contact-label">用户协议</text>
                <text class="about-page__contact-value">查看使用规范与服务条款</text>
              </view>
              <text class="about-page__arrow">›</text>
            </view>
            <view class="about-page__contact-item" @tap="goPrivacyPolicy">
              <view class="about-page__contact-main">
                <text class="about-page__contact-label">隐私政策</text>
                <text class="about-page__contact-value">查看数据采集与使用说明</text>
              </view>
              <text class="about-page__arrow">›</text>
            </view>
          </view>
        </view>

        <text class="about-page__copyright">
          © 2026 {{ displayName }}. All Rights Reserved.
        </text>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import PageTopBar from '@/components/page-top-bar.vue'
import RemoteImage from '@/components/remote-image.vue'
import { useThemeStore } from '@/store/theme'
import { usePageTheme } from '@/utils/page-theme'

const themeStore = useThemeStore()
const { pageStyle } = usePageTheme()

const version = '1.0.0'
const servicePhone = '400-123-4567'
const serviceEmail = 'service@toplead.fit'

const displayName = computed(() => {
  return themeStore.themeConfig.storeNameDisplay || themeStore.themeConfig.storeName || 'TOPLEAD'
})

const callPhone = () => {
  uni.makePhoneCall({
    phoneNumber: servicePhone.replace(/-/g, ''),
  })
}

const copyEmail = () => {
  uni.setClipboardData({
    data: serviceEmail,
    success: () => {
      uni.showToast({
        title: '邮箱已复制',
        icon: 'success',
      })
    },
  })
}

const goUserAgreement = () => {
  uni.navigateTo({ url: '/pages/common/agreement/index?type=USER' })
}

const goPrivacyPolicy = () => {
  uni.navigateTo({ url: '/pages/common/agreement/index?type=PRIVACY' })
}
</script>

<style lang="scss" scoped>
.about-page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 24rpx 24rpx calc(120rpx + env(safe-area-inset-bottom));
  }

  &__hero,
  &__section {
    border-radius: 28rpx;
    border: 1rpx solid var(--border-color);
    background: var(--surface-color);
    box-shadow: var(--card-shadow);
  }

  &__hero {
    padding: 42rpx 28rpx 34rpx;
    text-align: center;
    background:
      linear-gradient(135deg, var(--primary-soft-color), var(--secondary-soft-color)),
      var(--surface-color);
  }

  &__logo {
    width: 148rpx;
    height: 148rpx;
    margin: 0 auto;
  }

  &__name {
    display: block;
    margin-top: 20rpx;
    font-size: 40rpx;
    font-weight: 900;
    color: var(--text-color);
  }

  &__version,
  &__summary,
  &__copyright {
    display: block;
    color: var(--text-secondary);
  }

  &__version {
    margin-top: 10rpx;
    font-size: 22rpx;
  }

  &__summary {
    margin-top: 16rpx;
    font-size: 24rpx;
    line-height: 1.7;
  }

  &__section {
    margin-top: 22rpx;
    padding: 28rpx 24rpx;
  }

  &__section-title {
    display: block;
    margin-bottom: 16rpx;
    font-size: 28rpx;
    font-weight: 700;
    color: var(--text-color);
  }

  &__paragraph {
    font-size: 24rpx;
    line-height: 1.8;
    color: var(--text-secondary);
  }

  &__contact-list {
    display: flex;
    flex-direction: column;
  }

  &__contact-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18rpx;
    padding: 24rpx 0;
  }

  &__contact-item + &__contact-item {
    border-top: 1rpx solid var(--border-color);
  }

  &__contact-main {
    flex: 1;
  }

  &__contact-label {
    display: block;
    font-size: 26rpx;
    font-weight: 700;
    color: var(--text-color);
  }

  &__contact-value {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
    color: var(--text-muted);
  }

  &__arrow {
    font-size: 32rpx;
    line-height: 1;
    color: var(--text-muted);
  }

  &__copyright {
    margin-top: 32rpx;
    font-size: 22rpx;
    text-align: center;
  }
}
</style>
