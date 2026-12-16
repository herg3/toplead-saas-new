<template>
  <view class="settings-page" :style="pageStyle">
    <PageTopBar title="设置" fallback-url="/pages/user/profile/index" />

    <scroll-view scroll-y class="settings-page__scroll">
      <view class="settings-page__inner">
        <view class="settings-page__hero">
          <text class="settings-page__eyebrow">PREFERENCES</text>
          <text class="settings-page__title">管理通知、隐私与设备缓存</text>
          <text class="settings-page__subtitle">
            当前主题跟随门店装修配置，界面配色会根据门店品牌自动更新。
          </text>
        </view>

        <view class="settings-page__section">
          <text class="settings-page__section-title">消息通知</text>
          <view class="settings-page__list">
            <view class="settings-page__item">
              <view class="settings-page__item-main">
                <text class="settings-page__item-title">预约提醒</text>
                <text class="settings-page__item-desc">开课前提醒你到店签到与准备训练</text>
              </view>
              <switch
                :checked="settings.bookingReminder"
                :color="tc.primaryColor"
                @change="onBookingReminderChange"
              />
            </view>
            <view class="settings-page__item">
              <view class="settings-page__item-main">
                <text class="settings-page__item-title">活动通知</text>
                <text class="settings-page__item-desc">接收门店活动、赛事与优惠上新消息</text>
              </view>
              <switch
                :checked="settings.activityNotification"
                :color="tc.primaryColor"
                @change="onActivityNotificationChange"
              />
            </view>
          </view>
        </view>

        <view class="settings-page__section">
          <text class="settings-page__section-title">隐私与资料</text>
          <view class="settings-page__list">
            <view class="settings-page__item">
              <view class="settings-page__item-main">
                <text class="settings-page__item-title">公开个人资料</text>
                <text class="settings-page__item-desc">允许门店与教练查看你的昵称和头像</text>
              </view>
              <switch
                :checked="settings.publicProfile"
                :color="tc.primaryColor"
                @change="onPublicProfileChange"
              />
            </view>
            <view class="settings-page__item settings-page__item--link" @tap="goProfileEdit">
              <view class="settings-page__item-main">
                <text class="settings-page__item-title">编辑个人资料</text>
                <text class="settings-page__item-desc">修改头像、昵称等基础信息</text>
              </view>
              <text class="settings-page__arrow">›</text>
            </view>
          </view>
        </view>

        <view class="settings-page__section">
          <text class="settings-page__section-title">设备与支持</text>
          <view class="settings-page__list">
            <view class="settings-page__item settings-page__item--link" @tap="clearCache">
              <view class="settings-page__item-main">
                <text class="settings-page__item-title">清除缓存</text>
                <text class="settings-page__item-desc">释放本地图片与临时缓存，不影响账号登录</text>
              </view>
              <view class="settings-page__item-side">
                <text class="settings-page__side-text">{{ cacheSize }}</text>
                <text class="settings-page__arrow">›</text>
              </view>
            </view>
            <view class="settings-page__item settings-page__item--link" @tap="goFeedback">
              <view class="settings-page__item-main">
                <text class="settings-page__item-title">意见反馈</text>
                <text class="settings-page__item-desc">提交体验问题、视觉建议或功能反馈</text>
              </view>
              <text class="settings-page__arrow">›</text>
            </view>
            <view class="settings-page__item settings-page__item--link" @tap="goAbout">
              <view class="settings-page__item-main">
                <text class="settings-page__item-title">关于我们</text>
                <text class="settings-page__item-desc">查看品牌介绍、版本信息与联系方式</text>
              </view>
              <text class="settings-page__arrow">›</text>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import PageTopBar from '@/components/page-top-bar.vue'
import { usePageTheme } from '@/utils/page-theme'

const SETTINGS_KEY = 'app_settings'
const { pageStyle, tc } = usePageTheme()

const settings = ref({
  bookingReminder: true,
  activityNotification: true,
  publicProfile: false,
})

const cacheSize = ref('0 MB')

const calculateCacheSize = () => {
  try {
    const info = uni.getStorageInfoSync()
    cacheSize.value = `${(info.currentSize / 1024).toFixed(2)} MB`
  } catch (error) {
    console.error('calculateCacheSize failed', error)
    cacheSize.value = '0 MB'
  }
}

const loadSettings = () => {
  try {
    const savedSettings = uni.getStorageSync(SETTINGS_KEY)
    if (savedSettings) {
      settings.value = typeof savedSettings === 'string' ? JSON.parse(savedSettings) : savedSettings
    }
  } catch (error) {
    console.error('loadSettings failed', error)
  }

  calculateCacheSize()
}

const saveSettings = () => {
  try {
    uni.setStorageSync(SETTINGS_KEY, settings.value)
    uni.showToast({
      title: '设置已保存',
      icon: 'success',
    })
  } catch (error) {
    console.error('saveSettings failed', error)
    uni.showToast({
      title: '保存失败',
      icon: 'none',
    })
  }
}

const onBookingReminderChange = (e: any) => {
  settings.value.bookingReminder = !!e.detail.value
  saveSettings()
}

const onActivityNotificationChange = (e: any) => {
  settings.value.activityNotification = !!e.detail.value
  saveSettings()
}

const onPublicProfileChange = (e: any) => {
  settings.value.publicProfile = !!e.detail.value
  saveSettings()
}

const clearCache = async () => {
  const confirmed = await new Promise<boolean>((resolve) => {
    uni.showModal({
      title: '清除缓存',
      content: '将清除临时缓存与页面数据，保留登录状态与门店信息，是否继续？',
      success: (res) => resolve(!!res.confirm),
    })
  })

  if (!confirmed) return

  uni.showLoading({ title: '清理中...', mask: true })

  try {
    const preservedKeys = [
      'token',
      'refreshToken',
      'userInfo',
      'tenantId',
      'themeConfig',
      'themeLastFetchTime',
      SETTINGS_KEY,
    ]

    const preservedEntries = preservedKeys.reduce<Record<string, any>>((result, key) => {
      const value = uni.getStorageSync(key)
      if (value !== '' && value !== undefined && value !== null) {
        result[key] = value
      }
      return result
    }, {})

    uni.clearStorageSync()

    Object.keys(preservedEntries).forEach((key) => {
      uni.setStorageSync(key, preservedEntries[key])
    })

    calculateCacheSize()
    uni.showToast({
      title: '缓存已清理',
      icon: 'success',
    })
  } catch (error) {
    console.error('clearCache failed', error)
    uni.showToast({
      title: '清理失败',
      icon: 'none',
    })
  } finally {
    uni.hideLoading()
  }
}

const goProfileEdit = () => {
  uni.navigateTo({ url: '/pages/user/profile-edit/index' })
}

const goFeedback = () => {
  uni.navigateTo({ url: '/pages/user/feedback/index' })
}

const goAbout = () => {
  uni.navigateTo({ url: '/pages/user/about/index' })
}

onShow(() => {
  loadSettings()
})
</script>

<style lang="scss" scoped>
.settings-page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: 24rpx 24rpx calc(120rpx + env(safe-area-inset-bottom));
  }

  &__hero,
  &__list {
    border-radius: 28rpx;
    border: 1rpx solid var(--border-color);
    background: var(--surface-color);
    box-shadow: var(--card-shadow);
  }

  &__hero {
    padding: 32rpx 28rpx;
    background:
      linear-gradient(135deg, var(--primary-soft-color), var(--secondary-soft-color)),
      var(--surface-color);
  }

  &__eyebrow {
    display: block;
    font-size: 18rpx;
    letter-spacing: 3rpx;
    color: var(--primary-color);
  }

  &__title {
    display: block;
    margin-top: 14rpx;
    font-size: 38rpx;
    line-height: 1.24;
    font-weight: 900;
    color: var(--text-color);
  }

  &__subtitle {
    display: block;
    margin-top: 12rpx;
    font-size: 24rpx;
    line-height: 1.7;
    color: var(--text-secondary);
  }

  &__section {
    margin-top: 22rpx;
  }

  &__section-title {
    display: block;
    margin: 0 4rpx 14rpx;
    font-size: 24rpx;
    color: var(--text-muted);
  }

  &__item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18rpx;
    padding: 28rpx 24rpx;
  }

  &__item + &__item {
    border-top: 1rpx solid var(--border-color);
  }

  &__item--link:active {
    opacity: 0.88;
  }

  &__item-main {
    flex: 1;
    min-width: 0;
  }

  &__item-title {
    display: block;
    font-size: 28rpx;
    font-weight: 700;
    color: var(--text-color);
  }

  &__item-desc {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
    line-height: 1.6;
    color: var(--text-muted);
  }

  &__item-side {
    display: flex;
    align-items: center;
    gap: 12rpx;
  }

  &__side-text {
    font-size: 22rpx;
    color: var(--text-secondary);
  }

  &__arrow {
    font-size: 32rpx;
    line-height: 1;
    color: var(--text-muted);
  }
}
</style>
